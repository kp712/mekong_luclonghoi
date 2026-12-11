"""Add a pin's pre-2025 district outline (geoBoundaries ADM2, the release docs/app/districts.js cites) to docs/app/districts.js.
  python pipeline/add_district.py <pin id> "<district name, no accents>"
Names repeat across provinces (two Phước Long), so the feature whose outline holds the pin is used."""
import json
import pathlib
import sys
import urllib.request

import make_outlines as mo
from sites import SITES

OUT = pathlib.Path(__file__).resolve().parent.parent / "docs" / "app" / "districts.js"
# raw.githubusercontent.com serves only a Git LFS pointer for this file; media. serves the data
URL = "https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/9469f09/releaseData/gbHumanitarian/VNM/ADM2/geoBoundaries-VNM-ADM2_simplified.geojson"


def outline(pin, name, features):
    """The outer ring ([lon, lat], 4 decimals) of the polygon named `name` that holds the pin."""
    for f in features:
        if f["properties"]["shapeName"] != name:
            continue
        g = f["geometry"]
        for poly in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]):
            if mo.inside(pin["lon"], pin["lat"], [poly[0]]):
                return [[round(x, 4), round(y, 4)] for x, y in poly[0]]
    raise SystemExit(f"no district named {name!r} holds {pin['id']} ({pin['lat']}, {pin['lon']})")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    pid, name = sys.argv[1:3]
    pin = next(s for s in SITES if s["id"] == pid)
    with urllib.request.urlopen(URL, timeout=120) as r:
        ring = outline(pin, name, json.load(r)["features"])
    text = OUT.read_text(encoding="utf-8")
    head, body = text.split("const DISTRICTS = ", 1)
    d = json.loads(body.rstrip().rstrip(";"))
    d[pid] = ring
    OUT.write_text(head + "const DISTRICTS = " + json.dumps(dict(sorted(d.items())), separators=(",", ":")) + ";\n", encoding="utf-8")
    print(pid, "<-", name, len(ring), "points")
