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


## 2026-12-03｜来源身份与执行真实性记录（v1.8.0）

### 唯一源码线
- Repository：`hc1239154642-tech/-`；可见性：当前连接器结果未提供，记 `UNKNOWN`。
- Canonical branch：`fix/m153-integration-dedup-audit`。
- PR：#94，base commit `f6f9e4141c9f61ba4f5c94b32784ab649b14f50e`（PR #48 集成线）。
- 本轮恢复/回退锚点：`1183e1da4e3a2ed08837d6f1ab97fc08ad091cfa`。
- 本轮起始 HEAD：`2aaa1ce9b102473b793a14d71a87bad4c9bd8dfd`；当前记录 HEAD：`43f669d75b7a6745ddd740873faf2809ba789013`。
- Tree SHA：GitHub 当前提交工具未返回 Tree 对象，记 `UNKNOWN / NOT RETRIEVED`；不得推测。
- 工作树：本轮通过 GitHub 远程文件接口直接提交，没有本地 checkout 工作树；工作树路径与 clean/dirty 状态记 `N/A`，不是“本地干净”。
- 不可变回退点：上述恢复锚点；本轮没有生成新的 Bundle 或安装包，故无新 Bundle SHA / ZIP SHA。

### 实际执行真实性
- 编排方式：`SERIAL_ORCHESTRATION`。本轮由单一会话按 DAG 顺序处理不同支线，没有真实同时运行的独立 Agent/工作树；不得称为实际多 Agent 并发。
- 审查方式：`SELF_REVIEW`。没有独立 Agent 执行，故不记独立复审完成。
- 已执行：Git 源码读取与回读、M153 生产回执函数隔离 V8 执行、27 条 JS/JSON 目录全字段隔离 V8 比较、6 个修改后 JS 文件的 V8 语法解析。
- 未执行：原生 Node 完整测试、GitHub Actions 成功运行、Playwright 五站探测、Windows Chrome 安装与四面板实机、104 站逐站真实上传/结果/分页、22 项宿主核销、最终 ZIP 构建。
- CI 阻断：最新 Run `47032550922` / Job `144000701991` job-level failure，`steps=null`、`logs_url=null`，标记 `ENVIRONMENT_BLOCKED / NOT_RUN`。
- 目标宿主：Windows Chrome；具体浏览器版本、扩展安装目录和当前安装实例身份尚未取得，host acceptance 继续 OPEN。

本记录用于满足来源身份、工作树和实际执行层级透明要求。不得把远程 API 提交描述成已在本地工作树验证，也不得把 V8 隔离执行、语法解析或源码静态复核升级成 Node/CI/宿主 PASS。
