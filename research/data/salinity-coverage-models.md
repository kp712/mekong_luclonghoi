> Correction (2026-12-05, checked in the Zenodo API on the PC): Zenodo 4772967 is licensed CC BY 4.0 and open; files are 22,792,568 bytes each plus a 11,836-byte xlsx. The 'licence not stated' lines below are out of date.

# Model / gridded / satellite salinity candidates for a whole-map "model" layer (research, 2026-12-05)

Method: WebSearch + WebFetch. WebFetch returned "stored copies" (retrieval dates 2026-09 to 2026-12), so a page that
changed since is not seen. Bash `curl` from the sandbox is blocked by the egress proxy for zenodo.org, marine.copernicus.eu,
kttv.gov.vn and vawr.org.vn (HTTP 000 / proxy 403), so **no HTTP status or size was measured by me**; every size below is
"per WebFetch of the landing page". Only `storage.googleapis.com` answered (200). Quotes are under 15 words.
Existing project notes read first: `research/soil-salinity-maps.md`, `research/research_notes/Mekong app data source alternatives/salinity.md`,
`archive/plans/2026-12-05-salinity-coverage-handoff.md`.

## Summary table

| # | Candidate | Kind | Whole delta map? | Quantity | Time | Open? | Skill vs stations | Verdict |
|---|---|---|---|---|---|---|---|---|
| 1 | Eslami et al. 2021 Zenodo 4772967 | 3D hydrodynamic model, projections | Yes, 2 km grid | PSU, dry-season P50/P90/P100 (max) per simulation year | scenario years, not hindcast | Zenodo files (licence not stated on page) | validation in sister paper, no numbers found | Best physical candidate, needs inspection |
| 2 | ESSD 13, 3297 (Gunnink 2021) / Zenodo 4441776, 4896099 | groundwater 3D TDS model | Yes (1 km) | groundwater TDS | static | CC BY 4.0 | cross-validation only for boreholes | Reject (groundwater, not river water) |
| 3 | SIWRR/SIWRP MIKE 11 / VRSAP / MIKE+ maps | 1D hydraulic, maps in bulletins/papers | Only as images | 4 g/l line, km from mouth | week/month, forecasts | No (bulletin PDFs only) | internal | Not usable as data |
| 4 | DWRM monthly 4 g/l line distances and map | official agency forecast text + image | line per river only | km from mouth | month | public PDFs/news, licence unstated | not stated | Use as constraint, not a grid |
| 5 | KTTV 10-day bulletin maps (Hình 3, Hình 4) | station-based distribution map in PDF | image only | observed and forecast max g/l | 10-day | public PDF, licence unstated | not stated | Image only; same stations we already have |
| 6 | MRC / DHI MIKE+ platform (CTCN project) | planned platform | planned | ? | 2026-01 to 2027-01 | not public so far | n/a | Watch, nothing to download |
| 7 | Copernicus Marine GLORYS12V1 | ocean reanalysis | 1/12 deg (about 8 km) | salinity | daily/monthly 1993 on | Copernicus licence | not at the delta channels | Reject for the delta; ocean only |
| 8 | SMAP / SMOS | satellite L-band SSS | no (coarse, ocean) | SSS | days | open | river plumes only | Reject |
| 9 | Sentinel-2 / Landsat-8 water salinity | satellite optical ML retrieval | possible but not available for Mekong | PSU | per scene | papers only | see below | Reject (no product, weak at 0-5 PSU) |
| 10 | Zenodo 15653696 soil salinity + NDWI | Landsat-derived soil product | Yes | soil salinity | dry seasons 2000-2023 minus 5 years | CC BY 4.0 | n/a | Reject for water (soil) |
| 11 | Hassani global ECe | soil | 1 km | soil ECe | annual | CC BY 4.0 | unreliable (see soil note) | Reject |
| 12 | Along-channel interpolation of our KTTV maxima | statistical interpolation | Yes, along river lines | g/l max | season | our own data | testable by leave-one-out | Recommended |

## 1. Eslami et al. 2021, Zenodo 4772967 (projection data)
- URL: https://zenodo.org/record/4772967 (page read via WebFetch). Paper: Comms Earth & Environment, "Projections of salt intrusion in a mega-delta..." (DOI 10.1038/s43247-021-00208-5; abstract at https://eprints.soton.ac.uk/479447/). Nature page itself did not fetch.
- Contents (per WebFetch of the Zenodo page): total 68.4 MB; three `SWI_Projections_pxx.npy` files (about 22.8 MB each, p50, p90, p100) plus a small Excel sheet (about 11.8 kB) mapping simulation IDs to drivers. The `.npy` files hold **Python 2.7 dictionaries** per simulation key with `x_grid`, `y_grid` (2 km x 2 km grid, UTM 48N), `s_grid` (interpolated salinity, PSU), `xy_utm`/`latlon` (model nodes), `salinity` (model nodes), `info`.
- p50 and p90 are spatial percentiles of dry-season salinity per simulation year; p100 is the maximum dry-season salinity. So the p100 grid is the closest thing to our "season maximum" quantity (PSU, practical salinity, treat as about g/l, about ‰; label the unit conversion).
- Gives gridded maps: yes (2 km grid, whole model domain: delta from about 400 km upstream to 70 km offshore, per the EGU21 abstract https://meetingorganizer.copernicus.org/EGU21/EGU21-2069.html). I did not confirm that Tây Ninh/Vàm Cỏ is inside the domain.
- Years: **not stated on the Zenodo page**. The paper is a projection over the next three decades (+10-27% affected area from subsidence/incision, +6-19% from sea-level rise, per the abstract). Whether a present-day reference run is among the keys is unknown until the Excel sheet is opened.
- Licence and DOI: neither stated on the fetched page (open the live record; Zenodo requires one).
- Access: public files; HTTP test not possible from here (proxy 403). Risk: `.npy` with Python-2 pickled dicts needs `numpy.load(allow_pickle=True, encoding="latin1")`; **loading a pickle can run code, so open it in a throwaway sandbox only**.
- Validation: the model is Delft3D-FM, about 200 m along channels (https://esurf.copernicus.org/articles/9/953/2021/, ESurf 9, 953). It was checked on 2016 water level, discharge and salinity with Pearson r, R2 and NSE. Stations named: **Đại Ngãi and Cầu Quan** (both ours); "multiple stations" in Fig. 4. The fetched text has **no numeric values**, only "reasonably well" for subtidal salinity, intra-tidal salinity at Đại Ngãi underestimated. The projection paper's own validation was not readable. So no RMSE/R2/NSE to quote.
- Gauge data in that work came from SIWRP (non-commercial request), which is the same underlying measurement family as our KTTV maxima. Related open file: Zenodo 4771261 holds the 2015 SIWRP gauge data (water level, discharge, salinity, about 1 Feb to 15 Apr), but it is "restricted, request needed", 197.9 kB, licence not stated (per WebFetch). Not usable.
- Fit against our stations: overlap Đại Ngãi, Cầu Quan (validation). Trần Đề and Đinh An channels are in the model (Eslami discusses Định An/Trần Đề). Others unknown.
- Pros: only open, peer-linked, physically based whole-delta grid I found; max-type quantity. Cons: scenario/future years, 2 km grid cannot resolve canals or sluices (Cái Lớn-Cái Bé, Ba Lai), 2016-based, licence/year coverage unverified, modelled values must be shown only as model.

## 2. ESSD 13, 3297-3319 (Gunnink et al. 2021)
- https://essd.copernicus.org/articles/13/3297/2021/ is "Three-dimensional groundwater salinity distribution and fresh groundwater volumes" (TDS, 1000 x 1000 x 5 m voxels). Data Zenodo 4441776 and 4896099 (two NetCDF, 213.6 MB, CC BY 4.0; per WebFetch). Cross-validation: about 70% of cells in the right class (fresh/brackish/saline), r and MAE only in a figure. **It is groundwater, not river water. Reject.** (The caller's note that the ESSD paper relates to the Eslami surface data is wrong.)

## 3. SIWRR / SIWRP hydraulic model maps (MIKE 11, VRSAP, MIKE 3, MIKE+)
- SIWRR (Viện Khoa học Thủy lợi miền Nam) weekly bulletin, e.g. https://vawr.org.vn/Upload/DUBAO-CANHBAO/ĐBSCL/NGUỒN NƯỚC/bantintuan_dubaonguonnuoc_15022024.pdf (WebFetch): **no salinity-line map**; text gives 4 g/l boundary 50-60 km in March 2024; model not named; salinity forecast table for Vàm Giồng, Trà Vinh, Mỹ Hóa, Cầu Quan, Gò Quao, Đại Ngãi. No data licence.
- Papers use the SIWRR 1D MIKE 11 but do not publish grids. Ca Mau example (LJMU PDF, http://researchonline.ljmu.ac.uk/id/eprint/21722/): MIKE 11, 1,917 branches, 15-min step, salinity R2 My Thanh 0.958, Gành Hào 0.868, Sông Đốc 0.632, Xẻo Rô 0.940 (no RMSE for salinity); outputs are February maps for 3 scenarios as figures; data "not stated". Stations Gành Hào, Sông Đốc, Đại Ngãi are in our set.
- Park et al. 2021 (https://pmc.ncbi.nlm.nih.gov/articles/PMC8800995): salinity isolines for 1998, 2010, 2016, 2020 "came from" SIWRR (figures), no numerical model by the authors.
- Do Dac Hai thesis (https://vawr.org.vn/Upload/Daotao/NCS/2022/ttla_eng_dodachai2022.pdf): MIKE 3 on Hậu estuary, no validation numbers in the text read.
- MIKE 11 is proprietary DHI software; the output is not published as data. **Not usable as data.**

## 4. DWRM monthly 4 g/l maps
- https://mae.gov.vn/toan-canh-du-bao-xam-nhap-man-vung-dbscl-20854.htm (WebFetch): Directorate for Water Resources Management and Construction forecasts one image map of the 4 g/l maximum limit for 2025-2026 and gives km from the mouth per river: Mekong mouths observed 36-40 km (15-17 Jan 2026); forecast Tiểu/Đại 42-45, Hàm Luông 50-55, Cổ Chiên 48-53, Hậu 45-50, Vàm Cỏ 60-65, Cái Lớn 42-45 km. No model, no station, no resolution, no licence. Image only (map), text distances are usable.
- Project note says DWRM monthly "Kịch bản nguồn nước" PDFs give 4 g/l and 1 g/l distances per river (existing note, not re-checked).
- Skill: none stated.

## 5. KTTV forecast distribution maps
- https://kttv.gov.vn//upload/thuyvan2/2026/3/20/dbqg_xman_20260320_1500.pdf (WebFetch): 10-day bulletin issued 20 Mar 2026. It has "Hình 3. Bản đồ phân bố độ mặn" (observed 11-20/3) and "Hình 4" (forecast maximum 21-31/3) as images (not in the extracted text), plus Table 2 of Smax (g/l) at 28 stations (examples: Đại Ngãi 4.8, Trần Đề 9.2, Long Phú 7.8, Gò Quao 1, An Ninh 5). The extractor flagged the timing column as odd. These are the stations we already use, so the map is derived from them; no model named, no skill, licence not stated. Sandbox `curl` could not download it, so I could not check whether the map is gridded or contoured.

## 6. MRC / DHI platform
- UNEP-DHI/CTCN project "Strengthening salinity intrusion data sharing and forecasting..." (https://unepdhi.org/strengthening-salinity-intrusion-data-sharing-and-forecasting-for-adaptation-to-climate-change-impacts-in-the-mekong-delta-of-viet-nam/): MIKE+ near-real-time forecasting and "high-resolution salinity intrusion maps" for VNMC; January 2026 to January 2027, ongoing. Public access not stated. MRC Data@Mekong is mentioned in a review (https://edepot.wur.nl/704967) as a transboundary data platform; no delta salinity grid verified. **Nothing downloadable now; revisit in 2027.**
- Seasonal statistical forecast: NHESS 20, 1609 (https://nhess.copernicus.org/articles/20/1609/2020/): probability that Feb-Mar mean salinity at Sơn Đốc exceeds 3 or 4 g/l; ROC 0.98/accuracy 95% (3 g/l, ENSO34 April) and ROC 0.8/accuracy 71% (4 g/l); CC BY 4.0; data on request; one station only. Not a map.
- Deep-learning forecasts (Water 2026, 18, 1240; Hưng Mỹ and Trà Vinh, NSE 0.36-0.95, 1-3 day): station time series, no map.

## 7. Copernicus Marine GLORYS12V1 (GLOBAL_MULTIYEAR_PHY_001_030)
- https://data.marine.copernicus.eu/product/GLOBAL_MULTIYEAR_PHY_001_030/description: 1/12 deg (about 8 km), 1993 to Oct 2026, daily and monthly means, NetCDF-4, salinity included; licence page exists, terms not stated in the fetch; river runoff treatment not stated. At about 8 km it cannot represent the channels. Use at most for offshore context. Not tested vs stations. Reject.

## 8. SMAP / SMOS
- NASA page (https://www.earthdata.nasa.gov/learn/data-in-action/satellite-sea-surface-salinity-monitor-river-plumes-impacts): SMAP and SMOS show seasonal change near mouths of the ten largest rivers; the page gives no resolution. Native resolution is tens of km (my background knowledge, not verified here), land-contaminated near coasts. Cannot see a 50-km-long river salt wedge. Reject.

## 9. Optical satellite water salinity (Sentinel-2, Landsat)
- Pearl River Estuary, Sentinel-2 neural net (https://new.scielo.br/j/ocr/a/HMvZ4HdF5BBXCJHJcjd8YMn/?lang=en): R2 0.916 on one date (5 Jan 2020), RMSE under 1.5 PSU; best from about 5-35 PSU; "lower and more variable" at 0-5 PSU; coordinates/date as inputs risk overfitting; salinity data not public. Our decision range (1-8 g/l) sits in the weak range.
- Mekong Delta Landsat-8 (https://kb.psu.ac.th/items/1fdf7b02-fd4d-472e-a64b-b37705bca829/full): random forest, 103 samples, test R2 about 0.74 (stepwise), RMSE below 3 (units not stated), maps for 24 Jan and 9 Feb 2015 only (thesis 2018). No product.
- Mersey Sentinel-2 test (turbidity, not salinity) shows leave-one-station-out R2 median -0.35 in the Remote Sensing 2025 paper at https://researchonline.ljmu.ac.uk/id/eprint/28649/ , i.e. optical models transfer poorly between sites (a warning only).
- Soil salinity papers (Ben Tre XGBoost R2 0.99 https://link.springer.com/article/10.1007/s11356-023-27516-x ; Thái Bình R2 0.968 https://nhess.copernicus.org/articles/25/3505/2025/) measure soil, not river water. **Reject; no open water-salinity raster for the Mekong exists that I found.**

## 10-11. Soil products (known, rejected)
- Zenodo 15653696: CC BY 4.0, 19 GeoTIFFs (about 374-403 MB each, 7.4 GB), dry seasons 2000-2023 except 2002, 2003, 2011, 2012, 2013; NDWI + soil salinity from synthetic Landsat; resolution not on page (https://zenodo.org/records/15653696). Soil, not water.
- Hassani et al.: CC BY 4.0, 1 km, annual, tested in the earlier note as unreliable here (fresh Châu Đốc about equal to salty Vĩnh Châu).

## 12. The simple alternative: interpolate our KTTV maxima along the channel
- What it is: statistical interpolation of the 27 station season (or month) maxima along river distance (1-D, not 2-D).
- Smoothness evidence found:
  - No source states a km-per-‰ gradient (searched Eslami ESurf, Nguyen & Savenije 2006 https://hess.copernicus.org/articles/10/743/2006/hess-10-743-2006.pdf, Do Dac Hai, Park 2021). Nguyen & Savenije use Savenije's analytical theory: salinity falls monotonically upstream with dispersion varying exponentially along the channel (K = 0.55 Hậu, 0.50 Cổ Chiên-Cung Hầu), validated visually on 1998/1999 stations, no RMSE. So a smooth monotone profile is defensible; linear or log-linear between stations is the simplest version.
  - Intrusion length: typical 4 g/l line 36-60 km from mouth (DWRM, SIWRR); Hàm Luông about 60 km standard year, about 40 km other branches, 93 km 2016, up to about 110 km 2019-20 (Park 2021). Eslami: modelled 2 PSU intrusion 30-70 km; field up to about 50 km in Định An; spring-neap timing can shift length by up to about 30 km.
  - Derived, not published: between our Hậu stations on the 20 Mar 2026 KTTV table, Trần Đề 9.2, Long Phú 7.8, Đại Ngãi 4.8 g/l shows a steep fall, but I do not have the km distances (station coordinates are approximate in `data/raw/kttv_stations.json`). Compute the local gradient from our own station pairs and report it; do not borrow a number.
- Breaks it must respect:
  - Sluice gates: Cần Chong gate shows 13.51 g/l (front) vs 2.47 g/l (back) 12.7 km apart in 2020 (Yamauchi et al., https://www.dpri.kyoto-u.ac.jp/hapyo/26/pdf/C108.pdf). Never interpolate across Cái Lớn-Cái Bé, Ba Lai, or other gates.
  - Canal-mouth stations: Nguyen & Savenije call Trà Kha and Hưng Mỹ "unreliable" (canal mouths/banks).
  - Stations are tidal maxima, maxima along the same river only; branches should not be mixed.
- Skill: can be tested by leave-one-station-out on our own 27 stations (the only fit test that is entirely on stations we show). Not stated anywhere else.
- Reach: it can only fill gaps along channels near stations; it cannot cover Tây Ninh/An Giang/Đồng Tháp interiors, which need the "reported fresh limit" rule instead.

## Recommended shortlist
1. **Along-channel interpolation of KTTV maxima, with the DWRM/SIWRR 4 g/l line distances as anchors and stops at sluice gates.** Pros: our own data, no licence risk, testable by leave-one-out, labelled "interpolated from stations". Cons: not a physical model; only along channels; precise gradient to be measured, not cited.
2. **Eslami Zenodo 4772967 p100 grid**, only after the sandbox check (open the Excel, years, a present-day run, licence). Pros: physically based whole-delta grid, validated at Đại Ngãi and Cầu Quan in the sister ESurf paper. Cons: projection scenarios, 2 km, no numbers for skill, pickle file, licence not seen, may not cover Tây Ninh.
3. **Reported fresh limit (4 g/l and 1 g/l km from mouth) from DWRM/SIWRR/KTTV text** as the fill for inland areas (not a model, but the only official upstream source). Pros: official, current, matches the plan's rule 2. Cons: ranges, per month, hand transcription.

Rejected: ESSD groundwater, GLORYS, SMAP/SMOS, optical satellite retrievals, soil ECe/EC products, MIKE 11 outputs (not published).

## Not done / unverified
- No HTTP tests (proxy). Eslami files not opened; years, licence and domain extent unverified.
- Nature article for Eslami 2021 and the Soton eprint did not fetch; validation numbers for the ESurf paper not found in the text I could read (about 80% of the page).
- KTTV and SIWRR maps not downloaded, so whether they are gridded or hand-drawn is unknown (per search snippet / WebFetch caption only).
- The IWA "Operational implications" paper and the HAL Mekong plume paper did not open.
