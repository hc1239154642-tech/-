# JingSou 当前基线｜V4.0.0.28 TEST

> 本文件是新会话交接入口。**每次开始工作先刷新 Git 实时状态，再读本文件；旧报告、旧 BUG 清单不得覆盖当前 Git 基线。**
> 记录时间：2026-12-05（UTC）

## 1. 当前唯一测试基线

- 产品：JingSou
- 版本：`4.0.0.28`（TEST only）
- Manifest：MV3（`manifest_version: 3`）
- 运行文件：204
- ZIP：`JingSou-consolidated-local-test.zip`
- ZIP 大小：目标为 204 个运行文件、约 8.85 MB；每次构建的精确字节数和 SHA-256 以最新成功 Actions artifact 内的 `BUILD-IDENTITY.json` 为准，不从历史报告复制固定哈希。
- 历史参考包（Run `47518882127`）：8,847,954 bytes，SHA-256 `06b13827fd9cba690e393a79de13e9db120afa47f231b222beeb0baef67ecbc2`。
- 打包修复复测（Run `47520679330`）：已排除根目录交接文档，204 个运行文件、8,847,955 bytes，ZIP CRC/逐项回读 PASS；当次身份测试因把字面量 `HEAD` 与完整 SHA 比较而误报，已修正测试脚本，不能将该次失败归因于插件包。
- 构建基线：`958b006b004d6ff05dde6dcc06ba3e6295ca626b`
- 精确合并检出构建提交：`9eff80b19ccc4f2bbe93608daeb861b8609ac404`
- 构建树：`c449d350cd683199c41f53832a93961ab4e43232`
- 构建回读：ZIP CRC 与逐项精确回读 PASS
- Artifact：Run `47518882127`，Artifact ID `15931903039`
- 重要限制：CI 生成包的版本、文件数、大小与当前测试基线元数据吻合；若要证明用户本机 ZIP 与 CI ZIP 字节完全相同，仍需用户 ZIP 的 SHA-256 或原文件。

## 2. Git 实时检查点（记录时）

- 仓库：`hc1239154642-tech/-`
- 集成分支：`integration/v4-convergence`
- 代码检查点 HEAD：`6f500c009f4c75ffeaf6b0566e4ddd1c73408212`
- 本交接文件提交：`ac1b4ad86a4558ac3ccf6b65c5e5ad975e5214b7`（仅新增基线文档，不改运行时代码）
- 文档提交后的 PR head：`ac1b4ad86a4558ac3ccf6b65c5e5ad975e5214b7`
- PR：[#100](https://github.com/hc1239154642-tech/-/pull/100)（Draft，未合并）
- 主分支基线：`225398c7beb6cdc11db7d733ac74ed1204566f1d`
- 相对先前检查点 `e57b138f931be3eeac2f257c56dec535bfae41dc`：前进 13 个提交。

**新会话必须重新查询当前分支 HEAD、PR head/base、最新 Actions run 和构建产物。以上 SHA 是本次记录值，不可在未来会话中不经刷新就当作最新值。**

## 3. 本轮自动化证据

- 文档提交后的复核工作流：Run `47519712685`（对交接文档提交触发；开始时为 in_progress，必须刷新最终状态，不得继承前一轮结论）。

最近已完成的源码回归工作流：
[Main V4 initial integration admission｜Run 47520679330](https://github.com/hc1239154642-tech/-/actions/runs/47520679330)

该次 CJS 316/316、Yandex 合成回执、Python/DOM、Chromium 离线交互均通过；打包内容已回到 204 文件并通过 CRC/逐项回读。身份测试误报（`HEAD` 未解析）已在后续提交修复，最终准入仍因 I01–I12 缺少规定的人工/宿主证据而阻断。后续新会话必须刷新更晚的 workflow run。

- CJS 差分回归：当前 316/316；保留通过 176、同测试恢复 2、变更测试通过 49、新增测试通过 89；新失败 0、缺失测试 0。
- Bing / Google Lens 上下文恢复：新增 CJS 测试通过。覆盖唯一结果身份、文档替换拒绝、缺少最终发布校验时 fail-closed；不是实际 Bing/Google 网站验收。
- Pinterest 续页性能：新增 CJS 测试通过。Pinterest 续页采用单视口增量采集，等待上限 4 × 450ms；Bing 原有等待策略保持 5 × 650ms。不是 Pinterest 实站多页耗时验收。
- 图片准备尺寸证据：7 项 CJS 断言通过，覆盖原图/上传副本尺寸、字节数、JPEG 元数据、超大解码拒绝和缺少解码器时 fail-closed。
- Yandex TR：97 结果回执校验器使用合成 fixture 通过；CI 明确没有重放原始 97 卡片语料，也没有 Windows Chrome 实站验收。
- 学习台/网页标记器：当前离线 DOM 与交互测试通过，包括标记工作台与录制分离、统一控制组；CJS 覆盖同站文档导航后的暂停/恢复及停止后对已记录文档重新分析。以上仍是隔离 Chromium/模拟 transport，不等于 Windows 原生扩展跨标签验收或正式规则交接验收。
- 统一引擎管理：两个管理页面均通过离线 DOM 测试；144 个独立 ID，104 正式 + 40 候选分离。
- Chromium：本地文件选择、拖放、多图任务、图库身份/选择状态和 IndexedDB 下载校验测试通过；provider traffic 为 0，不是实际第三方网站下载验收。

**工作流最终结论仍为 FAILURE。** 失败发生在最终语义/实机准入门禁：I01–I12 均未达到 PASS，缺少规定的人工审查和真实宿主证据。不能把“316/316 CJS 通过”表述成“完整 CI 通过”或“产品验收完成”。

构建身份还明确记录：
- `remote_sync: NOT_RUN`
- `host_acceptance: NOT_RUN`
- `independent_review: NOT_RUN`
- `license_review: BLOCKED for public distribution`

## 4. 当前六项收口范围

以下六项取代旧报告中的旧缺陷队列，逐项更新证据；不以静态测试冒充实机验收。

| # | 当前事项 | 已有源码/自动化证据 | 尚缺的验收 |
|---|---|---|---|
| 1 | 网页标记器与学习台分离、统一交互 | 分离与统一控制组的离线 DOM/CJS 测试通过 | Windows Chrome 原生交互、跨文档/跨标签行为、人工标记到学习规则的完整交接 |
| 2 | Bing、Google Lens 上下文变化后的任务恢复与结果收束 | 新增 CJS 覆盖唯一结果身份、文档变化拒绝、最终发布校验 | 两站真实上传/结果页上下文变化、恢复和最终图库收束实测 |
| 3 | Yandex TR 上传与结果采集 | 历史回执校验和 97 项合成 fixture 校验通过 | 当前版本在真实 Yandex TR 网站完成文件上传、提交、结果采集、续页和图库归属 |
| 4 | Pinterest 多页采集耗时 | 增量视口和有界等待 CJS 测试通过 | 真实 Pinterest 多页/动态加载的耗时、去重、卡片累计和终止条件实测 |
| 5 | 图片准备尺寸证据与高清下载全链路 | 7 项尺寸证据 CJS 通过；Chromium IndexedDB 下载校验通过 | 原图字节、实际下载文件、像素尺寸/格式、SHA-256、失败重试与最终图库证据的端到端核验 |
| 6 | 40 个候选网站逐站审核并择优扩展 | 官方来源能力分级 40/40 已记录；候选保持 disabled / non-executable | 逐站核对地区/登录/桌面入口、上传、提交、结果、分页、原图、许可；只有逐站证据充分的候选才可转正式引擎 |

## 5. 引擎数量口径

- 正式引擎：104
- 来源候选：50
- 其中排除的 research-only：10
- 统一管理中的待审核候选：40
- 当前候选全部：`pending-review`、`enabled=false`、`executable=false`、`hostVerified=false`、`collectionVerified=false`。
- 40/40 来源分级完成只代表资料来源与能力边界有记录，不代表 40 个网站实测通过。
- 104 引擎执行矩阵：47/104 入口只读 GET 返回 200，57/104 未探测；104/104 的 Windows Chrome 上传、服务器接收、结果路由、解析、分页、原图和图库归属均为 NOT_RUN，hostAcceptance 全部 OPEN。入口可达不等于上传成功。
- 40 个候选的来源证据分级记录为 40/40；50 个来源候选中另有 10 个 research-only 排除项，不进入 40 个待审核候选。

## 6. 已作废资料的处理规则

用户已明确：**旧报告及旧 22 项 BUG 清单作废，不再作为当前整改/验收清单。**

- 上传文件 `集成回归不通过.txt` 属于旧 PR #48 / M-144 阶段报告，不是 V4.0.0.28 当前报告。
- 仓库内 `M148D-104-ENGINE-AND-BUG22-HOST-ACCEPTANCE.csv`、`BML-BUG22-LOCAL-REPLAY-20261128.md` 等只保留历史追溯用途，不自动恢复其中的 22 项为当前 BUG。
- 当前工作范围以本文件第 4 节六项为准。后续新发现的问题另建新编号，附最小复现、根因、修复差异和回归证据；不得把旧 22 项换名后重新计数。

## 7. 新会话开工顺序（强制）

1. 先查 GitHub 当前 `integration/v4-convergence` HEAD、PR #100 head/base、最新 workflow run 和 artifacts。
2. 核对构建产物的 `BUILD-IDENTITY`、manifest、运行文件数、字节数和 SHA-256。
3. 以当前 HEAD 的源码、测试、CI 日志和本文件为依据；不从聊天摘要、旧上传报告或历史 PR #48 报告推断当前状态。
4. 将历史报告标为历史证据；如与当前 Git 冲突，以当前可复核 Git 对象和最新测试回执为准。
5. 按第 4 节六项继续集中整改。可并行源码审查和测试，但不虚构独立 Agent、真实网站访问、Windows 实机或人工审查。
6. 不合并、不公开发布、不做仓库清理，直到六项验收证据、三轮复审、回退验证、许可核验和最终准入门禁真实通过。

**验收原则：源码存在 ≠ 测试通过；离线模拟通过 ≠ 实站通过；CI 构建成功 ≠ Windows 实机验收；工具返回成功 ≠ 产品交付完成。**
