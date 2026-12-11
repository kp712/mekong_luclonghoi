# Coast pins Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. (Repo rule: no subagents for code work, so use executing-plans unless Ken says otherwise.)

**Goal:** Farmers on the Bạc Liêu and Trà Vinh coast get the same field, Today, Season, Plan and Data screens as Sóc Trăng farmers, from two new rice pins whose rotation calendars can differ by area when a local source says so.

**Architecture:** Two PRs. PR A adds per-area calendars to the pipeline only (the existing `rotations.json` `local` block gains `months`), with every Sóc Trăng number unchanged. PR B adds the two pins to `SITES` (every fetcher, the map, planner and Today already follow that list), their district outlines, a picker grouped by former province, new wording, and the first cited local calendars.

**Tech Stack:** Python 3 pipeline (`pipeline/build.py`, plain `test_*` functions), vanilla JS in `docs/app/`, Node phone check `tools/ui_check.js`, NASA AppEEARS and HLS (Earthdata login is in the environment).

**Spec:** `plans/2026-12-11-coast-pins-design.md` (Ken approved 11 Dec 2026). Read it and `CLAUDE.md` first.

## Global Constraints
- A pin must be rice at 30 m (HLS peak >= 0.7, dip < 0.35, water <= 10%); `test_build.py` fails otherwise.
- A pin sits within 25 km of a KTTV station (no `far_km`, salt level not `unknown`); 25 to 50 km caps every card at Low.
- No local calendar without `sources` (EN and VI line, urls, "verified"); `rice3` (the water baseline `BASE`) is never overridden; `rot_profit` in `builder.js` is untouched.
- Every Sóc Trăng pin's cards, scores and order are unchanged after PR A (`docs/data/sites.json`, `docs/app/builder.js` byte-identical) and unchanged except new keys after PR B.
- Bilingual EN and VI on every new string; no running text under 14px; red never on straw; Vietnamese edited with Python `encoding="utf-8"`, never `perl -pi`.
- New or changed files under `docs/app` or `docs/data`: bump `CACHE` in `docs/sw.js` (now `mre-app-39`); `test_offline_precache` must pass.
- Before each PR: `python3 -m pyflakes pipeline`, `python3 pipeline/test_build.py`, and `node tools/ui_check.js`. Work on `claude/project-thread-7seta0`; PR as draft, mark ready, merge by the standing rule (full 40-character head SHA). Commit messages end with the session's attribution lines.

## Review Focus
- A pin whose local months differ gets different scores, and a pin without them keeps the old numbers exactly (Task 1 test).
- An override on `rice3` would shift every water score silently; it must fail the build checks (Task 1 test).
- An override with no source, or with a calendar of the wrong length or codes, must fail (Task 1 test).
- A pin whose nearest station is beyond 25 km would cap its cards at Low; a test must fail it (Task 2).
- Seven areas in the picker at 320 px, in English and Vietnamese, without sideways scroll or text under 14px (Task 4 `ui_check`).
- An interrupted HLS or MODIS fetch must resume without losing the five old pins' files (Task 2 steps).

---

## PR A: per-area calendars (pipeline only)

### Task 1: A pin can carry its own months for a rotation

**Files:**
- Modify: `pipeline/build.py` (`card` at line 614, `write_builder` water loop at line 1008)
- Modify: `pipeline/rotations.json` (`_readme` only: document the new `local` fields)
- Test: `pipeline/test_build.py` (new `test_local_calendar`; extend `test_rotation_calendars` at line 324)

**Interfaces:**
- Produces: `build.with_local_calendar(rot: dict, site: str | None) -> dict`. Returns `rot` unchanged unless `rot.get("local", {}).get(site, {})` has `"months"`. Otherwise returns a copy with `months` and `calendar` replaced from the entry and `why` extended by `sourced(line(entry["line"]["en"], entry["line"]["vi"]), entry["sources"])`.
- Entry shape (in `rotations.json`, rotation `local[<pin id>]`): `{"months": [12 codes from R1 R2 R3 U S -], "calendar": {"en", "vi"}, "line": {"en", "vi"}, "sources": [{"title", "url", "note", "verified"}]}`. The upland rotation's existing entries (`crops`, `line`, `gap`, `sources`) stay valid and carry no `months`.

- [ ] **Step 1: Write the failing test `test_local_calendar`** in `pipeline/test_build.py`. Build `rot = dict(rice2, local={"zz": {...}})` where `rice2` comes from `rotations.json`, `months` is `["R1","R1","-","R2","R2","R2","R2","-","-","-","-","-"]`, a `calendar` and `line` in EN and VI, and one source `{"title": "t", "url": "https://example.org", "note": "n", "verified": True}`. Use the climate and salinity dicts of `test_clay_note` (line 331) with `level: "low"`, `months: []`. Assert: `build.card(rot, clim, None, sal, site="zz")["months"] == local months`; `build.card(rot, clim, None, sal, site="yy")["months"] == rice2 months` and its `why` equals the original `rice2["why"]`; the `zz` card's `water_mm` differs from the `yy` card's; the `zz` card's last `why` line is the entry's `line["en"]`.
- [ ] **Step 2: Extend `test_rotation_calendars`.** For every rotation in the real `rotations.json` and every `local` entry that has `months`: `r["id"] != "rice3"`, `len(months) == 12`, codes within `{R1,R2,R3,U,S,-}`, `sources` non-empty with a `url` each, and `calendar` and `line` have non-empty `en` and `vi`. (Passes today because no entry has `months`.)
- [ ] **Step 3: Run `python3 pipeline/test_build.py`.** Expected: `test_local_calendar` FAILS (no `with_local_calendar`, months unchanged); everything else passes.
- [ ] **Step 4: Implement `with_local_calendar`** next to `card()` in `build.py`, and call it as the first line of `card()` (`rot = with_local_calendar(rot, site)`). In `card()`'s upland block, append `here["line"]` only when `"months" not in here` (the new function already added it). In `write_builder`'s per-site water loop use `with_local_calendar(r, s["id"])["months"]` in place of `r["months"]` (the `kc` argument is unchanged).
- [ ] **Step 5: Add the `_readme` line** in `rotations.json` describing the `local[<pin>].months` fields and the two rules (needs `sources`; not on `rice3`). Edit with Python `encoding="utf-8"` and re-read the file as JSON.
- [ ] **Step 6: Run the tests.** Expected: `python3 pipeline/test_build.py` all pass; `python3 -m pyflakes pipeline` clean.
- [ ] **Step 7: Prove nothing moved.** Run `python3 pipeline/build.py`, then `git diff --stat docs/data docs/app/builder.js`. Expected: no output (nothing changed).
- [ ] **Step 8: Commit, push, open the PR** (draft, then ready, then merge by the standing rule). Title: "Per-area calendars: a pin's rotation can carry its own sourced months".

---

## PR B: the two pins

### Task 2: Add Bạc Liêu and Trà Vinh pins and their data

**Files:**
- Modify: `pipeline/sites.py` (`SITES` entries, `PROVINCES` `areas`), `pipeline/build.py` (site dict gets `former` and `former_name`), `pipeline/test_build.py` (lines 781 and 942), `data/raw/*` (new per-pin files), `docs/data/*`, `docs/app/builder.js`, `docs/sw.js`
- Test: `pipeline/test_build.py` (new `test_new_pins`)

**Interfaces:**
- Produces: every `SITES` entry has `"former": "<former province id>"` (the five old pins `"soc_trang"`; new ones `"bac_lieu"` and `"tra_vinh"`, ids from `PROVINCES[].former`). `PROVINCES[].areas` is derived in `sites.py` as the `SITES` ids whose `former` is in that province's `former` list (no hand-kept list). Every dict in `sites.json["sites"]` gains `former` (id) and `former_name` (`{"en","vi"}` from the `PROVINCES` former point name). New pin ids: `phuoc_long` (Bạc Liêu, inland rice) and `tra_cu` (Trà Vinh).

- [ ] **Step 1: Write the failing `test_new_pins`.** Reads `docs/data/sites.json`. Assert: sites include `phuoc_long` and `tra_cu` after the five old ones, in that order; every site has `former` and `former_name`; `can_tho.areas` is exactly the five old ids, `ca_mau.areas == ["phuoc_long"]`, `vinh_long.areas == ["tra_cu"]`; for the two new pins `s["salinity"].get("far_km") is None` and `s["salinity"]["level"] != "unknown"`; `s["hls_check"]["rice_like"]`; every card has a confidence. Also change line 781 to assert `areas` equals the ids of `SITES` whose `former` belongs to that province, and line 942 to check each pin lies inside the outline of the province whose `areas` holds it.
- [ ] **Step 2: Run `python3 pipeline/test_build.py`.** Expected: `test_new_pins` and the two changed asserts FAIL.
- [ ] **Step 3: Edit `sites.py`.** Add `former` to the five old entries and two new entries in the same format as the old ones (`move_pin_text` in `appeears.py` edits by that format), with rough coordinates: `phuoc_long` 9.43, 105.40, name "Former Phước Long area (inland rice)" / "Khu vực Phước Long cũ (lúa, nội đồng)"; `tra_cu` 9.70, 106.27, "Former Trà Cú area (inland rice)" / "Khu vực Trà Cú cũ (lúa, nội đồng)". Replace the hand-kept `areas` of `can_tho` with the derivation. In `build.py` put `former` and `former_name` on each site dict.
- [ ] **Step 4: Find a rice pixel for each pin.** Run `python3 pipeline/appeears.py find-hls phuoc_long` then `... find-hls tra_cu` (about 11 x 11 grid, minutes to hours, resumes if stopped). Expected: "N of 121 points look like rice at 30 m" with N > 0 and the nearest listed first. If N = 0, rerun with `10` as the half-width; if still 0, stop and tell Ken (design risk 1). Check the nearest candidate on Esri imagery in the built-in browser; if it is not paddy, pick the next. Then run the command with `--apply` (it moves the pin in `sites.py`), and confirm the pin is still within 25 km of a station: `python3 -c "import salinity; print(salinity.at({'id':'phuoc_long','lat':..,'lon':..})[0])"` from `pipeline/` shows no `far_km`.
- [ ] **Step 5: Fetch the data.** `pip install rasterio` if missing. Run in order: `python3 pipeline/fetch_era5.py`, `fetch_soil.py`, `fetch_chirps.py`, `python3 pipeline/appeears.py ndvi`, `python3 pipeline/fetch_hlsvi.py` (about 13 minutes a pin), `python3 pipeline/fetch_seasonal.py`. Each skips saved data, so reruns resume; check `git status data/raw` shows only new `*_phuoc_long*`, `*_tra_cu*` files plus `chirps.json`, `seasonal.json`, `ndvi_*` additions, and that the five old pins' files did not change.
- [ ] **Step 6: Rebuild and test.** `python3 pipeline/build.py`, then `python3 pipeline/test_build.py`. Expected: all pass, including the existing rice test (line 482) for both new pins. Check `git diff docs/data/sites.json` for the five old pins: only the new `former` and `former_name` keys changed.
- [ ] **Step 7: Bump `CACHE` in `docs/sw.js`; commit** (data and code in one commit is fine).

### Task 3: District outlines so the planner map draws the new areas

**Files:**
- Create: `pipeline/add_district.py` (about 30 lines)
- Modify: `docs/app/districts.js` (new keys), `docs/app/map.js` only if the check below fails
- Test: `pipeline/test_build.py` (new `test_pin_districts`)

**Interfaces:**
- Produces: `python3 pipeline/add_district.py <pin id> "<ADM2 name>" "<ADM1 name>"` fetches geoBoundaries VNM ADM2 (the same `gbHumanitarian` release commit as `make_outlines.py`'s `URL_2020`), selects the feature by district name and parent province name (Phước Long also exists in Bình Phước, so the parent matters), rounds rings to 4 decimals and inserts `<pin id>: rings` into the `DISTRICTS` object. Prints the ring count.

- [ ] **Step 1: Write `test_pin_districts`:** load `docs/app/districts.js` with `node_eval` (`load(["districts.js"], {})`, read `ctx.DISTRICTS`), assert every id in `sites.json["sites"]` is a key with at least one ring and that the pin's point is inside it (`make_outlines.inside` as at line 942). Expected now: FAIL for `phuoc_long`, `tra_cu`.
- [ ] **Step 2: Implement `add_district.py`**, run it for `phuoc_long "Phuoc Long" "Bac Lieu"` and `tra_cu "Tra Cu" "Tra Vinh"` (geoBoundaries names carry no accents; print the feature names it sees if no match). Confirm the pin is inside the ring (the test does).
- [ ] **Step 3: Run `python3 pipeline/test_build.py`.** Expected: pass.
- [ ] **Step 4: Look at the planner map.** `node tools/shot.js`, and `node tools/ui_check.js create` for the create-a-field flow, choosing each new area. Check: hex areas drawn for both new pins, the view fits all seven areas, no console errors. If `BBOX` in `map.js` line 10 is used (only when no outlines), leave it.
- [ ] **Step 5: Bump `CACHE`; commit.**

### Task 4: Area picker grouped by former province, and new wording

**Files:**
- Modify: `docs/app/app.js` (`areaButtons` at line 342, dock at line 1350, `fArea` selects at lines 1008 and 1025), `docs/app/style.css` (`.area-list` at line 1029, one group-heading rule), `docs/app/dash.js` (lines 34, 88), `docs/app/strings.js` (212, 225), `docs/app/side.js` (23), `docs/app/app.js` About text (260, 265), `docs/index.html` (13, 22, 59), `README.md` (both languages), `docs/sw.js`
- Test: `tools/ui_check.js` (new check `areas`)

**Interfaces:**
- Consumes: `site.former` and `site.former_name` from Task 2.
- Produces: `areaButtons(cls)` renders one `<p class="area-group">` heading (former province name, `pick(s.former_name)`) before each run of buttons with the same `former`, in `DATA.sites` order. Group headings use 14px or larger, `--ink-soft`-class colour as other secondary labels.

- [ ] **Step 1: Write the failing `areas` check in `ui_check.js`:** at widths 320 and 360 in Vietnamese and English, open the planner step 1; assert 7 `.area-list button`, three `.area-group` headings whose texts are "Sóc Trăng", "Bạc Liêu", "Trà Vinh" (VI) and the same names in EN, no horizontal scroll (reuse the `width` check's measure), and every heading and button text at 14px or more. Run `node tools/ui_check.js areas`. Expected: FAIL (no headings, 7 buttons).
- [ ] **Step 2: Implement the grouping in `areaButtons`**; use the same grouping for the add-field `fArea` selects as `<optgroup label>`; the map dock stays a flat list of `shortName` buttons (check it scrolls sideways inside its own box, not the page).
- [ ] **Step 3: Replace the Sóc Trăng-only wording.** Tagline EN "Mekong Delta coast · rain, salt and satellite data", VI "Ven biển Đồng bằng sông Cửu Long · số liệu mưa, mặn và vệ tinh"; side panel "Bờ biển Đồng bằng sông Cửu Long · dữ liệu NASA" / "Mekong Delta coast · NASA Earth data"; the About text and `index.html` description and map label say "coastal Mekong Delta (Sóc Trăng, Bạc Liêu, Trà Vinh)" / the Vietnamese equivalent; README "Five areas of the former Sóc Trăng province" becomes seven areas in three former provinces, in both languages. Do the edits with Python and `encoding="utf-8"`.
- [ ] **Step 4: Run `node tools/ui_check.js areas width english`**, then the whole `node tools/ui_check.js`. Expected: all pass (rerun only failed checks once if a tile or Open-Meteo 429 appears, as in earlier runs). Take `node tools/shot.js` shots at phone and desktop and look at the picker.
- [ ] **Step 5: Bump `CACHE`; commit.**

### Task 5: First cited local calendars, then ship

**Files:**
- Modify: `pipeline/rotations.json` (`local.phuoc_long` on `rice_shrimp`; Trà Vinh only if a source is read), `SOURCES.md`, `README.md` if it lists data
- Test: `pipeline/test_build.py` (new asserts in `test_local_calendar`'s real-file part)

**Interfaces:**
- Consumes: the entry shape and rules of Task 1.

- [ ] **Step 1: Read the Cà Mau notice.** `curl` `https://storage-vnportal.vnpt.vn/cmu-khdn/5342/Vanban/lich-thoi-vu-lua-tom.pdf` and read all 5 pages with `pdfplumber` (`python3 -I`): notice 23/TB-SNNMT, 21 Jul 2025. Section II.1 gives rice sowing 20 Aug to 15 Sep, harvest late Dec to Jan; read the later pages for the shrimp stocking months. Bạc Liêu province merged into Cà Mau on 1 July 2025, so this Sở covers the Bạc Liêu pin; say so in the source note.
- [ ] **Step 2: Write `local.phuoc_long` for `rice_shrimp`:** `months` from the notice (rice and shrimp months as the notice states them, in the app's codes), EN and VI `calendar` text in the style of the existing calendars, a bilingual `line` ("Official Cà Mau timing for rice–shrimp land: …"), and a `sources` entry with the notice's title, url and a quoted checked note. Where the notice gives only some months, fill the rest from the default calendar and say so in the line.
- [ ] **Step 3: Trà Vinh.** Try the Trà Vinh Sở calendar PDFs (for example `https://snnptnt.travinh.gov.vn/SiteFolders/snn/Nam_2023/TT_can_biet/655_TB_SNN.pdf`; they sit on `travinh.gov.vn`, unreachable from the cloud: `curl` returns 000). If still blocked, post a `request_decision` card asking Ken whether to read them through his PC browser; do not guess months. With no source, add nothing: Trà Vinh cards inherit the Sóc Trăng timing and `test_local_calendar` already allows that.
- [ ] **Step 4: Rebuild and check.** `python3 pipeline/build.py`; `python3 pipeline/test_build.py` (the real-file asserts of Task 1 now run on the new entry); confirm the `phuoc_long` rice–shrimp card shows its own months and the added source line, other `phuoc_long` cards and all five Sóc Trăng pins are unchanged (`git diff docs/data/sites.json`, limit to those cards). Update `SOURCES.md` (English) with the new source row.
- [ ] **Step 5: Final checks.** `python3 -m pyflakes pipeline`; `python3 pipeline/test_build.py`; `node tools/ui_check.js`; `node tools/shot.js` for the planner and Today of a new-pin sample field. Bump `CACHE`.
- [ ] **Step 6: Commit, push, open the draft PR** with the attribution header from the project instructions, add `kp712` as assignee and reviewer, subscribe to PR activity, mark ready and merge by the standing rule when CI is green. Update `plans/` with a short handoff note and add a line to project memory (`/channel_private/coast-pins.md`); stage 2 (Cà Mau, Bến Tre) is the same recipe and comes only after Ken has looked at stage 1.
