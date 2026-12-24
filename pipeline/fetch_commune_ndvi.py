"""MODIS greenness of each commune's rice land -> data/raw/commune_ndvi.json.gz.

One NASA AppEEARS area request (MOD13Q1 v6.1 NDVI, 250 m, 16 days, the whole Delta, 2000-2025), then for each date the
median over the commune's rice pixels. Rice = land use 6-9 in at least half of 2015-2020 (the maps floods.py reads).
A commune with under 2 km2 of rice gets none. Needs EARTHDATA_USERNAME / EARTHDATA_PASSWORD, numpy, tifffile, imagecodecs.
AppEEARS queues the job for minutes to hours; running the command again resumes it. Run: python pipeline/fetch_commune_ndvi.py
"""
import gzip
import io
import json
import re
import shutil
import sys
import time
from datetime import date, timedelta

import numpy as np
import tifffile

import appeears
import floods
from make_communes import load
from make_outlines import ROOT, rings_of

OUT = ROOT / "data" / "raw" / "commune_ndvi.json.gz"
JOB = appeears.CACHE / "commune_ndvi.task"
PARTS = appeears.CACHE / "commune_ndvi"  # one small file per date already read, kept only until OUT is written
START, END = "02-18-2000", "12-31-2025"  # as the pins (appeears.py ndvi)
LAYER = {"product": "MOD13Q1.061", "layer": "_250m_16_days_NDVI"}
FILL = -3000


def submit(token, polys):
    every = np.vstack([r for rings in polys.values() for r in rings])
    w, s = every.min(axis=0) - 0.01
    e, n = every.max(axis=0) + 0.01
    box = [[[w, s], [e, s], [e, n], [w, n], [w, s]]]
    task = {"task_type": "area", "task_name": "commune-ndvi", "params": {
        "dates": [{"startDate": START, "endDate": END}], "layers": [LAYER],
        "output": {"format": {"type": "geotiff"}, "projection": "geographic"},
        "geo": {"type": "FeatureCollection", "features": [
            {"type": "Feature", "properties": {}, "geometry": {"type": "Polygon", "coordinates": np.round(box, 4).tolist()}}]}}}
    return appeears.call("/task", token, body=task)["task_id"]


def rice_pixels(polys, shape, west, north, dx, dy):
    """{commune: (rows, cols)} of the NDVI pixels inside it that the land use maps call rice."""
    maps = [floods.grid(floods.CACHE / f"Landuse_{y}.tif") for y in floods.YEARS]
    out = {}
    for i, rings in polys.items():
        rows, cols = floods.pixels([(r - (west, north)) / (dx, dy) for r in rings], shape, 0, 0, 1)
        lon, lat = west + (cols + .5) * dx, north - (rows + .5) * dy
        east, up = floods.utm48(lon, lat)
        votes = np.zeros(len(rows))
        for lu, x0, y0, res in maps:
            c, r = np.floor((east - x0) / res).astype(int), np.floor((y0 - up) / res).astype(int)
            ok = (c >= 0) & (c < lu.shape[1]) & (r >= 0) & (r < lu.shape[0])
            votes[ok] += np.isin(lu[r[ok], c[ok]], floods.RICE)
        keep = votes >= len(maps) / 2
        km2 = float((dx * 111.32 * np.cos(np.radians(lat[keep]))).sum() * dy * 110.57)
        if km2 >= floods.MIN_RICE_KM2:
            out[i] = (rows[keep], cols[keep])
    return out


def medians(raster, picks):
    """{commune: median NDVI x 1000 over its picked pixels, or None when every one is fill}."""
    out = {}
    for i, (rows, cols) in picks.items():
        values = raster[rows, cols].astype(float)
        values = values[values > FILL]
        out[i] = int(round(float(np.median(values)) / 10)) if len(values) else None  # raw int16 is NDVI x 10000
    return out


def main():
    floods.fetch()
    polys = {f["properties"]["adm2_pcode"]: [np.array(r) for r in rings_of(f["geometry"])] for f in load()}
    PARTS.mkdir(parents=True, exist_ok=True)
    token = appeears.login()
    if JOB.exists():
        task_id = JOB.read_text(encoding="utf-8").strip()
    else:
        task_id = submit(token, polys)
        JOB.write_text(task_id, encoding="utf-8")
    print("AppEEARS job", task_id, flush=True)
    while (status := appeears.call(f"/task/{task_id}", token).get("status")) != "done":
        if status == "error":
            JOB.unlink()
            sys.exit(f"AppEEARS job {task_id} failed; run again to resubmit.")
        print(time.strftime("%H:%M"), "job status:", status, flush=True)
        time.sleep(120)
        token = appeears.login()
    files = [f for f in appeears.call(f"/bundle/{task_id}", token)["files"]
             if re.search(r"NDVI_doy\d{7}.*\.tif$", f["file_name"])]
    picks = None
    for n, f in enumerate(files, 1):
        doy = re.search(r"doy(\d{4})(\d{3})", f["file_name"])
        day = (date(int(doy[1]), 1, 1) + timedelta(int(doy[2]) - 1)).isoformat()
        part = PARTS / f"{day}.json"
        if part.exists():
            continue
        page = tifffile.TiffFile(io.BytesIO(appeears.call(f"/bundle/{task_id}/{f['file_id']}", token))).pages[0]
        raster = page.asarray()
        assert raster.dtype == np.int16, ("unexpected NDVI type", raster.dtype)
        if picks is None:
            dx, dy = page.tags["ModelPixelScaleTag"].value[:2]
            west, north = page.tags["ModelTiepointTag"].value[3:5]
            picks = rice_pixels(polys, raster.shape, west, north, dx, dy)
            print(len(picks), "communes with enough rice", flush=True)
        part.with_suffix(".part").write_text(json.dumps(medians(raster, picks)), encoding="utf-8")
        part.with_suffix(".part").replace(part)
        if n % 50 == 0:
            print(n, "of", len(files), flush=True)
    days = sorted(p.stem for p in PARTS.glob("*.json"))
    got = [json.loads((PARTS / f"{d}.json").read_text(encoding="utf-8")) for d in days]
    out = {"source": "MODIS MOD13Q1 v6.1 NDVI x 1000 (NASA AppEEARS), median over each commune's rice pixels (Vu et al. 2022 land use, 2015-2020)",
           "dates": days, "communes": {i: [g[i] for g in got] for i in sorted(got[0])}}
    OUT.write_bytes(gzip.compress(json.dumps(out, separators=(",", ":")).encode(), 9, mtime=0))
    shutil.rmtree(PARTS)  # keyed by date only: a new outline or rice rule must not reuse them
    print("wrote", OUT, len(days), "dates,", len(out["communes"]), "communes")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
