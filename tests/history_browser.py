"""Exercise archive filtering, reference links and the actual observed times."""
from urllib.parse import urlencode, urljoin
from playwright.sync_api import expect


def check_history(page, base):
    viewport = page.viewport_size
    archive = page.request.get(base + 'data/deadlines.json').json()
    records, editions = archive['records'], archive['editions']
    comparable = [r for r in records.values() if r['pairs']]
    changed = [ref for ref, r in records.items() if r['events']]
    current = [key for key in changed if records[key]['last'] == len(editions) - 1]
    ref = max(current or changed, key=lambda key: len(records[key]['events']))
    row = records[ref]

    page.set_viewport_size({'width': 1250, 'height': 840})
    if current:
        page.goto(base + '?' + urlencode({'ref': ref}) + '#matches')
        page.locator('#results a[href*="historyRef="]').first.click()
    else:
        page.goto(base + '?' + urlencode({'historyRef': ref}) + '#extensions')
    menu = page.locator('#moves-list')
    expect(menu).to_have_value(ref)
    expect(page.locator('#moves-summary')).to_contain_text(f"of {len(comparable):,} comparable notices")
    expect(page.locator('#buyer-bars button')).to_have_count(len({r['buyer'] for r in comparable}))
    log = page.locator('#move-log')
    expect(log.locator('h3')).to_have_text(row['title'] or ref)
    expect(log.locator('.history-timeline li')).to_have_count(len(row['events']))
    times = [stamp + '-05:00' for _, before, after in row['events'] for stamp in (before, after)]
    assert log.locator('time').evaluate_all('times=>times.map(t=>t.dateTime)') == times
    if row['url']:
        assert log.get_by_role('link', name='Original notice').get_attribute('href') == row['url']
    log.locator('summary').click()
    checked = editions[row['events'][0][0]]['seen'][11:16]
    expect(log.locator('details')).to_contain_text(checked)
    first = page.locator('#buyer-bars button').first
    name = first.locator('span').first.inner_text()
    first.click()
    expect(page.locator('#moves-query')).to_have_value(name)
    page.get_by_role('button', name='Clear history filter').click()
    expect(page.locator('#moves-query')).to_have_value('')

    page.set_viewport_size({'width': 320, 'height': 760})
    if len(changed) > 1:
        first_ref = menu.input_value()
        page.get_by_role('button', name='Next changed notice').click()
        assert menu.input_value() != first_ref
        page.get_by_role('button', name='Previous changed notice').click()
        expect(menu).to_have_value(first_ref)
    earlier = next((key for key in changed if any(b < a for _, a, b in records[key]['events'])), None)
    if earlier:
        page.fill('#moves-query', earlier)
        expect(log.locator('.earlier').first).to_contain_text('earlier')
        share = log.get_by_role('link', name='Link to this history').get_attribute('href')
        page.goto(urljoin(base, share))
        expect(menu).to_have_value(earlier)
        expect(page.locator('#moves-query')).to_have_value(earlier)
    assert page.locator('#extensions').evaluate("e=>e.scrollWidth <= e.clientWidth")
    page.fill('#moves-query', 'example-no-such-tender-999')
    expect(log).to_contain_text('No deadline changes match')
    unchanged = next((k for k, r in records.items() if r['pairs'] and not r['events']), None)
    if unchanged:
        page.goto(base + '?' + urlencode({'historyRef': unchanged}) + '#extensions')
        expect(log).to_contain_text('No change found')
        expect(log).to_contain_text(unchanged)
        expect(log.locator('.history-timeline')).to_have_count(0)
    page.goto(base + '?historyRef=nonexistent-archived-notice#extensions')
    expect(log).to_contain_text('No dated closing time')
    expect(log.locator('h3')).to_have_text('nonexistent-archived-notice')
    page.set_viewport_size(viewport)
