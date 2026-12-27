"""Merge NASA data + local estimates + rotation rules -> docs/data/sites.json (what the website reads).
Run: python pipeline/build.py
"""
import gzip
import csv
import json
import math
import pathlib
import re
import statistics
from collections import defaultdict
from datetime import date, timedelta

import hls
import floods
import limits
import match_salt
import ndvi
import salt_cells
import salt_model
from make_outlines import SRC as OUTLINE_SRC, inside, ring_pts
import fetch_camau
import salinity
from salinity import SALT_EST_KM, SALT_KM, UNKNOWN
from text import MONTHS, km_text, line, month_names, vi_num, whole
import sites
from sites import PROVINCES, REGION_SRC, REGIONS, SCORED_PLACES, SCORED_REGIONS, SITES

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "docs" / "data" / "sites.json"
FORMER_NAME = {f["id"]: f["name"] for pr in PROVINCES for f in pr["former"]}  # a pin's "former" id -> the name farmers know
BUILDER_OUT = ROOT / "docs" / "app" / "builder.js"  # the Plan Lab's constants (write_builder)
PROV_OUT = ROOT / "docs" / "data" / "provinces.json"  # the 6 provinces and their 14 province points (the map)
MODEL_OUT = ROOT / "docs" / "data" / "salt_model.json"  # the salt map's model fill (pipeline/salt_model.py), read by saltmap.js
CELLS_OUT = ROOT / "docs" / "data" / "salt_cells.json"  # the salt map's cell states (pipeline/salt_cells.py), read by saltmap.js
COMMUNE_DIR = ROOT / "docs" / "data" / "communes"  # one place record per commune, loaded when a farmer picks it
NOW_OUT = ROOT / "docs" / "data" / "salt_now.json"  # the salt card's small file (salt_now), served network-first by sw.js

# Canal water of a rotation (FAO Manual 3 section 4.4, month by month): crop water use (FAO-56 Table 12 crop factor x ET0),
# plus for flooded rice 200 mm to soak the soil the month before sowing, a 100 mm water layer at sowing and 4 mm/day seepage
# (FAO's heavy-clay value), minus effective rain. Crop factors (start, middle, last month): rice 1.05 / 1.20 / 0.75
# (end 0.90-0.60), mung bean = green gram 0.40 / 1.05 / 0.475 (end 0.60-0.35); shrimp (brackish water) and rest need none.
KC = {"R": (1.05, 1.20, 0.75), "U": (0.40, 1.05, 0.475)}
# FAO-56 Table 12 (ini, mid, end) per upland crop; a two-value end (fresh-dry harvest) is averaged, as for mung bean above
KC_U = {"watermelon": (0.40, 1.00, 0.75), "maize": (0.30, 1.20, 0.475), "mungbean": (0.40, 1.05, 0.475)}
SAT, WL, PERC = 200, 100, 4
DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
SEED_CROPS = ("rice", "watermelon", "maize", "mungbean")
# Weather & salt score (see score_weather_salt). No source gives salt-tolerant (ST) rice's damage threshold next to ordinary
# rice's, so a tolerant rice month counts as half an ordinary one: a team estimate (ST story: UPOV, on the card).
TOL, TOL_ESTIMATE = 0.5, True
SALT_FULL = 15            # station salinity (‰) that takes the salt part's severity to 1.0 (team choice)
OVERRIDE_SEVERITY = 4 / 15  # severity where a level override has no peak (Ngã Năm: "low" at the 4‰ line)
LEGUME_UPLAND = ("mungbean",)  # the upland crop that counts as a legume for soil
RICE_MONTHS = {"min": 3, "max": 4, "days": [90, 100]}  # Plan Lab: a rice crop spans 3-4 calendar months (90-100 days)
MIN_MONTHS = {"R": 3, "T": 3, "S": 6, "U": 3}  # Plan Lab: shortest run of months a crop needs
HEAT_REF = 30             # days at or above 35 °C that take the heat part to 1.0: about a month of hot days (team choice)
BRACKISH_SOIL = 0.5       # soil points lost where the calendar has shrimp months (team estimate: Ngoc et al. 2023 give salinity readings, no score)
BRACKISH_ESTIMATE = True  # False once a source gives BRACKISH_SOIL as a number
# Soil score parts (see score_soil). Legume months are sourced (Rahman et al. 2014); the weights, the 3 dry months for full
# dry-break credit and the rice-month share have no numeric source: team estimates, listed on every card that uses them.
SOIL_W = {"legume": 0.45, "cover": 0.2, "dry": 0.2, "rice": 0.15}
SOIL_DRY_MONTHS = 3
SOIL_ESTIMATE = True      # False once sources give the weights as numbers
WS_W = (0.6, 0.2, 0.2)    # weights of the salt, heat and canal parts (team choice)
# Income: published profit figures per crop key and loss shares (pipeline/profits.json, each quote checked in its source note)
PROFITS = json.loads((HERE / "profits.json").read_text(encoding="utf-8"))
ROTATIONS = json.loads((HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"]
# the irrigation need uses FAO-56 (ET0, rice crop factor) and FAO Manual 3 (effective rain, 450/700 mm lines)
FAO_SRCS = list({s["title"]: s for r in ROTATIONS for s in r["sources"] if s["title"].startswith(("FAO Irrigation and Drainage Paper 56", "FAO (1986)"))}.values())
RESOURCES = {c["id"]: c for c in json.loads((HERE / "resources.json").read_text(encoding="utf-8"))["crops"]}
PESTS = json.loads((HERE / "pests.json").read_text(encoding="utf-8"))
LEVELS = ["low", "medium", "high"]
LEVEL_VI = {"low": "thấp", "medium": "trung bình", "high": "cao"}
def read_weather(pid):
    """data/raw/era5_<id>.json.gz (fetch_era5.py): ERA5 / ERA5-Land daily values, {"source", "daily": {time, tmax, tmin, et0, tmax_land}}; nulls stay null."""
    return json.loads(gzip.decompress((RAW / f"era5_{pid}.json.gz").read_bytes()))


def whole_period(rain, weather):
    """(Dec 2000, 30 Nov Y): Y is the newest year where every point has CHIRPS rain for all 12 months Dec(Y-1)-Nov(Y) and ERA5 days through 30 Nov Y."""
    last = min(w["daily"]["time"][-1] for w in weather.values())
    if any(w["daily"]["time"][0] > "2000-12-01" for w in weather.values()) or any("2000-12" not in r for r in rain.values()):
        raise ValueError("a point's CHIRPS or ERA5 data starts after Dec 2000")
    for y in range(int(last[:4]), 2000, -1):
        months = [f"{y - 1}-12"] + [f"{y}-{m:02d}" for m in range(1, 12)]
        if last >= f"{y}-11-30" and all(set(months) <= set(r) for r in rain.values()):
            return date(2000, 12, 1), date(y, 11, 30)
    raise ValueError("no whole Dec-Nov season in the rain and weather files")


# averages roll: Dec 2000 to the newest whole Dec-Nov season both the CHIRPS rain and the ERA5 weather files cover
PERIOD = whole_period(json.loads((RAW / "chirps.json").read_text(encoding="utf-8")), {p["id"]: read_weather(p["id"]) for p in sites.points()})
# The newest 10 of those seasons: crops per year and bare months describe today's farm calendar, which changed at some pins.
RECENT = (date(PERIOD[1].year - 10, 12, 1), PERIOD[1])


def elnino_seasons():
    """{start year of a Dec-Nov season in PERIOD: its Dec-Feb NOAA Relative Oceanic Niño Index (RONI)}, for El Niño seasons (index >= 0.5)."""
    rows = [ln.split() for ln in (RAW / "roni.txt").read_text(encoding="utf-8").splitlines()]
    return {int(r[1]) - 1: float(r[2]) for r in rows
            if r[:1] == ["DJF"] and PERIOD[0].year <= int(r[1]) - 1 < PERIOD[1].year and float(r[2]) >= 0.5}


RONI = elnino_seasons()
ELNINO = sorted(RONI)  # each number is the year the season starts in December
RONI_SRC = {"title": "NOAA CPC Relative Oceanic Niño Index (RONI)",
            "url": "https://www.cpc.ncep.noaa.gov/data/indices/RONI.ascii.txt",
            "note": f"{len(ELNINO)} El Niño winters, Dec {PERIOD[0].year} – Nov {PERIOD[1].year}: Dec–Feb RONI 0.5 or more: " + ", ".join(f"{y}–{(y + 1) % 100:02d} ({v})" for y, v in RONI.items())
                    + ". Saved in data/raw/roni.txt (the latest months are revised for up to two months).", "verified": True}
# NOAA CPC's latest ENSO status (data/raw/enso_outlook.json, from pipeline/fetch_enso.py): the app opens on the El Niño view
# while NOAA says El Niño is here or coming (Advisory = present, Watch = favoured within 6 months).
ENSO_VI = {"El Niño Advisory": "đang có El Niño", "El Niño Watch": "El Niño có thể hình thành",
           "La Niña Advisory": "đang có La Niña", "La Niña Watch": "La Niña có thể hình thành",
           "Final El Niño Advisory": "El Niño đã kết thúc", "Final La Niña Advisory": "La Niña đã kết thúc",
           "Not Active": "không có El Niño hay La Niña"}
STRENGTH_VI = {"weak": "yếu", "moderate": "trung bình", "strong": "mạnh", "very strong": "rất mạnh",
               "strong-to-very strong": "mạnh đến rất mạnh", "moderate-to-strong": "trung bình đến mạnh"}
MONTH_NO = {m: i for i, m in enumerate("January February March April May June July August September October November December".split(), 1)}


def outlook(o):
    """NOAA's ENSO discussion -> {elnino: open on the El Niño view?, text: {en, vi}, source}. Status-only line if the synopsis wording is new."""
    d = date.fromisoformat(o["issued"])
    when = {"en": f"{d.day} {MONTHS['en'][d.month - 1]} {d.year}", "vi": f"{d.day}/{d.month}/{d.year}"}
    strengths = "|".join(sorted(STRENGTH_VI, key=len, reverse=True))  # longest first: "strong-to-very strong" before "strong"
    m = re.search(rf"\b({strengths}) (El Niño|La Niña) (?:is )?likely through (\w+)-(\w+) (\d{{4}}) \((?:remaining )?greater than an? (\d+)% chance\)", o["synopsis"])
    if m and m[3] in MONTH_NO and m[4] in MONTH_NO:
        a, b = MONTH_NO[m[3]], MONTH_NO[m[4]]
        text = {"en": f"NOAA forecast ({when['en']}): over {m[6]}% chance of a {m[1]} {m[2]} through {MONTHS['en'][a - 1]}–{MONTHS['en'][b - 1]} {m[5]}.",
                "vi": f"Dự báo của NOAA ({when['vi']}): khả năng có {m[2]} {STRENGTH_VI[m[1]]} kéo dài đến tháng {a}–{b}/{m[5]} là trên {m[6]}%."}
    else:
        text = {"en": f"NOAA El Niño status ({when['en']}): {o['status']}.",
                "vi": f"Tình trạng El Niño theo NOAA ({when['vi']}): {ENSO_VI.get(o['status'], o['status'])}."}
    src = {"title": f"NOAA CPC ENSO Diagnostic Discussion, {when['en']}: {o['status']}", "url": o["url"],
           "note": f"Synopsis: \"{o['synopsis']}\" Saved by pipeline/fetch_enso.py (data/raw/enso_outlook.json).", "verified": True}
    return {"elnino": o["status"] in ("El Niño Advisory", "El Niño Watch"), "pct": int(m[6]) if m and m[2] == "El Niño" else None,
            "text": text, "source": src}


OUTLOOK = outlook(json.loads((RAW / "enso_outlook.json").read_text(encoding="utf-8")))
CHIRPS_SRC = {"title": "CHIRPS v3.0 (Climate Hazards Center, UC Santa Barbara), 0.05° (~5 km)", "url": "https://www.chc.ucsb.edu/data/chirps3", "verified": True}
GPM_SRC = {"title": "NASA GPM IMERG Final monthly v07 (GPM_3IMERGM), 0.1° (~10 km)", "url": "https://disc.gsfc.nasa.gov/datasets/GPM_3IMERGM_07/summary", "verified": True}
ERA5_SRC = {"title": "ERA5 / ERA5-Land (Copernicus Climate Change Service, ECMWF) via Open-Meteo", "url": "https://open-meteo.com/en/docs/historical-weather-api",
            "note": "Reanalysis model values (not station readings), CC BY 4.0. ERA5 (0.25°, ~25 km): daily maximum and minimum temperature and the FAO-56 reference evapotranspiration (ET₀) Open-Meteo computes. ERA5-Land (0.1°, ~10 km): daily maximum temperature, used only for days at or above 35 °C.", "verified": True}
MODIS_SRC = {"title": "NASA MODIS MOD13Q1 v6.1 NDVI, 250 m", "url": "https://lpdaac.usgs.gov/products/mod13q1v061/", "verified": True}
HLS_SRC = {"title": "NASA HLS v2.0 NDVI (Landsat 8/9 + Sentinel-2), 30 m, cloud-free dates", "url": "https://lpdaac.usgs.gov/products/hlsl30v002/", "verified": True}
HLS_VI_FIRST = 2015  # the first Dec-Nov season HLS-VI covers at the pins (Sentinel-2 from Dec 2015)
HLS_VI_SRC = {"title": f"NASA HLS-VI v2.0 NDVI (Landsat 8/9 + Sentinel-2), 30 m, clear dates, Dec {HLS_VI_FIRST} – Nov {PERIOD[1].year}",
              "url": "https://lpdaac.usgs.gov/products/hlsl30_viv002/", "verified": True}
HLS_VI_MIN_DATES = 3  # a calendar month with fewer clear dates in a view keeps a gap: never filled from MODIS
XIAO_SRC = {"title": "Xiao et al. 2005, Mapping paddy rice agriculture in southern China using multi-temporal MODIS images, Remote Sensing of Environment 95:480–492",
            "url": "https://doi.org/10.1016/j.rse.2004.12.009", "verified": True}
HEAT_SRC = {"title": "Yoshida S. (1981), Fundamentals of Rice Crop Science, IRRI (heat at flowering)", "url": "http://books.irri.org/9711040522_content.pdf",
            "note": "Checked. Section 2.3.6, p. 81: 'High percentages of spikelet sterility occur if temperatures exceed 35°C at anthesis and last for more than 1 hour.' Table 2.4 (p. 72) gives 35 °C as the critical high temperature at anthesis (as a daily mean). Whereas Yoshida measures exposure at flowering (anthesis), our daily-maximum proxy counts ERA5-Land days whose daily maximum reaches or exceeds 35 °C across the months a crop is in the field.", "verified": True}
FAO29_SRC = {"title": "Ayers & Westcot (1985), Water quality for agriculture, FAO Irrigation and Drainage Paper 29 Rev. 1, Table 4 and 5",
             "url": "https://www.fao.org/4/t0234e/T0234E03.htm", "verified": True,
             "note": "Checked. Table 4 (irrigation water salinity ECw, dS/m, at 100% and 90% yield potential): 'Corn (maize) (Zea mays) 1.7 1.1 2.5 1.7'; 'Rice (paddy) (Oriza sativa) 3.0 2.0 3.8 2.6'. Watermelon has no number; Table 5 lists it as moderately sensitive. Mung bean is not listed."}
FAO48_SRC = {"title": "Rhoades, Kandiah & Mashali (1992), The use of saline waters for crop production, FAO Irrigation and Drainage Paper 48 (conversion factors)",
             "url": "https://www.fao.org/4/t0667e/t0667e02.htm", "verified": True,
             "note": "Checked. Box 'Useful conversion factors and formulas': 'TDS (mg/l) » EC (dS/m) × 640' 'for EC between 0.1 and 5.0 dS/m'. So maize's 1.1 dS/m ≈ 0.7‰, and 4‰ is about 5 dS/m or more."}
SOIL_SRC = {"title": "SoilGrids 2.0 (ISRIC): modelled soil clay and organic carbon, 250 m", "url": "https://soilgrids.org/", "verified": True}


def in_period(day):
    return PERIOD[0] <= day <= PERIOD[1]


def in_elnino(day):
    """True if the day falls in a Dec-Nov season that starts in an ELNINO year."""
    return (day.year if day.month == 12 else day.year - 1) in ELNINO


def typical_year(day):
    """Days outside the El Niño seasons: what the app calls the typical year."""
    return in_period(day) and not in_elnino(day)


def hlsvi_chart(series, keep):
    """The pins' greenness chart from HLS-VI NDVI on clear dates ({"YYYY-MM-DD": ndvi}): mean, lowest and highest yearly mean per calendar month
    over the days keep() allows. A month with fewer than HLS_VI_MIN_DATES clear dates in the view is None (too few to show a mean or a range)."""
    n = [sum(1 for d in series if date.fromisoformat(d).month == m and keep(date.fromisoformat(d))) for m in range(1, 13)]
    mean = ndvi.monthly_mean(series, keep)
    lo, hi = ndvi.monthly_range(series, keep)
    thin = lambda xs: [x if n[i] >= HLS_VI_MIN_DATES else None for i, x in enumerate(xs)]
    return {"monthly_min": thin(lo), "monthly_max": thin(hi), "monthly": thin(mean), "hlsvi_dates": n}


def bare_kind(dates, bare_months):
    """{month: "dry" | "flooded"} for each MODIS bare month, from the HLS-VI clear dates ({"YYYY-MM-DD": {"ndvi", "ndmi", "evi"}}) of that calendar month
    over the HLS years inside PERIOD with ndvi < ndvi.BARE. Flooded when more than half meet Xiao et al. (2005) LSWI + 0.05 >= EVI (LSWI = NDMI).
    Fewer than HLS_VI_MIN_DATES such dates: the month gets no label."""
    first = date(HLS_VI_FIRST, 12, 1)
    out = {}
    for m in bare_months:
        bare = [r for d, r in dates.items() if date.fromisoformat(d).month == m and first <= date.fromisoformat(d) <= PERIOD[1] and r["ndvi"] < ndvi.BARE]
        if len(bare) >= HLS_VI_MIN_DATES:
            out[m] = "flooded" if 2 * sum(r["ndmi"] + 0.05 >= r["evi"] for r in bare) > len(bare) else "dry"
    return out


def bare_text(nd, lang):
    """"Feb–Mar (dry), Oct (flooded), Apr": MODIS bare months, grouped by their HLS-VI label; a month without a label shows the month only."""
    kind = nd.get("bare_kind", {})
    word = {"en": {"dry": "dry", "flooded": "flooded"}, "vi": {"dry": "khô", "flooded": "ngập nước"}}[lang]
    groups = [([m for m in nd["bare_months"] if kind.get(str(m)) == k], f" ({word[k]})") for k in ("dry", "flooded")]
    groups.append(([m for m in nd["bare_months"] if str(m) not in kind], ""))
    return ", ".join(month_names(ms, lang) + w for ms, w in groups if ms)


def climate(weather, keep=None, rain=None):
    """Typical year per calendar month over PERIOD, or only over days where keep(day) is True.
    Rain comes from rain ({"YYYY-MM": mm}, CHIRPS v3.0, 5 km) and is required for every kept month. Temperature and ET₀ come from ERA5
    (daily tmax, tmin, FAO-56 et0; a day missing any of them is skipped); heat days count ERA5-Land tmax_land >= 35 °C, never filled from ERA5."""
    w = weather["daily"]
    sums = defaultdict(lambda: defaultdict(float))  # (year, month) -> totals
    for i, d in enumerate(w["time"]):
        day = date.fromisoformat(d)
        if not in_period(day) or (keep and not keep(day)):
            continue
        # check rain coverage for every kept month, before null days can drop it from sums
        if f"{day.year}-{day.month:02d}" not in (rain or {}):
            raise ValueError(f"missing rain month {day.year}-{day.month:02d} (run pipeline/fetch_chirps.py)")
        tmax, tmin, et0, land = (w[k][i] for k in ("tmax", "tmin", "et0", "tmax_land"))
        if None in (tmax, tmin, et0):
            continue
        s = sums[(day.year, day.month)]
        s["et0"] += et0
        s["tmax"] += tmax
        s["hot"] += land is not None and land >= PESTS["shrimp"]["hot_c"]
        s["tmean"] += (tmax + tmin) / 2
        s["n"] += 1
    return summarise(sums, rain)


def cell_climate(cells, pcode, keep, rain):
    """climate() for a commune, from the monthly sums of its grid cells (data/raw/cell_weather.json.gz, fetch_cells.py).
    A month is in or out as a whole, like the Dec-Nov seasons keep() picks."""
    era5, land = cells["communes"][pcode]
    have = cells["era5"][era5].keys() & cells["era5_land"][land].keys()
    # no holes; the cells may lag the pins by one season (they are refetched by hand), never more
    need = (f"{y}-{m:02d}" for y in range(PERIOD[0].year, PERIOD[1].year) for m in range(1, 13)
            if (y, m) >= (PERIOD[0].year, PERIOD[0].month) and (y, m) <= (PERIOD[1].year - 1, 11))
    if gap := next((ym for ym in need if ym not in have), None):
        raise ValueError(f"no grid-cell weather for {pcode} in {gap} (run pipeline/fetch_cells.py)")
    sums = {}
    for ym, (n, et0, tmax, tmean) in cells["era5"][era5].items():
        y, m = int(ym[:4]), int(ym[5:])
        if in_period(date(y, m, 1)) and keep(date(y, m, 1)):
            sums[(y, m)] = dict(n=n, et0=et0, tmax=tmax, tmean=tmean, hot=cells["era5_land"][land].get(ym, 0))
    return summarise(sums, rain)


def summarise(sums, rain):
    """{(year, month): day count and totals} + monthly rain -> the 12-month typical year."""
    for (y, m), s in sums.items():
        s["rain"] = rain[f"{y}-{m:02d}"]
    out = {"rain_mm": [], "rain_min_mm": [], "rain_max_mm": [], "et0_mm": [], "tmax_c": [], "hot_days": [], "tmean_c": []}
    for m in range(1, 13):
        ys = [v for (y, mm), v in sums.items() if mm == m]
        out["rain_mm"].append(round(sum(v["rain"] for v in ys) / len(ys)))
        out["rain_min_mm"].append(round(min(v["rain"] for v in ys)))  # driest year for this month
        out["rain_max_mm"].append(round(max(v["rain"] for v in ys)))  # wettest year
        out["et0_mm"].append(round(sum(v["et0"] for v in ys) / len(ys)))
        out["tmax_c"].append(round(sum(v["tmax"] / v["n"] for v in ys) / len(ys), 1))
        out["hot_days"].append(round(sum(v["hot"] for v in ys) / len(ys), 1))
        out["tmean_c"].append(round(sum(v["tmean"] / v["n"] for v in ys) / len(ys), 1))
    return out


def topsoil(raw):
    """SoilGrids layers -> {"clay_pct", "soc_g_kg"} for 0-15 cm (depth-weighted); None if the pixel has no data."""
    out = {}
    for layer in raw["layers"]:
        ds = [(d["range"]["bottom_depth"] - d["range"]["top_depth"], d["values"]["mean"]) for d in layer["depths"]]
        if any(v is None for _, v in ds):  # water or town pixel: SoilGrids has no soil there
            return None
        # stored as integers; dividing by d_factor gives % and g/kg
        out[layer["name"]] = round(sum(w * v for w, v in ds) / sum(w for w, _ in ds) / layer["unit_measure"]["d_factor"], 1)
    return {"clay_pct": out["clay"], "soc_g_kg": out["soc"]}


def corr(a, b):
    """Pearson correlation of a and b (statistics.correlation on Python 3.10+, pure-Python fallback on 3.8–3.9)."""
    if hasattr(statistics, "correlation"):
        return statistics.correlation(a, b)
    ma, mb = statistics.mean(a), statistics.mean(b)
    da, db = [x - ma for x in a], [y - mb for y in b]
    denom = math.sqrt(sum(x * x for x in da) * sum(y * y for y in db))
    if not denom:
        raise statistics.StatisticsError("correlation requires that both inputs are not constant")
    return sum(x * y for x, y in zip(da, db)) / denom


HLS_MIN_YEARS = 5  # a calendar month is judged only when at least 5 of the 10 RECENT years have a clear HLS date in it


def hls_check(series, modis_bare=()):
    """Cross-check of the MODIS bare months with NASA HLS-VI 30 m greenness (proposal #34). series = {"YYYY-MM-DD": ndvi},
    one value per clear date (data/raw/hlsvi_<id>.json). A year-month with at least one clear date is covered; its mean per-date value gives
    one vote, bare if below ndvi.BARE. A month is bare when more than half of its covered years vote bare, and unknown
    when fewer than HLS_MIN_YEARS years are covered (so a month missing from bare_months never stands for "green").
    The months bare in HLS but not in MODIS also count for the field-calendar rule (hls_bare_months)."""
    n_years = RECENT[1].year - RECENT[0].year
    by_ym = {}
    for d, v in series.items():
        day = date.fromisoformat(d)
        if RECENT[0] <= day <= RECENT[1]:
            by_ym.setdefault((day.year, day.month), []).append(v)
    bare, unknown, covered, dates = [], [], [], []
    for m in range(1, 13):
        days = [xs for (_, mm), xs in by_ym.items() if mm == m]
        means = [sum(xs) / len(xs) for xs in days]
        covered.append(len(means))
        dates.append(round(sum(len(xs) for xs in days) / n_years, 1))  # a year-month with no clear date counts as 0
        if len(means) < HLS_MIN_YEARS:
            unknown.append(m)
        elif 2 * sum(v < ndvi.BARE for v in means) > len(means):
            bare.append(m)
    peak, low, _ = hls.rice_stats([(v, 0) for v in series.values()])  # does the pin's 30 m spot look like rice?
    return {"bare_months": bare, "unknown_months": unknown, "modis_bare_months": sorted(modis_bare),
            "clear_dates_per_month": dates, "years_covered_per_month": covered,
            "peak": round(peak, 3), "low": round(low, 3), "rice_like": hls.is_rice(peak, low)}


def rain_check(chirps_months, imerg_months):
    """Compare CHIRPS v3.0 monthly rain (what the app uses) with NASA GPM IMERG for the months both have inside PERIOD:
    yearly averages, % apart, correlation. IMERG is only the cross-check; the two are never mixed into one series."""
    keys = sorted(k for k in chirps_months if k in imerg_months and PERIOD[0] <= date(int(k[:4]), int(k[5:]), 1) <= PERIOD[1])
    if len(keys) < 24:  # too little overlap to say anything
        return None
    a, b = [chirps_months[k] for k in keys], [imerg_months[k] for k in keys]
    ch, im = sum(a) * 12 / len(keys), sum(b) * 12 / len(keys)
    return {"chirps_mm_yr": round(ch), "imerg_mm_yr": round(im), "diff_pct": round(100 * (ch - im) / im),
            "monthly_r": round(corr(a, b), 2), "months": len(keys)}


def mo(n):
    """"1 month", "2 months"."""
    return f"{n} month{'' if n == 1 else 's'}"


# Wikipedia-style sources: one numbered list for the whole app. A source's number is the order it is first cited,
# and build() cites the area-wide ones first, so numbers climb down the page.
SOURCES = {}


def cite(*items):
    """Sources (dicts, or lists of them) -> their numbers (0-based indices into the output "sources" list)."""
    out = []
    for s in [x for i in items for x in (i if isinstance(i, list) else [i])]:
        if s["title"] not in SOURCES:
            SOURCES[s["title"]] = (len(SOURCES), {k: s[k] for k in ("title", "url", "verified") if k in s})
        if SOURCES[s["title"]][0] not in out:
            out.append(SOURCES[s["title"]][0])
    return out


def sourced(l, *items):
    return dict(l, src=cite(*items))


def effective_rain(p):
    """Monthly rain (mm) a crop can use, FAO Manual 3 section 4.2: 0.8 P - 25 above 75 mm/month, else 0.6 P - 10."""
    return 0.8 * p - 25 if p > 75 else max(0.6 * p - 10, 0)


def month_need(et0, kc, rain, sat=0, perc=0, wl=0):
    """FAO Manual 3 section 4.4: canal water for one month (mm) = crop water use + soaking + seepage + water layer - effective rain."""
    return max(kc * et0 + sat + perc + wl - effective_rain(rain), 0)


def crops(months):
    """A 12-month calendar (codes like R1, U, S, -) as runs of the same code, wrapping Dec -> Jan: [(code, [month indexes])]."""
    start = next((i for i in range(12) if months[i] != months[i - 1]), 0)
    runs = []
    for i in ((start + k) % 12 for k in range(12)):
        if runs and runs[-1][0] == months[i]:
            runs[-1][1].append(i)
        else:
            runs.append((months[i], [i]))
    return runs


def water_need(months, clim, kc_u=None):
    """Canal water (mm) of a rotation's calendar in each month (index 0 = Jan), see KC/SAT/WL/PERC above; kc_u = the upland crop's factors."""
    kc, sat, perc, wl = [0.0] * 12, [0] * 12, [0.0] * 12, [0] * 12
    for code, idx in crops(months):
        if code[0] not in KC:
            continue  # shrimp (brackish water) and rest months take no canal water
        ini, mid, end = kc_u if code[0] == "U" and kc_u else KC[code[0]]
        for n, i in enumerate(idx):
            kc[i] = ini if n == 0 else end if n == len(idx) - 1 else mid
        if code[0] == "R":
            wl[idx[0]] = WL
            for i in idx:
                perc[i] = PERC * DAYS[i]
            if months[idx[0] - 1][0] != "R":  # soil not already soaked by the rice crop before
                sat[idx[0] - 1] = SAT
    return [round(month_need(clim["et0_mm"][i], kc[i], clim["rain_mm"][i], sat[i], perc[i], wl[i])) if kc[i] or sat[i] else 0
            for i in range(12)]


BASE_ROT = next(r for r in json.loads((HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"] if r["id"] == "rice3")
BASE = BASE_ROT["months"]


def winter_spring(clim):
    """(canal water mm, first month index, last month index) of the 3-rice calendar's winter-spring crop (the rice crop in January)."""
    idx = next(idx for code, idx in crops(BASE) if 0 in idx)
    need = water_need(BASE, clim)
    return sum(need[i] for i in idx), idx[0], idx[-1]


def seed_window(s, max_days):
    """Consecutive calendar months (1..12) occupied by a crop of max_days starting at the beginning of month s, using non-leap month lengths."""
    win, total = [], 0
    for k in range(12):
        m = (s - 1 + k) % 12 + 1
        win.append(m)
        total += MONTH_DAYS[m - 1]
        if total >= max_days:
            break
    return win


def seed_check_one(crop, dur, clim, sal):
    """Safe sowing window {sow_from, sow_by, harvest_by, water_mm, ok} before a pin's salt months, or None if duration_days is missing."""
    if not dur:
        return None
    max_days = dur[1]
    salt = set(sal["months"])
    wins = {s: seed_window(s, max_days) for s in range(1, 13)}
    safe = {s for s, w in wins.items() if not (set(w) & salt)}
    if not safe:
        return {"sow_from": None, "sow_by": None, "harvest_by": None, "water_mm": None, "ok": False}
    code = "R1" if crop == "rice" else "U"
    need_of = lambda s: sum(water_need([code if m in wins[s] else "-" for m in range(1, 13)], clim, KC_U.get(crop)))
    if not salt or len(safe) == 12:
        sow_from, sow_by = 1, 12
    else:
        runs = [[i + 1 for i in idx] for c, idx in crops(["S" if m in safe else "-" for m in range(1, 13)]) if c == "S"]
        run = max(runs, key=lambda r: (len(r), -need_of(r[-1]), -r[0]))
        sow_from, sow_by = run[0], run[-1]
    return {"sow_from": sow_from, "sow_by": sow_by, "harvest_by": wins[sow_by][-1],
            "water_mm": need_of(sow_by), "hot_days": round(sum(clim["hot_days"][m - 1] for m in wins[sow_by]), 1), "ok": True}


def seed_check(clim, sal, res=RESOURCES):
    return {k: seed_check_one(k, res[k].get("duration_days"), clim, sal) for k in SEED_CROPS}


def score_water(saved):
    """Share of 3 rice crops' canal water saved -> 1.0-5.0 water score: a straight line, no cut-offs."""
    return round(min(max(1 + 4 * saved, 1), 5), 1)


def score_weather_salt(rot, clim, sal):
    """Weather & salt safety 1.0-5.0 = WS_W-weighted mix of three parts, each 1 + 4 x (1 - risk share):
    salt: share of the pin's salt months with a crop in the field (tolerant rice counts TOL) x station salt level (15‰ = 1);
    heat: ERA5-Land days at or above 35 °C in months with rice or upland crops / HEAT_REF;
    canal: canal water needed in the salt months / what 3 rice crops need then (FAO method, ERA5 + CHIRPS)."""
    hot = sum(clim["hot_days"][i] for i in range(12) if rot["months"][i][0] in "RU")
    if sal["level"] == UNKNOWN:  # no salinity estimate: the salt and canal parts need the salt months, so no score
        return None, dict(salt_k=0, salt_n=0, ppt=None, hot_days=round(hot, 1), canal_mm=None,
                          parts=dict(salt=None, heat=round(1 + 4 * (1 - min(hot / HEAT_REF, 1)), 1), canal=None))
    tol = TOL if rot.get("rice_class") == "tolerant" else 1
    cls = [tol if c[0] == "R" else 1 if c[0] == "U" else 0 for c in rot["months"]]  # shrimp (S) and rest (-) are safe
    salt = [m - 1 for m in sal["months"]]
    severity = OVERRIDE_SEVERITY if sal["max_ppt"] is None else min(sal["station_ppt"] / SALT_FULL, 1)  # level override (Ngã Năm): "low"
    need, base = water_need(rot["months"], clim, rot.get("kc_u")), water_need(BASE, clim)
    canal, base_salty = sum(need[i] for i in salt), sum(base[i] for i in salt)
    risk = (sum(cls[i] for i in salt) / len(salt) * severity if salt else 0, min(hot / HEAT_REF, 1), min(canal / base_salty, 1) if base_salty else 0)
    parts = [1 + 4 * (1 - r) for r in risk]
    return round(sum(w * p for w, p in zip(WS_W, parts)), 1), dict(
        salt_k=sum(cls[i] > 0 for i in salt), salt_n=len(salt), ppt=sal["station_ppt"], hot_days=round(hot, 1), canal_mm=canal,
        parts=dict(zip(("salt", "heat", "canal"), (round(p, 1) for p in parts))))


def score_soil(rot):
    """Soil health 1.0-5.0 = 1 + 4 x gain - brackish, kept between 1 and 5. gain (0-1) is the SOIL_W-weighted sum of:
    legume min(legume months / 2, 1); cover min(rest / 2, 1) where the rest may be a cover crop; dry break
    min((rest + upland months) / SOIL_DRY_MONTHS, 1), the months the flooded soil dries out; fewer rice months 1 - rice / 12.
    Brackish takes BRACKISH_SOIL off where the calendar has shrimp months."""
    m = [c[0] for c in rot["months"]]
    rest, nonrice, up, rice = m.count("-"), sum(c in "US" for c in m), m.count("U"), m.count("R")
    legume = sum(c in rot.get("legume_codes", []) for c in m)
    cover, brackish = bool(rot.get("cover_optional")), "S" in m
    parts = {"legume": min(legume / 2, 1), "cover": min(rest / 2, 1) if cover else 0.0,
             "dry": min((rest + up) / SOIL_DRY_MONTHS, 1), "rice": 1 - rice / 12}
    gain = sum(SOIL_W[k] * v for k, v in parts.items())
    x = 1 + 4 * gain - (BRACKISH_SOIL if brackish else 0)
    x = math.floor(min(max(x, 1), 5) * 10 + 0.5 + 1e-9) / 10   # halves round up, the same in lab.js (sums like 3.85 sit on a tie)
    return x, dict(rest=rest, nonrice=nonrice, legume=legume, cover=cover, brackish=brackish,
                                                    dry=rest + up, rice=rice)


def rice_pressure(t):
    """Rice pest pressure 0-1 at mean temperature t (deg C): linear over PESTS["rice"]["points"], 0 outside them."""
    pts = PESTS["rice"]["points"]
    if not pts[0][0] <= t <= pts[-1][0]:
        return 0.0
    for (t0, p0), (t1, p1) in zip(pts, pts[1:]):
        if t <= t1:
            return p0 + (p1 - p0) * (t - t0) / (t1 - t0)


def pest_pressure(rot, clim):
    """12 monthly pest pressures 0-1: rice from mean temperature, upland 1, shrimp from hot days, rest 0."""
    floor, out = PESTS["shrimp"]["floor"], []
    for i, c in enumerate(rot["months"]):
        k = c[0]
        if k == "R":
            out.append(rice_pressure(clim["tmean_c"][i]))
        elif k == "U":
            out.append(1.0)
        elif k == "S":
            out.append(floor + (1 - floor) * min(clim["hot_days"][i] / MONTH_DAYS[i], 1))
        else:
            out.append(0.0)
    return out


def score_pests(rot, clim):
    """Pests 1.0-5.0 = 1 + 4 x (1 - risk). Risk is the mean monthly pressure; rice months are cut by break_weight x the
    pest-cycle break (half from rest months, half from non-rice months, each min(n / 2, 1))."""
    m, p = [c[0] for c in rot["months"]], pest_pressure(rot, clim)
    rest, nonrice = m.count("-"), sum(c in "US" for c in m)
    brk = 0.5 * min(rest / 2, 1) + 0.5 * min(nonrice / 2, 1)
    rice_p = [x for x, k in zip(p, m) if k == "R"]
    risk = (sum(rice_p) * (1 - PESTS["break_weight"] * brk) + sum(x for x, k in zip(p, m) if k != "R")) / 12
    info = dict(rice=len(rice_p), upland=m.count("U"), shrimp=m.count("S"), rest=rest, nonrice=nonrice,
                rice_p_min=round(min(rice_p), 2) if rice_p else 0, rice_p_max=round(max(rice_p), 2) if rice_p else 0)
    return round(min(max(1 + 4 * (1 - risk), 1), 5), 1), info


def used_figures(key):
    """A key's qualifying (non-fallback) figures when it has at least 2, otherwise all its figures, fallbacks included."""
    fs = [f for f in PROFITS["figures"] if f["key"] == key]
    q = [f for f in fs if not f["fallback"]]
    return q if len(q) >= 2 else fs


def median_profit(key):
    """Median published profit (M ₫/ha, per crop or per year as the key's unit) of one crop key's used figures."""
    fs = used_figures(key)
    return statistics.median(f["value"] for f in fs) if fs else None  # None: no checked figure, income not scored


def low_profit(key):
    """Lowest of a crop key's used figures (the low end of the profit range)."""
    fs = used_figures(key)
    return min(f["value"] for f in fs) if fs else None


def high_profit(key):
    """Highest of a crop key's used figures (the high end of the profit range)."""
    fs = used_figures(key)
    return max(f["value"] for f in fs) if fs else None


def yearly_profit(rot, sal, elnino, not_here, pick=median_profit):
    """Sum over the rotation's crops of median profit x (1 - loss shares); typical losses apply in both views, elnino ones
    only in the El Niño view. A salt_months loss counts only when a month of that crop is one of the pin's salt months.
    Shrimp counts 0 where brackish water is not available."""
    views, total = ("typical", "elnino") if elnino else ("typical",), 0
    for code, key in rot["profit"].items():
        if key == "shrimp" and not_here:
            continue
        salty = any(m == code and i + 1 in sal["months"] for i, m in enumerate(rot["months"]))
        loss = sum(l["share"] for l in PROFITS["loss"] if l["key"] == key and l["view"] in views and (l["applies"] == "all" or salty))
        m = pick(key)
        if m is None:
            return None
        total += m * (1 - loss)
    return round(total, 1)


def score_income(p, p3):
    """Yearly profit vs 3 rice crops -> 1.0-5.0: same = 3, double = 5, half = 1."""
    if p is None:
        return None
    return 1.0 if p <= 0 else round(min(max(3 + 2 * math.log2(p / p3), 1.0), 5.0), 1)


def profit_keys_info(rot, not_here=False):
    """{crop key: {"n", "lo", "hi": count, lowest and highest of the figures in the median, "q": qualifying (non-fallback)
    figures, "fallback": q < 2, i.e. the key relies on fallback figures}} for one rotation."""
    out = {}
    for key in rot["profit"].values():
        if key == "shrimp" and not_here:
            continue  # shrimp adds 0 profit where brackish water is not available
        fs, q = used_figures(key), sum(not f["fallback"] for f in PROFITS["figures"] if f["key"] == key)
        out[key] = {"n": len(fs), "lo": min((f["value"] for f in fs), default=0), "hi": max((f["value"] for f in fs), default=0), "q": q, "fallback": q < 2}
    return out


def summary(clim, nd, sal, elnino=False):
    """Area facts, one short line each (EN + VI), naming the source of each number; the salt line is flagged for styling."""
    (need, a, b), lvl = winter_spring(clim), sal["level"]
    # `plain` = the same sentence without the source/method bracket, same `src`, for the Simple view. The salt line's
    # bracket is the project-rule label (estimate, not satellite), so its plain text is the full text.
    water = line(f"Winter–spring rice ({MONTHS['en'][a]}–{MONTHS['en'][b]}) needs ≈ {need} mm of canal water, field losses included",
                 f"Lúa Đông Xuân ({MONTHS['vi'][a]}–{MONTHS['vi'][b]}) cần ≈ {need} mm nước tưới từ kênh, kể cả thất thoát trên ruộng")
    if lvl == UNKNOWN or sal.get("inland"):
        salt = sal.get("reason") or line("Salt: no estimate for this area yet (salinity is never measured by satellite; no public report checked here).",
                    "Mặn: chưa có ước tính cho khu vực này (độ mặn không đo bằng vệ tinh; chưa kiểm tra báo cáo công khai nào ở đây).")
    else:
        kind = ("sluice", "cống") if sal.get("station") in salinity.NEWSPAPER else ("station", "trạm")
        at = (f" at {sal['station']} {kind[0]}, {km_text(sal['km'])} km away", f" tại {kind[1]} {sal['station']}, cách {vi_num(km_text(sal['km']))} km") if "station" in sal else ("", "")
        when = (f"Salt usually {month_names(sal['months'], 'en')}", f"Mặn thường vào {month_names(sal['months'], 'vi')}") if sal["months"] else ("Salt", "Mặn")
        far = sal.get("far_km")  # 25-50 km from its station: say so in the line, not only in the note
        salt = line(f"{when[0]}: {lvl}{at[0]} ({'borrowed from the nearest station, low confidence; ' if sal.get('borrowed') else 'distant estimate, low confidence; ' if far else 'estimate '}from public reports, not satellite).",
                    f"{when[1]}, mức {LEVEL_VI[lvl]}{at[1]} ({'mượn từ trạm gần nhất, độ tin cậy thấp; ' if sal.get('borrowed') else 'ước tính từ trạm xa, độ tin cậy thấp; ' if far else 'ước tính '}từ báo cáo công khai, không đo bằng vệ tinh).")
        if sal.get("caveat"):
            salt = line(salt["en"] + sal["caveat"]["en"], salt["vi"] + sal["caveat"]["vi"])
    out = [dict(sourced(line(f"{water['en']} (ERA5 + CHIRPS{', El Niño average' if elnino else ''}; FAO method).",
                             f"{water['vi']} (ERA5 + CHIRPS{', trung bình El Niño' if elnino else ''}; phương pháp FAO)."), ERA5_SRC, CHIRPS_SRC, FAO_SRCS),
                plain=line(water["en"] + ".", water["vi"] + ".")),
           dict(sourced(salt, *([] if lvl == UNKNOWN else [salinity.sources_of(sal)])), salt=True, plain=dict(salt))]
    if nd:
        bare_en = f" and bare fields in {bare_text(nd, 'en')}" if nd["bare_months"] else ""
        bare_vi = f" và ruộng trống vào {bare_text(nd, 'vi')}" if nd["bare_months"] else ""
        crops = line(f"Satellite sees ≈ {nd['crops_per_year']} crops a year{bare_en}", f"Vệ tinh ghi nhận ≈ {vi_num(nd['crops_per_year'])} vụ/năm{bare_vi}")
        hv = nd.get("bare_kind")  # the dry / flooded label comes from HLS-VI (30 m), so the line cites it and Xiao 2005 too
        if nd.get("rice_land"):  # a commune: the rice mask is a second source
            tail, more = (" (NASA MODIS, the commune's rice land).", " (NASA MODIS, đất lúa của xã)."), [floods.SRC]
        elif hv:
            tail, more = (" (NASA MODIS; dry or flooded from NASA HLS-VI 30 m).", " (NASA MODIS; khô hay ngập nước theo NASA HLS-VI 30 m)."), [HLS_VI_SRC, XIAO_SRC]
        else:
            tail, more = (" (NASA MODIS).", " (NASA MODIS)."), []
        out.append(dict(sourced(line(crops["en"] + tail[0], crops["vi"] + tail[1]), MODIS_SRC, *more), plain=line(crops["en"] + ".", crops["vi"] + ".")))
    return out





def area_bounds(rings):
    """{w, e, s, n}: the outlines' box plus 0.1°, rounded outward to 0.1°. The map's home view, colour layer and pan limit."""
    xs, ys = [x for r in rings for x, _ in r], [y for r in rings for _, y in r]
    return {"w": math.floor((min(xs) - 0.1) * 10) / 10, "e": math.ceil((max(xs) + 0.1) * 10) / 10,
            "s": math.floor((min(ys) - 0.1) * 10) / 10, "n": math.ceil((max(ys) + 0.1) * 10) / 10}


def with_local_calendar(rot, site):
    """rot with this pin's own months and calendar (rotations.json "local"[site]) and its sourced line, else rot itself."""
    here = rot.get("local", {}).get(site)
    if not here or "months" not in here:
        return rot
    return dict(rot, months=here["months"], calendar=here["calendar"], official=here.get("official", False),
                why=rot["why"] + [sourced(line(here["line"]["en"], here["line"]["vi"]), here["sources"])])


def card(rot, clim, nd, sal, elnino=False, soil=None, site=None):
    """One card; the upland rotation gets one variant per upland crop (variants), the shown one being the best-earning crop
    that farmers grow in this area (rotations.json "local"; every crop where no local report was found)."""
    rot = with_local_calendar(rot, site)
    if not rot.get("upland_crops"):
        return card_one(rot, clim, nd, sal, elnino, soil)
    here = rot.get("local", {}).get(site)  # what reports say about upland crops on rice land in this area
    local = (here or {}).get("crops") or rot["upland_crops"]
    if here and "months" not in here:  # a calendar entry already added its line
        l = sourced(line(here["line"]["en"], here["line"]["vi"]), here["sources"])
        rot = dict(rot, **({"gaps": rot["gaps"] + [l]} if here.get("gap") else {"why": rot["why"] + [l]}))
    only = lambda xs, k: [{a: b for a, b in x.items() if a != "crops"} for x in xs if k in x.get("crops", [k])]  # lines tagged with the crops they fit
    vs = {k: dict(card_one(dict(rot, crop=k, kc_u=KC_U[k], profit=dict(rot["profit"], U=k), legume_codes=["U"] if k in LEGUME_UPLAND else [],
                                **{f: only(rot[f], k) for f in ("why", "benefits", "risks", "gaps")}),
                           clim, nd, sal, elnino, soil), offered=k in local) for k in rot["upland_crops"]}
    best = max((k for k in vs if vs[k]["offered"]), key=lambda k: (vs[k]["scores"]["income"] or 0, -rot["upland_crops"].index(k)))
    return {"id": rot["id"], "kind": rot["kind"], "crop_default": best, "variants": vs}  # the app shows one variant


def card_one(rot, clim, nd, sal, elnino=False, soil=None):
    """make_card, with the pin's SoilGrids clay in place of the generic drainage note on upland options."""
    c = make_card(rot, clim, nd, sal, elnino)
    if soil and rot.get("upland"):
        clay = soil["clay_pct"]
        kind = ("clay", "sét") if clay >= 40 else ("clay-rich", "nhiều sét")  # USDA texture: 40% clay or more = clay
        km = soil.get("km")  # soil re-sampled at the nearest farmland pixel (the pin is on a town)
        at = (f"at the nearest farmland {km} km from the pin", f"tại vùng đất nông nghiệp gần nhất, cách điểm ghim {km} km") if km else ("here", "ở đây")
        c["gaps"] = [sourced(line(f"Topsoil {at[0]} is ≈ {clay}% clay (SoilGrids model, not your field): {kind[0]} soil drains slowly, so upland crops usually need raised beds and drains. Check how your own field drains.",
                          f"Tầng đất mặt {at[1]} có ≈ {vi_num(clay)}% sét (mô hình SoilGrids, không phải ruộng của bạn): đất {kind[1]} thoát nước chậm, nên cây màu thường cần lên liếp và đào rãnh thoát nước. Hãy kiểm tra ruộng của bạn thoát nước thế nào."), SOIL_SRC)
                     if g["en"].startswith("Soil drainage on your field") else g for g in c["gaps"]]
    return c


CROP_WORDS = {"rice_ws": ("winter–spring rice", "lúa Đông Xuân"), "rice_sa": ("summer–autumn rice", "lúa Hè Thu"),
              "rice_aw": ("autumn–winter rice", "lúa Thu Đông"), "rice_rs": ("rice in the rice–shrimp field", "lúa trong ruộng lúa–tôm"),
              "watermelon": ("watermelon", "dưa hấu"), "maize": ("maize", "bắp"), "mungbean": ("mung bean", "đậu xanh"), "shrimp": ("shrimp", "tôm"),
              "st_ws": ("salt-tolerant winter–spring rice", "lúa chịu mặn Đông Xuân"), "st_sa": ("salt-tolerant summer–autumn rice", "lúa chịu mặn Hè Thu")}


# 12-month plan: which crops' inputs (resources.json) each profit key needs; the upland month can be any of three crops
RES_OF = {"rice_ws": ["rice"], "rice_sa": ["rice"], "rice_aw": ["rice"], "rice_rs": ["rice_st"], "st_ws": ["rice_st"], "st_sa": ["rice_st"],
          "watermelon": ["watermelon"], "maize": ["maize"], "mungbean": ["mungbean"], "shrimp": ["shrimp"]}
PLAN_NAME = dict(CROP_WORDS, watermelon=("dry-season watermelon", "dưa hấu mùa khô"), maize=("dry-season maize", "bắp mùa khô"),
                 mungbean=("dry-season mung bean", "đậu xanh mùa khô"))


def confidence(rot, nd, sal, not_here, elnino=False):
    """(level, reasons): start at high, one level down for each of: income on fallback or widely spread figures, no MODIS NDVI,
    a salinity station with under 5 recent seasons or none after 2022, shrimp where brackish water is not available, team
    estimates used (together one level); fields bare in Feb-Apr give the upland and salt-tolerant options one level back.
    Thin income evidence caps the result at medium, so the bonus cannot cancel it."""
    conf, why = 2, []
    info = profit_keys_info(rot, not_here)
    none = [k for k, i in info.items() if not i["n"]]
    weak = [k for k, i in info.items() if i["n"] and (i["fallback"] or i["hi"] / i["lo"] > 2)]
    if none:
        why.append(line(f"No checked profit figure for {CROP_WORDS[none[0]][0]} yet, so income is not scored.",
                        f"Chưa có số liệu lợi nhuận đã kiểm chứng cho {CROP_WORDS[none[0]][1]}, nên chưa chấm điểm thu nhập."))
    if weak:
        en, vi = (sep.join(dict.fromkeys(CROP_WORDS[k][j] for k in weak)) for j, sep in ((0, " and "), (1, " và ")))
        why.append(line(f"Income rests on few or widely spread published figures for {en}.", f"Thu nhập của {vi} dựa trên ít số liệu đã công bố, hoặc các số liệu chênh lệch nhau nhiều."))
    if nd is None:
        conf -= 1
        why.append(line("No satellite greenness (NDVI) record for this place yet.", "Chưa có dữ liệu độ xanh vệ tinh (NDVI) cho điểm này."))
    elif (set(nd["bare_months"]) | set(nd.get("hls_bare_months", ()))) & {2, 3, 4} and rot["id"] in ("rice_upland", "salt_tolerant"):
        conf += 1  # team rule: the dry-season gap this option needs already exists (bare in MODIS or in 30 m HLS)
    if sal.get("borrowed"):
        why.append(line(f"The salt station is borrowed, {km_text(sal['km'])} km away and not on this place's water, so confidence is low.",
                        f"Trạm đo mặn là trạm mượn, cách {vi_num(km_text(sal['km']))} km và không nằm trên nguồn nước ở đây, nên độ tin cậy thấp."))
    elif sal.get("far_km"):  # a point 25-50 km from its station: an estimate, never above Low (Ken, 6 Dec 2026)
        why.append(line(f"The salinity estimate comes from a station {km_text(sal['far_km'])} km away, so confidence is low.", f"Ước tính độ mặn lấy từ trạm cách {vi_num(km_text(sal['far_km']))} km nên độ tin cậy thấp."))
    if sal["level"] == UNKNOWN:
        conf -= 1
        why.append(line("No salinity estimate for this area: weather & salt is not scored, salt-month profit losses are not counted and shrimp's brackish-water need is not checked.",
                        "Chưa có ước tính độ mặn cho khu vực này: chưa chấm điểm Thời tiết & mặn, chưa tính thiệt hại lợi nhuận trong tháng mặn và chưa kiểm tra nguồn nước lợ cho tôm."))
    elif sal.get("inland"):
        conf -= 1
        why.append(sourced(line("No salt station here: counted as fresh water because no salt of 4‰ or more has been reported this far up the river.",
                                "Ở đây không có trạm đo mặn: được tính là nước ngọt vì chưa ghi nhận mặn từ 4‰ trở lên vào xa đến đây trên sông."), salinity.sources_of(sal)))
    elif sal["seasons"] < 5 or sal["last_year"] <= 2022:
        conf -= 1
        why.append(sourced(line(f"The salinity station has few recent readings (last: {sal['last_year']}).", f"Trạm đo mặn có ít số liệu gần đây (gần nhất: năm {sal['last_year']})."), salinity.sources_of(sal)))
    if not_here:
        conf -= 1
        why.append(line("Inland freshwater area: brackish water is not normally available here.", "Vùng nước ngọt nội đồng: thường không có nước lợ để nuôi tôm."))
    views = ("typical", "elnino") if elnino else ("typical",)
    est = []
    if TOL_ESTIMATE and rot.get("rice_class") == "tolerant":
        est.append(("salt-tolerant rice counted as half a rice month in salt months", "lúa chịu mặn được tính bằng nửa tháng lúa trong các tháng mặn"))
    if SOIL_ESTIMATE:
        est.append(("soil score weights and dry-break months", "trọng số điểm đất và số tháng ruộng khô"))
    if BRACKISH_ESTIMATE and "S" in [c[0] for c in rot["months"]]:
        est.append(("salt left by the shrimp phase", "muối còn lại sau vụ tôm"))
    m = [c[0] for c in rot["months"]]
    if "-" in m or "U" in m or "S" in m:
        est.append(("break credit for pests", "mức giảm sâu bệnh nhờ cắt vụ"))
    if "U" in m:
        est.append(("pest timing for upland crops", "thời điểm sâu hại cây màu"))
    if "S" in m:
        est.append(("shrimp disease floor", "mức rủi ro bệnh tôm tối thiểu"))
    for l in PROFITS["loss"]:
        months = {i + 1 for code, key in rot["profit"].items() if key == l["key"] for i, m in enumerate(rot["months"]) if m == code}
        if l["estimate"] and l["view"] in views and months and (l["applies"] == "all" or months & set(sal["months"])):
            est.append(("El Niño crop-loss share", "tỷ lệ thiệt hại mùa vụ năm El Niño"))
            break
    if est:
        conf -= 1
        why.append(line("Uses team estimates: " + "; ".join(e[0] for e in est) + ".", "Dùng ước tính của nhóm: " + "; ".join(e[1] for e in est) + "."))
    if weak or none:
        conf -= 1
    # a borrowed or distant station (far_km) and a commune counted as fresh (inland) never rise above Low, whatever the satellite record adds
    return LEVELS[min(max(conf, 0), 0 if sal.get("far_km") or sal.get("inland") else 1 if weak or none else len(LEVELS) - 1)], why


def make_card(rot, clim, nd, sal, elnino=False):
    """One rotation card for one pin.
    Area-wide facts (shortfall, crops seen, salinity, soil) and their sources are shown once per area, not on each card."""
    c = {k: rot[k] for k in ("id", "kind", "name", "calendar", "months", "benefits", "risks", "gaps")}
    c["crops_per_year"] = rot.get("crops_per_year")
    s = {}
    why, ev = list(rot["why"]), []
    risks, gaps = list(rot["risks"]), list(rot["gaps"])

    # ERA5 + CHIRPS: the water score is the share of 3 rice crops' canal water this calendar saves (FAO method)
    need, base = sum(water_need(rot["months"], clim, rot.get("kc_u"))), sum(water_need(BASE, clim))
    saved = max(1 - need / base, 0) if base else 0
    pw = line("ERA5, El Niño average", "ERA5, trung bình El Niño") if elnino else line("ERA5", "ERA5")
    wsrc = line(pw["en"].replace("ERA5", "ERA5 + CHIRPS"), pw["vi"].replace("ERA5", "ERA5 + CHIRPS"))  # rain is CHIRPS
    s["water"] = x = score_water(saved)
    c.update(water_mm=need, water_saved=round(saved, 3))
    pct = round(100 * saved)
    if rot["id"] == "rice3":
        why.append(sourced(line(f"Water {x}: ≈ {need} mm of canal water a year, the most of all options here; the others are compared with it ({wsrc['en']}, FAO method).",
                        f"Nước {vi_num(x)}: ≈ {need} mm nước tưới từ kênh mỗi năm, nhiều nhất trong các phương án; các phương án khác được so với mức này ({wsrc['vi']}, phương pháp FAO)."), ERA5_SRC, CHIRPS_SRC, FAO_SRCS))
    else:
        why.append(sourced(line(f"Water {x}: ≈ {need} mm of canal water a year, {pct}% less than 3 rice crops ({wsrc['en']}, FAO method).",
                        f"Nước {vi_num(x)}: ≈ {need} mm nước tưới từ kênh mỗi năm, ít hơn {pct}% so với 3 vụ lúa ({wsrc['vi']}, phương pháp FAO)."), ERA5_SRC, CHIRPS_SRC, FAO_SRCS))

    # Weather & salt: salt months from station reports (estimate, never satellite), heat and canal water from ERA5 + CHIRPS
    x, w = score_weather_salt(rot, clim, sal)
    s["salt"] = x
    if x is None:
        why.append(sourced(line(f"Weather & salt not scored: no salinity estimate for this area yet. {whole(w['hot_days'])} days at or above 35 °C while crops grow ({pw['en']}).",
                                f"Chưa chấm điểm Thời tiết & mặn: chưa có ước tính độ mặn cho khu vực này. {vi_num(whole(w['hot_days']))} ngày từ 35 °C trở lên khi cây đang sinh trưởng ({pw['vi']})."), ERA5_SRC, HEAT_SRC))
    elif sal.get("inland"):  # a commune past the farthest salt: no station to quote
        why.append(sourced(line(f"Weather & salt {x}: no salt months here (no salt of 4‰ or more has been reported this far up the river; no station here); {whole(w['hot_days'])} days at or above 35 °C while crops grow ({pw['en']}).",
                                f"Thời tiết & mặn {vi_num(x)}: ở đây không có tháng mặn (chưa ghi nhận mặn từ 4‰ trở lên vào xa đến đây trên sông; không có trạm đo); {vi_num(whole(w['hot_days']))} ngày từ 35 °C trở lên khi cây đang sinh trưởng ({pw['vi']})."), salinity.sources_of(sal), ERA5_SRC, HEAT_SRC))
    else:
        if "station" in sal:  # a province point: its nearest KTTV station
            found = ("newspaper reports", "bài báo") if sal["station"] in salinity.NEWSPAPER else ("bulletins", "bản tin")
            part = (f"; highest in the {found[0]} found; may miss an earlier peak", f"; cao nhất trong các {found[1]} tìm được, có thể bỏ sót đỉnh mặn sớm hơn") if sal["partial"] else ("", "")
            kind, src = (("sluice", "cống"), ("newspaper", "báo chí")) if sal["station"] in salinity.NEWSPAPER else (("station", "trạm"), ("station", "trạm"))
            peak_en = f"{sal['station']} {kind[0]} {km_text(sal['km'])} km away, typical highest reading {w['ppt']}‰{part[0]}; estimate from {src[0]} reports"
            peak_vi = f"{kind[1]} {sal['station']} cách {vi_num(km_text(sal['km']))} km, độ mặn cao nhất thường gặp {vi_num(w['ppt'])}‰{part[1]}; ước tính từ báo cáo {src[1]}"
        elif sal["max_ppt"] is not None:
            peak_en, peak_vi = f"station typical highest reading {w['ppt']}‰, estimate from station reports", f"độ mặn cao nhất thường gặp tại trạm {vi_num(w['ppt'])}‰, ước tính từ báo cáo trạm"
        else:
            peak_en = f"station typical highest reading {w['ppt']}‰, but rated low here: sluices keep salt out of the fields; estimate from station reports"
            peak_vi = f"độ mặn cao nhất thường gặp tại trạm {vi_num(w['ppt'])}‰, nhưng được xếp mức thấp ở đây: cống ngăn mặn giữ cho ruộng không bị mặn; ước tính từ báo cáo trạm"
        why.append(sourced(line(f"Weather & salt {x}: crops in the field in {w['salt_k']} of {w['salt_n']} salt months ({peak_en}); {whole(w['hot_days'])} days at or above 35 °C while crops grow ({pw['en']}); {w['canal_mm']} mm of canal water needed in salty months ({wsrc['en']}).",
                        f"Thời tiết & mặn {vi_num(x)}: có cây trồng trên ruộng trong {w['salt_k']}/{w['salt_n']} tháng mặn ({peak_vi}); {vi_num(whole(w['hot_days']))} ngày từ 35 °C trở lên khi cây đang sinh trưởng ({pw['vi']}); cần {w['canal_mm']} mm nước tưới từ kênh trong các tháng mặn ({wsrc['vi']})."), salinity.sources_of(sal), ERA5_SRC, HEAT_SRC, CHIRPS_SRC))

    # Soil: counted on the calendar (legume months, optional cover crop, dry months, rice months, brackish months), no satellite data
    x, o = score_soil(rot)
    s["soil"] = x
    cv, br, lg = o["cover"], o["brackish"], o["legume"]
    why.append(line(f"Soil {x}: {lg} legume month{'' if lg == 1 else 's'}; {o['dry']} month{'' if o['dry'] == 1 else 's'} when the flooded soil dries out; rice in {o['rice']} of 12 months{'; cover crop optional: more if you sow one' if cv else ''}{'; brackish months leave salt in the soil' if br else ''}.",
                    f"Đất {vi_num(x)}: {lg} tháng cây họ đậu; {o['dry']} tháng đất ruộng được khô; có lúa {o['rice']}/12 tháng{'; cây che phủ không bắt buộc: điểm cao hơn nếu bạn gieo' if cv else ''}{'; các tháng nước lợ để lại muối trong đất' if br else ''}."))

    # Pests: rice planthopper pressure from ERA5 temperature, upland and shrimp pests named, rest months break the cycle
    x, o = score_pests(rot, clim)
    s["pests"] = x
    why.append(sourced(line(f"Pests {x}: rice in {o['rice']} months; ERA5 temperatures here suit the brown planthopper all year (Horgan et al. 2020), so rest months that break its cycle matter most; {o['rest']} rest month(s).",
                            f"Sâu bệnh {vi_num(x)}: có lúa trong {o['rice']} tháng; nhiệt độ ERA5 ở đây thuận lợi cho rầy nâu quanh năm (Horgan và cộng sự 2020), nên các tháng nghỉ cắt vòng đời rầy là quan trọng nhất; {o['rest']} tháng nghỉ."), ERA5_SRC, PESTS["rice"]["source"]))
    if o["upland"] and rot.get("crop") in PESTS["upland"]:
        up = PESTS["upland"][rot["crop"]]
        cen, cvi = {"watermelon": ("watermelon", "dưa hấu"), "maize": ("maize", "bắp"), "mungbean": ("mung bean", "đậu xanh")}[rot["crop"]]
        risks.append(sourced(line(f"{cen.capitalize()} here faces {up['pest']['en']} in every month it is in the field: no Mekong Delta source gives its timing, so each of those months counts fully in the Pests score.",
                                  f"{cvi.capitalize()} ở đây bị {up['pest']['vi']} gây hại trong mọi tháng cây đang trên ruộng: chưa có nguồn nào ở Đồng bằng sông Cửu Long cho biết thời điểm, nên mỗi tháng đó được tính đầy đủ trong điểm Sâu bệnh."), up["source"]))
    if o["shrimp"]:
        risks.append(sourced(line("Shrimp months count as at least half the pest risk of a rice month (white spot disease recurs), and more with days at or above 35 °C (ERA5-Land).",
                                  "Các tháng nuôi tôm được tính ít nhất bằng một nửa rủi ro sâu bệnh của tháng lúa (bệnh đốm trắng hay tái phát), và cao hơn khi có ngày từ 35 °C trở lên (ERA5-Land)."), ERA5_SRC, PESTS["shrimp"]["sources"]))

    # MODIS NDVI evidence: bare windows (confidence itself is computed in confidence())
    if nd and nd["bare_months"] and rot["id"] in ("rice_upland", "salt_tolerant"):
        ev.append(sourced(line(f"NASA MODIS NDVI: fields are usually bare in {bare_text(nd, 'en')}, a window that fits this option.",
                       f"NASA MODIS NDVI: ruộng thường để trống vào {bare_text(nd, 'vi')}, phù hợp với phương án này."),
                          MODIS_SRC, *([HLS_VI_SRC, XIAO_SRC] if nd.get("bare_kind") else [])))
    if nd and nd.get("hls_bare_months") and rot["id"] in ("rice_upland", "salt_tolerant"):
        ev.append(sourced(line(f"NASA HLS NDVI (30 m): fields are usually bare in {month_names(nd['hls_bare_months'], 'en')}.",
                       f"NASA HLS NDVI (30 m): ruộng thường để trống vào {month_names(nd['hls_bare_months'], 'vi')}."), HLS_SRC))

    # Salinity: local estimate, never satellite
    risk = sal["level"]  # the El Niño view passes the El Niño seasons' salinity
    not_here = risk == "low" and rot.get("needs_brackish", False) and not sal.get("borrowed")  # a borrowed station is no proof of fresh water
    if risk == UNKNOWN and rot.get("needs_brackish"):
        risks.insert(0, line("No salinity estimate here: check that brackish water reaches your field before stocking shrimp.",
                             "Chưa có ước tính độ mặn ở đây: hãy kiểm tra nước lợ có vào được ruộng của bạn không trước khi thả tôm."))
    if sal.get("borrowed") and rot.get("needs_brackish"):
        risks.insert(0, line("The salt figure is borrowed from another water: check that brackish water reaches your field before stocking shrimp.",
                             "Số liệu mặn mượn từ nguồn nước khác: hãy kiểm tra nước lợ có vào được ruộng của bạn không trước khi thả tôm."))
    if risk == "high" and rot.get("needs_brackish"):
        why.append(sourced(line("High salinity estimate here: this option is designed for salty dry seasons.",
                                "Độ mặn ước tính ở đây cao: phương án này dành cho vùng có mùa khô nhiễm mặn."), salinity.sources_of(sal)))

    # Upland crops in salt months: river water at medium or high level (4‰ ≈ 5 dS/m or more) is far above what FAO lists for maize
    upl = sorted({i + 1 for i, m in enumerate(rot["months"]) if m == "U"} & set(sal["months"]))
    if rot.get("upland") and upl and risk in ("medium", "high"):
        risks.insert(0, sourced(line(f"Canal water here in {month_names(upl, 'en')} is usually far saltier than upland crops tolerate (FAO: maize loses yield above about 0.7‰; watermelon and mung bean are no hardier): grow them only with stored fresh water.",
                                     f"Nước kênh ở đây vào {month_names(upl, 'vi')} thường mặn hơn nhiều so với mức cây màu chịu được (FAO: bắp giảm năng suất khi nước mặn trên khoảng 0,7‰; dưa hấu và đậu xanh không chịu mặn hơn): chỉ nên trồng khi có nước ngọt trữ sẵn."),
                                salinity.sources_of(sal), FAO29_SRC, FAO48_SRC))
        risks = [r for r in risks if not r["en"].startswith("Upland crops are also hurt")]  # the flag above says it with numbers
    if sal.get("inland"):  # counted as fresh there: no generic saltwater warning under a "no salt recorded" banner
        risks = [r for r in risks if "salt" not in r["en"].lower()]

    # Income: medians of published profit figures (profits.json), compared with 3 rice crops at the same pin and view
    p, p3 = yearly_profit(rot, sal, elnino, not_here), yearly_profit(BASE_ROT, sal, elnino, False)
    s["income"] = x = score_income(p, p3)
    info = profit_keys_info(rot, not_here)
    n = sum(i["n"] for i in info.values())
    psrc = list({f["source"]["title"]: f["source"] for f in PROFITS["figures"] if f["key"] in info}.values())
    if p is None:  # a crop with no checked figure: the reason is listed under risks (confidence)
        level, reasons = confidence(rot, nd, sal, not_here, elnino)
        return finish(c, rot, s, why + ev, risks + reasons, gaps, list(rot["benefits"]), level, not_here)
    # profit range for the app: same sum with each crop's lowest / median / highest used figure (M ₫/ha a year)
    c["profit_range"] = {"lo": yearly_profit(rot, sal, elnino, not_here, low_profit), "mid": p,
                         "hi": yearly_profit(rot, sal, elnino, not_here, high_profit), "n": n}
    benefits = list(rot["benefits"])
    ratio = round(p / p3, 1)
    why.append(sourced(line(f"Income {x}: estimated profit ≈ {p} vs {p3} M ₫/ha a year for 3 rice crops ({ratio}×; medians of {n} published figures, 2020–2026).",
                            f"Thu nhập {vi_num(x)}: lợi nhuận ước tính ≈ {vi_num(p)} so với {vi_num(p3)} triệu đồng/ha/năm của 3 vụ lúa ({vi_num(ratio)}×; mức giữa của {n} số liệu đã công bố, 2020–2026)."), psrc))

    level, reasons = confidence(rot, nd, sal, not_here, elnino)
    return finish(c, rot, s, why + ev, risks + reasons, gaps, benefits, level, not_here)


def finish(c, rot, s, why, risks, gaps, benefits, level, not_here):
    c.update(scores=s, why=why, risks=risks, gaps=gaps, benefits=benefits, crop=rot.get("crop"),
             confidence=level, not_here=not_here,
             plan={code: {"name": line(*PLAN_NAME[key]), "res": RES_OF[key]} for code, key in rot["profit"].items()},
             upland=rot.get("upland", False), needs_brackish=rot.get("needs_brackish", False),
             cal_src=cite(rot["calendar_sources"]), src=cite(rot["sources"]))  # src: the rotation's own text (why, benefits, risks)
    if rot.get("official"):
        c["official"] = True
    return c


def mean_climate(clims):
    """Month-by-month average of several climate() results (one per data point of a province)."""
    out = {}
    for k in clims[0]:
        whole_mm = k in ("rain_mm", "rain_min_mm", "rain_max_mm", "et0_mm")  # climate() rounds these to whole mm
        out[k] = [round(sum(c[k][m] for c in clims) / len(clims), None if whole_mm else 1) for m in range(12)]
    return out


def point_soil(i):
    """SoilGrids topsoil of one point, or None (town or water pixel). Points re-sampled by fetch_soil.py nearby carry
    "km": how far from the pin the farmland pixel is (always inside the same former province)."""
    f = RAW / f"soil_{i}.json"
    if not f.exists():
        return None
    raw = json.loads(f.read_text(encoding="utf-8"))
    v = topsoil(raw)
    if v and raw.get("sample"):
        v["km"] = raw["sample"]["km"]
    return v


def mean_soil(ids):
    """SoilGrids topsoil averaged over the points whose pixel has soil, and those points."""
    got = [(i, v) for i, v in ((i, point_soil(i)) for i in ids) if v]
    if not got:
        return None, []
    return {k: round(sum(v[k] for _, v in got) / len(got), 1) for k in ("clay_pct", "soc_g_kg")}, [i for i, _ in got]


FARM_NDVI = 0.5  # a pixel whose greenest month stays under this is a town, water or bare ground, not a crop field (team rule)


def farmland(nd):
    """True when a MODIS pixel looks like a crop field: rice and upland crops peak well above 0.5 NDVI, towns and water stay
    near 0.2-0.4. The provinces' own points sit on former capitals, so most MODIS pixels there are town."""
    return bool(nd) and max(nd["monthly"]) >= FARM_NDVI


def place_summary(clim, nd, sal, scored, elnino=False):
    """summary(), minus the winter-spring water line outside the Delta: its months are the Mekong Delta's rice calendar."""
    out = summary(clim, nd, sal, elnino)
    return out if scored else out[1:]


def point_rain(chirps, pid):
    if pid not in chirps:
        raise ValueError(f"missing CHIRPS data for {pid} (run pipeline/fetch_chirps.py)")
    return chirps[pid]


NOT_SCORED = line("Rotation cards are not scored here: the rotations and their published profit figures all come from the Mekong Delta.",
                  "Chưa chấm điểm các phương án luân canh ở đây: các phương án và số liệu lợi nhuận đã công bố đều lấy từ Đồng bằng sông Cửu Long.")


def province(pr, rotations, chirps, imerg):
    """One of the provinces (sites.PROVINCES): the climate of each former province's point (its own ERA5 weather and
    CHIRPS rain), averaged month by month; SoilGrids topsoil averaged over the
    points with soil. No salinity estimate (UNKNOWN: salt is shown per former province), no MODIS. Rotation cards only in SCORED_REGIONS."""
    ids = [f["id"] for f in pr["former"]]
    rain_ids = [i for i in ids if point_rain(chirps, i)]
    weather = {i: read_weather(i) for i in ids}
    clim = mean_climate([climate(weather[f["id"]], typical_year, chirps[f["id"]]) for f in pr["former"]])
    clim_e = mean_climate([climate(weather[f["id"]], in_elnino, chirps[f["id"]]) for f in pr["former"]])
    soil, soil_ids = mean_soil(ids)
    sal = dict(salinity.unknown(), note=line(
        f"No single salinity estimate for the whole province: salt is shown per former province, from its nearest KTTV station where one lies within {SALT_KM} km, or as a low-confidence estimate within {SALT_EST_KM} km.",
        f"Không có một ước tính độ mặn chung cho cả tỉnh: độ mặn được hiển thị theo từng tỉnh cũ, theo trạm KTTV gần nhất nếu có trạm trong phạm vi {SALT_KM} km, hoặc là ước tính có độ tin cậy thấp trong phạm vi {SALT_EST_KM} km."),
               reason=line("Salt: no estimate for the whole province; salt is shown per former province: pick a former province to see its salt.",
                           "Mặn: chưa có ước tính chung cho cả tỉnh; độ mặn được hiển thị theo từng tỉnh cũ: hãy chọn một tỉnh cũ để xem độ mặn."))
    scored = pr["region"] in SCORED_REGIONS
    cards = [card(r, clim, None, sal, soil=soil, site=pr["id"]) for r in rotations] if scored else []
    cards_e = [card(r, clim_e, None, sal, elnino=True, soil=soil, site=pr["id"]) for r in rotations] if scored else []
    out = {k: pr[k] for k in ("id", "name", "lat", "lon", "region")}
    out.update(region_name=REGIONS[pr["region"]], former=[{k: f[k] for k in ("id", "name", "lat", "lon")} for f in pr["former"]],
               areas=pr.get("areas", []), points={"weather": ids, "rain": rain_ids, "soil": soil_ids},
               climate=clim, soil=soil, salinity=sal, scored=scored, not_scored=None if scored else NOT_SCORED,
               cards=cards, summary=place_summary(clim, None, sal, scored),
               rain_check=dict(rain_check(chirps[pr["id"]], imerg[pr["id"]]) or {}, point=pr["id"]),
               elnino={"climate": clim_e, "salinity": sal, "cards": cards_e, "summary": place_summary(clim_e, None, sal, scored, elnino=True)})
    return out


def place(f, pr, rotations, chirps, imerg):
    """One province point on its own (a former province's capital, or the new province's own pin): the same engine as a
    Sóc Trăng pin with its own ERA5 weather, CHIRPS rain and SoilGrids topsoil, MODIS greenness where
    data/raw/ndvi_<id>.json exists (39 points for now) and the pixel looks like farmland (farmland()), and salinity from
    the nearest KTTV station within SALT_KM (kttv_salinity), else none (UNKNOWN). Cards only in SCORED_REGIONS."""
    weather = read_weather(f["id"])
    rain = point_rain(chirps, f["id"])
    clim, clim_e = climate(weather, typical_year, rain), climate(weather, in_elnino, rain)
    nd = None
    ndvi_file = RAW / f"ndvi_{f['id']}.json"
    if ndvi_file.exists():
        series = json.loads(ndvi_file.read_text(encoding="utf-8"))
        recent = {d: v for d, v in series.items() if RECENT[0] <= date.fromisoformat(d) <= RECENT[1]}
        nd = dict(zip(("monthly_min", "monthly_max"), ndvi.monthly_range(series, typical_year)),
                  monthly=ndvi.monthly_mean(series, typical_year), bare_months=ndvi.bare_months(recent),
                  crops_per_year=ndvi.crops_per_year(recent))
    if nd:
        nd["farmland"] = farmland(nd)
    use = nd if nd and nd["farmland"] else None  # a town or water pixel says nothing about the fields: not used
    soil = point_soil(f["id"])
    sal, sal_e = salinity.at(f)
    scored = pr["region"] in SCORED_REGIONS or f["id"] in SCORED_PLACES
    cards = [card(r, clim, use, sal, soil=soil, site=f["id"]) for r in rotations] if scored else []
    cards_e = [card(r, clim_e, use, sal_e, elnino=True, soil=soil, site=f["id"]) for r in rotations] if scored else []
    return dict({k: f[k] for k in ("id", "name", "lat", "lon")}, province=pr["id"], region=pr["region"],
                own=f["id"] == pr["id"], climate=clim, ndvi=nd, soil=soil, salinity=sal, scored=scored,
                not_scored=None if scored else NOT_SCORED, cards=cards, summary=place_summary(clim, use, sal, scored),
                rain_check=rain_check(rain, imerg[f["id"]]),
                elnino={"climate": clim_e, "salinity": sal_e, "cards": cards_e, "summary": place_summary(clim_e, use, sal_e, scored, elnino=True)})


def after_flood(rot, flood, site, salt):
    """The two-crop rice plan in a commune that floods (Ken, 23 Dec 2026): offered to every farmer there, and sown in December
    where the flood lasts into November. In high salt (salt = the commune's level) summer-autumn rice waits for May, or for
    June where Cà Mau's own calendar says so. A flood into December has no published calendar, so it stays as it is.
    Where this season's official notice names the commune ("official_*"), its months win over the flood maps (Ken, 23 Dec)."""
    if rot["id"] != "rice2" or not flood or 12 in flood:
        return rot
    if 11 in flood:
        key = next((k for k in rot if k.startswith("official_") and site in rot[k]["communes"]),
                   "after_flood_salt" if salt == "high" else "after_flood")
        rot = dict(rot, local={site: rot[key]})
    return dict(rot, kind="alt")


def commune_greenness(saved):
    """{pcode: (greenness, its El Niño chart)} from data/raw/commune_ndvi.json.gz (fetch_commune_ndvi.py): the pins' MODIS rules on the
    median series of the commune's rice pixels. The monthly chart is MODIS too (communes have no 30 m record). A series never
    greener than FARM_NDVI is no crop field and is left out."""
    out = {}
    for i, values in saved["communes"].items():
        series = {d: v / 1000 for d, v in zip(saved["dates"], values) if v is not None}
        if not series:
            continue
        chart = lambda keep: dict(zip(("monthly_min", "monthly_max"), ndvi.monthly_range(series, keep)), monthly=ndvi.monthly_mean(series, keep))
        recent = {d: v for d, v in series.items() if RECENT[0] <= date.fromisoformat(d) <= RECENT[1]}
        nd = dict(chart(typical_year), bare_months=ndvi.bare_months(recent), crops_per_year=ndvi.crops_per_year(recent), rice_land=True)
        if farmland(nd):
            out[i] = (nd, chart(in_elnino))
    return out


def commune_places(rotations):
    """{pcode: a record shaped like place()'s} for the new communes (docs/data/communes.json): grid-cell weather, CHIRPS rain,
    SoilGrids soil, salt from its station in commune_salt.json (Ken approved the list, 23 Dec 2026) or none. Satellite greenness of
    its rice land (commune_greenness; none where there is little rice). It does not scale the salt figure (Ken, 23 Dec: the app
    skips that calibration for communes). No IMERG rain check. Where no salt has been reported to reach (match_salt.FRESH_WHY), the water counts as fresh (level low,
    no salt months, "inland": Ken, 23 Dec) and no rotation that needs brackish water is offered.
    "flood_months": the months a quarter of its rice land is usually under water (None: the maps cannot judge, floods.py).
    build() writes each to COMMUNE_DIR."""
    outlines = json.loads((ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))
    communes, arcs = outlines["communes"], outlines["arcs"]
    cells = json.loads(gzip.decompress((RAW / "cell_weather.json.gz").read_bytes()))
    land = json.loads(gzip.decompress((RAW / "commune_land.json.gz").read_bytes()))
    region = {p["id"]: p["region"] for p in PROVINCES}
    province_name = {p["id"]: p["name"] for p in PROVINCES}
    picks = json.loads((HERE / "commune_salt.json").read_text(encoding="utf-8"))["communes"]
    shares = json.loads((RAW / "floods.json").read_text(encoding="utf-8"))["communes"]
    db = salinity.newspaper_db(salinity.DATA)
    fc = (salinity.DATA.get("forecast") or {}).get("stations", {})
    upriver = line("no salt of 4‰ or more has been reported this far up the river", "chưa ghi nhận mặn từ 4‰ trở lên vào xa đến đây trên sông")
    fresh_sal = dict(salinity.unknown(), level="low", inland=True,
                     note=line(f"No salinity station here. Counted as fresh water: {upriver['en']}. Salinity is never measured by satellite; check local salinity reports in a dry year.",
                               f"Ở đây không có trạm đo mặn. Được tính là nước ngọt: {upriver['vi']}. Độ mặn không đo bằng vệ tinh; năm hạn hãy xem bản tin độ mặn địa phương."),
                     reason=line(f"Salt: none reported ({upriver['en']}; no station here).", f"Mặn: chưa ghi nhận ({upriver['vi']}; ở đây không có trạm đo)."))
    saved = RAW / "commune_ndvi.json.gz"
    green = commune_greenness(json.loads(gzip.decompress(saved.read_bytes()))) if saved.exists() else {}
    out = {}
    for i, c in communes.items():
        nd, nd_e = green.get(i, (None, None))
        rain = dict(zip(land["months"], land["rain"][i]))
        clim, clim_e = cell_climate(cells, i, typical_year, rain), cell_climate(cells, i, in_elnino, rain)
        soil, (station, why) = land["soil"][i], picks[i]
        fresh = why.startswith(match_salt.FRESH_WHY)
        water = forecast = None
        if station:
            borrowed = match_salt.BORROWED in why
            sal, sal_e = salinity.kttv_salinity(db, c["lat"], c["lon"], station, borrowed=borrowed)
            river = db["stations"][station].get("river", "").split(" (")[0]
            water = {"station": station, "km": sal["km"], "en": f"{river} River", "vi": f"sông {river}", **({"borrowed": True} if borrowed else {})}
            forecast = {"station": station, "km": sal["km"], "ppt": fc[station]} if station in fc else None
        else:
            sal = sal_e = fresh_sal if fresh else salinity.unknown()
        flood = floods.flood_months(shares[i])
        here = [after_flood(r, flood, i, sal["level"]) for r in rotations if not (fresh and r.get("needs_brackish"))]
        cards = [card(r, clim, nd, sal, soil=soil, site=i) for r in here]
        cards_e = [card(r, clim_e, nd, sal_e, elnino=True, soil=soil, site=i) for r in here]
        out[i] = dict(id=i, name=line(c["name"], c["name"]), lat=c["lat"], lon=c["lon"], province=c["province"], region=region[c["province"]],
                      own=False, former=c["province"], former_name=province_name[c["province"]], water=water, salt_forecast=forecast,
                      flood_months=flood, outline=[ring_pts(arcs, r) for r in c["rings"]], climate=clim, ndvi=nd, soil=soil, salinity=sal, scored=True, not_scored=None, cards=cards,
                      summary=summary(clim, nd, sal), rain_check=None,
                      elnino={"climate": clim_e, **({"ndvi": nd_e} if nd_e else {}), "salinity": sal_e, "cards": cards_e, "summary": summary(clim_e, nd, sal_e, elnino=True)})
    return out


def salt_fresh(db=None):
    """The fresh bound's numbers for the Vietnam map's key (docs/app/saltmap.js); the cells it covers are decided in salt_cells.py: beyond km of every
    mouth less its slack, a point is past the longest 4‰ reach KTTV printed (limits.is_fresh). None while no bulletin carries a reach."""
    db = db or salinity.DATA
    reach = salinity.max_reach(db)
    if reach is None:
        return None
    ds = sorted(d for d, b in db["bulletins"].items() if b.get("limits"))
    return {"km": round(limits.FRESH_MARGIN * reach, 1), "reach": reach, "years": f"{ds[0][:4]}–{ds[-1][:4]}"}


def salt_wet():
    """The wet-season fresh rule's months, distance and source for the Vietnam map's key (docs/app/saltmap.js); the cells it covers are decided in
    salt_cells.py (limits.wet_fresh). None while no rule file exists."""
    rule = limits.wet_rule()
    if rule is None:
        return None
    return {k: rule[k] for k in ("months", "km", "source")}


SAMPLE_KM = 15  # a commune with no station of its own water shows the sample from a canal point this near (Ken, 23 Dec 2026)
PAST_KM = 10  # where nothing newer exists, an older map, notice or survey reading this near (Ken, 23 Dec 2026)
PAST_READINGS = (("salinity_namb_maps.json", "maps", "namb"), ("salinity_camau_notices.json", "notices", "camau"),
                 ("salinity_kg_survey_2020.json", "surveys", "kg"))


def past_readings():
    """{station: the highest reading of its newest year} over the Nam Bộ maps, Cà Mau notices and the Kiên Giang survey."""
    best = {}
    for file, key, by in PAST_READINGS:
        for m in json.loads((RAW / file).read_text(encoding="utf-8"))[key].values():
            for name, v in m["readings"].items():
                r = {"by": by, "from": m["period"][0], "to": m["period"][1], "ppt": v, "url": m["urls"][0]}
                if name not in best or (r["to"][:4], v) > (best[name]["to"][:4], best[name]["ppt"]):
                    best[name] = r
    return best


# The company's sluices hold canal water on the old Tiền Giang side: not for communes across the Tiền or Vàm Cỏ (other province
# codes). The two river-island communes (Tân Phú Đông, Tân Thới) read only a sluice on their island, which reads for no one else.
TG_PROVINCE, TG_ISLANDS = "VNM.019.", {"VNM.019.083", "VNM.019.088"}


def tg_reaches(commune, point):
    return "report" not in point or (commune.startswith(TG_PROVINCE) and (commune in TG_ISLANDS) == point.get("island", False))


def tiengiang_rounds(points):
    """The Tiền Giang company's daily canal readings as sampling rounds, for the points that name a row of its report ("report").
    A row prints the value at the sluice and 200 m from it: the higher one counts."""
    ids = {p["report"]: i for i, p in points.items() if "report" in p}
    days = json.loads((RAW / "tiengiang_water.json").read_text(encoding="utf-8"))["days"]
    return [{"by": "tg", "from": d, "to": d, "url": day["url"],
             "ppt": {ids[n]: max(x for x in v if x is not None) for n, v in day["canal"].items() if n in ids}} for d, day in days.items()]


def camau_rounds():
    """(rounds, points) of the Cà Mau Fisheries Sub-department's notices: one point per commune they name, at the commune's centre,
    holding the highest of its rivers and canals that day. A name not on the map is left out (fetch_camau.py warns of it)."""
    communes = json.loads((ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    ids = fetch_camau.commune_ids()
    rounds, points = [], {}
    for r in json.loads((RAW / "camau_water.json").read_text(encoding="utf-8"))["rounds"]:
        ppt = {}
        for key, v in r["ppt"].items():
            i, ward = fetch_camau.commune(key.split("|")[1], ids)
            if not i:
                continue
            c = communes[i]
            points["CM:" + i] = {"lat": c["lat"], "lon": c["lon"], "name": f"{'phường' if ward else 'xã'} {c['name']} (vị trí gần đúng)",
                                 "en": f"{c['name']} {'ward' if ward else 'commune'} (position approximate)"}
            ppt["CM:" + i] = max(v, ppt.get("CM:" + i, 0))
        rounds.append(dict(r, ppt=ppt))
    return rounds, points


def paper_readings(at, places):
    """{commune: the Vĩnh Long newspaper's highest reading of the newest year at the nearest of its points within PAST_KM}.
    Month and season figures carry no day and are left out. Names at one position (two names of a river mouth) are one point."""
    best, spot = {}, {}
    for r in csv.DictReader(salinity.NEWSPAPER_CSV.read_text(encoding="utf-8").splitlines()):
        name, day, v = r["station"], r["date"], float(r["permille"])
        if name not in places or len(day) != 10:
            continue
        key = spot.setdefault((places[name]["lat"], places[name]["lon"]), name)
        if key not in best or (day[:4], v) > (best[key]["to"][:4], best[key]["ppt"]):
            best[key] = {"by": "paper", "from": day, "to": day, "ppt": v, "url": r["source"]}
    out = {}
    for i, c in at.items():
        near = min(((-int(best[n]["to"][:4]), salinity.km_between(c["lat"], c["lon"], places[n]["lat"], places[n]["lon"]), n) for n in best
                    if salinity.km_between(c["lat"], c["lon"], places[n]["lat"], places[n]["lon"]) <= PAST_KM), default=None)
        if near:
            _, km, n = near
            out[i] = dict(best[n], en=places[n]["en"], vi=places[n]["name"], km=round(km, 1))
    return out


def salt_samples(sites, areas, rounds):
    """Each listed area's newest water sample at its canal point (salt_stations.json). by: who sampled, absent for Viện Kỹ thuật
    Biển; keep: show it as an older reading once it is too old to count as current."""
    out = {}
    for s in sites:
        a = areas.get(s["id"])
        r = a and max((r for r in rounds if a["point"] in r["ppt"]), key=lambda r: r["to"], default=None)
        if r:
            out[s["id"]] = {"en": a["en"], "vi": a["vi"], "km": round(salinity.km_between(s["lat"], s["lon"], a["lat"], a["lon"]), 1),
                            "from": r["from"], "to": r["to"], "ppt": r["ppt"][a["point"]],
                            "url": r.get("url") or f"https://marinemekong.com/forecast-bulletins/{r['bulletin']}/download",
                            **{k: v for k, v in (("by", r.get("by")), ("keep", a.get("keep"))) if v}}
    return out


def moved_to(sites, communes):
    """{old area id: the commune its pin sits in}: where a field saved on that area moves."""
    ringed = {i: [ring_pts(communes["arcs"], r) for r in c["rings"]] for i, c in communes["communes"].items()}
    return {s["id"]: next(i for i, rings in ringed.items() if inside(s["lon"], s["lat"], rings)) for s in sites}


def for_communes(now, communes, picks):
    """salt_now's water samples and province forecasts are listed per old area: the communes of a district matched to it get them too
    (commune_salt.json "why"), a sample with its distance to the commune. Every other commune gets the current sample of the nearest
    measured canal point within SAMPLE_KM; one with no station on its own water (none, or a borrowed one) gets an older sample too.
    A commune with no station and not fresh gets, where no current sample exists, the newest year's reading: that sample, or a map,
    notice, survey or single spot reading (salinity_spot_readings.json) within PAST_KM. "paper" holds the Vĩnh Long newspaper's dated reading for the communes near its points."""
    areas = {i: why.split(": ")[1].split(";")[0] for i, (_, why) in picks.items() if why.startswith("district already matched: ")}
    listed = json.loads((HERE / "salt_stations.json").read_text(encoding="utf-8"))
    point, points = listed["institute"], listed["points"]
    rounds = [r for f in ("institute_water.json", "siwrp_water.json") for r in json.loads((RAW / f).read_text(encoding="utf-8"))["rounds"]]
    rounds += tiengiang_rounds(points)
    cm_rounds, cm_points = camau_rounds()
    rounds, points = rounds + cm_rounds, {**points, **cm_points}
    newest = {p: max(r["to"] for r in rounds if p in r["ppt"]) for p in points if any(p in r["ppt"] for r in rounds)}
    lately = str(date.fromisoformat(max(newest.values())) - timedelta(days=30))  # the app counts older samples as not current
    for i, a in areas.items():
        if a in now["samples"] and newest.get("CM:" + i, "") < lately:  # a commune a Cà Mau notice names keeps its own current reading
            now["samples"][i] = dict(now["samples"][a], km=round(salinity.km_between(communes[i]["lat"], communes[i]["lon"], point[a]["lat"], point[a]["lon"]), 1),
                                     **({} if picks[i][0] else {"keep": True}))
    stations = json.loads((RAW / "kttv_stations.json").read_text(encoding="utf-8"))["stations"]
    marks = {}  # every dated older reading with a position and a name
    for n, r in past_readings().items():
        if stations.get(n, {}).get("from") not in salinity.WINDOW_FROM:
            continue
        name = n.split(" (")[0]
        en, vi = {"namb": (f"{name} measuring point", f"điểm đo {name}"), "camau": (f"shrimp-farming water point {name}", f"điểm lấy nước nuôi tôm {name}"),
                  "kg": ("a survey point", "một điểm khảo sát")}[r["by"]]
        marks[n] = dict(r, en=en, vi=vi, lat=stations[n]["lat"], lon=stations[n]["lon"])
    spots = {s["en"]: s for s in json.loads((RAW / "salinity_spot_readings.json").read_text(encoding="utf-8"))["points"]}
    marks |= spots  # these only fill a gap: any other reading, even an older one, comes first
    near, older = {}, {}
    for i, (station, why) in picks.items():
        if i in now["samples"]:
            continue
        own = station and match_salt.BORROWED not in why  # its river station speaks: only a current canal sample joins it
        at = communes[i]
        dist = lambda p: salinity.km_between(at["lat"], at["lon"], p["lat"], p["lon"])
        keep = not station and not why.startswith(match_salt.FRESH_WHY)
        stale = lambda p: newest[p] < lately
        canal = min(((stale(p), -int(newest[p][:4]) if stale(p) else 0, dist(points[p]), p) for p in newest
                     if dist(points[p]) <= SAMPLE_KM and tg_reaches(i, points[p]) and not (own and stale(p))), default=None)
        seen = min(((n in spots, -int(m["to"][:4]), dist(m), n) for n, m in marks.items() if dist(m) <= PAST_KM), default=None) if keep else None
        if seen and (not canal or (canal[0] and not seen[0] and seen[1:3] < canal[1:3])):
            *_, km, n = seen
            older[i] = dict({k: v for k, v in marks[n].items() if k not in ("lat", "lon")}, km=round(km, 1), keep=True)
        elif canal:
            p = canal[3]
            a = points[p]
            near[i] = {"point": p, "lat": a["lat"], "lon": a["lon"], "en": f"sampling point at {a['en']}", "vi": f"điểm lấy mẫu {a['name']}", "keep": keep}
    now["samples"].update(salt_samples([dict(communes[i], id=i) for i in near], near, rounds))
    now["samples"].update(older)
    # Cần Thơ's automatic stations speak for the communes Ken approved (salt_stations.json "cantho"), unless a station has been
    # silent for longer than the app calls a sample current, or another source read that commune more lately
    station_samples(now["samples"], communes, listed["cantho"], json.loads((RAW / "cantho_water.json").read_text(encoding="utf-8"))["rounds"], lately)
    now["paper"] = paper_readings(communes, listed["paper"])
    now["week"] = week_forecast(communes, picks)
    now["province"] = [dict(p, areas=p["areas"] + [i for i, a in areas.items() if a in p["areas"]]) for p in now["province"]]
    return now


def station_samples(samples, communes, stations, rounds, lately):
    """Put each station's newest reading on its communes, unless the station has been silent since before `lately`
    or another source read that commune more recently."""
    for code, s in stations.items():
        r = max((r for r in rounds if code in r["ppt"]), key=lambda r: r["to"], default=None)
        for i in s["communes"]:
            if r and r["to"] >= lately and i in communes and r["to"] >= samples.get(i, {}).get("to", ""):
                samples[i] = {"en": s["en"], "vi": s["vi"], "km": round(salinity.km_between(communes[i]["lat"], communes[i]["lon"], s["lat"], s["lon"]), 1),
                              "from": r["from"], "to": r["to"], "ppt": r["ppt"][code], "url": r["url"], "by": r["by"]}


def week_forecast(communes, picks):
    """The institute's weekly forecast (siwrr_forecast.json) for the communes with no station: the nearest point whose named commune is within
    SAMPLE_KM (km 0: the bulletin names this commune). The app sets their level from it, from its issue date to its last day, unless a current
    reading speaks."""
    f = json.loads((HERE / "siwrr_forecast.json").read_text(encoding="utf-8"))
    named = [(c, p) for p in f["points"] for c in p["communes"] if c in communes]
    areas = {}
    for i, (station, why) in picks.items():
        if station or why.startswith(match_salt.FRESH_WHY):
            continue
        at = communes[i]
        km, c, p = min(((salinity.km_between(at["lat"], at["lon"], communes[c]["lat"], communes[c]["lon"]), c, p) for c, p in named), key=lambda x: x[0], default=(None, None, None))
        if p and km <= SAMPLE_KM:
            areas[i] = {"en": p["en"], "vi": p["vi"], "at": communes[c]["name"]["vi"], "km": round(km, 1), "ppt": p["ppt"]}
    return dict({k: f[k] for k in ("issued", "from", "to", "url")}, areas=areas)


def salt_now(db, sites, province_items):
    """The salt card's small file (docs/data/salt_now.json): the newest KTTV bulletin's measured and forecast highest salinity
    at each area's station (salt_stations.json), the irrigation institute's newest water samples, and the hand-kept province forecasts."""
    fc = db.get("forecast")
    out = {"issued": None, "url": None, "measured": None, "forecast": None, "areas": {}, "province": province_items,
           "samples": salt_samples(sites, json.loads((HERE / "salt_stations.json").read_text(encoding="utf-8"))["institute"],
                                   json.loads((RAW / "institute_water.json").read_text(encoding="utf-8"))["rounds"])}
    if not fc:
        return out
    readings = db["bulletins"].get(fc["issued"], {}).get("readings", {})
    out.update(issued=fc["issued"], url=fc.get("url"), measured=fc.get("measured"), forecast={k: fc[k] for k in ("from", "to", "risk")})
    out["stations"] = {n: {"max": readings.get(n), "next": fc["stations"].get(n)} for n in sorted({*readings, *fc["stations"]})}
    for s in sites:
        m, f = db["areas"].get(s["id"]), salinity.forecast_at(s, db)
        st = m and db["stations"][m["station"]]  # the distance stands even when the bulletin has no forecast for the station
        out["areas"][s["id"]] = m and {**m, "km": round(salinity.km_between(s["lat"], s["lon"], st["lat"], st["lon"]), 1),
                                       "max": readings.get(m["station"]), "next": f and f["ppt"]}
    return out


# Ken, 22 Dec 2026: figures worked out from Open Development Vietnam's CC BY-SA salt readings are shared alike (LICENSE-CONTENT.md)
SHARE_ALIKE = "Figures calculated by this project in this file: CC BY-SA 4.0. Third-party data in it keeps its own terms: see LICENSE-CONTENT.md."


def write_dated(path, data):
    """Write data under today's "generated" date, but keep the old date when nothing else changed (no date-only diffs)."""
    data = json.loads(json.dumps({"generated": date.today().isoformat(), **data}))
    try:
        old = json.loads(path.read_text(encoding="utf-8"))
        if dict(old, generated=None) == dict(data, generated=None):
            data["generated"] = old["generated"]
    except (OSError, ValueError, KeyError):
        pass
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")  # minified: this is what travels to the phone; git diff shows one line, use json.load to read it


def write_builder(rot_file, sites, chirps):
    """docs/app/builder.js: the Plan Lab's model constants (BUILDER) and the latest-12-months rain and canal-water view (EXTRA),
    all from the pipeline, so the Plan Lab can never drift from sites.json."""
    rots = rot_file["rotations"]
    keys = sorted({f["key"] for f in PROFITS["figures"]} | {k for r in rots for k in r["profit"].values()} | set(KC_U))
    dur = {c["id"]: c.get("duration_days") for c in json.loads((HERE / "resources.json").read_text(encoding="utf-8"))["crops"]}
    view = lambda c, sal: {"rain": c["rain_mm"], "et0": c["et0_mm"], "hot": c["hot_days"], "salt": sal["months"],
                           "ppt": sal["station_ppt"], "max_ppt": sal["max_ppt"], "level": sal["level"]}
    b = {"_readme": "Written by pipeline/build.py (write_builder) from sites.json, profits.json, resources.json and rotations.json. Do not edit.",
         "const": {"KC": KC, "KC_U": KC_U, "SAT": SAT, "WL": WL, "PERC": PERC, "DAYS": DAYS, "TOL": TOL, "HEAT_REF": HEAT_REF,
                   "BRACKISH_SOIL": BRACKISH_SOIL, "SOIL_W": SOIL_W, "SOIL_DRY_MONTHS": SOIL_DRY_MONTHS, "WS_W": WS_W,
                   "SALT_FULL": SALT_FULL, "OVERRIDE_SEVERITY": OVERRIDE_SEVERITY},
         "base": BASE, "base_profit": BASE_ROT["profit"],
         "median": {k: median_profit(k) for k in keys}, "low": {k: low_profit(k) for k in keys}, "high": {k: high_profit(k) for k in keys}, "figures_n": {k: len(used_figures(k)) for k in keys},
         "loss": [{k: l[k] for k in ("key", "view", "share", "applies", "estimate")} for l in PROFITS["loss"]], "rot_profit": {r["id"]: {"months": r["months"], "profit": r["profit"]} for r in rots},
         "tolerant_ids": [r["id"] for r in rots if r.get("rice_class") == "tolerant"],
         "cover_ids": [r["id"] for r in rots if r.get("cover_optional")], "upland_crops": list(KC_U), "legume": list(LEGUME_UPLAND),
         "rice_months": RICE_MONTHS, "min_months": MIN_MONTHS,
         "duration_days": {"rice": dur.get("rice"), "rice_st": dur.get("rice_st"), **{k: dur.get(k) for k in (*KC_U, "shrimp")}},
         "crop_words": {k: {"en": en, "vi": vi} for k, (en, vi) in CROP_WORDS.items()}, "rubric": rot_file["_rubric"],
         "sites": {s["id"]: {"typical": view(s["climate"], s["salinity"]), "elnino": view(s["elnino"]["climate"], s["elnino"]["salinity"])}
                   for s in sites}}
    water, latest = {}, {}
    for s in sites:
        base = sum(water_need(BASE, s["climate"]))
        w = {}
        for r in rots:
            for u, kc in ([(u, KC_U[u]) for u in r["upland_crops"]] if r["id"] == "rice_upland" else [(None, r.get("kc_u"))]):
                need = sum(water_need(with_local_calendar(r, s["id"])["months"], s["climate"], kc))
                w[f"{r['id']}:{u}" if u else r["id"]] = [round(need), round(1 - need / base, 3) if base else 0]
        water[s["id"]] = w
        last = sorted(chirps[s["id"]])[-12:]
        latest[s["id"]] = {"from": last[0], "to": last[-1], "rain": [round(chirps[s["id"]][k]) for k in sorted(last, key=lambda k: int(k[5:]))]}
    text = ("/* builder.js: the Plan Lab's model constants (BUILDER) and the latest-12-months rain and canal-water view (EXTRA).\n"
            "   Written by pipeline/build.py (write_builder): do not edit. Everything else is read live from docs/data/sites.json.\n"
            f"   {SHARE_ALIKE} */\n"
            f"const BUILDER = {json.dumps(b, ensure_ascii=False, separators=(',', ':'))};\n"
            f"const EXTRA = {json.dumps({'latest': latest, 'water': water}, ensure_ascii=False, separators=(',', ':'))};\n")
    BUILDER_OUT.write_text(text, encoding="utf-8")


PRICE_FROM, PRICE_TO = "2020-01", "2026-12"  # the median covers the months of this span that the series has (team choice)


def rice_price(raw):
    """data/raw/rice_price.json (fetch_prices.py) -> latest month, its value, the 2020-26 median and the % difference."""
    ms = raw["months"]
    inside = [m["vnd_kg"] for m in ms if PRICE_FROM <= m["month"] <= PRICE_TO]
    med, last = statistics.median(inside), ms[-1]
    return {"month": last["month"], "vnd_kg": last["vnd_kg"], "median": med, "pct": round((last["vnd_kg"] / med - 1) * 100, 1), "n": len(inside),
            "from": PRICE_FROM, "to": PRICE_TO, "market": raw["market"], "source": raw["source"], "source_url": raw["source_url"], "uuid": raw["uuid"]}


def build():
    rot_file = json.loads((HERE / "rotations.json").read_text(encoding="utf-8"))
    rotations = rot_file["rotations"]
    SOURCES.clear()
    area = {"chart_src": cite(ERA5_SRC, CHIRPS_SRC, FAO_SRCS, salinity.SOURCES, HLS_VI_SRC),
            "rice_chart_src": cite(ERA5_SRC, CHIRPS_SRC, FAO_SRCS, salinity.SOURCES, MODIS_SRC, floods.SRC),  # a commune's chart is MODIS
            "salt_src": cite(salinity.SOURCES),
            "soil_src": cite(SOIL_SRC),
            "hlsvi": {"from": HLS_VI_FIRST, "to": PERIOD[1].year, "elnino": sum(y >= HLS_VI_FIRST for y in ELNINO)}}
    pest_rule = {"rice_points": PESTS["rice"]["points"], "break_weight": PESTS["break_weight"], "shrimp_floor": PESTS["shrimp"]["floor"],
                 "hot_c": PESTS["shrimp"]["hot_c"], "upland_pressure": 1}
    outlook_src, area["elnino_src"] = cite(OUTLOOK["source"]), cite(RONI_SRC)  # area-wide first: numbers climb down the page
    chirps = json.loads((RAW / "chirps.json").read_text(encoding="utf-8"))
    imerg = json.loads((RAW / "gpm.json").read_text(encoding="utf-8"))  # cross-check only, never mixed into the rain series
    sites = []
    seasonal = json.loads((RAW / "seasonal.json").read_text(encoding="utf-8")) if (RAW / "seasonal.json").exists() else None
    price = rice_price(json.loads((RAW / "rice_price.json").read_text(encoding="utf-8"))) if (RAW / "rice_price.json").exists() else None
    fx = json.loads((RAW / "fx.json").read_text(encoding="utf-8")) if (RAW / "fx.json").exists() else None
    for s in SITES:
        rain = point_rain(chirps, s["id"])
        weather = read_weather(s["id"])
        clim, clim_e = climate(weather, typical_year, rain), climate(weather, in_elnino, rain)
        ndvi_file = RAW / f"ndvi_{s['id']}.json"
        nd = nd_e = None
        if ndvi_file.exists():
            series = json.loads(ndvi_file.read_text(encoding="utf-8"))
            # crops per year and bare months describe today's calendar (RECENT, MODIS); the chart is HLS-VI (30 m) only, never spliced with MODIS,
            # and follows the typical / El Niño toggle over PERIOD
            hv_file = RAW / f"hlsvi_{s['id']}.json"
            hv_all = json.loads(hv_file.read_text(encoding="utf-8"))["dates"]
            hv = {d: r["ndvi"] for d, r in hv_all.items()}
            chart = lambda keep: hlsvi_chart(hv, keep)
            recent = {d: v for d, v in series.items() if RECENT[0] <= date.fromisoformat(d) <= RECENT[1]}
            bare = ndvi.bare_months(recent)
            nd = dict(chart(typical_year), bare_months=bare, crops_per_year=ndvi.crops_per_year(recent),
                      bare_kind={str(m): k for m, k in bare_kind(hv_all, bare).items()})  # JSON keys: month numbers as strings
            nd_e = chart(in_elnino)
            hls_result = hls_check(hv, bare)
            # a month bare in HLS-VI but not MODIS also counts for the field-calendar rule
            nd = dict(nd, hls_bare_months=[m for m in hls_result["bare_months"] if m not in bare])
        else:
            hls_result = None
        if hls_result and not hls_result["rice_like"]:
            print(f"WARNING: {s['id']} does not look like rice at 30 m (HLS peak {hls_result['peak']}, low {hls_result['low']}); try appeears.py find-hls {s['id']}")
        soil_file = RAW / f"soil_{s['id']}.json"
        soil = topsoil(json.loads(soil_file.read_text(encoding="utf-8"))) if soil_file.exists() else None
        sal, sal_e = salinity.at(s)
        cards = [card(r, clim, nd, sal, soil=soil, site=s['id']) for r in rotations]
        cards_e = [card(r, clim_e, nd, sal_e, elnino=True, soil=soil, site=s['id']) for r in rotations]
        sites.append(dict(s, former_name=FORMER_NAME[s["former"]], salt_forecast=salinity.forecast_at(s), outlook3=(seasonal or {}).get("points", {}).get(s["id"]), climate=clim, ndvi=nd, salinity=sal, soil=soil, cards=cards, summary=summary(clim, nd, sal),
                          seed_check=seed_check(clim, sal),
                          rain_check=rain_check(rain, imerg[s["id"]]) if s["id"] in imerg else None,
                          hls_check=hls_result,
                          elnino={"climate": clim_e, "ndvi": nd_e, "salinity": sal_e, "cards": cards_e,
                                  "summary": summary(clim_e, nd, sal_e, elnino=True), "seed_check": seed_check(clim_e, sal_e)}))
    communes = commune_places(rotations)  # before sites.json is written: their sources join its numbered list
    soil_help = [dict({k: v for k, v in h.items() if k != "sources"}, src=cite(h["sources"])) for h in rot_file["soil_help"]]
    resources = {k: dict({a: b for a, b in r.items() if a != "sources"}, src=cite(r["sources"])) for k, r in RESOURCES.items()}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    outlines = json.loads((ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))
    write_dated(OUT, {"license": SHARE_ALIKE, "moved": moved_to(SITES, outlines), "fx": {k: fx[k] for k in ("usd_vnd", "date", "source")} if fx else None,  # Money (docs/app/money.js): English shows dollars at this dated rate, dong without it
                      "rice_price": price,  # Ahead.price (docs/app/ahead.js) shows it beside the profit figures, which it does not move
                      "seasonal": {k: seasonal[k] for k in ("issued", "model", "cells", "communes")} if seasonal else None,  # 3-month rain outlook (fetch_seasonal.py): a pin's is in its site's outlook3, a commune's is cells[communes[id]] (load.js)
                      "bounds": area_bounds(salinity.DATA["area"]), "soil_help": soil_help,
                      "salt_forecast": {k: v for k, v in (salinity.DATA["forecast"] or {}).items() if k != "stations"} or None,  # per-point values are in each site's salt_forecast
                      "advice": json.loads((ROOT / "pipeline" / "season_advice.json").read_text(encoding="utf-8")),  # hand-kept dated advice; each item hides itself after its own `until` (Ahead.advice)
                      "planting": json.loads((ROOT / "pipeline" / "planting_windows.json").read_text(encoding="utf-8")),  # hand-kept official windows; Ahead.planting hides them after finish_by
                      "outlook": dict({k: OUTLOOK[k] for k in ("elnino", "pct", "text")}, src=outlook_src), "resources": resources, "pest_rule": pest_rule,
                      **area, "sources": [v for _, v in sorted(SOURCES.values(), key=lambda x: x[0])], "sites": sites})
    print("wrote", OUT, len(sites), "sites")
    COMMUNE_DIR.mkdir(exist_ok=True)
    for old in COMMUNE_DIR.glob("*.json"):
        if old.stem not in communes:
            old.unlink()
    for i, record in communes.items():
        write_dated(COMMUNE_DIR / f"{i}.json", {"license": SHARE_ALIKE, "place": record})
    print("wrote", COMMUNE_DIR, len(communes), "communes")
    write_builder(rot_file, sites, chirps)
    # The provinces go to their own file with its own numbered source list, so the file every phone downloads stays small
    SOURCES.clear()
    head = {"chart_src": cite(ERA5_SRC, CHIRPS_SRC, FAO_SRCS), "rain_check_src": cite(GPM_SRC), "soil_src": cite(SOIL_SRC), "region_src": cite(REGION_SRC),
            "elnino_src": cite(RONI_SRC), "ndvi_src": cite(MODIS_SRC), "outline_src": cite(OUTLINE_SRC)}
    provinces = [province(pr, rotations, chirps, imerg) for pr in PROVINCES]
    places = [place(f, pr, rotations, chirps, imerg) for pr in PROVINCES for f in pr["former"]]
    # the Sóc Trăng areas, drawn inside the Vietnam map like the main map: salt peak at the nearest station (estimate from
    # public reports, never satellite) and MODIS crops a year; the full planner lives in sites.json
    head["salt_src"] = cite(salinity.SOURCES)
    pins = [dict({k: s[k] for k in ("id", "name", "lat", "lon")},
                 salt={"level": s["salinity"]["level"], "months": s["salinity"]["months"], "max_ppt": s["salinity"]["max_ppt"],
                       "elnino_max_ppt": s["elnino"]["salinity"]["max_ppt"], "estimate": True},
                 crops=s["ndvi"]["crops_per_year"] if s["ndvi"] else None) for s in sites]
    write_dated(PROV_OUT, {"license": SHARE_ALIKE, "regions": REGIONS, **head,
                           "sources": [v for _, v in sorted(SOURCES.values(), key=lambda x: x[0])], "provinces": provinces,
                           "places": places, "pins": pins, "stations": salinity.stations(), "salt_km": salinity.SALT_KM, "salt_est_km": salinity.SALT_EST_KM, "salt_fresh": salt_fresh(), "salt_wet": salt_wet()})
    print("wrote", PROV_OUT, len(provinces), "provinces,", len(places), "province points")
    now = salt_now(salinity.DATA, sites, json.loads((HERE / "province_forecast.json").read_text(encoding="utf-8")))
    write_dated(NOW_OUT, for_communes(now, communes, json.loads((HERE / "commune_salt.json").read_text(encoding="utf-8"))["communes"]))
    print("wrote", NOW_OUT)
    fill = salt_model.export(salt_model.model(salinity.DATA))
    write_dated(MODEL_OUT, {"license": SHARE_ALIKE, **fill})
    print("wrote", MODEL_OUT)
    write_dated(CELLS_OUT, {"license": SHARE_ALIKE, **salt_cells.export(salt_cells.make(salinity.DATA, area_bounds(salinity.DATA["area"]), fill))})
    print("wrote", CELLS_OUT)


if __name__ == "__main__":
    import sys
    # Windows uses cp1252 when output is redirected; Vietnamese text would crash print().
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    build()
