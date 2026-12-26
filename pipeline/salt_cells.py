"""The salt map's cell state, decided once (docs/app/saltmap.js only paints it): what colours each ~1.1 km cell of the area's box in one
month of one view, in this order (first that holds):
  0 READING  a KTTV station that reads this month within SALT_KM (25 km),
  1 FRESH    a fresh rule: beyond the longest reported 4‰ reach in any month (limits.is_fresh), or the wet-season rule (limits.wet_fresh),
  2 ESTIMATE within SALT_EST_KM (50 km) of such a station,
  4 MODEL    the model fill has a value (salt_model.py), else
  3 NONE     nothing (grey).
A station colours a month of a view when it has that view and, for a window station (a few days' map), a value that month, otherwise when
`read` lists the month. The colour value of a READING or ESTIMATE cell is blended in the browser from the same stations (`sets`, `readers`).
Plan: archive/plans/2026-12-06-salt-cells.md. Run: python3 pipeline/salt_cells.py (state shares per province, February and September)."""
import math

import numpy as np

import limits
import salinity

STEP = 0.01  # degrees (about 1.1 km)
READING, FRESH, ESTIMATE, NONE, MODEL = range(5)
VIEWS = ("typical", "elnino")


def km(la, lo, la0, lo0):
    """salinity.km_between over arrays."""
    p1, p2 = np.radians(la), np.radians(la0)
    h = np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(np.radians(lo0 - lo) / 2) ** 2
    return 12742 * np.arcsin(np.sqrt(h))


def has_model(x, la, lo):
    """True where salt_model.lookup(x, la, lo) finds a cell (the nearest masked cell within one step); x is salt_model.export(...)."""
    cols = x["cols"]
    rows = len(x["mask"]) // cols
    M = np.array([c != "." for c in x["mask"]]).reshape(rows, cols)
    I, J = np.round((la - x["s"]) / x["step"]).astype(int), np.round((lo - x["w"]) / x["step"]).astype(int)
    out = np.zeros(np.broadcast(I, J).shape, bool)
    for da in (-1, 0, 1):
        for db in (-1, 0, 1):
            a, b = I + da, J + db
            out |= (a >= 0) & (a < rows) & (b >= 0) & (b < cols) & M[np.clip(a, 0, rows - 1), np.clip(b, 0, cols - 1)]
    return out


def reads(st, view, m):
    """Does the station colour month m (0-based) of this view? (the rule docs/app/saltmap.js used to hold)"""
    if view not in st:
        return False
    return st[view]["monthly"][m] is not None if st.get("window") else m in st["read"]


def make(db, bounds, model=None):
    """{"s", "w", "step", "rows", "cols", "sets", "readers", "grid"}: grid[view][m] is a rows x cols uint8 array of states (row 0 is the
    southern edge); sets are lists of station names, readers[view][m] the index of the set that colours month m. bounds: build.area_bounds;
    model: salt_model.export(...) or None (then no cell has state 4)."""
    s, w = bounds["s"], bounds["w"]
    rows, cols = round((bounds["n"] - s) / STEP), round((bounds["e"] - w) / STEP)
    la, lo = (s + (np.arange(rows) + .5) * STEP)[:, None], (w + (np.arange(cols) + .5) * STEP)[None, :]
    reach, rule = salinity.max_reach(db), limits.wet_rule()
    away = [km(la, lo, a, b) - sl for a, b, sl in limits.mouths(db["stations"])]  # km beyond each mouth, less its slack
    dry = np.all([d > limits.FRESH_MARGIN * reach for d in away], axis=0) if reach is not None else np.zeros((rows, cols), bool)
    notices = [(x["lat"], x["lon"]) for x in db["stations"].values() if x.get("from") == "camau_notice"]
    wet = (np.broadcast_to(lo < rule["west_of"], (rows, cols)) & np.all([d > rule["km"] for d in away], axis=0)
           & np.all([km(la, lo, a, b) > rule["exclude_km"] for a, b in notices], axis=0)) if rule else np.zeros((rows, cols), bool)
    mdl = has_model(model, la, lo) if model else np.zeros((rows, cols), bool)
    sts, sets, near, readers, grid = salinity.stations(db), [], {}, {}, {}
    for view in VIEWS:
        readers[view], grid[view] = [], []
        for m in range(12):
            names = [x["name"] for x in sts if reads(x, view, m)]
            if names not in sets:
                sets.append(names)
                d = np.full((rows, cols), np.inf)
                for x in sts:
                    if x["name"] in names:
                        d = np.minimum(d, km(la, lo, x["lat"], x["lon"]))
                near[len(sets) - 1] = d
            k = sets.index(names)
            d = near[k]
            fresh = dry | (wet if rule and m + 1 in rule["months"] else False)
            st = np.where(mdl, MODEL, NONE)
            st = np.where(d <= salinity.SALT_EST_KM, ESTIMATE, st)
            st = np.where(fresh, FRESH, st)
            st = np.where(d <= salinity.SALT_KM, READING, st)
            readers[view].append(k)
            grid[view].append(st.astype(np.uint8))
    return {"s": s, "w": w, "step": STEP, "rows": rows, "cols": cols, "sets": sets, "readers": readers, "grid": grid}


def state_at(c, view, m, la, lo):
    """The state of the cell holding the point, or None outside the box (what docs/app/cells.js `at` does)."""
    i, j = math.floor((la - c["s"]) / c["step"]), math.floor((lo - c["w"]) / c["step"])
    return int(c["grid"][view][m][i, j]) if 0 <= i < c["rows"] and 0 <= j < c["cols"] else None


def runs(row):
    """'<state><length>;' runs of one row."""
    cut = np.flatnonzero(np.diff(row)) + 1
    return ";".join(f"{row[a]}{b - a}" for a, b in zip(np.r_[0, cut], np.r_[cut, len(row)]))


def export(c):
    """The JSON docs/app/cells.js reads: states[view][month] is the rows (south first) joined by '|', each a list of 'state+length' runs."""
    return {"_readme": "The salt map's cell state per cell, month and view (pipeline/salt_cells.py, written by pipeline/build.py). "
            "states[view][month]: rows from the southern edge s upward, joined by '|'; a row is runs 'state+length' joined by ';' from the western edge w, "
            "cells of `step` degrees. State 0 a station reads within 25 km, 1 fresh rule, 2 estimate ring, 3 nothing, 4 model fill. "
            "sets: names of the stations that colour a month; readers[view][month]: the set index.",
            "s": c["s"], "w": c["w"], "step": c["step"], "rows": c["rows"], "cols": c["cols"], "sets": c["sets"], "readers": c["readers"],
            "states": {v: ["|".join(runs(r) for r in a) for a in c["grid"][v]] for v in VIEWS}}


def decode(x, view, m):
    """The rows x cols array of export(c)["states"][view][m]."""
    out = np.zeros((x["rows"], x["cols"]), np.uint8)
    for i, row in enumerate(x["states"][view][m].split("|")):
        k = 0
        for t in row.split(";"):
            out[i, k:k + int(t[1:])] = int(t[0])
            k += int(t[1:])
    return out


if __name__ == "__main__":
    import sys

    import build
    import coverage
    import salt_model
    sys.stdout.reconfigure(encoding="utf-8")
    c = make(salinity.DATA, build.area_bounds(salinity.DATA["area"]), salt_model.export(salt_model.model(salinity.DATA)))
    for view, m, label in (("typical", 1, "February"), ("typical", 8, "September"), ("elnino", 11, "December, El Niño")):
        print(label)
        for pid, v in coverage.shares(c, view, m).items():
            print(f"{pid:10s} " + "  ".join(f"{k} {x:4.0%}" for k, x in v.items()))
