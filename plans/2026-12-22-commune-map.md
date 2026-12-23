# Every Delta commune on the map: build plan (Stage 2)

Spec: https://claude.ai/artifact/E4nE45QDwA2igPYkCJ2XGW (Stage 2, approved by Ken, 22 Dec 2026). Aim: February 2027.

## Settled by Ken
- The map is the Mekong Delta only, islands included: 555 communes (the 591 of the six provinces minus 36 of old Tây Ninh). New commune and province names only.
- Each commune gets its own numbers. Flood months are fitted into crop plans before the picker launches; the farmer can switch them off (dyked field).

- A month floods when a quarter of the commune's rice land is under water (card, 22 Dec).

## Order of work
The picker and the flood warnings (steps 6 and 7) are planned in `2026-12-23-commune-picker.md`.

1. **Communes and outlines.** Done (PR #132). `pipeline/make_communes.py` from OCHA COD-AB admin2 (the old HDX address in `make_outlines.py` no longer works). A lazy-loaded outline file (about 80 KB gzip). Test: 555 unique codes.
2. **Flood months.** `pipeline/floods.py` from the working scripts in project files `flood-cutoff/` (`rz.py`, `zonal2.py`). Mendeley `kpftzmsyyz` v2, CC BY 4.0. Raster value 1 = water (2 = mixed, not used); land use 6-9 = rice. August to December, mean of 2015-2020. Under 2 km² of rice = no flood data (117 communes; an area, because the maps are 232 m to 2017 and 500 m from 2018). Test: Vĩnh Hưng floods 9-11, Ba Tri never. Saved shares: `data/raw/floods.json`.
3. **Weather, rain, soil.** Done. Weather from Open-Meteo's open archive (`pipeline/fetch_cells.py` -> `data/raw/cell_weather.json.gz`; ET0 within 0.2% of the API at the pins, hot days a few percent fewer). Rain and soil: `pipeline/fetch_land.py` -> `data/raw/commune_land.json.gz`.
4. **Numbers per commune.** Done in code: `build.commune_places` gives each commune a full record through the same Python rules as a province point (no second copy of the card text in JS). A record is under 25 KB gzip; the picker step writes one file per commune and loads it on demand (about 47 MB of files in the repo).
5. **Salt.** Station by water source, or none. Done: `pipeline/commune_salt.json` (`match_salt.py`, approved by Ken 23 Dec), read by `build.commune_places`. No rice-shrimp card where the map's fresh rule holds or past the farthest salt reported on the commune's river (the second part: coordinator's call, 23 Dec; Ken can reverse it before the picker ships).
6. **Picker.** Province, then commune; search; "use my location". Saved fields move to the commune they sit in.
7. **Floods in plans.** A plan with a crop in a flood month is marked as not fitting; a switch turns that off.

Not yet settled in detail: greenness history per commune (one AppEEARS request for all farmland points).
