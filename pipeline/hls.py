"""NASA HLS (Landsat + Sentinel-2, 30 m) helpers for the pin search (appeears.py find-hls): the 9 points around a pin, Fmask
clear-date test, NDVI scaling and the rice test (rice_stats, is_rice). The pins' greenness data itself is HLS-VI (fetch_hlsvi.py).
  - each pin is asked for at 9 points (the pin and its 8 neighbours 30 m away), see points();
  - a reading counts only if the SAME point, sensor and date has Fmask bits 1-3 clear (cloud, cloud edge/shadow,
    cloud shadow); bit 5 (water) is kept, because flooded paddy is part of the bare-month question;
  - both raw fill codes (-19999, -9999) are rejected before scaling, then anything outside -1..1;
  - the NDVI encoding (raw int16, scale 0.0001, or already scaled) is decided once per file from its cells (detect_encoding),
    never per cell, so a raw 1 (= 0.0001) and a scaled 1 (= 1.0) cannot be confused.
"""
import math
import re

FILL_RAW = (-19999, -9999)   # HLS User Guide Table 3 says -19999, the Earthdata catalogue says -9999: reject both
CLOUD_BITS = 0b1110          # Fmask bits 1 (cloud), 2 (adjacent to cloud/shadow), 3 (cloud shadow)
LAYERS = [("HLSL30_VI.020", "NDVI"), ("HLSS30_VI.020", "NDVI"), ("HLSL30.020", "Fmask"), ("HLSS30.020", "Fmask")]
STEP_M = 30
N_POINTS = 9


def points(site):
    """The pin and its 8 neighbours 30 m away: AppEEARS point dicts with ids like vinhchauP0 (P0 = the pin itself)."""
    dlat = STEP_M / 111320
    dlon = STEP_M / (111320 * math.cos(math.radians(site["lat"])))
    offsets = [(0, 0)] + [(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1) if (i, j) != (0, 0)]
    return [{"id": f"{site['id'].replace('_', '')}P{k}", "category": "pin",
             "latitude": round(site["lat"] + i * dlat, 6), "longitude": round(site["lon"] + j * dlon, 6)}
            for k, (i, j) in enumerate(offsets)]


RICE_PEAK, RICE_LOW, RICE_WATER = 0.7, 0.35, 0.1  # shortcut: tuned on the Soc Trang pins (rice peaks ~0.85 and dips to ~0.2)


def rice_stats(readings):
    """readings: [(ndvi, water flag 0/1)] of one point's clear dates -> (peak, low, share flagged water); peak and low are
    the 90th and 10th percentile NDVI. Rice at 30 m peaks near 0.85, dips to ~0.2 between crops and is rarely flagged
    water. Shrimp ponds peak low and are often water; trees on dikes stay green all year (Vinh Chau, 2026)."""
    if not readings:
        return 0.0, 0.0, 1.0
    v = sorted(x for x, _ in readings)
    return v[int(0.9 * (len(v) - 1))], v[int(0.1 * (len(v) - 1))], sum(w for _, w in readings) / len(readings)


def is_rice(peak, low, water=0.0):
    return peak >= RICE_PEAK and low < RICE_LOW and water <= RICE_WATER


def scaled_ndvi(raw, encoding="raw"):
    """One NDVI cell -> value in -1..1, or None for no data. encoding "raw": int16 with scale 0.0001 (1 means 0.0001);
    "scaled": already NDVI (1 means 1.0). The fill codes are checked in the file's own encoding before anything is scaled."""
    try:
        v = float(raw)
    except (TypeError, ValueError):
        return None
    if v != v:  # NaN
        return None
    if encoding == "raw":
        if v in FILL_RAW:
            return None
        v *= 0.0001
    elif any(abs(v - f * 0.0001) < 1e-6 for f in FILL_RAW):  # the same codes, scaled
        return None
    return round(v, 4) if -1 <= v <= 1 else None


def detect_encoding(cells):
    """"raw" or "scaled" for a whole file's NDVI cells. Fill codes say nothing (AppEEARS scales NDVI but keeps fill as
    raw -19999). A whole number beyond -1..1 (7000) can only be raw;
    a fractional value (0.52, -0.9999) can only be scaled. Both kinds in one file, or neither (only 0, 1, -1 or blanks),
    cannot be decided: ValueError (unless the file is all fill: no data either way), and the caller passes encoding explicitly or checks the export."""
    raw = scaled = fill = False
    for c in cells:
        try:
            v = float(c)
        except (TypeError, ValueError):
            continue
        if v != v:
            continue
        if v in FILL_RAW:
            fill = True
            continue
        if v == int(v) and abs(v) > 1:
            raw = True
        elif v != int(v):
            scaled = True
    if not raw and not scaled and fill:
        return "raw"
    if raw == scaled:
        raise ValueError("HLS NDVI encoding is ambiguous (" + ("raw and scaled values both present" if raw else "no value tells raw from scaled") + "); pass encoding='raw' or 'scaled'")
    return "raw" if raw else "scaled"


def clear(fmask):
    """True when Fmask bits 1-3 are all 0. A missing or non-numeric Fmask is not clear."""
    try:
        return int(float(fmask)) & CLOUD_BITS == 0
    except (TypeError, ValueError):
        return False


def _columns(names):
    """{(sensor 'L'/'S', 'NDVI'/'Fmask'): column name}; AppEEARS names columns like HLSL30_VI_020_NDVI / HLSL30_020_Fmask."""
    out = {}
    for c in names:
        m = re.search(r"HLS([LS])30.*?(NDVI|Fmask)$", c)
        if m:
            out[(m.group(1), m.group(2))] = c
    return out
