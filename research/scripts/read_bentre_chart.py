"""Hương Mỹ, Lộc Thuận, Bình Đại, Bến Trại and An Thuận, 1999-2018, from the six-series Bến Tre chart of Trần Thị Kim et al. (2025), doi 10.32508/stdjsee.v8i2.771
(CC BY 4.0), figure 7: pdfimages -png -p <paper.pdf> <dir>, then the page-5 image of that chart (f-005-010.png here).
  python3 research/scripts/read_bentre_chart.py <f-005-010.png>      needs numpy, scipy, Pillow; adds the five stations to data/raw/salinity_digitised.json
Hương Mỹ (light blue circles): the markers are found by colour (20 of 23 years); 1999, 2001 and 2002 sit behind other series and are read
by eye (10.6, 10.3, 9.4). Lộc Thuận (grey crosses, too thin to find by colour): all 23 years read by eye on the enlarged chart, accurate to about
0.5‰. Check for both: a straight line through the 23 values must match the trend equation printed on the chart (Hương Mỹ y = 0.2921x + 5.8166,
Lộc Thuận y = 0.1088x + 14.238, x = 1 for 1996). Result: 0.2925x + 5.803 and 0.1070x + 14.28.
Bình Đại (dark blue circles), Bến Trại (orange squares) and An Thuận (yellow line, no markers) crowd 24-30‰; later series are drawn on top
(order of the legend), so the yellow line hides the others. Method (12 Dec 2026): per year, the runs of each series' colour in the pixel column
of the marker (full marker = 15 px; the dotted trend lines are 4 px). Fully visible markers give the centre; a marker part-hidden gives its visible
edge plus or minus the 7.5 px radius; a hidden one, and every An Thuận vertex, is read by eye on 3x crops (about 0.5‰). Trend equations from the chart:
Bình Đại y = 0.1484x + 24.28, Bến Trại y = 0.0033x + 26.122, An Thuận y = 0.1053x + 25.675. Result: 0.1481x + 24.27, 0.0034x + 26.086, 0.1036x + 25.701."""
import json
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

X0, X22, Y0, PX = 177.0, 1095.0, 425.0, 11.23  # marker x of 1996 and 2018, pixel row of 0‰, pixel rows per ‰ (axis labels 0 and 35)
HUONG_MY_HIDDEN = {1999: 10.6, 2001: 10.3, 2002: 9.4}
# 1996-2018. Years read from a whole marker by colour are listed in *_COLOUR; every other year (part-hidden, hidden, or a line vertex) is "eye".
BINH_DAI = [26.9, 17.6, 26.4, 26.5, 19.9, 20.9, 27.4, 27.0, 27.4, 29.4, 26.4, 27.8, 28.3, 26.4, 27.0, 26.8, 27.2, 29.0, 26.6, 27.4, 27.3, 26.4, 23.1]
BEN_TRAI = [25.2, 26.0, 26.3, 28.2, 23.0, 22.9, 23.5, 25.2, 29.0, 27.2, 28.7, 29.6, 27.4, 26.1, 27.2, 27.8, 27.2, 27.2, 19.0, 25.6, 29.3, 25.7, 23.6]
AN_THUAN = [23.6, 27.4, 30.5, 30.3, 22.4, 25.6, 23.2, 28.9, 27.9, 24.1, 23.9, 24.8, 26.8, 27.3, 29.9, 28.8, 25.6, 26.9, 25.8, 29.2, 31.3, 29.0, 26.5]
BINH_DAI_COLOUR = {1999, 2000, 2001, 2002, 2003, 2005, 2007, 2011, 2015}
BEN_TRAI_COLOUR = {1999, 2001, 2003, 2004, 2005, 2006, 2007, 2009, 2012, 2014, 2015, 2016, 2017, 2018}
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
    bd, bt, at = (dict(zip(range(1996, 2019), v)) for v in (BINH_DAI, BEN_TRAI, AN_THUAN))
    check(hm, 0.2921, 5.8166), check(lt, 0.1088, 14.238), check(bd, 0.1484, 24.28), check(bt, 0.0033, 26.122), check(at, 0.1053, 25.675)
    dest = pathlib.Path(__file__).resolve().parents[2] / "data" / "raw" / "salinity_digitised.json"
    d = json.loads(dest.read_text(encoding="utf-8"))
    for name, vals, eye in (("Hương Mỹ", hm, HUONG_MY_HIDDEN), ("Lộc Thuận", lt, lt),
                            ("Bình Đại", bd, {y for y in bd if y not in BINH_DAI_COLOUR}), ("Bến Trại", bt, {y for y in bt if y not in BEN_TRAI_COLOUR}), ("An Thuận", at, at)):
        d["stations"][name] = {str(y): {"ppt": float(v), "month": None, "src": "stdjsee2025", **({"read": "eye"} if y in eye else {})} for y, v in sorted(vals.items()) if y >= 1999}
    dest.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
