"""Compare calendar spans in each category using the same edition as search."""
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from html import escape
from statistics import median
from urllib.parse import urlencode


def spans(notices):
    groups = {}
    for notice in notices:
        try:
            start = date.fromisoformat((notice.get("published") or "")[:10])
            end = date.fromisoformat((notice.get("closed") or "")[:10])
        except ValueError:
            continue
        if end < start:
            continue
        for key in set(notice["categories"]):
            if key:
                groups.setdefault(key, []).append(((end-start).days, end))
    results = {}
    for key, rows in sorted(groups.items()):
        days, dates = zip(*rows)
        results[key] = dict(count=len(days), median=Decimal(str(median(days))),
                            mean=(Decimal(sum(days))/len(days)).quantize(Decimal(".1"), rounding=ROUND_HALF_UP),
                            latest=max(dates).isoformat(), long=sum(day >= 3650 for day in days))
    return results


def number(value):
    return f"{value:,.1f}".removesuffix(".0")


def render_spans(notices, day):
    data = spans(notices)
    if len(data) < 2:
        return ""
    names = sorted(data, key=lambda name: (name != "Services", name != "Construction", name))
    pair = names[:2]
    first, second = [data[name]["median"] for name in pair]
    high = max(first, second, 1)
    winner = pair[int(second > first)]
    difference = abs(first - second)
    answer = (f'{escape(winner)} by {number(difference)} {"day" if difference == 1 else "days"}'
              if difference else "Both have the same median")

    def option(name):
        row = data[name]
        href = "../?" + urlencode({"category":name, "sort":"latest"}) + "#matches"
        return (f'<option data-median="{row["median"]}" data-mean="{row["mean"]}" data-count="{row["count"]}" '
                f'data-long="{row["long"]}" data-latest="{row["latest"]}" value="{escape(href)}">{escape(name)}</option>')

    def bar(name):
        row = data[name]
        value = row["median"]
        return (f'<div class="span-row"><div><b>{escape(name)}</b><strong>{number(value)} '
                f'{"day" if value == 1 else "days"}</strong></div>'
                f'<div class="span-track"><i style="width:{100*value/high:.3f}%"></i></div>'
                f'<small>{row["count"]:,} notices · {row["long"]:,} span 3,650+ days</small></div>')

    def picker(i):
        opts = ''.join(option(name) for name in [pair[i]] + [k for k in names if k != pair[i]])
        return f'<label>Category {i+1}<select>{opts}</select></label>'

    latest = max(data[k]["latest"] for k in pair)
    return f'''<section id="bid-span" aria-label="Time from publication to listed close">
    <div class="span-lead">
      <p class="span-stamp">CanadaBuys · {day:%b} {day.day}, {day.year}</p>
      <h2>Which notices give more time?</h2>
      <div aria-live="polite" aria-atomic="true"><strong id="span-answer">{answer}</strong>
      <p id="span-detail">Median days from publication to listed close</p></div>
      <div class="span-modes" role="group" aria-label="Measure of time to close" hidden>
        <button type="button" id="span-median" data-measure="median" aria-pressed="true">Median</button>
        <button type="button" id="span-average" data-measure="mean" aria-pressed="false">Average</button>
      </div>
    </div>
    <div class="span-bars">{''.join(bar(name) for name in pair)}</div>
    <div class="span-filters" hidden>{picker(0)}{picker(1)}</div>
    <p id="span-reason">The median is the middle value. The latest closing year here is {latest[:4]}.</p>
    <div class="span-links" hidden></div>
    </section>
    <p class="span-note">Calendar days in the open notice file, including supply arrangements. Long-running notices are more likely to appear in a snapshot. Categories can overlap. We skip missing or reversed dates. Check each notice for the current deadline.</p>'''
