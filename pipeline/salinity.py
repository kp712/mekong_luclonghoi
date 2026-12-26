"""Salinity of any point the app shows, from station reports (never satellite). The rules are in SOURCES.md;
build.py only calls the interface:

    at(point, db=DATA) -> (typical, El Niño): the 5 area pins use salinity.json and the Sóc Trăng paper table; any other
        point its nearest KTTV station inside the app's area within SALT_KM, else a level-UNKNOWN dict that says why.
    stations(db=DATA) -> the KTTV stations for the salt map, with each view's level, peak and months.
    unknown() -> the placeholder of a place with no estimate (the province averages).

db bundles every input (load()); tests pass small fixtures instead of the real files.
"""
import csv
import json
import math
import pathlib
from collections import defaultdict
from datetime import date

import make_outlines
from text import km_text, line, vi_num

RAW = pathlib.Path(__file__).resolve().parent.parent / "data" / "raw"
SALT_HIGH, SALT_MED = 15, 4  # ‰ cut-offs of the salinity level rule (see salinity.json _readme)
# Salinity has its own window: dry seasons by the year they end, 1999 to the newest one that is over (SALT_SEASONS below): the Sóc Trăng table starts in 1999, two open series (Mendeley, GFZ) give 1999-2016 for 3 KTTV stations, one paper's charts (digitised) give 1999-2018 for 4 more, and the KTTV bulletins (2024-2026) end it.
# A season is over once roni.txt has its Apr-Jun row, which NOAA publishes in early July: until then its peaks may be still to come.
SALT_SEASONS = (1999, max(int(r.split()[1]) for r in (RAW / "roni.txt").read_text(encoding="utf-8").splitlines() if r.startswith("AMJ")))
SALT_KM = 25  # a province point takes its nearest KTTV station's salinity only this close (km, team rule); else no estimate
SALT_EST_KM = 50  # from SALT_KM to here a point takes its nearest station's salinity as a Low-confidence estimate (far_km), 6 Dec 2026 (Ken)
# kttv_stations.json "from" of stations with short windows, not seasons. odv_only: Đồng Tâm and Xẻo Rô have only the 2021-22 file (January-March);
# serving a place from Đồng Tâm's one season would take Vĩnh Long's estimate away.
WINDOW_FROM = ("namb_map", "camau_notice", "kg_survey", "odv_only")
UNKNOWN = "unknown"  # salinity level of a place with no salinity estimate (the province averages): salt is not assessed there# The 24 full Dec-Nov seasons where NASA POWER, NASA GPM and NASA MODIS all have data; data/raw holds longer records.
SALT_ELNINO = {int(r[1]) for r in (ln.split() for ln in (RAW / "roni.txt").read_text(encoding="utf-8").splitlines())
               if r[:1] == ["DJF"] and float(r[2]) >= 0.5}


def salt_elnino(y):
    """True if the dry season ending in year y is an El Niño one: NOAA's Dec-Feb RONI of year y is 0.5 or more (any year in roni.txt)."""
    return y in SALT_ELNINO


def open_series():
    """Older seasons of KTTV stations from open sources: the Mendeley and GFZ series, and the six stations read off a paper's
    charts (salinity_digitised.json). A station is in one file only."""
    a = json.loads((RAW / "salinity_open_series.json").read_text(encoding="utf-8"))["stations"]
    b = json.loads((RAW / "salinity_digitised.json").read_text(encoding="utf-8"))["stations"]
    assert not set(a) & set(b), set(a) & set(b)
    return {**a, **b}


ODV_URL = "https://data.vietnam.opendevelopmentmekong.net/dataset/saline-intrusion-in-the-southern-region-vietnam"
ODV_ENDS = ("01-10", "01-20", "01-31", "02-10", "02-20", "02-28", "03-10", "03-20", "03-31")  # last day of each of the file's 10-day columns


def odv_bulletins(stations):
    """Open Development Vietnam's station maxima of 1 Jan-31 Mar 2021 and 2022 (CC BY-SA: its file is kept unchanged, on its own),
    shaped like bulletins: {period's last day: {url, readings}}. A blank year cell is in the 2021 block. A station with no position
    on file is left out."""
    rows = csv.reader((RAW / "odv_saline_intrusion_2021_2022.csv").read_text(encoding="utf-8-sig").splitlines())
    out = {}
    for r in list(rows)[1:]:
        name = r[0].strip().replace("Cầu Nổi", "Cầu Nối")  # the file's spelling
        for end, v in zip(ODV_ENDS, r[4:13]):
            if name in stations and v.strip() not in ("", "-"):
                out.setdefault(f"{r[13].strip() or 2021}-{end}", {"url": ODV_URL, "readings": {}})["readings"][name] = float(v)
    return out


# Sluices with readings only from the Vĩnh Long newspaper (research/data), read by the communes matched to them and by no one else.
# Position from OpenStreetMap "Cống Nàng Âm".
NEWSPAPER = {"Nàng Âm": {"river": "Cổ Chiên", "lat": 10.0842, "lon": 106.2228}}
NEWSPAPER_CSV = pathlib.Path(__file__).resolve().parent.parent / "research" / "data" / "vinhlong-newspaper-salinity.csv"
NEWSPAPER_SOURCES = [{"title": "Báo Vĩnh Long (Vĩnh Long newspaper): Nàng Âm sluice salinity readings, 2020–2025, as the newspaper reported them",
                      "url": "https://github.com/kp712/mekong_luclonghoi/blob/main/research/data/vinhlong-newspaper-salinity.csv", "verified": True}]


def newspaper_db(db):
    """db with the NEWSPAPER stations and their readings added (highest per date; a month-only figure sits on the 15th)."""
    bulletins = {d: {**b, "readings": dict(b["readings"])} for d, b in db["bulletins"].items()}
    for r in csv.DictReader(NEWSPAPER_CSV.read_text(encoding="utf-8").splitlines()):
        if r["station"] in NEWSPAPER:
            d = r["date"] if len(r["date"]) == 10 else r["date"] + "-15"
            got = bulletins.setdefault(d, {"url": r["source"], "readings": {}})["readings"]
            got[r["station"]] = max(float(r["permille"]), got.get(r["station"], 0))
    return {**db, "bulletins": bulletins, "stations": {**db["stations"], **NEWSPAPER}}


def sources_of(sal):
    """The sources to cite for a place's salinity record."""
    return NEWSPAPER_SOURCES if sal.get("station") in NEWSPAPER else SOURCES


def load():
    """Every input, read once: KTTV bulletins and station positions, the Sóc Trăng paper table, salinity.json (the pins),
    the names linking the table to the bulletins, and the app's area (province outlines from make_outlines.py)."""
    text = make_outlines.OUT.read_text(encoding="utf-8")
    g = json.loads(text[text.index("{"):text.rindex("}") + 1])
    kttv = json.loads((RAW / "salinity_kttv_vietnam.json").read_text(encoding="utf-8"))
    namb = json.loads((RAW / "salinity_namb_maps.json").read_text(encoding="utf-8"))["maps"]  # KTTV Nam Bộ max-salinity maps, typed by hand
    namb |= json.loads((RAW / "salinity_camau_notices.json").read_text(encoding="utf-8"))["notices"]  # Cà Mau shrimp-water notices, May-Aug 2026
    namb |= json.loads((RAW / "salinity_kg_survey_2020.json").read_text(encoding="utf-8"))["surveys"]  # Kiên Giang survey, Mar and Sep 2020 (read off a map)
    siwrr = defaultdict(lambda: defaultdict(lambda: defaultdict(list)))  # June anchors for pipeline/salt_model.py: {month (0-based): {station: {year: [‰]}}}
    for a in json.loads((RAW / "salinity_siwrr_weekly.json").read_text(encoding="utf-8"))["anchors"]:
        siwrr[int(a["date"][5:7]) - 1][a["station"]][a["date"][:4]].append(a["ppt"])
    st_ = json.loads((RAW / "kttv_stations.json").read_text(encoding="utf-8"))["stations"]
    bulletins = {**odv_bulletins(st_), **kttv["bulletins"]}
    for d, m in namb.items():  # a map's last day can be a bulletin's day: add the map-only stations to that bulletin
        b = bulletins.get(d) or {"url": m["urls"][0], "readings": {}}
        bulletins[d] = {**b, "readings": {**b["readings"], **m["readings"]}}
    return {"bulletins": bulletins, "forecast": kttv.get("forecast"),
            "stations": st_,
            "siwrr": {m: [(st_[n]["lat"], st_[n]["lon"], round(sum(max(v) for v in yrs.values()) / len(yrs), 1)) for n, yrs in sts.items()]
                      for m, sts in siwrr.items()},
            "open": open_series(),
            "table": json.loads((RAW / "salinity_stations.json").read_text(encoding="utf-8"))["stations"],
            "areas": json.loads((pathlib.Path(__file__).resolve().parent / "salt_stations.json").read_text(encoding="utf-8"))["areas"],
            "pins": json.loads((pathlib.Path(__file__).resolve().parent / "salinity.json").read_text(encoding="utf-8")),
            # the Sóc Trăng table (salinity_stations.json ids) and the KTTV bulletins name the same 5 stations differently
            "links": {"tran_de": "Trần Đề", "long_phu": "Long Phú", "dai_ngai": "Đại Ngãi", "thanh_phu": "Thạnh Phú", "soc_trang": "Sóc Trăng"},
            "area": [make_outlines.ring_pts(g["arcs"], r) for rs in g["province"].values() for r in rs]}


DATA = load()
SOURCES = DATA["pins"]["sources"]


def at(point, db=DATA):
    """(typical, El Niño) salinity of a point {id, lat, lon}: always a pair, an estimate or UNKNOWN with the reason."""
    pin = db["pins"]["sites"].get(point["id"])
    if pin:
        return site_salinity(db, pin)
    return kttv_salinity(db, point["lat"], point["lon"]) or (no_estimate(db, point["lat"], point["lon"]),) * 2


def forecast_at(point, db=DATA):
    """The newest KTTV 10-day forecast at a point {id?, lat, lon}: {station, km, ppt}. An area in salt_stations.json reads the
    station matched to its water (or none); any other point its nearest station within SALT_KM. None when there is no forecast
    on file or no value for that station."""
    fc = db.get("forecast")
    if not fc:
        return None
    if point.get("id") in db["areas"]:
        m = db["areas"][point["id"]]
        if not m:
            return None
        name = m["station"]
        km = km_between(point["lat"], point["lon"], db["stations"][name]["lat"], db["stations"][name]["lon"])
    else:
        name, km = nearest_station(db, point["lat"], point["lon"])
        if km > SALT_KM:
            return None
    if name not in fc["stations"]:
        return None
    return {"station": name, "km": round(km, 1), "ppt": fc["stations"][name]}


def max_reach(db=DATA):
    """The longest 4‰ reach (km from a river mouth) printed in any stored KTTV bulletin, or None if none carries one."""
    his = [x["hi"] for b in db["bulletins"].values() for x in b.get("limits", [])]
    return max(his) if his else None


def stations(db=DATA):
    return kttv_stations(db)


def unknown():
    return unknown_salinity()


def in_salt_seasons(y):
    return SALT_SEASONS[0] <= int(y) <= SALT_SEASONS[1]


def table_rows(db, sid):
    """{season: [peak ‰, month]} of a Sóc Trăng table station: the paper's yearly peaks, plus any lower_bound season (a measured
    reading entered as 'at least', so it can only understate that season)."""
    st = db["table"][sid]
    return {**st["yearly_max"], **{y: [v["ppt"], v["month"]] for y, v in st.get("lower_bound", {}).items()}}


def full_last_year(db, sid):
    """The last season of a table station with a published peak (lower_bound seasons are single readings, not peaks: the
    confidence rule 'no reading after 2022' still applies to a station whose newer seasons are only lower bounds)."""
    return max(int(y) for y in db["table"][sid]["yearly_max"])


def station_salt(db, sid, elnino):
    """A station's highest salinity of each dry season (‰, table_rows), averaged over the SALT_SEASONS
    that are El Niño (elnino=True, salt_elnino) or not: (average, first year, last year, number of seasons). Dry season of year y ends in y."""
    rows = table_rows(db, sid)
    ys = {int(y): v[0] for y, v in rows.items() if in_salt_seasons(y) and salt_elnino(int(y)) == elnino}
    return round(sum(ys.values()) / len(ys), 1), min(ys), max(ys), len(ys)


def peak_months(db, sid):
    """Months when the station had its highest reading in at least 2 of the SALT_SEASONS dry seasons."""
    ms = [v[1] for y, v in table_rows(db, sid).items() if in_salt_seasons(y)]
    return {m for m in ms if ms.count(m) >= 2}


def kttv_seasons(db, name):
    """{dry season (end year): (highest reading ‰, its month, partial)} of one station in the KTTV bulletins. A reading is the
    highest of the 10 days before the issue date; its month is the issue date's. partial: no reading in February or none in March."""
    got = defaultdict(list)
    for d, b in sorted(db["bulletins"].items()):
        if name in b["readings"]:
            day = date.fromisoformat(d)
            got[day.year + (day.month == 12)].append((b["readings"][name], day.month))
    return {y: (*max(rs, key=lambda r: r[0]), not {2, 3} <= {m for _, m in rs}) for y, rs in got.items()}


def station_record(db, name):
    """{dry season: (max_ppt, month, partial)} of a KTTV station: the Sóc Trăng table's rows first (whole seasons, partial
    False), then the bulletin seasons the table lacks, then the open series' seasons (db["open"], 1999-2018) neither has. At a
    table station a partial bulletin season is left out: its peak may be missing, and it would pull a whole-season record down.
    An open season with no month (Mendeley) has month None: it counts toward the level, never toward salt months."""
    sid = next((k for k, v in db["links"].items() if v == name), None)
    rows = db["table"][sid]["yearly_max"] if sid else {}
    table = {int(y): (v[0], v[1], False) for y, v in rows.items()}
    opened = {int(y): (v["ppt"], v["month"], v.get("partial", False)) for y, v in db.get("open", {}).get(name, {}).items()}
    return {**opened, **{y: r for y, r in kttv_seasons(db, name).items() if not (sid and r[2])}, **table}


def km_between(lat1, lon1, lat2, lon2):
    """Great-circle distance in km (haversine, Earth radius 6371 km), as kmBetween in docs/app/saltmap.js."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def salt_months(db, name, seasons=None, need=2):
    """Months that reached SALT_MED (4‰) at the station in at least `need` dry seasons (of `seasons` if given, else of
    SALT_SEASONS): its KTTV bulletin readings, at a Sóc Trăng table station also each table row's peak, at its month, and each open-series
    season that has a month (GFZ Sơn Đốc)."""
    seen = defaultdict(set)
    want = lambda y: y in seasons if seasons else in_salt_seasons(y)
    for d, b in db["bulletins"].items():
        day = date.fromisoformat(d)
        y = day.year + (day.month == 12)
        if b["readings"].get(name, 0) >= SALT_MED and want(y):
            seen[day.month].add(y)
    for y, v in db.get("open", {}).get(name, {}).items():  # open series: only a season with a month, and not one the bulletins cover
        if v["month"] and v["ppt"] >= SALT_MED and want(int(y)) and int(y) not in kttv_seasons(db, name):
            seen[v["month"]].add(int(y))
    sid = next((k for k, v in db["links"].items() if v == name), None)
    for y, (ppt, m) in (db["table"][sid]["yearly_max"].items() if sid else ()):
        if ppt >= SALT_MED and want(int(y)):
            seen[m].add(int(y))
    return sorted(m for m, ys in seen.items() if len(ys) >= need)


def view_months(db, name, view, level):
    """(months, rule) of one view: see station_view."""
    ms = salt_months(db, name)
    if ms:
        return ms, "two"
    q = salt_months(db, name, set(view), 1) if level != "low" else []
    return (list(range(min(q), max(q) + 1)), "any") if q else ([], "none")


def station_view(db, name, view):
    """One view (typical or El Niño seasons, {season: (max_ppt, month, partial)}) of a station: (max_ppt, level, months,
    rule). max_ppt: the average of the seasons' peaks. months: salt_months (rule "two"); if none while the level is medium or
    high (ruling R3), the range from the first to the last month that reached 4‰ in any season of this view (rule "any");
    else none (rule "none"). Open Development's 2021-22 file stops on 31 March, so it may add months but never drop one the
    other readings give without it (at Tân An its March readings would otherwise replace the range to May)."""
    ppt = round(sum(r[0] for r in view.values()) / len(view), 1)
    ms, rule = view_months(db, name, view, salt_level(ppt))
    without = {**db, "bulletins": {d: b for d, b in db["bulletins"].items() if b.get("url") != ODV_URL}}
    old, old_rule = view_months(without, name, view, salt_level(ppt))
    if set(old) - set(ms):
        ms, rule = sorted(set(old) | set(ms)), old_rule
    return ppt, salt_level(ppt), ms, rule


def station_monthly(db, name, view):
    """12 monthly ‰ of a station for one view (its seasons, as station_views gives): each month's highest 10-day reading in
    the bulletins, averaged over the view's seasons that have one; None where no bulletin has a reading that month."""
    got = defaultdict(lambda: defaultdict(list))
    for d, b in db["bulletins"].items():
        day = date.fromisoformat(d)
        if name in b["readings"] and day.year + (day.month == 12) in view:
            got[day.month][day.year + (day.month == 12)].append(b["readings"][name])
    return [round(sum(max(v) for v in got[m].values()) / len(got[m]), 1) if got[m] else None for m in range(1, 13)]


def station_views(db, name):
    """(typical, El Niño) seasons of a station within SALT_SEASONS, as station_record's rows."""
    rec = {y: r for y, r in station_record(db, name).items() if in_salt_seasons(y)}
    return tuple({y: r for y, r in rec.items() if salt_elnino(y) == e} for e in (False, True))


def bulletin_stations(db):
    """Names of the KTTV bulletin stations inside the app's area (sorted)."""
    rings = db["area"]
    return sorted(n for n in {n for b in db["bulletins"].values() for n in b["readings"]}
                  if n not in db["stations"] or make_outlines.inside(db["stations"][n]["lon"], db["stations"][n]["lat"], rings))


def kttv_stations(db):
    """The KTTV stations for the salt map (docs/app/saltmap.js blends between them): name, position, and for each view with at
    least one season in SALT_SEASONS its level, max_ppt and months (station_view, the same rules as the province points)."""
    names = bulletin_stations(db)
    out = []
    for n in names:
        s = {"name": n, "lat": db["stations"][n]["lat"], "lon": db["stations"][n]["lon"]}
        if db["stations"][n].get("from") in WINDOW_FROM:
            s["window"] = True  # map or notice windows of 3-14 days: the map shows only the months they cover (docs/app/saltmap.js)
        for key, view in zip(("typical", "elnino"), station_views(db, n)):
            if view:
                ppt, level, ms, _ = station_view(db, n, view)
                s[key] = {"level": level, "max_ppt": ppt, "months": ms, "monthly": station_monthly(db, n, view)}
        # the months (0-based) the station has a reading for, in either view: a month it has none for gets no colour from it (docs/app/saltmap.js);
        # a window station's salt months are its readings, a whole-season station's salt months also count (the profile draws their shoulders)
        views = [s[k] for k in ("typical", "elnino") if k in s]
        s["read"] = sorted({i for v in views for i, x in enumerate(v["monthly"]) if x is not None}
                           | ({m - 1 for v in views for m in v["months"]} if not s.get("window") else set()))
        out.append(s)
    return out


def nearest_station(db, lat, lon):
    """(name, km) of the KTTV bulletin station nearest a point; ValueError if a bulletin station has no coordinates."""
    names = bulletin_stations(db)
    for n in names:
        if n not in db["stations"]:
            raise ValueError(f"no coordinates for KTTV station {n}")
    # the Nam Bộ map and Cà Mau notice stations hold short windows, not whole seasons: they colour the map in those months only and never serve a point's estimate
    names = [n for n in names if db["stations"][n].get("from") not in WINDOW_FROM]
    return min(((n, km_between(lat, lon, db["stations"][n]["lat"], db["stations"][n]["lon"])) for n in names), key=lambda x: x[1])


def no_estimate(db, lat, lon):
    """unknown_salinity() for a province point kttv_salinity gives no estimate, saying why: its nearest station is over
    SALT_KM away, or it has readings for only one kind of year (typical or El Niño)."""
    name, km = nearest_station(db, lat, lon)
    d = (km_text(km), vi_num(km_text(km)))
    if km > 100:  # the bulletins cover the south only: a far station's distance tells a farmer nothing
        why = line("this point is outside the area covered by KTTV's salinity bulletins for southern Vietnam",
                   "điểm này nằm ngoài khu vực bản tin độ mặn Nam Bộ của KTTV")
    elif km > SALT_EST_KM:
        why = line(f"the nearest KTTV salinity station, {name}, is {d[0]} km away (over {SALT_EST_KM} km)",
                   f"trạm đo mặn KTTV gần nhất, {name}, cách {d[1]} km (xa hơn {SALT_EST_KM} km)")
    else:
        rec = {y: r for y, r in station_record(db, name).items() if in_salt_seasons(y)}
        ys = ", ".join(map(str, sorted(rec)))
        kind = ("El Niño", "năm El Niño", "typical-year", "năm thường") if all(map(salt_elnino, rec)) else ("typical", "năm thường", "El Niño", "năm El Niño")
        why = line(f"the nearest KTTV salinity station, {name} ({d[0]} km away), has readings only for {kind[0]} years ({ys}), so no {kind[2]} estimate is given",
                   f"trạm đo mặn KTTV gần nhất, {name} (cách {d[1]} km), chỉ có số liệu {kind[1]} ({ys}), nên chưa có ước tính cho {kind[3]}")
    return dict(unknown_salinity(),
                note=line(f"No salinity estimate here: {why['en']}. Salinity is never measured by satellite; check local salinity reports before planting in the dry season.",
                          f"Chưa có ước tính độ mặn ở đây: {why['vi']}. Độ mặn không đo bằng vệ tinh; hãy xem bản tin độ mặn địa phương trước khi xuống giống mùa khô."),
                reason=line(f"Salt: no estimate here: {why['en']} (salinity is never measured by satellite).",
                            f"Mặn: chưa có ước tính ở đây: {why['vi']} (độ mặn không đo bằng vệ tinh)."))


def kttv_salinity(db, lat, lon, station=None, borrowed=False):
    """(typical, El Niño) salinity of a province point from its nearest KTTV station (site_salinity's dict shape plus station,
    km, partial and caveat), or None when that station is over SALT_EST_KM away or has no dry season in one of the views.
    `station`: a commune's station (commune_salt.json), matched by water source, so it is read whatever its distance.
    `borrowed`: not on the commune's water (match_salt rule 6), so low confidence at any distance."""
    if station:
        name, km = station, km_between(lat, lon, db["stations"][station]["lat"], db["stations"][station]["lon"])
    else:
        name, km = nearest_station(db, lat, lon)
        if km > SALT_EST_KM:
            return None
    km = round(km, 1)
    far = km > SALT_KM
    views = station_views(db, name)
    rec = {**views[0], **views[1]}
    if not all(views):  # e.g. Rạch Giá: bulletins only in 2024, so no typical season to compare with
        return None
    at = line(f"Nearest KTTV salinity station: {name}, {km_text(km)} km away (station position approximate).",
              f"Trạm đo mặn KTTV gần nhất: {name}, cách {vi_num(km_text(km))} km (vị trí trạm gần đúng).")
    if far:  # over SALT_KM: an estimate from a distant station, never a reading
        at = line(f"Estimate from the nearest KTTV salinity station, {name}, {km_text(km)} km away (over {SALT_KM} km, so low confidence; station position approximate).",
                  f"Ước tính từ trạm đo mặn KTTV gần nhất, {name}, cách {vi_num(km_text(km))} km (xa hơn {SALT_KM} km nên độ tin cậy thấp; vị trí trạm gần đúng).")

    if station:
        d = (km_text(km), vi_num(km_text(km)))
        low = (f" (over {SALT_KM} km, so low confidence)", f" (xa hơn {SALT_KM} km nên độ tin cậy thấp)") if far else ("", "")
        who = (f"{name} sluice, readings as the Vĩnh Long newspaper reported them (not a station bulletin)",
               f"cống {name}, số đo do báo Vĩnh Long đăng (không phải bản tin trạm)") if name in NEWSPAPER else (
               f"KTTV salinity station {name}", f"trạm đo mặn KTTV {name}")
        at = line(f"Estimate from the water that reaches here: {who[0]}, {d[0]} km away{low[0]}; position approximate.",
                  f"Ước tính theo nguồn nước chảy đến đây: {who[1]}, cách {d[1]} km{low[1]}; vị trí gần đúng.")
        if borrowed:
            at = line(f"Estimate borrowed from the nearest station: {who[0]}, {d[0]} km away in a straight line. It is not on the water known to reach here, so confidence is low; position approximate.",
                      f"Ước tính mượn từ trạm gần nhất: {who[1]}, cách {d[1]} km theo đường chim bay. Trạm không nằm trên nguồn nước được biết là chảy đến đây nên độ tin cậy thấp; vị trí gần đúng.")
    found = line("newspaper reports", "bài báo") if name in NEWSPAPER else line("bulletins", "bản tin")

    def one(view, kind):
        ppt, _, ms, rule = station_view(db, name, view)
        if rule == "two":
            month_note = line(" Salt months: months that reached 4‰ there in at least 2 dry seasons.", " Tháng mặn: các tháng độ mặn tại trạm đạt 4‰ trong ít nhất 2 mùa khô.")
        elif rule == "any":  # salty on average, yet no month reached 4‰ twice: any season of this view counts
            month_note = line(f" Fewer than 2 dry seasons reached 4‰ in any month, so the months from the first to the last that reached 4‰ in any {kind[0]} season are used.",
                              f" Không tháng nào đạt 4‰ trong ít nhất 2 mùa khô, nên dùng các tháng từ tháng đầu đến tháng cuối đạt 4‰ trong bất kỳ mùa khô {kind[1]} nào.")
        else:
            month_note = line(" No month reached 4‰ there in 2 dry seasons.", " Chưa tháng nào độ mặn tại trạm đạt 4‰ trong 2 mùa khô.")
        ys, part = ", ".join(map(str, sorted(view))), sorted(y for y, r in view.items() if r[2])
        if len(view) == 1:
            peak = line(f" Highest reading of the one {kind[0]} dry season in the {found['en']}: {ppt}‰ ({ys}); one season only, so a rough guide.",
                        f" Độ mặn cao nhất của mùa khô {kind[1]} duy nhất có trong {found['vi']}: {vi_num(ppt)}‰ ({ys}); chỉ một mùa nên chỉ để tham khảo.")
        else:
            peak = line(f" Highest reading of each {kind[0]} dry season there: {ppt}‰ on average ({ys}).",
                        f" Độ mặn cao nhất mỗi mùa khô {kind[1]} tại trạm: trung bình {vi_num(ppt)}‰ ({ys}).")
        caveat = line(f" Dry season {', '.join(map(str, part))}: highest in the {found['en']} found; may miss an earlier peak.",
                      f" Mùa khô {', '.join(map(str, part))}: cao nhất trong các {found['vi']} tìm được; có thể bỏ sót đỉnh mặn sớm hơn.") if part else None
        note = {k: at[k] + peak[k] + (caveat[k] if caveat else "") + month_note[k] for k in ("en", "vi")}
        return dict(months=ms, note=note, station_ppt=ppt, estimate=True, seasons=len(rec), last_year=max(rec),
                    level=salt_level(ppt), max_ppt=ppt, station=name, km=km, partial=bool(part), caveat=caveat,
                    monthly=station_monthly(db, name, view), **({"far_km": km} if far or borrowed else {}), **({"borrowed": True} if borrowed else {}))
    return one(views[0], ("typical", "năm thường")), one(views[1], ("El Niño", "năm El Niño"))


def site_salinity(db, entry):
    """(typical, El Niño) salinity for one pin of salinity.json: level from its station's average yearly peak (max_ppt),
    unless the pin states its own level (then max_ppt is None)."""
    (t, a0, a1, na), (e, b0, b1, nb) = station_salt(db, entry["station"], False), station_salt(db, entry["station"], True)
    yrs = f"{min(a0, b0)}–{max(a1, b1)}"
    note = line(f"{entry['note']['en']} Highest reading of each dry season there: {t}‰ on average in typical years, {e}‰ in El Niño years ({yrs}).",
                f"{entry['note']['vi']} Độ mặn cao nhất mỗi mùa khô tại trạm: trung bình {vi_num(t)}‰ trong năm thường, {vi_num(e)}‰ trong năm El Niño ({yrs}).")
    lb = {y: v for y, v in db["table"][entry["station"]].get("lower_bound", {}).items() if in_salt_seasons(y)}
    for y, v in sorted(lb.items()):  # a season counted as 'at least' one reading: say so, with its source
        note = {k: note[k] + line(f" {y}: at least {v['ppt']}‰, one reading on {v['date']} while salt was still rising, not the season's peak ({v['source']['title'].split(' (')[0]}).",
                                  f" {y}: ít nhất {vi_num(v['ppt'])}‰, một lần đo khoảng {v['date'].replace('about ', '').replace(' Apr ', '/4/')} khi mặn còn đang lên, không phải đỉnh mùa ({v['source']['title'].split(' (')[0]}).")[k] for k in ("en", "vi")}
    months = sorted(set(entry["months"]) | peak_months(db, entry["station"]))  # reported months + the station's usual peak months
    one = lambda ppt: dict(months=months, note=note, station_ppt=ppt, estimate=True, seasons=na + nb, last_year=min(max(a1, b1), full_last_year(db, entry["station"])),
                           level=entry.get("level") or salt_level(ppt), max_ppt=None if "level" in entry else ppt)
    return one(t), one(e)


def unknown_salinity():
    """Salinity of a place with no estimate in salinity.json (the province averages): level UNKNOWN, no salt months."""
    return dict(months=[], note=line("No salinity estimate for this area yet. Salinity is never measured by satellite; check local salinity reports before planting in the dry season.",
                                     "Chưa có ước tính độ mặn cho khu vực này. Độ mặn không đo bằng vệ tinh; hãy xem bản tin độ mặn địa phương trước khi xuống giống mùa khô."),
                station_ppt=None, estimate=True, seasons=0, last_year=None, level=UNKNOWN, max_ppt=None)


def salt_level(ppt):
    """Station salinity (‰) -> salinity level for the area badge."""
    return "high" if ppt >= SALT_HIGH else "medium" if ppt >= SALT_MED else "low"
