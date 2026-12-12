"""Read the yearly highest salinity 1996-2018 off the charts of Tran et al. (2025), VNUHCM J. Earth & Environment 8(2):988-1002
(DOI 10.32508/stdjsee.v8i2.771, CC BY 4.0) -> data/raw/salinity_digitised.json. Hand-kept input, not a fetcher (the CI never runs it).
  python3 research/scripts/digitise_salinity_paper.py <paper.pdf> <workdir>      needs pdfimages (poppler), numpy, scipy, Pillow
The PDF is https://ees.vnuhcmjournal.com.vn/index.php/ees/article/download/771/1079 . Each chart plots two to six stations as coloured
lines with a marker per year (1996 .. 2018, 23 markers). We find each series' marker blobs by colour, map their pixel x to a year and
their pixel y to ‰ with the chart's own y labels (read once, below), and keep a station only if a straight line fitted to its values
matches the trend equation printed on the chart (slope within 0.05 and intercept within 0.6). A marker hidden by another is left out.
Checked against exact series: Trần Đề and Đại Ngãi (Sóc Trăng table, mean error 0.1-0.4‰; two years where the sources differ)."""
import json
import pathlib
import subprocess
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

PAL = {"blue": (68, 114, 196), "orange": (237, 125, 49)}
# image (pdfimages -png -p, page-image number), (top label value, top label row, 0.0 label row), rows below this are the legend,
# then (station name in the KTTV bulletins, colour, trend equation printed on the chart: slope and intercept at x = 1 for 1996)
FIGS = {
    "f-005-008": ((35, 31.5, 311.5), 290, [("Vàm Kênh", "blue", (-0.1459, 27.751)), ("Hòa Bình", "orange", (-0.6506, 23.959))]),
    "f-007-012": ((25, 30.5, 435.5), 450, [("Hưng Mỹ", "blue", (0.0829, 13.94))]),
    "f-008-016": ((40, 60.5, 617.5), 700, [("Gành Hào", "orange", (0.0482, 31.587))]),
    "f-009-018": ((45, 59.5, 616.5), 700, [("Sông Đốc", "orange", (0.0476, 32.85))]),
}


def blobs(a, rgb, tol=90, open_px=6):
    m = ndi.binary_opening(np.abs(a - np.array(rgb)).sum(axis=2) < tol, structure=np.ones((open_px, open_px)))
    lab, n = ndi.label(m)
    return [(np.where(lab == i)[1].mean(), np.where(lab == i)[0].mean(), (lab == i).sum()) for i in range(1, n + 1)]


def main(pdf, work):
    work = pathlib.Path(work)
    work.mkdir(exist_ok=True)
    subprocess.run(["pdfimages", "-png", "-p", pdf, str(work / "f")], check=True)
    out = {}
    for f, ((tv, tp, zp), ycut, series) in FIGS.items():
        a = np.array(Image.open(work / f"{f}.png" if (work / f"{f}.png").exists() else next(work.glob(f"{f}*.png"))).convert("RGB")).astype(int)
        bl = {c: [b for b in blobs(a, PAL[c]) if b[2] >= 100 and b[1] < ycut] for c in PAL}
        xs = [b[0] for v in bl.values() for b in v]
        x0, step = min(xs), (max(xs) - min(xs)) / 22
        for name, c, (slope, icpt) in series:
            vals = {}
            for x, y, _ in bl[c]:
                i = round((x - x0) / step)
                if 0 <= i <= 22 and abs(x - (x0 + i * step)) < step * 0.25:
                    vals[i] = round((zp - y) / ((zp - tp) / tv), 1)
            xv = np.array(sorted(vals)) + 1
            s, ic = np.linalg.lstsq(np.vstack([xv, np.ones(len(xv))]).T, np.array([vals[i - 1] for i in xv]), rcond=None)[0]
            ok = abs(s - slope) <= 0.05 and abs(ic - icpt) <= 0.6 and len(vals) >= 14
            print(f"{name:9s} {len(vals)} markers, fit {s:+.3f}x{ic:+.2f} vs chart {slope:+.3f}x{icpt:+.2f}: {'kept' if ok else 'DROPPED'}")
            if ok:
                out[name] = {str(1996 + i): {"ppt": v, "month": None, "src": "stdjsee2025"} for i, v in sorted(vals.items()) if 1999 <= 1996 + i <= 2018}
    return out


if __name__ == "__main__":
    res = main(sys.argv[1], sys.argv[2])
    dest = pathlib.Path(__file__).resolve().parents[2] / "data" / "raw" / "salinity_digitised.json"
    old = json.loads(dest.read_text(encoding="utf-8")) if dest.exists() else {}
    old["stations"] = res
    dest.write_text(json.dumps(old, ensure_ascii=False, indent=1), encoding="utf-8")
