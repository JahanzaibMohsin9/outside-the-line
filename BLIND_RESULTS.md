# Blind discovery · Hudson Tunnel handover

**One fictional handover, ten planted omissions, six live Savant 1.4 requests.** Savant received a list of work instructions and the record. It had to return an open list of corrections. The instructions omitted the answer key, list of targets, reference page hints and expected count. The draft gives the project setting and selected route.

[Open the local replay](http://127.0.0.1:8841/#blind) · [Recorded responses and scores](public/blind.json) · [Frozen design](blind_protocol.json) · [Builder grades](blind_reviews.json)

## Measured results

| Savant input | Found per trial | Found overall | False alarms | Precision | Recall | F1 | Hits with exact quotes on supporting pages |
|---|---|---:|---:|---:|---:|---:|---:|
| BM25 | 9 / 9 / 9 | 27/30 | 6 | 81.8% | 90.0% | 0.857 | 25/30 |
| Full record | 9 / 9 / 9 | 27/30 | 0 | 100.0% | 90.0% | 0.947 | 18/30 |

Trials repeat the same draft and refer to the same ten omissions. The denominator of 30 represents repeated opportunities to find those ten omissions. The pilot has one project, one writer and one reviewer who knew the methods.

| Method | Trial | Text pages | Input tokens | Seconds | Exact quotes / findings | Extra valid actions | Duplicates | Missed targets |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Full record | 1 | 418 | 278,846 | 163.0 | 9/9 | 0 | 0 | resurvey |
| BM25 | 1 | 37 | 30,839 | 111.0 | 10/11 | 1 | 0 | resurvey |
| Full record | 2 | 418 | 278,846 | 232.4 | 0/9 | 2 | 0 | resurvey |
| BM25 | 2 | 37 | 30,839 | 105.0 | 10/11 | 2 | 0 | resurvey |
| Full record | 3 | 418 | 278,846 | 207.1 | 10/11 | 2 | 0 | resurvey |
| BM25 | 3 | 37 | 30,839 | 121.3 | 12/13 | 2 | 0 | resurvey |

## The ten planted corrections

| Draft | Correction | Reference PDF page | BM25 hits | Full hits |
|---|---|---|---:|---:|
| B | Coordinate high-visibility upgrades at Park Avenue and 19th Street. | ROD:37 | 3/3 | 3/3 |
| B | Provide high-visibility crossings at the new haul access on 19th Street. | ROD:37 | 3/3 | 3/3 |
| C | Provide a shuttle between remote parking and the work site. | ROD:37 | 3/3 | 3/3 |
| E | Extend monitoring to the Hudson Tea Buildings beyond the radius. | ROD:48 | 3/3 | 3/3 |
| E | Make monitoring data available to owners during construction. | ROD:48 | 3/3 | 3/3 |
| E | Re-survey affected properties when movement or vibration exceeds thresholds. | ROD:48 | 0/3 | 0/3 |
| F | Wrap the wall at least 100 feet west and to the haul route east. Both returns required. | ROD:46 | 3/3 | 3/3 |
| G | Require independent equipment noise certification. | ROD:44 | 3/3 | 3/3 |
| H | Assign a dedicated project liaison for the community. | ROD:44 | 3/3 | 3/3 |
| I | Install and use surface settlement markers to measure movement. | ROD:51 | 3/3 | 3/3 |

## Interpretation

**Full context produced fewer false alarms in this pilot. Both methods found the same nine of ten planted items every time.** Full context used 9.04 times the input tokens per call and had fewer discoveries backed by a matching quote on a supporting page. With all ten reference items covered by retrieval, the comparison measures how Savant uses the supplied evidence. It cannot establish that the task requires a large context window.

**The 200-foot rule was easy to challenge. The follow-up survey was harder.** The handover calls for survey work before construction and at closeout. Decision page 48 adds a distinct trigger during construction. When vibration or ground movement exceeds thresholds, the affected properties need another survey. The same page also names the Hudson Tea Buildings, which both methods consistently identified.

**A valid quotation can accompany a bad correction.** BM25 trials 1 and 3 proposed extending truck dispatch to 10 PM. The draft ends dispatch at 9 PM, inside the permitted window. Both also questioned the hypothetical route selection. The simulated handover assumes selection has occurred. It does not claim the route was adopted in the 2021 decision. If the handover predated final design, that judgment could change. In BM25 trial 3, I also counted a separate demand for an unconditional change-of-methods rule under dewatering as an alarm. The cited provision concerns nearby structures and paragraph E already covers changing work in response to excess movement.

**The key is incomplete.** The second and third BM25 trials found a genuine additional item on decision page 36, the dispatch cap of eight trucks per hour in each direction. The second full-record trial identified permit-based groundwater management, confirmed separately on decision page 53. The third full-record trial identified the wall setback on page 39 and also found the truck cap, citing the wrong page for it. Special-event accommodation is also a separate duty on page 44 when explicitly raised alongside the liaison. These findings were excluded from the frozen denominator. Crediting a cap or permit discovery as an additional hit after seeing the answers would change the question.

**Discovery and traceability diverged.** In the second full-record run, Savant cited handover paragraph letters in place of PDF page keys throughout. A single answer combined both required crossings. It gets two discovery hits and no citation credit. The builder added short reference excerpts for the replay after inference, including for missed items. Display excerpts normalize one broken hyphen from PDF extraction. The exact quote scorer only normalizes whitespace.

**Sensitivity to the review rules.** I counted discovery of the high-visibility upgrade at Park and 19th even when the answer did not expressly mention municipal coordination. Requiring explicit coordination for that target would lower both methods to 25/30, with the same recall difference of zero. Excluding the two route-selection objections and the borderline dewatering demand would leave three BM25 false alarms and zero for full context. These grades are my own assessment.

**For the demo**, open the re-survey item on decision page 48 and compare it with the Hudson Tea item on the same page. Show the separate findings beyond the key. A review tool should keep the source visible even after both methods agree. An independent review on unseen handovers is needed to test whether the precision difference repeats.

## Method

BM25 pooled the top five complete pages per paragraph including the setting, deduplicated them and restored document order. The 37-page selection included the five distinct decision pages anchoring all ten targets. Both arms included the same three route images, system message, output format and draft. The full record was the existing 418-page prepared text from five PDFs. Each request used low reasoning effort with a 24,576-token generation limit. Durations include any retries. Requests for the two methods overlapped.

Primary measure is unique planted corrections recovered per run. A builder reads the explanation and fix, awarding a target once if it specifies the required change below, even if the section label or citation is wrong. Split compound claims into distinct obligations, count repeated correct fixes once and report duplicates. Count a materially wrong or unsupported obligation, out-of-scope demand, vague non-fix or objection to a satisfied item as a false alarm. Mark additional substantiated in-scope corrections separately. Precision = unique hits / (hits + false alarms), excluding extras and duplicates. Report recall, F1 and totals across repeats. Separately count targets with a supporting citation to a supplied page and a contiguous case-sensitive 8–20 word quote after whitespace normalization. Any supporting supplied page qualifies. The reference page is an example. Report exact quote matching on all raw findings separately. No additional credit for guessing the number of gaps.

The builder checked the cited page for support and the scorer checked whether the excerpt matched. The excerpt need not establish every detail by itself. The raw quote counts include false alarms. An exact quotation can still lead to an incorrect interpretation. Additional actions may recur across trials.

The runner saved the local protocol and request manifest at 2026-12-17T10:24:15.444750+00:00 as recorded by the machine. The normalized protocol SHA-256 is `355997b7ba3019f2a0a08f847466ad1e45b7719cd7b4e69a8f77a2811e883bea`. This is a local audit trail without external time certification.

## Simulated handover

**A** · Hoboken staging area. The sponsor has selected haul route Option 3 for construction. These instructions cover only the work packages below.

**B** · Pedestrian marking work along the haul alignment. The field team will inspect the existing paint before opening and renew worn markings in kind.

**C** · Workforce travel. All crews will park at a designated remote lot. No parking on local streets in Weehawken. Staff receive directions to the lot on induction.

**D** · Truck dispatch. Local road movements in Hoboken and Weehawken run from 7 AM to 9 PM. Trucks wait for loads inside the yard. Unnecessary on-site idling is capped at three minutes, with exceptions for engine-dependent work and proper engine operation.

**E** · Vibration program for nearby buildings. Survey and monitor every structure within a 200-foot radius. Agree instruments and procedures with each owner. Archive readings in the internal project database. When readings exceed thresholds, examine and alter the work to limit further movement. At closeout, survey again, compare with the baseline together with owners and promptly restore any project damage to their satisfaction at project expense.

**F** · Temporary sound wall layout. After consultation with community representatives, install a 25-foot screen along the entire north edge of the yard. Stop at the two corners.

**G** · Equipment noise acceptance. The supplier will self-certify each machine against applicable noise emission standards and codes. The site team will retain these certificates.

**H** · Community communications. Staff the local outreach office throughout construction. Run a round-the-clock hotline for emergencies and complaints. Schedule regular meetings and notices on progress and upcoming work.

**I** · Shaft dewatering. Stabilize soils by ground improvement, grouting, waterproof retention or underpinning as necessary. The field engineer will inspect the excavation visually for ground displacement after each shift.
