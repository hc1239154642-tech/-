# V4.0.0.28 六项重点收口状态（2026-12-05）

## 1. 唯一基线与本轮证据

- 产品基线：JingSou V4.0.0.28 TEST，Chrome MV3，204 个运行文件。
- 集成分支：`integration/v4-convergence`。
- PR：#100，目标分支 `main`，保持 Draft / TEST-ONLY。
- main 基线 SHA：`225398c7beb6cdc11db7d733ac74ed1204566f1d`。
- PR #100 代码测试快照：PR HEAD `4ce2da2fe433febf759284ca567b7ab5e4162c36`；对应 PR merge checkout `96c678ac8055a1158858ca18e191bf9884b5928a`。
- 本轮规则文档提交：`2f22b14c54f56f94be4d388bb46c2868f339057f`（仅更新开发工作流文档，没有修改运行时代码）。
- 最新实测工作流：[Run 47523732122](https://github.com/hc1239154642-tech/-/actions/runs/47523732122)，测试对象为上述 PR merge checkout。CJS 316/316、Python DOM 17/17、离线 Chromium 检查及 TEST 构建步骤通过；最终语义继承/真实宿主准入步骤失败，因此整条 workflow 结论仍为 FAILURE，不能标记全绿。
- 该次回归：316/316 CJS PASS；缺失测试 0；新增测试失败 0；17/17 原始 Python DOM PASS。离线 Chromium 和合成 fixture 结果仍不能替代真实网站或 Windows Chrome 实机验收。
- 附加离线证据：Yandex 入口歧义 DOM 7 项 PASS；两处引擎管理页面 2 项 PASS；学习器/标记器与录制交互 DOM 组 PASS；离线 Chromium 文件选择、多图拖入、任务持久化、图库回读与选择状态检查 PASS。
- Yandex TR 97 结果回执验证器 15 项 PASS，仅为合成 fixture 验证；不是 97 张原始图片回放，也不是实站上传。
- Pinterest 多页续采性能 CJS 回归现已通过。此前失败是测试夹具缺少真实引擎的 template/home 配置；当前夹具已按生产引擎契约补齐。该修复关闭的是离线测试失败，不代表真实 Pinterest 多页耗时已经实测。

## 2. 六项重点状态

| 项目 | 已有源码/自动化证据 | 尚缺少的关闭证据 | 当前判断 |
|---|---|---|---|
| 1. 网页标记器与学习台分离、统一交互 | 标记工作区与录制工作区分离；统一工具栏；录制/标记 DOM、归档和控制器回归通过 | Windows Chrome 原生扩展实机、多标签/跨文档连续标记、真实站点回放及录制停止后的归档复核 | 源码与离线回归基本收束，实机未验 |
| 2. Bing、Google Lens 上下文变化后的恢复与结果收束 | 当前任务/文档/URL 身份校验、结果会话恢复、重试边界和图库任务身份测试通过 | Windows Chrome 中真实上传、跨文档导航/刷新/标签切换、恢复后真实结果归属及重复采集核验 | 离线契约通过，实站未验 |
| 3. Yandex TR 真实网站上传及结果采集 | 专用 `yandex-tr` 入口、上传控件歧义处理 DOM 7 项通过；97 结果历史回执验证器 15 项合成测试通过 | 原始 418,330-byte 输入图、97 张原始结果图、97 个 cardKey、Windows Chrome 回执；真实 TR 上传、结果路由、零重复上传、97/97 身份与图库 taskId 对照 | BLOCKED：缺原始历史素材/实机回执，禁止用新搜结果或合成图替代 |
| 4. Pinterest 多页采集耗时优化 | 初始页完整扫描、续页增量扫描；Pinterest 1.8s 有界等待测试通过；Google/Bing 行为回归通过 | 真实 Pinterest 多页连续采集的耗时基线、卡片增量/去重、懒加载与虚拟列表回归、Windows Chrome 结果稳定性 | 离线性能契约通过，实站性能未验 |
| 5. 图片准备尺寸证据及高清下载全链路 | 来源/上传副本像素尺寸、字节、解码校验测试 7 项通过；下载验证 fence 通过；离线 Chromium 输入与图库原图读取通过 | 真实搜索引擎原图 URL、下载落盘字节、格式/像素/内容 SHA-256、原图与图库卡片/任务绑定、重复下载及失败恢复 | 局部证据通过，真实原图下载链路未闭环 |
| 6. 40 个候选网站逐站审核 | 40/40 来源证据分级完成：33 provider-doc、7 mobile-doc；官方移动端能力不推断桌面端能力 | 逐站检查桌面/移动能力边界、地区/登录状态、上传入口、授权/条款、真实结果/分页/原图及采集归属 | 40/40 来源分级完成；0/40 实站自动化验收；全部保持 pending-review / disabled / non-executable |

## 3. 引擎覆盖边界

- 正式引擎矩阵：104 行。
- 当前 Windows Chrome 上传、站点接收、结果路由、分页与宿主验收字段仍为 NOT_RUN / OPEN；公开入口探测不能替代实际上传与采集。
- 40 个候选保持禁用，不得为了数量达标而升级为正式引擎。
- 候选来源分级是文档证据工作，不代表 40 个站点均已能在桌面 Chrome 自动化。
- 旧 22 项 BUG 清单已作废，不作为本轮活动缺陷列表、整改任务或验收范围。Git 中相关历史记录仅保留审计历史，不得重新编号、迁移或包装成当前活动缺陷。任何独立的语义继承/宿主准入门禁仍须按其真实验收定义处理，不得借删除旧 BUG 清单或降低门禁来获得 PASS。

## 4. 当前 TEST 包的精确身份

本次 CI 从 PR merge checkout `ff03453bc68c70aa0ff1ba6c7203d0364f054d3b` 构建：

- 版本：4.0.0.28
- 运行文件：204
- ZIP 字节数：8,847,956
- ZIP CRC / exact readback：PASS
- CI 构建来源 Commit：`91a36089b01e7f7fd429c6ef46b90e897a8ddb16`
- SHA-256：`906533daf9c8e16c437c10d05ecff227914fa497d343e9c2a994f7f7ac4c2c3f`（对应 Run 47533315754 的 TEST artifact；204 个运行文件；`publish=NOT_PUBLISHED`，仅用于构建身份追溯，不作为正式交付包）
- 构建状态：TEST-ONLY；未发布；未通过 Windows Chrome 实机验收；许可审查未完成，不可作为公开发行版。

## 5. 禁止误判与下一步顺序

1. 保持当前 4.0.0.28 TEST 包为实机验证候选；安装后先记录扩展版本、Chrome 版本、Windows 版本及安装包 SHA-256。
2. 按同一测试环境优先完成 Bing、Google Lens、Yandex TR、Pinterest 的真实站点上传/导航恢复/结果采集/分页/图库归属回执。
3. 用真实原图完成尺寸、字节、SHA-256、下载落盘及图库卡片身份的闭环。
4. 完成标记器与学习台跨标签/跨文档实机验证。
5. 对 40 个候选逐站做能力、条款、地区、桌面/移动边界审核；只有真实能力和授权均成立才可进入正式引擎。
6. 在真实宿主证据形成后再更新功能准入账本、独立审查与发布状态。

不得用离线 DOM、mock transport、合成回执、入口 HTTP 200、文件控件 files.length 或数量相同替代真实站点接受、真实结果采集和 Windows Chrome 验收。不得将最终准入失败的 workflow 标为全绿。

## 6. 最高优先级开发执行方式（2026-12-05 用户确认）

详细规范已写入并作为开发前必读文件：[`docs/DEVELOPMENT-WORKFLOW.md`](DEVELOPMENT-WORKFLOW.md)。本节为当前 PR #100 的执行摘要。

### 6.1 一个大型批次内连续完成

- 同一大型批次内，多条源码支线并行排查、实现和整改，共享接口、数据契约与测试契约。
- 源码整改、交叉审查、穷举测试、二分定位、故障注入和跨模块回归属于同一批次，不拆成多个等待用户确认的节点。
- 发现问题后直接处理：最小复现 → 根因定位 → 修改源码 → 增加失败反例 → 重新回归。
- 一个模块失败时隔离该模块，记录失败原因、阻断条件、最小反例和下一步处理方法；其他不依赖该模块的支线继续推进。
- 连续两次失败且没有新证据时更换定位方法，不重复原样尝试。
- 不重复开发已有源码和回归证据已证明完成的功能；先对照当前源码与历史成果，只修真实缺口。

### 6.2 反馈收集与集中整改启动边界

- 在用户明确说“BUG 反馈完毕”之前，处于实机反馈收集阶段：只记录、分类、去重和分析，不擅自修改业务源码。
- 用户明确启动集中整改后，进入同一大型批次；此后批次内发现的问题必须直接定位和修复，不得用缺陷登记代替整改。
- 已作废的旧 22 项 BUG 清单不恢复、不迁移、不作为活动门禁。

### 6.3 报告与缺陷去重

- 同一个根因只保留一个正式编号；同根因的多个表现归入同一条，记录各自复现路径。
- 相同表现但根因不同，分别保留，不得只按表面现象合并。
- 重复反馈合并到原编号；历史问题只建立关联或别名，不重复整改。
- 已修复项目保留修复 Commit、失败反例、回归结果和验收证据，不再重复列为待办。
- 未通过项目必须保留失败原因、阻断条件、最小失败反例、已尝试方法、下一步处理方式和证据链接。
- 已撤销或作废的条目不自动恢复。
- 状态至少区分：待复现、待整改、整改中、已修复待回归、自动化通过、CI 通过、真实网站通过、Windows Chrome 实机通过、BLOCKED/NOT_RUN、关闭。自动化通过不等于实机通过。

### 6.4 真实证据门禁

- Mock、静态检查、DOM、离线 Chromium 和合成回执只证明各自测试范围。
- CI PASS 必须对应 GitHub Actions 实际工作流和准确 Commit/merge checkout。
- 真实网站 PASS 必须有真实上传/提交、网站接收回执、真实结果和采集归属证据。
- Windows Chrome 实机 PASS 必须记录 Windows/Chrome/扩展版本、安装包身份、实际操作及结果。
- 不得把模拟通过冒充 CI、真实网站或 Windows Chrome 实机通过；没有证据的项目保留 NOT_RUN、OPEN 或 BLOCKED。

### 6.5 合并、打包与最终交付

- 不提前将 PR 合并到 main，不发布半成品。
- 不打无意义的中间安装包，不因局部失败中断整个大型批次，不让用户逐项确认。
- 同一 PR 基线内集中推进，支线阶段性整合，但最终合并和发布必须等待所有必需门禁通过。
- 最终统一提供真实源码、Git 检查点/Commit SHA、完整测试记录、失败及阻断清单、真实网站与 Windows Chrome 验收证据、最终安装包和 SHA-256。
- 构建成功、文件数量达标或自动化全绿都不能单独构成正式验收。

## 7. 当前执行状态与开发前读取要求

- 当前 PR：#100，目标分支 `main`，保持 Draft / TEST-ONLY；不提前合并。
- 本轮规则变更仅修改文档，不修改运行时代码，不生成新的安装包。
- 当前用户尚未明确宣布“BUG 反馈完毕”；在该指令到达前，继续收集和去重反馈，不开始业务源码整改。
- 进入集中整改后，按第 6 节在同一大型批次内并行实施、直接修复、交叉审查和完整回归。
- 每次新会话及每次开发开工前，先读 `docs/DEVELOPMENT-WORKFLOW.md`，再核对 Git 最新状态和与当前 Commit SHA 对应的报告；不得直接引用旧聊天或旧报告开工。

## 8. 规则文档更新引发的历史保全门禁问题及处理记录

**DOC-GUARD-001｜更新开发工作流文档时未先迁移旧版历史副本**

- 状态：已修复，待后续 CI 持续回归；不是产品运行时 BUG。
- 现象：更新 `docs/DEVELOPMENT-WORKFLOW.md` 后，历史文件保护门禁报 `missing legacy document: docs/DEVELOPMENT-WORKFLOW.md`。
- 根因：文件对照账本将该路径认定为旧 main 独有文档（旧 blob `7158b5c73c43802866c4258b9dc9e7cdd0b0a4c9`），原始文档必须保留；直接在原路径改写使账本要求的历史 blob 无法匹配。
- 修复：原始文档字节不变地归档到 `docs/legacy/main-1.19.31/docs/DEVELOPMENT-WORKFLOW.md`；更新 `docs/source-audit/MAIN-V4-FILE-RECONCILIATION-2026-12-04.json` 的 `proposed_destination` 指向该归档路径；原路径保留新版当前开发工作流。
- 失败证据：Run [47531968335](https://github.com/hc1239154642-tech/-/actions/runs/47531968335) 的初始整合/历史文档检查失败；Run [47532565857](https://github.com/hc1239154642-tech/-/actions/runs/47532565857) 运行于归档文件已添加、账本尚未更新的中间提交，不能作为修复后的验收。
- 修复后证据：Run [47532597773](https://github.com/hc1239154642-tech/-/actions/runs/47532597773) 与后续 Run [47533315754](https://github.com/hc1239154642-tech/-/actions/runs/47533315754) 的历史文件保护检查均通过，并输出 `Verified archived branch asset rows: 111`；后续运行 CJS 316/316、Python DOM 17/17、构建身份检查通过。
- 剩余阻断：该工作流最终仍因 I01-I12 功能/宿主准入状态未 PASS 而失败。DOC-GUARD-001 的历史文档保全根因已关闭，不代表产品准入通过。

本项按单一根因保留一个编号；不得拆成多个重复缺陷，也不得因历史文档门禁已通过而降低其他准入条件。

## 2026-12-06｜PR #100 当前 HEAD 与原始 CI artifact 回读（本节覆盖本报告较早的 SHA/Run 快照）

### 当前 Git 快照
- PR #100：Open / Draft / 未合并；base `main`。
- 本次代码/测试证据快照为 HEAD `c8fff22a687699f0360ae1540d641f6366b7afa2`（Run 47533739022）；随后报告文档刷新提交 `3fe4081ead5e0aac7e111281840389eb57c38167`，仅改文档。当前 PR HEAD 和最新 Actions 结果每次会话均须实时查询，不沿用静态 SHA。
- `integration/v4-convergence` HEAD：`c8fff22a687699f0360ae1540d641f6366b7afa2`；main：`225398c7beb6cdc11db7d733ac74ed1204566f1d`。
- Manifest：4.0.0.28；MV3；204 个运行文件。
- PR：1,280 commits ahead、0 behind；1,097 changed files（894 added、159 removed、40 modified、4 renamed）。
- PR #100 仍是 TEST-ONLY。当前没有 V4.0.0.28 正式 Release。

### Run 47533739022 原始 artifact 核验
- 该 Run 精确对应 PR HEAD `c8fff22a687699f0360ae1540d641f6366b7afa2`，实际 merge checkout 为 `049100d3eda8eea8bbbc4b7dd0b53225bf815068`，Tree 为 `fbcafac85e09b508e24ee65fa31c831a12e7aa2a`。
- 原始 artifact ID：`15938970493`；artifact ZIP：9,434,734 bytes；SHA-256：`fcb1f8616495696ed7844d482ae904db1df4a59c629e1944e5fd2ddd9447eb81`。
- 解包后 CJS 报告：316/316 PASS、0 failed、0 missing tests、0 new test failures。
- Python DOM 报告：17/17 PASS。
- 离线 Chromium 输入、扩展 worker、图库回读和下载验证 fence 步骤成功；这些结果不代表真实 provider 流量或 Windows Chrome 实机验收。
- 内含 TEST ZIP：204 个运行文件、8,847,958 bytes、CRC / exact readback PASS，SHA-256 `fa2531c8d71ddd57590736873bb87411d06d74159ec42f5f16ebb5039473d8fd`；`publish=NOT_PUBLISHED`。
- 分支审计：154 recorded refs、156 current refs、146 unique heads；142/142 历史 head 保留；cleanup BLOCKED。4 个 refs 为 moved/new/missing，不能清理或删除。

### 最终失败的真实原因
- Workflow 在 `tests/main-v4-admission-evidence.cjs` 的结构准入检查失败：I01–I12 全部 `STATUS_NOT_PASS`。
- 当前准入账本 12 行均为 PARTIAL 或 OPEN，review_evidence 0；需要按每组要求补齐真实 source/host/rollback/independent/license/archive 证据，并经人工核验。
- 不得通过把状态改成 PASS、填充合成 evidence 或放宽 gate 来消除失败。
- PR 当前无 Review 记录；独立审查、Windows Chrome 实机、真实网站验收和公开发行许可仍未关闭。

本次为当前 HEAD 的报告刷新；旧的 PR HEAD 4ce2da、Run 47523732122、Run 47520679330 等记录保留为历史，不再代表当前最新状态。

