# V4.0.0.19 R12 / BUG-001 + PIN-HD

Immutable baseline: 41fe53a744a8b1e915d94457e22106f86677cf5d (4.0.0.18).

## Actual original bookmark reproduction
- Input supplied by user, not included in repo or output packages. UTF-8, 1,954,784 bytes; actual inert Chromium parser: 13,860 valid links, 291 folders, depth 7, 92 inferred template hints. No claim that those hints are valid search engines.
- Baseline fails on original file with 10,000 node cap. Binary search of homogeneous synthetic HTML: 10,000 passes / 10,001 fails, 14 probes. New 50,000 passes / 50,001 fails. Both import entry points tested with original input, settings preview (not engine registration), workbench append, readback after reinitialization, full JSON export/re-import, user rejection, write failure, and old rule preservation. Existing test site + import wrapper: 14,153 nodes. No raw bookmark URLs in these evidence logs. Storage and Web Locks mocked, actual offline Chromium DOM; native extension acceptance remains open.
- Resource node limit increased to 50,000 including folders; file and portable archive byte limits 64 MiB. Compact archive export, write-size guard before commit. Lazy tree, 20-row rule editor pages on large libraries, 100-row incremental plan display; data and selected state independent of mounted DOM. Native storage/peak memory of large libraries unmeasured. Old versions reject >10k; backup before downgrade, do not attempt to reopen large libraries in R11.
- Other reported original `bookmarks_2026_10_8.html` unavailable; root cause unknown.

## A/B/C/D changes
A: import confirmation counts cumulative nodes/folders and distinguishes bookmarks from engine registration; read-only registry links exact Pinterest host to IMU line 25201. No automatic deployment or shared persistent registry migration.
B: independent implementation of public Pinterest vwebp / constrained legacy pinimg CDN rule from IMU 25201–25213. 1200x JPEG fallback is a local heuristic, not confirmed original. Reject credential/query/fragment/non-image inputs; preserve existing normal size conversion behavior. No external code copied from Pinterest Enhanced GPL project. Candidate-only, existing decoded comparison required. No live original/metadata or srcset validation. Rule category count unchanged (enhancement of existing Pinterest family).
C: capacity, display, archive and selection changes; retain existing search/probe budgets and concurrency; no global network scheduler or live performance claim.
D: valid continuation provenance is passed to HD candidate derivation; reject invalid/credential URL provenance, preserve legitimate historical arrays; candidate expansion scans at most first 16 accumulated links plus existing 3 fields and emits <=6. No new provider navigation/preview/metadata request or claimed live dynamic pagination.

## Local review
1. 93 logic assertions, 48 vwebp input combinations; baseline 95 partition probes, legacy normal-size outputs unchanged; 50k core archive and overflow; registry and provenance.
2. Original Rainsee and boundary bisection; 22 new offline Chromium assertions including two entry points, archive/rollback and rendering. 19 prior importer checks also pass.
3. 17 related Node regression scripts + 1539 historical assertions; 6 offline Chromium suites including R12 (22), R11 (19), resource pagination (22), persistence (12), R4 aggregate (44), scope/icon (25). Some suites overlap, counts are not unique feature counts. Audit immutable commit and manifest; private HOST-TEST only. No independent agent review, native extension, live Pinterest, live providers, native download verification, global IMU conversion, or public release/remote Git authorization.
