"""Local scoring checks run without PDFs, an API key, a GPU or a network connection."""

import gzip
import json

import pytest

import callbacks
import details
import inbox
from evaluation import digest


def test_no_credit_for_unseen_answer():
    truth = {"Q": dict(comment=5, passage=3)}
    raw = '{"Q":{"comment":5,"passage":3}}'
    for keys in ([], ["5.1"], ["5.2"]):
        assert not inbox.measure(raw, keys, truth)["Q"]["exact"]
    item = inbox.measure(raw, ["5.3"], truth)["Q"]
    assert item["exact"] and not item["opening"]
    assert inbox.summary({"Q": item}, 0, [])["packets"] == 0
    assert inbox.measure(raw, ["5.1", "5.3"], truth)["Q"]["opening"]


@pytest.mark.parametrize(
    "raw",
    [
        "{}",
        "null",
        "[]",
        "{",
        '{"Q":{"comment":true,"passage":3}}',
        '{"Q":{"comment":1,"passage":"3"}}',
    ],
)
def test_invalid_outputs_do_not_resolve(raw):
    row = inbox.measure(raw, ["1.3"], {"Q": dict(comment=1, passage=3)})["Q"]
    assert not row["exact"] and row["present"]


def test_substitution_must_be_available():
    raw = '{"Q":{"comment":168,"passage":10}}'
    gold = {"Q": dict(comment=112, passage=28)}
    assert inbox.measure(raw, ["168.10"], gold)["Q"]["exact"]
    assert not inbox.measure(raw, ["112.28"], gold)["Q"]["exact"]
    assert not details.score(raw, ["168.10"], gold)["Q"]["exact"]


def test_ranking_fusion_is_budgeted_and_in_record_order():
    ranks = {"Q": {"bm25": ["1.2", "1.3", "1.1"], "dense": ["1.2", "1.1", "1.3"]}}
    cost = {"1.1": 1, "1.2": 2, "1.3": 3}
    assert details.select("hybrid", ranks, cost, budget=3) == ["1.1", "1.2"]
    assert details.select("full", ranks, cost) == list(cost)


def test_key_is_held_out_of_prompts():
    request = inbox.mixed_request(
        {"F": "Follow up?"}, {"4.7": {"text": "A response."}}, ["4.7"]
    )
    assert request["messages"][1]["content"].startswith("Comment 4\n[7] A response.")
    assert "Follow up?" in request["messages"][1]["content"]
    assert "equivalents" not in json.dumps(request)
    assert "truth" not in json.dumps(request)


def test_saved_experiments_and_budget():
    attempts = 0
    tokens = 0
    for study, count in [("callbacks", 24), ("details", 24), ("inbox", 64)]:
        d = json.loads(
            gzip.decompress(
                (inbox.ROOT / "experiments" / (study + ".json.gz")).read_bytes()
            )
        )
        assert digest(d["manifest"]) == d["sha256"]
        assert len(d["runs"]) == count
        for r in d["runs"].values():
            assert digest(r["raw"]) == r["response_sha256"]
            assert r["started"] >= d["frozen"]
            assert r["finish"] in ("stop", "length")
            attempts += 1
            tokens += r["tokens"]
            if "prior" in r:
                prev = r["prior"]
                assert prev["request_sha256"] == r["request_sha256"]
                assert prev["finish"] == "ConnectTimeout" and not prev["raw"]
                assert d["frozen"] <= prev["started"] < r["started"]
                attempts += 1
    assert attempts == 120
    assert tokens + 266000 <= callbacks.LIMIT
    assert inbox.display(d) == callbacks.read(inbox.OUT)


def test_every_case_can_be_inspected():
    d = callbacks.read(inbox.OUT)
    assert len(d["truth"]) == len(d["manifest"]) == 52
    assert len(d["scores"]) == 10
    for key, s in d["scores"].items():
        assert set(s["items"]) == set(d["truth"])
        assert s == inbox.summary(s["items"], s["tokens"], s["stops"])
        assert s["packets"] <= s["exact"] <= s["present"]
        for q, item in s["items"].items():
            target = d["truth"][q]
            assert target in d["evidence"]
            if item["seen"]:
                assert item["given"] in d["evidence"]
                assert item["given"].split(".")[0] + ".1" in d["evidence"]
    for method, expected in [
        ("full", [48, 50, 51]),
        ("hybrid96", [45, 44, 45]),
        ("expanded", [50, 49, 49]),
    ]:
        assert [d["scores"][method + str(n)]["exact"] for n in (1, 2, 3)] == expected
    assert d["scores"]["individual1"]["exact"] == 34
    assert d["evidence"]["211.6"]["text"] == "Comment noted."
    assert d["truth"]["F41"] == "211.7"
