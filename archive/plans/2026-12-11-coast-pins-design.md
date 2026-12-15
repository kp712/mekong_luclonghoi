# Coast next door: two new pins (Bạc Liêu, Trà Vinh) first, Cà Mau and Bến Tre after

Design, 11 Dec 2026. Status: written for Ken's approval; nothing is built.

## Intent and why
Ken asked what would do the most good for the app now, and chose "cover more of the Delta". Today the Delta map shows weather, rain, soil and five rotation cards for all 14 former provinces, but a farmer can only create a field, get Today, the to-do list and a plan on the 5 Sóc Trăng pins. Every card at the other 14 places is Low confidence (no 30 m satellite check, no local planting window), and the last 17 PRs were design-critique polish that has stopped moving the score (25 to 29 of 40). The coast next door (Bạc Liêu, Cà Mau, Trà Vinh, Bến Tre) has the same salt-versus-rotation problem, the richest salt record outside Sóc Trăng, and rotations that mostly fit. Reader: a farmer on their own phone, Vietnamese first, same as today.

## Goals
- A farmer in the Bạc Liêu or Trà Vinh coast creates a field and gets the same Today, Season, Plan and Data screens as a Sóc Trăng farmer, from a pin that passes the same rice test.
- Cards at a new pin can reach Medium or High confidence, because the pin sits within 25 km of a KTTV station and on rice at 30 m.
- Stage 2 (Cà Mau, Bến Tre) is the same recipe, started only after stage 1 is merged and looks right.

## Non-goals
- No new rotations, crops or scoring rules. Calendars may differ per area, but only where a cited local source says so (decision 3).
- The upper delta (Đồng Tháp, An Giang), Kiên Giang and Tây Ninh are untouched.
- The 14 existing place cards on the Delta map stay as they are.
- No analytics, sharing or feedback features (a different thread of work).

## Anti-goals (failure even if it technically works)
- A Sóc Trăng farmer sees any change in their numbers, order of cards or screens.
- A new pin that is a town, water or shrimp pond pixel but looks rice-like, or whose cards are capped Low by a distant station.
- Sóc Trăng wording left on screens that now cover other provinces (tagline, README, "five areas").

## Constraints (from CLAUDE.md and DESIGN.md)
- A pin must be rice at 30 m (HLS peak >= 0.7, dip < 0.35, water <= 10%); `test_build.py` fails otherwise. Find it with `appeears.py find-hls <pin>` and check candidates on Esri imagery before `--apply`.
- Salt comes from the nearest KTTV station within 25 km; 25 to 50 km caps every card at Low (`far_km`). So a pin farther than 25 km from a station defeats the goal.
- Everything bilingual; saved settings via `Prefs`; no text under 14px; red never on straw; new offline files in `sw.js` PRECACHE; bump the cache name.
- Cloud sandbox: `*.gov.vn` sites are unreachable (Trà Vinh's calendars are on `travinh.gov.vn`); Earthdata and AppEEARS are reachable and the login is in the environment; `rasterio` must be installed for `fetch_hlsvi.py`.
- Edit Vietnamese text with Python `encoding="utf-8"`, never `perl -pi`.

## Approaches considered
1. **Real pins, two first (chosen by Ken).** One entry per area in `SITES`; every fetcher, the map, planner, Today and outlook already follow that list. Cost: per pin, a rice search, a greenness fetch (about 13 minutes each), a district outline for the map, and a local calendar check. Reaches Medium confidence. Two first shows whether the local calendars fit before committing to four.
2. Real pins, all four at once. Same recipe, bigger single PR, and Cà Mau's rice-shrimp calendar is the hardest to verify. Rejected by Ken.
3. Open the planner to the 14 existing places. Fast, but every card stays Low, Today has no greenness chart, and the app carries a second, weaker kind of area. Rejected by Ken.

## Decisions
Ken's: coast next door first; real pins; two first, then the other two.

My calls (marked so Ken can reject them):
1. **Which two.** Bạc Liêu and Trà Vinh, because they have the longest salt records (25 and 21 seasons). Bạc Liêu is now part of Cà Mau province and Trà Vinh part of Vĩnh Long, so the pins sit under those two provinces.
2. **Where.** Rice, within 25 km of a serving KTTV station. Only the 27 bulletin and table stations serve a point; the Nam Bộ map and Cà Mau notice stations are window stations and never do (`salinity.WINDOW_FROM`). My first pass counted those and chose Phước Long (a window station 5 km away; the nearest serving one, Gò Quao, is 41 km, so every card would have been capped Low). Corrected on 11 Dec: Bạc Liêu is **Giá Rai** (Gành Hào, a serving station, is about 21 km away; the Cà Mau notice lists Giá Rai communes as 100% rice–shrimp) and Trà Vinh is **Trà Cú** (Trà Kha station 7 km). The builder picks the exact pixel with `find-hls` and must confirm `far_km` is empty.
3. **Calendars (Ken chose per-area calendars, 11 Dec).** A pin may carry its own months for a rotation, but only with a cited local source (the same rule as `calendar_sources` today); without one it inherits the Sóc Trăng timing and the card says so. Shape (my call, after reading the code): the existing `local` block on a rotation in `rotations.json` (today it holds per-pin upland crops and a sourced line) may also carry `months`, a bilingual `calendar` and `sources`. `build.py` applies it once at the top of `card()`, so every scorer and every card field uses the pin's months, and the Plan Lab, Today and Season (which all start from the pin's cards) follow without JS changes. The one global yardstick stays fixed: `rice3` (the water baseline `BASE`) may not be overridden, and `rot_profit` in `builder.js` is untouched; only `write_builder`'s per-pin water table reads the local months. First known case: Cà Mau's official rice-shrimp notice (23/TB-SNNMT, 21 Jul 2025) sows rice 20 Aug to 15 Sep and harvests late Dec to Jan, against the app's Aug to Nov rice then shrimp. Official planting windows by province still go in `planting_windows.json`.
   Order (my call): plumbing first, as its own PR, with the guard that every Sóc Trăng number, card and order stays byte-identical in `sites.json`; then the pins and their sourced overrides.
4. **Picker.** Same planner map, zoomed to fit all pins; the area list is grouped under the farmer's former province (Sóc Trăng, Bạc Liêu, Trà Vinh), which is how farmers name themselves, not under the merged province (Cần Thơ, Cà Mau, Vĩnh Long). Each `SITES` entry gets a `former` id; `PROVINCES[].areas` is derived from it instead of hand-listed.
5. **Wording.** The tagline "Ven biển Sóc Trăng" becomes "Ven biển Đồng bằng sông Cửu Long"; README and the area-count text follow.

## What the builder must touch
- `pipeline/sites.py`: two new `SITES` entries; add their ids to `areas` of `ca_mau` and `vinh_long` in `PROVINCES`.
- Data per pin: `fetch_era5`, `fetch_soil`, `fetch_chirps`, MODIS (`appeears.py`), `fetch_hlsvi`, `fetch_seasonal` (it exits 1 if any pin fails). Salt needs no fetch (`salinity.at`).
- `docs/app/districts.js`: the pre-2025 district outline for each new pin (geoBoundaries ADM2; the file has no generator yet). `docs/app/map.js` has a hard-coded `BBOX` fallback and reads outlines by pin id: check it fits.
- `build.py` line 1110 draws "the 5 Sóc Trăng areas" inside the Delta map; confirm the new pins appear there. Text that says five or Sóc Trăng only: `strings.js`, README, `test_build.py` (counts of pins).
- Per-area calendars: `pipeline/rotations.json` (`_readme` line), `build.py` (`card()` and the water table in `write_builder`), tests. `score.js` parity (`test_score_parity`) already checks every pin's cards against their own months. Add a `test_*` that a pin with a local calendar scores on its own months, one without is unchanged, `rice3` cannot be overridden, and an override needs sources.
- `docs/app/app.js`: area list, dock and add-field select are built from `DATA.sites`; group by province.
- Rebuild (`build.py`), then `test_build.py`, pyflakes, `ui_check` at 320 and 360 wide with 7 pins and in English, plus screenshots; bump the `sw.js` cache.

## Done means
- `test_build.py` green, including the rice test for both new pins; pyflakes clean; `ui_check` green; no sideways scroll at 320.
- Both new pins: salt station within 25 km, no `far_km`, at least some cards Medium or better; Sóc Trăng cards identical to before the change (diff `sites.json` for the five old pins).
- Two PRs for stage 1 (plumbing, then pins), each merged by the standing rule. Plumbing PR: `sites.json` for the five Sóc Trăng pins identical before and after.
- Every override has a source line, EN and VI, shown on the card like other sources; none without one.

## Risks
- The rice test may fail for every candidate near a station; then widen the grid or relax the station limit, and tell Ken instead of shipping a capped pin.
- Trà Vinh's official calendar is behind `travinh.gov.vn`; reading it may need Ken's PC browser. Without a source, Trà Vinh cards inherit the Sóc Trăng timing and say so; per-area calendars are only as good as what we can cite.
- Per-area months touch scoring, the water baseline and the Plan Lab export, so this is the riskiest part; `ui_check` and `test_score_parity` guard it, and `rx.js`, `lab.js` have no Node tests.
- `app.js` has no browser-rule tests, so the area list change is guarded only by `ui_check`.
- The AppEEARS search and the greenness fetch can be slow or time out; they resume.
