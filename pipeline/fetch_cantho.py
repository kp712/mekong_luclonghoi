"""Read Cần Thơ's automatic water stations (quantrac.cantho.gov.vn) -> data/raw/cantho_water.json: each station's highest salinity
of the past day, since the tide swings it by several g/l. Which communes read which station is "cantho" in salt_stations.json
(by water source; Ken approved the list, 27 Dec 2026). The feed answers only requests that look like its own page's, and states
no reuse licence.

Run: python3 pipeline/fetch_cantho.py
"""
import json
import pathlib
import sys
import urllib.request

from fetch_salinity_vietnam import RAW, urlopen_retry

OUT = RAW / "cantho_water.json"
SITE = "https://quantrac.cantho.gov.vn/"


def highest(history):
    """(first day, last day, highest g/l) of one station's readings; None when it has none to trust. A day of nothing but 0 is a
    probe out of the water, not fresh water."""
    got = [(r["measured_at"][:10], float(r["value"])) for r in history if r["status_code"] == "0" and r["value"] not in (None, "")]
    got = [(d, v) for d, v in got if 0 <= v <= 40]
    top = max((v for _, v in got), default=0)
    return (min(d for d, _ in got), max(d for d, _ in got), round(top, 2)) if top > 0 else None


def fetch(code, param):
    req = urllib.request.Request(f"{SITE}api/history.php?station_code={code}&parameter_code={param}&hours=24",
                                 headers={"User-Agent": "Mozilla/5.0", "Referer": SITE, "X-Requested-With": "XMLHttpRequest"})
    return json.loads(urlopen_retry(req, 60).read().decode("utf-8"))["data"]


def main():
    stations = json.loads((pathlib.Path(__file__).parent / "salt_stations.json").read_text(encoding="utf-8"))["cantho"]
    rounds = json.loads(OUT.read_text(encoding="utf-8"))["rounds"] if OUT.exists() else []
    new, failed = {}, []  # (first day, last day) -> {station: highest}
    for code, s in stations.items():
        try:
            got = highest(fetch(code, s["param"]))
            if not got:
                raise ValueError("no reading in the past day")
            new.setdefault(got[:2], {})[code] = got[2]
        except (OSError, ValueError, KeyError) as e:
            failed.append(f"{code}: {e}")
    for (a, b), ppt in new.items():
        old = next((r for r in rounds if (r["from"], r["to"]) == (a, b)), None)
        if old:  # a second run the same day: keep the higher
            old["ppt"] = {c: max(ppt.get(c, 0), old["ppt"].get(c, 0)) for c in {*ppt, *old["ppt"]}}
        else:
            rounds.append({"by": "ct", "from": a, "to": b, "url": SITE, "ppt": ppt})
    if new:
        OUT.write_text(json.dumps({"_readme": "Written by pipeline/fetch_cantho.py: each station's highest g/l over the past day.",
                                   "rounds": sorted(rounds, key=lambda r: (r["to"], r["from"]))}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(rounds), "rounds on file")
    if failed:
        sys.exit("not read: " + "; ".join(failed))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
