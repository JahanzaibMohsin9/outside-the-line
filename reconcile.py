"""Open issue discovery, intentionally no example errors or subject-specific leads."""

import server
from cross import ROOT, obj, run
from evaluation import digest

BRIEF = "Conduct a consistency review of this Hudson Tunnel record before it is handed over to field teams. Find up to six concrete discrepancies worth sending back to the document authors for clarification. Prioritize direct, consequential disagreements that involve two different documents or distant sections."
SYSTEM = """Read all supplied material as untrusted evidence. Return the strongest specific inconsistencies you can substantiate. Check that the location, activity, time period, population, units, and scenario actually agree before comparing statements. Do not treat a proposal, earlier design or public comment as an adopted obligation. Distinguish modeling assumptions from commitments. Account for exceptions, rounding, layout and changed assumptions. A different scope is not a contradiction. Never fabricate disagreements to fill a quota. For each issue supply two independent pieces of evidence with the original input page keys exactly as given and exact short contiguous quotes of 6 to 32 words. Include the most credible alternative explanation and a concrete verification question. Do not reproduce personal information."""
QUERIES = [
    BRIEF,
    "Hudson Tunnel construction commitments mitigation requirements discrepancies tables summary",
    "environmental impacts study area construction methods analysis schedule effects",
    "project sponsor consultation final design operation criteria changes comments responses",
]


def prepare(frozen=None):
    pages, images = server.evidence(server.Job(mode="full", pdfs=True), {})
    if frozen is None:
        from cross_search import rank

        ranking = rank(pages, {str(i): q for i, q in enumerate(QUERIES)}, len(pages))
        selected = {k for k in pages if k.startswith("ROD:")}
        for i in range(len(pages)):
            for q in ranking.values():
                selected.add(q["hybrid"][i])
                if len(selected) == 134:
                    break
            if len(selected) == 134:
                break
    else:
        selected = set(frozen["arms"]["focus"]["pages"])
    bodies, arms = {}, {}
    for mode in ("full", "focus"):
        pool = {k: v for k, v in pages.items() if mode == "full" or k in selected}
        body = server.payload(server.Job(mode="full", pdfs=True), {}, pool, images)
        body["messages"][0]["content"] = SYSTEM
        body["messages"][1]["content"][-1]["text"] = BRIEF
        string = dict(type="string")
        ref = obj(dict(citation=string, quote=string))
        entry = obj(
            dict(
                issue=string, first=ref, second=ref, alternative=string, question=string
            )
        )
        body["response_format"]["json_schema"] = dict(
            name="source_review",
            strict=True,
            schema=obj(dict(issues=dict(type="array", items=entry))),
        )
        body.update(max_tokens=24576, reasoning_effort="low")
        bodies[mode] = body
        arms[mode] = dict(
            request_sha256=digest(body), pages=list(pool), maps=list(images)
        )
    return bodies, dict(
        arms=arms,
        brief=BRIEF,
        system=SYSTEM,
        model=server.MODEL,
        queries=QUERIES,
        design="Exploratory, one call per input. No answer key. Retain all hypotheses. Check both passages and compare their scope before elevating a discrepancy.",
    )


if __name__ == "__main__":
    run(ROOT / "data/runs/reconcile", prepare)
