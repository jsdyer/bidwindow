"""Render inspectable snapshot evidence and dated examples using the retained notices."""
from collections import Counter
from datetime import datetime, timedelta
from html import escape
import json
from urllib.parse import urlencode

from discovery import browse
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
    root.write_text(root.read_text().replace("<!-- discovery -->",home).replace("<!-- snapshot -->", evidence + "<p>These are the first five notices closing on or after the file’s edition date.</p>" + examples(upcoming)))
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
    pages = {"explore/": ("Explore CanadaBuys notices by buyer, region and deadline change", "Open real tender examples, compare earlier and later deadlines and browse notice counts by buyer, delivery region, category and request type.", explore),
             "delivery-regions/": ("Find federal tenders by delivery region", "Check explicit CanadaBuys delivery labels, multi-region notices and a worked Nova Scotia search.", definition),
             "closing-dates/": ("Check federal tender closing dates and amendments", "Read CanadaBuys closing times in UTC−05:00 and reproduce a dated seven-day tender search.", deadline)}
    for path, (title, desc, body) in pages.items():
        folder = stage / path
        folder.mkdir()
        canonical = "https://coolcode.ca" + tool["url"] + path
        html = f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · Bid Window</title><meta name="description" content="{desc}"><link rel="canonical" href="{canonical}"><link rel="stylesheet" href="../style.css"></head>
<body><a class="skip" href="#main">Skip to guide</a><header><a class="brand" href="../">← Bid Window</a><a href="https://coolcode.ca/">CoolCode.ca</a></header><main class="guide" id="main"><p class="eyebrow">CANADABUYS / TENDER GUIDE</p><h1>{title}</h1>{evidence}{body}
<p>{catalogue} · {dictionary}</p></main><footer><a href="../">Search federal tenders</a></footer></body></html>'''
        (folder / "index.html").write_text(html, encoding="utf-8")
    sitemap = "".join(f"<url><loc>https://coolcode.ca{tool['url']}{p}</loc></url>\n" for p in ["", *pages])
    (stage / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + sitemap + "</urlset>\n")
    data = stage / "data"
    data.mkdir(exist_ok=True)
    status = {k: v for k, v in capture.items() if k != "notices"}
    (data / "status.json").write_text(json.dumps(status, indent=2) + "\n")
    (data / "notices.json").write_text(json.dumps(capture, ensure_ascii=False, separators=(",", ":")))
