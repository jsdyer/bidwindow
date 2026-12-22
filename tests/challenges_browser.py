"""Check that the two-file workspace stays separate from filtered publications."""
from pathlib import Path
from playwright.sync_api import expect


def check_challenges(page, base):
    viewport = page.viewport_size
    page.set_viewport_size({'width': 320, 'height': 760})
    page.goto(base + 'challenges/')
    page.fill('#q', 'PR-2022-073')
    page.locator('#list [data-compare="PR-2022-073"]').click()
    page.fill('#q', 'PR-2023-010')
    page.locator('#list [data-compare="PR-2023-010"]').click()
    selection = page.locator('#selections > div')
    expect(selection).to_have_count(2)
    expect(selection.first).to_contain_text('Pomerleau')
    expect(selection.last).to_contain_text('Judicial review')
    expect(page.locator('#selections ul a')).to_have_count(2)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.click('#share')
    page.reload()
    expect(selection).to_have_count(2)
    expect(page.locator('#q')).to_have_value('PR-2023-010')
    with page.expect_download() as result:
        page.click('#download')
    rows = Path(result.value.path()).read_text()
    assert 'EllisDon' in rows and 'Pomerleau' not in rows
    page.fill('#q', 'zzzz-no-match-zzzz')
    expect(page.locator('#download')).to_be_hidden()
    expect(selection).to_have_count(2)
    expect(page.locator('#selections')).to_be_hidden()
    page.click('#toggle-pair')
    expect(page.locator('#selections')).to_be_visible()
    selection.first.get_by_role('button').click()
    expect(selection).to_have_count(1)
    page.click('#clear-pair')
    expect(page.locator('#pair')).to_be_hidden()
    page.click('#reset')
    expect(page.locator('#q')).to_have_value('')
    page.set_viewport_size(viewport)
