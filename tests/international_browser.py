"""Check month and year navigation, linked charts and filter recovery."""
from playwright.sync_api import expect


def check_international(page, base):
    viewport = page.viewport_size
    page.set_viewport_size({'width': 320, 'height': 760})
    page.goto(base + 'chile/')
    expect(page.locator('#trend')).to_be_visible()
    month = page.locator('#month')
    latest = month.input_value()
    next_month = page.get_by_role('button', name='Next month')
    expect(next_month).to_be_disabled()
    page.get_by_role('button', name='Previous month').click()
    assert month.input_value() != latest
    next_month.click()
    expect(month).to_have_value(latest)
    page.select_option('#metric', 'counts')
    expect(page.locator('#selected .headline').first).to_contain_text('notices')
    page.select_option('#opening', index=1)
    page.select_option('#region', index=1)
    page.select_option('#band', '3')
    page.click('#reset-region')
    for control in ['#opening', '#region']:
        expect(page.locator(control)).to_have_value('')
    expect(page.locator('#band')).to_have_value('0')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

    page.goto(base + 'nigeria/')
    expect(page.locator('#comparison')).to_be_visible()
    page.select_option('#year', index=0)
    latest = page.locator('#year').input_value()
    page.get_by_role('button', name='Previous year').click()
    assert page.locator('#year').input_value() != latest
    page.get_by_role('button', name='Next year').click()
    expect(page.locator('#year')).to_have_value(latest)
    page.locator('#bars button').nth(1).click()
    page.click('#follow')
    expect(page.locator('#range')).to_have_value('1')
    page.select_option('#range', '2')
    expect(page.locator('#bars button').nth(2)).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#year-title')).to_contain_text('15–30 days')
    expect(page.locator('#totals')).to_contain_text('15–30 days')
    # The earliest years have Nigerian data only. Recover without losing the band.
    page.locator('#trend button').last.click()
    expect(page.locator('#try-year')).to_be_visible()
    page.click('#try-year')
    expect(page.locator('#try-year')).to_be_hidden()
    expect(page.locator('#range')).to_have_value('2')
    expect(page.locator('#totals')).not_to_contain_text('No eligible records')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.set_viewport_size(viewport)
