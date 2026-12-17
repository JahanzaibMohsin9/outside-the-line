import io
import json
import re

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from pypdf import PdfWriter

import archive
import server

client = TestClient(server.app)


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(server, "DATA", tmp_path / "library")
    monkeypatch.setattr(server, "api_key", lambda: None)


def test_guard():
    r = client.get("/api/status")
    assert len(r.json()["cases"]) == 16 and not r.json()["key"]
    assert "expected" not in r.text
    assert (
        client.post("/api/run", json={"mode": "full", "scenario": "draft"}).status_code
        == 503
    )
    assert (
        client.post(
            "/api/field", headers={"origin": "https://another.site"}
        ).status_code
        == 403
    )
    assert (
        client.get("/api/status", headers={"host": "foreign.site"}).status_code == 403
    )
    assert (
        client.post(
            "/api/run", json={"mode": "full", "pdfs": True, "benchmark": True}
        ).status_code
        == 409
    )


def test_upload_rejects_wrong_files():
    assert (
        client.post(
            "/api/doc/12B", files={"file": ("bad.pdf", b"not a PDF")}
        ).status_code
        == 422
    )
    assert (
        client.post("/api/doc/unknown", files={"file": ("bad.pdf", b"pdf")}).status_code
        == 404
    )
    stream = io.BytesIO()
    doc = PdfWriter()
    doc.add_blank_page(120, 120)
    doc.write(stream)
    assert (
        "22 pages"
        in client.post(
            "/api/doc/12B", files={"file": ("bad.pdf", stream.getvalue())}
        ).text
    )


def test_traffic_map_extraction():
    # A generated searchable PDF exercises real text extraction and map rendering.
    import reportlab.pdfgen.canvas as canvas

    stream = io.BytesIO()
    doc = canvas.Canvas(stream, pagesize=(440, 440))
    for i in range(108):
        doc.drawString(
            10,
            210,
            f"Page {i + 1} includes a route schematic for a fictional handover plan.",
        )
        doc.showPage()
    doc.save()
    resp = client.post(
        "/api/doc/5A", files={"file": ("traffic.pdf", stream.getvalue())}
    )
    assert resp.status_code == 200, resp.text
    data = server.stored()["5A"]
    assert data["pages"][5].startswith("Page 6")
    assert list(data["images"]) == ["11", "12", "13"]
    for b64 in data["images"].values():
        assert Image.open(io.BytesIO(server.base64.b64decode(b64))).size == (1500, 1500)
    assert client.delete("/api/doc/5A").status_code == 200
    assert not server.stored()


def test_archive_by_independent_join():
    registers = client.get("/api/archive").json()["registers"]
    assert sum(map(len, registers.values())) == 8640
    releases = {
        row.split()[0]: int(re.search("haul route (.)", row)[1])
        for row in registers["approvals"]
    }
    text = {row.split()[0]: row for row in registers["handover"]}
    for row in registers["amendments"]:
        text[row.split()[0]] += " " + row
    missing = {}
    for row in registers["index"]:
        job, site, ticket = re.findall(r"[HST]\d{6}", row)
        body = text[ticket]
        if "Hudson Tea" not in body:
            missing[job] = "TEA"
        if releases[site] >= 2 and "Park" not in body:
            missing[job] = "PARK"
        if releases[site] == 3 and "new" not in body:
            missing[job] = "NEW"
    _, answer = archive.make_archive()
    assert len(answer) == 12 and missing == answer
    assert set(answer.values()) == set(archive.RULES)


def test_field_scoring(monkeypatch):
    key = archive.make_archive()[1]
    job, rule = next(iter(key.items()))

    def fake(body):
        assert json.dumps(key) not in json.dumps(body)
        row = dict(id=job, rule=rule, reason="explanation")
        return json.dumps({"results": [row, row, dict(row, id="H000000")]}), {
            "tokens": 10,
            "seconds": 1,
        }

    monkeypatch.setattr(server, "call_savant", fake)
    r = client.post("/api/field").json()
    assert (r["hits"], r["misses"], r["false_alarms"], r["duplicates"]) == (1, 11, 1, 1)


@pytest.mark.parametrize("mode", ["full", "retrieval", "decision"])
def test_benchmark_and_quotes(monkeypatch, mode):
    def fake(body):
        content = body["messages"][-1]["content"]
        assert all(r["expected_reason"] not in str(body) for r in server.CASES)
        assert "expected" not in str(body)
        pages = json.loads(content[0]["text"].split("\n", 1)[1])
        if mode == "decision":
            assert all(k.startswith("ROD:") for k in pages)
        citation = next(iter(pages))
        rows = [
            dict(
                id=r["id"],
                verdict="PASS",
                reason="Test",
                citation=citation,
                quote=" ".join(pages[citation].split()[:10]),
            )
            for r in server.CASES
        ]
        rows[0]["quote"] = "this sentence is not at all on the page"
        return json.dumps({"results": rows[::-1]}), {"tokens": 22, "seconds": 0}

    monkeypatch.setattr(server, "call_savant", fake)
    result = client.post("/api/run", json={"mode": mode, "benchmark": True}).json()[
        "results"
    ]
    assert result[0]["id"] == "T01" and not result[0]["verified"]
    assert result[1]["verified"]
    assert sum(r["verdict"] == r["expected"] for r in result) == 6


def test_invalid_run(monkeypatch):
    monkeypatch.setattr(server, "call_savant", lambda _: ('{"results":[]}', {}))
    assert (
        client.post("/api/run", json={"mode": "full", "benchmark": True}).status_code
        == 502
    )


def test_quote_check_and_duplicate_ids():
    quote = "This exact passage contains enough words to be checked"
    sample = dict(
        id="A", verdict="FLAG", reason="synthetic", quote=quote, citation="ROD:90"
    )
    out = server.validate(
        json.dumps(dict(results=[sample])), {"A": "draft"}, {"ROD:8": quote}, False
    )
    assert not out[0]["verified"]
    with pytest.raises(ValueError):
        server.validate(
            json.dumps(dict(results=[sample, sample])), {"A": "draft"}, {}, False
        )


def test_retrieval_keeps_end_of_long_pages():
    content = "road " * 2000 + "Hoboken frequency"
    assert server.retrieve({"one": content}, {"q": "frequency"})["one"] == content


def test_retry_and_truncation(monkeypatch):
    monkeypatch.setattr(server, "api_key", lambda: "test-only")
    monkeypatch.setattr(server.time, "sleep", lambda n: None)
    responses = iter(
        [
            server.httpx.Response(429),
            server.httpx.Response(200, json={"choices": [{"finish_reason": "length"}]}),
        ]
    )
    monkeypatch.setattr(server.httpx, "post", lambda *args, **kwargs: next(responses))
    resp = client.post("/api/run", json={"mode": "full", "scenario": "test"})
    assert resp.status_code == 502 and "before completion" in resp.json()["detail"]


def test_large_upload_denied():
    resp = client.post("/api/doc/28", headers={"content-length": str(60 * 1024 * 1024)})
    assert resp.status_code == 413


def test_fixed_baselines():
    rows = [
        dict(expected=r["expected"], verdict="FLAG", verified=True)
        for r in server.CASES
    ]
    stats = server.evaluation.metrics(rows)
    assert stats["constants"] == dict(FLAG=8, PASS=6, REVIEW=2)
    assert stats["correct_with_match"] == 8 and stats["recall"]["REVIEW"] == 0
    for seed in (88, 2021, 777):
        dataset, key = archive.make_archive(seed)
        assert archive.score(archive.join_check(dataset), key)["hits"] == 12
