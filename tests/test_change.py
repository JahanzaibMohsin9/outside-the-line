"""Offline change inventory and rejection tests."""

import json
import pytest
from change import request, select, blocks
from change_score import score, controls, inventory
from verify_change import read, PUBLIC, verify, load


@pytest.fixture(scope="module")
def d():
    return load()


def test_full_replay(d):
    assert verify(d) == read(PUBLIC)
    m = d["manifest"]
    for n in "123":
        src = m["arms"]["full" + n]["keys"]
        assert len(src) == 456
        assert not set(src).intersection(f"5A:{i}" for i in range(97, 103))
        assert len([k for k in src if k.startswith("C:")]) == 233
        assert d["follow"]["manifest"]["arms"]["joint" + n]["keys"] == src
        assert set(inventory(m["truth"])).isdisjoint(controls(m["truth"]))
        for name in ["bm25", "dense", "hybrid", "adaptive"]:
            if name + n not in d["runs"]:
                assert name == "adaptive" and n == "3"
                continue
            subset = d["runs"][name + n]["arm"]["keys"]
            assert set(subset) <= set(src)
            assert sum(m["costs"][k] for k in subset) <= 96000
            if name in ["hybrid", "adaptive"]:
                assert all(k in subset for k in src if k.startswith("ROD:"))
        assert blocks(m["costs"], set(src), int(n)) == src


def test_prompt_excludes_key():
    r = json.dumps(request({"C:8": "sample"}, {}, ["C:8"]))
    assert "sample" in r
    for secret in ["C:90", "5A:69", "ROD:37", "Clearing window", "truth"]:
        assert secret not in r


def test_unseen_controls_duplicates_and_pages(d):
    t = d["manifest"]["truth"]
    change = dict(id=8, peak="pm_work", change="removed", before="5A:69", after="5A:76")
    test = json.dumps(
        dict(
            traffic=[change, change, dict(change, peak="pm_commute")],
            replies=[dict(comment=90, passage=19), dict(comment=62, passage=2)],
            duties=[dict(page="ROD:37", quote=t["clauses"]["Clearing window"]["text"])],
        )
    )
    assert not score(t, [("none", test, [])])["hits"]
    s = score(t, [("packet", test, ["5A:69", "5A:76", "C:90", "ROD:37"])])
    assert set(s["hits"]) == {"8/pm_work", "C:90"}
    assert s["controls"] == ["8/pm_commute", "C:62"]
    assert len(s["flags"]) == 4
    assert not score(t, [("bad", "{", [])])["hits"]


def test_ledger_tamper(d):
    import copy

    altered = copy.deepcopy(d)
    altered["runs"]["full1"]["raw"] += " "
    with pytest.raises(AssertionError):
        verify(altered)


def test_retrieval_budget():
    ranks = {"x": {"hybrid": ["5A:2", "5A:3", "5A:1"]}}
    costs = {"ROD:1": 1, "5A:1": 1, "5A:2": 1, "5A:3": 2}
    assert select("hybrid", ranks, costs, limit=3) == {"ROD:1", "5A:2", "5A:1"}
