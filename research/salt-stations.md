# Which salt stations are operating in the Mekong Delta?

Researched 22 Dec 2026. Scope (Ken): every network, national, provincial, irrigation, research and private, each marked with whether its readings can be obtained. The app shows only stations with readings; the rest stay here until their data arrives.

The list is `data/salt-stations.csv`. **It is not complete**: several networks publish a count and no names, and few stations are proven to be working in December 2026 (`last_evidence` says when each was last seen).

## Networks

| Network | Entries in the CSV | Readings | Last evidence | In the app |
|---|---|---|---|---|
| National hydro-met (KTTV) points | 81 | 69 in bulletins, 3 on old maps only, 2 in a 2021–22 file, 2 in newspaper reports, 5 none found | mostly 2026 | 46 |
| Tiền Giang irrigation company | 34 (10 river, 24 canal) | public web, daily | 22 Dec 2026 | commune salt cards (23 Dec) |
| Trà Vinh irrigation company, daily notices | 16 | public web, stopped | 9 Jan 2025 | none |
| Trà Vinh provincial list (company automatic, environment dept) | 28 | none found | 2023 list | none |
| Hậu Giang automatic | 2 | none found | Feb 2024 | none |
| Viện Kỹ thuật Biển irrigation monitoring | 42, with coordinates | public PDF bulletins | 21 Dec 2026 | station cards (PR 128) and commune salt cards (23 Dec) |
| Viện Quy hoạch Thủy lợi miền Nam (SIWRP) | 26, VN-2000 X/Y | public PDF bulletins | May 2026 | commune salt cards (23 Dec) |
| Cà Mau fisheries sampling | 17 | public PDF notices | Aug 2026 | 17 |

Rows are entries, not unique sites: one place can appear under two networks.

Count only, no names yet (last 8 rows of the CSV): Rynan 149 (private app, login; includes non-salinity and out-of-delta stations), Bến Tre irrigation company 70 points, Southern irrigation company 42 SCADA stations (not all salinity), GIZ 21, World Bank 20 (operation unverified), Vĩnh Long in-field 14, Long An 13, Bewaco 5.

## KTTV points the app lacks (35)

- In the national plan (Decision 289/QĐ-TTg, 2024): Vàm Thơm, Vũng Liêm, Mang Thít. (Đồng Tâm and Xẻo Rô were added 22 Dec from a 2021–22 file, map colour only.)
- Reported outside the plan (32): 27 points in the Vĩnh Long weekly bulletin, Lương Tâm / Lương Nghĩa, Xẻo Chít, Ngã ba Nước Trong, Cống Xuân Hòa, Sóc Cung.

## Where the missing records are

1. **Vĩnh Long weekly bulletin**: 43 measured points with last year's value. Four 2026 issues parsed before (`provincial-salinity-bulletins.md`). The portal returned 403 to the cloud on 22 Dec, and there is no index page.
2. **Tiền Giang company**, `thuyloitiengiang.vn`: daily highest salinity at 10 river points and readings at 24 canal points; readable from the cloud. Collected daily since 22 Dec 2026 (`pipeline/fetch_tiengiang.py`, Ken's choice), shown on commune salt cards since 23 Dec. The home page links only the last few reports; older ones were not found as a list.
3. **Viện Kỹ thuật Biển**, `marinemekong.com/forecast-bulletins`: periodic samples at 42 delta points. The point list is JSON at `/admin/api/water/station` (undocumented).
4. **Bến Tre company**, `ctythuyloibentre.com/?cat=17`: season files 2016 to 2020 linked on Google Drive (not opened).
5. **SIWRP** PDFs: Nam Măng Thít and Ô Môn–Xà No sampling.
6. **Rynan**: needs Ken's account; readings are private, so publishing them needs Rynan's permission.

Checked further for the institute (item 3): its Quản Lộ–Phụng Hiệp points are 1.6 km from the Ngã Năm pin (QL09), 8.6 km from Vĩnh Lợi (QL01) and 1.9 km from Giá Rai (QL03). Since PR 128 the salt card reads these samples for Ngã Năm, Vĩnh Lợi and Giá Rai. The latest round, sampled 2–4 Dec 2026, measured 0 ‰ at QL09, 0.4 ‰ at QL01 and 0.9 ‰ at QL03 (`/forecast-bulletins/103/download`, readable from the cloud); bulletin 104 is the forecast that goes with it, not a reading. Published sampling rounds run Feb–Jun 2025, mid-April to June 2026 and Nov–Dec 2026, none between July 2025 and mid-April 2026. Whether a point reads the water an area takes is not checked.

No licence is stated by the Tiền Giang company, Viện Kỹ thuật Biển or SIWRP.

## Search for the missing points, 23 Dec 2026

Ken asked for this before the commune salt step. Cloud only.

- **Vàm Thơm**: readings exist. The Vĩnh Long bulletin prints it as "Vàm Thom" (Cổ Chiên, 47 km from the mouth). The four saved issues give 1.0, 2.9, 1.9 and 1.7 ‰ in April and May 2026, against 8.9, 3.7, 0.5 and 2.7 ‰ for the same weeks of 2025 (`data/provincial-salinity-bulletins.json`).
- **The 27 bulletin points**: the same file holds those four weeks of 2026 and 2025. That is too little for a salt month, and the points still have no coordinates.
- **Vũng Liêm, Mang Thít**: not in the bulletin's table, but the provincial newspaper reports readings for both (next section).
- **Bến Tre company** (`ctythuyloibentre.com/?cat=17`): its season posts link daily sluice readings for 2015-2020 and weather-service readings for 2017-2019. Of the files tried, only 15 open (late February to April and June 2018, one week in 2020); the rest ask for a Google sign-in or are gone, including every weather-service file. Nothing was used.
- **More bulletins exist.** `nongnghiepvinhlong.vn` (opens from the cloud) posts them as news items, e.g. <https://nongnghiepvinhlong.vn/InfoRSS.aspx?id=243202615333115>, with issues of 19 and 26 February and 19 March 2026 seen, beyond the four saved. A Google summary says the agriculture department's list runs to December 2026 (not checked). The PDFs sit on `snnmt.vinhlong.gov.vn`, which answers 403 to the cloud and did not load in Ken's Chrome either (nor did `thanhduc.vinhlong.gov.vn` or web.archive.org). Ken later saw an error page for the 19 March PDF on their own screen, after the click from the news item. News reports that do open (e.g. `baovinhlong.com.vn`) give how far salt reaches up each river, not station readings. None of the new issues has been read. With enough 2026 issues, the last-year column would give two dry seasons for the bulletin points.

## Readings in the Vĩnh Long newspaper, 23 Dec 2026

No other copy of the bulletin PDFs was found that opens from the cloud. `baovinhlong.com.vn` (opens from the cloud, robots.txt allows all) reports readings from the provincial weather station, the disaster office and the Vũng Liêm agriculture office. Its own search box finds the articles by station name. [`data/vinhlong-newspaper-salinity.csv`](data/vinhlong-newspaper-salinity.csv) holds 174 readings of seven places, dry seasons 2019-20 to 2025-26: Nàng Âm, Vũng Liêm, Măng Thít, Quới An, Tích Thiện, Trà Ôn, Bình Thủy. They were typed by hand, each value checked against its article; forecasts were left out. Kinds: `reading` (a dated measurement), `week_max`, `month_max`, `season_max`.

- **Months that reached 4 ‰ in two or more dry seasons:** Nàng Âm January, February and March; Vũng Liêm March. No month qualifies at the other five.
- **A month that does not qualify may still be salty.** The paper prints readings irregularly, mostly when salt is rising, and 2026 has only January readings (Bình Thủy and Măng Thít). None of these seasons is a full record.
- **Not the 27 missing points.** The paper does not reprint the bulletin's table.
- The paper places both vàm Vũng Liêm and vàm Nàng Âm in Trung Thành Đông commune, so those two points sit close together. Quới An and "vàm Măng Thít" (in Quới An commune) may be one point; the paper gives 4.3 and 4.5 ‰ for them on 28 Jan 2025.
- No licence is stated. Credit and link the article. Nothing is fed to the app yet.

## Also worth knowing

- Decision 289 Annex I §13 (scanned, PDF pages 253–256) gives official VN-2000 coordinates for the national stations. The app's KTTV coordinates are approximate, from OpenStreetMap. Link: <https://datafiles.chinhphu.vn/cpp/files/vbpq/2024/4/289-ttg.signed.pdf>
- The plan spells two names the app has differently: "Cầu Nổi" (app: Cầu Nối) and "Chủ Chí" (app: Chủ Chi).
- `kttvtudong.net` looks like the hydro-met service's internal logbook, open without a login. Only its station name list was read. Do not feed the app from it without the service's permission.
- Left out: planned stations not yet built (23 KTTV, 3 An Giang), the Mekong River Commission (no salinity series; conductivity ends Dec 2023), HCMC stations, and Rynan station names published by third parties (scraped with someone else's account).
- Not found: KTTV point lists for An Giang, Đồng Tháp and Tây Ninh; SIWRR's own points (its site runs a bot check); whether each KTTV station is automatic or manual.
