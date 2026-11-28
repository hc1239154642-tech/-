# JingSou R15 CODE-MAP

Map generated from the recovered R15 source tree; anchor commit before this map: `51cde0da12b605014fcccf2f4f1c740e7342d987`.

## Runtime entrypoints

- `manifest.json` — MV3 identity, permission boundary, service worker, popup/options/content scripts.
- `background.js` — service-worker orchestration; engine dispatch, upload handoff, batch task state machine, task DB integration, page execution, alarms/startup listeners.
- `popup.html` / `popup.js` — primary extension panel and search launch UI.
- `options.html` / `options.js` — engine catalog and settings management.
- `resource/hub.html` / `resource/hub.js` — bookmark/search-rule resource workspace, manual collection, task recovery and history archive entry.
- `research/history.html` / `research/history-store.js` / `research/history-ui.js` — historical resource database and management UI.

## Shared execution path

- `engines.js` — engine catalog and URL construction.
- `search-engine-capabilities.js` — capability classification/preflight.
- `adapters/upload-rules.js`, `adapters/visual-entry.js`, `adapters/upload-confirmation.js` — site-specific upload selection and handoff evidence.
- `background.js:createSearchPageAPI()` — shared page API for bind/read/navigate/scroll/next-page actions.
- `resource/collector.js:executeBound()` — tab URL + documentId binding before/after injected page actions.
- `resource/collector.js:navigateBound()/waitNavigationBound()` — document-targeted navigation mutation and exact destination/new-document readiness receipt; no blind retry.
- `search-continuation.js` — bounded pagination, result merging/provenance, stop reasons.
- `network-admission.js` — FIFO admission tickets and owner/slot locks; stores metadata only, never replays network payloads.
- `persistent-task-queue.js` — validated durable task index, state transitions, recovery metadata; not itself a worker scheduler.
- `background.js:processBatchTask()` — IndexedDB-authoritative batch task runner, attempt/generation guards, engine terminal checks and page receipts.

## Storage and recovery

- `background.js` + task DB module(s) — batch task authority and page receipts.
- `persistent-task-queue.js` — compact mirror/index; `mirrorBatchTaskIndex()` is its writer.
- `resource/hub.js` — resource task checkpoint and manual recovery controls.
- `history-outbox.js` + `research/history-store.js` — historical archive outbox and persistence.

## Main regression suites

- `tests/r15-s57-s63-unified.cjs`, `tests/r15-s57-s63-upload-bound.cjs` — shared execution/upload boundary.
- `tests/r15-s61-document-fence.cjs`, `tests/r15-s61-page-receipts.cjs`, `tests/r15-s62-shared-page-api.cjs` — document/page receipt and shared API contracts.
- `tests/recovery-r15-integration.cjs`, `tests/recovery-dispatch.cjs` — task ownership and recovery.
- `tests/legacy-alpha3/legacy.cjs` — engine/catalog/config/route/recovery/historical replay.
- `tests/*-dom.py` — selected DOM/UI regression with mocked extension APIs; not a substitute for a real installed extension/provider test.

## Known boundaries

- Exact cross-browser-restart page continuation is not implemented. A page receipt is an observation tied to the original task/attempt/engine/tab/document; after browser restart the document identity may be gone. The safe path is pause, retain confirmed results, and require explicit user continuation.
- `manifest.json` does not request the `alarms` permission. Do not claim an alarm-driven keepalive or unattended MV3 scheduling guarantee.
- Site-specific upload and provider logic remains in adapters by design; common orchestration is shared, not every provider-specific action.

## a608e21 continuation: design/sogou source rules
- `adapters/visual-entry.js:designSurface()/scan()/open()` — exact camera/button ownership, host/auth/semantic input checks; shared read-only `referenceMetadata()`.
- `adapters/upload-runtime.js:uploadToJjkjnet()/start()` — one entry owner; safe specialized drop and scoped semantic file handoff, no unverified replay.
- `adapters/result-rules.js` → `background.js:collectImagesFromTab()` → `resource/engine-rule-seeds.js` / `resource/reverse-rule-extractor.js` — shared 3 exact source-scoped result contracts, no guessed priming scroll; `search-continuation.js:continuationPolicy()` explicit-link-only.
- `tests/r15-s63-design-entry-dom.py`, `tests/r15-s63-design-sogou-dom.py`, `tests/r15-s63-design-provider-contract.cjs` — offline entry, parser, pagination, evidence registry and boundary checks; no live claims.

## BM-L evidence and paused checkpoints
- `resource/hub.js:captureRuleSample()/verifyRulePages()/recheckRulePages()` — shared single and multi deployment, exact document and transient sample identity, pagination, permission fence, final resource lock check. `renderCollector()` receipt keyword string and one-shot receive UI fence.
- `resource/adaptive.js:effectiveRuleKey()/evidence()/rejectedForDeployment()` — common effective rule identity and explicit negative review across recall/ranking/deployment; old storage shape unchanged.
- `resource/collector.js:pausedLearnerDraft()/pausedDraftList()/updatePausedDraft()` → `resource/learner.js` → `tasks.js:refreshRecovery()` — explicit durable paused draft, bounded CAS, fresh document on restore; no scheduler/auto replay or approval persistence.
- `tests/bm-l-rule-evidence-dom.py`, `tests/bm-l-paused-draft-dom.py`, `tests/bm-l-paused-draft.cjs`, `tests/bm-l-deployment-negative.cjs` — real offline UI and mock extension APIs, precise failure boundaries.

### BM-L test-admission increment (parent 56d0984)
- `bookmark-import.js`: `inferTemplate`, `normalizeSearchTemplate`, `contextRequest` import contracts; `tests/bml-import-admission.cjs`.
- `engines.js:buildEngineUrl` → `keyword-result-route-guard.js:buildGuardedGet/check/retryUrl` shared guarded GET admission/evidence. Runtime caller background.js; no provider verification implied.
- Real host admission: `tools/build_alpha.py` private candidate. Host policy remains blocked; isolated user test profile required.
