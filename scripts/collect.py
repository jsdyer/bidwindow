"""Validate and retain the CanadaBuys open federal tender CSV."""
import csv
from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import gzip
import hashlib
import io
import json
from pathlib import Path
import tempfile
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
STORE = ROOT / "snapshots/open.json.gz"
SOURCE = "https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv"
DATASET = "https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2"
DICTIONARY = "https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/achatscanada-canadabuys-dd.xml"
OFFSET = timezone(timedelta(hours=-5))
FIELDS = {
    "ref": "referenceNumber-numeroReference", "sol": "solicitationNumber-numeroSollicitation",
    "title": "title-titre-eng", "fr": "title-titre-fra", "closed": "tenderClosingDate-appelOffresDateCloture",
    "published": "publicationDate-datePublication", "amended": "amendmentDate-dateModification",
    "version": "amendmentNumber-numeroModification", "buyer": "contractingEntityName-nomEntitContractante-eng",
    "delivery": "regionsOfDelivery-regionsLivraison-eng", "opportunity": "regionsOfOpportunity-regionAppelOffres-eng",
    "categories": "procurementCategory-categorieApprovisionnement", "type": "noticeType-avisType-eng",
    "url": "noticeURL-URLavis-eng", "status": "tenderStatus-appelOffresStatut-eng",
}
CATEGORIES = {"CNST": "Construction", "GD": "Goods", "SRV": "Services", "SRVTGD": "Services related to goods"}


def stamp(moment):
    return moment.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def parts(value):
    return list(dict.fromkeys(item.strip().lstrip("*").strip() for item in value.splitlines() if item.strip().lstrip("*").strip()))


def load(path=STORE):
    with gzip.open(path, "rt", encoding="utf-8") as f:
        return json.load(f)


def transform(payload, modified, checked, previous=None):
    edition = stamp(parsedate_to_datetime(modified))
    if previous and edition < previous["source_modified_at"]:
        raise ValueError("Source modification time predates retained capture")
    digest = hashlib.sha256(payload).hexdigest()
    if previous and digest == previous["csv_sha256"]:
        return dict(previous, checked_at=stamp(checked), source_modified_at=edition,
                    changes_observed_at=previous.get("changes_observed_at",previous["checked_at"]),
                    edition_modified_at=previous.get("edition_modified_at",previous["source_modified_at"]))
    reader = csv.DictReader(io.StringIO(payload.decode("utf-8-sig"), newline=""), strict=True)
    if not set(FIELDS.values()) <= set(reader.fieldnames or []):
        raise ValueError("Unexpected CanadaBuys columns")
    by_ref = {row["ref"]: row for row in (previous or {}).get("notices", [])}
    notices, seen = [], set()
    for raw in reader:
        if None in raw or any(raw[key] is None for key in FIELDS.values()):
            raise ValueError(f"Incomplete CSV row {reader.line_num}")
        row = {key: raw[col].strip() for key, col in FIELDS.items()}
        if row.pop("status").casefold() != "open":
            raise ValueError("Expected the open-notices file")
        if not row["ref"] or row["ref"] in seen or not (row["title"] or row["fr"]):
            raise ValueError("Missing title or non-unique notice reference")
        seen.add(row["ref"])
        if row["closed"]:
            when = datetime.fromisoformat(row["closed"])
            if when.tzinfo or "T" not in row["closed"]:
                raise ValueError("Unexpected closing time format")
        for field in ("published", "amended"):
            if row[field]:
                date.fromisoformat(row[field])
        for field in ("delivery", "opportunity", "categories"):
            row[field] = parts(row[field])
        row["categories"] = [CATEGORIES.get(code, code) for code in row["categories"]]
        url = urlsplit(row["url"])
        if url.scheme not in ("https", "http") or not url.hostname or url.username or url.password:
            row["url"] = ""
        prior = by_ref.get(row["ref"])
        if prior and prior["closed"] and row["closed"] and prior["closed"] != row["closed"]:
            row["previous_close"] = prior["closed"]
        notices.append(row)
    if not notices:
        raise ValueError("Empty source file")
    return {"schema": 1, "source": SOURCE, "checked_at": stamp(checked), "source_modified_at": edition,
            "csv_sha256": digest, "changes_observed_at": stamp(checked), "edition_modified_at": edition,
            "previous_source_modified_at": previous.get("edition_modified_at",previous["source_modified_at"]) if previous else None,
            "notice_count": len(notices), "notices": sorted(notices, key=lambda row: row["ref"])}


def collect(path=STORE):
    with urlopen(Request(SOURCE, headers={"User-Agent": "CoolCode-BidWindow/1.0 (https://coolcode.ca/bidwindow/)"}), timeout=90) as r:
        payload, declared = r.read(65_000_001), r.headers.get("Content-Length")
        if len(payload) > 65_000_000 or (declared and len(payload) != int(declared)):
            raise ValueError("Source size incomplete or exceeds 65 MB")
        if not r.headers.get("Last-Modified"):
            raise ValueError("Source modification time not supplied")
        capture = transform(payload, r.headers["Last-Modified"], datetime.now(timezone.utc), load(path) if path.exists() else None)
    data = gzip.compress(json.dumps(capture, ensure_ascii=False, separators=(",", ":")).encode(), compresslevel=9, mtime=0)
    path.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        f.write(data)
        temporary = Path(f.name)
    temporary.replace(path)
    from deadlines import retain
    retain(path.parent,capture)
    print(f"Verified {capture['notice_count']} federal tender notices; source modified {capture['source_modified_at']}")


if __name__ == "__main__":
    collect()
