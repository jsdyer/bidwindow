"""Render inspectable snapshot evidence and dated examples using the retained notices."""
from collections import Counter
from datetime import datetime, timedelta
from html import escape
import json
from urllib.parse import urlencode

from discovery import browse
from span_compare import render_spans
from collect import DATASET, DICTIONARY, OFFSET


def link(href, label):
    return '<a href="' + escape(href, quote=True) + '">' + escape(label) + '</a>'


def examples(rows):
    if not rows:
        return "<p>This file has no examples matching this filter.</p>"
    result = []
    for r in rows[:5]:
        title = r["title"] or r["fr"]
        search = "https://canadabuys.canada.ca/en/tender-opportunities?" + urlencode({"words": r["sol"] or r["ref"]})
        closing = r["closed"].replace("T", " ")[:16] if r["closed"] else "unspecified"
        result.append("<li>" + link(search, title) + " · " + escape(r["ref"]) + " · closes " + escape(closing) + " UTC−05:00</li>")
    return '<ul class="sample-list">' + "".join(result) + "</ul>"


def write_evidence(stage, capture, tool):
    notices = capture["notices"]
    edition = capture["source_modified_at"]
    day = datetime.fromisoformat(edition).astimezone(OFFSET).date()
    start, end = day.isoformat(), (day + timedelta(days=6)).isoformat()
    upcoming = sorted((r for r in notices if r["closed"][:10] >= start), key=lambda r: (r["closed"], r["ref"]))
    week = [r for r in upcoming if r["closed"][:10] <= end]
    counts = Counter(region for r in notices for region in r["delivery"])
    unknown = sum(not r["delivery"] for r in notices)
    amended = sum(bool(r["amended"]) for r in week)
    changes = sum(bool(r.get("previous_close")) for r in notices)
    study_region = "Nova Scotia"
    region_rows = [r for r in notices if study_region in r["delivery"]]
    region_rows.sort(key=lambda r: (not r["closed"] or r["closed"][:10] < start, r["closed"], r["ref"]))
    evidence = (f'<p class="stamp"><strong>{len(notices):,} distinct notice references</strong> · CanadaBuys file modified '
                f'<time datetime="{edition}">{edition.replace("T"," ").replace("Z"," UTC")}</time>. '
                f'Last successful download {capture["checked_at"].replace("T"," ").replace("Z"," UTC")}.</p>')
    root = stage / "index.html"
    home,explore=browse(capture,day)
    root.write_text(root.read_text().replace("<!-- file-stamp -->",f'{day:%b} {day.day}, {day.year}').replace("<!-- discovery -->",home).replace("<!-- snapshot -->", evidence + "<p>These are the first five notices closing on or after the file’s edition date.</p>" + examples(upcoming)))
    catalogue = link(DATASET, "CanadaBuys dataset and open CSV")
    dictionary = link(DICTIONARY, "CanadaBuys field definitions (XML)")
    allregions = sorted(counts, key=lambda k: (-counts[k], k))
    common = ", ".join(f'{escape(label)} ({counts[label]})' for label in allregions[:5])
    definition = (
        "<p>Delivery is where goods or services are required. A notice can name several places. "
        "Each reference counts once within a region and can appear in several regional counts. The source’s Canada and National Capital Region labels have their own filters.</p>"
        f"<p>The five most frequent delivery labels in this edition are {common or 'none'}. "
        f"{unknown:,} notices omit the delivery region. You can select “Delivery region unspecified” to find them.</p>"
        f"<h2>Try Nova Scotia</h2><p>{len(region_rows):,} of {len(notices):,} references explicitly list Nova Scotia among their delivery regions. "
        "This filter includes multi-region notices that name Nova Scotia. A notice labelled only Canada will appear under Canada.</p>"
        + link("../?region=Nova+Scotia", "Open the Nova Scotia delivery filter") + examples(region_rows)
        + "<p>Read the original notice for detailed delivery instructions, submission locations and supplier eligibility.</p>")
    deadline = (
        "<p>The open CSV stores closing times at a fixed UTC−05:00 year-round. "
        "The source dictionary gives a summer example: a file time of 13:00 on August 1 corresponds to 14:00 in Ottawa during daylight saving time. In January, 13:00 in the file is 13:00 in Ottawa.</p>"
        f"<h2>Try seven calendar dates</h2><p>Counting the file’s edition date of {start} as day one through {end}, "
        f"{len(week):,} of the {len(notices):,} references have a closing date in the window. Of these, {amended:,} carry a published amendment date. "
        "This counts whole dates and can include notices whose closing hour has passed.</p>"
        + link("../?" + urlencode({"window": "7", "asof": start}), "Open this dated seven-day filter") + examples(week)
        + "<h2>Reading an amendment</h2><p>The amendment number and amendment date are separate fields. "
        "An amendment can change instructions, specifications or the deadline. Its presence alone does not identify which changed.</p>")
    if changes:
        deadline += link('../?change=moved#matches','Open notices with changed closing times')
    if capture["previous_source_modified_at"]:
        deadline += f"<p>Comparing this file with the distinct file dated {escape(capture['previous_source_modified_at'])}, {changes:,} matching references have a different supplied closing time.</p>"
    else:
        deadline += "<p>This is the first retained source file. A closing-time comparison becomes available after a different file is captured.</p>"
    try:
        horizon=day.replace(year=day.year+5)
    except ValueError:
        horizon=day.replace(year=day.year+5,day=28)
    distant=[r for r in upcoming if r['closed'][:10]>=horizon.isoformat()]
    distant.sort(key=lambda r:r['closed'], reverse=True)
    far_link='../?'+urlencode(dict(window='long',sort='latest',asof=start))+'#matches'
    long_guide=(
        '<p>A closing date tells suppliers when the buyer expects responses. It cannot tell you when work begins, how long it lasts or whether anyone has won a contract.</p>'
        f'<h2>How far ahead does this file go?</h2><p>Of {len(notices):,} notices, {len(distant):,} list a closing date on or after {horizon.isoformat()}, five years from the file date. We use each distinct notice reference once. Times below use UTC−05:00.</p>'
        +link(far_link,'Open this five-year filter, furthest first')+' · '+link('../?by=year#browse','Browse all closing years')
        +'<h2>Why would a buyer leave a request open for years?</h2>'
        +'<p>Check the request type. A supply arrangement lets a buyer qualify a pool of suppliers, then ask for bids on specific work later. A standing offer sets terms a buyer can use when it places orders. Neither guarantees a purchase. A distant date alone cannot establish why the buyer chose it or whether applications are still welcome.</p>'
        +link('https://canadabuys.canada.ca/en/tender-opportunities/standing-offers-and-supply-arrangements','CanadaBuys explains both arrangements'))
    arrangements=[r for r in distant if r['type']=='Request for Supply Arrangement']
    if arrangements:
        sample=next((r for r in arrangements if 'grass cutting' in r['title'].lower()),arrangements[0])
        long_guide+=('<h2>Read one supply arrangement</h2><p>'
            +link('../?'+urlencode(dict(ref=sample['ref']))+'#matches',sample['title'] or sample['fr'])
            +' · '+escape(sample['buyer'])+'</p><p>The file lists publication on '+escape(sample['published'] or 'an unspecified date')
            +' and closing on '+escape(sample['closed'][:10])+'. Check the buyer’s instructions for the qualification process and any intake periods.</p>')
    if distant:
        long_guide+='<h2>Furthest listed dates</h2><ul class="sample-list">'
        for r in distant[:10]:
            long_guide+='<li><strong>'+escape(r['closed'][:10])+'</strong> · '+link('../?'+urlencode(dict(ref=r['ref']))+'#matches',r['title'] or r['fr'])+' · '+escape(r['type'] or 'Type unspecified')+'</li>'
        long_guide+='</ul>'
    long_guide+='<p>These examples follow the saved file. Check the current notice on CanadaBuys for corrections, dates and any eligibility requirements.</p>'
    pages = {"long-deadlines/": ("Why do some CanadaBuys notices close years from now?", "Explore the furthest closing dates in the open file and learn how to read a supply arrangement.", long_guide),
             "explore/": ("Explore CanadaBuys notices by buyer, region and deadline change", "Open real tender examples, compare earlier and later deadlines and browse notice counts by buyer, delivery region, category and request type.", explore),
             "delivery-regions/": ("Find federal tenders by delivery region", "Check explicit CanadaBuys delivery labels, multi-region notices and a worked Nova Scotia search.", definition),
             "closing-dates/": ("Check federal tender closing dates and amendments", "Read CanadaBuys closing times in UTC−05:00 and reproduce a dated seven-day tender search.", deadline)}
    for path, (title, desc, body) in pages.items():
        folder = stage / path
        folder.mkdir()
        canonical = "https://coolcode.ca" + tool["url"] + path
        compare = render_spans(notices, day) if path == "long-deadlines/" else ""
        assets = ""
        if compare:
            assets = '<link rel="stylesheet" href="../spans.css"><script type="module" src="../spans.mjs"></script>'
            if '/assets/tool-metrics.js' in root.read_text(encoding='utf-8'):
                assets += '<script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script>'
        html = f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · Bid Window</title><meta name="description" content="{desc}"><link rel="canonical" href="{canonical}"><meta name="theme-color" content="#0a339a"><link rel="icon" type="image/svg+xml" href="../mark.svg"><link rel="stylesheet" href="../style.css"><link rel="stylesheet" href="../structure.css?v=1"><meta name="referrer" content="no-referrer">{assets}</head>
<body data-no-coolcode-discovery><a class="skip" href="#main">Skip to guide</a><header><a class="brand" href="../"><img src="../mark.svg" width="40" height="40" alt="">← Bid Window</a><a href="https://coolcode.ca/">CoolCode.ca</a></header><main class="guide" id="main"><p class="eyebrow">CANADABUYS / TENDER GUIDE</p><h1>{title}</h1>{compare}{evidence}{body}
<p>{catalogue} · {dictionary}</p></main><footer><a href="../">Search federal tenders</a></footer></body></html>'''
        (folder / "index.html").write_text(html, encoding="utf-8")
    sitemap = "".join(f"<url><loc>https://coolcode.ca{tool['url']}{p}</loc></url>\n" for p in ["", *pages, "us-opportunities/", "chile/", "nigeria/", "challenges/"])
    (stage / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + sitemap + "</urlset>\n")
    data = stage / "data"
    data.mkdir(exist_ok=True)
    status = {k: v for k, v in capture.items() if k != "notices"}
    (data / "status.json").write_text(json.dumps(status, indent=2) + "\n")
    (data / "notices.json").write_text(json.dumps(capture, ensure_ascii=False, separators=(",", ":")))
