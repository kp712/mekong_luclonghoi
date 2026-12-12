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
