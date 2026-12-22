# Every Delta commune on the map: build plan (Stage 2)

Spec: https://claude.ai/artifact/E4nE45QDwA2igPYkCJ2XGW (Stage 2, approved by Ken, 22 Dec 2026). Aim: February 2027.

## Settled by Ken
- The map is the Mekong Delta only, islands included: 555 communes (the 591 of the six provinces minus 36 of old Tây Ninh). New commune and province names only.
- Each commune gets its own numbers. Flood months are fitted into crop plans before the picker launches; the farmer can switch them off (dyked field).

- A month floods when a quarter of the commune's rice land is under water (card, 22 Dec).

## Waiting
- Salt station per commune, by water source: a list grouped by station for Ken to approve.

## Order of work
1. **Communes and outlines.** Done (PR #132). `pipeline/make_communes.py` from OCHA COD-AB admin2 (the old HDX address in `make_outlines.py` no longer works). A lazy-loaded outline file (about 80 KB gzip). Test: 555 unique codes.
2. **Flood months.** `pipeline/floods.py` from the working scripts in project files `flood-cutoff/` (`rz.py`, `zonal2.py`). Mendeley `kpftzmsyyz` v2, CC BY 4.0. Raster value 1 = water (2 = mixed, not used); land use 6-9 = rice. August to December, mean of 2015-2020. Under 2 km² of rice = no flood data (117 communes; an area, because the maps are 232 m to 2017 and 500 m from 2018). Test: Vĩnh Hưng floods 9-11, Ba Tri never. Saved shares: `data/raw/floods.json`.
3. **Weather** (done: `pipeline/fetch_cells.py` -> `data/raw/cell_weather.json.gz`; ET0 within 0.2% of the API at the pins, hot days a few percent fewer). Still to do in this step: rain and soil. The Open-Meteo API cannot do this: ERA5-Land has 322 grid cells over the Delta and the free daily limit allows about a dozen full records. Read them from Open-Meteo's open archive on AWS (`s3://openmeteo/data/copernicus_era5_land/`, reachable from the cloud). First check one pinned point against the API values. ERA5 (0.25°) has 78 cells. CHIRPS and SoilGrids per commune as now.
4. **Numbers per commune.** A full place record is 5.5 KB without cards and a pin's is 83 KB, so do not precompute cards for 555. Store a compact record and compute cards in the browser with `score.js` (parity test exists). Target under 300 KB gzip, loaded only on the map or for a saved field.
5. **Salt.** Station by water source, or none. Where the map's fresh rule holds, no rice-shrimp card.
6. **Picker.** Province, then commune; search; "use my location". Saved fields move to the commune they sit in.
7. **Floods in plans.** A plan with a crop in a flood month is marked as not fitting; a switch turns that off.

Not yet settled in detail: greenness history per commune (one AppEEARS request for all farmland points).
