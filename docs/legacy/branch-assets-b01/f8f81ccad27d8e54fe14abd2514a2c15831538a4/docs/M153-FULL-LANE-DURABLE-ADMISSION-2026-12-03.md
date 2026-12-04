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


## Additional integration pass — verified handoff and fail-closed collection identity

After tracing the live call path again, a further P0 downgrade path was found: when a collection retry/resume carried an existing `searchTaskId` but its durable bookmark-search history/target context could no longer be resolved, `collectionPlan` could previously continue with rows that no longer carried `searchTaskId` / `targetRunId`. That could silently turn a bookmark-bound collection into ordinary URL collection.

The fix now rejects this state before constructing the collection plan:
- If `expectedSearchTaskId` exists and `bookmarkContextForCollection` cannot prove the exact task and selected target IDs, stop with an explicit identity error.
- Do not remove the bookmark identity fields and continue as ordinary collection.
- The same guard applies to retry and resume, not just initial collection.

A second integration seam has been isolated as `bookmarkCollectionHandoff`:
- Requires both durable search-history admission and confirmed search-history completion receipt.
- Admits only `completed + verified` native results with matching `searchTaskId`, `targetRunId`, document ID, and bounded result sample.
- Excludes Google-site tabs that were merely opened, history-disabled searches, unconfirmed history updates, forged task/target identities, invalid samples, and duplicate result rows.
- Persists only the resulting target context; the in-memory verified samples remain the authority for document-bound collection.

The M153 identity regression now directly exercises:
- History-derived collection context restoration by exact task/query.
- Exclusion of opened fallback targets.
- Query/task mismatch rejection and selected-site subset enforcement.
- Verified handoff success versus history-disabled/unconfirmed states.
- Forged and duplicate result evidence rejection.
- Source-order gate ensuring a bookmark-bound collection cannot lose its identity and proceed.

Latest code checkpoint before this documentation update: `49381a3255d029f6ac644c29146e4570a485b654` (74 ahead / 0 behind). The exact-HEAD push and PR workflows still fail at job initialization with no steps and no downloadable logs; no test assertion output exists. This remains ENVIRONMENT_BLOCKED / NOT RUN, not PASS.


## Additional P0: collection facts require a completed search target

A further cross-layer contract check found that the background collection-history writer matched a target only by bookmark ID and target-run ID. That was insufficient: a known target that had only been opened as a Google-site fallback, or whose native search had failed, could be assigned a collection status by a direct/stale collection-history message even though no verified result document existed.

Correction:
- `updateBookmarkCollectionHistory` now accepts collection facts only when the matching durable bookmark target has `status === 'completed'` from the search phase.
- Target identity alone is no longer enough to establish collection eligibility.
- The collection receipt remains separate from the search status; collection failure is represented in `collectionStatus`, not by changing the search target status.
- Regression fixture corrected so collection-failed targets still have a completed search receipt, and explicit negative cases now reject both `opened` fallback targets and `failed` search targets without any storage mutation.

Also corrected a test-harness sequencing issue in `tests/m153-bookmark-collection-identity.cjs`: bookmark context recovery assertions are now awaited by the main test runner rather than launched in an unawaited async IIFE. Retry and resume checks now explicitly assert that the exact original task and same-session document evidence are required before collection proceeds.

Latest code checkpoint: `72c6809f7c36f0adefbf0dbb817844a41d98d99c` (80 ahead / 0 behind). CI remains job-initialization blocked where GitHub reports `steps=null`, `logs_url=null`, and no artifacts; no source test result is inferred from those failed runs.


## P0 integration repair — durable bookmark collection-history receipt outbox

A further crash-window gap was confirmed in the collection completion path:

1. The resource collection snapshot and pending task could be committed/cleared.
2. Only afterwards, the hub sent `bookmarkSearchCollectionUpdate` to the service worker.
3. If the service worker was unavailable or the history write/readback failed at that point, the resource data was already committed and the pending task removed, while no durable intent remained to retry the bookmark collection-history receipt.

This was a real durability gap, not merely a UI-status issue.

### Correction now committed

- Added `resourceHubAlphaV1BookmarkCollectionReceiptPending` as a validated, bounded outbox record.
- The collection snapshot commit and receipt intent are written in the same `chrome.storage.local.set` transaction.
- The all-failed collection path also stages the receipt in the same write that closes the pending task.
- Receipt delivery is acknowledged only on `{ok:true, updated:true}`; failed/missing acknowledgement leaves the outbox untouched.
- After acknowledgement, the outbox is cleared only under a Web Lock and only if the exact stored payload is still the one acknowledged; a newer/replaced payload is preserved.
- Resource-workbench startup attempts reconciliation, but a temporarily unavailable service worker does not prevent the resource library from loading.
- The existing manual history retry control also retries the bookmark receipt outbox.
- New bookmark collection is blocked before network work if a prior receipt remains unacknowledged, preventing an older receipt from being overwritten.
- Exact replay is safe because the background history updater already treats an identical terminal receipt as idempotent.

### Regression coverage added

The M153 identity contract test now exercises:
- acknowledgement false leaves the outbox pending;
- service-worker exception leaves the outbox pending;
- acknowledgement true clears the exact outbox record;
- a newer outbox payload arriving during delivery is not removed by a late acknowledgement;
- forged target-run identity and invalid collected-count combinations are rejected;
- source integration asserts atomic staging for both success and all-failed collection, startup retry, preflight blocking and manual retry;
- the asynchronous test runner emits PASS only after all awaited checks complete.

### Latest checkpoint and verification boundary

- Code HEAD at this note: `e536d2c115e828088c32755cb1eb024d5e1d9bd4`, 89 ahead / 0 behind from the M153 recovery anchor.
- M153 push run `47046931230` failed at job level with `steps=null`, `logs_url=null`; one controlled job retry was requested. This is still runner/environment blocked; no Node assertions have run.
- No Windows Chrome host test, no final TEST package, and no release/merge. PR #94 remains Open / Draft / TEST-ONLY.
