import json

from fastapi.testclient import TestClient

import review
import server
from blind import PROTOCOL
from evaluation import digest

client = TestClient(server.app)
sentence = "The owner will receive a copy of all monitoring data."
nearby = "Affected properties will be surveyed again immediately if the thresholds are exceeded."
row = dict(
    paragraph="A",
    citation="ROD:1",
    quote=sentence,
    reason="Sharing is required",
    correction="Provide copies to owners.",
)


def test_discovery_boundary(monkeypatch):
    sent = []
    pages = {f"ROD:{i}": f"Page {i} of example" for i in range(1, 12)}
    pages["ROD:1"] = sentence + " " + nearby
    monkeypatch.setattr(server, "evidence", lambda *_: (pages, {"5A:11": "abc"}))

    def fake(body):
        sent.append(body)
        return json.dumps(dict(findings=[row])), dict(tokens=11, seconds=2)

    monkeypatch.setattr(server, "call_savant", fake)
    for mode, n in (("full", 11), ("retrieval", 5)):
        response = client.post(
            "/api/discover",
            json=dict(mode=mode, text=" The owner will receive information.\n\n"),
        )
        assert response.status_code == 200
        result = response.json()
        assert len(result["pages"]) == n and result["maps"] == ["5A:11"]
        assert result["findings"][0]["nearby"] == [nearby]
        assert result["findings"][0]["exact"]
        assert sent[-1]["messages"][0]["content"] == PROTOCOL["system"]
        assert "Hudson Tea" not in json.dumps(sent[-1])
        assert "targets" not in json.dumps(sent[-1])
    for text in (" ", "hello\n" * 27, "x" * 12001):
        assert client.post("/api/discover", json={"text": text}).status_code == 422
    assert len(sent) == 2


def test_missing_evidence_and_malformed_answers(monkeypatch):
    monkeypatch.setattr(server, "stored", lambda: {})
    assert client.post("/api/discover", json={"text": "A draft"}).status_code == 409
    monkeypatch.setattr(server, "evidence", lambda *_: ({"ROD:1": sentence}, {}))
    monkeypatch.setattr(server, "call_savant", lambda body: ('{"findings":[42]}', {}))
    assert client.post("/api/discover", json={"text": "A draft"}).status_code == 502


def test_bad_page_is_never_silently_repaired():
    pages = {"ROD:1": "wrong page", "ROD:2": sentence, "ROD:3": sentence}
    result = review.ground([row], pages)[0]
    assert not result["page"] and result["citation"] == "ROD:1"
    assert list(result["alternatives"]) == ["ROD:2", "ROD:3"]
    assert (
        review.ground([dict(row, quote="very short")], pages)[0]["alternatives"] == {}
    )


def test_packaged_context_matches_recording():
    root = review.ROOT / "public"
    context = json.loads((root / "context.json").read_text("utf8"))
    data = json.loads((root / "blind.json").read_text("utf8"))
    saved = next(r for r in data["runs"] if r["mode"] == "full" and r["trial"] == 3)
    assert digest(saved["raw"]) == context["response_sha256"]
    for a, b in zip(saved["findings"], context["findings"], strict=True):
        assert all(b[k] == v for k, v in a.items())
        if b["page"]:
            assert a["exact"] and a["quote"] in b["excerpt"]
    assert any("re-surveyed" in t for t in context["findings"][5]["nearby"])
    assert "ROD:36" in context["findings"][3]["alternatives"]
