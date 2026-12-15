# Lúa chín rebuild (staged)

Decided by Ken, 7 Dec 2026: replace the sage-and-gold look with "Lúa chín", rebuilt screen by screen, one PR per step. Design page with the three directions that were compared: https://claude.ai/artifact/DwubC7nEGxWwy7nqGPLkTt (source in the project files, `themes/`).

## Look
- Three colours, 60-30-10: pale rice-yellow ground `#F9EDB8`, dark silt ink `#2B2016`, water cyan `#29B6CF` (accent, fills only). Bold yellow `#F0D25B` (`--leaf`) for one hero block per screen. Dark theme swaps ground and ink.
- Bricolage Grotesque: condensed heavy (`font-stretch:75%`, 800) for h1/h2 and the wordmark, normal width for text. Self-hosted, own subset with the ‰ sign.
- Near-square corners (`--r`, `--card-r` 4px), 2px ink borders on controls, no blur, no soft shadows, motion only as an answer to a tap (calendar leaf tear, 2px press).
- Status colours and the salt-map ramp are data and stay outside the three colours (open: whether status colours stay as they are).

## Steps
1. Foundation: font, tokens, top bar, buttons, segmented controls, bottom nav. (done in this PR)
2. Today: calendar leaf (flip weeks ahead, harvest days and salt change), month ribbon, field chip, remove the rounded-card kit.
3. Map panel (vn.js, map.js): segmented controls, legend, notes.
4. Plan, season, data and fields screens, Plan Lab, onboarding, dialogs, print.

Each step: `node tools/ui_check.js`, `python3 pipeline/test_build.py`, phone and desktop screenshots, no sideways scroll at 320 px.
