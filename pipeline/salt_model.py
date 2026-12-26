"""The salt map's last state: a model for the cells no reading, fresh rule or 50 km estimate reaches (Ken, 6 Dec 2026).
Two zones, because they behave differently (leave-one-station-out error, January-May, research/salinity-100pct.md):
  E, the Mekong side: S = A * exp(-d / L), d = km to the sea edge, A and L fitted per month and view to the stations that read it (error 3.5-4.4‰);
  W, the Gulf and Cà Mau side (canals and sluices decide, distance to the sea does not): the nearest reading, however far (error 2-13‰);
  I, islands: the nearest island reading (the Kiên Giang survey of Phú Quốc).
Anchors are every station that read the month (bulletin, table, Nam Bộ map, Cà Mau notice, Kiên Giang survey) plus the June anchors of
salinity_siwrr_weekly.json. A month a zone has no anchor for is interpolated cell by cell between the months it has (round the year); a month
no zone has any anchor for (Oct-Dec) is shown as classes only (fresh under 1‰ or brackish 1-4‰, never salty: no station profile calls
them salt months), never as a number.
In the wet-season rule's months an interpolated Mekong-side value is capped at 3.9‰ (the rule keeps that side under 4‰).
El Niño: a zone's own El Niño anchors where it has them, else the typical value times the measured El Niño/typical ratio.
Plans: archive/plans/2026-12-06-salinity-100pct.md. Run: python3 pipeline/salt_model.py (prints the error table)."""
import json
import math
import statistics

import coverage
import limits
import make_outlines
import salinity

RICH = 8  # anchors a zone needs to fit A and L (and to test them by leaving each out)
LS = range(5, 201, 5)  # km, the decay lengths tried
COAST_LAT = 10.40  # outline arcs 3 and 9 also run along the Cambodian border; north of this a vertex is not coast
MAINLAND_ARCS = (3, 9, 17, 20, 22, 24)  # outline arcs used by one province only that follow the mainland's sea edge (vn_geo.js numbers)
STEP = 0.03  # degrees between grid cells (about 3.3 km)
WET_MONTHS = (limits.wet_rule() or {}).get("months", ())  # the Mekong side's wet-season fresh rule (pipeline/wet_rule.json)
WET_CAP = 3.9  # ‰, just under the 4‰ the rule states
CLASSES = ((1.0, 0.5), (4.0, 2.5), (99.0, 8.0))  # (upper bound ‰, colour value): fresh, brackish, salty


def coast():
    """The mainland sea edge as polylines [[(lat, lon), ...]]."""
    g = make_outlines.OUT.read_text(encoding="utf-8")
    g = json.loads(g[g.index("{"):g.rindex("}") + 1])
    out = []
    for a in MAINLAND_ARCS:
        pts = [(y, x) for x, y in g["arcs"][a] if a not in (3, 9) or y <= COAST_LAT]
        if len(pts) >= 2:
            out.append(pts)
    return out


def _seg_km(la, lo, a, b):
    k = math.cos(math.radians(la)) * 111.32
    px, py, ax, ay, bx, by = lo * k, la * 110.57, a[1] * k, a[0] * 110.57, b[1] * k, b[0] * 110.57
    dx, dy = bx - ax, by - ay
    t = 0 if dx == dy == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def distance_km(la, lo, edge):
    """Straight-line km from a point to the mainland sea edge."""
    return min(_seg_km(la, lo, p[i], p[i + 1]) for p in edge for i in range(len(p) - 1))


def zone(la, lo, island=False):
    """'I' island, 'W' Gulf of Thailand and Cà Mau side, 'E' Mekong side (shortcut: a straight rule on the map, good to a few km)."""
    if island or lo < 104.3:
        return "I"
    return "W" if (lo < 105.55 and la < 10.5) or (lo < 105.95 and la < 9.6) else "E"


def cells():
    """[(lat, lon, zone, d)] one per cell of a lattice (lat and lon are whole multiples of STEP) whose centre is inside the 6 outlines;
    d is km to the sea edge."""
    edge, out = coast(), []
    for rings in coverage.provinces().values():
        pts = [p for r in rings for p in r]
        for i in range(math.floor(min(p[1] for p in pts) / STEP), math.ceil(max(p[1] for p in pts) / STEP) + 1):
            for j in range(math.floor(min(p[0] for p in pts) / STEP), math.ceil(max(p[0] for p in pts) / STEP) + 1):
                la, lo = round(i * STEP, 4), round(j * STEP, 4)
                if make_outlines.inside(lo, la, rings):
                    out.append((la, lo, zone(la, lo, not make_outlines.inside(lo, la, rings[:1])), distance_km(la, lo, edge)))
        for k, ring in enumerate(rings):  # an islet no lattice centre falls in gets the lattice cell nearest its middle, so it has a value too
            cx, cy = sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)
            if not any(make_outlines.inside(round(j * STEP, 4), round(i * STEP, 4), [ring]) for i in range(math.floor(min(p[1] for p in ring) / STEP), math.ceil(max(p[1] for p in ring) / STEP) + 1)
                       for j in range(math.floor(min(p[0] for p in ring) / STEP), math.ceil(max(p[0] for p in ring) / STEP) + 1)):
                la, lo = round(round(cy / STEP) * STEP, 4), round(round(cx / STEP) * STEP, 4)
                out.append((la, lo, zone(la, lo, k > 0), distance_km(la, lo, edge)))
    return sorted({(c[0], c[1]): c for c in reversed(out)}.values())  # one per lattice cell; a cell inside an outline wins over an islet's


def anchors(db, view, month):
    """{zone: [(lat, lon, ‰)]} of the stations that read this month (0-based) in this view; the June anchors join the typical view."""
    pts = [(s["lat"], s["lon"], s[view]["monthly"][month]) for s in salinity.kttv_stations(db) if view in s and s[view]["monthly"][month] is not None]
    if view == "typical":
        pts += db.get("siwrr", {}).get(month, [])
    out = {"E": [], "W": [], "I": []}
    for la, lo, v in pts:
        out[zone(la, lo)].append((la, lo, v))
    return out


def _best(ds, ys, Ls):
    best = None
    for L in Ls:
        w = [math.exp(-d / L) for d in ds]
        A = sum(y * x for y, x in zip(ys, w)) / (sum(x * x for x in w) or 1)
        e = sum((y - A * math.exp(-d / L)) ** 2 for d, y in zip(ds, ys))
        if best is None or e < best[0]:
            best = (e, A, L)
    return best[1], best[2]


def _near(pts, la, lo, skip=None):
    return min((p for i, p in enumerate(pts) if i != skip), key=lambda p: (p[0] - la) ** 2 + ((p[1] - lo) * 0.98) ** 2)[2]


def _loo(pts, edge, kind):
    """(rmse, share of right calls at 4‰) leaving each anchor out in turn, for the zone's own predictor."""
    errs, hit = [], 0
    ds = [distance_km(la, lo, edge) for la, lo, _ in pts] if kind == "E" else None
    for j, (la, lo, y) in enumerate(pts):
        if kind == "E":
            A, L = _best(ds[:j] + ds[j + 1:], [p[2] for p in pts[:j] + pts[j + 1:]], LS)
            p = A * math.exp(-ds[j] / L)
        else:
            p = _near(pts, la, lo, j)
        errs.append(p - y)
        hit += (p >= 4) == (y >= 4)
    return math.sqrt(sum(e * e for e in errs) / len(errs)), hit / len(errs)


def elnino_ratio(db, month):
    """Median of El Niño / typical monthly ‰ over the stations that have both views this month (typical at least 4‰), None if fewer than 3."""
    r = [s["elnino"]["monthly"][month] / s["typical"]["monthly"][month] for s in salinity.kttv_stations(db)
         if "typical" in s and "elnino" in s and (s["typical"]["monthly"][month] or 0) >= 4 and s["elnino"]["monthly"][month] is not None]
    return statistics.median(r) if len(r) >= 3 else None


def _between(vals, m):
    """Linear value of a 12-month cycle at month m from the nearest known months on either side (wrapping round the year)."""
    known = [i for i, v in enumerate(vals) if v is not None]
    before = min(known, key=lambda i: (m - i) % 12)
    after = min(known, key=lambda i: (i - m) % 12)
    if before == after:
        return vals[m]
    return vals[before] + (vals[after] - vals[before]) * ((m - before) % 12) / ((after - before) % 12)


def _direct(db, view, z, zc, edge, Lfull):
    """What a zone's own anchors give per month: (vals, errs, ns, accs, srcs), each 12 long, vals None where the zone has no anchor.
    E: A and L fitted (8 anchors or more) or A alone at the L of the nearest richer month (Lfull); W and I: the nearest anchor."""
    vals, errs, ns, accs, srcs = [None] * 12, [None] * 12, [0] * 12, [None] * 12, [""] * 12
    for m in range(12):
        pts = anchors(db, view, m)[z]
        ns[m] = len(pts)
        if not pts:
            continue
        if z != "E":
            vals[m] = [_near(pts, la, lo) for la, lo, _ in zc]
            errs[m], accs[m] = _loo(pts, edge, z) if len(pts) > 1 else (None, None)
            srcs[m] = "nearest"
            continue
        ds, ys = [distance_km(la, lo, edge) for la, lo, _ in pts], [p[2] for p in pts]
        if len(pts) >= RICH:
            A, L = _best(ds, ys, LS)
            errs[m], accs[m] = _loo(pts, edge, "E")
            srcs[m] = "fit"
        else:
            near = min(Lfull, key=lambda i: min((i - m) % 12, (m - i) % 12))
            L = Lfull[near]
            w = [math.exp(-d / L) for d in ds]
            A = sum(y * x for y, x in zip(ys, w)) / sum(x * x for x in w)
            errs[m] = math.sqrt(sum((y - A * x) ** 2 for y, x in zip(ys, w)) / len(ys))
            srcs[m] = "fit, few anchors"
        vals[m] = [A * math.exp(-d / L) for _, _, d in zc]
    return vals, errs, ns, accs, srcs


def model(db, grid=None):
    """The whole model: {"grid": [(lat, lon, zone, d)], "val": {view: [12 lists of ‰, one per cell]}, "cls": [months shown as classes],
    "err": {view: {zone: [12 ‰]}}, "n": {view: {zone: [12 anchor counts]}}, "acc": {view: {zone: [12 right-call shares or None]}},
    "src": {view: {zone: [12 words]}}}. src: how a zone's value that month arose (fit, nearest, derived = El Niño from typical x ratio, interpolated)."""
    grid, edge = grid or cells(), coast()
    cls = [m + 1 for m in range(12) if not any(anchors(db, "typical", m).values())]  # no zone has an anchor: three classes only
    e_pts = [anchors(db, "typical", m)["E"] for m in range(12)]
    Lfull = {m: _best([distance_km(la, lo, edge) for la, lo, _ in e_pts[m]], [p[2] for p in e_pts[m]], LS)[1] for m in range(12) if len(e_pts[m]) >= RICH}
    ratios = [elnino_ratio(db, m) for m in range(12)]
    ratio = [r if r is not None else _between(ratios, m) if any(x is not None for x in ratios) else 1.0 for m, r in enumerate(ratios)]
    out = {"grid": grid, "cls": cls, "val": {v: [None] * 12 for v in ("typical", "elnino")}, "err": {}, "n": {}, "acc": {}, "src": {}}
    for v in ("typical", "elnino"):
        out["err"][v], out["n"][v], out["acc"][v], out["src"][v] = {}, {}, {}, {}
    cell = {z: [i for i, c in enumerate(grid) if c[2] == z] for z in "EWI"}
    per = {v: [[0.0] * len(grid) for _ in range(12)] for v in out["val"]}
    for z in "EWI":
        zc = [(grid[i][0], grid[i][1], grid[i][3]) for i in cell[z]]
        typ = _direct(db, "typical", z, zc, edge, Lfull)
        wide = max([e for e in typ[1] if e is not None] or [11.0])  # a month with no anchor is as uncertain as the worst fitted one
        for view in ("typical", "elnino"):
            vals, errs, ns, accs, srcs = typ if view == "typical" else _direct(db, "elnino", z, zc, edge, Lfull)
            vals, errs, srcs = list(vals), list(errs), list(srcs)
            for m in range(12):
                if vals[m] is None and view == "elnino" and typ[0][m] is not None:
                    vals[m], errs[m], srcs[m] = [x * ratio[m] for x in typ[0][m]], typ[1][m], "derived"
            for m in range(12):
                if vals[m] is None:
                    vals[m] = [_between([vals[k][i] if vals[k] else None for k in range(12)], m) for i in range(len(zc))] if any(vals) else [0.0] * len(zc)
                    errs[m], srcs[m] = wide, "interpolated"
                    if z == "E" and m + 1 in WET_MONTHS:  # the cited wet-season rule keeps the Mekong side under 4‰, near the mouths too (shortcut: assumed within 25 km of a mouth)
                        vals[m], srcs[m] = [min(x, WET_CAP) for x in vals[m]], "interpolated, capped"
            # floor 2‰: the survey dots were read off a map to about 2‰, so no zone is better known than that
            out["err"][view][z], out["n"][view][z], out["acc"][view][z], out["src"][view][z] = [max(2.0, round(e if e is not None else wide, 1)) for e in errs], ns, accs, srcs
            for m in range(12):
                for k, gi in enumerate(cell[z]):
                    per[view][m][gi] = max(0.0, vals[m][k])
    for view in per:
        for m in cls:  # classes only: the colour value of the cell's class. No station profile calls these months salty, so the map never
            # paints them salty from interpolation alone: the salt card says "under 4‰" for them (critique 24 Dec F8)
            per[view][m - 1] = [next(c for hi, c in CLASSES if min(x, WET_CAP) < hi) for x in per[view][m - 1]]
        out["val"][view] = per[view]
    return out


CHARS = 92  # a value is one character: chr(33 + round(2 * ‰)), at most 46‰


def export(r):
    """The model as the JSON docs/app/saltmap.js reads (r = model(...)): the lattice mask (one char per lattice cell: E, W, I zone or '.' outside)
    and, per view and month, one char per masked cell in mask order."""
    g = r["grid"]
    i0, i1 = min(round(c[0] / STEP) for c in g), max(round(c[0] / STEP) for c in g)
    j0, j1 = min(round(c[1] / STEP) for c in g), max(round(c[1] / STEP) for c in g)
    at = {(round(c[0] / STEP), round(c[1] / STEP)): k for k, c in enumerate(g)}
    mask = "".join(g[at[i, j]][2] if (i, j) in at else "." for i in range(i0, i1 + 1) for j in range(j0, j1 + 1))
    order = [at[i, j] for i in range(i0, i1 + 1) for j in range(j0, j1 + 1) if (i, j) in at]
    ch = lambda v: chr(33 + min(CHARS, round(2 * v)))
    return {"_readme": "The salt map's model fill (pipeline/salt_model.py, written by pipeline/build.py): a modelled value, never a reading. "
            "mask: one char per lattice cell, row by row from s, w upward and eastward (E Mekong side, W Gulf and Cà Mau side, I islands, . outside); "
            "val[view][month]: one char per masked cell in mask order, chr(33 + 2 x permille); cls: months shown as three classes only; "
            "err, n, src: per view, zone and month the error (permille), the anchors and how the value arose.",
            "s": round(i0 * STEP, 4), "w": round(j0 * STEP, 4), "step": STEP, "cols": j1 - j0 + 1, "mask": mask, "cls": r["cls"],
            "val": {v: ["".join(ch(r["val"][v][m][k]) for k in order) for m in range(12)] for v in r["val"]},
            "err": r["err"], "n": r["n"], "src": r["src"]}


def lookup(x, la, lo):
    """(index of the nearest masked cell within one step of the point in the export x, or None), as saltmap.js does it."""
    i, j = round((la - x["s"]) / x["step"]), round((lo - x["w"]) / x["step"])
    rows = len(x["mask"]) // x["cols"]
    cand = [(abs(a - i) + abs(b - j), a, b) for a in range(i - 1, i + 2) for b in range(j - 1, j + 2)
            if 0 <= a < rows and 0 <= b < x["cols"] and x["mask"][a * x["cols"] + b] != "."]
    if not cand:
        return None
    _, a, b = min(cand)
    return sum(c != "." for c in x["mask"][:a * x["cols"] + b])


if __name__ == "__main__":
    import sys
    sys.stdout.reconfigure(encoding="utf-8")
    r = model(salinity.DATA)
    print("classes only in months", r["cls"], "cells", len(r["grid"]))
    for view in ("typical", "elnino"):
        for z in "EWI":
            print(view, z)
            for m in range(12):
                a = r["acc"][view][z][m]
                print(f"  {m + 1:2d} n={r['n'][view][z][m]:2d} {r['src'][view][z][m]:16s} err=±{r['err'][view][z][m]:4.1f} acc={'-' if a is None else round(a, 2)}")
