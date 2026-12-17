# Outside the Line · Live evaluation, 17 December 2026

**The extra documents helped on the linked scenarios. Sending the entire prepared record offered no demonstrated advantage over BM25 retrieval.** This is a pilot on one project. It does not establish that any model requires a 4M-token context window.

**Follow-up** · [Read the blind discovery comparison](BLIND_RESULTS.md). Both methods recovered the same nine of ten planted omissions in every run. Full context produced fewer false alarms and BM25 returned more traceable corrections.

## Six new linked checks

These cases were designed after reading the original pilot. One trial of six questions per method. Always FLAG and always PASS each score 3/6.

| Evidence | Text pages | Input tokens per request | Correct per trial | Matched quotes | Correct with matched quote | Mean macro F1 |
|---|---:|---:|---|---:|---:|---:|
| Decision alone | 54 | 43,596 | 4 | 5 | 3 | 0.625 |
| BM25 + route maps | 20 | 17,353 | 6 | 6 | 6 | 1.0 |
| Prepared record + route maps | 418 | 278,813 | 6 | 4 | 4 | 1.0 |

The decision-only pass incorrectly flagged cases 4 and 6. On case 4, the agency response on chapter 28 PDF page 176 explains why ground treatment was unnecessary in the rock under the cove. Chapter 12B PDF page 21 still requires monitoring of the three buildings. On case 6, the traffic chapter on PDF page 76 distinguishes the existing high-visibility crossings from the ones awaiting upgrades. BM25 retrieved the necessary pages in this small set.

### Do the explanations cover both facts?

I checked each of the 18 explanations against the two primary facts in the question. The decision alone covered both in **2/6**, BM25 in **6/6** and the full record in **6/6**. This is a builder review after seeing the results. It measures whether the key points appear correctly. Additional details and citation accuracy need separate scrutiny.

For example, the decision-only answer to case 1 flagged the late truck but missed the modeled 11 PM end time. The full-record answer gave both times but pointed to decision page 39 instead of 37. In case 5 the full-record answer identified the correct two intersections and the shuttle, then added a through movement at Willow that the cited page 74 does not list. The replay shows each assessment and links to both reference pages with their availability in the request.

## Original 16 development checks

Three runs per method, each out of 16. The two quote columns aggregate 48 responses per method. Repeated questions are correlated. Constant FLAG scores 8/16, PASS scores 6/16 and REVIEW scores 2/16.

| Evidence | Text pages | Input tokens per request | Correct per trial | Matched quotes | Correct with matched quote | Mean macro F1 |
|---|---:|---:|---|---:|---:|---:|
| Decision alone | 54 | 43,734 | 16 / 16 / 16 | 40 | 40 | 1.0 |
| BM25 + route maps | 42 | 34,041 | 16 / 16 / 16 | 46 | 46 | 1.0 |
| Prepared record + route maps | 418 | 278,951 | 16 / 15 / 16 | 36 | 35 | 0.956 |

On trial 2 the full record produced FLAG for the lower noise wall with extra controls. The reference says REVIEW because evidence of acoustic performance is missing. A practitioner could reasonably ask for that evidence as a correction. That ambiguity limits how much can be inferred from a one-case difference.

## Protocol and caveats

- The five original PDFs contain 438 pages. The prepared text covers 418 pages, excluding the signature pages and 18 pages of front matter and commenter listings. Chapter 28 italic text was suppressed. Both relevant multimodal methods include chapter 5A map pages 11–13 as images. The other seven downloaded files were outside this comparison.
- The decision-only baseline sees 54 text pages. BM25 pools up to five complete pages per question. Each method answers all questions for that set in a single request. No answers or reference page hints from the key are in the payload. Cases are hand-authored, visible in the repository and not independently adjudicated.
- Savant 1.4 used low reasoning effort and a 24,576-token generation budget. [Machine-readable trials](public/replay.json) contain provider token counts, elapsed seconds, hashes and per-case responses. A separate high-effort full-record pilot scored 14/16, missing both REVIEW cases. The comparable runs use the same low setting across all methods.
- Macro F1 averages the reference classes present in each set. Quote match requires an exact contiguous sequence of at least eight words on the cited supplied page after whitespace normalization. This does not verify meaning or the correctness of each proposed remedy. The linked cases ask for multiple facts, but the schema accepts one citation.
- The generated archive audit returned no findings for 12 planted omissions on 275,435 input tokens at low reasoning effort. The first high-effort attempt stopped early and was not scored. A local join found all 12 using the generator's fixed structure. Do not rely on a negative model response to certify completeness.

## Recommendation

Keep the map and evidence replay. Repeat blind discovery on unfamiliar documents with a separate reviewer. Use a separately reviewed answer key and compare complete missing-item lists, false alarms and verified corrections under matched budgets.
