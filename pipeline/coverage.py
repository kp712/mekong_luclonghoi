"""How much of each province's map is coloured by what: a KTTV station within SALT_KM, an estimate point, or the fresh bound
(limits.is_fresh), the model fill (salt_model.py); the rest is the gap. Run: python3 pipeline/coverage.py"""
import json

import limits
import make_outlines
import salinity

STEP = 0.02  # degrees (about 2 km) between sampled cells


def provinces():
    text = make_outlines.OUT.read_text(encoding="utf-8")
    g = json.loads(text[text.index("{"):text.rindex("}") + 1])
    return {k: [make_outlines.ring_pts(g["arcs"], r) for r in rs] for k, rs in g["province"].items()}


def shares(db=salinity.DATA, reach=None, estimates=(), est_km=10, step=STEP, wet=None, model=None):
    """{province: {"station", "estimate", "fresh", "model", "gap"}} as fractions of the cells inside it; a cell counts once, in that order.
    reach: the longest 4‰ reach (km) for the fresh bound, None for no fresh bound. estimates: [(lat, lon)] points of radius est_km.
    wet: (rule, month, notice_pts) to count the wet-season fresh rule as fresh too. The map paints a fresh cell before an estimate cell,
    so the order here is station, fresh, estimate, model, gap. model: f(lat, lon) -> True where the model fill has a value (None: no model)."""
    names = salinity.bulletin_stations(db)
    st = [(db["stations"][n]["lat"], db["stations"][n]["lon"]) for n in names]
    mouth_list = limits.mouths(db["stations"])
    out = {}
    for pid, rings in provinces().items():
        pts = [p for r in rings for p in r]
        n = dict(station=0, estimate=0, fresh=0, model=0, gap=0)
        lat = min(p[1] for p in pts)
        while lat < max(p[1] for p in pts):
            lon = min(p[0] for p in pts)
            while lon < max(p[0] for p in pts):
                if make_outlines.inside(lon, lat, rings):
                    if any(salinity.km_between(lat, lon, a, b) <= salinity.SALT_KM for a, b in st):
                        n["station"] += 1
                    elif (reach and limits.is_fresh(lat, lon, reach, mouth_list)) or \
                            (wet and limits.wet_fresh(lat, lon, wet[1], wet[0], mouth_list, wet[2])):
                        n["fresh"] += 1
                    elif any(salinity.km_between(lat, lon, a, b) <= est_km for a, b in estimates):
                        n["estimate"] += 1
                    elif model and model(lat, lon):
                        n["model"] += 1
                    else:
                        n["gap"] += 1
                lon += step
            lat += step
        total = sum(n.values())
        out[pid] = {k: v / total for k, v in n.items()}
    return out


if __name__ == "__main__":
    import sys
    sys.stdout.reconfigure(encoding="utf-8")
    r = salinity.max_reach()
    st = salinity.bulletin_stations(salinity.DATA)
    pts = [(salinity.DATA["stations"][n]["lat"], salinity.DATA["stations"][n]["lon"]) for n in st]
    rule = limits.wet_rule()
    notice = [(s["lat"], s["lon"]) for s in salinity.DATA["stations"].values() if s.get("from") == "camau_notice"]
    print(f"Feb (fresh bound: reach {r} km x {limits.FRESH_MARGIN}; estimate ring {salinity.SALT_EST_KM} km)")
    for pid, v in shares(reach=r, estimates=pts, est_km=salinity.SALT_EST_KM).items():
        print(f"{pid:10s} " + "  ".join(f"{k} {x:4.0%}" for k, x in v.items()))
    print("Sep (wet rule; no station has a September reading, so the rest is grey)")
    for pid, v in shares(dict(salinity.DATA, bulletins={}), wet=(rule, 9, notice)).items():
        print(f"{pid:10s} " + "  ".join(f"{k} {x:4.0%}" for k, x in v.items()))
    import salt_model
    x = salt_model.export(salt_model.model(salinity.DATA))
    print("Sep with the model fill (the gap is what the model does not reach)")
    for pid, v in shares(dict(salinity.DATA, bulletins={}), wet=(rule, 9, notice), model=lambda la, lo: salt_model.lookup(x, la, lo) is not None).items():
        print(f"{pid:10s} " + "  ".join(f"{k} {x:4.0%}" for k, x in v.items()))
