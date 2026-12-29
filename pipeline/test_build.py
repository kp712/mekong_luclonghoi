"""Self-checks. Run: python pipeline/test_build.py  (no pytest needed)"""
import contextlib
import csv
import gzip
import io
import json
import math
import pathlib
import re
import statistics
import unicodedata
from datetime import date, timedelta

import numpy as np

import appeears
import build
import coverage
import fetch_cells
import fetch_chirps
import fetch_gpm
import fetch_land
import fetch_hlsvi
import fetch_enso
import fetch_salinity_vietnam
import floods
import hls
import limits
import make_outlines
import match_salt
import salinity
import salt_cells
import salt_model
import ndvi
import ndvi_from_appeears


def test_ndvi_counts_three_crops():
    # fake 3-crop year pattern: green peaks every ~4 months for 4 years
    start, series = date(2020, 1, 1), {}
    for i in range(0, 4 * 365, 16):
        phase = (i % 122) / 122  # 0..1 within a crop cycle
        series[(start + timedelta(days=i)).isoformat()] = 0.15 + 0.65 * max(0, 1 - abs(phase - 0.6) * 3)
    assert 2.7 <= ndvi.crops_per_year(series) <= 3.3, ndvi.crops_per_year(series)
    assert len(ndvi.monthly_mean(series)) == 12
    assert ndvi.crops_per_year({}) == 0.0 and ndvi.crops_per_year({"2020-01-01": 0.7}) == 0.0 and appeears.rice_like({}) == (False, 0.0, 0.0, 0.0)


def test_year_to_year_ranges():
    # NDVI: Jan is 0.2 in 2020 and 0.6 in 2021 -> range 0.2..0.6; months with no data stay None
    series = {"2020-01-01": 0.2, "2020-01-17": 0.2, "2021-01-01": 0.6, "2021-01-17": 0.6}
    lo, hi = ndvi.monthly_range(series)
    assert (lo[0], hi[0]) == (0.2, 0.6) and lo[5] is None and hi[5] is None, (lo, hi)
    # bare months: each year checked on its own; Jan bare (0.2) in 1 of 2 years isn't "usually", in 2 of 3 it is
    assert ndvi.bare_months(series) == [] and ndvi.bare_months(dict(series, **{"2022-01-01": 0.2, "2022-01-17": 0.2})) == [1]
    # rain: driest <= average <= wettest, every month, real CHIRPS and ERA5 files
    site = build.SITES[0]
    c = build.climate(build.read_weather(site["id"]), None, json.loads((build.RAW / "chirps.json").read_text(encoding="utf-8"))[site["id"]])
    assert all(a <= m <= b for a, m, b in zip(c["rain_min_mm"], c["rain_mm"], c["rain_max_mm"])), c


def test_month_names():
    assert build.month_names([3, 4, 5, 10], "en") == "Mar–May, Oct"
    assert build.month_names([1, 2, 3, 4, 5], "vi") == "T1–T5" and build.month_names([3], "en") == "Mar"


def test_rain_covers_period():
    gpm = json.loads((build.RAW / "chirps.json").read_text(encoding="utf-8"))
    need = {f"{y}-{m:02d}" for y in range(build.PERIOD[0].year, build.PERIOD[1].year + 1) for m in range(1, 13)
            if build.PERIOD[0] <= date(y, m, 1) <= build.PERIOD[1]}
    for pid, months in gpm.items():
        assert need <= set(months), (pid, sorted(need - set(months))[:3])


def test_whole_period():
    rain = {"a": {f"{y}-{m:02d}": 1 for y in range(2000, 2026) for m in range(1, 13)}}
    weather = {"a": {"daily": {"time": ["2000-12-01", "2025-11-30"]}}}
    assert build.whole_period(rain, weather) == (date(2000, 12, 1), date(2025, 11, 30))
    del rain["a"]["2025-10"]   # one missing rain month drops the whole 2024-25 season
    assert build.whole_period(rain, weather)[1] == date(2024, 11, 30)
    rain["a"]["2025-10"] = 1
    for bad_rain, bad_wx in (({"a": {k: v for k, v in rain["a"].items() if k != "2000-12"}}, weather),
                             (rain, {"a": {"daily": {"time": ["2001-01-01", "2025-11-30"]}}})):
        try:
            build.whole_period(bad_rain, bad_wx)
            assert False, "expected ValueError when data starts after Dec 2000"
        except ValueError:
            pass
    weather["b"] = {"daily": {"time": ["2000-12-01", "2025-11-29"]}}   # one short weather file drops it too
    assert build.whole_period(rain, weather)[1] == date(2024, 11, 30)


def test_elnino_year():
    weather = build.read_weather("tran_de")
    # from NOAA's Dec-Feb RONI >= 0.5; 2019-20 is 0.14, not El Niño. Only past winters are pinned: the list grows as PERIOD rolls.
    assert [y for y in build.ELNINO if y < 2025] == [2002, 2004, 2006, 2009, 2014, 2015, 2018, 2023], build.ELNINO
    assert build.in_elnino(date(2015, 12, 1)) and build.in_elnino(date(2016, 11, 30)) and not build.in_elnino(date(2016, 12, 1))
    assert build.typical_year(date(2017, 6, 1)) and not build.typical_year(date(2016, 3, 1))
    end = build.PERIOD[1]  # rolls forward each December as the data grow
    assert not build.typical_year(end + timedelta(days=1))  # outside PERIOD
    assert end >= date(2025, 11, 30) and (end.month, end.day) == (11, 30) and build.RECENT[0] == date(end.year - 10, 12, 1)
    gpm = json.loads((build.RAW / "chirps.json").read_text(encoding="utf-8"))["tran_de"]
    typ, eln = (build.climate(weather, keep, gpm) for keep in (build.typical_year, build.in_elnino))
    for ym, keep in (("2022-11", build.typical_year), ("2024-11", build.in_elnino)):
        try:
            build.climate(weather, keep, {k: v for k, v in gpm.items() if k != ym})
            assert False, f"expected ValueError on missing rain month {ym}"
        except ValueError as e:
            assert ym in str(e)
    # same check when every ERA5 day of the missing month is null: the month must not just vanish
    nulled = json.loads(json.dumps(weather))
    for i, d in enumerate(nulled["daily"]["time"]):
        if d.startswith("2022-11"):
            nulled["daily"]["tmax"][i] = None
    try:
        build.climate(nulled, build.typical_year, {k: v for k, v in gpm.items() if k != "2022-11"})
        assert False, "expected ValueError on missing rain month 2022-11 with null ERA5 days"
    except ValueError as e:
        assert "2022-11" in str(e)
    try:
        build.climate(weather, build.typical_year)
        assert False, "expected ValueError: no rain given"
    except ValueError:
        pass
    ws = lambda c: build.winter_spring(c)[0]
    assert ws(typ) < ws(build.climate(weather, None, gpm)) < ws(eln)  # typical leaves the El Niño seasons out
    nd = json.loads((build.RAW / "ndvi_tran_de.json").read_text(encoding="utf-8"))
    assert ndvi.monthly_mean(nd, build.in_elnino) != ndvi.monthly_mean(nd, build.typical_year)  # greenness splits by season too
    assert all(len(eln[k]) == 12 for k in eln)
    assert all(a <= m <= b for a, m, b in zip(eln["rain_min_mm"], eln["rain_mm"], eln["rain_max_mm"])), eln
    rot = next(r for r in json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"] if r["id"] == "rice2")  # rice3 water is already at the floor (1)
    sal = {"level": "high", "months": [2], "station_ppt": 15.0, "max_ppt": 15.0, "seasons": 9, "last_year": 2024}
    a, b = build.make_card(rot, typ, None, sal), build.make_card(rot, eln, None, sal, elnino=True)
    assert b["scores"]["water"] <= a["scores"]["water"], (a["scores"], b["scores"])  # 2 rice at Trần Đề: the drier El Niño year saves no more water (dots: test_score_rules)
    assert any("El Niño average" in w["en"] for w in b["why"]), b["why"]  # shortfall reason names the El Niño average


def test_appeears_parse():
    rows = ["ID,Latitude,Longitude,Date,MOD13Q1_061__250m_16_days_NDVI",
            "vinh_chau,9.35,105.93,2020-01-01,0.6543",   # already scaled
            "vinh_chau,9.35,105.93,2020-01-17,6543",     # raw integer
            "vinh_chau,9.35,105.93,2020-02-02,-3000",    # fill value
            "vinhchau,9.35,105.93,2020-02-18,0.5",       # AppEEARS dropped the underscore
            "nowhere,9.0,105.0,2020-01-01,0.5"]          # unknown ID: skipped
    assert ndvi_from_appeears.parse(rows) == {"vinh_chau": {"2020-01-01": 0.6543, "2020-01-17": 0.6543, "2020-02-18": 0.5}}


def test_appeears_pin_finder():
    raw = build.RAW
    rice = json.loads((raw / "ndvi_nga_nam.json").read_text(encoding="utf-8"))      # 2.9 crops/yr
    not_rice = {d: 0.3 for d in rice}  # flat, never green (like a shrimp pond)
    assert appeears.rice_like(rice)[0] and not appeears.rice_like(not_rice)[0]
    site = next(s for s in appeears.SITES if s["id"] == "vinh_chau")
    pts = appeears.grid(site)
    assert len({p["id"] for p in pts}) == 49 and all(p["id"].isalnum() for p in pts)
    text = appeears.move_pin_text('{"id": "vinh_chau", "lat": 9.35, "lon": 105.93,', "vinh_chau", 9.38, 105.9)
    assert text == '{"id": "vinh_chau", "lat": 9.38, "lon": 105.9,'
    # whole find() path offline: one rice pixel 2 steps north, the rest not rice
    target = next(p for p in pts if p["id"] == "vinhchau53")
    csv_path = pathlib.Path(build.ROOT / "data" / "appeears" / "_test.csv")
    csv_path.parent.mkdir(exist_ok=True)
    lines = ["ID,Latitude,Longitude,Date,MOD13Q1_061__250m_16_days_NDVI"] + [
        f"{p['id']},{p['latitude']},{p['longitude']},{d},{v}"
        for p in pts for d, v in (rice if p is target else not_rice).items()]
    csv_path.write_text("\n".join(lines), encoding="utf-8")
    real, appeears.run_task = appeears.run_task, lambda name, coords: csv_path
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            appeears.find(["vinh_chau"], apply=False)
    finally:
        appeears.run_task = real
        csv_path.unlink()
    assert "1 of 49 points look like rice" in out.getvalue(), out.getvalue()
    assert f"RICE  {target['latitude']}, {target['longitude']}" in out.getvalue()


def test_card_with_ndvi_and_low_salinity():
    rot = next(r for r in json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"] if r["id"] == "rice_shrimp")
    clim = {"rain_mm": [10] * 12, "et0_mm": [100] * 12, "hot_days": [0] * 12, "tmean_c": [27.0] * 12}
    nd = {"crops_per_year": 2.9, "bare_months": [3]}
    c = build.make_card(rot, clim, nd, {"level": "low", "months": [3], "station_ppt": 2.0, "max_ppt": 2.0, "seasons": 9, "last_year": 2024})
    assert c["scores"]["income"] < build.make_card(rot, clim, nd, {"level": "high", "months": [3], "station_ppt": 20.0, "max_ppt": 20.0, "seasons": 9, "last_year": 2024})["scores"]["income"] and c["not_here"]
    assert c["confidence"] == "low"
    nh = [x["en"] for x in c["risks"]]
    assert f"medians of {build.profit_keys_info(rot)['rice_rs']['n']} published figures" in c["why"][-1]["en"]  # not here: shrimp figures not counted
    assert not any(" and shrimp" in x or "for shrimp" in x for x in nh)  # (rice_rs's own name has "shrimp" in it)
    ovr = build.make_card(rot, clim, nd, {"level": "low", "months": [3], "station_ppt": 10.3, "max_ppt": None, "seasons": 9, "last_year": 2024})
    why = next(w for w in ovr["why"] if w["en"].startswith("Weather & salt"))
    assert "rated low" in why["en"] and "mức thấp" in why["vi"] and "10,3" in why["vi"]
    assert "rated low" not in next(w for w in c["why"] if w["en"].startswith("Weather & salt"))["en"]


def test_soilgrids_topsoil():
    def layer(name, d_factor, top, sub):  # SoilGrids stores integers: clay g/kg, soc dg/kg, pH x10
        return {"name": name, "unit_measure": {"d_factor": d_factor},
                "depths": [{"range": {"top_depth": 0, "bottom_depth": 5}, "values": {"mean": top}},
                           {"range": {"top_depth": 5, "bottom_depth": 15}, "values": {"mean": sub}}]}
    raw = {"layers": [layer("clay", 10, 400, 430), layer("soc", 10, 300, 150), layer("phh2o", 10, 50, 47)]}
    t = build.topsoil(raw)
    assert t == {"clay_pct": 42.0, "soc_g_kg": 20.0} and "ph" not in t  # 5 cm + 10 cm weighted; pH is not shown (acid-sulfate soils)
    raw["layers"][1]["depths"][0]["values"]["mean"] = None  # water/town pixel
    assert build.topsoil(raw) is None


def test_score_rules():
    rots = {r["id"]: r for r in json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"]}
    clim = lambda et0: {"rain_mm": [0] * 12, "et0_mm": [et0] * 12, "hot_days": [0] * 12, "tmean_c": [27.0] * 12}  # Dec-Apr need = 5 x 1.1 x et0
    assert build.effective_rain(100) == 55 and build.effective_rain(50) == 20 and build.effective_rain(10) == 0  # FAO Manual 3
    # FAO Manual 3 section 4.4 worked example (April): ET0 180 mm, Kc 1.1, seepage 150 mm, water layer 100 mm, effective rain 135 mm -> 313 mm
    assert build.month_need(180, 1.1, 200, perc=150, wl=100) == 313
    assert sum(build.water_need(["-"] * 6 + ["S"] * 6, clim(100))) == 0 and sum(build.water_need(["-"] * 12, clim(100))) == 0  # rest and shrimp months take no canal water
    med = {"level": "medium", "months": [3], "station_ppt": 8.0, "max_ppt": 8.0, "seasons": 9, "last_year": 2024}
    st = rots["salt_tolerant"]
    for k, r in rots.items():  # savings 0, 19, 59, 27, 19%
        c = build.make_card(r, clim(100), None, med)
        assert c["scores"]["water"] == build.score_water(c["water_saved"]), k
    assert build.make_card(rots["rice3"], clim(100), None, med)["scores"]["water"] == 1.0
    bare = lambda months: {"crops_per_year": 2.0, "bare_months": months}  # fields bare in Feb-Apr -> more confidence
    assert build.make_card(st, clim(0), bare([3]), med)["confidence"] == "high"
    assert any("MODIS" in w["en"] for w in build.make_card(st, clim(0), bare([3]), med)["why"])  # bare window named as a reason
    lv = lambda nd: build.LEVELS.index(build.make_card(st, clim(0), nd, med)["confidence"])
    assert lv(bare([3])) == min(lv(bare([10])) + 1, 2)   # the bare Feb-Apr window raises confidence one level


def test_confidence():
    rots = {r["id"]: r for r in json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"]}
    good = {"months": [3], "station_ppt": 10.0, "max_ppt": 10.0, "level": "medium", "seasons": 9, "last_year": 2024}
    nd = {"crops_per_year": 2.0, "bare_months": [3]}
    L = build.LEVELS
    def lvl(r, nd=nd, sal=good, nh=False, el=False):
        return build.confidence(rots[r], nd, sal, nh, el)[0]
    # every card with a rest month carries the pest break-credit team estimate (one level); rice3 has no rest month but its soil weights are estimates too
    assert lvl("rice2") == "medium" and lvl("rice3") == "medium"   # autumn–winter rice now has 3 solid figures (was 1: weak income, Low)
    assert lvl("rice2", None) == "low" and lvl("rice2", sal=dict(good, last_year=2022)) == "low"   # no MODIS; Khanh Hoa-style gap
    assert lvl("rice2", sal=dict(good, seasons=4)) == "low"
    assert lvl("rice_shrimp", nh=True) == "low"                       # fallback income + not here
    assert L.index(lvl("salt_tolerant")) > L.index(lvl("salt_tolerant", dict(nd, bare_months=[10])))  # MODIS bare-window bonus
    assert lvl("salt_tolerant", dict(nd, bare_months=[10], hls_bare_months=[4])) == lvl("salt_tolerant")  # bare in HLS only counts too
    assert lvl("rice_upland", dict(nd, bare_months=[10])) == "low"                                 # autumn–winter rice income rests on fallbacks
    assert lvl("rice_upland") == "medium"                             # thin income caps at medium, even with the bare-window bonus
    # team estimates cost one level in total, and a loss estimate counts only where it applies
    why = lambda r, el, sal=good: [w["en"] for w in build.confidence(rots[r], nd, sal, False, el)[1] if w["en"].startswith("Uses team estimates")]
    assert why("rice2", True) == ["Uses team estimates: soil score weights and dry-break months; break credit for pests."]   # no El Niño loss share on rice2
    w = why("salt_tolerant", True, dict(good, months=[1]))
    assert len(w) == 1 and "salt-tolerant rice" in w[0] and "crop-loss share" in w[0] and "salt left" not in w[0]
    assert "crop-loss share" not in why("salt_tolerant", True, good)[0]   # good: salt in March, no tolerant-rice month
    assert "salt left by the shrimp phase" in why("rice_shrimp", False)[0]
    _, rs = build.confidence(rots["rice2"], None, good, False)
    assert rs and all(x["en"] and x["vi"] for x in rs)
    allr = build.confidence(rots["rice_upland"], None, dict(good, seasons=3), True)[1] + build.confidence(rots["rice_shrimp"], None, good, True, True)[1]
    assert all(" and " not in x["vi"] for x in allr)                     # Vietnamese reasons use "và"
    assert [x["en"] for x in build.confidence(rots["rice_shrimp"], nd, good, True)[1]].count("Inland freshwater area: brackish water is not normally available here.") == 1
    site = build.make_card(rots["rice3"], {"rain_mm": [0] * 12, "et0_mm": [100] * 12, "hot_days": [0] * 12, "tmean_c": [27.0] * 12}, None, good)
    assert site["scores"]["pests"] is not None and any("break credit for pests" in r["en"] for r in site["risks"])
    assert all(1 <= v <= 5 for v in site["scores"].values())          # no NDVI still scores


def test_soil_score():
    rots = {r["id"]: r for r in json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"]}
    assert {k: build.score_soil(r)[0] for k, r in rots.items()} == {
        "rice3": 1.3, "rice2": 2.0, "rice_shrimp": 1.4, "rice_upland": 3.9, "salt_tolerant": 2.8}
    assert build.score_soil(dict(rots["rice_upland"], legume_codes=[]))[0] == 2.1      # maize / watermelon variant
    assert build.score_soil(dict(rots["rice3"], months=["R1"] * 12))[0] == 1.0         # rice all year: floor
    assert build.score_soil(dict(rots["rice3"], months=["-"] * 12))[0] == 2.4          # bare all year: dry break + no rice, no legume
    assert build.score_soil(dict(rots["rice2"], months=[*rots["rice2"]["months"][:7], "S", "S", "S", "-", "-"]))[0] < build.score_soil(rots["rice2"])[0]  # shrimp costs soil points
    assert build.score_soil(rots["rice_upland"])[1] == dict(rest=2, nonrice=3, legume=3, cover=False, brackish=False, dry=5, rice=7)
    assert abs(sum(build.SOIL_W.values()) - 1) < 1e-9                                  # gain stays 0-1, so the score uses the 1-5 scale
    scores = [build.score_soil(r)[0] for r in rots.values()]
    assert len(set(scores)) == len(scores)                                              # every rotation gets its own soil score


def test_pests_score():
    rots = {r["id"]: r for r in build.ROTATIONS}
    flat = dict(tmean_c=[27.0] * 12, hot_days=[0.0] * 12)
    assert build.rice_pressure(27.0) == 1 and build.rice_pressure(32.5) == 0.5 and build.rice_pressure(20.0) == 0 and build.rice_pressure(36) == 0
    got = {k: build.score_pests(r, flat)[0] for k, r in rots.items()}
    assert got == {"rice3": 1.8, "rice2": 3.0, "rice_shrimp": 3.3, "rice_upland": 2.8, "salt_tolerant": 3.0}, got
    assert build.score_pests(dict(rots["rice3"], months=["-"] * 12), flat)[0] == 5.0
    hot = dict(flat, hot_days=[31.0] * 12)                       # every shrimp day risky -> shrimp months count 1
    assert build.score_pests(rots["rice_shrimp"], hot)[0] < got["rice_shrimp"]
    el = dict(flat, tmean_c=[33.0] * 12)                         # hotter (El Nino-like) months lower rice pressure
    assert build.score_pests(rots["rice3"], el)[0] > got["rice3"]


def test_income_score():
    assert [build.score_income(p, 3) for p in (3, 6, 1.5, 2, 12)] == [3.0, 5.0, 1.0, 1.8, 5.0]
    rots = {r["id"]: r for r in json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"]}
    sal = {"months": [2, 3], "station_ppt": 20.0, "max_ppt": 20.0, "seasons": 9, "last_year": 2024, "level": "high"}
    p3 = build.yearly_profit(rots["rice3"], sal, False, False)
    assert p3 == round(sum(build.median_profit(k) for k in ("rice_ws", "rice_sa", "rice_aw")), 1)   # no typical loss on rice
    assert build.yearly_profit(rots["rice_shrimp"], sal, False, True) < build.yearly_profit(rots["rice_shrimp"], sal, False, False)  # not here: no shrimp
    assert build.yearly_profit(rots["rice3"], sal, True, False) < p3   # El Niño salt damage on rice in salt months
    assert build.yearly_profit(rots["rice_shrimp"], sal, True, False) <= build.yearly_profit(rots["rice_shrimp"], sal, False, False)  # typical losses (shrimp disease) also hit El Niño years


def test_profit_figures_clean():
    pf = json.loads((build.HERE / "profits.json").read_text(encoding="utf-8"))
    figs = pf["figures"]
    seen = [(f["key"], f["source"]["url"], f["value"]) for f in figs]
    assert len(seen) == len(set(seen)), "duplicate profit figure"
    for f in figs:
        assert f["unit"] in ("crop", "year") and f["kind"] in ("survey", "government", "university", "cooperative", "farmer", "news")
        if not f["fallback"]:
            assert f["kind"] in ("survey", "government", "university", "cooperative") and 2020 <= f["year"] <= 2026, f["place"]
            assert f["source"]["verified"], f["place"]
    assert any(f["key"] == "mungbean" for f in figs) or "mungbean (no checked figure" in pf["_readme"]


def test_profit_figures():
    pf = json.loads((build.HERE / "profits.json").read_text(encoding="utf-8"))
    rots = {r["id"]: r for r in json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"]}
    keys = {k for r in rots.values() for k in list(r["profit"].values()) + r.get("upland_crops", [])}
    assert keys - {"mungbean"} <= {f["key"] for f in pf["figures"]}, "every crop key but mung bean needs at least one figure"
    assert not [f for f in pf["figures"] if f["key"] == "mungbean"] and build.median_profit("mungbean") is None  # no checked figure yet
    for f in pf["figures"]:
        assert f["unit"] in ("crop", "year") and f["value"] > 0 and f["source"]["verified"] and f["source"]["url"], f
        assert f["fallback"] or (2020 <= f["year"] <= 2025 and f["kind"] not in ("farmer", "news")), f
    assert all(0 <= l["share"] < 1 and l["source"]["url"] and isinstance(l["estimate"], bool) for l in pf["loss"])
    up = lambda k: dict(rots["rice_upland"], profit=dict(rots["rice_upland"]["profit"], U=k))
    info = {**build.profit_keys_info(rots["rice3"]), **build.profit_keys_info(up("watermelon")), **build.profit_keys_info(up("maize"))}
    assert (info["rice_ws"]["q"], info["rice_ws"]["fallback"], info["rice_ws"]["n"]) == (4, False, 4)   # 2 news fallbacks left out of the median
    assert (info["watermelon"]["q"], info["watermelon"]["n"]) == (1, 5) and build.median_profit("watermelon") == 100  # 1 survey figure + 4 fallbacks
    assert (info["maize"]["q"], info["maize"]["n"]) == (1, 1) and build.median_profit("maize") == 100
    assert build.yearly_profit(up("mungbean"), {"months": []}, False, False) is None and build.score_income(None, 95) is None
    assert (info["rice_aw"]["q"], info["rice_aw"]["fallback"], info["rice_aw"]["n"]) == (3, False, 3)   # autumn–winter rice: survey 27.9, cooperative 27.5, district office 25 (3 news figures left out)
    assert build.median_profit("rice_ws") == statistics.median(f["value"] for f in pf["figures"] if f["key"] == "rice_ws" and not f["fallback"])


def test_water_score():
    assert [build.score_water(x) for x in (0, 0.1, 0.25, 0.5, 0.83, 1.0, 1.2)] == [1.0, 1.4, 2.0, 3.0, 4.3, 5.0, 5.0]


def test_rotation_calendars():
    rots = json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"]
    for r in rots:
        assert len(r["months"]) == 12 and set(r["months"]) <= {"R1", "R2", "R3", "U", "S", "-"}, r["id"]
        assert r["calendar_sources"] and all(s["url"] for s in r["calendar_sources"]), r["id"]
    cal = {r["id"]: "".join(r["months"]) for r in rots}
    assert cal["rice3"].count("R") > cal["rice2"].count("R") and "S" in cal["rice_shrimp"] and "U" in cal["rice_upland"]
    assert [len(idx) for code, idx in build.crops(build.BASE)] == [1, 4, 3, 4]  # 3 rice: rest Mar, Apr-Jul, Aug-Oct, Nov-Feb
    for r in rots:  # a pin's own calendar (rotations.json "local"): 12 valid months, both languages, a source, never the water baseline
        for pin, e in r.get("local", {}).items():
            if "months" in e:
                assert r["id"] != "rice3" and len(e["months"]) == 12 and set(e["months"]) <= {"R1", "R2", "R3", "U", "S", "-"}, (r["id"], pin)
                assert e["sources"] and all(x["url"] for x in e["sources"]), (r["id"], pin)
                assert all(e[k]["en"] and e[k]["vi"] for k in ("calendar", "line")), (r["id"], pin)


def test_local_calendar():
    rice2 = next(r for r in json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"] if r["id"] == "rice2")
    months = ["R1", "R1", "-", "R2", "R2", "R2", "R2", "-", "-", "-", "-", "-"]
    src = [{"title": "t", "url": "https://example.org", "note": "n", "verified": True}]
    rot = dict(rice2, local={"zz": {"months": months, "calendar": {"en": "c", "vi": "c"}, "line": {"en": "Local timing.", "vi": "Lịch địa phương."}, "sources": src}})
    clim = {"rain_mm": [0] * 12, "et0_mm": [100] * 12, "hot_days": [0] * 12, "tmean_c": [27.0] * 12}
    sal = {"level": "low", "months": [], "station_ppt": None, "max_ppt": None, "seasons": 9, "last_year": 2024}
    here, away = build.card(rot, clim, None, sal, site="zz"), build.card(rot, clim, None, sal, site="yy")
    assert here["months"] == months and away["months"] == rice2["months"] and here["water_mm"] != away["water_mm"]
    assert any(w["en"] == "Local timing." for w in here["why"]) and not any(w["en"] == "Local timing." for w in away["why"])


def test_clay_note():
    rot = next(r for r in json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"] if r["id"] == "rice_upland")
    clim = {"rain_mm": [0] * 12, "et0_mm": [100] * 12, "hot_days": [0] * 12, "tmean_c": [27.0] * 12}
    med = {"level": "medium", "months": [3], "station_ppt": 8.0, "max_ppt": 8.0, "seasons": 9, "last_year": 2024}
    c = build.card(rot, clim, None, med, soil={"clay_pct": 40.6})
    gaps = [g["en"] for g in c["variants"][c["crop_default"]]["gaps"]]
    assert any(g.startswith("Topsoil here is ≈ 40.6% clay (SoilGrids") for g in gaps) and not any("Soil drainage" in g for g in gaps)
    assert not any(g.startswith("Borderline") for g in gaps)  # no cut-offs left, so no borderline notes


def test_weather_salt():
    rots = {r["id"]: r for r in json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"]}
    clim = {"rain_mm": [0] * 12, "et0_mm": [100] * 12, "hot_days": [0, 0, 0, 15] + [0] * 8, "tmean_c": [27.0] * 12}
    sal = {"months": [1, 2], "station_ppt": 15.0, "max_ppt": 15.0, "seasons": 9, "last_year": 2024, "level": "high"}
    ws = lambda r, s=sal: build.score_weather_salt(rots[r], clim, s)
    assert ws("rice2")[1]["parts"] == {"salt": 1.0, "heat": 3.0, "canal": 1.0} and ws("rice2")[0] == 1.4   # Jan-Feb rice, 15 hot days in Apr (R2)
    assert ws("rice_shrimp")[0] == 5.0                                                                     # shrimp/rest: no salt, heat or canal risk
    st = ws("salt_tolerant")[1]["parts"]
    assert st["salt"] == round(1 + 4 * (1 - (build.TOL + 0) / 2), 1)                                       # Jan tolerant rice, Feb rest
    low = dict(sal, max_ppt=None, level="low")                                                             # Ngã Năm-style override
    assert ws("rice2", low)[1]["parts"]["salt"] == round(1 + 4 * (1 - 4 / 15), 1)
    wet = dict(clim, rain_mm=[0, 0, 2000] + [0] * 9)                                                       # March rain covers 3 rice's soaking -> base 0
    assert build.score_weather_salt(rots["rice2"], wet, dict(sal, months=[3]))[1]["parts"]["canal"] == 5.0
    card_ws = build.make_card(rots["rice2"], clim, None, sal)["why"][1]
    assert "days at or above 35 °C" in card_ws["en"] and "ngày từ 35 °C trở lên" in card_ws["vi"]
    assert "reaches or exceeds 35 °C" in build.HEAT_SRC["note"]
    assert build.score_weather_salt(rots["rice2"], clim, dict(sal, months=[]))[1]["parts"]["salt"] == 5.0
    assert build.make_card(rots["rice2"], dict(clim, rain_mm=[2000] * 12), None, sal)["water_saved"] == 0


def point_salinity(lat, lon, db=salinity.DATA):
    """salinity.at() for a province point at (lat, lon): (typical, El Niño), level UNKNOWN when there is no estimate."""
    return salinity.at({"id": "_", "lat": lat, "lon": lon}, db)


def test_odv_readings():
    """Open Development's 2021-22 file joins the bulletins: each 10-day column under its last day, blank years as 2021."""
    b = salinity.DATA["bulletins"]
    assert b["2021-01-31"]["readings"]["Gành Hào"] == 30.4
    assert b["2021-01-20"]["readings"]["Trà Vinh"] == 6.5  # this row's year cell is blank
    assert b["2022-03-10"]["readings"]["Trần Đề"] == 19.6
    rows = salinity.odv_bulletins(salinity.DATA["stations"])
    assert len({n for x in rows.values() for n in x["readings"]}) == 30, "every station of the file has a position"
    seen = {s["name"]: s for s in salinity.stations()}
    assert seen["Xẻo Rô"]["window"] and seen["Đồng Tâm"]["window"], "two-season-less stations only colour the map"
    assert salinity.kttv_salinity(salinity.DATA, 10.34177, 106.3026)[0]["station"] != "Đồng Tâm"
    assert salinity.salt_months(salinity.DATA, "Gành Hào")[0] == 1


def test_salinity_station_data():
    sal = json.loads((build.HERE / "salinity.json").read_text(encoding="utf-8"))["sites"]
    assert [k for k, s in sal.items() if "level" in s] == ["nga_nam"]  # the one stated exception to the station rule
    typ, eln = salinity.at({"id": "nga_nam"})
    assert typ["level"] == eln["level"] == "low" and typ["max_ppt"] is None and typ["station_ppt"] > 4  # override: severity 4/15
    typ, eln = salinity.at({"id": "long_phu"})
    assert typ["level"] == salinity.salt_level(typ["max_ppt"]) and "‰" in typ["note"]["en"] and "," in typ["note"]["vi"]
    assert salinity.at({"id": "my_xuyen"})[0]["months"] == [2, 3, 4, 5]  # Thạnh Phú's yearly peak fell in April in 11 and in May in 8 of the 25 table seasons 1999-2025
    assert typ["seasons"] >= 5 and typ["last_year"] >= 2023  # confidence station rule reads these
    st = json.loads((build.RAW / "salinity_stations.json").read_text(encoding="utf-8"))["stations"]
    # our typing of the paper's Table 4 must reproduce its Table 2: years, min, max, mean (‰) per station
    table2 = {"long_phu": (24, 10.1, 23.1, 16.87), "dai_ngai": (24, 5.5, 14.2, 9.53), "thanh_phu": (25, 1.5, 17.5, 9.66),
              "tran_de": (27, 18.3, 36.8, 25.24), "an_lac_tay": (23, 0.3, 8.0, 2.88), "soc_trang": (24, 0.3, 9.5, 3.96),
              "khanh_hoa": (9, 7.3, 24.9, 14.96), "nga_nam": (12, 0.1, 23.2, 10.11)}
    for sid, (n, lo, hi, mean) in table2.items():
        xs = [v[0] for v in st[sid]["yearly_max"].values()]
        assert (len(xs), min(xs), max(xs), round(sum(xs) / len(xs), 2)) == (n, lo, hi, mean), sid
    # El Niño seasons were saltier at 4 of 5 pins' stations over the SALT_SEASONS; Khánh Hòa (Vĩnh Châu) has only 2016 and 2019, and 2019 was mild
    saltier = {k for k, s in json.loads((build.HERE / "salinity.json").read_text(encoding="utf-8"))["sites"].items()
               if salinity.station_salt(salinity.DATA, s["station"], True)[0] > salinity.station_salt(salinity.DATA, s["station"], False)[0]}
    assert saltier == {"tran_de", "my_xuyen", "long_phu", "nga_nam"}, saltier
    # the national 10-day bulletins are a second, independent record: never above the paper's yearly max, equal in 9 of 10
    bul = json.loads((build.RAW / "salinity_bulletins.json").read_text(encoding="utf-8"))["bulletins"]
    same = 0
    for year in ("2024", "2025"):
        for sid in ("long_phu", "dai_ngai", "tran_de", "thanh_phu", "soc_trang"):
            top = max(b["max_ppt"][sid] for d, b in bul.items() if d[:4] == year and b["max_ppt"][sid] is not None)
            assert top <= st[sid]["yearly_max"][year][0], (year, sid)
            same += top == st[sid]["yearly_max"][year][0]
    assert same >= 9, same


def test_chirps_cell():
    # the v3 COG geotransform, read from its tags: top-left corner (-180, 60 N), 0.05 degree cells
    geo = (-180.0, 0.05, 60.0, 0.05)
    # half-open cells: a point on an edge belongs to the cell east of it (longitude) and south of it (latitude)
    assert fetch_chirps.cell(105.95, 9.55, geo) == (5719, 1009)
    assert fetch_chirps.cell(105.9499, 9.5501, geo) == (5718, 1008)


def test_rain_cross_check():
    assert fetch_gpm.cell(105.96, 9.365) == (2859, 993)        # old Vĩnh Châu pin -> cell centred 105.95 E, 9.35 N
    assert fetch_gpm.mm_per_month(0.01, 2016, 1) == 7.4        # 0.01 mm/hr x 744 hours
    text = "Dataset: x\nprecipitation[0][0], 0.5, 0.25\nprecipitation[0][1], 0, -9999.9\nlat, 9.25, 9.35"
    assert fetch_gpm.parse(text) == [[0.5, 0.25], [0.0, -9999.9]]
    assert fetch_gpm.parse(text.replace("precipitation[", "/Grid/precipitation[")) == [[0.5, 0.25], [0.0, -9999.9]]  # cloud DAP4 CSV
    imerg = {f"{y}-{m:02d}": float(m if y == 2020 else 13 - m) for y in (2020, 2021) for m in range(1, 13)}
    chirps = {k: v / 2 for k, v in imerg.items()}
    g = build.rain_check(chirps, imerg)
    assert g["diff_pct"] == -50 and g["monthly_r"] == 1.0 and g["months"] == 24 and g["chirps_mm_yr"] == 39 and g["imerg_mm_yr"] == 78, g
    const = {k: 5.0 for k in imerg}
    orig = getattr(build.statistics, "correlation", None)
    try:
        for fallback in (False, True):
            if fallback and orig:
                delattr(build.statistics, "correlation")  # Python 3.8-3.9 fallback must agree
            assert build.rain_check(chirps, imerg) == g
            try:
                build.rain_check(const, imerg)
                assert False, "expected StatisticsError on constant series"
            except build.statistics.StatisticsError:
                pass
    finally:
        if orig:
            build.statistics.correlation = orig
    assert build.rain_check(dict(list(chirps.items())[:10]), imerg) is None   # too few months to compare
    after = f"{build.PERIOD[1].year}-12"
    outside = {**chirps, "1990-01": 9.0, after: 9.0}   # months outside PERIOD are not compared
    assert build.rain_check(outside, {**imerg, "1990-01": 1.0, after: 1.0}) == g


def test_noaa_outlook():
    page = """<td>issued by<br>CLIMATE PREDICTION CENTER/NCEP/NWS<br></td><td> 8 October 2026 </td>
<strong>ENSO Alert System Status: </font><span style="color:red">El Ni&ntilde;o Advisory</span></strong>
<u>Synopsis:</u>&nbsp;<strong>El Ni&ntilde;o continues to strengthen, with a strong-to-very strong El Ni&ntilde;o likely
 through January-March 2027 (remaining greater than an 83&#37; chance).</strong> El Niño strengthened further."""
    o = dict(fetch_enso.parse_enso(page), url="u")
    assert o["issued"] == "2026-10-08" and o["status"] == "El Niño Advisory" and o["synopsis"].endswith("83% chance)."), o
    out = build.outlook(o)
    assert "Fetched" not in out["source"]["note"], out["source"]["note"]
    assert out["elnino"] and out["text"]["en"] == "NOAA forecast (8 Oct 2026): over 83% chance of a strong-to-very strong El Niño through Jan–Mar 2027."
    assert out["text"]["vi"] == "Dự báo của NOAA (8/10/2026): khả năng có El Niño mạnh đến rất mạnh kéo dài đến tháng 1–3/2027 là trên 83%."
    assert out["source"]["verified"] and o["synopsis"] in out["source"]["note"]  # NOAA's own words are the quote
    new = build.outlook(dict(o, status="Final El Niño Advisory", synopsis="ENSO-neutral is favored."))  # new wording: status-only line
    assert not new["elnino"] and new["text"]["vi"].endswith("El Niño đã kết thúc."), new
    assert build.outlook(dict(o, status="El Niño Watch"))["elnino"]


def test_sites_json_contract():
    build.build()
    d = json.loads(build.OUT.read_text(encoding="utf-8"))
    unverified = set()
    for s in d["sites"]:
        assert len(s["climate"]["rain_mm"]) == 12
        assert s["salinity"]["estimate"] is True  # salinity is never presented as measured
        ids = [c["id"] for c in s["cards"]]
        assert {"rice3", "rice2"} <= set(ids) and len([c for c in s["cards"] if c["kind"] == "alt"]) >= 3, ids
        assert len(s["elnino"]["climate"]["rain_mm"]) == 12
        for sc in (s["seed_check"], s["elnino"]["seed_check"]):
            assert set(sc) == {"rice", "watermelon", "maize", "mungbean"} and "rice_st" not in sc
            for k, v in sc.items():
                dur = build.RESOURCES[k].get("duration_days")
                assert (v is None) == (dur is None), (s["id"], k)
                if v is not None:
                    assert set(v) == {"sow_from", "sow_by", "harvest_by", "water_mm", "hot_days", "ok"}
                    if v["ok"]:
                        assert all(1 <= v[m] <= 12 for m in ("sow_from", "sow_by", "harvest_by")) and v["water_mm"] >= 0
                    else:
                        assert all(v[m] is None for m in ("sow_from", "sow_by", "harvest_by", "water_mm"))
        assert not s["ndvi"] or len(s["elnino"]["ndvi"]["monthly"]) == 12
        h = s["hls_check"]  # from data/raw/hlsvi_<id>.json; None where the pin has no MODIS file
        if h is not None:
            assert set(h) == {"bare_months", "unknown_months", "modis_bare_months", "clear_dates_per_month", "years_covered_per_month",
                              "peak", "low", "rice_like"}
            assert h["rice_like"], f"{s['id']} is not rice at 30 m (HLS peak {h['peak']}, low {h['low']}); run appeears.py find-hls {s['id']}"
            assert all(1 <= m <= 12 for m in h["bare_months"] + h["unknown_months"]) and not set(h["bare_months"]) & set(h["unknown_months"])
            assert len(h["years_covered_per_month"]) == 12 and all(0 <= n <= 10 for n in h["years_covered_per_month"])
            assert h["modis_bare_months"] == (s["ndvi"]["bare_months"] if s["ndvi"] else [])
        if s["rain_check"]:
            assert -100 < s["rain_check"]["diff_pct"] < 100 and -1 <= s["rain_check"]["monthly_r"] <= 1
        for sm in (s["summary"], s["elnino"]["summary"]):
            assert all(x["en"] and x["vi"] for x in sm) and "ERA5" in sm[0]["en"]
            assert [x for x in sm if x.get("salt")] == [sm[1]] and "estimate" in sm[1]["en"] and "ước tính" in sm[1]["vi"]  # salinity always labelled
            for x in sm:  # Simple view: `plain` drops the source bracket only (#60)
                assert x["plain"]["en"] and x["plain"]["vi"] and x["plain"]["en"].endswith(".") and x["plain"]["vi"].endswith("."), x
                assert not [w for w in ("GPM", "ERA5", "MODIS", "FAO", "ET₀", "Penman", "El Niño average") if w in x["plain"]["en"] + x["plain"]["vi"]], x
                assert x["src"] and set(x["plain"]) == {"en", "vi"} and "src" not in x["plain"]  # the line's `src` serves both texts
            assert len(sm[0]["plain"]["en"]) < len(sm[0]["en"]) and len(sm[0]["plain"]["vi"]) < len(sm[0]["vi"])
            salt = sm[1]  # the salt line keeps its estimate label (claude-pro2's condition on #57)
            assert "estimate" in salt["plain"]["en"] and "ước tính" in salt["plain"]["vi"]
        assert "El Niño" in s["elnino"]["summary"][0]["en"]
        for c in s["cards"] + s["elnino"]["cards"]:  # the upland card: one variant per crop, the default one a crop grown here
            if "variants" in c:
                assert set(c["variants"]) == {"watermelon", "maize", "mungbean"} and c["variants"][c["crop_default"]]["offered"], c
                assert any("rice land" in x["en"] for v in c["variants"].values() for x in v["why"] + v["gaps"]), s["id"]  # every area says what reports show
                assert c["variants"]["mungbean"]["scores"]["soil"] > c["variants"]["maize"]["scores"]["soil"]  # legume credit
                salty = s["salinity"]["level"] in ("medium", "high") and {1, 2, 12} & set(s["salinity"]["months"])
                assert bool(salty) == any("stored fresh water" in r["en"] for r in c["variants"]["maize"]["risks"]), s["id"]
        for c in flat(s):
            assert all(1 <= v <= 5 for v in c["scores"].values() if v is not None), c["scores"]
            assert c["scores"]["pests"] is not None and any(x["en"].startswith("Pests ") for x in c["why"]), c["id"]
            soil = next(x["en"] for x in c["why"] if x["en"].startswith("Soil "))
            assert soil.split(":")[0].split()[1] == f"{c['scores']['soil']:.1f}", soil  # always one decimal, e.g. "Soil 1.0"
            if c["id"] == "rice_upland":  # the crop's named pest, once
                assert sum("in every month it is in the field" in x["en"] for x in c["risks"]) == 1
            assert c["scores"]["income"] is not None or c["crop"] == "mungbean", c["id"]  # only mung bean has no figure
            for k in ("why", "benefits", "gaps", "risks", "src", "cal_src"):
                assert c[k], (s["id"], c["id"], k)
            assert all(x["en"] and x["vi"] for k in ("why", "benefits", "gaps", "risks") for x in c[k])
    assert d["pest_rule"] == {"rice_points": build.PESTS["rice"]["points"], "break_weight": 0.5, "shrimp_floor": 0.5, "hot_c": 35, "upland_pressure": 1}
    for s in d["sites"]:
        if s["id"] == "my_xuyen":
            pe = lambda v: next(c for c in v["cards"] if c["id"] == "rice3")["scores"]["pests"]
            assert pe(s["elnino"]) >= pe(s)  # El Niño months are hotter: less planthopper pressure
    assert d["outlook"]["text"]["en"].startswith("NOAA") and d["outlook"]["text"]["vi"]
    # Wikipedia-style sources: one numbered list; every "src" points into it; every input source is in it exactly once
    S = d["sources"]
    titles = [x["title"] for x in S]
    assert len(titles) == len(set(titles)) and all(x["title"] and "note" not in x for x in S)
    assert S[d["outlook"]["src"][0]]["title"] == build.OUTLOOK["source"]["title"] and S[d["elnino_src"][0]]["title"] == build.RONI_SRC["title"]
    refs = [i for m in re.finditer(r'"(?:src|cal_src|chart_src|salt_src|soil_src|elnino_src)":\s*\[([^\]]*)\]', "".join(f.read_text(encoding="utf-8") for f in [build.OUT, *build.COMMUNE_DIR.glob("*.json")])) for i in json.loads("[" + m.group(1) + "]")]
    assert refs and all(0 <= i < len(S) for i in refs) and set(refs) == set(range(len(S))), "every source cited, every citation real"
    rot_file = json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))
    inputs = [x for r in rot_file["rotations"] for x in r["sources"] + r["calendar_sources"]] + [x for r in rot_file["rotations"] for v in [*r.get("local", {}).values(), *(v for k, v in r.items() if k.startswith(("after_flood", "official_")))] for x in v["sources"]] + [x for h in rot_file["soil_help"] for x in h["sources"]] \
        + [x for r in build.RESOURCES.values() for x in r["sources"]] + salinity.SOURCES + [build.PESTS["rice"]["source"]] + build.PESTS["shrimp"]["sources"] + [v["source"] for v in build.PESTS["upland"].values()] \
        + [build.ERA5_SRC, build.CHIRPS_SRC, build.MODIS_SRC, build.HEAT_SRC, build.SOIL_SRC, build.RONI_SRC, build.OUTLOOK["source"], build.FAO29_SRC, build.FAO48_SRC]
    assert {x["title"] for x in inputs} <= set(titles), {x["title"] for x in inputs} - set(titles)
    assert "url" not in json.dumps(d["sites"]) and "data_sources" not in d   # no source lists left anywhere else
    unverified |= {x["title"] for x in S if not x["verified"]}
    vi_texts = re.findall(r'"vi":\s*"((?:[^"\\]|\\.)*)"', build.OUT.read_text(encoding="utf-8"))
    assert vi_texts and not [v for v in vi_texts if re.search(r"\d\.\d(?!\d\d(?!\d))", v)], "Vietnamese text must use decimal commas (3,0 not 3.0); 1.000 is a thousands dot"
    rot_ids = {c["id"] for c in d["sites"][0]["cards"]}
    for h in d["soil_help"]:  # soil-health explainers: bilingual, tied to real cards, every claim sourced
        assert all(h[k]["en"] and h[k]["vi"] for k in ("title", "text")) and set(h["applies"]) <= rot_ids, h
        assert h["src"], h["title"]
    assert len(d["soil_help"]) >= 4, "brief asks about nitrogen-fixing, cover, deep-rooting and drought-tolerant crops"
    res = d["resources"]  # per-crop inputs for the 12-month plan: bilingual, and every figure backed by a quoted source
    assert set(res) == {"rice", "rice_st", "mungbean", "watermelon", "maize", "shrimp"}, set(res)
    for k, r in res.items():
        assert r["name"]["en"] and r["name"]["vi"], k
        for f in ("seed", "fertiliser"):
            assert r[f] is None or (r[f]["en"] and r[f]["vi"]), (k, f)
        assert all(x["en"] and x["vi"] for x in r["steps"]), k
        assert "scope" not in r or (r["scope"]["en"] and r["scope"]["vi"]), k   # figures from outside the Delta are labelled
        if r["seed"] or r["fertiliser"] or r["steps"]:
            assert r["src"] and all(src["url"] and "'" in src["note"] for src in build.RESOURCES[k]["sources"]), k
    for s in d["sites"]:
        for c in flat(s):
            assert {m for m in c["months"] if m != "-"} == set(c["plan"]), (s["id"], c["id"])
            assert all(p["name"]["en"] and p["name"]["vi"] and p["res"] and set(p["res"]) <= set(res) for p in c["plan"].values()), c["id"]
    if unverified:
        print(f"WARNING: {len(unverified)} sources still unverified:\n  - " + "\n  - ".join(sorted(unverified)))


def flat(s):
    """A site's cards in both views, each upland variant as its own card."""
    return [v for c in s["cards"] + s["elnino"]["cards"] for v in (c["variants"].values() if "variants" in c else [c])]


def test_seed_check():
    clim = {"rain_mm": [0] * 12, "et0_mm": [100] * 12, "hot_days": [2] * 12}
    # hot days are summed over the months of the chosen sowing window (Jan-Feb here: 2 + 2)
    assert build.seed_check_one("mungbean", [55, 59], clim, {"months": [3]})["hot_days"] == 4.0
    # missing duration_days -> None
    assert build.seed_check_one("watermelon", None, clim, {"months": [3]}) is None
    # March-salt boundary: from Jan (s = 1), 59 days (31 + 28) stays in Jan-Feb [1, 2]; 60 days reaches March [1, 2, 3]
    assert build.seed_window(1, 59) == [1, 2] and build.seed_window(1, 60) == [1, 2, 3]
    s59 = build.seed_check_one("mungbean", [55, 59], clim, {"months": [3]})
    s60 = build.seed_check_one("mungbean", [55, 60], clim, {"months": [3]})
    assert s59["sow_from"] == 4 and s59["sow_by"] == 1 and s59["harvest_by"] == 2 and s59["ok"] is True
    assert s60["sow_from"] == 4 and s60["sow_by"] == 12 and s60["harvest_by"] == 1 and s60["ok"] is True
    # Vĩnh Châu (salt Jan-May = [1..5]): a 95-105 day crop (max 105) is safe Jun-Sep (sow_by = 9 -> Sep-Dec [9, 10, 11, 12], 122 days); Oct overlaps Jan
    vc = {"months": [1, 2, 3, 4, 5]}
    assert build.seed_window(9, 105) == [9, 10, 11, 12] and 1 in build.seed_window(10, 105)
    r_vc = build.seed_check_one("rice", [95, 105], clim, vc)
    assert r_vc == {"sow_from": 6, "sow_by": 9, "harvest_by": 12,
                    "water_mm": sum(build.water_need(["-"] * 8 + ["R1"] * 4, clim)), "hot_days": 8.0, "ok": True}  # Sep-Dec: 4 x 2
    # no safe window -> ok = False and all other fields None
    none_ok = build.seed_check_one("rice", [90, 100], clim, {"months": list(range(1, 11))})
    assert none_ok == {"sow_from": None, "sow_by": None, "harvest_by": None, "water_mm": None, "ok": False}
    # split salt months (e.g. [3, 9] with [90, 100] days) must return one contiguous safe run, and every advertised start in sow_from..sow_by (including Dec->Jan wrap) must have zero salt overlap
    span = lambda a, b: [a] if a == b else [(a - 1 + k) % 12 + 1 for k in range((b - a) % 12 + 1)]
    split = build.seed_check_one("rice", [90, 100], clim, {"months": [3, 9]})
    assert split["ok"] is True and (split["sow_from"], split["sow_by"]) in ((4, 5), (10, 11)), split
    for r, sal_m in ((s59, [3]), (s60, [3]), (r_vc, [1, 2, 3, 4, 5]), (split, [3, 9])):
        for s in span(r["sow_from"], r["sow_by"]):
            assert not (set(build.seed_window(s, 59 if r is s59 else 60 if r is s60 else 105 if r is r_vc else 100)) & set(sal_m)), (s, r)


def test_scripts_print_utf8():
    for p in build.HERE.glob("*.py"):
        t = p.read_text(encoding="utf-8")
        assert 'if __name__ == "__main__":' not in t or 'reconfigure(encoding="utf-8")' in t, p.name
        assert p.name == "test_build.py" or "CLAUDE.md" not in t, p.name


@contextlib.contextmanager
def _raises(exc):
    try:
        yield
    except exc:
        return
    raise AssertionError(f"{exc.__name__} not raised")


def test_hls_clear_dates():
    """The Fmask and encoding helpers the pin search (appeears.py find-hls) uses."""
    assert hls.clear(0) and hls.clear(32) and not hls.clear(2) and not hls.clear(4) and not hls.clear(8) and not hls.clear("")  # bits 1-3 are cloud; water (bit 5) is kept
    # AppEEARS's real export: scaled NDVI with the raw fill code -19999 is scaled, and the fill is no data
    assert hls.detect_encoding(["-19999.0", "0.5449"]) == "scaled" and hls.scaled_ndvi("-19999.0", "scaled") is None
    assert hls.scaled_ndvi(12000) is None and hls.scaled_ndvi("") is None and hls.scaled_ndvi(1.2, "scaled") is None  # out of -1..1, empty
    for fill in (-19999, -9999):  # both raw no-data codes never count
        assert hls.scaled_ndvi(fill) is None and hls.scaled_ndvi(fill, "scaled") is None
    # every pin gets nine points about 30 m apart, ids unique and alphanumeric
    site = next(s for s in appeears.SITES if s["id"] == "vinh_chau")
    pts = hls.points(site)
    assert len(pts) == 9 and len({p["id"] for p in pts}) == 9 and all(p["id"].isalnum() for p in pts)
    assert all(0.02 < appeears.km(site["lat"], site["lon"], p["latitude"], p["longitude"]) < 0.05 for p in pts[1:])


def test_merge_csv_joins_products():
    """AppEEARS bundles one CSV per product; merged, each (ID, Date) row has every product's columns, blanks where absent."""
    a = "ID,Date,HLSL30_020_Fmask\nvP0,2020-01-01,0\nvP0,2020-01-02,2\n"
    b = "ID,Date,HLSL30_VI_020_NDVI\nvP0,2020-01-01,5000\n"
    rows = list(csv.DictReader(io.StringIO(appeears.merge_csv([a, b]))))
    assert rows == [{"ID": "vP0", "Date": "2020-01-01", "HLSL30_020_Fmask": "0", "HLSL30_VI_020_NDVI": "5000"},
                    {"ID": "vP0", "Date": "2020-01-02", "HLSL30_020_Fmask": "2", "HLSL30_VI_020_NDVI": ""}]


def test_hls_rice_stats():
    rice = [(0.2, 1)] + [(0.3, 0)] * 4 + [(0.85, 0)] * 5   # dips and one flooded date, peaks 0.85
    pond = [(0.1, 1)] * 6 + [(0.5, 0)] * 4                  # Vinh Chau-like: low peak, mostly water
    trees = [(0.6, 0)] * 2 + [(0.8, 0)] * 8                  # dike trees: green all year, never dips
    assert hls.rice_stats(rice) == (0.85, 0.2, 0.1) and hls.rice_stats(pond) == (0.5, 0.1, 0.6) and hls.rice_stats([]) == (0.0, 0.0, 1.0)
    assert hls.is_rice(*hls.rice_stats(rice)) and not hls.is_rice(*hls.rice_stats(pond)) and not hls.is_rice(*hls.rice_stats(trees))


def test_hls_encoding():
    """Raw int16 1 is 0.0001, a scaled 1 is 1.0; the encoding is given, never guessed from the cell (gpt, #59)."""
    assert hls.scaled_ndvi(1, "raw") == 0.0001 and hls.scaled_ndvi(1, "scaled") == 1.0 and hls.scaled_ndvi(-1, "scaled") == -1.0
    assert hls.detect_encoding(["1", "3000"]) == "raw" and hls.detect_encoding(["1", "0.52"]) == "scaled"
    with _raises(ValueError):  # a file of only 0 / 1 / -1 cannot say which encoding it is
        hls.detect_encoding(["1"])
    with _raises(ValueError):  # raw and scaled values in one file
        hls.detect_encoding(["3000", "0.52"])


def _hls_series(per_year, month=3):
    """per_year: {year: [values of that year's clear dates in `month`]} -> series; years are written as if RECENT were 2016-2025 and move with it."""
    roll = build.PERIOD[1].year - 2025
    return {f"{y + roll}-{month:02d}-{1 + 3 * i:02d}": v for y, vs in per_year.items() for i, v in enumerate(vs)}


def test_hls_check_bare_rule():
    green, low = 0.7, 0.1
    check = lambda per_year, modis=(): build.hls_check(_hls_series(per_year), modis)
    # 4 covered years: unknown, even if all are bare; 5 covered: decided
    r = check({y: [low] for y in range(2016, 2020)})
    assert 3 in r["unknown_months"] and 3 not in r["bare_months"] and r["years_covered_per_month"][2] == 4
    assert 3 in check({y: [low] for y in range(2016, 2021)})["bare_months"]
    # strict majority: 3 bare of 5 covered is bare; 3 of 6 is not; 4 of 6 is
    five = {2016: [low], 2017: [low], 2018: [low], 2019: [green], 2020: [green]}
    assert 3 in check(five)["bare_months"]
    six = {**five, 2021: [green]}
    assert 3 not in check(six)["bare_months"] and 3 not in check(six)["unknown_months"]
    assert 3 in check({**six, 2020: [low]})["bare_months"]
    # a year-month votes once with the MEAN of its dates: three dates (0.1, 0.1, 0.8) average 0.33, not bare; pooling dates would say bare
    assert 3 not in check({y: [0.1, 0.1, 0.8] for y in range(2016, 2021)})["bare_months"]
    # no value is borrowed from a neighbouring month: Feb and Apr data never make March covered
    s = {**_hls_series({y: [low] for y in range(2016, 2021)}, 2), **_hls_series({y: [low] for y in range(2016, 2021)}, 4)}
    r = build.hls_check(s, [2])
    assert r["years_covered_per_month"][2] == 0 and 3 in r["unknown_months"] and 2 in r["bare_months"] and 4 in r["bare_months"]
    assert r["modis_bare_months"] == [2]
    # clear dates per month: average over the 10 years, a year with none counts as 0; dates outside the RECENT seasons are ignored
    r = check({y: [green, green] for y in range(2016, 2021)})
    assert r["clear_dates_per_month"][2] == 1.0 and r["years_covered_per_month"][2] == 5
    assert build.hls_check({"2013-03-01": low, f"{build.PERIOD[1].year + 1}-03-01": low})["years_covered_per_month"] == [0] * 12
    assert build.hls_check({})["unknown_months"] == list(range(1, 13))


def test_profit_range():
    """Every card with an income score carries profit_range: lowest <= median <= highest yearly profit (M ₫/ha);
    the median is the same number the income line uses, and 3 rice crops is the README baseline (≈ 92.9)."""
    d = json.loads((pathlib.Path(__file__).resolve().parents[1] / "docs/data/sites.json").read_text(encoding="utf-8"))
    def cards(view):
        for c in view["cards"]:
            yield from (c["variants"].values() if "variants" in c else [c])
    for s in d["sites"]:
        for view in (s, s["elnino"]):
            for c in cards(view):
                pr = c.get("profit_range")
                if c["scores"].get("income") is None:
                    assert pr is None, (s["id"], c["id"])
                    continue
                assert pr and pr["lo"] <= pr["mid"] <= pr["hi"] and pr["n"] >= 1, (s["id"], c["id"], pr)
    r3 = next(c for c in d["sites"][0]["cards"] if c["id"] == "rice3")
    assert r3["profit_range"]["mid"] == 92.9, r3["profit_range"]


def test_pest_sources():
    P = build.PESTS
    assert P["rice"]["points"] == [[20, 0], [25, 1], [30, 1], [35, 0]]
    assert P["shrimp"]["floor"] == 0.5 and "cold_drop_c" not in P["shrimp"] and P["shrimp"]["hot_c"] == 35
    assert P["break_weight"] == 0.5 and set(P["upland"]) == {"watermelon", "maize", "mungbean"}
    srcs = [P["rice"]["source"], *P["shrimp"]["sources"], *(u["source"] for u in P["upland"].values())]
    assert all(s["title"] and s["url"].startswith("http") and s["note"] for s in srcs)
    assert P["rice"]["source"]["verified"]   # Horgan et al. 2020 was checked against its text
    assert all(u["pest"]["en"] and u["pest"]["vi"] for u in P["upland"].values())


def weather_fixture(tmax=30, tmin=24, et0=4, land=30):
    """Two seasons (Dec 2000 - Nov 2001, Dec 2001 - Nov 2002) of constant ERA5 days, in fetch_era5's file layout."""
    days = [date(2000, 12, 1) + timedelta(days=i) for i in range(730)]
    return {"daily": {"time": [d.isoformat() for d in days], "tmax": [tmax] * 730, "tmin": [tmin] * 730, "et0": [et0] * 730, "tmax_land": [land] * 730}}


def test_era5_climate():
    rain = {f"{y}-{m:02d}": 100 for y in (2000, 2001, 2002) for m in range(1, 13)}
    w = weather_fixture()
    d = w["daily"]
    i = d["time"].index("2001-07-10")          # July 2001: 3 hot ERA5-Land days, one of them ERA5-Land null in July 2002
    for k in range(i, i + 3):
        d["tmax_land"][k] = 35.0
    d["tmax"][i] = 40.0                         # ERA5 tmax alone never makes a heat day
    d["tmax_land"][d["time"].index("2002-07-10")] = None
    d["tmax_land"][d["time"].index("2002-07-11")] = 35.0
    c = build.climate(w, None, rain)
    assert c["et0_mm"][6] == 124 and c["et0_mm"][1] == 112 and c["et0_mm"][0] == 124   # 4 mm x days in the month
    assert c["hot_days"][6] == 2.0              # (3 + 1 days) / 2 seasons; a null ERA5-Land day is not counted, not filled from ERA5
    assert c["hot_days"][0] == 0.0 and c["tmean_c"][0] == 27.0   # (30 + 24) / 2
    assert c["tmax_c"][6] == 30.2               # mean of (30 x 30 + 40) / 31 and 30
    assert set(c) == {"rain_mm", "rain_min_mm", "rain_max_mm", "et0_mm", "tmax_c", "hot_days", "tmean_c"}   # no cold_days: the rule is gone
    d["et0"][d["time"].index("2001-07-12")] = None                     # a day missing ERA5 values is skipped
    assert build.climate(w, None, rain)["et0_mm"][6] == round((30 * 4 + 31 * 4) / 2)


def test_weather_files_complete():
    import sites
    for p in sites.points():
        w = build.read_weather(p["id"])
        d = w["daily"]
        assert w["source"]["title"] == "ERA5 / ERA5-Land (Copernicus Climate Change Service, ECMWF) via Open-Meteo"
        assert d["time"][0] == "2000-12-01" and d["time"][-1] >= build.PERIOD[1].isoformat(), (p["id"], d["time"][0], d["time"][-1])
        assert all(len(d[k]) == len(d["time"]) for k in ("tmax", "tmin", "et0", "tmax_land"))
        for k in ("tmax", "tmin", "et0", "tmax_land"):   # a sea cell has no ERA5-Land: it must fail here, not be filled from ERA5
            assert any(v is not None for v in d[k]), (p["id"], k, "series is empty")
        period = [i for i, t in enumerate(d["time"]) if build.PERIOD[0].isoformat() <= t <= build.PERIOD[1].isoformat()]
        assert all(d[k][i] is not None for k in ("tmax", "tmin", "et0", "tmax_land") for i in period), p["id"]


def test_shrimp_pressure_has_no_cold_rule():
    clim = {"tmean_c": [27.0] * 12, "hot_days": [0.0, 15.5] + [0.0] * 10}
    rot = {"months": ["S"] * 12}
    pr = build.pest_pressure(rot, clim)
    assert pr[0] == 0.5 and abs(pr[1] - (0.5 + 0.5 * 15.5 / 28)) < 1e-9   # floor + (1 - floor) x hot days / days in the month
    assert "cold_days" not in build.climate(weather_fixture(), None, {f"{y}-{m:02d}": 1 for y in (2000, 2001, 2002) for m in range(1, 13)})


def test_provinces_table():
    import sites
    # THE scope check (edit here when the area changes): the 6 southern provinces of 34 since 1 Jul 2025, 14 former provinces once each
    ids = [p["id"] for p in sites.PROVINCES]
    former = [f["id"] for p in sites.PROVINCES for f in p["former"]]
    assert len(ids) == len(set(ids)) == 6 and len(former) == len(set(former)) == 14, (len(ids), len(former))
    count = {r: sum(p["region"] == r for p in sites.PROVINCES) for r in sites.REGIONS}
    assert count == {"southeast": 1, "mekong_delta": 5}, count
    for p in sites.PROVINCES:
        own = [f for f in p["former"] if f["id"] == p["id"]]
        assert len(own) == 1 and (own[0]["lat"], own[0]["lon"]) == (p["lat"], p["lon"]), p["id"]  # the pin is its own former point
        assert p["name"]["en"] and p["name"]["vi"] and all(f["name"]["en"] and f["name"]["vi"] for f in p["former"])
        assert 8 < p["lat"] < 24 and 102 < p["lon"] < 110 and all(8 < f["lat"] < 24 and 102 < f["lon"] < 110 for f in p["former"]), p["id"]
    for p in sites.PROVINCES:  # a pin belongs to the province that holds its former province
        assert p["areas"] == [s["id"] for s in sites.SITES if s["former"] in {f["id"] for f in p["former"]}], p["id"]
    assert next(p for p in sites.PROVINCES if p["id"] == "can_tho")["areas"] == ["vinh_chau", "tran_de", "my_xuyen", "long_phu", "nga_nam"]  # former Sóc Trăng
    pts = [x["id"] for x in sites.points()]
    assert len(pts) == len(set(pts)) == len(sites.SITES) + len(former) and set(former) <= set(pts)


def test_province_helpers():
    # averages month by month; rain/ET0 stay whole mm, the rest one decimal
    a = {"rain_mm": [10] * 12, "et0_mm": [100] * 12, "tmax_c": [30.0] * 12}
    b = {"rain_mm": [11] * 12, "et0_mm": [103] * 12, "tmax_c": [31.5] * 12}
    m = build.mean_climate([a, b])
    assert m["rain_mm"][0] == 10 and m["et0_mm"][0] == 102 and m["tmax_c"][0] == 30.8 and isinstance(m["et0_mm"][0], int), m
    # every point needs its own CHIRPS rain: a missing one stops the build instead of borrowing a neighbour's
    assert build.point_rain({"x": {"2001-01": 10}}, "x") == {"2001-01": 10}
    try:
        build.point_rain({}, "z")
        raise AssertionError("missing rain must raise")
    except ValueError:
        pass
    # soil re-sampled near a town pin says how far away it is; soil at the pin itself has no distance
    import sites
    for pt in sites.points():
        f = build.RAW / f"soil_{pt['id']}.json"
        raw = json.loads(f.read_text(encoding="utf-8"))
        v = build.point_soil(pt["id"])
        if raw.get("sample"):
            assert v and v["km"] == raw["sample"]["km"] and 0 < v["km"] <= 15, pt["id"]
        elif v:
            assert "km" not in v


def test_unknown_salinity():
    sal = salinity.unknown()
    assert sal["level"] == build.UNKNOWN and sal["months"] == [] and sal["estimate"] is True
    clim = {"rain_mm": [100] * 12, "et0_mm": [120] * 12, "hot_days": [3] * 12}
    rice3 = next(r for r in build.ROTATIONS if r["id"] == "rice3")
    score, w = build.score_weather_salt(rice3, clim, sal)
    assert score is None and w["parts"]["salt"] is None and w["parts"]["canal"] is None  # never a salt-free 5.0
    assert w["hot_days"] == 33 and w["parts"]["heat"] == 1.0  # 11 crop months x 3 = 33 hot days >= HEAT_REF 30 -> heat part 1.0
    sm = build.summary(dict(clim, rain_min_mm=[0] * 12, rain_max_mm=[0] * 12), None, sal)
    assert sm[1]["salt"] and "no estimate" in sm[1]["en"] and "chưa có ước tính" in sm[1]["vi"] and "satellite" in sm[1]["en"]
    level, why = build.confidence(rice3, None, sal, False)
    assert any("No salinity estimate" in x["en"] for x in why) and level == "low", (level, why)


def test_provinces_output():
    import sites
    assert "provinces" not in json.loads(build.OUT.read_text(encoding="utf-8"))  # the app's file stays as it was
    d = json.loads(build.PROV_OUT.read_text(encoding="utf-8"))  # written by test_sites_json_contract
    assert [p["id"] for p in d["provinces"]] == [p["id"] for p in sites.PROVINCES] and set(d["regions"]) == set(sites.REGIONS)
    assert d["sources"][d["region_src"][0]]["title"] == sites.REGION_SRC["title"]
    # its own numbered source list: every source cited, every citation real
    text = build.PROV_OUT.read_text(encoding="utf-8")
    refs = [i for m in re.finditer(r'"(?:src|cal_src|chart_src|soil_src|region_src|elnino_src|ndvi_src|outline_src|salt_src|rain_check_src)":\s*\[([^\]]*)\]', text) for i in json.loads("[" + m.group(1) + "]")]
    assert set(refs) == set(range(len(d["sources"]))) and "url" not in json.dumps(d["provinces"]) + json.dumps(d["places"])
    vi = re.findall(r'"vi":\s*"((?:[^"\\]|\\.)*)"', text)
    assert vi and not [v for v in vi if re.search(r"\d\.\d(?!\d\d(?!\d))", v)], "Vietnamese text must use decimal commas"
    for p in d["provinces"]:
        assert len(p["climate"]["rain_mm"]) == 12 and len(p["elnino"]["climate"]["rain_mm"]) == 12
        assert p["points"]["weather"] == p["points"]["rain"] == [f["id"] for f in p["former"]] and set(p["points"]["soil"]) <= set(p["points"]["weather"])
        assert p["salinity"]["level"] == "unknown" and p["salinity"]["estimate"] is True
        assert (p["soil"] is None) == (not p["points"]["soil"])
        assert p["scored"] == (p["region"] == "mekong_delta") and bool(p["cards"]) == p["scored"] and bool(p["elnino"]["cards"]) == p["scored"]
        assert (p["not_scored"] is None) == p["scored"]
        for sm in (p["summary"], p["elnino"]["summary"]):
            salt = sm[1] if p["scored"] else sm[0]  # outside the Delta the winter-spring (Delta calendar) line is left out
            assert [x for x in sm if x.get("salt")] == [salt] and "no estimate" in salt["en"]
        for c in flat(p):
            assert c["scores"]["salt"] is None and c["confidence"] == "low", (p["id"], c["id"])
            assert all(1 <= v <= 5 for v in c["scores"].values() if v is not None)
            assert any(x["en"].startswith("Weather & salt not scored") for x in c["why"]), (p["id"], c["id"])
            if c.get("needs_brackish"):
                assert any("before stocking shrimp" in r["en"] for r in c["risks"]) and not c["not_here"]
    assert sum(p["scored"] for p in d["provinces"]) == 5
    # every one of the 14 province points has its own model
    places = d["places"]
    assert [x["id"] for x in places] == [f["id"] for p in sites.PROVINCES for f in p["former"]]
    region = {p["id"]: p["region"] for p in sites.PROVINCES}
    for x in places:
        assert x["region"] == region[x["province"]] and x["own"] == (x["id"] == x["province"]), x["id"]
        assert len(x["climate"]["rain_mm"]) == 12 and len(x["elnino"]["climate"]["rain_mm"]) == 12 and x["rain_check"]
        assert (x["ndvi"] is not None) == (build.RAW / f"ndvi_{x['id']}.json").exists(), x["id"]
        if x["ndvi"]:  # a town or water pixel is kept for display but never feeds the summary or the cards
            assert x["ndvi"]["farmland"] == (max(x["ndvi"]["monthly"]) >= build.FARM_NDVI)
            assert any("MODIS" in s["en"] for s in x["summary"]) == x["ndvi"]["farmland"], x["id"]
        # outside the Delta no line uses the Delta's rice calendar
        assert x["scored"] or not any("Winter–spring" in s["en"] for s in x["summary"] + x["elnino"]["summary"]), x["id"]
        assert x["scored"] == (x["region"] == "mekong_delta" or x["id"] in sites.SCORED_PLACES) and bool(x["cards"]) == x["scored"] == bool(x["elnino"]["cards"])
        sal, sal_e = x["salinity"], x["elnino"]["salinity"]
        assert (sal["level"] == "unknown") == (sal_e["level"] == "unknown"), x["id"]
        if sal["level"] != "unknown":  # nearest KTTV station within SALT_EST_KM: an estimate naming the station and its distance
            assert sal["station"] == sal_e["station"] and sal["km"] <= build.SALT_EST_KM and sal["max_ppt"] is not None, x["id"]
            assert ("far_km" in sal) == ("far_km" in sal_e) == (sal["km"] > build.SALT_KM), x["id"]
            assert all(c["confidence"] == "low" for c in flat(x)) or "far_km" not in sal, x["id"]  # 25-50 km: always Low
            salt = [s for s in x["summary"] if s.get("salt")] + [s for s in x["elnino"]["summary"] if s.get("salt")]
            assert all(sal["station"] in s["en"] and f"{build.km_text(sal['km'])} km" in s["en"] and sal["station"] in s["vi"] for s in salt), x["id"]
            assert all(c["scores"]["salt"] is not None for c in flat(x)), x["id"]
            continue
        for c in flat(x):  # no salinity estimate: low, except the bare Feb-Apr bonus MODIS can give (confidence())
            ok = ("low", "medium") if x["ndvi"] and x["ndvi"]["farmland"] and c["id"] in ("rice_upland", "salt_tolerant") else ("low",)
            assert c["scores"]["salt"] is None and c["confidence"] in ok, (x["id"], c["id"], c["confidence"])
    # the 5 Sóc Trăng areas drawn inside the Vietnam map: salt is always an estimate, from the same stations as sites.json
    app = {s["id"]: s for s in json.loads(build.OUT.read_text(encoding="utf-8"))["sites"]}
    assert [s["id"] for s in d["pins"]] == list(app) and d["salt_src"]
    for s in d["pins"]:
        assert s["salt"]["estimate"] is True and s["salt"]["max_ppt"] == app[s["id"]]["salinity"]["max_ppt"] and s["salt"]["level"] == app[s["id"]]["salinity"]["level"]
    assert sum(x["own"] for x in places) == len(sites.PROVINCES)
    long_an, tay_ninh = (next(x for x in places if x["id"] == i) for i in ("long_an", "tay_ninh"))
    assert long_an["scored"] and long_an["cards"] and not tay_ninh["scored"] and not tay_ninh["cards"]


def test_long_an_station():
    d = json.loads(build.PROV_OUT.read_text(encoding="utf-8"))
    long_an = next(x for x in d["places"] if x["id"] == "long_an")
    assert long_an["salinity"]["station"] == "Tân An"   # its own nearest station, never Cát Lái (outside the area)


def test_area():
    """The app's area comes from sites.PROVINCES alone: sites.json bounds fit the outlines (at most 0.3° to spare per side),
    and the salinity stations are the bulletin stations inside the outlines (Cát Lái, TP. Hồ Chí Minh, is not)."""
    rings = salinity.DATA["area"]
    box = json.loads(build.OUT.read_text(encoding="utf-8"))["bounds"]
    ext = {"w": min(x for r in rings for x, _ in r), "e": max(x for r in rings for x, _ in r),
           "s": min(y for r in rings for _, y in r), "n": max(y for r in rings for _, y in r)}
    assert box["w"] <= ext["w"] and box["s"] <= ext["s"] and box["e"] >= ext["e"] and box["n"] >= ext["n"], (box, ext)
    assert all(abs(box[k] - ext[k]) <= 0.3 for k in box), (box, ext)
    assert "Cát Lái" not in salinity.bulletin_stations(salinity.DATA) and "Tân An" in salinity.bulletin_stations(salinity.DATA)


def test_no_orphans():
    """data/raw holds only what the app's area needs (sites.points())."""
    import sites
    ids = {p["id"] for p in sites.points()}
    per_point = [f for f in build.RAW.iterdir() if re.match(r"(era5|soil|ndvi|hls)_", f.name)]
    assert not [f.name for f in per_point if f.name.split("_", 1)[1].split(".")[0] not in ids]
    assert set(json.loads((build.RAW / "chirps.json").read_text(encoding="utf-8"))) == ids


def test_communes():
    """docs/data/communes.json: the 555 Delta communes of pipeline/make_communes.py, islands included, old Tây Ninh left out."""
    data = json.loads((build.ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))
    com = data["communes"]
    assert "COD-AB" in data["src"]["title"] and len(com) == 555
    by_province = {p: sum(c["province"] == p for c in com.values()) for p in {c["province"] for c in com.values()}}
    assert by_province == {"an_giang": 102, "ca_mau": 64, "can_tho": 103, "dong_thap": 102, "tay_ninh": 60, "vinh_long": 124}
    assert len({(c["province"], c["name"]) for c in com.values()}) == 555  # a picker can tell them apart by name
    rings = {i: [make_outlines.ring_pts(data["arcs"], r) for r in c["rings"]] for i, c in com.items()}
    for i, c in com.items():
        assert rings[i] and all(len(set(map(tuple, r))) >= 3 for r in rings[i]), i
        assert make_outlines.inside(c["lon"], c["lat"], rings[i]), i
        assert all(103.1 <= x <= 106.85 and 8.3 <= y <= 11.1 for r in rings[i] for x, y in r), i  # nothing outside the Delta
    assert com["VNM.012.001"]["name"] == "Phú Quốc"
    raw = json.loads(gzip.decompress((build.ROOT / "data" / "raw" / "adm2_vnm_delta.geojson.gz").read_bytes()))
    for f in raw["features"]:  # the point is in the commune before simplifying too: data is read there
        c = com[f["properties"]["adm2_pcode"]]
        assert make_outlines.inside(c["lon"], c["lat"], make_outlines.rings_of(f["geometry"])), c["name"]
    for s in build.SITES:  # a saved field on a pin moves to exactly one commune
        assert sum(make_outlines.inside(s["lon"], s["lat"], r) for r in rings.values()) == 1, s["id"]


def test_oldnames():
    """docs/data/oldnames.json (pipeline/make_oldnames.py): pre-July-2025 names of the Delta communes."""
    data = json.loads((build.ROOT / "docs" / "data" / "oldnames.json").read_text(encoding="utf-8"))
    com = json.loads((build.ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    assert set(data["communes"]) == set(com)
    for i, c in data["communes"].items():
        assert c["in"] and all(n in data["districts"] for n in c["in"]), com[i]["name"]
    assert sum("old" not in c for c in data["communes"].values()) == 19  # the communes the resolutions left as they were
    tran_de = next(c for i, c in data["communes"].items() if com[i]["name"] == "Trần Đề")
    assert tran_de == {"old": ["Thị trấn Trần Đề", "Xã Đại Ân 2", "Xã Trung Bình"], "in": ["Huyện Trần Đề"]}
    former = {f["id"] for p in build.PROVINCES for f in p["former"]} - {"tay_ninh"}
    assert set(data["districts"].values()) == former  # the 13 former Delta provinces


def test_floods():
    """data/raw/floods.json (pipeline/floods.py): every commune has Aug-Dec flood shares or none, and the quarter cut-off
    gives the months seen on the map it was chosen from."""
    com = json.loads((build.ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    data = json.loads((build.ROOT / "data" / "raw" / "floods.json").read_text(encoding="utf-8"))
    shares = data["communes"]
    assert data["months"] == floods.MONTHS and set(shares) == set(com)
    assert all(v is None or (len(v) == 7 and all(0 <= s <= 1 for s in v)) for v in shares.values())
    by_name = {(c["province"], c["name"]): floods.flood_months(shares[i]) for i, c in com.items()}
    assert by_name["tay_ninh", "Vĩnh Hưng"] == [9, 10, 11]  # the Plain of Reeds floods every year
    assert by_name["vinh_long", "Ba Tri"] == []             # the coast does not
    assert floods.flood_months(None) is None and floods.flood_months([0, 0, 0.249, 0.25, 0, 0, 0]) == [9]
    # water already there in June and July is ponds or channels, not a season of flood: no advice
    assert floods.flood_months([0.3, 0.2, 0.4, 0.4, 0.4, 0, 0]) is None and floods.flood_months([0.3, 0.1, 0.4, 0, 0, 0, 0]) == [8]
    assert floods.flood_months([0.3, 0.3, 0.1, 0, 0, 0, 0]) == []  # nothing to withdraw: it does not flood
    assert by_name["vinh_long", "Chợ Lách"] is None
    x, y = floods.utm48(np.array([105.0, 106.0]), np.array([10.0, 10.0]))  # WGS84 meridian arc to 10 N: 1,105,855 m
    assert abs(x[0] - 500000) < 1 and abs(y[0] - 1105855 * 0.9996) < 2 and abs(x[1] - 609600) < 100
    square = [np.array([(0, 0), (4, 0), (4, 4), (0, 4)]), np.array([(1, 1), (3, 1), (3, 3), (1, 3)])]  # with a hole
    rows, cols = floods.pixels(square, (4, 4), 0, 4, 1)
    assert len(rows) == 12 and (1, 1) not in set(zip(rows.tolist(), cols.tolist()))
    months = [floods.flood_months(v) for v in shares.values()]
    assert 160 <= sum(bool(m) for m in months) <= 185 and 120 <= sum(m is None for m in months) <= 140


def test_cell_weather():
    """data/raw/cell_weather.json.gz (pipeline/fetch_cells.py): every commune has its two grid cells over the whole PERIOD,
    and where a pin's API weather used the same ERA5 cell, the sums computed here agree with it."""
    # FAO-56 example 19: 16.22 N, 16.25 W, 1 October, the hour 15:00-16:00 UTC: Ra = 3.54 MJ/m2
    hour = np.array([np.datetime64("2001-10-01T16", "h").astype(int)])
    assert abs(fetch_cells.radiation_outside(hour, np.array([16.2167]), np.array([-16.25]))[0, 0] - 3.543) < 0.03
    data = json.loads(gzip.decompress(fetch_cells.OUT.read_bytes()))
    com = json.loads((build.ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    assert set(data["communes"]) == set(com) and data["source"]["hot_c"] == build.PESTS["shrimp"]["hot_c"]
    have = sorted(next(iter(data["era5"].values())))
    # PERIOD rolls on with the pins' refresh; this file is refetched by hand, so only ask for the months it holds
    assert have[-1] >= "2025-11" and not any(fetch_cells.gaps(data[k][c], f"{have[-1]}-28")
                                             for k in ("era5", "era5_land") for c in data[k])
    start, end = build.PERIOD
    months = [m for m in have if f"{start:%Y-%m}" <= m <= f"{end:%Y-%m}"]
    for era5, land in data["communes"].values():
        assert era5 in data["era5"] and land in data["era5_land"], (era5, land)
    assert fetch_cells.final("year_2001", date(2026, 1, 1)) and fetch_cells.final("chunk_904", date(2026, 1, 1))
    assert not fetch_cells.final("chunk_990", date(2026, 12, 20))
    sea = set(data["source"]["era5_sea"])
    checked = 0
    for p in build.sites.points():  # the same coarse cell as the API picks, land before sea
        w = build.read_weather(p["id"])
        rows, cols = fetch_cells.box(0.25)
        land = np.array([[fetch_cells.cell_key("copernicus_era5", (r, c)) not in sea for c in range(cols.stop - cols.start)]
                         for r in range(rows.stop - rows.start)])
        mine = fetch_cells.cell_key("copernicus_era5", fetch_cells.nearest("copernicus_era5", p["lat"], p["lon"], land))
        assert mine == "{:.2f},{:.2f}".format(*w["source"]["cells"]["era5"]), (p["id"], mine)
        lat, lon = w["source"]["cells"]["era5"]
        ours = data["era5"].get(f"{lat:.2f},{lon:.2f}")
        if not ours:
            continue
        checked += 1
        api = {}
        for i, d in enumerate(w["daily"]["time"]):
            if d[:7] not in months:
                continue
            s = api.setdefault(d[:7], [0, 0, 0])
            s[0] += w["daily"]["et0"][i]
            s[1] += w["daily"]["tmax"][i]
            s[2] += (w["daily"]["tmax_land"][i] or 0) >= data["source"]["hot_c"]
        for m in months:  # month by month, so a shifted or misread archive file cannot average out
            days, et0, tmax, _ = ours[m]
            assert abs(et0 / api[m][0] - 1) < 0.02 and abs(tmax - api[m][1]) / days < 0.3, (p["id"], m, ours[m], api[m])
        a, b = w["source"]["cells"]["era5_land"]
        hot = data["era5_land"].get(f"{a:.2f},{b:.2f}")
        if hot:  # a few days fewer than the API, which warms low ground a little for its height
            n = sum(api[m][2] for m in months)
            assert abs(sum(hot[m] for m in months) - n) <= 0.15 * n + 3, (p["id"], n)
    assert checked >= 10, checked


def test_flood_plan():
    """In a commune that floods, the two-crop rice plan is offered to everyone and keeps its rice out of the flood months;
    elsewhere, and for a flood lasting into December (no published calendar fits), rotations stay as they are."""
    rots = {r["id"]: r for r in json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"]}
    ca_mau = rots["rice2"]["official_tran_van_thoi"]["communes"]
    for flood in ([8], [9, 10], [8, 9, 10], [11], [10, 11], [9, 11], [8, 9, 10, 11]):
        # the high-salt calendars have rice to August or September (no such commune floods that early today; test_commune_places would catch one)
        high = [] if {8, 9} & set(flood) else [("c", "high"), (ca_mau[0], "high")]
        for site, salt in [("c", "medium"), *high]:
            got = build.after_flood(rots["rice2"], flood, site, salt)
            months = build.with_local_calendar(got, site)["months"]
            rot = build.with_local_calendar(got, site)
            assert got["kind"] == "alt" and months.count("R1") == months.count("R2") == 4, (flood, site, months)
            # only an official calendar may put rice in a flood month, and only winter-spring rice
            assert not [m for m in flood if months[m - 1] != "-" and not (rot.get("official") and months[m - 1] == "R1")], (flood, site, months)
    start = lambda site, salt: build.with_local_calendar(build.after_flood(rots["rice2"], [10, 11], site, salt), site)["months"].index("R2") + 1
    # high salt: summer-autumn rice waits for May (An Giang), or June where Cà Mau's own calendar says so
    assert (start("c", "medium"), start("c", "high"), start(ca_mau[0], "high")) == (4, 5, 6)
    for flood in (None, [], [8, 9, 10, 11, 12]):
        assert build.after_flood(rots["rice2"], flood, "c", "low") is rots["rice2"]
    assert build.after_flood(rots["rice3"], [11], "c", "low") is rots["rice3"]


def test_commune_land():
    """data/raw/commune_land.json.gz (pipeline/fetch_land.py): monthly CHIRPS rain for every commune, and topsoil where
    SoilGrids has any."""
    data = json.loads(gzip.decompress(fetch_land.OUT.read_bytes()))
    geo = json.loads((build.ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))
    com, months = geo["communes"], data["months"]
    assert set(data["rain"]) == set(data["soil"]) == set(com)
    assert months[0] == "2000-12" and months[-1] >= "2025-11" and not fetch_cells.gaps(months, f"{months[-1]}-28")
    assert all(len(v) == len(months) and all(0 <= x < 2000 for x in v) for v in data["rain"].values())
    got = [v for v in data["soil"].values() if v]
    assert len(got) >= 450 and all(5 <= v["clay_pct"] <= 75 and 3 <= v["soc_g_kg"] <= 250 for v in got), len(got)
    rain = json.loads((build.RAW / "chirps.json").read_text(encoding="utf-8"))
    rings = {i: [make_outlines.ring_pts(geo["arcs"], r) for r in c["rings"]] for i, c in com.items()}
    for s in build.SITES:  # the commune a pin sits in gets about the pin's rain
        i = next((i for i, r in rings.items() if make_outlines.inside(s["lon"], s["lat"], r)), None)
        if i is None:  # a pin outside the Delta's communes
            continue
        both = [(mm, rain[s["id"]][m]) for m, mm in zip(months, data["rain"][i]) if m in rain[s["id"]]]
        ours, pin = map(sum, zip(*both))
        assert abs(ours / pin - 1) < 0.15, (s["id"], ours, pin)  # Giá Rai's commune centre is 10 km toward wetter ground


def test_outlines():
    """docs/app/vn_geo.js: only the new provinces of sites.PROVINCES (COD-AB v02, no former outlines), every point inside its own
    province, and the salt clip's radius in provinces.json equal to the estimate rule."""
    import make_outlines as mo
    import sites
    text = (build.ROOT / "docs" / "app" / "vn_geo.js").read_text(encoding="utf-8")
    g = json.loads(text[text.index("{"):text.rindex("}") + 1])
    rings = lambda rs: [mo.ring_pts(g["arcs"], r) for r in rs]
    assert set(g) == {"src", "arcs", "province"} and set(g["province"]) == {p["id"] for p in sites.PROVINCES}
    assert "COD-AB" in g["src"]["title"]
    for p in sites.PROVINCES:
        for f in p["former"]:
            assert mo.inside(f["lon"], f["lat"], rings(g["province"][p["id"]])), (p["id"], f["id"])
    for p in sites.PROVINCES:
        for sid in p["areas"]:
            s = next(x for x in sites.SITES if x["id"] == sid)
            assert mo.inside(s["lon"], s["lat"], rings(g["province"][p["id"]])), sid
    prov = json.loads((build.OUT.parent / "provinces.json").read_text(encoding="utf-8"))
    assert prov["salt_km"] == salinity.SALT_KM == 25  # the map and its text use "25 km"
    assert mo.dp([(0, 0), (1, 0.0001), (2, 0)], 0.01) == [(0, 0), (2, 0)] and len(mo.dp([(0, 0), (1, 1), (2, 0)], 0.01)) == 3


def test_pin_districts():
    """Every pin has its pre-2025 district outline in docs/app/districts.js (match_salt.py reads them; the app does not load them) and sits inside it."""
    import add_district
    import sites
    body = (build.ROOT / "docs" / "app" / "districts.js").read_text(encoding="utf-8").split("const DISTRICTS = ", 1)[1]
    d = json.loads(body.rstrip().rstrip(";"))
    for s in sites.SITES:
        assert s["id"] in d and (s["former"] == "soc_trang" or make_outlines.inside(s["lon"], s["lat"], [d[s["id"]]])), s["id"]  # a Sóc Trăng pin was moved onto rice and may sit just outside its outline
    sq = {"type": "Polygon", "coordinates": [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]]}  # two districts share a name: the one holding the pin wins
    feats = [{"properties": {"shapeName": "X"}, "geometry": {"type": "Polygon", "coordinates": [[[5, 5], [6, 5], [6, 6], [5, 6], [5, 5]]]}},
             {"properties": {"shapeName": "X"}, "geometry": sq}]
    assert add_district.outline({"id": "p", "lon": 1, "lat": 1}, "X", feats)[0] == [0, 0]


def test_new_pins():
    """The Bạc Liêu, Trà Vinh, Bến Tre and Cà Mau pins sit on rice, under their former province. All but U Minh are within 25 km of a KTTV station with a long record."""
    d = json.loads((build.OUT).read_text(encoding="utf-8"))["sites"]
    assert [s["id"] for s in d][-6:] == ["vinh_loi", "gia_rai", "cau_ke", "ba_tri", "tran_van_thoi", "u_minh"] and all(s["former"] and s["former_name"]["vi"] for s in d)
    assert {s["former"] for s in d[:5]} == {"soc_trang"} and [s["former"] for s in d[5:]] == ["bac_lieu", "bac_lieu", "tra_vinh", "ben_tre", "ca_mau", "ca_mau"]
    for s in d[5:]:
        if s["id"] == "u_minh":  # the nearest long-record station is 45 km away: a distant estimate that caps every card at Low (Ken, 13 Dec 2026)
            assert 25 < s["salinity"]["far_km"] <= 50 and all(c["confidence"] == "low" for c in s["cards"] if c.get("confidence")), s["id"]
        else:
            assert s["salinity"].get("far_km") is None and s["salinity"]["level"] != "unknown", s["id"]  # a station within 25 km, else every card is capped Low
            assert s["salinity"]["seasons"] >= 5 and s["salinity"]["last_year"] > 2022, s["id"]  # a short-record station (Gành Hào, 3 seasons) caps every card at Low
        assert s["hls_check"]["rice_like"] and s["ndvi"] and all(c.get("confidence") or c.get("variants") for c in s["cards"]), s["id"]


def test_kttv_bulletins_by_station():
    b = json.loads((pathlib.Path(__file__).resolve().parent.parent / "data/raw/salinity_kttv_vietnam.json").read_text(encoding="utf-8"))["bulletins"]
    assert len(b) >= 23, len(b)
    assert all(isinstance(v["readings"], dict) and "province" not in v for v in b.values())
    assert all(type(x) is float and x > 0 for v in b.values() for x in v["readings"].values())
    summ = json.loads((pathlib.Path(__file__).resolve().parent.parent / "data/raw/salinity_vietnam_summary.json").read_text(encoding="utf-8"))
    assert all(set(v) == {"river", "readings", "max_ppt", "first", "last"} for v in summ.values()) and "Gò Quao" in summ
    assert {d[:4] for d, v in b.items() if "Gò Quao" in v["readings"]} >= {"2024", "2026"}


def test_kttv_parse_blank():
    p = fetch_salinity_vietnam.parse_float
    assert p("") is None and p("-") is None and p("—") is None and p("10,4") == 10.4


def test_kttv_station_coords():
    root = pathlib.Path(__file__).resolve().parent.parent / "data/raw"
    st = json.loads((root / "kttv_stations.json").read_text(encoding="utf-8"))["stations"]
    b = json.loads((root / "salinity_kttv_vietnam.json").read_text(encoding="utf-8"))["bulletins"]
    names = {n for v in b.values() for n in v["readings"]}
    assert names <= set(st), names - set(st)
    box = build.area_bounds(salinity.DATA["area"])  # the app's own box (Phú Quốc is inside it)
    for n, s in st.items():
        assert box["s"] <= s["lat"] <= box["n"] and box["w"] <= s["lon"] <= box["e"], n
        assert s["source"]["url"] and type(s["approximate"]) is bool and (s["river"] or s.get("from") in salinity.WINDOW_FROM), n


def kttv_raw():
    return json.loads((build.RAW / "salinity_kttv_vietnam.json").read_text(encoding="utf-8"))["bulletins"]


def station_at(name, dlat_km=0.0):
    """(lat, lon) of a KTTV station, moved dlat_km km due south."""
    st = json.loads((build.RAW / "kttv_stations.json").read_text(encoding="utf-8"))["stations"][name]
    return st["lat"] - dlat_km / 111.195, st["lon"]  # 1° of latitude = 6371 km x pi / 180 = 111.195 km


@contextlib.contextmanager
def seasons_to_2026():
    """The hand-checked station figures below are for 1999-2026; the window itself rolls on each July."""
    now, salinity.SALT_SEASONS = salinity.SALT_SEASONS, (1999, 2026)
    try:
        yield
    finally:
        salinity.SALT_SEASONS = now


def test_salt_window():
    assert salinity.SALT_SEASONS[0] == 1999 and salinity.SALT_SEASONS[1] >= 2026
    assert salinity.salt_elnino(2024) and not salinity.salt_elnino(2025) and not salinity.salt_elnino(2026)
    assert salinity.salt_elnino(2016) and not salinity.salt_elnino(2017)  # straight from roni.txt, not limited to PERIOD
    # Trần Đề, checked by hand against salinity_stations.json (1999-2025) and roni.txt: El Niño (Dec-Feb RONI >= 0.5) dry seasons in 1999-2026 are 2003, 2005, 2007, 2010, 2015, 2016, 2019, 2024
    with seasons_to_2026():
        assert salinity.station_salt(salinity.DATA, "tran_de", False) == (24.5, 1999, 2025, 19)
        assert salinity.station_salt(salinity.DATA, "tran_de", True) == (27.0, 2003, 2024, 8)
    s = {x["id"]: x for x in json.loads((build.ROOT / "docs/data/sites.json").read_text(encoding="utf-8"))["sites"]}
    assert s["nga_nam"]["salinity"]["level"] == "low" and s["nga_nam"]["elnino"]["salinity"]["level"] == "low"


def test_digitised_series():
    """Nine stations read off a paper's charts: KTTV stations, 1999-2018, no month, in the merged open series."""
    d = json.loads((build.RAW / "salinity_digitised.json").read_text(encoding="utf-8"))["stations"]
    names = {s["name"] for s in salinity.stations()}
    assert set(d) == {"Gành Hào", "Sông Đốc", "Hòa Bình", "Vàm Kênh", "Hương Mỹ", "Lộc Thuận", "Bình Đại", "Bến Trại", "An Thuận"} and set(d) <= names
    assert all(len(s) >= 14 and all("1999" <= y <= "2018" and 0 < v["ppt"] < 45 and v["month"] is None for y, v in s.items()) for s in d.values())
    assert not set(d) & set(json.loads((build.RAW / "salinity_open_series.json").read_text(encoding="utf-8"))["stations"])
    rec = salinity.station_record(salinity.DATA, "Gành Hào")
    assert len(rec) >= 20 and min(rec) == 1999 and max(rec) >= 2024  # with the 2024-26 bulletins, enough seasons to lift the Low cap
    assert salinity.salt_months(dict(salinity.DATA, bulletins={}), "Gành Hào") == []  # a no-month season never makes a salt month
    for n in ("Hương Mỹ", "Lộc Thuận", "Bình Đại", "Bến Trại", "An Thuận"):  # the five Bến Tre stations: enough seasons to lift the Low cap
        rec = salinity.station_record(salinity.DATA, n)
        assert len(rec) >= 20 and min(rec) == 1999 and max(rec) >= 2024, n


def test_open_series():
    o = json.loads((build.RAW / "salinity_open_series.json").read_text(encoding="utf-8"))["stations"]
    assert set(o) == {"Trà Vinh", "Cầu Quan", "Sơn Đốc"} and all("1999" <= y <= "2016" for s in o.values() for y in s)
    assert all(len(s) == 18 for s in o.values())
    assert all(v["month"] is None for n in ("Trà Vinh", "Cầu Quan") for v in o[n].values())  # annual maxima: no month
    assert all(v["month"] in range(1, 13) and isinstance(v["partial"], bool) for v in o["Sơn Đốc"].values())
    db = salinity.DATA
    rec = salinity.station_record(db, "Trà Vinh")
    assert rec[1999] == (9.0, None, False) and min(rec) == 1999 and max(rec) >= 2024
    assert salinity.station_record(db, "Sơn Đốc")[2016] == (27.4, 2, False)
    # a no-month season counts toward the level but never toward salt months
    fake = dict(db, open={"Trà Vinh": {str(y): {"ppt": 20.0, "month": None, "src": "mendeley"} for y in range(1999, 2010)}}, bulletins={})
    assert salinity.salt_months(fake, "Trà Vinh") == []
    assert salinity.station_views(fake, "Trà Vinh")[0][1999] == (20.0, None, False)
    # a season with a month does count; a KTTV bulletin season of the same year wins over the open one
    fake["open"] = {"Sơn Đốc": {str(y): {"ppt": 9.0, "month": 3, "partial": False, "src": "gfz"} for y in (2000, 2001)}}
    assert salinity.salt_months(fake, "Sơn Đốc") == [3]
    fake["bulletins"] = {"2000-03-05": {"readings": {"Sơn Đốc": 1.0}}}
    assert salinity.station_record(fake, "Sơn Đốc")[2000][0] == 1.0


def test_station_record_merge():
    rec = salinity.station_record(salinity.DATA, "Trần Đề")
    assert rec[2024] == (23.7, 3, False)  # the table's row wins over the bulletins' partial 2024 season
    assert rec[1999][2] is False and min(rec) == 1999
    months26 = {int(d[5:7]) for d, b in kttv_raw().items() if d[:4] == "2026" and "Trần Đề" in b["readings"]}
    if not {2, 3} <= months26:  # 2026 partial at Trần Đề: never merged into a full record
        assert 2026 not in rec
    bd = {y: r for y, r in salinity.station_record(salinity.DATA, "Bình Đại").items() if 2024 <= y <= 2026}  # not a table station: bulletins from 2024 (1999-2018 come from the paper's chart)
    assert set(bd) == {2024, 2025, 2026} and bd[2024] == (25.3, 3, True) and bd[2025] == (23.9, 2, False) and bd[2026][2] is True


def test_kttv_nearest():
    import sites
    pts = {f["id"]: f for p in sites.PROVINCES for f in p["former"]}
    bt = point_salinity(pts["ben_tre"]["lat"], pts["ben_tre"]["lon"])
    assert bt[0]["level"] != build.UNKNOWN and bt[1]["level"] != build.UNKNOWN
    for pid in ("dong_thap", "an_giang"):  # Cao Lãnh and Long Xuyên: far from the coast and the Cái Bé / Cái Lớn stations
        got = point_salinity(pts[pid]["lat"], pts[pid]["lon"])
        assert got[0].get("station") not in ("Vàm Kênh", "Gò Quao", "An Ninh"), (pid, got[0].get("station"))
    t, e = point_salinity(*station_at("Sông Đốc", 25.0))
    assert t["station"] == e["station"] == "Sông Đốc" and t["km"] == 25.0
    far, _ = point_salinity(*station_at("Sông Đốc", 25.5))  # 25-50 km: a Low-confidence estimate (far_km); beyond 50 km none
    assert far["station"] == "Sông Đốc" and far["far_km"] == 25.5 and "far_km" not in t
    assert point_salinity(*station_at("Sông Đốc", 50.5))[0]["level"] == build.UNKNOWN
    t, _ = point_salinity(*station_at("Trần Đề"))
    assert t["station"] == "Trần Đề" and t["km"] == 0 and t["seasons"] == 27 and t["last_year"] == 2025  # the table's whole record, 1999-2025 (2026 is partial, left out)


def test_kttv_salt_months():
    with seasons_to_2026():
        b = kttv_raw()
        def seasons(name, m):
            return {d[:4] for d, v in b.items() if salinity.in_salt_seasons(d[:4]) and int(d[5:7]) == m and v["readings"].get(name, 0) >= salinity.SALT_MED}  # a new year's bulletins must not move it
        assert len(seasons("Long Phú", 3)) >= 2 and len(seasons("Long Phú", 1)) == 1  # the data this test relies on
        t, e = point_salinity(*station_at("Long Phú"))
        assert 3 in t["months"] and 1 in t["months"] and t["months"] == e["months"]  # January: one bulletin season, two more in Open Development's file
        assert len(seasons("Sóc Trăng", 5)) == 1 and 5 not in point_salinity(*station_at("Sóc Trăng"))[0]["months"]


def test_kttv_partial_label():
    with seasons_to_2026():
        t, e = point_salinity(*station_at("An Ninh"))
        assert t["partial"] and e["partial"]  # 2026 (typical) and 2024 (El Niño) have no February bulletin
        for s in (t, e):
            assert "may miss an earlier peak" in s["note"]["en"] and "An Ninh" in s["note"]["en"] and "‰" in s["note"]["vi"]
        assert "one" in e["note"]["en"] and "duy nhất" in e["note"]["vi"]  # the El Niño view rests on 2024 alone
        assert e["station_ppt"] == 19.8 and t["station_ppt"] == round((18.6 + 22.4 + 16.5 + 17.7) / 4, 1)  # 2021-22 from Open Development, 2025-26 from the bulletins
        assert not point_salinity(*station_at("Trần Đề"))[0]["partial"]
        sm = build.summary({"rain_mm": [100] * 12, "et0_mm": [120] * 12}, None, t)[1]
        assert "An Ninh" in sm["en"] and f"{build.km_text(t['km'])} km" in sm["en"] and "may miss an earlier peak" in sm["en"] and "An Ninh" in sm["vi"]


def test_province_average_salt():
    d = json.loads(build.PROV_OUT.read_text(encoding="utf-8"))
    for p in d["provinces"]:
        for sal in (p["salinity"], p["elnino"]["salinity"]):
            assert sal["level"] == "unknown" and "former province" in sal["note"]["en"] and "tỉnh cũ" in sal["note"]["vi"], p["id"]
        for sm in (p["summary"], p["elnino"]["summary"]):  # the flagged salt line sends the farmer to a former province
            salt = [x for x in sm if x.get("salt")][0]
            assert "pick a former province" in salt["en"] and "chọn một tỉnh cũ" in salt["vi"] and "no public report" not in salt["en"], p["id"]


def points():
    import sites
    return {f["id"]: f for p in sites.PROVINCES for f in p["former"]}


def test_no_estimate_reasons():
    d = {x["id"]: x for x in json.loads(build.PROV_OUT.read_text(encoding="utf-8"))["places"]}
    salt = lambda x, v: [s for s in (x["summary"] if v == "t" else x["elnino"]["summary"]) if s.get("salt")][0]
    kg = d["kien_giang"]  # Rạch Giá station 0.3 km away, but bulletins only for 2024 (an El Niño year)
    assert kg["salinity"]["level"] == kg["elnino"]["salinity"]["level"] == build.UNKNOWN
    for v in ("t", "e"):
        assert "Rạch Giá" in salt(kg, v)["en"] and "only for El Niño" in salt(kg, v)["en"] and "no typical-year estimate" in salt(kg, v)["en"]
        assert "Rạch Giá" in salt(kg, v)["vi"] and "năm El Niño" in salt(kg, v)["vi"]
    far = d["dong_thap"]  # no station within 50 km
    st, km = salinity.nearest_station(salinity.DATA, far["lat"], far["lon"])
    assert km > build.SALT_EST_KM and all(st in salt(far, v)["en"] and f"{whole_km(km)} km" in salt(far, v)["en"] and st in salt(far, v)["vi"] for v in ("t", "e"))
    assert "no public report" not in json.dumps([s for x in d.values() for s in x["summary"] + x["elnino"]["summary"]])


def test_far_estimate():
    """A point 25-50 km from its nearest station takes that station's salinity as an estimate: far_km, Low confidence on every card,
    text saying so; within 25 km nothing changes; beyond 50 km there is none (the Kiên Giang station with one kind of year stays unknown)."""
    d = {x["id"]: x for x in json.loads(build.PROV_OUT.read_text(encoding="utf-8"))["places"]}
    for pid, st in (("vinh_long", "An Định"), ("ca_mau", "Gành Hào"), ("can_tho", "Đại Ngãi")):
        s = d[pid]["salinity"]
        assert s["station"] == st and build.SALT_KM < s["far_km"] <= build.SALT_EST_KM and s["level"] != "unknown", pid
        assert "low confidence" in s["note"]["en"] and "độ tin cậy thấp" in s["note"]["vi"] and "over 25 km" in s["note"]["en"], pid
        assert all(c["confidence"] == "low" for c in flat(d[pid])), pid
    assert "far_km" not in d["ben_tre"]["salinity"] and "far_km" not in d["tien_giang"]["salinity"]
    assert all(d[p]["salinity"]["level"] == "unknown" for p in ("tay_ninh", "dong_thap", "an_giang", "kien_giang"))
    assert salinity.kttv_salinity(salinity.DATA, 11.3, 106.1) is None  # Tây Ninh: no station within 50 km


def whole_km(km):
    return build.km_text(km)


def test_salt_months_when_salty():
    d = json.loads(build.PROV_OUT.read_text(encoding="utf-8"))["places"]
    for x in d:
        for sal in (x["salinity"], x["elnino"]["salinity"]):
            if sal["level"] in ("medium", "high"):
                assert sal["months"], (x["id"], sal["level"])
    pts = points()
    t, e = point_salinity(pts["long_an"]["lat"], pts["long_an"]["lon"])  # Tân An: El Niño medium, no month at 4‰ in 2 seasons
    assert e["level"] == "medium" and "any El Niño season" in e["note"]["en"] and "bất kỳ" in e["note"]["vi"]
    assert t["level"] == "low" and "any" not in t["note"]["en"] and t["months"] == [3]  # March 2021 and 2024
    assert e["months"] == [3, 4, 5]  # Tân An 2024: 4.7-11.1‰ Mar-May; the 2021-22 file (to 31 March) must not cut it to March
    # R3 fallback: a range from the first to the last month at 4‰, so no month inside it reads 0 in profile() (docs/app/rx.js)
    db = dict(salinity.DATA, bulletins={"2024-02-10": {"readings": {"X": 5.0}}, "2024-05-10": {"readings": {"X": 6.0}}})
    assert salinity.station_view(db, "X", {2024: (6.0, 5, False)}) == (6.0, "medium", [2, 3, 4, 5], "any")  # internal rule
    assert salinity.station_view(db, "X", {2024: (3.0, 5, False)}) == (3.0, "low", [], "none")
    for x in d:
        for sal in (x["salinity"], x["elnino"]["salinity"]):
            ms = sal["months"]
            assert ms == sorted(ms), x["id"]
            if "any" in sal["note"]["en"]:
                assert ms == list(range(ms[0], ms[-1] + 1)), (x["id"], ms)


def test_salt_months_table_rows():
    """At a Sóc Trăng table station, each in-window table row's peak at 4‰ or more counts at its month, beside the bulletins."""
    rows = json.loads((build.RAW / "salinity_stations.json").read_text(encoding="utf-8"))["stations"]["soc_trang"]["yearly_max"]
    april = {int(y) for y, (v, m) in rows.items() if m == 4 and v >= salinity.SALT_MED and salinity.in_salt_seasons(int(y))}
    assert april >= {2018, 2019, 2021}, april  # the data this test relies on
    bulletins_only = salinity.salt_months(dict(salinity.DATA, links={}), "Sóc Trăng")  # internal rule, without the table link
    assert 4 not in bulletins_only and 4 in salinity.salt_months(salinity.DATA, "Sóc Trăng")
    st = points()["soc_trang"]
    t, e = point_salinity(st["lat"], st["lon"])
    assert t["months"] == e["months"] == salinity.salt_months(salinity.DATA, "Sóc Trăng") and "No month reached" not in t["note"]["en"]
    assert salinity.salt_months(salinity.DATA, "Sóc Trăng", {2019}, 1) == [4]  # one season: its table row (9.5‰ in April) counts


def test_kttv_stations_export():
    """provinces.json stations: every bulletin station, each view it has a season for, by the same rules as the points."""
    d = json.loads(build.PROV_OUT.read_text(encoding="utf-8"))
    st = {s["name"]: s for s in d["stations"]}
    assert set(st) == set(salinity.bulletin_stations(salinity.DATA))
    assert sum("typical" in s for s in st.values()) >= 20 and sum("elnino" in s for s in st.values()) >= 20
    for n, s in st.items():
        assert set(s) <= {"name", "lat", "lon", "typical", "elnino", "window", "read"} and ("typical" in s or "elnino" in s), n
        for k, view in zip(("typical", "elnino"), salinity.station_views(salinity.DATA, n)):
            assert (k in s) == bool(view), (n, k)
            if view:
                assert set(s[k]) == {"level", "max_ppt", "months", "monthly"} and len(s[k]["monthly"]) == 12 and s[k]["level"] in build.LEVELS and s[k]["max_ppt"] > 0, (n, k)
    assert "typical" not in st["Rạch Giá"] and "elnino" in st["Rạch Giá"]  # bulletins only in 2024, an El Niño year
    for x in d["places"]:  # a point's estimate is its station's, view by view
        for k, sal in (("typical", x["salinity"]), ("elnino", x["elnino"]["salinity"])):
            if sal["level"] != "unknown":
                assert {f: sal[f] for f in ("level", "max_ppt", "months", "monthly")} == st[sal["station"]][k], (x["id"], k)


def test_salt_lower_bound():
    # Khánh Hòa 2026: one reading (14‰, mid-April) counted as 'at least', not a peak; the paper's own Table 2 check is untouched
    typ, _ = salinity.at({"id": "vinh_chau"})
    assert salinity.table_rows(salinity.DATA, "khanh_hoa")["2026"] == [14.0, 4] and "2026" not in json.loads((build.RAW / "salinity_stations.json").read_text(encoding="utf-8"))["stations"]["khanh_hoa"]["yearly_max"]
    assert typ["last_year"] == 2022  # a lower bound is not a published peak: the 'no reading after 2022' confidence drop stays
    assert "at least 14.0‰" in typ["note"]["en"] and "ít nhất 14,0‰" in typ["note"]["vi"] and "baocantho" not in typ["note"]["en"]


def test_salt_forecast_parse():
    """The 10-day forecast comes out of a saved extract of the 31 May 2026 bulletin (pages' text and tables); an odd layout fails loudly."""
    pages = json.loads((build.HERE / "fixtures" / "kttv_forecast_20260531.json").read_text(encoding="utf-8"))
    names = set(json.loads((build.RAW / "salinity_kttv_vietnam.json").read_text(encoding="utf-8"))["bulletins"]["2026-05-31"]["readings"])
    f = fetch_salinity_vietnam.parse_forecast(pages, names)
    assert (f["issued"], f["from"], f["to"], f["risk"]) == ("2026-05-31", "2026-06-01", "2026-06-10", 1)
    assert len(f["stations"]) == 27 and "Rạch Giá" not in f["stations"]  # 28 rows, Rạch Giá has no value ("-")
    assert f["stations"]["Trần Đề"] == 4.8 and f["stations"]["Gành Hào"] == 25.2
    assert f["stations"]["Sông Đốc"] == 27.6  # the row pdfplumber drops at the page break, read back from the text
    for bad in (lambda: fetch_salinity_vietnam.parse_forecast(pages),  # row 25 lost and no station names to find it by
                lambda: fetch_salinity_vietnam.parse_forecast([{"text": "no bulletin here", "tables": []}], names)):
        try:
            bad()
            assert False, "expected ValueError"
        except ValueError:
            pass
    # a period across two months: 25/5 to 03/6/2026 starts in May
    p2 = [dict(pages[0], text=pages[0]["text"].replace("(Từ ngày 01 đến ngày 10/6/2026)", "(Từ ngày 25/5 đến ngày 03/6/2026)"))] + pages[1:]
    assert fetch_salinity_vietnam.parse_forecast(p2, names)["from"] == "2026-05-25"


def test_salt_now():
    """The salt card's file: every pin is in the station list, matched stations have coordinates, and each area carries its own
    station's measured and forecast highest values from the newest bulletin, or nothing."""
    db = salinity.DATA
    assert set(db["areas"]) == {s["id"] for s in build.SITES} and all(m is None or m["station"] in db["stations"] for m in db["areas"].values())
    assert fetch_salinity_vietnam.measured_period([{"text": "Bảng 1. Bảng độ mặn cao nhất từ ngày 21-31/5/2026"}]) == {"from": "2026-05-21", "to": "2026-05-31"}
    assert fetch_salinity_vietnam.measured_period([{"text": "Bảng 1. Bảng độ mặn cao nhất từ ngày 25/12-03/1/2027"}]) == {"from": "2026-12-25", "to": "2027-01-03"}
    # typed by hand each week: a missing "areas" breaks Today and a misspelt one never shows
    for p in json.loads((build.HERE / "province_forecast.json").read_text(encoding="utf-8")):
        assert set(p) == {"areas", "date", "to", "en", "vi", "src", "url"} and p["date"] <= p["to"] and p["areas"] and set(p["areas"]) <= set(db["areas"]) and date.fromisoformat(p["date"]) and p["url"].startswith("https://"), p
    build.build()
    now = json.loads(build.NOW_OUT.read_text(encoding="utf-8"))
    raw = json.loads((build.RAW / "salinity_kttv_vietnam.json").read_text(encoding="utf-8"))
    fc = raw["forecast"]
    assert now["issued"] == fc["issued"] and now["measured"] == fc["measured"] and now["forecast"]["to"] == fc["to"]
    a = now["areas"]
    assert a["nga_nam"] is None and a["vinh_loi"] is None and a["u_minh"] is None
    assert a["vinh_chau"]["station"] == "Trần Đề" and a["vinh_chau"]["next"] == fc["stations"].get("Trần Đề")
    assert a["tran_de"]["max"] == raw["bulletins"][fc["issued"]]["readings"].get("Trần Đề") and a["tran_de"]["en"] == "Hậu River"


def test_tiengiang_report():
    """The Tiền Giang company's daily report: the river's higher value of the report's own day (not the day before, which the
    table repeats), the two canal values, and the home page's links by report day."""
    import fetch_tiengiang as tg
    row = lambda *c: "<tr>" + "".join(f"<td><p>{x}</p></td>" for x in c) + "</tr>"
    page = "<table>" + "".join([
        row("(Từ 7h00 ngày 21/12/2026 đến 7h00 ngày 22/12/2026)"),
        row("Điểm đo", "Độ mặn cao nhất (g/l)", "a", "b", "7h00 22/12/2026"),
        row("Chiều 20/12", "Sáng 21/12", "Chiều 21/12", "Sáng 22/12"),
        row("Vàm Kênh", "19,00(13h40)", "18,70(0h35)", "16,90(14h45)", "18,60(1h15)", "tăng", "giảm", "14,30"),
        row("III. MỰC NƯỚC ĐỒNG PHÍA TÂY (m)"),
        row("Điểm đo", "Mực nước (m)", "Độ mặn (g/l)", "Mưa (mm)"),
        row("- Xuân Hòa", "0,68", "0,56-:-1,58", "tăng 0,02 m", "0,00", "-", "-"),
        row("- Cầu Tân Thành", "0,45", "", "", "", "", "-")]) + "</table>"
    day, got = tg.parse_report(page)
    assert day == "2026-12-22" and got == {"river": {"Vàm Kênh": [18.6, 14.3]}, "canal": {"Xuân Hòa": [0.0, None]}}, got
    link = '<a href="/web/thuyloitiengiang/chi-tiet-tin-tuc?id=7" class="x"> Báo cáo tình hình mặn, mực nước, mưa và vận hành công trình ngày 2/1/2027 </a>'
    assert tg.parse_index(link) == {"2027-01-02": "7"}
    for bad in ("<table></table>", page.replace("18,60(1h15)", "186,0(1h15)")):
        try:
            tg.parse_report(bad)
            raise AssertionError("an unreadable report must be refused")
        except ValueError:
            pass


def test_institute_water():
    """The irrigation institute's bulletins: delta systems only, measured tables only (a forecast is never a reading), and each
    listed area carries its point's newest sample."""
    import fetch_institute as fi
    page = ''.join(f'<div class="forecast-title">{t}</div></td><a href="https://marinemekong.com/forecast-bulletins/{i}/download">'
                   for i, t in ((103, "HTTL Quản Lộ - Phụng Hiệp 2027"), (112, "HTTL Dầu Tiếng 2027"), (99, "HTTL Cái Lớn - Cái Bé")))
    assert fi.parse_index(page) == [(99, "CL"), (103, "QL")]
    text = "Ngày lấy mẫu: 02/12/2026 → 04/12/2026\nP HẦN 2: KẾT QUẢ PHÂN TÍCH CHẤT LƯỢNG NƯỚC\n1 QL1 8,2 0,4 15,2\n9 QL9 7,42 0 21,6\n3 QL3 7,92 22,5 6\nPHẦN 3\n1 QL1 7 9 1\n"
    assert fi.parse_measured(text) == {"from": "2026-12-02", "to": "2026-12-04", "ppt": {"QL01": 0.4, "QL09": 0.0, "QL03": 22.5}}
    assert fi.parse_measured("Ngày lấy mẫu: 02/12/2026 → 04/12/2026\nPHẦN 2: KẾT QUẢ DỰ BÁO CHẤT LƯỢNG NƯỚC\n1 QL1 8,2 0,4 15,2\n") is None
    site = {"id": "a", "lat": 9.55, "lon": 105.6}
    areas = {"a": {"point": "QL09", "lat": 9.556, "lon": 105.588, "en": "e", "vi": "v"}}
    rounds = [{"bulletin": n, "from": d, "to": d, "ppt": {"QL09": v}} for n, d, v in ((5, "2027-02-03", 2.0), (3, "2027-01-04", 1.0))]
    got = build.salt_samples([site], areas, rounds + [{"bulletin": 7, "from": "2027-03-01", "to": "2027-03-01", "ppt": {"QL01": 9.0}}])["a"]
    assert (got["ppt"], got["to"], got["km"]) == (2.0, "2027-02-03", 1.5) and got["url"].endswith("/5/download"), got
    listed = json.loads((build.HERE / "salt_stations.json").read_text(encoding="utf-8"))["institute"]
    stored = json.loads((build.RAW / "institute_water.json").read_text(encoding="utf-8"))["rounds"]
    assert set(listed) <= {s["id"] for s in build.SITES} and all(any(a["point"] in r["ppt"] for r in stored) for a in listed.values())


def test_salt_forecast_in_build():
    """sites.json carries the forecast meta and, per pin and province point, the nearest station's value within 25 km (or none)."""
    build.build()
    d = json.loads(build.OUT.read_text(encoding="utf-8"))
    fc = json.loads((build.RAW / "salinity_kttv_vietnam.json").read_text(encoding="utf-8"))["forecast"]
    assert d["salt_forecast"] == {k: v for k, v in fc.items() if k != "stations"} and "stations" not in d["salt_forecast"]
    got = {s["id"]: s["salt_forecast"] for s in d["sites"]}
    t, ppt = got["tran_de"], fc["stations"].get("Trần Đề")  # None when the newest bulletin leaves the station out
    assert t is None if ppt is None else t == {"station": "Trần Đề", "km": t["km"], "ppt": ppt} and t["km"] <= salinity.SALT_KM, t
    assert got["nga_nam"] is None  # no station reads its water (salt_stations.json)
    for s in d["sites"]:
        assert s["salt_forecast"] == salinity.forecast_at(s)
    far = salinity.forecast_at({"lat": 21.03, "lon": 105.85})  # Hà Nội
    assert far is None
    assert salinity.forecast_at({"lat": 9.6, "lon": 105.97}, dict(salinity.DATA, forecast=None)) is None
    pv = json.loads(build.PROV_OUT.read_text(encoding="utf-8"))["provinces"]
    assert not any("salt_forecast" in f for p in pv for f in p["former"])  # nothing reads a per-former-province forecast


NODE_PRELUDE = r"""
const fs = require("fs"), vm = require("vm"), root = process.argv[1];
const sites = () => JSON.parse(fs.readFileSync(root + "/data/sites.json", "utf8"));
// the 31 May 2026 forecast, fixed: a newer bulletin on file must not move the tests that read it
const sitesMay26 = () => { const S = sites(); S.salt_forecast = { ...S.salt_forecast, issued: "2026-05-31", from: "2026-06-01", to: "2026-06-10" };
  for (const s of S.sites) if (s.id === "tran_de") s.salt_forecast = { station: "Trần Đề", km: 11.6, ppt: 4.8 }; return S };
// load(["ahead.js", ...], {SITES_JSON: ...}): a fresh context holding those docs/app files; each top-level `const Name =` becomes ctx.Name
const load = (files, globals = {}) => {
  const ctx = { ...globals }; vm.createContext(ctx);
  for (const f of files) {
    const src = fs.readFileSync(root + "/app/" + f, "utf8"); vm.runInContext(src, ctx);
    for (const m of src.matchAll(/^const ([A-Z]\w*) =/gm)) try { vm.runInContext("globalThis." + m[1] + " = " + m[1], ctx) } catch (e) { /* a const inside a block, not top level */ }
  }
  return ctx;
};
"""


def node_eval(js, *args):
    """Run js in Node after NODE_PRELUDE (fs, vm, root = docs/, sites(), load()); js prints one JSON line, which comes back parsed.
    The one place the browser rules in docs/app are run from the tests."""
    import subprocess
    p = subprocess.run(["node", "-e", NODE_PRELUDE + js, str(build.ROOT / "docs"), *args], capture_output=True, text=True)
    assert p.returncode == 0, p.stderr
    return json.loads(p.stdout)


def test_forecast_stale():
    """Ahead.salt (docs/app/ahead.js) shows the forecast until 14 days after its period ends, then hides it; a missing one is hidden too."""
    js = r"""
    const ctx = load(["money.js", "ahead.js"], { SITES_JSON: sitesMay26() });
    const at = (id, y, m, d) => ctx.Ahead.salt(id, new Date(y, m - 1, d));
    const r = { on: at("tran_de", 2026, 6, 24), off: at("tran_de", 2026, 6, 25), now: at("tran_de", 2026, 11, 24), before: at("tran_de", 2026, 6, 1), none: at("nga_nam", 2026, 6, 5) };
    console.log(JSON.stringify(r));
    """
    r = node_eval(js)
    assert r["on"] and r["before"] and not r["off"] and not r["now"] and not r["none"], r  # period ends 10 Jun: shown to 24 Jun, hidden from 25 Jun
    assert r["on"]["en"] == "KTTV forecast, 1\u201310 Jun: up to 4.8\u2030 at Tr\u1ea7n \u0110\u1ec1 station (issued 31 May 2026)."
    assert r["on"]["vi"].startswith("D\u1ef1 b\u00e1o KTTV, 1\u201310/6: t\u1ed1i \u0111a 4,8\u2030") and r["on"]["vi"].endswith("(b\u1ea3n tin ng\u00e0y 31/5/2026).")


def test_fert_labels():
    # audit 24 Dec 17: P2O5 and K2O rates must not read as elemental P and K in English
    js = (pathlib.Path(__file__).resolve().parents[1] / "docs/app/app.js").read_text(encoding="utf-8")
    bad = re.findall(r'"N \d[^"]*· (?:P|K) \d[^"]*"', js)
    assert not bad, bad


def test_season_slots_match():
    """The field form (app.js) and the dashboard (dash.js) hold one season order per rotation, and it is the one the calendar uses."""
    pat = re.compile(r"SEAS_OF = \{(.*?)\};", re.S)
    a, d = ({k: re.findall(r'"(.)"', v) for k, v in re.findall(r"(\w+): \[(.*?)\]", pat.search((build.ROOT / "docs" / "app" / f).read_text(encoding="utf-8")).group(1))} for f in ("app.js", "dash.js"))
    assert a == d, (a, d)
    card = next(c for c in json.loads((build.ROOT / "docs" / "data" / "sites.json").read_text(encoding="utf-8"))["sites"][0]["cards"] if c["id"] == "rice_upland")
    months = next(iter(card["variants"].values()) if isinstance(card["variants"], dict) else iter(card["variants"]))["months"]
    assert [months[0][0], months[4][0], months[8][0]] == a["rice_upland"], (months, a["rice_upland"])  # one month from each season slot


def test_salt_card_js():
    """Ahead.now: the card's states by date, with fixed made-up dates so a data refresh cannot move them."""
    js = r"""
    const real = JSON.parse(fs.readFileSync(root + "/data/salt_now.json", "utf8"));
    const J = { ...real, issued: "2027-02-10", measured: { from: "2027-02-01", to: "2027-02-10" }, forecast: { from: "2027-02-11", to: "2027-02-20", risk: 2 },
      areas: { ...real.areas, tran_de: { station: "Trần Đề", en: "Hậu River", vi: "sông Hậu", km: 11.6, max: 3.2, next: 4.5 }, long_phu: { station: "Long Phú", en: "Hậu River", vi: "sông Hậu", km: 2.8, max: null, next: null } },
      province: [{ areas: ["ba_tri"], date: "2027-03-20", en: "P", vi: "P", src: "s", url: "u" }, { areas: ["tran_de"], date: "2027-02-10", en: "P", vi: "P", src: "s", url: "u" }],
      samples: { vinh_loi: { en: "Cầu Sập sluice", vi: "cống Cầu Sập", km: 8.6, from: "2027-02-02", to: "2027-02-04", ppt: 0, url: "u" },
        tran_de: { en: "Test sluice", vi: "cống thử", km: 2, from: "2027-02-02", to: "2027-02-04", ppt: 6, url: "u" },
        gia_rai: { en: "Test sluice", vi: "cống thử", km: 2, from: "2027-03-02", to: "2027-03-04", ppt: 1, url: "u" } } };
    const S = sites();
    S.sites.push({ id: "lent", water: { station: "Trần Đề", en: "Hậu River", vi: "sông Hậu", km: 12, borrowed: true }, salinity: {} });
    S.sites.push({ ...S.sites.at(-1), id: "lent2" });
    J.stations = { "Trần Đề": { max: 20, next: 21 } };
    J.week = { issued: "2027-04-01", from: "2027-04-02", to: "2027-04-08", url: "w", areas: { wk: { ppt: 2, vi: "xã thử", en: "test commune", at: "Test", km: 0 } } };
    J.samples.nga_nam = { by: "kg", keep: true, en: "a survey point", vi: "một điểm khảo sát", km: 3, from: "2020-03-01", to: "2020-03-31", ppt: 0.5, url: "k" };
    J.paper = { tran_de: { by: "paper", en: "Point", vi: "điểm", km: 2, from: "2026-01-15", to: "2026-01-15", ppt: 3.1, url: "p" } };
    J.samples.ox = { by: "siwrp", en: "sampling point at X", vi: "điểm lấy mẫu X", km: 4, from: "2027-02-05", to: "2027-02-05", ppt: 0.2, url: "s" };
    J.samples.lent = { en: "sampling point at Test canal", vi: "điểm lấy mẫu kênh thử", km: 5, from: "2027-02-02", to: "2027-02-04", ppt: 0.1, url: "u" };
    const ctx = load(["money.js", "ahead.js"], { SITES_JSON: S, SALT_NOW: J });
    const at = (id, y, m, d) => ctx.Ahead.now(id, new Date(y, m - 1, d));
    console.log(JSON.stringify({ on: at("tran_de", 2027, 2, 11), aged: at("tran_de", 2027, 2, 12), last: at("tran_de", 2027, 3, 6), old: at("tran_de", 2027, 3, 7), summer: at("tran_de", 2027, 7, 1),
      none: at("nga_nam", 2027, 2, 12), gap: at("long_phu", 2027, 2, 12), prov: at("ba_tri", 2027, 3, 30), provOld: at("ba_tri", 2027, 3, 31), provOther: at("tran_de", 2027, 3, 30),
      sample: at("vinh_loi", 2027, 2, 11), sampleAged: at("vinh_loi", 2027, 2, 12), sampleLast: at("vinh_loi", 2027, 3, 6), sampleGone: at("vinh_loi", 2027, 3, 7), sampleEarly: at("vinh_loi", 2027, 2, 3), sampleRiver: at("gia_rai", 2027, 3, 7),
      lent: at("lent", 2027, 2, 11), lentOnly: at("lent2", 2027, 2, 11), olderSummer: at("nga_nam", 2027, 7, 1),
      wkOn: at("wk", 2027, 4, 8), wkGone: at("wk", 2027, 4, 9), wkLong: at("wk", 2027, 4, 23), ox: at("ox", 2027, 2, 12), oxGone: at("ox", 2027, 3, 12) }));
    """
    r = node_eval(js)
    on = r["on"]
    # a water sample is water now for 7 days from its last day: its own card where no station reads the area, a third row beside a bulletin
    s = r["sample"]
    assert s["state"] == "on" and s["v"] == 0 and s["title"]["vi"] == "Cống Cầu Sập, cách 8,6 km", r
    assert [(x["k"]["en"], x["v"]["en"]) for x in s["rows"]] == [("Measured, 2–4 Feb", "0.0‰")] and "0.0‰" in s["share"]["en"], s
    assert r["sampleGone"]["state"] == "old" and "older" not in r["sampleGone"] and r["sampleEarly"]["state"] == "nostation", r
    # from day 8 to day 30 it is a dated older line, never a level
    for c in (r["sampleAged"], r["sampleLast"]):
        assert "v" not in c and c["older"][0]["text"]["en"].startswith("Older sample: 0.0‰") and "2–4 Feb 2027" in c["older"][0]["text"]["en"], c
    aged = r["aged"]
    assert aged["state"] == "on" and aged["v"] == 4.5 and len(aged["rows"]) == 2 and aged["older"][0]["text"]["en"].startswith("Older sample: 6.0‰") and "6.0‰" not in aged["share"]["en"], aged
    assert "No current" not in s["note"]["en"] and r["sampleRiver"]["note"]["en"].startswith("No current official salt bulletin."), r  # only where a river station is matched too
    # a weekly forecast that has run out says so for 14 days, over whatever the card would say anyway
    assert r["wkOn"]["v"] == 2 and r["wkGone"]["note"]["en"].startswith("The weekly forecast by the Southern Institute of Water Resources Research ran to 8 Apr 2027") and "v" not in r["wkGone"], r["wkGone"]
    assert "ran to" not in r["wkLong"]["note"]["en"], r["wkLong"]
    assert on["state"] == "on" and on["v"] == 6 and on["province"] and r["last"]["state"] == "on", r
    assert on["title"]["en"] == "Trần Đề station, Hậu River, 11.6 km away" and on["title"]["vi"] == "Trạm Trần Đề, sông Hậu, cách 11,6 km"
    assert [(x["k"]["en"], x["v"]["en"]) for x in on["rows"]] == [("Highest, 1–10 Feb", "3.2‰"), ("Forecast, 11–20 Feb", "4.5‰"), ("Measured at Test sluice, 2.0 km away, 2–4 Feb", "6.0‰")]
    assert on["note"]["en"].startswith("Official KTTV bulletin of 10 Feb 2027. This is the river or canal at the station, not your field. Water sample by")
    assert on["share"]["vi"] == "Độ mặn tại trạm Trần Đề (sông Hậu). Cao nhất 1–10/2: 3,2‰. Dự báo 11–20/2: 4,5‰. Bản tin KTTV ngày 10/2/2027. Đo tại cống thử, cách 2,0 km, 2–4/2/2027: 6,0‰."
    assert r["old"]["state"] == "old" and "10 Feb 2027" in r["old"]["note"]["en"], r
    assert r["none"]["state"] == "nostation" and r["gap"]["state"] == "nostation", r  # no matched station, or none of its values in the bulletin
    assert r["prov"]["province"] and not r["provOld"]["province"] and not r["provOther"]["province"], r  # 10 days, listed areas only
    # a borrowed station: a local sample is the card on its own, and the station's own card and shared text say it is borrowed
    assert r["lent"]["v"] == 0.1 and r["lent"]["title"]["en"] == "Sampling point at Test canal, 5.0 km away" and len(r["lent"]["rows"]) == 1, r["lent"]
    assert r["lentOnly"]["v"] == 21 and "borrowed" in r["lentOnly"]["share"]["en"] and "borrowed" in r["lentOnly"]["note"]["en"], r["lentOnly"]
    # an older reading is a dated line under the card, never a level: no v, so no coloured salt face and no share
    assert r["none"]["state"] == "nostation" and r["olderSummer"]["state"] == "older", r  # out of season it keeps the salt card's usual place
    for c in (r["none"], r["olderSummer"]):
        text, src = c["older"][0]["text"], c["older"][0]["src"]
        assert "v" not in c and "under 1.5‰" in text["en"] and "dưới 1,5‰" in text["vi"], c
        assert "Read off a map" in text["en"] and "31 Mar 2020" in text["en"] and src["url"] == "k", c
    assert r["none"]["note"]["en"].startswith("The latest bulletin has no station"), r["none"]
    assert "note" not in r["olderSummer"], r["olderSummer"]
    assert r["ox"]["v"] == 0.2 and r["ox"]["src"]["name"]["vi"].startswith("Viện Quy hoạch") and "Water Resources Planning" in r["ox"]["share"]["en"], r["ox"]
    assert r["oxGone"] is None or "v" not in r["oxGone"], r["oxGone"]  # without keep, an old sample is dropped
    # a newspaper reading is a dated line beside the live card: it moves neither the level nor the shared text
    line = on["older"][0]
    assert on["v"] == 6 and line["text"]["en"].startswith("Newspaper reading, the highest reported for 2026: 3.1‰") and line["src"] == {"url": "p", "name": {"vi": "Báo Vĩnh Long", "en": "Vĩnh Long newspaper"}}, on
    assert "3.1‰" not in on["share"]["en"] and r["summer"]["state"] == "older", r


def test_bulletin_fresh_expires():
    """A bulletin under 1‰ is water now for 7 days, like a sample; a salty one for 14, and a forecast figure is headed as one (audit 24 Dec 35)."""
    js = r"""
    const real = JSON.parse(fs.readFileSync(root + "/data/salt_now.json", "utf8"));
    const J = { ...real, issued: "2027-02-10", measured: { from: "2027-02-01", to: "2027-02-10" }, forecast: { from: "2027-02-11", to: "2027-02-20" }, samples: {}, paper: {}, province: [], week: null,
      areas: { tran_de: { station: "X", en: "r", vi: "s", km: 1, max: 0.4, next: 0.5 }, long_phu: { station: "X", en: "r", vi: "s", km: 1, max: 3, next: 4.5 } } };
    const ctx = load(["money.js", "ahead.js"], { SITES_JSON: sites(), SALT_NOW: J });
    const at = (id, d) => ctx.Ahead.now(id, new Date(2027, 1, d));
    console.log(JSON.stringify({ fresh7: at("tran_de", 27), fresh8: at("tran_de", 28), salty: at("long_phu", 28) }));
    """
    r = node_eval(js)
    assert r["fresh7"]["state"] == "on" and r["fresh8"]["state"] == "old" and "v" not in r["fresh8"], r
    assert r["salty"]["state"] == "on" and r["salty"]["head"]["en"] == "Bulletin salt forecast", r


def test_province_forecast_ends_with_its_period():
    """A province forecast is dropped after the last day it covers, not only 10 days after issue."""
    js = r"""
    const P = { areas: ["ba_tri"], date: "2026-12-21", to: "2026-12-24", en: "e", vi: "v", src: "s", url: "u" };
    const old = { from: "2026-04-01", to: "2026-04-02", ppt: 5, km: 1, en: "e", vi: "v", url: "u" };  // a province forecast rides on a card, so give it one
    const J = { issued: null, areas: {}, samples: {}, paper: { ba_tri: old }, week: null, province: [P] };
    const ctx = load(["money.js", "ahead.js"], { SITES_JSON: sites(), SALT_NOW: J });
    const at = (d) => !!((ctx.Ahead.now("ba_tri", new Date(2026, 11, d)) || {}).province);
    console.log(JSON.stringify([at(24), at(25)]));
    """
    assert node_eval(js) == [True, False]


def test_salt_values_in_range():
    """Scraped salt figures reach the app only through this test (data.yml merges on it): a parsing slip such as 400‰ stops the refresh (audit 24 Dec 36)."""
    def bad(x, path=""):
        if isinstance(x, dict):
            return [b for k, v in x.items() for b in ([f"{path}.{k}={v}"] if k in ("ppt", "station_ppt", "max_ppt", "max", "next") and isinstance(v, (int, float)) and not 0 <= v <= 40 else bad(v, f"{path}.{k}"))]
        return [b for i, v in enumerate(x) for b in bad(v, f"{path}[{i}]")] if isinstance(x, list) else []

    assert bad({"samples": {"a": {"ppt": 400}}, "areas": [{"next": -1}]}) == [".samples.a.ppt=400", ".areas[0].next=-1"]  # the check itself
    data = build.ROOT / "docs" / "data"
    assert not bad(json.loads((data / "salt_now.json").read_text(encoding="utf-8")))
    assert not bad([s["salinity"] for s in json.loads((data / "sites.json").read_text(encoding="utf-8"))["sites"]])


def test_content_policy_allows_the_counter():
    """index.html's policy blocks any outside address it does not name: the day countUrl is set, the counter must be in img-src."""
    docs = build.ROOT / "docs"
    url = re.search(r'countUrl: "([^"]*)"', (docs / "app" / "prefs.js").read_text(encoding="utf-8")).group(1)
    img = re.search(r'Content-Security-Policy"[^>]*img-src ([^;]*);', (docs / "index.html").read_text(encoding="utf-8")).group(1)
    assert not url or "/".join(url.split("/")[:3]) in img.split(), url + " is not in img-src"


def test_week_forecast():
    """The institute's weekly forecast: only for a commune with no station, and the card only from its issue date to its last day, where no current reading speaks."""
    f = json.loads((build.HERE / "siwrr_forecast.json").read_text(encoding="utf-8"))
    communes = json.loads((build.ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    named = [c for p in f["points"] for c in p["communes"]]
    assert set(named) <= set(communes) and f["issued"] <= f["from"] <= f["to"] and f["url"].startswith("https://www.siwrr.org.vn/")
    assert all(type(p["ppt"]) in (int, float) and 0 <= p["ppt"] <= 40 for p in f["points"]), f["points"]  # typed by hand each week
    here = communes[named[0]]
    fake = dict(communes, near=dict(here, lat=here["lat"] + 0.03), far=dict(here, lat=13.0))
    fake[named[0]] = dict(here, name={"en": here["name"], "vi": here["name"]})  # build's records name a commune in both languages
    fake |= {c: dict(communes[c], name={"vi": communes[c]["name"]}) for c in named[1:]}
    none = [None, "no main river within 15 km"]
    picks = {i: none for i in (named[0], "near", "far")}
    picks |= {"fresh": [None, "fresh: island"], "own": ["An Định", "Tiền, 1 km"]}
    fake |= {i: here for i in ("fresh", "own")}
    got = build.week_forecast(fake, picks)
    assert set(got["areas"]) == {named[0], "near"} and got["to"] == f["to"], got
    assert got["areas"][named[0]]["at"] == here["name"] and got["areas"][named[0]]["km"] == 0 and 3 < got["areas"]["near"]["km"] < 4, got
    W = {"issued": "2027-02-11", "from": "2027-02-12", "to": "2027-02-18", "url": "w",
         "areas": {i: {"en": "Test canal", "vi": "kênh thử", "at": "Ba", "km": 3.6 if i == "n" else 0, "ppt": 0 if i == "n" else 2.5} for i in ("c", "n", "was", "live")}}
    js = r"""
    const s = (by, to, ppt) => ({ by, keep: true, en: "a point", vi: "một điểm", km: 3, from: to, to, ppt, url: "o" });
    const J = { ...JSON.parse(fs.readFileSync(root + "/data/salt_now.json", "utf8")), paper: {}, province: [], week: JSON.parse(process.argv[2]),
      samples: { was: s("kg", "2020-03-31", 0.5), live: s("siwrp", "2027-02-05", 0.2) } };
    const ctx = load(["money.js", "ahead.js"], { SITES_JSON: sites(), SALT_NOW: J });
    const at = (id, d) => ctx.Ahead.now(id, new Date(2027, 1, d));
    console.log(JSON.stringify({ before: at("c", 10), first: at("c", 11), last: at("c", 18), after: at("c", 19), near: at("n", 12), was: at("was", 12), live: at("live", 12) }));
    """
    r = node_eval(js, json.dumps(W))
    for c in (r["before"], r["after"]):
        assert not c or "v" not in c, c
    first = r["first"]
    assert first["state"] == "on" and first["v"] == 2.5 and r["last"]["v"] == 2.5 and "forecast" in first["head"]["en"], r
    assert first["title"]["en"] == "Test canal, forecast point in Ba" and r["near"]["title"]["en"] == "Test canal, forecast point in Ba, whose centre is about 3.6 km away", r
    assert [(x["k"]["en"], x["v"]["vi"]) for x in first["rows"]] == [("Highest forecast, 12–18 Feb", "2,5‰")], first
    # an old reading stays under the forecast; a current sample speaks instead of it
    assert r["was"]["v"] == 2.5 and "under 1.5‰" in r["was"]["older"][0]["text"]["en"] and r["live"]["v"] == 0.2 and "head" not in r["live"], r
    assert "not a measurement" in first["note"]["en"] and "không phải số đo" in first["share"]["vi"] and first["src"]["url"] == "w", first


def test_planting_window_stale():
    """Ahead.planting shows the official planting windows until finish_by (10 Jan 2027) and hides them the day after."""
    js = r"""
    const ctx = load(["money.js", "ahead.js"], { SITES_JSON: sites() });
    const at = (y, m, d, reg) => ctx.Ahead.planting(reg, new Date(y, m - 1, d));
    const w0 = ctx.SITES_JSON.planting[0];  // a second Delta entry, finishing later: it takes over once the first has expired
    ctx.SITES_JSON.planting.push({ ...w0, id: "next", finish_by: "2027-06-30", season_en: "next" });
    console.log(JSON.stringify({ now: at(2026, 11, 24), last: at(2027, 1, 10), off: at(2027, 1, 11), tn: at(2026, 11, 24, "southeast"), two: at(2027, 1, 11, "mekong_delta"), oct30: at(2026, 10, 30), dec31: at(2026, 12, 31), jan: at(2027, 1, 1) }));
    """
    r = node_eval(js)
    assert r["now"] and r["last"] and not r["tn"], r  # Tay Ninh (southeast) gets no Delta window
    assert r["off"]["en"].find("next") > 0 and r["two"]["en"] == r["off"]["en"] and "next" not in r["last"]["en"], r  # second entry shown after the first expires
    assert "10\u201330 Oct" not in r["now"]["en"] and "10\u201330 Oct" in r["oct30"]["en"], r  # a window is listed until its end date has passed
    assert "1\u201331 Dec" in r["dec31"]["en"] and "1\u201331 Dec" not in r["jan"]["en"] and "late areas finish sowing by 10 Jan 2027" in r["jan"]["en"] and "10/1/2027" in r["jan"]["vi"], r  # none left: the finish-by line alone
    assert r["now"]["en"] == ("Official planting windows, \u0110\u00f4ng Xu\u00e2n (winter\u2013spring) 2026\u201327 (C\u1ee5c Tr\u1ed3ng tr\u1ecdt v\u00e0 BVTV, issued 19 Jun 2026): "
        "1\u201331 Dec, wave 2 (about 200,000 ha, 16% of the plan); "
        "late areas finish sowing by 10 Jan 2027. Sources disagree on the size of the early wave (350,000 ha, 28%, in one news summary)."), r["now"]["en"]
    assert r["now"]["vi"].startswith("L\u1ecbch th\u1eddi v\u1ee5 ch\u00ednh th\u1ee9c, \u0110\u00f4ng Xu\u00e2n 2026\u201327 (C\u1ee5c Tr\u1ed3ng tr\u1ecdt v\u00e0 BVTV, ban h\u00e0nh ng\u00e0y 19/6/2026): 1\u201331/12, ") and "10/1/2027" in r["now"]["vi"]


def test_season_advice():
    """Ahead.advice shows each dated item until its own `until` (Delta only); Ahead.saltNone says plainly that the KTTV forecast is old,
    in the dry-season months only and never while a forecast is current."""
    js = r"""
    const ctx = load(["money.js", "ahead.js"], { SITES_JSON: sitesMay26() });
    const adv = (y, m, d, reg) => ctx.Ahead.advice(reg, new Date(y, m - 1, d)).map((x) => x.src);
    const none = (y, m, d) => ctx.Ahead.saltNone(new Date(y, m - 1, d));
    console.log(JSON.stringify({ dec: adv(2026, 12, 15), jan10: adv(2027, 1, 10), jan11: adv(2027, 1, 11), mar31: adv(2027, 3, 31), apr1: adv(2027, 4, 1), tn: adv(2026, 12, 15, "southeast"),
      nDec: none(2026, 12, 15), nJul: none(2026, 7, 15), nMay: none(2026, 5, 20), nJun: none(2026, 6, 20) }));
    """
    r = node_eval(js)
    assert r["dec"] == ["SIWRP \u00b7 Ti\u1ec1n Phong", "C\u1ee5c Tr\u1ed3ng tr\u1ecdt (MAE)"] and r["jan10"] == r["dec"], r
    assert r["jan11"] == ["SIWRP \u00b7 Ti\u1ec1n Phong"] and r["mar31"] == r["jan11"] and r["apr1"] == [] and r["tn"] == [], r
    assert r["nDec"]["en"].startswith("No current KTTV 10-day salt forecast: the latest was issued 31 May 2026 for 1\u201310 Jun.") and "31/5/2026" in r["nDec"]["vi"], r
    assert r["nJul"] is None and r["nMay"] is None and r["nJun"] is None, r  # rainy months, and May 2026 while the 31 May bulletin is still current


def test_seasonal_outlook():
    """The fetcher turns a saved Open-Meteo response into 3 months of anomaly % (anomaly / (mean - anomaly)) and the +-20% label."""
    import fetch_seasonal
    resp = json.loads((build.HERE / "fixtures" / "seasonal_vinh_chau.json").read_text(encoding="utf-8"))
    got = fetch_seasonal.parse(resp)
    assert got == [{"month": "2026-11", "anom_pct": -8.9, "label": "normal"}, {"month": "2026-12", "anom_pct": -35.3, "label": "drier"},
                   {"month": "2027-01", "anom_pct": -79.1, "label": "drier"}], got  # 4 months in, 3 out; -15.1 / (154.0 + 15.1) = -8.9%
    assert [fetch_seasonal.label(x) for x in (20, 20.1, -20, -20.1, 0)] == ["normal", "wetter", "normal", "drier", "normal"]
    low = fetch_seasonal.parse({"monthly": {"time": ["2026-11-01", "2026-12-01", "2027-01-01"], "precipitation_mean": [0, 5, 100], "precipitation_anomaly": [0, 1, 30]}})
    assert [(x["anom_pct"], x["label"]) for x in low] == [(None, None), (None, None), (42.9, "wetter")], low  # climatology 0, 4 mm (under 10): unlabelled, the run goes on
    for bad in ({}, {"monthly": {"time": ["2026-11-01"], "precipitation_mean": [1], "precipitation_anomaly": [0]}}):
        try:
            fetch_seasonal.parse(bad)
            assert False, "expected ValueError"
        except ValueError:
            pass
    from datetime import date
    f = build.RAW / "seasonal.json"
    before = f.read_bytes()
    assert fetch_seasonal.main(date(2026, 12, 5)) is False and f.read_bytes() == before  # before the 6th: no request, file kept
    build.build()
    d = json.loads(build.OUT.read_text(encoding="utf-8"))
    sea = json.loads((build.RAW / "seasonal.json").read_text(encoding="utf-8"))
    assert d["seasonal"] == {k: sea[k] for k in ("issued", "model", "cells", "communes")} and all(s["outlook3"] == sea["points"][s["id"]] for s in d["sites"])
    communes = json.loads((build.ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    assert set(sea["communes"]) == set(communes) and all(len(sea["cells"][k]) == 3 for k in sea["communes"].values()), "every commune has a 3-month outlook"
    assert fetch_seasonal.shared({"a": [1], "b": [2], "c": [1]}) == ([[1], [2]], {"a": 0, "b": 1, "c": 0})
    js = r"""
    const ctx = load(["money.js", "ahead.js"], { SITES_JSON: sites() });
    const S = ctx.SITES_JSON; S.seasonal = { issued: "2026-11-01", model: "x" };
    S.sites.find((x) => x.id === "tran_de").outlook3 = [{ month: "2026-11", label: "normal" }, { month: "2026-12", label: "drier" }, { month: "2027-01", label: "wetter" }, { month: "2027-02", label: null }];  // unlabelled month is skipped
    const at = (y, m, d, id = "tran_de") => ctx.Ahead.outlook(id, new Date(y, m - 1, d));
    const on = at(2026, 11, 24), dec = at(2026, 12, 15), last = at(2026, 12, 16), old = at(2026, 12, 17), pt = at(2026, 11, 24, "nope");
    S.seasonal.issued = "2026-12-20";  // a late issue, so the months run out (1 Feb) before the 45 days do (3 Feb)
    console.log(JSON.stringify({ on, dec, last, old, pt, jan: at(2027, 1, 31), end: at(2027, 2, 1) }));
    """
    r = node_eval(js)
    assert r["on"] and r["dec"] and r["last"] and r["jan"] and not r["end"] and not r["old"] and not r["pt"], r  # 45 days from 1 Nov is 16 Dec: hidden from 17 Dec
    assert r["on"]["en"].startswith("Rain outlook, Nov near normal; Dec drier; Jan wetter. ECMWF SEAS5 via Open-Meteo, not bias-corrected, run of 1 Nov 2026, the start of the first forecast month.") and "Feb" not in r["on"]["en"].split(".")[0] and "mm" not in r["on"]["en"].split()
    assert r["on"]["vi"].startswith("D\u1ef1 b\u00e1o m\u01b0a: th\u00e1ng 11 g\u1ea7n m\u1ee9c th\u01b0\u1eddng l\u1ec7; th\u00e1ng 12 m\u01b0a \u00edt h\u01a1n th\u01b0\u1eddng l\u1ec7;") and "t\u00ednh ng\u00e0y 1/11/2026" in r["on"]["vi"]
    assert not r["dec"]["en"].startswith("Rain outlook, Nov") and r["dec"]["en"].startswith("Rain outlook, Dec")  # November is over


def test_rice_price():
    """The fetcher finds the Bac Lieu 5% series by name in a saved FPMA listing and keeps monthly averages; build gives the 2020-26 median and %; Ahead.price hides it after 3 months."""
    from datetime import date
    import fetch_prices
    fx = json.loads((build.HERE / "fixtures" / "fpma_bac_lieu_rice.json").read_text(encoding="utf-8"))
    meta = fetch_prices.find(fx["listing"])
    assert meta["uuid"] == "756c8234-c859-404c-9752-20bd51745801" and meta["market_name"] == "Bac Lieu", meta  # the An Giang decoy is skipped
    got = fetch_prices.parse(meta, fx["series"], date(2026, 12, 1))
    assert fetch_prices.parse(meta, fx["series"], date(2026, 11, 24))["months"][-1]["month"] == "2026-10"  # the current month is dropped
    assert got["months"][0] == {"month": "2025-10", "vnd_kg": 9587.5} and got["months"][-1] == {"month": "2026-11", "vnd_kg": 12000.0} and len(got["months"]) == 14, got["months"]  # weekly points dropped
    assert got["price_type"] == "WHOLESALE" and got["source"] == "Vietnam Food Association"
    for bad in (lambda: fetch_prices.find({"results": []}), lambda: fetch_prices.find({"results": fx["listing"]["results"] * 2}),
                lambda: fetch_prices.parse(meta, dict(fx["series"], uuid="x")), lambda: fetch_prices.parse(meta, dict(fx["series"], datapoints=fx["series"]["datapoints"][:3]))):
        try:
            bad()
            assert False, "expected ValueError"
        except ValueError:
            pass
    r = build.rice_price({"uuid": "u", "market": "Bac Lieu", "source": "S", "source_url": "U", "months": [{"month": m, "vnd_kg": v} for m, v in
        [("2019-12", 1000), ("2020-01", 8000), ("2020-02", 9000), ("2020-03", 12000), ("2020-04", 20000)]]})
    assert (r["median"], r["n"], r["pct"], r["month"]) == (10500, 4, 90.5, "2020-04"), r  # 2019 is outside the span; 20000 / 10500 - 1
    build.build()
    d = json.loads(build.OUT.read_text(encoding="utf-8"))
    assert d["rice_price"] and d["rice_price"]["n"] >= 60 and d["rice_price"]["month"] >= "2026-10", d["rice_price"]
    js = r"""
    const ctx = load(["money.js", "ahead.js"], { SITES_JSON: sites() });
    const S = ctx.SITES_JSON; S.fx = { usd_vnd: 25000, date: new Date().toISOString().slice(0, 10) };
    S.rice_price = { month: "2026-11", vnd_kg: 12000, median: 10550, pct: 13.7, n: 83, uuid: "u" };
    const at = (y, m, d) => ctx.Ahead.price(new Date(y, m - 1, d));
    const sh = ctx.Ahead.price(new Date(2026, 10, 24), true), on = at(2026, 11, 24), feb = at(2027, 2, 28), mar = at(2027, 3, 1);
    S.rice_price.pct = -4.26; S.rice_price.vnd_kg = 9234.5; const dn = at(2026, 12, 1);
    S.fx = null; const nofx = at(2026, 12, 1); S.rice_price = null;
    console.log(JSON.stringify({ sh, on, feb, mar, dn, nofx, none: at(2026, 11, 24) }));
    """
    o = node_eval(js)
    assert o["on"] and o["feb"] and not o["mar"] and not o["none"], o  # month 2026-11 is 3 months old on 28 Feb 2027, 4 on 1 Mar
    assert o["on"]["en"] == ("Rice price (B\u1ea1c Li\u00eau wholesale, FAO/VFA, Nov 2026): $0.48/kg (milled, 5% broken), 13.7% above its 2020\u201326 median (83 months). "
                             "Profit figures are fixed published medians; they do not move with this price."), o["on"]["en"]
    assert o["sh"]["en"] == "Rice price (milled, wholesale, FAO/VFA, Nov 2026): $0.48/kg, +13.7% vs 2020\u201326 median", o["sh"]
    assert o["sh"]["vi"] == "Gi\u00e1 g\u1ea1o (g\u1ea1o xay x\u00e1t, b\u00e1n bu\u00f4n, FAO/VFA, th\u00e1ng 11/2026): 12.000 \u0111\u1ed3ng/kg, +13,7% so v\u1edbi m\u1ee9c th\u01b0\u1eddng 2020\u201326", o["sh"]
    assert o["on"]["vi"].startswith("Gi\u00e1 g\u1ea1o (b\u00e1n bu\u00f4n B\u1ea1c Li\u00eau, FAO/VFA, th\u00e1ng 11/2026): 12.000 \u0111\u1ed3ng/kg (g\u1ea1o 5% t\u1ea5m), 13,7% cao h\u01a1n m\u1ee9c th\u01b0\u1eddng 2020\u201326 (83 th\u00e1ng).")
    assert "$0.37/kg" in o["dn"]["en"] and "9,235 \u20ab/kg" in o["nofx"]["en"] and "4.3% below" in o["dn"]["en"] and "9.235 \u0111\u1ed3ng/kg" in o["dn"]["vi"] and "4,3% th\u1ea5p h\u01a1n" in o["dn"]["vi"], o["dn"]


def test_commune_greenness():
    """A commune's greenness comes from its rice pixels' median with the pins' MODIS rules; fill and water are left out."""
    import numpy as np
    import fetch_commune_ndvi as f
    got = f.medians(np.array([[8000, 6000, -3000], [2000, -3000, -3000]], np.int16),
                    {"a": (np.array([0, 0, 0]), np.array([0, 1, 2])), "b": (np.array([1, 1]), np.array([1, 2]))})
    assert got == {"a": 700, "b": None}, got
    days = [date(2000, 12, 1) + timedelta(16 * k) for k in range(570)]
    two = [800 if d.month in (2, 3, 7, 8) else 200 for d in days]  # two green peaks a year, bare between them
    out = build.commune_greenness({"dates": [d.isoformat() for d in days], "communes": {"rice": two, "water": [100] * len(days), "none": [None] * len(days)}})
    assert set(out) == {"rice"}, out.keys()
    nd, nd_e = out["rice"]
    assert nd["rice_land"] and 1.8 <= nd["crops_per_year"] <= 2.2 and 5 in nd["bare_months"] and len(nd["monthly"]) == len(nd_e["monthly"]) == 12, nd


def test_commune_places():
    """Every commune gets a record shaped like a province point's, with cards, and salt from its station in commune_salt.json."""
    rot = json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))["rotations"]
    recs = build.commune_places(rot)
    communes = json.loads((build.ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    assert set(recs) == set(communes) and len(recs) == 555
    assert "None‰" not in json.dumps(recs, ensure_ascii=False), "a fresh-water commune has no station reading to quote"
    # an official calendar's winter-spring rice counts as clear (the app notes the water instead of marking it)
    clear = lambda c, m: c["months"][m - 1] == "-" or (c.get("official") and c["months"][m - 1] == "R1")
    stuck = [r["name"]["en"] for r in recs.values() if r["flood_months"] and not any(
        all(clear(c.get("variants", {}).get(c.get("crop_default")) or c, m) for m in r["flood_months"]) for c in r["cards"])]
    assert not stuck, ("every commune that floods has a plan clear of the flood months", stuck)
    point = json.loads(build.PROV_OUT.read_text(encoding="utf-8"))["places"][0]
    picks = json.loads(match_salt.OUT.read_text(encoding="utf-8"))["communes"]
    brackish = {x["id"] for x in rot if x.get("needs_brackish")}
    assert brackish
    news = next(r for r in recs.values() if r["salinity"].get("station") == "Nàng Âm")
    assert news["salinity"]["months"] == [1, 2, 3] and "newspaper" in news["salinity"]["note"]["en"], news["salinity"]
    said = json.dumps([news["summary"], news["cards"]], ensure_ascii=False)
    assert "Nàng Âm sluice" in said and "Nàng Âm station" not in said and "trạm Nàng Âm" not in said
    assert sum(len(r["cards"]) < len(rot) for r in recs.values()) > 100
    assert sum(r["ndvi"] is not None for r in recs.values()) > 390, "commune greenness lost: is data/raw/commune_ndvi.json.gz there?"
    for i, r in recs.items():
        assert set(r) == set(point) | {"former", "former_name", "water", "salt_forecast", "flood_months", "outline"} and r["scored"] and (r["ndvi"] is None or r["ndvi"]["rice_land"]) and r["rain_check"] is None, i
        assert r["outline"] and all(len(ring) >= 3 for ring in r["outline"]), i
        assert r["flood_months"] is None or set(r["flood_months"]) <= {8, 9, 10, 11, 12}, i
        assert (r["water"] or {}).get("station") == picks[i][0], i
        station, why = picks[i]
        fresh = why.startswith(match_salt.FRESH_WHY)
        assert r["salinity"].get("station") == r["elnino"]["salinity"].get("station") == station, i
        assert (r["salinity"]["level"] == build.UNKNOWN) == (station is None and not fresh), i
        if fresh:  # past the farthest salt: counted as fresh, scored, and never said to have a station
            assert station is None and r["salinity"]["inland"] and r["salinity"]["months"] == [] and any("none reported" in s["en"] for s in r["summary"]), i
            assert all(c["confidence"] == "low" and c["scores"].get("salt") is not None for c in r["cards"] if c.get("confidence")), i
        if match_salt.BORROWED in why:  # a borrowed station: always Low confidence, and the text says borrowed
            assert r["salinity"]["borrowed"] and r["water"]["borrowed"] and r["salinity"]["km"] <= build.SALT_KM, i
            assert all(c["confidence"] == "low" and not c["not_here"] for c in r["cards"] if c.get("confidence")) and any("borrowed" in s["en"] for s in r["summary"]), i
            assert all(any("borrowed" in w["en"] for w in c["why"] + c["risks"]) for c in r["cards"] if c.get("confidence")), i
        for cards in (r["cards"], r["elnino"]["cards"]):
            assert len(cards) == len(rot) - fresh and any(c["id"] in brackish for c in cards) != fresh, i
        assert len(r["climate"]["et0_mm"]) == 12 and len(gzip.compress(json.dumps(r, ensure_ascii=False).encode("utf-8"))) < 25_000, i
    cells = {"communes": {"x": ["a", "b"]}, "era5": {"a": {}}, "era5_land": {"b": {}}}
    with _raises(ValueError):  # a month missing from the cells stops the build, as missing rain does
        build.cell_climate(cells, "x", build.typical_year, {})
    # the commune around a pin reads close to the pin's own weather and rain (other download, same ERA5 and CHIRPS)
    pin = next(s for s in json.loads(build.OUT.read_text(encoding="utf-8"))["sites"] if s["id"] == "vinh_chau")
    near = min(recs.values(), key=lambda r: (r["lat"] - pin["lat"]) ** 2 + (r["lon"] - pin["lon"]) ** 2)
    for k, tol in (("et0_mm", 0.03), ("rain_mm", 0.15), ("hot_days", 0.25)):
        a, b = sum(near["climate"][k]), sum(pin["climate"][k])
        assert abs(a - b) <= tol * b + 3, (k, a, b)


def test_score_parity():
    """docs/app/score.js (Plan Lab, dashboard pests) gives every card in sites.json the same scores as build.py."""
    js = r"""
    const ctx = load(["builder.js", "score.js"], { SITES_JSON: sites(), module: {} });
    const out = [];
    for (const s of ctx.SITES_JSON.sites) for (const view of ["typical", "elnino"]) {
      for (const c of (view === "typical" ? s.cards : s.elnino.cards)) {
        for (const x of c.variants ? Object.values(c.variants).map(v => ({ ...v, id: c.id })) : [c]) {
          out.push({ site: s.id, view, id: x.id, crop: x.crop || null, js: ctx.Score.ofCard(s.id, view, x, x.crop).scores, py: x.scores });
        }
      }
    }
    console.log(JSON.stringify(out));
    """
    res = node_eval(js)
    assert len(res) >= 5 * 2 * 7, len(res)  # 5 pins x 2 views x (4 cards + 3 upland crops)
    bad = [(r["site"], r["view"], r["id"], r["crop"], {k: (r["py"][k], r["js"][k]) for k in r["py"] if r["py"][k] != r["js"][k]})
           for r in res if r["py"] != r["js"]]
    assert not bad, bad


def test_builder_sync():
    """docs/app/builder.js (Plan Lab, written by build.write_builder) matches sites.json and the pipeline's constants and files."""
    text = (build.ROOT / "docs" / "app" / "builder.js").read_text(encoding="utf-8")
    line = next(ln for ln in text.splitlines() if ln.startswith("const BUILDER = "))
    b = json.loads(line[len("const BUILDER = "):].rstrip(";"))
    sites = {s["id"]: s for s in json.loads(build.OUT.read_text(encoding="utf-8"))["sites"]}
    assert set(b["sites"]) == set(sites)
    for sid, v in b["sites"].items():
        for view, sal in (("typical", sites[sid]["salinity"]), ("elnino", sites[sid]["elnino"]["salinity"])):
            w = v[view]
            assert (w["salt"], w["ppt"], w["max_ppt"], w["level"]) == (sal["months"], sal["station_ppt"], sal["max_ppt"], sal["level"]), \
                (sid, view, "run pipeline/build.py: builder.js is out of date")
    rot = json.loads((build.HERE / "rotations.json").read_text(encoding="utf-8"))
    assert b["rubric"] == rot["_rubric"] and b["const"]["SALT_FULL"] == build.SALT_FULL and b["const"]["WS_W"] == list(build.WS_W)
    assert b["rot_profit"] == {r["id"]: {"months": r["months"], "profit": r["profit"]} for r in rot["rotations"]}
    assert b["median"] == {k: build.median_profit(k) for k in b["median"]}


def test_station_monthly():
    # each month: that month's highest 10-day reading, averaged over the view's seasons with a reading; None without one
    typ, nino = salinity.station_views(salinity.DATA, "Trần Đề")
    m = salinity.station_monthly(salinity.DATA, "Trần Đề", typ)
    for mon in range(1, 13):
        per = {}
        for d, b in salinity.DATA["bulletins"].items():
            dd = build.date.fromisoformat(d)
            if dd.month == mon and "Trần Đề" in b["readings"] and dd.year + (dd.month == 12) in typ:
                per[dd.year] = max(per.get(dd.year, 0), b["readings"]["Trần Đề"])
        assert m[mon - 1] == (round(sum(per.values()) / len(per), 1) if per else None), (mon, m[mon - 1], per)
    assert m[6] is None  # July: no bulletin


def test_offline_precache():
    """sw.js saves every local file index.html loads (src, href, data-src) plus the data the app fetches, and each exists;
    the manifest's icons exist."""
    import re
    docs = pathlib.Path(__file__).resolve().parent.parent / "docs"
    sw, idx = (docs / "sw.js").read_text(encoding="utf-8"), (docs / "index.html").read_text(encoding="utf-8")
    pre = set(re.findall(r'^  "([^"]+)",?$', sw, re.M)) - {"./"}
    need = set(re.findall(r'(?:src|href)="((?:app|data)/[^"#?]+)"', idx)) | set(re.findall(r'data-src="([^"]+)"', idx))
    need |= {"index.html", "data/sites.json", "data/provinces.json", "data/salt_model.json", "data/salt_now.json", "app/costs.json", "manifest.webmanifest"}
    assert need <= pre, sorted(need - pre)
    assert all((docs / p).is_file() for p in pre), [p for p in pre if not (docs / p).is_file()]
    man = json.loads((docs / "manifest.webmanifest").read_text(encoding="utf-8"))
    assert all((docs / i["src"]).is_file() and i["src"] in pre for i in man["icons"])


def test_sw_parses():
    """sw.js must parse: a `//` comment once swallowed a closing `});`, the worker never registered, and the app
    lost its offline mode from 8 Dec 2026 until this test. Needs node (CI and the dev containers have it)."""
    import shutil
    import subprocess
    node = shutil.which("node")
    assert node, "node is needed to syntax-check docs/sw.js"
    sw = pathlib.Path(__file__).resolve().parent.parent / "docs" / "sw.js"
    r = subprocess.run([node, "--check", str(sw)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr


def test_share_preview_tags():
    """Zalo and Facebook read the static head, not the JS title: Vietnamese title, description, an absolute https preview image that
    exists in docs/, and a canonical address. qr.js (printed-plan QR) is vendored and cached for offline."""
    import re
    docs = pathlib.Path(__file__).resolve().parent.parent / "docs"
    idx = (docs / "index.html").read_text(encoding="utf-8")
    meta = dict(re.findall(r'<meta (?:property|name)="([^"]+)" content="([^"]*)"', idx))
    assert "chọn luân canh" in re.search(r"<title>(.*?)</title>", idx).group(1)
    assert meta["og:title"] and meta["og:description"] and meta["og:locale"] == "vi_VN" and meta["twitter:card"], meta
    base = "https://kp712.github.io/mekong_luclonghoi/"
    assert meta["og:url"] == base and f'<link rel="canonical" href="{base}">' in idx
    assert meta["og:image"].startswith(base) and (docs / meta["og:image"][len(base):]).is_file(), meta["og:image"]
    assert '"app/qr.js"' in (docs / "sw.js").read_text(encoding="utf-8") and (docs / "app" / "qr.js").is_file()


def test_index_html_well_formed():
    """index.html has no unmatched or unclosed tags and no repeated ids (a cut once left four stray end tags and
    two invisible links first in the Tab order)."""
    from html.parser import HTMLParser
    void = {"meta", "link", "br", "img", "input", "hr", "source", "path", "circle", "rect", "line", "use", "polyline", "polygon", "ellipse", "stop"}

    class P(HTMLParser):
        def __init__(self):
            super().__init__()
            self.open, self.bad, self.ids = [], [], []

        def handle_starttag(self, t, a):
            self.ids += [v for k, v in a if k == "id"]
            if t not in void:
                self.open.append(t)

        def handle_endtag(self, t):
            if t in void:
                return
            if self.open and self.open[-1] == t:
                self.open.pop()
            else:
                self.bad.append((self.getpos()[0], t))

    p = P()
    p.feed((pathlib.Path(__file__).resolve().parent.parent / "docs" / "index.html").read_text(encoding="utf-8"))
    assert not p.bad and not p.open, (p.bad, p.open)
    assert len(p.ids) == len(set(p.ids)), sorted({i for i in p.ids if p.ids.count(i) > 1})


def test_kttv_never_shrinks():
    lost = fetch_salinity_vietnam.lost_dates
    assert lost({"2025-04-10": {}, "2025-05-10": {}}, {"2025-05-10": {}, "2026-03-10": {}}) == ["2025-04-10"]
    assert lost({"2025-05-10": {}}, {"2025-05-10": {}, "2026-03-10": {}}) == []
    # a bulletin KTTV later removed (404) keeps its stored readings; other errors still stop the run
    import urllib.error
    keep = fetch_salinity_vietnam.keep_stored
    gone = urllib.error.HTTPError("u", 404, "Not Found", {}, None)
    assert keep(gone, "2025-04-10", {"2025-04-10": {}})
    assert not keep(gone, "2026-04-10", {"2025-04-10": {}})  # never on file: nothing to keep
    assert not keep(urllib.error.HTTPError("u", 500, "err", {}, None), "2025-04-10", {"2025-04-10": {}})
    assert not keep(OSError("reset"), "2025-04-10", {"2025-04-10": {}})


def test_km_and_far_points():
    assert build.km_text(9.84) == "9.8" and build.km_text(20.24) == "20" and build.km_text(20.5) == "21" and build.km_text(2.0) == "2.0"
    far = (21.03, 105.85)  # Hà Nội (outside the app's area now), hundreds of km from the southern bulletins
    assert salinity.nearest_station(salinity.DATA, *far)[1] > 100
    note = point_salinity(*far)[0]["note"]
    assert "outside the area covered by KTTV" in note["en"] and "km" not in note["en"] and "ngoài khu vực" in note["vi"]


def test_kttv_missing_station():
    db = dict(salinity.DATA, stations={k: v for k, v in salinity.DATA["stations"].items() if k != "Gò Quao"})
    try:
        point_salinity(10.0, 106.0, db)
        assert False, "expected ValueError"
    except ValueError as e:
        assert "Gò Quao" in str(e)
    pts = points()
    for pid in ("dong_thap", "an_giang"):  # inland on the Tiền / Hậu: no station within 50 km
        assert point_salinity(pts[pid]["lat"], pts[pid]["lon"])[0]["level"] == build.UNKNOWN, pid


def test_write_dated_keeps_old_date():
    import tempfile
    p = pathlib.Path(tempfile.mkdtemp()) / "x.json"
    p.write_text(json.dumps({"generated": "2000-01-01", "a": [1, 2]}), encoding="utf-8")
    build.write_dated(p, {"a": (1, 2)})  # same data (tuple round-trips to list): date kept
    assert json.loads(p.read_text(encoding="utf-8"))["generated"] == "2000-01-01"
    build.write_dated(p, {"a": [3]})
    assert json.loads(p.read_text(encoding="utf-8"))["generated"] != "2000-01-01"


def test_one_mode():
    """One mode: no Simple/Advanced switch or branch is left in the app."""
    import re
    bad = re.compile(r"ui-simple|ui-advanced|dv-simple|dv-adv|\badv\(\)|\bui === |st\.ui|data-ui=|data-dvmode|data-dvui|uSimple|uAdv|uiPick|cmp-btn|renderCompare|App\.setUi")
    root = build.ROOT / "docs"
    hits = [(p.name, n) for p in [*root.glob("app/*.js"), *root.glob("app/*.css"), root / "index.html"]
            for n, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1) if bad.search(line)]
    assert not hits, hits


def test_hlsvi_parse():
    """fetch_hlsvi on a saved fixture (real CMR-STAC ids, 3x3 windows): one tile per date and sensor, S30 first, the Fmask bits 1-3 rule, scaling, fill."""
    fx = json.loads((build.HERE / "fixtures" / "hlsvi_stac.json").read_text(encoding="utf-8"))
    picked = fetch_hlsvi.pick(fx["features"])
    assert [(d, s) for d, s, _ in picked] == [("2025-01-14", "S30"), ("2025-01-19", "S30"), ("2025-01-11", "L30"), ("2025-01-19", "L30")], picked
    assert all(".T48PWR." in f["id"] for _, _, f in picked)  # of the two overlapping tiles the first by id
    w = fx["windows"]
    rec = fetch_hlsvi.make_record("S30", w["clear"])  # water (bit 5) and the median of 9 values: 0.8
    assert rec == {"ndvi": 0.8, "ndwi": -0.4, "ndmi": 0.15, "evi": 0.5, "sensor": "S30"}, rec
    assert fetch_hlsvi.make_record("L30", w["cloud_edge"]) is None  # bit 2
    assert fetch_hlsvi.make_record("L30", w["outside_tile"]) is None  # 255
    assert fetch_hlsvi.make_record("L30", w["fill_ndvi"]) is None


def test_pin_chart_hlsvi():
    """The pins' greenness chart uses HLS-VI dates only; a calendar month with fewer than 3 clear dates in the view is a gap (None), in both views."""
    day = lambda y, m, d: f"{y}-{m:02d}-{d:02d}"
    series = {day(2017, 1, 5): 0.8, day(2018, 1, 9): 0.7, day(2019, 1, 20): 0.9,  # Jan: 3 dates, 3 years
              day(2017, 7, 5): 0.2, day(2018, 7, 9): 0.9}  # Jul: 2 dates: a gap, never a mean of 0.55
    ch = build.hlsvi_chart(series, lambda d: True)
    assert ch["monthly"][0] == 0.8 and ch["monthly_min"][0] == 0.7 and ch["monthly_max"][0] == 0.9, ch
    assert ch["monthly"][6] is None and ch["monthly_min"][6] is None and ch["monthly_max"][6] is None
    assert ch["monthly"][1] is None and ch["hlsvi_dates"][0] == 3 and ch["hlsvi_dates"][6] == 2
    assert build.hlsvi_chart(series, lambda d: d.year < 2019)["monthly"][0] is None  # the view counts its own dates
    d = json.loads((build.OUT.parent / "sites.json").read_text(encoding="utf-8"))
    assert d["hlsvi"] == {"from": 2015, "to": build.PERIOD[1].year, "elnino": sum(y >= 2015 for y in build.ELNINO)}
    assert build.cite(build.HLS_VI_SRC)  # the chart's source is in the list
    for s in d["sites"]:
        raw = json.loads((build.RAW / f"hlsvi_{s['id']}.json").read_text(encoding="utf-8"))["dates"]
        assert min(raw) >= "2015-12-01" and all(r["sensor"] in ("S30", "L30") for r in raw.values()), s["id"]
        for view, keep in ((s["ndvi"], build.typical_year), (s["elnino"]["ndvi"], build.in_elnino)):
            exp = build.hlsvi_chart({k: r["ndvi"] for k, r in raw.items()}, keep)
            for k in ("monthly", "monthly_min", "monthly_max"):
                assert view[k] == exp[k], (s["id"], k)
            for i, n in enumerate(view["hlsvi_dates"]):
                assert (view["monthly"][i] is None) == (n < 3), (s["id"], i, n)
        assert d["chart_src"] and s["ndvi"]["crops_per_year"] > 0  # the crop count stays MODIS


def test_bare_kind():
    """A MODIS bare month is "flooded" when most HLS-VI bare dates (ndvi < BARE) meet Xiao 2005 (ndmi + 0.05 >= evi), else "dry"; under 3 bare dates: no label."""
    rec = lambda ndvi, ndmi, evi: {"ndvi": ndvi, "ndmi": ndmi, "evi": evi}
    wet, dry, green = rec(0.2, 0.1, 0.1), rec(0.2, -0.2, 0.1), rec(0.8, 0.3, 0.6)
    day = lambda y, m, d: f"{y}-{m:02d}-{d:02d}"
    dates = {day(2017, 10, 1): wet, day(2018, 10, 1): wet, day(2019, 10, 1): dry,  # Oct: 2 of 3 flooded
             day(2017, 2, 1): dry, day(2018, 2, 1): dry, day(2019, 2, 1): wet,  # Feb: dry
             day(2017, 3, 1): wet, day(2018, 3, 1): wet,  # Mar: only 2 bare dates
             day(2017, 4, 1): green, day(2018, 4, 1): green, day(2019, 4, 1): green,  # Apr: HLS is green, no label
             day(2014, 5, 1): wet, day(2015, 5, 1): wet, day(2016, 5, 1): wet}  # May: 2014 and 2015 are before HLS-VI (Dec 2015): one date left
    assert build.bare_kind(dates, [2, 3, 4, 10, 5]) == {2: "dry", 10: "flooded"}, build.bare_kind(dates, [2, 3, 4, 10, 5])
    assert build.bare_kind(dates, [1, 12]) == {}  # no dates at all
    d = json.loads((build.OUT.parent / "sites.json").read_text(encoding="utf-8"))
    for s in d["sites"]:
        if s["ndvi"]:
            assert set(s["ndvi"]["bare_kind"]) <= {str(m) for m in s["ndvi"]["bare_months"]}, s["id"]  # JSON keys are month numbers as strings
            assert set(s["ndvi"]["bare_kind"].values()) <= {"dry", "flooded"}


def test_limits_parse():
    """The six 4‰ reach lines of the 31 May 2026 bulletin (the forecast block, after "Bảng 2"); a bulletin without the block gives none."""
    pages = json.loads((build.HERE / "fixtures" / "kttv_forecast_20260531.json").read_text(encoding="utf-8"))
    assert limits.parse_limits(pages) == []  # that fixture holds only the forecast block, not the one for the 10 days just past
    got = [(x["rivers"], x["lo"], x["hi"]) for x in limits.parse_limits(pages, forecast=True)]
    assert got == [(["Vàm Cỏ Đông", "Vàm Cỏ Tây"], 30, 40), (["Cửa Tiểu", "Cửa Đại"], 15, 20), (["Cổ Chiên"], 12, 17),
                   (["Hàm Luông"], 22, 25), (["Hậu"], 20, 27), (["Cái Lớn"], 25, 30)], got
    assert limits.parse_limits([{"text": "no block", "tables": []}]) == [] == limits.parse_limits([{"text": "no block"}], forecast=True)
    # the 20 Apr 2024 bulletin (El Niño year; block text read from its PDF): the Vàm Cỏ line reached 90-120 km
    p24 = json.loads((build.HERE / "fixtures" / "kttv_limits_20240420.json").read_text(encoding="utf-8"))
    g24 = limits.parse_limits(p24)
    assert len(g24) == 6 and (g24[0]["rivers"], g24[0]["lo"], g24[0]["hi"]) == (["Vàm Cỏ Đông", "Vàm Cỏ Tây"], 90, 120)
    assert salinity.max_reach(dict(salinity.DATA, bulletins={"2024-04-20": {"readings": {}, "limits": g24}})) == 120


def test_max_reach():
    """salinity.max_reach is the largest hi of any stored bulletin's limits; None when no bulletin has them."""
    pages = json.loads((build.HERE / "fixtures" / "kttv_forecast_20260531.json").read_text(encoding="utf-8"))
    assert salinity.max_reach(dict(salinity.DATA, bulletins={})) is None
    assert salinity.max_reach(dict(salinity.DATA, bulletins={"2026-05-31": {"readings": {}}})) is None
    assert salinity.max_reach(dict(salinity.DATA, bulletins={"2026-05-31": {"readings": {}, "limits": limits.parse_limits(pages, forecast=True)}})) == 40


def test_salt_model():
    """The model fill: islands never get a river-distance value, an El Niño month with no reading of its own is the typical value times the
    measured ratio, the Mekong side stays under 4‰ in the wet-rule months, the months with no anchor anywhere are three classes only,
    and the export decodes back to within 0.25‰."""
    db = salinity.DATA
    edge = salt_model.coast()  # MAINLAND_ARCS are positions in vn_geo.js: make_outlines.py renumbers them when a province is added
    km = sum(math.hypot((p[i + 1][0] - p[i][0]) * 110.57, (p[i + 1][1] - p[i][1]) * 109.6) for p in edge for i in range(len(p) - 1))
    assert len(edge) == len(salt_model.MAINLAND_ARCS) and 700 < km < 900, ("the sea edge changed: re-pick salt_model.MAINLAND_ARCS", len(edge), km)
    r = salt_model.model(db)
    g = r["grid"]
    assert {c[2] for c in g} == {"E", "W", "I"} and all(c[2] == "I" for c in g if c[1] < 104.3)
    assert all(s != "fit" and s != "fit, few anchors" for v in r["src"].values() for s in v["I"]), "islands use no river-distance fit"
    assert all(e >= 2 and e == e for v in r["err"].values() for z in v.values() for e in z)
    assert r["cls"] and r["cls"] == [m + 1 for m in range(12) if not any(salt_model.anchors(db, "typical", m).values())]
    ok = {c for _, c in salt_model.CLASSES}
    assert all(x < 4 for v in r["val"].values() for m in r["cls"] for x in v[m - 1]), "a month with no reading is painted salty"
    for v in r["val"]:
        assert all(set(r["val"][v][m - 1]) <= ok for m in r["cls"]), "class months hold class values only"
        assert all(0 <= x <= salt_model.CHARS / 2 for ms in r["val"][v] for x in ms)
    ratios = [salt_model.elnino_ratio(db, m) for m in range(12)]
    e = [k for k, c in enumerate(g) if c[2] == "E"]
    for m in range(12):
        if r["src"]["elnino"]["E"][m] == "derived" and ratios[m] is not None and m + 1 not in r["cls"]:
            assert all(abs(r["val"]["elnino"][m][k] - r["val"]["typical"][m][k] * ratios[m]) < 1e-9 for k in e), m
        if r["src"]["typical"]["E"][m] == "interpolated, capped":
            assert max(r["val"]["typical"][m][k] for k in e) <= salt_model.WET_CAP and m + 1 in salt_model.WET_MONTHS
    x = salt_model.export(r)
    assert len(x["mask"]) == x["cols"] * (len(x["mask"]) // x["cols"]) and x["mask"].count(".") < len(x["mask"])
    n = len(x["mask"]) - x["mask"].count(".")
    assert n == len(g) and all(len(s) == n for v in x["val"].values() for s in v) and len(x["val"]["elnino"]) == 12
    order = sorted(range(len(g)), key=lambda k: (round(g[k][0] / salt_model.STEP), round(g[k][1] / salt_model.STEP)))
    assert all(abs(ord(x["val"]["typical"][1][i]) - 33 - 2 * r["val"]["typical"][1][k]) <= 0.5 + 1e-9 for i, k in enumerate(order[:50]))


def test_prefs():
    """Prefs (docs/app/prefs.js) is the one owner of the language and of saved settings: "en" only when saved as "en"; setLang saves it, sets
    <html lang> and tells the subscribers in the order they subscribed; JSON values round trip and fall back; storage that throws never throws."""
    js = r"""
    const path = root + "/app/prefs.js", doc = { documentElement: { lang: "" } };
    const fresh = (storage) => { globalThis.localStorage = storage; globalThis.document = doc; delete require.cache[require.resolve(path)]; return require(path); };
    const mem = (init) => { const m = { ...init }; return { m, getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v) }, removeItem: (k) => { delete m[k] } }; };
    const out = {};
    out.en = fresh(mem({ "mre-lang": "en" })).lang;
    out.junk = fresh(mem({ "mre-lang": "fr" })).lang;
    let st = mem({}), P = fresh(st);
    out.dflt = [P.lang, doc.documentElement.lang];
    const seen = []; P.onLang((l) => seen.push("a" + l)); P.onLang((l) => seen.push("b" + l));
    P.setLang("en"); P.setLang("xx");
    out.set = [P.lang, st.m["mre-lang"], doc.documentElement.lang, seen];
    P.setJson("k", { a: [1, 2] }); st.m.bad = "{"; P.set("r", "x"); P.drop("r");
    out.json = [P.getJson("k", null), P.getJson("none", 7), P.getJson("bad", 8), P.get("r"), P.get("k")];
    const boom = { getItem() { throw new Error("blocked") }, setItem() { throw new Error("blocked") }, removeItem() { throw new Error("blocked") } };
    P = fresh(boom); P.setLang("en"); P.set("a", "1"); P.drop("a");
    out.boom = [P.lang, P.get("a"), P.getJson("a", 5), P.setJson("a", 1) === null];
    const hits = []; globalThis.Image = function () { const o = {}; Object.defineProperty(o, "src", { set: (v) => hits.push(v) }); return o };
    st = mem({}); P = fresh(st); P.countUrl = "https://x.example"; P.count("a");
    P.setCount(false); P.count("b"); out.off = fresh(st).countOn();   // "off" survives a reload
    P.countUrl = "https://x.example"; P.setCount(true); P.count("c"); P.countUrl = ""; P.count("d");
    globalThis.location = { hostname: "localhost" }; P = fresh(mem({})); P.countUrl = "https://x.example"; P.count("e"); delete globalThis.location;
    out.count = [hits, P.countOn()];
    console.log(JSON.stringify(out));
    """
    r = node_eval(js)
    assert r["dflt"] == ["vi", "vi"] and r["en"] == "en" and r["junk"] == "vi", r
    assert r["set"] == ["vi", "vi", "vi", ["aen", "ben", "avi", "bvi"]], r  # setLang("xx") falls back to vi
    assert r["json"] == [{"a": [1, 2]}, 7, 8, None, '{"a":[1,2]}'], r
    assert r["boom"] == ["en", None, 5, True], r
    hit = "https://x.example/count?p=%2F"
    open_ping = "https://kenpham.goatcounter.com/count?p=%2Fopen&e=true"   # sent as the script loads
    assert r["count"] == [[open_ping, hit + "a&e=true", hit + "c&e=true"], True] and r["off"] is False, r  # on by default; nothing when off, without a URL or on localhost


def test_season_js():
    """Season (docs/app/season.js, no DOM): the clock and its subscribers, who may harvest early, and the 12-month window from what is in the
    field now: the crop in the field first, a season that would start while the field is busy waits, or is sown late when 3 months are left."""
    js = r"""
    const S = load(["season.js"]).Season, noon = (y, m, d) => new Date(y, m - 1, d, 12), day = (y, m, d) => new Date(y, m - 1, d);
    // rice Dec-Mar and Jun-Sep, indexed by calendar month like every rotation card
    const card = { months: ["R1", "R1", "R1", "-", "-", "R2", "R2", "R2", "R2", "-", "-", "R1"] }, from = noon(2026, 11, 1), out = {};
    const win = (nw) => S.windowOf(card, nw, from);
    const codes = (w) => w.cells.map((c) => c.code + (c.late ? "L" : "") + (c.src === "wait" ? "w" : ""));
    const rice = (weeks) => ({ k: "R", weeks, at: +from });
    out.busy4 = codes(win(rice(4))); out.busy12 = codes(win(rice(12))); out.busy8 = codes(win(rice(8)));
    out.free = codes(win({ k: "-", at: +from })); out.none = codes(win(null));
    out.valid = [S.valid(null), S.valid({ k: "X", at: 1 }), S.valid({ k: "R", at: 0 }), S.valid({ k: "-", at: 1 }), S.growing({ k: "-", at: 1 }), S.growing(rice(4))];
    out.early = [S.earlyOk({ ...rice(3) }), S.earlyOk(rice(6)), S.earlyOk(rice(1)), S.earlyOk({ ...rice(6), k: "S" }), S.earlyOk({ k: "-", at: 1, weeks: 3 }),
                 S.earlyWeeks(rice(3)), S.earlyWeeks({ ...rice(6), k: "S" })];
    out.harvest = [S.harvestOf(rice(3), "early") - from, S.harvestOf(rice(6), "early") - from, S.harvestOf(rice(3), "keep") - from].map((ms) => ms / S.WEEK);
    out.left = S.weeksLeft(rice(4), noon(2026, 11, 15));
    const w = win(rice(4)), r = w.runs;
    out.runs = r.map((x) => [x.code, x.cur, x.len]);  // the crop now (95 days to its harvest), then two seasons cut to 100 days
    out.marks = S.marks(r[1]).map((x) => x.k); out.upland = S.marks({ k: "U" }).length;
    out.drain = S.days(S.marks(r[1])[3].date, r[1].har);
    const inRun = S.at(w, day(2027, 1, 15)), gap = S.at(w, day(2027, 4, 15));
    out.at = [inRun.run.code, inRun.day, inRun.left, gap.run, gap.next.code, gap.wait];
    const seen = []; console.error = () => {};
    S.on(() => { throw new Error("a bad subscriber") }); S.on((d) => seen.push(+d));
    const off = S.simOn(); S.set(noon(2026, 5, 5)); const on = [S.simOn(), +S.now() === +noon(2026, 5, 5)]; S.set(null);
    out.clock = [off, ...on, S.simOn(), seen.length];  // a subscriber that throws does not stop the next one
    console.log(JSON.stringify(out));
    """
    r = node_eval(js)
    keep = ["R0", "R1", "R1", "R1", "R1", "-", "-", "R2", "R2", "R2", "R2", "-"]
    assert r["busy4"] == keep, r["busy4"]  # harvest 29 Nov: Dec-Mar starts on time
    assert r["busy12"] == ["R0", "R0", "R0", "-w", "-w", "-", "-", "R2", "R2", "R2", "R2", "-"], r["busy12"]  # harvest 24 Jan: only Feb-Mar of Dec-Mar are left, so it waits
    assert r["busy8"] == ["R0", "R0", "R1L", "R1L", "R1L", "-", "-", "R2", "R2", "R2", "R2", "-"], r["busy8"]  # harvest 27 Dec: 3 months are left, so it is sown late
    assert r["free"] == ["-"] + keep[1:] == r["none"], (r["free"], r["none"])  # nothing in the field, or nothing entered: the card as it is
    assert r["valid"] == [False, False, False, True, False, True], r["valid"]
    assert r["early"] == [True, False, False, True, False, 1, 1], r["early"]  # rice only in its last 4 weeks (and 2 weeks out), shrimp any time
    assert r["harvest"] == [1, 6, 3], r["harvest"]
    assert r["left"] == 2, r["left"]
    assert r["runs"] == [["R0", True, 95], ["R1", False, 100], ["R2", False, 100]], r["runs"]
    assert r["marks"] == ["top1", "top2", "top3", "drain"] and r["upland"] == 0 and r["drain"] == 11, r
    assert r["at"] == ["R1", 25, 75, None, "R2", 68], r["at"]
    assert r["clock"] == [False, True, True, False, 2], r["clock"]


def test_next_crop():
    """Season.windowOf with unsafe months: the next crop not yet sown moves to its first month without salt or flood, the timeline moves with it,
    the answer is the same as the months pass, and there is no sowing month when none leaves 3 months before the following crop."""
    js = r"""
    const S = load(["season.js"]).Season, noon = (y, m) => new Date(y, m - 1, 1, 12), idx = (y, m) => y * 12 + m - 1;
    const card = { months: ["R1", "R1", "R1", "-", "-", "-", "-", "-", "-", "-", "R1", "R1"] };   // rice Nov-Mar
    card.months = ["R1", "R1", "-", "R2", "R2", "R2", "R2", "-", "-", "-", "R1", "R1"];          // and Apr-Jul
    const bad = (salt, flood = []) => (m) => (salt.includes(m + 1) ? "salt" : flood.includes(m + 1) ? "flood" : "");
    const win = (from, unsafe, nw = null) => S.windowOf(card, nw, from, undefined, unsafe);
    const sow = (w) => { const s = w.sow; return s && [s.code, s.planned - idx(2027, 1), s.from == null ? null : s.from - idx(2027, 1), s.to == null ? null : s.to - idx(2027, 1), s.why, s.before, s.during] };
    const codes = (w) => w.cells.map((c) => c.code + (c.src === "wait" ? "w" : ""));
    const out = {};
    const a = win(noon(2026, 12), bad([1, 2, 3, 4]));
    out.moved = [sow(a), codes(a), a.runs.filter((r) => r.code === "R2").map((r) => [r.sow.getMonth() + 1, r.har.getMonth() + 1])];
    out.may = sow(win(noon(2027, 5), bad([1, 2, 3, 4])));
    const aug = win(noon(2027, 8), bad([1, 2, 3, 4]));   // the moved crop is in the ground now
    out.later = [codes(aug).slice(0, 3), aug.runs[0].code, aug.runs[0].sow.getMonth() + 1, aug.runs[0].har.getMonth() + 1, sow(aug)[0]];
    const past = win(noon(2027, 9), bad([4, 5, 6, 7, 8, 9]));
    out.pastNone = codes(win(noon(2027, 6), bad([4, 5, 6, 7, 8, 9]))).slice(0, 2).concat(past.runs.filter((r) => r.code === "R2").map((r) => r.sow.getFullYear()));
    out.safe = [sow(win(noon(2026, 12), bad([]))), codes(win(noon(2026, 12), bad([]))).join() === codes(win(noon(2026, 12))).join()];
    out.flood = sow(win(noon(2026, 12), bad([], [4])));
    const n = win(noon(2026, 12), bad([4, 5, 6, 7, 8, 9]));
    out.none = [sow(n), codes(n).slice(4, 8)];
    out.shrimp = S.windowOf({ months: ["S", "S", "S", "-", "-", "-", "-", "R1", "R1", "R1", "-", "-"] }, null, noon(2026, 12), undefined, bad([1, 2, 3])).sow;
    out.busy = sow(win(noon(2027, 3), bad([1, 2, 3, 4]), { k: "R", weeks: 8, at: +noon(2027, 3) }));
    const rs = { months: ["S", "S", "S", "S", "S", "S", "-", "R1", "R1", "R1", "R1", "-"] };
    out.stock = codes(S.windowOf(rs, { k: "R", weeks: 4, at: +noon(2026, 12) }, noon(2026, 12), undefined, bad([1, 2, 3, 4, 5, 6]))).slice(0, 7);
    const july = { months: ["-", "-", "-", "R2", "R2", "R2", "R2", "R1", "R1", "R1", "-", "-"] };   // no month left to sow R2
    out.july = codes(S.windowOf(july, null, noon(2027, 4), undefined, bad([1, 2, 3, 4, 5, 6]))).slice(0, 4);
    const late = { months: ["R1", "R1", "R1", "-", "R2", "R2", "R2", "R2", "-", "-", "-", "R1"] };   // rice May-Aug, then December
    const both = S.windowOf(late, null, noon(2027, 3), undefined, bad([1, 2, 3, 4, 5], [10, 11]));
    out.both = [sow(both), both.sow && both.sow.latest - idx(2027, 1)];
    const early = { months: ["R1", "R1", "-", "-", "-", "R2", "R2", "R2", "R2", "-", "R1", "R1"] };   // winter rice from November, in water
    out.official = [true, false].map((official) => sow(S.windowOf({ ...early, official }, null, noon(2027, 10), undefined, bad([], [10, 11]))));
    console.log(JSON.stringify(out));
    """
    r = node_eval(js)
    assert r["stock"] == ["R0", "S", "S", "S", "S", "S", "S"], r["stock"]  # rice still standing: shrimp is stocked late, not dropped
    assert r["july"] == ["-w", "-w", "-w", "-"], r["july"]  # July is not salty, so it is not called too salty
    assert r["both"] == [["R2", 4, 5, 5, "salt", True, False], 5], r["both"]  # June only: a July sowing would still be out in October's flood
    assert [x[1:5] for x in r["official"]] == [[10, 10, 10, ""], [10, 11, 12, "flood"]], r["official"]  # an official November sowing stays
    assert r["moved"][0] == ["R2", 3, 4, 5, "salt", True, False], r["moved"]  # planned April, salty to April: May to June
    assert r["moved"][1] == ["R1", "R1", "R1", "-", "-w", "R2", "R2", "R2", "R2", "-", "-", "R1"], r["moved"]
    assert r["moved"][2] == [[5, 8]], r["moved"]
    assert r["may"] == r["moved"][0], r["may"]  # seen again in May: the same advice
    assert r["later"] == [["R2", "-", "-"], "R2", 5, 8, "R1"], r["later"]  # in August it is still the May-August crop; the card moves on to the next
    assert r["pastNone"] == ["-w", "-w"], r["pastNone"]  # a season with no safe month never turns into a crop in the ground
    assert r["safe"] == [["R2", 3, 3, 4, "", False, False], True], r["safe"]  # nothing unsafe: the plan as it is
    assert r["flood"] == ["R2", 3, 4, 5, "flood", False, False], r["flood"]
    assert r["none"] == [["R2", 3, None, None, "salt", False, False], ["-w", "-w", "-w", "-w"]], r["none"]  # latest start is August, salty to September
    assert r["shrimp"]["code"] == "S" and r["shrimp"]["why"] == "" and r["shrimp"]["from"] == r["shrimp"]["planned"], r["shrimp"]
    assert r["busy"][:4] == ["R2", 4, 4, 5], r["busy"]  # this rice is harvested in April: the next is sown from May


def test_fx_and_money_js():
    """fetch_fx.parse keeps a plausible dated rate and refuses the rest; Money (docs/app/money.js) writes dong in Vietnamese and whole dollars in
    English (cents only per kg), and falls back to dong when the rate is missing or older than 90 days."""
    import fetch_fx
    got = fetch_fx.parse({"date": "2026-12-10", "usd": {"vnd": 26091.88}}, date(2026, 12, 11))
    assert got["usd_vnd"] == 26092 and got["date"] == "2026-12-10", got
    for bad in ({"usd": {"vnd": 26000}}, {"date": "2026-12-10", "usd": {"vnd": 3}}, {"date": "2027-01-01", "usd": {"vnd": 26000}}, {"date": "x", "usd": {"vnd": 26000}}):
        try:
            fetch_fx.parse(bad, date(2026, 12, 11))
        except ValueError:
            continue
        raise AssertionError(bad)
    fx = json.loads(build.OUT.read_text(encoding="utf-8"))["fx"]
    assert fx and 10000 < fx["usd_vnd"] < 100000 and fx["date"], fx
    js = r"""
    const today = new Date().toISOString().slice(0, 10), old = new Date(Date.now() - 100 * 864e5).toISOString().slice(0, 10);
    const ctx = load(["money.js"], { Prefs: { lang: "en" }, SITES_JSON: { fx: { usd_vnd: 25000, date: today } } }), M = ctx.Money;
    const r = { en: [M.n(95.4, 1, false), M.n(0.04, 1, false), M.kg(7200, false), M.note(false)], vi: [M.n(95.4, 1, true), M.n(143000, 0, true), M.kg(7200, true), M.note(true)], dflt: M.n(95.4, 1) };
    ctx.Prefs.lang = "vi"; r.viDefault = M.n(95.4, 1);
    ctx.SITES_JSON.fx.date = old; r.stale = [M.n(95.4, 1, false), M.kg(7200, false), M.note(false), M.rate()];
    console.log(JSON.stringify(r));
    """
    r = node_eval(js)
    assert r["en"][:3] == ["$3,816", "$2", "$0.29/kg"] and r["en"][3].startswith("$1 = \u20ab25,000 ("), r
    assert r["vi"] == ["95,4", "143.000", "7.200 \u0111\u1ed3ng/kg", ""] and r["dflt"] == "$3,816" and r["viDefault"] == "95,4", r
    assert r["stale"] == ["95.4 M\u20ab", "7,200 \u20ab/kg", "", 0], r


def test_cost_js():
    """Cost.calc (docs/app/cost.js) adds up the middle of each crop's published cost figures (lowest and highest as the range; a figure marked
    use:false is left out), marks the total partial when a crop has none, and finds the first month of a block that wraps over December."""
    js = r"""
    const g = { SITES_JSON: { fx: { usd_vnd: 25000, date: new Date().toISOString().slice(0, 10) } }, Prefs: { lang: "en", get: () => null }, document: { readyState: "loading", addEventListener() {} }, AppReady: { on() {} }, COSTS: { figures: [
      { key: "rice", cost: 10 }, { key: "rice", cost: 20, range: [15, 30] }, { key: "rice", cost: 40, use: false }, { key: "shrimp", cost: "n/a" }] },
      BUILDER: { rot_profit: { r1: { months: [], profit: { R1: "rice", R2: "rice", S: "shrimp" } } } } };
    const C = load(["money.js", "cost.js"], g).Cost, out = {};  // document and AppReady are stubs so the card drawing never starts
    const card = { id: "r1", months: ["R1", "R1", "-", "S", "-", "-", "R2", "R2", "-", "-", "-", "R1"], profit_range: { mid: 50, lo: 30, hi: 90 } };
    const x = C.calc(card);
    out.calc = [x.crops.map((c) => [c.code, c.key, c.start]), x.cost, x.lo, x.hi, x.partial, x.profit, x.plo, x.phi];
    out.nofig = C.calc({ id: "r1", months: ["R1", "-", "-", "-", "-", "-", "-", "-", "-", "-", "-", "-"] }).partial;
    out.noprofit = C.calc({ id: "r1", months: card.months }).profit;
    out.en = [C.money(12.34), C.money(150.4), C.money(null)]; g.Prefs.lang = "vi"; out.vi = C.money(12.34);
    console.log(JSON.stringify(out));
    """
    r = node_eval(js)
    # rice: figures 10 and 20 (range 15-30) -> middle 15, lowest 10, highest 30, for each of 2 crops; the shrimp figure is not a number, so shrimp has none
    assert r["calc"] == [[["R1", "rice", 11], ["S", "shrimp", 3], ["R2", "rice", 6]], 30, 20, 60, True, 50, 30, 90], r["calc"]
    assert r["nofig"] is False and r["noprofit"] is None, r
    assert r["en"] == ["$494", "$6,016", "–"] and r["vi"] == "12,3\u00a0triệu\u00a0đồng", r  # 12.34 million ₫ at 25,000 ₫ per dollar


def test_sheet_js():
    """Sheet.money (docs/app/sheet.js): the officer's season sheet counts only the crops sown between April 2027 and March 2028, so a
    summer-autumn crop the salt rule drops, or a crop already in the field on 1 April, adds no cost and no profit. Also: the builder
    carries a low and high profit for every crop key with a median."""
    js = r"""
    const g = { document: { readyState: "loading", addEventListener() {} }, AppReady: { on() {} }, Prefs: { lang: "en", get: () => null },
      COSTS: { figures: [{ key: "ws", cost: 20 }, { key: "sa", cost: 21 }, { key: "aw", cost: 22 }] },
      BUILDER: { rot_profit: { r3: { months: [], profit: { R1: "ws", R2: "sa", R3: "aw" } } }, median: { ws: 40, sa: 25, aw: 27 }, low: { ws: 30, sa: 17, aw: 20 }, high: { ws: 50, sa: 30, aw: 33 },
        loss: [{ key: "aw", view: "typical", share: 0.5 }, { key: "ws", view: "elnino", share: 0.9 }] } };
    const x = load(["season.js", "money.js", "cost.js", "sheet.js"], g);
    const money = (months, salty) => { const card = { id: "r3", months };
      return x.Sheet.money(card, x.Season.windowOf(card, null, new Date(2027, 3, 1), undefined, (m) => (salty.includes(m) ? "salt" : ""))) };
    const three = ["R1", "R1", "-", "R2", "R2", "R2", "R2", "R3", "R3", "R3", "R1", "R1"], tail = ["R1", "R1", "R1", "R1", "-", "R2", "R2", "R2", "R2", "-", "-", "R1"];
    const real = load(["builder.js"], {}).BUILDER;
    console.log(JSON.stringify({ all: money(three, []), dropped: money(three, [0, 1, 2, 3, 4, 5, 6]), tail: money(tail, [11, 0, 1, 2]),
      bad: Object.keys(real.median).filter((k) => real.median[k] != null && !(real.low[k] <= real.median[k] && real.median[k] <= real.high[k])) }));
    """
    r = node_eval(js)
    assert r["all"] == {"codes": ["R2", "R3", "R1"], "cost": 63, "partial": False, "profit": 78.5, "lo": 57, "hi": 96.5}, r["all"]
    assert r["dropped"] == {"codes": ["R3", "R1"], "cost": 42, "partial": False, "profit": 53.5, "lo": 40, "hi": 66.5}, r["dropped"]
    assert r["tail"]["codes"] == ["R2"] and r["tail"]["profit"] == 25, r["tail"]
    assert r["bad"] == [], r["bad"]


def test_salt_cells():
    """The cell state is the rule applied cell by cell (readers within 25 km, then the fresh rules, then the 50 km ring, then the model fill),
    in every month and both views: sampled cells match the rule written one point at a time, no cell inside the provinces is left
    without a state, a month no station reads has no reading or estimate cell, the run-length export decodes back to the grid, and
    docs/data/salt_cells.json is the one build.py would write."""
    import numpy as np
    db, bounds = salinity.DATA, build.area_bounds(salinity.DATA["area"])
    fill = salt_model.export(salt_model.model(db))
    c = salt_cells.make(db, bounds, fill)
    mouths, reach, rule = limits.mouths(db["stations"]), salinity.max_reach(db), limits.wet_rule()
    notices = [(x["lat"], x["lon"]) for x in db["stations"].values() if x.get("from") == "camau_notice"]
    sts = salinity.stations(db)

    def direct(view, m, la, lo):
        near = [salinity.km_between(la, lo, x["lat"], x["lon"]) for x in sts if salt_cells.reads(x, view, m)]
        d = min(near, default=1e9)
        if d <= salinity.SALT_KM:
            return salt_cells.READING
        if (reach is not None and limits.is_fresh(la, lo, reach, mouths)) or limits.wet_fresh(la, lo, m + 1, rule, mouths, notices):
            return salt_cells.FRESH
        if d <= salinity.SALT_EST_KM:
            return salt_cells.ESTIMATE
        return salt_cells.MODEL if salt_model.lookup(fill, la, lo) is not None else salt_cells.NONE
    for view in salt_cells.VIEWS:
        for m in (1, 5, 8, 11):
            for i in range(3, c["rows"], 23):
                for j in range(5, c["cols"], 29):
                    la, lo = c["s"] + (i + .5) * c["step"], c["w"] + (j + .5) * c["step"]
                    assert c["grid"][view][m][i, j] == direct(view, m, la, lo), (view, m, la, lo)
    prov = list(coverage.provinces().values())
    inside = [(la, lo) for la in np.arange(bounds["s"], bounds["n"], .04) for lo in np.arange(bounds["w"], bounds["e"], .04)
              if any(make_outlines.inside(lo, la, rings) for rings in prov)]
    assert len(inside) > 1000
    for view in salt_cells.VIEWS:
        for m in range(12):
            names, g = c["sets"][c["readers"][view][m]], c["grid"][view][m]
            assert all(salt_cells.state_at(c, view, m, la, lo) != salt_cells.NONE for la, lo in inside), (view, m)
            assert bool(names) == bool((g == salt_cells.READING).any()) and (names or not (g == salt_cells.ESTIMATE).any()), (view, m)
    feb = coverage.shares(c, "typical", 1)
    want = {"tay_ninh": .35, "dong_thap": .31, "an_giang": .30, "vinh_long": .76, "can_tho": .52, "ca_mau": .34}  # the handoff's station shares
    for pid, w in want.items():
        assert feb[pid]["station"] >= w - .03 and feb[pid]["gap"] == 0 and abs(sum(feb[pid].values()) - 1) < 1e-9, (pid, feb[pid])
    assert not (salt_cells.make(db, bounds)["grid"]["typical"][1] == salt_cells.MODEL).any()  # no model, no state 4
    x = salt_cells.export(c)
    assert all(np.array_equal(salt_cells.decode(x, v, m), c["grid"][v][m]) for v in salt_cells.VIEWS for m in range(12))
    assert json.loads(build.CELLS_OUT.read_text(encoding="utf-8"))["states"] == x["states"], "docs/data/salt_cells.json is stale: run pipeline/build.py"


def test_salt_cells_js():
    """docs/app/cells.js gives the state salt_cells.state_at gives for the same point (3 outside the box) and the same reader names, read from the
    file the app loads."""
    import random
    x = json.loads(build.CELLS_OUT.read_text(encoding="utf-8"))
    c = salt_cells.make(salinity.DATA, build.area_bounds(salinity.DATA["area"]), salt_model.export(salt_model.model(salinity.DATA)))
    rng = random.Random(7)
    pts = [(v, m, c["s"] - .2 + rng.random() * (c["rows"] * c["step"] + .4), c["w"] - .2 + rng.random() * (c["cols"] * c["step"] + .4))
           for v in salt_cells.VIEWS for m in range(12) for _ in range(12)]
    js = r"""
    const C = require(root + "/app/cells.js");
    const x = JSON.parse(fs.readFileSync(root + "/data/salt_cells.json", "utf8"));
    const pts = JSON.parse(process.argv[2]);
    console.log(JSON.stringify({ at: pts.map(([v, m, la, lo]) => C.at(x, v, m, la, lo)), names: ["typical", "elnino"].map(v => [...Array(12).keys()].map(m => C.readers(x, v, m))) }));
    """
    r = node_eval(js, json.dumps(pts))
    assert r["at"] == [3 if (k := salt_cells.state_at(c, v, m, la, lo)) is None else k for v, m, la, lo in pts]
    assert r["names"] == [[c["sets"][k] for k in c["readers"][v]] for v in salt_cells.VIEWS] and x["rows"] == c["rows"]


def test_fresh_bound():
    """A point is fresh only beyond 1.1 x the reach from every mouth (less its slack); no reach or a point near the sea is not."""
    m = limits.mouths(salinity.DATA["stations"])
    assert len(m) == 11 and all(s > 0 for _, _, s in m)
    assert limits.is_fresh(11.9, 106.1, 125, m)  # far north of Tây Ninh
    assert not limits.is_fresh(10.37, 105.43, 125, m)  # Long Xuyên: salt can reach it by the Gulf side canals
    assert not limits.is_fresh(11.9, 106.1, 250, m)  # a longer reach moves the bound inland


def test_salt_fresh_in_build():
    """build.salt_fresh exports 1.1 x the largest reach and the years of the bulletins that have limits; None without limits."""
    g = limits.parse_limits(json.loads((build.HERE / "fixtures" / "kttv_limits_20240420.json").read_text(encoding="utf-8")))
    f = build.salt_fresh(dict(salinity.DATA, bulletins={"2024-04-20": {"readings": {}, "limits": g}, "2026-05-31": {"readings": {}}}))
    assert f["reach"] == 120 and f["km"] == 132.0 and f["years"] == "2024–2024"
    assert build.salt_fresh(dict(salinity.DATA, bulletins={"2026-05-31": {"readings": {}}})) is None
    assert json.loads((build.ROOT / "docs" / "data" / "provinces.json").read_text(encoding="utf-8"))["salt_fresh"]["km"] > 100

def test_wet_fresh():
    """The wet-season rule: fresh in Jul-Nov on the Mekong side beyond 25 km of every mouth, never in February, never on the Soài Rạp side
    (east of 106.2), never near the Cà Mau notice stations, never without a rule; exported with its months, distance and source."""
    m = limits.mouths(salinity.DATA["stations"])
    rule, notices = limits.wet_rule(), [(s["lat"], s["lon"]) for s in salinity.DATA["stations"].values() if s.get("from") == "camau_notice"]
    assert rule["months"] == [7, 8, 9, 10, 11] and rule["source"]["url"] and rule["source"]["quote"]
    f = lambda lat, lon, mon, r=rule: limits.wet_fresh(lat, lon, mon, r, m, notices)
    assert f(10.03, 105.78, 7) and f(10.03, 105.78, 11)  # Cần Thơ
    assert not f(10.03, 105.78, 2) and not f(10.03, 105.78, 6) and not f(10.03, 105.78, 12)  # dry months and June are not fresh
    assert not f(10.53, 106.41, 8)  # Tân An, Vàm Cỏ side
    assert not f(9.18, 105.15, 8) and not f(9.55, 105.45, 9)  # Cà Mau and Hồng Dân: brackish in the notices
    assert not f(10.24, 106.6, 8)  # within 25 km of the Cửa Đại / Cổ Chiên mouths
    assert not f(10.03, 105.78, 7, None)
    w = build.salt_wet()
    assert w["months"] == rule["months"] and w["km"] == rule["km"] and w["source"]["quote"]
    assert json.loads((build.ROOT / "docs" / "data" / "provinces.json").read_text(encoding="utf-8"))["salt_wet"]["km"] == 25


def test_monthly_stats():
    """fetch_salinity_open.monthly_stats: per-month mean, max, readings, days and days at or above 1/2/4 ‰; Jul-Sep and empty readings dropped."""
    import fetch_salinity_open as fo
    csv_text = "\n".join(["DATETIME;SALINITY [g/l]", "1998-12-31 22:00:00;0.5", "1999-01-01 00:00:00;1.0", "1999-01-01 02:00:00;4.0",
                          "1999-01-02 00:00:00;2.0", "1999-01-02 02:00:00;", "1999-01-03 00:00:00;0.5", "1999-08-01 00:00:00;9.0"])
    out = fo.monthly_stats(csv_text)
    assert list(out) == ["1999"] and list(out["1999"]) == ["1", "12"]
    assert out["1999"]["1"] == {"mean": 1.875, "max": 4.0, "readings": 4, "days": 3, "days_over": {"1": 2, "2": 2, "4": 1}}
    assert out["1999"]["12"]["readings"] == 1 and out["1999"]["12"]["days_over"] == {"1": 0, "2": 0, "4": 0}


def test_peak_wording():
    """The season average of yearly maxima is worded as a typical highest reading, never an 'average peak'."""
    t = (build.ROOT / "docs" / "data" / "sites.json").read_text(encoding="utf-8") + (build.ROOT / "docs" / "data" / "provinces.json").read_text(encoding="utf-8")
    assert "average peak" not in t and "độ mặn cao nhất trung bình" not in t
    assert "typical highest reading" in t and "độ mặn cao nhất thường gặp" in t


def test_namb_vs_bulletin():
    """The hand-typed Nam Bộ maps: where the national bulletins exist (2024), a map's maximum over its days cannot exceed the larger of the
    10-day maxima that overlap it; new stations are in no national bulletin, are placed (approximate) and are merged into salinity.DATA;
    no two spellings of one name; map stations colour the map in the months a map covers and never serve a province point."""
    import unicodedata
    maps = json.loads((build.RAW / "salinity_namb_maps.json").read_text(encoding="utf-8"))["maps"]
    kttv = kttv_raw()
    st = json.loads((build.RAW / "kttv_stations.json").read_text(encoding="utf-8"))["stations"]
    flat = lambda n: unicodedata.normalize("NFD", n).replace("\u0111", "d").replace("\u0110", "D").encode("ascii", "ignore").decode().lower().replace(" ", "")
    decade = lambda d: d[:8] + ("01" if d[8:] <= "10" else "11" if d[8:] <= "20" else "21")  # a bulletin covers its decade of the month
    for day, m in maps.items():
        assert day == m["period"][1] and m["urls"]
        if m["checked"]:
            near = [b for d, b in kttv.items() if d >= m["period"][0] and decade(d) <= m["period"][1]]
            assert near, day
            for n, v in m["checked"].items():
                top = max(b["readings"][n] for b in near if n in b["readings"])
                assert v <= top + 1.5, (day, n, v, top)  # 2024-05-15 reads up to 1.2‰ above the bulletins (digits re-read at 2x): the two products differ slightly
        for n, v in m["readings"].items():
            assert not any(n in b["readings"] for b in kttv.values()) and st[n]["approximate"] is True and st[n]["from"] == "namb_map", n
            assert salinity.DATA["bulletins"][day]["readings"][n] == v and 0 <= v <= 40  # shrimp ponds and Sông Đốc read above sea water (35‰)
        names = list(m["readings"]) + list(m["checked"])
        assert len({flat(n) for n in names}) == len(names)
    mapped = {n for m in maps.values() for n in m["readings"]}
    assert sum(1 for s in st.values() if s.get("from") == "namb_map") == len(mapped) == 15 and "Ngã Năm" not in mapped | set(st)  # nga_nam is the Sóc Trăng table's station
    # map stations colour the map in the months a map covers and never serve a province point
    exp = {x["name"]: x for x in salinity.kttv_stations(salinity.DATA)}
    notice = {n for n, s in st.items() if s.get("from") in ("camau_notice", "kg_survey") and n in exp}  # in the app's area
    filed = {n for n, s in st.items() if s.get("from") == "odv_only"}  # read only from Open Development's January-March file
    assert all(exp[n].get("window") for n in mapped | notice | filed) and not any(exp[n].get("window") for n in exp if n not in mapped | notice | filed)
    assert exp["Cà Mau"]["elnino"]["monthly"][2] == 31.7 and exp["Cà Mau"]["elnino"]["monthly"][0] is None
    for n in mapped:
        assert salinity.nearest_station(salinity.DATA, st[n]["lat"], st[n]["lon"])[0] not in mapped, n


def test_kg_survey():
    """The Kiên Giang survey of March and September 2020 (read off the paper's Fig. 3 by research/scripts/kg_survey.py): 45 map dots, 44 of them
    in both months; values inside the legends' ranges (0-31.77 and 0-13.25‰, values rounded); every site is a window station in its two months only
    and never serves a province point; Phú Quốc is salty in March and fresh in September; Hà Tiên reads salt in both."""
    sv = json.loads((build.RAW / "salinity_kg_survey_2020.json").read_text(encoding="utf-8"))["surveys"]
    mar, sep = sv["2020-03-15"]["readings"], sv["2020-09-15"]["readings"]
    st = json.loads((build.RAW / "kttv_stations.json").read_text(encoding="utf-8"))["stations"]
    assert len(mar) == 45 and len(sep) == 44 and set(sep) <= set(mar) == {n for n, s in st.items() if s.get("from") == "kg_survey"}
    assert all(0 <= v <= 32 for v in mar.values()) and all(0 <= v <= 13.25 for v in sep.values())
    island = [n for n, s in st.items() if s.get("from") == "kg_survey" and s["lon"] < 104.2]  # Phú Quốc
    assert len(island) == 5 and all(mar[n] >= 17 for n in island) and all(sep.get(n, 0.5) <= 1 for n in island)
    ha_tien = [n for n, s in st.items() if s.get("from") == "kg_survey" and abs(s["lat"] - 10.37) < 0.02 and abs(s["lon"] - 104.52) < 0.02]
    assert len(ha_tien) == 1 and mar[ha_tien[0]] > 20 and sep[ha_tien[0]] > 4
    exp = {x["name"]: x for x in salinity.kttv_stations(salinity.DATA)}
    assert sum(1 for n in mar if n in exp) >= 43  # a site just outside the outline is not a map station
    for n in mar:
        if n in exp:
            assert exp[n]["window"] and exp[n]["read"] == ([2, 8] if n in sep else [2]), n
            assert salinity.nearest_station(salinity.DATA, st[n]["lat"], st[n]["lon"])[0] not in mar, n


def test_read_months():
    """Every map station lists the months it has a reading for (0-based): its monthly readings in either view, plus a whole-season
    station's salt months. No station reads July to November: the dry-season bulletins and tables do not cover them."""
    exp = {x["name"]: x for x in salinity.kttv_stations(salinity.DATA)}
    for n, s in exp.items():
        got = {i for k in ("typical", "elnino") if k in s for i, v in enumerate(s[k]["monthly"]) if v is not None}
        assert got <= set(s["read"]), n
        assert not set(s["read"]) & {6, 7, 8, 9, 10} - ({5, 6, 7, 8} if s.get("window") else set()), n  # Jul-Nov: only the Cà Mau notices (Jul, Aug) and the Kiên Giang survey (Sep) reach them
    assert exp["Tân Ân"]["read"] == [4, 5, 6, 7]
    assert exp["Bình Đại"]["read"] and all(m in exp["Bình Đại"]["read"] for m in (2, 3, 4))


def test_camau_notices():
    """The Cà Mau shrimp-water notices (May-Aug 2026, 23 sites per round, typed by research/scripts/camau_notices.py): every round's commune
    reading is the highest of its sites; the stations are placed (approximate), merged into salinity.DATA, colour the map in their months only,
    never serve a province point, and none shares a name with a KTTV or Nam Bộ map station."""
    nt = json.loads((build.RAW / "salinity_camau_notices.json").read_text(encoding="utf-8"))["notices"]
    st = json.loads((build.RAW / "kttv_stations.json").read_text(encoding="utf-8"))["stations"]
    kttv, others = kttv_raw(), {n for n, s in st.items() if s.get("from") != "camau_notice"}
    assert sorted(m["round"] for m in nt.values()) == [4, 8, 9, 11, 12] and all(len(m["sites"]) == 23 for m in nt.values())
    for day, m in nt.items():
        assert day == m["period"][1] and m["urls"] and day not in kttv
        for n, v in m["readings"].items():
            assert n in st and st[n]["from"] == "camau_notice" and st[n]["approximate"] is True and n not in others, n
            assert 0 <= v <= 40 and salinity.DATA["bulletins"][day]["readings"][n] == v
    places = {n for m in nt.values() for n in m["readings"]}
    assert places == {n for n, s in st.items() if s.get("from") == "camau_notice"} and len(places) == 17
    exp = {x["name"]: x for x in salinity.kttv_stations(salinity.DATA)}
    mon = exp["Tân Ân"]["typical"]["monthly"]
    assert exp["Tân Ân"]["window"] and [i for i, v in enumerate(mon) if v is not None] == [4, 5, 6, 7] and max(mon[4:8]) == 33.0
    for n in places:
        assert salinity.nearest_station(salinity.DATA, st[n]["lat"], st[n]["lon"])[0] not in places, n


def test_match_salt_rule():
    """A commune reads a station on the river its water comes from: a district Ken matched wins, then fresh, no river near, no station on
    that river, past its reported salt, and last the nearest station on the same river (not the nearest station of all)."""
    segments = {"Hậu": [([106.0, 9.5], [106.0, 10.5])], "Ba Lai": [([106.5, 9.5], [106.5, 10.5])]}
    by_river = {"Hậu": {"near": (9.6, 106.0), "far": (10.4, 106.0)}, "Ba Lai": {}}
    ring = [[105.9, 9.55], [106.1, 9.55], [106.1, 9.65], [105.9, 9.65]]
    run = lambda lat, lon, areas={}, reach=200, by_reach={}: match_salt.match(
        lat, lon, segments, by_river, {"d": ring}, areas, reach, [(9.5, 106.0, 0)], by_reach)[0]
    assert run(9.7, 106.01) == "near" and run(10.3, 106.01) == "far"
    assert run(9.6, 106.01, areas={"d": {"station": "other"}}) == "other" and run(9.6, 106.01, areas={"d": None}) is None
    assert run(10.3, 106.01, reach=20) is None, "fresh"
    assert run(10.0, 106.25) is None, "no river within WATER_KM"
    assert run(10.0, 106.49) is None, "no station on the Ba Lai"
    assert run(10.3, 106.01, by_reach={"Hậu": (20, [(9.5, 106.0, 0)])}) is None, "past the reach reported on this river"
    shared = [([106.0, 9.5], [106.0, 10.5])]
    both = {"Hậu": {"far": (10.4, 106.0)}, "Ba Lai": {"near": (9.6, 106.0)}}
    assert match_salt.match(9.7, 106.01, {"Hậu": shared, "Ba Lai": shared}, both, {}, {}, 200, [(9.5, 106.0, 0)], {})[0] == "near", "a shared stretch"


def test_commune_salt_list():
    """The draft list covers every commune and names only stations the rule may use (or one of Ken's district matches)."""
    out = json.loads(match_salt.OUT.read_text(encoding="utf-8"))["communes"]
    communes = json.loads((build.ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    st = match_salt.stations()
    known = {n for v in st.values() for n in v} | {m["station"] for m in salinity.DATA["areas"].values() if m}
    assert set(out) == set(communes) and {v[0] for v in out.values()} - {None} <= known
    at = {n: p for v in st.values() for n, p in v.items()}
    for i, (station, why) in out.items():  # rule 6 is applied to every commune it covers, and only within SALT_KM
        c = communes[i]
        near = min(salinity.km_between(c["lat"], c["lon"], *p) for p in at.values())
        if station is None:
            assert why.startswith(match_salt.FRESH_WHY) or near > salinity.SALT_KM, i
        elif match_salt.BORROWED in why:
            assert salinity.km_between(c["lat"], c["lon"], *at[station]) <= salinity.SALT_KM, i


def test_commune_samples():
    """A commune with no station of its own water gets the nearest measured institute point's sample within SAMPLE_KM."""
    communes = {"c": {"lat": 9.55, "lon": 105.59}, "far": {"lat": 11.5, "lon": 106.0}, "own": {"lat": 9.55, "lon": 105.59}}
    picks = {"c": [None, "no main river within 15 km"], "far": [None, "no main river within 15 km"], "own": ["An Định", "Tiền, 1 km"]}
    got = build.for_communes({"samples": {}, "province": []}, communes, picks)["samples"]
    # its own river station does not stop a current canal sample joining it, and that one is not kept once old
    assert set(got) == {"c", "own"} and got["c"]["km"] <= build.SAMPLE_KM and got["c"]["keep"] and "keep" not in got["own"], got

    # where no canal point reaches, the newest year's highest map, notice or survey reading within PAST_KM; never for a fresh commune
    at = json.loads((build.RAW / "kttv_stations.json").read_text(encoding="utf-8"))["stations"]
    past = build.past_readings()
    points = {**json.loads((build.HERE / "salt_stations.json").read_text(encoding="utf-8"))["points"], **build.camau_rounds()[1]}
    name = next(n for n in past if at.get(n, {}).get("from") in salinity.WINDOW_FROM
                and all(salinity.km_between(at[n]["lat"], at[n]["lon"], p["lat"], p["lon"]) > build.SAMPLE_KM for p in points.values()))
    here = {"lat": at[name]["lat"], "lon": at[name]["lon"]}
    got = build.for_communes({"samples": {}, "province": []}, {"o": here, "f": here},
                             {"o": [None, "no main river within 15 km"], "f": [None, match_salt.FRESH_WHY[0] + " reach"]})["samples"]
    assert set(got) == {"o"} and got["o"]["by"] == past[name]["by"] and got["o"]["keep"] and got["o"]["km"] == 0 and got["o"]["to"] == past[name]["to"], got

    # a hand-typed spot reading shows the same way, and every source in the file has a name on the card
    spots = json.loads((build.RAW / "salinity_spot_readings.json").read_text(encoding="utf-8"))["points"]
    card = (build.ROOT / "docs" / "app" / "ahead.js").read_text(encoding="utf-8")
    assert all(f"    {s['by']}: {{ spot: true" in card and s["from"] <= s["to"] and 0 <= s["ppt"] <= 40 and s["url"].startswith("https://") for s in spots), spots
    one = next(s for s in spots if s["by"] == "bct")
    got = build.for_communes({"samples": {}, "province": []}, {"o": {"lat": one["lat"], "lon": one["lon"]}}, {"o": [None, "no main river within 15 km"]})["samples"]["o"]
    assert got["by"] == "bct" and got["keep"] and got["km"] == 0 and "lat" not in got, got
    # ...and only fills a gap: with every reading in reach, a spot reading is never the one picked
    far, reach = salinity.km_between, build.SAMPLE_KM
    build.SAMPLE_KM, salinity.km_between = -1, lambda *a: 0
    try:
        got = build.for_communes({"samples": {}, "province": []}, {"o": here}, {"o": [None, "no main river within 15 km"]})["samples"]["o"]
    finally:
        build.SAMPLE_KM, salinity.km_between = reach, far
    assert got["by"] not in {s["by"] for s in spots}, got


def test_cantho_stations():
    """The highest of a day's readings, never a day of zeros; each listed commune reads its station unless it has gone quiet."""
    import fetch_cantho
    at = lambda t, v, code="0": {"measured_at": t, "value": v, "status_code": code}
    rows = [at("2026-12-26 14:00:00", "10.0"), at("2026-12-27 01:00:00", "16.09"), at("2026-12-27 02:00:00", "99"), at("2026-12-27 03:00:00", "30", "1")]
    assert fetch_cantho.highest(rows) == ("2026-12-26", "2026-12-27", 16.09)
    assert fetch_cantho.highest([at("2026-12-27 01:00:00", "0.0")]) is None and fetch_cantho.highest([]) is None

    listed = json.loads((build.HERE / "salt_stations.json").read_text(encoding="utf-8"))["cantho"]
    communes = json.loads((build.ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    ids = [i for s in listed.values() for i in s["communes"]]
    assert len(ids) == len(set(ids)) and all(communes[i]["province"] == "can_tho" for i in ids), ids  # one station each
    # made-up rounds, so the test does not depend on how lately the stations answered
    here = {"i": {"lat": 9.4, "lon": 106.1}}
    station = {"S": {"en": "en", "vi": "vi", "lat": 9.4, "lon": 106.1, "communes": ["i"]}}
    rounds = [{"by": "ct", "from": "2027-01-01", "to": "2027-01-02", "url": "u", "ppt": {"S": 9.0}},
              {"by": "ct", "from": "2027-01-02", "to": "2027-01-03", "url": "u", "ppt": {"S": 7.0}}]
    got = {}
    build.station_samples(got, here, station, rounds, "2026-12-01")
    assert got["i"]["ppt"] == 7.0 and got["i"]["to"] == "2027-01-03" and got["i"]["by"] == "ct" and got["i"]["km"] == 0, got
    quiet, newer = {}, {"i": {"to": "2027-01-04"}}
    build.station_samples(quiet, here, station, rounds, "2027-02-01")  # silent too long
    build.station_samples(newer, here, station, rounds, "2026-12-01")  # another source read it later
    assert not quiet and newer == {"i": {"to": "2027-01-04"}}, (quiet, newer)
    assert "    ct: { canal: true" in (build.ROOT / "docs" / "app" / "ahead.js").read_text(encoding="utf-8")


def test_camau_water():
    """Cà Mau's notices: the salinity column by its header, both days (also across months), a doubled point's higher value, whole names only.
    Names in the fetched file are not asserted: a new one the map lacks must not hold back the data refresh."""
    import fetch_camau as fc
    page = ('href="/van-ban/thong-bao-ket-qua-quan-trac-va-canh-bao-moi-truong-nuoc-x-dot-13-nam-2026-1" '
            'href="/van-ban/thong-bao-ket-qua-quan-trac-va-canh-bao-moi-truong-nuoc-x-dot-2-nam-2025-2" href="/van-ban/khac-3"')
    assert fc.parse_index(page) == ["http://khuyennongcamau.vn/van-ban/thong-bao-ket-qua-quan-trac-va-canh-bao-moi-truong-nuoc-x-dot-13-nam-2026-1"]
    # the list page leaves rounds out: walk the site's numbers, take this series only, stop after a run of empty ones
    titles = {2: "Kết quả quan trắc chất lượng nước vùng nuôi tôm (đợt 21 năm 2026)",
              3: "Thông báo Kết quả quan trắc và cảnh báo môi trường nước phục vụ cho nuôi trồng   thủy sản đợt 10 năm 2026",
              4: "Thông báo Kết quả quan trắc và cảnh báo môi trường nước đợt 1 năm 2025"}
    asked = []
    def get(url):
        asked.append(fc.number(url))
        return f"<title>\n {titles.get(asked[-1], 'Văn bản - TRUNG TÂM')}</title>".encode()
    assert fc.unlisted(0, get) == (["http://khuyennongcamau.vn/van-ban/x-3"], 4) and asked[-1] == 4 + fc.GAP, asked
    try:
        fc.unlisted(0, lambda url: b"<html>busy</html>")
    except OSError:
        pass
    else:
        raise AssertionError("a page with no title was walked past")
    table = [["STT", "Điểm quan trắc", "Xã/\nphường", "pH", "Độ\nmặn\n(‰)"], ["1", "Sông A", "Xã Đất Mũi", "7,5", "2,5"], ["2", "Sông A", "Xã Đất Mũi", "7", "1"]]
    got = fc.parse_measured("đợt 13 (ngày 29 và 30/11/2026)", [table, [["TT", "AWQI"], ["1", "88"]]])
    assert got == {"from": "2026-11-29", "to": "2026-11-30", "ppt": {"Sông A|Xã Đất Mũi": 2.5}}, got
    for text, days in (("ngày 30/11 và 01/12/2026", ("2026-11-30", "2026-12-01")), ("ngày 31/12/2026 và ngày 01/01/2027", ("2026-12-31", "2027-01-01")),
                       ("ngày 15/12/2026, 5 điểm", ("2026-12-15", "2026-12-15"))):
        got = fc.parse_measured(text, [table])
        assert (got["from"], got["to"]) == days, (text, got)
    more = fc.parse_measured("ngày 30/11/2026", [[], table, [["3", "Sông B", "Xã Đất Mũi", "7", "4"]]])["ppt"]
    assert more["Sông B|Xã Đất Mũi"] == 4, "a table going on to the next page without its header"
    # a page of merged cells: a heading spans several columns, and a value or a split name sits anywhere under it
    wide = [["STT", "Điểm quan trắc", "", "", "Xã/ phường", "", "Độ mặn (‰)"],
            ["1", "", "Sông C", "", "", "Xã Đất Mũi", "6"], ["2", "K", "ênh D", "", "Xã Đất Mũi", "", "2"]]
    got = fc.parse_measured("ngày 30/11/2026", [wide])["ppt"]
    assert got == {"Sông C|Xã Đất Mũi": 6, "Kênh D|Xã Đất Mũi": 2}, got
    try:
        fc.parse_measured("ngày 30/11/2026", [[table[0], ["1", "Sông A", "", "7", "2"]]])
    except ValueError:
        pass
    else:
        raise AssertionError("a reading with no commune was kept")
    # from round 15 the table names no commune: the text lists each point with its commune, in the table's order
    text = ("ngày lấy mẫu 13/12/2026. Vị trí quan trắc bao gồm: sông Cửa Lớn –\nxã Đất Mới, sông Bạc Liêu – Cà Mau – xã Hòa Bình. "
            "2. Kết quả. Quyết định ngày 06/12/2023")
    bare = [["STT", "Điểm quan trắc", "Độ mặn (‰)"], ["1", unicodedata.normalize("NFD", "Sông Cửa Lớn (Xã Đất Mới)"), "23"],
            ["2", unicodedata.normalize("NFD", "Sông Bạc Liêu – Cà Mau"), "2"]]
    got = fc.parse_measured(text, [bare])
    assert got == {"from": "2026-12-13", "to": "2026-12-13",
                   "ppt": {"Sông Cửa Lớn|Xã Đất Mới": 23, "Sông Bạc Liêu – Cà Mau|Xã Hòa Bình": 2}}, got
    for broken in ([bare[0], ["1", "Sông B", "3"], bare[2]], bare[:2]):  # a row unlike its place in the list; a listed place with no row
        try:
            fc.parse_measured(text, [broken])
        except ValueError:
            continue
        raise AssertionError(f"kept: {broken}")
    ids = {"phú mỹ": "a", "tân thành": "b"}
    assert fc.commune("Xã Phú Mỹ", ids) == ("a", False) and fc.commune("Phường Tân Thành – 2", ids) == ("b", True) and not fc.commune("Xã Tân Phú Mỹ", ids)[0]
    rounds, points = build.camau_rounds()
    assert rounds and points


def test_tiengiang_and_paper():
    """A sluice's reading is the higher of its two, only for placed points; the newspaper's is the highest of each point's newest year."""
    points = json.loads((build.HERE / "salt_stations.json").read_text(encoding="utf-8"))["points"]
    rounds = build.tiengiang_rounds(points)
    days = json.loads((build.RAW / "tiengiang_water.json").read_text(encoding="utf-8"))["days"]
    tg = next(i for i, p in points.items() if p.get("report") == "Long Uông")
    assert all(r["by"] == "tg" and r["ppt"][tg] == max(x for x in days[r["to"]]["canal"]["Long Uông"] if x is not None) for r in rounds)
    missing = {p["report"] for p in points.values() if "report" in p} - {n for d in days.values() for n in d["canal"]}
    assert not missing, missing  # every placed sluice still matches a row of the report
    places = {"Quới An": {"lat": 10.0, "lon": 106.0, "name": "Quới An", "en": "Quới An"}}
    got = build.paper_readings({"near": {"lat": 10.0, "lon": 106.01}, "far": {"lat": 11.0, "lon": 106.0}}, places)
    # two names at one river mouth are one point: the higher reading of the newest year shows
    spot = {"lat": 10.0, "lon": 106.0}
    one = build.paper_readings({"near": spot}, {n: dict(spot, name=n, en=n) for n in ("Măng Thít", "Quới An")})["near"]
    assert one["ppt"] == max(build.paper_readings({"near": spot}, {n: dict(spot, name=n, en=n)})["near"]["ppt"] for n in ("Măng Thít", "Quới An")), one
    # a Tiền Giang sluice never speaks for a commune across a river
    sluice = points[tg]
    assert build.tg_reaches("VNM.019.046", sluice) and not build.tg_reaches("VNM.034.082", sluice) and not build.tg_reaches("VNM.019.083", sluice), sluice
    island = next(p for p in points.values() if p.get("island"))
    assert build.tg_reaches("VNM.019.083", island) and not build.tg_reaches("VNM.019.046", island), island
    assert set(got) == {"near"} and got["near"]["by"] == "paper" and len(got["near"]["to"]) == 10 and got["near"]["url"].startswith("https://baovinhlong.com.vn/"), got


def test_past_readings():
    """The highest reading of each station's newest year, with where it came from."""
    past = build.past_readings()
    notices = json.loads((build.RAW / "salinity_camau_notices.json").read_text(encoding="utf-8"))["notices"]
    assert past["Hiệp Thành"]["ppt"] == max(m["readings"].get("Hiệp Thành", 0) for m in notices.values()) and past["Hiệp Thành"]["by"] == "camau"
    assert past["KG2020-02"]["by"] == "kg" and past["KG2020-02"]["to"].startswith("2020")


def test_siwrp_water():
    """The planning institute's bulletins: 2026 monitoring issues only, and only the measured table (g/L) with its day."""
    import fetch_siwrp as fs
    base = "https://siwrp.org.vn/admin/upload/"
    page = "".join(f'href="{base}{n}.pdf"' for n in ("07-BT_OMXN_tuan_07_2026_gsdb_signed", "08-BT_OMXN_tuan_08_2026_db_signed",
                                                    "07-BT_NMT_tuan_07_2026_gsdb_signed", "07-BT_OMXN_tuan_07_2025_gsdb"))
    assert fs.parse_index(page) == [base + "07-BT_OMXN_tuan_07_2026_gsdb_signed.pdf"]
    measured = [["TT", "Ký hiệu", "pH", "Nhiệt độ", "Độ mặn"], ["", "", "", "℃", "g/L"], ["1", "OX1 (Cống KH8-Đ)", "7,10", "32,3", "0,20"]]
    forecast = [["TT", "Ký hiệu", "DO"], ["1", "OX1", "9,99", "9,99", "9,99"]]
    try:  # a blank salinity cell must not let the next column stand in
        fs.parse_measured("Đợt đo ngày 02/5/2026", [measured[:2] + [["1", "OX1", "7,10", "32,3", None, "5,2"]]])
    except ValueError:
        pass
    else:
        raise AssertionError("a blank salinity cell was filled from another column")
    got = fs.parse_measured("Đợt đo ngày 02/5/2026", [measured, forecast])
    assert got == {"from": "2026-05-02", "to": "2026-05-02", "ppt": {"OX01": 0.2}}, got
    try:
        fs.parse_measured("Đợt đo ngày 02/5/2026", [forecast])
    except ValueError:
        pass
    else:
        raise AssertionError("a bulletin without a measured table must not read as a round")


if __name__ == "__main__":
    import sys
    # Windows uses cp1252 when output is redirected; Vietnamese text would crash print().
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)
