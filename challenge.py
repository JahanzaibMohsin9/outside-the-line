"""Separate exploratory cases, evaluated after the original pilot. No reference answers enter the request."""

import concurrent.futures
import json

from evaluation import digest, metrics
from server import ROOT, Job, call_savant, evidence, payload, validate


def compare(mode):
    questions = {r[0]: r[1] for r in cases}
    job = Job(mode=mode, pdfs=True)
    pages, images = evidence(job, questions)
    data = payload(job, questions, pages, images)
    data["messages"][0]["content"] += (
        " Identify the specific option, timing, location, or exception involved. A single incorrect part requires revision. Use REVIEW when supporting facts cannot be determined."
    )
    content, usage = call_savant(data)
    results = validate(content, questions, pages, False)
    for item, ref in zip(results, cases):
        item["expected"] = ref[2]
        item["both_reference_pages_available"] = all(
            k in pages or k in images for k in ref[4]
        )
    result = dict(
        **usage,
        mode=mode,
        metrics=metrics(results),
        results=results,
        pages_supplied=list(pages),
        map_images=list(images),
        case_sha256=digest(cases),
    )
    (folder / f"{mode}.json").write_text(json.dumps(result, indent=2), encoding="utf8")
    print(mode, usage["tokens"], result["metrics"], flush=True)


if __name__ == "__main__":
    cases = json.loads((ROOT / "challenge.json").read_text("utf8"))
    folder = ROOT / "data/runs/challenge"
    folder.mkdir(exist_ok=True, parents=True)
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        list(
            pool.map(
                compare,
                [
                    m
                    for m in ["decision", "retrieval", "full"]
                    if not (folder / f"{m}.json").exists()
                ],
            )
        )
