# Salinity coverage of the whole map (research, 2026-12-05)

Question: what credible salinity data can colour all 6 provinces, in the order measured stations → reported 1‰/4‰ limits → a model for colour only, and how should monthly means sit next to maxima? Units: g/l and PSU are treated as ‰. Raw worker notes with URLs and short quotes: `data/salinity-coverage-south.md`, `-north.md`, `-models.md`, `-means.md`. Where a worker note disagrees with this one, this one wins (it was checked on Ken's PC).

## Verdict in six lines
1. **Almost no new open station series exists.** The one dense, official, measured network I found is Đài KTTV Nam Bộ's own max-salinity maps, but they are JPG pictures (31 Mar 2020 – 31 May 2024) and need hand transcription.
2. **Layer 2 is already in our bulletins.** Every KTTV 10-day bulletin prints "Chiều sâu ranh mặn 4‰" per river as a km range. We download these PDFs but throw the text away.
3. **Salt is not a rice issue in the upper delta.** Tây Ninh north, An Giang (Tứ giác Long Xuyên, Vàm Nao) and upper Đồng Tháp can be coloured "fresh, beyond the reported reach" with sources, no model.
4. **No model is good enough to recommend as a physical layer.** The only open whole-delta grid (Eslami et al.) is a future-scenario run. The safest model layer is along-channel interpolation of our own KTTV maxima, stopped at sluice gates.
5. **Means vs maxima:** no published mean/max ratio exists. Keep maxima as the safety trigger; add measured means only where a daily or 2-hourly record exists (GFZ Sơn Đốc, 1996–2016). Do not apply a fixed ratio.
6. **Biggest data gap stays the same:** Bạc Liêu, Hậu Giang and Cà Mau interior have no open series. Cà Mau's shrimp-water notices (2026, spot samples, 23 sites) are the only new measured values there.

## How access was tested
- **Cloud sandbox** (`curl`): the egress proxy returns 403 for kttv.gov.vn, nchmf.gov.vn, vawr.org.vn, dwrm.mae.gov.vn, zenodo.org, datapub.gfz.de, cantho.gov.vn, baclieu, camau, app.angiang.gov.vn, kttv-nb.org.vn. WebFetch can read stored copies of some of them (the research workers used it; those results are "per WebFetch", not a live test).
- **Ken's PC, built-in browser** (Claude desktop app, Windows; same-origin `fetch` from the page): **reachable:** angiang.gov.vn, app.angiang.gov.vn (a guessed file gave 404), cantho.gov.vn, hoinongdan.cantho.gov.vn, sonnmt.cantho.gov.vn, nchmf.gov.vn, kttv-nb.org.vn, zenodo.org. **Refused or failed to load:** soctrang.gov.vn, kttv.angiang.gov.vn. Cross-origin `fetch` is blocked by CORS, so each site needs its own page open.
- Claude in Chrome is also connected (one Windows browser); I did not need it.
- PDFs do not render in the built-in pane. I read them by fetching the bytes in the page and decoding them with a small in-page script (`DecompressionStream` plus the PDF's ToUnicode maps). Digits and Latin text come out clean; some Vietnamese letters show as "?".

## Layer 1: measured stations

| Source | Access test | Years | Form | Licence | What it adds |
|---|---|---|---|---|---|
| **Đài KTTV Nam Bộ "Hạn – Mặn" archive**, `kttv-nb.org.vn/index.php/thong-tin-kttv/han-man` | PC browser: 200. 163 posts, 31 Mar 2020 – 31 May 2024. Newest post is May 2024. Contents are JPG images (`/images/_Han-Man/<yyyy>/<mm>/<dd>/…jpg`) | 2020–2024 dry seasons | Weekly and monthly **maps of max salinity at measuring points**, a number printed at each point. Screenshot of 20–25 Mar 2024: about 87 points in the legend, about 32 with no data (read from a screenshot, not counted point by point). Feb 2024 monthly map covers the whole of Nam Bộ: Sóc Trăng, Cà Mau, Bạc Liêu, Vĩnh Châu, Kiên Giang, Vàm Cỏ, Tiền, Hậu | not stated, official agency | The densest official station set found. Includes places the national bulletin lacks (Cầu Nổi, Gò Công area, Bạc Liêu, Cà Mau interior, Mỹ Thanh). Needs hand transcription of images (about 6 monthly maps per season). Coordinates absent. |
| KTTV national 10-day bulletin `dbqg_xman_<date>_1500.pdf` (kttv.gov.vn) | Already used (27–28 stations). Workers confirmed 2024-04-20, 2025-03-10, 2026-04-20 issues | 2024-03 → 2026-05 in our file (30 issues) | Smax per station per 10 days | not stated | Nothing new for stations. Missing from it: Cầu Nổi, Gò Công, Cái Bè, Tân Phú Đông, Mỹ Tho, Bạc Liêu, Hậu Giang, upper Đồng Tháp, north Tây Ninh. |
| Đài KTTV Nam Bộ regional bulletin `NABO_XMAN_<date>_1530.pdf` | PC browser: 200, 242 KB (10 May 2024 issue) | 2024 | Smax, 7 stations only (Tuyên Nhơn, Bến Trại, Vàm Kênh, Trà Kha, Đại Ngãi, Sông Đốc, Rạch Giá) | not stated | No new stations. Also prints 4‰ line distances. Path holds an article id, so dates cannot be guessed. |
| **Cà Mau brackish-shrimp water notices** (Chi cục Thủy sản Cà Mau, "Kết quả quan trắc chất lượng nước… đợt N năm 2026") | WebFetch only. PDFs on `storage-vnportal.vnpt.vn/cmu-khdn/5342/Vanban/…` (blocked from sandbox `curl`). No stable index found | 2026 (rounds 4, 8, 9, 11, 12 opened; rounds 1–3, 10 not found) | One integer ‰ per site per round, 23 sites, every 1–3 weeks, **spot samples, max or mean not stated** | not stated, official notice | Former Bạc Liêu (Sông Bạc Liêu, Cái Cùng, Chùa Phật, Gò Cát, Hộ Phòng, 9000, Trường Sơn) and Cà Mau east and south channels (Gành Hào mouth, Đầm Dơi, Cái Đôi, Thị Tường, Độ Cường, Tân Hưng). No coordinates. Only 2026 online. |
| Mendeley `fm996rrfyz` (Trà Vinh, Cầu Quan) and GFZ `10.5880/GFZ.4.4.2024.004` (Sơn Đốc) | Already in the app (`salinity_open_series.json`) | 1991/1996–2016 | Annual max; GFZ is 2-hourly dry-season readings | CC BY 4.0 | Nothing new (already used). GFZ 2-hourly data is the means source below. |
| Nhân Dân, 15 Feb 2026 (Tiền Giang irrigation company readings) | WebFetch | Feb 2026 | Single readings: Hòa Định 4.1, Xuân Hòa 2.54, Tân Mỹ Chánh 1.2, Bảo Định 0.68, Trung An 0.45 g/l | news, flagged backup only | Gò Công/Tiền Giang canals, one date. |
| Phong et al. 2023 (LJMU, CC BY 4.0) | WebFetch | 2016, 2020, 2022 | Season peaks at **Cầu Nổi** (lower Vàm Cỏ): 20.3, 21.6, 14.3 g/l; data on request | CC BY 4.0 (paper), data on request | A lower-Vàm Cỏ station the bulletin does not have. Three peaks only. |
| Bến Lức district article (nsti.vista.gov.vn) | WebFetch | 2020–2022 | Cầu Bến Lức peak 15.7 (Apr 2020), 6.9 (2021), 2.85 (2022) | licence not stated | Cross-check for KTTV Bến Lức only. |
| Viện Kỹ thuật Biển Quản Lộ–Phụng Hiệp bulletins (`marinemekong.com/forecast-bulletins/<n>/download`) | WebFetch | 2026 | 13 stations QL1–QL13, **forecast ranges only** in the 2 issues opened; sampling about every 14 days 2015–2022 per a 2023 paper, series not published | not stated | Inland Sóc Trăng/Cà Mau/Cần Thơ canals. Request-by-letter source. |
| An Giang `AGIA_MAN_<date>_1100.pdf` weekly salinity bulletin | Workers saw the 2025 pattern `app.angiang.gov.vn/sites/default/files/angiang/2025-05/AGIA_MAN_20250424_1100_0.pdf` in search. **PC browser: that URL and the 2025-06 variant gave 404** (names are irregular) | 2022, 2025 seen | 4–8 inland stations on the old Kiên Giang side, all 0.1–0.3‰. Salt only on the Cái Sắn canal toward Rạch Giá (1‰ line at Cầu Rạch Sỏi) | not stated | Confirms fresh interior. Kiên Giang still has no station with a season record. |
| An Giang `agiatvhn<date>1130.pdf` daily bulletin | PC browser: 200, 583 KB, 5 pages (26 Feb 2026) | 2026 | **Hydrology only** (water levels, tides, rain). Salinity appears as one sentence: "Độ mặn 4‰ xâm nhập sâu vào nội đồng" | not stated | **Nothing.** Settles the earlier open question: it holds no station salinity. |
| Đài KTTV TP. Cần Thơ bulletins (`hoinongdan.cantho.gov.vn/files/files/…`, `sonnmt.cantho.gov.vn/khi-tuong-thuy-van-va-bdkh`) | PC browser: both sites 200 | 2026 | Hoinongdan holds KTTV Cần Thơ tide and storm warnings. Sonnmt holds the monthly DWRM water-resource bulletin, 3-month climate and agro-met bulletins. **No salinity bulletin on either.** | not stated | Nothing for Sóc Trăng stations. The Cần Thơ XMAN bulletin is still not found. |
| Rynan Mekong IoT, MRC API, SIWRP 2015 (Zenodo 4771261), Tổng cục Môi trường network | restricted, key needed or station names only on maps | 2015–2025 | various | restricted | Contact-by-letter sources, nothing to fetch. |

**Province share (5 Dec 2026, `python3 pipeline/coverage.py`; 0.02° cells inside each province).** Station = within 25 km of a KTTV station. Fresh = beyond 1.1 × the longest 4‰ reach printed in the stored bulletins (125 km, 2024–2026) from every river mouth, less the mouth's slack. The Nam Bộ maps and the Cà Mau notices carry no coordinates, so their share is still not computed (each needs an approximate station table first, as `kttv_stations.json` has for the KTTV stations).

| Province | Station before | Station after the Nam Bộ maps | Fresh | Gap now |
|---|---|---|---|---|
| Tây Ninh | 35% | 36% | 18% | 46% |
| Đồng Tháp | 31% | 35% | 0% | 65% |
| An Giang | 30% | 35% | 0% | 65% |
| Vĩnh Long | 76% | 86% | 0% | 14% |
| Cần Thơ | 52% | 59% | 0% | 41% |
| Cà Mau | 34% | 78% | 0% | 22% |

The fresh bound helps only Tây Ninh (+18 points). Every other province keeps a gap of 14–65% that only more stations can fill.

### Result of the Nam Bộ maps and the Cà Mau notices (6 Dec 2026)
- **Cà Mau notices: stopped at the gate.** Searching the Cà Mau portal finds rounds of 2025 (round 5 sampled 31 Jul 2025, round 20 on 13 Nov 2025, rounds 21 and 22) and 2026 rounds 4, 8, 9, 11, 12, but none from January to April 2026. The two 2025 notices read give only ranges per group of sites (for example "13 sites 0–6‰, others 7–22‰") and no per-site value in their text, so they cannot be typed as station readings. No peak-season round exists, so nothing was built.
- **Nam Bộ maps: built for two seasons.** The 20–25 Mar 2024 map (4 images, an El Niño season) and the 18–28 Mar 2022 map (1 image, a typical season) were typed at 2× zoom into `data/raw/salinity_namb_maps.json`. 15 new in-area stations (7 Cà Mau/Bạc Liêu/Kiên Giang, 4 Sóc Trăng–Trà Vinh, 3 Tiền Giang/Bến Tre, 1 Long An); 11 of them have both years, 4 (Đường Đức, Đức Mỹ, Láng Thé, Kim Sơn) only 2024. 25 stations also in the national bulletins were typed as a check: every map value is at most the bulletin's 10-day maximum (equal for Gành Hào, An Ninh, Sóc Trăng).
- **Left out, not guessed:** An Lạc Tây (1.2 on p1 and p4, 1.8 on p3), Sóc Cung (two values), the "Định" point 6.9, a hidden "S…" point, Đồng Tâm (dot hidden), and Ho Chi Minh City points. Positions are not on the maps: they were fitted from the map's pixels on known stations (error 1–10 km), so all 16 are approximate.
- **Other dry seasons:** 2020 and 2021 posts are daily bulletins and tables, not this map; 2022 has weekly maps (21 Mar, 28 Mar, 6 Apr…); 2023 has no posts; 2024 has 20. More maps would add seasons per station (salt months need 2 seasons at 4‰).
- **Task 7 gate (estimate along rivers): not built.** Prototype: points every 10 km (radius 10 km) between neighbouring stations of the same river (4 points over 8 river groups) add 0.0 points to every province. Stations already sit about 30–50 km apart along each river, so their 25 km circles cover the corridors; the remaining gaps are broad interior areas (Đồng Tháp 65%, An Giang 65%, Tây Ninh 46%, Cần Thơ 38%) that no river interpolation reaches. A per-river reach would not help either: the Vàm Cỏ reach (125 km) covers Đồng Tháp by straight line, and cutting that needs river centrelines. What fills them is more stations (Vĩnh Long XMAN bulletins, KTTV or Cần Thơ data requests, more Nam Bộ map seasons), not a model.
- **More months typed (6 Dec 2026):** 2022 Feb 25–28, Apr 1–6, Apr 15–25, May 1–6 and 2024 Apr 4–10, Apr 17–23, May 2–15 were added (then, at Ken's request, 2022 Feb 10, Feb 18, Mar 21 and 2024 May 20, 27, 31; the 2024 26 Apr–2 May map is left out because it straddles two months and its end date would file April readings under May, and 23–26 Apr because it shows one sub-region; the 2022 18–21 Mar map reads Thới Bình 31.3 above the 18–28 Mar map's 29.2, so the source disagrees with itself; Cà Mau reads up to 39.6 on the 26 Apr–2 May map). Coverage did not change (the stations were already counted); only the months a map station shows grew. The 2–15 May 2024 map reads up to 1.2‰ above the overlapping bulletins (7 of 21 stations; digits checked at 2×), so the test tolerance is 1.5‰. Chủ Chi and Bạc Liêu are on the 2022 maps and the Mar 2024 map but not on the Apr–May 2024 maps.
- **Use (after the fresh review, 6 Dec 2026):** a map covers a window of 4–14 days, so a map station is a window reading, not a season record. It colours the map only in the months a map covers (left blank in other months, never 0‰ or a model profile: `window` flag, `docs/app/vn.js`), a key line says so, and it never serves a province point's estimate (`salinity.nearest_station`), so no place's level, salt months or score changed. Ngã Năm was dropped because it is the Sóc Trăng table's own station `nga_nam` (peaks 5.1‰ in 2022, 8.6‰ in 2024, above its March windows). The coverage table above counts these stations, so for Cà Mau (34% → 78%), Cần Thơ, Vĩnh Long, Đồng Tháp and An Giang the gain is for the March map only.

## Layer 2: reported fresh limits

- **Where it already is.** Every KTTV national 10-day bulletin ends with "Chiều sâu ranh mặn 4‰ tại các cửa sông chính", one km range per river. 31 May 2026 issue: Vàm Cỏ Đông/Tây 30–40 km, Cửa Tiểu/Cửa Đại 15–20, Cổ Chiên 12–17, Hàm Luông 22–25, Hậu 20–27, Cái Lớn 25–30 (verbatim in `pipeline/fixtures/kttv_forecast_20260531.json`). The current fetcher keeps the station tables and forecast but not this text. History in our file: 30 issues from 2024-03-20. The Nam Bộ regional bulletin prints the same lines (10 May 2024: Tiền 45–50 km, Hậu 40–45 km).
- **1‰ lines** appear only occasionally (SIWRR weekly, March 2022: Tiền 52–54 km; SIWRR bulletins are forecast-heavy, irregular filenames, 2022–Feb 2024 seen, no licence stated).
- **DWRM monthly report** (dwrm.mae.gov.vn, mirrored monthly on sonnmt.cantho.gov.vn): per river 4‰ reach by month plus a map image. 2026 reports: 15–17 Jan 36–40 km at the Mekong mouths; February and March peaks (see `research_notes/…/salinity.md`).
- **Upper delta is fresh by distance.** Reported 4‰ reaches: 40–60 km in a normal dry season, about 93 km in 2016 and about 110 km in 2019–20 (worker note, `-models.md`; check before printing). Châu Đốc and Tân Châu are far beyond that. Tây Ninh north: in 2024, the El Niño year, Xuân Khánh read 4.5 and Tuyên Nhơn 3.9 g/l; in 2026 they read 0.2 and 0.1.
- **Rule 2 can colour the interior with no model:** "Beyond the reported 1‰/4‰ reach in every year on record". Needs: one source per river for the longest reach on record, and a river-distance measure from the mouth for each polygon.
- **Limits.** Ranges are transcribed from text, per river, per 10 days. Vàm Cỏ Đông and Tây are one line; Cửa Tiểu and Cửa Đại are one. No 4‰ line is printed for Gành Hào, Mỹ Thanh or the Cà Mau rivers.

## Layer 3: model candidates

| Candidate | Cover, years, licence | Fit against our stations | Verdict |
|---|---|---|---|
| **Eslami et al. 2021**, Zenodo 4772967 | Whole delta, 2 km grid (UTM 48N), PSU. **CC BY 4.0, open** (checked in the Zenodo API on the PC). Files `SWI_Projections_P50/P90/P100.npy` (22.8 MB each) + `scenarios_list.xlsx` (11.8 KB). P100 is the dry-season maximum. **Future-scenario Delft3D-FM runs** (subsidence, bed erosion, sea level), not a hindcast. Python 2.7 pickles. | Sister paper (ESurf 9, 953) validated on 2016 at Đại Ngãi and Cầu Quan (both our stations), "reasonably well", no RMSE/R² found. | Best physical option, but **future scenarios only (2030–2050), no present-day run** (checked). Not usable for today's colour. Load pickles only in a throwaway sandbox. 2 km cells cannot resolve canals or sluices. |
| **Along-channel interpolation** of our KTTV station maxima, anchored by the reported 4‰ distances, stopped at sluice gates | Our own data, no licence risk | Testable: leave one station out, compare. Needs a river-centreline graph and one gradient per river estimated from our own station pairs | **Recommended.** Not a physical model, so label it "estimate from nearby stations" on the map. Cannot reach inland canals. |
| DWRM 4 g/l map / KTTV bulletin Hình 3–4 maps | PDF images only, licence not stated | none stated | Constraint, not a grid. |
| SIWRR/SIWRP MIKE 11 / VRSAP maps | Figures in papers and bulletins | one Cà Mau paper reports R² 0.958 Mỹ Thanh, 0.868 Gành Hào, 0.632 Sông Đốc, 0.940 Xẻo Rô; no RMSE | Not data. |
| MRC / DHI MIKE+ platform (CTCN project) | planned Jan 2026 – Jan 2027, public access not stated | n/a | Watch. |
| Copernicus GLORYS12V1, SMAP/SMOS, Sentinel-2/Landsat salinity retrieval | ocean at 8 km; satellite SSS coarse; Sentinel-2 Pearl River R² 0.92 on one date but weak at 0–5 PSU, no Mekong product | no overlap with our stations | **Reject.** |
| Soil products (Zenodo 15653696, Hassani, FAO GLOSIS) | soil, already rejected | see `soil-salinity-maps.md` | **Reject.** ESSD 13, 3297 is groundwater TDS, not river water. |

**Eslami check, done 2026-12-05 (Ken chose "check the grid first").** `scenarios_list.xlsx` (read on the PC) lists only future runs: RCP 4.5 and 8.5 for 2030, 2040 and 2050, plus subsidence, riverbed incision, drought (2040), sluice-removal, deeper Hậu channel, water-demand, tidal amplification and extreme sea-level-rise sensitivity runs. There is **no present-day or hindcast run**, so the grid cannot colour today's map. **Decision: use along-channel interpolation as the model layer.** The Eslami grid stays a possible "future scenario" layer only. Its 2040 no-sluice run could be used later to show where sluices hold salt back; not scoped.

No Deltares, IHE, Wageningen or CTU open delta-salinity grid was found. No source gives a km-per-‰ gradient; measure it from our own station pairs. Do not interpolate across sluice gates (Cần Chong: 13.5 g/l outside, 2.5 behind the gate, 12.7 km apart). Trà Kha and Hưng Mỹ are called unreliable (canal-mouth or bank sites) in the worker notes.

## Means vs maxima

- **No published mean/max ratio** for the Mekong Delta. Two "mean vs max" tables found (Khanh 2025 Table 4, Nguyễn Văn Hồng 2023 Table 4) are means of yearly maxima, not mean salinity. Nguyen et al. 2014 (Ambio, Table 1) gives average/max about 0.75 (0.60–0.86, 17 pairs) for 3–4 day windows in 2005 only. A whole-season hourly record at Trần Đề gives about 0.28. A fixed multiplier would be wrong.
- **Official bulletins publish maxima only** (KTTV 10-day Smax, VAWR weekly max). Circular 39/2016 says means exist in station records; they are not public.
- **Crop science uses exposure over time:** FAO 29 rice threshold 3.0 dS/m ECe (2.0 dS/m irrigation water); Grattan et al. 2002: 1.9 dS/m on a seasonal time-weighted average; sensitive windows are seedling and about 20 days from 3-leaf to panicle initiation. Vietnamese extension advice is an instantaneous low-tide test (pump below 1–2‰). The 4‰ cut-off is an agency convention.

| Rule | Needs | Verdict |
|---|---|---|
| **A.** Keep max as the safety trigger. Relabel the season average as "typical highest reading", never "average salinity". | nothing new | **Do now.** |
| **B.** Measured monthly mean, max and days above 1, 2, 4‰ from the GFZ Sơn Đốc 2-hourly record (CC BY, 1996–2016, runs of days, gaps) | `fetch_salinity_open.py` already downloads it but keeps only yearly maxima; datapub.gfz.de is blocked in the cloud, so run it where reachable (GitHub Actions or Ken's PC) | **Do as a pilot.** One station, ends 2016, so mean-vs-max only for Hàm Luông. |
| **C.** Apply a 0.75 (or any) ratio as an estimate | nothing | **Reject.** Modelled number that reads like a reading; breaks the house rule. |
| **D.** Days above threshold from hourly KTTV series | data request to KTTV or the Cần Thơ station | Outreach; not scoped. |

### Pilot result: GFZ Sơn Đốc, 6 Dec 2026 (rule B)
Run in Ken's PC Chrome (same-origin `fetch` from `datapub.gfz.de`; the built-in pane refused the host, the cloud proxy blocks it), same logic as `fetch_salinity_open.monthly_stats` (Oct–Jun, 1999–2016, 18 seasons, 16,788 readings, 2-hourly; Jul–Sep dropped).
- **The record is campaign sampling, not continuous.** A month has 8–16 sampled days (mean 12.6), each with 12 readings. A "mean" and "days at or above 4‰" are over the sampled days only.
- **Peak month (month of each season's maximum, 18 seasons):** 2 in 3, 3 in 8, 4 in 7. Its monthly mean over its monthly max: median 0.49, quartiles 0.41–0.54, range 0.25–0.63. The mean-of-readings is about half of the highest reading, well below the 0.75 of Nguyen et al. 2014 (3–4 day windows, a different measure).
- **By month, mean ÷ max (median, min–max):** Feb 0.35 (0.13–0.53), Mar 0.48 (0.25–0.66), Apr 0.55 (0.31–0.68), May 0.48 (0.30–0.63), Jun 0.29 (0.07–0.75). The median share of sampled days at or above 4‰ is 1.0 in Mar, Apr and May, 0.58 in Feb and 0.15 in Jun.
- **Verdict:** the ratio varies about 2.5× across seasons at one station, so rule C stays rejected. The monthly mean is a different quantity from the maximum, not a scaled copy of it. Nothing shows in the app until Ken decides how to word it (see the plan, Task 4).
- **Not stored:** the per-month stats were computed in the browser and are not in `data/raw/salinity_open_series.json` (`monthly_stats` is empty there). The cloud cannot run the fetcher; run `python3 pipeline/fetch_salinity_open.py` from a machine that reaches `datapub.gfz.de` and `data.mendeley.com` to write them. The Action does not run this fetcher.

Wording fix for `SOURCES.md` line 179 (done 6 Dec 2026): the Sóc Trăng table's "mean" is the mean of yearly maxima.

## Province verdict

| Province | Today (25 km) | What can fill the rest |
|---|---|---|
| Tây Ninh | 35% | Fresh beyond the Vàm Cỏ reach: Layer 2 (Xuân Khánh 0.2‰ in 2026, 4.5 in 2024). Lower former Long An is the real exposure (Cầu Nổi, Bến Lức). |
| Đồng Tháp | 31% | Former Tiền Giang: Gò Công/Cái Bè have no station; Nam Bộ maps + press readings. Upper Đồng Tháp is fresh by distance. |
| An Giang | 30% | Upper delta fresh by distance. Kiên Giang side: Cái Sắn canal 1‰ line only; Rạch Giá/Gò Quao/An Ninh stay as is (no estimate for Rạch Giá). |
| Vĩnh Long | 76% | Already good. Vĩnh Long XMAN bulletins would add about 20 stations but only 4 issues are online. |
| Cần Thơ | 52% | Former Sóc Trăng interior: no open series. Nam Bộ maps (Mỹ Thanh, Thạnh Phú) and Quản Lộ–Phụng Hiệp are the leads. |
| Cà Mau | 34% → 78% (March map only) | Filled by the Nam Bộ maps (6 Dec 2026). The shrimp-water notices have no peak-season round. |

## Blocked or unfound URLs

| URL | Expected to hold | State |
|---|---|---|
| `soctrang.gov.vn`, `sotnmt/sonnmt.soctrang.gov.vn` | monthly KTTV bulletins, Dù Tho/Thạnh Thới Thuận readings (Mar 2020 etc.) | refused in the PC browser too; 502 from the cloud |
| `kttv.angiang.gov.vn/thuy-van` | An Giang KTTV bulletins, possibly the AGIA_MAN index | refused in the PC browser |
| `app.angiang.gov.vn/sites/default/files/angiang/2025-0x/AGIA_MAN_<date>_1100[_0].pdf` | An Giang weekly salinity | host reachable, guessed names 404; the real names need the news page that links them |
| `storage-vnportal.vnpt.vn/cmu-khdn/5342/Vanban/…` + index page (`sonnmt.camau.gov.vn` "Tin vắn", `khuyennongcamau.vn`) | Cà Mau shrimp-water rounds, 23 sites | files blocked from the cloud; no stable index found, rounds 1–3 and 10 and anything after 12 missing |
| Đài KTTV TP. Cần Thơ XMAN bulletin (Sóc Trăng stations, with last-year column) | weekly Smax at Trần Đề, Đại Ngãi, Long Phú, Khánh Hòa, Dù Tho | not found on cantho.gov.vn, hoinongdan, sonnmt; ask the station |
| `thanhduc.vinhlong.gov.vn/Portals/1216/VILO_XMAN_<date>_1700.pdf` | Vĩnh Long weekly, about 20 stations | 4 issues found, no index; January–March 2026 issues unfound |
| `kttv-nb.org.vn/attachments/article/<id>/NABO_XMAN_<date>_1530.pdf` | regional 10-day bulletin | reachable, article id unguessable; only the 10 May 2024 issue seen |
| `marinemekong.com/forecast-bulletins/<n>/download` | Quản Lộ–Phụng Hiệp 13 stations | forecast only in the two issues opened |
| `vawr.org.vn/Upload/DUBAO-CANHBAO/…` | SIWRR weekly bulletins, 8 stations, forecasts | irregular filenames; 2022–Feb 2024 seen |
| `dwrm.mae.gov.vn/noidung/Lists/ListTinTuc/Attachments/<id>/…` | monthly 4‰ reach and maps | readable via WebFetch; blocked from `curl`; month-by-month ids |
| `datapub.gfz.de/download/10.5880.GFZ.4.4.2024.004-QWn/` | GFZ Sơn Đốc CSV | blocked from the cloud; the means pilot needs a reachable runner |
| `web.archive.org`, `bentre.gov.vn`, `travinh.gov.vn`, `baclieu.gov.vn` | old portals | unreachable from the cloud, not retried on the PC |
| Zenodo 4772967 `.npy` files and `scenarios_list.xlsx` | Eslami grid and scenario list | readable on the PC, not downloaded; `curl` from the cloud is blocked |

## What I did not do
- No file was downloaded from the cloud sandbox and no new data entered `data/raw/`.
- The Eslami `.npy` files were not opened (the scenario list was: future runs only).
- The KTTV Nam Bộ images were seen at screenshot size (two maps), not transcribed; point counts are estimates.
- No province share was computed for new sources (no coordinates).
- Worker findings marked "per WebFetch" come from stored copies of pages, not live checks.

## Whole-map result (6 Dec 2026, `python3 pipeline/coverage.py`)
Share of each province's cells by colour state (station = reading within 25 km; estimate = 25-50 km ring; fresh = a cited rule; gap = grey).

| Province | Feb: station | estimate | fresh | gap | Sep: fresh | grey |
|---|---|---|---|---|---|---|
| Tây Ninh | 36% | 19% | 18% | 26% | 51% | 49% |
| Đồng Tháp | 35% | 19% | 0% | 47% | 75% | 25% |
| An Giang | 35% | 24% | 0% | 41% | 58% | 42% |
| Vĩnh Long | 86% | 13% | 0% | 1% | 30% | 70% |
| Cần Thơ | 61% | 35% | 0% | 4% | 30% | 70% |
| Cà Mau | 96% | 4% | 0% | 0% | 0% | 100% |

September has no reading anywhere, so the rest is grey by design, not a data bug. Cà Mau in Feb is 96% only because the Nam Bộ map and notice stations (window stations) colour the map; they never serve a place's estimate. Wet-season evidence is in `research/salinity-wet-season.md`.
