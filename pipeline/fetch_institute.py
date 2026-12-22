"""Read the measured salinity tables in the water-quality bulletins of Viện Kỹ thuật Biển (marinemekong.com) for the three
irrigation systems in the Mekong Delta -> data/raw/institute_water.json. Only bulletins not read before are downloaded.
Forecast-only bulletins carry no measured table and add nothing. Bulletins from 2025 use older layouts and are not read.

Run: py pipeline/fetch_institute.py
"""
import html
import io
import json
import re
import sys
import unicodedata
import urllib.error
import urllib.request

import pdfplumber

from fetch_salinity_vietnam import RAW, urlopen_retry

OUT = RAW / "institute_water.json"
INDEX = "https://marinemekong.com/forecast-bulletins"
SYSTEMS = {"Quản Lộ": "QL", "Cái Lớn": "CL", "Tứ Giác Long Xuyên": "LX"}


def parse_index(page):
    """[(bulletin id, system)] for the delta systems' bulletins, oldest first."""
    rows = re.findall(r'forecast-title">([^<]+)<.*?forecast-bulletins/(\d+)/download', page, re.S)
    found = {int(i): s for title, i in rows for name, s in SYSTEMS.items() if name in unicodedata.normalize("NFC", html.unescape(title))}
    return sorted(found.items())


def parse_measured(text):
    """{from, to, ppt: {point: ‰}} from a bulletin's measured table, or None for a bulletin with no such table."""
    text = unicodedata.normalize("NFC", text)
    head = re.search("KẾT QUẢ PHÂN TÍCH CHẤT LƯỢNG", text)  # some PDFs split the "PHẦN 2" in front of it
    if not head:  # "KẾT QUẢ DỰ BÁO" is a forecast, never a reading
        return None
    table = text[head.end():].split("PHẦN 3")[0]
    days = re.search(r"Ngày lấy mẫu:?\s*(\d\d)/(\d\d)/(\d{4})\D{1,12}?(\d\d)/(\d\d)/(\d{4})", text)
    # columns: STT, point, pH, salinity
    ppt = {f"{s}{int(n):02d}": float(v.replace(",", ".")) for s, n, v in
           re.findall(r"^\s*\d+\s+(QL|CL|LX)\s?(\d+)\s+\d+(?:,\d+)?\s+(\d+(?:,\d+)?)\s", table, re.M)}
    if not days or not ppt or max(ppt.values()) > 40:
        raise ValueError("measured table in a layout this parser does not know")
    d = days.groups()
    return {"from": f"{d[2]}-{d[1]}-{d[0]}", "to": f"{d[5]}-{d[4]}-{d[3]}", "ppt": ppt}


def fetch(url):
    return urlopen_retry(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), 120).read()


def main():
    data = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"read": [], "rounds": []}
    listed = parse_index(fetch(INDEX).decode("utf-8"))
    if not listed:
        raise SystemExit("no delta bulletins on the index page: the page changed")
    rounds = {(r["system"], r["from"]): r for r in data["rounds"]}
    failed = []
    for i, system in listed:
        if i in data["read"]:
            continue
        try:
            with pdfplumber.open(io.BytesIO(fetch(f"{INDEX}/{i}/download"))) as pdf:
                got = parse_measured("\n".join(p.extract_text() or "" for p in pdf.pages))
        except urllib.error.HTTPError as e:
            if e.code != 404:
                failed.append(f"{i}: {e}")
                continue
            got = None  # listed but never uploaded
        except Exception as e:  # kept unread, so the next run tries it again
            failed.append(f"{i}: {e}")
            continue
        data["read"].append(i)
        if got:
            rounds[(system, got["from"])] = {"system": system, "bulletin": i, **got}
    data["read"].sort()
    data["rounds"] = [rounds[k] for k in sorted(rounds)]
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(data['rounds'])} sampling rounds on file")
    if failed:
        raise SystemExit("not read: " + "; ".join(failed))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    main()
