"""US dollar -> Vietnamese dong rate -> data/raw/fx.json (the app shows English money in dollars at this dated rate).
Source: fawazahmed0/currency-api on jsDelivr (free JSON, no login, daily rates).
Run: python pipeline/fetch_fx.py   (exits 1 and writes nothing if the answer is not a plausible rate)
"""
import json
import pathlib
import sys
import urllib.request
from datetime import date

RAW = pathlib.Path(__file__).resolve().parent.parent / "data" / "raw"
URL = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json"


def parse(resp, today=None):
    """The API's answer -> the raw file's content; ValueError for a missing, odd or future-dated rate."""
    try:
        rate, day = float(resp["usd"]["vnd"]), str(resp["date"])
        date.fromisoformat(day)
    except (KeyError, TypeError, ValueError) as e:
        raise ValueError(f"unexpected answer: {e!r}")
    if not 10000 <= rate <= 100000 or day > (today or date.today()).isoformat():
        raise ValueError(f"rate {rate} dated {day} is not plausible")
    return {"usd_vnd": round(rate), "date": day, "source": "fawazahmed0/currency-api (jsDelivr)", "source_url": URL, "fetched": (today or date.today()).isoformat()}


def main():
    with urllib.request.urlopen(urllib.request.Request(URL, headers={"User-Agent": "mekong-rotation-explorer/1.0"}), timeout=60) as r:
        out = parse(json.load(r))
    RAW.mkdir(parents=True, exist_ok=True)
    (RAW / "fx.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print("wrote fx.json", out["usd_vnd"], out["date"])


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    try:
        main()
    except Exception as e:  # nothing is written before the rate parsed
        print("fx fetch failed:", e, file=sys.stderr)
        sys.exit(1)
