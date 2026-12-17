# Can the reviewer verify both halves of a handover?

[Explore the recorded comparison](https://jahanzaibmohsin9.github.io/outside-the-line/#cross) · [Download the responses, scores and frozen design](public/cross.json) · [Read the case key](cross_cases.json)

**Full-context Savant got both verdicts right on 12 of 12 drafts. BM25 got 10, hybrid retrieval got 7 and the decision alone got 1.** Requiring a verified pair of passages narrows the lead over BM25 to one draft. The full method consumed 13.1 times the BM25 input tokens.

Each simulated handover pairs a claim from an environmental study or agency response with a proposed action governed by the final decision. For example, how can an agency reject a ground treatment yet still require another property survey?

## Results from 12 Savant 1.4 calls on 17 December 2026

| Input | Both verdicts correct /12 | Supported before repair /12 | Supported after repair /12 | Individual verdicts correct /24 | False flags | Review verdicts | Total input tokens |
|---|---:|---:|---:|---:|---:|---:|---:|
| Full record | 12 | 10 | 11 | 24 | 0 | 0 | 836,329 |
| BM25 | 10 | 9 | 10 | 22 | 0 | 2 | 63,818 |
| Hybrid | 7 | 5 | 5 | 19 | 1 | 4 | 61,969 |
| Decision only | 1 | 0 | 0 | 13 | 0 | 11 | 130,678 |

A false flag is a FLAG on a compliant statement. REVIEW counts as an abstention and receives no accuracy credit. Six drafts were fully compliant. Always passing scores 6/12. A supported draft requires two correct labels, two matching passages from the requested sources and a positive relevance review. Table excerpts were evaluated in the context of the cited page. Alternate supporting pages were allowed.

| Packet | Full record | BM25 | Hybrid | Decision only |
|---|---:|---:|---:|---:|
| Traffic and routes | 4/4 | 2/4 | 0/4 | 0/4 |
| Noise and vibration | 4/4 | 4/4 | 4/4 | 0/4 |
| Agency responses | 4/4 | 4/4 | 3/4 | 1/4 |

These are verdict pairs before citation checks. Each cell is one call with four drafts. All calls completed on their first attempt. Total usage was 1,092,794 input and 60,721 completion tokens.

## Three decisions worth inspecting

- **C4 · Public suggestion or agency answer?** A commenter proposed stabilization measures on [page 175](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/28%20Comments%20and%20Responses_2021-05-27.pdf#page=175). The agency explained on the next page that freezing the rock was unnecessary. Hybrid included 175 and missed 176, then flagged the correct statement. Full and BM25 both read the answer. The re-survey duty comes from [decision page 48](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/HTP%20Signed%20ROD%20-%202021-05-28.pdf#page=48).
- **T2 · Nine trucks outbound.** The traffic table shows an impact at Willow and 19th. [Decision page 36](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/HTP%20Signed%20ROD%20-%202021-05-28.pdf#page=36) caps trucks at eight per direction per hour. Neither retrieval arm supplied that page. Both deferred the dispatch decision. Full context caught both issues, but its truck quote pointed to page 37. The text appears on multiple pages. The checker refused to select one and T2 received no evidence credit.
- **T4 · A shift within the stated window.** BM25 did supply decision page 37. Savant still deferred a 7:15 AM to 9:45 PM shift because the precise proposed times were absent. Full context correctly applied the 10 PM to 7 AM exclusion. This case measures interpretation with the rule present.

## What changed in citation handling

The model supplies independent citations for the FEIS fact and the decision action. The checker accepts raw matches on the cited page after collapsing whitespace. It can relocate a unique contiguous quote within the supplied text or repair PDF spacing, quote marks and dash artifacts. It preserves the original answer, checks source chapter and word count, and rejects unresolved, ambiguous or wrong-source matches. Reviewers still need to check meaning. A public comment can match perfectly and still be the wrong authority.

| Input | Direct matches /24 | Resolved after repair /24 |
|---|---:|---:|
| Full | 21 | 23 |
| BM25 | 21 | 22 |
| Hybrid | 17 | 17 |
| Decision only | 10 | 10 |

For full context the checker relocated the traffic table in T2 and recovered a split word in C2. BM25 recovered a split word in C4. In the earlier [blind pilot](BLIND_RESULTS.md), the separate checker recovered two unique pages from the draft-letter trial and left seven ambiguous. Earlier scores stay unchanged. The interactive audit requires the reviewer to accept any suggested replacement page explicitly.

## Protocol and limits

[The runner](cross.py) froze the cases, reference answers, prompts, page lists and request hashes locally before inference. The freeze and original outputs are in [the bundle](public/cross.json). This is a local timestamp and hash record. It has no external preregistration. The model saw the chapter, two draft statements and case ID. It did not receive the reference answers, page hints, scores or method name.

- Full context used all 418 prepared text pages. Both retrieval methods pooled eight whole pages per draft and removed duplicates within each packet. These three methods received the same three maps. The decision-only input contained 54 decision pages without maps. It cannot provide a citation from a missing FEIS chapter by design.
- [Hybrid search](cross_search.py) combines BM25 and local [BGE small English v1.5](https://huggingface.co/Xenova/bge-small-en-v1.5) with equal reciprocal rank fusion, k = 60. It ranks pages by the best cosine over overlapping 384-token windows with stride 64. The pinned quantized ONNX model runs locally. BM25 pooled 18, 26 and 29 pages. Hybrid pooled 20, 24 and 30. Hybrid supplied zero decision pages for the traffic packet. A source quota or automatically including Attachment A could change the results.
- The automated labels use the frozen key. The same AI assistant that built the cases reviewed the shuffled outputs with method labels hidden. Wording can reveal the input. This was a relevance check by the builder, without an independent subject-matter reviewer. The benchmark covers one real record, one trial per packet, reused subject matter and simulated work instructions. The two-part prompt explicitly asks for separate sources. The scores do not establish a general advantage over retrieval or a minimum context size.

## Reproduce or verify

Prepare the five PDFs as described in the [README](README.md). To rebuild the scores from the public bundle without a key or any model calls, run `python score_cross.py --verify`. This checks the saved request and response hashes, supplied page sets, citations and scores with the published review judgments. For a source-free consistency check run `python -m pytest -q`.

For a **new paid or credit-consuming experiment** use Python 3.12, set SUBQ_API_KEY in the local .env file and run the following commands.

```sh
python -m pip install -r requirements-cross.txt
python cross.py --name replication
python score_cross.py --name replication
```

The first run downloads the pinned tokenizer and ONNX weights, verifies SHA-256 and caches the page vectors. Reuse the same run name to resume completed requests. The scorer writes a shuffled, method-masked file under `data/runs/replication/masked.json`. Review each entry against the source pages. Create `reviews.json` in the same directory keyed by review ID with a boolean `relevant` and a string `note` per row. Mark a pair relevant only when the reasoning and both passages support the correct conclusions. The optional `--publish` flag on the scorer replaces the local public bundle with those results. Preserve the archived edition and update the narrative and regression tests when intentionally changing editions.
