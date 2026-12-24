# Critique fixes (Ken, 24 Dec 2026: all 72 findings, staged PRs)

Findings F1 to F72: the 24 Dec critique report (project files `critique/critique-2026-12-24.md`).

**Ken's choices:** keep the farmer's current crop as the default (changing it is a separate, confirmed step); show mock screens before any screen or tab is cut; settled design choices are open.

**Rules for every stage:** Vietnamese and English for each string; never a take / don't-take verdict; `ui_check` for the screens touched; bump the `sw.js` cache version when app files change.

| Stage | What | Findings |
|---|---|---|
| 1 | One water answer: own reading today, else current bulletin, else usual month; "fresh" only when known under 1‰; 1‰ limit beside it | F1 F3 F7 F9 F10 F14 F15 F16 F17 F32 F34 F35 F36 |
| 2 | Planner safety: no silent crop switch, saving lands on Today, closing returns, Back works, shared link saves the commune | F2 F5 F6 F13 F19 F23 F41 |
| 3 | Salt check first and passable: card order, send button, feedback by Zalo, how to measure, input errors, reading level | F4 F11 F12 F20 F27 F42 F43 F46 F58 |
| 4 | Labels, focus, targets, wording, map | F8 F28 F30 F31 F33 F37 F38 F39 F48 F49 F50 F52 F53 F54 F55 F56 F57 F59 F60 F61 F62 F63 F64 F65 F66 F67 F69 F70 F71 F72 |
| 5 | Screen and tab cuts. Ken picked mock A on 24 Dec: tabs Water, Season, More; Field data, Plan Lab and Tools removed; crop compare and Season shrink as drawn; salt jobs stay on the first tab. In three PRs: A the three tabs; B one-screen crop comparison; C shorter add form and load speed | F18 F21 F22 F24 F25 F26 F29 F40 F44 F45 F47 F51 F68 |
