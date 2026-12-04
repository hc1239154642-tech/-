# JingSou R15 S61—S63 blocker register

Last reviewed against commit `51cde0da12b605014fcccf2f4f1c740e7342d987`.

| ID | Class | Evidence / impact | Required closure | State |
|---|---|---|---|---|
| BLK-001 | Source provenance | Original S56 commit `17205a938096f6c949713aee1bc80b3e2696c25a` is not present in the recovered history. R15 work continues from the reconstructed Recovery tree; it cannot be represented as byte-identical to original S56. | Recover original S56 full source/Bundle or explicitly accept Recovery baseline for future product line. | OPEN |
| BLK-002 | Host environment | Managed Chromium policy has `ExtensionInstallBlocklist: ["*"]` and `URLBlocklist: ["*"]`. Playwright extension worker is not registered; localhost/file/chrome:// navigation is blocked with `ERR_BLOCKED_BY_ADMINISTRATOR`. | Run the candidate in user's unmanaged Windows Chrome profile or a controlled browser image without blocking policies; verify MV3 worker, IndexedDB, restart. | BLOCKED_ENV |
| BLK-003 | Independent review | No independent Agent was actually invoked; all three review passes so far are SELF_REVIEW. | Obtain an independent reviewer with full source, diff, raw logs and acceptance matrix; record review identity and findings. | NOT_RUN |
| BLK-004 | S61.3 exact resume | Page receipts persist page/tab/document identity, but browser restart invalidates tab/document identity. Current behavior pauses safely, retains confirmed results and requires explicit user continuation; it does not resume the exact page unattended. | Design and test a safe rebind protocol with explicit user confirmation and provider-specific reproducible page locator; do not reuse stale document IDs. | PARTIAL_LIMITATION |
| BLK-005 | S60 MV3 scheduling | Durable task metadata exists, but manifest has no `alarms` permission and `persistent-task-queue.ensureAlarm()` is not wired as a scheduler. Do not claim guaranteed periodic wake after worker suspension. | Either keep explicit user/event-driven recovery without new permission, or obtain approval for a permission change and design alarm lifecycle. | DESIGN_BOUNDARY |
| BLK-006 | S62 provider coverage | Common page API is wired into major entry points; provider-specific upload/readiness flows remain. Not all provider branches have real-site verification. | Build provider-by-provider evidence matrix and test authorized sites in real Chrome; preserve specialized adapters. | OPEN |
| BLK-007 | S63 old bug acceptance | Selected legacy DOM/Node regressions pass; full historical bug matrix and every prior bug ID have not all been re-executed in real host. | Map all extant bug IDs to current code and execute each acceptance case; mark missing source/evidence NOT_RUN. | OPEN |
| BLK-008 | Public distribution | Test build identity marks public distribution license review blocked. | Complete dependency/license provenance and distribution review before public release. | OPEN |

## Retest triggers

- BLK-002: browser image, policy or host changes.
- BLK-001: original Git Bundle/source becomes available.
- BLK-004/005: recovery scheduler or manifest/permission changes.
- BLK-006/007: provider adapters, shared API, search continuation or bug-fix changes.
- BLK-003/008: independent reviewer or distribution scope becomes available.

### a608e21 site continuation review
- BLK-002 remains: `/etc/chromium/policies/managed/` explicitly blocks extension installs. No live upload/API/native transaction certification.
- BLK-006: ZNZMO/JJK exact numeric limits and popup contract remain unknown; all three real pagination contracts unknown. Read-only public pages not a runtime sample. Strict scope may pause on changed DOM; request a sanitized actual DOM/host receipt rather than guessing.
- BLK-007: original 22 BUG ledger recovered by exact file lookup; current per-test status is recorded in delivery evidence, not final host closure.
- BLK-009: missing `/mnt/data/Image Max URL.js` and five external historical JSON fixtures. Keep existing source/provenance, no substitute fixture represented as historical input; recheck only when exact original bytes supplied.

- BM-L paused draft: native browser restart and true in-flight learning task lease NOT_RUN / not implemented. Local metadata/candidate recovery only; no document or approval replay. Managed Chrome policy continues to prohibit native installation/live navigation. Independent reviewer and authorized provider API remain NOT_RUN. BM12/BM14/BM15 formal closure remains open; no S64 advance.

### 2026-11-28 — BLK-009 historical input recovery update
- Exact original `Image Max URL.js` is now present in the runtime and its SHA256 matches the historical record `b520b9e4304c6f126419800233cf47dcd1e23e565bd01f23bc80d0ab104ebf2c`.
- The five JSON inputs consumed by `tests/legacy-alpha3/legacy.cjs` were recovered; historical replay now passes 1539/1539.
- Original `Rainsee_20261012_162325.html` was recovered from the Library and its full resource import regression passes 22/22.
- Therefore BLK-009 is **RESOLVED for the named local replay inputs only**. This does not close native Chrome, live-site, independent review, 104-engine or 22-BUG host acceptance gates.
