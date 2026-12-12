"""Hương Mỹ and Lộc Thuận, 1999-2018, from the six-series Bến Tre chart of Trần Thị Kim et al. (2025), doi 10.32508/stdjsee.v8i2.771
(CC BY 4.0), figure 7: pdfimages -png -p <paper.pdf> <dir>, then the page-5 image of that chart (f-005-010.png here).
  python3 research/scripts/read_bentre_chart.py <f-005-010.png>      needs numpy, scipy, Pillow; adds both stations to data/raw/salinity_digitised.json
Hương Mỹ (light blue circles): the markers are found by colour (20 of 23 years); 1999, 2001 and 2002 sit behind other series and are read
by eye (10.6, 10.3, 9.4). Lộc Thuận (grey crosses, too thin to find by colour): all 23 years read by eye on the enlarged chart, accurate to about
0.5‰. Check for both: a straight line through the 23 values must match the trend equation printed on the chart (Hương Mỹ y = 0.2921x + 5.8166,
Lộc Thuận y = 0.1088x + 14.238, x = 1 for 1996). Result: 0.2925x + 5.803 and 0.1070x + 14.28."""
import json
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

X0, X22, Y0, PX = 177.0, 1095.0, 425.0, 11.23  # marker x of 1996 and 2018, pixel row of 0‰, pixel rows per ‰ (axis labels 0 and 35)
HUONG_MY_HIDDEN = {1999: 10.6, 2001: 10.3, 2002: 9.4}
LOC_THUAN = [15.0, 11.0, 13.9, 10.7, 10.7, 13.2, 16.4, 15.2, 17.4, 21.2, 18.1, 19.3, 21.9, 14.0, 18.3, 16.2, 14.1, 15.5, 14.6, 19.0, 17.5, 14.0, 10.8]


def huong_my(png):
    a = np.array(Image.open(png).convert("RGB")).astype(int)
    m = ndi.binary_opening(np.abs(a - np.array((91, 155, 213))).sum(axis=2) < 45, structure=np.ones((6, 6)))
    m[440:] = False  # legend
    lab, n = ndi.label(m)
    step, out = (X22 - X0) / 22, {}
    for k in range(1, n + 1):
        ys, xs = np.where(lab == k)
        i = round((xs.mean() - X0) / step)
        if len(ys) >= 60 and 0 <= i <= 22 and abs(xs.mean() - (X0 + i * step)) < step * 0.25:
            out[1996 + i] = round((Y0 - ys.mean()) / PX, 1)
    assert len(out) == 20, len(out)
    return {**out, **HUONG_MY_HIDDEN}


def check(vals, slope, icpt):
    s, ic = np.polyfit(np.arange(1, 24), [vals[y] for y in range(1996, 2019)], 1)
    assert abs(s - slope) <= 0.05 and abs(ic - icpt) <= 0.6, (s, ic)


if __name__ == "__main__":
    hm, lt = huong_my(sys.argv[1]), dict(zip(range(1996, 2019), LOC_THUAN))
    check(hm, 0.2921, 5.8166), check(lt, 0.1088, 14.238)
    dest = pathlib.Path(__file__).resolve().parents[2] / "data" / "raw" / "salinity_digitised.json"
    d = json.loads(dest.read_text(encoding="utf-8"))
    for name, vals, eye in (("Hương Mỹ", hm, HUONG_MY_HIDDEN), ("Lộc Thuận", lt, lt)):
        d["stations"][name] = {str(y): {"ppt": float(v), "month": None, "src": "stdjsee2025", **({"read": "eye"} if y in eye else {})} for y, v in sorted(vals.items()) if y >= 1999}
    dest.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
