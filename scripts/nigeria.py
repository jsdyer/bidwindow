"""Refresh Nigeria's dated counts independently of CanadaBuys and ChileCompra."""
from datetime import date, datetime, timezone
import gzip
import json
from pathlib import Path
import tempfile

from bid_periods import Periods, validate
from chile import remote, modified, stamp

BULK = 'https://data.open-contracting.org/en/publication/64/download?name=full.jsonl.gz'
TARGET = Path(__file__).resolve().parents[1] / 'web/sources/nigeria.json'
CHECK_DAYS = 7


def aggregate(lines, edition):
    periods = Periods(edition)
    seen = set()
    for line in lines:
        item = json.loads(line)
        tender = item.get('tender')
        if not tender:
            continue
        ocid = item['ocid']
        if not ocid or ocid in seen:
            raise ValueError('Expected one compiled process per OCID')
        seen.add(ocid)
        period = tender.get('tenderPeriod') or {}
        periods.add(period.get('startDate'), period.get('endDate'),
                    tender.get('procurementMethodDetails'))
    return periods.result()


def refresh(old, now):
    with remote(BULK) as response:
        edition = modified(response)
        if edition < old.get('edition', '') or edition[:10] > stamp(now)[:10]:
            raise ValueError('Unexpected Nigerian registry edition')
        if old and edition == old['edition']:
            return dict(old, checked_at=stamp(now))
        with gzip.GzipFile(fileobj=response) as stream:
            result = aggregate(stream, edition)
    if result['total'] < old.get('total', 0) * .9 or len(result['rows']) < len(old.get('rows', [])) * .8:
        raise ValueError('Unexpected loss of registry coverage')
    return dict(result, checked_at=stamp(now))


def main():
    now = datetime.now(timezone.utc)
    old = json.loads(TARGET.read_text()) if TARGET.exists() else {}
    if old:
        validate(old)
        if (now.date() - date.fromisoformat(old['checked_at'][:10])).days < CHECK_DAYS:
            return
    data = refresh(old, now)
    with tempfile.NamedTemporaryFile('w', dir=TARGET.parent, delete=False) as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    Path(f.name).chmod(0o644)
    Path(f.name).replace(TARGET)
    print(f"Nigeria registry edition {data['edition']} · {data['total']} tender processes")


if __name__ == '__main__':
    main()
