---
name: Mekong Rotation Explorer
description: "Lúa chín" (ripe rice): a pale rice-yellow, dark silt-ink, water-cyan phone app for Mekong Delta farmers.
colors:
  rice-ground: "#F9EDB8"
  rice-ground-deep: "#F0DD8A"
  straw: "#F0D25B"
  silt-ink: "#2B2016"
  silt-ink-2: "#4F3F26"
  silt-ink-3: "#6B5A2E"
  paper: "#FFF8DC"
  water-cyan: "#29B6CF"
  water-cyan-deep: "#1F9DB5"
  night-ground: "#241A11"
  night-paper: "#33271B"
  night-bar: "#120D08"
  status-water: "#1B6E8C"
  status-rice: "#3F7A28"
  status-ok: "#2F7D3E"
  status-warn: "#8A5A00"
  status-risk: "#B53A22"
  white: "#FFFFFF"
  salt-ramp-fresh: "#2F7FD0"
  salt-ramp-low: "#2FA36B"
  salt-ramp-mid: "#E2B33A"
  salt-ramp-high: "#E5793A"
  salt-ramp-extreme: "#C8372D"
  print-ink: "#1A1A1A"
  print-ink-2: "#444444"
  print-ink-3: "#666666"
  print-rule: "#999999"
  print-ok: "#1F8A4C"
  print-warn: "#B8860B"
  print-risk: "#C0392B"
typography:
  display:
    fontFamily: "Bricolage, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "44px"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.015em"
    fontStretch: "75%"
  headline:
    fontFamily: "Bricolage, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "Bricolage, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: "Bricolage, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Bricolage, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.4
  note:
    fontSize: "15px"
  lead:
    fontSize: "18px"
  lead-2:
    fontSize: "19px"
  step-20:
    fontSize: "20px"
  step-22:
    fontSize: "22px"
  step-26:
    fontSize: "26px"
  step-28:
    fontSize: "28px"
  step-30:
    fontSize: "30px"
  numeral:
    fontSize: "40px"
  numeral-l:
    fontSize: "56px"
  chart-label:
    fontSize: "12px"
  map-label:
    fontSize: "13px"
rounded:
  base: "4px"
  round: "50%"
  chip: "3px"
  hairline: "2px"
  bar: "1px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  xxl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.water-cyan}"
    textColor: "{colors.silt-ink}"
    rounded: "{rounded.base}"
    padding: "9px 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.water-cyan-deep}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.silt-ink}"
    rounded: "{rounded.base}"
    padding: "9px 16px"
    height: "44px"
  segmented-selected:
    backgroundColor: "{colors.water-cyan}"
    textColor: "{colors.silt-ink}"
    rounded: "{rounded.base}"
    height: "38px"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.silt-ink}"
    rounded: "{rounded.base}"
    padding: "20px"
  bottom-nav:
    backgroundColor: "{colors.silt-ink}"
    textColor: "{colors.rice-ground}"
    height: "68px"
  crop-hero:
    backgroundColor: "{colors.straw}"
    textColor: "{colors.silt-ink}"
---

# Design System: Mekong Rotation Explorer

## Overview

**Creative North Star: "Lúa chín" (the ripe paddy)**

The app looks like a farmer's wall calendar for the weeks before harvest: a pale rice-yellow ground, dark silt for ink, and one cool water-cyan for the things you can press. It is a phone tool for Sóc Trăng and Mekong Delta farmers, read outdoors, in Vietnamese first, on cheap phones. So it is flat, heavy-lined and square-cornered: no blur, no soft shadows, no gradients except in data. It reads as printed paper, not as glass.

Three colours carry the whole interface in a 60-30-10 split: the ground (60), the ink (30), the water-cyan accent (10). One bold straw-yellow block (`straw`) marks the single hero of a screen: the crop card on Today. Status colours and the salt-map ramp are data. They stay outside the three colours and never appear alone.

The system avoids the usual app look (rounded cards, tinted glass, purple-blue gradients, thin grey type). Condensed heavy headings and 2px ink outlines give it a printed, almanac character that suits farmers and extension officers.

**Key Characteristics:**
- Pale rice-yellow ground, silt-ink text, water-cyan fills for every pressable thing.
- 4px corners and 2px ink outlines on controls and cards; no shadows at rest.
- One condensed, heavy heading cut (Bricolage 75% width, 800) over normal-width text.
- One straw-yellow hero block per screen; the rest of the screen stays quiet.
- Status never relies on colour alone: it always has an icon, a word, a height or a stripe.
- Light by default and dark by system setting; fast on low-end phones.

## Colors

A warm paper palette with a cool accent. The warmth is rice and silt; the only cool colour in the interface is the water-cyan that marks "press here".

### Primary
- **Water Cyan** (#29B6CF): the accent, used on fills only: primary buttons, selected segments, the selected nav bar, the centre Plan button, the active step bar. Text on it is silt ink (`on-gold`), never white.
- **Deep Water Cyan** (#1F9DB5): hover and pressed fill of a Water Cyan control.

### Secondary
- **Straw** (#F0D25B): the one hero block per screen (the crop card on Today), the current-tab label in the bottom bar. It is a block fill, not a text colour.

### Neutral
- **Rice Ground** (#F9EDB8): the page background (the 60). Also the text colour on the dark bottom bar.
- **Rice Ground Deep** (#F0DD8A): selected rows, the open clock bar and quiet wells. Form inputs are paper, not this.
- **Paper** (#FFF8DC): card and panel surfaces, a step lighter than the ground.
- **Silt Ink** (#2B2016): all text, 2px control outlines, the bottom bar, the card frame (the 30). Lines at rest are silt ink at 22% (`--line`) and 55% (`--line-2`).
- **Silt Ink 2** (#4F3F26) and **Silt Ink 3** (#6B5A2E): secondary and tertiary text.
- **Night Ground** (#241A11), **Night Paper** (#33271B), **Night Bar** (#120D08): the dark theme swaps ground and ink. Ink becomes rice yellow (#F9EDB8) and the accent text becomes straw (#F0D25B).

### Status (data, not theme)
- **Water** (#1B6E8C), **Rice** (#3F7A28), **OK** (#2F7D3E), **Warn** (#8A5A00), **Risk** (#B53A22): meaning only, each paired with an icon, a word, a bar height or a stripe. Dark mode uses lighter versions (#6EC1D6, #A5C95B, #8CCB7A, #E5B24F, #F28A6B). The salt-map ramp is data and is never recoloured to match the theme.

### Named Rules
**The Fill-Only Cyan Rule.** Water Cyan is for fills. Text, lines, icons and focus rings use `--gold-ink` (silt ink in light mode, straw in dark mode), and text on a cyan fill uses `--on-gold`. Cyan text on yellow fails contrast.

**The One Hero Rule.** One straw block per screen, never two. If a second thing needs weight, give it a 2px ink outline, not more yellow.

**The Never-Yellow-Red Rule.** Yellow is never paired with red: in Vietnam it reads as a flag. Risk uses `--risk` with an icon or word, never beside a yellow block as a pair. Ken, 8 Dec 2026: red text, fills and borders never sit on a straw fill or tint; they sit on paper (a risk surface is paper with a small red mix). The pale ground itself is fine.

**The Never-Colour-Alone Rule.** Every status carries an icon, a word, a height or a stripe in addition to its colour. Ken confirmed this on 7 Dec 2026.

**The Legacy-Name Rule.** The token `--gold` is water-cyan (a legacy name from the old sage-and-gold look). `--straw` is the yellow. Do not "fix" the cyan to gold.

## Typography

**Display and Body Font:** Bricolage Grotesque (as "Bricolage", with system-ui fallback), one family, self-hosted from `docs/app/fonts/bricolage.woff2`.

**Character:** a quirky grotesque with a condensed, heavy cut for headings and a normal width for reading. It has Vietnamese diacritics that stay clear at 16px, and the subset includes the ‰ sign that Google's web fonts lack (own subset, SIL OFL). No Google Fonts link: the app works offline.

### Hierarchy
- **Display** (800, `font-stretch: 75%`, 44px mobile, line-height ~1.05, -0.015em): page titles ("Ruộng của tôi"), big numbers (days to harvest, 56px).
- **Headline** (700, 24px, line-height 1.25): card and section headings.
- **Title** (600, 17px, 1.2): buttons, rows, step names.
- **Body** (400, 16px, 1.5): all reading text. Never below 16px for farmer-facing sentences.
- **The 14px floor.** Every word a farmer reads is at least 14px (`.875rem`), on Today, the add-field form, the plan steps, the Delta-map panel and Plan Lab. Three exceptions: the 12-column month strips and rating numerals (12 to 13px), chart and map labels (`chart-label` 12px, `map-label` 13px), and the printed sheet, which sets its own sizes. The browser default for `<small>` (83% of the parent) is overridden to hold the floor. The sizes between 15px and 56px in the front matter are the ones the code uses; add a step here before using a new one.
- **Label** (500 to 600, 14px, no tracking, no uppercase): eyebrows, nav labels, segmented controls, captions. Numbers use `tabular-nums`.

### Named Rules
**The One Family Rule.** One family, 3 to 4 sizes in a view, 2 to 3 weights. Hierarchy comes from weight and the condensed cut, not from a second font.

**The Headings-Only Condensed Rule.** `font-stretch: 75%` is for h1, h2, the wordmark and big numerals only. Body text stays at 100% width.

## Layout

A single column, phone first. A fixed top bar (64px), a one-line clock bar on the screens where time matters (Today, Season), the scrolling page, and a dark bottom bar (68px plus the safe area). On a phone page content is one column, capped at 720px; from 1000px wide the page fills the width, with the Today cards in two columns (three from 1500px), Season cards and field cards in a grid, and the bottom bar floating at 560px (Ken, 10 Dec 2026). The page keeps nav-height plus 48px of bottom padding so the bar never covers the last card.

Spacing follows one scale: 4, 8, 12, 16, 20, 24 px. Cards use 20px padding (16px under 420px wide). Touch targets are at least 44px (`--tap`). One breakpoint matters: 760px (phone sheet versus desktop drawer, 460px wide); a second at 400 to 420px tightens padding. There must be no sideways scroll at 320px.

The plan wizard is a bottom sheet on phones and a 460px side drawer on desktop, with a segmented progress bar of three steps (area, rotations, plan) and Back and Next in a fixed footer.

## Elevation & Depth

Flat. There are no shadows at rest and no blur (`--blur: none`). Depth comes from three things: tone (ground, paper, bar), a 2px ink outline, and position (the bottom bar and clock bar are fixed). The only shadow-like marks are state signals: the clock's inset 6px ink strip while previewing a future date (the leaf's dark binding), and the small green "live" pulse.

### Named Rules
**The Flat-By-Default Rule.** Surfaces never lift. Pressed buttons move down 2px (`translateY(2px)`); that is the whole depth vocabulary. No soft shadows, no glass, no glow.

## Shapes

Near-square. The radius is 4px everywhere (`--r`, `--card-r`, `--in-r`). Circles are only for dots, the scrubber thumb and the live pulse. Outlines are 2px silt ink on controls and cards (cards use `--frame`, a plain silt ink or 40% rice yellow in dark mode). Icon badges are square with 4px corners. The month calendar's cells are squares with a colour stripe at the foot (water in the canal, hatching for dry or risky months).

## Components

### Buttons
- **Shape:** 4px corners, 2px outline, min 44px tall, 600 weight at 14 to 17px.
- **Primary:** Water Cyan fill, silt ink text, silt ink border (`.btn.gold`). One per view.
- **Secondary:** transparent with a 2px silt ink border. Hover shows `--gold-soft` and a gold-ink border.
- **Press:** `translateY(2px)` and no other motion. Disabled is 40% opacity.

### Segmented controls
- **Style:** one 2px ink outline around 38px segments. The selected segment is Water Cyan with a 600 weight; unselected text is `ink-2`. Used for language, 1/2/3 years, year type and the plan view.

### Cards / Containers
- **Corner Style:** 4px.
- **Background:** Paper on the Rice Ground; plain Rice Ground wells for quieter groups.
- **Border:** 2px silt ink on cards, 1px `--line-2` on informational panels.
- **Shadow Strategy:** none.
- **Internal Padding:** 20px (16px on small phones). Never nest a card inside a card.

### Inputs / Fields
- **Style:** 2px `--line-2` outline, 4px corners, paper fill, 48px tall, 16px text, ink placeholder at full strength (field form). Focus is an ink outline.
- **Focus:** the border turns gold-ink, plus the global 2px gold-ink outline with a 2px offset (`:focus-visible`).

### Navigation
- **Bottom bar:** silt ink bar, rice-yellow labels (14px, 600). The current tab turns Straw with a 4px Water Cyan bar on top of it. The centre "Plan" is a raised 56px square Water Cyan button with a 4px bar-coloured border.
- **Top bar:** wordmark ("mekong", lowercase, condensed 800, 30px), then language, map, tools and settings as 44px icon buttons.

### Calendar leaf (signature component)
The clock bar is one line on the ground: the date, the weekday and time with a live dot, and a labelled "Xem trước" button (Look ahead). Tapping it opens the bar on Rice Ground Deep: a play button, the 1/2/3-year segmented control and the month scrubber. While previewing a future date it stays open, a 6px ink strip runs along its top and the button gives way to "Về hôm nay". It carries no straw: the crop card is the hero, and it re-scopes the light tokens in dark mode so it stays yellow. The clock shows only where time matters.

### Status marks
Salt and water levels use bar height and stripes (never colour alone). The same word and icon repeat in text. Text or a glyph on a solid status fill uses `--on-status` (white in light mode, dark silt in dark mode, where the status colours are light), never a literal white; contrast is at least 4.5:1 in both. Pin targets on the Delta map are drawn small but carry a 44px (provinces) or 36px (areas) transparent tap area; segmented buttons are 40px inside a 44px frame.

## Do's and Don'ts

### Do:
- **Do** use the three-colour split: ground (#F9EDB8) 60%, silt ink (#2B2016) 30%, water cyan (#29B6CF) 10%.
- **Do** keep the cyan to fills, and put text, lines and focus rings in `--gold-ink`.
- **Do** keep 4px corners, 2px ink outlines, 44px touch targets and the 4-8-12-16-20-24 spacing scale.
- **Do** give every status an icon, word, height or stripe, and say where every number comes from (measured, model or estimate).
- **Do** write every string in Vietnamese and English; Vietnamese first.
- **Do** reach for tokens in `docs/app/style.css`; add a new token there rather than hard-coding a hex in a component.
- **Do** respect `body.calm` and `prefers-reduced-motion`: motion appears only as the answer to a tap.

### Don't:
- **Don't** use shadows, glass, blur, gradients or glow on surfaces. (Gradients belong to the salt-map ramp and charts only.)
- **Don't** put yellow beside red, and never show red or green alone for a status.
- **Don't** use more than one straw hero block per screen.
- **Don't** put white text on cyan, or cyan text on yellow.
- **Don't** add a second font family, or condensed width on body text.
- **Don't** use Google Fonts or any external font, script or image the offline cache can't hold.
- **Don't** show model or map values as measured readings.
- **Don't** nest cards inside cards or add cards where spacing and alignment would do.
