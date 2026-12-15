# Whole-delta, 12-month salinity map: implementation plan

> **For agentic workers:** use superpowers:executing-plans (or subagent-driven-development) to run this task by task. Steps use `- [ ]`.

**Goal:** the Mekong salt map colours every part of the 6 provinces in all 12 months, and every colour says what it rests on: a reading, a labelled estimate, a cited fresh rule, or "no reading".

**Architecture:** four colour states in strict precedence per cell and month: (1) a station reading this month within 25 km; (2) a cited fresh rule; (3) a faded estimate from a station reading this month within 50 km; (4) grey "no reading". The same 25–50 km estimate also serves province points, always Low confidence. The blue placeholder goes away: blue appears only where a station read under 1‰.

**Tech stack:** Python pipeline (`pipeline/salinity.py`, `limits.py`, `coverage.py`, `build.py`), `docs/app/vn.js` + `strings.js`, `tools/ui_check.js`.

**Spec:** this file ("Decisions"), plus `research/salinity-coverage.md` and `plans/2026-12-05-salinity-coverage.md`.

## Why the map looks the way it does today (measured 6 Dec 2026)
- Measured monthly readings exist only for Jan–May (El Niño view: Mar–May). June to December have none. `RX.Model.profile` gives 0 for a month that is not a salt month, and the colour ramp starts at blue, so the 7 months with no data read as fresh water without a source.
- Gap share (cells beyond 25 km of a station, minus the fresh bound), by reach: 25 km: Tây Ninh 45%, Đồng Tháp 66%, An Giang 65%, Cần Thơ 41%, Vĩnh Long 14%, Cà Mau 22%. At 50 km: 26%, 46%, 41%, 4%, 1%, 1%. At 75 km: 5%, 16%, 13%, 0, 0, 0.
- The KTTV national bulletin appears only for January–May. Wet-season leads: DWRM monthly 4‰ reports, An Giang weekly water bulletin (Sept 2025), Cà Mau shrimp-water rounds (Nov 2025 and 2026), SIWRR weekly bulletins (to June), GFZ Sơn Đốc Jul–Sep (dropped by the fetcher).

## Decisions (Ken, 6 Dec 2026)
1. A month with no reading: use readings where found; inland, a pale "fresh" colour backed by a cited rule that salt intrusion is a dry-season issue; the coast stays grey. If Task 1 finds no citable rule, wet months are grey everywhere.
2. Colour reaches 50 km from a station, shown lighter and labelled an estimate.
3. Order: data hunt first, then one PR with everything.
4. The 50 km estimate and the fresh rule feed the map, the place panels, salt months and card scores. Measured readings always win. An estimate is always Low confidence, may raise or lower, and its text names the source and the distance.

**Not asked, decided here (change if Ken disagrees):** the Nam Bộ map stations (4–14 day windows, they understate peaks) still never serve a point, so a point's estimate uses only bulletin and table stations; they do colour the faded ring, in their window months only. Former Kiên Giang points keep "no estimate" (`CLAUDE.md` data rules, soil-map dead end); only the map colour reaches there.

## Global constraints
- Never show an estimate or a rule as a measured reading; every colour has a key line (EN and VI). House rule from `CLAUDE.md`.
- All user text bilingual. Vietnamese text edits use `encoding="utf-8"`.
- The 6 new-province averages stay "unknown"; former Long An is scored, former Tây Ninh is weather only.
- Old saved data without the new keys must not crash the page.
- A fetcher decides staleness from file contents, never file times.
- One PR, branch `claude/*`: draft, ready, merge with the full 40-character SHA. Commit and PR text end with the attribution lines; no model names.

## Review focus
1. A cell within 25 km of a station that reads this month shows the station colour even where a fresh rule would also apply (coast of Cà Mau, Bến Tre mouths).
2. A wet month with no source never shows blue; a station that read under 1‰ in a month still shows blue.
3. El Niño view: a month read only in typical years has no El Niño reading, so it falls to the lower states, not to a profile value.
4. A point 26–50 km from a station gets an estimate at Low confidence; at 20 km it is unchanged; at 51 km it has none; the 6 new-province averages stay unknown.
5. Map-window stations colour only their months, and never serve a point.
6. Data on disk with no wet rule: no fresh-rule layer and no crash.

## File structure
- Create `research/salinity-wet-season.md`, `pipeline/wet_rule.json` (hand-kept: months, inland distance from the coast, source with quote).
- Modify `pipeline/salinity.py` (read months, 50 km estimate), `pipeline/limits.py` (`wet_fresh`), `pipeline/build.py` (export, confidence cap), `pipeline/coverage.py`, `pipeline/test_build.py`, `docs/app/vn.js`, `docs/app/strings.js`, `tools/ui_check.js`, `SOURCES.md`, `README.md`, `CONTEXT.md`, `CLAUDE.md` (data rules), `docs/sw.js` only if a file is added to the app.

---

### Task 1: Wet-season data hunt (Ken's PC browser)
**Files:** Create `research/salinity-wet-season.md`, `pipeline/wet_rule.json`, fixtures under `pipeline/fixtures/` or `research/data/`. Extend `pipeline/fetch_salinity_open.py` only if the GFZ Jul–Sep months turn out usable.
**Produces:** a go/no-go for each source (months, form, licence, stations, province share), and `wet_rule.json` `{"months": [7..11], "km": <inland distance from the coast>, "source": {"title", "url", "quote"}}` or no file.
- [ ] **Step 1:** Open, in this order, and record access, years, form and licence for each: DWRM monthly reports (4‰ reach for Jul–Nov), An Giang weekly bulletin (`10bantin-tuan10dbnn-20250904.pdf`), Cà Mau rounds 20–21 of 2025 and the 2026 rounds, SIWRR weekly bulletins for June, the GFZ Sơn Đốc record for Jul–Sep (why does `monthly_stats` drop them?). Time-box: one session.
- [ ] **Step 2:** Find one citable statement of wet-season salinity extent (peer-reviewed or agency): where the 1‰ or 4‰ line sits in Jul–Nov and which rivers or coast stay brackish. Record the quote.
- [ ] **Step 3:** Write `research/salinity-wet-season.md` (verdict per source). Write `wet_rule.json` only if Step 2 gives a rule; otherwise note "no rule: wet months grey everywhere". Add any new measured readings the same way as the Nam Bộ maps (typed JSON with a test against the bulletins).
- [ ] **Step 4:** Commit.

### Task 2: Which months a station really read
**Files:** Modify `pipeline/salinity.py`, `pipeline/build.py`, `pipeline/test_build.py`.
**Produces:** `salinity.read_months(db, name) -> list[int]` (0-based months with any bulletin, table or typed reading in any season, window stations only their own months); each entry of `salinity.stations()` gains `read: list[int]`.
- [ ] **Step 1:** Write `test_read_months`: for a bulletin station `read` equals the months where `station_monthly` is non-null in either view; for a Nam Bộ map station it equals its window months; no station lists Jul–Dec while no reading exists there.
- [ ] **Step 2:** Run `python3 pipeline/test_build.py`; expect the new test to fail.
- [ ] **Step 3:** Implement `read_months` as the union of `station_monthly` non-null months over both views, and add `read` in `kttv_stations`.
- [ ] **Step 4:** Run the tests; pass. Commit.

### Task 3: 50 km estimate for points, Low confidence
**Files:** Modify `pipeline/salinity.py` (`SALT_EST_KM = 50`, `kttv_salinity`, `no_estimate`, `forecast_at` unchanged), `pipeline/build.py` (`confidence`, export `salt_est_km`), `pipeline/test_build.py`.
**Interfaces:** consumes `nearest_station` (already skips window stations). `kttv_salinity` returns, for `SALT_KM < km <= SALT_EST_KM`, the same dict plus `far_km: float`; its note starts "Estimate from the nearest KTTV station, {name}, {km} km away (over 25 km: Low confidence)." in EN and VI. `build.confidence` returns Low with a reason when `sal.get("far_km")`.
- [ ] **Step 1:** Write `test_far_estimate`: with a modified `salinity.DATA`, a point 20 km out equals today's output; 40 km out has `far_km == 40` and confidence Low in both views; 60 km out is `no_estimate`; a new-province average is still unknown; Kiên Giang points are still unknown.
- [ ] **Step 2:** Run it; expect failure.
- [ ] **Step 3:** Implement. Keep the former-Kiên-Giang and "only one kind of year" exits as they are. Update the "over 25 km" wording in `no_estimate` to 50 km.
- [ ] **Step 4:** Run all tests (`test_province_average_salt`, `test_kttv_salt_months`, parity). Fix goldens that change only where a point moved from "no estimate" to Low. Commit.

### Task 4: The wet-season fresh rule
**Files:** Modify `pipeline/limits.py`, `pipeline/build.py`, `pipeline/test_build.py`. Skipped if Task 1 produced no `wet_rule.json`.
**Interfaces:** `limits.wet_fresh(lat, lon, month, rule, mouth_list) -> bool`: true when `month` is in `rule["months"]` and the cell is farther than `rule["km"]` from every coast point; `build` exports `salt_wet: {months, km, source}` (or omits it).
- [ ] **Step 1:** Write `test_wet_fresh`: a cell beyond `km` in a rule month is fresh; the same cell in February is not; a cell on the coast in a rule month is not; no rule file gives False everywhere.
- [ ] **Step 2:** Run; expect failure. **Step 3:** Implement with the existing mouth list for the coast. **Step 4:** Pass; commit.
- [ ] **Step 5:** Salt months and scores: a wet month is not a salt month today, so scores do not change; assert that in the test and add the rule's text line to the place note (`salinity.py`, EN and VI, with the source).

### Task 5: Map colours and key
**Files:** Modify `docs/app/vn.js` (`paint`, `paintFresh`, key text), `docs/app/strings.js` if strings live there.
**Interfaces:** consumes `D.stations[].read`, `D.salt_wet`, `D.salt_est_km`. `paint()` draws, per month, in this order: station colour (≤ `D.salt_km` of a station whose `read` has the month); wet-fresh pale; faded ramp at ~45% alpha (≤ `D.salt_est_km`, again only stations reading this month); the existing dry-season fresh bound; grey `rgba(150,150,150,.35)` for the rest.
- [ ] **Step 1:** Add the check in `tools/ui_check.js` named `salt-whole`: on the salt layer in July, the canvas has no pixel of the ramp's blue anywhere a station did not read; in February, grey cells exist only where no station is within 50 km; the key lists measured, estimate, fresh rule, no reading, in EN and VI, with no sideways scroll.
- [ ] **Step 2:** Run `LEAFLET_JS=<leaflet-src.js> node tools/ui_check.js salt-whole`; expect failure.
- [ ] **Step 3:** Implement. Reuse `clipImage` for each layer. Take the ramp's blue out of the "no value" path: a station with `read` missing the month contributes no point.
- [ ] **Step 4:** Pass; run all `ui_check` checks and `node tools/shot.js` for Feb and Aug in both languages; look at the images. Commit.

### Task 6: Panel text and bilingual strings
**Files:** Modify `docs/app/vn.js` panel, `docs/app/dash.js` or `app.js` where the salt note and confidence render, `strings.js`.
- [ ] **Step 1:** Extend `salt-whole`: tapping a point 40 km from a station shows "Estimate … 40 km … Low"; tapping a fresh-rule cell in August shows the rule with its source link; Vietnamese too.
- [ ] **Step 2:** Run; fail. **Step 3:** Render `far_km` and the rule line from the note fields already exported (no new text logic in JS). **Step 4:** Pass; commit.

### Task 7: Coverage, docs, memory
**Files:** Modify `pipeline/coverage.py` (`shares(..., est_km=50)` with an `estimate` bucket measured from stations), `pipeline/test_build.py`, `research/salinity-coverage.md`, `SOURCES.md`, `README.md` (Vietnamese first), `CONTEXT.md` (terms: estimate ring, no reading, fresh rule), `CLAUDE.md` data rules ("beyond 25 km no estimate" becomes "25–50 km Low-confidence estimate; beyond 50 km none").
- [ ] **Step 1:** `test_coverage_whole_map`: station + estimate + fresh + gap shares sum to 1 per province and the gaps are at most the 50 km numbers above (Tây Ninh 26%, Đồng Tháp 46%, An Giang 41%).
- [ ] **Step 2:** Implement, run, record the new table in the research note. **Step 3:** Update the docs and the project memory note. Commit.

### Task 8: Verify and ship
- [ ] **Step 1:** `python3 pipeline/build.py` (commit any `docs/data` diff), `python3 pipeline/test_build.py`, full `ui_check` with `LEAFLET_JS`.
- [ ] **Step 2:** Push, open a draft PR (template headings, attribution lines), mark ready, merge with the full SHA, per the standing rule.

## Self-review
- Decisions 1–4 map to Tasks 1, 4, 5 (1); 3, 5 (2); order (3); 3, 4, 6 (4). The three Review-focus lines on states map to the `salt-whole` and `far_estimate` tests.
- Largest risk: Task 1 may find no wet-season source; the plan then ships grey wet months and the 50 km ring only, and Ken sees the gap stated plainly.
- Skipped on purpose: river-channel interpolation (adds 0.0 points, see the research note), the Eslami grid (future scenarios only), any fixed mean/max ratio, new Nam Bộ map seasons.
