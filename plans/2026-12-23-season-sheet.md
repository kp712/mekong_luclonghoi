# Season sheet implementation plan

> **For agentic workers:** executed inline in one session (superpowers:executing-plans).

**Goal:** a one-page summer-autumn 2027 sheet an officer prints or sends by link: what is grown now beside two options.

**Spec:** https://claude.ai/artifact/RRp6XVgXc6pryBsKnaaaFm (Ken: "Build it", 23 Dec; screenshots before it goes live).

## Global constraints
- Window: April 2027 to March 2028. Columns: now, option A, option B.
- Sowing months: `Season.windowOf` with the dashboard's `sowBlock`; El Niño salt for April-June only, when NOAA's outlook says so.
- Money counts only crops sown or stocked inside the window: cost from `Cost.calc`, profit = `BUILDER.median/low/high` x (1 - typical loss).
- Bilingual, money through `money.js`, per hectare, Low confidence and dates shown, no "you should switch".

## Review focus
- A dropped summer-autumn crop must not be counted in money (test_sheet_js).
- A crop already in the field on 1 April must not be counted twice (test_sheet_js).
- A commune with no salt estimate or counted as fresh must not claim salty months (ui_check sheet).
- A shared link with an unknown or absent rotation id still opens (ui_check sheet).
- Phone width 360 px: no sideways scroll (ui_check sheet).

## Tasks
1. `pipeline/build.py` `write_builder`: add `low` and `high` per crop key; rebuild data. Test: `test_sheet_js`.
2. `docs/app/sheet.js`: `Sheet.money(card, w)` -> `{cost, profit, lo, hi, crops}`; test first. Then page, strings, print, share, `#ht=<commune>~<now>~<a>~<b>`.
3. `docs/app/dash.js`: row in More (hidden after July 2027), `#ht=` at start-up, export `rank, block, salt, sheet, loadQR`. `index.html` and `sw.js` (file list, cache version).
4. `tools/ui_check.js`: check `sheet`. Run `tools/check.sh`, `ui_check`, screenshots.
