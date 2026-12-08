# Mekong Rotation Explorer: notes for Claude

A static PWA for Mekong Delta rice farmers and extension officers (started at NASA Space Apps 2026). Sóc Trăng farmers first; readers are farmers, extension officers, officials and researchers. This repo replaces `luclonghoi_jsc`.

## Commands
- Tests: `python3 pipeline/test_build.py` (plain `test_*` functions, no pytest; needs `pip install pdfplumber tifffile imagecodecs openpyxl numpy` because it imports the salinity and CHIRPS fetchers). Run them after any change to `pipeline/` or `docs/data/`.
- CI: `.github/workflows/ci.yml` runs `pyflakes pipeline` and `test_build.py` on every PR (not `ui_check`; run it by hand). Run `python3 -m pyflakes pipeline` yourself first: it finds undefined names no test reaches.
- Rebuild data: `python3 pipeline/build.py` writes `docs/data/sites.json`, `docs/data/provinces.json` and `docs/app/builder.js`. It keeps the old `generated` date when nothing else changed, so any diff in `docs/data/` after a build is a real change: commit it.
- Rain: `python3 pipeline/fetch_chirps.py` writes `data/raw/chirps.json` (CHIRPS v3.0, no login; skips saved months, saves after each, exits 1 if an older month fails; the newest month may 404 until CHC publishes it). `fetch_gpm.py` (IMERG) only feeds `rain_check`.
- Salinity bulletins: `python3 pipeline/fetch_salinity_vietnam.py` writes `data/raw/salinity_kttv_vietnam.json`. It writes nothing if any fetch fails.
- HLS-VI (the pins' greenness chart and dry/flooded bare months): `python3 pipeline/fetch_hlsvi.py` writes `data/raw/hlsvi_<pin>.json` (needs `EARTHDATA_USERNAME`/`EARTHDATA_PASSWORD`, `rasterio`; ~64 min from scratch, reruns skip saved dates).
- Seasonal outlook: `python3 pipeline/fetch_seasonal.py` writes `data/raw/seasonal.json` (SEAS5 via Open-Meteo, 5 pins; exit 1 and no file if any pin fails). Rice price: `python3 pipeline/fetch_prices.py` writes `data/raw/rice_price.json` (FAO FPMA Bạc Liêu). The salinity fetcher also keeps the KTTV 10-day forecast in its file. Planting windows are hand-kept in `pipeline/planting_windows.json`.
- Browser rules in Node: `test_build.py` runs `docs/app` files through `node_eval(js)` (prelude: `fs`, `vm`, `root`, `sites()`, `load(["season.js"], globals)` gives a context with each top-level `const Name` as `ctx.Name`). Rule files that only touch the DOM when drawn (`cost.js`) load with stubbed `document`/`AppReady`. Covered: `ahead.js`, `score.js`, `cells.js`, `prefs.js`, `season.js`, `Cost.calc`; not yet: `rx.js`, `lab.js`, `mentor.js`, `side.js` (`ui_check` only). New browser rule: add a `test_*_js` with `node_eval`, not a new `vm` setup.
- Phone check: `node tools/ui_check.js` (folds, cards, steps, dashboard, old saved data, English, no sideways scroll, print, `layers` (season-ahead card and tile, short price line, stale forecast hidden), field creation, Xem thử, salt text). Exits 1 on any failure or page error. Pass check names to run only those: `node tools/ui_check.js create try`.
- Screenshots: `node tools/shot.js [page] [outdir]`. The default page is `index.html#vietnam`. It takes desktop and phone shots and exits 1 on page errors.
- Serve by hand: `python3 -m http.server 8000 -d docs`.
- Data refresh: `.github/workflows/data.yml` runs the fetchers on the 8th and 20th (01:17 UTC), builds, tests, and opens and merges a PR when `data/raw` or `docs/data` changed. A fetcher that fails keeps its old data and is listed in the PR. It does not run `ui_check`. Fetchers must decide what is stale from file contents, never file times (a checkout resets them).
- Pins must be rice at 30 m (HLS peak >= 0.7, dip < 0.35, water <= 10%); `test_build.py` fails a pin that is not. `python3 pipeline/appeears.py find-hls <pin> [half]` searches a grid for rice; check candidates on Esri imagery before `--apply`.

## File map
- `docs/index.html` is the app. `vietnam.html` only redirects to it (old links).
- `docs/app/`:
  - `map.js`: the Sóc Trăng planner map.
  - `vn.js`: the Mekong Delta + Tây Ninh map (salt layer, station blend, year buttons). Its box is `bounds` in `sites.json`, from `build.area_bounds`. It paints the cell states and decides none.
  - `cells.js`: reads `docs/data/salt_cells.json` (`SaltCells.at`, `readers`); `test_salt_cells_js` runs it in Node.
  - `vn_geo.js`: outlines of the new provinces in `sites.PROVINCES` only (OCHA COD-AB v02; former provinces are points, not drawn), written by `pipeline/make_outlines.py`. It caches only those provinces in `data/raw/adm1_vnm_2025.geojson.gz`: delete it after adding a province.
  - `rx.js`: the salt model, `RX.Model.profile`.
  - `dash.js`: the farmer's screens: four bottom tabs (Hôm nay, Mùa vụ, Kế hoạch +, Thêm). Today shows the crop card, to-do and field salt card, everything else under one "Chi tiết" fold. Thêm (`morePage`) holds Data, Fields, Delta map, Plan Lab, Tools, Sources, Settings. The top bar is the wordmark and language switch only (the other buttons stay in the DOM, hidden by CSS, so their code works). The clock bar is one line (date and a "Xem trước" button) on Today and Season only; tapping it opens the play button, 1/2/3 years and the scrubber. The straw hero on Today is the crop card, not the bar. No running text under 14px; red never sits on straw or a straw tint.
  - `app.js`: the planner (a 3-step wizard: area, rotations, plan; the goal sliders sit in a fold above the rotation cards). The add-field form asks the current crop and size first; the other two seasons are under "Thêm vụ khác".
  - `builder.js`: Plan Lab constants, written by `build.py` (`write_builder`); never edit by hand.
  - `score.js`: the card scores in JS (`Score.evaluate`, `ofCard`, `monthPest`) for the Plan Lab and the dashboard's pest card. `test_score_parity` checks it against `sites.json`: change a scoring rule in `build.py` and here together.
  - `strings.js`: EN/VI text.
  - `extra.js`: layout glue.
  - `prefs.js`: `Prefs`, the one owner of the language (`Prefs.lang`, `setLang`, `onLang`) and of saved settings (`get`/`set`/`drop`, `getJson`/`setJson`; storage that throws never throws). Loaded first; `test_prefs` runs it in Node.
  - `load.js`: loads data, registers `sw.js`, and holds `Farm`, the one saved field list shared by `app.js` and `dash.js`, and `Folds` (open state of each `<details class="fold" data-fold>` per type, key `mre-folds`).
- `docs/app/ahead.js` is the four "season ahead" layers (`Ahead.salt`, `planting`, `outlook`, `price`) with their hide-when-old rules; `pipeline/planting_windows.json` feeds `planting`.
- Look ("Lúa chín", Dec 2026; `DESIGN.md` documents the whole visual system, read it before restyling): tokens are at the top of `docs/app/style.css`. CSS is four files: `leaflet.css` (vendor), `style.css` (base, map, planner, side panel, Plan Lab, tour, mentor; sections marked `merged`), `dash.css` (dashboard and the Today shell), `vn.css`. Pale rice-yellow ground (`--bg`, 60), dark silt ink (`--ink`, 30), water-cyan accent (`--gold`, fills only). `--gold` is a fill: put text, lines, icons and focus rings in `--gold-ink`, and text on a gold fill in `--on-gold`. `--leaf` is the bold yellow for one hero block per screen. Status colours (`--risk`, `--ok`, `--warn`, `--water`, `--rice`) stay separate, and the salt-map ramp is data, not theme. Never pair yellow with red (reads as a flag in Vietnam). Status colours always come with an icon, word, height or stripe, never colour alone (Ken, 7 Dec 2026). The font is Bricolage Grotesque, self-hosted from `docs/app/fonts/bricolage.woff2` (own subset: Basic Latin, Latin-1, Vietnamese and the ‰ sign, which the Google web fonts lack; SIL OFL), no Google Fonts link.
- `docs/sw.js` is the offline cache. When you add a file the app needs offline, add it to `PRECACHE`; `test_offline_precache` checks this.
- `pipeline/build.py` merges everything. All salinity rules are in `pipeline/salinity.py`: call `salinity.at(point)` (pins and province points alike, always a typical/El Niño pair), `salinity.stations()` and `salinity.unknown()`; tests pass a modified `salinity.DATA` instead of patching globals. `pipeline/text.py` has the bilingual text helpers both use.
- `data/raw/` holds the fetched inputs. Weather is `era5_<id>.json.gz` (ERA5 / ERA5-Land via Open-Meteo, from `pipeline/fetch_era5.py`: `tmax`, `tmin`, `et0` from ERA5 and `tmax_land` from ERA5-Land, Dec 2000 – latest, nulls stay null; averages use `build.PERIOD`, computed by `build.whole_period`: Dec 2000 to the newest whole Dec–Nov season that every CHIRPS and ERA5 file covers, Nov 2025 now; it rolls forward when the data grow); read it with `build.read_weather(id)`. Heat days use `tmax_land` only, never filled from ERA5. `fetch_enso.py` fetches NOAA's RONI (`roni.txt`) and the CPC outlook. `salinity_kttv_vietnam.json` also holds the `forecast`; `seasonal.json` is the SEAS5 outlook; `rice_price.json` is the FPMA price series. `chirps.json` is CHIRPS v3.0 monthly rain (`pipeline/fetch_chirps.py`; IMERG `gpm.json` is now a cross-check only). `salinity_stations.json` is the Sóc Trăng paper table plus `lower_bound` seasons. `kttv_stations.json` has the approximate OpenStreetMap coordinates of the stations.
- `research/` holds findings that did not become data (sources, values, dead ends). Read the relevant note before searching the web.
- `plans/` holds plan files. `SOURCES.md` has the full methods and data detail. `CONTEXT.md` is the domain glossary: use its words.

## Reading big files
`README.md` (21 KB), `SOURCES.md` (52 KB), `build.py`, `test_build.py`, `dash.js`, `app.js` and `vn_geo.js` are large. Find what you need with grep, then read only those lines. Never read `vn_geo.js`.

## Data rules (full detail in SOURCES.md)
- Salinity at a point comes from the nearest KTTV station within 25 km. From 25 to 50 km (`salinity.SALT_EST_KM`) it is a distant estimate: `far_km` is set, every card is capped at Low confidence and the text says so (10 of the 14 points have one). Beyond 50 km there is none, and the text names the station and its distance (past 100 km: "outside the area covered by KTTV"). Window stations (`salinity.WINDOW_FROM`: the Nam Bộ map and Cà Mau shrimp-water notice stations) colour the map only in the months they read and never serve a point.
- The salt map has four states per cell and month: a reading within 25 km, a fresh rule (dry-season bound `limits.is_fresh`, or the wet-season rule `pipeline/wet_rule.json`, Jul–Nov on the Mekong side, cited), a lighter estimate within 50 km, and the model fill (`pipeline/salt_model.py` → `docs/data/salt_model.json`, written by `build.py`, painted as pale as the estimate; it feeds the map and place-card text only, never salt months or scores; Oct–Dec are three bands, never numbers). The state of every cell (0.01°), month and view is decided once, in `pipeline/salt_cells.py` (readers, then the fresh rules, then the 50 km ring, then the model, else none; `test_salt_cells` checks it against the rule one point at a time); `build.py` writes it to `docs/data/salt_cells.json` and `vn.js` only paints it, blank until that file loads. Grey (state 3) means a cell no state reaches; there should be none. Never blue by default. `python3 pipeline/salt_cells.py` prints the shares per province.
- The seasons used are 1999–2026 (`salinity.SALT_SEASONS`; the Sóc Trăng table starts in 1999, and two open series give 1999–2016 for the KTTV stations Trà Vinh, Cầu Quan and Sơn Đốc, `data/raw/salinity_open_series.json`, from `pipeline/fetch_salinity_open.py`; a Mendeley season has no month, so it counts toward the level and never toward salt months). A season counts as El Niño when its Dec–Feb RONI (NOAA's Relative Oceanic Niño Index, not ONI) is at least 0.5. A season is partial when it has no February or no March reading.
- Salt months are months that reached 4‰ or more in at least 2 seasons. If there are none, use any season's contiguous range. Months outside them show "< 4‰", never 0‰.
- The app covers 6 provinces: the Mekong Delta's 5 and Tây Ninh (14 former provinces). To add more, extend `sites.PROVINCES`, run the fetchers, `make_outlines.py` and `build.py` (the map box and the stations inside the area follow), and update the one scope check in `test_provinces_table`.
- The 6 new-province averages are always "unknown": they tell the user to pick a former province. Former Long An is scored (`sites.SCORED_PLACES`); former Tây Ninh is weather only.
- A reading taken while salt is still rising (Khánh Hòa, April 2026) goes in `lower_bound`. It counts toward the typical value but never raises confidence.
- Kiên Giang has no estimate. Soil maps were checked and rejected; see `research/soil-salinity-maps.md`.
- Never show model or map values to farmers as measured readings. Say where every number comes from.

## House rules
- New session: read the newest `plans/*handoff*.md` first for open work.
- Before executing a change, use the `ponytail` skill (smallest complete change; end replies with what was skipped and any risk). The user asks for this every time.
- Ask the user with multiple-choice question boxes (AskUserQuestion), as often as useful. Give a recommended option first.
- Work on a `claude/*` branch with one PR per finished task; batch small notes and fixes into it. Create the PR as a draft, mark it ready, then merge it into `main` right away (the user's standing rule). Merge needs the full 40-character head SHA (`git rev-parse HEAD`).
- End commit messages with the attribution lines from the session reminder. Never put model names in commits, code or PRs.
- Use subagents only for long web research. Make code changes and reviews inline. One exception (Ken, 8 Dec 2026): `/impeccable` review commands (`critique`, `audit`) run as the skill directs, with isolated subagents for their assessments and no "degraded" banner. Spawning them is allowed without asking again.
- Store research findings in `research/<topic>.md`, with raw quotes in `research/data/`.
- Keep the app bilingual: every user-facing string gets EN and VI. The README is Vietnamese first, English below; SOURCES.md is English.
- Saved settings use the `mre-` prefix only and go through `Prefs`; read the language from `Prefs.lang`, never from `App` or `RX`.
- Licence: code MIT (`LICENSE`), content CC BY 4.0 (`LICENSE-CONTENT.md`). Contact is the GitHub Issues page.

## Gotchas
- Cloud sessions block background servers. Start the server inside the test script, as `tools/shot.js` does.
- The guided tour no longer starts by itself (Settings replays it), so browser tests need no onboarding flags.
- Python edits to Vietnamese text: read and write with `encoding="utf-8"`. For multi-line edits, use a Python string replace with an assert, not sed.
- Vietnamese government sites (`*.soctrang.gov.vn`) and `web.archive.org` are unreachable from the cloud sandbox.
- A safety check blocks inline heredoc scripts that contain words like `removeChild`; write the script to the scratchpad and run it.
- Earthdata login must be sent up front (`HTTPPasswordMgrWithPriorAuth`): the login server resets Python requests that wait for a 401.
- From the cloud sandbox, `gpm1.gesdisc` resets every connection and others drop often: `fetch_gpm.py` uses NASA's cloud OPeNDAP copy first, fetches only missing cells, 4 months at a time; rerun it until it reports no missing months.
