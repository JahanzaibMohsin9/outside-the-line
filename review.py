"""Ground Savant findings in the supplied pages and expose nearby commitments for review."""

import json
import re
from pathlib import Path

from fastapi import HTTPException

ROOT = Path(__file__).resolve().parent


def ground(rows, pages):
    """Find exact quotes first, then offer matching alternate pages. No semantic auto-approval."""
    result = []
    anchors = {}
    for row in rows:
        quote = " ".join(row["quote"].split())
        original = row["citation"]
        matches = []
        if not 8 <= len(quote.split()) <= 20:
            page = None
        elif quote in pages.get(original, ""):
            page = original
        else:
            matches = [k for k, v in pages.items() if quote in v]
            page = None
        lines = []
        if page:
            text = pages[page]
            start = text.index(quote)
            # Find the boundaries of this sentence even if the quote crosses punctuation.
            before = list(re.finditer(r"[.!?] +|• +", text[:start]))
            a = before[-1].end() if before else 0
            b = text.find(". ", start + len(quote) - 1)
            b = b + 1 if b >= 0 else len(text)
            excerpt = text[max(a, start - 350) : min(b, start + len(quote) + 350)]
            anchors.setdefault(page, []).append(quote)
            for sent in re.split(r"(?<=[.!?])\s+|•\s+", text[b:].strip())[:7]:
                sentence = sent.removeprefix("o ").strip()
                if 45 <= len(sentence) <= 450 and re.search(
                    r"\b(will|must|shall)\b", sentence, re.I
                ):
                    lines.append(sentence)
        else:
            excerpt = ""
        alternatives = {}
        for key in matches[:12]:
            src = pages[key]
            pos = src.index(quote)
            alternatives[key] = src[max(0, pos - 150) : pos + len(quote) + 130]
        result.append(
            dict(
                **row,
                page=page,
                excerpt=excerpt,
                nearby=lines,
                alternatives=alternatives,
            )
        )
    for item in result:
        item["nearby"] = [
            s
            for s in item["nearby"]
            if not any(q in s for q in anchors.get(item["page"], []))
        ]
    return result


def discover(text, mode):
    from blind import PROTOCOL, request, validate
    from server import Job, call_savant, evidence, retrieve

    parts = [line.strip() for line in text.splitlines() if line.strip()]
    if not 1 <= len(parts) <= 26:
        raise HTTPException(
            422, "Provide one to 26 non-empty lines, one work package per line."
        )
    draft = {chr(65 + i): line for i, line in enumerate(parts)}
    pages, images = evidence(Job(mode="full", pdfs=True), {})
    if mode == "retrieval":
        chosen = retrieve(pages, draft)
        pages = {k: v for k, v in pages.items() if k in chosen}
    raw, usage = call_savant(request(PROTOCOL["system"], draft, pages, images))
    try:
        rows = validate(raw, pages)
    except (ValueError, KeyError, TypeError):
        raise HTTPException(502, "Incomplete audit. No findings accepted.")
    return dict(
        **usage,
        mode=mode,
        draft=draft,
        pages=list(pages),
        maps=list(images),
        findings=ground(rows, pages),
    )


def recorded():
    """Generate display context locally. No API call and no answer key in inference."""
    from blind import prepare

    saved = json.loads((ROOT / "public" / "blind.json").read_text("utf8"))
    chosen = next(r for r in saved["runs"] if r["mode"] == "full" and r["trial"] == 3)
    inputs, manifest = prepare()
    if manifest != saved["manifest"]:
        raise ValueError("Input record changed")
    return dict(
        response_sha256=chosen["response_sha256"],
        findings=ground(chosen["findings"], inputs["full"][1]),
    )


if __name__ == "__main__":
    from blind import save

    save(ROOT / "public" / "context.json", recorded())
