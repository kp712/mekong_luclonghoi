"""Which salt station each new commune reads, by where its water comes from (plans/2026-12-22-commune-map.md, step 5).
Writes pipeline/commune_salt.json: {pcode: [station or null, why]}. Ken approved the list on 23 Dec 2026; show Ken any change to it.

Run: python3 pipeline/match_salt.py <waterways.geojson>   (HDX hotosm_vnm_waterways, GeoJSON; © OpenStreetMap contributors, ODbL)

Rule, first that applies:
 1. A commune whose centre lies in a district Ken already matched (salt_stations.json "areas") takes that match, station or none.
 2. Past the farthest reported 4‰ reach of every river mouth (limits.is_fresh): none.
 3. No river in RIVERS within WATER_KM: none. A river with no station (Ba Lai, Bảy Háp, Cửa Lớn): none.
 4. Past the farthest 4‰ reach reported on that river (REACH): none. Straight-line distance to the mouth never exceeds the
    distance along the river, so salt has not been reported that far up. Without this a commune far inland would take the
    months of a station much nearer the sea.
 5. The nearest station on that river, within salinity.SALT_EST_KM; else none.
 6. A commune still without a station, and not past the salt (rules 2 and 4), borrows the nearest station in a straight line
    within salinity.SALT_KM. Marked low confidence (Ken, 23 Dec 2026)."""
import json
import math
import pathlib
import sys

import limits
import make_outlines
import salinity

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = HERE / "commune_salt.json"
WATER_KM = 15  # a commune farther than this from every main river gets no station (team choice; canals decide there)
# river system -> OpenStreetMap names. Cửa Tiểu and Cửa Đại are mouths of the Tiền, so they share its stations.
RIVERS = {"Hậu": ["Sông Hậu", "Sông Hậu (nhánh phụ)", "ទន្លេបាសាក់ / Sông Hậu"],
          "Tiền": ["Sông Tiền", "Sông Mỹ Tho", "Sông Cửa Tiểu", "Sông Cửa Đại"],
          "Cổ Chiên": ["Sông Cổ Chiên"], "Hàm Luông": ["Sông Hàm Luông"], "Ba Lai": ["Sông Ba Lai"],
          "Vàm Cỏ Tây": ["Sông Vàm Cỏ Tây", "Sông Vàm Cỏ"], "Vàm Cỏ Đông": ["Sông Vàm Cỏ Đông", "Sông Vàm Cỏ"],
          "Cái Lớn": ["Sông Cái Lớn"], "Cái Bé": ["Sông Cái Bé"], "Gành Hào": ["Sông Gành Hào"], "Ông Đốc": ["Sông Ông Đốc"],
          "Nhu Gia": ["Rạch Nhu Gia"], "Bảy Háp": ["Sông Bảy Háp"], "Cửa Lớn": ["Sông Cửa Lớn"]}
# river system -> (the bulletins' river names, their mouths in river_mouths.json). Cái Bé shares the Cái Lớn estuary.
# Gành Hào, Ông Đốc and Nhu Gia have no reach in any bulletin: rule 4 does not apply to them.
REACH = {"Hậu": (["Hậu"], ["Định An (Hậu)", "Trần Đề"]), "Tiền": (["Cửa Tiểu", "Cửa Đại"], ["Cửa Tiểu", "Cửa Đại"]),
         "Cổ Chiên": (["Cổ Chiên"], ["Cổ Chiên"]), "Hàm Luông": (["Hàm Luông"], ["Hàm Luông"]),
         "Vàm Cỏ Tây": (["Vàm Cỏ Tây"], ["Soài Rạp (Vàm Cỏ)"]), "Vàm Cỏ Đông": (["Vàm Cỏ Đông"], ["Soài Rạp (Vàm Cỏ)"]),
         "Cái Lớn": (["Cái Lớn"], ["Cái Bé (Gulf of Thailand)"]), "Cái Bé": (["Cái Lớn"], ["Cái Bé (Gulf of Thailand)"])}
# the bulletin's river label (before " (") -> river system, where they differ
LABEL = {"Cửa Tiểu": "Tiền", "Cửa Đại": "Tiền", "Sông Đốc": "Ông Đốc", "K. Như Gia": "Nhu Gia"}
# the "why" of a commune no salt has been reported to reach: build.py gives it no rotation that needs brackish water
FRESH_WHY = ("fresh:", "past the farthest salt")
BORROWED = "borrowed:"  # rule 6, in the "why"


def stations(db=salinity.DATA):
    """{river system: {station: (lat, lon)}} of the stations a commune may read: whole-season bulletin stations with both a typical
    and an El Niño view (the province points' rule), plus salinity.NEWSPAPER."""
    out = {r: {} for r in RIVERS}
    for n in salinity.bulletin_stations(db):
        s = db["stations"][n]
        if s.get("from") in salinity.WINDOW_FROM or not all(salinity.station_views(db, n)):
            continue
        label = s["river"].split(" (")[0]
        river = LABEL.get(label, label)
        if river in out:
            out[river][n] = (s["lat"], s["lon"])
    for n, s in salinity.NEWSPAPER.items():
        out[s["river"]][n] = (s["lat"], s["lon"])
    return out


def km_to_line(lat, lon, a, b):
    """km from a point to the segment a-b ([lon, lat] ends), flat-earth: good to well under 1% across the delta."""
    kx = 111.32 * math.cos(math.radians(lat))
    ax, ay, bx, by = (a[0] - lon) * kx, (a[1] - lat) * 110.9, (b[0] - lon) * kx, (b[1] - lat) * 110.9
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy or 1)))
    return math.hypot(ax + t * dx, ay + t * dy)


def river_reach(db=salinity.DATA):
    """{river system: (farthest 4‰ reach in any bulletin, km, [(lat, lon, slack_km)] of its mouths)} for the systems in REACH."""
    names = [m["name"] for m in json.loads((HERE / "river_mouths.json").read_text(encoding="utf-8"))["mouths"]]
    at = dict(zip(names, limits.mouths(db["stations"])))
    printed = [(x["hi"], r) for b in db["bulletins"].values() for x in b.get("limits", []) for r in x["rivers"]]
    return {system: (max(hi for hi, r in printed if r in rivers), [at[m] for m in mouths]) for system, (rivers, mouths) in REACH.items()}


def match(lat, lon, segments, by_river, districts, areas, reach, mouths, by_reach):
    """(station or None, why) for one commune centre: the module's five steps. segments: {river: [(a, b)]}."""
    for area, ring in districts.items():
        if area in areas and make_outlines.inside(lon, lat, [ring]):
            m = areas[area]
            return m and m["station"], f"district already matched: {area}"
    if limits.is_fresh(lat, lon, reach, mouths):
        return None, "fresh: past the farthest reported salt reach"
    near = {r: min(km_to_line(lat, lon, a, b) for a, b in segs) for r, segs in segments.items()}
    d = min(near.values())
    if d > WATER_KM:
        return None, f"no main river within {WATER_KM} km"
    tied = [r for r in near if near[r] == d]  # the lower Vàm Cỏ is one line shared by both branches
    found = [(salinity.km_between(lat, lon, la, lo), n, r) for r in tied for n, (la, lo) in by_river[r].items()]
    if not found:
        return None, f"no station on the {tied[0]}"
    km, name, river = min(found)
    if river in by_reach and limits.is_fresh(lat, lon, *by_reach[river]):
        return None, f"past the farthest salt reported on the {river}"
    if km > salinity.SALT_EST_KM:
        return None, f"no {river} station within {salinity.SALT_EST_KM} km"
    return name, f"{river}, {round(d)} km from the river, station {round(km)} km away"


def borrow(lat, lon, pick, by_river):
    """Rule 6 on one [station, why] of rules 1-5. The reason keeps the old one first (build.for_communes reads it)."""
    station, why = pick
    if station or why.startswith(FRESH_WHY):
        return list(pick)
    km, name = min((salinity.km_between(lat, lon, *at), n) for v in by_river.values() for n, at in v.items())
    return [name, f"{why}; {BORROWED} nearest station, {round(km)} km away"] if km <= salinity.SALT_KM else list(pick)


def write(out):
    rows = ",\n".join(f"  {json.dumps(i)}: {json.dumps(v, ensure_ascii=False)}" for i, v in sorted(out.items()))
    OUT.write_text('{\n "_readme": "Written by pipeline/match_salt.py: [station, why] per commune. Approved by Ken, 23 Dec 2026, '
                   'with borrowed stations (rule 6) the same day. River lines © OpenStreetMap contributors, ODbL.",\n "communes": {\n'
                   + rows + "\n }\n}\n", encoding="utf-8")


def read_segments(path):
    """{river system: [(a, b)]} from the HDX GeoJSON, which holds one feature per line."""
    wanted = {n: [r for r in RIVERS if n in RIVERS[r]] for names in RIVERS.values() for n in names}
    out = {r: [] for r in RIVERS}
    with open(path, encoding="utf-8") as f:
        for text in f:
            if '"waterway": "river"' not in text and '"waterway": "canal"' not in text:
                continue
            x = json.loads(text.strip().rstrip(","))
            g = x["geometry"]
            lines = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"] if g["type"] == "MultiLineString" else []
            for r in wanted.get(x["properties"].get("name"), []):
                for line in lines:
                    out[r] += list(zip(line, line[1:]))
    missing = [r for r, segs in out.items() if not segs]
    assert not missing, f"no lines found for: {missing}"
    return out


def districts():
    """{area id: outline ring} of the pre-2025 districts drawn in docs/app/districts.js."""
    text = (ROOT / "docs" / "app" / "districts.js").read_text(encoding="utf-8")
    return json.loads(text[text.index("{", text.index("const DISTRICTS")):text.rindex("}") + 1])


def main(path):
    db = salinity.DATA
    communes = json.loads((ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    args = (read_segments(path), stations(db), districts(), db["areas"], salinity.max_reach(db), limits.mouths(db["stations"]), river_reach(db))
    out = {i: borrow(c["lat"], c["lon"], match(c["lat"], c["lon"], *args), args[1]) for i, c in communes.items()}
    write(out)
    print(sum(v[0] is not None for v in out.values()), "of", len(out), "communes have a station")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # Windows redirects in cp1252
    main(sys.argv[1])
