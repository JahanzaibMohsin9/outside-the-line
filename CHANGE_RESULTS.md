# Where do the impacts move?

[Open the recorded review](https://jahanzaibmohsin9.github.io/outside-the-line/#change) · [Download the three protocols and raw runs](experiments/change.json.gz) · [Inspect the scored replay](public/change.json)

**Two intersections in both forecasts, with no overlap.** Change notice H-03 switches Hoboken from haul route 1 with on-site worker parking to route 3 with off-site parking. At 2:30–3:30 PM the two listings on 19th Street disappear. The new pair is 16th & Park and 15th & Willow. The morning construction peak also loses one listing. Neither scenario lists a 5–6 PM impact. The May 2021 study modeled 2025 conditions before mitigation. This is a simulated handover, not a current street forecast or an actual change to the project.

1. Compare [the original traffic summary](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/05A%20Traffic%20and%20Pedestrians_2021-05-27.pdf#page=69) with [the proposed scenario](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/05A%20Traffic%20and%20Pedestrians_2021-05-27.pdf#page=76). Inspect the withheld symbols under a forecast row.
2. Revisit [the response to Comment 90](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/28%20Comments%20and%20Responses_2021-05-27.pdf#page=98). It distinguishes the effect of the route from off-site worker trips and names the new pair. The record describes potential mitigation through signal timing.
3. Confirm [shuttle arrangements and crossing coordination](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/HTP%20Signed%20ROD%20-%202021-05-28.pdf#page=37). A less obvious dependency sits six pages later under [natural resources](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/HTP%20Signed%20ROD%20-%202021-05-28.pdf#page=43). The clearing and initial fill window also applies along the Option 3 corridor.

## What was blind

The reader received one notice and three output families. It did not receive a checklist of target items, the reference counts, answer passages, source page keys to find, negative control IDs or any of the six overview plates. Each trial permuted blocks of ten pages or comments with a fixed seed. The same selected units stayed in the same relative order across arms. Savant 1.4 used low reasoning effort, with three route images once per arm. The full input contains 456 text units from five documents, including all 233 numbered exchanges in the prepared Chapter 28 archive.

**The reference is independent of the model outputs.** It was frozen locally before any challenge calls. We studied this project previously, including its traffic tables. No independent human panel adjudicated the task. This measures blind enumeration inside a familiar archive. It cannot establish generalization to a second project.

| Reference | Positive key | Negative controls |
|---|---|---|
| Forecast | 5 changes in membership across 14 map IDs and five periods. The [symbol reader](plates.py) compares dashed circles on PDF 97 and 102. An ID outside a table counts as unlisted. | 65 unchanged cells, including unlisted cells. |
| Decision | 4 newly applicable actions across three subject areas. Two crossings, a shuttle and a seasonal restriction. | 4 unchanged or unrelated clauses covering truck volume, night hours, street parking and Penhorn Creek. |
| Agency replies | 7 numbered records explicitly referencing the new truck route or parking arrangements. Each requires review, not necessarily correction. | 6 lookalikes, including a rail shuttle and an unrelated alignment also called Option 3. |

The [source audit](change_audit.py) rechecks the accepted passages and signed sentences through PDFium against the government files, separately from the prepared prompt text. We visually checked the two traffic plates against their extracted sets. Explicit phrase matching plus review distinguishes routing from unrelated uses of the same words. This is a bounded inventory. The key is not an assessment of every possible environmental consequence.

## Recorded results

**The clarified full reader found 48/48 across three orders.** Three specialists found 43/48 with roughly a third of the input. They tied in the first two orders. In order 3 the traffic specialist cited both correct pages but supplied sequential IDs 1–5 instead of Map IDs 7, 8, 18 and 19. The entire five-item difference comes from that single response. Clarified BM25 tied the full reader on both completed orders. The clarified two-pass reader also matched it in the one order run. This is evidence for a useful one-call workflow. It does not establish a general accuracy advantage over retrieval.

Each cell gives supported items out of 16. Totals, rejected rows and mean input tokens include only completed orders. The archived raw results include all partial responses and transport failures. A dash indicates no scheduled call within the remaining allowance.

| First experiment | Order 1 | Order 2 | Order 3 | Completed | Rejected | Mean input |
|---|---:|---:|---:|---:|---:|---:|
| Full | 11 | 0 | Read timeout | 11/32 | 11 | 288,922 |
| BM25 | 16 | 7 | Connect timeout | 23/32 | 0 | 99,496 |
| Dense | 10 | 0 | Connect timeout | 10/32 | 10 | 99,816 |
| Hybrid + decision | 0 | 5 | 11 | 16/48 | 10 | 99,587 |
| Two-pass hybrid | 10 | 15 | — | 25/32 | 8 | 132,225 |
| Split and merge | 4 | 16 | Partial 11 | 20/32 | 10 | 290,230 |

The original full reader identified the correct location, direction and peak in all ten changes across its two completed orders. It missed every exact page pair. In order 2 it returned only traffic rows, leaving out the other two families. This prompted the exploratory format clarification. The partial third split recovered 11 items across the three responding packets, with the traffic request timing out. Across attempted orders, counting missing outputs as zero, the original full arm scored 11/48, BM25 23/48, dense 10/48 and split 31/48.

| Clarified follow-up | Order 1 | Order 2 | Order 3 | Completed | Rejected | Mean input |
|---|---:|---:|---:|---:|---:|---:|
| Full | 16 | 16 | 16 | 48/48 | 1 | 289,013 |
| Three specialists | 16 | 16 | 11 | 43/48 | 5 | 100,617 |
| BM25 | 16 | 16 | Read timeout | 32/32 | 0 | 99,587 |
| Two-pass hybrid | 16 | — | — | 16/16 | 0 | 132,346 |

The full reader's extra third-order row was a second quote from the same parking and shuttle sentence. Both the off-site parking fragment and the shuttle action were returned. Only the first qualifying span gets credit. Counting the third BM25 timeout as an unanswered batch gives 32/48 attempted. The first two orders are the fair paired comparison. BM25 had every keyed source and used about 66% fewer input tokens. The full reader and BM25 each used one call. The two-pass reader used two, and the specialist system used three.

**No designated negative control was flagged** by any returned selection. That is narrower than zero false positives. For instance the wrong-site IDs 1–5 were outside the 7–20 Hoboken grid. They count as rejected outputs.

Across all stages, 40 calls returned complete responses with 3,845,833 reported input tokens. Six connect timeouts and two read timeouts account for another 1,095,171 tokens reserved against the cap. The combined budget charge of 4,941,004 is conservative and is not a billing statement. Three failed connection attempts were retried successfully with identical requests. No completed response was retried. The remaining allowance could not fund the final two-pass repeats. The clarified two-pass run reused the first planning call, counted once for spending and included in both per-method costs.

## Interpreting the comparison

Each order is a repeat on the same 16 items and 75 controls. A silent reader earns zero hits even when it triggers no controls. Rejected rows include duplicate findings, unsupported items, wrong IDs, and citations with extra or missing text. Unlisted incorrect IDs are rejected even when they do not trigger one of the 75 designated controls. No credit for a guess outside the input.

- Traffic requires the exact ID, period, direction and both numeric summary page keys. The UI also reports location changes without citation requirements and a diagnostic for keys embedded in longer strings. These diagnostics were added after observing output format errors.
- A duty must identify the signed page and provide an 8–45 word quote contained in one keyed sentence after stripping punctuation, whitespace and case. The scorer counts distinct sentences. It cannot verify that the selected fragment alone conveys the whole action. The replay displays the complete sentence and preserves extra selections.
- Replies require one of the frozen local passage numbers within the correct Comment. The anchor list is deliberately strict. Review after freezing found additional relevant parking language at 77.13, 78.19 and 90.36. These passages support the same inventory and are useful for reviewers. They do not change the frozen grading.
- The primary retrieval arms use four queries, a 96k estimated text budget, entire pages and complete numbered exchanges. Dense uses BGE-small with max chunk cosine. Hybrid combines BM25 and BGE through reciprocal rank fusion, pins the whole decision and expands adjacent study pages. Two-pass adds a 32k planning call before reranking with requested keys and new queries. Split reads every text unit once in four packets and unions the results. Each arm uses the same maps. Actual input includes prompts, images and schema.
- Follow-up readers received explicit instructions to put only page keys in the before and after fields and to finish all requested families. The three specialists get separate schemas, a 30k hybrid traffic selection, the whole decision and 23k of hybrid-ranked replies. The later BM25 and two-pass checks use the exact same clarified full-reader prompt with the original search inputs. Two-pass cost includes its original planning call, shared across the two evaluations.

## Reproduction

Run the following from the repository. Offline verification needs the ordinary Python requirements. Original-backed verification also needs the matching five PDF files, prepared library, and packages in requirements-cross.txt.

~~~sh
python verify_change.py
python -m pytest -q tests/test_change.py
# With original PDFs and prepared library
python change_audit.py
python verify_change.py --originals
~~~

For a new paid replication, use a fresh checkout with the matching edition and a SubQ key. The first command freezes the protocol locally without API calls. Run the three paid stages in order. The runner reserves a conservative amount for each in-flight or failed request. Completed calls use reported input tokens. Running the pack command replaces the local experiment and replay.

~~~sh
python change.py
python change.py --run
python change.py --run --follow
python change.py --run --matched
python verify_change.py --pack --originals
~~~

The artifacts include local timestamps, SHA-256 fingerprints, source selections and raw model replies. Hashes allow consistency checks. They do not establish independent timestamp attestation. No PDF files or credentials are required for the published replay.
