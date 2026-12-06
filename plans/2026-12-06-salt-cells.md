# One salt-cell rule: Python decides, the map paints

> **For agentic workers:** use superpowers:executing-plans. Steps use `- [ ]`. Built in PR 60 (all tasks ticked). Designed in the architecture review of 6 Dec 2026 (candidate 1); Ken's answers are under "Decisions".

**Goal:** the four-state rule of the salt map (reading, fresh rule, estimate ring, model fill, else none) exists once, in Python. Today it is written twice: `pipeline/coverage.py` `shares()` with `limits.is_fresh` / `wet_fresh` / `salt_model.lookup`, and `docs/app/vn.js` `cellState`, `freshAt`, `modelAt`, `kmTo`. A code comment is all that keeps them equal and no test calls the JS copy.

**Architecture:** a new module `pipeline/salt_cells.py` computes the state of every cell, for each of 24 view-months (typical and El Niño × 12), on a 0.01° lattice over `sites.bounds`. `build.py` writes it to `docs/data/salt_cells.json` (row run-lengths). `vn.js` decodes and looks up; it keeps the colour blend (`idw`) and `modelAt` for values.

**Tech stack:** Python + numpy (`pipeline/`), `docs/app/vn.js`, `docs/sw.js`, `pipeline/test_build.py`, `tools/ui_check.js`.

## Decisions (Ken, 6 Dec 2026)
1. Python hands over the **state only**. The colour value (the blend between stations) stays in `vn.js`: it exists only there, so it is not a duplicate.
2. Lattice **0.01°** (about 1.1 km), not the model's 0.03°. Prototype on the real stations: 133,560 cells × 24 view-months, 3.2 MB as one character per cell, about 44 KB gzipped.
3. Before the file loads the layer shows **nothing**. No JS copy of the rule stays as a fallback.
4. Stored as **run-lengths per row** (prototype: 188 KB text, about 22 KB gzipped), so `vn.js` and the Node test each need a small decoder.
5. **numpy in `build.py`** (a few seconds; pure Python would add roughly a minute, unmeasured). `ci.yml` and `data.yml` already install numpy; a local build now needs it too.
6. **Place cards look up the grid** (`ruleAt` in `vn.js`), so map and place text cannot disagree. A point can differ from its exact position by about 0.5 km.

**Built differently from the first sketch:** the browser's reader sets (which stations colour a month) now come from the file too (`sets`, `readers`), so that rule is not kept twice either; the decoder and lookup live in `docs/app/cells.js` (testable in Node) rather than in `vn.js`; `build.salt_fresh` / `salt_wet` no longer export the mouths, notices and `west_of`, which only the deleted browser rule used. A place card now shows the fresh rule only where the map's own cell is state 1 (a reading within 25 km wins), so a place and the map cannot disagree. Measured against the old browser rule on the map's colour layer: 0.0–1.8% of visible pixels differ, all at ring edges.

**Not asked, assumed (change if Ken disagrees):** module name `salt_cells.py` and file name `salt_cells.json`; a separate file, because the model fill is on a different lattice (0.03°); state codes stay 0 reading, 1 fresh rule, 2 estimate ring, 3 none, 4 model fill, as `vn.js` has them now; Python's distance (`salinity.km_between`) becomes the truth, so ring edges may move by up to one cell against today's flat-earth `kmTo`.

## Global constraints
- The model fill still feeds the map and place-card text only, never salt months or scores (`CLAUDE.md` data rules). This change only moves where the map's state is decided.
- Which stations count in a view-month is today's rule in `vn.js` `paint()`: a station with that view, and for a `window` station a value that month, otherwise `read` includes the month. Move it unchanged. Prototype: the 24 view-months use 13 distinct station sets.
- Fresh rule: dry-season bound `limits.is_fresh` (any month) or wet rule `limits.wet_fresh` (its months, west of `west_of`, beyond the Cà Mau notice stations). Colour only, never a reading.
- Old saved data without the new file must not crash the page (the layer stays blank, as the model fill does while its file loads).
- Bilingual text: no new user-facing text is planned. If any appears, EN and VI.
- Python edits to Vietnamese text: `encoding="utf-8"`.

## Tasks
- [x] **1. `pipeline/salt_cells.py`.** One function returns the grid for a `salinity.DATA`-shaped input (tests pass a modified one, as elsewhere); one exports the run-length JSON (`s`, `w`, `step`, `cols`, per view and month a list of rows). Vectorised with numpy: distance to each station of the set, then the order station ≤ `SALT_KM`, fresh, estimate ≤ `SALT_EST_KM`, model (`salt_model` mask), none. Test: sample cells equal the rule applied directly with `limits` and `salinity.km_between`; a modified `DATA` with no reading gives no state 0.
- [x] **2. `build.py` writes `docs/data/salt_cells.json`** with `write_dated`, like `salt_model.json`. Rebuild and commit the diff.
- [x] **3. `vn.js`.** Load the file next to `salt_model.json`; add decoder and `stateAt(la, lo, m, v)`; make `paint` and `paintRest` use it; make `ruleAt` use it; delete `kmTo`, `freshAt`, `cellState`. Keep `idw`, `modelAt`, `modelTxt`. Blank until loaded.
- [x] **4. `coverage.py`.** `shares()` counts the grid's states per province (its own inside-outline test and step), so the report is what the map shows. Keep the CLI table. Re-point `test_coverage_today`, `test_coverage_whole_map`, `test_full_coverage`.
- [x] **5. Tests.** Re-point `test_fresh_bound`, `test_wet_fresh`, `test_salt_fresh_in_build`. Add a Node parity test (like `test_score_parity`, run with `node -e`): decode `salt_cells.json` with the `vn.js` decoder and check sample cells against the Python grid. `test_offline_precache` must see the new file.
- [x] **6. `sw.js`.** Add `data/salt_cells.json` to `PRECACHE` and bump `CACHE`.
- [x] **7. Docs.** `CONTEXT.md` gets **Cell state** (done in the review PR). `CLAUDE.md` file map and data rules: the salt map's state comes from `salt_cells.py`. `SOURCES.md` method line. README only if it describes the map layers.
- [x] **8. Verify.** `python3 -m pyflakes pipeline`; `python3 pipeline/test_build.py`; `node tools/ui_check.js` (filter the external 429s in the sandbox); compare screenshots of Feb, Jun, Sep and Dec in both views before and after (`node tools/shot.js`), and list any ring edge that moved.

## Risks
- The 25 km and 50 km ring edges and the fresh-bound edge can move by about one cell (1.1 km) against today's browser maths. Say so in the PR.
- `build.py` now needs numpy locally. If Ken's PC lacks it, `pip install numpy`.
- The offline cache grows by about 190 KB of JSON. Decoding runs once per load.
- The first visit on a bad connection paints the layer a moment later than today (blank until the file arrives).

## Skipped on purpose
- Moving the colour blend to Python (candidate: state and value) and a finer or coarser grid than 0.01°.
- A JS fallback copy of the rule.
- Anything in `salt_model.py`, salt months or card scores.
