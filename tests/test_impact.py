"""Regression checks for the two independent representations of impact."""

import json
from cross import ROOT
from evaluation import digest
from verify_atlas import ids
from stress import counts
from citations import Locator


def read(name):
    return json.loads((ROOT / "public" / name).read_text("utf8"))


def test_set_syntax_keeps_uncertainty_separate():
    assert ids("8,7") == [7, 8]
    assert ids("none") == []
    for invalid in ("7,7", "?", "", "7-8", "NA", None):
        assert ids(invalid) is None


def test_printed_ledger():
    d = read("atlas.json")
    assert d["sha256"] == digest(d["manifest"])
    assert sum(len(s["cols"]) * s["rows"] for s in d["sheets"]) == 345
    assert sum(len(c["hits"]) for s in d["sheets"] for c in s["cols"]) == 19
    assert [s["page"] for s in d["sheets"]] == list(range(97, 103))
    for s in d["sheets"]:
        key = str(s["route"]) + s["parking"]
        assert [col["hits"] for col in s["cols"]] == d["manifest"]["truth"][key]
    assert d["manifest"]["truth"]["3off"][3] == [18, 19]
    assert d["manifest"]["truth"]["3on"][3] == []
    assert d["manifest"]["truth"]["1on"][0] == [8]
    assert set(d["details"]) == {"69", "99"}


def test_model_has_no_plate_answer_in_request():
    from atlas import body, BRIEF

    request = body({"ROD:1": "source"}, {"5A:11": "image"})
    assert len(request["messages"][1]["content"]) == 4
    assert request["messages"][1]["content"][-1]["text"] == BRIEF
    assert "5A:99" not in str(request)
    assert "5A:69" not in str(request)


def test_no_model_selection_after_scoring():
    data = read("atlas.json")
    assert len(data["runs"]) == 6
    for k, r in data["runs"].items():
        assert r["response_sha256"] == digest(r["raw"])
        assert r["request_sha256"] == data["manifest"]["arms"][k]["request_sha256"]
        assert r["started"] >= data["frozen"]
        assert len(data["manifest"]["arms"][k]["pages"]) == (
            134 if k.startswith("focus") else 418
        )
        assert r["request_sha256"] == data["runs"][k[:-1] + "1"]["request_sha256"]
    assert [data["scores"]["full" + str(n)]["sets"] for n in (1, 2, 3)] == [25, 0, 30]
    assert [data["scores"]["focus" + str(n)]["sets"] for n in (1, 2, 3)] == [30, 30, 30]


def test_missing_results_are_preserved():
    rows = counts('{"results":[]}', "C", Locator({}))
    assert len(rows) == 4
    assert all(not row["present"] and not row["pair"] for row in rows.values())


def test_same_prompt_in_repeats():
    d = read("stress.json")
    assert len(d["runs"]) == 18
    for tag in ["first", "repeat"]:
        assert digest(d[tag]["manifest"]) == d[tag]["sha256"]
    for group in "TNC":
        for mode in ("full", "anchored"):
            runs = [d["runs"][group + "-" + mode + str(i)] for i in (1, 2, 3)]
            assert len({r["request_sha256"] for r in runs}) == 1
            assert all(digest(r["raw"]) == r["response_sha256"] for r in runs)
            for i in (0, 1, 2):
                assert len(d["scores"][mode][i]["items"]) == 12


def test_source_trace_preserves_ambiguity_and_original_grade():
    from stress import trace

    quote = "a common requirement in two records"
    part = {"quote": quote, "citation": "5A:1"}
    loc = Locator({"5A:1": quote, "ROD:4": quote})
    original = loc.check(part, "ROD")
    assert trace(loc, part, "ROD", original)["page"] == "ROD:4"
    assert original == {"status": "wrong source"}
    twice = Locator({**loc.text, "ROD:8": quote})
    assert trace(twice, part, "ROD", original) == {"status": "ambiguous"}
    assert not trace(Locator({"5A:1": quote}), part, "ROD", original).get("page")


def test_source_trace_is_a_separate_post_hoc_metric():
    data = read("stress.json")
    for mode, scores in [("full", [35, 21, 28]), ("anchored", [33, 27, 30])]:
        assert [
            sum(t[k] for t in data["scores"][mode])
            for k in ("pair", "matched", "traced")
        ] == scores
