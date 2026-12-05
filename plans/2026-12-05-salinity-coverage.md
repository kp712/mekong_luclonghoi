# Salinity Coverage of the Whole Map: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Colour more of the 6-province salt map with credible data: reported 4‰ reach (fresh beyond it), more measured stations, and a labelled estimate along rivers, without changing any place's salt level, months, scores or text.

**Architecture:** Measured stations stay the only source for a place's numbers (`salinity.at`). New map-colour layers ship in `sites.json` as data the client paints: a fresh bound (`salt_fresh`), extra measured stations (merged into `salinity.DATA` as bulletin-like entries), and virtual estimate points along rivers (`estimates`, same shape as `stations`). A coverage report measures what each step adds, and gates the model layer.

**Tech Stack:** Python 3 (`pipeline/`, plain `test_*` functions), vanilla JS (`docs/app/vn.js`), Node UI check (`tools/ui_check.js`).

**Spec:** `research/salinity-coverage.md` (sources, access tests, blocked URLs), `plans/2026-12-05-salinity-coverage-handoff.md` (rules), `CLAUDE.md` (data rules). Ken's picks on 5 Dec 2026: model layer = along-channel interpolation (the Eslami grid has only 2030–2050 scenario runs); approved sources = bulletin 4‰ lines + fresh by distance, Cà Mau shrimp notices, KTTV Nam Bộ max-salinity maps; means = keep max, relabel, pilot measured means from GFZ Sơn Đốc, no fixed ratio.

## Global Constraints
- A place's salt level, salt months, card scores and text come only from measured stations. Layers 2 and 3 are map colour only, labelled "reported limit" or "estimate", never "reading".
- Never show model or map values as measured readings. Say where every number comes from.
- Every user-facing string has EN and VI. Saved keys keep the `mre-` prefix.
- Seasons 1999–2026 (`salinity.SALT_SEASONS`); one season gives Low confidence; "salt months" need 4‰ in at least 2 seasons.
- `salinity.SALT_KM = 25`: a station colours its surroundings only within 25 km.
- Tests: `python3 pipeline/test_build.py`; phone check: `node tools/ui_check.js <names>`. Rebuild: `python3 pipeline/build.py` (commit any `docs/data/` diff).
- New fetchers decide staleness from file contents, never file times. Python edits of Vietnamese text use `encoding="utf-8"`.
- One PR per phase on a `claude/*` branch: draft, ready, merge; merge needs the full 40-character head SHA. Commit and PR text end with the attribution lines from the session reminder; no model names in commits, code or PRs.

## Review Focus
1. A cell inside a station's 25 km circle and beyond the fresh bound: the station colour wins (Task 3).
2. Data on disk with no `limits` (old bulletins, or the fetch not yet run): no fresh layer and no crash (Tasks 1, 3).
3. Mouth coordinates are approximate (about 10 km): the fresh test uses a 1.1 margin so an error never claims "fresh" too close to the sea (Task 3).
4. A month with no reading at one end of a river segment gives no colour, never 0‰ (Task 7).
5. Spot samples outside Dec–Apr mistaken for a season peak: they must carry the partial caveat and never set a level alone (Task 5).
6. A hand-transcribed map value above the national bulletin's 10-day maximum for the same station and days: the test fails the transcription (Task 6).

## File Structure
- Create `pipeline/limits.py` (parse the bulletin's 4‰ reach text, fresh bound), `pipeline/river_mouths.json` (hand-kept, approximate), `pipeline/coverage.py` (share of each province by layer), `pipeline/rivers.py` (virtual estimate points), `data/raw/salinity_namb_maps.json` and `data/raw/salinity_camau_notices.json` (hand-typed, with source URLs).
- Modify `pipeline/fetch_salinity_vietnam.py` (store `limits` and each station's km from the mouth), `pipeline/fetch_salinity_open.py` (monthly means from GFZ), `pipeline/salinity.py` (`max_reach`, load extra sources, `estimates`), `pipeline/build.py` (export `salt_fresh`, `estimates`; reword peak text), `docs/app/vn.js` and `docs/app/strings.js` (paint and key), `tools/ui_check.js`, `pipeline/test_build.py`, `SOURCES.md`, `research/README.md`.

---

## Phase 1: reported limits and fresh by distance (one PR)

### Task 1: Parse the 4‰ reach text from the bulletins
**Files:**
- Create: `pipeline/limits.py`, `pipeline/fixtures/kttv_limits_20240420.json` (page text of the 20 Apr 2024 bulletin, same shape as `kttv_forecast_20260531.json`)
- Modify: `pipeline/fetch_salinity_vietnam.py` (`main`, `extract_measured_table`), `pipeline/salinity.py`, `pipeline/test_build.py`
**Interfaces:**
- Produces: `limits.parse_limits(pages: list[dict]) -> list[dict]`, items `{"rivers": [str], "lo": int, "hi": int}` (km of the 4‰ line from the mouth); `[]` when the block is absent. `bulletins[date]["limits"]` in `salinity_kttv_vietnam.json`. `salinity.max_reach(db=DATA) -> int | None`: the largest `hi` over all stored bulletins, `None` if none carry `limits`.
- [ ] **Step 1: Write the failing tests** in `test_build.py`: `test_limits_parse` loads `kttv_forecast_20260531.json` and asserts the six items (`["Vàm Cỏ Đông","Vàm Cỏ Tây"] 30–40`, `["Cửa Tiểu","Cửa Đại"] 15–20`, `["Cổ Chiên"] 12–17`, `["Hàm Luông"] 22–25`, `["Hậu"] 20–27`, `["Cái Lớn"] 25–30`) and that `parse_limits([{"text": "no block", "tables": []}]) == []`; `test_max_reach` asserts `salinity.max_reach(dict(salinity.DATA, bulletins={}))` is `None` and equals 40 for one bulletin with that fixture's limits.
- [ ] **Step 2: Run** `python3 pipeline/test_build.py` and confirm both fail (`limits` missing).
- [ ] **Step 3: Implement** `limits.parse_limits` with one regex over the text after "Chiều sâu ranh mặn 4‰" (`Sông A, B: Phạm vi xâm nhập mặn lo-hikm`), and `salinity.max_reach`. In `fetch_salinity_vietnam.main` store `limits` from `pdfplumber` page text for every downloaded bulletin (the loop already visits all of them, so old dates are filled on the next run). Also make `extract_measured_table` return the km column ("K/c đến cửa biển") as a third tuple element and write it to `salinity_vietnam_summary.json` per station (`"km"`); update its one caller.
- [ ] **Step 4: Save the 20 Apr 2024 fixture** (needs `kttv.gov.vn`; the cloud proxy refused it on 5 Dec 2026, so run it where reachable or read the PDF through Ken's PC browser) and add the assertion `Vàm Cỏ` `hi == 120` to `test_limits_parse`.
- [ ] **Step 5: Run the tests** (all pass), then `python3 pipeline/fetch_salinity_vietnam.py` where `kttv.gov.vn` is reachable; if not, leave the backfill to the data Action and say so in the PR.
- [ ] **Step 6: Commit** `git add pipeline data && git commit` (attribution lines).

### Task 2: Coverage report
**Files:** Create `pipeline/coverage.py`; Modify `pipeline/test_build.py`
**Interfaces:**
- Consumes: `salinity.bulletin_stations`, `salinity.DATA`, `make_outlines.inside`.
- Produces: `coverage.shares(db=salinity.DATA, extra_points=(), fresh_km=None) -> dict[province_id, {"station": float, "fresh": float, "estimate": float, "gap": float}]` (fractions of 0.02° grid cells inside the province; a cell counts once, station first, then estimate, then fresh). `python3 pipeline/coverage.py` prints it as a table.
- [ ] **Step 1: Write the failing test** `test_coverage_today`: with no extras, `shares()` station fractions equal the handoff numbers within 0.03 (`tay_ninh` .35, `dong_thap` .31, `an_giang` .30, `vinh_long` .76, `can_tho` .52, `ca_mau` .34) and every row sums to 1.0.
- [ ] **Step 2: Run** and confirm it fails; **Step 3: Implement** the grid sampler (one pass per province, haversine to stations); **Step 4: Run**, pass.
- [ ] **Step 5: Record** the table in `research/salinity-coverage.md` under "Province share" (replace "not computed"), then commit.

### Task 3: Paint the fresh bound
**Files:** Create `pipeline/river_mouths.json` (about 15 approximate mouth points, each with a note and `"approximate": true`, placed at the inland-most plausible point of the outlet); Modify `pipeline/build.py`, `docs/app/vn.js`, `docs/app/strings.js`, `tools/ui_check.js`, `pipeline/test_build.py`
**Interfaces:**
- Consumes: `salinity.max_reach`.
- Produces: `sites.json["salt_fresh"] = {"km": round(1.1 * reach), "reach": reach, "mouths": [[lat, lon], ...], "src": {"en": str, "vi": str}}` or `None` when `max_reach` is `None`. In `vn.js`, cells with no station within `D.salt_km` and farther than `salt_fresh.km` from every mouth are painted the lowest salt colour with a hatch, and the key gains one row.
- [ ] **Step 1: Write the failing tests:** `test_salt_fresh_in_build` (with the 120 km fixture bulletin: `km == 132`, 15 mouths, `src` has both languages; with `bulletins` lacking `limits`: `salt_fresh is None`), and a `ui_check` check `fresh`: the key shows the text `saltFresh` in EN and VI, no page error, no sideways scroll.
- [ ] **Step 2: Run both**, confirm failure. **Step 3: Implement** `build.py` export; in `paint()` of `vn.js` add the fresh pass after the station pass (`clipImage` colour callback returns the hatch colour when the cell is outside every circle and beyond the bound). Strings: EN "Beyond the farthest 4‰ reach reported in KTTV bulletins (2024–2026): under 4‰, not a reading", VI equivalent. Note in the key that this layer is colour only.
- [ ] **Step 4: Run** `python3 pipeline/build.py`, the Python tests and `node tools/ui_check.js layers fresh`; take a shot with `node tools/shot.js` and check Tây Ninh north.
- [ ] **Step 5: Re-run `coverage.shares` with `fresh_km` and write the gain in the PR description** (measured result with the 1.1 margin and mouth slack: +18 points for Tây Ninh, 0 elsewhere (a rough check without them gave +36); written to provinces.json, not sites.json; An Giang, Đồng Tháp, Cần Thơ and Cà Mau keep gaps of 37–66% that only stations can fill). Commit, open the PR, merge.

---

## Phase 2: wording and the means pilot (one PR)

### Task 4: Relabel, and measured means from GFZ Sơn Đốc
**Files:** Modify `pipeline/build.py:744-749`, `SOURCES.md`, `pipeline/fetch_salinity_open.py`, `pipeline/test_build.py`
**Interfaces:**
- Produces: `fetch_salinity_open.monthly_stats(csv_text: str) -> dict[int, dict[int, dict]]`: season year → month → `{"mean": float, "max": float, "readings": int, "days": int, "days_over": {"1": int, "2": int, "4": int}}` (days with at least one reading above the threshold, over days with any reading). Written under `Sơn Đốc` → `monthly_stats` in `salinity_open_series.json`. No UI uses it yet.
- [ ] **Step 1: Write the failing tests:** `test_peak_wording` (no `average peak` or `station average peak` in `sites.json` EN text; the replacement is "typical highest reading", VI "độ mặn cao nhất thường gặp"); `test_monthly_stats` on a 6-line synthetic CSV (`DATETIME;SALINITY [g/l]`, semicolons) asserting one month's mean, max, readings, days and `days_over["4"]`.
- [ ] **Step 2: Run**, confirm failure. **Step 3: Implement** the reword in `build.py` and `monthly_stats`; wire it into `main`. Fix `SOURCES.md` line 179: the Sóc Trăng table's "mean" is the mean of yearly maxima.
- [ ] **Step 4: Run** the fetcher where `datapub.gfz.de` is reachable (blocked in the cloud on 5 Dec 2026); compute each month's mean/max ratio and record it in `research/salinity-coverage.md` under "Means vs maxima". Do not add any UI.
- [ ] **Step 5: Run tests, rebuild, commit, PR, merge.**

---

## Phase 3: more measured stations (one PR per source)

### Task 5: Cà Mau shrimp-water notices, only if the dry-season rounds exist
**Files:** Create `data/raw/salinity_camau_notices.json`; Modify `pipeline/salinity.py` (`load`, `bulletin_stations`), `data/raw/kttv_stations.json`, `pipeline/test_build.py`
**Interfaces:**
- Produces: notices merged into `db["bulletins"]` as entries `{"url": str, "readings": {site: ppt}, "spot": True}` keyed by the sampling end date; sites with approximate coordinates in `kttv_stations.json` (`"approximate": true`, source = OSM Nominatim, same as the other stations).
- [ ] **Step 1: Gate.** From Ken's PC browser find the notice index (try `sonnmt.camau.gov.vn` "Tin vắn" and `khuyennongcamau.vn`) and the rounds for January–April 2026 (rounds 1–3 were not found). If no round before May exists, stop and record it in the research note: the May–August rounds cannot show a peak.
- [ ] **Step 2: Write the failing test** `test_camau_spot`: the new sites appear in `salinity.stations()`, each view is `partial`, no site's level rests on a `spot` entry alone (a site with only spot entries has one season and Low confidence), and nothing outside the 23 sites changed.
- [ ] **Step 3: Type** the rounds into the JSON (site, round, sampling dates, ‰, PDF URL); **Step 4: implement** the merge and the partial rule; **Step 5: run** tests, `coverage.shares`, rebuild, commit, PR, merge.

### Task 6: KTTV Nam Bộ max-salinity maps (2020–2024)
**Files:** Create `data/raw/salinity_namb_maps.json`; Modify `pipeline/salinity.py` (`load`), `data/raw/kttv_stations.json`, `pipeline/test_build.py`
**Interfaces:**
- Produces: map readings merged into `db["bulletins"]` as `{"url": <image URL>, "readings": {station: ppt}}` keyed by the period's last day (e.g. `2024-03-25`).
- [ ] **Step 1: Pick the maps** (one peak-period map per dry season 2020–2024 from `kttv-nb.org.vn/index.php/thong-tin-kttv/han-man`; start with the 20–25 Mar 2024 map, `images/_Han-Man/2024/03/25/p2.jpg`). Open each image at full size in Ken's PC browser, zoom into regions and read every label twice; list unreadable points as absent, never guessed.
- [ ] **Step 2: Write the failing test** `test_namb_vs_bulletin`: for every station in both the 2024-03-25 map and the national bulletins of 2024-03-20/31, the map value is at most the bulletin's value for that station (a map covers 5–6 days inside a 10-day maximum). Also: no station name appears twice under two spellings.
- [ ] **Step 3: Type** the readings and coordinates (OSM Nominatim, `approximate: true`); **Step 4: implement** the merge; **Step 5: run** tests, `coverage.shares`, rebuild, commit, PR, merge.

---

## Phase 4: the estimate along rivers (gated)

### Task 7: Virtual estimate points along rivers
**Gate:** after Tasks 5 and 6, run `coverage.shares` with a prototype of this task. If the estimate adds under 5 points to every province's coverage, stop, record the numbers in the research note and do not build the UI; the remaining gap then needs stations, not a model.
**Files:** Create `pipeline/rivers.py`; Modify `pipeline/salinity.py` (`load` also reads `salinity_vietnam_summary.json`), `pipeline/build.py`, `docs/app/vn.js`, `docs/app/strings.js`, `tools/ui_check.js`, `pipeline/test_build.py`
**Interfaces:**
- Consumes: station `river` and `km` (from `salinity_vietnam_summary.json`) and coordinates from `kttv_stations.json`.
- Produces: `rivers.estimate_points(db, step_km=5.0) -> list[dict]`: points along each river's chain of stations (ordered by `km`), between two consecutive stations only (no extrapolation past the last station; the repo holds no sluice data, so only stations of the same river are joined and sluice zones such as Cần Chong stay uncoloured), shaped like `salinity.stations()` entries plus `"estimate": True`, with `typical` and `elnino` `monthly` values interpolated linearly in km; a month where either end has no reading gives no entry for that month. `sites.json["estimates"]` and `sites.json["est_km"] = 10`. `vn.js` paints them as extra points with a 10 km circle and the key text "Estimate between two stations on the same river, not a reading".
- [ ] **Step 1: Write the failing tests:** `test_estimate_points` (a synthetic db with two stations on one river, 20 km apart, 4‰ and 10‰ in March: the midpoint reads 7‰; a point past the last station does not exist; a month missing at one end yields no value), and a `ui_check` check `estimate` (key row present in EN and VI).
- [ ] **Step 2: Run**, confirm failure. **Step 3: Implement** `estimate_points`, the build export and the paint. **Step 4: Run** all tests, `node tools/ui_check.js layers fresh estimate`, shots. **Step 5: Leave-one-station-out check:** for each station with two river neighbours, predict its March value from them and record the errors in the research note; if the median error is over 5‰, drop the layer and say so. Commit, PR, merge.

---

## Self-review
- **Spec coverage:** Layer 1 (Tasks 5, 6), layer 2 (Tasks 1, 3), layer 3 and the Eslami decision (Task 7), means (Task 4), coverage numbers (Task 2). A blocked-URL list stays in the research note.
- **Not planned (YAGNI):** a farmer-facing mean, a mean/max ratio, a Vĩnh Long XMAN fetcher (4 issues online), Rynan and MRC requests, An Giang `AGIA_MAN` files (names unguessable), Eslami grid display.
- **Risks:** `kttv.gov.vn` and `datapub.gfz.de` were refused from the cloud on 5 Dec 2026, so Tasks 1 and 4 need a reachable runner for the data step; the data Action has never run (it needs the two settings and the Earthdata secrets in the handoff). Image transcription (Task 6) is manual and error-prone; the bulletin cross-check catches only overshoot, not undershoot.
