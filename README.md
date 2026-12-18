# Outside the Line

**The forecast still lists two intersections. Both streets have changed.**

[Review change H-03](https://jahanzaibmohsin9.github.io/outside-the-line/#change) · [Check the blind experiment](CHANGE_RESULTS.md) · [Open the single-file app](demo/Outside-the-Line.html)

A construction reviewer has one simulated change notice and five government documents. Which forecasts, commitments and earlier public replies need another look? Outside the Line connects the traffic analysis, the signed decision and the agency responses. The review pairs Savant 1.4 with an independent reader for the traffic symbols in the original PDF.

1. Open **Change test**. At 2:30–3:30 PM, compare Route 1 with on-site parking to Route 3 with off-site parking. Switch to the evening commute. The two afternoon impacts disappear.
2. Select **Reply 90**, then **Shuttle**. Inspect **Clearing window** for a route condition filed under natural resources. Select a forecast to compare the withheld symbols on the original pages.
3. Open **Compare readers** to switch between the first experiment and the clarified follow-ups. The default review replays the clarified full reader in order 1. The export includes every reference item and flags model omissions for review.

The clarified full reader found **48/48** supported items across three orders in one request per order. Three specialist searches and reads found **43/48**. Clarified BM25 tied on both completed orders at **32/32**, with roughly a third of the input. Its third request timed out. The original full prompt scored **11/32** across completed orders. The [report](CHANGE_RESULTS.md) preserves the original test, the follow-ups, timeouts and 75 negative controls.

![Hoboken parking change and the signed conditions to revisit](change.png)

## Community callbacks

**A resident asks if the project will protect individual entrances from flooding. Search finds “Comment noted.” The answer is one passage farther down.**

[Open the community callbacks](https://jahanzaibmohsin9.github.io/outside-the-line/#inbox) · [Read the measured results](CALLBACK_RESULTS.md) · [Explore the route planner](https://jahanzaibmohsin9.github.io/outside-the-line/#impact)

Outside the Line gives a Hudson Tunnel reviewer two ways to check what the project actually promised. Recover a response for a resident or check what belongs in a construction handover. Both workflows connect Savant's selection to the original record.

![Callback F41 with the flood protection response above the retrieved acknowledgement](callbacks.png)

## Find the missing reply in 30 seconds

1. Start on **F41** in Trial 1. Expanded search cited the acknowledgement. The full chapter reader identified the next passage on PDF page 190. Switch to Trial 2 to see expanded search recover it.
2. Select **Answer + opening**, then **30**. The retrieval reader found the answer about restoration of industrial sites. Open **Recover missing opening** to see the original concern that was missing from its input.
3. Try **31**. The full reader cited plausible language under a different comment. Export the callback note to inspect the competing references.

One Savant request read 233 complete numbered exchanges for 52 simulated follow-ups. In three repetitions full context located **149/156** answer passages, query-expanded retrieval **148/156** and hybrid retrieval **134/156**. One run of 52 separate searches recovered **34/52**. Full context used 31% more input tokens than expanded retrieval, which needed two calls per batch. A broader grading rule ties them. [See all three studies, earlier retrieval wins and scoring limits](CALLBACK_RESULTS.md).

## Construction handover

**Keep the truck route. Move the parking lot. Which two intersections change, and what has the project promised to do?**

Outside the Line turns the May 2021 Hudson Tunnel record into a handover a construction reviewer can check. SubQ Savant reads 418 prepared pages and three maps in one request. Pick a scenario, inspect the printed evidence and export a shift brief. Or audit a fictional draft for missing obligations, including three historic buildings outside a 200-foot monitoring zone.

**[Compare routes in the live demo](https://jahanzaibmohsin9.github.io/outside-the-line/#impact)** · [Open the handover map](https://jahanzaibmohsin9.github.io/outside-the-line/) · [Download standalone HTML](demo/Outside-the-Line.html) · [Evidence and results](IMPACT_RESULTS.md)

![Route 3 comparison showing two intersections added by moving worker parking off site](impact.png)

### Compare two parking plans

1. **Compare routes** opens on Route 3 at the afternoon construction peak. Moving parking off site adds two modeled impacts before mitigation, at 16th & Park and 15th & Willow. Click **Printed table** to see both symbols. Open **Worker shuttle** for the decision text.
2. Choose **See a wrong-site result**. Savant pulled IDs from another staging area. An independent check of 345 printed symbols keeps those IDs out of the exported brief.
3. Open **2 findings**. The original table title and column header name different routes. Inspect the page and Savant’s original warning. **Export shift brief** preserves the uncertainty.

In [six recorded runs](IMPACT_RESULTS.md), focused retrieval was more consistent at extracting this matrix. The full record did better on first-pass verdicts across different chapters. We keep the misses, abstentions and conflicting source labels visible.

GitHub Pages serves the standalone file. To run it offline, save the HTML with **Download raw file** and open it in a browser. Recorded runs, cropped table evidence, the map and exports work without installation or an API key. Full PDF links need internet access or the local server with originals.

## Cross-document challenge · Contextmaxxing · #BuiltWithSavant

**[Compare four Savant inputs](https://jahanzaibmohsin9.github.io/outside-the-line/#cross)** · [Results and limitations](CROSS_RESULTS.md) · [Recorded evidence](public/cross.json)

Twelve simulated drafts pair a study claim with a proposed action. Full-context Savant got both verdicts right on **12/12**, BM25 on **10/12**, hybrid retrieval on **7/12** and the decision alone on **1/12**. Requiring two verified passages and a relevance check gave **11, 10, 5 and 0** after repair. Full context used 13.1 times the BM25 input tokens. One project, one run per packet and method.

Try **C4** and switch to **Hybrid**. The retrieved page quotes a public suggestion. The agency's reply on the next page changes the answer. Then open **T2** with the full record to see a correct verdict lose evidence credit because the truck cap appears in multiple places and the cited page is wrong.

**Repeatability check.** Expand **What if retrieval always gets the whole decision?** Full context got 35/36 verdict pairs right versus 33/36 with the decision plus chapter search. Retrieval omitted three drafts and got every returned pair right. It also had more pairs with two matching quotes, 27 versus 21. Trace the additional decision passages side by side in the [follow-up](IMPACT_RESULTS.md#repeating-the-cross-document-challenge).

## Audit the handover in one minute

[Open the map](https://jahanzaibmohsin9.github.io/outside-the-line/) · [Six blind trials](BLIND_RESULTS.md) · [Scoring protocol](blind_protocol.json)

![Hoboken map showing three buildings outside the draft monitoring zone](preview.png)


1. Select **Route 3**. Park Avenue stays active and a new crossing appears. The map uses three local rules. The route lines, footprints and distances are schematic.
2. Click **Hudson Tea Buildings → Inspect Savant’s finding**. This opens the separate recorded Route 3 handover. Compare the proposed addition with the highlighted passage on decision page 48 and choose **Accept change**.
3. Open **Read 4 nearby clauses**. Find the requirement to re-survey affected properties after a threshold exceedance. All six model runs missed it. Use **Add clause to review**, then **Export review**. The export identifies the reviewer addition separately from Savant’s changes.
4. Try **Hourly truck limit**. The quoted words occur on four other pages. Inspect the matches, select decision page 36 and accept or set aside the correction. **Compare all six trials** opens the complete blind evaluation.

![Recorded Savant audit with source text and review controls](audit.png)

## What Savant did

One `subq-savant-1.4` request received **418 prepared text pages, three maps and one fictional handover**. The full-record trial shown here used 278,846 input tokens. No retrieval step, target count or list of missing commitments was supplied to that request. Savant returned 11 proposed corrections. The audit shows trial 3 because it contains an auditable citation error, a named exception and a wall setback beyond the original key. The excerpt highlight, alternate-page search and nearby sentences are deterministic checks run after inference.

Across three repetitions per method, full context and BM25 each recovered the same nine of ten planted omissions every time. I counted **zero false alarms with full context and six with retrieval**. Retrieval had more discoveries with matching quotes on supporting pages, 25 versus 18. One full-record run cited draft letters throughout. The [report](BLIND_RESULTS.md) includes the grading decisions, additional valid corrections and sensitivity checks. This is one builder-reviewed pilot. It does not demonstrate that retrieval generally fails or that a 4M-token context is necessary.

The proposed handover is fictional. No omission is alleged in the real project. Confirm all obligations with the original documents and qualified project staff. The demo does not determine compliance.

## Run locally

Tested with Python 3.12 and Node 24. In PowerShell from this directory, run

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm ci
npm run build
.\.venv\Scripts\python.exe server.py
```

Open [Outside the Line](http://127.0.0.1:8841). If Python dependencies are installed in the active environment, `npm start` also works. The server listens only on loopback. This is a single-user app. Avoid exposing it to the Internet.

## Run your own handover

With all five PDFs prepared and a server key available, open **Savant audit → New audit**. Supply one work package per line, up to 26 lines and 12,000 characters. The server sends one full-record or BM25 request when you click **Send to Savant**. The live result is separate from the recorded example. Switching tabs within the app preserves your work. Export before refreshing or running a new live audit.

The review checks 8–20 word quotes against the supplied page. A mismatch blocks acceptance until you select an exact alternate source. Checking word overlap does not establish meaning. Nearby clauses are candidate sentences from the next seven fragments on the same page, filtered by length and obligation words. They can be unrelated, conditional or already covered. The reviewer decides whether to add them. Run `python review.py` with the matching local extracts to regenerate the saved display excerpts without a model call. The source extracts and key stay outside the demo.

To rebuild the standalone file, run `npm run demo` after installing dependencies. It writes `release/Outside-the-Line.html`. The standalone file includes third-party runtime and font notices.

## Replay the evidence without a key

Open **Replay Savant results** to inspect actual recorded calls, navigate the cases, compare each verdict with its reference rationale and inspect supporting pages. Select **6 linked checks** for the Hudson Tea ground treatment example. The always-FLAG and always-PASS references use the actual label distribution. A green result means the label was correct. The text match is scored separately. For each linked check, open both reference pages and compare the explanation with the builder review. The notes in `reason_review.json` are keyed by the SHA-256 digest of each recorded answer set. Changed answers will have no inherited review.

[Read the experiment report](RESULTS.md) · [Inspect recorded results](public/replay.json)

## Blind discovery

[Open the blind replay](http://127.0.0.1:8841/#blind) or choose **Replay Savant results → Blind discovery**. Open the draft, select a trial, expand any correction to see both answers, and inspect their original PDF citations. The full answer lists include false alarms. The recorded pilot uses one synthetic handover on a known project. Only the model was blind to the key. The builder wrote and reviewed it.

[Report](BLIND_RESULTS.md) · [Inputs and scoring rules](blind_protocol.json) · [Six recorded calls](public/blind.json) · [Review decisions](blind_reviews.json)

To run a **fresh** comparison, prepare the five PDFs and key as described below. The first command sends three requests per method to SubQ. The run directory is local. An unchanged restart skips completed calls.

```powershell
python blind.py --name replication
python score_blind.py --name replication --preview
```

The runner saves the fixed draft, answer key, scoring rules, time, page sets and request hashes before sending any calls. The prompt includes only the task instructions, selected pages, three maps and the draft. Each request returns an open list of proposed changes. The two methods run concurrently with one outstanding call each. Each method repeats the same input three times. The API can return different answers on each repeat.

Review new answers against the fixed key before scoring. Create a separate JSON object following [blind_reviews.json](blind_reviews.json), keyed by the response hashes from the preview. Each array has one object per finding in order. Use `tags` for the matching target IDs. Append `+` when the cited supplied page supports that change. The scorer checks the quote separately. Split distinct obligations within a finding into multiple tags. Use `alarm` or `extra` with a written `note` for incorrect or additional valid findings. An empty answer receives an empty review list. Reusing a grade for changed model output fails the hash check.

```powershell
python score_blind.py --name replication --reviews replication_reviews.json --output data/runs/replication/results.json
```

To reproduce the shipped totals without a key or PDFs, run `python -m pytest -q tests/test_blind.py`. The offline test recomputes totals from stored findings, citation-match flags and review labels. A fresh exact-text check requires the matching page extracts. The supplied JSON includes model answers and excerpts, with no full PDFs.

## Try the map

1. Start with Route 2 at 200 ft. Click the highlighted buildings and open section 12B.9.4. The closest point is about 260 ft away. Moving the slider to 260 ft triggers review because it cannot establish coverage of the entire group.
2. Add all three buildings to the draft. Select Route 3. Park Avenue stays active and a new crossing appears.
3. Open the new crossing and add it. Export the checklist as CSV. Switching back disables the conditional item and retains its state if the route is restored. Reset restores the original draft.

These three checks run locally in the browser. Refreshing clears the editable draft and unsaved live results. Download live results before closing the page. The bundled replay remains available.

## How Savant is used

Put a SubQ key in an untracked `.env` file alongside `server.py` as `SUBQ_API_KEY=your_key`, or set the environment variable before starting. Refresh after editing the file. The browser never receives the key. Runs send selected data to SubQ and can incur charges. No service calls are made automatically. See [model details](https://docs.subq.ai/using-the-api/models/) and [data retention](https://docs.subq.ai/using-the-api/data-retention/).

- **Benchmark → Archive audit** works without any PDF. [Download the input](http://127.0.0.1:8841/api/archive) to inspect it. One `subq-savant-1.4` request receives 8,640 shuffled records spanning 1,440 fictional work packages. Savant must connect package, site and ticket identifiers, distinguish proposals and withdrawn drafts from approved work, and find missing actions across signed documents. A deterministic scorer compares package/rule pairs with a separate 12-omission key. It scores exact pairs, not the quality of explanations. This is a synthetic stress test with a regular structure. A purpose-built join algorithm can also solve it.
- **Check the current map draft** sends the draft or a custom scenario in one request. The notes option uses short paraphrases of the record for connectivity tests. With five PDFs loaded and selected, the backend sends extracted text from all readable pages plus images of the three route maps. Savant returns a verdict, explanation, page identifier and excerpt. Text match means the returned excerpt appears on that supplied page with whitespace normalized. It does not verify that the excerpt supports the reasoning.
- **Benchmark → 16 case comparison** runs three sequential requests using the same model and scenarios. The first uses the decision alone. The second uses BM25 to select the top five whole pages per question, deduplicates them, and includes route images when available. The third supplies all evidence. This is a lexical baseline. The expected labels and reasons are excluded from the prompts. Results include model-reported input tokens, elapsed time, cited text, pages provided and per-case labels. Both the archive and comparison offer JSON export.

The API uses [Chat Completions](https://docs.subq.ai/endpoints/chat-completions-api/) with strict JSON Schema. The comparison is a pilot on known cases, not evidence of superiority over retrieval. The recorded results use low reasoning effort with a 24,576-token generation limit and bounded 429/5xx retries. Timings include server latency and retries. Comparison runs used the same model and settings. There is no seeded decoding guarantee.

## Evidence

The [FRA collection](https://railroads.dot.gov/environmental-reviews/hudson-tunnel-project/environmental-impact-statement), [EPA entry 20210067](https://cdxapps.epa.gov/cdx-enepa-II/public/action/eis/details?eisId=331681) and [project archive](https://www.hudsontunnelproject.com/FEIS/) list the original documents. Source availability varies. Follow the links in Sources and attach the matching PDFs manually. The demo includes cropped traffic tables and selected excerpts. Full files are not bundled. The displayed 438 pages are the expected total.

| Document | PDF pages | What to check |
|---|---:|---|
| [Record of Decision](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/HTP%20Signed%20ROD%20-%202021-05-28.pdf) | 56 | Attachment A, especially traffic and vibration |
| [5A](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/05A%20Traffic%20and%20Pedestrians_2021-05-27.pdf) | 108 | Maps on PDF pages 11–13 and crossings on page 76 |
| [12A](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/12A%20Noise_2021-05-27.pdf) | 45 | Conditional noise controls |
| [12B](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/12B%20Vibration_2021-05-27.pdf#page=21) | 22 | Monitoring exception in §12B.9.4 |
| [28](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/28%20Comments%20and%20Responses_2021-05-27.pdf) | 207 | Response to comment 193 |

Place the five May 2021 EPA files in the ignored `docs/` directory and run `python prepare_docs.py` from the project directory. Alternatively use **Sources → Attach** for each file. The included script and upload handler skip decision pages 34–35 and Chapter 28 pages 1–18 and suppress italic attribution spans in the remaining Chapter 28 text. Page identifiers stay unchanged. The original PDF links open unmodified local copies only on the loopback server when the matching files exist. No PDFs or keys are bundled in the source ZIP.

Use only trusted, cleared copies. This edition-specific filter is not guaranteed anonymization. Inspect the local extracts and the map images before submitting. Personal or confidential information must be removed. The app checks page count and text availability, not authenticity. Remove deletes the local extract, leaving the original PDF intact. Other chapters in the source directory are ignored.

## Reproduce the comparison

With the project environment active, a configured key and the source pack prepared, run the following commands. These are live requests and may incur charges. Save copies of any existing replay before rebuilding it.

```powershell
python bench.py --trials 3 --name measured
python challenge.py
python publish_replay.py
npm run build
```

The first command stores completed trials in `data/runs/measured` and skips identical completed runs on restart. Use a fresh experiment directory for changed inputs. The second stores the six-case exploration under `data/runs/challenge`. The replay builder reads the two directories, plus the optional archive result in `data/runs/archive-low.json`. To regenerate the archive result, run Benchmark → Archive audit and save the downloaded JSON at that path. Rebuilding the replay writes a local file. Inspect excerpts before sharing results. The model receives the scenario text without labels, source hints or reference rationales. Each method processes all questions in one call. Metrics include recall, confusion matrix, macro F1 over classes present in the references, and exact text matches after whitespace normalization. Measured timing varies with API load. The web interface runs a single comparison per method.

## Verification

Run `python -m pytest -q` with the project environment. Tests check file handling, the archive key via a separate join, request construction, malformed responses and citation matching. They use mocked model replies. For desktop and mobile checks, run the server, install Playwright with `python -m pip install playwright` and `python -m playwright install chromium`, then run `python tests/browser_check.py`. After `npm run demo`, run `python tests/desk_check.py` to verify both the local and offline audit, alternate citations, manual additions and exported decisions. A local Chrome headless shell can be specified with `CHROMIUM_PATH`.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The bundled SVG is derived from street, building, park, rail and shoreline geometry. To regenerate, place OSM XML extracts for bounding boxes `-74.045,40.753,-74.019,40.765` and `-74.045,40.746,-74.019,40.753` in `data/site0.osm` and `data/site1.osm`, then run `python basemap.py`. The shoreline selector uses the way ID from the original extraction and may require adjustment for later editions.

Interface built with React, Vite, TypeScript, Lucide icons, Inter and IBM Plex Mono via Fontsource. Backend uses FastAPI, Uvicorn, httpx, PDFium via pypdfium2, Pillow and python-dotenv. License notices are supplied with the installed packages. Reference materials are credited above. No affiliation with the project sponsor is implied.
