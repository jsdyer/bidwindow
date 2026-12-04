# Bid Window

[Search CanadaBuys tender notices](https://coolcode.ca/bidwindow/) by delivery region, category, title, buyer, solicitation or notice reference.

<!-- coolcode:guide -->
Open Deadlines that moved to see the earlier and later closing times for the same notice reference. Browse buyers, request types or delivery regions without typing. The publication filter looks backward from the selected date and the closing window looks forward. Both include the selected day in the file’s fixed UTC−05:00 time. Check the buyer’s latest posting before submitting.
<!-- /coolcode:guide -->

## Coverage and dates

The [CanadaBuys tender dataset](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2) has separate open, new, fiscal-year and historical files. Bid Window reads the daily [open federal tender CSV](https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv). The file can include non-federal buyers. Check the buyer on each record. The wider CanadaBuys site also carries opportunities outside this file. The new-notices file follows a different update schedule. [PSPC source documentation](https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/soutien-support-eng.html).

Each listing has one distinct source reference. Search covers English and French titles, both identifiers, the buyer, category, notice type and listed delivery regions. Delivery labels are taken as supplied. Multiple regions and categories are preserved. The national label is not silently added to any province. Where a buyer URL is supplied, the tool also links to that posting. A CanadaBuys search using the solicitation or reference is available for every record. Always open the buyer’s latest documents to verify eligibility, deadline, time zone and submission instructions.

The daily list may still contain a closing date in the past, a standing request or a request for information. Windows operate on whole calendar dates, including the selected date. Times are printed in the file’s fixed UTC−05:00 zone year-round. The site's default date also uses that offset. A published amendment date alone does not identify a deadline change. The collector compares matching references and supplied closing times across successive distinct files; missing, added or removed references are not treated as changed deadlines. This covers observations retained since this tool launched. Archived commits can be inspected in Git. [Official field dictionary](https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/achatscanada-canadabuys-dd.xml).

[Browse buyers, regions and deadline changes](https://coolcode.ca/bidwindow/explore/) · [Delivery region guide](https://coolcode.ca/bidwindow/delivery-regions/) · [Closing time and amendment guide](https://coolcode.ca/bidwindow/closing-dates/) · [Capture metadata](https://coolcode.ca/bidwindow/data/status.json). The guides contain real matching examples and work without JavaScript. The CSV export includes all currently filtered references. Filtering runs locally. The results link includes the filters in its address, so opening or sharing it can expose search terms. Opening a CanadaBuys search sends the reference or solicitation to that destination. The standard CoolCode visitor counter receives the tool ID.

## Expand or customize

Use `region`, `category`, `buyer`, `type`, `ref`, `window`, `published`, `asof`, `change`, `amended=1` and `query` in links. The exact-reference filter stays narrow when a notice leaves the file and offers a CanadaBuys search. `change=moved`, `earlier` or `later` uses observed closing times. `published=7` or `30` counts back from the selected date. The homepage examples and counts are rebuilt from each saved file by `scripts/discovery.py`. The homepage anchors its windows to the source edition. An undated filter link uses the visitor’s current date at the source offset. Links always query the latest retained file. Region and category selectors derive from every current record. Adjust the source column mapping or category dictionary in `scripts/collect.py` when CanadaBuys changes them. Edit guide selections in `scripts/guides.py`. Add regression cases for source schema or date changes. This tool indexes notice metadata. It stores no attachments or personal procurement contact columns.

## Collection, tests and deployment

The repository retains a compressed UTF-8 JSON snapshot under `snapshots/`. The offline build expands it to `dist/data/notices.json`, publishes field counts and original CSV digest in `data/status.json`, and renders the guides and sitemap. `source_modified_at` is the file server’s Last-Modified timestamp. `checked_at` is the successful download time. Neither timestamp is refreshed by an offline build. For each distinct CSV digest, `changes_observed_at` preserves the first successful capture time and `edition_modified_at` preserves its initial source timestamp across identical downloads. Use the former to date observed changes, and compare `edition_modified_at` with `previous_source_modified_at` to identify the two files. These timestamps do not tell us when the buyer edited a notice. Source data is made available under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).

Run `python scripts/collect.py` to refresh. The daily Pages workflow runs at 15:23 UTC. Manual dispatch accepts the optional boolean `refresh`; leave it off to republish retained data. Collection errors stop the job and preserve the previous deployment. The separate schedule guard checks only the Pages workflow and itself. Validated refresh data is committed with GitHub Actions' noreply identity. The existing CoolCode hub stores catalogue registration, independent schedule-watchdog targets and freshness checks.

```sh
node --test tests/*.test.mjs
python -m unittest discover -s tests -v
python scripts/build.py
python tests/browser_smoke.py
```

The browser check requires Playwright and Chromium. Set `CHROMIUM_EXECUTABLE` to use an installed Chromium. Builds require no production package dependencies or API keys. Tested pushes to main publish using GitHub Pages Actions.
