# Open salinity datasets Ken found (22 Dec 2026)

Asked: are these worth adding to the app, with Rynan set aside? Raw quotes: `data/salinity-alternatives-quotes.md`.

| Dataset | What it is | Verdict |
|---|---|---|
| [Open Development Vietnam, saline intrusion CSV](https://data.vietnam.opendevelopmentmekong.net/dataset/saline-intrusion-in-the-southern-region-vietnam) | 30 KTTV stations, 10-day maxima, 1 Jan to 31 Mar of 2021 and 2022, from nchmf.gov.vn. CC BY-SA | Added, 22 Dec (Ken's choice) |
| [Zenodo 15653696](https://zenodo.org/records/15653696) | Dry-season soil salinity GeoTIFFs 2000-2023 | No: soil, not water; one Landsat band through a curve fitted on Trà Vinh soil samples |
| [NướcGPT, Gates Open Research 2025](https://doi.org/10.21955/gatesopenres.1117194.1) | A not-peer-reviewed poster about a chatbot | No: no data |
| [Zenodo 20003854](https://zenodo.org/records/20003854) (found while checking, not on Ken's list) | Monthly 30 m surface salinity maps 2015-2025, CC BY 4.0 | No: reads far below station maxima, eastern river branches only |

## Open Development CSV

- 60 rows, 444 readings. Two 2022 columns are empty (21-28 Feb, 21-31 Mar); some 2022 river names are wrong; some Year cells are blank.
- Against the Sóc Trăng paper's table: 7 of 10 station-years identical. The other 3 are lower, explained by April peaks or the empty February column.
- Has Đồng Tâm (2021 only) and Xẻo Rô, added later the same day with the official positions of Decision 289 (Ken's choice), map colour only: serving places from Đồng Tâm's one season removed Vĩnh Long's estimate.
- At Cầu Nối it reads 6.8‰ and 3.2‰ on 10 and 28 Feb 2022, where the hand-typed KTTV Nam Bộ maps read 14.3‰ and 11.4‰. The map value is the one used.
- Added as extra bulletin readings: no salinity level changes. Gành Hào, Cầu Quan, Sơn Đốc and Sông Đốc salt months move to start in January, which changes Giá Rai, Cầu Kè, Ba Tri, Trần Văn Thời and U Minh (also some province points). 3 of 132 plan rankings change (site × year type × goal × brackish water).
- Why January is missing now: the 2024 and 2026 January-February bulletins are not online, so those months have one season only.
- Rule kept with it: the file may add a salt month, never drop one. Without that, Tân An's El Niño view would have gone from March-May to March only.
- Licence: CC BY-SA, while the app's content is CC BY 4.0. Keep the file separate with its own licence line. Whether numbers derived from it count as an adaptation is a legal question not settled here.

## Satellite maps (Zenodo 20003854)

Map value at each station's point against that station's highest bulletin reading of the month:

| Year | Pairs / stations | Station mean | Map mean | Months at 4‰ or more the map also showed |
|---|---|---|---|---|
| 2024 | 54 / 18 | 14.5 | 6.0 | 32 of 51 |
| 2025 | 80 / 16 | 14.5 | 4.6 | 31 of 74 |

Correlation is good (r 0.85 to 0.86). Part of the gap is expected: the maps look like monthly averages, and ours are maxima. No Cà Mau, Bạc Liêu or Kiên Giang coverage, nothing after 2025.
