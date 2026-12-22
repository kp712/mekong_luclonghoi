# Commune picker and floods in plans (steps 6 and 7 of `2026-12-22-commune-map.md`)

Not merged until Ken has seen screenshots (coordinator, 23 Dec). Branch `claude/project-thread-7ir900`.

## Approach
The app keeps working on `DATA.sites`. A picked commune is loaded from its own file and pushed into the same lists
(`DATA.sites`, `SITES_JSON.sites`, `RX.DATA.sites`), so the dashboard, planner and cards need no second code path.
The 11 old areas stop being listed; their data stays in `sites.json` for the sources and the salt card's samples.

## Tasks
1. **Data.** `build.py` writes `docs/data/communes/<pcode>.json` (the `commune_places` record plus `flood_months`,
   `water` = station, river, km for the salt card). Its sources join `sites.json` `sources`. `salt_now.json` gains
   `stations` (newest max and forecast per station) and `moved` (old area id -> commune of its pin).
2. **Load a commune.** `load.js` `Areas.load(pcode)`: fetch, shape with the same `app()` / `rx()` code (ndvi may be
   null), push. At start, load the communes of saved fields; a saved field on an old area moves to `moved[id]`.
3. **Picker.** Province, then commune; search without accents; "use my location" (point in `communes.json` rings).
   Area lists show the farmer's own communes plus a button to the picker. Planner map draws the commune outline.
4. **Salt where no station reads the water** (Ken, 23 Dec). Of 270 such communes: 116 past the farthest reported salt count as
   fresh ("none reported"); 38 borrow the nearest station within 25 km (low confidence); communes within 10 km of an institute
   sampling point show its latest sample. The other 116 say "no salt data", never fresh.
5. **Floods.** A plan with rice or an upland crop in a flood month is marked "floods" and ranks after those without;
   a per-field "dyked field" switch turns it off. No flood data: say so.
6. **Checks.** `tools/check.sh`, `node tools/ui_check.js` for the touched checks, a new `commune` check, phone and
   desktop screenshots for Ken.

## Left out until Ken asks
Satellite greenness per commune (needs one AppEEARS run), 3-month rain outlook per commune, Plan Lab for communes.
