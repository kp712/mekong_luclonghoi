"""CI only: pretend next January's KTTV bulletin and July's El Niño index have arrived, so the build and the tests meet a new season before the farmers do.
Edits data/raw/salinity_kttv_vietnam.json in place: run it in a throwaway checkout, then build.py and test_build.py."""
import copy
import json
import pathlib
import sys

RAW = pathlib.Path(__file__).resolve().parents[1] / "data/raw/salinity_kttv_vietnam.json"


def add_january(d):
    last = max(d["bulletins"])
    y, m, day = (int(x) for x in last.split("-"))
    new = f"{y + 1}-01-31"
    b = copy.deepcopy(d["bulletins"][last])
    b["url"] = b["url"].replace(f"{y}/{m}/{day}", f"{y + 1}/1/31").replace(last.replace("-", ""), new.replace("-", ""))
    b["readings"] = {k: min(35.0, round(v * 1.2, 1)) for k, v in b["readings"].items()}
    d["bulletins"][new] = b
    d["forecast"] = dict(d["forecast"], issued=new, url=b["url"], measured={"from": f"{y + 1}-01-21", "to": new},
                         **{"from": f"{y + 1}-02-01", "to": f"{y + 1}-02-10"})
    return new


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    data = json.loads(RAW.read_text(encoding="utf-8"))
    print("added a bulletin dated", add_january(data))
    # and next July: NOAA's El Niño rows for that dry season, so it enters the typical and El Niño figures (salinity.SALT_SEASONS)
    year = int(max(data["bulletins"])[:4])
    with (RAW.parent / "roni.txt").open("a", encoding="utf-8") as f:
        f.write(f"DJF  {year}  1.50\nAMJ  {year}  0.30\n")
    RAW.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
