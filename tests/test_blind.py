"""Offline regression checks for the blind discovery experiment."""

import json

import pytest

import blind
import score_blind
import server
from evaluation import digest

QUOTE = "Each property owner receives measurements during the construction period"


def test_input_boundary_and_matched_settings(monkeypatch):
    pages = {f"ROD:{n}": ("testing" if n < 3 else "vibration") for n in range(10)}
    monkeypatch.setattr(server, "evidence", lambda *_: (pages, {"5A:11": "fake-image"}))
    inputs, manifest = blind.prepare()
    assert manifest["protocol_sha256"] == digest(blind.PROTOCOL)
    for mode in blind.MODES:
        body, pool = inputs[mode]
        parts = body["messages"][1]["content"]
        assert (
            json.loads(parts[-1]["text"].split("\n", 1)[1]) == blind.PROTOCOL["draft"]
        )
        assert "Hudson Tea" not in json.dumps(body)
        assert all(
            description not in json.dumps(body)
            for _, _, description, _ in blind.PROTOCOL["targets"]
        )
        assert list(pool) == [k for k in pages if k in pool]
        assert len(pool) == (10 if mode == "full" else 8)
    # Only the evidence text can differ.
    for body, _ in inputs.values():
        del body["messages"][1]["content"][0]
    assert inputs["full"][0] == inputs["retrieval"][0]


def test_quotes_and_invalid_input():
    row = dict(
        paragraph="E",
        correction="give owners readings",
        reason="owner request",
        citation="ROD:48",
        quote=QUOTE,
    )
    source = {"ROD:48": QUOTE.replace(" ", "  ")}
    variants = [
        row,
        dict(row, citation="ROD:49"),
        dict(row, quote=QUOTE.lower()),
        dict(row, quote="Each property"),
        dict(row, quote="now " * 21),
    ]
    assert [
        r["exact"] for r in blind.validate(json.dumps(dict(findings=variants)), source)
    ] == [True, False, False, False, False]
    assert blind.validate('{"findings":[]}', source) == []
    with pytest.raises(ValueError):
        blind.validate('{"findings":[{}]}', source)


def test_deduplication_compounds_and_unsupported_citations():
    findings = [dict(citation="ROD:48", exact=exact) for exact in [True, False, True]]
    reviews = [
        dict(tags=["tea+", "owners"]),
        dict(tags=["tea+", "resurvey+"]),
        dict(tags=["alarm", "extra"], note="two separate claims"),
    ]
    args = (findings, reviews, ["tea", "owners", "resurvey", "park"], {"ROD:48"})
    s = score_blind.tally(*args)
    assert s["hits"] == ["owners", "resurvey", "tea"] and s["missed"] == ["park"]
    assert (
        s["supported"] == ["tea"] and s["alarms"] == s["extras"] == s["duplicates"] == 1
    )
    stats = score_blind.aggregate([dict(score=s, findings=findings)], 4)
    assert stats["precision"] == stats["recall"] == stats["f1"] == 0.75
    with pytest.raises(ValueError):
        score_blind.tally(*args[:3], {})
    with pytest.raises(ValueError):
        score_blind.tally(findings, reviews[:-1], *args[2:])


def test_resume_and_freeze(tmp_path, monkeypatch):
    monkeypatch.setattr(server, "evidence", lambda *_: ({"ROD:48": QUOTE}, {}))
    calls = []

    def fake(body):
        calls.append(body)
        raw = '{"findings":[]}'
        return raw, dict(
            request_sha256=digest(body),
            response_sha256=digest(raw),
            started=blind.now(),
            tokens=42,
            seconds=1,
            reasoning_effort="low",
        )

    monkeypatch.setattr(server, "call_savant", fake)
    blind.run(tmp_path)
    blind.run(tmp_path)
    assert len(calls) == 2 * blind.PROTOCOL["repeats"]
    built = score_blind.build(tmp_path, {digest('{"findings":[]}'): []})
    assert built["summary"]["full"]["hits"] == 0
    with pytest.raises(ValueError, match="Review"):
        score_blind.build(tmp_path, {})
    monkeypatch.setitem(blind.PROTOCOL, "system", "changed")
    with pytest.raises(ValueError):
        blind.run(tmp_path)


def test_recorded_scores_recompute_without_key_or_pdfs():
    path = blind.ROOT / "public" / "blind.json"
    record = json.loads(path.read_text("utf8"))
    assert record["manifest"]["protocol_sha256"] == digest(blind.PROTOCOL)
    targets = [row[0] for row in blind.PROTOCOL["targets"]]
    assert set(record["excerpts"]) == set(targets)
    reviews = json.loads((blind.ROOT / "blind_reviews.json").read_text("utf8"))
    for mode in blind.MODES:
        runs = [r for r in record["runs"] if r["mode"] == mode]
        assert [r["trial"] for r in runs] == list(
            range(1, blind.PROTOCOL["repeats"] + 1)
        )
        for r in runs:
            arm = record["manifest"]["arms"][mode]
            assert r["response_sha256"] == digest(r["raw"])
            assert r["reviews"] == reviews[r["response_sha256"]]
            assert json.loads(r["raw"])["findings"] == [
                {k: f[k] for k in blind.FIELDS} for f in r["findings"]
            ]
            assert r["request_sha256"] == arm["request_sha256"]
            assert r["score"] == score_blind.tally(
                r["findings"], r["reviews"], targets, arm["pages"]
            )
        assert record["summary"][mode] == score_blind.aggregate(runs, len(targets))
