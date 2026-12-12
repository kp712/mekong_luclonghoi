# Why rice-shrimp stays Low, and what can be sourced (12 Dec 2026)

Question (Ken): can online research lift the rice-shrimp card from Low on the coast pins?

## What holds it at Low (`build.confidence`)
1. Income evidence is "weak": the 4 non-fallback shrimp figures in `profits.json` run 31.9-79 M ₫/ha, a 2.5x spread (rule: over 2x is weak). New figures can only widen the range. Weak caps the card at Medium and costs a level.
2. One more level is lost for team estimates on the card: soil score weights and dry-break months, salt left by the shrimp phase (`BRACKISH_SOIL`), break credit for pests (`break_weight`), shrimp disease floor (`floor` 0.5).

## What the search found
- The weights, dry-break months and break credit are modelling choices; no source can give them as numbers. So the estimates line stays on every card, and rice-shrimp cannot reach Medium by research alone.
- Disease floor: two articles in `pests.json` were unchecked. Read in Chrome (the cloud gets 403 from nongnghiepmoitruong.vn), both are now `verified` with quotes: cold nights favour white spot (VAN 8 Nov 2024, no temperature named); heat above 35 °C caused outbreaks in Kiên Giang rice-shrimp and improved extensive farms, 298 of 348 ha damaged were white spot (VAN 4 May 2023). They support the direction of the rule, not the 0.5 floor.
- Cà Mau's 2026 aquatic disease plan and weekly extension reports (storage-vnportal.vnpt.vn/cmu-khdn, readable from the cloud) hold no per-district disease rates, pond conditions or shrimp prices.
- Old URLs vietnamagriculture.nongnghiep.vn redirect to van.nongnghiepmoitruong.vn; the sources now use the new address.
