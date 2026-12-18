"""Follow-up matched comparisons. Retain even incomplete results and score absent IDs zero."""

import argparse
import json
from blind import save
from cross import ROOT, CASES, run, stress, anchored
from citations import Locator
from evaluation import digest
import server


def read(path):
    return json.loads(path.read_text("utf8"))


def trace(locator, part, chapter, check):
    """Post-hoc lead only. Resolve identical language within the required source."""
    if check.get("page"):
        return check
    scope = Locator(
        {k: v for k, v in locator.text.items() if k.startswith(chapter + ":")}
    )
    return scope.check(part, chapter)


def counts(raw, packet, locator):
    try:
        rows = json.loads(raw)["results"]
    except (ValueError, TypeError, KeyError):
        rows = []
    valid = {}
    for k, _, chapter, _, _, fact, action, *_ in CASES:
        if k[0] != packet:
            continue
        candidates = [r for r in rows if isinstance(r, dict) and r.get("id") == k]
        result = {"present": False, "pair": False, "matched": False, "traced": False}
        valid[k] = result
        if len(candidates) != 1:
            continue
        row = candidates[0]
        try:
            parts = [row["fact"], row["action"]]
            pair = [r["verdict"] for r in parts] == [fact, action]
            checks = [locator.check(p, c) for p, c in zip(parts, [chapter, "ROD"])]
            leads = [
                trace(locator, p, c, check)
                for p, c, check in zip(parts, [chapter, "ROD"], checks, strict=True)
            ]
            result.update(
                leads=leads,
                traced=pair and all(c.get("page") for c in leads),
                present=True,
                pair=pair,
                matched=pair and all(c.get("page") for c in checks),
                checks=checks,
            )
        except (TypeError, ValueError, KeyError, AttributeError):
            continue
    return valid


def measure(bundle):
    original = read(ROOT / "public/cross.json")
    pages = server.evidence(server.Job(mode="full", pdfs=True), {})[0]
    for label, build in [("first", anchored), ("repeat", stress)]:
        freeze = bundle[label]
        _, m = build()
        if freeze["manifest"] != m or digest(m) != freeze["sha256"]:
            raise ValueError("Input changed")
    for group in "TNC":
        for mode in ("full", "anchored"):
            key = group + "-" + mode
            first = original if mode == "full" else bundle["first"]
            if any(
                bundle["repeat"]["manifest"]["arms"][key + n]["request_sha256"]
                != first["manifest"]["arms"][key]["request_sha256"]
                for n in ("2", "3")
            ):
                raise ValueError("Repeat input differs")
            if (
                mode == "full"
                and bundle["runs"][key + "1"]["raw"] != original["runs"][key]["raw"]
            ):
                raise ValueError("First full response changed")
    totals = {}
    for mode in ("full", "anchored"):
        scores = []
        for n in (1, 2, 3):
            group = {}
            tokens = 0
            for pkt in "TNC":
                key = pkt + "-" + mode
                run_key = key + str(n)
                r = bundle["runs"][run_key]
                if n == 1:
                    freeze = original if mode == "full" else bundle["first"]
                    arm = freeze["manifest"]["arms"][key]
                else:
                    freeze = bundle["repeat"]
                    arm = freeze["manifest"]["arms"][run_key]
                if (
                    r["request_sha256"] != arm["request_sha256"]
                    or digest(r["raw"]) != r["response_sha256"]
                    or r["started"] < freeze["frozen"]
                    or r["model"] != server.MODEL
                ):
                    raise ValueError("Run mismatch " + run_key)
                locator = Locator({k: pages[k] for k in arm["pages"]})
                group.update(counts(r["raw"], pkt, locator))
                tokens += r["tokens"]
            scores.append(
                dict(
                    items=group,
                    tokens=tokens,
                    **{
                        field: sum(v[field] for v in group.values())
                        for field in ["present", "pair", "matched", "traced"]
                    },
                )
            )
        totals[mode] = scores
    return totals


def package():
    out = ROOT / "public/stress.json"
    runs = {}
    original = read(ROOT / "public/cross.json")
    base = ROOT / "data/runs"
    for key in "TNC":
        first = original["runs"][key + "-full"]
        runs[key + "-full1"] = {k: v for k, v in first.items() if k != "items"}
        runs[key + "-anchored1"] = read(base / "anchored" / (key + "-anchored.json"))
    bundle = dict(
        first=read(base / "anchored/freeze.json"),
        repeat=read(base / "stress/freeze.json"),
        runs=runs,
    )
    for k in bundle["repeat"]["manifest"]["arms"]:
        runs[k] = read(base / "stress" / (k + ".json"))
    bundle["scores"] = measure(bundle)
    save(out, bundle)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["run", "package", "verify"])
    command = parser.parse_args().command
    if command == "run":
        run(ROOT / "data/runs/anchored", anchored)
        run(ROOT / "data/runs/stress", stress)
    else:
        if command == "package":
            package()
        bundle = read(ROOT / "public/stress.json")
        stats = measure(bundle)
        if stats != bundle["scores"]:
            raise ValueError("Scores changed")
        for mode, runs in stats.items():
            print(
                mode, [{k: v for k, v in row.items() if k != "items"} for row in runs]
            )
