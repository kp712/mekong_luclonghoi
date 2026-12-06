"""Cà Mau shrimp-water notices (Chi cục Thủy sản Cà Mau), 2026 rounds 4, 8, 9, 11, 12 -> data/raw/salinity_camau_notices.json
and the stations' positions in data/raw/kttv_stations.json. Each round samples 23 sites on 3-4 days; the appendix table has
the salinity (‰) in column 6. Sites sharing a commune are merged to the highest reading (the bulletins' convention).
Run: python3 -I research/scripts/camau_notices.py (needs pdfplumber; storage-vnportal.vnpt.vn is reachable from the cloud)."""
import io, json, pathlib, re, urllib.request

import pdfplumber

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
B = "https://storage-vnportal.vnpt.vn/cmu-khdn/5342/Vanban/"
ROUNDS = {  # round: (file, first day, last day)
    4: ("tb-ccts-kq-qtmt-nuoi-tom-nuoc-lo.signed.signed", "2026-05-10", "2026-05-13"),
    8: ("tb-kq-qtmt-nuoi-tom-nuoc-lo-dot-8.2026.signed.signed", "2026-06-07", "2026-06-10"),
    9: ("tb-ccts-ket-qua-qtmt-nuoi-tom-nuoc-lo-dot-9.2026.signed.signed", "2026-06-14", "2026-06-17"),
    11: ("tb-ccts-ket-qua-qtmt-nuoi-tom-nuoc-lo-dot-11.2026.signed", "2026-07-12", "2026-07-14"),
    12: ("tb-ccts-ket-qua-qtmt-nuoi-tom-nuoc-lo-dot-12.2026.signed.signed", "2026-08-01", "2026-08-03"),
}
# row number (STT, the same in every round) -> place; place -> (lat, lon) = OpenStreetMap Nominatim centre of the commune or ward
PLACE = {1: "Hiệp Thành", 2: "Vĩnh Trạch", 3: "Vĩnh Hậu", 4: "Vĩnh Hậu", 5: "Long Điền", 6: "Long Điền", 7: "Hồng Dân",
         8: "Cửa biển Gành Hào", 9: "Sông Bạc Liêu", 10: "Hiệp Thành", 11: "Vĩnh Hậu", 12: "Vĩnh Hậu", 13: "Tân Tiến", 14: "Đầm Dơi",
         15: "Phú Tân", 16: "Phú Mỹ", 17: "Hưng Mỹ (nước nuôi tôm)", 18: "Lương Thế Trân", 19: "Cái Đôi Vàm", 20: "Tân Ân", 21: "Trần Phán",
         22: "Hưng Mỹ (nước nuôi tôm)", 23: "Tân Hưng"}
XY = {"Hiệp Thành": (9.2492, 105.7706), "Vĩnh Trạch": (9.2982, 105.7739), "Vĩnh Hậu": (9.2064, 105.6539), "Long Điền": (9.1574, 105.4522),
      "Hồng Dân": (9.5375, 105.4552), "Cửa biển Gành Hào": (9.0269, 105.4197), "Sông Bạc Liêu": (9.2855, 105.7239),
      "Tân Tiến": (8.9623, 105.2466), "Đầm Dơi": (8.9949, 105.1978), "Phú Tân": (8.9156, 104.8680), "Phú Mỹ": (8.9586, 104.9220),
      "Hưng Mỹ (nước nuôi tôm)": (9.0018, 104.9994), "Lương Thế Trân": (9.1051, 105.0902), "Cái Đôi Vàm": (8.8533, 104.8199),
      "Tân Ân": (8.7271, 105.0773), "Trần Phán": (9.0183, 105.1404), "Tân Hưng": (9.0099, 105.0790)}


def sal(c):
    return float(c.replace(",", ".").strip())


def main():
    notices, sites = {}, {}
    for n, (f, a, b) in ROUNDS.items():
        raw = urllib.request.urlopen(urllib.request.Request(B + f + ".pdf", headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
        rows = {}
        with pdfplumber.open(io.BytesIO(raw)) as p:
            for pg in p.pages:
                for tb in pg.extract_tables():
                    for r in tb:
                        r = [(c or "").replace("\n", " ").strip() for c in r]
                        if len(r) >= 15 and re.fullmatch(r"\d{1,2}", r[0]) and re.fullmatch(r"\d+(?:,\d+)?", r[6]):  # the appendix table, not the summary one
                            rows[int(r[0])] = sal(r[6])
        assert sorted(rows) == list(PLACE), (n, sorted(rows))
        rd, per = {}, {}
        for k, v in rows.items():
            per.setdefault(PLACE[k], []).append(v)
        notices[b] = {"urls": [B + f + ".pdf"], "period": [a, b], "round": n,
                      "readings": {pl: max(vs) for pl, vs in per.items()}, "sites": {str(k): v for k, v in rows.items()}}
    out = {"_readme": "Salinity (‰) at the 23 sampling sites of the Cà Mau Fisheries Sub-department's shrimp-water notices, 2026 rounds 4, 8, 9, 11 and 12 "
           "(10 May - 3 Aug; rounds 1-3, 5-7 and 10 were not found). One spot sample per site and round, taken over 3-4 days; sites in one commune "
           "are merged to the highest reading ('readings'), 'sites' keeps every site by row number. The 2025 notices (rounds 5, 15, 20-22) print "
           "ranges only: 7-25‰ at some sites and 0-6‰ at others on 31 Jul, 9 Oct and 13-28 Nov 2025, not typed. Typed by research/scripts/camau_notices.py.",
           "notices": notices}
    (ROOT / "data/raw/salinity_camau_notices.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    sp = ROOT / "data/raw/kttv_stations.json"
    doc = json.loads(sp.read_text(encoding="utf-8"))
    st = doc["stations"]
    for pl, (la, lo) in XY.items():
        if pl in st and st[pl].get("from") != "camau_notice":
            raise SystemExit(f"{pl} is already a station")
        st[pl] = {"lat": la, "lon": lo, "river": "", "approximate": True, "from": "camau_notice",
                  "source": {"title": f"Cà Mau Fisheries Sub-department shrimp-water notices, 2026; position is the centre of the commune or ward (OpenStreetMap Nominatim), error up to 10 km",
                             "url": B + ROUNDS[12][0] + ".pdf"}}
    sp.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
