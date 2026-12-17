"""Only supplied PDF text may resolve a quote. Never rewrite a model response."""

import re

TYPO = str.maketrans(
    {
        "\x02": "-",
        "‐": "-",
        "‑": "-",
        "–": "-",
        "—": "-",
        "’": "'",
        "‘": "'",
        "“": '"',
        "”": '"',
    }
)


def clean(text):
    return " ".join(text.split())


def canonical(text):
    # Never concatenate digits or split a number. Accommodate PDF word fragments.
    return re.sub(
        r"(?<=[a-zA-Z]) (?=[a-zA-Z])|(?<=-) | (?=-)", "", text.translate(TYPO)
    )


def positions(text, quote):
    for m in re.finditer(re.escape(quote), text):
        a, b = m.span()
        if a and text[a - 1].isalnum() and text[a].isalnum():
            continue
        if b < len(text) and text[b - 1].isalnum() and text[b].isalnum():
            continue
        if (
            a >= 2
            and text[a].isdigit()
            and text[a - 1] in ".,"
            and text[a - 2].isdigit()
        ):
            continue
        if (
            b + 1 < len(text)
            and text[b - 1].isdigit()
            and text[b] in ".,"
            and text[b + 1].isdigit()
        ):
            continue
        yield a, b


class Locator:
    def __init__(self, pages):
        self.text = {k: clean(v) for k, v in pages.items()}
        self.normal = {}

    def find(self, key, quote, normalized):
        text = self.text[key]
        if not normalized:
            yield from positions(text, quote)
            return
        if key not in self.normal:
            self.normal[key] = canonical(text)
        source = self.normal[key]
        needle = canonical(quote)
        if not needle or needle not in source:
            return
        # Map normalized offsets back to actual source spans, including whitespace.
        offsets = [
            i
            for i, c in enumerate(text)
            if c != " " or len(canonical(text[max(i - 1, 0) : i + 2])) == 3
        ]
        for m in re.finditer(re.escape(needle), source):
            a, b = offsets[m.start()], offsets[m.end() - 1] + 1
            if (a, b) in positions(text, text[a:b]) and canonical(text[a:b]) == needle:
                yield a, b

    def check(self, row, chapter=None, minimum=6, maximum=32):
        q = clean(row["quote"])
        cited = row["citation"]
        if not minimum <= len(q.split()) <= maximum or not any(c.isalnum() for c in q):
            return dict(status="missing" if not q else "invalid")
        if cited in self.text and next(self.find(cited, q, False), None):
            if chapter and not cited.startswith(chapter + ":"):
                return dict(status="wrong source")
            return dict(status="exact", page=cited, span=q)
        for normalized in (False, True):
            hits = []
            for key in self.text:
                for a, b in self.find(key, q, normalized):
                    hits.append((key, self.text[key][a:b]))
                    if len(hits) > 1:
                        return dict(status="ambiguous")
            if hits:
                key, span = hits[0]
                if chapter and not key.startswith(chapter + ":"):
                    return dict(status="wrong source")
                if not minimum <= len(span.split()) <= maximum:
                    return dict(status="invalid")
                return dict(
                    status="normalized" if normalized else "relocated",
                    page=key,
                    span=span,
                )
        return dict(status="unmatched")
