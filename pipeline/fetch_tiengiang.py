"""Read the Tiền Giang irrigation company's daily salinity report (thuyloitiengiang.vn) -> data/raw/tiengiang_water.json.
build.py shows the canal points placed in salt_stations.json; the rest is kept as a record. The home page links only the last few reports, so only those can be read:
a day is kept once read, and days missed for longer than that are lost. The site has no HTTPS and states no reuse licence.

Run: py pipeline/fetch_tiengiang.py
"""
import json
import re
import sys
import unicodedata
import urllib.request
from html.parser import HTMLParser

from fetch_salinity_vietnam import RAW, urlopen_retry

OUT = RAW / "tiengiang_water.json"
SITE = "http://thuyloitiengiang.vn/web/thuyloitiengiang/"
LINK = re.compile(r'href="[^"]*chi-tiet(?:-tin-tuc)?\?id=(\d+)"[^>]*>(?:\s|<[^>]+>)*Báo cáo tình hình mặn[^<]*?ngày (\d{1,2})/(\d{1,2})/(\d{4})')


def parse_index(page):
    """{report day (ISO): article id} of the daily reports a page links."""
    return {f"{y}-{int(m):02d}-{int(d):02d}": i for i, d, m, y in LINK.findall(unicodedata.normalize("NFC", page))}


class Rows(HTMLParser):
    """Every table row of a page as a list of its cells' text."""
    def __init__(self):
        super().__init__()
        self.rows, self.cell = [], None

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.rows.append([])
        elif tag in ("td", "th") and self.rows:
            self.cell = []

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None:
            self.rows[-1].append(" ".join(unicodedata.normalize("NFC", "".join(self.cell)).split()))
            self.cell = None

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)


def ppt(cell):
    """'16,90(14h45)' -> 16.9; None for an empty cell or a dash."""
    m = re.match(r"\s*(\d+(?:,\d+)?)", cell)
    if not m:
        return None
    v = float(m[1].replace(",", "."))
    if v > 40:
        raise ValueError(f"salinity {v} g/l: not a reading")
    return v


def parse_report(page):
    """(report day, {river: {point: [highest, at 7h]}, canal: {point: [at the sluice, 200 m from it]}}) in g/l.
    A report runs from 7h the day before to 7h on its day. Its river table prints four half-day maxima; the first two repeat
    the day before, so "highest" is the larger of the last two."""
    p = Rows()
    p.feed(page)
    day = re.search(r"đến 7h00 ngày (\d{1,2})/(\d{1,2})/(\d{4})", " ".join(c for r in p.rows for c in r))
    river, canal, section = {}, {}, None
    for r in p.rows:
        head = " ".join(r)
        if "Độ mặn cao nhất (g/l)" in head:
            section = "river"
        elif "Độ mặn (g/l)" in head:
            section = "canal"
        elif "MỰC NƯỚC" in head:
            section = None
        elif section == "river" and len(r) == 8:
            high = [v for v in (ppt(r[3]), ppt(r[4])) if v is not None]
            if high:
                river[r[0]] = [max(high), ppt(r[7])]
        elif section == "canal" and len(r) == 7 and r[0].startswith("- "):
            v = [ppt(r[4]), ppt(r[5])]
            if v != [None, None]:
                canal[r[0][2:]] = v
    if not day or not river:
        raise ValueError("report in a layout this parser does not know")
    d, m, y = day.groups()
    return f"{y}-{int(m):02d}-{int(d):02d}", {"river": river, "canal": canal}


def fetch(url):
    return urlopen_retry(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), 120).read().decode("utf-8")


def main():
    days = json.loads(OUT.read_text(encoding="utf-8"))["days"] if OUT.exists() else {}
    listed = parse_index(fetch(SITE))
    if not listed:
        raise SystemExit("no daily reports linked on the home page: the page changed")
    failed = []
    for day, i in sorted(listed.items()):
        if day in days:
            continue
        url = f"{SITE}chi-tiet-tin-tuc?id={i}"
        try:
            got, tables = parse_report(fetch(url))
            if got != day:
                raise ValueError(f"the report inside is for {got}")
            days[day] = {"url": url, **tables}
        except (OSError, ValueError) as e:
            failed.append(f"{day}: {e}")
    OUT.write_text(json.dumps({"_readme": "Written by pipeline/fetch_tiengiang.py. Salinity in g/l: river [highest of the day, at 7h], canal [at the sluice, 200 m from it].",
                               "days": dict(sorted(days.items()))}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(days), "days on file")
    if failed:
        sys.exit("not read: " + "; ".join(failed))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
