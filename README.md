# Bid Window

[Search open federal tender notices](https://coolcode.ca/bidwindow/) by delivery region, category, title, buyer, solicitation or notice reference.

<!-- coolcode:guide -->
Choose a delivery region or an exact reference to find a federal tender, then check its closing time, amendment number and original notice. Results use the CanadaBuys open file. National and unspecified delivery labels remain separate. Seven-day windows include the selected calendar date and use the source’s fixed UTC−05:00 time.
<!-- /coolcode:guide -->

## Coverage and dates

The [CanadaBuys tender dataset](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2) has separate open, new, fiscal-year and historical files. Bid Window reads the daily [open federal tender CSV](https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv). CanadaBuys also displays other governments' notices on its wider site. The new-notices file follows a different update schedule. [PSPC source documentation](https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/soutien-support-eng.html).

Each listing has one distinct source reference. Search covers English and French titles, both identifiers, the buyer, category, notice type and listed delivery regions. Delivery labels are taken as supplied. Multiple regions and categories are preserved. The national label is not silently added to any province. Where a buyer URL is supplied, the tool also links to that posting. A CanadaBuys search using the solicitation or reference is available for every record. Always open the buyer’s latest documents to verify eligibility, deadline, time zone and submission instructions.

The daily list may still contain a closing date in the past, a standing request or a request for information. Windows operate on whole calendar dates, including the selected date. Times are printed in the file’s fixed UTC−05:00 zone year-round. The site's default date also uses that offset. A published amendment date alone does not identify a deadline change. The collector compares matching references and supplied closing times across successive distinct files; missing, added or removed references are not treated as changed deadlines. This covers observations retained since this tool launched. Archived commits can be inspected in Git. [Official field dictionary](https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/achatscanada-canadabuys-dd.xml).

[Delivery region guide](https://coolcode.ca/bidwindow/delivery-regions/) · [Closing time and amendment guide](https://coolcode.ca/bidwindow/closing-dates/) · [Capture metadata](https://coolcode.ca/bidwindow/data/status.json). The guides contain real matching examples and work without JavaScript. The CSV export includes all currently filtered references. Search inputs stay in the tab. Only opening an external link sends its search reference to the destination. The standard CoolCode visitor counter receives the tool ID.

## Expand or customize

Update default query parameters in links (`region`, `category`, `window`, `asof`, `amended=1`, `query`). Region and category selectors derive from every current record. Adjust the source column mapping or category dictionary in `scripts/collect.py` when CanadaBuys changes them. Edit guide selections in `scripts/guides.py`. Add regression cases for source schema or date changes. This tool indexes notice metadata. It stores no attachments or personal procurement contact columns.

## Collection, tests and deployment

The repository retains a compressed UTF-8 JSON snapshot under `snapshots/`. The offline build expands it to `dist/data/notices.json`, publishes field counts and original CSV digest in `data/status.json`, and renders the guides and sitemap. `source_modified_at` is the file server’s Last-Modified timestamp. `checked_at` is the successful download time. Neither timestamp is refreshed by an offline build. Source data is made available under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).

Run `python scripts/collect.py` to refresh. The daily Pages workflow runs at 15:23 UTC. Manual dispatch accepts the optional boolean `refresh`; leave it off to republish retained data. Collection errors stop the job and preserve the previous deployment. The separate schedule guard checks only the Pages workflow and itself. Validated refresh data is committed with GitHub Actions' noreply identity. The existing CoolCode hub stores catalogue registration, independent schedule-watchdog targets and freshness checks.

```sh
node --test tests/*.test.mjs
python -m unittest discover -s tests -v
python scripts/build.py
python tests/browser_smoke.py
```

The browser check requires Playwright and Chromium. Set `CHROMIUM_EXECUTABLE` to use an installed Chromium. Builds require no production package dependencies or API keys. Tested pushes to main publish using GitHub Pages Actions.
