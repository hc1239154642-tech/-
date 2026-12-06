# JingSou 当前活动验收台账｜001–012

**核验日期：** 2026-12-06  
**产品基线：** JingSou V4.0.0.28 TEST / Chrome MV3  
**仓库：** `hc1239154642-tech/-`  
**当前 PR：** [#100](https://github.com/hc1239154642-tech/-/pull/100)，Draft / TEST-ONLY，未合并  
**开发分支：** `integration/v4-convergence`  
**本文件用途：** 本轮 001–012 唯一活动验收台账。每次新会话先实时核对 Git HEAD，再按本台账继续；不得以旧聊天、旧报告、旧安装包或已作废的 BUG 清单替代。

## 1. 状态口径

- 本表 001–012 是当前验收组，不是旧 22 项 BUG 的重新编号。
- 旧 22 项 BUG 清单已作废，不恢复、不迁移、不作为活动缺陷队列。
- 只记录源码、自动化、CI、真实网站、Windows Chrome 实机各自能够证明的范围。
- Mock、静态检查、DOM、离线 Chromium、合成回执不等于真实网站通过；CI 通过也不等于 Windows Chrome 实机通过。
- “已有代码/本地测试通过”不能核销真实网站或宿主验收。
- 发现源码问题后，先遵守当前开发规则中的反馈收集边界；未收到“BUG 反馈完毕”或明确集中整改启动指令前，不擅自改业务运行时代码。允许继续 Git 核验、只读审查、测试夹具修复、证据整理和报告维护。

## 2. 当前 001–012 验收清单

| 验收组 | 当前源码/离线证据 | 尚未关闭的验收条件 | 当前状态 |
|---|---|---|---|
| 001 学习台 | 有独立网页学习台、目标网页绑定、快捷导航；导航展开嵌套 details 的 CJS 检查存在 | 五阶段产品流程仍未完整呈现；导航与每个阶段的真实内容/交接位置需逐项核对；Windows Chrome 跨页面实机验证 | 部分完成 |
| 002 录制器 | 单页/同站多页统一录制入口；暂停、继续、停止及跨文档暂停状态有 CJS/离线 Chromium 检查 | 原生扩展、多标签/跨文档真实网站录制、暂停恢复与检查点实机验证 | 部分完成 |
| 003 标记器 | 独立标记工作区、录制中标记、停止后补标、八步候选、人工判定与证据节点控件已存在；离线交互及归档测试存在 | 五阶段中的人工修正、规则审核和正式执行器交接仍需端到端核对；真实站点双样本和 Windows Chrome 验证 | 部分完成 |
| 004 多引擎执行 | 有上传就绪、上下文恢复、重试和任务身份相关代码及本地专项测试 | 按原始记录核对具体表现；真实上传、结果恢复、任务/图库归属和失败恢复仍需实站回执 | 待核销 |
| 005 高清筛选与图库 | 高清筛选要求已核验原图；隐藏已选图片纳入下载/重搜；选择状态离线回归存在 | 32×32 卡片预览与原图尺寸分开显示；空图库/残留卡片矛盾；批量操作范围；真实界面复现和验收 | 部分完成 |
| 006 Yandex TR/KZ | 有上传就绪、上下文恢复、地区入口及重试相关实现 | TR、KZ 分地区真实上传、网站接收、结果采集、任务归属和不重复上传回执 | 待实机 |
| 007 Bing/Google Lens | 有结果上下文恢复、任务身份和重试相关代码；存在离线专项测试 | 真实上传、跨文档导航/刷新/标签切换后的恢复，结果归属和重复采集核验 | 待实机 |
| 008 图片准备 | 已修复仅凭文件头标记尺寸已核验的缺口；损坏图片拒绝和解码缺失反例有本地测试 | 真实 Chrome 解码、真实上传及诊断数据回读 | 本地专项通过，实机待验 |
| 009 Pinterest 采集耗时 | 有续页增量扫描、等待时间相关实现及本地性能契约测试 | 真实 Pinterest 首批耗时、三页总耗时、结果数量、懒加载/续采完整性 | 本地专项通过，实机待验 |
| 010 Yandex TR 入口 | 有地区入口、上传就绪及恢复相关代码 | 与 006 的真实 TR 上传/结果链路合并核验；不得把入口可打开或文件控件存在当作上传成功 | 部分完成 |
| 011 全球视觉资源工作台 | 工作台、书签、资源搜索、学习台、规则/候选研究和统一引擎管理已有源码；两处管理页的 144 ID/104+40 结构 DOM 检查通过 | 对照原始界面反馈逐项核验；统一管理、收藏/启用、书签与正式执行器、规则/经验交接是否真正闭环 | 部分完成 |
| 012 搜索引擎覆盖 | 当前目录为 104 正式记录 + 40 待核验候选；正式入口计数为反向搜图 44、关键词/设计素材 60 | 逐站核对 144 项身份、重复网站、地区、双能力映射、适配器及真实可用性；候选保持禁用，不能为凑数量升级 | 部分完成 |

## 3. 012 数量口径

- 正式引擎：104 条。
- 待核验候选：40 条。
- 正式反向搜图入口：44 条。
- 正式关键词/设计素材入口：60 条，其中关键词 54、设计素材 6。
- 两个正式入口数量合计 104；这只说明当前配置计数能够对上，不证明 104 个唯一真实网站都已经实测可用。
- 40 个候选不是正式引擎，不计入 44/60，不自动启用。
- 必须建立逐站关系：站点身份 → 地区 → 反向搜图能力 → 关键词能力 → 适配器 → 真实可用性 → 重复关系。
- 同一品牌、不同地区、不同入口、不同适配器不能仅凭名称判定为重复或双能力。

## 4. 与主集成准入组的关系

本台账 001–012 与主集成门禁 I01–I12 不是一一对应关系。仅作为交叉引用：

- 001–003 主要关联 I09，并涉及 I01、I11。
- 004、006、007、010 主要关联 I03、I05、I06、I07、I09。
- 005 主要关联 I07、I08。
- 008 主要关联 I03、I08。
- 009 主要关联 I06、I07。
- 011 主要关联 I04、I05。
- 012 主要关联 I06。
- I02（升级/回退/旧数据迁移）与 I12（安装包、实机、回退、许可）是跨项目准入条件。
- I10 是历史宿主证据准入分组，不得解释为恢复旧 22 项 BUG 清单。
- I11 是穷举、二分、跨模块故障注入和独立审查准入，不是产品功能编号。

I01–I12 的状态必须按 `docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json` 当前内容和实际证据核验；不得通过改状态、补合成回执或放宽门禁获得 PASS。

## 5. 本轮最新已知失败与整改记录

### 高清图库筛选测试夹具误判

- 原始失败：Run [47595571677](https://github.com/hc1239154642-tech/-/actions/runs/47595571677)，HEAD `c7ac0bc12f21eb35688522402ef322632d7eca9`。
- 失败位置：`tests/main-v4-product-hd-context-dom.py`，quick-filter 交互断言。
- 根因：Playwright `page.evaluate()` 的表达式最后返回了 `window.render` 箭头函数；Playwright 将返回函数作为待执行表达式调用，导致测试夹具在真实筛选动作前已把 `renderCount` 增加 1。图库运行时代码 `applyGalleryQuickFilter()` 已按预期退出 selectedOnly、更新 quickFilter 并调用一次 render；该失败不是运行时逻辑缺陷。
- 测试修复：将夹具改为 `window.render=()=>{renderCount++;};void 0`，并增加“夹具初始化不得执行 render stub”的断言。
- 本地隔离 Chromium 最小复现：修复前初始化计数为 1，筛选后为 2；修复后初始化计数为 0，筛选后为 1，selectedOnly=false，高清筛选按钮 active。
- 测试文件新 Blob：`b894d50cbe6574b7f2ed69a1af1c3befc5799022`。
- 同步更新 `tools/main_integration_guard.py` 对该测试文件的精确 Blob pin，避免测试文件修复后被历史身份门禁误报。
- 测试修复提交：`2c96ae6bd7a6305b9f4320ef90b2ea8c22cedcf2`。
- 精确身份 pin 更新提交：`bbef46effb50ff1e83b97a4a9db6ccc0509d9318`。
- 最新 HEAD 的 Actions 状态必须实时查询；排队/运行中/失败均不得写成通过。

### 不可消除的最终准入阻断

I01–I12 当前均未达到最终 PASS，review_evidence 为空。真实网站、Windows Chrome 实机、独立审查、回退、许可和归档审查仍需按各组要求提供真实证据。不得把本轮测试夹具修复写成产品功能验收通过。

## 6. 后续执行顺序

1. 先核对最新 HEAD、PR、最新 Actions、失败日志及 artifact；旧 Run 只作历史记录。
2. 完成 001–003 的五阶段 UI/跨页面交接只读核对；已通过的导航、录制器离线测试不重复开发。
3. 完成 005 的预览/原图尺寸语义、空状态、筛选和批量操作只读核对；区分测试夹具问题与运行时问题。
4. 完成 011/012 的逐站身份、双能力、候选生命周期、管理器与正式入口映射审计。
5. 继续 004/006/007/009/010 的真实网站验收准备；需要 Windows Chrome 或用户现场网站会话的项目保留 BLOCKED/NOT_RUN，不伪造回执。
6. 008 的真实浏览器解码、上传及诊断回读进入统一实机清单。
7. 在用户明确启动集中整改后，同一大型批次内修复所有可修复的业务源码问题，补失败反例、跨模块回归和三轮审查。
8. 最终统一 Windows Chrome 实机、真实网站验收、安装包身份、SHA-256、回退和许可审查；未通过前不合并、不发布、不清理历史 refs。

## 7. 当前基线入口

- 唯一产品基线入口：`CURRENT-BASELINE.md`。
- 当前活动验收清单：本文件。
- 开发规则：`docs/DEVELOPMENT-WORKFLOW.md`。
- 主集成准入账本：`docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json`。
- 六项旧收口报告及更早报告：仅作为对应历史 Commit 的证据，不得覆盖本文件与实时 Git HEAD。


## 8. 2026-12-06 追加只读审计发现

### 001–003 学习台结构

- 当前快捷导航的五个锚点是 `#target`、`#pageChainList`、`#workflowJson`、`#webMarkerWorkbench`、`#scopedLearningStatus`；它们是内容定位点，不是五个完整、连续的产品阶段面板。
- `main-v4-learner-navigation.cjs`、录制暂停/继续、工具栏和标记归档离线检查通过；这证明导航和交互部件有实现，不证明五阶段流程已完整呈现，也不证明原生扩展跨站实机通过。

### 005 图库空状态与预览

- `gallery.js` 在有结果时设置 `emptyState.hidden=true`。
- `gallery.css` 的 `.empty-state{display:grid}` 覆盖 Chromium 的 `hidden` 默认显示规则；独立 Chromium 复现得到 `hidden=true` 但 `getComputedStyle(...).display === "grid"`。其他图库 CSS 中未找到 `#emptyState[hidden]` 或通用 `[hidden]` 覆盖修正。
- 这是已复现的运行时 CSS 缺陷；本轮未修改业务 CSS，待集中整改时加入回归测试并修复。
- 卡片 `img.src` 当前优先使用 `image.url`，只有它为空时才回退 `image.originalUrl`；原图尺寸另由核验字段展示。因此 32×32 现象需要结合真实图片 URL、naturalWidth/naturalHeight 和原图候选复现，不能仅凭卡片尺寸推断原图也是 32×32。

### 012 104 项注册目录与实际能力差距

数据来源：`engines.js`、`engine-registry.js`、`docs/EF-G-104-engine-rule-matrix.csv`、显式 upload/result/provider adapter 映射。

- 104 条正式目录记录：reverse 44、keyword 54、design 6。
- 104 行能力矩阵的 `liveVerified` 全部为 `false`（104/104）。因此“正式 104”只表示进入正式配置目录，不表示已实站验证可用。
- reverse 44：visual-entry 字段为 adapter-family 33、engine-id 5、manual-home-only 1、unknown 5；upload 为 engine-id 21、adapter-family 20、not-applicable 1、unknown 2；result 为 engine-id 13、adapter-family 28、unknown 3；pagination 为 shared-policy 33、engine-id 8、unknown 3。
- keyword 54：result 为 adapter-family 13、engine-id 2、unknown 39；pagination 为 shared-policy 15、unknown 39。visual-entry/upload 对关键词项多数为 unknown 或 not-applicable，不能把这类字段缺省误判成以图搜图缺陷。
- design 6：visual-entry、popup、upload、method、result、pagination 等字段当前全部为 unknown；仍需逐站补齐入口、结果和分页证据。
- 26 条正式目录记录带 `regionCandidate=true`：Bing 地区试验 16 条、Pinterest 地区试验 10 条。它们目前仍被 `engine-registry.js` 的正式目录映射标记为 `registryStatus=formal`、`executable=true`。这不自动证明它们不可用，但正式/试验/实测三种状态必须在管理器和统计口径中区分，不能把地区试验配置写成实测通过。
- 按 `template/home` 的主机名进行初步归并：104 个 ID 对应 58 个不同 hostname；22 个 hostname 组包含多个 ID，其中 20 组跨 reverse/keyword/design 分类。主要是 Google Lens 同主机地区项、Bing reverse/keyword 地区项、Yandex 同地区双能力项、Pinterest 地区项，以及 3D溜溜/集简/搜狗/知末等同站多入口。hostname 归并不是最终 canonical site 去重，地区子域、路径和查询参数仍需核验。
- 对已检查的显式 upload-rules、result-rules、visual-entry、provider-readiness 和 search-engine-capabilities 映射，未发现指向 104 正式目录之外的孤立 adapter ID。当前更明确的问题是：适配器多为 family 继承，keyword 39 项与 design 6 项的 result 分类仍为 unknown，不能据此宣称逐站适配完成。
- 40 个 review-only 候选仍独立于 104 正式目录；不得把 26 条 regionCandidate、40 条 review-only candidate 和 104 条 formal registration 混为同一种状态。

以上均为源码/矩阵静态审计，不是实站验收；所有 104 项仍保持 `liveVerified=false`，直到有真实浏览器和网站回执。
