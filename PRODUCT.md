# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Rice farmers in Vietnam's Mekong Delta, first along the whole coast that salt reaches, on their own phones, often cheap ones, read outdoors, in Vietnamese. Farmers come first.

Extension officers bring the app to them and pass answers on, mostly over Zalo. Local officials and researchers read the sources and data behind it.

Fruit growers are the next audience, later: nothing is built for them until there are sourced salt limits for their crops.

## Product Purpose

The main job, all year: **"Can I take water now?"** Show the latest salt figure for the farmer's place, or their own reading, beside a sourced limit and say what that means. The farmer decides.

The second job, ahead of each new sowing: **"What do I grow next, and when?"** Compare what the farmer grows now with the local alternatives and turn the chosen one into a plan.

The aim is real use by farmers and officers. The first trial, from February 2027, succeeds if a few of them try it and say honestly what to fix.

## Positioning

It compares the farmer's own crop with local options for their own field, in money, salt and water.

## Operating Context

- Dry season: salt reaches the canals and the question repeats daily until about May.
- Used with or instead of: official salinity bulletins and sowing calendars, the officer's Zalo posts, the farmer's own salt pen, and apps such as Rynan's station readings. Before adding a feature, check what these already do and what can be built on.
- Answers travel by Zalo share link, printed sheet and QR code.
- Often no signal: after the first visit the app opens offline.

## Capabilities and Constraints

- A static site (GitHub Pages) with no login and no server. Fields stay on that phone.
- Bilingual, Vietnamese first. Money is đồng in Vietnamese and US dollars in English, per hectare.
- Salt is never measured by satellite here. Figures are labelled as measured, forecast, model or estimate, and old or missing ones are said to be so.
- Water check, on the salt card: the farmer types their own salt reading and sees it beside the rice limits, with no "take" or "don't take" verdict. An officer or agronomist has yet to confirm what it says each result means. Rice is the only crop with a sourced sowing limit so far; for others, ask the officer.
- Terms: `CONTEXT.md`. Sources and methods: `SOURCES.md`.
- Code is MIT, content CC BY 4.0, calculated data CC BY-SA 4.0.
- Not part of any NASA or hackathon challenge. NASA datasets are data sources, not the framing.

## Brand Commitments

- Name: Mekong Rotation Explorer · Khám phá luân canh Mê Kông.
- Voice: plain words a farmer uses, short sentences. Numbers and sources one tap away.

## Evidence on Hand

- Real data with named sources (`SOURCES.md`, `docs/data/`) and research (`research/`, including `research/reports/Delta farmer app needs.md`).
- No farmer or officer has been asked yet. There are no usage figures, testimonials or field results; do not invent any.
- Scores are rules built from published sources, not calibrated against farm yields.

## Product Principles

1. Today's water answer comes before planning.
2. Inform, don't decide: show the figure, the limit and the meaning.
3. Every number names its source and date. Never present an estimate as a reading.
4. Compare with what the farmer does now.
5. It has to work on a cheap phone with no signal.

## Accessibility & Inclusion

Older eyes, outdoors, cheap phones. Target WCAG 2.2 AA, text of at least 14px, 44px touch targets and never colour alone. `DESIGN.md` lists the allowed exceptions.
