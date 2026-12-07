# JingSou 当前唯一基线｜V4.0.0.28 TEST

## 2026-12-07｜统一 HOST-TEST 后当前整改入口

- main 当前已合并 PR #101，唯一实机反馈起点 `c96974d8703c285e40ed97ff960b95d31dddfc03`，Tree `cd228fe759b6c8c98d25486a9fd09f681782e1d6`。
- 已交付 TEST-ONLY ZIP SHA256 `c12b11ab25ab142111f59898d9a60db3c97db9e891570dfe0b4f9c1bf8b5cf71`；此 ZIP 仅为本次用户实机反馈基线，不冒充新整改源码。
- 同一大型整改批次权威开发分支：`fix/v4-host-feedback-20261207` → main，实时查询 HEAD/PR/Actions。当前 HOST-001—004 及子项开发状态见活动验收台账第 0 节，七界面契约见本文件引用台账的 HOST-001—004 节；以下旧 PR #100 各节点全部仅为历史证据。
- 当前活动 PR [#102](https://github.com/hc1239154642-tech/-/pull/102)；下一轮统一私有HOST-TEST冻结包已交付，构建 PR merge checkout `464108fbb9ace845f9a10aba8cdfa94de8961cbd`，Tree `92276aeacfab7b2f903ec592198bb01306d3a335`，对应开发HEAD `5949affcb91c4cb60da2be03b8a6c197cd7c7c39`，[Run47775573267](https://github.com/hc1239154642-tech/-/actions/runs/47775573267) Steps4–24 success、Step25 failure，CJS323/323、Python DOM19/19、B06 79/79。[原CI证据及安装包](https://github.com/hc1239154642-tech/-/actions/runs/47775573267/artifacts/16040436459)，内层ZIP 206文件、8,907,955 bytes、SHA256 `e4ce9fcd130462a49ec4def82e548793c5224c88c0541322588cb61c0fb01aec`；容器重算一致。后续仅文档变更不重新打包，准确构建身份保留。原台账含实机操作清单；正式发布未准入。
- Windows 与真实站点、独立审查及正式发布仍未通过。统一HOST-TEST为本批次实机验收输入，不是中间开发包或正式Release，不提前合并。


## 历史检查点（2026-12-06；不可当作当前任务状态）

- PR #100：`integration/v4-convergence` → `main`，当前 HEAD `2b3a8cc8d920fedcd23ea39d3579e827e9745470`，Draft / TEST-ONLY。
- 最新完整 Run [47665554225](https://github.com/hc1239154642-tech/-/actions/runs/47665554225)：CJS 321/321、Python DOM 19/19，源码、离线浏览器、下载验证及 TEST 构建步骤通过；最终 I01–I12 准入仍 FAILURE。
- 测试构建 merge checkout `a8be2d6a4823104ba8febfd47776caa70c0d1b2e`，V4.0.0.28，206 个运行文件，ZIP SHA-256 `b6c236f21d4ae9d866bc0eacda49c9201feb7863330271cba5c203a66f535f06`。TEST-ONLY；host acceptance / independent review 未完成，公开发行许可 BLOCKED。
- 八步统一执行计划已进入共享准入：关键词与图片执行器复用同一规则编译/修订 fence；不支持阶段保留人工审核。详细差异及限制见活动验收台账末尾最新 Run 记录。
- 通用 Software Development Audit Skill：V1.9.2，main `fd8ef1d60a4b77ed21ef13c451f2ae5d0618c016`；开工前必须执行反模式预检。

**核验日期：** 2026-12-06  
**用途：** 当前动态产品基线快照；唯一会话入口为 docs/JingSou_会话启动与开发执行规则.md。每次新会话先读取唯一会话入口，再读取本文件、开发流程、活动验收台账与准入账本，并执行本次相关的未完成事项；不是只读不做。

## 1. 历史 Git 身份（PR #100）

- 仓库：`hc1239154642-tech/-`
- 当前 PR：[#100](https://github.com/hc1239154642-tech/-/pull/100)，标题为 V4.0.0.28 TEST-ONLY 主分支集成。
- 状态：Open / Draft，未合并；base `main`，base SHA `225398c7beb6cdc11db7d733ac74ed1204566f1d`。
- 开发分支：`integration/v4-convergence`。
- 最近一次代码/测试修复提交：`bbef46effb50ff1e83b97a4a9db6ccc0509d9318`（修复 gallery DOM 测试夹具，并同步更新精确 Blob pin）。
- 活动验收台账持续更新；每次会话以当前 PR 分支上的文件 Blob、最新提交与实际 Actions 为准，不以本文件静态记录的历史 SHA 代替实时核验。
- 初始台账提交 `51483f` 时 Tree：`712c27e52250e4b20d6f27b292236f4e5347b826`；Tree 项数 1,162；Manifest：MV3，版本 `4.0.0.28`，204 个运行文件。后续文档提交改变 Tree/HEAD 时，仍以实时查询为准。
- **本文件更新本身也会形成新的文档提交；当前 PR HEAD 不静态写死。每次新会话必须实时查询当前活动 PR 的 head SHA、base SHA、分支和最新 Actions。**
- 原 V4 源码 756/756 个原始 blob 与 mode 保全；旧 main-only CI/dist 历史通过归档引用保留。未获准合并、发布或清理历史 refs。

## 2. 最新精确 Actions 证据

- Workflow：Main V4 initial integration admission。
- 最近完成的相关 Run：[#47602614123](https://github.com/hc1239154642-tech/-/actions/runs/47602614123)，测试 HEAD `38fdde074a39d245571a6630b1fe965d83693490`。
- 该 Run 的源码保护/历史归档 pin、分支审计、原始 CJS 回归、Python DOM、Yandex 历史回执合成验证、学习台/标记器、四面板、引擎管理、录制暂停、图库筛选交互、离线 Chromium、下载验证及 TEST 构建步骤均通过。
- 本轮新增图库 quick-filter 交互组明确输出：`PASS selected view suspends quick-filter highlight and selecting a filter exits selected view`；`TOTAL 5 browser interaction groups PASS`。
- Run 结论仍为 **FAILURE**，唯一最终失败门禁为 I01–I12 功能继承/真实宿主证据准入，不是本轮 gallery 测试夹具。
- 最终门禁输出：I01–I12 全部 `STATUS_NOT_PASS`；不能将该 Run 写成全绿。
- 初始活动验收台账提交 `51483f1d5dbe5e19f848172944aea859cfdeb82a` 对应 Run #47602432587 已完成，结论仍为 I01–I12 准入 BLOCKED。基线刷新提交 `38fdde074a39d245571a6630b1fe965d83693490` 对应 Run #47602614123 已完成；测试与构建步骤通过，最终仅 I01–I12 门禁失败。追加审计台账提交 `03f992360c59b15b5183dd5828f0f4f17d47cb0b` 对应 Run [#47603187175](https://github.com/hc1239154642-tech/-/actions/runs/47603187175) 已排队；当前状态每次会话实时查询。
- 旧 Run #47533739022、#47595571677 等均保留为历史证据，不代表当前最新 HEAD。
- TEST 构建仅用于 CI 身份与回归追溯，`publish=NOT_PUBLISHED`；不是 Windows Chrome 实机验收包或正式发行版。

## 3. 当前最终准入阻断

`docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json` 有 12 个主集成准入组。当前 review_evidence 仍为空；最终门禁要求真实证据文件及 SHA-256，并要求各组规定的 source/host/rollback/independent/license/archive review 类型。

- I01–I12：尚无任何一项达到最终 PASS。
- Windows Chrome 原生宿主验收：未完成。
- 真实网站上传、提交、结果采集、分页与恢复：未完成。
- 独立审查：未完成；PR #100 尚无有效独立 Review 记录。
- 许可审查：公共发行仍 BLOCKED。
- Release：最新正式 Release 仍为 v1.19.31；没有 V4.0.0.28 正式 Release。
- 不合并、不发布、不清理历史 refs。
- I10 是历史宿主证据准入分组，不是旧 22 项 BUG 清单；旧 22 项已作废，不恢复、不迁移、不作为活动缺陷队列。
- 当前 001–012 业务验收以 [活动验收台账](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md) 为准；I01–I12 与 001–012 不是一一对应关系。

## 4. 当前工作范围

本轮唯一活动业务验收台账：[JingSou 001–012 当前活动验收台账](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)。

- 001–003：学习台、统一录制器、独立标记器及五阶段交接。
- 004、006、007、010：多引擎执行、Yandex TR/KZ、Bing/Google Lens 真实恢复。
- 005、008、009：图库高清筛选、图片准备及 Pinterest 多页性能。
- 011、012：全球视觉资源工作台、144 项统一引擎目录及逐站能力映射。

六项重点收口报告 `docs/MAIN-V4-SIX-PRIORITIES-CLOSEOUT-2026-12-05.md` 和更早报告仅作为各自 Commit 的历史证据；若其 HEAD 与当前 PR 不一致，不得覆盖活动验收台账或实时 Git 状态。

40 个候选继续保持 disabled / non-executable；不得仅为数量达标而升级。104 个正式引擎的实站上传、结果、分页和宿主验收仍需真实证据。

## 5. 每次对话强制执行

1. 读取 `docs/JingSou_会话启动与开发执行规则.md`（唯一入口），再读取本文件与 `docs/DEVELOPMENT-WORKFLOW.md`。
2. 实时核对 main、当前开发分支、PR、Release、Commit SHA、Manifest、Tree 和最新 Actions。
3. 读取与最新 HEAD 对应的六项收口报告、准入账本及最新失败日志/证据包。
4. 不是只总结：执行本次目标对应的未完成工作；环境阻断时继续其他可执行事项。
5. BUG 反馈未结束前不修改业务源码；收到集中整改指令后在同一大型批次内修复、补反例、回归。
6. 实际修改必须 Commit → Push → 更新 PR，并核对远端 HEAD；不提前合并、不发布半成品。


## 2026-12-06 追加审计

- Run #47602614123 确认：Options 与 group-management 两处 144 项管理界面测试通过；图库 selected-view / quick-filter 交互通过；离线 Chromium 与 TEST 构建步骤通过。最终准入仍被 I01–I12 阻断。
- 012 能力矩阵追加审计：104/104 正式目录记录的 `liveVerified=false`；26 条记录带 `regionCandidate=true`（Bing 16、Pinterest 10）；按 hostname 初步归并为 58 个主机名、22 个多 ID 主机组。hostname 归并不等于最终唯一站点数。
- 005 追加实测：`.empty-state{display:grid}` 覆盖 Chromium `hidden` 默认规则，`hidden=true` 时计算样式仍为 grid；业务 CSS 尚未修改，待集中整改时修复。
- 当前活动验收清单及全部 001–012 证据以 `docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md` 为准；实时 HEAD 和 Actions 必须重新查询。


## 6. 会话入口与动态文件职责

- 唯一会话启动规则：`docs/JingSou_会话启动与开发执行规则.md`。
- 当前动态产品基线：本文件 `CURRENT-BASELINE.md`；每次会话实时更新 Git/PR/Actions 身份，不将历史 SHA 当作当前值。
- 当前活动验收队列：`docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md`。
- 详细开发执行规则：`docs/DEVELOPMENT-WORKFLOW.md`。
- 主集成功能继承准入：`docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json`。
- 《集成回归不通过.txt》已永久退役：禁止检索、读取、恢复、重建、复制或下载。所有仍有效任务与证据以本会话规则、CURRENT-BASELINE.md、活动验收台账和实时 Git 为准；不恢复旧 22 项 BUG 清单。


## 7. 2026-12-06｜当前 PR / 自动化 / 构建身份刷新

- 本次实时核验 PR #100：integration/v4-convergence，Draft / TEST-ONLY，base main；本次代码回归 HEAD 555f2f8c93db324a08f306d2daa9d9e52a27aad4，main base SHA 225398c7beb6cdc11db7d733ac74ed1204566f1d。PR 未合并。
- main 的 manifest.json 为 v1.19.31；开发分支为 V4.0.0.28。V4.0.0.28 尚未成为正式 main Release。
- 最新自动化 Run 47630598036：CJS 321/321，Python DOM 19/19，构建 TEST archive 成功；最终 I01–I12 语义/真实宿主门禁仍 BLOCKED（7 PARTIAL、5 OPEN、0 PASS，review evidence 为空）。
- TEST archive：merge checkout 48a1539a7b58705481798c4b1e042d51044c57f4，tree 9b9cbd59a562df4b08ad41640614fb6ab34efd1e，V4.0.0.28，206 个运行文件，8,857,181 bytes，SHA-256 54165561b98fabc91a1db0bc5db49b46faaa08d17fb5e905c2960860d9b273a8。仅限私有开发测试，remote_sync / host_acceptance / independent_review 均 NOT_RUN，license_review 对公开分发 BLOCKED。
- 001–003：学习台五阶段和本机附件库已有源码/自动化覆盖；Windows Chrome 真实站点交接仍未验收。
- 011：Resource Hub 已按三步搜索与独立工作区重构；真实站点搜索、采集、规则交接仍待验收。
- 012：144 行能力映射、70 个规范化站点组、104 formal + 40 candidate；104/104 liveVerified=false，40 个候选保持禁用。
- 旧 22 项 BUG 清单继续永久退役；当前活动缺陷只看 docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md。I01–I12 是独立准入门禁，不与 001–012 一一对应。
- 后续会话必须重新读取本文件和活动台账，并实时查询最新 PR HEAD / Actions；本节 SHA 仅表示本次审计快照，不得作为未来会话的当前 HEAD。

- Run 47630598036 是 555f2f8c 之后的完整复核，CJS 321/321、Python DOM 19/19，所有源码/离线测试/构建步骤通过，仍只在 I01–I12 最终语义与真实宿主门禁处 BLOCKED。
- 本次台账/基线更新本身只改文档；运行时代码仍是上述 206 文件 TEST 构建。后续仅因文档提交触发的 CI 不视为新的运行时代码改动。


## 8. 2026-12-06｜PR #100 独立复核补记（审查起点 HEAD 7e7f189）

- 仓库：`hc1239154642-tech/-`；PR #100；分支 `integration/v4-convergence` → `main`；审查起点 HEAD `7e7f18901927a436093b6d3c5f77525edc45b3ec`，base `225398c7beb6cdc11db7d733ac74ed1204566f1d`。
- Git 差异核验：`555f2f8c93db324a08f306d2daa9d9e52a27aad4` → `7e7f189` 仅 1 个文档提交、2 个文档文件变化；没有运行时代码变化。
- Run [47630598036](https://github.com/hc1239154642-tech/-/actions/runs/47630598036) 对应代码回归 HEAD `555f2f8c`；Run [47631051765](https://github.com/hc1239154642-tech/-/actions/runs/47631051765) 对应当前文档 HEAD `7e7f189`。两次 CJS 均为 321/321、Python DOM 均为 19/19；离线 Chromium、源码保护、历史回放、构建步骤通过，最终仅在 I01–I12 语义/真实宿主准入步骤失败。后者不是新增产品代码测试。
- Run 47631051765 构建的 TEST ZIP：版本 4.0.0.28，206 个运行文件，8,857,180 bytes，SHA-256 `5c759450edd924568bdb83abb84bb31bd027dfa9654669502aef34da99efca4d`；BUILD-IDENTITY 的 source_commit 为 `ff34efe94a0902b3961e6435af74b53a949a9023`，source_tree 为 `95178598905ff80f22bfba5284b3641532e6d9de`。对应 Actions 证据 ZIP 为 9,447,242 bytes，GitHub artifact digest `32296c95c2508303c53ab0acdcdf81d4164c72ec79409acce59d0e77b68825e4`。
- 对 Run 47630598036 的安装包逐文件比较：两包均为 206 个文件，仅 `BUILD-IDENTITY.json` 不同，其余 205 个文件 SHA-256 完全一致。Run 476305 包为 8,857,181 bytes，SHA-256 `54165561b98fabc91a1db0bc5db49b46faaa08d17fb5e905c2960860d9b273a8`。1 byte 差异来自构建来源身份，不是运行时代码变化。
- `BUILD-IDENTITY.json` 仓库跟踪文件标明自身为非权威源码元数据；安装包内生成的身份文件才是本次构建身份。两包均为 TEST-ONLY，`publish=NOT_PUBLISHED`、`host_acceptance=NOT_RUN`、`independent_review=NOT_RUN`，公开发行许可仍 BLOCKED。
- 当前准入账本仍为 7 PARTIAL / 5 OPEN / 0 PASS；I01–I12 每组 `review_evidence=[]`。GitHub PR review submissions 与 inline review threads 均为 0。本次模型只读代码审查记录不冒充外部人工独立审批。
- 104 个正式引擎的 `liveVerified=false` 为 104/104；40 个候选仍 disabled / non-executable。104 站执行矩阵中，47 个仅有只读入口 HTTP 200，57 个未探测；104/104 的 Windows Chrome 上传、服务端接收、结果路由、解析、分页、原图及图库归属均为 NOT_RUN。
- 当前 main 的 `manifest.json` 仍为 v1.19.31；V4.0.0.28 未正式 Release。PR 保持 Draft，不合并、不发布、不清理历史 refs。
- 本次独立源码复核另发现 005 高清图库的原图加载事件曾把原图 naturalWidth/naturalHeight 写入预览 `width/height` 字段。对应源码修正与实际事件回调反例测试已纳入本次审查提交；本提交的 CI 必须重新查询，不提前核销通过。
- 本节是 2026-12-06 审查快照。后续会话仍须实时读取 PR HEAD、最新 Actions、当前包身份及准入账本，不得把本节起点 SHA 当作未来当前 HEAD。

## 9. 2026-12-06｜Run 47635670548 与 005 同源 URL 边界修复

- PR #100 审查 HEAD：`aa9cb2b03b705c2beae763b7832fa7c531982388`。
- Run [47635670548](https://github.com/hc1239154642-tech/-/actions/runs/47635670548)：CJS 321/321（175 retained pass、94 new pass、0 failure、0 missing）；Python DOM 19/19；Yandex 入口离线 DOM 7/7；Resource Hub DOM 27/27；设置页 2/2；录制/标记、四面板、暂停恢复和图库交互离线检查通过；离线 Chromium 扩展 smoke 与 IndexedDB/下载校验通过。
- TEST 构建：4.0.0.28，206 个运行文件，SHA-256 `1f810d450105a8a8db4bff1aba62b565c7985f7106f9ab24f57ecf98dd069377`；source_commit `108f2979e8bfa622f5ee665dfe91e5b17afcbffa`；`publish=NOT_PUBLISHED`。
- 最终准入仍 FAILURE：I01–I12 全部 STATUS_NOT_PASS；不得把自动化全绿记成产品验收通过。
- 独立复现 005 第二个边界：当 `verifiedOriginalUrl` 与预览 `url/originalUrl` 完全相同时，旧修复仍将同一图片误当成“原图专用源”提前返回，导致 `width/height` 留在旧 32×32；原图核验后来失效时，预览分类继续错误。
- 修复：只有加载源是已核验原图、且与预览源不同，才走原图专用早退；同 URL 的原图/预览作为同一资源处理，写入真实 naturalWidth/naturalHeight。新增实际 onload 回调反例，并验证核验失效后仍保留真实预览尺寸。
- 本次源码与测试提交之后必须重新执行 CI；本节中的 Run 476356 是修复前证据，不能替代修复后验证。

## 10. 2026-12-06｜最新修复后 CI 基线

- 当前审查 HEAD：`d055fe465c1b965821f75f9c4b34c09c3001a7d0`。
- Run [47636317802](https://github.com/hc1239154642-tech/-/actions/runs/47636317802)：CJS 321/321、Python DOM 19/19、离线 Chromium/IndexedDB/下载/归档检查通过；TEST build 4.0.0.28 / 206 runtime files / SHA-256 `b35c88f96cb92c7e45519c40aacdf7e9d438bd4594a826104689e8eaf626ee03`，未发布。
- 本 Run 最终准入失败的唯一阶段是 I01–I12 产品语义/真实宿主准入：12/12 STATUS_NOT_PASS，review_evidence 0。不要把前序自动化通过折算成产品完成率。
- 005 的同 URL 原图/预览尺寸边界修复及反例测试已纳入该 HEAD 的 CJS 321/321。
- 001 的附件关联逻辑已接入工作流修订历史 API；当前测试以 mock history 验证附件元数据持久化，真实 ResourceAdaptive 修订库集成与 Windows Chrome 仍待验。
- 后续继续从实时 PR HEAD 与新 Run 开始，不将本节 SHA 作为未来固定 HEAD。
