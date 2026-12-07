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

当前 PR #48 分支：fix/144-unified-registry-ui-batch，HEAD 593f1d4a3654080a63048337f3fc46738b3438fe（本轮审计文档提交前；后续仅文档/测试环境接线提交另行记录）。

| Bundle ref | Commit | 当前 PR HEAD 相对该点 | 判断 |
|---|---|---:|---|
| dev/bml-fusion | d484c0136f3e79324fde577c799f7cbd380ee3a3 | +136 / 0 behind | 已在当前提交祖先链 |
| baseline/r313 | fab426951c65114f642a1bd1debf28f1cc00192b | +285 / 0 behind | 已在当前提交祖先链 |
| dev/bm-l-evidence-fence | 56d0984890a0dd3d3dea9f68b54bde8e20a42b0d | +164 / 0 behind | 已在当前提交祖先链 |
| dev/bm-l-marker-handoff | 5e98d024ece0e5b1f85aa129238713f42540ee7e | +165 / 0 behind | 已在当前提交祖先链 |
| dev/bm-l-session-sync | 2383f5993da3f29bac11388cb201118884019665 | +166 / 0 behind | 已在当前提交祖先链 |
| dev/bml-test-admission | c574947bec71cc1676df239a33a7d5163fa014f8 | +163 / 0 behind | 已在当前提交祖先链 |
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

原补丁中 4 个被修改的历史测试（v4-feedback-r15-s15-dom.py、s21-dom.py、s31-batch.cjs、s33-legacy.cjs）以及 2 个新增测试（v4-feedback-r15-s51-s56-dom.py、v4-feedback-r15-s51-s56-integration.cjs）均不在当前 PR。后续测试通过新模块和新断言承接了大部分行为，但不是原测试文件的逐字恢复；详细映射见第 8.2 节。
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
- 10 个 Node 测试：r15-s57-s63-upload-bound、bml-learner-upload-intent、bml-upload-document-fence、r15-s61-upload-replay、r15-s61-page-receipts、m-scoped-consolidation、resource-adaptive-v3-regression、r15-s62-rule-feedback-gate、r15-template-feedback、r15-s63-site-rule-continuation；
- 4 个 Playwright DOM 测试：r15-s57-s63-learned-upload-dom、bml-custom-upload-form-fence-dom、r15-s62-executable-upload-rules、r15-s63-site-result-parsers-dom。4 个 DOM 测试已改用 Playwright 管理的 Chromium，不再硬编码 /usr/bin/chromium。

Run #167/#168 的 M-144 Job 均为 steps=null、logs_url=null；Runner Smoke Run #3 失败且没有创建任何 Job。日志不可取、无 artifact。因此以上新增测试目前均为 NOT_RUN / ENVIRONMENT_BLOCKED，不得记为 PASS。

## 7. 当前状态

- 当前 PR #48 HEAD（本报告更新前）：06d7a2d71db0cee7c1f5ad4f2d9e1a16a2d17d5a。
- PR 仍为 draft/open，未合并。
- RECTIFICATION 核心补丁已集成并核对目标 Blob。
- Alpha4 旧支线判定为后续功能替代，不直接合并。
- R15-S51—S56 原始提交仍未恢复；功能已有多项后续实现，但原始源码身份不能声称恢复。
- CI 未实际执行；本轮未生成安装包；Windows Chrome 实机验收未执行。M-144 Run #168（46429976148）与 push Run #167（46429966373）均在步骤启动前失败；独立 Runner Smoke Run #3（46429962515）没有 Job。

最终判断：当前源码主线已包含多项 S51—S56 的后续等效实现，但原始 R15-S56 Git 历史仍不完整。若需要原始提交级别恢复，仍需提供包含 b19a5b7 和 17205a9 的完整 Git Bundle 或原始 .git 仓库。


## 8. 2026-11-30 后续复核｜原 R15-S51—S56 补丁的实际应用边界

### 8.1 原补丁的真实应用检查

- 本地文件 JingSou-R15-S51-S56-集中源码.patch SHA256：5333a7de7878cd4b7381a30085046ddc19703897d32a83c305c985d7cc217d5e，16 个路径，+270/-81。
- 在用户上传 WF Bundle 的 d484c01 工作树上执行 git apply --check：失败。9 个生产文件的上下文不匹配；4 个旧测试文件路径不存在。该结果证明它不能直接应用到 d484c01，不代表补丁本身损坏。
- 补丁 9 个生产文件的目标 Blob 前缀与当前 PR HEAD 的 9 个对应 Blob 均不一致；因此当前实现不能标为原补丁精确应用。
- 原基线 b19a5b7、目标提交 17205a9 和前置 Blob 3436dd2 仍未找回。当前处理方式是逐项验证后续实现是否语义承接，不伪造原始提交历史。

### 8.2 原测试与后续测试映射

| 原补丁关注点 | 当前后续源码/测试 | 当前结论 |
|---|---|---|
| 正式引擎注册身份、路由防伪、重复/未知/隐藏引擎 | jingsouResolveDispatchEngines；engine-registry.cjs、bm-l-cross-branch-integration.cjs、r15-s57-s63-unified.cjs | 后续实现存在；不是原 Blob |
| 自定义上传安全、文件控件唯一性、交接后不重复派发 | resource/collector.js 的 customUploadInput；r15-s57-s63-upload-bound.cjs、bml-upload-document-fence.cjs、r15-s57-s63-learned-upload-dom.py、bml-custom-upload-form-fence-dom.py、r15-s62-executable-upload-rules.py | 后续实现与专项测试存在 |
| 后台 FIFO 网络槽位及取消清理 | network-admission.js；r15-s57-s63-unified.cjs | 后续共享 FIFO 实现；不是旧 gallery-quality.js 函数的原样保留 |
| 批量任务逐引擎/逐页断点身份 | readBatchEngineCheckpoint、commitBatchPageReceipts；r15-batch-engine-checkpoint.cjs、r15-s61-page-receipts.cjs | 后续实现存在，新增直接断点测试 |
| 用户经验、样本、人工修正与负面观察 | resource/adaptive.js；m-scoped-consolidation.cjs、resource-adaptive-v3-regression.cjs、r15-s62-rule-feedback-gate.cjs | 后续经验库实现与负面门禁测试存在 |
| 学习器上传控件、结果变化与文档身份 | resource/learner.js、resource/collector.js；bml-learner-upload-intent.cjs、r15-s57-s63-learned-upload-dom.py、r15-s61-upload-replay.cjs | 后续实现与专项测试存在 |
| 规则种子 UI 的学习回调 | resource/engine-rule-seed-ui.js 使用 onLearn；r15-template-feedback.cjs、m-scoped-consolidation.cjs | 后续接口存在；仍需实机验证 |
| 逆向规则来源签名和上传策略版本 | resource/reverse-rule-extractor.js 的 sourceSignature 纳入 uploadPolicy 与 facet 元数据；r15-template-feedback.cjs | 后续版本绑定存在 |
| 站点结果解析与分页续接 | background.js 专用结果解析；r15-s63-site-result-parsers-dom.py、r15-s63-site-rule-continuation.cjs | 后续站点规则与 DOM 测试存在 |

### 8.3 本轮新增 CI 接线

为避免测试存在却未进入持续回归，本轮将以下 10 个 Node 测试加入 M-144 workflow：

- r15-s57-s63-upload-bound.cjs
- bml-learner-upload-intent.cjs
- bml-upload-document-fence.cjs
- r15-s61-upload-replay.cjs
- r15-s61-page-receipts.cjs
- m-scoped-consolidation.cjs
- resource-adaptive-v3-regression.cjs
- r15-s62-rule-feedback-gate.cjs
- r15-template-feedback.cjs
- r15-s63-site-rule-continuation.cjs

另加入 4 个离线 Playwright DOM 测试：

- r15-s57-s63-learned-upload-dom.py
- bml-custom-upload-form-fence-dom.py
- r15-s62-executable-upload-rules.py
- r15-s63-site-result-parsers-dom.py

上述 4 个 Python 测试已改为使用 Playwright 安装的 Chromium，不再硬编码 /usr/bin/chromium。这只是让 CI 浏览器来源可复现，不代表这些 DOM 测试已经执行通过。

### 8.4 当前实际回归与 CI 状态

- tests/m-final-write-time-evidence.cjs：从当前 PR HEAD 读取生产源码和测试源码，在隔离 V8 harness 中执行，9 项业务回执/图片字节时效断言全部通过；这不是 Node 20 原生 CI。
- tests/r15-batch-engine-checkpoint.cjs：从当前 PR HEAD 读取 background.js 和测试源码，在隔离 V8 harness 中执行，10 项断点断言全部通过；这不是 Node 20 原生 CI。
- GitHub Actions M-144 Run #168（46429976148）和 Run #167（46429966373）失败；Run #168 Job 141886456214、Run #167 Job 141886794413 均返回 steps=null、logs_url=null；取 Run #168 日志返回 BlobNotFound，无 artifact。对先前 Run #164 的 Job 做过一次受控重跑，仍无步骤或日志。
- 独立 Runner Smoke Run #3（46429962515）失败且 jobs=[]，说明最小 echo / Node / Python 诊断也没有进入任何 Job 步骤。
- 现有证据只能标记为 ENVIRONMENT_BLOCKED / NOT_RUN；具体 Runner/账户/服务端原因未证实，不能归咎于测试代码，也不能标 CI PASS。

## 9. 本轮源码基准与发布边界

- 本轮功能及回归接线基准：ffa01293824b775478160f31e87340ff4d6cd1c0；随后增加 Runner Smoke 诊断提交 06d7a2d71db0cee7c1f5ad4f2d9e1a16a2d17d5a。本报告更新前 PR HEAD 为 06d7a2d。
- 对照 Bundle refs（以 06d7a2d 为 HEAD）：d484c01 +138、baseline/r313 +287、bm-l-evidence-fence +166、bm-l-marker-handoff +167、bm-l-session-sync +168、bml-test-admission +165；均为当前 PR HEAD 的祖先。
- PR #48 继续 Draft / TEST-ONLY；未合并、未生成正式安装包、未完成 Windows Chrome MV3 实机验收。
- RECTIFICATION 两项写入前复核已集成并完成隔离测试；R15-S51—S56 原始 Git 提交身份仍未恢复。功能语义承接不等于原始历史源码复原。


## 10. 2026-11-30 文件树级核对与 UI/版本身份

### 10.1 Git Tree 逐文件哈希对照

对每个检查点的完整递归 Git Tree 读取所有 blob 路径及 SHA，再与当前 PR HEAD 的 Tree 比较。当前 HEAD（本节提交前）为 b8f33e31c577fc8fccbd676cf32e06693fd92650，Tree 为 20b669e6478f626aefa1d9cf94ab3c7c7cde9c1a，共 626 个文件。

| 对照来源 | 来源文件数 | 字节完全相同 | 同路径但内容变化 | 已删除路径 | 当前新增路径 |
|---|---:|---:|---:|---:|---:|
| BML c574947 | 487 | 397 | 90 | 0 | 139 |
| WF d484c01 | 540 | 475 | 65 | 0 | 86 |
| e514911 | 606 | 550 | 56 | 0 | 20 |
| 4c4eea0 | 614 | 588 | 26 | 0 | 12 |

Tree SHA：
- BML c574947：27502d3a9d8a7af0364cd7dda2bbbf4cb3e50c7f
- WF d484c01：b762c902b39ec173caf745350ccd86df2e0cec65
- e514911：d73791222824eb4cb77169ac5cdfd28507ef26b5
- 4c4eea0：41db8f6a01d32daac7dd02995403349557820130
- 当前 PR HEAD：20b669e6478f626aefa1d9cf94ab3c7c7cde9c1a

**解释边界：** 所有来源路径都仍在当前 Tree 中，没有路径级删除；90 个 BML 文件和 65 个 WF 文件发生了内容变化。这个结果能证明文件路径保留和内容差异，不能单独证明每个变化都正确，也不能证明原始历史补丁逐字恢复。

### 10.2 当前 UI 和插件版本已从源码侧核实

- 4c4eea0 的 manifest.version 是 4.0.0.24；当前 PR HEAD 的 manifest.version 是 4.0.0.25。
- 当前 popup 有 4 个同级工作面板：reverse、keyword、resource、lab；四个 Panel 容器均存在。
- Options 中存在 builtinEngineManager，说明包含 104 正式 + 40 待核验的统一管理器。
- popup.js 和 options.js 从 chrome.runtime.getManifest().version 读取版本；在 popup/options 的源文件中未发现硬编码的 4.0.0.24。
- 当前 engine-registry.js 含 144 条统一目录统计，workspace-registry-status.js 为工作台提供统一管理入口。
- tools/build_alpha.py 从传入的 Git Commit 解析 Commit/Tree，使用 git show 读取运行文件，生成 BUILD-IDENTITY.json，并对 ZIP CRC 和每个文件回读做校验。
- tests/build-archive-identity.py 校验预期 source_commit、Manifest 版本 4.0.0.25、BUILD-IDENTITY、popup/options/engine-registry 等关键文件。

**结论：** 当前 Git 源码已经更新到 4.0.0.25，并包含新版四面板与统一管理器；之前的 4.0.0.24 归档不是当前源码版本。当前仍没有从这条 HEAD 成功生成并验收新的 4.0.0.25 安装包，因为 GitHub Actions Runner 未进入测试步骤。

### 10.3 仍缺少的外部实物证据

用户实际 Chrome 已安装的扩展目录/ZIP、扩展详情页版本和当前界面截图尚未作为可哈希的原始安装包资产进入本轮审计。因此无法对“用户当时看到的旧版界面”做安装目录逐文件比对，也不能断言实际安装包就是某一个已识别的 4.0.0.24 ZIP。下一次包验收必须从 Chrome 扩展目录导出实际文件并记录 SHA-256，再与本节的 Git Tree 和新生成 ZIP 比较。

## 11. 2026-11-30 候选能力分类复核补记（PR #48 后续 HEAD）

### 11.1 Pond5 能力边界纠正

- 官方帮助中心 https://www.pond5.com/help/en/articles/10086049-searching-using-pond5-visually-similar-search（2026-02-16）明确说明：用户可从本地电脑上传或拖放图片/视频，以视觉相似性查找 Pond5 素材。
- 原候选目录将 v4-pond5 标为 research，与已确认的人工上传入口不一致。本轮修正为 manual，source 改用官方帮助中心页面。
- 说明明确限定为 Pond5 库内相似素材搜索，不宣称全网反向图片搜索；自动上传、采集、下载仍未开放。
- research/v4-visual-lab/catalog.js 与 catalog.json 同步修改，逐 ID/字段比较一致。
- 新增 tests/v4-visual-lab.cjs 断言，锁定 Pond5 manual 模式、官方来源和“不是全网反搜”的边界。

### 11.2 人工交接回归计数纠正

- 50 项统一候选中，当前模式统计为：manual 21、semantic 4、research 23、explicit-post 1、api-offline 2。
- 21 个 manual 项均能从 V4Expansion.handoff() 返回 MANUAL_ONLY 和非空操作说明；4 个 semantic 项均能生成带有“景观建筑参考”上下文且包含“不编造”约束的提示词。
- Pond5 改为 manual 后，人工交接选项由 24 项变为 25 项。原 DOM 回归仍断言 manual=20、handoff=24，属于测试期望值陈旧；已修正为 manual=21、semantic=4、handoff=25。
- 统一管理注册表隔离构建回归：正式 104、待核验 40、研究排除 10、总计 144；ID 唯一；所有待核验候选仍不可执行、未启用、未标记实站验证。
- 本轮 V8 隔离执行的候选/注册表专项断言通过；未运行 GitHub Node 20 CI，也未运行真实 Chromium DOM 测试或 Windows Chrome 实机。

### 11.3 CI 当前状态与发布门禁

- 新提交后 GitHub Actions 已触发 M-144 workflow，但 Job 仍返回 failure，且 GitHub API 返回 steps=null、logs_url=null，日志 BlobNotFound、无 artifacts。
- 这与测试断言失败不同；本轮标记 ENVIRONMENT_BLOCKED / NOT_RUN，Runner 具体故障原因尚未证实。
- PR #48 保持 Draft / TEST-ONLY，不合并、不打正式包。四面板与统一管理器仍需 Windows Chrome MV3 实机核验；40 个候选的逐项来源/条款核验仍未全部关闭。
### 11.4 Magnific（原 Freepik）官方资料更新

- 官方现行帮助文档 https://www.magnific.com/ai/docs/troubleshooting 说明可在搜索栏上传或拖入图片查找视觉相似资源，并支持照片、矢量、插画、图标、视频、模板等类型筛选。
- v4-freepik 保留历史兼容 ID，但显示名称为 Magnific（原 Freepik）；source 更新为现行帮助文档。能力仍标为人工交接、仅限 Magnific 平台内素材搜索，不宣称全网反搜或自动化 API。
- 新增 v4-visual-lab.cjs 断言，防止后续又把 Magnific 误标为全网反搜。
- 当前基准的 V8 隔离复核再次通过：候选 50、manual 21、semantic 4、可选交接 25；21 个 manual 交接协议均有非空说明，4 个语义提示均通过；JS/JSON 目录逐字段一致；统一注册表 144=104+40，另排除研究专用 10 项。

## 11.5 集中回归静态复核补充｜人工交接计数断言

- 对照候选源目录、扩展交接白名单和实验室 DOM 测试后，确认完整 50 项候选当前模式计数为 manual 21、semantic 4、research 23、explicit-post 1、api-offline 2。
- `tests/engine-registry.cjs` 原“所有 manual 候选都有交接协议”断言仍写死 20，与当前目录 21 不一致；这是可确定的测试期望值陈旧，和 GitHub Runner 分配失败是两个独立问题。
- 已将该断言改为 21；循环仍逐项检查每个 manual 候选均能返回 MANUAL_ONLY、官网/来源 HTTPS 地址及非空交接说明。未删减逐项检查，也未降低候选安全状态要求。
- 该改动目前属于源码静态整改；在 GitHub Actions Runner 实际执行前，不记录为 Node 20 CI 通过。


## 11.6 测试断言与当前官方证据再次对齐

- 进一步逐行检查 `tests/engine-registry.cjs` 时，发现两条与当前目录已更新内容冲突的旧断言：Magnific 仍期待旧图标搜索博客、60MB 限制；Pond5 仍期待旧来源 URL 并标记为 research。
- 当前目录实际已将 Magnific 更新为现行帮助文档，描述平台内视觉相似搜索；Pond5 已更新为官方 Visual Similar Search 帮助中心，并标记 manual，限制为 Pond5 库内相似素材搜索。
- 已将两条断言改为核验当前官方来源、当前能力边界和 MANUAL_ONLY 交接协议；不扩大自动化能力、不把图库内检索冒充全网反搜。
- 连同上一轮修正的 manual=21 计数，当前已静态识别并修正三处会导致测试失败的陈旧期望值。源码更新已提交；原生 Node 20 CI 仍受 Runner 未分配阻断，尚未得到执行回执。


## 11.7 Magnific 人工交接说明与官方能力对齐

- 候选目录及实验室备注已采用 Magnific 当前帮助文档，描述搜索栏上传/拖放图片并按素材类型筛选平台内视觉相似资源。
- 复核发现 `research/v4-visual-lab/expansion.js` 的人工交接文案仍残留旧 Freepik 图标搜索专用描述，范围比当前官方资料窄，且会误导人工操作。
- 已更新交接说明为 Magnific 平台内视觉相似素材搜索，列明照片、矢量、插画、图标、视频、模板筛选；继续明确不是全网反搜，不自动采集或下载，许可逐项核验。
- 新增回归断言，将候选目录能力、交接说明及安全边界绑定，避免后续再次出现“目录已更新、交接仍旧版”的分叉。


## 11.8 40 个候选来源证据分级审计

- 已按来源身份复核 40 个待核验候选：33 个 provider-doc、4 个 mobile-doc、3 个 community-list。
- 4 个移动端来源仅能证明 App 入口；3 个 community-list 仅能证明 AiPrice 跨平台聚合能力，不能证明 AliExpress、淘宝、1688 原生开放桌面上传。
- Etsy 来源链接已规范化为官方产品公告；新增测试锁定 Etsy/eBay/Amazon/Wildberries 移动端范围，以及三家商城第三方聚合证据边界。
- 40 项全部继续禁用、不可执行、未标记实站验证。来源分级不等于实站适配通过。


## 11.9 104 个正式引擎矩阵完整性与缺口复核

- 对 `docs/EF-G-104-engine-rule-matrix.csv` 使用正确 CSV 解析器复核：104 行、104 唯一 ID；reverse 44、keyword 54、design 6；liveVerified=0。
- 未知字段计数已写入 `docs/M-144-104-ENGINE-GAP-AUDIT-2026-11-30.md`。特别是 popup 70、visual-entry 65、upload/limits 各 62、method 61，结果与恢复/证据类多字段仍有 60 个未知。
- 新增矩阵完整性测试并接入 M-144 workflow；该测试阻止把 engine-id、adapter-family、shared-policy 等元数据标签冒充真实逐站验收。


## 11.10 BUG-22 本地回放证据口径纠正

- 对照原始整改台账、验收核销台账、BUG-22 handoff 与 `tests/legacy-alpha3/legacy.cjs`，发现历史快照 22/22 PASS 与后续 1534/1539（缺 5 项历史 JSON）两种记录分别对应不同时间的素材状态，不能混写成当前全部通过。
- 发现 legacy.cjs 将用例异常记录为 FAIL 后仍可能退出码 0；已修复为缺文件 BLOCKED/退出码 2、普通断言 FAIL/退出码 1、全 PASS 才退出码 0。
- 当前状态统一为 20 项本地证据 PASS、BUG-007/014 PARTIAL、22 项真实宿主门禁全部 OPEN。11 月 28 日完整快照保留为历史证据，不作为当前完整素材齐全的证明。
