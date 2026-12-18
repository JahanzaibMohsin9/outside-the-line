"""Recheck the reference inventory against local government PDFs with PDFium.
Read-only. No model, prepared text archive, search rankings or output rows required.
"""

from pathlib import Path
import re
import pypdfium2 as pdf
from change_score import compact
from plates import read


def pages(prefix):
    (f,) = Path(__file__).with_name("docs").glob(prefix + "*.pdf")
    d = pdf.PdfDocument(f)
    return {
        n + 1: compact(d[n].get_textpage().get_text_bounded()) for n in range(len(d))
    }


def audit(t):
    rods = pages("HTP")
    candidates = [
        i
        for i, text in rods.items()
        if i >= 36
        and re.search("routeoption|workerparking|parkoffsite|shuttle|offsitepark", text)
    ]
    assert candidates == [37, 43]
    for v in t["clauses"].values():
        assert compact(v["text"]) in rods[int(v["page"].split(":")[1])]
    replies = pages("28 ")
    # Include "park at ... off-site" variants and reverse word order.
    candidates = [
        i
        for i, text in replies.items()
        if re.search(
            "option3|third(possible)?truckroute|offsitepark|park.{0,36}offsite|shuttle",
            text,
        )
    ]
    assert candidates == [69, 70, 72, 80, 88, 89, 90, 97, 98, 99, 113, 117], candidates
    for passages in t["replies"].values():
        for b in passages.values():
            v = "".join(replies[n] for n in range(b["start"], b["end"] + 1))
            if (b["start"], b["end"]) == (89, 90):
                v = v.replace("may20212890finaleisandfinalsection4fevaluation", "")
            assert compact(b["text"]) in v
    sheets = read()
    # Independent manual transcription of dashed cells in printed order
    # on the original figures (5A-62 and 5A-67).
    assert [c["hits"] for c in sheets[0]["cols"]] == [[8], [], [], [7, 8], []]
    assert [c["hits"] for c in sheets[5]["cols"]] == [[], [], [], [18, 19], []]
    assert {k: v for k, v in t["traffic"].items() if v != "stable"} == {
        "8/am_work": "removed",
        "7/pm_work": "removed",
        "8/pm_work": "removed",
        "18/pm_work": "added",
        "19/pm_work": "added",
    }
    study = pages("05A")
    for page, route in [(69, 1), (76, 3)]:
        assert (
            "summaryof2025adversetrafficimpactshobokenstagingareanewjerseyhaulrouteoption"
            + str(route)
            in study[page]
        )
    return (
        "Verified source pages, accepted passages, signed clauses and traffic symbols."
    )


if __name__ == "__main__":
    from verify_change import load

    print(audit(load()["manifest"]["truth"]))
