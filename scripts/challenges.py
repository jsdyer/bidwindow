"""Read factual metadata from the CITT procurement index, never full decisions or PDFs."""
from datetime import date
from html import unescape
import json
from pathlib import Path
import re
import time
from urllib.request import HTTPRedirectHandler, Request, build_opener

TARGET = Path(__file__).resolve().parents[1] / 'web/sources/challenges.json'
INDEX = 'https://decisions.citt-tcce.gc.ca/citt-tcce/p/en/{}/nav_date.do'
FIRST = 2016


def text(html):
    return ' '.join(unescape(re.sub(r'<[^>]+>', ' ', html)).split())


def parse_page(html, year):
    heading = re.search(r'<h2>(\d+)&nbsp;result', html)
    if not heading:
        raise ValueError('Missing CITT publication count')
    total = int(heading[1])
    rows = []
    for li in re.findall(r'<li class="[^"]*list-item-expanded">(.*?)</li>', html, re.S):
        name = re.search(r'href="/citt-tcce/p/en/item/(\d+)/index.do">(.+?)</a>', li, re.S)
        fields = dict(re.findall(r'<span class="(citation|publicationDate)">(.*?)</span>', li, re.S))
        issued = date.fromisoformat(text(fields['publicationDate']))
        if issued.year != year:
            raise ValueError('Wrong year in procurement index')
        kind = re.search(r'class="subMetadata">(.*?)</div>', li, re.S)
        types = re.findall(r'<span>(.*?)</span>', kind[1], re.S)
        rows.append(dict(item=name[1], name=text(name[2]), file=text(fields.get('citation','')),
                         date=issued.isoformat(), kind=text(types[-1]) if len(types)>1 else 'Unclassified'))
    if not rows or any(not row['name'] for row in rows):
        raise ValueError('No usable decisions')
    return total, rows


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def get_year(year):
    results = []
    expected = None
    for page in range(1, 21):
        url = INDEX.format(year) + f'?iframe=true&page={page}'
        req = Request(url, headers={'User-Agent': 'CoolCode.ca BidWindow (https://coolcode.ca/bidwindow/challenges/)'})
        with build_opener(NoRedirect()).open(req, timeout=30) as response:
            if response.status != 200 or response.geturl() != url or response.headers.get('Content-Range'):
                raise ValueError('Expected a complete CITT publication index')
            body = response.read(800001)
            if len(body)>800000:
                raise ValueError('Oversized CITT publication index')
            total, rows = parse_page(body.decode(), year)
            if expected is not None and total != expected:
                raise ValueError('CITT publication count changed between pages')
            expected = total
        results.extend(rows)
        time.sleep(0.6)
        if len(results) >= total:
            break
    if total != len(results) or len({row['item'] for row in results}) != total:
        raise ValueError('Incomplete or duplicated CITT index')
    print(year, total, flush=True)
    return results


def refresh(today):
    previous = json.loads(TARGET.read_text()) if TARGET.exists() else {}
    if previous and (today-date.fromisoformat(previous['checked'])).days < 7:
        return
    by_year = previous.get('years', {})
    # Refresh both sides of a year boundary. The next publication may arrive in mid-January.
    for year in range(FIRST, today.year + 1):
        if str(year) in by_year and year < today.year - 1:
            continue
        updated = get_year(year)
        prior = {row['item'] for row in by_year.get(str(year), [])}
        if prior.difference(row['item'] for row in updated):
            raise ValueError(f'CITT {year} no longer lists a saved publication. Review before replacement.')
        by_year[str(year)] = updated
    edition = dict(checked=today.isoformat(), years=by_year)
    pending = TARGET.with_suffix('.pending')
    pending.write_text(json.dumps(edition, ensure_ascii=False, separators=(',', ':'))+'\n')
    pending.replace(TARGET)


if __name__ == '__main__':
    refresh(date.today())
