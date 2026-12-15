# Which skill for which task
Read when a task starts and you are not sure which skill fits. Invoke the match yourself (Ken, 15 Dec 2026): he does not name skills in prompts. Skills are listed by name only; read a skill's text when you call it, not before. Library scanned 15 Dec 2026: 477 skills (425 are `ecc:`, mostly other stacks). `mattpocock-skills` was not installed in that session.

## Always
- Start of every thread: `superpowers:using-superpowers`. Before any change: `ponytail:ponytail` (see CLAUDE.md).
- Before saying done, committing or opening a PR: `superpowers:verification-before-completion` (`tools/check.sh`, plus `ui_check <names>` for UI).
- Questions to Ken are multiple-choice cards. Subagents are allowed whenever they help (Ken, 15 Dec 2026).

## By task
| Task | Skills, in order |
|---|---|
| New feature, new data layer, UI redesign (big) | `superpowers:brainstorming`, then `superpowers:writing-plans`, then `executing-plans` (or `subagent-driven-development` / `dispatching-parallel-agents` when tasks are independent) |
| Small fix, copy edit, pin tweak | `ponytail:ponytail` only. No brainstorming or plan. |
| Pipeline or JS rule logic | `superpowers:test-driven-development`; `ecc:python-testing` for fixtures; `ecc:test-coverage` for gaps |
| Bug, failing test, `ui_check` flake | `superpowers:systematic-debugging` first; `ecc:silent-failure-hunter` (agent) for fetchers that swallow errors |
| PR review before merge | `ponytail:ponytail-review` always. Add `code-review` when the PR touches `pipeline/` or is over about 300 lines. `ecc:security-review` for fetchers and user input. |
| Review comments on a PR | `superpowers:receiving-code-review` |
| Opening, readying and merging a PR | `superpowers:finishing-a-development-branch` (the house flow in CLAUDE.md wins: draft, ready, merge) |
| Repo-wide quality check | `ponytail:ponytail-audit`; `ponytail:ponytail-debt` for the shortcut ledger; `ecc:refactor-clean` for dead code |
| Restyle, critique, audit, polish, distill (only when Ken asks) | `impeccable:impeccable` (critique and audit use isolated subagents, no "degraded" banner); `frontend-design:frontend-design` for a new look; `ecc:design-system` to check against `DESIGN.md` |
| PR that changes the look | `node tools/ui_check.js <names>` only. No impeccable pass unless Ken asks. |
| Accessibility (14px text, 44px taps, contrast) | `ecc:accessibility` |
| Phone speed (low-end Android) | `ecc:benchmark`; the Chrome DevTools `lighthouse_audit` tool |
| Charts, Data page, salt ramp | `dataviz` (read before any chart code); `data:data-visualization` or `data:create-viz` for Python figures |
| Checking numbers, scores, new data | `data:validate-data`, `data:explore-data`, `data:statistical-analysis`; `data:analyze` for one-off questions |
| Research on VN sites and papers | `anthropic-skills:deep-research`; `ecc:search-first` before a new fetcher or dependency; `ecc:scientific-thinking-literature-review`; `ecc:scientific-db-openalex-database`. Write findings to `research/`. |
| Site blocked from the cloud | `anthropic-skills:built-in-browser` first, `anthropic-skills:chrome-browser` if it needs Ken's own Chrome (read the skill before the first browser call) |
| Parsing KTTV bulletins, PDFs, spreadsheets | `anthropic-skills:pdf`, `anthropic-skills:xlsx`; `ecc:regex-vs-llm-structured-text` to choose the parser |
| Caching a fetch (AppEEARS CSV, HLS) | `ecc:content-hash-cache-pattern`; `ecc:data-throughput-accelerator` for slow backfills |
| English copy (README, SOURCES, app text) | `humanizer:humanizer` on English only, never on Vietnamese. Keep EN and VI strings paired. |
| Keeping docs fresh | `ecc:update-docs`; `ecc:update-codemaps` when `notes/file-map.md` drifts; `ecc:living-docs-governance`; `ecc:context-and-decisions` for `CONTEXT.md` |
| A document or file for Ken to read | Claude Docs for plans and reports; `anthropic-skills:docx`, `pptx`, `pdf` only when he names the format |
| Settings and permissions | `update-config`, `fewer-permission-prompts` |
| Run the app to see a change | `run`; `node tools/shot.js` for screenshots |
| Long session, heavy context | `ecc:context-budget`, `ecc:strategic-compact` |

## Not for this project
No LLM calls (skip `claude-api`), no SQL warehouse (`data:sql-queries`, `write-query`), no React or Next.js, no Go, Rust, Java, Django or mobile skills, no marketing, finance or logistics skills. `ecc:deep-research` and `exa-search` need MCP servers that are not connected.
