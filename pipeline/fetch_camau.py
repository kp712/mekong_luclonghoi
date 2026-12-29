"""Read the salinity in the water-monitoring notices of Chi cục Thủy sản Cà Mau (khuyennongcamau.vn) -> data/raw/camau_water.json.
Each notice measures rivers and canals named by commune. Only notices not read before are downloaded. The list page shows only
some rounds, so the site's document numbers are walked too. The site states no reuse licence.

Run: py pipeline/fetch_camau.py
"""
import html
import io
import json
import re
import sys
import unicodedata
import urllib.request

import pdfplumber

from fetch_salinity_vietnam import RAW, urlopen_retry

OUT = RAW / "camau_water.json"
INDEX = "http://khuyennongcamau.vn/van-ban"
NOTICE = "quan trắc và cảnh báo môi trường nước"  # this series' title; the shrimp-area series words it differently
FIRST = 85535  # the document just before round 6 (October 2026), where the first walk starts
GAP = 30  # this many empty numbers in a row: the walk has reached the newest document


def parse_index(page):
    """Addresses of the water-monitoring notices from 2026 on."""
    found = re.findall(r'href="(?:http://khuyennongcamau\.vn)?(/van-ban/thong-bao-ket-qua-quan-trac-va-canh-bao-moi-truong-nuoc[^"]*'
                       r'-nam-(\d{4})-\d+)"', page)
    return sorted({"http://khuyennongcamau.vn" + path for path, year in found if year >= "2026"})


def number(url):
    """The site's number of a notice, the same in its long address and its short one."""
    return int(url.rsplit("-", 1)[1])


def unlisted(after, get):
    """The site numbers all its documents in one run and opens any by number: walk on from `after` until GAP numbers in a row are
    empty. Returns (this series' notices from 2026 on, the last number that had a document)."""
    found, n, last = [], after, after
    while n - last < GAP and n - after < 1000:  # the second bound holds if the site stops naming its empty pages
        n += 1
        url = f"{INDEX}/x-{n}"
        t = re.search(r"<title>\s*([^<]*)", get(url).decode("utf-8-sig", "replace"))
        t = " ".join(unicodedata.normalize("NFC", html.unescape(t[1])).split()) if t else ""
        if not t:  # an error page served as a success: stop, so the walk does not pass a number it has not read
            raise OSError(f"no title at {url}")
        if t.startswith("Văn bản -"):  # no such document
            continue
        last = n
        year = re.search(r"năm (\d{4})", t)
        if NOTICE in t and year and year[1] >= "2026":
            found.append(url)
    return found, last


def commune_ids():
    """{casefolded name: id} of Cà Mau's communes on the map."""
    communes = json.loads((RAW.parent.parent / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))["communes"]
    return {unicodedata.normalize("NFC", c["name"]).casefold(): i for i, c in communes.items() if c["province"] == "ca_mau"}


def commune(label, ids):
    """(id or None when the map has no such name, is a ward) of a notice's "Xã Name" or "Phường Name – second point"."""
    kind, name = re.match(r"(Xã|Phường)?\s*(.*)", label, re.I).groups()
    return ids.get(name.split(" – ")[0].strip().casefold()), (kind or "").casefold() == "phường"


def listed_points(text):
    """[(river, "Xã Name")] of the sampling places a notice's text lists, in its table's order; [] when it lists none."""
    m = re.search(r"Vị trí quan trắc bao gồm:(.*?)\.\s+2\.", " ".join(unicodedata.normalize("NFC", text).split()))
    found = [re.match(r"\s*(.*?)\s*–\s*((?:xã|phường)\s.*)", part, re.I) for part in m[1].split(",")] if m else []
    return [(f[1], f[2][0].upper() + f[2][1:]) for f in found] if all(found) else []


def parse_measured(text, tables):
    """{from, to, ppt: {"river|Xã name": ‰}} from a notice's text and tables; a point listed twice keeps its higher value."""
    join = r"\s*(?:và|,|-|–)\s*(?:ngày\s+)?"  # "29 và 30/11/2026" or, across months, "30/11 và 01/12/2026"
    day = re.search(rf"ngày\s+(?:lấy\s+mẫu\s+)?(\d{{1,2}})(?:/(\d{{1,2}})(?:/\d{{4}})?(?={join}))?(?:{join}(\d{{1,2}}))?/(\d{{1,2}})/(\d{{4}})",
                    unicodedata.normalize("NFC", text))
    listed, numbers = listed_points(text), set()
    ppt, salt, place, width, ends = {}, None, None, 0, []
    for table in tables:
        head = [unicodedata.normalize("NFC", " ".join((c or "").split())) for c in (table[0] if table else [])]
        rows = table
        if not head or len(head) != width or not head[0].isdigit():  # else the last measured table goes on, its header not repeated
            salt = next((j for j, c in enumerate(head) if "mặn" in c), None)
            place = next((j for j, c in enumerate(head) if c.startswith("Xã")), None)
            width, rows = 0, table[1:]
            if salt is None or (place is None and not listed):  # the advice tables carry no salinity
                continue
            width = len(head)
            # a page of merged cells: a heading spans several columns, up to the next heading
            ends = [next((k for k in range(j + 1, width) if head[k]), width) for j in range(width)]
        for row in rows:
            if len(row) > salt and (row[0] or "").strip().isdigit():
                # a value, or the pieces of a split name, sits anywhere under its heading; a blank raises
                no, name, value, commune_ = (" ".join("".join(c or "" for c in row[j:ends[j]]).split()) if j is not None else ""
                                             for j in (0, 1, salt, place))
                if place is None:  # no commune column: the text's list has it, at the same number and with the same river
                    point, commune_ = listed[int(no) - 1] if 0 < int(no) <= len(listed) else ("", "")
                    name = unicodedata.normalize("NFC", name)  # some accents come typed apart
                    said = re.search(r"\s*\((?:xã|phường) ([^)]*)\)", name, re.I)  # "Sông Cửa Lớn (xã Năm Căn)"
                    name = name.replace(said[0], "") if said else name
                    if name.casefold() != point.casefold() or (said and said[1].casefold() != commune_.split(" ", 1)[1].casefold()):
                        raise ValueError(f"row {no} is not the place the text lists under that number")
                    numbers.add(int(no))
                if not name or not commune_:
                    raise ValueError(f"row {no} has no name or commune")
                key = unicodedata.normalize("NFC", f"{name}|{commune_}")
                ppt[key] = max(ppt.get(key, 0), float(value.replace(",", ".")))
    if numbers and len(numbers) != len(listed):
        raise ValueError("a place listed in the text has no row")
    if not day or int(day[5]) < 2026 or not ppt or max(ppt.values()) > 40:  # an older year is a decision the text cites
        raise ValueError("measured table in a layout this parser does not know")
    first, last, year = int(day[2] or day[4]), int(day[4]), int(day[5])
    return {"from": f"{year - (first > last)}-{first:02d}-{int(day[1]):02d}", "to": f"{year}-{last:02d}-{int(day[3] or day[1]):02d}", "ppt": ppt}


def fetch(url):
    return urlopen_retry(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), 120).read()


def main():
    data = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"rounds": []}
    listed = parse_index(fetch(INDEX).decode("utf-8-sig"))
    if not listed:
        raise SystemExit("no monitoring notices on the list page: the page changed")
    rounds = {number(r["url"]): r for r in data["rounds"]}
    failed, walked = [], data.get("walked", FIRST)
    try:
        found, walked = unlisted(walked, fetch)
    except OSError as e:
        found, failed = [], [f"the notice numbers after {walked}: {e}"]
    unread = []  # tried again next run, without holding the walk back
    for n, url in sorted({number(u): u for u in [*data.get("unread", []), *found, *listed]}.items()):
        if n in rounds:
            continue
        try:
            doc = re.search(r'href="(https://storage-vnportal\.vnpt\.vn/[^"]+\.pdf)"', fetch(url).decode("utf-8-sig"))[1]
            with pdfplumber.open(io.BytesIO(fetch(doc))) as pdf:
                got = parse_measured("\n".join(p.extract_text() or "" for p in pdf.pages), [t for p in pdf.pages for t in p.extract_tables()])
        except Exception as e:  # kept unread, so the next run tries it again
            failed.append(f"{url}: {e}")
            unread.append(url)
            continue
        rounds[n] = {"by": "cm", "url": url, **got}
    data["walked"], data["unread"] = walked, unread
    data["rounds"] = sorted(rounds.values(), key=lambda r: (r["to"], r["url"]))
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(data['rounds'])} sampling rounds on file")
    ids = commune_ids()
    failed += [f"not on the map, so not shown: {n}" for n in sorted({k.split("|")[1] for r in data["rounds"] for k in r["ppt"]}) if not commune(n, ids)[0]]
    if failed:
        raise SystemExit("not read: " + "; ".join(failed))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    main()
