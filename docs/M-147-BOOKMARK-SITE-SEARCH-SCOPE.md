# M-147 — Bookmark-specific keyword search scope

Status: implementation committed to isolated branch `feat/m147-bookmark-site-search-scope`; awaiting full CI before fast-forwarding the integration branch. TEST-ONLY.

## Problem confirmed from the resource workspace source and user screenshot

- The left bookmark tree already had individual and folder checkboxes; the selected bookmark IDs were used by `ResourceHub.plan`.
- The right-side “Generate search task” action only rendered search links. It had no independent per-site selection in the generated task.
- The “Open configured searches” action recomputed the plan and opened every configured site from the bookmark-tree selection. A user could not refine the generated plan to just Hifini, just LoFi FM, or another subset without returning to the bookmark tree.
- The generated list did not expose a task-level select-all / invert / clear interaction, and the button did not communicate the actual selected-site count.

## M-147 implementation

1. Add a dedicated `resource/search-scope.js` model for ready-site filtering, individual toggles, select-all, invert, selection signatures, stale-plan checks, and safe DOM row rendering.
2. Keep bookmark-tree selection as the source scope for generating a plan. Selected bookmarks are converted through the existing URL deduplication policy, so repeated identical search URLs do not create duplicate tabs; distinct site search URLs remain individually selectable.
3. Each configured row has its own checkbox, title, folder path, and search-entry link. Unconfigured sites are visible but disabled for keyword execution; their homepage can still be opened manually.
4. Generated plans default to all configured rows checked, then allow users to uncheck individual sites, select all configured, invert, or clear.
5. The “Open checked sites” action consumes only the task-level selected IDs. It no longer recomputes and blindly opens every configured bookmark site.
6. Preserve the existing maximum of 10 websites per open batch. The button disables when zero or more than 10 sites are selected; the user can reduce the selection.
7. Fence stale plans: changing the keyword, bookmark selection, resource library, or search rule invalidates the generated plan. Opening checks both keyword and bookmark-selection signature.
8. Bound rendering to 100 site rows per page; page changes preserve the full task-level selected-ID set.
9. Keep the existing formal search workflow, permissions, duplicate-tab check, GET/POST execution gates, and explicit confirmation. No new automatic network behavior or bookmark mutation was added.

## Tests added

- `tests/m147-bookmark-site-search-selection.cjs`: ResourceHub plan identity, configured/unconfigured rows, individual selection, invert, select-all, invalid-site rejection, stale IDs, stale keyword/bookmark selection, UI wiring, and 100-row pagination contract.
- `tests/m147-bookmark-site-search-selection-dom.py`: real Chromium DOM test for row rendering, initial configured selection, disabled unconfigured row, sequential individual unchecks, reselect, invert, select-all, clear, per-site links, and stale-plan invalidation.
- Both tests are included in `.github/workflows/jingsou-m144-regression.yml`; `resource/search-scope.js` is included in runtime syntax checks.

## Acceptance boundary

- Local source parsing and isolated Chromium DOM checks are being run before integration.
- CI must pass all pre-existing regression steps plus both M-147 tests before integration branch update.
- No live website searches are executed by the test. Real Hifini / LoFi FM keyword results and Windows Chrome task handoff remain host acceptance checks.
- No release ZIP is published from this feature branch. The existing PR remains open and unmerged until the wider host gates close.
