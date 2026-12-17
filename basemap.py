import xml.etree.ElementTree as et
from pathlib import Path

nodes, ways = {}, {}
for file in Path("data").glob("site*.osm"):
    root = et.parse(file)
    for n in root.iter("node"):
        nodes[n.get("id")] = (
            round((float(n.get("lon")) + 74.04) * 84350, 1),
            round((40.765 - float(n.get("lat"))) * 111100, 1),
        )
    for w in root.iter("way"):
        ps = [nodes[n.get("ref")] for n in w.findall("nd") if n.get("ref") in nodes]
        if len(ps) > 1:
            ways[w.get("id")] = ({t.get("k"): t.get("v") for t in w.findall("tag")}, ps)

from collections import defaultdict

layers = defaultdict(list)
for id, (t, p) in ways.items():
    kind = t.get("highway")
    if id == "724381700":
        layers["river"].append(p + [(2800, -200), (2800, 3500), p[0]])
    elif t.get("man_made") == "pier" and len(p) > 3:
        layers["pier"].append(p)
    elif "building" in t and p[0] == p[-1]:
        layers["building"].append(p)
    elif (
        t.get("leisure") in ["park", "playground", "pitch", "garden"]
        or t.get("landuse") in ["grass", "forest", "recreation_ground"]
        or t.get("natural") in ["wood", "scrub", "grassland"]
    ):
        if p[0] == p[-1]:
            layers["park"].append(p)
    elif t.get("railway") in ["light_rail", "rail"] and t.get("tunnel") != "yes":
        layers["rail"].append(p)
    elif kind and t.get("tunnel") != "yes":
        if kind in [
            "motorway",
            "primary",
            "secondary",
            "trunk",
            "tertiary",
            "trunk_link",
            "primary_link",
            "motorway_link",
        ]:
            layers["major"].append(p)
        elif kind in [
            "unclassified",
            "residential",
            "living_street",
            "road",
            "secondary_link",
        ]:
            layers["road"].append(p)
        elif kind in ["service", "pedestrian", "cycleway", "footway", "path", "steps"]:
            layers["path"].append(p)


def path(points):
    return "M" + " ".join("%g,%g" % pt for pt in points)


svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="2250" height="2100" viewBox="-450 0 2250 2100"><title>Hoboken and Weehawken | © OpenStreetMap contributors, ODbL 1.0</title><rect x="-450" width="2250" height="2100" fill="#f3f1e9"/>'
]


def draw(k, color="none", s="none", w=0, dash="none"):
    svg.append(
        f'<path fill="{color}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="{dash}" d="'
        + "".join(path(p) for p in layers[k])
        + '"/>'
    )


draw("river", "#b7dbef", "#a2c9dc", 2)
draw("pier", "#efece4", "#c8c7bf", 1)
draw("park", "#c4dfbe", "#bbd9b6", 1)
draw("path", "none", "#fffdf9", 2.8)
draw("building", "#e2dfd6", "#d5d2c9", 0.9)
draw("major", "none", "#d6d3ca", 15)
draw("road", "none", "#dfdcd2", 10)
draw("road", "none", "#ffffff", 8)
draw("major", "none", "#ffffff", 12)
draw("rail", "none", "#c0bbb2", 4)
draw("rail", "none", "#f5f3ed", 1.7, "7 5")
svg.append("</svg>")
Path("public/hoboken.svg").write_text("".join(svg), encoding="utf8")
print({k: len(v) for k, v in layers.items()})
