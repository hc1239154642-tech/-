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


## Multi-lane integration batch — actual source merges and integrated test contract (2026-12-03)

Execution model for this batch: one integration branch, isolated file ownership per lane, shared identity contract through `JingSouIdentity`, staged PR merges into the integration branch, then one integrated regression workflow. No simulated independent agents are counted as reviewers or implementers.

### Lane A — bookmark search/collection history state machine
- PR #95 merged into the M153 integration branch; merge commit `e752159a569f53f1e475f274c9c7164b97da9e3c`.
- Owned files: `background.js`, `tests/m153-bookmark-search-history.cjs`, `tests/m153-bookmark-collection-history.cjs`.
- Search receipt aggregate status is derived from the complete per-target outcomes and checked against the caller's status.
- Native search targets cannot be reported as merely opened; Google-site fallback targets cannot be reported as native verified completions.
- The immutable stored target mode must match the receipt mode.
- Collection facts require a terminal search receipt and a completed native target; fallback-opened targets cannot receive collection facts.

### Lane B — ResourceCatalog snapshot identity
- PR #96 merged; merge commit `52766fe1c4303fe8e80966b83b220de1ca23128a`.
- Owned files: `resource/catalog.js`, `tests/m153-catalog-identity-contract.cjs`, `.github/workflows/m153-focused-regression.yml`.
- Search-bound snapshots now require their exact plan; malformed `searchTaskId` values return invalid data rather than escaping as exceptions.
- Completed task batches are validated against the corresponding one-target slice of the same plan.
- Legacy snapshots without search-task identity remain readable.

### Lane C — dispatcher receipt binding
- PR #97 merged; merge commit `9b78dfc580634927fccd6dd466a7aa0011f24436`.
- Owned files: `resource/bookmark-dispatch.js`, `tests/m153-dispatcher-uniqueness.cjs`.
- Native targets require a verified receipt with exact task/target/mode identity and a live document sample.
- Google-site fallback targets require an opened receipt with exact task/target/mode identity and a valid tab ID; they cannot carry a native collection sample.

### Lane D — identity-bound history replay repair
- PR #98 merged; merge commit `a4911ea7b26db9fd814b3887defeb7d4c272b8e5`.
- Owned files: `background.js`, `tests/m153-bookmark-search-history.cjs`, `tests/m153-bookmark-collection-history.cjs`.
- Both history update paths require the record's `id`, `taskId` and `searchTaskId` to agree.
- Exact replay with identical terminal target outcomes repairs stale derived summaries (search counts/status timestamps and collection aggregates) and verifies storage readback.
- Conflicting target outcomes remain rejected; summary repair is not permission to overwrite a different terminal receipt.

### Lane E — cross-module acceptance contract
- PR #99 merged; merge commit `f8b3d049966789e762cb1e06fc9de8eddfa05249`.
- Owned files: `tests/m153-cross-module-acceptance.cjs`, `.github/workflows/m153-focused-regression.yml`.
- The new Node test joins dispatcher -> search-history receipt -> live sample identity -> ResourceCatalog plan-bound snapshot -> collection-history receipt -> durable outbox acknowledgement/retry.
- It checks that fallback-opened targets are rejected for collection, search and collection summaries remain separate, and a late acknowledgement cannot delete a newer outbox record.
- The outbox test now imports the production structural `same()` helper, verifying object key order is ignored while array order remains significant.

### Integration correction discovered during final source review
- Commit `07691a8c3b6db10dc113310300bcfb1523e16743` corrected the concurrent search-history receipt fixture: both competing receipts are now individually contract-valid and differ only in terminal target outcomes. This avoids a false race test where both candidates were invalid before the queue was exercised.
- Commit `040c55c5bd8a7d86dc1354c3d95954074b3b2d3f` made the cross-module outbox test use the production structural equality helper rather than a test-only approximation.

### Current verification boundary
- Current code HEAD at this note: `040c55c5bd8a7d86dc1354c3d95954074b3b2d3f`.
- The focused workflow includes the existing M153 identity/admission/history/dispatcher contracts, the new catalog identity test, and the new cross-module acceptance test.
- The latest M153 push run `47051501809` and PR run `47051508242` both failed before any job step: `steps=[]`, `logs_url=null`, log download returns BlobNotFound. Therefore the Node test files are committed but **no real test script execution result is available**. Do not report the tests as passed.
- PR #94 remains Open / Draft / TEST-ONLY. No merge to the base release branch, no package build, and no Windows Chrome host verification.


## 集中批次继续｜统一 SearchTask ID 准入边界（2026-12-03）

### 新发现
对照实际调用链：
- Resource Hub 通过 `crypto.randomUUID()` 创建 requestId；
- `ResourceBookmarkDispatch.build()` 原先允许 1–128 字符任意非空 requestId；
- `JingSouIdentity.searchTaskId()` 原先只做 512 字符上限校验；
- 但 background 搜索历史更新与持久化 collection receipt outbox 都要求 `^[a-zA-Z0-9:_-]{20,90}$`。

因此共享派发器可能接受一个合法计划、实际执行网站搜索，但后台历史和 outbox 随后拒绝该任务身份，产生“搜索执行了、历史无法落账”的跨模块断裂。

### 已提交的修复
- `resource/identity.js`：统一 `searchTaskId()` 为 20–90 字符、仅允许字母数字及 `:_-`，与 background/outbox 准入一致。
- `resource/bookmark-dispatch.js`：`validPlan()` 与 `matches()` 对损坏/越界身份 fail closed，返回 false 而不是把身份校验异常泄漏给调用方。
- `tests/m153-dispatcher-uniqueness.cjs`：增加短 ID 拒绝、build 拒绝、invalid plan 不抛异常、matches 不通过；将测试请求 ID 改为满足持久化契约的值。
- Resource Hub 生产调用使用 `crypto.randomUUID()`，符合新边界；已检查 M153 focused workflow 中其它任务身份夹具，均满足该范围。

### 证据与状态
- 三个源码/测试文件已回读确认。
- 提交：
  - `9207a2c657fc3ace88b45692cf950c13c2ed43d5`（identity）
  - `7726f61509876512b00f036714838706a3df7551`（dispatcher）
  - `4b6833e390c45e9b9a3a87f0ef41706b31acd1bf`（regression）
- 相对前一集成 HEAD `4e28b68c92124b68b50dc8f906411863f233a398`：3 commits ahead / 0 behind；三个目标文件均在当前分支头部。
- 最新精确 HEAD 的 M153 Push Run `47055974134`、PR Run `47055977576` 均 job-level failure，`steps=[]`、`logs_url=null`，日志 BlobNotFound。没有 Node 测试执行回执，本修复只记为源码已提交、测试待运行，不记 PASS。
- 不再对同一 runner startup 故障无限重试；保留为外部执行环境阻断，继续推进可独立完成的源码收口。


### 统一身份修复的兼容性复核（纠正记录）

在检查完整 M144 依赖后，发现不能把 20–90 字符限制施加到通用 `searchTaskId()`：Gallery/Photo Evidence 的历史通用任务 ID（例如旧测试和兼容数据中的短任务键）不属于书签搜索历史的专用命名空间。若对通用函数加严，会误伤 Gallery 证据记录读取与旧数据兼容。

已在同一批次内纠正为：
- `searchTaskId()` 保持原有 1–512 字符通用兼容边界。
- 新增 `bookmarkSearchTaskId()`，只对书签搜索任务实施与 background/outbox 一致的 20–90 字符白名单。
- `bookmarkTargetRunId()` 改为调用 `bookmarkSearchTaskId()`，因此所有书签目标身份均受专用边界保护。
- Dispatcher 的 build / matches / validPlan 全部使用专用书签任务身份函数；无效计划 fail closed。
- `tests/m150-identity-contract.cjs` 明确覆盖通用短 ID 仍可用、短书签任务 ID 必须拒绝；M148 照片证据测试继续使用通用 task ID。
- 修正了测试摘要中的过时固定断言数量。

### 本地真实 Node 运行证据（有限范围）
- 使用 Node 20 执行从当前 GitHub 分支回读并以 Git blob SHA 核对一致的 `resource/identity.js`（blob `277c5b80cc554356f66ad634496db09b1df4369c`）。
- 8 项运行断言通过：通用短任务兼容、书签专用短 ID 拒绝、目标身份拒绝、合法书签任务与 targetRunId、asset SHA 标识及旧 Gallery ID 兼容。
- 这是真实本地 Node 模块执行，但不是完整 M153 测试套件，也不替代 Actions / Windows Chrome 验收。
