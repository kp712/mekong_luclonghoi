# Southern Mekong Delta measured salinity: Cà Mau, Bạc Liêu, Cần Thơ (ex Sóc Trăng, Hậu Giang), Định An / Trần Đề

Session date 2026-12-05. No repo files edited.

## Access method (read first)
- All page contents below were read with WebFetch. Sandbox `curl` through the agent proxy returns "403 Forbidden (agent proxy: no rule or network setting allows this host)" for storage-vnportal.vnpt.vn, vawr.org.vn, dwrm.mae.gov.vn, datapub.gfz.de, camau.gov.vn, cantho.gov.vn, baclieu.gov.vn and app.angiang.gov.vn. So "HTTP status" below means WebFetch result; a plain fetcher run from the sandbox would NOT get these hosts. A GitHub Actions runner may. Not tested.
- WebFetch returns "stored copies" (retrieved_at stamps), so file existence is confirmed, freshness is not.
- Blocked by WebFetch (ROBOTS_UNREACHABLE, tried once each):
  - https://dwrm.mae.gov.vn/noidung/Lists/ListTinTuc/Attachments/16455/260422 - 91 BC TNN KBNN CUU LONG BC DINH KY T3.pdf (DWRM monthly report T3/2026; expected: monthly 4 g/l line km per river; already known to the repo)
  - http://khuyennongcamau.vn/van-ban/thong-bao-ket-qua-quan-trac-chat-luong-nuoc-phuc-vu-vung-nuoi-tom-nuoc-lo-tren-dia-ban-tinh-ca-m-85350 (Cà Mau Khuyến nông page for round 12/2026; expected: the notice plus a list of other rounds)
- Not reachable/never attempted again: soctrang.gov.vn, baclieu.gov.vn, cantho.gov.vn, camau.gov.vn homepage (per repo note research/provincial-salinity-bulletins.md).

---
## A. NEW, strongest find: Cà Mau brackish-shrimp water-quality notices (23 canal/river sites incl. former Bạc Liêu)

- Issuer: Chi cục Thủy sản Cà Mau (now under Sở Nông nghiệp và Môi trường Cà Mau). Title: "Kết quả quan trắc chất lượng nước phục vụ vùng nuôi tôm nước lợ trên địa bàn tỉnh Cà Mau (đợt N năm 2026)".
- Form: PDF notice, appendix table of lab/field results per site, one salinity value (integer ‰) per site per round. Spot sample, not a max or mean (document does not say; the table has one value per site).
- Hosting pattern (seen in search results, not guessed): `https://storage-vnportal.vnpt.vn/cmu-khdn/5342/Vanban/<file>.pdf`. File names are irregular, so no date-guessing fetcher is possible. Index pages: `sonnmt.camau.gov.vn` "Tin vắn" section (per the sonnmt article, not opened as an index) and `khuyennongcamau.vn/van-ban/...` (blocked, robots).
- Access test (WebFetch OK, content read):
  | Round | Sampling dates | URL file |
  |---|---|---|
  | đợt 4 / 2026 | 10-13 May 2026 | tb-ccts-kq-qtmt-nuoi-tom-nuoc-lo.signed.signed.pdf |
  | đợt 8 / 2026 | 7-10 Jun 2026 | tb-kq-qtmt-nuoi-tom-nuoc-lo-dot-8.2026.signed.signed.pdf |
  | đợt 9 / 2026 | 14-17 Jun 2026 | tb-ccts-ket-qua-qtmt-nuoi-tom-nuoc-lo-dot-9.2026.signed.signed.pdf |
  | đợt 11 / 2026 | 12-14 Jul 2026 | tb-ccts-ket-qua-qtmt-nuoi-tom-nuoc-lo-dot-11.2026.signed.pdf |
  | đợt 12 / 2026 | 1-3 Aug 2026 | tb-ccts-ket-qua-qtmt-nuoi-tom-nuoc-lo-dot-12.2026.signed.signed.pdf |
  Rounds 10 exists per sonnmt article (not found as file). Rounds 1-3 (Jan-Apr?) and rounds after 12 (Aug-Dec) not found. Cadence roughly 1-3 weeks.
- 23 sites (commune as printed in the notice, i.e. after the 2025 merger): Kênh 30/4 (Hiệp Thành); Kênh Xáng (Vĩnh Trạch); Kênh Cái Cùng (Vĩnh Hậu); Kênh Chùa Phật (Vĩnh Hậu); Kênh Gò Cát (Long Điền); Kênh Hộ Phòng (Long Điền); Kênh 9000 (Hồng Dân); Cửa biển Gành Hào (Gành Hào); Sông Bạc Liêu (Bạc Liêu); Kênh Trường Sơn (Hiệp Thành); Kênh số 3 and Kênh Mương 7 (Vĩnh Hậu); Ngã 3 Vàm Đầm (Tân Tiến); Sông Đầm Dơi (Đầm Dơi); Sông Cái Đôi (Phú Tân); Ngã 3 Vàm Đình (Phú Mỹ); Cống Đá kênh 4 Hòa Mỹ (Hưng Mỹ); Lương Thế Trân; Sông Cái Đôi Vàm; Sông Đường Chéo/Đường Kéo (Tân Ân); Kênh Xáng Độ Cường (Hòa Thành, Trần Phán); Sông Thị Tường (Hưng Mỹ); Kênh Xáng Tân Hưng.
- Area it adds: former Bạc Liêu (Hòa Bình, Đông Hải, Giá Rai side channels, Bạc Liêu river) and the east/south Cà Mau peninsula (Đầm Dơi, Cái Nước, Cái Đôi, Gành Hào). KTTV national bulletin has only Gành Hào and Sông Đốc for Cà Mau and nothing for Bạc Liêu, so this is the first measured Bạc Liêu coverage.
- Values (‰, spot): Gành Hào mouth 27 (10-13 May), 23 (7-10 Jun), 24 (12-14 Jul), 25 (1-3 Aug). Kênh Cái Cùng 25, 19, 20, 17. Sông Bạc Liêu 18, 8, 5, 6. Rainy-season drop is large (Ngã 3 Vàm Đầm 31 -> 19).
- Years: 2026 files found. Programme per sonnmt page: "2021-2025: 131 sampling rounds (3,537 samples)", salinity range 0.1-29.8‰ at source-water sites. Those older bulletins were not found online by search.
- Licence: none stated (government notice). Treat as public official information; cite the issuer. Not CC.
- Caveats: spot sample on one day, not a max; station coordinates not given (names + commune only; coordinates would need geocoding); file names are irregular; signed PDFs with template-blank issue dates.
- Quote (<=15 words): "Kết quả quan trắc chất lượng nước phục vụ vùng nuôi tôm nước lợ" (round 9 PDF).
- Same series, 2025 files (opened): Cà Mau source-water notices for 27 upstream sites (west/U Minh side: Sông Rạch Rập, Vàm Cái Tàu, Cái Tàu, Kênh Hội, Tắc Thủ, Trẹm, Chắc Băng, Bảy Háp, Gò Công, Cửa Lớn, Cái Ngay, Nhưng Miên, Rạch Tàu, Rạch Gốc, Ông Đốc...) are NOT usable as values: they print only ranges per group.
  - đợt 5/2025 (31 Jul 2025): "27-29‰" for 8 named rivers as a group; https://storage-vnportal.vnpt.vn/cmu-khdn/5342/Vanban/signed-signed-thong-bao-kq-quan-trac-moi-truong-nuoc-dot-5.pdf
  - đợt 15/2025 (9-10 Oct 2025): https://storage-vnportal.vnpt.vn/cmu-khdn/5342/Vanban/signed-signed-thong-bao-kq-quan-trac-moi-truong-nuoc-dot-15.pdf (ranges only)
  - đợt 20-22/2025 (đợt 22 sampled 28 Nov 2025): .../signed-signed-tb-ccts-kq-qtmt-nuoc-dia-ban-tinh-ca-mau-dot-22-2025.pdf (ranges only; 20 and 21 not opened, per search snippet)
  - Verdict: not machine-usable per site.
- Program description page (opened): https://sonnmt.camau.gov.vn/thuy-san/ket-qua-thuc-hien-nhiem-vu-quan-trac-canh-bao-va-giam-sat-moi-truong-trong-nuoi-trong-thuy-san-t-291881 ("Hệ thống bản tin quan trắc được cập nhật định kỳ").
- Cà Mau Sở NN&MT weekly reports (e.g. https://storage-vnportal.vnpt.vn/cmu-khdn/5342/Vanban/signed-signed-tuan-43.pdf, 22 Oct 2025): opened; NO station salinity. tuan-05 / tuan-11 / tuan-12 not opened (per search snippet).

### Overlap check with a peer-reviewed paper
- Trần Trung Giang et al. 2021, "Chất lượng nước trong khu vực nuôi tôm tỉnh Bạc Liêu", Tạp chí KH Đại học Cần Thơ 57 (Fisheries): https://ctujsvn.ctu.edu.vn/index.php/ctujsvn/article/download/3891/3881 (opened, OK). Monthly first-week morning high-tide samples, one year (calendar years not stated), HANNA HI9828 field meter; stations BL1 Sông Nhà Mát, BL2 Kênh Chùa Phật, BL3 Kênh Cái Cùng, BL4 Kênh Gò Cát, BL5 Sông Gành Hào. Site means 14.2 to 22.5‰ ("trung bình thấp nhất là 14,2‰ và trung bình cao nhất là 22,5‰"). The same channels (Chùa Phật, Cái Cùng, Gò Cát, Gành Hào) are in the Cà Mau notice, so the paper gives a cross-check/seasonal shape for them. Licence not seen on the page; journal is open access (not verified).

---
## B. Quản Lộ-Phụng Hiệp system (Cà Mau, Cần Thơ ex-Sóc Trăng/Hậu Giang canals)

1. Viện Kỹ thuật Biển (ICOE) forecast bulletins "Giám sát, dự báo chất lượng nước trong hệ thống công trình thủy lợi Quản Lộ - Phụng Hiệp".
   - URLs (from search): https://marinemekong.com/forecast-bulletins/86/download (Kỳ 6, 12/06/2026) and https://marinemekong.com/forecast-bulletins/92/download (Kỳ 8, 26/06/2026). WebFetch OK. Weekly, 7-day forecast window.
   - Stations QL1-QL13: QL1 front of Cầu Sập sluice (Hòa Bình, Cà Mau), QL2 Vĩnh Phong canal, QL3 Phó Sinh sluice (Giá Rai), QL4 Chủ Chí sluice (Hộ Phòng canal), QL5 Láng Trâm canal, QL6 Cà Mau sluice (end of QLPH), QL7 Ninh Thạnh Lợi canal head, QL8 behind Ninh Quới boat lock, QL9 Cống Đá sluice (Ngã Năm, Cần Thơ), QL10 end of Ngan Dừa canal, QL11 Cộng Hòa canal, QL12 Phong Thạnh Tây canal, QL13 Mỹ Phước sluice (Mỹ Tú, Cần Thơ).
   - Form: forecast min-max ranges in ‰ only; the two issues opened contain NO measured salinity ("Giá trị dự báo được trình bày dưới dạng khoảng (min-max)"). Not a measured source. Licence: none stated. Site home https://marinemekong.com/ shows a "Trạm chất lượng nước" layer and a "Bản tin dự báo" link; no bulletin index or archive years seen.
2. Peer-reviewed station table: Phạm Thị Thu Ngân et al. 2023, "Đánh giá diễn biến chất lượng nước tại hệ thống thủy lợi Quản Lộ - Phụng Hiệp", Tạp chí KH&CN Thủy lợi 79: https://vjol.info.vn/index.php/vawr/article/download/93036/78664 (opened). 12 fixed points QL01-QL12 behind sluices, 2015-2022, sampled about every 14 days at spring tide, lab analysis; salinity is one of the parameters. The text gives sampling counts, not the series (per search snippet for the rest). Licence not stated. Would add ex-Sóc Trăng/Hậu Giang/Cà Mau canal history only if the authors share the table.
3. Nhân Dân feature (opened): ICOE has monitored since 2014 four systems (Dầu Tiếng, Quản Lộ-Phụng Hiệp, Tứ giác Long Xuyên, Cái Lớn-Cái Bé); "Các bản tin chất lượng nước được cập nhật trên hệ thống WebGIS". No URL. https://nhandan.vn/special/tu-nhung-ban-tin-chat-luong-nuoc-den-la-chan-mem-bao-ve-bon-he-thong-thuy-loi-trong-diem-phia-nam/index.html
4. Sóc Trăng notice 276/TB-SNN (25 Dec 2024, https://sonnptnt.soctrang.gov.vn/SiteFolders/snnptnt/4714/276-TB-SNN.pdf): WebFetch OK. Forecast text only, names Hậu River, Mỹ Thanh and Quản Lộ-Phụng Hiệp stations; no values. Shows `sonnptnt.soctrang.gov.vn` is fetchable by WebFetch (not by sandbox curl).

---
## C. SIWRP/SRHMC weekly bulletin (vawr.org.vn)

- Pattern (from search results): `https://vawr.org.vn/Upload/DUBAO-CANHBAO/ĐBSCL/NGUỒN NƯỚC/bantintuan<N>-dubaonguonnuoc-<D>_<M>_<YYYY>[a].pdf`; seen for 2022 (e.g. 12_5_2022a) and 2023 (6_4_2023, 23_3_2023, 25_5_2023...). Nothing found for 2024-2026.
- Opened: 12 May 2022 and 6 Apr 2023. Phụ lục 3 "Cập nhật và dự báo độ mặn lớn nhất một số trạm chính": daily max, unit not printed (inferred g/l), 7-8 stations (An Thuận, Cầu Quan, Trà Vinh, Gò Quao, Vàm Kênh, Mỹ Hóa, Đại Ngãi in 2022; Vàm Giồng, Trà Vinh, Mỹ Hóa, Cầu Quan, Gò Quao, Đại Ngãi, Xẻo Quao (7M), Kim Quy (11M) in 2023). The "12/05" column is an update, the rest are forecasts. No Cà Mau or Bạc Liêu station. Xẻo Quao and Kim Quy: location not stated in the bulletin (do not assume Cà Mau). Little new beyond KTTV, only 1 day of measured value per issue.
- Licence: none.

---
## D. Peer-reviewed / open data

| Source | URL | Access | Years / form | Stations | Licence | Use |
|---|---|---|---|---|---|---|
| Predicting future salinity variability in the Ca Mau Peninsula due to Climate Change (E3S Web Conf. 2024) | https://researchonline.ljmu.ac.uk/21722/1/Predicting%20future%20salinity%20variability%20in%20the%20Ca%20Mau%20Peninsula%20due%20to%20Climate%20Change.pdf | OK | Feb-Mar 2005, ~2-hourly, max/mean not given | Mỹ Thanh, Gành Hào, Sông Đốc, Xẻo Rô (source SIWRP, not explicitly attributed) | no data statement; paper licence not checked | calibration data only, not available |
| Eslami et al., Dynamics of salt intrusion in the Mekong Delta (ESurf 9, 953, 2021) | https://esurf.copernicus.org/articles/9/953/2021/ | OK (first 100k chars) | 2016 moving-boat surveys on Định An and Trần Đề channels 1 and 9 Apr 2016, every 3 km, 1 m depth; Đại Ngãi and Cầu Quan 2-hourly | Định An, Trần Đề channels; Đại Ngãi | article CC BY 4.0; data: "personal communication with SRHMC and SIWRP", no dataset link seen | one-off 2016 profile, no download found |
| GFZ Sơn Đốc 1996-2016 | https://b2find.eudat.eu/dataset/bc48e088-0396-5b16-b53f-f5853d8975dc | OK | already known | Sơn Đốc (Bến Tre) | CC BY 4.0 | already known, not southern |
| Trần Việt Dũng et al. 2025, Cái Lớn-Cái Bé farming systems by salinity | https://vawr.org.vn/Upload/BaibaoKH/tran-viet-dung-88-2025.pdf | OK | no measured table | cites "Số liệu mặn tại các trạm giám sát": Bắc Hồng Dân, Ngã 3 Chắc Băng, Bình Tốt, Xà Phiên, Thuận Hòa | none | station names only |
| Đoàn Văn Huế et al. 2022, Tắc Thủ works vs Cà Mau peninsula | https://vawr.org.vn/Upload/BaibaoKH/doan-van-hue-75-2022.pdf | OK | MIKE11 simulation only | CB1, CB4 (Chắc Băng) | none | no measured data |
| Trần Ngọc Hải et al., CTU-RAS shrimp pilot, Cà Mau (CTU J. Sci. 62(3B), 2026) | https://ctujsvn.ctu.edu.vn/index.php/ctujsvn/article/download/8150/5209/33979 | OK | 2024, measured every 14 days; tank means (shrimp tanks 29.75 +/- 3.50 at Cà Mau city, 31.71 +/- 2.29 Năm Căn, 5.83 +/- 4.02 U Minh) | 3 pilot farms, no coordinates | none | not a river series; do not use |
| Tiền Hải Lý et al. 2024, shrimp pollution in Sóc Trăng (VJST 66(6)) | https://vjol.info.vn/most/article/download/98635/83302 | OK | single 2022 sample, no salinity | - | - | nothing |
| Dryad doi:10.5061/dryad.mcvdnckg3 (Kumar & Park 2026) | https://datadryad.org/dataset/doi:10.5061/dryad.mcvdnckg3 | OK | Delft3D model outputs | no stations | "licensed for reuse" | model, reject |
| Zenodo 4772967 (projection salinity data), Zenodo 15653696 (soil salinity + NDWI 2000-2023) | https://zenodo.org/record/4772967 ; https://zenodo.org/records/15653696 | NOT opened (per search snippet) | model projections / satellite soil | - | - | model/soil, same class as already rejected |
| Mendeley fm996rrfyz, Zenodo 4771261 | known | - | - | - | - | already known |

No open, downloadable, station-level measured salinity dataset for Cà Mau, Bạc Liêu, Hậu Giang or the Trần Đề/Định An coast was found beyond what the repo already holds.

---
## E. Official national networks and 4 g/l line distances

1. KTTV bulletin (known). Opened 20 Apr 2026 issue to check coverage: https://kttv.gov.vn//upload/thuyvan1/2026/4/20/dbqg_xman_20260420_1500.pdf lists 28 stations. In the focus area: Gành Hào 28.4 and Sông Đốc 29.8 (Cà Mau), Long Phú 14.7 (Trần Đề mouth), Đại Ngãi 5, Trần Đề 18.2, Thạnh Phú 1 (K. Như Gia), "Sóc Trăng" 1.4 (K. Maspero) under Cần Thơ, Trà Kha 8.2 and Cầu Quan 3.2 (Định An mouth). No Bạc Liêu or Hậu Giang station. Table "Chiều sâu ranh mặn 4‰ tại các cửa sông chính": Hậu 30-40 km (11-20 Apr, observed), Cái Lớn 30-40 km; there is no per-river line for Gành Hào, Mỹ Thanh or Cà Mau peninsula rivers.
2. DWRM monthly report: blocked (see top). From a news interview opened (https://mae.gov.vn/toan-canh-du-bao-xam-nhap-man-vung-dbscl-20854.htm, 27 Jan 2026): measured 4 g/l reach 36-40 km in Mekong estuaries 15-17 Jan 2026 and about 18 km on Cái Lớn/Cái Bé on 19 Jan 2026 (quote: "Ranh mặn 4g/l cao nhất đã vào sâu từ 36-40km"). Ranges only, no Cà Mau or Bạc Liêu rivers, one-off.
3. Tổng cục Môi trường periodic surface-water network (workshop slides, CTU, 3 Dec 2021; https://mekong.ctu.edu.vn/images/upload/tailieu/thongtinkhoahoc/Tai_lieu_hoi_thao/Hoi_thao_Living_Delta/Quan_trac_nuoc_nuoc_mat_DBSCL.pdf, WebFetch OK after redirect from dragon.ctu.edu.vn): points per province Cà Mau 52 (4 times/year), Bạc Liêu 18 (2/yr), Sóc Trăng 19 (12/yr), Hậu Giang 44 (6/yr), Cần Thơ 38 (4/yr, plus automatic stations). Station names only in map images; salinity not confirmed as a parameter. Data are in provincial "báo cáo hiện trạng môi trường" (not found open). Low value for monthly seasons.
4. Hậu Giang news (https://vov.vn/xa-hoi/man-tang-cao-dot-bien-trong-dot-trieu-cuong-giua-thang-3-nay-o-hau-giang-post1160426.vov, opened): weekly salinity by locality "Long Mỹ and Vị Thanh 4.5-5.4‰ (Cái Lớn/Chắc Băng), Châu Thành/Ngã Bảy 0.2-0.5‰"; agency and station not named; only news-grade. Other Hậu Giang news items are per search snippet only (nhandan.vn/post-795823, post-796168, plo.vn/post-789927).
5. Cà Mau 4 g/l news item: Lao Động https://news.laodong.vn/xa-hoi/man-xam-nhap-sau-60km-ca-mau-chu-dong-ung-pho-1659820.ldo (opened: fetch returned only a cookie-reload stub, no content). Per search snippet only.
6. An Giang AGIA bulletins (Rạch Giá/Cái Lớn/Cái Bé side): known, not in scope.

---
## F. Gaps and recommendations
- Best new source: Cà Mau notices (A). They fill former Bạc Liêu and the Đầm Dơi/Cái Đôi/Gành Hào canals with measured spot values, but only 2026 (rounds 4-12 found) are online, with irregular file names and no coordinates.
- No salinity source found for Hậu Giang stations (only news) or for a per-year 4 g/l line on the Cà Mau peninsula.
- Quản Lộ-Phụng Hiệp stations QL1-QL13 have names and sluices but only forecast values online (marinemekong.com). Measured series are in ICOE's WebGIS, not located.
- Nothing found for Sóc Trăng's own provincial monitoring (sonnptnt.soctrang.gov.vn works in WebFetch; the 2025 shrimp calendar notice has no values). Báo Sóc Trăng daily bulletins (Dù Tho, Mỹ Thanh) per the repo notes remain the only route.
