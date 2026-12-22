"""Exercise time filters and actual downloads without relying on today's live date."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import expect


def check_search(page, base, snap):
    records = snap['notices']
    viewport = page.viewport_size
    page.set_viewport_size({'width': 340, 'height': 840})
    page.goto(base)
    expect(page.locator('#search')).to_be_visible()
    page.click('#pick-view')
    expect(page.locator('#other-views')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('#other-views')).to_be_hidden()
    page.click('#advanced>summary')
    expect(page.locator('#asof')).to_be_visible()
    assert page.locator('#buyer').evaluate('el=>el.offsetWidth>0.75*innerWidth')
    edition = datetime.fromisoformat(snap['source_modified_at'][:10])
    page.fill('#asof', edition.date().isoformat())
    page.locator('#asof').blur()
    page.click('#advanced>summary')
    end = (edition + timedelta(days=6)).date().isoformat()
    count = sum(edition.date().isoformat() <= r['closed'][:10] <= end for r in records)
    quick = page.locator('#shortcuts button.clock')
    expect(quick.locator('strong')).to_have_text(f'{count:,}')
    quick.click()
    expect(quick).to_have_attribute('aria-pressed','true')
    expect(page.locator('#window')).to_have_value('7')
    if count:
        expect(page.locator('#count')).to_contain_text(f'{count:,} of')
    page.click('#clear')
    page.check('#future')
    expect(page.locator('#future')).to_be_checked()
    href = page.locator('#share').get_attribute('href')
    assert parse_qs(urlsplit(href).query)['future'] == ['1']
    if page.locator('#results article').count():
        first = page.locator('#results article').first
        ref = first.locator('button.save-notice').get_attribute('data-ref')
        record = next(r for r in records if r['ref'] == ref)
        detail = first.locator('details')
        if not detail.evaluate('d=>d.open'):
            detail.locator('summary').click()
        expect(detail).to_contain_text('Your local time')
        with page.expect_download() as event:
            first.locator('.calendar').click()
        expected = datetime.fromisoformat(record['closed'] + '-05:00').astimezone(timezone.utc)
        assert expected.strftime('DTSTART:%Y%m%dT%H%M%SZ') in Path(event.value.path()).read_text()
        assert event.value.suggested_filename.endswith('.ics')
    page.click('#clear')
    page.fill('#query', records[0]['ref'])
    assert not urlsplit(page.url).query
    expect(page.locator('#query')).to_be_focused()
    page.press('#query', 'Enter')
    expect(page.locator('#matches')).to_be_in_viewport()
    page.click('#clear')
    more = page.locator('#more')
    if more.is_visible():
        before = page.locator('#results article').count()
        more.click()
        assert page.locator('#results article').count() > before
        expect(page.locator('#results summary').nth(before)).to_be_focused()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.set_viewport_size(viewport)
