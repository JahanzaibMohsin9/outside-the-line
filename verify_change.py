"""Check the published receipts and rebuild the change notice replay offline."""

import argparse
import gzip
import json
from change import BASE, OUT, ROOT, MODES, CAP, read, digest, save
from change_score import inventory, controls, score

PUBLIC = ROOT / "public/change.json"


def names():
    return ["early", "late", "traffic", "other"]


def receipt(folder, name, arm, attempts):
    path = folder / (name + ".json")
    if path.exists():
        return read(path)
    (a,) = [x for x in attempts if x["name"] == name]
    if a["status"] not in ("ReadTimeout", "ConnectTimeout") or arm is None:
        raise ValueError("Unresolved request " + name)
    return dict(
        arm=arm,
        started=a["started"],
        seconds=a["seconds"],
        finish=a["status"],
        raw=None,
        sha256=None,
        model=None,
        tokens=None,
        output=None,
        reserve=a["reserve"],
    )


def collect():
    data = read(BASE / "freeze.json")
    m = data["manifest"]
    data["attempts"] = read(BASE / "attempts.json")
    data["runs"] = {
        k: receipt(BASE, k, m["arms"].get(k), data["attempts"])
        for k in [*m["arms"], "adaptive1", "adaptive2", "adaptive3"]
        if any(x["name"] == k for x in data["attempts"])
    }
    folder = BASE / "follow"
    more = read(folder / "freeze.json")
    more["attempts"] = read(folder / "attempts.json")
    more["runs"] = {k: read(folder / (k + ".json")) for k in more["manifest"]["arms"]}
    data["follow"] = more
    folder = BASE / "matched"
    last = read(folder / "freeze.json")
    last["attempts"] = read(folder / "attempts.json")
    last["runs"] = {
        k + i: receipt(
            folder,
            k + i,
            dict(
                keys=data["runs"][("bm25" if k == "lexical" else "adaptive") + i][
                    "arm"
                ]["keys"],
                request=next(
                    x["request"] for x in last["attempts"] if x["name"] == k + i
                ),
            ),
            last["attempts"],
        )
        for k in ["lexical", "planned"]
        for i in "123"
        if any(a["name"] == k + i for a in last["attempts"])
    }
    data["matched"] = last
    return data


def check_receipt(d, k, r, model):
    assert r["started"] >= d["frozen"]
    (a,) = [a for a in d["attempts"] if a["name"] == k and a["started"] == r["started"]]
    assert a["request"] == r["arm"]["request"] and a["status"] == r["finish"]
    if r["finish"] in ("ReadTimeout", "ConnectTimeout"):
        assert a["reserve"] == r["reserve"] and "tokens" not in a
        assert all(r[k] is None for k in ["raw", "model", "tokens", "sha256", "output"])
    else:
        assert r["finish"] in ("stop", "length") and r["model"] == model
        assert r["sha256"] == digest(r["raw"]) and r["tokens"] == a["tokens"]


def verify(d, originals=False):
    m = d["manifest"]
    t = m["truth"]
    assert d["sha256"] == digest(m)
    assert (
        digest((ROOT / "change_score.py").read_text("utf8").replace("\r\n", "\n"))
        == m["protocol"]
    )
    assert len(inventory(t)) == 16 and len(controls(t)) == 75
    assert (
        sum(
            a.get("tokens", a["reserve"])
            for a in d["attempts"] + d["follow"]["attempts"] + d["matched"]["attempts"]
        )
        <= CAP
    )
    runs = d["runs"]
    assert (
        set(m["arms"]) | {"adaptive1", "adaptive2"}
        <= set(runs)
        <= set(m["arms"]) | {"adaptive1", "adaptive2", "adaptive3"}
    )
    assert {a["name"] for a in d["attempts"]} == set(runs)
    if originals:
        from change import prepare, source, adaptive

        assert prepare(m) == m
        p, maps, _ = source()
    for k, r in runs.items():
        check_receipt(d, k, r, m["model"])
        if k in m["arms"]:
            assert r["arm"] == m["arms"][k]
        elif originals:
            assert r["arm"] == adaptive(
                p, maps, m, runs["plan" + k[-1]]["raw"], int(k[-1])
            )
    more = d["follow"]
    extra = more["manifest"]
    assert extra["primary"] == d["sha256"] and more["sha256"] == digest(extra)
    if originals:
        from change_follow import prep

        assert extra == prep(m, p, maps)
    assert set(more["runs"]) == set(extra["arms"])
    for k, r in more["runs"].items():
        check_receipt(more, k, r, m["model"])
        assert r["arm"] == extra["arms"][k]
    last = d["matched"]
    assert last["sha256"] == digest(last["manifest"])
    assert (
        last["manifest"]["primary"] == d["sha256"]
        and last["manifest"]["follow"] == more["sha256"]
    )
    assert last["manifest"]["format"] == extra["format"]
    assert (
        {"lexical1", "lexical2", "lexical3", "planned1"}
        <= set(last["runs"])
        <= {k + i for k in ["lexical", "planned"] for i in "123"}
    )
    assert {a["name"] for a in last["attempts"]} == set(last["runs"])
    for k, r in last["runs"].items():
        check_receipt(last, k, r, m["model"])
        base = ("bm25" if k.startswith("lexical") else "adaptive") + k[-1]
        assert r["arm"]["keys"] == runs[base]["arm"]["keys"]
        if originals:
            from change_follow import build

            assert r["arm"]["request"] == digest(
                build(p, maps, "joint" + k[-1], r["arm"]["keys"])
            )
    runs = {**runs, **more["runs"], **last["runs"]}
    scores = {}
    for n in "123":
        full = set(runs["full" + n]["arm"]["keys"])
        parts = [k for name in names() for k in runs[name + n]["arm"]["keys"]]
        assert len(parts) == len(full) and set(parts) == full == set(m["costs"])
        for mode in [*MODES, "joint", "specialist", "lexical", "planned"]:
            group = [
                a + n
                for a in (
                    names()
                    if mode == "split"
                    else ["case", "clauses", "table"]
                    if mode == "specialist"
                    else [mode]
                )
            ]
            if mode in ("planned", "adaptive") and mode + n not in runs:
                scores[mode + n] = dict(
                    hits={},
                    misses=[],
                    calls=0,
                    tokens=0,
                    unknown=0,
                    flags=[],
                    locations=[],
                    embedded=[],
                    controls=[],
                    incomplete=["not run"],
                    outputs=0,
                    seconds=0,
                )
                continue
            rows = score(
                t, [(k, runs[k]["raw"], runs[k]["arm"]["keys"]) for k in group]
            )
            # Exploratory diagnostic only. Never overwrite the frozen score.
            changes = set()
            embedded = set()
            for item in [*rows["hits"].values(), *rows["flags"]]:
                k = item["item"]
                r = item["row"]
                if (
                    k in inventory(t)
                    and k in t["traffic"]
                    and t["traffic"][k] == r.get("change")
                ):
                    changes.add(k)
                    if all(
                        page in str(r.get(f, ""))
                        and page in runs[item["packet"]]["arm"]["keys"]
                        for f, page in zip(["before", "after"], t["summary"])
                    ):
                        embedded.add(k)
            rows.update(locations=sorted(changes), embedded=sorted(embedded))
            if mode in ("adaptive", "planned"):
                group.append("plan" + n)
            scores[mode + n] = dict(
                **rows,
                tokens=sum(runs[k]["tokens"] or 0 for k in group),
                unknown=sum(runs[k].get("reserve", 0) for k in group),
                incomplete=[k for k in group if runs[k]["finish"] != "stop"],
                calls=len(group),
                outputs=sum(runs[k]["output"] or 0 for k in group),
                seconds=round(sum(runs[k]["seconds"] for k in group), 1),
            )
    return dict(
        matched=last["sha256"],
        follow=more["sha256"],
        sha256=d["sha256"],
        frozen=d["frozen"],
        truth=t,
        notice=m["notice"],
        scores=scores,
        inventory=inventory(t),
        controls=controls(t),
        model=m["model"],
    )


def load():
    return json.loads(gzip.decompress(OUT.read_bytes()))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pack", action="store_true")
    parser.add_argument("--originals", action="store_true")
    args = parser.parse_args()
    data = collect() if args.pack else load()
    replay = verify(data, args.originals)
    if args.pack:
        OUT.write_bytes(
            gzip.compress(
                json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode(),
                mtime=0,
            )
        )
        save(PUBLIC, replay)
    assert read(PUBLIC) == replay
    print("method | hits | rejected | negative controls | input | output | seconds")
    for mode in [*MODES, "joint", "specialist", "lexical", "planned"]:
        rows = [replay["scores"][mode + n] for n in "123"]
        print(
            mode,
            *[[len(r[x]) for r in rows] for x in ["hits", "flags", "controls"]],
            *[sum(r[x] for r in rows) for x in ["tokens", "outputs", "seconds"]],
        )
