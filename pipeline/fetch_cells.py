"""Weather for the communes, per grid cell -> data/raw/cell_weather.json.gz.

The Open-Meteo API's daily limit cannot serve ~400 cells x 25 years, so this reads the same Copernicus ERA5 (0.25 deg) and
ERA5-Land (0.1 deg) hourly values from Open-Meteo's open archive on AWS (s3://openmeteo, CC BY 4.0) and does the daily
sums here: Tmax, Tmin and FAO-56 ET0 from ERA5, days with Tmax >= 35 C from ERA5-Land (as fetch_era5.py does for the pins).
Saved per cell and month: ERA5 [days, ET0 mm, sum of Tmax, sum of (Tmax+Tmin)/2]; ERA5-Land hot days. Only whole months.
Needs numpy, omfiles, fsspec and s3fs. Reads are kept in data/raw/cells/ (not committed), so a broken run resumes.
Run: python pipeline/fetch_cells.py   (about half an hour the first time; again after each Dec-Nov season)
"""
import asyncio
import gzip
import json
import sys
from datetime import date

import numpy as np

from make_outlines import ROOT

CACHE = ROOT / "data" / "raw" / "cells"
OUT = ROOT / "data" / "raw" / "cell_weather.json.gz"
STEPS = {"copernicus_era5": 0.25, "copernicus_era5_land": 0.1}
ERA5_VARS = ("temperature_2m", "dew_point_2m", "wind_u_component_10m", "wind_v_component_10m", "shortwave_radiation")
BOX = (8.3, 11.2, 103.1, 106.9)  # south, north, west, east of the communes
START = np.datetime64("2000-12-01")
UTC_OFFSET = 7    # Vietnam: a day is 17:00 UTC the day before to 16:59 UTC
HOT_C = 35.0      # build.PESTS["shrimp"]["hot_c"]; the test keeps the two equal
CHUNK_HOURS = 504  # the archive's recent files: chunk_<n> holds hours n*504 .. from 1970
NIGHT = 0.4       # night-time Rs/Rso: set to match the API's ET0 (bias 0.2% at Soc Trang 2018-19; test_cell_weather)
SRC = {"title": "ERA5 / ERA5-Land (Copernicus Climate Change Service, ECMWF) from Open-Meteo's open data on AWS; FAO-56 ET0 computed here",
       "url": "https://github.com/open-meteo/open-data", "licence": "CC BY 4.0"}


def radiation_outside(hours, lat, lon):
    """FAO-56 extraterrestrial radiation (MJ/m2) for the hour before each time (hours since 1970, UTC); shape (hours, cells)."""
    mid = (hours * 60 - 30).astype("datetime64[m]")
    day = mid.astype("datetime64[D]")
    j = (day - day.astype("datetime64[Y]")).astype(int)[:, None] + 1
    utc = (mid - day).astype(int)[:, None] / 60
    b = 2 * np.pi * (j - 81) / 364
    solar = utc + lon / 15 + 0.1645 * np.sin(2 * b) - 0.1255 * np.cos(b) - 0.025 * np.sin(b)
    w = (np.pi / 12 * (solar - 12) + np.pi) % (2 * np.pi) - np.pi
    phi = np.radians(lat)
    decl = 0.409 * np.sin(2 * np.pi * j / 365 - 1.39)
    sunset = np.arccos(-np.tan(phi) * np.tan(decl))
    w1, w2 = np.clip(w - np.pi / 24, -sunset, sunset), np.clip(w + np.pi / 24, -sunset, sunset)
    return 720 / np.pi * 0.0820 * (1 + 0.033 * np.cos(2 * np.pi * j / 365)) * (
        (w2 - w1) * np.sin(phi) * np.sin(decl) + np.cos(phi) * np.cos(decl) * (np.sin(w2) - np.sin(w1)))


def et0_hourly(t, dew, wind10, sw, ra):
    """FAO-56 Penman-Monteith reference evapotranspiration, mm in each hour: air and dew point (C), wind at 10 m (m/s),
    mean shortwave radiation (W/m2), radiation above the air (MJ/m2); ground about 2 m above the sea."""
    es = 0.6108 * np.exp(17.27 * t / (t + 237.3))
    ea = 0.6108 * np.exp(17.27 * dew / (dew + 237.3))
    slope = 4098 * es / (t + 237.3) ** 2
    gamma = 0.665e-3 * 101.3 * ((293 - 0.0065 * 2) / 293) ** 5.26
    u2 = wind10 * 4.87 / np.log(67.8 * 10 - 5.42)
    rs, clear = sw * 0.0036, 0.75004 * ra
    ratio = np.where(clear > 0.3, np.clip(rs / np.maximum(clear, 1e-9), 0.25, 1), NIGHT)
    rn = 0.77 * rs - 2.043e-10 * (t + 273.16) ** 4 * (0.34 - 0.14 * np.sqrt(ea)) * (1.35 * ratio - 0.35)
    g = np.where(ra > 0, 0.1, 0.5) * rn
    return np.maximum((0.408 * slope * (rn - g) + gamma * 37 / (t + 273) * u2 * (es - ea)) / (slope + gamma * (1 + 0.34 * u2)), 0)


def box(step):
    """The grid rows and columns that cover BOX."""
    return (slice(int((BOX[0] + 90) / step), int(np.ceil((BOX[1] + 90) / step)) + 1),
            slice(int((BOX[2] + 180) / step), int(np.ceil((BOX[3] + 180) / step)) + 1))


def final(name, today):
    """True for a file that no longer changes: a year, or a chunk that ended over 120 days ago (ERA5 revises recent weeks)."""
    kind, n = name.split("_")
    return kind == "year" or (int(n) + 1) * CHUNK_HOURS < np.datetime64(today, "h").astype(int) - 120 * 24


def gaps(months, today):
    """What a cell's months lack: every month from 2000-12 with no hole, reaching at least two months before today."""
    want = np.arange(START.astype("datetime64[M]"), np.datetime64(today, "M") - np.timedelta64(1, "M"))
    return [str(m) for m in want if str(m) not in months]


def files(today):
    """The archive files that cover 2000 to today, as (name, first hour since 1970): a year each to 2021, then chunks."""
    def hour(d):
        return int(np.datetime64(d, "h").astype(int))
    years = [(f"year_{y}", hour(f"{y}-01-01")) for y in range(2000, 2022)]
    first, last = hour("2022-01-01") // CHUNK_HOURS, hour(today) // CHUNK_HOURS
    return years + [(f"chunk_{n}", n * CHUNK_HOURS) for n in range(first, last + 1)]


async def read(fs, gate, model, var, name):
    """One file's values over BOX: (rows, columns, hours), cached. None if the archive has no such chunk yet.
    The async reader fetches the file's pieces side by side: the plain one takes minutes for one year of the fine grid."""
    from omfiles import OmFileReaderAsync
    path = CACHE / "_".join(map(str, BOX)) / f"{model}-{var}-{name}.npy"  # rows and columns depend on BOX
    if path.exists():
        return np.load(path)
    rows, cols = box(STEPS[model])
    async with gate:
        for attempt in range(5):
            try:
                reader = await OmFileReaderAsync.from_fsspec(fs, f"openmeteo/data/{model}/{var}/{name}.om")
                a = await reader.read_array((rows, cols, slice(None)))
                break
            except FileNotFoundError:
                return None
            except Exception:  # the archive drops a connection now and then
                if attempt == 4:
                    raise
                await asyncio.sleep(5 * 2 ** attempt)
    if final(name, date.today()):
        np.save(path.with_suffix(".tmp.npy"), a)
        path.with_suffix(".tmp.npy").replace(path)
    return a


async def series(fs, gate, model, var, names, cells, hours):
    """(hours, cells) for the (row, column) cells of the box, NaN where the archive has nothing."""
    out = np.full((len(hours), len(cells)), np.nan, np.float32)
    rows, cols = (np.array(x) for x in zip(*cells))

    async def put(name, first):
        a = await read(fs, gate, model, var, name)
        if a is None:
            return
        at = first - hours[0]
        lo, hi = max(at, 0), min(at + a.shape[2], len(hours))
        if hi > lo:
            part = a[rows, cols, lo - at:hi - at].T
            # the first chunk is empty where year_2021 already has the hours: never let it blank them
            out[lo:hi] = np.where(np.isnan(part), out[lo:hi], part)
    await asyncio.gather(*(put(name, first) for name, first in names))
    print(model, var, "read", flush=True)
    return out


def nearest(model, lat, lon, land, anywhere=False):
    """(row, column) in the box of the grid cell for a point, chosen as the API does: the closest cell, or if that is sea,
    the closest land cell next to it. A small island with none keeps its sea cell; ERA5-Land holds nothing on the sea, so
    there (anywhere=True) it borrows the closest land, as Thổ Châu does."""
    step = STEPS[model]
    y, x = (lat + 90) / step - int((BOX[0] + 90) / step), (lon + 180) / step - int((BOX[2] + 180) / step)
    r, c = round(y), round(x)
    if land[r, c]:
        return r, c
    rows, cols = np.nonzero(land)
    if not anywhere:
        close = (abs(rows - r) <= 1) & (abs(cols - c) <= 1)
        if not close.any():
            return r, c
        rows, cols = rows[close], cols[close]
    i = int(np.argmin((rows - y) ** 2 + (cols - x) ** 2))
    return int(rows[i]), int(cols[i])


def cell_key(model, rc):
    step = STEPS[model]
    return f"{(int((BOX[0] + 90) / step) + rc[0]) * step - 90:.2f},{(int((BOX[2] + 180) / step) + rc[1]) * step - 180:.2f}"


def monthly(daily, days):
    """{"YYYY-MM": sum of each column of daily (days, k)} over the whole months with no gap."""
    month = days.astype("datetime64[M]")
    out = {}
    for m in np.unique(month):
        part = daily[month == m]
        whole = len(part) == ((m + np.timedelta64(1, "M")).astype("datetime64[D]") - m.astype("datetime64[D]")).astype(int)
        if whole and not np.isnan(part).any():
            out[str(m)] = part.sum(axis=0)
    return out


async def fetch(communes, names, hours):
    """The hourly series for every cell the communes sit in, and which two cells each commune uses."""
    import fsspec
    fs = fsspec.filesystem("s3", anon=True, asynchronous=True)
    session = await fs.set_session()
    gate = asyncio.Semaphore(8)
    try:
        from omfiles import OmFileReaderAsync
        height = await OmFileReaderAsync.from_fsspec(fs, "openmeteo/data/copernicus_era5/static/HSURF.om")
        land5 = await height.read_array(box(STEPS["copernicus_era5"])) > -999  # -999 marks the sea
        dry = ~np.isnan((await read(fs, gate, "copernicus_era5_land", "temperature_2m", "year_2001"))[:, :, 0])
        where = {i: (nearest("copernicus_era5", c["lat"], c["lon"], land5),
                     nearest("copernicus_era5_land", c["lat"], c["lon"], dry, anywhere=True))
                 for i, c in communes.items()}
        sea = [cell_key("copernicus_era5", (int(r), int(c))) for r, c in zip(*np.nonzero(~land5))]
        coarse, fine = (sorted({w[k] for w in where.values()}) for k in (0, 1))
        hourly = [await series(fs, gate, "copernicus_era5", var, names, coarse, hours) for var in ERA5_VARS]
        land = await series(fs, gate, "copernicus_era5_land", "temperature_2m", names, fine, hours)
    finally:
        await session.close()
    return where, coarse, fine, hourly, land, sea


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    communes = json.loads((ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    names = files(date.today().isoformat())
    days = np.arange(START, np.datetime64(date.today().isoformat()))
    hours = (days[0].astype("datetime64[h]").astype(int) - UTC_OFFSET) + np.arange(len(days) * 24)
    where, coarse, fine, (t, dew, u, v, sw), land, sea = asyncio.run(fetch(communes, names, hours))
    lat, lon = (np.array([float(cell_key("copernicus_era5", c).split(",")[k]) for c in coarse]) for k in (0, 1))
    et0 = et0_hourly(t, dew, np.hypot(u, v), sw, radiation_outside(hours, lat, lon))

    def by_day(a):
        return a.reshape(len(days), 24, -1)
    tmax, tmin = by_day(t).max(axis=1), by_day(t).min(axis=1)
    et0 = by_day(et0).sum(axis=1)
    land_max = by_day(land).max(axis=1)
    out = {"source": {**SRC, "fetched": date.today().isoformat(), "hot_c": HOT_C}, "era5": {}, "era5_land": {}}
    for n, c in enumerate(coarse):
        daily = np.column_stack([np.ones(len(days)), et0[:, n], tmax[:, n], (tmax[:, n] + tmin[:, n]) / 2])
        daily[np.isnan(tmax[:, n])] = np.nan
        out["era5"][cell_key("copernicus_era5", c)] = {m: [int(s[0]), *(round(float(x), 1) for x in s[1:])]
                                                        for m, s in monthly(daily, days).items()}
    for n, c in enumerate(fine):
        daily = np.where(np.isnan(land_max[:, n]), np.nan, land_max[:, n] >= HOT_C)[:, None]
        out["era5_land"][cell_key("copernicus_era5_land", c)] = {m: int(s[0]) for m, s in monthly(daily, days).items()}
    missing = {c: gaps(months, date.today().isoformat()) for kind in ("era5", "era5_land") for c, months in out[kind].items()}
    if any(missing.values()):  # the archive moved or dropped a file: keep the last good output
        sys.exit(f"not written, months missing: {next((c, g[:6]) for c, g in missing.items() if g)}")
    out["source"]["era5_sea"] = sea
    out["communes"] = {i: [cell_key("copernicus_era5", a), cell_key("copernicus_era5_land", b)] for i, (a, b) in where.items()}
    OUT.write_bytes(gzip.compress(json.dumps(out, separators=(",", ":")).encode("utf-8"), mtime=0))
    first = next(iter(out["era5"].values()))
    print(f"{len(coarse)} ERA5 and {len(fine)} ERA5-Land cells, {min(first)} to {max(first)}, "
          f"{OUT.stat().st_size // 1024} KB -> {OUT}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
