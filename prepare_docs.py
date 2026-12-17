"""Prepare the May 2021 Hudson PDFs locally. No network access."""

import hashlib
import io
import json
import re

from pypdf import PdfReader

from server import DATA, DOCS, ROOT, extract

PREFIXES = {
    "ROD": "HTP Signed ROD",
    "5A": "05A Traffic",
    "12A": "12A Noise",
    "12B": "12B Vibration",
    "28": "28 Comments",
}


def prepare(code, raw):
    info = extract(code, raw)
    info["sha256"] = hashlib.sha256(raw).hexdigest()
    if code == "ROD":
        for n in (34, 35):
            info["pages"][n - 1] = ""
    if code == "28":
        # The signed project edition sets commenter attribution in italic type.
        # Suppress front matter, the commenter directory and all italic spans.
        reader = PdfReader(io.BytesIO(raw))
        info["pages"] = [""] * DOCS[code]
        for i, page in enumerate(reader.pages):
            if i < 18:
                continue
            spans = []

            def visitor(text, cm, tm, font, size):
                face = str((font or {}).get("/BaseFont", ""))
                if face and "Italic" not in face and "Oblique" not in face:
                    spans.append(text)

            page.extract_text(visitor_text=visitor)
            info["pages"][i] = " ".join(" ".join(spans).split())
        if "Hudson Tea" not in info["pages"][176]:
            raise ValueError("Unexpected chapter 28 layout")
    info["excluded"] = [n for n, t in enumerate(info["pages"], 1) if not t]
    return info


def main():
    DATA.mkdir(parents=True, exist_ok=True)
    pack = {}
    for k, prefix in PREFIXES.items():
        (f,) = (ROOT / "docs").glob(prefix + "*.pdf")
        obj = prepare(k, f.read_bytes())
        print(
            k,
            len(obj["pages"]),
            sum(map(len, obj["pages"])),
            "characters. Empty/omitted PDF pages:",
            obj["excluded"],
        )
        pack[k] = obj
    for k, obj in pack.items():
        for n, t in enumerate(obj["pages"], 1):
            if re.search(r"[\w.-]+@[\w.-]+|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b", t):
                raise ValueError(f"Review possible contact information on {k}:{n}")
    for k, obj in pack.items():
        tmp = DATA / (k + ".tmp")
        tmp.write_text(json.dumps(obj, ensure_ascii=False), encoding="utf8")
        tmp.replace(DATA / (k + ".json"))


if __name__ == "__main__":
    main()
