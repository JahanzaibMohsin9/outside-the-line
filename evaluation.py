"""Score separately from inference. No expected answers or reference pages in prompts."""

import hashlib
import json
import re
from collections import Counter

LABELS = ("FLAG", "PASS", "REVIEW")


def digest(data):
    return hashlib.sha256(
        json.dumps(
            data, ensure_ascii=False, sort_keys=True, separators=(",", ":")
        ).encode()
    ).hexdigest()


def metrics(rows):
    counts = Counter((r["expected"], r["verdict"]) for r in rows)
    matrix = {a: {b: counts[a, b] for b in LABELS} for a in LABELS}
    n = len(rows)
    recalls = {}
    fs = []
    for label in LABELS:
        tp = counts[label, label]
        support = sum(matrix[label].values())
        predicted = sum(matrix[k][label] for k in LABELS)
        recalls[label] = round(tp / max(support, 1), 4)
        if support:
            fs.append(2 * tp / (support + predicted))
    return dict(
        n=n,
        correct=sum(counts[l, l] for l in LABELS),
        macro_f1=round(sum(fs) / max(len(fs),1), 4),
        recall=recalls,
        matrix=matrix,
        matched=sum(r["verified"] for r in rows),
        correct_with_match=sum(
            r["verified"] and r["verdict"] == r["expected"] for r in rows
        ),
        constants={l: sum(matrix[l].values()) for l in LABELS},
    )


def field_metrics(archive, scored):
    hits = scored["hits"]
    p = hits / max(1, hits + scored["false_alarms"])
    r = hits / max(1, hits + scored["misses"])
    regs = archive["registers"]
    sites = {
        m[0]: m[1:] for row in regs["index"] if (m := re.findall(r"[HST]\d{6}", row))
    }
    routes = {
        row.split()[0]: re.search(r"route (\d)", row)[1] for row in regs["approvals"]
    }
    traces = set()
    for row in scored["findings"]:
        if scored["expected"].get(row["id"]) != row["rule"]:
            continue
        site, ticket = sites[row["id"]]
        reason = row["reason"]
        if (
            site in reason
            and ticket in reason
            and re.search(r"route\s*" + routes[site] + r"\b", reason, re.I)
        ):
            traces.add(row["id"])
    return dict(
        precision=round(p, 4),
        recall=round(r, 4),
        f1=round(2 * p * r / (p + r), 4) if (p + r) else 0,
        trace_matches=len(traces),
    )
