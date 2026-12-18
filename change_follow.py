"""Exploratory clarification after observing first-order format problems."""

from change import request, blocks, digest, SYSTEM

FORMAT = """\nCitation format: In every traffic row, 'before' is ONLY the original scenario summary page key and 'after' ONLY the proposed scenario summary page key. Format each as 5A: followed by the integer PDF page number, no extra words or lane codes. Finish all requested families, even if some are empty. Use exact Comment and [passage] integers. Do not invent an ID or page. Quote the action, not just the trigger."""
DESIGN = """Follow-up, same reference, orders and scorer. Joint has all source units. Specialists get three separate tasks: 30k traffic chapter, entire signed decision, 23k whole comment records, selected by hybrid RRF within source. Merge by row union. The original first order informed the format change. Both sides get the clarification."""


def build(p, maps, name, keys):
    mode = name[:-1]
    body = request(p, maps if mode in ("table", "joint") else {}, keys)
    task = dict(table="traffic", case="replies", clauses="duties").get(mode)
    body["messages"][0]["content"] = SYSTEM + FORMAT
    if task:
        body["messages"][0]["content"] += (
            "\nSpecialist packet. Your only task is "
            + task
            + ". Return this array only."
        )
        schema = body["response_format"]["json_schema"]["schema"]
        schema["properties"] = {task: schema["properties"][task]}
        schema["required"] = [task]
    return body


def prep(m, p, maps):
    arms = {}
    for i in range(1, 4):
        for mode, prefix, limit, q in [
            ("table", "5A:", 30000, "b"),
            ("case", "C:", 23000, "d"),
            ("clauses", "ROD:", 50000, "c"),
            ("joint", "", 400000, "a"),
        ]:
            sel = set()
            for k in m["ranks"][q]["hybrid"]:
                if k.startswith(prefix) and m["costs"][k] <= limit:
                    sel.add(k)
                    limit -= m["costs"][k]
            keys = blocks(p, sel, i)
            name = mode + str(i)
            arms[name] = dict(keys=keys, request=digest(build(p, maps, name, keys)))
    return dict(arms=arms, format=FORMAT, design=DESIGN, primary=digest(m))
