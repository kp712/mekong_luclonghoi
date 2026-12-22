"""Rain and topsoil for each commune -> data/raw/commune_land.json.gz.

Rain: CHIRPS v3.0 monthly (as fetch_chirps.py) at the commune's point, Dec 2000 to the newest published month.
Soil: SoilGrids 2.0 (ISRIC, CC BY 4.0) clay and organic carbon, 0-15 cm, as the median of the ~250 m pixels inside the
commune that have soil (towns and water have none). ISRIC's map service sends the whole Delta at once.
Needs numpy, tifffile, imagecodecs. Months already read are kept in data/raw/cells/ (not committed).
Run: python pipeline/fetch_land.py
"""
import gzip
import hashlib
import io
import json
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date

import numpy as np
import tifffile

from fetch_chirps import month, months_to_fetch
from floods import pixels
from make_communes import load
from make_outlines import ROOT, rings_of

CACHE = ROOT / "data" / "raw" / "cells" / "chirps_communes"
OUT = ROOT / "data" / "raw" / "commune_land.json.gz"
FIRST = "2000-12"
BOX = (8.3, 11.2, 103.1, 106.9)  # south, north, west, east
WCS = ("https://maps.isric.org/mapserv?map=/map/{prop}.map&SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage"
       "&COVERAGEID={prop}_{depth}_mean&FORMAT=image/tiff&SUBSET=long({w},{e})&SUBSET=lat({s},{n})"
       "&SUBSETTINGCRS=http://www.opengis.net/def/crs/EPSG/0/4326&OUTPUTCRS=http://www.opengis.net/def/crs/EPSG/0/4326")
DEPTHS = {"0-5cm": 5, "5-15cm": 10}  # cm each layer counts for


def soil_map(prop):
    """(0-15 cm values in % clay or g/kg carbon with NaN where there is no soil, west, north, cell width, cell height)."""
    total = 0
    for depth, cm in DEPTHS.items():
        url = WCS.format(prop=prop, depth=depth, s=BOX[0], n=BOX[1], w=BOX[2], e=BOX[3])
        with urllib.request.urlopen(url, timeout=300) as r:
            page = tifffile.TiffFile(io.BytesIO(r.read())).pages[0]
        a = page.asarray().astype(float)
        a[a <= 0] = np.nan
        total = total + a * cm
    dx, dy = page.tags["ModelPixelScaleTag"].value[:2]
    west, north = page.tags["ModelTiepointTag"].value[3:5]
    return total / sum(DEPTHS.values()) / 10, west, north, dx, dy  # SoilGrids stores both in tenths


def soil(polys):
    """{commune: {"clay_pct", "soc_g_kg"} or None}; polys = {commune: rings of (lon, lat)}."""
    values = {}
    for prop, key in (("clay", "clay_pct"), ("soc", "soc_g_kg")):
        a, west, north, dx, dy = soil_map(prop)
        for i, rings in polys.items():
            scaled = [(np.array(r) - (west, north)) / (dx, dy) for r in rings]  # pixel units, north edge at 0
            rows, cols = pixels(scaled, a.shape, 0, 0, 1)
            found = a[rows, cols]
            found = found[~np.isnan(found)]
            values.setdefault(i, {})[key] = round(float(np.median(found)), 1) if len(found) else None
    return {i: None if None in v.values() else v for i, v in values.items()}


def rain(points):
    """([months], {commune: [mm]}) from Dec 2000 to the newest published month."""
    cache = CACHE / hashlib.sha1(json.dumps(points).encode()).hexdigest()[:12]  # a moved point reads again
    cache.mkdir(parents=True, exist_ok=True)
    months = [(y, m) for y, m in months_to_fetch() if f"{y}-{m:02d}" >= FIRST]

    def one(ym):
        path = cache / f"{ym[0]}-{ym[1]:02d}.json"
        if path.exists():
            return json.loads(path.read_text(encoding="utf-8"))
        try:
            got = month(*ym, points, near=6)
        except urllib.error.HTTPError as e:
            if ym == months[-1] and e.code == 404:  # not published yet
                return None
            raise
        part = path.with_suffix(".part")
        part.write_text(json.dumps(got), encoding="utf-8")
        part.replace(path)
        return got

    with ThreadPoolExecutor(3) as ex:  # more draws HTTP 429 from the CHC server
        got = [g for g in ex.map(one, months) if g is not None]
    return [f"{y}-{m:02d}" for y, m in months[:len(got)]], {p["id"]: [g[p["id"]] for g in got] for p in points}


def main():
    communes = json.loads((ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    polys = {f["properties"]["adm2_pcode"]: rings_of(f["geometry"]) for f in load()}
    soils = soil(polys)
    print(f"soil for {sum(v is not None for v in soils.values())} of {len(soils)} communes", flush=True)
    months, mm = rain([{"id": i, "lat": c["lat"], "lon": c["lon"]} for i, c in communes.items()])
    out = {"source": {"rain": "CHIRPS v3.0 monthly (Climate Hazards Center, UC Santa Barbara), https://www.chc.ucsb.edu/data/chirps3",
                      "soil": "SoilGrids 2.0 (ISRIC), CC BY 4.0, https://www.isric.org/explore/soilgrids",
                      "fetched": date.today().isoformat()},
           "months": months, "rain": mm, "soil": soils}
    OUT.write_bytes(gzip.compress(json.dumps(out, separators=(",", ":")).encode("utf-8"), mtime=0))
    print(f"rain {months[0]} to {months[-1]}, {OUT.stat().st_size // 1024} KB -> {OUT}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
