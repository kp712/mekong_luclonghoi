# Mekong Rotation Explorer: notes for Claude

A static PWA for Mekong Delta rice farmers and extension officers (started at NASA Space Apps 2026). Farmers on the salt-hit coast first, fruit growers later; readers are farmers, extension officers, officials and researchers. This repo replaces `luclonghoi_jsc`. `CONTEXT.md` is the domain glossary: use its words.

## Read on demand (not up front)
- Open work: `plans/NEXT.md` (short). Finished plans and old handoffs: `archive/`, only if a task names them.
- Where things live: `notes/file-map.md` (docs/app files, pipeline, data/raw, look and CSS rules). Big files (`README.md`, `SOURCES.md`, `build.py`, `test_build.py`, `dash.js`, `app.js`): grep, then read only those lines. Never read `vn_geo.js`.
- Salinity, scoring, provinces, anything shown as a number: `notes/data-rules.md`, then `SOURCES.md` by grep.
- Fetchers, data refresh, adding a pin, Node rule tests: `notes/pipeline.md`.
- Who the app is for and its main job, before a new feature or screen: `PRODUCT.md`.
- Restyling: `DESIGN.md`. Research findings: `research/README.md` first.
- Which skill fits a task: `notes/skills.md`. Invoke the matching skill yourself; Ken never names skills in prompts. Always: `superpowers:using-superpowers` first, `ponytail` before a change, `superpowers:verification-before-completion` before saying done.

## Commands
- Tests: `python3 pipeline/test_build.py` (plain `test_*` functions, no pytest; needs `pip install pdfplumber tifffile imagecodecs openpyxl numpy` because it imports the salinity and CHIRPS fetchers). Run them after any change to `pipeline/` or `docs/data/`.
- CI: `.github/workflows/ci.yml` runs on every PR: `pyflakes pipeline` + `test_build.py`, the same tests after `pipeline/sim_next_season.py` adds next January's bulletin, and the whole `ui_check`. Run `python3 -m pyflakes pipeline` yourself first: it finds undefined names no test reaches.
- Rebuild data: `python3 pipeline/build.py` writes `docs/data/sites.json`, `docs/data/provinces.json` and `docs/app/builder.js`. It keeps the old `generated` date when nothing else changed, so any diff in `docs/data/` after a build is a real change: commit it.
- Phone check: `node tools/ui_check.js` (folds, cards, steps, dashboard, old saved data, English, no sideways scroll, print, `layers` (season-ahead card and tile, short price line, stale forecast hidden), field creation, Xem thử, salt text, `offline`: sw.js registers and the app reopens with no network; every other check blocks service workers). Exits 1 on any failure or page error. Pass check names to run only those: `node tools/ui_check.js create try`.
- Screenshots: `node tools/shot.js [page] [outdir]`. The default page is `index.html#vietnam`. It takes desktop and phone shots and exits 1 on page errors.
- Serve by hand: `python3 -m http.server 8000 -d docs`.
- Quiet gate: `tools/check.sh` runs pyflakes and the tests and prints only failures and a one-line summary (`tools/check.sh ui` adds `ui_check`). While fixing, re-run only what failed.
- Everything else (fetchers, data refresh, pins, Node rule tests) is in `notes/pipeline.md`.

## House rules
- Before executing a change, use the `ponytail` skill (smallest complete change; end replies with what was skipped and any risk). The user asks for this every time.
- Ask the user with multiple-choice question boxes (AskUserQuestion), as often as useful. Give a recommended option first.
- Work on a `claude/*` branch with one PR per finished task; batch small notes and fixes into it. Create the PR as a draft, mark it ready, then merge it into `main` right away (the user's standing rule). Merge needs the full 40-character head SHA (`git rev-parse HEAD`).
- End commit messages with the attribution lines from the session reminder. Never put model names in commits, code or PRs.
- Subagents are allowed whenever they help (Ken, 15 Dec 2026: no limit). `/impeccable` critique and audit run as the skill directs, with isolated subagents and no "degraded" banner.
- Store research findings in `research/<topic>.md`, with raw quotes in `research/data/`.
- Money (Ken, 11 Dec 2026; per hectare everywhere, 14 Dec 2026: the plan step, Today and Data all show million ₫ or dollars per ha, the field's total sits under it, never per công): Vietnamese shows đồng ("triệu đồng", "đồng/kg"), English shows US dollars, whole dollars (cents only per kg), at the dated `fx` rate. All of it goes through `docs/app/money.js` (`Money.n`, `Money.kg`, `Money.note`); the data stays in million ₫ and the pipeline's English text still says "M ₫/ha" (`cong()` in `app.js` and `lab.js` converts it). English falls back to dong when `fx` is missing or over 90 days old. Sources lists keep the published dong.
- Keep the app bilingual: every user-facing string gets EN and VI. The README is Vietnamese first, English below; SOURCES.md is English.
- Saved settings use the `mre-` prefix only and go through `Prefs`; read the language from `Prefs.lang`, never from `App` or `RX`.
- Licence: code MIT (`LICENSE`), content CC BY 4.0, calculated data files CC BY-SA 4.0 (`LICENSE-CONTENT.md`). Contact is the GitHub Issues page.

## Gotchas
- Cloud sessions block background servers. Start the server inside the test script, as `tools/shot.js` does.
- The guided tour no longer starts by itself (Settings replays it), so browser tests need no onboarding flags.
- Python edits to Vietnamese text: read and write with `encoding="utf-8"`. For multi-line edits, use a Python string replace with an assert, not sed.
- Vietnamese government sites (`*.soctrang.gov.vn`) and `web.archive.org` are unreachable from the cloud sandbox.
- A safety check blocks inline heredoc scripts that contain words like `removeChild`; write the script to the scratchpad and run it.
- Earthdata login must be sent up front (`HTTPPasswordMgrWithPriorAuth`): the login server resets Python requests that wait for a 401.
- From the cloud sandbox, `gpm1.gesdisc` resets every connection and others drop often: `fetch_gpm.py` uses NASA's cloud OPeNDAP copy first, fetches only missing cells, 4 months at a time; rerun it until it reports no missing months.
- `ui_check` offline in a sandbox: set `LEAFLET_JS=<path to leaflet-src.js>` (`npm pack leaflet`, `dist/leaflet-src.js`); tile loads then fail with 429, so filter `/429/` console errors locally. A full run is 33 checks, about 8 minutes: run named checks instead.
- Open-Meteo's daily limit can be spent for the cloud IP: read the point in Ken's Chrome and merge it by hand into `data/raw/seasonal.json`.
- Blocked from the cloud (use Ken's Chrome or the in-app browser): nongnghiepmoitruong.vn and vietnamnews.vn (403), travinh.gov.vn and baotravinh.vn (502), baosoctrang.org.vn, preprints.org. Readable: storage-vnportal.vnpt.vn/cmu-khdn, baovinhlong.com.vn, baophapluat.vn, sggp.org.vn.
- NASA jobs (Ken, 13 Dec 2026): put every need (AppEEARS rice check, NDVI, HLS) in one big request. `appeears.py ndvi` caches its CSV by name, so a changed pin needs a new job name. Check a pin's full-record HLS dip (< 0.35) before submitting.
- Merged `claude/*` branches on GitHub must be deleted by Ken (the session gets 403).
