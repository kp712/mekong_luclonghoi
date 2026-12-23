"""3-month rain outlook at the pins and communes -> data/raw/seasonal.json. ECMWF SEAS5 via the Open-Meteo Seasonal API (free, no login, CC BY 4.0).
Run: python pipeline/fetch_seasonal.py   (exits 1 and writes nothing if any pin or commune fails)
The model's cells are wide, so many communes share a forecast: the distinct ones are saved once ("cells") and each commune
holds its index ("communes").

The API gives the ensemble-mean monthly rain (precipitation_mean) and its anomaly against the model's own hindcast climatology
(precipitation_anomaly). anom_pct = anomaly / climatological mean x 100, where climatological mean = mean - anomaly.
Label (team choice, not an ECMWF or WMO rule): beyond +20% wetter, below -20% drier, else normal. Not bias-corrected.
"""
import json
import pathlib
import sys
import time
import urllib.request
from datetime import date

from sites import SITES

RAW = pathlib.Path(__file__).resolve().parent.parent / "data" / "raw"
URL = "https://seasonal-api.open-meteo.com/v1/seasonal?latitude={lat}&longitude={lon}&models=ecmwf_seas5&monthly=precipitation_mean,precipitation_anomaly&forecast_days=100"
MONTHS = 3
BAND = 20  # percent of the month's climatological mean
MIN_CLIM = 10  # mm; under this a percentage of a near-zero base means nothing (team choice), so the month is left unlabelled
COMMUNES = RAW.parent.parent / "docs" / "data" / "communes.json"
BATCH, PAUSE = 100, 15  # places per request and seconds between requests: Open-Meteo counts each place, 600 a minute


def label(anom_pct):
    return "wetter" if anom_pct > BAND else "drier" if anom_pct < -BAND else "normal"


def parse(resp):
    """One API response -> [{month, anom_pct, label}] for the first 3 months; ValueError on anything unexpected."""
    try:
        m = resp["monthly"]
        out = []
        for t, mean, anom in list(zip(m["time"], m["precipitation_mean"], m["precipitation_anomaly"]))[:MONTHS]:
            clim = mean - anom
            pct = round(anom / clim * 100, 1) if clim >= MIN_CLIM else None
            out.append({"month": t[:7], "anom_pct": pct, "label": None if pct is None else label(pct)})
    except (KeyError, TypeError) as e:
        raise ValueError(f"unexpected Open-Meteo response: {e!r}")
    if len(out) < MONTHS:
        raise ValueError(f"only {len(out)} months in the response")
    return out


def fetch(places):
    """{id: parse(...)} for [(id, lat, lon)], BATCH places a request (one place comes back as a dict, more as a list)."""
    out = {}
    for k in range(0, len(places), BATCH):
        if k:
            time.sleep(PAUSE)
        part = places[k:k + BATCH]
        url = URL.format(lat=",".join(str(p[1]) for p in part), lon=",".join(str(p[2]) for p in part))
        with urllib.request.urlopen(url, timeout=60) as r:
            got = json.load(r)
        got = got if isinstance(got, list) else [got]
        if len(got) != len(part):
            raise ValueError(f"asked for {len(part)} places, got {len(got)}")
        out.update((p[0], parse(g)) for p, g in zip(part, got))
    return out


def shared(outlooks):
    """{id: outlook} -> (the distinct outlooks, {id: index into them})."""
    cells, index = [], {}
    for i, o in outlooks.items():
        if o not in cells:
            cells.append(o)
        index[i] = cells.index(o)
    return cells, index


def main(today=None):
    today = today or date.today()
    if today.day < 6:  # SEAS5 is published about the 5th: before that the API may still serve last month's run, which would be labelled as this month's
        print("seasonal fetch skipped: before the 6th the new SEAS5 run may not be out; keeping the existing seasonal.json")
        return False
    today = today.isoformat()
    communes = json.loads(COMMUNES.read_text(encoding="utf-8"))["communes"]
    got = fetch([(s["id"], s["lat"], s["lon"]) for s in SITES] + [(i, c["lat"], c["lon"]) for i, c in communes.items()])
    points = {s["id"]: got[s["id"]] for s in SITES}
    cells, index = shared({i: got[i] for i in communes})
    first = {p[0]["month"] for p in got.values()}
    if len(first) != 1:
        raise ValueError(f"places start in different months: {first}")
    # SEAS5 runs start on the 1st of a month (released about the 5th); the API does not state it, so the issue date is the 1st of the first month
    out = {"issued": first.pop() + "-01", "fetched": today, "model": "ECMWF SEAS5 via Open-Meteo (not bias-corrected)", "points": points, "cells": cells, "communes": index}
    RAW.mkdir(parents=True, exist_ok=True)
    (RAW / "seasonal.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print("wrote seasonal.json, issued", out["issued"], {k: [x["label"] for x in v] for k, v in points.items()}, len(index), "communes,", len(cells), "distinct")
    return True


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    try:
        main()
    except Exception as e:  # nothing is written before every place parsed
        print("seasonal fetch failed:", e, file=sys.stderr)
        sys.exit(1)
