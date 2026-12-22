"""Commune outlines of the Mekong Delta -> docs/data/communes.json (the commune picker loads it; nothing else does).

Source: OCHA COD-AB Viet Nam (HDX), admin2: the communes valid since 1 July 2025, CC BY-IGO. Kept: the communes of
sites.PROVINCES except those of old Tây Ninh, which is not part of the Delta; islands are in. Saved once to
data/raw/adm2_vnm_delta.geojson.gz (downloaded if missing).
Output: arcs and rings as in vn_geo.js (make_outlines.py), and per commune its name, province id and one point inside it.
Run: python pipeline/make_communes.py
"""
import gzip
import json
import sys

from make_outlines import MIN_AREA, ROOT, area, codab, dp, inside, ring_pts, rings_of, topology
from sites import PROVINCES

RAW = ROOT / "data" / "raw" / "adm2_vnm_delta.geojson.gz"
OUT = ROOT / "docs" / "data" / "communes.json"
SRC = {"title": "OCHA COD-AB Viet Nam (HDX): communes valid from 1 July 2025, OCHA ROAP + Government of Viet Nam, CC BY-IGO",
       "url": "https://data.humdata.org/dataset/cod-ab-vnm"}
# shortcut: ~170 m keeps the file near 75 KB gzip, but about 1 point in 100 near a border reads as the neighbour;
# the picker must show the commune's name so it can be changed. Lower TOL if that is not enough.
TOL = 0.0015
# the 36 communes of old (pre-July 2025) Tây Ninh: those whose centre falls in the 2020 province outline
OLD_TAY_NINH = {f"VNM.030.{n:03d}" for n in (
    2, 4, 5, 6, 11, 12, 16, 20, 24, 26, 27, 28, 30, 33, 34, 38, 42, 43, 45, 47, 48, 56, 57, 64, 66, 70, 71, 72, 75, 77,
    85, 86, 90, 91, 92, 94)}


def load():
    """COD-AB features of the Delta communes, trimmed to what is used."""
    if not RAW.exists():
        keep = {p["name"]["vi"] for p in PROVINCES}
        feats = []
        for f in codab("admin2"):
            q = f["properties"]
            if q["adm1_name"] in keep and q["adm2_pcode"] not in OLD_TAY_NINH:
                feats.append({"type": "Feature", "properties": {k: q[k] for k in ("adm2_pcode", "adm2_name", "adm1_name")},
                              "geometry": {"type": "MultiPolygon",  # ~10 m is plenty, and keeps the saved file small
                              "coordinates": [[[(round(x, 4), round(y, 4)) for x, y in r]] for r in rings_of(f["geometry"])]}})
        assert len(feats) == 555, ("expected 555 Delta communes: have names or codes changed?", len(feats))
        text = json.dumps({"type": "FeatureCollection", "features": feats}, ensure_ascii=False, separators=(",", ":"))
        RAW.write_bytes(gzip.compress(text.encode("utf-8"), mtime=0))
    return json.loads(gzip.decompress(RAW.read_bytes()))["features"]


def point_in(rings):
    """A point inside the commune (a centroid can fall outside a bent one): the middle of the widest stretch of the
    horizontal line through the middle of its largest ring."""
    big = max(rings, key=area)
    ys = [y for _, y in big]
    y = (min(ys) + max(ys)) / 2
    xs = sorted(x1 + (y - y1) * (x2 - x1) / (y2 - y1) for r in rings for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1])
                if (y1 > y) != (y2 > y))
    a, b = max(zip(xs[::2], xs[1::2]), key=lambda s: s[1] - s[0])
    return (a + b) / 2, y


def main():
    feats = load()
    names = {p["name"]["vi"]: p["id"] for p in PROVINCES}
    geo = {}
    for f in feats:
        rings = rings_of(f["geometry"])
        biggest = max(rings, key=area)  # specks of islets go; a commune always keeps its largest ring
        geo[f["properties"]["adm2_pcode"]] = [r for r in rings if r is biggest or area(r) >= MIN_AREA / 10]
    arcs, commune = topology(geo)
    small = []
    for a in arcs:
        s = dp(a, TOL)
        small.append(a if a[0] == a[-1] and len(s) < 4 else s)  # a tiny island keeps its shape
    small = [[[round(x, 4), round(y, 4)] for x, y in a] for a in small]
    out = {}
    for f in feats:
        q = f["properties"]
        i = q["adm2_pcode"]
        rings = [ring_pts(small, r) for r in commune[i]]
        flat = [n for n, r in zip(commune[i], rings) if len(set(map(tuple, r))) >= 3]  # drop slivers simplified to a line
        rings = [ring_pts(small, r) for r in flat]
        x, y = point_in(geo[i])  # from the source outline: data for this point must be this commune's
        assert inside(x, y, rings), i
        out[i] = {"name": q["adm2_name"], "province": names[q["adm1_name"]], "lat": round(y, 5), "lon": round(x, 5), "rings": flat}
    text = json.dumps({"src": SRC, "arcs": small, "communes": out}, ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(text, encoding="utf-8")
    print(f"{len(out)} communes, {len(small)} arcs, {len(text.encode()) // 1024} KB, {len(gzip.compress(text.encode())) // 1024} KB gzip")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
