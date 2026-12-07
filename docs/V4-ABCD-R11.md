# V4.0.0.18 ABCD R11 / private HOST-TEST

Baseline f5cffecebeb18af938028791a35e784355765cbc (V4.0.0.17).

## Actual increment
- A: derived read-only registry export, under existing snapshot lock and base check; JSON explicitly not live verified, no deployment or consolidation of underlying stores.
- B: six additional reviewed IMU fixed-prefix transformations (source lines 41611, 42660, 42703, 43119, 45155, 48574); 18 compiled prefix entries total, 46 cumulative HD families. Original source line hashes and compiler/runtime parity checked. No new live verification or search candidates.
- C: bookmark preview groups render at most 100 additional entries on demand, selection remains data-based including undisplayed entries. Existing dual HD scheduler retained; global cross-task scheduling not implemented.
- D: explicit-link-only continuation extended from four to all 19 IMU candidate engine IDs (and same namespace); no arbitrary dynamic click fallback for those candidates. Existing engine catalog unchanged. No real provider-specific adapter/preload added.
- Import regression: both entry points accept at most 64 MiB instead of 8 MiB, bounded BOM-less UTF16 detection and undeclared GB18030 fallback on recognizable markup, nested DD lists supported, description links excluded, more explicit filename and node-cap errors. Combined resource library retains 10,000-node cap including folders; no destructive replacement. Ordinary URL bookmarks belong in resource workbench, not directly in keyword search configuration.

## Evidence and limits
- 308/308 combined R10/R11 Node assertions (includes 99 added against prior 209 count), compiler parity and all 19 IMU continuation IDs. 15 related Node scripts passed, historical replay 1539/1539.
- Offline Chromium: 19/19 new assertions, including five synthetic baseline failures isolated in nine recursive probes, exact user prefix with synthetic completion parsed by both baseline and new version, resource hub actual file picker with simulated extension storage, registry export and paged preview.
- Actual Rainsee_20261012_162325.html and bookmarks_2026_10_8.html not available; provided prefix incomplete within first A tag. Synthetic completion preserves four folders and URL on both versions, so no claim that prefix explains failure or original files have passed. Need full originals and exact error. If combined library hits 10k limit, splitting files does not remove cumulative cap.
- No native extension installation, native storage/locks or live provider testing, no independent agent review, no public distribution license approval, no remote push. Preserve baseline. No formal release tag.
