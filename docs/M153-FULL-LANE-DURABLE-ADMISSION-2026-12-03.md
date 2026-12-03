# M153 Full-Lane Integration Record — Durable Search Admission

Date: 2026-12-03  
PR: #94  
Branch: `fix/m153-integration-dedup-audit`

## Scope kept as one delivery lane

M153 remains one integrated delivery unit: selected bookmark plan → unique search task/target run identities → formal search result document and receipt → ResourceCatalog collection checkpoint → Gallery/asset evidence where applicable → durable history receipt and retry/recovery. Internal fixes and tests are not separate deliverable branches.

## Changes in this integration pass

1. Bookmark dispatch validates the complete plan identity before invoking any target callback: request/task identity, selection signature, target uniqueness, target-run identity, safe URL, target count and native/fallback state.
2. Dispatcher and history target normalization reject the same unsafe URL classes, including IPv4/IPv6 literals, localhost/local-only suffixes, credentials and non-HTTP(S) protocols.
3. Collection history receipts preserve search status separately from collection status; retries can recover failed targets, terminal success/empty cannot be downgraded, conflicting and late receipts are rejected, and readback is required.
4. Bookmark search admission now distinguishes a durable history row from the user's disabled-history preference. When history is disabled, search may proceed, but the result is explicitly search-only and cannot establish the bookmark-to-collection handoff. Task ID conflicts, storage exceptions and failed durable writes block external search side effects.
5. Initial search-history creation now reads back the stored record and acknowledges admission only if the persisted array matches the intended write.
6. The new durable-admission regression is registered in both M153 focused and M144 full regression workflows.

## Regression coverage added/extended

- Valid and forged task/target identities.
- Duplicate targets, invalid search mode, empty plans, javascript URLs, IPv6 loopback and local host suffixes.
- Forged dispatch is rejected before the execute callback.
- History admission: confirmed persisted row, history disabled, task-ID conflict, null response and storage exception.
- History initial write: readback success, readback mismatch, disabled history, duplicate task identity, concurrent duplicate start and forged target-run ID.
- Existing M153 collection receipt tests continue covering retry recovery, terminal states, duplicate/conflicting receipts, concurrent writes, unknown targets and readback mismatch.

## Current verification boundary

GitHub Actions runs are being created for the exact PR HEAD, but both M153 focused and M144 full jobs continue to terminate at job level with `steps=null` and `logs_url=null`. No Checkout or Node test result is available. This is an environment/runner block, not a test PASS and not a source assertion failure.

No Windows Chrome host test has run. No TEST installation package has been produced. PR remains Draft / TEST-ONLY and must not be merged or released until the full lane and host gates pass.
