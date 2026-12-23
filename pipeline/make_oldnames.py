"""Old names of the Delta communes -> docs/data/oldnames.json, so a search for a pre-July-2025 name finds the new commune.

Old communes, wards and townships: the six National Assembly Standing Committee resolutions of June 2025 that formed
each province's new communes (their full text on the government portal). Old district of each new commune, and old
province of each district: its outline against the 2023 OpenStreetMap boundaries as packaged by Kontur (ODbL).
Run: python pipeline/make_oldnames.py
"""
import gzip
import html
import json
import pathlib
import re
import sqlite3
import struct
import sys
import tempfile
import unicodedata
import urllib.request

from make_outlines import ROOT, inside, ring_pts
from sites import PROVINCES

OUT = ROOT / "docs" / "data" / "oldnames.json"
PORTAL = "https://xaydungchinhsach.chinhphu.vn/toan-van-nghi-quyet-so-"
# province -> (resolution page, how many new communes it forms)
RES = {
    "an_giang": ("1654-nq-ubtvqh15-sap-xep-cac-dvhc-cap-xa-cua-tinh-an-giang-nam-2025-119250616191813652.htm", 96),
    "ca_mau": ("1655-nq-ubtvqh15-sap-xep-cac-dvhc-cap-xa-cua-tinh-ca-mau-nam-2025-11925061619471695.htm", 63),
    "can_tho": ("1668-nq-ubtvqh15-sap-xep-cac-dvhc-cap-xa-cua-thanh-pho-can-tho-nam-2025-119250616191340674.htm", 95),
    "dong_thap": ("1663-nq-ubtvqh15-sap-xep-cac-dvhc-cap-xa-cua-tinh-dong-thap-nam-2025-119250616203652359.htm", 102),
    "vinh_long": ("1687-nq-ubtvqh15-sap-xep-cac-dvhc-cap-xa-cua-tinh-vinh-long-nam-2025-11925061621323394.htm", 120),
    "tay_ninh": ("1682-nq-ubtvqh15-sap-xep-cac-dvhc-cap-xa-cua-tinh-tay-ninh-nam-2025-119250616210257367.htm", 96),
}
OFFSHORE = {"Thổ Châu": ["Thành phố Phú Quốc"]}  # far islands the 2023 district outlines leave out
KONTUR = "https://geodata-eu-central-1-kontur-public.s3.amazonaws.com/kontur_datasets/kontur_boundaries_VN_20230628.gpkg.gz"
SRC = {"title": "Old commune names: National Assembly Standing Committee resolutions of June 2025; old districts: "
                "© OpenStreetMap contributors (ODbL), 2023 boundaries packaged by Kontur",
       "url": "https://xaydungchinhsach.chinhphu.vn/toan-van-34-nghi-quyet-cua-ubtvqh-ve-sap-xep-cac-don-vi-hanh-chinh-cap-xa-119250616215143373.htm"}


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=300) as r:
        data = r.read()
    return gzip.decompress(data) if data[:2] == b"\x1f\x8b" else data


def page_text(page):
    t = re.sub(r"(?s)<(script|style).*?</\1>", "", page)
    t = re.sub(r"</p>|<br[^>]*>", "\n", t)
    t = html.unescape(re.sub(r"<[^>]+>", "", t))
    return re.sub(r"[ \t\xa0]+", " ", t)


def parse(text):
    """The numbered clauses "Sắp xếp … của <old units> thành xã mới có tên gọi là xã <name>." -> [(name, [old])]."""
    out = []
    for line in unicodedata.normalize("NFC", text).split("\n"):
        # the portal's own missing spaces and doubled words
        line = re.sub(r"(thành|các|của)(?=(xã|phường|đặc khu|thị trấn))", r"\1 ", line.strip())
        line = line.replace("xã xã ", "xã ").replace("vàcác", "và các")
        line = re.sub(r"(xã|phường|trấn)(?=[A-ZĐ])", r"\1 ", line)
        line = re.sub(r"(?<=\w)(thành (xã|phường|đặc khu)\b)", r" \1", line)
        line = re.sub(r"(?<=\w)và (?=[A-ZĐ]|xã |phường |thị trấn |các )", " và ", line)
        m = re.match(r"\d+\.\s*Sắp xếp (.*?) thành (?:xã|phường|đặc khu) "
                     r"(?:(?:mới )?có tên gọi là (?:xã|phường|đặc khu) )?(.+?)\s*\.?\s*$", line)
        if not m:
            continue
        src = re.sub(r"\([^)]*\)", "", m[1])  # "(huyện X)": the district comes from the outlines
        src = re.sub(r"sau khi (sắp xếp|điều chỉnh).*?Điều này", "", src)
        src = re.sub(r"(toàn bộ|một phần|phần còn lại)( của)?|diện tích tự nhiên|quy mô dân( số)?( của)?|^\s*của\b", " ", src)
        old, kind = [], None
        for item in re.split(r",| và |;", src):
            item = re.sub(r"^(của|và) ", "", re.sub(r"\s+", " ", item).strip())
            if not item:
                continue
            k = re.match(r"(?i)(?:các )?(thị trấn|xã|phường|huyện)\b\s*(.*)", item)
            if k:
                kind, name = k[1].lower(), k[2]
            else:
                name = item  # "các xã A, B và C": B and C are xã too
            assert kind and name and len(name.split()) <= 5 and (name[0].isupper() or name[0].isdigit()), (line, item)
            old.append(f"{kind[0].upper()}{kind[1:]} {name}")
        out.append((m[2], old))
    return out


def key(name):
    """A name with each syllable's tone mark moved to its end: the sources write both "Hoà" and "Hòa"."""
    words = unicodedata.normalize("NFD", name.casefold()).split()
    tones = "\u0300\u0301\u0303\u0309\u0323"
    return " ".join("".join(c for c in w if c not in tones) + "".join(c for c in w if c in tones) for w in words)


def wkb_rings(blob):
    """The rings of a GeoPackage (multi)polygon, as [(lon, lat)] lists."""
    env = (blob[3] >> 1) & 7
    pos = 8 + (0, 32, 48, 48, 64)[env]
    rings = []

    def geom():
        nonlocal pos
        e = "<" if blob[pos] == 1 else ">"
        kind, n = struct.unpack_from(e + "II", blob, pos + 1)
        pos += 9
        if kind == 6:
            for _ in range(n):
                geom()
            return
        assert kind == 3, kind
        for _ in range(n):
            k = struct.unpack_from(e + "I", blob, pos)[0]
            xy = struct.unpack_from(f"{e}{2 * k}d", blob, pos + 4)
            pos += 4 + 16 * k
            rings.append(list(zip(xy[::2], xy[1::2])))

    geom()
    return rings


def boxed(rings):
    xs, ys = zip(*(p for r in rings for p in r))
    return (min(xs), min(ys), max(xs), max(ys)), rings


def holds(area, x, y):
    (w, s, e, n), rings = area
    return w <= x <= e and s <= y <= n and inside(x, y, rings)


def samples(area, k=14):
    """Points spread over the inside of an area."""
    (w, s, e, n), _ = area
    pts = [(w + (e - w) * (i + .5) / k, s + (n - s) * (j + .5) / k) for i in range(k) for j in range(k)]
    return [p for p in pts if holds(area, *p)]


def districts(path):
    """{district name: (area, former province id)} for the districts of the former provinces the app covers."""
    db = sqlite3.connect(path)
    rows = lambda level: db.execute("select name, geom from boundaries where admin_level = ?", (level,))
    former = {f["name"]["vi"]: f["id"] for p in PROVINCES for f in p["former"]}
    provinces = {former[n]: boxed(wkb_rings(g)) for name, g in rows(4)
                 for n in [re.sub(r"^(Tỉnh|Thành phố) ", "", name or "")] if n in former}
    assert len(provinces) == len(former), sorted(set(former.values()) - set(provinces))
    out = {}
    for name, g in rows(7):
        area = boxed(wkb_rings(g))
        pts = samples(area)
        for pid, prov in provinces.items():
            if pts and sum(holds(prov, *p) for p in pts) > len(pts) / 2:
                key = name if name not in out else f"{name} ({pid})"
                out[key] = (area, pid)
    db.close()
    return out


def main():
    data = json.loads((ROOT / "docs" / "data" / "communes.json").read_text(encoding="utf-8"))
    ids = {(c["province"], key(c["name"])): i for i, c in data["communes"].items()}
    assert len(ids) == len(data["communes"])
    out = {i: {} for i in data["communes"]}
    for pid, (page, expected) in RES.items():
        entries = parse(page_text(fetch(PORTAL + page).decode("utf-8")))
        assert len(entries) == expected, (pid, len(entries), expected)
        for name, old in entries:
            i = ids.get((pid, key(name)))
            if i:
                out[i]["old"] = old
            else:
                assert pid == "tay_ninh", (pid, name)  # old Tây Ninh's communes are not in the Delta
    with tempfile.TemporaryDirectory() as tmp:
        path = pathlib.Path(tmp) / "k.gpkg"
        path.write_bytes(fetch(KONTUR))
        dist = districts(path)
    for i, c in data["communes"].items():
        area = boxed([ring_pts(data["arcs"], r) for r in c["rings"]])
        pts = samples(area) or [(c["lon"], c["lat"])]
        share = {n: sum(holds(a, *p) for p in pts) / len(pts) for n, (a, _) in dist.items()}
        best = sorted((n for n in share if share[n] > 0), key=lambda n: -share[n])
        out[i]["in"] = [n for n in best if share[n] >= .2] or best[:1] or OFFSHORE[c["name"]]
    used = sorted({n for c in out.values() for n in c["in"]})
    text = json.dumps({"src": SRC, "districts": {n: dist[n][1] for n in used}, "communes": out}, ensure_ascii=False,
                      separators=(",", ":"))
    OUT.write_text(text, encoding="utf-8")
    print(len(out), "communes,", sum("old" in c for c in out.values()), "with old names,", len(used), "districts,",
          sum(not c["in"] for c in out.values()), "without a district,", len(gzip.compress(text.encode())) // 1024, "KB gzip")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
