# Northern/eastern Mekong Delta salinity sources (Tây Ninh, Long An, Đồng Tháp/ex-Tiền Giang, An Giang upper delta)
Researched 2026-12-05. Access: every host below returned HTTP 403 from the sandbox proxy via curl (kttv.gov.vn, vawr.org.vn, mae.gov.vn, news.baotayninh.vn, app.angiang.gov.vn). The WebFetch tool did open them, but it serves "stored copies" (retrieved_at often unknown), so treat "opened" as "opened via WebFetch cache". Blocked: nongnghiepmoitruong.vn d794619 (client_error), danviet.vn (client_error), plo.vn (robots), baolongan.vn (302 to baotayninh.vn homepage, not followed), catalog.lib.kyushu-u.ac.jp p379.pdf (empty). Not opened (snippet only): tuoitre/sggp/vtcnews/vietnamnews pages not listed as opened.

## 0. Which stations the KTTV national bulletin already has in this area (opened: 2026-04-20, 2024-04-20, 2025-03-10)
URL: https://kttv.gov.vn//upload/thuyvan1/2026/4/20/dbqg_xman_20260420_1500.pdf (28 stations in 2026 and 2024; 9 listed in the 2025-03-10 issue I read only for the selected rows).
Stations here: Vàm Cỏ Đông: Bến Lức (67 km), Xuân Khánh (95 km); Vàm Cỏ Tây: Tân An (80 km), Tuyên Nhơn (120 km); Cửa Tiểu: Vàm Kênh (2), Hòa Bình (18); Tiền: An Định (45-48); plus Cát Lái (Sài Gòn).
- All four Vàm Cỏ stations are former Long An (labelled "Long An" in 2024/2025, "Tây Ninh" in 2026 after the merger). Vàm Kênh, Hòa Bình, An Định are former Tiền Giang (labelled "Tiền Giang" in 2024-25, "Đồng Tháp" in 2026). All already in data/raw/kttv_stations.json.
- MISSING from the bulletin: any Long An station on the Soài Rạp / lower Vàm Cỏ (e.g. Cầu Nổi, see 2), Cần Giuộc/Cần Đước canals, any Tiền Giang inland or Gò Công station (Mỹ Tho, Cái Bè, Gò Công, Tân Phú Đông), any Đồng Tháp upper station, any Tây Ninh (north) station.
- Quote: "Sông Vàm Cỏ Đông, Vàm Cỏ Tây: Phạm vi xâm nhập mặn 50-60km;" (11-20/4/2026 measured line, 4‰).
- Quote (2024-04-20): "Sông Vàm Cỏ Đông, Vàm Cỏ Tây: Phạm vi xâm nhập mặn 90-120km;"
- Extra from 2024-04-20 (El Niño peak): Bến Lức 10.9, Xuân Khánh 4.5, Tân An 9.8, Tuyên Nhơn 3.9, Vàm Kênh 25.4, Hòa Bình 14.4, An Định 8.6 g/l. 2025-03-10: Bến Lức 3.6, Xuân Khánh 1.0, Tân An 1.5, Tuyên Nhơn 0.4. 4‰ line 40-54 km (Vàm Cỏ), 35-42 km (Cửa Tiểu+Cửa Đại).
- Implication: the 10-day 4‰ line text per river (Vàm Cỏ, "Cửa Tiểu, Cửa Đại" together) is already in every bulletin = the monthly line-position series for (3) can be built from bulletins you already fetch. No new fetcher.

## 1. Official / provincial monitoring

### 1a. Long An (ex): lower Vàm Cỏ stations in a journal article, 2020-2022 monthly maxima
- URL: https://nsti.vista.gov.vn/publication/download/366380-da70bdc1bbdca353bc8019fceb764c3b.html (opened, WebFetch). Article "Đánh giá ảnh hưởng của xâm nhập mặn đến sản xuất nông nghiệp trên địa bàn huyện Bến Lức tỉnh Long An" (HCMUNRE; Nguyễn Thị Quỳnh Trang et al.). Year not stated; data 2020-2022. Licence: not stated on the page (NSTI repository; assume all rights reserved, ask authors).
- Adds 4 points on/near Vàm Cỏ Đông in Bến Lức: Cầu Bến Lức (peak 15.7 g/l Apr 2020; 6.9 Mar 2021; 2.85 Feb 2022), Cầu An Thạnh (14.8; 6.4; 2.4), Cầu Xáng Lớn (5.8; 2.7; 0.7), Cầu Xáng Nhỏ (5.2; 2.1; 0.6). Only Cầu Bến Lức is automatic. Also 4‰ furthest extent from the Soài Rạp mouth: 72 km (2019, 2021-22), 77 km (2020).
- Quote: "tháng IV năm 2020 độ mặn lên đến 15,7 g/l tại cầu Bến Lức"
- Use: cross-check only (annual peaks, 3 seasons, overlaps KTTV Bến Lức; no coordinates, no monthly series).

### 1b. Long An / Tây Ninh: Cầu Nổi station (Phong et al. 2023)
- URL: https://researchonline.ljmu.ac.uk/id/eprint/22095/1/Phong%20et%20al.%202023.pdf (opened). Licence CC BY 4.0 for the article; "datasets ... not publicly available" (request to author).
- Peaks: "the highest salinity values at Cau Noi, Ben Luc, and Tan An stations were 14.3, 3.2, and 1.7 g.L-1" (2022); Cầu Nổi 20.3 (2016), 21.6 (2020). Cầu Nổi is a station NOT in the national bulletin (lower Vàm Cỏ). One peak per year only; no coordinates.
- Salinity not measured at the paper's own sites S1-S10. Basin "Long An and Tây Ninh".

### 1c. Southern Institute for Water Resources Research (Viện KHTL miền Nam) weekly forecast bulletins "Bản tin dự báo tuần" (nguồn nước ĐBSCL)
- Pattern: https://vawr.org.vn/Upload/DUBAO-CANHBAO/ĐBSCL/NGUỒN NƯỚC/<name>.pdf . Opened: bantintuan20-dubaonguonnuoc-14_04_2022.pdf, vkhtlmn_bantintuan16-dubaonguonnuoc_17032022_v1a.pdf, bantintuan-dubaonguonnuoc-25_5_2023.pdf, bantintuan_dubaonguonnuoc_15022024.pdf. Snippet-only list exists for 2022 (weeks 13-28), 2023 (Mar-May), Feb 2024. Years: 2022, 2023, 2024 seen; 2025-26 not found.
- Form: weekly; Phụ lục 3 daily max salinity (measured + forecast) at ~6-10 stations: An Thuận, Cầu Quan, Trà Vinh, Gò Quao, Vàm Kênh, Mỹ Hóa, Đại Ngãi, Mỹ Thanh, Vàm Giồng, Gành Hào, Sông Đốc, Xẻo Quao, Kim Quy. Provinces not stated; units not stated. New vs national bulletin: Mỹ Hóa, Vàm Giồng, Mỹ Thanh, Xẻo Quao, Kim Quy (Vàm Giồng province unverified).
- Line positions (forecasts, regional): Mar 2022: "ranh mặn 1g/l trên sông Tiền 52-54 km"; Hàm Luông 68-72 km; other mouths 54-60; Vàm Cỏ "90-100 km". Apr 2022 1 g/l: Tiền 40-50, Hàm Luông 50-60, Vàm Cỏ 65-75. May 2023: Vàm Cỏ 35-45 km. Feb 2024: 4 g/l 40-50 km (region only).
- Quote: "ranh mặn 1g/l trên sông Tiền 52-54 km"
- Licence: none stated (government institute PDF). Forecast, not measured: label as such.
- Gap: PDF filenames are irregular, no index page found; a fetcher could not list them.

### 1d. Đồng Tháp (ex Tiền Giang): Công ty KTCTTL Tiền Giang readings (press only)
- URL: https://nhandan.vn/ocop/man-xam-nhap-sau-vao-noi-dong-o-dong-thap-post943395.html (opened). 15 Feb 2026 readings (14/2), g/l: Bến đò Hòa Định 4.1, Cống Xuân Hòa 2.54, Vàm Tân Mỹ Chánh 1.2, Cửa rạch Bảo Định 0.68, Cầu Trường Chính trị (Trung An) 0.45. Quote: "mặn đã xâm nhập sâu vào nội đồng trên 50km"
- Sluices named: Xuân Hòa (draws water), Gò Cát, Bảo Định, Xoài Hột (closed).
- Who measures (https://mae.gov.vn/dong-thap-ung-pho-nguy-co-xam-nhap-man-nhu-mua-kho-20192020-23296.htm, opened, article dated 26 Oct 2026): the Tiền Giang irrigation company "thường xuyên đo độ mặn, mực nước"; Sở NN&MT tracks Tiền, Vàm Cỏ, Hậu, Hàm Luông. Warns salt may start mid-Nov 2026, "comparable to 2019-2020".
- No bulletin, URL pattern or table published: press quotes only. Not a dependable series. Gò Công, Cái Bè, Tân Phú Đông: no readings found anywhere (sggp.org.vn post791713 opened, 21 Apr 2025: no salinity numbers; says "xâm nhập mặn ... đã giảm dần theo kỳ triều cường"). Gò Công sweetened zone rice: Gò Công Tây 7,805 ha, Gò Công Đông ~8,759 ha harvested (Đông Xuân 2025) = rice is at stake there.
- Tiền River 2026 paper (CC BY 4.0, JWMM 34:C575, https://www.chijournal.org/Content/Files/C575.pdf, opened) calibrates salinity at Hòa Bình only; underlying data not released ("data came mainly from project KHCN-TNB.ĐT/14-19/C11").

### 1e. An Giang: Đài KTTV tỉnh An Giang salinity bulletin "AGIA_MAN" (weekly, Thursday 11:00)
- Patterns: 2025: https://app.angiang.gov.vn/sites/default/files/angiang/2025-05/AGIA_MAN_20250424_1100_0.pdf (also AGIA_MAN_20250109, 0213, 0220, 0227, 0320, 0327, 0403, 0410, 0417, 0508, 0605, 0612 seen in search, folders vary by month and a trailing _0 exists). 2022: https://media.angiang.gov.vn/Thong%20bao%20muc%20nuoc/2022/AGIA_MAN_20220324_10.pdf (also 20220310_8, 20220331_11, 20220414_13, 202202024_6).
- Opened 20250220, 20250424, 20220324. Stations (daily max, ‰, km to mouth): Vĩnh Thắng (Tròn, 40), Kiên Hảo (25), Phú Lâm (H7-Chữ U, 23), Vĩnh Cầu (T4-Kênh Ranh, 32); 2022 also Bình Thành (Rạch Giá-Long Xuyên, 24), Vọng Thê (Ba Thê, 23), Cây Gòn (Tám Ngàn, 22), Vĩnh Hiệp (Vĩnh Tế, 38). These are the ex-Kiên Giang side / Tứ giác Long Xuyên inland canals. Values all 0.1-0.3‰ (Feb, Apr 2025; Mar 2022). None on Vàm Nao / Tiền / Hậu.
- Line text: Cái Sắn canal forecast "độ mặn 4‰ xâm nhập sâu đến cây xăng dầu Phước Thọ" (20 Feb 2025); 1‰ "đến cầu Bầu Thì". Observed 1‰ "đến cầu Rạch Sỏi". Also Rạch Giá (Kiên) 0.4‰ peak (2022).
- Licence: not stated. Years: 2022 and 2025 found; 2023-24 and 2026 not found.
- Answer for upper An Giang: salt is not a rice issue at these stations (0.1-0.3‰) except the Cái Sắn canal toward Rạch Giá. Already-known daily agiatvhn bulletins have no salinity.

## 2. Papers / datasets with measured station values
| Item | URL | Access | Years | Licence | Adds |
|---|---|---|---|---|---|
| Eslami & Nguyen, "Observation water level, discharge and salinity gauge data in the Mekong Delta (2015)" | https://zenodo.org/record/4771261 | opened; files restricted, request SIWRP, non-commercial | 1 Feb-15 Apr 2015 only | none stated, DOI 10.5281/zenodo.4771261 | station names unlisted; unusable |
| Gunnink et al. 3D salinity model | https://zenodo.org/records/4441776 | opened | model grid | CC BY 4.0 | groundwater TDS, not river: reject |
| Soil salinity+NDWI maps 2000-2023 | https://zenodo.org/records/15653696 | opened | CC BY 4.0 | soil, 7.4 GB: reject (already rejected) |
| Phong et al. 2023 (Vam Co water quality) | LJMU link in 1b | opened | 2018-2022 | CC BY 4.0, data on request | see 1b |
| Binh et al. 2018 DPRI Annuals 61B | https://www.dpri.kyoto-u.ac.jp/nenpo/no61/ronbunB/a61b0p54.pdf | opened | 2-5 Mar 2018, 64 points Định An/Trần Đề | not stated | not Vàm Cỏ/Tiền; no tables |
| Phạm Thanh Đạt & Đặng Thị Thanh Huyền 2025, J Sci Tech Civil Eng 19(4) | https://stce.huce.edu.vn/index.php/en/article/download/3435/1654 | opened | 2019-20 etc. | not stated | only "Vam Co Dong River: salinity intrusion up to 110 km" |
Finding: no open licensed station-level dataset for Vàm Cỏ, Gò Công, Cái Bè or the upper Tiền exists that I could find. Mendeley/GFZ already known cover Hậu/Cổ Chiên/Hàm Luông only.

## 3. Reported line positions by month (official, all already in KTTV 10-day text)
- Mae.gov.vn forecast article (opened, https://mae.gov.vn/toan-canh-du-bao-xam-nhap-man-vung-dbscl-20854.htm, retrieved 2026-12-05 stored copy): Cục Quản lý và Xây dựng công trình thủy lợi: 4 g/l on Vàm Cỏ reached 42-45 km on 15-17 Jan 2026; forecast 60-65 km near Bến Lức/Tây An; Cửa Tiểu/Đại 42-45 km near Mỹ Phong. Tuổi Trẻ (snippet-checked via WebFetch, https://tuoitre.vn/xam-nhap-man-gia-tang-o-mien-tay-dau-thang-2-va-tet-nguyen-dan-20260201093932215.htm): Vàm Cỏ 53-58 km Feb 2026, 3-5 km less than Feb 2025.
- (No verbatim quote kept: the figures above are the fetch tool's summary of the article.)
- No monthly per-river table by year found; build from the 10-day bulletins.

## 4. Tây Ninh: is salt a rice issue? Honest answer
- Short answer: not in northern (ex) Tây Ninh. The evidence of salt in the merged province is all in ex-Long An (lower Vàm Cỏ Đông/Tây).
- Evidence: KTTV bulletins list Vàm Cỏ stations to 95 km (Đông) and 120 km (Tây). In a normal year the 4‰ line stops at 40-60 km; 2026: Tuyên Nhơn 0.1, Xuân Khánh 0.2, Tân An 0.4, Bến Lức 1.9 g/l (11-20 Apr). Only the extreme 2024 El Niño pushed 4‰ to 90-120 km (Xuân Khánh 4.5, Tuyên Nhơn 3.9 g/l). Tienphong 23 Apr 2024 (opened): salt "hơn 100km tính từ cửa sông Soài Rạp", Long An declared emergency (level 4) on 17 Apr; 7.13 million m3 released from Dầu Tiếng, 23-28 Apr 2024, to push it back. URL: https://tienphong.vn/nong-xa-hon-7-trieu-m-nuoc-ho-dau-tieng-ve-song-vam-co-dong-de-day-man-post1631378.tpo
- Baotayninh (opened, report of 20 Mar 2026): https://news.baotayninh.vn/proactive-response-to-drought-and-salinity-during-the-dry-season-142060.html: 1 g/l line on Vàm Cỏ Đông ~58 km, Vàm Cỏ Tây to Sông Cùi sluice ~42 km; 5,455 ha winter-spring rice in Tân Trụ, Vàm Cỏ, Nhựt Tảo communes (ex-Long An) with ~200 ha at risk. (English translation page; figures as summarised by the fetch tool, not verbatim.)
- Vietnam News 25 Mar 2026 (opened, https://vietnamnews.vn/environment/1778015/tay-ninh-province-adopts-water-saving-measures-to-mitigate-climate-change-threat.html): "1.6 grammes per litre in Bến Lức Commune"; risk communes Tầm Vu, Vĩnh Công, Tân Trụ, Bình Đức (all ex-Long An). Dầu Tiếng is not linked to salinity there.
- Dầu Tiếng: releases to freshen the Vàm Cỏ Đông downstream in drought years; Viện Kỹ thuật Biển issues water-quality bulletins on a WebGIS for four southern irrigation systems (https://nhandan.vn/special/tu-nhung-ban-tin-chat-luong-nuoc-den-la-chan-mem-bao-ve-bon-he-thong-thuy-loi-trong-diem-phia-nam/index.html, opened): no URL, no open data.
- No measured salinity in ex-Tây Ninh (north: Trảng Bàng, Gò Dầu, Châu Thành, Tây Ninh town) was found. Recommend ex-Tây Ninh stays "weather only"; the app should say the nearest station is Xuân Khánh (95 km from mouth) and salt there is under 1 g/l in most years.

## 5. What each source would add (priority)
1. Nothing new to fetch for Vàm Cỏ / Cửa Tiểu stations: already in KTTV bulletin. Use the per-river 4‰ range text from the same PDFs for line positions.
2. Cầu Nổi (Phong 2023) and Bến Lức district 4 stations (nsti) as one-off annual-peak cross-checks only.
3. AGIA_MAN adds 4-8 inland canals with 0.1-0.4‰: documents "no salt" for Tứ giác Long Xuyên; low value, and only 2022 and 2025 found.
4. VAWR weekly (2022-24): extra stations Mỹ Hóa, Vàm Giồng, Mỹ Thanh and 1 g/l lines, forecast only, irregular URLs.
5. Tiền Giang company readings (Hòa Định, Xuân Hòa etc.): press only, no series.
