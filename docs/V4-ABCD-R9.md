# V4.0.0.16 ABCD R9 / private HOST-TEST

Baseline: 9f4f30be53de436975690e7b2921863ecec1cfa1 (V4.0.0.15).

- A: configured single-site manual saves append to the existing bounded revision journal in the same storage write as the resource snapshot; unchanged saves do not append. No template: legacy manual save remains, not journaled. Journal history can export a V2 rollback verification package only when site ID, current template and active rule match the revision. Existing two-page deployment verification remains mandatory; no automatic rollback. No claims about native multi-key storage atomicity or complete history of other mutations. Capacity limits unchanged.
- B: eight locally reviewed public image-path candidates from IMU 2026.11.0 are dispatched by a fixed literal host table, with source lines and restricted anchored paths. No downloaded scripts, runtime rule compilation or automatic promotion. Total executable candidate families 28; real provider verification pending. Offline inventory tool lists 2,391 single-line replacement source references, 2,388 distinct host literals, as REVIEW_ONLY, not search engines or executed rules. Original source SHA-256 in evidence.
- C: bounded batch descriptor loader coalesces concurrent requests for same URL; budget counts unique attempted reads, failed work can retry within budget, stop rechecked before/after pending work. Actual gallery remains serial and batch-local. Synthetic three simultaneous callers -> one read. Real network/CPU/memory and cross-provider scheduling not measured.
- D: malformed pagination probe data stops, does not navigate/advance, preserves first page. Background retains malformed response instead of silently replacing falsy values, and reports partial results on new reason. Valid array/empty array behavior preserved. Eight old response cases isolated by 15 recursive probes. No new native provider-specific adapters.

## Three local review passes
1. 97/97 new logic checks, including source-line verification, valid/invalid paths, revision CAS, concurrency/cancellation/budget, and pagination cases.
2. Baseline vs new: 8 malformed responses isolated in 15 probes, all now rejected (one clean-group probe). Browser 38/38 (5 new single-site revision/rollback interactions); 18 health checks, 22 pagination checks, 25 existing scope checks. Health harness updated to load adaptive module and return existing document identity field. Offline Chromium with mocked extension APIs, not actual extension install.
3. 11 related Node scripts; 1539/1539 historical assertions; old icons and engine definitions unchanged. Build and source/manifest audit separately logged.

Not closed: native Chrome/Edge, live provider searches and actual downloads, IDB/Web Locks/native storage concurrency, full IMU conversion, real performance, provider pagination/preload, independent reviewers, public distribution licenses and remote Git sync. No public release/tag. Review is local, not three independent agents.
