"""Roads, rivers, canals and town names for the commune picker's map -> docs/data/basemap.json.

Source: OpenStreetMap, as cut up by HOTOSM for HDX (ODbL), read from their tile files with range requests. A line or
town is kept when it lies in a Delta commune of docs/data/communes.json; old Tây Ninh and Cambodia are left out.
Needs: pip install pmtiles mapbox-vector-tile
Run: python pipeline/make_basemap.py
"""
import gzip
import json
import math
import sys
import urllib.request

from make_outlines import ROOT, dp, inside, ring_pts

OUT = ROOT / "docs" / "data" / "basemap.json"
BASE = "https://production-raw-data-api.s3.amazonaws.com/ISO3/VNM/"
SRC = {"title": "Roads, waterways and towns © OpenStreetMap contributors (ODbL), HOTOSM export on HDX",
       "url": "https://www.openstreetmap.org/copyright"}
Z = 10          # the tile zoom read: main roads and named waterways are all there
TOL = 0.0006    # ~65 m: lines are for finding your way, not measuring
KINDS = {"motorway": "road", "trunk": "road", "primary": "road", "secondary": "road", "river": "river", "canal": "canal"}
LAYERS = (("roads/hotosm_vnm_roads_osm", "highway"), ("waterways/hotosm_vnm_waterways_osm", "waterway"),
          ("populated_places/hotosm_vnm_populated_places_osm", "place"))


def communes():
    """[(bbox, rings)] of the Delta communes."""
    data = json.loads((ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))
    out = []
    for c in data["communes"].values():
        rings = [ring_pts(data["arcs"], r) for r in c["rings"]]
        xs, ys = zip(*(p for r in rings for p in r))
        out.append(((min(xs), min(ys), max(xs), max(ys)), rings))
    return out


def in_delta(x, y, areas):
    return any(w <= x <= e and s <= y <= n and inside(x, y, rings) for (w, s, e, n), rings in areas)


def tiles(areas):
    """The Z tiles that touch any commune."""
    n = 2 ** Z
    tx = lambda lon: int((lon + 180) / 360 * n)
    ty = lambda lat: int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return sorted({(x, y) for (w, s, e, north), _ in areas
                   for x in range(tx(w), tx(e) + 1) for y in range(ty(north), ty(s) + 1)})


def lonlat(x, y, px, py, extent):
    """A point inside tile (x, y); the decoder counts py up from the bottom edge."""
    n = 2 ** Z
    lat = math.atan(math.sinh(math.pi * (1 - 2 * (y + 1 - py / extent) / n)))
    return [round((x + px / extent) / n * 360 - 180, 4), round(math.degrees(lat), 4)]


def reader(url):
    from pmtiles.reader import Reader

    def get(offset, length):
        req = urllib.request.Request(url, headers={"Range": f"bytes={offset}-{offset + length - 1}"})
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.read()

    return Reader(get)


def main():
    import mapbox_vector_tile as mvt
    areas = communes()
    wanted = tiles(areas)
    lines = {"road": [], "river": [], "canal": []}
    towns = {}
    for path, tag in LAYERS:
        r = reader(f"{BASE}{path}.pmtiles")
        for x, y in wanted:
            raw = r.get(Z, x, y)
            if not raw:
                continue
            for layer in mvt.decode(gzip.decompress(raw)).values():
                ext = layer["extent"]
                for f in layer["features"]:
                    p, g = f["properties"], f["geometry"]
                    kind, c = p.get(tag), g["coordinates"]
                    if tag == "place":
                        name = p.get("name:vi") or p.get("name")
                        if kind in ("city", "town") and name and g["type"] == "Point":
                            lon, lat = lonlat(x, y, c[0], c[1], ext)
                            if in_delta(lon, lat, areas):
                                towns[name] = [name, lon, lat]
                        continue
                    if kind not in KINDS or g["type"] not in ("LineString", "MultiLineString"):
                        continue  # riverbanks drawn as areas are skipped: their centre lines are here too
                    for part in ([c] if g["type"] == "LineString" else c):
                        pts = [tuple(lonlat(x, y, a, b, ext)) for a, b in part]
                        if not any(in_delta(*q, areas) for q in (pts[0], pts[len(pts) // 2], pts[-1])):
                            continue
                        small = dp(pts, TOL)
                        if len(set(small)) > 1:
                            lines[KINDS[kind]].append([list(q) for q in small])
        print(path.split("/")[0], "done", file=sys.stderr)
    text = json.dumps({"src": SRC, "lines": lines, "towns": sorted(towns.values())}, ensure_ascii=False,
                      separators=(",", ":"))
    OUT.write_text(text, encoding="utf-8")
    print({k: len(v) for k, v in lines.items()}, len(towns), "towns,", len(text.encode()) // 1024, "KB,",
          len(gzip.compress(text.encode())) // 1024, "KB gzip")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
