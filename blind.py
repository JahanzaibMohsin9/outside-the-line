"""Run paired, open-ended audits. Save the protocol and both request hashes before inference."""

import argparse
import concurrent.futures
import json
from datetime import datetime, timezone
from pathlib import Path

import server
from evaluation import digest

ROOT = Path(__file__).resolve().parent
PROTOCOL = json.loads((ROOT / "blind_protocol.json").read_text("utf8"))
FIELDS = ["paragraph", "correction", "reason", "citation", "quote"]
MODES = ["full", "retrieval"]


def request(system, draft, pages, images):
    body = server.payload(server.Job(mode="full", pdfs=True), draft, pages, images)
    body["messages"][0]["content"] = system
    body["messages"][1]["content"][-1]["text"] = "Handover\n" + json.dumps(draft)
    body["response_format"]["json_schema"] = {
        "name": "handover_discovery",
        "strict": True,
        "schema": {
            "type": "object",
            "additionalProperties": False,
            "required": ["findings"],
            "properties": {
                "findings": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "additionalProperties": False,
                        "properties": {k: {"type": "string"} for k in FIELDS},
                        "required": FIELDS,
                    },
                }
            },
        },
    }
    return dict(body, max_tokens=24576, reasoning_effort="low")


def prepare():
    pages, images = server.evidence(server.Job(mode="full", pdfs=True), {})
    selected = server.retrieve(pages, PROTOCOL["draft"])
    inputs, manifest = {}, {}
    for mode in MODES:
        pool = {k: v for k, v in pages.items() if mode == "full" or k in selected}
        body = request(PROTOCOL["system"], PROTOCOL["draft"], pool, images)
        inputs[mode] = body, pool
        manifest[mode] = dict(
            request_sha256=digest(body), pages=list(pool), maps=list(images)
        )
    return inputs, dict(
        protocol_sha256=digest(PROTOCOL), arms=manifest, model=server.MODEL
    )


def validate(raw, pages):
    rows = json.loads(raw)["findings"]
    if not isinstance(rows, list):
        raise ValueError("Invalid response")
    for row in rows:
        if (
            not isinstance(row, dict)
            or set(row) != set(FIELDS)
            or any(not isinstance(row[k], str) for k in FIELDS)
        ):
            raise ValueError("Invalid finding")
        quote = " ".join(row["quote"].split())
        row["exact"] = 8 <= len(quote.split()) <= 20 and quote in " ".join(
            pages.get(row["citation"], "").split()
        )
    return rows


def save(path, obj):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(
        json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf8"
    )
    tmp.replace(path)


def now():
    return datetime.now(timezone.utc).isoformat()


def run(folder):
    inputs, manifest = prepare()
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / "manifest.json"
    if path.exists():
        saved = json.loads(path.read_text("utf8"))
        if saved["manifest"] != manifest or saved["protocol"] != PROTOCOL:
            raise ValueError("Inputs changed. Use a new experiment directory.")
    else:
        save(path, dict(frozen=now(), manifest=manifest, protocol=PROTOCOL))
    print("Frozen", manifest["protocol_sha256"], flush=True)

    def audit(mode):
        body, pages = inputs[mode]
        for trial in range(1, PROTOCOL["repeats"] + 1):
            out = folder / f"{mode}-{trial}.json"
            if out.exists():
                cached = json.loads(out.read_text("utf8"))
                if cached["request_sha256"] != digest(body) or cached[
                    "response_sha256"
                ] != digest(cached["raw"]):
                    raise ValueError("Stale run")
                continue
            print(now(), mode, trial, "started", len(pages), "pages", flush=True)
            try:
                raw, usage = server.call_savant(body)
                if usage["request_sha256"] != digest(body):
                    raise ValueError("Request changed")
                result = dict(**usage, mode=mode, trial=trial, raw=raw)
                save(out, result)
                findings = validate(raw, pages)
                print(
                    now(),
                    mode,
                    trial,
                    usage["tokens"],
                    usage["seconds"],
                    len(findings),
                    "findings",
                    flush=True,
                )
            except Exception as exc:
                with (folder / f"{mode}-errors.jsonl").open(
                    "a", encoding="utf8"
                ) as stream:
                    print(
                        json.dumps(
                            [now(), trial, getattr(exc, "detail", type(exc).__name__)]
                        ),
                        file=stream,
                    )
                raise

    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        list(pool.map(audit, MODES))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--name", default="blind")
    args = parser.parse_args()
    if not args.name.isidentifier():
        parser.error("Use a single experiment name")
    run(ROOT / "data" / "runs" / args.name)
