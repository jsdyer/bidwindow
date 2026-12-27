"""Reproduce a dated set of public CanadaBuys fields, independent of daily changes."""
import argparse
import csv
from hashlib import sha256
from html import escape
import io
import json
from pathlib import Path
import re
from urllib.parse import quote
from xml.etree.ElementTree import parse

FIELDS = {
    'ref': 'referenceNumber-numeroReference',
    'sol': 'solicitationNumber-numeroSollicitation',
    'title': 'title-titre-eng',
    'end': 'endUserEntitiesName-nomEntitesUtilisateurFinal-eng',
    'type': 'noticeType-avisType-eng',
    'published': 'publicationDate-datePublication',
}
BUYER = 'contractingEntityName-nomEntitContractante-eng'
DESCRIPTION = 'tenderDescription-descriptionAppelOffres-eng'


def extract(payload, snapshot, config):
    if sha256(payload).hexdigest() != snapshot['csv_sha256']:
        raise ValueError('Supply the original CSV matching the retained snapshot')
    retained = {n['ref']: n for n in snapshot['notices'] if n['buyer'] == config['buyer']}
    passages = {item[0]: item[4] for r in config['rounds'] for item in r['items']}
    reader = csv.DictReader(io.StringIO(payload.decode('utf-8-sig'), newline=''), strict=True)
    if not set([BUYER, DESCRIPTION, *FIELDS.values()]) <= set(reader.fieldnames):
        raise ValueError('Missing CanadaBuys fields')
    records = {}
    for row in reader:
        if row[BUYER].strip() != config['buyer']:
            continue
        item = {k: row[c].strip() for k,c in FIELDS.items()}
        ref = item.pop('ref')
        if ref in records or ref not in retained or any(
                val != retained[ref][k] for k,val in item.items() if k != 'end'):
            raise ValueError('Mismatched notice ' + ref)
        if ref in passages:
            if not passages[ref] or passages[ref] not in ' '.join(row[DESCRIPTION].split()):
                raise ValueError('Missing description excerpt ' + ref)
            item['excerpt'] = passages[ref]
        records[ref] = item
    if not records or records.keys() != retained.keys() or not passages.keys() <= records.keys():
        raise ValueError('Incomplete buyer set')
    return dict(buyer=config['buyer'], source=snapshot['source'], csv_sha256=snapshot['csv_sha256'],
                checked_at=snapshot['checked_at'], edition=snapshot['edition_modified_at'],
                count=len(records), records=records)


def archive():
    from collect import load
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv', type=Path)
    parser.add_argument('snapshot', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    cfg = json.loads((Path(__file__).parents[1] / 'web/order-desk.json').read_text())
    result = extract(args.csv.read_bytes(), load(args.snapshot), cfg)
    with args.output.open('x', encoding='utf-8') as f:
        json.dump(result, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    print(result['count'], sha256(args.output.read_bytes()).hexdigest())


if __name__ == '__main__':
    archive()


def data(stage):
    cfg = json.loads((stage/'order-desk.json').read_text())
    if not re.fullmatch(r'orders-\d{4}-\d{2}-\d{2}\.json',cfg['file']):
        raise ValueError('Use a dated buyer extract')
    payload = (stage/'sources'/cfg['file']).read_bytes()
    if sha256(payload).hexdigest() != cfg['archiveSha256']:
        raise ValueError('Unexpected buyer extract')
    snap = json.loads(payload)
    if (snap['buyer'] != cfg['buyer'] or len(snap['records']) != snap['count']
            or cfg['file'] != 'orders-' + snap['edition'][:10] + '.json'
            or not cfg['rounds'] or not isinstance(cfg['rowsPerPage'], int) or cfg['rowsPerPage'] <= 0):
        raise ValueError('Mismatch between the selection and its edition')
    icons = {e.get('id') for e in parse(stage/'orders.svg').iter('{http://www.w3.org/2000/svg}symbol')}
    used = set()
    for r in cfg['rounds']:
        slug = r['slug']
        if not re.fullmatch(r'[a-z0-9-]+', slug) or slug in used or not r['target']:
            raise ValueError('Choose a unique round and a named end user')
        used.add(slug)
        answers = {}
        for ref, icon, label, note, excerpt in r['items']:
            row = snap['records'].get(ref, {})
            if not (row.get('end') and label and note and icon in icons and excerpt and
                    row.get('excerpt') == excerpt and ref not in answers):
                raise ValueError('Review notice, illustration and description for ' + ref)
            answers[ref] = row['end'] == r['target']
        if len(answers) != 3 or sum(answers.values()) != 2:
            raise ValueError('Choose three notices with two matching end users')
    return cfg,snap


def render_round(r, records, office):
    h = escape
    cards, proof = [], []
    for ref, icon, label, note, excerpt in r['items']:
        row = records[ref]
        match = 'yes' if row['end'] == r['target'] else 'no'
        cards.append(f"""<div class="od-card" data-match="{match}">
<button type="button" class="od-pick" disabled>
<svg viewBox="0 0 160 96" aria-hidden="true"><use href="./orders.svg#{h(icon)}"></use></svg>
<span>{h(label)}</span></button>
<div class="od-fact"><strong>{h(row['end'])}</strong> {h(note)}</div>
</div>""")
        proof.append(f"""<li><strong>{h(row['title'])}</strong>
<div>{h(row['type'])} · Published {h(row['published'])}</div>
<div>End user · {h(row['end'])}</div>
<q>{h(excerpt)}</q>
<div>Reference · {h(ref)}</div>
<a href="https://canadabuys.canada.ca/en/tender-opportunities?words={quote(row['sol'])}">Search CanadaBuys for {h(row['sol'])}</a> ·
<a href="./?ref={quote(ref)}#matches">Check latest file</a></li>""")
    count = sum(item['end'] == r['target'] for item in records.values())
    return f"""<div class="od-page" data-key="{h(r['slug'])}" data-target="{h(r['target'])}">
<h2 tabindex="-1">{h(r['question'])}</h2>
<p class="od-ask">All three list {h(office)} as the contracting department. Who would use each item?</p>
<div class="od-cards">{''.join(cards)}</div>
<button type="button" class="od-follow" hidden>See all {count} notices here naming {h(r['target'])} alone →</button>
<details class="od-proof"><summary>Check the original wording</summary>
<p>Check the English end user field and the tender description for each reference. Excerpts below retain the publisher’s wording.</p>
<ol>{''.join(proof)}</ol></details></div>"""


def render(stage):
    cfg, snap = data(stage)
    pages = ''.join(render_round(r, snap['records'], cfg['short']) for r in cfg['rounds'])
    switches = ''.join(f'<button type="button" data-round="{escape(r["slug"])}">{escape(r["label"])}</button>'
                       for r in cfg['rounds'])
    missing = sum(not item['end'] for item in snap['records'].values())
    return f"""<section id="order-desk" aria-label="Who was it for?" data-size="{cfg['rowsPerPage']}">
<div class="od-header"><b>Who was it for?</b> <span>CanadaBuys · {escape(snap['edition'][:10])}</span></div>
<div id="od-rounds" hidden>{switches}</div>
{pages}
<div id="od-response" hidden>
<span role="status" id="od-feedback"></span>
<button type="button" id="od-reveal">Show me</button>
<button type="button" id="od-next">Next puzzle →</button>
<a id="od-share" href="#order-desk">Link to puzzle</a></div>
<details id="od-bin"><summary>Explore all {snap['count']} notices from this department</summary>
<p>{escape(cfg['short'])} can run a tender for another organization. The contracting name in every row is <b>{escape(cfg['buyer'])}</b>. The end user field is blank in {missing} rows. A combined entry stays together.</p>
<div id="od-filters" hidden>
<label>End user as listed<select id="od-user"></select></label>
<label>Title or identifier<input type="search" id="od-find" placeholder="Try helicopter" maxlength="175"></label>
<button type="button" id="od-all">Clear</button></div>
<p id="od-total" role="status"></p>
<ol id="od-list"></ol>
<button type="button" id="od-more" hidden>More notices</button>
<p>The English end user column is <code>{FIELDS['end']}</code>.
<a id="od-file" href="./sources/{cfg['file']}" download>Saved fields and selected excerpts (JSON)</a> ·
<a href="https://open.canada.ca/en/open-government-licence-canada">Open Government Licence – Canada</a></p>
</details>
<p class="od-footer">Public Services and Procurement Canada · <a href="https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2">CanadaBuys open notices</a> · Saved {escape(snap['checked_at'][:10])} UTC.
These requests don’t establish an award or purchase. The daily file changes.</p></section>"""
