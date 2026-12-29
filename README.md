# Bid Window

[Search CanadaBuys tender notices](https://coolcode.ca/bidwindow/) by delivery region, category, title, buyer, solicitation or notice reference.

<!-- coolcode:guide -->
Compare the typical time to bid for construction and services. Switch from Median to Average to see how requests with very distant closing dates change the picture. Pick two categories or open their notices, latest closing first.
Which two notices named the Mounties as end user? Choose between a carriage, a helicopter and a kennel truck box. Check the original wording, then look through all 408 notices from that contracting department in the December 26, 2026 file.
Pick Nova Scotia under Delivery, then Buyer to see who is buying there. Choose a bar to open the notices, or let the tool pick one from your matches. Try Closing year to find dates decades away. Open a title to see the buyer’s instructions link, identifiers and related searches. Verify the current deadline with the buyer.
Open a Shared Services Canada notice and choose Who has won contracts from this buyer? to rank suppliers by reported award value in Contract Patterns. These awards cover the department and can involve unrelated work.
Archive scanning tenders checks English and French titles, with links to search for related contract disclosures.
Open Deadline history to see the share extended by buyer and follow each change to a closing time.
Search the U.S. solicitation sample by title, agency or notice ID. Filter by response date and open the official SAM.gov notice to check for amendments.
Open Canada & Chile and select a month to compare the two portals with the same month one year earlier. In Chilean regions, choose a buying office region to see how long bidders had.
Open Canada & Nigeria to see how often buyers allowed more than a month. Pick a duration to follow across years and change either buying method to see how the mix affects the results.
Open Bid challenges to trace a Canadian International Trade Tribunal procurement file. Choose One bond, two bidders for a paired dispute or What did the court do? to compare selected judicial reviews. The year filter finds matching publications and each file includes its full saved sequence.
<!-- /coolcode:guide -->

## How long do bidders get?

[Compare calendar spans](https://coolcode.ca/bidwindow/long-deadlines/) from the publication date to the listed closing date. The two buttons use the same current CanadaBuys snapshot. Median takes the middle value, or the midpoint of the two middle values. Average adds the calendar spans and divides by the number of notices, rounded to a tenth of a day. The gap compares the displayed values. Each bar starts at zero and uses the larger of the two displayed spans as its scale. Counts include each distinct notice once in every listed category. Exclude missing or reversed dates, retain same-day notices and flag spans of at least 3,650 days. Links lead to the latest search in that category, including any undated notices.

A snapshot overrepresents long-running entries. A supply arrangement or a request for information can have a different purpose from a single contract tender. These spans describe the dates in the file. Check the original notice for eligibility and time remaining. For an example, in the December 28, 2026 file, Services had a 41-day median and an 898-day rounded average, while Construction had a 55-day median and a 370.3-day average. Future files can change the ordering. The ordinary build runs `scripts/span_compare.py` against the retained capture. The first two categories in its ordering are the starting comparison. The buttons, selectors and bars use those summaries locally.

## Who was it for?

Try [the Mounties](https://coolcode.ca/bidwindow/?desk=mounties#order-desk), [Parks Canada](https://coolcode.ca/bidwindow/?desk=parks#order-desk) or [Natural Resources Canada](https://coolcode.ca/bidwindow/?desk=resources#order-desk). Pick two drawings or open the answer. **Check the original wording** supplies the title, tender type, publication date, exact end user, description excerpt, reference and solicitation link. The illustrated choices are CoolCode sketches. They do not depict specific models. The game scores exact matches to the end user field. Each answer link adds `.show` to the round key. It omits guesses and search text.

The [December 26, 2026 extract](https://coolcode.ca/bidwindow/sources/orders-2026-12-26.json) contains all 408 of the 968 notices with the English contracting name `Department of Public Works and Government Services (PSPC)` in that day's [CanadaBuys open tender file](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2). Select the English end user name to check other requests for that organization. Each row counts once. We trim outer whitespace, keep combined entries together and leave the 21 blank entries unspecified. Eleven rows name the RCMP alone. Openings, awards, fulfilled orders and purchases are different things. The dated extract makes no claim about current status. The live search above the puzzle continues to use the daily file.

For example, look up `WS5967400952-Doc5967443537` and `WS5791878547-Doc5856904474` in `referenceNumber-numeroReference`. Both list the RCMP in `endUserEntitiesName-nomEntitesUtilisateurFinal-eng`. The English descriptions specify one Landau carriage for Ottawa and up to 27 builds on RCMP-supplied trucks for police dogs, with delivery to Edmonton. The helicopter notice names the Canadian Coast Guard and asks for information. Compare `contractingEntityName-nomEntitContractante-eng`, `noticeType-avisType-eng` and `tenderDescription-descriptionAppelOffres-eng`. Only selected excerpts are retained. The archive search runs locally. An external lookup sends the public identifier to CanadaBuys.

## Search and save Canadian notices

The quick filters recalculate counts against the other selections. Closing dates look forward from the selected date. Publication dates look back. Each seven-day range includes the selected date. **Future closings only** compares the full listed closing time with the visitor’s clock when the view runs, even when following a dated link. It excludes undated entries. The default sort puts upcoming times first when browsing the current source date. A future timestamp alone cannot confirm eligibility or that bidding is still open.

Expand a title for the original closing and the equivalent time in the browser’s time zone. [CanadaBuys data support](https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/soutien-support-eng.html) specifies a fixed UTC−05:00 offset year-round. **Add to calendar** exports a single transparent event in UTC for a future closing. The file includes the reference and CanadaBuys lookup. It contains no alarms or subscription and will not update. Check with the buyer for amendments.

**Save** keeps the reference, solicitation, title, buyer, closing time and edition on this device under `coolcode:bidwindow:saved-v1`. On return, Saved compares each original time against the entire latest CanadaBuys file by exact reference. A missing record may have left the published file for several reasons. The saved CSV distinguishes original values from current ones, including missing records. Removing the last item clears the storage key. If storage is blocked, changes last only until reload. There are no accounts, background checks or notifications.

Canadian searches run locally. Navigating can retain the selections in that history entry for Back. Copy link and chart or results links include active filters and search text in their address. Do not share a link containing sensitive terms. Opening a CanadaBuys search sends the solicitation or reference to CanadaBuys. The history view links to individual changes with `?historyRef=REFERENCE#extensions` and can filter by buyer, title or reference. The timeline sums only observed changes, including reversals. Expand the file dates to inspect successive source editions and UTC check times.

### Buyer links

[Shared Services Canada notices](https://coolcode.ca/bidwindow/?buyer=department%3Assc-spc#matches) use reviewed CanadaBuys buyer names for the federal department code. The buyer filter combines the exact names in `departments` in `web/model.mjs`. Choosing an individual published name still limits the results to that name. The buying office can act for other organizations. Only the code and ranking travel to [Contract Patterns](https://coolcode.ca/contractpatterns/recipients/#buyer=ssc-spc&rank=value). Check new codes against the Canadian award file and update the receiver’s supported list in `web/recipients/model.mjs` when enabling return links.

[Bid challenges](https://coolcode.ca/bidwindow/challenges/)

## Bid challenges

Compare two publication files side by side, including when they were found under different searches. A results link preserves the selected file IDs and filters. The CSV always follows the active filters, independently of the comparison.

Run `python3 scripts/challenges.py` to check the [Tribunal's English procurement publication index](https://decisions.citt-tcce.gc.ca/citt-tcce/p/en/nav_date.do) when seven days have elapsed. The daily workflow does this without a key. Starting at 2016, we keep only publication metadata and original item links. Each annual set must match its published count and contain unique item numbers before replacing the snapshot. The two latest years refresh. A refusal, truncated response, changing page count or previously listed item going missing keeps the prior edition for review. The challenges page flags an index older than 11 days and links directly to the Tribunal. This warning applies to the decision index separately from current CanadaBuys notices. Years without any entries can fail the completeness check until the first publication. Earlier captured years remain frozen. Dates and document categories follow the index. An exact, possibly combined file label defines a group. An unlabeled row stands alone. No automatic tender matching or outcome classification is attempted.

The [2023–24 procurement review](https://www.citt-tcce.gc.ca/en/publications/2024-annual-report-procurement-reviews) informs the four selected cases. The [2024–25](https://www.citt-tcce.gc.ca/en/publications/annual-report-fiscal-year-ending-march-31-2025) and [2025–26](https://www.citt-tcce.gc.ca/en/publications/annual-report-fiscal-year-ending-march-31-2026) reports provide dated judicial review examples and closed-case counts. The latter also supplies a ten-year series of complaints received. These are separate, reviewed annual figures, never extrapolated from the index. Judicial review outcomes concern tribunal decisions and do not identify contract winners. Charts, filter terms and selections travel in the URL fragment. Searches run locally. CSV exports cover only matching publications, or the annual figures separately.

## Canada and Nigeria

The [Canada & Nigeria tab](https://coolcode.ca/bidwindow/nigeria/) compares the shares lasting 0–7, 8–14, 15–30 or 31–365 calendar days. Select a year, method or bar, export all years with the chosen methods or share a view. The opening example chooses the year with the largest product of the two eligible counts to favour substantial samples on both sides. Missing years have no percentage. Each bar uses all eligible records in that country, year and method selection as its denominator.

- [Nigeria’s Bureau of Public Procurement](https://data.open-contracting.org/en/publication/64) publishes NOCOPO contracting records under the [ODC Public Domain Dedication and Licence](http://nocopo.bpp.gov.ng/license). The Open Contracting Partnership mirrors the [all-time compiled JSONL gzip file](https://data.open-contracting.org/en/publication/64/download?name=full.jsonl.gz). Count a process once by OCID when it contains a tender. Use tenderPeriod.startDate, tenderPeriod.endDate and procurementMethodDetails. The generic procurementMethod can say open even when the detailed label describes direct procurement. A missing label is shown as Unspecified.
- Use the CanadaBuys complete file linked below, once per distinct notice reference. Calculate spans from publication to closing and use the English procurement method. Omit references with conflicting dates or methods from this chart. The monthly Canada & Chile comparison still uses earliest publication. The two countries' labels, rules and buyer coverage differ.
- Subtract dates as printed without a time zone conversion. Keep spans of 0–365 days that opened in 2007 or later (the year of Nigeria's Public Procurement Act) and closed by the file date. Report exclusions for missing dates separately. This avoids counting future closings and multi-year lists as ordinary windows. Recorded closing dates can include amendments. The registry documents inconsistent dates. Older Nigerian tender dates can predate upload by years. Gaps and sparse years prevent inferences about all procurements, trends in competition or national spending.
- Inputs stay in the browser. The CSV includes the filtered aggregate counts and source links. No contacts, bids or supplier information are stored.

## Canada and Chile

The [Canada & Chile tab](https://coolcode.ca/bidwindow/chile/) compares each portal against its own previous year. Select a month or chart row, switch between counts and percentage changes, export the monthly series or share a link. Regional filters stay in the browser. A shared link includes the chosen filters in its fragment.

- [All CanadaBuys tender notices](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2/resource/5f1d6ffe-c038-407e-afbf-94b920286b40) covers open, expired and cancelled notices. Group distinct reference numbers by earliest publication month. The fiscal files omit still-open notices. Some non-federal buyers appear. Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).
- [ChileCompra’s open contracting index](https://datos-abiertos.chilecompra.cl/descargas/procesos-ocds) supplies the pagination total for each [monthly page](https://api.mercadopublico.cl/APISOCDS/OCDS/listaOCDSAgnoMes/2026/11/0/1). The month identifies the index period. Chile covers a different buyer population, including municipalities. These series measure portal activity. Avoid interpreting their ratio as relative market size, spending or awards. Exclude the current calendar month. For each series compute 100 × (count ÷ count a year earlier − 1) where a baseline exists.
- The separate [Open Contracting Partnership bulk registry, publication 144](https://data.open-contracting.org/en/publication/144) mirrors ChileCompra under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Read the compiled annual JSONL gzip file by line. Count one process per OCID with open procurement method and a nonnegative dated tender period starting in the file year by its modification date. Group by opening month and procuring entity address region. Calculate the difference between UTC calendar dates directly, using bins of 0–7, 8–14, 15–30 and 31+ days. Each percentage uses qualifying processes within the selected month and region. The registry can lag and include partial months, and this subset has a different denominator from the monthly index. No raw records or contact information are published.

## U.S. federal solicitations

Open [U.S. solicitations](https://coolcode.ca/bidwindow/us-opportunities/) to search by title, agency or notice ID, filter and export matches, or choose a day in the response calendar. The comparison date defaults to the current UTC date. Day filters use the date as printed in the notice. Details also show device time when a time zone offset is supplied. A warning flags responses dated before posting. U.S. filters are recorded in the URL and are included when visitors reload or share.

GitHub Actions reads `SAM_GOV_API_KEY` for the [SAM.gov Get Opportunities API v2](https://open.gsa.gov/api/get-opportunities-public-api/). The collector asks for the first 100 solicitations posted over seven UTC calendar dates. The result count covers the provider's full query. The displayed sample is deduplicated by notice ID and can include closed notices. Follow a notice on SAM.gov to check its current status.

Run `python scripts/sam_opportunities.py` to refresh the public subset in `web/sources/sam-opportunities.json`. Use the notice ID and posted date for joins with other U.S. procurement tools. The Canadian browse counts and deadline history use CanadaBuys. Actions retains the latest successful U.S. capture on a daily refresh or a manual dispatch with `refresh` enabled.

## Coverage and dates

The [CanadaBuys tender dataset](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2) has separate open, new, fiscal-year and historical files. Bid Window reads the daily [open federal tender CSV](https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv). The file can include non-federal buyers. Check the buyer on each record. The wider CanadaBuys site also carries opportunities outside this file. The new-notices file follows a different update schedule. [PSPC source documentation](https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/soutien-support-eng.html).

Each listing has one distinct source reference. Search covers English and French titles, both identifiers, the buyer, category, notice type and listed delivery regions. Delivery labels are taken as supplied. Multiple regions and categories are preserved. The national label is not silently added to any province. Where a buyer URL is supplied, the tool also links to that posting. A CanadaBuys search using the solicitation or reference is available for every record. Always open the buyer’s latest documents to verify eligibility, deadline, time zone and submission instructions.

The daily list may still contain a closing date in the past, a standing request or a request for information. Windows operate on whole calendar dates, including the selected date. Times are printed in the file’s fixed UTC−05:00 zone year-round. The site's default date also uses that offset. A published amendment date alone does not identify a deadline change. The collector compares matching references and supplied closing times across successive distinct files; missing, added or removed references are not treated as changed deadlines. This covers observations retained since this tool launched. Archived commits can be inspected in Git. [Official field dictionary](https://donnees-data.tpsgc-pwgsc.gc.ca/ba2/ac-cb/achatscanada-canadabuys-dd.xml).

[Browse buyers, regions and deadline changes](https://coolcode.ca/bidwindow/explore/) · [Delivery region guide](https://coolcode.ca/bidwindow/delivery-regions/) · [Closing time and amendment guide](https://coolcode.ca/bidwindow/closing-dates/) · [Capture metadata](https://coolcode.ca/bidwindow/data/status.json). The guides contain real matching examples and work without JavaScript. The CSV export includes all currently filtered references. Filtering runs locally. Following an internal link saves the current filters in that browser history entry for Back. The tool does not keep a separate search log. The results link includes the filters in its address, so opening or sharing it can expose search terms. Opening a CanadaBuys search sends the reference or solicitation to that destination. The standard CoolCode visitor counter receives the tool ID.

## Expand or customize

**Who was it for?** Edit `web/order-desk.json`. Add a round with a distinct lowercase slug, a label and question, the exact target end-user cell, and three unique references with two exact matches. Each item is a list of reference, symbol ID in `web/orders.svg`, label, explanation and a short exact excerpt from the English description with whitespace collapsed. Choose retained excerpts when using the current file. Set `rowsPerPage` to control the archived search. Preserve the existing file and round keys for earlier links. The pinned extract is independent of scheduled refreshes.

To reproduce the December extract, supply the original CSV matching `csv_sha256` from the [retained snapshot](https://github.com/jsdyer/bidwindow/blob/63dfc539b99d06865dbe5ce5043e65f5f9316d25/snapshots/open.json.gz). The rolling CSV changes daily. Run the following with the reviewed file and compare the output. The extractor refuses to overwrite a file. It verifies the input digest, all matching references and retained fields and every selected excerpt. It omits contact fields, addresses and all other description text.

```sh
git show 63dfc539b99d06865dbe5ce5043e65f5f9316d25:snapshots/open.json.gz > /tmp/bidwindow-dec26.json.gz
python3 scripts/order_desk.py /path/to/dec26.csv /tmp/bidwindow-dec26.json.gz /tmp/bidwindow-orders.json
cmp /tmp/bidwindow-orders.json web/sources/orders-2026-12-26.json
```

Verify any new extract separately before adding a new dated file, matching configuration and archive digest. Keep earlier rounds tied to their own edition. Run the tests, build and browser checks below, commit only reviewed files, then push to main for Pages.

Edit `web/settings.mjs` to change the number of initial results and chart rows. Use positive integers. Add a shortcut by appending an entry such as `{field:'window', value:'30', label:'30-day closings', icon:'month'}`. Use an existing single-select ID and option value. Counts follow the entire notice file even if only one page is visible. Use `future=1` for an upcoming-only link. See `web/clock.mjs` for time conversion and calendar export, `web/saved-model.mjs` for shortlist comparison, and `web/chile/period.mjs` for shared period navigation. Interface changes require no data refresh. Run the offline checks below, preview the build, and push tested source changes to `main` to deploy.

For Canada & Nigeria, adjust BULK or CHECK_DAYS in scripts/nigeria.py and the shared date filters in scripts/bid_periods.py. All years and new method names appear automatically. The existing daily Pages workflow and dispatch with refresh enabled check both portals weekly. The scripts/nigeria.py step streams changed editions and keeps its prior web/sources/nigeria.json on failure. The scripts/chile.py step computes Canadian windows from the same complete file used for monthly counts, saving canada_periods in web/sources/chile.json without downloading that file twice. To run locally when due use `python3 scripts/nigeria.py` and `python3 scripts/chile.py`, test and build as below, commit the changed snapshots and code, and push to main. Git preserves earlier captures.

For Canada & Chile, edit the source URLs, START (YYYY-MM) or CHECK_DAYS in scripts/chile.py. Select an earlier month common to both series to expand history. Run `python3 scripts/chile.py` when due, then the tests and build below. Commit the validated `web/sources/chile.json` with your changes and push to main. The existing Pages workflow checks on the daily collection and on manual runs with refresh enabled. No API key is used. Every seven days it reads the complete CanadaBuys file, checks new and recent Chile index months and requests a new bulk edition if available. A new month triggers a full index review. The workflow keeps the previous comparison on collection failure and the previous dated bulk edition if the registry lags. The snapshot stores aggregates with separate check and source dates. Earlier editions remain in Git history.

The masthead and tab icon use the same local `web/mark.svg` on the search page and guides. Keep it in sync with the bidwindow icon in the CoolCode directory. The original crane illustration is `web/blueprint.webp`. The shared palette, navigation and typography live in `web/structure.css`, with the Canadian search in `web/desk.css`. Locally served DM Sans and Plus Jakarta Sans include their OFL notices under `web/fonts/`. Rebuild and run the browser checks below after changes.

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

### Independent tribunal check

If the procurement index check is stale, the optional CoolCode source collector
can read the two rolling annual CITT indexes using the same public metadata
parser and completeness rules. It sends only yearly counts and digests. Both
years must match the saved publication records exactly before the reviewed
date can advance. A new year, new decision or correction requires a full
review or regular import. No PDF, case title, party name or credential travels
in the receipt.

The watchdog App alone may dispatch the receiver on main. It validates the
receipt, runs the project tests and builds the site before committing only
the tribunal snapshot. The standard Pages workflow publishes it. Pin
`scripts/challenges.py` and `scripts/vps_recovery.py` in the homepage
source-recovery installer. Run the normal offline tests including
`python3 -m unittest discover -s tests -p test_vps.py` before deployment.
