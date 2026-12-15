# Handoff: salinity coverage of the whole map (2026-12-05)

Read this first in a new session. The older handoff, `plans/2026-11-21-handoff.md`, still holds the project history and facts.

## State
- `main` is at PR #45. The data overhaul (phases 1–9) is done: CHIRPS v3 rain, ERA5 weather, RONI, soil without pH, HLS-VI greenness with dry or flooded bare months, KTTV salt window 1999–2026 with open series, the four "season ahead" layers, 34-province outlines (COD-AB v02), and the data Action.
- The data Action (`.github/workflows/data.yml`, 8th and 20th) has never run. It needs two things from the owner:
  - "Allow GitHub Actions to create and approve pull requests";
  - the secrets `EARTHDATA_USERNAME` and `EARTHDATA_PASSWORD`.
- After its first run, check the log and that GitHub Pages redeployed.
- Today the salt colour shows only within 25 km of one of the 27 KTTV stations. That covers 30–76% of each province: Tây Ninh 35%, Đồng Tháp 31%, An Giang 30%, Vĩnh Long 76%, Cần Thơ 52%, Cà Mau 34%.

## Next task: colour the whole map with credible salinity
Grilled with the user on 27 Nov 2026 (Q1–Q14) and on 5 Dec 2026.

### What colours the map, in order of precedence
1. **Measured stations.** Within 25 km of a station, its readings colour the map. Look for more stations:
   - provincial KTTV networks (e.g. the Vĩnh Long XMAN/VILO weekly bulletins, about 20 stations);
   - irrigation companies and provincial agriculture departments;
   - MRC monitoring;
   - open or peer-reviewed datasets and tables in papers.
2. **Reported fresh limits, per month.** Where an official source gives the 1‰ or 4‰ line on a river for a month, the area upstream of it shows "< 1‰" or "< 4‰ (reported limit)". It is labelled a reported limit, never a reading.
3. **A model or gridded layer** fills only what is left.
   - It is map colour only, labelled as a model.
   - A place's salt level, salt months, card scores and text still come only from measured stations.

### Rules
- **Credible:** measured readings from official agencies, or open and peer-reviewed data. News that quotes a named station's reading is a flagged backup only. Model outputs feed the map colour layer only.
- **Seasons:** any season in 1999–2026 counts, as today. Confidence follows the season count, and one season gives Low confidence.
- **Open question for the research: means vs maxima.**
  - Today only maxima are used (daily, weekly or 10-day maxima reduced to month and season maxima).
  - Find the best way to use monthly means alongside maxima for each farmer's advice, then recommend a rule. The user decides.
- **Model candidates:** list each one with its cover, years, licence and fit against our stations:
  - hydrodynamic maps (SIWRR, MIKE 11, Eslami et al.);
  - satellite-derived water salinity;
  - published grids.
  The user picks one.

### Process
1. Parallel web research, by province and by source type.
2. Write `research/salinity-coverage.md`, with raw quotes in `research/data/`. For each source give: access test, years, form (max or mean, day, week, month or season), licence, and the province share it would add.
3. The user picks the model and approves the sources.
4. Write a plan with superpowers:writing-plans.
5. Build it on a `claude/*` branch, with a PR that is merged.

### Blocked sites
The cloud sandbox can't reach many Vietnamese government sites: the Sóc Trăng, Bến Tre, Trà Vinh and An Giang portals, plus web.archive.org.
- Route 1: **Claude in Chrome**, the extension in the user's own Chrome.
- Route 2: if the cloud session has no Chrome tools, the user runs a claude.ai chat with Claude in Chrome. It saves the PDFs or tables to a Google Drive folder, and the session reads them through the Google Drive connector.
- Keep a list of every blocked URL, and what each is expected to hold, in the research note.

### Leads already known (read these first, do not re-search)
- `research/research_notes/Mekong app data source alternatives/salinity.md`: Vĩnh Long bulletins, An Giang daily bulletins (`agiatvhn<date>1130.pdf`, blocked), the DWRM monthly reports with 4‰ line distances, and the February 2026 peak missing from KTTV.
- `research/provincial-salinity-bulletins.md`: the VILO URL pattern, and only 4 issues found.
- `research/kttv-gaps-and-khanh-hoa.md`: Kiên Giang stations and Khánh Hòa.
- `research/soil-salinity-maps.md`: soil EC maps, rejected for water salinity.
- `research/du-tho.md`.

## Parked
- `media/desktop.jpg` still shows the old GPM label.
- Pins lack a `region` key.
- The Sóc Trăng district outlines are pre-2025 (geoBoundaries 2020).
- The user's PC now has a clone of `mekong_luclonghoi` (via GitHub Desktop). The old `luclonghoi` folder is out of date.
