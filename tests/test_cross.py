"""No network, PDF library, model weights or key required."""

import json
import pytest

from citations import Locator
from cross import CASES, MODES, ROOT
from evaluation import digest
from score_cross import parsed, score
from review import ground

sentence = "The contractor must monitor all buildings within 200 feet."


def test_exact_relocate_reject():
    row = dict(citation="E", quote=sentence)
    locator = Locator({"ROD:3": sentence})
    assert locator.check(row, "ROD")["status"] == "relocated"
    assert row["citation"] == "E"
    assert locator.check(row, "5A")["status"] == "wrong source"
    assert locator.check(dict(row, citation="ROD:3"))["status"] == "exact"
    assert Locator({"ROD:1": sentence, "ROD:2": sentence}).check(row) == {
        "status": "ambiguous"
    }
    assert Locator({}).check(row) == {"status": "unmatched"}
    assert locator.check(dict(row, quote=""))["status"] == "missing"


def test_no_numeric_or_fuzzy_repair():
    for text in [
        sentence.replace("200", "2 00"),
        sentence.replace("200", "201"),
        sentence.replace("must", "may"),
    ]:
        assert (
            not Locator({"ROD:3": text})
            .check(dict(citation="E", quote=sentence))
            .get("page")
        )
    row = dict(citation="ROD:3", quote="200 feet is the limit for the first survey")
    assert not ground([row], {"ROD:3": "1,200 feet is the limit for the first survey"})[
        0
    ]["page"]


def test_spacing_requires_explicit_acceptance():
    split = sentence.replace("contractor", "con trac tor")
    r = ground([dict(citation="ROD:1", quote=sentence)], {"ROD:1": split})[0]
    assert not r["page"] and r["repair"] == dict(
        status="normalized", page="ROD:1", span=split
    )
    assert r["alternatives"] == {"ROD:1": split}


def test_payload_does_not_include_answer_key(monkeypatch):
    import cross

    bundle = json.loads((ROOT / "public/cross.json").read_text("utf8"))
    ranking = bundle["manifest"]["ranking"]
    pages = {k: "Test" for k in bundle["manifest"]["arms"]["T-full"]["pages"]}
    maps = {"5A:11": "example"}
    monkeypatch.setattr(cross.server, "evidence", lambda *_: (pages, maps))
    bodies, m = cross.prepare({"ranking": ranking})
    assert len(bodies) == 12
    for key, arm in m["arms"].items():
        packet, mode = key.split("-")
        assert arm["maps"] == ([] if mode == "decision" else list(maps))
        if mode in ["bm25", "hybrid"]:
            assert set(arm["pages"]) == {
                p for k in ranking if k[0] == packet for p in ranking[k][mode]
            }
        if mode == "decision":
            assert all(k.startswith("ROD:") for k in arm["pages"])
        drafts = json.loads(
            bodies[key]["messages"][1]["content"][-1]["text"].split("\n", 1)[1]
        )
        assert len(drafts) == 4
        assert all(set(v) == {"chapter", "fact", "action"} for v in drafts.values())
        assert not any(row[-1] in str(bodies[key]) for row in CASES)


def test_response_integrity_and_scores():
    b = json.loads((ROOT / "public/cross.json").read_text("utf8"))
    assert digest(b["manifest"]) == b["sha256"]
    assert b["manifest"]["cases"] == CASES
    assert len(b["runs"]) == 12
    for mode in MODES:
        rows = []
        for packet in "TNC":
            name = packet + "-" + mode
            r = b["runs"][name]
            assert r["request_sha256"] == b["manifest"]["arms"][name]["request_sha256"]
            assert (
                r["response_sha256"] == digest(r["raw"]) and r["started"] > b["frozen"]
            )
            actual = parsed(r["raw"], [c[0] for c in CASES if c[0][0] == packet])
            for k, item in r["items"].items():
                assert actual[k]["reason"] == item["reason"]
                for field in ("fact", "action"):
                    assert all(
                        item[field][key] == v for key, v in actual[k][field].items()
                    )
                    if item[field].get("page"):
                        assert (
                            item[field]["page"] in b["manifest"]["arms"][name]["pages"]
                        )
                rows.append(item)
        assert score(rows) == b["summary"][mode]
    assert [b["summary"][m]["pairs"] for m in MODES] == [12, 10, 7, 1]
    assert [b["summary"][m]["supported"] for m in MODES] == [11, 10, 5, 0]


def test_incomplete_results_rejected():
    with pytest.raises(ValueError):
        parsed('{"results":[{"id":"N1"},{"id":"N1"}]}', ["N1", "N2"])
