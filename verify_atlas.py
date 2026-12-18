"""Compare every output set with an independently read printed grid."""

import json
import argparse
import re
from atlas import ROOT, SLOTS, KEYS, DUTIES, prepare
from evaluation import digest
from citations import Locator
from blind import save
import server


def ids(text):
    if not isinstance(text, str):
        return None
    q = text.strip()
    if q.lower() == "none":
        return []
    if not re.fullmatch(r"\d+(?:\s*,\s*\d+)*", q):
        return None
    seq = [int(i) for i in q.split(",")]
    return sorted(seq) if len(set(seq)) == len(seq) else None


def score(raw, truth, pages):
    parsed = json.loads(raw)
    sets = positive = cited = detected = hits = 0
    schedules = {}
    for k in KEYS:
        row = parsed["schedules"][k]
        route = int(k[0])
        evidence = (
            row["citation"] == "5A:" + str([69, 72, 76][route - 1])
            and row["citation"] in pages
            and row["map"] == "5A:" + str(route + 10)
        )
        values = []
        for slot, expected in zip(SLOTS, truth[k], strict=True):
            pred = ids(row[slot])
            match = pred == expected
            sets += int(match)
            positive += int(match and bool(expected))
            cited += int(match and evidence)
            hits += len(set(pred or []) & set(expected))
            detected += len(pred or [])
            values.append(dict(pred=pred, match=match))
        schedules[k] = dict(values=values, evidence=evidence)
    duties = {}
    locator = Locator(pages)
    for key, expected in DUTIES.items():
        duty = parsed["obligations"][key]
        correct = (
            ids(duty["value"]) == ids(expected)
            if key in ("park", "access")
            else duty["value"].strip() == expected
        )
        checked = locator.check(duty, "ROD")
        duties[key] = dict(correct=correct, **checked)
    return dict(
        sets=sets,
        positive=positive,
        cited=cited,
        hits=hits,
        detected=detected,
        duties=duties,
        schedules=schedules,
    )


def verify(bundle):
    freeze = bundle["manifest"]
    _, rebuilt = prepare(freeze)
    if digest(rebuilt) != bundle["sha256"] or rebuilt != freeze:
        raise ValueError("Manifest changed")
    pages = server.evidence(server.Job(mode="full", pdfs=True), {})[0]
    result = {}
    for name, arm in freeze["arms"].items():
        r = bundle["runs"][name]
        if (
            r["request_sha256"] != arm["request_sha256"]
            or digest(r["raw"]) != r["response_sha256"]
            or r["model"] != server.MODEL
            or r["started"] < bundle["frozen"]
        ):
            raise ValueError("Run mismatch " + name)
        result[name] = score(
            r["raw"], freeze["truth"], {k: pages[k] for k in arm["pages"]}
        )
    return result


def read(path):
    return json.loads(path.read_text("utf8"))


def reviewed():
    pages = server.evidence(server.Job(mode="full", pdfs=True), {})[0]
    text = pages["ROD:37"]
    pieces = text.split("• ")
    park, access = pieces[3].split(". The Project Sponsor will also", 1)
    items = dict(
        park=park + ".",
        access="The Project Sponsor will also" + access.split("New York")[0],
        shuttle=pieces[2].split(". Construction workers")[0] + ".",
    )
    if any(q not in text for q in items.values()):
        raise ValueError("Source extraction changed")
    return {
        k: dict(value=DUTIES[k], span=v.strip().replace(chr(2), "-"), page="ROD:37")
        for k, v in items.items()
    }


if __name__ == "__main__":
    from plates import read as read_plates, PDF_SHA, details

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    out = ROOT / "public/atlas.json"
    if args.publish:
        root = ROOT / "data/runs/atlas"
        bundle = read(root / "freeze.json")
        bundle["runs"] = {
            name: read(root / (name + ".json")) for name in bundle["manifest"]["arms"]
        }
        bundle["scores"] = verify(bundle)
        bundle["sheets"] = read_plates()
        bundle["details"] = details()
        bundle["reviewed"] = reviewed()
        bundle["pdf_sha256"] = PDF_SHA
        save(out, bundle)
    data = read(out)
    if (
        reviewed() != data["reviewed"]
        or details() != data["details"]
        or verify(data) != data["scores"]
        or data["sheets"] != read_plates()
        or data["pdf_sha256"] != PDF_SHA
    ):
        raise ValueError("Published evidence differs")
    for name, s in data["scores"].items():
        print(
            name,
            {k: v for k, v in s.items() if k not in ("schedules", "duties")},
            [k for k, d in s["duties"].items() if d["correct"] and d.get("page")],
        )
