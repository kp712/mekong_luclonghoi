"""Read the measured salinity in the weekly water-quality bulletins of Viện Quy hoạch Thủy lợi miền Nam (siwrp.org.vn) for the
Ô Môn - Xà No irrigation system -> data/raw/siwrp_water.json. Only monitoring ("gsdb") bulletins from 2026 on that were not read
before are downloaded; forecast-only ones carry no measured table.

Run: py pipeline/fetch_siwrp.py
"""
import io
import json
import re
import sys
import unicodedata
import urllib.request

import pdfplumber

from fetch_salinity_vietnam import RAW, urlopen_retry

OUT = RAW / "siwrp_water.json"
INDEX = "https://siwrp.org.vn/news/khu-vuc-dbscl_435.html"


def parse_index(page):
    """Addresses of the Ô Môn - Xà No monitoring bulletins from 2026 on."""
    found = re.findall(r'(https://siwrp\.org\.vn/admin/upload/\d+-BT_OMXN_tuan_\d+_(\d{4})_gsdb[^"\s]*\.pdf)', page)
    return sorted({url for url, year in found if year >= "2026"})


def parse_measured(text, tables):
    """{from, to, ppt: {point: ‰}} from a bulletin's text and tables (rows of cells), printed in g/L."""
    day = re.search(r"Đợt đo ngày\s*(\d+)/(\d+)/(\d{4})", unicodedata.normalize("NFC", text))
    ppt = {}
    for table in tables:
        head = [[unicodedata.normalize("NFC", c or "") for c in row] for row in table[:9]]
        col = next((j for row in head for j, c in enumerate(row) if "mặn" in c), None)
        if col is None or not any("g/L" in c for row in head for c in row):  # the forecast tables carry no salinity
            continue
        for row in table:
            point = len(row) > col and re.match(r"OX\s?(\d+)", row[1] or "")
            if point:  # read by the header's column, so a blank cell raises here and never lets a neighbour stand in
                ppt[f"OX{int(point[1]):02d}"] = float((row[col] or "").replace(",", "."))
    if not day or not ppt or max(ppt.values()) > 40:
        raise ValueError("measured table in a layout this parser does not know")
    iso = f"{day[3]}-{int(day[2]):02d}-{int(day[1]):02d}"
    return {"from": iso, "to": iso, "ppt": ppt}


def fetch(url):
    return urlopen_retry(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), 120).read()


def main():
    data = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"rounds": []}
    listed = parse_index(fetch(INDEX).decode("utf-8-sig"))
    if not listed:
        raise SystemExit("no monitoring bulletins on the index page: the page changed")
    rounds = {r["url"]: r for r in data["rounds"]}
    failed = []
    for url in listed:
        if url in rounds:
            continue
        try:
            with pdfplumber.open(io.BytesIO(fetch(url))) as pdf:
                got = parse_measured("\n".join(p.extract_text() or "" for p in pdf.pages), [t for p in pdf.pages for t in p.extract_tables()])
        except Exception as e:  # kept unread, so the next run tries it again
            failed.append(f"{url}: {e}")
            continue
        rounds[url] = {"by": "siwrp", "url": url, **got}
    data["rounds"] = sorted(rounds.values(), key=lambda r: (r["to"], r["url"]))
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(data['rounds'])} sampling rounds on file")
    if failed:
        raise SystemExit("not read: " + "; ".join(failed))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    main()
