"""Create a masked review packet and publish only after every review is recorded."""

import json
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from blind import save
from citations import Locator
from cross import ROOT, MODES, CASES, prepare
from evaluation import digest
import server


def read(path):
    return json.loads(path.read_text("utf8"))


def parsed(raw, ids):
    rows = json.loads(raw)["results"]
    if not isinstance(rows, list) or sorted(r["id"] for r in rows) != sorted(ids):
        raise ValueError("Missing or duplicate cases")
    for r in rows:
        if not isinstance(r["reason"], str):
            raise ValueError("Invalid reason")
        for key in ("fact", "action"):
            part = r[key]
            if part["verdict"] not in ("PASS", "FLAG", "REVIEW") or not all(
                isinstance(part[k], str) for k in ("citation", "quote")
            ):
                raise ValueError("Malformed verdict")
    return {r["id"]: r for r in rows}


def score(rows):
    parts = [p for row in rows for p in (row["fact"], row["action"])]
    return dict(
        pairs=sum(r["pair"] for r in rows),
        raw=sum(r["rawSupported"] for r in rows),
        supported=sum(r["supported"] for r in rows),
        labels=sum(p["correct"] for p in parts),
        false_flags=sum(
            p["verdict"] == "FLAG" and p["expected"] == "PASS" for p in parts
        ),
        reviews=sum(p["verdict"] == "REVIEW" for p in parts),
        exact=sum(p["status"] == "exact" for p in parts),
        resolved=sum("page" in p for p in parts),
    )


def evaluate(folder, partial=False):
    freeze = read(folder / "freeze.json")
    manifest = freeze["manifest"]
    bodies, recreated = prepare(manifest)
    if manifest != recreated or digest(manifest) != freeze["sha256"]:
        raise ValueError("Inputs changed")
    pages = server.evidence(server.Job(mode="full", pdfs=True), {})[0]
    runs, masked = {}, {}
    for name, arm in manifest["arms"].items():
        path = folder / (name + ".json")
        if not path.exists() and partial:
            continue
        r = read(path)
        if (
            digest(r["raw"]) != r["response_sha256"]
            or digest(bodies[name]) != r["request_sha256"]
            or r["started"] < freeze["frozen"]
            or r["model"] != manifest["model"]
        ):
            raise ValueError("Run mismatch " + name)
        cases = [case for case in CASES if case[0][0] == name[0]]
        items = parsed(r["raw"], [c[0] for c in cases])
        locator = Locator({k: pages[k] for k in arm["pages"]})
        for k, _, chapter, _, _, fact, action, *rest in cases:
            row = items[k]
            code = digest(row)[:12]
            for field, source, answer in (
                ("fact", chapter, fact),
                ("action", "ROD", action),
            ):
                part = row[field]
                part.update(
                    expected=answer,
                    correct=part["verdict"] == answer,
                    **locator.check(part, source),
                )
            a, b = row["fact"], row["action"]
            row["pair"] = a["correct"] and b["correct"]
            # Same answer in different arms gets the same review unless the available evidence changed.
            row["reviewId"] = digest([code, a.get("page"), b.get("page")])[:12]
            masked[row["reviewId"]] = row
        runs[name] = dict(**r, items=items)
    save(folder / "masked.json", dict(sorted(masked.items())))
    return freeze, runs, masked


def publish(folder, reviews, destination):
    freeze, runs, masked = evaluate(folder)
    if set(masked) != set(reviews):
        raise ValueError("Missing or stale reviews")
    totals = {}
    for mode in MODES:
        rows = []
        for name, r in runs.items():
            if name.split("-")[1] != mode:
                continue
            for row in r["items"].values():
                review = reviews[row["reviewId"]]
                if type(review["relevant"]) is not bool:
                    raise ValueError("Review required")
                parts = [row[k] for k in ("fact", "action")]
                row["review"] = review
                row["supported"] = (
                    row["pair"]
                    and all(p.get("page") for p in parts)
                    and review["relevant"]
                )
                row["rawSupported"] = row["supported"] and all(
                    p["status"] == "exact" for p in parts
                )
                rows.append(row)
        totals[mode] = score(rows)
        print(mode, totals[mode])
    save(destination, dict(**freeze, runs=runs, summary=totals))


def verify_published(path):
    """Re-score the published bundle using local PDF text, without inference."""
    bundle = read(path)
    reviews = {}
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        save(
            folder / "freeze.json",
            {key: bundle[key] for key in ["frozen", "sha256", "manifest"]},
        )
        for group in "TNC":
            for mode in MODES:
                name = group + "-" + mode
                run = bundle["runs"][name].copy()
                for item in run.pop("items").values():
                    reviews[item["reviewId"]] = item["review"]
                save(folder / (name + ".json"), run)
        out = folder / "check.json"
        publish(folder, reviews, out)
        if read(out) != bundle:
            raise ValueError("Published score or evidence mismatch")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--name", default="cross")
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--publish", action="store_true")
    action.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    if not args.name.isidentifier():
        parser.error("Invalid name")
    folder = ROOT / "data/runs" / args.name
    if args.verify:
        verify_published(ROOT / "public/cross.json")
    elif args.publish:
        publish(folder, read(folder / "reviews.json"), ROOT / "public/cross.json")
    else:
        print(
            len(evaluate(folder, True)[2]),
            "unique answers for review in",
            folder / "masked.json",
        )
