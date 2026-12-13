# Cà Mau pin search (12 Dec 2026)

Serving KTTV stations in Cà Mau: Sông Đốc (9.04 N 104.83 E) and Gành Hào (9.03 N 105.42 E), each 22 seasons (1999-2018 from Trần Thị Kim et al. 2025 plus 2024-26 bulletins). The rest are window stations (Cà Mau shrimp-water notice, Nam Bộ map) and never serve a pin.

`appeears.py find-hls` on an 11 x 11 grid per candidate:

| Candidate (centre) | Station | Rice points | Notes |
|---|---|---|---|
| Trần Văn Thời (9.07, 104.95) | Sông Đốc 13 km | 19 of 121 | peak 0.75-0.84, low -0.15 to 0.25 |
| Cái Nước (9.0, 105.03) | Sông Đốc 19 km | 1 of 121 | shrimp ponds and water |
| Đầm Dơi (9.0, 105.25) | Gành Hào 19 km | 0 of 121 | water 14-91% |

Not tried: Thới Bình, U Minh and Cà Mau city, all more than 25 km from either station (Sông Đốc 34 km, 36+ km), so they would be capped at Low.
Pin `tran_van_thoi` at 9.08 N 104.95 E. Result: rice2 and rice_shrimp Medium, rice3 Low.
Sources: upland, Nhân Dân 17 Mar 2025 (pumpkin, 70 days, over 400 M₫ on 5 ha, over 700 ha of upland crops in Trần Hợi, Khánh Bình Đông, Khánh Hưng). Rice calendar, Cà Mau notice 94/TB-SNNMT of 6 Oct 2025: wave 2 (15 Nov-24 Dec) covers Trần Văn Thời, Khánh Hưng, Khánh Lâm, Khánh An 100%. No summer-autumn dates, so no `local` months. Also seen: Cà Mau notice lists Vĩnh Lợi in waves 1-3 (partial), too mixed to use for the Vĩnh Lợi pin.
Open-Meteo's daily limit blocked fetch_seasonal in the cloud; the point was read in Ken's Chrome.

## Calendars (12 Dec 2026)
Cà Mau Department of Agriculture and Environment notices (storage-vnportal.vnpt.vn/cmu-khdn/5342/Vanban/): 23/TB-SNNMT rice-shrimp (`lich-thoi-vu-lua-tom.pdf`), 94/TB-SNNMT winter-spring 2025-26 (`signed-signed-thong-bao-lich-thoi-vu-lua-dong-xuan-6.10.pdf`), 186/TB-SNNMT summer-autumn 2026 (`thong-bao-huong-dan-lich-thoi-vu-lua-he-thu-13.4.signed.pdf`), 353/TB-SNNMT autumn-winter 2026 (`thong-bao-huong-dan-lich-thoi-vu-thu-dong-17.7.2025-.signed.pdf`, file name misleading).
- Trần Văn Thời: winter-spring sown 15 Nov-24 Dec (100%), summer-autumn 15 May-25 Jun (100%), no autumn-winter wave; rice-shrimp wave 1 (20 Aug-15 Sep). Used as `local.tran_van_thoi` on rice2 and rice_shrimp.
- Vĩnh Lợi: winter-spring in all three waves (part each: 1 Oct-1 Nov, 15 Nov-24 Dec, 25 Dec-25 Jan), summer-autumn wave 2 (before 20 Jun), no autumn-winter. Shares unknown, so no calendar.
- Trà Vinh: tracu/snnptnt/congbao.travinh.gov.vn PDFs (2023 calendars exist) fail from the cloud and from Ken's Chrome (error page). Vĩnh Long's 2026 autumn-winter plan (mae.gov.vn) has four province-wide waves (5-25 Jul, 5-25 Aug, 5-25 Sep, 1-15 Oct) and no area detail. Bến Tre: nothing found for 2025-26.
- Effect on the card: rice2 salt score 2.6 to 3.8, water 1.3 to 1.8, confidence unchanged (Medium).

## Trà Vinh and Bến Tre calendars (13 Dec 2026)
- Vĩnh Long province (merged with Trà Vinh and Bến Tre since 1 Jul 2025) publishes its sowing frames on baovinhlong.com.vn (reachable from the cloud; nongnghiepmoitruong.vn copies are 403). Winter–spring 2025-26 (15 Oct 2025): four waves, 11-26 Sep (1,055 ha), 1-31 Oct (8,177 ha, mostly former Bến Tre and part of former Vĩnh Long), 14 Nov-16 Dec (53,875 ha) and 24 Dec-10 Jan (41,930 ha), the last two mostly former Vĩnh Long and Trà Vinh; former Trà Vinh 61,509 ha, former Bến Tre 7,481 ha, former Vĩnh Long 36,047 ha. Summer–autumn 2026 (24 Feb 2026): 23 Mar-12 Apr (21,733 ha), 21 Apr-11 May (37,513), 21 May-10 Jun (42,943), 19-30 Jun (4,853), province-wide with a note that salt-risk areas sow earlier or later. Autumn–winter 2026 is four province-wide waves (5 Jul-1 Oct).
- Used: `local.cau_ke` on rice2 (Dec-Mar and May-Aug). Not used for Ba Tri: its winter–spring wave is October (sow) so Nov-Feb, which is the Sóc Trăng default already, and the summer–autumn frame has no former-Bến Tre split. Vĩnh Lợi: still the Cà Mau notice 94 with no shares.
- Dead ends: tracu/snnptnt/congbao.travinh.gov.vn PDFs give a 502 or reset from the cloud (checked again).

## Ba Tri and Vĩnh Lợi calendars, second look (13 Dec 2026, read in Ken's Chrome)
No `local` calendar added for either pin; nothing here gives months a card could use.
- Vĩnh Lợi, Cà Mau notice on winter-spring 2026-27 (Báo NN&MT, d834657): three waves (2-20 Oct, 21 Oct-20 Nov, 21 Nov-25 Dec). Vĩnh Lợi sows part of waves 1 and 2 and is not listed in wave 3, so unlike 2025-26 (all three waves) the split moves from year to year with El Niño. No shares in either year, so one fixed set of months would be a guess.
- Ba Tri, Báo NN&MT d376826 (Feb 2024): sowing on the 10th day of the 10th lunar month (late Nov 2023), first fields harvested by mid-Feb, the late fields about a month behind. Thanh Niên 3 Mar 2024: all harvested by 2 Mar. Both are the 2023-24 El Niño year, when Bến Tre told farmers to skip autumn-winter and sow early, so they are not a typical year. Bến Tre's autumn-winter 2024 notice (d401279) is a small separate crop (716 ha, sown 27 Sep-10 Oct). No summer-autumn report found.
- Result: Ba Tri winter-spring (Nov-Feb) matches the Sóc Trăng default already; Vĩnh Lợi stays on it too.

## Thới Bình / U Minh coverage (13 Dec 2026)
No long salt record exists for either area, so a pin there would read Low (distant estimate, capped). Distances from the two serving stations: Thới Bình (9.37 N 105.11 E) about 47 km from Sông Đốc and 51 km from Gành Hào; U Minh (9.42 N 104.98 E) about 45 km from Sông Đốc. Both fall in the 25-50 km "distant estimate" band, so every card is capped at Low.
- Observed series: the Cà Mau shrimp-water notices already give a Thới Bình window station, but only for the months they read, with a few seasons, and by rule they never serve a point.
- Papers found are models, not records: the MIKE 11 Cà Mau Peninsula study (Nguyen et al., E3S Web Conf. 496, 03002, 2024, LJMU repository) validates at four stations and publishes no series; a TCKHTV 2023 paper (747) is about water level. The preprints.org copy and the vjol.info.vn PDF download did not open (403 and a download), so they were not read.
- The Cái Lớn-Cái Bé sluices make Thới Bình and U Minh fresh-managed, which a model fill cannot show; an observed Thới Bình record would have to come from the Cà Mau hydromet service.
- Result: nothing to add. A pin there would stay Low and would need a data request to Đài KTTV Cà Mau for a Thới Bình or Cà Mau-city salinity series.

## U Minh pin (13 Dec 2026, Ken chose "Add a Low pin anyway")
- find-hls around Thới Bình town (9.37 N 105.10 E): 0 of 121 points rice. Around Tân Lộc (9.30 N 105.07 E): 2 of 121, both at 9.25-9.26 N 105.03 E, which lies in the old U Minh district (geoBoundaries), not Thới Bình.
- 9.26 N 105.03 E failed the full-record HLS test (dip 0.37, limit 0.35); 9.25 N 105.03 E passes (peak 0.79, dip 0.28). The 3-season find-hls number is not enough: check the full-record dip before fetching NDVI and HLS-VI.
- Salt: Sông Đốc 31.7 km (22 seasons) is a distant estimate, so rice2, rice3, rice-shrimp and salt-tolerant are all Low. The pin stays Low until a measured series nearer U Minh exists.
- Seasonal outlook read in Ken's Chrome again (Open-Meteo 429 from the cloud).
