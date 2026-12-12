import re
import json
import os
from datetime import date, datetime, timedelta, timezone
from html import escape
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read_json(url, headers):
    request = Request(url, headers={"Accept": "application/json", **headers})
    with build_opener(NoRedirect).open(request, timeout=25) as response:
        raw = response.read(4_000_001)
    if len(raw) > 4_000_000:
        raise ValueError("response exceeds the expected size")
    return json.loads(raw)


SOURCE = "SAM.gov"
BINDINGS = ("SAM_GOV_API_KEY",)
SNAPSHOT = Path("sources/sam-opportunities.json")
ENDPOINT = "https://api.sam.gov/opportunities/v2/search"


def notices(payload):
    rows = payload["opportunitiesData"]
    total = payload["totalRecords"]
    if not isinstance(rows, list) or type(total) is not int or total < len(rows) or (total and not rows):
        raise ValueError("invalid result count")
    records = []
    seen = set()
    for row in rows:
        notice = row["noticeId"]
        if not re.fullmatch(r"[0-9a-fA-F]{32}|[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}", notice):
            raise ValueError("invalid notice identifier")
        if notice in seen:
            continue
        seen.add(notice)
        if not isinstance(row["title"], str) or not row["title"].strip():
            raise ValueError("missing title")
        posted = date.fromisoformat(row["postedDate"][:10]).isoformat()
        records.append({"notice": notice, "title": row["title"].strip(), "posted": posted,
                        "agency": row.get("fullParentPathName") or row.get("organizationName") or "",
                        "deadline": row.get("responseDeadLine") or row.get("responseDeadline") or ""})
    return records, total


def collect():
    end = datetime.now(timezone.utc).date()
    start = end - timedelta(days=6)
    query = urlencode({"api_key": os.environ[BINDINGS[0]], "postedFrom": start.strftime("%m/%d/%Y"),
                       "postedTo": end.strftime("%m/%d/%Y"), "ptype": "o", "limit": 100, "offset": 0})
    records, total = notices(read_json(ENDPOINT + "?" + query, {}))
    return {"from": start.isoformat(), "to": end.isoformat(), "total": total, "records": records}


def render(site):
    path = site / SNAPSHOT
    if not path.exists():
        return "<p>The first U.S. notice capture is pending.</p>"
    data = json.loads(path.read_text(encoding="utf-8"))
    rows = data["records"]
    intro = (f'<p>Posted {escape(data["from"])} through {escape(data["to"])}. '
             f'{len(rows)} distinct notices from the first page of {data["total"]:,} search results. '
             f'Checked {escape(data["checked_at"][:10])} UTC.</p>')
    items = []
    for row in rows:
        label = escape(row["agency"] or "Agency not supplied")
        deadline = escape(row["deadline"] or "See notice")
        attrs = " ".join(f'data-{key}="{escape(str(row.get(key) or ""), quote=True)}"' for key in ("notice","title","agency","posted","deadline"))
        items.append(f'<li {attrs}><a href="https://sam.gov/opp/{escape(row["notice"], quote=True)}/view">'
                     f'{escape(row["title"])}</a><br>{label} · Posted {escape(row["posted"])}'
                     f' · Response deadline as supplied: {deadline}</li>')
    return intro + ('<ul id="sam-list">' + "".join(items) + "</ul>" if items else "<p>No solicitations returned for this window.</p>")


def main():
    if any(not os.environ.get(name, "").strip() for name in BINDINGS):
        print("::warning::" + SOURCE + " credentials are incomplete. No new capture.")
        return
    try:
        data = collect()
        data["checked_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
        path = ROOT / "web" / SNAPSHOT
        path.parent.mkdir(parents=True, exist_ok=True)
        pending = path.with_suffix(".tmp")
        pending.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
        pending.replace(path)
    except HTTPError as exc:
        raise SystemExit(f"{SOURCE} returned HTTP {exc.code}.") from None
    except (OSError, URLError, ValueError, TypeError, KeyError, IndexError):
        raise SystemExit(f"{SOURCE} returned an unavailable or unexpected response.") from None
    print(f"{SOURCE}: verified {len(data['records'])} records.")


if __name__ == "__main__":
    main()
