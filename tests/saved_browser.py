"""Playwright coverage for the Canadian shortlist, including offline storage failures."""
import csv
from pathlib import Path
from playwright.sync_api import expect

KEY = "coolcode:bidwindow:saved-v1"


def check_saved(page, base):
    viewport = page.viewport_size
    page.goto(base)
    opener = page.locator("#saved-open")
    save = page.locator("#results button.save-notice").first
    dialog = page.locator("#saved-list")
    expect(opener).to_have_text("Saved (0)")
    assert page.evaluate("key => localStorage.getItem(key)", KEY) is None
    ref = save.get_attribute("data-ref")
    save.click()
    expect(save).to_have_attribute("aria-pressed", "true")
    page.reload()
    expect(opener).to_have_text("Saved (1)")
    expect(save).to_have_attribute("aria-pressed", "true")
    page.set_viewport_size({"width":320,"height":740})
    opener.click()
    expect(dialog).to_be_visible()
    expect(dialog).to_contain_text(ref)
    assert dialog.evaluate("d => d.scrollWidth <= d.clientWidth && d.offsetWidth <= innerWidth")
    assert page.locator("#saved-items h3 a").get_attribute("href").endswith("#matches")
    links = page.locator("#saved-items .saved-actions")
    assert links.get_by_role("link", name="Search CanadaBuys").get_attribute("href").startswith("https://canadabuys.canada.ca/")
    assert links.get_by_role("link", name="Deadline history").get_attribute("href").endswith("#extensions")
    page.keyboard.press("Escape")
    expect(opener).to_be_focused()
    page.evaluate("""key => {
      const [row] = JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify([row, {...row, ref:'removed-notice-example', title:'<i>Lost</i>'}]));
    }""", KEY)
    page.reload()
    opener.click()
    expect(page.locator(".saved-warning")).to_contain_text("1 absent from file")
    expect(dialog.locator("article")).to_have_count(2)
    expect(dialog.locator("[data-status=absent]")).to_contain_text("<i>Lost</i>")
    with page.expect_download() as exported:
        page.click("#saved-export")
    with Path(exported.value.path()).open(encoding="utf-8-sig") as stream:
        rows = list(csv.DictReader(stream))
        assert {row["Notice reference"] for row in rows} == {ref, "removed-notice-example"}
    for _ in rows:
        page.locator("#saved-items button").first.click()
    expect(page.locator("#saved-export")).to_be_disabled()
    page.click("#saved-close")
    expect(save).to_have_attribute("aria-pressed", "false")
    assert page.evaluate("key => localStorage.getItem(key)", KEY) is None

    blocked = page.context.browser.new_page()
    try:
        blocked.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}})")
        blocked.goto(base)
        blocked.locator("#results button.save-notice").first.click()
        blocked.click("#saved-open")
        expect(blocked.locator("#saved-list")).to_contain_text("only in this tab")
        expect(blocked.locator("#saved-items article")).to_have_count(1)
        blocked.reload()
        expect(blocked.locator("#saved-open")).to_have_text("Saved (0)")
    finally:
        blocked.close()
    page.set_viewport_size(viewport)
    page.goto(base)
