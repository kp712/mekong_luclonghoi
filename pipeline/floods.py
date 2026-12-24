"""How much of each commune's rice land is under water, month by month -> data/raw/floods.json.

Source: Vu et al. 2022, yearly land use and 8-day MODIS flood maps of the Mekong Delta (232 m to 2017,
500 m from 2018; land use 500 m), Mendeley Data
kpftzmsyyz v2, CC BY 4.0 (paper: PMC9126835). Flood value 1 = water (flooding, lake, pond; 2 = mixed, not counted),
land use 6-9 = rice. Saved per commune: the share of rice pixels that are water, August to December, mean of 2015-2020;
null where the satellite sees almost no rice. flood_months() turns the shares into months, or None where the months
would only repeat water already there in June and July (ponds or channels in the rice pixels, not a season of flood).
Needs numpy and tifffile. The ~60 MB download is kept in data/raw/flood/ (not committed).
Run: python pipeline/floods.py
"""
import collections
import datetime
import json
import re
import shutil
import sys
import urllib.request
import zipfile

import numpy as np
import tifffile

from make_communes import load
from make_outlines import ROOT, rings_of

CACHE = ROOT / "data" / "raw" / "flood"
OUT = ROOT / "data" / "raw" / "floods.json"
URL = "https://data.mendeley.com/public-api/zip/kpftzmsyyz/download/2"
SRC = {"title": "Vu et al. 2022, land use and MODIS flood maps of the Vietnamese Mekong Delta 2000-2020, Mendeley Data v2, CC BY 4.0",
       "url": "https://data.mendeley.com/datasets/kpftzmsyyz/2", "verified": True}
YEARS = range(2015, 2021)
MONTHS = [6, 7, 8, 9, 10, 11, 12]   # June and July come before any flood season: the baseline (no map covers January to May)
YEAR_ROUND = 0.2  # this much water already in both of them is ponds or channels in the rice pixels, not a season of flood
MAPS = 161  # 27 a year, June to December; 2019 has 26
RICE = [6, 7, 8, 9]
MIN_RICE_KM2 = 2  # below that a share means little (an area: the maps are 232 m to 2017 and 500 m from 2018)
CUT = 0.25    # a month floods when this share of the rice land is water (Ken's choice on a map of three cuts, 22 Dec 2026)


def flood_months(shares):
    """[share for Jun..Dec] -> the months from August that usually flood. None = cannot judge: no rice, or months that
    look flooded in a commune that already has that much water in June and July."""
    if shares is None:
        return None
    months = [m for m, s in zip(MONTHS[2:], shares[2:]) if s >= CUT]
    return None if months and min(shares[:2]) >= YEAR_ROUND else months


def fetch():
    """Download the archive once and unpack the 2015-2020 flood and land use rasters into CACHE."""
    if CACHE.exists():
        return
    part = CACHE.with_name("flood.part")  # renamed to CACHE only when complete
    part.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(URL, headers={"User-Agent": "mekong-rotation-explorer/1.0"})
    with urllib.request.urlopen(req, timeout=300) as r, (part / "all.zip").open("wb") as f:
        shutil.copyfileobj(r, f)
    want = re.compile(r"(Flood|Landuse)_(%s)\D[^/]*$" % "|".join(map(str, YEARS)))
    with zipfile.ZipFile(part / "all.zip") as z:
        for name in filter(want.search, z.namelist()):
            (part / name.rsplit("/", 1)[-1]).write_bytes(z.read(name))
    (part / "all.zip").unlink()
    part.rename(CACHE)


def grid(path):
    """A raster -> (array, west edge, north edge, pixel size) in UTM 48N metres. 2018-2020 floods are flat ENVI files
    saved as .tiff, described by the .hdr beside them."""
    header = path.with_suffix(".hdr")
    if path.read_bytes()[:2] in (b"II", b"MM"):
        page = tifffile.TiffFile(path).pages[0]
        arr, scale, tie = page.asarray(), page.tags["ModelPixelScaleTag"].value, page.tags["ModelTiepointTag"].value
        return arr, tie[3], tie[4], scale[0]
    text = header.read_text()
    lines, samples = (int(re.search(k + r"\s*=\s*(\d+)", text).group(1)) for k in ("lines", "samples"))
    info = re.search(r"map info = \{([^}]*)\}", text).group(1).split(",")
    return np.fromfile(path, np.uint8).reshape(lines, samples), float(info[3]), float(info[4]), float(info[5])


def utm48(lon, lat):
    """WGS84 degrees -> UTM zone 48N metres (arrays)."""
    a, f, k0 = 6378137.0, 1 / 298.257223563, 0.9996
    e2 = f * (2 - f)
    ep2 = e2 / (1 - e2)
    p = np.radians(lat)
    n = a / np.sqrt(1 - e2 * np.sin(p) ** 2)
    t, c, x = np.tan(p) ** 2, ep2 * np.cos(p) ** 2, np.cos(p) * (np.radians(lon) - np.radians(105))
    m = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p
             - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * np.sin(2 * p)
             + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * np.sin(4 * p)
             - (35 * e2 ** 3 / 3072) * np.sin(6 * p))
    east = k0 * n * (x + (1 - t + c) * x ** 3 / 6 + (5 - 18 * t + t ** 2 + 72 * c - 58 * ep2) * x ** 5 / 120) + 500000
    north = k0 * (m + n * np.tan(p) * (x ** 2 / 2 + (5 - t + 9 * c + 4 * c ** 2) * x ** 4 / 24
                                      + (61 - 58 * t + t ** 2 + 600 * c - 330 * ep2) * x ** 6 / 720))
    return east, north


def pixels(rings, shape, x0, y0, res):
    """(rows, columns) of the pixels whose centre is inside the rings (UTM), by the even-odd rule."""
    every = np.vstack(rings)
    c0, c1 = max(int((every[:, 0].min() - x0) / res), 0), min(int((every[:, 0].max() - x0) / res) + 1, shape[1])
    r0, r1 = max(int((y0 - every[:, 1].max()) / res), 0), min(int((y0 - every[:, 1].min()) / res) + 1, shape[0])
    if c1 <= c0 or r1 <= r0:
        return np.array([], int), np.array([], int)
    cols, rows = np.meshgrid(np.arange(c0, c1), np.arange(r0, r1))
    px, py = x0 + (cols + .5) * res, y0 - (rows + .5) * res
    inside = np.zeros(px.shape, bool)
    for ring in rings:
        for (x1, y1), (x2, y2) in zip(ring, np.roll(ring, -1, axis=0)):
            if y1 != y2:
                inside ^= ((y1 > py) != (y2 > py)) & (px < (x2 - x1) * (py - y1) / (y2 - y1) + x1)
    return rows[inside], cols[inside]


def main():
    fetch()
    feats = load()
    polys = [[np.column_stack(utm48(*np.array(r).T)) for r in rings_of(f["geometry"])] for f in feats]
    landuse = {y: grid(CACHE / f"Landuse_{y}.tif") for y in YEARS}
    files = sorted(CACHE.glob("Flood_*.tif*"))
    assert len(files) == MAPS, ("expected", MAPS, "flood maps, found", len(files), "- delete to download again:", CACHE)
    found = {}  # pixel lists per flood grid
    wet = collections.defaultdict(list)    # (commune, year, month) -> share of rice pixels that are water, per map
    rice_km2 = collections.defaultdict(list)
    for path in files:
        year, day = map(int, re.match(r"Flood_(\d+)_\s*(\d+)", path.name).groups())
        month = (datetime.date(year, 1, 1) + datetime.timedelta(day + 3)).month  # the middle of the 8 days
        arr, x0, y0, res = grid(path)
        key = (arr.shape, x0, y0, res)
        if key not in found:
            found[key] = [pixels(p, *key) for p in polys]
        lu, lx0, ly0, lres = landuse[year]
        for i, (rows, cols) in enumerate(found[key]):
            lc = np.floor((x0 + (cols + .5) * res - lx0) / lres).astype(int)
            lr = np.floor((ly0 - (y0 - (rows + .5) * res)) / lres).astype(int)
            ok = (lc >= 0) & (lc < lu.shape[1]) & (lr >= 0) & (lr < lu.shape[0])
            rice = np.isin(lu[lr[ok], lc[ok]], RICE)
            rice_km2[i].append(rice.sum() * res ** 2 / 1e6)
            if rice_km2[i][-1] >= MIN_RICE_KM2:
                wet[i, year, month].append((arr[rows[ok], cols[ok]][rice] == 1).mean())
    out = {}
    for i, f in enumerate(feats):
        shares = None
        if np.median(rice_km2[i]) >= MIN_RICE_KM2:
            means = [[np.mean(wet[i, y, m]) for y in YEARS if (i, y, m) in wet] for m in MONTHS]
            shares = [round(float(np.mean(v)), 3) if v else 0.0 for v in means]
        out[f["properties"]["adm2_pcode"]] = shares
    OUT.write_text(json.dumps({"src": SRC, "months": MONTHS, "communes": out}, ensure_ascii=False, separators=(",", ":")),
                   encoding="utf-8")
    months = [flood_months(s) for s in out.values()]
    print(f"{len(files)} maps; {sum(bool(m) for m in months)} communes flood, {sum(m == [] for m in months)} do not, "
          f"{sum(m is None for m in months)} cannot be judged (no rice, or water all year) -> {OUT}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
