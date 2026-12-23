# Domain glossary

The project's own words. Use them in code, docs and reviews.

- **Area (pin):** one of the 11 preset planning places (`sites.SITES`, `docs/data/sites.json`), each on rice at 30 m. Farmers now pick a **commune** (555, `docs/data/communes/`); an old pin id opens its commune.
- **Province:** one of the new provinces since July 2025 that the map covers (`sites.PROVINCES`). Its numbers are averages of its province points; its salt is always "unknown".
- **Former province / province point:** a pre-2025 province inside a Province, with one data point at its former capital (`places` in `provinces.json`).
- **Scored:** a point that gets rotation cards (the Mekong Delta's former provinces and former Long An). The others show weather only.
- **Rotation:** one of the 5 cropping patterns in `pipeline/rotations.json` (3 rice crops, 2 rice crops, rice–shrimp, rice + upland crop, salt-tolerant rice).
- **Card:** a rotation scored for one place and one view: five scores, confidence, profit, water and the evidence behind them.
- **Plan:** a 12-month calendar of crop codes: `R` rice, `T` salt-tolerant rice, `S` shrimp, `U` upland crop, `-` rest. A card's plan is its `months`; the Plan Lab lets users paint their own.
- **Scores:** water, weather & salt (`salt`), soil, pests and income, each 1–5 (higher is better). `build.py` is the source of record; `docs/app/score.js` gives the same results in the browser (`test_score_parity`).
- **Confidence:** High / Medium / Low for a card, from the evidence behind it (`build.confidence`).
- **View:** typical year or El Niño year (Dec–Feb RONI of 0.5 or more (NOAA's Relative Oceanic Niño Index)).
- **Station:** a KTTV river or canal salinity station. A point's salinity comes from its nearest station within 25 km; from 25 to 50 km it is a distant estimate (Low confidence); beyond that none.
- **Estimate ring:** the lighter colour on the salt map within 50 km of a station that has a reading that month. Always labelled an estimate.
- **Model fill:** the paler colour on the salt map for every cell no reading, fresh rule or 50 km estimate reaches (`pipeline/salt_model.py`). A fitted value with a stated error, never a reading; October–December show three bands only. Grey now shows only while `salt_model.json` is missing.
- **Fresh rule:** a cited reason a place is fresh with no reading: beyond the longest reported 4‰ reach in the dry season, or in July to November on the Mekong side (`wet_rule.json`). Colour and estimate only, never a measured value.
- **Cell state:** what colours one cell of the salt map in one month and view, in this order: a reading within 25 km, a fresh rule, an estimate ring, the model fill, else none. Decided once in Python (`pipeline/salt_cells.py`, planned in `archive/plans/2026-12-06-salt-cells.md`); the browser only paints it.
- **Salt months:** months that reached 4‰ or more in at least 2 dry seasons at the station.
- **Bare months / field calendar:** months when the fields are usually bare (MODIS or HLS greenness below 0.3); bare February–April raises the upland and salt-tolerant cards one confidence level.
