"""The 4‰ reach (km from the river mouth) that every KTTV 10-day bulletin prints per river, in the block
"Chiều sâu ranh mặn 4‰ tại các cửa sông chính". A bulletin prints it twice: for the 10 days just past (section 1, before
"Bảng 2") and as a forecast (after "Bảng 2"). It is a reported limit, never a station reading."""
import json
import pathlib
import re

BLOCK = re.compile(r"Chiều sâu ranh mặn 4‰")
LINE = re.compile(r"Sông ([^:;]+?):\s*Phạm vi xâm nhập mặn\s*(\d+)\s*-\s*(\d+)\s*km")
FORECAST_TABLE = re.compile(r"Bảng\s*2\.")


def parse_limits(pages, forecast=False):
    """[{"rivers": [str], "lo": int, "hi": int}] from the pages of one bulletin ({"text": ...} per page): the reach of the 10 days
    just past, or with forecast=True the forecast one; [] when that block is absent."""
    text = re.sub(r"\s+", " ", " ".join(p.get("text") or "" for p in pages))
    cut = FORECAST_TABLE.search(text)
    part = text[cut.start():] if forecast and cut else text[:cut.start()] if cut else "" if forecast else text
    m = BLOCK.search(part)
    if not m:
        return []
    return [{"rivers": [re.sub(r"^Sông ", "", r.strip()) for r in rs.split(",")], "lo": int(lo), "hi": int(hi)}
            for rs, lo, hi in LINE.findall(part[m.end():])]


FRESH_MARGIN = 1.1  # the mouths and station positions are approximate (10 km or more): a point must clear the farthest reach by this factor


def mouths(stations, path=None):
    """[(lat, lon, slack_km)] of the river mouths in river_mouths.json; a mouth named by station takes that station's position."""
    path = path or pathlib.Path(__file__).resolve().parent / "river_mouths.json"
    out = []
    for m in json.loads(path.read_text(encoding="utf-8"))["mouths"]:
        p = stations[m["station"]] if "station" in m else m
        out.append((p["lat"], p["lon"], m["slack_km"]))
    return out


def is_fresh(lat, lon, reach, mouth_list):
    """True if a point is beyond the longest reported 4‰ reach: its distance to every mouth, less that mouth's slack, exceeds
    FRESH_MARGIN * reach. Straight-line distance never exceeds the distance along a river, so such a point cannot have been reached."""
    import salinity  # lazy: the fetcher imports this module and must not load every data file
    return all(salinity.km_between(lat, lon, la, lo) - s > FRESH_MARGIN * reach for la, lo, s in mouth_list)


def wet_rule(path=pathlib.Path(__file__).resolve().parent / "wet_rule.json"):
    """The hand-kept wet-season fresh rule (wet_rule.json), or None while the file is absent."""
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def wet_fresh(lat, lon, month, rule, mouth_list, notice_pts):
    """True if a point is fresh by the wet-season rule: month (1-12) in rule["months"], west of rule["west_of"], beyond rule["km"] of every
    mouth (less its slack) and beyond rule["exclude_km"] of every Cà Mau notice station ([(lat, lon)]). Colour only, never a reading."""
    import salinity  # lazy, as is_fresh
    return bool(rule) and month in rule["months"] and lon < rule["west_of"] \
        and all(salinity.km_between(lat, lon, la, lo) - s > rule["km"] for la, lo, s in mouth_list) \
        and all(salinity.km_between(lat, lon, la, lo) > rule["exclude_km"] for la, lo in notice_pts)
