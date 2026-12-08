"""Record closing times from consecutive, distinct CanadaBuys CSV editions."""

from pathlib import Path
from datetime import datetime
import json, gzip, subprocess


def update(log, capture):
    digest = capture["csv_sha256"]
    if log["editions"] and log["editions"][-1]["digest"] == digest:
        return
    i = len(log["editions"])
    log["editions"].append(
        dict(
            digest=digest,
            date=capture.get("edition_modified_at", capture["source_modified_at"]),
            seen=capture["checked_at"],
        )
    )
    seen = set()
    for row in capture["notices"]:
        key = row["ref"]
        if not key or key in seen:
            raise ValueError("Missing or duplicate reference")
        seen.add(key)
        if not row["closed"]:
            continue
        datetime.fromisoformat(row["closed"])
        record = log["records"].setdefault(key, dict(events=[], pairs=0, last=-2))
        record.update({k: row.get(k, "") for k in ("buyer", "title", "url")})
        before = record.get("close")
        if record["last"] == i - 1:
            record["pairs"] += 1
            if before != row["closed"]:
                record["events"].append([i, before, row["closed"]])
        record.update(last=i, close=row["closed"])


def empty():
    return dict(editions=[], records={})


def retain(folder, capture):
    p = folder / "deadlines.json.gz"
    log = json.loads(gzip.decompress(p.read_bytes())) if p.exists() else empty()
    update(log, capture)
    p.write_bytes(
        gzip.compress(
            json.dumps(log, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0
        )
    )


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    if (root / "snapshots/deadlines.json.gz").exists():
        raise SystemExit("Refusing to replay over an existing ledger")
    commits = (
        subprocess.check_output(
            ["git", "log", "--reverse", "--format=%H", "--", "snapshots/open.json.gz"],
            cwd=root,
        )
        .decode()
        .split()
    )
    for commit in commits:
        raw = subprocess.check_output(
            ["git", "show", commit + ":snapshots/open.json.gz"], cwd=root
        )
        retain(root / "snapshots", json.loads(gzip.decompress(raw)))
