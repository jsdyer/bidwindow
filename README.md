# Bid Window

[Search CanadaBuys tender notices](https://coolcode.ca/bidwindow/) by delivery region, category, title, buyer, solicitation or notice reference.

<!-- coolcode:guide -->
Pick Nova Scotia under Delivery, then Buyer to see who is buying there. Choose a bar to open the notices, or let the tool pick one from your matches. Try Closing year to find dates decades away. Open a title to see the buyer’s instructions link, identifiers and related searches. Verify the current deadline with the buyer.
Archive scanning tenders checks English and French titles, with links to search for related contract disclosures.
Open Deadline history to see the share extended by buyer and follow each change to a closing time.
Search the U.S. solicitation sample by title, agency or notice ID. Filter by response date and open the official SAM.gov notice to check for amendments.
Open Canada & Chile and select a month to compare the two portals with the same month one year earlier. In Chilean regions, choose a buying office region to see how long bidders had.
<!-- /coolcode:guide -->

## Canada and Chile

The [Canada & Chile tab](https://coolcode.ca/bidwindow/chile/) compares each portal against its own previous year. Select a month or chart row, switch between counts and percentage changes, export the monthly series or share a link. Regional filters stay in the browser. A shared link includes the chosen filters in its fragment.

- [All CanadaBuys tender notices](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2/resource/5f1d6ffe-c038-407e-afbf-94b920286b40) covers open, expired and cancelled notices. Group distinct reference numbers by earliest publication month. The fiscal files omit still-open notices. Some non-federal buyers appear. Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).
- [ChileCompra’s open contracting index](https://datos-abiertos.chilecompra.cl/descargas/procesos-ocds) supplies the pagination total for each [monthly page](https://api.mercadopublico.cl/APISOCDS/OCDS/listaOCDSAgnoMes/2026/11/0/1). The month identifies the index period. Chile covers a different buyer population, including municipalities. These series measure portal activity. Avoid interpreting their ratio as relative market size, spending or awards. Exclude the current calendar month. For each series compute 100 × (count ÷ count a year earlier − 1) where a baseline exists.
- The separate [Open Contracting Partnership bulk registry, publication 144](https://data.open-contracting.org/en/publication/144) mirrors ChileCompra under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Read the compiled annual JSONL gzip file by line. Count one process per OCID with open procurement method and a nonnegative dated tender period starting in the file year by its modification date. Group by opening month and procuring entity address region. Calculate the difference between UTC calendar dates directly, using bins of 0–7, 8–14, 15–30 and 31+ days. Each percentage uses qualifying processes within the selected month and region. The registry can lag and include partial months, and this subset has a different denominator from the monthly index. No raw records or contact information are published.

## U.S. federal solicitations

Open [U.S. solicitations](https://coolcode.ca/bidwindow/us-opportunities/) in the navigation above the main tool.

GitHub Actions reads `SAM_GOV_API_KEY` for the [SAM.gov Get Opportunities API v2](https://open.gsa.gov/api/get-opportunities-public-api/). The collector asks for the first 100 solicitations posted over seven UTC calendar dates. The result count covers the provider's full query. The displayed sample is deduplicated by notice ID and can include closed notices. Follow a notice on SAM.gov to check its current status.

Run `python scripts/sam_opportunities.py` to refresh the public subset in `web/sources/sam-opportunities.json`. Use the notice ID and posted date for joins with other U.S. procurement tools. The Canadian browse counts and deadline history use CanadaBuys. Actions retains the latest successful U.S. capture on a daily refresh or a manual dispatch with `refresh` enabled.

## Coverage and dates

The [CanadaBuys tender dataset](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2) has separate open, new, fiscal-year and historical files. Bid Window reads the daily [open federal tender CSV](https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv). The file can include non-federal buyers. Check the buyer on each record. The wider CanadaBuys site also carries opportunities outside this file. The new-notices file follows a different update schedule. [PSPC source documentation](https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/soutien-support-eng.html).

Each listing has one distinct source reference. Search covers English and French titles, both identifiers, the buyer, category, notice type and listed delivery regions. Delivery labels are taken as supplied. Multiple regions and categories are preserved. The national label is not silently added to any province. Where a buyer URL is supplied, the tool also links to that posting. A CanadaBuys search using the solicitation or reference is available for every record. Always open the buyer’s latest documents to verify eligibility, deadline, time zone and submission instructions.

The daily list may still contain a closing date in the past, a standing request or a request for information. Windows operate on whole calendar dates, including the selected date. Times are printed in the file’s fixed UTC−05:00 zone year-round. The site's default date also uses that offset. A published amendment date alone does not identify a deadline change. The collector compares matching references and supplied closing times across successive distinct files; missing, added or removed references are not treated as changed deadlines. This covers observations retained since this tool launched. Archived commits can be inspected in Git. [Official field dictionary](https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/achatscanada-canadabuys-dd.xml).

[Browse buyers, regions and deadline changes](https://coolcode.ca/bidwindow/explore/) · [Delivery region guide](https://coolcode.ca/bidwindow/delivery-regions/) · [Closing time and amendment guide](https://coolcode.ca/bidwindow/closing-dates/) · [Capture metadata](https://coolcode.ca/bidwindow/data/status.json). The guides contain real matching examples and work without JavaScript. The CSV export includes all currently filtered references. Filtering runs locally. Following an internal link saves the current filters in that browser history entry for Back. The tool does not keep a separate search log. The results link includes the filters in its address, so opening or sharing it can expose search terms. Opening a CanadaBuys search sends the reference or solicitation to that destination. The standard CoolCode visitor counter receives the tool ID.

## Expand or customize

For Canada & Chile, edit the source URLs, START (YYYY-MM) or CHECK_DAYS in scripts/chile.py. Select an earlier month common to both series to expand history. Run `python3 scripts/chile.py` when due, then the tests and build below. Commit the validated `web/sources/chile.json` with your changes and push to main. The existing Pages workflow checks on the daily collection and on manual runs with refresh enabled. No API key is used. Every seven days it reads the complete CanadaBuys file, checks new and recent Chile index months and requests a new bulk edition if available. A new month triggers a full index review. The workflow keeps the previous comparison on collection failure and the previous dated bulk edition if the registry lags. The snapshot stores aggregates with separate check and source dates. Earlier editions remain in Git history.

The masthead and tab icon use the same local `web/mark.svg` on the search page and guides. Keep it in sync with the bidwindow icon in the CoolCode directory. Edit colours and responsive layout in `web/style.css`, then rebuild and run the browser checks below.

The chart counts distinct notice references once per displayed label. Multiple delivery regions or categories can overlap. Empty delivery labels have their own row. Other missing labels are omitted. Choosing a row replaces the corresponding filter and keeps the others. Closing years also replace an exact day. The 14-day view starts on the selected date, in the source offset. The long deadline view starts five calendar years ahead, using February 28 for a leap-day anniversary. The [long deadline guide](https://coolcode.ca/bidwindow/long-deadlines/) recalculates that threshold from the file date each build. A supply arrangement may invite qualifications for future work. A closing date cannot establish the length or value of an award.

Use `region`, `category`, `buyer`, `type`, `ref`, `window`, `published`, `asof`, `change`, `amended=1` and `query` in links. Set `by=region`, `buyer`, `category`, `type`, `day` or `year` with `#browse` to open a chart. Filter by `day=YYYY-MM-DD`, `year=YYYY` or `window=long`. Optional sort values are `newest`, `latest` and `buyer`. Try [Nova Scotia buyers](https://coolcode.ca/bidwindow/?region=Nova+Scotia&by=buyer#browse) or [far deadlines](https://coolcode.ca/bidwindow/?window=long&sort=latest#matches). The exact-reference filter stays narrow when a notice leaves the file and offers a CanadaBuys search. `change=moved`, `earlier` or `later` uses observed closing times. `published=7` or `30` counts back from the selected date. The homepage examples and counts are rebuilt from each saved file by `scripts/discovery.py`. Edit TOPICS there to change the suggested searches. Each suggestion needs a matching upcoming title. The dated homepage shortcuts anchor their windows to the source edition. An undated filter link uses the visitor’s current date at the source offset. Links always query the latest retained file. Region and category selectors derive from every current record. Adjust the source column mapping or category dictionary in `scripts/collect.py` when CanadaBuys changes them. Edit guide selections in `scripts/guides.py`. Add regression cases for source schema or date changes. This tool indexes notice metadata. It stores no attachments or personal procurement contact columns.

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

The archives focus is a title heuristic. It uses the selected source date and keeps today through the end of the listed day. Official notices control deadlines. Contract reference searches can be empty or ambiguous.

[Deadline history](https://coolcode.ca/bidwindow/#extensions) compares dated closing times for the same reference in consecutive distinct open-notice CSV editions. It excludes gaps and undated pairs. The first eight editions were reconstructed from the retained snapshots in Git. To reproduce that import in a separate full checkout without a ledger, run `python scripts/deadlines.py`. The collector extends the ledger automatically. Positive changes count as extensions even if later reversed. The denominator counts each comparable reference once. Buyer, title and link use the last dated appearance. Counts describe the sampled archive.
