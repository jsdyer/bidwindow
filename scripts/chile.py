"""Publish only monthly counts and regional bidding-window distributions."""
from collections import Counter, defaultdict
import csv
from datetime import date, datetime, timedelta, timezone
from email.utils import format_datetime, parsedate_to_datetime
import gzip
import io
import json
from pathlib import Path
import re
import tempfile
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from collect import FIELDS, stamp
from bid_periods import Periods, validate as validate_periods

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'web/sources/chile.json'
CHILE = 'https://api.mercadopublico.cl/APISOCDS/OCDS/listaOCDSAgnoMes/{}/0/1'
CANADA = 'https://canadabuys.canada.ca/opendata/pub/tenderNoticeComplete-avisAppelOffresComplet.csv'
BULK = 'https://data.open-contracting.org/en/publication/144/download?name={}.jsonl.gz'
START = '2023-04'
CHECK_DAYS = 7


def months(first, last):
    cursor = date.fromisoformat(first + '-01')
    while cursor.isoformat()[:7] <= last:
        yield cursor.isoformat()[:7]
        cursor = (cursor + timedelta(days=32)).replace(day=1)


def total(payload):
    """Read a page's index size. Never follow notice or award links."""
    page = payload['pagination']
    count = page['total']
    if (type(count) is not int or count < 1 or page['offset'] != 0
            or len(payload['data']) != 1 or not payload['data'][0]['ocid'].startswith('ocds-')):
        raise ValueError("Unexpected ChileCompra index page")
    return count


def canadian_counts(stream, periods=None):
    """Use the complete file. Fiscal archives omit notices still open."""
    csv.field_size_limit(10_000_000)
    refs = {}
    windows = {}
    for row in csv.DictReader(stream, strict=True):
        ref = row[FIELDS['ref']].strip()
        month = date.fromisoformat(row[FIELDS['published']]).isoformat()[:7]
        if not ref:
            raise ValueError('Missing CanadaBuys reference')
        refs[ref] = min(month, refs.get(ref, month))
        if periods is not None:
            fields = (row[FIELDS['published']], row[FIELDS['closed']],
                      row['procurementMethod-methodeApprovisionnement-eng'])
            windows[ref] = fields if fields == windows.get(ref, fields) else None
    if periods is not None:
        for fields in windows.values():
            if fields is None:
                periods.rejected += 1
            else:
                periods.add(*fields)
    return Counter(refs.values())


def calendar_date(value):
    instant = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if instant.tzinfo is None:
        raise ValueError('Missing UTC offset')
    return instant.astimezone(timezone.utc).date()


def region_name(proc, tender):
    unit = (tender.get('procuringEntity') or {}).get('id')
    if unit:
        for party in proc.get('parties') or []:
            if party.get('id') == unit:
                name = ((party.get('address') or {}).get('region') or '').strip()
                if re.fullmatch(r"Región [A-Za-zÁÉÍÓÚÜÑáéíóúüñ´’' -]{1,80}", name):
                    return name
    return 'Unspecified'


def windows(stream, year, modified):
    """Process compiled OCDS in one pass. Discard contacts, titles, suppliers and awards."""
    counts = defaultdict(lambda: [0, 0, 0, 0])
    seen = set()
    for line in stream:
        proc = json.loads(line)
        tender = proc.get('tender') or {}
        if tender.get('procurementMethod') != 'open':
            continue
        period = tender.get('tenderPeriod') or {}
        try:
            start = calendar_date(period['startDate'])
            end = calendar_date(period['endDate'])
        except (AttributeError, KeyError, TypeError, ValueError):
            continue
        if start.year != year or end < start or start.isoformat() > modified[:10]:
            continue
        ocid = proc['ocid']
        if not ocid or ocid in seen:
            continue
        seen.add(ocid)
        days = (end - start).days
        key = (start.isoformat()[:7], region_name(proc, tender))
        counts[key][sum(days > n for n in (7, 14, 30))] += 1
    if not counts:
        raise ValueError('No qualifying tender windows in registry edition')
    return {'year': year, 'modified_at': modified,
            'rows': [dict(month=m, region=r, bins=v) for (m, r), v in sorted(counts.items())]}


def validate(data):
    validate_periods(data['canada_periods'])
    if data['canada_periods']['edition'] != data['canada_modified_at']:
        raise ValueError('Mismatched CanadaBuys editions')
    rows = data['months']
    date.fromisoformat(data['checked_at'][:10])
    date.fromisoformat(data['canada_modified_at'][:10])
    if len(rows) < 13 or list(months(rows[0]['month'], rows[-1]['month'])) != [r['month'] for r in rows]:
        raise ValueError('Monthly series is incomplete')
    for row in rows:
        if set(row) != {'month', 'notices', 'canadabuys'} or any(
                type(row[k]) is not int or row[k] <= 0 for k in ['notices', 'canadabuys']):
            raise ValueError('Invalid monthly total')
    bulk = data['bulk']
    date.fromisoformat(bulk['modified_at'][:10])
    if not bulk['rows']:
        raise ValueError('No registry rows')
    for row in bulk['rows']:
        if (set(row) != {'month', 'region', 'bins'} or len(row['bins']) != 4
                or any(type(n) is not int or n < 0 for n in row['bins']) or not sum(row['bins'])
                or date.fromisoformat(row['month'] + '-01').year != bulk['year']):
            raise ValueError('Invalid regional count')


def remote(url, headers=None):
    request = Request(url, headers={'User-Agent': 'CoolCode.ca/BidWindow (+https://coolcode.ca/bidwindow/)',
                                    **(headers or {})})
    for attempt in range(3):
        try:
            return urlopen(request, timeout=80)
        except HTTPError as err:
            if attempt == 2 or err.code not in {500, 502, 503, 504}:
                raise
        except (TimeoutError, ConnectionError):
            if attempt == 2:
                raise
        time.sleep(2 ** attempt)


def modified(response):
    return stamp(parsedate_to_datetime(response.headers['Last-Modified']))


def fetch_bulk(year, old):
    # Registry releases lag the live index. Retain the last valid edition through rollover.
    headers = {}
    if old and year == old['year']:
        headers['If-Modified-Since'] = format_datetime(datetime.fromisoformat(old['modified_at'].replace('Z', '+00:00')), usegmt=True)
    try:
        with remote(BULK.format(year), headers) as response:
            edition = modified(response)
            if old and year == old['year'] and edition <= old['modified_at']:
                return old
            if edition[:4] < str(year):
                raise ValueError('No current registry edition yet')
            with gzip.GzipFile(fileobj=response) as source:
                return windows(source, year, edition)
    except HTTPError as err:
        if err.code == 304 and old:
            return old
        raise


def refresh(now, old):
    last = (now.date().replace(day=1) - timedelta(days=1)).isoformat()[:7]
    previous = {row['month']: row['notices'] for row in old.get('months', [])}
    prior = old.get('bulk')
    # Recheck the entire Chile index at each calendar rollover, and two months weekly.
    rebuild = not previous or last not in previous
    recent = sorted(previous)[-2:]
    series = []
    with remote(CANADA) as response:
        edition = modified(response)
        if edition < old.get('canada_modified_at', '') or edition[:7] <= last:
            raise ValueError('Stale CanadaBuys file')
        periods = Periods(edition)
        ca = canadian_counts(io.TextIOWrapper(response, encoding='utf-8-sig', newline=''), periods)
    for month in months(min([START, *previous]), last):
        count = previous.get(month)
        if rebuild or month in recent:
            with remote(CHILE.format(month.replace('-', '/'))) as response:
                count = total(json.load(response))
            time.sleep(0.65)
        series.append(dict(month=month, notices=count, canadabuys=ca[month]))
    try:
        bulk = fetch_bulk(int(last[:4]), prior)
    except Exception as err:
        if not prior:
            raise
        print(f'::warning::Keeping the dated Chile bulk edition ({type(err).__name__})')
        bulk = prior
    result = dict(checked_at=stamp(now), canada_modified_at=edition, months=series, bulk=bulk,
                  canada_periods=periods.result())
    validate(result)
    return result


def main():
    old = json.loads(TARGET.read_text()) if TARGET.exists() else {}
    now = datetime.now(timezone.utc)
    if old:
        validate(old)
        if (now.date() - date.fromisoformat(old['checked_at'][:10])).days < CHECK_DAYS:
            print('Bid Window comparison is current')
            return
    data = refresh(now, old)
    with tempfile.NamedTemporaryFile('w', dir=TARGET.parent, delete=False) as out:
        json.dump(data, out, ensure_ascii=False, separators=(',', ':'))
        out.write('\n')
    Path(out.name).chmod(0o644)
    Path(out.name).replace(TARGET)
    print(f"Retained {len(data['months'])} months and {len(data['bulk']['rows'])} regional observations")


if __name__ == '__main__':
    main()
