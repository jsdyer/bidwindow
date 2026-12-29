"""Confirm unchanged public CITT indexes without transmitting case or party details."""
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import json

import challenges


def fingerprint(rows, year):
    fields = {'item', 'file', 'name', 'date', 'kind'}
    if not rows or not all(isinstance(r, dict) and set(r) == fields and
                           all(isinstance(value, str) for value in r.values()) and
                           r['item'].isdigit() and r['name'] and r['date'].startswith(str(year)+'-')
                           for r in rows):
        raise ValueError('Incomplete publication metadata')
    if len({r['item'] for r in rows}) != len(rows):
        raise ValueError('Duplicate publication')
    encoded = json.dumps(sorted(rows, key=lambda r:r['item']), sort_keys=True,
                         separators=(',', ':')).encode()
    return {'count':len(rows), 'sha256':sha256(encoded).hexdigest()}


def collect():
    year = datetime.now(timezone.utc).year
    return {str(y):fingerprint(challenges.get_year(y), y) for y in (year-1, year)}


def apply(evidence, checked_at):
    target = challenges.TARGET
    stamp = datetime.strptime(checked_at, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
    now = datetime.now(timezone.utc)
    if not now - timedelta(minutes=90) <= stamp <= now:
        raise ValueError('Outside the independent check window')
    saved = json.loads(target.read_text())
    day = stamp.date().isoformat()
    if day <= saved['checked']:
        raise ValueError('Check does not advance the saved date')
    years = saved['years']
    if set(years) != {str(y) for y in range(challenges.FIRST, stamp.year+1)}:
        raise ValueError('Annual coverage changed. Review the new edition first.')
    expected = {str(y):fingerprint(years[str(y)], y) for y in (stamp.year-1, stamp.year)}
    if evidence != expected or any(type(v['count']) is not int for v in evidence.values()):
        raise ValueError('Review the changed or incomplete CITT indexes')
    saved['checked'] = day
    temp = target.with_suffix('.pending')
    temp.write_text(json.dumps(saved, ensure_ascii=False, separators=(',', ':'))+'\n')
    temp.replace(target)
