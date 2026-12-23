# Commune picker redesign (design, 23 Dec 2026)

Status: waiting for Ken's approval. Mockups: project files `area-picker-redesign/` (`today.png`, `approaches.png`, option C).

## Why
Ken: picking an area from the map is very unintuitive. A farmer should identify and choose their commune as fast as possible.
Today the new-field map draws no commune lines or names, a tap picks blind, and zoomed out a tap picks a province.
A second, different search box sits on the Delta map.

## Goals
- A farmer standing in or near their commune chooses it in three taps: "add field", "use my location", "yes".
- Anyone who knows the new commune name finds it by typing a few letters, no accents needed.
- The map path shows commune lines and names, with roads, rivers, canals and town names to recognise the spot.
- One picker everywhere.

Not goals: old commune or district names; satellite or salt colours on the picking map; more data about a commune
inside the picker.
Would count as failure: a wrong commune saved without the farmer seeing its name; a picker that needs a network to
find a commune by name or location.

## Ken's decisions
1. Farmers know their field by the new commune name.
2. They are usually in or near that commune when they first pick.
3. All commune-picking screens become one picker.
4. Location is asked only after a tap on "Use my location".
5. A found or tapped commune shows its name and needs one tap to confirm; tapping a neighbour switches.
6. The picking map shows commune lines and names, plus roads, rivers and town names.
7. Layout C: big buttons first, map one tap away.

## Approaches considered (layout)
- A, one map screen (search, location and map together): fewest taps on the map path. Recommended, not chosen.
- B, map plus a list of nearby names: easy correction by name, smaller map.
- **C, big buttons first (chosen)**: simplest first screen; the map path costs one more tap.

## The picker
One full-screen dialog, Vietnamese and English, replacing today's `picker.js` window.

1. **Start.** Title "Chọn xã của bạn" and a close button. A big "Dùng vị trí của tôi" button, a name box, a
   "Tìm trên bản đồ" button. Nothing else (the province chips and long list go).
2. **Typing** shows matching communes under the box as "name, province", names that start with the letters first.
3. **Location** shows "searching", then the confirm view. Refused, failed or outside the Delta: say so on the start
   screen, where name and map still work.
4. **Map view.** Plain pale background. It opens on: the phone's position if already read, else the newest commune
   the farmer picked, else the whole Delta. Zoomed out it shows the province names; tapping one zooms to its
   communes. Commune names appear when they fit without overlapping (14px or larger). Roads, rivers, canals and town
   names sit underneath, quieter than the commune names. A back button returns to the start.
5. **Confirm view** (from all three paths). The map zooms to the commune, fills it, and shows "name · province" with
   a big "Đúng, chọn xã này" button. Tapping another commune switches. A blue dot marks the phone when located.

## Where it is used
- **New field:** every "add field" button opens the picker instead of the planner map. After "yes" the add-field form
  opens (today's form, "Xem thử" included); the "Is this your commune?" panel is skipped. Saving lands on the plan, as
  today. Closing the picker or the form returns to where the farmer was.
- **Add-field form and planner "choose another":** same picker (already the case).
- **Plan Lab:** same picker (already the case).
- **Delta map:** the "Province, district or town" search box is replaced by a button that opens the picker; after
  "yes" the map selects that commune. A province's average is still one tap on the province.
- **Tapping the planner or Delta map** on a commune opens the confirm view instead of taking it blind. The Delta map
  keeps today's split: zoomed out a tap is a province, zoomed in a commune. Pins and name plates stay direct.
- Unchanged: editing a saved field, shared links (`#a=`), saved data, the salt map and its colours.

## Map data and offline
- Commune outlines and names: `data/communes.json`, already saved offline on first visit.
- New file `data/basemap.json`: main roads, rivers, canals, town names for the Delta from OpenStreetMap (HDX
  `hotosm_vnm_*` extracts, ODbL), about 300 KB compressed. Made by a new `pipeline/make_basemap.py`, with a test.
  Downloaded the first time the map view opens, then kept for offline use. Without it the map still shows commune
  lines and names. Credit "© OpenStreetMap contributors" on the map and in `SOURCES.md`.
- No online street tiles: the ones checked show the old district names or refuse the app.

## Constraints
- The app's existing look (`DESIGN.md`), 44px touch targets, keyboard and screen reader use (the name search is the
  non-map way to every commune).
- Works on a cheap phone: draw lines on canvas, and only what the current view needs.
- Choosing a commune never picked before needs a connection once (its own data file, as today). Offline, the confirm
  view says so and offers to try again; finding it by name or location still works.
- Without Leaflet, the start screen still works (location and name); the map button is hidden.
- Checks: `tools/check.sh`, `node tools/ui_check.js` with a new picker check, phone and desktop screenshots for Ken
  before merge.

## Left to the builder
Line colours and widths, label placement, zoom levels, file format of `basemap.json`, code split between files.

## Left out
Recent-communes shortcuts on the start screen, search by old names, search by town or canal name, address search.
