"""Kiên Giang surface-water survey, March and September 2020 (49 sites; 45 are visible as separate dots) -> data/raw/salinity_kg_survey_2020.json
and the sites' positions in data/raw/kttv_stations.json. Source: Sustain. Environ. Res. 34 (2022) 32, doi 10.1186/s42834-022-00156-5 (CC BY 4.0),
Fig. 3: the paper gives no table, so each site's salinity is read off the interpolated map's colour next to its dot (error about 2‰; the
yellow end of the scale cannot tell 0 from 1.4‰, so those sites are stored as 0.5). Positions come from fitting the map's land to the An Giang outline.
Run: python3 -I research/scripts/kg_survey.py (needs numpy, scipy, pillow; media.springernature.com is reachable from the cloud)."""
import io, json, math, pathlib, sys, urllib.request

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.signal import fftconvolve

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "pipeline"))
import coverage  # noqa: E402

FIG = "https://media.springernature.com/full/springer-static/image/art%3A10.1186%2Fs42834-022-00156-5/MediaObjects/42834_2022_156_Fig3_HTML.png"
PAPER = "https://sustainenvironres.biomedcentral.com/articles/10.1186/s42834-022-00156-5"
PXKM = 273 / 40.0  # the figure's scale bar: 0 to 40 km spans 408 to 681 px
MAX = {"mar": 31.77, "sep": 13.25}  # the two legends' top values (‰)
PLATEAU = 1.5  # below this the map's yellow end no longer tells values apart


def main():
    im = np.array(Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(FIG, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read())).convert("RGB")).astype(int)
    cyan = (im[..., 0] < 40) & (im[..., 1] > 170) & (im[..., 1] < 225) & (im[..., 2] > 225)
    top = im[:1000]
    land = (top[..., 2] < 200) | cyan[:1000]  # not sea, not white; the dots count as land
    land[:, :20] = False; land[540:, :430] = False; land[:150, 1280:] = False; land[:3] = False; land[:, -3:] = False
    # fit the map's land to the An Giang outline (it holds Kiên Giang) at the figure's scale
    k = math.cos(math.radians(10.0)) * 111.32
    lon0, lat1 = 103.3, 11.1
    w, h = int((105.7 - lon0) * k * PXKM) + 10, int((lat1 - 9.0) * 110.57 * PXKM) + 10
    ref = Image.new("L", (w, h), 0); d = ImageDraw.Draw(ref)
    for ring in coverage.provinces()["an_giang"]:
        d.polygon([((x - lon0) * k * PXKM, (lat1 - y) * 110.57 * PXKM) for x, y in ring], fill=1)
    score = fftconvolve(np.array(ref).astype(float), land[::-1, ::-1].astype(float), mode="full")
    iy, ix = np.unravel_index(np.argmax(score), score.shape)
    dy, dx = iy - (land.shape[0] - 1), ix - (land.shape[1] - 1)
    assert score.max() / land.sum() > 0.9, "the map does not fit the outline"
    lab, n = ndi.label(cyan)
    dots = []
    for i in range(1, n + 1):
        m = lab == i
        if m.sum() >= 60:
            cy, cx = ndi.center_of_mass(m)
            if cx > 100: dots.append((cx, cy))  # the legend's dot is at the left
    a, b = [p for p in dots if p[1] < 1000], [p for p in dots if p[1] > 1000]
    odx, ody = min(((s, x, y) for x in range(-12, 13) for y in range(1000, 1030) for s in [sum(min(math.hypot(px + x - qx, py + y - qy) for qx, qy in b) for px, py in a)]))[1:]
    ramp = {"mar": [im[y, 40] for y in range(771, 844)], "sep": [im[y, 40] for y in range(1771, 1844)]}  # legend column, high end first

    def value(panel, x, y):
        cols = []
        for ang in np.linspace(0, 2 * math.pi, 24, endpoint=False):
            for r in range(13, 20, 3):
                c = im[int(round(y + r * math.sin(ang))), int(round(x + r * math.cos(ang)))]
                if min(np.abs(c - rc).sum() for rc in ramp[panel]) < 45: cols.append(c)
        if len(cols) < 5: return None
        c = np.median(np.array(cols), axis=0)
        v = MAX[panel] * (1 - int(np.argmin([np.abs(c - rc).sum() for rc in ramp[panel]])) / 72)
        return 0.5 if v < PLATEAU else round(v)

    sites = []
    for x, y in a:
        q = min(b, key=lambda p: math.hypot(x + odx - p[0], y + ody - p[1]))
        paired = math.hypot(x + odx - q[0], y + ody - q[1]) < 8
        sites.append({"lat": round(lat1 - (y + dy) / (110.57 * PXKM), 4), "lon": round(lon0 + (x + dx) / (k * PXKM), 4),
                      "mar": value("mar", x, y), "sep": value("sep", *q) if paired else None})
    sites.sort(key=lambda s: (-s["lat"], s["lon"]))
    readings = {"2020-03-15": {}, "2020-09-15": {}}
    stations = {}
    for i, s in enumerate(sites, 1):
        nm = f"KG2020-{i:02d}"
        stations[nm] = {"lat": s["lat"], "lon": s["lon"], "river": "", "approximate": True, "from": "kg_survey",
                        "source": {"title": "Kiên Giang surface-water survey, 2020 (Sustain. Environ. Res. 34, 32); position fitted from the paper's Fig. 3 on the province outline, error 1-3 km", "url": PAPER}}
        for day, key in (("2020-03-15", "mar"), ("2020-09-15", "sep")):
            if s[key] is not None: readings[day][nm] = s[key]
    notes = {"mar": ("2020-03-01", "2020-03-31"), "sep": ("2020-09-01", "2020-09-30")}
    out = {"_readme": "Salinity (permille) at the sites of a Kiên Giang surface-water survey, March (dry season) and September (rainy season) 2020, one spot sample per site, "
                      "measured in the field; 49 sites, 45 visible as separate dots on the paper's Fig. 3. The paper gives no table (data 'not applicable'): each value is read "
                      "off the colour of the interpolated map beside the site's dot, error about 2 permille; below 1.5 the yellow end of the scale cannot tell values apart, stored as 0.5. "
                      "The days are the middle of the month (the paper gives no day). Source: " + PAPER + " (CC BY 4.0). Made by research/scripts/kg_survey.py.",
           "surveys": {day: {"urls": [PAPER], "period": list(notes[k]), "readings": readings[day]} for day, k in (("2020-03-15", "mar"), ("2020-09-15", "sep"))}}
    (ROOT / "data/raw/salinity_kg_survey_2020.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    sp = ROOT / "data/raw/kttv_stations.json"
    doc = json.loads(sp.read_text(encoding="utf-8"))
    for nm, st in stations.items():
        if nm in doc["stations"] and doc["stations"][nm].get("from") != "kg_survey": raise SystemExit(f"{nm} is already a station")
        doc["stations"][nm] = st
    sp.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(sites), "sites;", sum(len(v) for v in readings.values()), "readings")


if __name__ == "__main__":
    main()
