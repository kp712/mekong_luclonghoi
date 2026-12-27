# January and February salt readings: public sources (searched 27 Dec 2026)

Ken chose "Search public sources only" (card, 26 Dec 2026): no data request.

## Found: Cần Thơ's automatic stations, live
- `https://quantrac.cantho.gov.vn/` (Trung tâm Quan trắc tài nguyên và môi trường TP. Cần Thơ). No login. Readings every 30 minutes.
- `api/latest.php` gives all stations; `api/history.php?station_code=…&parameter_code=DOMAN&hours=24|72|168` gives a series (send the page's Referer and `X-Requested-With: XMLHttpRequest`). Both answered from the cloud. Cổ Cò returned an empty history.
- 10 salinity stations with names, addresses and coordinates: `data/cantho-live-salinity.json` (27 Dec, 05:30). Five are in former Sóc Trăng (Mỹ Thanh 15.5‰, Cổ Cò 11.3‰, Long Phú/Đại Ngãi 1.7‰, Sông Đinh 0.6‰), the rest former Hậu Giang and Cần Thơ (0.1-0.3‰).
- No licence or terms are stated on the page. Not yet tried from GitHub Actions.
- In the app since 27 Dec 2026 (Ken's card): `pipeline/fetch_cantho.py`, `cantho` in `pipeline/salt_stations.json`. The tide moves a station by several ‰ in a day (Cổ Cò 0 to 11.4‰ on 26–27 Dec), so the app keeps the day's highest.

## Already in the app, and runs in January and February
Institute weekly forecast (SIWRR), Tiền Giang company daily report, SIWRP and Viện Kỹ thuật Biển samples, the Vĩnh Long weekly draft, the national KTTV bulletin once it starts (20 January in 2025, 10 March in 2026).

## Checked, nothing to use
- `angiang.gov.vn` daily `agiatvhn` bulletins (January and February 2026 issues opened): water levels, no station salinity. Same as 5 Dec.
- `ctythuyloibentre.com` (Bến Tre irrigation company): salt files stop at 2019-2020.
- `snnmt.vinhlong.gov.vn` (Vĩnh Long bulletin PDFs): 403 from the cloud. `nongnghiepvinhlong.vn` links them.
- `quantrac.<province>.gov.vn` for Vĩnh Long, Cà Mau, An Giang, Đồng Tháp, Tây Ninh: no answer.
- Vĩnh Long's Bến Tre company says it watches 70 points (Tuổi Trẻ, 10 Dec 2026); no public readings page found.
