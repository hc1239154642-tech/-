# JingSou M153–M160 Parallel Integration Workstreams

Date: 2026-12-03  
Integration line: `fix/m153-integration-dedup-audit`  
PR: #94 (Draft / TEST-ONLY)  
Recovery anchor: `1183e1da4e3a2ed08837d6f1ab97fc08ad091cfa`

## Operating model

Use one integration worktree and one canonical public contract set. Workstreams may progress concurrently only across disjoint modules or explicitly versioned interfaces. Do not represent simulated reviewers as independently running agents. Merge workstream changes into this integration line in small, reviewable commits; do not create parallel copies of shared identity, persistence, or receipt APIs.

Every workstream performs multiple internal cycles: inspect current implementation and evidence; write positive and negative tests; implement the smallest root-cause correction; rerun affected and adjacent regressions; record unresolved host-only checks. A workstream is not complete because its code compiles or its test count is large.

## Workstreams

| Lane | Scope | Primary contracts | Exit evidence |
|---|---|---|---|
| A — M153 identity and receipts | SearchTask, TargetRun, document identity, history receipts | searchTaskId, targetRunId, documentId; search state distinct from collection state | stale/forged/duplicate/concurrent receipt tests; retry recovery |
| B — ResourceCatalog and Gallery | durable collection snapshots, Gallery handoff, asset identity | one search task and one target run mapped to one collected asset set | no lost/duplicate assets; task snapshot and gallery identity match |
| C — Photo Evidence Ledger | original bytes, SHA-256, source and verification | evidenceId, assetId, verificationId, sourceId | byte-level positive and tamper/identity mismatch negative cases |
| D — Learner and formal executor | manual grants, candidate ledger, learned rules and executor handoff | grant/document/origin binding; rule revision and executor receipt | no unverified candidate enters formal execution; real executor readback |
| E — Engine adapters | 104 registered engines, upload, result parsing, pagination and original-image retrieval | engineId, engineRunId, upload intent and observed result evidence | per-engine live evidence; unavailable sites explicitly blocked, never inferred PASS |
| F — Product and regression integration | M159/M160, unified manager, history, 22 historical defects | shared registry and UI state contracts | old behavior preserved; defect-by-defect regression and host evidence |

## Shared dependency DAG

```text
A: SearchTask / TargetRun / Document identity
             |
             +-------------------+
             |                   |
B: Catalog -> Gallery      D: Learner -> Formal executor
             |                   |
             +---------+---------+
                       |
C: Photo Evidence Ledger
                       |
E: engine adapters ----+
                       |
F: UI / history / legacy regression
                       |
             final integration gate
                       |
        CI -> Windows Chrome TEST package
                       |
           host acceptance and release review
```

## Two-round path to first Windows Chrome test

### Round 1 — contract closure

- A: receipt state transitions, retries, late arrivals, idempotency, task/target binding.
- B: verify actual collection commit order, pending checkpoint recovery, Gallery ownership and alias consistency.
- C: verify byte evidence and all cross-module IDs; add tamper, replay, and mismatched-source negatives.
- D: trace learner grant through candidate ledger to the formal executor; preserve unverified/manual-only boundaries.
- E: classify each engine by actual observed capabilities; do not promote unverified adapters.
- F: run M159/M160 and existing historical regression suites; preserve existing UI behavior.
- CI: diagnose job-level startup failures separately from source test failures.

### Round 2 — integration candidate

- Merge only compatible lane changes into this integration line.
- Run native Node tests and the complete focused CI suite.
- Run syntax checks and archive identity checks.
- Build an exact-HEAD TEST package only after the CI build gate is executable.
- Verify install, update, rollback and clean-profile behavior in Windows Chrome.
- Deliver the first host-test package with an explicit test checklist and known limitations.

## Test package gate

A Windows Chrome TEST package may be issued only when:
1. The archive is built from the exact recorded HEAD and its SHA-256 is verified.
2. Native Node tests and syntax checks actually execute and pass.
3. No required CI job is in job-level startup failure or NOT RUN state.
4. The package is explicitly labeled TEST, not production or release.
5. The remaining host-only test matrix is documented.

## Final release gate

First host testing is not release acceptance. Release still requires applicable 104-engine live evidence, the 22-item historical defect ledger, three rounds of adversarial review, Windows Chrome regression, recovery/rollback evidence and final archive identity.

## Current verified blockers

- Latest observed CI jobs returned `steps=null` and `logs_url=null`; job logs retrieval returned 404 BlobNotFound. This is recorded as environment/job-startup blocked, not source-test failure and not PASS.
- No Windows Chrome host receipt is attached to this commit.
- No verified TEST archive is attached to this commit.
- PR #94 remains Draft / TEST-ONLY; do not merge or publish.


## 2026-12-03｜M159 人工授权绑定反例扩展

对 `visual-v4/manual-result-learner-bridge.js` 的人工结果页只读凭证校验进行边界复审。新增 `tests/m159-manual-grant-learner-bridge.cjs` 负例：
- grant expiresAt 早于当前时间或不等于 authorizedAt + 5 分钟；
- authorizedAt 位于未来；
- pageUrl 带 query；
- target origin 与 grant origin 不一致；
- 当前标签仍在 loading；
- 确认历史 documentId 或 grantExpiresAt 与凭证不一致。

这些反例必须 fail closed。生产授权边界仍为只读；不会通过该授权自动上传、提交或采集。测试源码已更新并完成 V8 语法解析，但由于 GitHub Actions Job 在步骤启动前失败，本轮原生 Node 测试为 NOT RUN，不记 PASS。Windows Chrome 实机门禁仍 OPEN。
