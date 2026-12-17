"""Review saved answers, then compute frozen discovery metrics and build an offline replay."""

import argparse
import json
import re
from datetime import datetime
from pathlib import Path

from blind import MODES, PROTOCOL, ROOT, prepare, save, validate
from evaluation import digest


def tally(findings, reviews, targets, supplied):
    if len(reviews) != len(findings):
        raise ValueError("Each finding needs a review")
    hits, supported = set(), set()
    extras = alarms = duplicates = 0
    for finding, review in zip(findings, reviews):
        tags = review["tags"]
        if not tags or not isinstance(tags, list):
            raise ValueError("Missing grade")
        for tag in tags:
            if tag in ("alarm", "extra"):
                if not review.get("note"):
                    raise ValueError("Explain unplanned findings")
                extras += tag == "extra"
                alarms += tag == "alarm"
                continue
            code = tag.removesuffix("+")
            if code not in targets:
                raise ValueError("Unknown grade " + tag)
            if tag.endswith("+"):
                if finding["citation"] not in supplied:
                    raise ValueError("Unseen citation")
                if finding["exact"]:
                    supported.add(code)
            duplicates += code in hits
            hits.add(code)
    return dict(
        hits=sorted(hits),
        missed=sorted(set(targets) - hits),
        supported=sorted(supported),
        alarms=alarms,
        extras=extras,
        duplicates=duplicates,
        exact=sum(f["exact"] for f in findings),
    )


def aggregate(runs, n):
    total = len(runs) * n
    hit = sum(len(r["score"]["hits"]) for r in runs)
    alarms = sum(r["score"]["alarms"] for r in runs)
    return dict(
        hits=hit,
        total=total,
        alarms=alarms,
        precision=hit / max(hit + alarms, 1),
        recall=hit / total,
        f1=2 * hit / (total + hit + alarms),
        supported=sum(len(r["score"]["supported"]) for r in runs),
        exact=sum(r["score"]["exact"] for r in runs),
        findings=sum(len(r["findings"]) for r in runs),
        duplicates=sum(r["score"]["duplicates"] for r in runs),
        extras=sum(r["score"]["extras"] for r in runs),
    )


def build(folder: Path, reviews, preview=False):
    inputs, manifest = prepare()
    frozen = json.loads((folder / "manifest.json").read_text("utf8"))
    if manifest != frozen["manifest"] or PROTOCOL != frozen["protocol"]:
        raise ValueError("Frozen inputs changed")
    targets = [t[0] for t in PROTOCOL["targets"]]
    runs = []
    for mode in MODES:
        for trial in range(1, PROTOCOL["repeats"] + 1):
            path = folder / f"{mode}-{trial}.json"
            if preview and not path.exists():
                continue
            record = json.loads(path.read_text("utf8"))
            raw = record.pop("raw")
            key = digest(raw)
            if (
                key != record["response_sha256"]
                or record["request_sha256"] != manifest["arms"][mode]["request_sha256"]
                or record["mode"] != mode
                or record["trial"] != trial
                or record["reasoning_effort"] != "low"
                or datetime.fromisoformat(record["started"])
                < datetime.fromisoformat(frozen["frozen"])
            ):
                raise ValueError("Record does not match manifest")
            pages = inputs[mode][1]
            rows = validate(raw, pages)
            if preview:
                print(path.name, key)
                for i, r in enumerate(rows):
                    print(
                        i + 1,
                        r["paragraph"],
                        r["correction"],
                        r["reason"],
                        r["citation"],
                        r["exact"],
                        r["quote"],
                    )
                continue
            if key not in reviews:
                raise ValueError(
                    f"Review {path.name} first using --preview (response {key})."
                )
            grades = reviews[key]
            score = tally(rows, grades, targets, pages)
            runs.append(
                dict(**record, raw=raw, findings=rows, reviews=grades, score=score)
            )
    if preview:
        return
    summary = {
        m: aggregate([r for r in runs if r["mode"] == m], len(targets)) for m in MODES
    }
    return dict(**frozen, runs=runs, summary=summary)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--name", default="blind")
    parser.add_argument("--preview", action="store_true")
    parser.add_argument("--reviews", type=Path, default=ROOT / "blind_reviews.json")
    parser.add_argument("--output", type=Path, default=ROOT / "public" / "blind.json")
    args = parser.parse_args()
    if not args.name.isidentifier():
        parser.error("Use a single experiment name")
    reviews = {} if args.preview else json.loads(args.reviews.read_text("utf8"))
    obj = build(ROOT / "data" / "runs" / args.name, reviews, args.preview)
    if obj:
        # Display-only reference excerpts. They never enter the prompt or the grading logic.
        references = json.loads((ROOT / "blind_evidence.json").read_text("utf8"))
        pages = prepare()[0]["full"][1]
        obj["excerpts"] = {
            k: references[k]
            for k, _, _, page in PROTOCOL["targets"]
            if references.get(k) and references[k] in pages[page].replace(chr(2), "-")
        }
        if re.search(r"\b[\w.-]+@[\w.-]+|Bearer |SUBQ_API_KEY", json.dumps(obj)):
            raise ValueError("Review sensitive content before export")
        save(args.output, obj)
        print(json.dumps(obj["summary"], indent=2))
