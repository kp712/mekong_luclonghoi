# Salinity in the wet season (research, 6 Dec 2026)

Question: what credible salinity evidence exists for June–December, so the salt map can colour those months without inventing fresh water? Tests ran from the cloud (curl, `pdfplumber`) and in Ken's PC Chrome (same-origin fetch on `datapub.gfz.de`).

## Verdict
1. **The KTTV national bulletin is dry-season only.** Every `dbqg_xman_<date>_1500.pdf` found is dated January–May (2025, 2026); no June–December issue turned up in searches. Not a source for wet months.
2. **Cà Mau and Bạc Liêu stay brackish all through the rains.** The Cà Mau Fisheries Sub-department samples 23 sites per round. Typed into `data/raw/salinity_camau_notices.json` (`research/scripts/camau_notices.py`): the highest commune reading falls from 18–33‰ (10–13 May) to 5–25‰ (1–3 Aug 2026), with Gành Hào estuary at 27, 23, 24, 24 and 25‰. The 2025 notices print ranges only: 7–25‰ at some sites and 0–6‰ at others on 31 Jul, 9 Oct and 13–28 Nov. Fresh colour there would be wrong. Rounds 1–3, 5–7 and 10 of 2026 were not found.
3. **The Mekong side freshens.** Eslami et al. 2021 (ESurf 9, 953, CC BY): in the wet season "ocean saline water cannot penetrate more than a few kilometres into the estuarine channels". GFZ Sơn Đốc (Hàm Luông, 20 km from the mouth), 1999–2016, per month over all seasons: July 10 seasons, 128 sampled days, mean 0.33‰, max 3.6‰, no day at 4‰ or more. June: 19 seasons, mean 1.57‰, max 10.1‰, 68 of 244 days at 4‰ or more, so June is not fresh. August to October have no samples there (one day each in November and December). So only July is measured; August–November rest on the paper.
4. **An Giang weekly water bulletin (Sept 2025, 22 pages):** water levels only, no salinity table. Dead end.
5. **Not reached:** DWRM monthly 4‰ reports for July–November, SIWRR weekly bulletins for June. Both would test the rule further; neither is needed for the first version.

## What the map does with it
`pipeline/wet_rule.json`: July–November, a point is fresh when it is beyond 25 km of every mouth (less slack), west of 106.2°E, and more than 50 km from every Cà Mau notice station. The Soài Rạp (Vàm Cỏ) side is left grey because no wet-season check exists there. The Cà Mau notice stations colour June, July and August (May too) as window stations (map colour only, never a point's estimate); September to November there stay grey with the key line saying the 2025 notices found 7–25‰.

## Blocked or unfound
| Source | State |
|---|---|
| KTTV `dbqg_xman` for June–December | none found |
| Cà Mau notices rounds 1–3, 5–7, 10 of 2026 | not found by search; the file names are not guessable |
| GFZ Sơn Đốc August–October | no samples in the record |
