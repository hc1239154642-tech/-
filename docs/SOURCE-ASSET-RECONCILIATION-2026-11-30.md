# JingSou 历史源码资产逐项归集与语义集成核对（2026-11-30）

> 本文用于防止把历史 Bundle、未合并支线或旧补丁误当作当前最新版。所有“集成”结论均区分精确 Blob 一致与语义等效；未验证的来源明确保留。

## 1. 本轮核对对象

| 资产 | SHA256 / Commit | 结果 |
|---|---|---|
| 用户上传 WF Bundle | SHA256 038c0fa2b963430a0558cf133bf31bf05b9320fbdc01b5c321ad1ee605523083 | 本地 clone、git fsck --full --strict 通过；HEAD d484c0136f3e79324fde577c799f7cbd380ee3a3 |
| 用户上传 RECTIFICATION.patch | SHA256 8693215ddcd9668956c41c0307dd17efc161c9234952422587c5673af00b2eba | 基线与 PR 原 HEAD 两个目标文件 Blob 精确匹配；已按目标内容集成 |
| Library 中 R15-S51-S56 patch | SHA256 5333a7de7878cd4b7381a30085046ddc19703897d32a83c305c985d7cc217d5e | 16 files，+270/-81；原基线 b19a5b7 不在 Bundle/GitHub，不能直接应用 |
| Library 中 R15-S56 恢复报告 | 2026-11-26 状态报告及逐文件复核 | 明确记录 17205a9、b19a5b7、前置 Blob 3436dd2 未恢复 |
| Bundle 内 Alpha4 旧支线 | b8cb5d63cfb4fffa0b25586135d30163c065e736 | GitHub 当前仓库找不到；相对 d484 的共同祖先为 4a826a7，b8 有 1 个独有提交、d484 另有 145 个提交 |

## 2. Bundle refs 与当前 PR HEAD

当前 PR #48 分支：fix/144-unified-registry-ui-batch，HEAD 19503d4ebefdbf688c3220b049e0a379b7afb162。

| Bundle ref | Commit | 当前 PR HEAD 相对该点 | 判断 |
|---|---|---:|---|
| dev/bml-fusion | d484c0136f3e79324fde577c799f7cbd380ee3a3 | +128 / 0 behind | 已在当前提交祖先链 |
| baseline/r313 | fab426951c65114f642a1bd1debf28f1cc00192b | +277 / 0 behind | 已在当前提交祖先链 |
| dev/bm-l-evidence-fence | 56d0984890a0dd3d3dea9f68b54bde8e20a42b0d | +156 / 0 behind | 已在当前提交祖先链 |
| dev/bm-l-marker-handoff | 5e98d024ece0e5b1f85aa129238713f42540ee7e | +157 / 0 behind | 已在当前提交祖先链 |
| dev/bm-l-session-sync | 2383f5993da3f29bac11388cb201118884019665 | +158 / 0 behind | 已在当前提交祖先链 |
| dev/bml-test-admission | c574947bec71cc1676df239a33a7d5163fa014f8 | +155 / 0 behind | 已在当前提交祖先链 |
| archive/alpha4-pre-pagination | b8cb5d63cfb4fffa0b25586135d30163c065e736 | 不在 GitHub 当前 refs | 单独历史支线，语义逐项核对，不直接合并 |

本轮 Bundle 中没有以下对象：b19a5b7、17205a938096f6c949713aee1bc80b3e2696c25a、b984c1b21fe4cd857f2c5b8a2b8447d758186783、3436dd2。GitHub 当前仓库也无法读取这些对象。它们必须保持 UNVERIFIED_SOURCE / NOT_FOUND，不得由相似文件名或历史报告补造。

## 3. Alpha4 pre-pagination 支线：不直接合并，功能已被后续实现承接

b8cb5d6 只有一个独有提交，修改 8 个文件（4 个生产文件、4 个测试文件），+96/-5，内容包括：
- 资源库备份导入/导出及站点 ID/来源校验；
- 失败站点重试计划；
- 滚动采集及滚动位置恢复；
- 相应 DOM、归档、重试和滚动测试。

当前 PR 已有后续等效实现：
- resource/catalog.js：archive、library、retryPlan、task；
- resource/collector.js：extractScrolling；
- resource/hub.html / hub.js：exportArchive、importArchive、retryFailed、滚动采集入口；
- tests/resource-archive-dom.py、resource-archive-test.cjs、resource-retry-dom.py、resource-scroll-dom.py。

这些当前 Blob 与 b8 原提交 Blob 不相同，但对应功能和测试文件均存在，判断为 SUPERSEDED_BY_LATER_IMPLEMENTATION。不得把 b8 单独合并回当前主线，以免回退后续数据结构和 UI。

## 4. R15-S51—S56 补丁：原提交未恢复，后续代码语义承接但不是原始提交复原

Library 中原补丁共 16 个文件，+270/-81。其基线 b19a5b7、目标提交 17205a9 和前置 Blob 3436dd2 均不在本次 Bundle，也无法从 GitHub 读取。当前 PR 的对应文件 Blob 与原补丁目标 Blob 均不相同，不能声称“原补丁已原样应用”。

| 原补丁范围 | 当前 PR 中的后续实现 | 判断 |
|---|---|---|
| engines.js：统一解析已登记引擎，拒绝伪造路由、重复/未知 ID、隐藏引擎 | jingsouResolveDispatchEngines 已存在；engine-registry、r15-s57-s63-unified 有相关断言 | 语义已承接，Blob 不同 |
| background.js：限制自定义上传和旧入口误用 | 当前由统一上传适配器、upload-confirmation 和专用入口承接 | 语义已演进 |
| gallery-quality.js：后台恢复任务 FIFO 等待网络槽位 | 旧 withQueuedNetworkAdmission 未保留；当前 network-admission.js / JingSouNetworkAdmission.run 提供共享 FIFO、owner lock、TTL、槽位和取消检查 | 后续实现替代；r15-s57-s63-unified 测试实际模块 |
| background.js：逐引擎 engineCheckpoints | 当前 readBatchEngineCheckpoint、batchResumeLinks、batchRecoveryBlocks 存在，并扩展到页级回执 | 代码已存在，原来缺少直接单测；本轮新增 r15-batch-engine-checkpoint.cjs |
| resource/adaptive.js：用户经验、样本、人工修正和负面观察 | 当前 cleanEntry、cleanObservation、terms、rank/recall 机制存在 | 语义已演进 |
| resource/collector.js / learner.js：上传控件与上传结果观察 | 当前复杂 uploadFlow、文档绑定、上传结果确认和人工核对链存在 | 语义已演进 |
| engine-rule-seed-ui.js：学习入口回调 | 当前使用 onLearn，已替代旧 onStage 回调 | 已演进 |
| reverse-rule-extractor.js：来源签名 | 当前 sourceSignature 纳入 uploadPolicy 和 facet 元数据 | 已演进 |

原始 S56 的两个测试文件（v4-feedback-r15-s51-s56-dom.py、v4-feedback-r15-s51-s56-integration.cjs）不在当前 PR。后续测试已覆盖部分行为：
- r15-s57-s63-unified.cjs：真实 network-admission 模块、FIFO 不越序、取消不重放、上传包装器；
- bm-l-cross-branch-integration.cjs：104 个正式引擎规则、来源和非部署状态；
- m-scoped-consolidation.cjs：经验记录、规则反馈和图片观察；
- r15-s57-s63-upload-bound.cjs：文档绑定上传和失败边界；
- bml-workflow-trial.cjs / bml-workflow-checkpoint.cjs：学习器试执行和断点；
- 本轮新增 r15-batch-engine-checkpoint.cjs：旧任务不推断已完成、引擎定义/身份漂移、重复/未知/部分完成断点拒绝。

## 5. 其他尚未找回的历史来源

- 17205a9 / b19a5b7：R15-S51—S56 原始完整提交及其基线缺失。Library 有补丁和明确的恢复阻断报告，但没有包含目标提交的完整 Bundle。
- b984c1b：历史 WF 开发记录提到本地 5 文件 +85/-17 提交；当前 Bundle 和 GitHub 均无该对象，Library 搜索未找到可独立恢复的原始提交/Bundle。保留为 UNVERIFIED_SOURCE。
- 4600c07：曾被引用的 ZIP/归档标识，本轮无法读取其原始字节，也无法从当前 GitHub 获取该 commit。不得将其推定为某个当前版本。
- 旧 R15 恢复报告明确指出 S01-S02、S07-S10、S21-S26、S37-S39、S44-S50 等补丁缺口，以及 reverse-rule-extractor.js 前置 Blob 缺失；不可把 R14A 或部分重建源码称为完整 S56。

## 6. 本轮新增回归接线

本轮在 PR #48 新增：
- tests/r15-batch-engine-checkpoint.cjs；
- 将 r15-s57-s63-unified、batch-engine-checkpoint、bm-l-cross-branch-integration、m-eight-chain、bml-workflow-trial、bml-workflow-checkpoint、bm-l-deployment-negative、bm-l-browser-namespace 加入 M-144 GitHub Actions。

Workflow 已更新，但最新触发仍 runner_id=0、steps=[]，因此这些测试目前均为 NOT_RUN / ENVIRONMENT_BLOCKED，不得记为 PASS。

## 7. 当前状态

- 当前 PR #48 HEAD：19503d4ebefdbf688c3220b049e0a379b7afb162。
- PR 仍为 draft/open，未合并。
- RECTIFICATION 核心补丁已集成并核对目标 Blob。
- Alpha4 旧支线判定为后续功能替代，不直接合并。
- R15-S51—S56 原始提交仍未恢复；功能已有多项后续实现，但原始源码身份不能声称恢复。
- CI 未实际执行；本轮未生成安装包；Windows Chrome 实机验收未执行。

最终判断：当前源码主线已包含多项 S51—S56 的后续等效实现，但原始 R15-S56 Git 历史仍不完整。若需要原始提交级别恢复，仍需提供包含 b19a5b7 和 17205a9 的完整 Git Bundle 或原始 .git 仓库。
