"""Deterministic fictional archive and a separate local answer key."""

import json
from random import Random

SIZE = 1440
RULES = {
    "TEA": "Include vibration monitoring of all three Hudson Tea Buildings in every handover regardless of the general monitoring radius.",
    "PARK": "Coordinate upgrades of the remaining basic crosswalks at Park Avenue and 19th Street with Weehawken for haul routes 2 or 3.",
    "NEW": "Additionally coordinate high-visibility markings at the new access on 19th Street with Weehawken for route 3.",
}
ACTIONS = {
    "TEA": [
        "Include the three Hudson Tea structures in the construction vibration watch list.",
        "The monitoring exception covers all three buildings in the Hudson Tea complex.",
        "Extend vibration monitoring to the entire Hudson Tea trio beyond the ordinary perimeter.",
    ],
    "PARK": [
        "Coordinate high-visibility marking upgrades at 19th and Park with Weehawken.",
        "Arrange with Weehawken to restripe the remaining basic Park Avenue crossings at 19th for better visibility.",
    ],
    "NEW": [
        "Coordinate high-visibility crosswalks with Weehawken at the new 19th Street access.",
        "Work with Weehawken on high-visibility pedestrian markings where the new driveway joins 19th.",
    ],
}


def make_archive(seed=2021):
    rng = Random(seed)

    # IDs are deliberately unrelated across independently filed registers.
    def ids(prefix):
        return [prefix + str(i) for i in rng.sample(range(100000, 999999), SIZE)]

    jobs, sites, tickets = ids("H"), ids("S"), ids("T")
    registers = {
        name: []
        for name in (
            "index",
            "approvals",
            "proposals",
            "handover",
            "amendments",
            "withdrawn",
        )
    }
    expected = {}
    missing = set(rng.sample(jobs, 12))
    for job, site, ticket in zip(jobs, sites, tickets):
        route = rng.randint(1, 3)
        proposed = rng.choice([n for n in (1, 2, 3) if n != route])
        required = (
            ["TEA"] + (["PARK"] if route >= 2 else []) + (["NEW"] if route == 3 else [])
        )
        rng.shuffle(required)
        if job in missing:
            expected[job] = required.pop()
        actions = [rng.choice(ACTIONS[r]) for r in required]
        cut = rng.randrange(len(actions) + 1)
        registers["index"].append(
            f"{job} | Construction package for location {site}. Consolidate the signed handover under ticket {ticket} including its approved changes."
        )
        registers["approvals"].append(
            f"{site} | Approved construction release. Use haul route {route}. The site is subject to the general 200 ft monitoring band plus any named exceptions."
        )
        registers["proposals"].append(
            f"{site} | Alternative haul route {proposed} under discussion. Routing change not signed. Do not alter the approved release."
        )
        registers["handover"].append(
            f"{ticket} | Signed handover. Maintain the ordinary vibration monitoring band of approximately 200 ft. "
            + " ".join(actions[:cut])
        )
        registers["amendments"].append(
            f"{ticket} | Signed supplement. Retain the original scope. "
            + (" ".join(actions[cut:]) or "No additional measures authorized here.")
        )
        registers["withdrawn"].append(
            f"{ticket} | Withdrawn early checklist, replaced before release. "
            + rng.choice(ACTIONS[rng.choice(list(RULES))])
        )
    for rows in registers.values():
        rng.shuffle(rows)
    archive = {
        "description": "Fictional independent construction packets. No real project performance is described.",
        "rules": RULES,
        "registers": registers,
    }
    return archive, expected


def field_payload(archive):
    props = {
        "id": {"type": "string"},
        "rule": {"type": "string", "enum": list(RULES)},
        "reason": {"type": "string"},
    }
    schema = {
        "type": "object",
        "required": ["results"],
        "additionalProperties": False,
        "properties": {
            "results": {
                "type": "array",
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": props,
                    "required": list(props),
                },
            }
        },
    }
    instructions = """Audit all fictional packets. Each H package maps to one S location and one T ticket.
Use only the approved route. Combine each signed handover with its signed supplement. Ignore withdrawn
and proposed material. Return one entry per required action missing from the combined scope, identified
by H id and rule code. Include both supporting S and T identifiers and the route in reason. Omit clean packets.
No packet can borrow another ticket's coverage. Do not assume a number of errors."""
    return {
        "messages": [
            {"role": "system", "content": instructions},
            {"role": "user", "content": json.dumps(archive)},
        ],
        "response_format": {
            "type": "json_schema",
            "json_schema": {"name": "field_audit", "schema": schema, "strict": True},
        },
    }


def score(rows, expected):
    if not isinstance(rows, list) or any(
        not isinstance(r, dict)
        or not all(isinstance(r.get(k), str) for k in ("id", "rule", "reason"))
        or r["rule"] not in RULES
        for r in rows
    ):
        raise ValueError("Malformed findings")
    found = {(item["id"], item["rule"]) for item in rows}
    truth = set(expected.items())
    return {
        "hits": len(found & truth),
        "misses": len(truth - found),
        "false_alarms": len(found - truth),
        "duplicates": len(rows) - len(found),
        "expected": expected,
        "findings": rows,
    }


def join_check(archive):
    """Deterministic baseline only for the generated register formats. No answer key."""
    import re

    records = archive["registers"]
    text = {r.split()[0]: r for r in records["handover"]}
    for r in records["amendments"]:
        text[r.split()[0]] += " " + r
    routes = {
        r.split()[0]: int(re.search(r"haul route (\d)", r)[1])
        for r in records["approvals"]
    }
    output = []
    for r in records["index"]:
        job, site, ticket = re.findall(r"[HST]\d{6}", r)
        route = routes[site]
        for threshold, rule, word in [
            (1, "TEA", "Hudson Tea"),
            (2, "PARK", "Park"),
            (3, "NEW", "new"),
        ]:
            if route >= threshold and word not in text[ticket]:
                output.append(
                    dict(
                        id=job,
                        rule=rule,
                        reason=f"{site} route {route}, ticket {ticket}",
                    )
                )
    return output
