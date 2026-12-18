# Can a reviewer trust the route change?

[Compare routes](https://jahanzaibmohsin9.github.io/outside-the-line/#impact) · [Inspect all six route responses](public/atlas.json) · [Inspect all eighteen draft responses](public/stress.json)

Keep Route 3. Move worker parking off site. In the 2:30–3:30 PM construction peak, the study goes from zero affected intersections to two, 16th & Park and 15th & Willow. In the commuter peak that follows, both scenarios show zero. The [signed decision, PDF 37](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/HTP%20Signed%20ROD%20-%202021-05-28.pdf#page=37) also calls for shuttle transportation to off-site parking. Neither the route nor the time alone answers the handover question.

These are 2025 model scenarios in the May 2021 study, before mitigation. [Chapter 5A, PDF 96](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/05A%20Traffic%20and%20Pedestrians_2021-05-27.pdf#page=96) projects that signal changes could mitigate the traffic impacts. The schematic does not predict current street conditions.

## How the app catches a wrong site

In the planner select **See a wrong-site result**. For Route 1 on-site parking in the morning construction peak, Savant returned IDs 2, 3 and 4 and cited a Tonnelle Avenue table. The Hoboken diagram gives ID 8, 19th & Park. **Compare the original symbols** highlights that cell. The shift brief uses the independently read Hoboken result for all five disputed periods. It records which values were replaced and includes the hash of the model response.

1. Savant 1.4 gets page-keyed text plus three route-map images. It returns affected ID sets for six scenarios across five windows, source keys, decision rules and possible conflicts. The prompt asks about conflicting labels without identifying the affected page. It excludes the answer key and rendered table crops.
2. A separate [reader](plates.py) checks the original Chapter 5A file hash, renders PDF pages 97–102, locates grid lines and classifies 345 symbols by gaps around each circle. It finds 19 dashed circles in 12 of 30 sets. Unexpected geometry or uncertain symbols stop the build. This code assumes the specific edition, layout, row order and legend. It is independent of model output, but both methods read the same study.
3. The [checker](verify_atlas.py) requires an exact set of distinct IDs. An unknown is different from an empty set. The display uses the first full-record response, selected in the design before the trials. It substitutes the symbol result for any mismatch. Coordination rules use reviewed decision passages. The UI distinguishes a confirmed model value from a fallback. Confirm both with project staff.

## Two questions for the document authors

- **Which route?** [PDF 99, Table 5A-64](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/05A%20Traffic%20and%20Pedestrians_2021-05-27.pdf#page=99) names Option 3 in the title and Option 2 inside the table. The title agrees with the numeric summary on PDF 76 and the order of the tables. We grouped by title. The label difference was known to the builder before the runs. All three full trials and two focused trials flagged it.
- **How many lane groups?** [PDF 69, Table 5A-42](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/05A%20Traffic%20and%20Pedestrians_2021-05-27.pdf#page=69) shows a single westbound left entry in the morning construction column and a total of one intersection and two lane groups. Compare the narrative on PDF 66. Full trial 2 raised this question even though it abstained on every ID set. One movement could represent more than one lane group. We leave the count open and count intersections only.

Both can be inspected under **2 findings** with the original printed evidence and the model's words. Neither is an official correction.

## When the smaller input did better

| Savant input | Exact sets / 30 | Exact nonempty / 12 | Exact sets plus both page keys / 30 | Input tokens per call |
|---|---|---|---|---:|
| 418 prepared pages | 25, 0, 30 | 10, 0, 12 | 0, 0, 30 | 278,714 |
| Decision + 80 other pages | 30, 30, 30 | 12, 12, 12 | 30, 30, 30 | 94,792 |

The focused input kept all 54 prepared decision pages and added pages round-robin from four hybrid BM25/BGE rankings covering the task, traffic summaries, mitigation and obligations. Both arms got the same maps, question and schema. Each row shows three identical-input calls in order. The strict source check requires the exact numeric summary key and route figure key. A sentence containing a valid page among several references fails this check. The first full run failed all six source-key checks. The second returned 30 unknowns. The focused arm was more reliable for this tightly specified question. The set scores exclude the five separate obligation checks and the free-text conflict field.

## Repeating the cross-document challenge

[Open the comparison](https://jahanzaibmohsin9.github.io/outside-the-line/#cross) and expand **What if retrieval always gets the whole decision?** The original [four-input comparison](CROSS_RESULTS.md) remains intact. A tougher follow-up gives retrieval every prepared decision page and the top eight BM25 pages per factual claim within its named study chapter. Both methods receive all three maps.

| Same 12 drafts three times | Full record | Decision + chapter search |
|---|---:|---:|
| Both verdicts correct by trial | 12, 12, 11 | 9, 12, 12 |
| Drafts returned | 36/36 | 33/36 |
| Both verdicts correct | 35/36 | 33/36 |
| Also matched both quotes by original automatic rules | 21/36 | 27/36 |
| With additional document-specific lookup, exploratory | 28/36 | 30/36 |
| Input tokens per 12 drafts across three calls | 836,329 | 189,150 |

The three missing drafts came from one incomplete four-draft reply. Retrieval was correct on every returned pair. The apparent full-context lead depends on scoring missing drafts zero. Each arm uses three packets per trial. The original three full calls count as trial 1. The other 15 calls are new. These repeated drafts are correlated and the follow-up was designed after seeing the first comparison.

**What changed in the citation check?** The original procedure accepts a quote at the correct cited source or a unique repair across supplied text. The same language can appear in a study and in the decision. After inspecting failures, we tried a second lookup restricted to the document the question actually requires. No extra page, reference answer or expected page number enters this search. It permits the same PDF normalization as the original matcher. It leaves ambiguous matches unresolved. For example, full trial 2 cited noise chapter page 41 for N1. The same words occur on decision page 45. The app shows every additional candidate beside its original citation.

This is a post-hoc sensitivity analysis. Text matching cannot establish whether a clause supports the action. No new human relevance grades were assigned. Keep these automatic counts separate from the reviewed scores in the original comparison.

## Run accounting

The 15 new draft calls and six route calls returned usage for **3,360,626 input tokens**. The three earlier full-record draft calls were reused. This total is for saved responses only. One draft request and two exploratory requests had been interrupted without saved responses and were resumed from the same frozen inputs. Actual billable usage on interrupted or failed attempts is unknown.

A separate [open-ended consistency review](reconcile.py) asked for up to six discrepancies without naming any topic. The full response stopped before completion and the focused request failed after about ten minutes. Neither yielded a complete record, so there is no score for that experiment. The two findings shown in the planner come from the separate traffic-specific prompt.

## Verify without using API credits

Follow the [source preparation instructions](README.md#evidence) with the matching May 2021 originals. Use the original 05A filename prefix. With the Python environment active, run

```powershell
python -m pip install -r requirements-cross.txt
python verify_atlas.py
python stress.py verify
python score_cross.py --verify
python -m pytest -q
```

The checks rebuild request bodies using the recorded page selections, compare hashes and rescore responses. The route check also regenerates table crops and classifications. Hashes check consistency with the recorded files. They cannot independently authenticate who ran an experiment.

For new, billable trials, `python atlas.py` and `python stress.py run` use the configured key and skip completed requests in their run directories. Fresh hybrid selection downloads the pinned ranking model. Work in a separate copy before using `python verify_atlas.py --publish` or `python stress.py package`, which replace the local evidence files. Review new results and all authored commentary before sharing a rebuild.
