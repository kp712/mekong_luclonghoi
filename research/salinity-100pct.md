# Salinity data hunt for the 100% map (6 Dec 2026)

Question: what measured salinity exists for the places and months the map still has grey: Kiên Giang's coast and islands, June, September, December? Plan: `archive/plans/2026-12-06-salinity-100pct.md`.

## Found and used
| Source | What | Used as |
|---|---|---|
| Sustain. Environ. Res. 34 (2022) 32, doi 10.1186/s42834-022-00156-5, CC BY 4.0 | 49 surface-water sites across Kiên Giang, in-situ salinity, March and September 2020. March 0–31.8‰, September 0–13.3‰. Phú Quốc (Cửa Cạn, Hàm Ninh, Dương Đông canals) salty in March, fresh in September; Hà Tiên (Giang Thành mouth) 26‰ and 11‰. Data statement: "not applicable", no table | 45 map dots read off Fig. 3 by colour (error about 2‰, below 1.5‰ stored as 0.5) → `data/raw/salinity_kg_survey_2020.json`, window stations `kg_survey` (March and September only, never serve a place). `research/scripts/kg_survey.py` |
| Kiên Giang Sở NN&PTNT reach lines (plo.vn 15 Feb 2025; thanhnien.vn 5 May 2024) | 4‰ and 1‰ reach up Cái Lớn and Cái Bé: 2 May 2024 Cái Lớn 55/59 km, Cái Bé 26/30 km; Feb 2025 Cái Lớn 36/48, Cái Bé 14/18 | a sanity check for the model (along-river, so not fitted) |
| VAWR/SIWRR weekly bulletin, Appendix 3 (`vawr.org.vn/Upload/DUBAO-CANHBAO/ĐBSCL/NGUỒN NƯỚC/bantintuan…`) | daily highest salinity at 5–7 stations: An Thuận 7.5–11.3‰ and Vàm Kênh 5–9‰ on 26 May–9 Jun 2022 (a typical season); Trà Vinh 4.6, Đại Ngãi 4.3, Gò Quao 2.0‰ on 1 Jun 2023, all under 1‰ to 2.5‰ by 15–22 Jun | June anchors for the model only (`data/raw/salinity_siwrr_weekly.json`): the table mixes updates and forecasts and does not say which |

## Not usable
- **VAWR December 2023 issues (14, 21, 28 Dec)** exist (1.7 MB) but their text does not decode: no December salinity from here.
- **SIWRP flood-season bulletins (Oct–Nov 2025, `siwrp.org.vn/admin/upload/…`)** carry water levels only, no salinity.
- **KTTV national bulletin** has no June–December issue (the fetcher probes December and finds none).
- **Hà Tiên, Kiên Lương, An Minh, U Minh Thượng:** no river salinity beyond the survey above and the reach lines. Phú Quốc: offshore seawater surveys of 2010 only.
- **December and Jul–Nov** therefore rest on the model with few anchors; the model's error table says so.

## How to read the PDFs from Ken's PC
The built-in browser pane reaches `vawr.org.vn`; the cloud and the PC's Linux VM do not. PDFs do not render there. Write a small decoder in the page (fetch the bytes, `DecompressionStream('deflate')`, read object streams and each font's ToUnicode map, then the `Tj`/`TJ` strings) and return only the table text. Importing pdf.js from a CDN into the page was refused by the safety check, so do not. Weekly issue names: 2023 `bantintuan-dubaonguonnuoc-<d>_<m>_2023.pdf` (Thursdays, no zero padding, January–June and December); 2022 `bantintuan<week>-dubaonguonnuoc-<dd>_<m>_2022a.pdf`.

## The model fill: error by zone and month (`python3 pipeline/salt_model.py`)

Model: `pipeline/salt_model.py`, plan `archive/plans/2026-12-06-salinity-100pct.md`. ±‰ is the leave-one-station-out root-mean-square error where the zone fits or takes the nearest reading with 2 or more anchors; `n` is the anchors; `~` marks a month with no anchor of its own (interpolated between months, or El Niño derived from typical × the measured ratio) that borrows the zone's worst error; right-call is the share of held-out anchors on the right side of 4‰. Oct–Dec have no anchor in any zone and show three bands only. Mekong side Jul–Nov is capped at 3.9‰ by the wet-season rule (an assumption within 25 km of a mouth).

| view | zone | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| typical | E | ±3.5 n21 90% | ±4 n25 80% | ±3.5 n25 84% | ±3.5 n25 96% | ±4.9 n30 77% | ±2.2 n6 | ~±4.9 | ~±4.9 | ~±4.9 | ~±4.9 | ~±4.9 | ~±4.9 |
| typical | W | ±7.2 n5 80% | ±11.2 n8 50% | ±6 n51 86% | ±12.9 n12 58% | ±7 n25 92% | ±5.7 n18 89% | ±6.6 n17 100% | ±5.9 n17 100% | ±2.1 n39 92% | ~±12.9 | ~±12.9 | ~±12.9 |
| typical | I | ~±10 | ~±10 | ±10 n4 100% | ~±10 | ~±10 | ~±10 | ~±10 | ~±10 | ±2 n3 100% | ~±10 | ~±10 | ~±10 |
| elnino | E | ~±3.5 | ~±4 | ±3.8 n29 93% | ±4.3 n25 84% | ±4.4 n25 80% | ~±2.2 | ~±4.9 | ~±4.9 | ~±4.9 | ~±4.9 | ~±4.9 | ~±4.9 |
| elnino | W | ~±7.2 | ~±11.2 | ±11.3 n13 54% | ±13.1 n11 73% | ±11.3 n9 56% | ~±5.7 | ~±6.6 | ~±5.9 | ~±2.1 | ~±12.9 | ~±12.9 | ~±12.9 |
| elnino | I | ~±10 | ~±10 | ~±10 | ~±10 | ~±10 | ~±10 | ~±10 | ~±10 | ~±2 | ~±10 | ~±10 | ~±10 |

Over the plan's stop limit (RMSE above 6‰ or under 80% right at 4‰ in a month with 8 or more anchors): the W zone (Gulf and Cà Mau side) in Jan–Aug, El Niño March–May on W, and E in May. Ken chose the two-zone split with Oct–Dec as three bands on 6 Dec 2026 knowing this. Weakest by construction: islands (one survey, March and September 2020), Mekong side July–November (no anchor; capped), December everywhere (no anchor).
