# Open work (keep this short; update it in the PR that changes it)
Last checked 15 Dec 2026 against main after PR #112. Older plans and handoffs are in `archive/plans/`.

## Critique of 24 Dec 2026 (72 findings)
Fixed in PRs #175 to #182. Not done: first load on a slow link is still about 4.5 s (the data file, stage 4 below); nothing was tried on a real phone.

## Staged plan (Ken, 15 Dec 2026): get the app into farmers' hands
Plan doc: https://claude.ai/artifact/7GK4FrjVSczebJ9JxJoxFR . One PR per stage, in this order:
1. Offline fix and guard (done: `sw.js` parse error, `test_sw_parses`, `ui_check offline`).
2. This winter's official advice, dated and sourced (done: `season_advice.json`, `Ahead.advice`, `Ahead.saltNone`; the El Niño text already shows its issue date, so no age rule was added). Refresh the two items or add new ones when a primary document or a newer bulletin appears.
3. Zalo sharing (done: `#a=<area id>` link, Vietnamese title and preview tags, link in shared text, QR on the printed field calendar; not done: a QR on the planner's own print (`planDoc`), a per-field link (a field lives only on its phone), a 1200x630 preview image (the 512 px icon is used)).
4. Faster first screen on slow phones (done in a small form: minified data JSON, scripts preloaded beside the data, first-visit message; headless Chromium at 4x CPU: 400 kbps first use 16.5 s to 14.9 s, 1.6 Mbps 5.2 s to 4.6 s, first paint unchanged, 726 KB to 676 KB). 22 Dec: the service worker now registers after the app is up, so its offline download no longer shares the link with the first screen (400 kbps with the worker on: 16.5 s to 14.0 s). Left: first use is bandwidth-bound (about 280 KB of JS and 66 KB of CSS, gzip). Next real cut needs a minify/bundle build step or lazy-loading Leaflet, the Delta map and the Plan Lab (risky: load order is coupled through `AppReady`).
5. Done: feedback button (More > "Góp ý, báo lỗi" opens a prefilled GitHub issue; Ken chose GitHub Issues only, 16 Dec) and the opt-in counter plumbing (`Prefs.count/countOn/setCount`, events open/share/print; the Settings switch stays hidden while `Prefs.countUrl` in `docs/app/prefs.js` is empty). Open: Ken picks a cookieless service (GoatCounter fits the request shape) and sets `countUrl`.

## Salt now, communes, next crop (Ken, 22 Dec 2026)
Plan doc: https://claude.ai/artifact/E4nE45QDwA2igPYkCJ2XGW (approved). In this order:
1. Salt card (done: `plans/2026-12-22-salt-card.md`). Open: weekly province forecast, drafted by Claude and approved by Ken before it goes live (`pipeline/province_forecast.json`; first one live 22 Dec, next drafts Tuesdays). The institute's weekly forecast for communes with no current reading publishes on its own, Thu or Fri (`pipeline/siwrr_forecast.json`).
2. Every Mekong Delta commune on the map, aimed for February: flood months fitted into crop plans first (done: the two-crop plan in flood communes, `research/flood-calendar.md`; high-salt communes have their own calendars; year-round water gets no flood advice). Build plan: `plans/2026-12-22-commune-map.md` (waiting on the flood cut-off).
3. Next crop and sowing date (done: a card on Season and a line on Today, `plans/2026-12-23-next-crop.md`; add summer-autumn 2027 official dates to `pipeline/planting_windows.json` once published).

## Water check (Ken, 23 Dec)
The salt card takes the farmer's own salt-pen reading and shows it beside the rice limits (no take / don't-take verdict). Research: `research/reports/Delta farmer app needs.md`. Open: an officer or agronomist confirms the three meanings in the February test, and reviews the Tools loss estimate (it shows no loss at 1‰).

## Season sheet for officers (Ken, 23 Dec)
Design: https://claude.ai/artifact/RRp6XVgXc6pryBsKnaaaFm (layout picked: current rotation beside two options, April 2027 to March 2028). Built (`docs/app/sheet.js`, More → the sheet row, link `#ht=`). Open: put official summer–autumn 2027 dates into `planting` in the data when published; ask an officer to try printing and the Zalo link on a phone. The row in More hides after July 2027.

## Salt station records (22 Dec)
- `research/salt-stations.md` lists the networks and where their records are. The irrigation institute's samples are in (Ngã Năm, Vĩnh Lợi, Giá Rai; `pipeline/fetch_institute.py`). The daily GitHub run reaches marinemekong.com and the Tiền Giang company (first run 23 Dec). The Tiền Giang report (`data/raw/tiengiang_water.json`) and the planning institute's samples (SIWRP, `pipeline/fetch_siwrp.py`) feed the commune salt cards. SIWRP's fetch failed on that first run: its index page came back to GitHub without the bulletin links it shows elsewhere (its newest samples are from May 2026).

## Critique of 24 Dec: all 72 findings (Ken, 24 Dec)
Plan and stages: `plans/2026-12-24-critique-fixes.md`. Stages 1 (one water answer), 2 (no silent crop switch, Back and close return) and 3 (salt check first and sendable) are done. Ken picked the three-tab cut (mock A) for stage 5: the three tabs (Water, Season, More) and the one-screen crop comparison are done (chooser-only strings in `dash.js` are now unused); the one-tap add (commune, then one crop) is done; next are load speed (dead CSS, `builder.js` use), then stage 4.

## Critique 7 leftovers
- B7: English descriptors inside Vietnamese evidence lines (not located yet).
- Heading levels in the planner panels (not audited).
- B2: label clipping at 320 px with dense south pins (chips and search are the way round).
- Re-run `/impeccable critique` to confirm the fixes (not started).

## Pins and data
- Cà Mau Thới Bình / U Minh salt: no station within 25 km. Only route is a data request from Ken to Đài KTTV Cà Mau.
- Vĩnh Lợi and Ba Tri have no local calendar (no shares published); Vĩnh Châu stays Low (stale Khánh Hòa record), closed unless new data appears.

## Ideas not asked for
- With equal priorities the top card at coastal pins is Low-confidence rice-shrimp above Medium salt-tolerant rice; step 4 follows it by default.
- Splitting `build.py` by concept: rated speculative.
- `media/desktop.jpg` still shows the old GPM label.
