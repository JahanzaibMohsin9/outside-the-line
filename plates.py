"""Read the published symbols independently of Savant. This reader is edition specific."""

import hashlib
from pathlib import Path
import numpy as np
from PIL import Image
import pypdfium2 as pdf
import io
import base64

ROOT = Path(__file__).parent
PDF_SHA = "ae1966cbdb4b50deb4b3ca37144dd6d0295fd9e50eee94b304a8be3364454dbb"


def bars(axis, minimum):
    points = np.where(axis > minimum)[0]
    return [
        int(np.median(a))
        for a in np.split(points, np.flatnonzero(np.diff(points) > 1) + 1)
        if len(a)
    ]


def symbol(box):
    y, x = np.where(box)
    if not len(y):
        raise ValueError("Empty cell")
    y = y - (y.min() + y.max()) / 2
    x = x - (x.min() + x.max()) / 2
    r = np.hypot(x, y)
    if r.max() > 24 or r.min() < 13:
        raise ValueError("Unexpected glyph")
    sector = np.floor((np.arctan2(y, x) + np.pi) * 48 / (2 * np.pi)).astype(int) % 48
    missing = 48 - len(np.unique(sector))
    if missing == 0:
        return False
    if 3 <= missing <= 20:
        return True
    raise ValueError(f"Unclear glyph, {missing} gaps")


def read():
    raw = next((ROOT / "docs").glob("05A*pdf")).read_bytes()
    if hashlib.sha256(raw).hexdigest() != PDF_SHA:
        raise ValueError("Use the May 2021 edition")
    d = pdf.PdfDocument(raw)
    sheets = []
    for n in range(97, 103):
        pic = d[n - 1].render(scale=3).to_pil().convert("L")
        a = np.array(pic) < 128
        xs = bars(a.sum(axis=0), 490)
        ys = bars(a.sum(axis=1), 1100)
        count = 9 if n < 100 else 14
        if len(xs) != 8 or len(ys) != count + 4:
            raise ValueError("Unexpected grid")
        top = ys[1] - 180
        left = xs[0] - 18
        right = xs[-1] + 18
        end = ys[-1] + 16
        img = pic.crop((left, top, right, end))
        out = io.BytesIO()
        img.resize(
            (880, round(img.height * 880 / img.width)), Image.Resampling.LANCZOS
        ).save(out, format="PNG")
        cols = []
        for x1, x2 in zip(xs[2:], xs[3:]):
            hits = [
                7 + j
                for j, (y1, y2) in enumerate(zip(ys[2:-2], ys[3:-1]))
                if symbol(a[y1 + 6 : y2 - 6, x1 + 6 : x2 - 6])
            ]
            cols.append(
                dict(
                    x=round((x1 - left) / img.width, 5),
                    w=round((x2 - x1) / img.width, 5),
                    hits=hits,
                )
            )
        sheets.append(
            dict(
                page=n,
                route=1 + (n - 97) % 3,
                parking="on" if n < 100 else "off",
                cols=cols,
                top=round((ys[2] - top) / img.height, 5),
                bottom=round((ys[-2] - top) / img.height, 5),
                rows=count,
                image=base64.b64encode(out.getvalue()).decode("ascii"),
            )
        )
    return sheets


if __name__ == "__main__":
    for r in read():
        print(r["page"], [c["hits"] for c in r["cols"]])


def details():
    raw = next((ROOT / "docs").glob("05A*pdf")).read_bytes()
    if hashlib.sha256(raw).hexdigest() != PDF_SHA:
        raise ValueError("PDF edition mismatch")
    d = pdf.PdfDocument(raw)
    result = {}
    for n, box in [(69, (152, 178, 814, 448)), (99, (152, 178, 814, 344))]:
        img = (
            d[n - 1]
            .render(scale=3)
            .to_pil()
            .convert("L")
            .crop(tuple(x * 2 for x in box))
        )
        out = io.BytesIO()
        img.save(out, format="PNG")
        result[str(n)] = base64.b64encode(out.getvalue()).decode("ascii")
    return result
