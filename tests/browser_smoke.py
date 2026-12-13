"""Exercise the tender search, worked guides, exports and no-script entry points."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json, os, shutil, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parents[1]

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def main():
    snap=json.loads((ROOT/"dist/data/notices.json").read_text())
    records=snap["notices"]
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(ROOT/"dist", Path(tmp)/"bidwindow")
        http=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=tmp))
        threading.Thread(target=http.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"))
                page=browser.new_page(viewport={"width":1280,"height":860})
                errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
                url=f"http://127.0.0.1:{http.server_port}/bidwindow/"
                page.goto(url);expect(page.locator("#count")).to_contain_text(f"{len(records):,} of {len(records):,}")
                # Exercise actual mobile links, including a typed search and Back.
                page.set_viewport_size({"width":320,"height":760})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.fill('#query',records[0]['ref'])
                page.click('[data-by="category"]')
                expect(page.locator('#share-chart')).to_have_attribute('href',__import__('re').compile('by=category'))
                page.click('[data-by="region"]')
                page.locator('#bars a').first.click()
                expect(page.locator('#count')).to_contain_text('1 of')
                expect(page.locator('#results details')).to_have_attribute('open','')
                page.go_back()
                expect(page.locator('#query')).to_have_value(records[0]['ref'])
                page.click('#clear')
                page.click('[data-by="day"]')
                expect(page.locator('#bars .chart-row')).to_have_count(14)
                page.click('#surprise')
                expect(page.locator('#results article')).to_have_count(1)
                page.goto(url+'long-deadlines/')
                page.get_by_text('Open this five-year filter',exact=False).click()
                expect(page.locator('#window')).to_have_value('long')
                expect(page.locator('#sort')).to_have_value('latest')
                page.goto(url)
                page.set_viewport_size({"width":1280,"height":860})
                first=page.locator('.cards a').first
                count=first.locator('strong').inner_text()
                first.click()
                expect(page.locator('#count')).to_contain_text(count+' of')
                page.goto(url+'explore/')
                expect(page.locator('h1')).to_contain_text('Explore CanadaBuys')
                moves=[r for r in records if r.get('previous_close') and r['closed']!=r['previous_close']]
                page.goto(url+'?change=moved#matches')
                if moves:
                    expect(page.locator('#count')).to_contain_text(f'{len(moves):,} of')
                    expect(page.locator('.flag').first).to_be_visible()
                    first_detail=page.locator('#results details').first
                    if not first_detail.evaluate('el=>el.open'):first_detail.locator('summary').click()
                    page.get_by_role('link',name='Link to this notice').first.click()
                    expect(page.locator('#results article')).to_have_count(1)
                    expect(page.locator('#share')).to_have_attribute('href',__import__('re').compile('ref='))
                page.goto(url+'?ref=missing-expired-reference#matches')
                expect(page.locator('#results')).to_contain_text('absent from the latest open file')
                page.goto(url)
                region=next(label for row in records for label in row["delivery"])
                page.locator("#region").select_option(region)
                total=sum(region in r["delivery"] for r in records)
                expect(page.locator("#count")).to_contain_text(f"{total:,} of")
                page.locator("#clear").click();page.locator("#query").fill(records[0]["ref"])
                expect(page.locator("#results")).to_contain_text(records[0]["ref"])
                with page.expect_download() as exported: page.locator("#export").click()
                assert records[0]["ref"] in Path(exported.value.path()).read_text()
                page.locator("#query").fill("*no-such-tender-000000*")
                expect(page.locator("#count")).to_contain_text("No notices match");expect(page.locator("#export")).to_be_disabled()
                page.get_by_role("link",name="Check closing dates and amendments").click()
                expect(page.locator("h1")).to_contain_text("closing dates")
                page.get_by_role("link",name="Open this dated seven-day filter").click()
                expect(page.locator("#window")).to_have_value("7")
                page.set_viewport_size({"width":320,"height":760})
                page.locator("#clear").click();expect(page.locator("#results article").first).to_be_visible()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                out=ROOT/"browser-checks";out.mkdir(exist_ok=True)
                page.screenshot(path=str(out/"mobile.png"))
                page.set_viewport_size({"width":1280,"height":860});page.screenshot(path=str(out/"desktop.png"))
                page.get_by_role('link',name='Canada & Chile').click()
                expect(page.locator('#trend')).to_be_visible()
                expect(page.locator('#checked')).to_contain_text('CanadaBuys file dated')
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.select_option('#metric','counts')
                page.locator('#chart button').first.click()
                selected=page.locator('#month').input_value()
                expect(page.locator('#share')).to_have_attribute('href',__import__('re').compile('month='+selected))
                with page.expect_download() as c: page.locator('#download').click()
                assert selected in Path(c.value.path()).read_text()
                page.set_viewport_size({"width":320,"height":760})
                page.select_option('#opening',index=1)
                page.locator('#distribution button').nth(2).click()
                page.locator('#rank-label').click()
                page.locator('#ranking button').first.click()
                match=page.locator('#region').input_value()
                assert match
                expect(page.locator('#report')).to_contain_text(match)
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.locator('#share-region').click()
                page.reload()
                expect(page.locator('#report')).to_contain_text(match)
                expect(page.locator('#band')).to_have_value('2')
                page.screenshot(path=str(out/'chile-mobile.png'))
                no=browser.new_context(java_script_enabled=False).new_page()
                no.goto(url);expect(no.locator(".stamp")).to_contain_text(f"{len(records):,} distinct notice references")
                no.get_by_role("link",name="Find tenders by delivery region").click()
                expect(no.locator("main")).to_contain_text("Nova Scotia")
                assert not errors,errors
                browser.close()
        finally:
            http.shutdown()
    print("Passed tender search, CSV, dates, no-JavaScript guides and narrow mobile layout")

if __name__=="__main__": main()
