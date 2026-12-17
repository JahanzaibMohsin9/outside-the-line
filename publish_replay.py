"""Build the offline comparison from completed trials. No API key or PDF content is copied."""

import json
import re

from archive import make_archive, score
from evaluation import digest, metrics
from server import CASES, ROOT


def combine():
    root = ROOT / "data" / "runs"
    cases = [
        {key: r[key] for key in ("id", "synthetic_scenario", "expected_reason")}
        for r in CASES
    ]
    runs = [
        json.loads(p.read_text("utf8"))
        for p in sorted((root / "measured").glob("*.json"))
    ]
    if not runs:
        raise ValueError("No completed trials.")
    for t in runs:
        assert t["metrics"] == metrics(t["results"])
        assert t["reasoning_effort"] == "low"
        assert [r["id"] for r in t["results"]] == [r["id"] for r in cases]
    more = [
        json.loads(p.read_text("utf8"))
        for p in sorted((root / "challenge").glob("*.json"))
    ]
    linked = json.loads((ROOT / "challenge.json").read_text("utf8"))
    reviews = json.loads((ROOT / "reason_review.json").read_text("utf8"))
    for t in more:
        if t["case_sha256"] != digest(linked) or t["reasoning_effort"] != "low":
            raise ValueError("Linked checks or reasoning setting changed.")
        if [(r["id"], r["expected"]) for r in t["results"]] != [
            (row[0], row[2]) for row in linked
        ]:
            raise ValueError("Answers do not match linked case IDs and references.")
        t["metrics"] = metrics(t["results"])
        t["trial"] = 1
        review = reviews.get(digest(t["results"]))
        if review:
            t["reason_review"] = review
    extra = [
        dict(id=row[0], synthetic_scenario=row[1], expected_reason=row[3],
             reference_pages=row[4])
        for row in linked
    ]
    obj = {"cases": cases, "runs": runs, "extra": {"cases": extra, "runs": more}}
    if (root / "archive-low.json").exists():
        obj["archive"] = json.loads((root / "archive-low.json").read_text("utf8"))
        from archive import join_check

        archive, truth = make_archive()
        obj["archive"]["join_hits"] = score(join_check(archive), truth)["hits"]
    text = json.dumps(obj, ensure_ascii=False, indent=2)
    if re.search(r"\b[\w.-]+@[\w.-]+|Bearer |SUBQ_API_KEY", text):
        raise ValueError("Sensitive output needs review")
    (ROOT / "public" / "replay.json").write_text(text, encoding="utf8")
    print(len(runs), "pilot comparison runs,", len(more), "exploratory runs")


if __name__ == "__main__":
    combine()
