"""Check a real U.S. capture, including a phone search and a dated link."""
import csv
import json
from datetime import date
from pathlib import Path
from playwright.sync_api import expect


def check_us(page, base):
    path = Path(__file__).resolve().parents[1] / 'dist/sources/sam-opportunities.json'
    rows = json.loads(path.read_text())['records'] if path.exists() else []
    url = base + 'us-opportunities/'
    page.goto(url)
    if not rows:
        expect(page.locator('#sam-search')).to_be_hidden()
        return
    before = page.viewport_size
    page.set_viewport_size({'width': 320, 'height': 760})
    expect(page.locator('#sam-found')).to_contain_text(f'{len(rows)} of {len(rows)}')
    expect(page.locator('#sam-days button')).to_have_count(7)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    target = rows[0]['notice']
    page.fill('#sam-text', target)
    expect(page.locator('#sam-found')).to_contain_text('1 of ')
    item = page.locator('#sam-list li:visible')
    item.locator('summary').click()
    expect(item).to_contain_text(target)
    expect(item.locator('a')).to_have_attribute('href', f'https://sam.gov/opp/{target}/view')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.reload()
    expect(page.locator('#sam-text')).to_have_value(target)
    with page.expect_download() as exported:
        page.click('#sam-export')
    with Path(exported.value.path()).open(encoding='utf-8-sig', newline='') as stream:
        data = list(csv.reader(stream))
    assert len(data) == 2 and data[1][0] == target
    page.click('#sam-clear')
    page.set_viewport_size({'width': 1280, 'height': 860})
    page.select_option('#sam-sort', 'deadline')
    dates = []
    for row in rows:
        try:
            dates.append(date.fromisoformat(row['deadline'][:10]).isoformat())
        except ValueError:
            pass
    if dates:
        day = min(dates)
        page.fill('#sam-asof', day)
        page.locator('#sam-days button').first.click()
        expect(page.locator('#sam-deadline')).to_have_value(day)
        expect(page.locator('#sam-found')).to_contain_text(f'{dates.count(day)} of ')
        page.reload()
        expect(page.locator('#sam-asof')).to_have_value(day)
        expect(page.locator('#sam-sort')).to_have_value('deadline')
        expect(page.locator('#sam-days button').first).to_have_attribute('aria-pressed', 'true')
    page.goto(url + '?agency=missing-test-department')
    expect(page.locator('#sam-empty')).to_be_visible()
    expect(page.locator('#sam-export')).to_be_disabled()
    page.click('#sam-reset')
    expect(page.locator('#sam-found')).to_contain_text(f'{len(rows)} of {len(rows)}')
    page.set_viewport_size(before)
