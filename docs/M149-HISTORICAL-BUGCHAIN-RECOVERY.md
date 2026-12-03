# JingSou — Historical BUG-chain asset recovery (2026-12-02)

Status: original diagnostic files located in the user's Library and materialized for analysis. They are not yet committed into the Git repository. Recovery of these files does not itself close the Windows Chrome host gates.

## Five historical replay files referenced by the legacy regression

The original legacy.cjs regression names exactly these five files. All five are now present in the Library and their bytes were successfully materialized and parsed as JSON.

| File | Bytes | SHA-256 |
|---|---:|---|
| 2026-11-25-17-38.json | 72,855 | fd3d2d8051633adf325ced571c6dedb54f503f049d70b36fb1326df670906847 |
| 2026-11-25-17-15.json | 77,805 | 43f785954ddb4ef43ca88e9d1bf00ca3848c2f39d4bc6265e81b4e687cc842b1 |
| 下載.json | 67,673 | e33b0d0bcd105b65114d3a4404f2640af801b55b72bd1130af33ae1eff29d6a5 |
| 下載 (1).json | 100,005 | 82b78890c7a63c2a41401c475872ca36edf5703c030324b41fe7a012ff8e9655 |
| 21a182e4-e07f-4011-8ad5-fcb52d647793.json | 65,801 | fb8923671e4b582b9f375d98dacc93a82e55c1d2014f0d846da69deb3b87b7bb |

All five parse as jingsou-bugchain-v1 diagnostic exports. Their chain counts respectively are 7, 6, 8, 21 and 9. They cover historical engine upload, retry, result collection and continuation behavior.

## What this changes

- The previous PARTIAL_MISSING_5_HISTORY_FILES reason is no longer accurate for the Library archive: the five named replay files have been located.
- The files were not present in the current GitHub Actions workspace; CI cannot silently read the user's Library. A reproducible CI replay still requires an approved, privacy-reviewed fixture import into the repository or a controlled local test run.
- 2026-11-25-17-38.json contains ROTATION_PREPARED records, but every inspected record reports rotationAngle: 0 and unchanged 1664×1108 dimensions. It does not prove nonzero rotation, Enter/restore behavior, or preservation of the original image bytes.
- No F4 shortcut event or F4 default-on evidence was found in these five files. BUG-014 therefore remains PARTIAL.
- None of these files replaces the separate Yandex TR 97-result historical task 2026-11-26-09-32.json.

## BUG-007 / BUG-014 disposition

| BUG | Previous blocker | New evidence | Status |
|---|---|---|---|
| 007 rotation | Five replay files missing; interactive behavior incomplete | All five files recovered; historical rotation evidence only shows 0° preparation | PARTIAL — still needs nonzero rotation, Enter, restore-to-original, and original-byte integrity replay |
| 014 F4 default-on | Five replay files missing; no shortcut interaction proof | Five files recovered; no F4 event or first-install default evidence found | PARTIAL — still needs first-install Windows Chrome shortcut/permission interaction receipt |

Do not upgrade either item to PASS based on file recovery alone.


## 2026-12-03｜状态口径复核（后续台账优先）

本文件前文的 `PARTIAL` 表格记录的是 2026-12-02 历史回放资产恢复时的证据边界，不再代表当前本地专项回归状态。对照同一集成基线的后续台账：
- `docs/M148D-104-ENGINE-BUG22-AUDIT.md` 的 2026-12-02 最终口径：22/22 本地 PASS，22/22 Windows Chrome host gate OPEN。
- `docs/EF-G-BUG22-HANDOFF.md` 的最终口径：000A、000B、001–020、007、014 均列为本地 PASS；仍要求真实宿主核验。
- `docs/M148D-104-ENGINE-AND-BUG22-HOST-ACCEPTANCE.csv` 当前 126 行：104 个引擎 + 22 个 BUG；22 个 BUG 的 `source_status=PASS`、`host_status=OPEN`。

因此当前应表达为：
- BUG-007：本地专项测试 PASS；原始五份 JSON 的旋转记录仍只有 0°，不能作为非零角度实机证据；Windows Chrome host gate OPEN。
- BUG-014：本地权限生命周期模拟测试 PASS；原始五份 JSON 未发现 F4/shortcut 事件；Windows Chrome host gate OPEN。
- 本地 PASS 仅基于后续专项代码测试与本地回放口径，不得反向解释为历史 JSON 本身证明了非零旋转或 F4 原生行为。

### 104 引擎宿主台账复核
同一基线下的 `docs/M148D-104-ENGINE-EXECUTION-MATRIX.csv` 为 104 行：
- 104/104 `hostAcceptance=OPEN`。
- 47/104 只读公开入口探测为 `ENTRY_REACHABLE`；57/104 为 `NOT_PROBED`。
- 104/104 的 Windows Chrome 上传、站点接收、结果解析、分页均为 `NOT_RUN`。
- 47 个入口可达只证明 GET/导航，不证明文件上传、提交、采集、原图或 Gallery 归属。

该补充只修正文档状态歧义，不改变任何 PASS/OPEN 门禁，也不把本地结果升级为宿主验收。
