"""How much of each province's map is coloured by what, read from the cell states (salt_cells.py): a station reading, a fresh rule, an
estimate ring, the model fill; the rest is the gap. Run: python3 pipeline/salt_cells.py"""
import json

import make_outlines
import salt_cells

STEP = 0.02  # degrees (about 2 km) between sampled cells
KEYS = {salt_cells.READING: "station", salt_cells.FRESH: "fresh", salt_cells.ESTIMATE: "estimate", salt_cells.MODEL: "model", salt_cells.NONE: "gap"}


def provinces():
    text = make_outlines.OUT.read_text(encoding="utf-8")
    g = json.loads(text[text.index("{"):text.rindex("}") + 1])
    return {k: [make_outlines.ring_pts(g["arcs"], r) for r in rs] for k, rs in g["province"].items()}


def shares(c, view, m, step=STEP):
    """{province: {"station", "fresh", "estimate", "model", "gap"}} as fractions of the sampled cells inside it, from the state grid c
    (salt_cells.make) in month m (0-based) of a view; a cell counts once, under the state the map paints it."""
    out = {}
    for pid, rings in provinces().items():
        pts = [p for r in rings for p in r]
        n = dict.fromkeys(KEYS.values(), 0)
        lat = min(p[1] for p in pts)
        while lat < max(p[1] for p in pts):
            lon = min(p[0] for p in pts)
            while lon < max(p[0] for p in pts):
                if make_outlines.inside(lon, lat, rings):
                    k = salt_cells.state_at(c, view, m, lat, lon)
                    n[KEYS[salt_cells.NONE if k is None else k]] += 1
                lon += step
            lat += step
        total = sum(n.values())
        out[pid] = {k: v / total for k, v in n.items()}
    return out
