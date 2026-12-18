# Which public reply answers this question?

[Open the recorded desk](https://jahanzaibmohsin9.github.io/outside-the-line/#inbox) · [Inspect the per-question results](public/inbox.json) · [Examine the mixed queue inputs and responses](experiments/inbox.json.gz)

**Start with F41.** A caller remembers asking for individual flood protection if a perimeter scheme falls behind. In Trial 1, Savant with query-expanded retrieval cited “Comment noted.” In the original record the answer comes in the very next passage. The full reader cited the commitment to asset-specific protection in New York. See [Chapter 28, PDF page 190](https://railroads.dot.gov/sites/fra.dot.gov/files/2021-05/28%20Comments%20and%20Responses_2021-05-27.pdf#page=190). Switch to Trial 2 to see expanded retrieval recover it.

**Now try F31.** A business owner asks how customers will get through. The key expects the response to the store owners in Comment 115. All three full reads chose language about maintaining access in Comment 136. It is a plausible answer to the issue, but it is filed under a different comment. Exact provenance and usefulness can disagree.

## Mixed queue · 52 follow-ups

The work is to identify the comment and the specific answer passage for each of 52 shuffled follow-ups. The main metric awards a point for an accepted pair that was actually in the reader’s input. The model never receives the key. We froze the reference list before these calls. We designed this workload after the two earlier tests below, using all their questions. This is a replay of known material on one project. It is not a held-out evaluation.

| Savant 1.4 input | Calls per queue | Covered / 52 by trial | Exact answers / 52 | Exact total | Input tokens per queue |
|---|---:|---|---|---:|---:|
| All 233 exchanges | 1 | 52, 52, 52 | 48, 50, 51 | 149/156 | 131,671 |
| Hybrid, 96k source budget | 1 | 45, 45, 45 | 45, 44, 45 | 134/156 | 99,196 |
| Savant query expansion + hybrid, 96k | 2 | 51, 50, 51 | 50, 49, 49 | 148/156 | 100,704–100,737 |
| Separate hybrid search, 12k per follow-up | 52 | 35 | 34 | 34/52 | 660,291 |

Full context recovered 15 more answers than one-call hybrid search. Against the strongest batch alternative it finished **one answer ahead**, using about 31% more input tokens and one fewer model call per queue. Expanded search won the first trial. Both methods missed cases. Full context was correct on 48 of the same 52 questions in every trial, expanded search on 47. The three trials repeat the same items and cannot establish a general accuracy advantage. All 64 mixed-queue calls delivered completed answers after connection failures were resolved.

**Coverage** counts questions for which at least one accepted passage was in the reader's input. If the reader returns an absent passage, even a correct guess receives zero. F41 illustrates why evidence availability matters. For F23, the full model had the right page but twice selected the passage after the one specifying the study boundary.

**Sensitivity to grading.** Using only the original reference for each question, without the mixed queue’s predeclared alternates, gives 135 full versus 134 expanded. A broader, exploratory reading could also accept 39.49 for F22, 136.6 or 136.10 for F31, 198.14 for F42 and 222.21 for F48. These address similar facts or concerns in other passages. Under that interpretation full and expanded both reach **153/156**. The comparison in the app keeps the frozen key. The evidence does not support a claim of decisive superiority over query expansion.

### What arrives with the answer?

Select **Answer + opening** and open F30. A reviewer often needs to see the request that prompted the reply. The extra view counts a correct selection only when the opening passage of the selected comment was also in the input.

| Input | Paired evidence by trial | Total |
|---|---|---:|
| Full | 48, 50, 51 | 149/156 |
| Hybrid | 39, 38, 39 | 116/156 |
| Expanded | 44, 43, 42 | 129/156 |
| Separate searches | 16 | 16/52 |

This is a **post-hoc source availability check**. The first passage can be only part of the original request. The score does not establish that the model used the opening. A simple lookup by returned comment number can restore it for any correct selection, bringing these figures back to the exact-answer totals. The app implements this lookup for the recorded examples and labels it. Exporting a note includes the reference and its opening, all recorded selections and the experiment hash.

## Earlier tests, including retrieval wins

### 28 paraphrased requests

[Source questions and anchors](callbacks.tsv) · [Frozen runs](experiments/callbacks.json.gz)

We searched complete exchanges, with no passage splitting for retrieval. The strongest alternative used Savant to route each question from a 60-word preview of every record. A second call read whole exchanges chosen by the router, filling the balance of a 64k source budget with hybrid picks.

| Input | Covered by trial | Exact pairs / 28 | Output-limit failures |
|---|---|---|---:|
| Full | 28, 28, 28 | 25, 25, 24 | 0 |
| BM25 32k | 8, 8, 8 | 0, 0, 0 | 3 |
| Dense 32k | 15, 15, 15 | 13, 0, 0 | 2 |
| Hybrid 32k | 12, 12, 12 | 0, 0, 0 | 3 |
| Hybrid 64k | 16, 16, 16 | 0, 0, 0 | 3 |
| Hybrid 96k | 22, 22, 22 | 0, 0, 0 | 3 |
| Preview router + whole records | 28, 28, 28 | 25, 25, 25 | 0 |

The router beat full context 75 to 74. Both located all 28 original comment numbers in every trial. Fourteen requests exhausted the 12,288-token generation allowance. The protocol counts these incomplete batches as zero. Their finish status and usage are recorded, with no partial text scored. Their scores do not measure the quality of completed answers. No output-limit failure was retried.

### 24 details from inside replies

[Source questions and anchors](details.tsv) · [Frozen runs](experiments/details.json.gz)

This set asks for figures or conditions inside the agency response. The reader has a 24,576-token generation allowance. We also switched to passage retrieval and tested technical query reformulation. All 24 model calls finished.

| Input | Exact pairs / 24 by trial |
|---|---|
| Full | 23, 20, 21 |
| BM25 32k | 15, 15, 15 |
| Dense 32k | 15, 15, 16 |
| Hybrid 32k | 19, 19, 19 |
| Hybrid 64k | 21, 21, 21 |
| Hybrid 96k | 23, 23, 23 |
| Savant expansion + hybrid 64k | 21, 22, 22 |

Hybrid 96k won 69 to 64. Its input included every target. The early key excluded some genuinely equivalent replies, including the Hoboken lighting rule in 168.10. We preserved that original scoring and added known equivalents to the later mixed queue before running it.

## What the model saw

The prepared [May 2021 record](README.md#evidence) excludes the opening pages of Chapter 28 and filters italic attributions. The experiment uses the 233 complete numbered exchanges, Comments 3 through 235. We split these into 2,747 locally numbered passages at punctuation before a capital letter. This preserves PDF extraction quirks including broken words, headers and footnotes. Each citation therefore includes a PDF page link. Passage numbers are local to this reader. The model generates integer references. The server extracts the quoted text deterministically.

All questions are simulated paraphrases written from the source and all have an answer. This does not test rejection of unrelated requests. These text-only runs use a different input from the 418-page, three-map handover audit. The model is the same in each arm, with low reasoning effort. Both the mixed and details tests use the larger generation allowance.

- BM25 uses the local keyword ranker. Dense search uses the pinned quantized BGE small English model, maximum cosine over overlapping windows. Hybrid adds reciprocal ranks with constant 60. Query expansion uses a separate Savant call with only the questions, then fuses original and rewritten BM25 and dense lists. The reader sees the original questions.
- Pooling cycles through each question at the same rank before advancing and skips already selected or oversized units. Inputs go back into source order. Source budgets are estimates using o200k_base on units. Headers, the questions and the schema add overhead. The cost columns use provider-reported input tokens, including the rewrite.
- The independent run gives each question its own 12k hybrid selection, with 52 calls total. Its aggregate input exceeds the full reader's by a factor of five. No question can benefit from another question’s retrieved passages. This comparison ran once.
- Each arm's original inputs and scores have been preserved. We did not test every possible reranker, multi-hop agent or index. In particular, including neighboring passages or using the known structure of the comment archive could improve retrieval.

## Reproduce without API charges

Prepare the documents per the [README](README.md#evidence). Use the same Python environment and run

```powershell
python -m pip install -r requirements-cross.txt
python inbox.py verify
python inbox.py rerank
python -m pytest -q
```

Verification rebuilds prompts from recorded selections and the local source, checks request and response hashes, recomputes scores and compares the demo. Reranking also recomputes indexes, query expansion rankings from saved rewrites and estimated costs. It can download the pinned BGE files and tokenizer data. Neither command calls Savant. The three gzip files contain UTF-8 JSON with manifests, rankings, recorded requests' hashes, responses, usage and scores. Hashes establish internal consistency only.

For a fresh billable run in a separate checkout with a server key, run `python callbacks.py run`, `python details.py run`, `python inbox.py run` and `python inbox.py individual` sequentially. The programs resume from the ignored run directory. `python inbox.py package` replaces the local public artifacts. Review new responses and authored conclusions before publishing. The local accounting guard is an estimate calibrated for this dataset and model.

**Run accounting.** The three tests produced 112 terminal responses using 4,478,195 reported input tokens, including the 14 output-limit stops. Eight additional connection attempts timed out before receiving model responses. They were repeated once with unchanged requests. The saved runs retain those failures. Counting an additional 266,000 estimated tokens for those attempts gives a conservative total of 4,744,195. Actual billing for failed connections is unknown.
