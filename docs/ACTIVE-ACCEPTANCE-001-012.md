## 2027-01-02｜A1–A6 第三轮交叉回归修复

- **精确失败证据**：Main V4 admission run `53285138143`，PR head `54b849a07c728488dde9e5d81cb8bcbc67e9ef38`。首轮 A1 matrix recompute PASS；本轮失败点包括 A3 local import fixture 的跨 realm plain-object 判定、104 引擎弹窗计数断言漂移、候选 kind 未 fail-closed、旧 popup 候选注册断言、搜索结果 readiness 断言边界、管理器仍选择 legacy design 类别、IMU 候选仍产出第三类 design，以及 Guard 列表语法错误。
- **A3 事务**：group-settings-transfer 的 plain-object 检查改为 realm-neutral object prototype 判定，仍拒绝数组、非对象与自定义原型；避免结构化克隆跨 VM realm 被误判为导入上下文变更。
- **A1 二域闭环**：IMU discovery 新定义统一写入 keyword；legacy design 输入仍可兼容读取，历史 IMU ID 保持不变。批量候选、正式验证与管理界面均不再产生第三个业务类别。更新 IMU DOM、ABCD-R6、IMU runtime 与 M148D 阶段矩阵断言。
- **候选安全**：engine registry 对未知候选 kind fail-closed；popup 候选人工测试只打开独立测试标签，不登记正式引擎、不改变 enabled、不进入批量任务。同步更新相关断言。
- **回归边界**：搜索 readiness 是结果页确认流程，适用于远程 URL 与本地图片；测试按结果页确认次数核验，不把 readiness 误判为本地上传专属。弹窗统计测试改为验证生产目录 reduce 与正式/候选隔离文案。
- **Guard**：修复 keyword-group-order test list 的语法，并同步 group transfer、registry、IMU discovery、A3/A5、104 parity、popup/DOM 相关精确 Blob pins。
- **状态**：以上改动已生成待提交 Blob；尚未在新的 exact HEAD 运行。Windows Chrome 真实站点、崩溃恢复实机、TEST-ONLY 包仍 NOT_RUN / NOT_BUILT。

## 2026-12-31｜RESOURCE-CATALOG-TWO-DOMAIN-A5-A6-CONTINUATION

- **基线**：repo `hc1239154642-tech/-`；main/base `64997177b5685fe3af473f94c54eabbcea3ce8be`；integration branch `fix/resource-catalog-two-groups-20261231-clean`；该分支持续接收 A1–A6 同一批成果，禁止重置/覆盖。
- **Skill 预检**：Software Development Audit Skill V1.13.2，main commit `3fabb95023430edaa2803cde402f1ed9df1ea0b3`；命中/采用 ANTI-START-20/21/22/26/27/28/29 与 ANTI-FAIL-20/21/22/23/24/25。共享分支写入冲突时先重新读取当前 Blob，再做最小重放；不使用 force update。NEW_ANTI_PATTERN=NONE。
- **A1 输入边界**：最新逐项矩阵报告 105 formal + 40 pending-review；候选分类建议为 28 reverse / 12 keyword（Dreamstime 是 keyword 辅助 research 候选）；10 research-only 排除、26 region trials 是正式目录子集。六个旧正式 design 引擎迁入 keyword；`adapters/visual-entry.js::designSurface()` 是适配器语义，不得删除。
- **A5 已改源码**：`gallery.js` Blob `4dd782d804957180a2d6962dd121e1cbe28433b6`；`gallery.html` `2f969337aae9ba4921a295c21262193da3d9843e`；`gallery-keyword-engine-selection.js` `2d79ef5ee68f2140d0f745a6eed54ce2e1d81f01`；`gallery-keyword-second-search.js` `0122855e0872dca5435bcbaf5fac378e29b87405`。
- **A5 行为**：旧 `engineCategory=design` 在图库内存态映射到 keyword，不改 taskId/createdAt/原图/结果/来源/历史/任务代次；目录仅 reverse/keyword；旧 `enabled.design` 只在 `enabled.keyword` 字段不存在时作为兼容回退，新字段优先，显式空数组不被旧字段/默认值重新启用；正式旧 design query 仍可分组重搜/续采，pending-review 候选与未知类别拒绝普通派发/采集；排序继续从现有统一来源读取。
- **A5/A6 回归资产**：`tests/main-v4-gallery-source-console-catalog.cjs` `692e45ba33df904dff07bc2411badaaea3a1d350`；`tests/main-v4-engine-open-publisher-joint.cjs` `1c4d1dc03b18b89edb8afb01a3b1dbbe4ae1b8b9`；`tests/main-v4-gallery-14-action-joint.cjs` `b63a94fa318ddbbf5187af90283b00fb9dc777bb`；`tests/main-v4-historical-gallery-keyword.cjs` `cd98022bfc646a1c6f2b42a1a52bd050fbd568b8`。覆盖旧类别兼容、任务/卡片身份守恒、二域目录、canonical enabled 优先、旧 formal design 续采、pending candidate 正反例。
- **A5 未关闭依赖**：图库独立 review-only candidate 视觉入口需等待 A2/A3 冻结注册表/分组成员契约；在该契约落地前候选不进入 `state.engineCatalog`、普通 tiles、group dispatch、retry/continue 或成功统计。不得猜测存储结构。更广任务恢复/分页/实站跨模块联测尚待本批最终交叉回归。
- **A6 状态**：A1 audit tool 已提供 `node tools/a1-resource-catalog-audit.cjs --check` 复核模式；当前 Guard `cd51df5da9f98775dc716ce2c44c85fcc4c78f2f`、admission workflow `1d16d8157dedd58b62da0fd588014d6982b5c15b` 尚未同步 A5/A1 新 Blob；本条写入后必须更新 Guard 双层源码/测试 pin、workflow branch allowlist/测试命令与本文件 pin，原子收口后再触发 exact-head CI。
- **验收边界**：本批新 CJS/DOM/CI 当前均 NOT_RUN；Windows Chrome、真实外部站点、真实候选人工测试、独立审查均 NOT_RUN。不得把源码变更、静态回读或旧 PR #117 的历史 PASS 当作本轮通过；不合并、不打包、不发布。
- **当前状态**：A1_SOURCE_AUDIT_PRESENT / A5_SOURCE_PATCHED / A5_TESTS_ADDED / A6_GUARD_WORKFLOW_LEDGER_RECONCILIATION_PENDING / EXACT_HEAD_CI_NOT_RUN / WINDOWS_CHROME_NOT_RUN / PUBLIC_RELEASE_BLOCKED。

## 2026-12-31｜PR117-MERGED-TEST-PACKAGE-AND-40-PENDING-CI-CLOSEOUT

- **合并身份**：PR #117 已合并；merge commit `31c944d5736f4c99fd987a7d7053826d47adc347`；被准入源码 HEAD `f430dbce3b524d56ae0b4beff03c70ab89809954`，Tree `2143d95ed3c69e2e246daa0c6d04eb8046d54dc7`。
- **精确 HEAD 自动化**：Main V4 run `52935948152` SUCCESS；Download Evidence run `52935948153` SUCCESS；Workflow Syntax Audit run `52935948139` SUCCESS。Main CJS differential、零失败/零缺失门禁、17 Python DOM、Native Chromium 与 Seven-page offline DOM 均通过。
- **40 条候选排序**：40/40 pending ID 顺序与 registry、统一管理列表、分组成员来源一致；全部分配到同一新建分组后顺序不变。类别 reverse/keyword/design = 9/11/20。全部仍 pending-review / disabled / non-executable；不进入正式反向搜图排序、首选引擎、启用目录、弹窗或图库执行目录。
- **TEST-ONLY 包**：Workflow run `52936533006` SUCCESS；Artifact ID `18318026282`，下载外层 Actions artifact 后取内层 `JingSou-V4.0.0.28-TEST-ONLY.zip`。内层包 209 个运行时文件，9,081,483 bytes，SHA-256 `8f969fc74398be81f3099ebee30adde02ca68b5983bad02058239370969ea2b0`；版本/manifest `4.0.0.28`，source commit/tree 与上述准入身份一致；ZIP CRC PASS、根目录 `manifest.json` / `BUILD-IDENTITY.json` 存在、无 ZIP-in-ZIP、仅运行时文件。外层 Actions artifact 包含内层 ZIP、SHA256 文件和 BUILD-REPORT。
- **安装/实机边界**：`host_acceptance=NOT_RUN`、`remote_sync=NOT_RUN`、独立审查 `NOT_RUN`；公开分发许可仍 BLOCKED。40 个候选的真实 Windows Chrome / 真实站点逐项测试尚未执行，须由用户安装 TEST-ONLY 包后核验，不能把 CI 或分组加入成功记作站点成功。
- **状态**：PR_MERGED / EXACT_HEAD_CI_VERIFIED / TEST_ONLY_PACKAGE_BUILT_AND_ARCHIVE_VERIFIED / 40_PENDING_ORDER_PARITY_CI_PASS / LIVE_HOST_ACCEPTANCE_NOT_RUN / PUBLIC_RELEASE_BLOCKED。

## 2026-12-31｜PR117-RESTORE-TEST-AND-LEDGER-PIN-RECONCILIATION

- **精确复核**：历史恢复测试当前 Blob `af1974fe8750322446213a96ade74b38f20a392e`，活动台账当前 Blob `e2da3098387e105eede78c1fd1c4002658ebf409`；Guard 原 pin 仍分别指向旧 test Blob `aa9a00957cc5e4359f6d0c6d7cbb0714b3f8eb4c` 和旧 ledger Blob `daf3099d470d77acfd36786299c14829112d7f86`。
- **整改**：同步 Guard 的历史恢复测试精确 Blob 和 ACTIVE_LEDGER 精确 Blob；不改测试断言、不跳过校验。
- **状态**：EXACT_BLOB_PINS_RECONCILED / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜PR117-PACKAGE-GATE-CONTRACT-TEST-ALIGNMENT

- **首次失败保留**：Main V4 full CJS differential on exact PR head 5e0747865a78ff79c8bc2206b269222dfbce4333 报告 `windows-host-validation-candidate-contract.cjs` 失败：测试仍断言 browser-test-package workflow 必须绑定 PR #116，而本批已按精确源码身份将 admission-gated package workflow 更新为 PR #117。
- **整改**：同步更新契约测试中的 PR 编号与错误文案为 #117；保留精确 merged head、required checks、单层 ZIP、CRC、BUILD-IDENTITY、SHA-256 与 host NOT_RUN 等既有门禁，不降低测试条件。Guard test Blob pin 同批更新。
- **状态**：PACKAGE_GATE_TEST_CONTRACT_ALIGNED / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜PR117-HISTORICAL-RESTORE-IGNORE-STALE-PREFERRED-MIRROR

- **精确失败**：PR HEAD `5e0747865a78ff79c8bc2206b269222dfbce4333` 的 Main V4 CJS 差分在 `tests/main-v4-historical-group-import-readback.cjs` 中触发 `INVALID_PREFERRED_REVERSE_ENGINE`。旧导入前快照故意包含过期的 `preferredReverseEngines` 值；历史恢复函数先把该兼容镜像交给严格的通用导入校验，因而在按 canonical 顺序派生新镜像前中止。
- **根因修复**：仅在 `restoreLastGroupImportSnapshot()` 内删除旧快照的 `preferredReverseEngines` 字段，再用严格 `JingSouGroupTransfer.normalize()` 校验其余配置；恢复完成后继续从 `reverseEngineOrder + reverseBrandOrder` 派生首选镜像。未放宽外部文件导入校验，也未改变显式首选设置行为。
- **源码身份**：`options.js` 旧 Blob `338c153715037560f8d66e45395e5043d189a22b` → 新 Blob `308b0b90fd0a8ca2e6caafbbc2c30a92fb325b27`；父提交 `5e0747865a78ff79c8bc2206b269222dfbce4333`，父 Tree `8a7a32c12d0a909a0ba8d0759e20125a63e54cb7`。现有历史恢复回归已覆盖 stale mirror 反例，需在新精确 HEAD 重跑。
- **反模式预检**：Software Development Audit Skill V1.13.2，main commit `3fabb95023430edaa2803cde402f1ed9df1ea0b3`；按 ANTI-START-01/02/05/07/10/11/15/20/21 执行基线核对、最小差异、真实脚本依赖和功能守恒；失败处理按 ANTI-FAIL-03/06/09/13/20，不放宽断言。NEW_ANTI_PATTERN=NONE。
- **状态**：SOURCE_PATCH_READY / GUARD_AND_LEDGER_UPDATE_IN_BATCH / EXACT_HEAD_CI_PENDING / WINDOWS_CHROME_HOST_NOT_RUN。

## 2026-12-31｜TEST-ONLY-PACKAGE-GATE-PR117

- 将 admission-gated TEST-ONLY browser package workflow 的精确来源从已合并 PR #116 更新为本批 PR #117。合并后仅当 PR #117 精确 head 的 initial-v4-admission、download-evidence-regression、Seven-page V4 UI/offline DOM、actionlint 全部成功且 merge commit 已进入 main，才构建测试包。
- 保留单层 ZIP、禁止 ZIP-in-ZIP、CRC、BUILD-IDENTITY、manifest 版本一致、SHA-256 和 host_acceptance=NOT_RUN 检查；该包只用于真实 Windows/网站验收，不宣称实机通过。
- 状态：PACKAGE_GATE_BOUND_TO_PR117 / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜PR117-PENDING-40-ORDER-TEST-FILTER-ISOLATION

- 第二轮审查发现新增 40/40 顺序断言前仍处于 v4-copyseeker 单项搜索过滤状态；若不清空过滤器，管理列表只返回一条候选，不能代表完整列表。已在读取全量管理列表顺序前显式清空搜索条件；原有单项分组保存断言仍先执行，后续全量列表与分组目录按同一 registry 顺序比较。
- 状态：TEST-FILTER-CONTEXT-CORRECTED / EXACT-HEAD-CI-RETEST-PENDING。

## 2026-12-31｜PR117-PENDING-40-CANONICAL-ORDER-PARITY

- 40 条 pending-review 候选继续保持 review-only / non-executable，不进入正式 reverseEngineOrder、首选引擎、启用列表、弹窗执行目录或图库执行目录。统一管理列表与分组成员来源均从 JingSouEngineRegistry.pendingCandidates 取序；分组只保存 keywordBuiltinGroups 归属，组名顺序由 keywordGroups + keyword-group-order.js 统一管理，组内候选顺序保持 registry 顺序，不新增 per-group 顺序副本。
- 新增 DOM 回归：逐项比对 40 条候选在 registry、管理列表、分组列表中的完整 ID 顺序；通过 moveBuiltinKeywordEngine 路径将 40 条全部分配到同一用户分组，再验证归属完整、顺序不变且候选仍不可执行。测试只在精确 HEAD CI 执行后核销。
- 前一轮 Download Evidence 的 Guard/台账 Blob 失配已由后续提交 f62dcb8dc22a9a2239a6a93d416f4351071acdba 修正；当前 Guard 已精确引用当前活动台账 Blob。该修复不等于排序回归或实机验收通过。
- 状态：CANONICAL-CANDIDATE-ORDER-PARITY-TEST-ADDED / EXACT-HEAD-CI-PENDING / USER-HOST-TEST-NOT_RUN。

## 2026-12-31｜BOTH-SETTINGS-PAGES-GROUP-ORDER-HELPER

- 两个实际设置入口页都已按脚本顺序加载 keyword-group-order.js；统一管理器的 Playwright 回归夹具此前遗漏该依赖，导致在真实页面测试中无法执行共享分组顺序函数。现将 helper 纳入依赖清单和脚本加载序列，验证 options.html 与 group-management.html 使用同一排序模型。
- 状态：BOTH-SETTINGS-PAGES-FIXTURE_ALIGNED / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜UNIFIED-ENGINE-MANAGER-DOM-SHARED-ORDER-DEPENDENCY

- **首次失败保留**：Seven-page UI/DOM run 52933420337 在 `tests/main-v4-group-registry-product-dom.py` 第 31 行检查管理目录行数时失败。该 fixture 从 options.js 抽取 `availableKeywordGroups()` / `renderBuiltinManager()` 的真实源码，但其依赖清单漏载 `keyword-group-order.js`；真实 options.html 与 group-management.html 均在 options.js 前加载该公共策略。helper 缺失使 fixture 初始化/渲染不能完成，145 条正式+待核验目录断言未被真实执行。
- **整改**：把 `keyword-group-order.js` 加入 fixture 的实际脚本依赖加载序列，保持 145/105/40 目录数量、候选不可执行、分组保存与跨页面管理断言不变；同步 Guard exact test Blob pin。未改生产目录/执行器或管理 UI。
- **状态**：FIXTURE_DEPENDENCY_IDENTIFIED / TEST_FIXTURE_PATCHED / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜HISTORICAL-RESTORE-SNAPSHOT-FIXTURE-COMPLETE

- 补齐历史导入恢复回归中遗漏的 previous snapshot fixture。现在快照包含旧分组、旧自定义网站、品牌顺序、引擎顺序及故意过期的 preferredReverseEngines；恢复断言确认旧设置恢复，同时首选镜像按 canonical order 重新派生，不沿用过期镜像。
- 状态：TEST_FIXTURE_COMPLETE / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜PR117-IMPORT-RESTORE-FIXTURE-READER-REFERENCE

- **首次复测证据**：Main V4 run 52933093487，PR HEAD `3cf9443842e9b351ccbeb53a1778575bdccf3665`，full CJS differential 为 394/395，0 missing；唯一新失败仍是 `main-v4-historical-group-import-readback.cjs`，错误 `ReferenceError: read is not defined`，第 60 行。
- **根因**：前一轮补齐恢复函数依赖时，误在该测试文件中调用 `read()`，但文件只定义了 `fs` 和 `source`，没有 read helper。真实依赖注入设计正确，测试加载器的辅助函数名错误。
- **整改**：两处 VM 加载改为 `fs.readFileSync(path,'utf8')`，不新增隐式全局或 mock；保留真实 engines.js、reverse-brand-order.js、preferredReverseEnginesFor 及 stale mirror 反例。
- **精确身份**：修订测试 Blob `dcf5a87d5bbc7970f7219b4bd8b151e9c79a43a1`；同批更新 Guard 的 test_blob/after 和 ACTIVE_LEDGER 精确 Blob pin。
- **状态**：READER_REFERENCE_FIXED / EXACT_HEAD_FULL_CJS_RETEST_PENDING / WINDOWS_CHROME_RESTORE_NOT_RUN。

## 2026-12-31｜PR117-GALLERY-BRAND-DOM-SHARED-GROUP-ORDER-DEPENDENCY

- **首次失败证据**：Download evidence run 52932904777，job 163880056660，PR HEAD `5dcb8c4e3c0b888a90c088ba7eb11e6d7526a3c8`。Python DOM 与宿主作用域检查、Yandex 精确选择器回归均通过；随后 `tests/host-bug008-brand-dom.py:23` 在调用 `renderSourceConsole()` 时抛出 `ReferenceError: JingSouKeywordGroupOrder is not defined`。
- **根因**：生产 `gallery.html` 已加载共享 `keyword-group-order.js`，而该离线 Chromium 夹具仅加载 engines/reverse-engine-order/reverse-brand-order/gallery-keyword-engine-selection，漏载真实共享分组排序模块。不是 gallery.js 运行时缺少依赖。
- **整改**：夹具在 `reverse-brand-order.js` 后、`gallery-keyword-engine-selection.js` 前加载仓库原始 `keyword-group-order.js`；不创建空 stub、不改生产代码。由同一 DOM 场景继续验证统一分组、品牌/地区顺序、分组批量选择、任务切换 stale selection fence。
- **精确身份**：修订测试 Blob `7d3a8e6cc28803b8e288db6eca810c73c70a2fc2`；同批更新 `tools/main_integration_guard.py` 的 test after/test_blob 和 ACTIVE_LEDGER 精确 Blob pin。
- **门禁**：ANTI-FAIL-06/13/15/20、ANTI-START-17；Skill V1.13.2 commit `3fabb95023430edaa2803cde402f1ed9df1ea0b3`。NEW_ANTI_PATTERN=NONE。
- **状态**：FIXTURE_DEPENDENCY_RESTORED / GUARD_AND_LEDGER_PINS_UPDATED / EXACT_HEAD_CHROMIUM_RETEST_PENDING。

## 2026-12-31｜PR117-HISTORICAL-IMPORT-RESTORE-FIXTURE-CLOSURE

- **首次失败证据**：Main V4 run 52932516195，PR HEAD `f5db65b3848590730ff964271fbc384fec166d27`，测试 merge checkout `79b469ca5070041ecde299a3ee1f087e1a8333cd`；full CJS differential 报告 CURRENT 393/395、2 个新失败、0 缺失。其中 `tests/main-v4-historical-group-import-readback.cjs` 在恢复测试中报 `ReferenceError: preferredReverseEnginesFor is not defined`。
- **根因**：测试通过 `new Function` 只截取 `restoreLastGroupImportSnapshot`，但生产恢复函数调用真实的 `preferredReverseEnginesFor`，其依赖 `JingSouReverseBrand` 和 `ENGINE_CATALOG`。夹具未加载这条真实依赖闭包；生产 options.js 中 helper 已存在，属于测试夹具问题，不是产品恢复路径缺函数。
- **整改**：测试 VM 现在加载真实 `engines.js` 与 `reverse-brand-order.js`，提取真实 `preferredReverseEnginesFor` 并将 helper、品牌模型及真实 `ENGINE_CATALOG` 注入恢复夹具；为历史快照注入过期 preferred 镜像，并断言恢复后按 canonical reverseEngineOrder + reverseBrandOrder 派生正确首选镜像。无快照负例复用同一完整夹具。原有拒绝/回滚断言保留。
- **精确身份**：修订测试 Blob `46bfad866cc4420f32912ffe879fa49c96e3483a`；同批更新 `tools/main_integration_guard.py` 的全部对应 test_blob/after 引用。
- **门禁**：ANTI-FAIL-06/13/15/20、ANTI-START-17；Skill V1.13.2 commit `3fabb95023430edaa2803cde402f1ed9df1ea0b3`。NEW_ANTI_PATTERN=NONE。
- **状态**：FIXTURE_DEPENDENCY_CLOSED_IN_SOURCE / GUARD_PIN_UPDATED / EXACT_HEAD_CI_PENDING / WINDOWS_CHROME_RESTORE_NOT_RUN。

## 2026-12-31｜PR117-BUILTIN-MANAGER-DOM-INDENTATION

- **首次失败**：Download evidence run 52931960152，job 163876852185，测试 merge checkout `205a81a3bd00ce02b77a5d9823b4ac2608e134c9`，PR HEAD `ee97aa30e9a530525044462218862a66da592657`。从 artifact 18316216250 解压 `jingsou-original-python-dom.json`，确认 `v4-builtin-management-dom.py` 第 13 行为 `IndentationError: unexpected indent`；原因是 validator loader 行缩进比其所在 with 块的兄弟语句多一级。后续 `becdb5e` 已把该行缩进与夹具实际块级对齐；当前须以最新 HEAD 的 Chromium DOM 复测关闭，不改生产代码、不放宽 20 项断言。
- **证据**：artifact SHA-256 `a833367ca5856ee7735524d50eb44f2271e034c9b7efa8f54e6501b199c7a8f083`；CI 原始 Python 汇总 19/20，失败详情来自 JSON artifact。
- **状态**：ROOT_CAUSE_CONFIRMED / FIX_PRESENT_IN_HEAD / EXACT_HEAD_CHROMIUM_RETEST_PENDING。

## 2026-12-31｜PENDING-40-GROUP-REGRESSION-ASSERTION-UPDATE

- **首次失败保留**：Main V4 full CJS differential 在 reverse-engine-order-sync 测试第 109 行失败，旧断言要求 group manager 直接调用旧的正式/自定义目录表达式；方案 B 已把该调用抽取为 keywordGroupCatalog()，并有意将 40 条待核验候选纳入 group-order normalization，因此旧断言已过时，不代表运行行为失败。
- **整改**：将断言升级为检查 keywordGroupCatalog 同时纳入 pending-review、共享 JingSouKeywordGroupOrder.normalize，以及分组栏 pending 候选独立卡片标识；保留弹窗和图库同一排序策略的原有断言。
- **状态**：STALE_ASSERTION_REPLACED / POSITIVE_NEGATIVE_CONTRACT_EXPANDED / EXACT_HEAD_RETEST_PENDING。

## 2026-12-31｜FRESH-INSTALL-DEFAULT-ENABLE-SOURCE

- 校正默认安装回归的数据来源：preferredReverseEngines/reverseEngineOrder 位于 JingSouInitialSites.defaults；默认启用列表实际来自 engines.js 的 DEFAULT_ENABLED.reverse（脚本顶层 const，必须通过 VM lexical binding 读取），不是 defaults.enabled。
- 测试现用真实 ENGINE_CATALOG + DEFAULT_ENABLED.reverse，计算每品牌排序首位并断言其与 preferredReverseEngines 相同且默认启用，避免用不存在的配置字段伪造通过。
- 状态：TEST_FIXTURE_SOURCE_CORRECTED / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜ORDER-READBACK-ASSERTION-ALIGNED

- 更新主排序回归断言，使其匹配新的原子保存合同：reverseEngineOrder 与派生 preferredReverseEngines 同次写入、同次回读；错误提示也同时覆盖顺序与首选镜像。旧断言仍要求单字段 set()，已不再适用于新合同。
- 状态：TEST_CONTRACT_ALIGNED / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜BUILTIN-GROUP-DOM-VALIDATOR-DEPENDENCY

- Seven-page DOM evidence isolated the remaining built-in group-move timeout: the test extracted moveBuiltinKeywordEngine/mutateKeywordGroups from options.js but omitted the exact isCustomEngineRecord/isValidCustomEngineStorage helpers defined earlier in that same file. The storage mock was valid; the test fixture therefore raised a missing-helper error before writing keywordBuiltinGroups.
- Updated the DOM fixture to load the real validation helper source and removed a later permissive inline stub that shadowed it. Runtime group assignment logic is unchanged; the pending candidate remains metadata-only and non-executable.
- 状态：TEST_FIXTURE_DEPENDENCY_RESTORED / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜PENDING-40-GROUP-CHROMIUM-FIXTURE-CONTEXT

- **首次失败保留**：精确 HEAD 2d47ce511277a79058215e81d2e212a58b8befac 的 Python DOM 新增分组场景已通过前 7 项（145/40/10 目录口径、候选分组数据源、普通图标库隔离、候选独立卡片）；随后分组保存等待超时。根因是离线页面夹具截取 options.js 时漏装 mutateKeywordGroups 所依赖的 custom-storage validator，非生产分组保存路径失败。
- **整改**：夹具补齐 isValidCustomEngineStorage/customEngineStorageError 的最小有效实现；生产源码不改动；把该 DOM 回归加入 options.js Guard test map，保持 exact blob 绑定。
- **状态**：FIRST_FAILURE_RECORDED / FIXTURE_CONTEXT_REPAIRED / EXACT_HEAD_RETEST_PENDING。

## 2026-12-31｜PENDING-40-GROUP-CI-REMEDIATION

- **首次失败保留**：Main V4 exact HEAD 5efc3549d5541983f4a4d9e01c8ed7e5cc3814b7 的 Python DOM 汇总为 19/20；新增 v4-builtin-management-dom.py 首次运行因 Python 断言表达式误用了 JS && 而 SyntaxError。Download Evidence 同 HEAD 的 CJS 回归暴露 options.js 既有 async async function saveBrandState 重复关键字，Node 解析失败；该语法错误在本次分组业务改动之前已存在于分支源码。
- **整改**：Python 断言改为 and；options.js 删除重复的一个 async，保留 async 函数语义；Main V4 workflow 增加 node --check options.js 与 py_compile 显式语法预检。未删除或放宽任何原有断言。
- **复测**：修正后需在新精确 HEAD 重跑 Main V4、Download Evidence、Workflow Syntax；Python DOM 目标是 20/20，CJS 不得有失败/缺失。
- **状态**：FIRST_FAILURE_RECORDED / FIX_COMMITTED_PENDING / EXACT_HEAD_RETEST_PENDING。

## 2026-12-31｜PENDING-40-GROUP-MANAGEMENT-CENTER

- **需求**：方案 B，统一搜索网站管理中心中的 40 条待核验候选也要进入分组管理栏，用户可在统一管理列表逐项选择分组，或在分组栏中查看/拖放调整；正式网站与候选保持明确区分。
- **根因**：统一引擎管理列表已经展示 40 条 pending-review，并有单条分组下拉及保存；但「我的分组管理栏」和站点分组目录只使用 105 条正式引擎 + 自定义网站，导致候选分组元数据虽可保存，却无法在分组栏中查看成员和计数。
- **整改**：组目录补齐 40 条 pending-review 的稳定候选记录；待核验候选在分组栏独立成卡，不与正式网站合并；分组顺序推导也包含候选分组归属。可选网站图标库仍不自动加入待核验候选，避免将研究项误显示为可执行网站。候选卡明确标注「待核验候选（仅分组管理）」；分组只写入 keywordBuiltinGroups，不改变 ENGINE_CATALOG、enabled、排序或执行器。
- **回归**：精确核对 105 正式 / 40 待核验 / 10 research-only；40 条候选全部出现在分组管理数据源；普通可选网站图标库不包含候选；候选卡不与正式网站合并；从统一管理列表调整分组后，keywordBuiltinGroups 和分组模型同步；候选 executable 仍为 false。新增 Python DOM/Chromium 回归并接入 Main V4 workflow。
- **验收边界**：自动化 CI 待运行；用户 Windows Chrome 实际分组操作由用户测试，当前 NOT_RUN。所有候选仍不进入正式搜索执行器、不自动启用。
- **状态**：SOURCE_PATCH_READY / REGRESSION_ADDED / EXACT_HEAD_CI_PENDING / USER_HOST_TEST_PENDING。

## 2026-12-31｜145-CATALOG-STABLE-ID-AND-CANONICAL-IDENTITY-AUDIT

- **核对对象**：当前分支 engine-registry.js、engines.js、visual-v4/candidates.js、research/v4-visual-lab/catalog.js 与 docs/ENGINE-144-CAPABILITY-MAP-2026-12-06.csv。
- **数量**：105 正式执行目录 + 40 待核验候选 = 145 管理目录；另有 10 个 API/语义/移动端研究项在 50 个原始候选中明确排除，不计入 145。正式目录按类型为 reverse 45、keyword 54、design 6；40 个待核验项为 reverse 9、keyword 11、design 20。汇总 145 为 reverse 54、keyword 65、design 26。
- **稳定 ID**：145 条 capability map 的 engine_id 非空且 145/145 唯一；registry 对 105 正式与 40 候选分别检查 ID 唯一，并拒绝正式/候选 ID 冲突。显示名称重复数为 0。
- **同 URL/同 Host 审计**：同 Host 不等于重复目录。多地区 Google/Bing/Yandex/Pinterest、关键词/以图搜图、设计子站共用 provider host 属合理多入口；不应按 host 合并。精确重复 entry_url 有 2 组：
  1. yandex-kz 与 yandex-kz-reverse-images：完全相同的 KZ 反搜 URL，后者明确标记 legacyAliasOf: yandex-kz；JingSouUploadRules.canonicalEngineId 已归并至 yandex-kz。这是唯一确认的历史兼容别名，管理排序/UI 不应把它当第二个独立地域引擎重复呈现；保留旧 ID 供历史任务、收藏与兼容调用解析。
  2. yandex-ge 与 yandex-ge-images：同一 Yandex Georgia 首页的手动入口，但类别分别为 reverse / keyword，两个都是 assist 手动交接、没有自动 query/upload 模板；这是两种用户任务入口，不是同一 URL 查询协议的重复项。应保留独立 type identity，后续统一管理中心按类型区分。
- **待核验隔离**：40 个候选全部 pending-review、disabled、non-executable、hostVerified=false、collectionVerified=false；没有自动提升正式目录。10 个研究专用项继续排除。
- **方案 B 结论**：目录层具备按稳定 ID 和类型进行统一管理的基础，但不能合并执行模型。建议先统一 metadata/identity/management UI；保留 reverse 上传执行、keyword query 执行、design/assist 手动交接三套独立 adapter/dispatch contract。排序序列按 type 独立：reverse、keyword、design；地区是同一 type 内的排序维度/标签，不单独建立另一份顺序源。
- **禁止事项**：分组内不存第二份 engine order；弹窗/图库不存自己的排序副本；排序只更新排序字段，不改 group membership/checked/enabled；pending 40 永远不进入正式 dispatcher，只有经过独立证据核验与明确晋级流程才可变为 formal。
- **状态**：STATIC_SOURCE_AND_MAP_AUDIT_PASS / ALIAS_REVIEW_REQUIRED_FOR_PRESENTATION / REAL_HOST_VERIFICATION_NOT_CLAIMED。

## 2026-12-31｜ORDER-SAVE-CONCURRENT-STATE-FENCE

- 统一首选镜像时一并补充并发状态保护：引擎排序写入检查持久化品牌顺序是否仍等于当前页面快照；品牌排序写入同时核验引擎顺序与品牌顺序。发现另一页面已更新时拒绝覆盖，提示重新操作。排序和首选镜像写入后进行 storage readback。
- 复核：ReverseBrand 模型没有 same() API，读回比较使用规范化数组的 JSON 精确比较，避免调用不存在的方法；不改变模型契约。
- 状态：SOURCE_PATCH_COMMITTED / REGRESSION_ADDED / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜PREFERRED-ENGINE-DERIVED-FROM-UNIQUE-ORDER

- **问题**：preferredReverseEngines 曾作为独立存储字段；用户通过主排序管理器调整品牌内地区顺序时，该字段可能保留旧值，造成品牌首位与“常用地区引擎”显示不一致。
- **统一规则**：品牌内排序第一位（排除待核验候选与 legacy alias 后的首个可用引擎）是该品牌首选引擎。preferredReverseEngines 仅保留为兼容镜像；保存排序、品牌顺序、显式选择首选、导入/恢复及跨页 storage change 时均从 reverseEngineOrder + reverseBrandOrder 派生并回读校验。首选下拉选项也按全局顺序排列。
- **状态保护**：普通排序只更新顺序与首选镜像，不改 enabled.reverse；用户明确在首选下拉选择引擎时，沿用现有显式操作行为（移动到该品牌首位并启用所选项）。默认安装的各品牌首位与默认启用列表保持一致。
- **回归**：覆盖首选镜像派生、品牌顺序调整、导入/恢复同步、跨页存储变化、排序不改变启用状态，以及新装默认四品牌首位均启用。
- **状态**：SOURCE_PATCH_COMMITTED / REGRESSION_ADDED / EXACT_HEAD_CI_PENDING / WINDOWS_CHROME_UI_NOT_RUN。

## 2026-12-31｜GROUP-ORDER-TEST-USES-STABLE-CATALOG

- 回归夹具复核：popup group helper 必须从稳定的内置 catalog + state.customEngines + builtin assignment 推导隐式组顺序；显示中的 engines 列表可按筛选/品牌排序变化，不应作为补齐组顺序的来源。已调整夹具：反转当前显示行顺序，但将 custom groupPath 放入 state.customEngines，验证弹窗仍按 canonical group order 展示。
- 不改生产算法；修正测试输入以模拟真实数据通道。状态：TEST_FIXTURE_ALIGNED / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜BULK-SORT-FOUR-ACTION-REGRESSION

- 增加四个批量排序动作的独立回归：置顶/置底调用 moveSelectedWithinBrands；上移/下移调用 shiftSelectedWithinBrands；多品牌选中时各自在本品牌边界内移动，不跨品牌、不改启用状态。
- 测试同时核对 UI action 分派，防止按钮仍显示但没有接入对应排序模型。当前为自动化模型与分派合同；真实 Windows Chrome 鼠标拖动/多选操作仍需宿主验收。
- 状态：TEST_ADDED / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜REVERSE-ORDER-INTERACTION-AND-GROUP-ORDER-UNIFICATION

- **范围**：设置「以图搜图网站排序与显示管理」为引擎排序唯一事实源；品牌顺序、品牌内引擎/地区顺序继续通过 reverseBrandOrder + reverseEngineOrder 统一组合，弹窗和图库只消费该顺序。关键词网站分组顺序是独立对象，沿用 keywordGroups 数组作为唯一组顺序；分组成员不另存一份引擎排序，组内引擎按全局引擎顺序派生。
- **缺陷定位**：设置排序支持跨品牌多选批量按钮，但拖动路径只允许同品牌目标。旧 dragstart 在选择集包含其他品牌时会清空整组选择，导致用户看到多选后拖动时其他已选项被静默取消；原界面提示未说明此限制。此处不把跨品牌引擎任意交错写入单一品牌优先模型。
- **整改**：拖动已选引擎时只形成当前品牌的拖动子集，其他品牌的已选项保留；拖到其他品牌时明确提示应在品牌管理区调整品牌顺序。批量置顶/上移/下移/置底仍按每个品牌内部独立处理。引擎顺序写入后增加 storage readback 验证，失败时明确报告，不显示成功状态。
- **分组契约**：keywordGroups 数组保留自定义分组声明顺序；弹窗先按该数组建组，再按全局引擎排序将网站分配进组。分组只管理成员归属，不产生独立引擎顺序。组内成员排序随统一引擎排序更新。
- **回归**：扩展 tests/main-v4-reverse-engine-order-sync.cjs，覆盖组顺序来源、组内排序派生、同品牌多选拖动块顺序、跨品牌批量置顶、跨品牌选择保留与排序存储回读合同。PR #117 既有 KZ/弹窗/图库合同保持。
- **验收边界**：源码与测试更新后须重新执行精确 HEAD 的 Workflow Syntax、Main V4 CJS/Chromium/DOM、Download Evidence 及 Guard。Windows Chrome 原生拖动手势和真实设置页多选交互仍须宿主验收；离线测试不得替代。
- **状态**：SOURCE_PATCH_COMMITTED / REGRESSION_ADDED / EXACT_HEAD_CI_PENDING / WINDOWS_CHROME_INTERACTION_NOT_RUN。

## 2026-12-31｜KEYWORD-GROUP-ORDER-SOURCE-UNIFICATION

- **发现**：keywordGroups 只显式记录用户创建的分组；历史内置网站归属与自定义网站 groupPath 还可能只存在 keywordBuiltinGroups / customEngines。设置页按 catalog 原始顺序补出隐式组，弹窗按当前引擎列表补出，图库按当前过滤/品牌排序后的 visibleRows 补出，隐式分组顺序可能在页面间漂移。
- **统一规则**：新增 keyword-group-order.js。所有页面先保留 keywordGroups 中显式声明的顺序，再按稳定 ENGINE_CATALOG + customEngines 原始目录顺序补齐历史/隐式 groupPath；不得按当前筛选、品牌排序、启用状态或分组成员遍历顺序生成组序。组内成员仍按全局引擎顺序排列。
- **接入范围**：options.html、group-management.html、popup.html、gallery.html 均加载同一 helper；options.js、popup.js、gallery.js 使用同一 normalize。没有新增第二份 group order 存储键；现有 keywordGroups 仍是显式分组顺序的持久化来源。
- **保护**：不改变分组成员归属、启用状态、搜索模式、反向搜图两组分类、图库布局、任务派发与历史数据；空分组仍保留，未分组不作为可排序用户组。
- **回归**：覆盖历史隐式分组补齐、稳定目录顺序、视图顺序变化不影响组序、弹窗/设置/图库共同使用 helper。
- **按钮盘点纠正**：六个关键词/以图搜图模板候选按钮并非失联；options.js 通过 kind/prefix 动态拼接 ID 并绑定 inferOpenedWebsites/saveInferredSites，且标签读取权限已在 manifest 配置。初次只按字面 ID 搜索是误报；新增回归锁定动态绑定，不做多余运行时改动。
- **状态**：SOURCE_PATCH_COMMITTED / REGRESSION_ADDED / EXACT_HEAD_CI_PENDING / HOST_UI_NOT_RUN。

## 2026-12-31｜REVERSE-ORDER-TEST-FIXTURE-MODEL-BOUNDARY

- 静态复核发现新增拖动回归将 moveSelected 调用在 JingSouReverseBrand 上；该 API 实际属于 JingSouReverseOrder（reverse-engine-order.js），而品牌级 moveSelectedWithinBrands 属于 JingSouReverseBrand。已将测试夹具分别绑定到正确模型，不改生产排序算法、不放宽断言。
- 状态：TEST_FIXTURE_CORRECTED / EXACT_HEAD_CI_PENDING。

## 2026-12-31｜POPUP-GALLERY-ORDER-SYNC-AND-YANDEX-KZ-UPLOAD-ENTRY（集中整改中）
- 用户范围：弹窗「以图搜图 → 搜索引擎图标」只显示「外网搜索」「其他图像引擎」；图库恢复上一稿默认横向品牌统一栏。弹窗、图库与设置「以图搜图网站排序与显示管理」共享同一排序：品牌顺序优先，品牌内单个引擎/地区位置按 reverseEngineOrder；不各自维护排序、不改变启用/隐藏状态。
- 排序源码核对：options.js 的 saveReverseOrder/saveBrandState 持久化 reverseEngineOrder、reverseBrandOrder；popup.js 的 engineListForCurrentTab() 使用 JingSouReverseBrand.flatten，并监听两个 storage key 后 renderEngines；gallery.js 的 renderSourceConsole() 读取相同两个 key、同样调用 flatten，storage change 后重新渲染；gallery.html 默认 unified 模式，unifiedBrands() 保留已排序 rows，不二次排序。无需改三处生产排序逻辑；跨界面测试验证品牌顺序、品牌内单引擎位置调整、live storage refresh 和上一稿图库布局。
- 弹窗分组：PR #117 已将反向搜图弹窗归并为「外网搜索」「其他图像引擎」，并保持 engineListForCurrentTab() 已生成的品牌/地区顺序；原关键词网站分组不变。CI 发现旧 104-engine-catalog-parity 仍断言按品牌拆组，现更新为两组行为契约，不放宽测试。
- Yandex KZ 用户证据与根因：用户提供 /images/ 官方 DOM：入口 button.HeaderDesktopActions-CbirButton[aria-label="Поиск по картинке"][aria-haspopup="dialog"]，上传面板 .CbirPanel-FileControls。旧 kzSurface 在面板状态确认前把预挂载 CbirCore-FileInput 当作 input-ready，导致面板关闭时绕过入口按钮；扫描器又不能返回精确 HeaderDesktopActions 按钮。可能造成重搜不打开面板或在错误面板上下文中交接文件。
- Yandex KZ 实施：面板关闭时忽略预挂载 input，只识别精确 HeaderDesktopActions 对话框按钮；面板打开后才接受精确 CbirCore/legacy 文件输入；异步面板/输入挂载继续由原 KZ runtime 有界等待，按钮点击最多一次。面板重复、按钮重复、泛化输入、主页/其他路线 fail-closed。
- 首轮失败保留：HEAD a5fcea90fe78675cbe71c930be6e619e5a453ee2 的 Main V4 Guard 因重复授权 path 失败；CJS 差分 393/395，失败为旧分组断言 104-engine-catalog-parity.cjs 和旧 KZ 预挂载 input 断言 yandex-kz-visual-entry.cjs。Download Evidence 同样记录 KZ 旧夹具失败。HEAD 7ed3a85d99cc80d98c3b55c471145644f7cff18f 修正 KZ 面板检测与 CJS 旧测试契约；CI 进一步发现离线 Chromium Python DOM 夹具仍假设 /images/ 预挂载 input 可直接上传，现已改为精确 Header 按钮打开、可见 CbirPanel 后再交接，并补上异步面板挂载与一次点击回归。104 分组断言及 Guard 唯一授权 path 已修订；Guard 自检又发现历史授权条目重复引用旧 engine-registry 测试 Blob，已将所有 test_blob 与测试数组引用统一到当前分支 Blob，首轮失败记录保留，最新提交需完整重跑；HEAD 1e1fa8b 的 Download Evidence Chromium job 暴露 Python 夹具中 panel_with_input 插入缩进错误（line 36），已将其移至 KZ panel/hidden input 定义后，属于测试脚本语法问题，不是运行时测试结论。
- 保护范围：不改图库布局/搜索派发/任务身份/存储键；不改 Yandex TR、Google、Bing、Pinterest、关键词分组、上传确认与结果采集逻辑；FILE_SET 仍不等于网站已接受图片或结果采集成功。
- 验收边界：新增 KZ 面板开/关、预挂载 input、异步加载、aria-expanded、防重复点击和重复/泛化输入反例；新增设置→弹窗→图库同源排序回归。最新 HEAD CI 待重跑；Windows Chrome/Yandex 实站 HOST_ACCEPTANCE 仍 NOT_RUN。
- Skill 预检：Software Development Audit Skill V1.13.2，main commit 3fabb95023430edaa2803cde402f1ed9df1ea0b3；ANTI-START-21/26、ANTI-FAIL-20/21/22/23/24/25 按适用范围执行；NEW_ANTI_PATTERN=NONE。
- 自动化验收结果（精确 HEAD 81ac6491911b5ac0d131f541169946c8a268304f）：Workflow syntax PASS；Main V4 initial integration admission PASS；Download evidence consistency regression PASS；CJS differential 无缺失/失败项；Python DOM、Yandex KZ entry/panel async fixture、Native Chromium file identity、两处设置统一引擎管理、图库 popup/worker smoke 均 PASS。以上均为离线/自动化证据，不等于 Yandex 实站或 Windows 原生文件选择器验收。
- 当前状态：SOURCE_PATCH_READY / AUTOMATED_CI_PASS / HOST_ACCEPTANCE_NOT_RUN；Manifest 4.0.0.28。
## 2026-12-31｜GOOGLE-LENS-ROUTE-CONFLICT-NEGATIVE（路由冲突回归整改）
- **发现**：用户提供的真实 URL 使用 `udm=26`、`lns_surface=26) 与唯一 `vsrid`。检查发现旧谓词在 `lns_surface` 存在时，即使 `udm=images` 冲突仍可能通过 Google Lens 路由识别。
- **源码修复**：`search-result-readiness.js` 现在对 `udm` 和 `lns_surface` 分别执行 allowlist：`udm` 缺省或为 `lens_u/26`，`lns_surface` 缺省或为 `26`；还须具备 Lens 证据标记。重复关键参数仍 fail-closed。上传、文件交接、用户确认及结果采集运行时不变。
- **回归覆盖**：`tests/main-v4-bing-google-context-recovery.cjs` 增加真实 `udm=26 + lns_surface=26` 样本、唯一 vsrid 恢复身份、vsrid 变更隔离、重复 vsrid、冲突 udm、无 surface 的普通 `udm=images`、未知 surface 版本及重复 surface 的拒绝断言。
- **跨引擎保护**：测试继续执行 Bing 正常视觉搜索结果路由、只读恢复策略、Document 替换拒绝与上下文诊断；本次只收紧 Google Lens 结果页身份判定。
- **精确 HEAD 与集成结果**：PR #116 源码 HEAD `4e4599dbe5e86bcc1e47d827b335ef4324185384` 已合并，merge commit `27d37f62d4521561126de310093825cdbcbb7a05`；main 已核对到该合并提交。
- **精确 HEAD 自动化验证**：Workflow Syntax Audit Run `52916250471` SUCCESS；Main V4 Run `52916250409` / Job `163825489431` SUCCESS，CJS 差分 `394/394 PASS、0 FAIL、0 missing`（报告中的 merge-checkout HEAD `bd8eaa37610fcc0b5edab9d89f716bbe54db09ee` 与 PR source HEAD 分别记录），Python DOM `20/20 PASS`、Native history `22/22 PASS`，Native Chromium 文件身份及离线集成步骤通过；Download Evidence Run `52916250459` 的两个 Job `163825598460`、`163825598778` 均 SUCCESS。
- **TEST-ONLY 包**：构建 Run `52918753430` / Job `163833537039` SUCCESS，Artifact `18309803254`；构建绑定 PR source HEAD `4e4599dbe5e86bcc1e47d827b335ef4324185384`、Source Tree `9f2ad686d76c73b9d64550dfe585372fcbfb5ca3`。产品 ZIP 208 个运行时文件，CRC PASS、无嵌套 ZIP、无重复成员、无开发目录；SHA-256 `853f2ad20233684712e9dda03abb5f1e63ab8c5c11dc68307eda2d698c821ab1`。`BUILD-REPORT.json` 标记 `host_acceptance=NOT_RUN`。
- **实机/独立验收边界**：Windows Chrome 真实文件交接、Google 用户确认后的实际导航与完整结果采集/持久化、Bing/Yandex KZ 外站验证、多引擎 Worker/浏览器重启恢复、Native Host 安装/升级/通信/卸载/回滚仍 NOT_RUN；独立 Agent 审查 NOT_RUN。CI/离线 Chromium 不冒充实机通过。

## 2026-12-31｜GOOGLE-LENS-UDM26-CONFIRMED-RESULT-ROUTE（用户补充的实际结果 URL）
- **实际 URL 证据**：用户提供的 Google 结果地址为 `https://www.google.com/search`，同时携带唯一 `vsrid`、`udm=26`、`lns_surface=26`、`lns_mode=un`、`lns_vfs=e`、`vsdim=614,819`、会话参数及 `hl=zh-CN`。这确认用户操作后的真实 Lens 结果路由形态并非只有 `udm=lens_u`。
- **源码核对**：`search-result-readiness.js` 当前对 `udm` 和 `lns_surface` 分别执行 allowlist：`udm` 缺省或为 `lens_u/26`，`lns_surface` 缺省或为 `26`，并要求显式 Lens 证据；冲突的普通图片 `udm=images` 不会被 `lns_surface=26` 覆盖。`uploadResumeIdentity` 仍只用唯一 `vsrid` 建立恢复身份，不把其他会话/展示参数混入身份键。
- **新增回归**：扩展 `tests/main-v4-bing-google-context-recovery.cjs`，覆盖用户提供的 `udm=26 + lns_surface=26` 真实参数组合、唯一 vsrid 恢复身份稳定性、vsrid 变化隔离、重复 vsrid 拒绝、错误 udm 拒绝及重复 Lens surface 拒绝；不改生产路由规则。
- **跨模块边界**：结果页识别、只读恢复身份和结果采集仍由原有 Document/URL/任务身份校验约束；`hl=zh-CN` 只作为语言参数，不据此改变引擎品牌或地区配置。不得把路由确认等同于文件交接、完整结果列表或持久化成功。
- **验收状态**：PR #116 source HEAD `4e4599dbe5e86bcc1e47d827b335ef4324185384` 的 Workflow Syntax/Main V4/Download Evidence 三条 CI 均 SUCCESS（Runs `52916250471`、`52916250409`、`52916250459`）；真实 Windows Chrome 用户确认后导航、Document 绑定、完整结果采集、Storage/任务中心回执仍 NOT_RUN，不标记 HOST_VERIFIED 或 END_TO_END_PASS。

## 2026-12-31｜GOOGLE-LENS-ENCODED-IMAGE-AND-RESULT-PREVIEW-DOM（用户补充的实际 DOM）
- **文件输入正向证据**：用户补充的 Lens 页面 DOM 明确包含隐藏节点 `input[type=file][name="encoded_image"]`；其 accept 为 `image/avif,image/bmp,image/heic,image/heif,image/jpeg,image/png,image/tiff,image/webp,.heic,.heif`。这补齐上一条观察中缺少实际文件输入节点的证据缺口；`encoded_image` 是本次观察到的真实控件身份，不能仅依赖通用附件菜单推断。
- **结果页面证据**：DOM 同时包含 `div[jsname="ZZZihe"]` 图片区域、`img[jsname="bym7Sb"]`，alt 为“通过视觉搜索找到的图片”，图片 URL 位于 `lens.usercontent.google.com/image?vsrid=...`。这证明该 DOM 片段已经包含 Lens 图片预览/结果图资源，并带有本次 `vsrid` 关联参数；不等于已证明结果列表完整、图片采集持久化成功或任务中心回执闭环完成。
- **组件隔离**：通用附件/工具菜单 `pPBA3c/oYxtQd/qRxief/SI1R2c` 与 Lens 上传入口 `QdEQIc/tAPGc` 是不同组件。新增正向测试覆盖真实 `encoded_image` 名称、隐藏状态及完整 accept 列表；反向测试覆盖仅出现通用附件菜单时 Lens 扫描必须返回 `not-found`，同时覆盖只有 Lens 预览图及 `vsrid` 而没有文件输入时不得误报新的上传入口。
- **运行时边界**：本次证据支持精确识别现有 `encoded_image` 控件，不要求扩大通用选择器、不要求点击通用附件菜单，也不改变 FILE_SET/网站接收/结果采集的分层状态；不自动点击用户确认动作，不把预览图本身升级为采集成功。
- **源码/测试状态**：已扩展 `tests/main-v4-visual-entry-completeness.cjs` 的官方 DOM fixture，并同步更新 `tools/main_integration_guard.py` 精确 pin；Main V4 当前 HEAD 的 CJS 差分 `394/394` 与 Python DOM `20/20` 均通过，文件输入正向及通用附件菜单/preview-only 反向用例包含在回归中。Windows Chrome 实际文件交接、用户确认后导航及完整结果采集/持久化仍待宿主验收。
- **证据分级**：用户提供 DOM；源码静态对照与自动化回归候选。没有独立抓取工具的浏览器实测记录，不标记 HOST_VERIFIED；没有完整结果列表、Storage 回读与任务关联证据，不标记 END_TO_END_PASS。

## 2026-12-31｜GOOGLE-LOGGED-OUT-LENS-DOM-OBSERVATION（用户提供的当前官方 DOM）
- **观察入口**：用户提供未登录 `https://www.google.com/` 的官方页面 DOM。相机入口为 `div[role=button][jscontroller=lpsUAf][jsname=R5mgy]`，`aria-label=按图搜索`，`data-is-images-mode=false`。
- **上传弹窗**：可见容器 `div[jsname=QdEQIc]`；关闭按钮 `jsname=tqp7ud`；标题“使用 Google 智能镜头搜索任意图片”；本地文件触发器 `span[jsname=tAPGc][role=button]`，文案“上传文件”；图片 URL 输入框 `input[jsname=W7hAGe]`；URL 搜索动作 `[role=button][jsname=ZtOxCb]`。
- **错误状态**：弹窗含 `[role=alert][aria-live=polite]`，按 `jsname=kgQlQ/by42v/oGuPTd/x9gtN/lagTve/z6hjhf/IPDDae/zeEodb` 区分格式、20MB、多图、链接格式/可用性和上传失败；这些为站点错误证据，不可仅凭弹窗出现判定失败或成功。
- **现有源码对照**：当前 PR #116 分支的 `adapters/visual-entry.js` 已使用 R5mgy 精确相机入口、QdEQIc 弹窗、tAPGc 唯一上传触发器和 encoded_image/pvR4Pb 精确文件输入；`adapters/upload-runtime.js` 已区分相机入口与弹窗后的文件输入，并将 FILE_SET 明确标注为“尚未确认网站接收图片”。新增 `tests/main-v4-visual-entry-completeness.cjs` 对上述官方稳定 DOM 标识建立回归锁；不依赖易变 CSS class。
- **关键未证实点**：用户提供的弹窗片段没有包含 `input[type=file][name=encoded_image]` 或 `input[type=file][jsname=pvR4Pb]` 的实际节点。因此目前不能断言 tAPGc 点击后输入控件的动态挂载方式、是否出现新 Document、是否有用户确认动作或自动跳转；不擅自点击本地文件选择器、不自动点击未验证的确认按钮。实机采集应补充弹窗打开后、点击“上传文件”前后两份 DOM，以及文件交接后的 URL/DocumentId/错误提示变化。
- **验收边界**：此记录仅代表用户提供的未登录页面 DOM 证据及源码静态对照，不代表已登录页面、其他区域 Google 域名、真实 Windows Chrome 文件交接或 Lens 结果采集已通过。PR #116 的最终自动化检查正在针对最新 Guard/测试 SHA 重跑。

## 2026-12-31｜BING-GOOGLE-YANDEX-KZ-RECOVERY-01（自动化准入通过，已合并并生成 TEST-ONLY 包，待实机）
- **精确基线**：从 main `322494bc2e0ca50600f5263a5420cb713bb9ec35` 建立独立分支 `fix/bing-google-yandexkz-recovery-20261231`，继承 PR #115 已合并的图库横向品牌栏；Manifest 保持 `4.0.0.28`。PR #116 source HEAD `4e4599dbe5e86bcc1e47d827b335ef4324185384` 已合并至 main，merge commit `27d37f62d4521561126de310093825cdbcbb7a05`。
- **Google DOM 增量证据**：已把用户提供的未登录官方 DOM（R5mgy 相机入口、QdEQIc 弹窗、tAPGc 文件触发器）纳入 `tests/main-v4-visual-entry-completeness.cjs` 和 Guard pin；弹窗片段未包含实际 file input 或文件选择后的确认按钮节点，因此仍不推测确认 selector、不自动点击。
- **Bing 修正**：保留正常视觉搜索路由和结果证据校验；read-only recovery 仅在 pending/current URL 已被识别为 Bing 视觉结果路由时做有界导航等待。无关 pending URL 仍拒绝；结果采集开始后的同 URL Document 身份替换仍严格拒绝，不把 Document 变化本身误判成 Bing 上传/搜索失败，也不改上传或搜索行为。
- **Google Lens 修正**：确认窗口上传状态 FILE_SET 不等于网站接受；保留用户确认动作，确认后的 `google.com/search` 允许真实 `udm=26 + lns_surface=26 + 唯一 vsrid` 路由；`udm` 只允许缺省/`lens_u`/`26`，`lns_surface` 只允许缺省/`26`，冲突、重复关键参数和未知 surface fail-closed。不使用未经实测的按钮 selector 自动点击；结果采集仍受原 Document/URL/任务身份栅栏约束。
- **Yandex KZ 修正**：新增精确 `yandex.kz/www.yandex.kz` 反向搜图入口识别；页面处于 loading 但主 Document 已 interactive 且 body 存在时，先绑定真实 Document，不再要求异步 CBIR 文件控件先出现；随后仍由原 upload-runtime 等待延迟控件。Document 等待上限 60 秒；不猜测 Document、不提前写文件、不盲点。Yandex TR 原路径与输入身份合同保留。
- **测试夹具整改**：首轮 CJS 暴露三个源代码抽取夹具未注入 KZ 专用依赖：`m148-yandex-tr-recovery-gallery-contract.cjs`、`r15-s57-s63-unified.cjs`、`main-v4-product-upload-ready.cjs`（后者包含独立 direct-lane VM context）。已逐一补齐隔离 stub；没有放宽 TR、队列、Document 或错误路由断言。后续完整 CJS 差分达到 394/394。
- **PR #116 最终精确 HEAD 自动化验证**：
  - Workflow Syntax Audit Run `52916250471` — SUCCESS（actionlint）。
  - Main V4 Initial Integration Admission Run `52916250409` / Job `163825489431` — SUCCESS；CJS merge-checkout HEAD `bd8eaa37610fcc0b5edab9d89f716bbe54db09ee`，394/394 PASS、0 FAIL、0 missing；CJS Artifact `18310250854`；Main V4 evidence Artifact `18308769839`。Python DOM `20/20`、Native history `22/22`、Native Chromium 上传文件身份和离线集成步骤均通过。
  - Download Evidence Consistency Regression Run `52916250459` — 两个 Job SUCCESS：download-evidence-regression `163825598460`；Seven-page V4 UI/offline DOM `163825598778`。
- **TEST-ONLY 包准入与产物**：`.github/workflows/browser-test-package.yml` 已将准入对象绑定 PR #116 exact source HEAD。PR 合并后 push workflow Run `52918753430` / Job `163833537039` SUCCESS，Artifact `18309803254`；产品 ZIP 208 个运行时文件，SHA-256 `853f2ad20233684712e9dda03abb5f1e63ab8c5c11dc68307eda2d698c821ab1`，单层运行时 ZIP CRC PASS，无内嵌 ZIP/重复成员/开发目录。构建报告仍明确 `host_acceptance=NOT_RUN`。
- **真实验收边界**：Windows Chrome 真实宿主与 Bing/Google/Yandex KZ 外站实测仍 NOT_RUN；多引擎 Worker/浏览器崩溃恢复及 Native Host 安装/升级/通信/卸载/回滚仍 NOT_RUN。上述均为 CI/CJS/离线 Chromium 证据，不能写成真实站点或宿主通过。没有发布正式版本。
- **失败/回退检查**：仅修改 `background.js`、`adapters/read-recovery.js`、`search-result-readiness.js` 及对应测试/准入文件；不改变多引擎派发、启用状态、图库布局、持久化键或任务身份。若 KZ 页面未达 interactive/body 条件则 fail closed；若 Bing pending route 不被识别或 Document 在采集后更换则 fail closed；Google 未确认 Lens route 则继续等待至超时，不把 FILE_SET 升级为成功。
- **Skill/审查记录**：实时核对仓库 AGENTS.md 与 Software Development Audit Skill V1.13.2（Skill main commit `3fabb95023430edaa2803cde402f1ed9df1ea0b3`，Blob `d9f556461b5190cd32f0e240b9be95d1c68614c9`）；按 ANTI-START 预检、ANTI-FAIL 差分回归、ANTI-DELIVERY exact SHA/工件边界执行。当前为 SELF_REVIEW，未虚称独立 Agent 审查或真实宿主验收。

## 2026-12-31｜GALLERY-HORIZONTAL-UNIFIED-BRAND-BAR-01（集中整改中）
- **基线与范围**：从当前 main `800ab240751f877718022d1273db9e951ed6a878` 建立独立分支 `fix/gallery-horizontal-engine-bar-20261231`；PR #114 已合并，继承其图库分组批量搜索与 Yandex KZ 异步上传修复，不重做、不覆盖。Manifest 继续保持 4.0.0.28。
- **用户需求**：在图库左侧搜索引擎入口区增加默认横向统一品牌栏，先按现有品牌排序，再按品牌内地区引擎顺序排列；同时保留原“按分组 / 当前任务或已启用 / 按品牌 / 平铺”模式、类别筛选、网站分组勾选与批量派发、启用状态、筛选/双击打开/右键重搜/续采手势。
- **实施约束**：新视图仅消费 `state.engineCatalog` 已按 `reverseBrandOrder` / `reverseEngineOrder` 排序的 rows；按首次出现顺序分组，不二次排序；每个地区入口复用 `makeTile()` 与 `bindEngineTileGestures()`，不新增搜索执行器、不改变派发参数/存储键/启用状态。
- **Bing / Google 证据纠正**：用户确认 Bing 图片搜索实际正常，故不把 Document 变化单独记作最终失败，也不修改其上传/搜索行为。Google 图片已到确认窗口，用户确认后进入 Lens 结果页；当前 `search-result-readiness.js` 已允许 `google.com/search` 的唯一 `vsrid` 路由标记，本批增加脱敏 `udm=lens_u` + `vsrid` 回归样例；不自动点击用户确认，不把 FILE_SET 误记为网站接受。
- **首轮 CI 失败与整改（保留原始结果）**：PR HEAD `ede648523db7db065914c66b759c4fb5c76e74eb` 的 Main V4 Guard 因新任务记录追加到文件尾而失败；按 `ledger_is_append_only()` 的实际契约改为置顶。Seven-page UI 的 `host-bug008-brand-dom.py` 又发现默认统一栏隐藏了折叠网站分组复选框；未放宽测试，现已在品牌栏下保留折叠分组选择区，并让 `unified` 模式继续显示原批量工具栏。两项首轮失败均保留，不计作通过。第二轮 HEAD `ff838529447e8546c57a42caf64a67c123608a38` 又发现两项基线契约漂移：`browser-test-package.yml` 的 Guard supplemental pin 仍是旧 Blob `a167b0bbc78b8f788360e7053cb2f7459dd59b29`，实际 main 文件为 `e65219625e42416607432bbd25e8fae6316b4206`；同时 `windows-host-validation-candidate-contract.cjs` 仍断言开放 PR HEAD。现将 Guard pin 对齐当前工作流，并把测试改为验证 PR #114 已合并、`merged_sha` 精确匹配和只读必需 check-runs。另将 unified 视图的分组详情改为不重复渲染地区 tile 的折叠选择器，保留可见复选框/批量派发，更新七页 DOM 测试的默认视图契约。第三轮 HEAD `35887fc930d5e4d1b9f175cc81fdc2ea54ac3d55` 的 Chromium 分组回归中，统一栏与分组勾选/批量派发均通过，但单组打开按钮因全部分组折叠而不可见；已改为首个分组默认展开操作区、其余分组折叠，分组内容只显示提示，不重复渲染地区 tile。第四轮 HEAD `7089b694e8c71ce8a54fc7968b7eaf5572f7c2f6` 的 Chromium 回归确认单组按钮已可见；随后发现测试把品牌总数错误限制为四个主品牌，未考虑百度/搜狗等其他来源。已将断言改为四个配置主品牌顺序固定在前、额外品牌继续保留且不重复，并扩展合成回归覆盖 Pinterest 与百度。最终运行时/回归测试源码 HEAD 的精确验证见下方最终回执。Yandex KZ 修复以 PR #114 已合并实现为基线，不重复修改。
- **最终验证（运行时/回归测试源码 HEAD `e4136bd5cb8982977a804d74a32d3756a9e8d8fe`）**：三条工作流全部 PASS：Workflow Syntax Audit Run `52902409769`；Main V4 Initial Integration Admission Run `52902409772`；Download Evidence Consistency Regression Run `52902409776`。Main V4 Job `163780117721` PASS，CJS Artifact `18304775274` 为 **394/394 PASS、0 FAIL、0 missing**；Main V4 evidence Artifact `18304601491`；Native Chromium 文件身份/历史事务/图库身份、17 项 Python DOM、B06 Resource Hub、八阶段集成均通过。Download Evidence 两个 Job：Seven-page V4 UI/offline DOM `163781923208` PASS（包含 host-bug008 分组/品牌顺序/单组打开回归），download-evidence-regression `163781923617` PASS（含现有 Yandex KZ 异步上传合同复测）。Manifest 仍 `4.0.0.28`。本批 UI screenshot fixture 的 `visualAcceptance=NOT_RUN`；**Windows Chrome 真实宿主验收 NOT_RUN**。PR #115 仍 OPEN、未合并；未生成 TEST-ONLY/正式安装包，未发布。最终仅追加本台账与 Guard Blob pin 的 metadata commit，不改运行时代码/测试逻辑；该 metadata HEAD 的三条精确 CI 需再运行确认。
- **Skill 预检**：Software Development Audit Skill V1.13.2 / main commit `3fabb95023430edaa2803cde402f1ed9df1ea0b3`；命中 ANTI-START-20/23/26/28/29、ANTI-FAIL-20/21/23；采用精确基线、旧入口功能守恒、任务/引擎身份不变、独立排序真值和现有测试复用；NEW_ANTI_PATTERN=NONE。


## 2026-12-29｜PR107-MERGED（HOST-R2-18 持久化重试源码已集成）

- **集成结果**：PR #107 已 CLOSED/MERGED；merge commit `d4e92f2a316a99de4ab68f7515993f61ee659255`，base main `f981ed9b39cbf86af76b55ad4d99c7d6675c18a0`，tested PR source HEAD `ceb5a3d2f3091ebd5967d51d65b6914472b65c23`。compare source HEAD → merge commit 为 ahead=1 / behind=0，只有 merge commit；采用普通 merge，不 squash/rebase/force/reset。
- **最终精确 HEAD CI**（PR source HEAD `ceb5a3d2f3091ebd5967d51d65b6914472b65c23`；Main V4/CJS merge-checkout `0db2d199efdf6d98c5456b44f0367199c1ecebc7`）：
  - Workflow Syntax Run `52488346878` — SUCCESS，actionlint 6/6。
  - Main V4 Run `52488347710` — SUCCESS，38/38 steps；CJS differential 394/394 PASS，0 FAIL、0 missing。分类 retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167，所有 failure 分类为0。Guard、M149 Yandex TR adversarial、Native Chromium、原17 Python DOM、七界面离线 UI/DOM 均通过。
  - Download Evidence Run `52488347068` — 两个 Job SUCCESS：download-evidence-regression 24/24；Seven-page V4 UI/offline DOM 22/22。
  - Artifacts：CJS `18131391143` SHA-256 `516a585456596857e093111a326437b67ae3d6bf2bfd60b0b1574c810629230e`；Main V4 `18130437774` SHA-256 `928ec3cd4387bc76fed1609f75a84c8866a1f3f78af5dc5f219659c8f8a300fa`；Download/UI `18131011779` SHA-256 `909ce63caed2677bb637967b31f70465699893fbc058bbc2850ec8bf8c0c4a02`。
- **生产源码变更**：`background.js` Blob `ed26328859f3861bbdab32ad14812858952fcebd`；Document trace 写入失败可被显式观察，旧诊断调用仍保持 best-effort；每个 owner 的 Document trace 串行化，只有 Storage 写入成功且 owner 未换代才提交 `lastDocumentId/documentRef`，失败后同一 Document 可重试。task/attempt/tab/group 隔离、无自动 rebind/resume/re-upload。
- **Windows candidate**：手动候选工作流现已锁定 PR #107（不是旧 PR #103），workflow_dispatch-only，read-only，无自动构建/发布；输入 source SHA 必须为 `ceb5a3d2f3091ebd5967d51d65b6914472b65c23`。工作流尚未手动派发，因此无候选 ZIP/CRC/SHA 制品。
- **实机验收边界**：HOST-R2-18 仍 REGRESSION_FAIL，直至真实 Windows Chrome Google Lens 在同 task/attempt/tab/group replacement Document 下产生 BugChain 并从持久化 Storage 读回。HOST-R2-17 Google 六地区真实上传仍 PARTIAL；Yandex KZ/TR、Bing、Pinterest、百度、搜狗实站上传与回执，Windows Chrome 安装/权限/OS 文件选择器、Native Host 安装/通信/回滚仍 NOT_RUN/OPEN。离线 CI 不是实机证据。
- **交付边界**：PR #107 源码已合入；本轮未生成 TEST-ONLY 包，未生成 Windows host candidate，未发布正式版本。

---

## 2026-12-29｜HOST-R2-18-DURABLE-DOCUMENT-TRACE-RETRY（整改中）

- **当前基线**：PR #105 已于 2026-12-28 正常合并，merge commit `f981ed9b39cbf86af76b55ad4d99c7d6675c18a0`；该 PR 仅修复手动 Windows host candidate 的 exact-source 准入工作流，不修改 runtime。PR #103 的 HOST-R2-18 修复仍是当前唯一已合并的 Document trace 功能基线。
- **新增根因**：`recordBugTraceBatch()` 原实现 catch Chrome Storage 写入错误后只 `console.warn` 并返回 fulfilled Promise；调用方 await 不能识别持久化失败。`traceCollectorDocument()` 又在写入前设置 `lastDocumentId/documentRef`，导致失败后同一 Document 的后续探测被当作重复并跳过。PR #103 的 await 修复因此仍存在“已等待但写入失败被吞掉”的闭环缺口。
- **本批源码修改**：新增可选 `{throwOnError:true}` 写入模式，默认仍保持旧调用者 best-effort、不改变原有调用契约；Document identity 事件专用该模式。按 owner 串行化 Document trace；仅在 storage 写入成功且 tab 仍归属同一 owner 后更新 `lastDocumentId/documentRef`。写入失败不提交内存身份，允许同一 Document 重试；不改变 task/attempt/tab/group 隔离，不重新绑定、不恢复采集。
- **新增回归**：在既有 `tests/main-v4-bing-google-context-recovery.cjs` 增加真实 `recordBugTraceBatch` 源码抽取的 Storage get/set 失败注入；覆盖 legacy best-effort、显式 rejection、队列失败后恢复、Document 写失败后同 Document 重试、成功后重复去重、并发重复探测串行化。同步更新 `tests/ad-original-collector-runtime.cjs` 的精确祖先差分白名单，只允许本批记录写入失败策略与 Document trace 的精确差异，所有其它公共块字节仍要求回归祖先。现有延迟写、owner 替换、group 变更和隐私脱敏回归保留。
- **状态**：源码、测试与 Guard 已在分支 `fix/host-r2-18-trace-write-failure-20261229` 修改。PR #107 首次创建时 Main V4 因分支未在 allowlist 中未触发（NOT_RUN）；现已把该分支加入 push/PR 两种分支准入条件，`.github/workflows/main-v4-initial-admission.yml` Blob `625a73ae5472665286c400ccec69b86b274699f0`，并将同步更新 Guard pin；首次精确 HEAD `db18d0e3` 的 Workflow Syntax 6/6 PASS；Main V4 CJS 392/394，失败两项已定位并修复：`ad-original-collector-runtime.cjs` 的祖先源码精确差分未授权本次新增写入失败策略，现补齐仅允许本次精确源码差分的反向归一化；`main-v4-bing-google-context-recovery.cjs` 的 storage fixture 只注入一次 set 失败，第二次调用不再失败，现扩展为两次 get 失败（legacy best-effort + opt-in reject）、一次 set 失败及队列恢复。首轮 CJS Artifact `18130445809`，SHA-256 `0d427a6e898607faf17bb74162990e32e645d1122b7a5e775c9aa6c33b47276a`；此结果记 REGRESSION_FAIL，不沿用为通过。第二次精确 HEAD `6b48de8a` 的 CJS 394/394 PASS（Artifact `18131185163`，SHA-256 `12cfc75e1d64be8b4411749aee8bc95d4ea4d740aec497a0b93b20f81aba3353`），Workflow Syntax 6/6 PASS；Main V4 Guard 与 Download Evidence Guard self-test 失败的共同根因为 supplemental active-ledger SHA pin 多写一位（41 hex），连带使 M149 adversarial test 中的 Guard `python -O` 自检断言失败，并非 Yandex 生产回归。已修正为 GitHub 实际 Blob SHA `e3513c505fce441ba2d979297e8d57c38233e347`（40 hex），修正提交 `0455aa491462b1b49bc8b39aed0b749a21b273c5`；该 HEAD 尚待重新运行 Guard/完整工作流。真实 Windows Chrome HOST-R2-18 仍为 REGRESSION_FAIL，Google 六地区上传仍 PARTIAL；本轮不会用离线测试改判实机状态。
- **交付边界**：尚未生成候选包或 TEST-ONLY 包；PR #105 的 candidate workflow 合入仅解除构建准入阻塞，不代表候选已生成或实机已验收。
- **候选工作流跟进**：发现 PR #105 虽解除 PR #103 候选准入阻塞，但候选内容仍锁定 PR #103，无法验证本批 PR #107 的 Storage 失败重试修复。现已将 `.github/workflows/windows-host-validation-candidate.yml`、`tests/windows-host-validation-candidate-contract.cjs`、`docs/YANDEX-TR-WINDOWS-CHROME-REPLAY.md` 同步改为校验合并后的 PR #107 精确 source HEAD；仍仅 `workflow_dispatch`，无 push/PR 自动构建，无 release/write 权限，产物保留 1 天且明确 non-distributable。候选工作流 Blob `cb5b1296b7f812a2bafefef6753d08972153e5da`、契约测试 Blob `aeba68c326d3fe3b08d4a88feb8cd8fb6ca290aa`、实机回放文档 Blob `6d54df01f22562a4ce0a68e3e05f09ba22ff3cf7` 已更新 Guard 精确 pins。此三文件改动使此前 `9d48ffd1` 的 CI 回执不能作为最终 PR HEAD 回执；新 HEAD 必须完整重跑。
- **Skill/开工预检**：按仓库 `AGENTS.md`（Blob `70484859f8b3951aad2ed89e19c739aa66cd9f0c`）核对通用 Software Development Audit Skill V1.13.2（main commit `3fabb95023430edaa2803cde402f1ed9df1ea0b3`；SKILL.md Blob `d9f556461b5190cd32f0e240b9be95d1c68614c9`），读取 L 节、K2.1 与低效清单。ANTI-START-21/23/25/27/28/29 命中并采用精确基线/增量证据、最小 opt-in 修复、隐私脱敏、旧调用兼容和 owner 状态机；ANTI-START-22 不触发（未重构公共加载/采集/代理机制）；ANTI-START-26 命中，candidate workflow 仅手动派发且当前连接无 dispatch 工具，不虚构可点击入口。ANTI-FAIL-21/22/23/24 命中并加入独立 Storage 故障注入、失败不提交内存身份、owner 换代复核、关联事件/脱敏断言；ANTI-FAIL-25 本次未引入新资源类型/无界队列，维持既有上限。ANTI-DELIVERY-17–20 本轮不打包、不安装、不升级，均 NOT_TRIGGERED。NEW_ANTI_PATTERN=NONE；复用既有反模式，不另建重复规则。
- **精确变更身份**：`background.js` Blob `ed26328859f3861bbdab32ad14812858952fcebd`；`tests/main-v4-bing-google-context-recovery.cjs` Blob `8f289b386e82d3b20d523e1dc2cbd74786628bbc`；`tests/ad-original-collector-runtime.cjs` Blob `9aaaaec7fd1f62933c89c7c538a84ed014f50556`；本段活动台账 Blob 更新后由 Guard 单次精确 pin，不在台账反向记录 Guard Blob，避免循环引用。生产版本/Manifest 未改变。

---

## 2026-12-28｜HOST-CANDIDATE-PR103-EXACT-HEAD-GATE

- **基线与既有成果**：当前 main `68ebe0599a382f3f3d613188304d494e515b8892`；PR #103 已合并，source HEAD `d443d927ed4b3cf1d649d447989591db7d26cbca`，merge commit `bfae4ac084909767544b30e0fda06ccf6a1f321e`。source tree 与 merge tree 均为 `c1733338e09d5a34ceb9ff42c6a0d4eda2d2f646`；merge 后 main 仅有 docs/ledger 与 Guard metadata 差异，未改 runtime。PR #103 精确 source 的四项 check-runs 均成功：initial-v4-admission、download-evidence-regression、Seven-page V4 UI/offline DOM、actionlint。
- **发现的交付阻塞**：`.github/workflows/windows-host-validation-candidate.yml` 仍要求 PR #102 OPEN 且 source SHA 为其当前 head；PR #102 已合并关闭，因而即使 PR #103 的 HOST-R2-18 修复已通过完整自动化，也无法按原候选流程生成 Windows Chrome 实机验证包。不是生产代码问题，而是候选构建准入条件过期。
- **最小流程修复**：候选工作流改为校验已合并 PR #103 的精确 source HEAD；核对 source/merge tree 一致、merge commit 已进入 main、merge 后 runtime 文件无变化；以精确 source SHA 的四项 check-runs 成功为准；移除不稳定的 Actions jobs-list 查询。候选仍为 runtime-only、non-distributable、non-release、1-day artifact，host acceptance 固定 NOT_RUN。
- **回归范围**：更新 Windows candidate contract test、实机执行单和 Main V4 分支白名单；同步 Guard current Blob pins 与活动台账。没有修改 Manifest、生产 runtime、上传/采集行为或 HOST-R2-18 事件语义。 Main V4 现显式执行 `node tests/windows-host-validation-candidate-contract.cjs`，并在 Guard 的该 workflow test dependency 中锁定同一 Blob；不再只依赖 CJS differential 的自动发现。 Guard 首轮发现候选 workflow 的 supplemental tuple 误用了 Main V4 workflow Blob；现恢复为候选 workflow 自身精确 Blob `86e64181166af3d108e34755bc8930cadf05f291`，Main V4 workflow pin 独立保持其自身 Blob。
- **状态**：源码/测试编辑待 PR CI；候选 workflow 仍仅手动 `workflow_dispatch`。当前连接无 workflow dispatch 写操作；本流程合入且 CI 通过后，仍需用户在 GitHub Actions 手动启动，下载 ephemeral candidate 并在 Windows Chrome 实测。HOST-R2-18 仍 REGRESSION_FAIL，Google 六地区实站上传仍 PARTIAL；候选包生成不升级实机验收状态。

---

## 2026-12-28｜PR103-MERGED-INTO-MAIN（最新集成状态）

- **合并结果**：PR #103 已正常 Merge 并关闭；GitHub merge commit `bfae4ac084909767544b30e0fda06ccf6a1f321e`，base main 为 `c745f223f2675821b3a59f8ad7a0ccec3926527d`，PR source HEAD 为 `d443d927ed4b3cf1d649d447989591db7d26cbca`。采用 merge commit，未 squash/rebase/force/reset。PR source HEAD 到 merge commit 比较为 ahead=1 / behind=0，新增仅为 merge commit，未发生内容漂移。
- **合并前最终精确 HEAD 自动化回执**（PR source HEAD `d443d927ed4b3cf1d649d447989591db7d26cbca`；CJS/工作流 checkout merge SHA `b84a4482adf8f935cab9c9e0c3be1bae966e6b51`）：
  - Workflow Syntax Run `52322264931` — SUCCESS，actionlint 6/6。
  - Main V4 Run `52322340083` — SUCCESS，37/37 steps；CJS differential 394/394 PASS、0 FAIL、0 missing；retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167，所有 failure 分类为0。
  - Download Evidence Run `52322339964` — 两个 Job 均 SUCCESS：download-evidence-regression 24/24；Seven-page V4 UI/offline DOM 22/22。
  - Artifacts：CJS `18059659530`（`sha256:6858e7d281e525944153fd7e7e90bb07960e1f9d6f022988c781d66203548e65`）；Main V4 `18059699717`（`sha256:21559d9854dfac0bec5610f81ae6affc653cbfb9ffe66062d71f2f1097717baa`）；Download/UI `18061393306`（`sha256:c799319eafcb818281119308951690a5c5db08612d7c17dae66e24376bdfcd93`）。
- **合并后源码复核**：main 的 `background.js` Blob 与已验收源码一致（`2d7540fe5055aff619d4c5d5c295862b9be855e1`）；活动台账与 Guard 的精确 Blob pin 一致；Manifest 仍为 `4.0.0.28`。本节之后如仅追加台账/Guard 归档提交，不代表生产源码变化，也不把 PR 工作流回执冒充为后续 metadata-only HEAD 的独立运行。
- **实机门禁不变**：HOST-R2-18 仍 REGRESSION_FAIL，直到真实 Google Lens 同 task/attempt/tab/group 的 replacement Document BugChain 取得并持久化读回；HOST-R2-17 Google 六地区真实 Windows Chrome 上传仍 PARTIAL。Yandex KZ/TR、Bing、Pinterest、百度、搜狗实站上传与结果回传，Windows Chrome 安装/权限/OS 文件选择器、Native Host 安装运行与回滚仍 NOT_RUN/OPEN。离线 CJS/Chromium 不替代实机验收。
- **交付边界**：PR #103 完成源码集成；未生成 TEST-ONLY 包，未发布正式版本。后续以合并后的 main 为唯一源码基准继续真实 Google 六地区上传与 HOST-R2-18 实机 BugChain 核验。

---

## 2026-12-28｜PR103-HOST-R2-18-ASYNC-DOCUMENT-TRACE（最新活动批次）

- **基线与 PR**：基线 main HEAD `c745f223f2675821b3a59f8ad7a0ccec3926527d`；新分支 `fix/host-r2-18-document-trace-20261228`；PR #103（`https://github.com/hc1239154642-tech/-/pull/103`）目标 main，当前 Ready for review / OPEN；本次生产/测试代码验收基准 HEAD `30e6e9a01618ecb59b1fa3f27c8d7629c5c7e9e7`；本节台账/Guard 归档提交后，最终 PR HEAD 以 GitHub PR 实际回读为准。未 reset、force、squash 或覆盖 PR102 历史。
- **根因与生产修复**：HOST-R2-18 的共享 `traceCollectorDocument()` 原先通过 `void recordBugTraceBatch(...)` fire-and-forget 写入；调用方可能在 BugChain 写入队列完成前结束探针/任务。现 `background.js` Blob `2d7540fe5055aff619d4c5d5c295862b9be855e1` 将其改为 async，并在上传 Document 绑定、结果页绑定和只读 `contextProbe` 三处 await 写入队列。保留 owner/task/attempt/tab/group/document 隔离、URL/Document 严格校验；不自动重绑 replacement Document，不续采，不重复提交文件。
- **测试与 Guard**：`tests/main-v4-bing-google-context-recovery.cjs` Blob `db55625c148b6de5cd3f9c83cc82d3caffc9fd95` 新增延迟写入门控并等待真实 helper；`tests/ad-original-collector-runtime.cjs` Blob `354ebab8a672e802c08a840e6026cd3509d16f0a` 同步精确源码契约；`tests/main-v4-engine-open-publisher-joint.cjs` Blob `3b34a8bd60455e97e81f76e43f3795f3ff3b6d09` 修正 async 函数边界；`tests/main-v4-selected-image-preparer-dimensions.cjs` Blob `0b3fae338c7ab1417eef04bf75da1445556ce753` 等待群组/Document 绑定；`.github/workflows/main-v4-initial-admission.yml` Blob `0a0262f7febedde1b00f5fced4c1e30dfcc65377` 允许本 PR 分支执行既有准入工作流；Guard 已同步 pin 上述源码/测试/workflow 精确 Blob 及活动台账 Blob；不在此处重复记录 Guard Blob，避免与活动台账精确 pin 形成循环引用。
- **失败保留与换轨**：较早 HEAD `4dcb1844b7b215ff87659e91f5f378bd7f5f5276` 首次 CJS 393/394；唯一失败 `main-v4-engine-open-publisher-joint.cjs` 仍寻找同步函数结束边界。未删除断言、未跳过测试；修正边界并把相邻 collector identity 测试改为 await 后，在 HEAD `30e6e9a0` 重新全量执行。
- **HEAD 30e6e9a0 自动化回执**：
  - Workflow Syntax Run `52320738789` — SUCCESS，actionlint 6/6。
  - Main V4 Run `52320757640` — SUCCESS，37/37 steps；CJS differential 394/394 PASS、0 FAIL、0 missing。分类：retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167；new_failure_same_test=0、prior_failure_still_open=0、changed_test_failure=0、new_test_failure=0、missing_test=0。CJS report 的 merge-checkout SHA 为 `c4ec01d260542a16224cd1414a45a32007eb7df1`，PR source HEAD 仍是 `30e6e9a0`，二者不混用；Native Host protocol delegated 为 `optional-native-host-not-built`。
  - Download Evidence Run `52320757555` — 两个 Job 均 SUCCESS：download-evidence-regression 24/24；Seven-page V4 UI/offline DOM 22/22。
  - Artifacts：CJS `18060147418`（ZIP digest `sha256:6e8a97ea2e2645da6e9e5b85f427e58077379388ba59df136aa459221575d3f9`）；Main V4 `18058809442`（`sha256:15f13b87ab007c7a443fb4d088d2a28525880f2b0aaf7043a0af03ed1eadedd2`）；Download/UI `18059604536`（`sha256:9376de290d0b76ebaee79a12678b5d11737546fb0276341c89af53d2d960a516`）。
- **Google 区域与跨品牌边界**：本轮 394 CJS 中 `google-region-policy.cjs` 与引擎目录/区域别名测试通过，覆盖 Google 8 个 Lens 区域 ID 的 host、hl/gl 与入口约束；这是静态/自动化证据，Google 六地区真实 Windows Chrome 上传与结果回传仍 NOT_RUN，HOST-R2-17 继续 PARTIAL。共享 collector trace 修复同时覆盖 Google/Bing 等使用该 helper 的引擎；当前静态源码可见 Bing、Pinterest、Yandex、Sogou 等各有独立 host/region 规则，未发现可据此确认的同类区域别名缺口，但各品牌实站上传/回执仍 NOT_RUN，不能推断全部正常。
- **实机与交付状态**：HOST-R2-18 仍 REGRESSION_FAIL，直到取得真实 Google Lens 同 task/attempt/tab/group 的新 BugChain 并验证持久化回读；Windows Chrome、OS 文件选择器、Native Host 安装/运行/回滚与多品牌真实站点上传仍 NOT_RUN。离线 CJS/Chromium 不升级宿主证据；未生成 TEST-ONLY 包，未发布。因本节更新活动台账与 Guard pin 会改变 HEAD，必须对更新后的最终 HEAD 再跑 Workflow Syntax、Main V4、Download Evidence 三条工作流，成功后才合并 PR #103。

---

## 2026-12-28｜PR102-MERGED-INTO-MAIN（基线集成完成）

- **合并状态**：PR #102 已于 2026-12-28 14:32:17 UTC 正常 Merge；GitHub merge commit `10b407196fc54f2255613705871155727cbd252d`，父提交为原 main `e17d2f08517367de1889e42645505324a54100e6` 与已验收 PR source HEAD `5c2bd069232372b4244c1776fa4c1490c86a8aac`。采用普通 merge commit，未 squash、未 rebase、未 force、未 reset，完整保留 PR 3394 个提交历史；PR 状态 CLOSED / MERGED。
- **合并前精确 HEAD 自动化验收**：`5c2bd069232372b4244c1776fa4c1490c86a8aac`。
  - Workflow Syntax Run `52315187390` — SUCCESS，6/6。
  - Main V4 Run `52315210453` — SUCCESS，37/37；CJS differential 394/394 PASS、0 FAIL、0 missing；retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167；所有失败分类均为0；Guard、Python DOM、Native Chromium 与离线 UI 身份检查通过。
  - Download Evidence Run `52315210483` — SUCCESS；download-evidence Job 24/24；Seven-page V4 UI/offline DOM Job 22/22。
  - Artifact：CJS `18056709270`；Main V4 `18059270952`；Download/UI `18056849314`。
- **基线同步结果**：合并后 main 以 `10b407196fc54f2255613705871155727cbd252d` 为 HEAD；PR 变更已进入 main。此处追加的台账与 Guard Blob pin 属于合并后的证据归档，不改变已合入的生产运行时/测试代码。
- **仍未完成的实机验收**：Google 六地区真实上传仍 PARTIAL；HOST-R2-18 Google Document replacement 的真实同 task/attempt/tab/group BugChain 仍 REGRESSION_FAIL；Yandex KZ/TR、Bing、Pinterest、百度、搜狗实站上传与结果回传、Windows Chrome 安装/权限/OS 文件选择器、Native Host 安装运行与回滚仍 NOT_RUN/OPEN。离线 CJS/Chromium 不得替代这些实机证据。
- **交付状态**：本轮完成源码基线集成；未生成新 TEST-ONLY 包，未发布正式版本。下一阶段以 main 合并后的源码 HEAD 为准继续实机验收，不将合并前的 CI 结果冒充合并后新 HEAD 的独立工作流回执。

---

## 2026-12-28｜PR102-LEDGER-GUARD-FINALIZATION（自动化证据边界）

- **生产/测试代码验收基准**：`2ec1ee953af7f23cad9357d7194b2cf00eb3aa1b`；该 HEAD 的 Workflow Syntax、Main V4、Download Evidence 三工作流均 SUCCESS，CJS 394/394 PASS，Download Evidence 两 Job 24/24 与 22/22 PASS。
- **本次后续提交性质**：在上述已验证代码 HEAD 之后，仅更新 `docs/ACTIVE-ACCEPTANCE-001-012.md` 记录完整证据，并更新 `tools/main_integration_guard.py` 对活动台账的精确 Blob pin；不改生产运行时代码、测试逻辑、Manifest、权限或构建内容。原分支成果与 main 双父合并提交保持不变。
- **最终准入要求**：因为 Guard/台账 Blob 变化会改变最终 Git HEAD，必须对最终 metadata-only HEAD 再执行 Workflow Syntax、Main V4、Download Evidence 三条工作流；本节之前的成功结果只证明代码基准 `2ec1ee9`，不提前继承为最终 HEAD 的通过。未取得最终 HEAD 三工作流回执前不合并、不打包、不发布。
- **实机状态不变**：Google 六地区真实上传 PARTIAL；HOST-R2-18 Google Document replacement 真实 BugChain 仍 REGRESSION_FAIL；其他品牌实站上传、Windows Chrome、OS 文件选择器及 Native Host 仍按各自台账 NOT_RUN/OPEN，不因离线 CI 改判。

---

## 2026-12-28｜PR102-BASELINE-SYNC-AND-REGIONAL-REGRESSION-CLOSEOUT（最新状态）

- **当前精确 PR source HEAD**：`2ec1ee953af7f23cad9357d7194b2cf00eb3aa1b`；PR #102 OPEN / Ready for review / 未合并；Manifest 4.0.0.28。
- **基线同步**：合并提交 `a2a486d65aa9b7a2b92758903cfb0b2ee3300e53` 的两个父提交分别为原 PR HEAD `c45ac719c53a896c03314d26991c89949c6a2f41` 与 main `e17d2f08517367de1889e42645505324a54100e6`。这是非破坏性双父合并提交；PR 分支相对 main ahead=3390、behind=0，未重置、未强推、未删除原分支提交。GitHub 当前报告 mergeable=true。
- **本轮测试夹具修复**：Run `52313841238` 在旧 HEAD `a2a486d65aa9b7a2b92758903cfb0b2ee3300e53` 暴露 `tests/main-v4-visual-upload-recovery.cjs` 对 `isYandexSearchHost()` 的源码结束边界过期（旧测试寻找 `recordEngineDiagnostic`，生产代码中间已加入 `safeInitFailureCode`）。生产 Yandex host policy 未修改；测试边界改为下一真实函数 `safeInitFailureCode`，保留全部断言。测试 Blob `76c39fb7c530a3edffbba407d0250ab7db9a6d8c`；Guard 同步六处精确测试 Blob pin，Guard Blob `184eeb64e11e4789e298f6543c868a79fc778b91`。
- **当前 HEAD 三工作流完整回执**：
  - Workflow Syntax Run `52314084860` — SUCCESS。
  - Main V4 Run `52314121637` — SUCCESS，Job 36/36 steps；完整 CJS differential 394/394 PASS、0 FAIL、0 missing。分类：baseline 192/227、current 394/394、retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167、new_failure_same_test=0、prior_failure_still_open=0、changed_test_failure=0、new_test_failure=0、missing_test=0。Native Host protocol 明确 delegated 为 `optional-native-host-not-built`。
  - Download Evidence Run `52314121581` — 两个 Job 均 SUCCESS：download-evidence 24/24；Seven-page V4 UI/offline DOM 22/22。Yandex KZ homepage manual-picker / Images dual-entry 专项通过；真实 OS picker / Windows Host 不在该专项验收范围内。
- **证据工件**：CJS Artifact `18056494105`；Main V4 Artifact `18057492617`；Download/UI Artifact `18057467689`。七界面证据仍为 offline DOM/Chromium，`visualAcceptance=NOT_RUN`，不冒充人工视觉签收或 Windows 实机验收。
- **未核销的实机门禁**：Google 六地区真实上传仍 PARTIAL；HOST-R2-18 / Google Document replacement 真实同 task/attempt/tab/group BugChain 仍 REGRESSION_FAIL；Yandex KZ/TR、Bing、Pinterest、百度、搜狗的真实网站上传与结果回传未因离线 CI 自动升级；Windows Chrome 安装/权限/OS 文件选择器、Native Host 安装运行与回滚仍 NOT_RUN。I01–I12 与 RAW 状态不因本轮 CI 改判。
- **交付边界**：当前 HEAD 自动化/离线集成通过，但尚未生成新 TEST-ONLY 包；未合并 main、未发布。下一步在活动台账与 Guard 的本次精确 Blob pin 更新后，必须对最终新 HEAD 再跑完整三工作流；只有最终 HEAD 证据一致后才执行 PR #102 到 main 的正常 merge，不做 squash/force/reset。

---

## 2026-12-28｜PR102-HEAD-996F4CAE-区域路由修复后的精确回执

- **PR source HEAD**：`996f4cae0c5852f6cab0015469f265161a7bd6ba`；PR #102 OPEN / DRAFT / 未合并。
- **Workflow Syntax**：Push Run `52310432858` SUCCESS；Actionlint Job 4/4 执行步骤成功。
- **Main V4 / Download Evidence**：该 HEAD 无对应 workflow run。当前工作流定义分别只监听 `pull_request`，没有 `workflow_dispatch`；本次连接器 ref 更新触发了 push 事件，但没有产生 PR synchronize 事件。不得把上一 HEAD 的 CJS/DOM/Chromium 结果继承到本 HEAD。
- **CJS / Guard**：新增的 Yandex KZ www 正反例尚未执行；当前状态 `NOT_RUN`。Workflow Syntax 成功只证明 workflow YAML/actionlint，不证明 JavaScript 测试或 Guard 通过。
- **实机**：Google 六地区、Yandex KZ/TR、Bing、Pinterest、百度、搜狗等真实网站上传与结果回传仍按各自台账状态，不因本次源码修复或 actionlint 通过升级。Windows Chrome / Native Host 仍未验收；不打包、不合并、不发布。

---

## 2026-12-28｜PR102-BATCH-REGIONAL-UPLOAD-ROUTE-CONSISTENCY

- **生产变更提交**：`97c8943739758639d206108e80aa791a547e8012`，基于当时 PR source HEAD `762f5799225cff70d14571ceb1d1714f5de3dfb4`；PR #102 仍 OPEN / DRAFT / 未合并。
- **实际源码缺口**：Yandex KZ 的 `allowedRegionalEntry()` 只接受 `yandex.kz`，但现行结果路由、上传 host 映射、manifest 权限和 direct-upload probe 已接受 `www.yandex.kz`。因此页面重定向到 www KZ 后，会在 Document 绑定/文件交接前被拒绝为 `UPLOAD_TARGET_HOST_MISMATCH`。这是源码路径不一致的已确认缺陷，不是实站故障复现。
- **生产修复**：KZ landing 与 CBIR result admission 同时接受 `yandex.kz` / `www.yandex.kz`；保留 HTTPS、无凭据/端口/fragment、严格路径、唯一 `rpt` / `img_url` 和精确参数约束；其他 Yandex 市场仍拒绝。没有放宽文件控件身份、Document/Task/Attempt 绑定，也没有新增自动重传。
- **新增回归**：`tests/yandex-kz-dual-engine-contract.cjs` 对正式 `yandex-kz` 和兼容别名分别覆盖两种 host 的 landing、CBIR route、重复参数拒绝及跨市场拒绝。测试 Blob `7f9da129d3d453cc333f7f68cadffcafa4917dc3`；生产 `background.js` Blob `84940f6e9648f1f0d2dc6cce36a25bd9c3bb0705`；Guard Blob `eb84ba3dc1d9a3dad6d424e2e55e1defa2ff457e`。
- **测试夹具二次核对**：首个测试编辑曾在 `const background` 初始化之前引用该变量；已在后续提交 `8e49aba1c6ce17a1ba2ba0376573dde6c901b855` 改为在专项边界内显式读取生产 `background.js`，避免 TDZ。最终测试 Blob `5c5f8193d7e586437328663865690dd12dbf5d9f`；Guard Blob `d76768566c1e9c30f994a90e863f965c6502d3df`。此为静态源码修正，未执行 CJS。
- **验证状态**：本连接在新 HEAD 未取得 CJS、Guard、Main V4、Download Evidence 或 Workflow Syntax 执行回执；全部记 `NOT_RUN`，不把源码差分或测试已接入写成 PASS。当前 PR/Push workflow runs 查询均为空。
- **实机边界**：Yandex KZ www 重定向实站上传、结果回传及 Windows Chrome 仍 NOT_RUN；Google 六地区真实上传仍 PARTIAL，Google Document 更替仍 REGRESSION_FAIL；其他品牌真实站点上传也未因本修复升级状态。I01–I12 / RAW 不变；不打包、不合并、不发布。

---

## 2026-12-27｜PR102-HEAD-BDEDDFF-精确状态（优先于下方历史记录）

- **当前 PR source HEAD**：bdeddff6d685b1533f848c1cb66bf7dbe796b292；PR #102 OPEN / DRAFT / 未合并；Manifest version 4.0.0.28；source tree 3961ef8e13e691a61d4cd58fcfa1a3942f67ce43。
- **最近一次完整三工作流绿灯**绑定上一 source HEAD 7a6b3e37902c88d660e97de2b979a5dbb10c3d75：Main V4 Run 51972946364 SUCCESS；Download Evidence Run 51972946470 两个 Job SUCCESS；Workflow Syntax Run 51972946390 SUCCESS。该 HEAD 的 CJS 394/394、0 FAIL、0 missing；Python DOM 20/20；Native Chromium 历史存储 22/22；上传文件身份与同元数据变更防护通过。上述结果不继承到本记录的最新 HEAD。
- **本 HEAD 新增生产/构建差分**：background.js Blob 971ede98b7d1303de50f69c1f112e105da5300a2：INIT 错误在无 .code 时只从消息开头提取白名单错误 token，保留 TASK_FAILED、ORIGINAL_TASK_WINDOW_UNAVAILABLE、UPLOAD_TARGET_HOST_MISMATCH；未知自由文本/URL 不进入诊断。diagnostic-bugchain.js Blob 603d84948a8da1b6f0355d257a414bfb2b680543 增加 ORIGINAL_TASK_WINDOW_UNAVAILABLE 的显式脱敏白名单；tests/main-v4-bing-google-context-recovery.cjs Blob 8666a5ecf797929126439227d6b438bb4bfb4f06 增加 TASK_FAILED/原窗口码/隐私脱敏断言。构建端 tools/build_alpha.py Blob c556412d89848ba441bb994f37426a23b625a0ea 拒绝嵌套 ZIP；.github/workflows/browser-test-package.yml Blob a167b0bbc78b8f788360e7053cb2f7459dd59b29 再次断言归档成员无 .zip，保持单层 TEST ZIP 合同。
- **本 HEAD 已执行证据**：production safeInitFailureCode + BugChain normalizeEvent 的隔离 V8 源函数检查 7/7 PASS；background.js、diagnostic-bugchain.js 与新增 CJS 文件语法编译 PASS；Workflow Syntax push Run 51974979809 SUCCESS。Main V4 / Download Evidence 未在本 HEAD 执行：这两条 workflow 只监听 PR synchronize / ready_for_review，当前连接器提交只触发 push-only Workflow Syntax；不能把上一 HEAD 的 CJS/DOM/Chromium 结果冒充本 HEAD 结果。
- **准入状态不变**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO；七界面 visualAcceptance=NOT_RUN。Windows Chrome/Native Host 安装、运行、卸载回滚，Google 六地区/Yandex KZ/TR/Pinterest/Bing 真实上传回执，MV3 Worker 真实崩溃恢复均 NOT_RUN。单层 ZIP 防护已写入构建器和工作流，但本 HEAD 尚未运行正式打包工作流，未生成包；不合并、不发布。

---

## 2026-12-26｜PR102-HEAD-7A3C271-EXACT-HEAD-REGRESSION

- **精确 PR source HEAD**：`7a3c271917f69df89e944e34a76ad0154e0ad0fe`；PR #102 OPEN / Draft；本轮只记录当前 HEAD 的完整自动化证据，不将 merge-checkout SHA 当作 PR source HEAD。
- **三工作流**：Main V4 Run `51950175808` SUCCESS，Job `160620198192` SUCCESS，37/37 steps；Download Evidence Run `51950175762` SUCCESS，download-evidence Job `160620748220` 24/24、seven-page UI/offline DOM Job `160620748505` 22/22；Workflow Syntax Run `51950175763` SUCCESS，actionlint 6/6。
- **CJS differential**：394/394 PASS、0 FAIL、0 missing；retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167，其余失败分类均为0。新增 `ad-original-collector-runtime.cjs`、`main-v4-bing-google-context-recovery.cjs`、`diagnostic-bugchain.cjs` 均 PASS；专项输出确认无群组身份、group读取异常、位置移动与旧owner迟到回调均 fail-closed 且记录有限脱敏诊断；BugChain 保留 binding-only 事件，不误作终态。
- **CJS Artifact**：ID `17912967848`，名称 `jingsou-full-cjs-regression-bd293a4cdf84b9a880b059644a9a91c45ce430cf`；ZIP SHA-256 `a4d44fc2ff6a4739d691330db1bd6b60aaa960b4862554ce7db2400bbbc56c0f`；内层 JSON SHA-256 `3ec0d80887b744c11ef04b3da41d1440c12160bd9b78eb798cee5a5304fc1a9e`。JSON 的 `head=bd293a4cdf84b9a880b059644a9a91c45ce430cf` 是 merge-checkout SHA；`sourceHeadSha=7a3c271917f69df89e944e34a76ad0154e0ad0fe` 才是 PR source HEAD。
- **Main V4 Artifact**：ID `17912857074`；ZIP SHA-256 `cba60e827bdcfe447ad586246b482bfcdbd68da4d53a81bc8df209698814cc3a`。内含 Python DOM `20/20 PASS`、Native Chromium history/persistence `22/22 PASS`；Python DOM 明确 scope 为 offline allowlist，不含 live website/Windows acceptance。
- **Download/UI Artifact**：ID `17912074114`；ZIP SHA-256 `3305116bf2851d87e3acfeb729217cf87f7e9e3fc952fcbff19e5a019fec36a7`。七页面证据均为 offline Chromium/mock extension fixture，`visualAcceptance=NOT_RUN`，不作为人工视觉签收。
- **验收边界**：HOST-R2-18 仍为 `REGRESSION_FAIL`（缺少真实 Google Lens 同 task/attempt/tab/group 的新 BugChain）；HOST-R2-17 仍 PARTIAL。Windows Chrome/Native Host 安装运行、Google/Yandex 实站上传、真实 Worker/浏览器崩溃恢复、跨重启身份恢复均未核销。I01–I12 与历史 RAW 不升级；不打包、不合并、不发布。
- **动态报告**：`docs/ACTIVE-ACCEPTANCE-001-012.md`。本次报告 Blob 更新后必须同步 Guard 精确 pin；报告/Guard 新 HEAD 仍须重新执行三条工作流，不能将本节结果继承为新 HEAD 通过。

## 2026-12-26｜PR102-BATCH-collector-group-diagnostic｜精确源码与回归证据

- **生产源码提交**：`bc9dee33bd41c20649de3dabbc03d4b43b8e960d`（父提交 `e2fc7922b7260bcc98479691616cb64c9aa6e0aa`）。本批只围绕 collector group identity 诊断缺口：`traceCollectorTab` 在 Tab placement 不可读、groupId 无效、Chrome Tab Group 查询失败、二次位置核验不一致或 group-observation event 写入失败时，写入 `COLLECTOR_GROUP_UNAVAILABLE`，附有限错误枚举和当前 owner 的 attempt/tab opaque refs；owner 已换代时不写旧事件。不会猜测 groupRef，不导出 Chrome 原始异常、数字 ID 或 URL，也不阻断正常采集。
- **BugChain 归类**：`COLLECTOR_GROUP_UNAVAILABLE` 与 tab/group/document 绑定事件统一归为 binding-only / non-outcome；保留在时间线和 attempt 观察计数中，不会伪装成搜索失败、成功或最终状态。测试覆盖 group 查询异常、缺失 groupId、Tab 移动、旧 owner 延迟回调，以及隐私与状态归类。
- **精确 HEAD CI**（source HEAD `bc9dee33...`，merge checkout `18777171641f1f9e163537af824810b4d479eae9`）：
  - Main V4 Run `51949307686` — SUCCESS，37/37 steps；CJS `394/394 PASS`，0 failed、0 missing；分类 retained 139、recovered 1、changed 87、new 167。新增测试 `ad-original-collector-runtime.cjs`、`main-v4-bing-google-context-recovery.cjs`、`diagnostic-bugchain.cjs` 均列入 `new_test_pass`。
  - Download Evidence Run `51949307665` — 两个 Job 均 SUCCESS（download evidence 24 steps；seven-page UI/DOM 22 steps）。
  - Workflow Syntax Run `51949307671` — SUCCESS。
  - Python DOM `20/20 PASS`；Native Chromium history/persistence `22/22 PASS`；Native Chromium upload file identity / same-metadata mutation fence PASS。离线 Chromium extraction 与图库交接回归通过。
- **Artifact 身份**：CJS `17913130483`，ZIP SHA-256 `8ab791ec961bb5f66901d1f688ddafa0a77a7e1db451cdbdef052d10b22e3bc4`；Main V4 `17911963520`，ZIP SHA-256 `b2c90120de9e6e07d27dbd5a3204e806ff5c59d64f292a0117d41b8b70e62a32`；Download/UI `17912517020`，ZIP SHA-256 `ea103066e30c321348e992be7046a1eb24687ac5f9f6aefeb3a9431d4d02f5fe`。七页面 metadata 均为 `visualAcceptance=NOT_RUN`。
- **验收边界不变**：HOST-R2-18 仍为 `REGRESSION_FAIL`，因为没有真实 Google Lens 同 task/attempt/tab/group 的新 BugChain；本次只修复诊断缺口并通过自动化反例，不宣称 Google 实站问题已解决。HOST-R2-17 仍 PARTIAL；Yandex KZ/TR 实站、Windows Chrome/Native Host 安装运行、真实 Worker/浏览器崩溃恢复仍 NOT_RUN。I01–I12 不升级。
- **交付状态**：不生成测试包、不合并、不发布。当前报告提交仅更新活动台账和 Guard Blob pin；后续会对该报告 HEAD 重新执行三条工作流。

---

## 2026-12-26｜PR102-HEAD-BC9DEE-GROUP-OBSERVATION-FAILURE-TRACE

- **精确 PR source HEAD**：`bc9dee33bd41c20649de3dabbc03d4b43b8e960d`；分支 `fix/v4-host-feedback-20261207`；PR #102 OPEN / Draft / 未合并。以下 CI 均由此精确 source HEAD 触发。
- **本次缺口与修复**：`traceCollectorTab()` 在绑定 `COLLECTOR_TAB_BOUND` 后，对 tab 初读、placement 缺失、`chrome.tabGroups.get()`、tab 二次核验或 group-observed 事件写入失败，统一 fail-closed 返回 `false`；不推测/缓存 group 身份、不继续文档归属、不阻断搜索。失败时尽力记录 `COLLECTOR_GROUP_UNAVAILABLE`，错误码限定为 `COLLECTOR_TAB_BOUND_EVENT_WRITE_FAILED`、`COLLECTOR_TAB_READ_FAILED`、`COLLECTOR_TAB_PLACEMENT_UNAVAILABLE`、`COLLECTOR_GROUP_READ_FAILED`、`COLLECTOR_TAB_RECHECK_FAILED`、`COLLECTOR_GROUP_PLACEMENT_CHANGED`、`COLLECTOR_GROUP_EVENT_WRITE_FAILED`。记录仍关联原 attemptRef/tabRef，不写 groupRef；不导出原始 Chrome 异常、数字 tab/group/window ID、URL 或 Document ID。若诊断写入本身失败，只吞掉诊断错误，采集路径仍返回 false。
- **报告归类**：BugChain 将 `COLLECTOR_GROUP_UNAVAILABLE` 纳入 binding-only / non-outcome 阶段，故它会出现在 timeline/observedContexts，不会被误判为搜索终态失败；错误码通过有限白名单映射，原始错误字符串不进入报告。
- **专项回归**：`tests/main-v4-bing-google-context-recovery.cjs` 覆盖 tab 两次读取间 group 移动、无 group placement、Chrome group read 抛错、错误文本隐私过滤、attempt/tab 关联及无 groupRef；`tests/diagnostic-bugchain.cjs` 覆盖报告时间线可见、observedEvents 增加、linkedPhaseEvents=0、finalStatus 不变、无 groupRef。新用例均为真实生产源码提取/VM mock Chrome API 的 Node CJS 回归，不是 Windows/实机 API 证据。
- **Main V4 Run**：`51949307686` SUCCESS；Job `160617400808` SUCCESS。完整 CJS differential `394/394 PASS`、0 FAIL、0 missing；分类 retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167，其余失败分类均为0。新覆盖的 `ad-original-collector-runtime.cjs`、`diagnostic-bugchain.cjs`、`main-v4-bing-google-context-recovery.cjs` 均在 new_test_pass 且 code=0。原17项 Python DOM、Native Chromium 上传文件身份/同元数据变更防护、Native history/persistence、webpage extraction、gallery/IndexedDB 与 offline Chromium 集成步骤均 SUCCESS。
- **Download Evidence Run**：`51949307665` SUCCESS；`download-evidence-regression` Job `160617400851` SUCCESS，七页面 UI/offline DOM Job `160617400585` SUCCESS。
- **Workflow Syntax Run**：`51949307671` SUCCESS；actionlint Job `160617400415` SUCCESS，6/6。
- **CJS 制品**：Artifact ID `17913130483`，名称 `jingsou-full-cjs-regression-18777171641f1f9e163537af824810b4d479eae9`；ZIP SHA-256 `8ab791ec961bb5f66901d1f688ddafa0a77a7e1db451cdbdef052d10b22e3bc4`；内层 JSON SHA-256 `38451aae58f395de084f3601e10ce73624b8fbb75e60f31b6d9c97ad2ed96afe`。JSON `head=18777171641f1f9e163537af824810b4d479eae9` 是 PR merge-checkout SHA；PR source HEAD 是 `bc9dee33bd41c20649de3dabbc03d4b43b8e960d`，不可混淆。
- **其他制品**：Main V4 Artifact ID `17911963520`；Download/UI Artifact ID `17912517020`。其步骤证据属于当前 source HEAD 的 CI。
- **边界**：上述是 Node CJS + mock Chrome API、CI Chromium/DOM 与静态/离线集成证据；不是 Windows Chrome 实机 `chrome.tabs`/`chrome.tabGroups` API 故障验证，也不是 Google/Yandex 实站上传回执。跨 Worker/浏览器重启的身份恢复、Windows Native Host/安装回滚与实站验收仍未核销；I01–I12、历史 RAW 不升级；不打包、不合并、不发布。
- **动态报告**：`docs/ACTIVE-ACCEPTANCE-001-012.md`。Guard 需 pin 本次报告更新后的精确 Git Blob；该报告/Guard 更新后的新 HEAD 仍须重新跑三条工作流，不能将本节结果直接继承为新 HEAD 的全绿。

## 2026-12-26｜PR102-HEAD-B183425-FULL-AUTOMATED-RETEST

- **精确 PR source HEAD**：`b183425571ab9cca039f2a7f51f7b4c7f9ca5561`；分支 `fix/v4-host-feedback-20261207`；PR #102 OPEN / Draft / 未合并。此记录针对当前 PR HEAD，不继承前序 HEAD 的绿灯。
- **三条精确 HEAD 工作流**：Main V4 Run `51945930473` SUCCESS；Download Evidence Run `51945930404` SUCCESS（两个 Job 均 SUCCESS）；Workflow Syntax Run `51945930390` SUCCESS。
- **Main V4**：`initial-v4-admission` Job `160606780568` SUCCESS；完整 CJS differential `394/394 PASS`、0 FAIL、0 missing。分类 retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167；所有失败分类均为空。原始 17 项 Python DOM 检查步骤 SUCCESS；Native Chromium 上传文件身份与同元数据变更防护 SUCCESS；Native history/persistence、网页提取、图库、设置页统一引擎管理器及离线 Chromium 集成步骤 SUCCESS。
- **Download Evidence**：download-evidence Job `160606780403` SUCCESS，24 个步骤（含前后置步骤）均成功；七页面 V4 UI/offline DOM Job `160606780217` SUCCESS，22 个步骤（含前后置步骤）均成功。七页面证据仍属于离线 Chromium/DOM，不是人工视觉签收。
- **CJS 制品身份**：Artifact ID `17911268012`，名称 `jingsou-full-cjs-regression-5d4337d5c9612b315a31f291ef72ccc3c7c739c9`，Artifact ZIP SHA-256 `ff11da93c60035d3e67c7603334d7efb5328d25579a5bd6746ef7dad81808884`；解包 JSON SHA-256 `ea98413161652aec90a64520c2cdd3bcd25c941eabe812cf107e63f9bb599f8b`。JSON 内 `head=5d4337d5c9612b315a31f291ef72ccc3c7c739c9` 是 PR merge-checkout SHA；Actions run 的 PR source HEAD 是 `b183425571ab9cca039f2a7f51f7b4c7f9ca5561`，二者不可混淆。
- **其他证据制品**：Main V4 Artifact ID `17911172130`，名称 `main-v4-admission-evidence-5d4337d5c9612b315a31f291ef72ccc3c7c739c9`，ZIP SHA-256 `e4497ccfda112e15476b6eff69b5f7766e358a986ff2a5958f02f43fa0e53f41`；Download/UI Artifact ID `17911233315`，名称 `jingsou-v4-ui-dom-evidence-5d4337d5c9612b315a31f291ef72ccc3c7c739c9`，ZIP SHA-256 `e8e4d42f6be1938b4a5aebb09112ed7679e3601209a6ec4bfb074bee4ff54005`。
- **边界**：CI、Node CJS、离线 Chromium/DOM 与模拟扩展 API 证据不代表 Windows Chrome/Native Host 实机验收或 Google/Yandex 实站上传。Windows 安装/运行/回滚、原生文件选择器、Google 六地区真实上传与 Document 更替、Yandex KZ/TR 实站上传、MV3 Worker 真实崩溃恢复仍未核销。I01–I12 与历史 RAW 不升级；不打包、不合并、不发布。
- **动态报告**：`docs/ACTIVE-ACCEPTANCE-001-012.md`。Guard 必须同步 pin 本次更新后的精确 Git Blob；报告与 Guard 更新后的新 HEAD 仍须重新跑三条工作流，不能将本节记录当作新 HEAD 的复测结果。

## 2026-12-26｜PR102-DOCUMENT-REPLACEMENT-TRACE-WIRING

- **源码基线**：PR #102 / `fix/v4-host-feedback-20261207` / `43d8e003fe6938f1751bd3a1677c918afc38f955`；Manifest 4.0.0.28。Software Development Audit Skill V1.13.0，权威 Skill commit `8a6c02710ae949cced791cace92f835462da2d42`。
- **开工预检**：ANTI-START-01/02/06/07/11/13/15/17/22；ANTI-START-23 NOT_TRIGGERED（本次为已定位根因的窄范围诊断接线，不改公共架构/协议）；ANTI-FAIL-06/09/13/14。NEW_ANTI_PATTERN=NONE。采用现有唯一活动台账与 BugChain，不新建验收队列。
- **根因**：`createSearchPageAPI.contextProbe()` 已能读取当前主 Document 并返回 `DOCUMENT_REPLACED`，但此前只返回阶段枚举，没有调用现有 `traceCollectorDocument()`。因此替换 Document 被识别，却没有生成新的 opaque `documentRef`，BugChain 可能只留下旧 Document 的身份记录。
- **源码修复**：探针先捕获当前 tab owner；确认 URL/页面就绪后读取真实当前 Document。只有当前 owner 对象仍与探针开始时相同，才调用现有 `traceCollectorDocument(tabId, documentId)` 记录新 Document 的 opaque ref；身份已换代时拒绝写入。始终返回 `DOCUMENT_REPLACED`，不自动重绑、不继续采集、不更改结果集。
- **专项回归**：扩展 `main-v4-bing-google-context-recovery.cjs`，验证 replacement Document 被记录、稳定 Document 不产生新事件、探针期间 owner 换代时不把旧结果写入新 attempt；既有 URL/pending/loading/tab removed/unreadable/provider 隔离断言保留。
- **首轮 CJS 失败证据**：PR source HEAD `11c325851db39f2db2ade64e6afc09d1c15b077d`，merge-checkout `dbdbbd7457ace4925deade8293f5c093ddcf5bfd`；394 项中 393 PASS / 1 FAIL / 0 missing。唯一失败 `main-v4-bing-google-context-recovery.cjs`，为本轮测试夹具在 `new Function` 函数体分隔处多写一层反斜杠，生成非法字面量 `\\nreturn`；不是生产运行时断言失败。CJS Artifact `17911420695`，ZIP SHA-256 `a58588f5ddfc2b7806bcd5acdecd35fd84af5a7da5f677df3133201068c45808`，JSON SHA-256 `63abb444bb42d2ccaa6d09eeecf22a0d5708b1655bdc886a34897d8531190929`；new_test_failure=1，其余新增/变更/历史失败分类均为 0。
- **测试修正**：仅将夹具中的函数体换行转义恢复为与祖先版本一致的单层转义；保留 replacement Document、stable Document 与 stale-owner 三项新断言，不修改生产源码。
- **第二轮精确 HEAD 自动化结果**：PR source HEAD `24ea7ff0fb40f9ddc0e79bdc1ce18bccae5984fd`，CJS merge-checkout `a0832051ef32ebac8ec37ae171a36757c488104b`。Main V4 Run `51945335234`：37/37 steps SUCCESS；CJS 394/394 PASS、0 FAIL、0 missing（139 retained PASS / 1 historical recovery / 87 changed PASS / 167 new PASS）；Python DOM 20/20；Native history/persistence 22/22；Native Chromium 上传文件身份与同元数据变更防护步骤 SUCCESS。Download Evidence Run `51945335236`：download-evidence 24/24、七页面离线 UI/DOM 22/22，两个 Job SUCCESS。Workflow Syntax Run `51945335363` SUCCESS。
- **制品与校验**：CJS Artifact `17911445796`，ZIP SHA-256 `afbfdc9f899aecb75f636d387bb529e8adf9ca680e445d15bc54a4eadcebf41d`，JSON SHA-256 `fbdd933b26d9712abc3e6878a0479230dffc29a98b0bd34958e44328a85b45cb`；Main V4 Artifact `17911247330`，ZIP SHA-256 `8756a4a9a2b6ac357ffdd4566ae7604a7d62fd7e859e357b19745b5df6885251`；Download/UI Artifact `17910932055`，ZIP SHA-256 `195128043f74af13f6af72361c06e29c0532897075c97ff95ec1e76302476150`。三份 ZIP CRC 均 PASS。UI-01..UI-07 均标记 `visualAcceptance=NOT_RUN`，仅为离线 Chromium/DOM 截图；未做人工视觉签收。
- **验收边界**：以上全部是 CI、Node CJS、离线 Chromium/DOM 和模拟扩展 API 证据，不是 Windows Chrome/Native Host 或真实 Google/Yandex 上传。HOST-R2-18 仍需真实 Google 同 task/attempt/tab/group BugChain；HOST-R2-17 六地区实站上传仍 PARTIAL；Yandex KZ/TR 实站、Windows Chrome 安装/运行/回滚、真实 Worker 崩溃恢复仍 OPEN/NOT_RUN。I01-I12 / 27 RAW 不升级，不打包、不合并、不发布。
- **当前状态**：SOURCE_PATCHED / TEST_FIX_PATCHED / GUARD_PIN_UPDATED / CJS_394_394_PASS / MAIN_V4_37_37_PASS / PYTHON_DOM_20_20_PASS / NATIVE_HISTORY_22_22_PASS / DOWNLOAD_24_24_PASS / UI_DOM_22_22_PASS / WORKFLOW_SYNTAX_PASS / HOST_R2_18_REGRESSION_FAIL / REAL_SITE_NOT_RUN。

## 2026-12-26｜PR102-LATEST-HEAD-888FF5-FULL-REGRESSION

- **PR 精确 HEAD**：`888ff5e489c2a8a94e6f8e3c098adc799a568d78`；分支 `fix/v4-host-feedback-20261207`；PR #102 OPEN / Draft，未合并。
- **三条工作流均由该精确 PR HEAD 触发并成功**：
  - Main V4 Run `51940170633`：Job `initial-v4-admission`，37/37 steps SUCCESS。CJS JSON 实测 `394/394 PASS`、0 FAIL、0 missing；分类 139 retained PASS、1 recovered historical test、87 changed PASS、167 new PASS。Python DOM `20/20`；Native Chromium history/persistence `22/22`；原生 Chromium 上传文件身份与同元数据变更防护步骤 SUCCESS。
  - Download Evidence Run `51940170653`：两个 Job SUCCESS；`download-evidence-regression` 24/24 steps，七页面离线 UI/DOM 22/22 steps。
  - Workflow Syntax Run `51940170615`：actionlint Job SUCCESS。
- **本轮最新报告与制品（均未过期）**：
  - CJS JSON：`jingsou-original-regression.json`；JSON SHA-256 `56d66c29c613667ad0b192ea8ec524cd33b7482e66c6ffa82620bb6871bf80fd`；ZIP SHA-256 `2fa0b3f1424d0c6233c771df3377ba2a53e72675598acd9fe1fdf817c6324aea`；Artifact ID `17908444036`，名称 `jingsou-full-cjs-regression-eeb3f4ff2371cd1dbe72b52b85422be996190a34`。
  - Main V4 证据包：Artifact ID `17908699797`，名称 `main-v4-admission-evidence-eeb3f4ff2371cd1dbe72b52b85422be996190a34`。
  - Download Evidence / 七页面证据包：Artifact ID `17909138121`，名称 `jingsou-v4-ui-dom-evidence-eeb3f4ff2371cd1dbe72b52b85422be996190a34`。
  - 上述制品内 CJS JSON 的 merge-checkout SHA 为 `eeb3f4ff2371cd1dbe72b52b85422be996190a34`；GitHub Actions run 的 PR source HEAD 均为 `888ff5e489c2a8a94e6f8e3c098adc799a568d78`，不可混淆。
- **动态报告路径**：`docs/ACTIVE-ACCEPTANCE-001-012.md`（本节为 2026-12-26 最新 HEAD 复测记录）。Guard 必须 pin 本文件更新后的精确 Blob。
- **边界**：这些是 CI、Node CJS、离线 Chromium/DOM、模拟扩展 API 证据，不是 Windows Chrome/Native Host 或真实 Yandex/Google provider 上传证据。Yandex KZ/TR 实站上传、Google 六地区真实上传及 Document 更替、Windows Chrome 安装/运行/回滚、MV3 Worker 真实崩溃恢复仍未核销；不据此升级 I01-I12 / 历史 RAW，不打包、不合并、不发布。

## 2026-12-26｜PR102-COLLECTOR-IDENTITY-FINAL-AUTOMATED-RETEST

- **精确 PR 源码 HEAD**：`792562ab15537a523b74553f26eda67e6696684b`；PR #102 保持 OPEN / Draft，分支 `fix/v4-host-feedback-20261207`。
- **三条工作流全部在该 HEAD 成功**：
  - Main V4 Run `51939476744`：37/37 steps SUCCESS。完整 CJS 394/394 PASS、0 FAIL、0 missing；差异分类 139 retained PASS、1 historical recovery、87 changed PASS、167 new PASS。Python DOM 20/20；Native Chromium history/persistence 22/22；离线 Chromium 上传文件身份与同元数据变更防护通过；其余 Gallery、Yandex selector、Resource Hub、设置页统一引擎管理器、学习/标注/多面板与 Chromium 集成步骤均通过。
  - Download Evidence Run `51939476765`：两个 Job 均 SUCCESS；下载证据/恢复/来源链步骤 24/24，七页面离线 UI/DOM 22/22。
  - Workflow Syntax Run `51939476801`：SUCCESS。
- **报告与制品**：
  - CJS JSON：`jingsou-original-regression.json`，报告 SHA-256 `c8d29c0f42a21debf5ccad2e39103571ba1dd4af29b0cdf93090512d3cad91ed`；Artifact `jingsou-full-cjs-regression-8c59252f8979e16f86ee08ff70cfa4b85c3b5813`（ID `17908892002`）。
  - Main V4 证据包：Artifact `main-v4-admission-evidence-8c59252f8979e16f86ee08ff70cfa4b85c3b5813`（ID `17909475485`）；内含 CJS JSON、Python DOM JSON、Native history log、七页面桌面/窄屏离线截图与身份 JSON。
  - Download Evidence：Artifact `jingsou-v4-ui-dom-evidence-8c59252f8979e16f86ee08ff70cfa4b85c3b5813`（ID `17909450349`）。
  - 三条报告均以 PR 源码 HEAD `792562ab15537a523b74553f26eda67e6696684b` 为输入；workflow 中 CJS merge-checkout SHA `8c59252f8979e16f86ee08ff70cfa4b85c3b5813`。
- **边界**：以上为自动化、模拟 Chrome API、离线 Chromium/DOM 证据；七页面 visualAcceptance 仍 NOT_RUN。Yandex KZ/TR 实站上传、Google 六地区实站上传与 Document 更替、Windows Chrome/Native Host 安装运行回滚、MV3 Worker 真实故障注入仍未核销。I01-I12 / 历史 RAW 不因 CI 通过升级；不打包、不合并、不发布。
- **动态报告路径**：`docs/ACTIVE-ACCEPTANCE-001-012.md`（本节为本轮最终自动化回归记录）；报告制品保存在上述 GitHub Actions artifacts。

## 2026-12-26｜COLLECTOR-GROUPREF-EVENT-SCOPE-ASSERTION

- **交叉检查**：将诊断存储的 newest-first 顺序断言修正后，再检查 groupRef 断言的索引范围，避免把唯一不应有 groupRef 的 `COLLECTOR_TAB_BOUND` 事件纳入验证。
- **最终测试契约**：按事件 stage 排除 `COLLECTOR_TAB_BOUND`，其余 `COLLECTOR_GROUP_OBSERVED`、`COLLECTOR_CLOSE_REQUESTED`、`COLLECTOR_TAB_REMOVED` 必须全部携带同一有效 groupRef；四条事件共享同一 attemptRef/tabRef。测试 Blob `e9ffccda6dbbc0a88adfa03468c7177ed1b56a95`，提交 `02c5d56f4d2b4009e8848cc182d083b37f16ad65`；Guard 四处 pin 已更新，Guard 提交 `8d53b4255243cbffe121d5d5294f57ce54465d31`。
- **状态**：本次只修正专项测试断言边界；最新 HEAD 的全量 CJS、Guard 和三条工作流仍待重跑，不将上一 HEAD 的 `393/394` 计为通过。

## 2026-12-26｜COLLECTOR-DIAGNOSTIC-RING-ORDER-ASSERTION-CORRECTION

- **首轮完整 CJS**：Main Run `51939092321` 的精确 source HEAD `9258e9f41687227abe8aa3719587bdcb712967e0`，报告 merge-checkout SHA `0f468d46b8428def4b1aa42d30f8f3238a0be9ae`；394 项中 393 PASS / 1 FAIL / 0 missing。唯一失败为 `ad-original-collector-runtime.cjs` 的事件顺序断言：诊断环形存储按最新事件优先 prepend，实际顺序为 REMOVED → CLOSE_REQUESTED → GROUP_OBSERVED → TAB_BOUND；生产写入顺序及身份关联正确，测试误把存储顺序写成时间正序。
- **修正**：只将断言改为真实的 newest-first 持久化顺序，并保留四条事件共享 attemptRef/tabRef、后三条携带 groupRef 的检查。未修改生产代码或放宽身份要求。
- **精确身份**：测试 Blob `d3301511a4cfa70e4008aa263dcd5123813f379a`，提交 `15282ad1aaeb1c02ba037a5e66d44235c387d627`；Guard 四处测试 pin 已同步，Guard 提交 `76264691960acfa4544dbc5df1e019772abcb85e`，Blob `7bc3406adabce310ec11cb49284c9560fa68f6b7`。
- **状态**：此修正尚未在新 HEAD 重跑 CJS/Guard/三条工作流；`393/394` 仅是首轮实测，不是通过。Windows Chrome/Native Host 和实站 Document 更替仍 NOT_RUN。

## 2026-12-26｜COLLECTOR-CONTEXT-TEST-SYNTAX-CORRECTION

- **复测发现**：PR HEAD `f60f273c32940025d0a3f167b6d390037931d3b6` 的 Download Evidence Run `51938776250` 在 `Page extraction, detail relations and cross-session pagination regression` 步骤失败。日志明确为 `tests/main-v4-bing-google-context-recovery.cjs:239` 的 SyntaxError：上一轮源码编辑把换行转义字面量写到了 JavaScript 语句之间。
- **修正**：只修正测试文件的真实换行；保留 `indexOf('\nfunction traceCollectorClose(', documentEnd)` 内的合法字符串转义。未修改生产逻辑、未删减断言。
- **精确身份**：专项测试 Blob `a3c1862a93290944e65b6fef56b3634033517bf8`，提交 `ffdbb97b443c61bcbaf272e0ad1d2bd00faaf9d5`；Guard 四处对应 pin 更新，Guard 提交 `f7d83861e31829537b76f989916cf162348907c7`，Blob `518e26ff40012bce5342ab9b20e7307e9fdd55b2`。
- **状态**：该 HEAD 的 Download Evidence page-extraction Job 已失败，Main CJS 当时仍运行；以上修复后的最新 HEAD 必须重新执行三条工作流，旧结果不继承。Windows Chrome/Native Host 与真实站点上传仍 NOT_RUN。

## 2026-12-26｜COLLECTOR-DIAGNOSTIC-RUNTIME-CHAIN-ASSERTIONS

- **交叉审查补充**：原始 collector runtime 差分测试在新异步契约下仍以 fire-and-forget 调用 `traceCollectorTab()`，并只断言旧的三条事件；这会遗漏新增长的真实 Group 观察事件，也不能证明 close/removal 事件保留 groupRef。
- **测试修正**：测试现在 await `traceCollectorTab()`，要求按顺序得到 `COLLECTOR_TAB_BOUND → COLLECTOR_GROUP_OBSERVED → COLLECTOR_CLOSE_REQUESTED → COLLECTOR_TAB_REMOVED` 四条事件；四条共享同一 attemptRef/tabRef，后三条必须保留 groupRef。测试仍使用 mock Chrome API，不是 Windows 实机证据。
- **精确身份**：`tests/ad-original-collector-runtime.cjs` Blob `4dfc8eac1eaba3870d7f335597848dd9d4afe33a`，提交 `0dcfa88805e83a1c851e0290f96d0eab1fd0d073`；Guard 四处测试 pin 已更新，Guard 提交 `390f73aa7d4caab2de6fbe2bbc97e0d7837df9ee`，Blob `0b698a965852487021e7ab6f4fca8e492c433890`。
- **状态**：上述修正尚待最新 HEAD 的全量 CJS 与 Guard/CI 复测。旧 HEAD 的 `392/394` 不外推；不生成安装包、不合并、不发布。

## 2026-12-26｜COLLECTOR-IDENTITY-TEST-FIXTURE-BOUNDARY-ALIGNMENT

- **复核补充**：对首轮失败的两个新增 CJS 夹具进行第二次精确源码对照。Google/Bing 专项测试现将生产 `collectorTraceContext` 一并提取；原始源码差分测试将 `traceCollectorTab`/`traceCollectorDocument` 与独立 `collectorTraceContext` helper 分开锁定，避免注释边界被重复计入授权块。
- **本地结构复核**：通过当前 PR 源码字符串比对，授权块唯一匹配、独立 helper 唯一匹配；把允许的三项差异还原后，background 诊断区与固定祖先 `86e8c324f33c45f5d2a85c687bc0ccb59c2d1427` 的对应区段逐字节一致。该项是源码边界核对，不冒充 Node CJS 执行。
- **精确提交**：`tests/ad-original-collector-runtime.cjs` 最终 Blob `630a320a5a5c8e8d4735bcec897cb057f5dc83a7`；提交 `1468961b3348250c43bd48b7c26de4e5934b87e5`。Guard 四处对应 pin 已更新；Guard 提交 `810d311456e2bfab44826fd42ece41fac2fb01a2`，Blob `97d50e459b4d31aafb032b078a942e3f1024bef6`。
- **状态**：修正后的 CJS、Guard 和三条工作流均须以新的 PR HEAD 为准；在新 HEAD 的复测完成前，首轮 `392/394` 不得改写为通过。Windows Chrome/Native Host 与 Google 实站 Document 更替仍 NOT_RUN。

## 2026-12-26｜PR102-COLLECTOR-IDENTITY-RETEST-CORRECTIONS

- **首轮精确 HEAD**：`2ec80378ffc14552b5c53930defecabbf97596ed`。Main Run `51937916316` 的 Guard 发现活动台账 supplemental pin 仍指向旧 Blob `78313290029c7979307e2d05a751be82792e2cc3`，实际台账 Blob 为 `fac45bb71b6e279a5154646300c4a704cc19f837`；已将 Guard pin 同步到当时实际 Blob。两次 Guard self-test 均通过，精确 HEAD 检查因该 pin 不一致而 BLOCKED。
- **首轮 CJS**：394 项中 392 PASS / 2 FAIL / 0 missing。两项均为本轮新增回归夹具自身的源码边界/精确文本断言：`main-v4-bing-google-context-recovery.cjs` 未把 `collectorTraceContext` 纳入提取范围；`ad-original-collector-runtime.cjs` 仍锁定旧的 fire-and-forget trace 块。未发现既有保留测试或已变更测试回归失败。
- **夹具修正**：前者现在提取生产 `traceCollectorTab`、`traceCollectorDocument` 与 `collectorTraceContext` 三个真实函数；后者把精确授权块更新为当前异步等待版本，并保留旧祖先还原比较。生产源码未为迁就测试而回退。
- **后续精确提交**：主专项测试 `45dcb786be731c92137c5b47066323498a52307d`；原始源码差分测试 `11606228968d2e7969e8801084ce63842bbe0a7f`；Guard 再次同步测试与台账引用的提交 `9f015a6da0aed3218128804613a559ec48097669`。最新 CJS 与 Guard 复测仍待新 HEAD 工作流确认。
- **边界**：首轮 Main 后续离线 DOM/Chromium 步骤因 CJS gate 失败而被取消，不得记作完成；Workflow Syntax Run `51937916284` 为 SUCCESS。实机 Google Document 更替、Windows Chrome/Native Host 仍 NOT_RUN；不打包、不合并、不发布。

## 2026-12-26｜COLLECTOR-ATTEMPT-TAB-GROUP-DIAGNOSTIC-BINDING-FENCE

- **核查对象**：PR #102 精确基线 `ebbf9e0754eae37f4b918555c03d0234d789cfd1`。发现 `traceCollectorTab()` 以 fire-and-forget 方式异步读取 Chrome Tab Group，而创建标签页的三个调用点未等待该身份绑定；上传/结果页后续可能先写入 Document 诊断事件，导致早期 BugChain 缺少 `groupRef`。
- **生产修复**：`traceCollectorTab()` 改为返回可等待 Promise；先等待 attempt/tab 边界日志入队，再核对两次实际 Tab placement 与真实 Tab Group/window 一致，随后绑定并等待 group 事件入队。三个生产调用点均 await。若标签已移交给新 attempt、Tab/Group 读数不一致或诊断读取失败，则不猜测、不继承旧 groupRef；诊断失败不阻断正常搜索。
- **专项回归**：扩展 `tests/main-v4-bing-google-context-recovery.cjs`，从生产源码提取实际身份绑定函数，覆盖异步延迟期间调用方等待、attempt/tab/group 关联、同 Tab Document 更替生成新 documentRef、旧 attempt 延迟回调不得污染新 attempt、Tab 在两次 placement 读取间换组时 fail-closed。
- **精确源码身份**：生产 `background.js` Blob `262132018c01e32c1fefdeff601e526f06faab24`，生产提交 `cc92e48b33b07ba450e7d3094b437ba60be067ec`；专项测试最终 Blob `b3721e05e8a554f0eb92c9df4ca7ff24db4d8cfa`，测试提交 `228d8339abefb12541a625f79422ba490be2672f`；Guard 最终 Blob `21d278e35e373e7cfa87ede8b8ac843407ba48e6`，Guard 提交 `0a38cd7b4210d08aff3b63889e2f63e1562354dc`。
- **验收边界**：本记录仅证明源码与专项测试已接入、Guard 指纹已同步；尚未在当前执行环境运行 Node CJS/Guard 或最新 HEAD CI，结果必须以最新 PR HEAD 的全量工作流为准。Windows Chrome/Native Host、Google 实站 Document 更替和真实脱敏 BugChain 仍 NOT RUN/OPEN；不提升 I01–I12/RAW 状态，不生成安装包、不合并、不发布。

## 2026-12-26｜PR102-BATCH-138｜精确 HEAD 自动化证据核对与台账/Guard 同步


- **本次验证源码身份**：PR #102 分支 `fix/v4-host-feedback-20261207` 在本次验证时的精确 HEAD 为 `ebbf9e0754eae37f4b918555c03d0234d789cfd1`；PR OPEN / DRAFT / 未合并。该 HEAD 的父提交为 `b5ee0e5a5f65b93226eb1073e4d7804ea6812972`；本次 HEAD 相对父提交仅包含活动台账与 Guard 指纹同步，不含生产运行时代码改动。
- **精确 HEAD 工作流**：Workflow Syntax Run `51885412029` SUCCESS；Download Evidence Run `51885412101` SUCCESS；Main V4 Admission Run `51885412070` SUCCESS。均按当前 PR HEAD 查询，不沿用旧提交绿灯。
- **Main V4**：37/37 steps SUCCESS；原始 17 项 Python DOM 检查所在步骤 SUCCESS；Native Chromium 上传文件身份与同元数据变更防护 SUCCESS；Native Chromium 历史/持久化及网页提取集成步骤 SUCCESS。离线 Chromium 不等于 Windows Chrome/Native Host 实机验收。
- **CJS differential**：Artifact `17887612323`；报告 baseline `86e8c324f33c45f5d2a85c687bc0ccb59c2d1427`；merge-checkout identity `69be1b0bf157ff15379b1a3e73dba7107351b124`；394/394 PASS、0 FAIL、0 missing。分类 retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167；new_failure_same_test=0、prior_failure_still_open=0、changed_test_failure=0、new_test_failure=0、missing_test=0。报告文件 SHA-256 `19204ca894b638ed42132ae398795e78acaa3cedf28b4a5a5943ad68c1916037`；Artifact ZIP CRC PASS。
- **Download Evidence**：Run `51885412101` SUCCESS；download-evidence-regression Job 24/24；Seven-page V4 UI/offline DOM Job 22/22；Artifact `17887062974`。
- **Workflow Syntax**：Run `51885412029` SUCCESS；actionlint 6/6。
- **实机门禁保持原状态**：HOST-R2-17 六地区 Google 实站上传 PARTIAL；HOST-R2-18 真实 Google Document 更替仍 REGRESSION_FAIL，仍需同 task/attempt/tab/group 的新真实 BugChain；Yandex KZ 首页相机、Yandex KZ/TR 实站上传、Windows Chrome 安装/升级/运行/回滚、Native Host 安装/本机通信、真实 Worker/浏览器崩溃重启恢复仍 OPEN/NOT_RUN。不得用自动化或离线 Chromium 升级状态。
- **交付边界**：本次未生成安装包或候选包，不合并、不发布；I01–I12 与历史 RAW 原始状态不改写。Windows Host Candidate workflow 仅支持手动 dispatch，本连接没有 workflow_dispatch 执行能力；当前无 Windows Chrome/Native Host 实机可用，不能声称完成实机验证。

---

## 2026-12-26｜PR102-BATCH-137 补充｜Yandex KZ www 结果路由身份兼容

- **精确源码 HEAD**：`5e7e02a1bfedb8317980cea06d9a98dbe43d9487`；PR #102 OPEN / DRAFT / 未合并。当前提交仅放宽 Yandex KZ 结果页 host 识别以同时接受 `yandex.kz` 与 `www.yandex.kz`，并补充对应回归及 Guard 指纹；不改变上传入口和区域隔离策略。
- **修复内容**：`search-result-readiness.js` 的 KZ 结果路由允许 www / 非 www 两种 KZ 主机；`tests/yandex-kz-dual-engine-contract.cjs` 验证 canonical `yandex-kz` 与历史别名均接受 www KZ 结果页，并明确拒绝 `www.yandex.com` 作为 KZ 结果身份。Manifest 已包含两种 KZ host 权限。
- **CJS differential**：Run `51883970813` SUCCESS；Artifact `17886244846`；merge checkout `59c95ff9c2733639a0b5c15e693028656fdb2aa7`；394/394 PASS、0 FAIL、0 missing。分类 retained_pass 139、recovered_same_test 1、changed_test_pass 87、new_test_pass 167，其余失败/缺失分类均为 0。CJS ZIP SHA-256 `5a726fa24bfb18e6992c515e03737633e31a31406b800479b7282f62aa77c6ca`。
- **Main V4 admission**：Run `51883970813` SUCCESS，37/37 steps PASS；Artifact `17886654871`；原始 Python DOM 20/20 PASS。
- **Download Evidence**：Run `51883970753` SUCCESS；download-evidence-regression 24/24 PASS；Seven-page V4 UI/offline DOM 22/22 PASS；Artifact `17887386475`。
- **Workflow Syntax**：Run `51883970824` SUCCESS，actionlint 6/6。
- **验收边界**：www KZ 结果路由仅有自动化合同证据，不代表真实 Yandex KZ 上传或 Windows Chrome 实机验收。HOST-R2-17 六地区 Google 实站上传仍 PARTIAL；HOST-R2-18 真实 Google Document 更替仍 REGRESSION_FAIL；Windows Chrome / Native Host 安装、运行、回滚、Google 登录态/未登录态实站上传及真实浏览器/Worker 崩溃重启恢复仍 NOT_RUN。不得用本轮 CI 升级这些状态。
- **交付状态**：不生成 TEST-ONLY 包、不合并、不发布；真实站点与 Windows 宿主门禁保持待验。历史记录及 I01–I12 / RAW 原始记录不改写。

---

## 2026-12-26｜PR102-BATCH-137｜品牌拖动排序、页面响应计时与精确 HEAD 联合复验

- **PR / 基线身份**：PR #102 OPEN / DRAFT / 未合并；验证时 PR HEAD `87658728c484f33edbeea9d0e1c8c18504bf51cf`，Manifest 4.0.0.28。生产源码 HEAD `9dc4bf601e3c33a594e5404bf2d6191c91c299b8`；测试源码 HEAD `1ffcfd68b0eb84bb876a2aab08607c6e96d9bf06`；当前 PR HEAD 其后仅同步测试夹具与 Guard 指纹，无新增生产源码变化。
- **品牌/地区管理**：首次安装默认 Google → Bing → Yandex → Pinterest；四品牌分别默认启用 Google Lens、Bing Visual、Yandex KZ、Pinterest Lens。品牌顺序 `reverseBrandOrder`、品牌内地区顺序 `reverseEngineOrder`、常用入口 `preferredReverseEngines` 分离保存。新增品牌独立拖动排序，拖动品牌只重排品牌层，不打乱各品牌地区相对顺序；地区拖动、按钮排序、手动常用入口和推荐采纳均保留。Yandex KZ 与 TR 为独立入口，默认 KZ 在前、TR 在后。
- **真实性能指标**：最近 14 天按地区记录页面就绪响应、首张有效图片时间、完整搜索耗时、完整成功率和平均结果数。页面响应从创建搜索标签页到页面就绪；页面未就绪不计为成功样本。首图指标仍要求有实际新增的有效结果。推荐至少 5 次有效尝试、5 个首图样本且完整成功率 ≥60%，优先比较首图时间，再比较完整耗时、成功率和结果数；推荐需用户采纳，不自动切换或隐藏其他地区。
- **证据链**：`pageLoadMs` 已进入生产诊断白名单、引擎健康汇总、设置页显示及 BugChain 数值指标导出；测试覆盖统计、页面响应与首图分离、恢复流程及诊断序列化。
- **CJS differential**：Main V4 Run `51883257410` SUCCESS；Artifact `17887295049`；PR merge checkout `d28c33bd7ba7c8be1a7e7268e25c7d36a8ee963c`，baseline `86e8c324f33c45f5d2a85c687bc0ccb59c2d1427`；394/394 PASS、0 FAIL、0 missing。分类 retained_pass 139、recovered_same_test 1、changed_test_pass 87、new_test_pass 167；其他失败/缺失分类均为 0。CJS ZIP SHA-256 `523df376bca6ccd4762cd74f33a9955cb889230bdb9de33698157aed4c833d7a`。
- **Main V4 admission**：Run `51883257410` SUCCESS，37/37 steps PASS；Artifact `17886618746`。原始 Python DOM 20/20 PASS；Native Chromium 离线上传文件身份、网页提取事务、图库身份、书签/历史持久化、删除及 IndexedDB 下载验证均 PASS。离线 Chromium fixture 不等同真实站点验收。
- **Download Evidence**：Run `51883257417` SUCCESS；download-evidence-regression 24/24 PASS；Seven-page V4 UI/offline DOM 22/22 PASS；Artifact `17887125282`。UI-01–07 图片和 DOM 为离线/模拟扩展证据，`visualAcceptance=NOT_RUN`，不表述为人工视觉签收。
- **Workflow Syntax**：Run `51883257444` SUCCESS，actionlint 6/6。
- **仍未关闭的真实环境门禁**：HOST-R2-17 六地区 Google 实站上传仍 PARTIAL；HOST-R2-18 真实 Google Document 更替仍 REGRESSION_FAIL，须同 task/attempt/tab/group 新 BugChain；Windows Chrome / Native Host 安装、运行、回滚，Google 登录态/未登录态实站上传及浏览器/Worker 实际崩溃重启恢复仍 NOT_RUN。Yandex TR 97-result receipt validator 使用 synthetic fixtures；本轮 Chromium 网页提取和图库验证使用离线测试页。不得用 CI 通过升级这些状态。
- **交付状态**：不生成 TEST-ONLY 包、不合并、不发布；待真实站点和 Windows 宿主门禁取得证据后，再从最终精确 HEAD 构建单层 ZIP 安装包。历史记录及 I01–I12 / RAW 原始记录不改写。

---

## 2026-12-26｜PR102-BATCH-137｜品牌优先、地区择优与性能推荐接线

- **精确生产/测试源码 HEAD**：`b42f9a66cf6dfbcf6afbbb587417ac39867aea1b`；其后当前 PR HEAD `13574b4801ed59f176f415201c29fba670eed23e` 仅追加本验收记录并同步 Guard 台账 Blob pin，未改生产源码或测试逻辑。PR #102 OPEN / DRAFT / 未合并；Manifest 4.0.0.28。历史记录及 I01–I12 / RAW 原始记录不改写。
- **默认安装与品牌层级**：首次安装反向搜图默认顺序 Google → Bing → Yandex → Pinterest；每品牌默认启用一个入口：Google Lens、Bing Visual、Yandex KZ、Pinterest Lens。品牌顺序 `reverseBrandOrder`、品牌内地区顺序 `reverseEngineOrder`、品牌常用入口 `preferredReverseEngines` 分别持久化。Yandex KZ 与 TR 保留为两个独立地区入口，默认 KZ 在前、TR 在后。
- **用户控制与迁移**：设置页支持品牌排序、品牌内地区排序、单地区启停、品牌批量启停及常用入口手动覆盖；采用推荐只调整常用入口并确保该入口启用，不自动关闭/隐藏其他地区。旧用户仅在精确识别为工厂默认顺序时迁移；自定义顺序、启用选择及已选 Yandex 地区保留。原始配置快照、导入、导出、恢复均携带品牌顺序和常用入口字段。
- **统一调用**：弹出面板、图库来源管理器及关键词图片搜索使用同一品牌顺序和地区排序映射；排序在反向搜图与关键词图片搜索入口保持一致。启用集合继续存放于统一本地 `enabled` 对象的分类数组（reverse / keyword），不以关闭一种搜索类型误关闭另一种类型。
- **真实性能推荐**：读取最近 14 天实际诊断记录；每地区至少 5 次有效尝试、5 个有效首图样本，且完整成功率不低于 60% 才进入推荐。优先比较平均首张有效图片响应时间，再比较完整搜索耗时、成功率和平均结果数。推荐仅供用户采纳，不自动切换。页面加载时间尚未单独拆分统计；当前首图耗时是入口加载至首张有效结果的端到端指标，不把“页面打开快”冒充“搜索成功快”。
- **Yandex 地区入口**：KZ 使用 `https://yandex.kz/images/`；TR 使用独立的 `yandex.com.tr/gorsel/search` 搜索路由，www 与非 www 域名均纳入内容脚本匹配/入口兼容。KZ/TR 双入口和文件选择器合同自动化通过；不代表真实 Yandex 站点上传验收。
- **Main V4 initial admission**：Run `51881178285` SUCCESS，37/37 steps PASS；CJS Artifact `17885454360`。CJS merge checkout `8396b8e9228b66162e522abb6dd181328322a93c`，baseline `86e8c324f33c45f5d2a85c687bc0ccb59c2d1427`：394/394 PASS、0 FAIL、0 missing；分类 retained_pass 139、recovered_same_test 1、changed_test_pass 87、new_test_pass 167，其余失败/缺失分类均为 0。CJS ZIP SHA-256 `97160470478eea20376eca555c1649b14199f9d88bb06b654434850e5993470d`。
- **Download Evidence**：Run `51881178283` SUCCESS；download-evidence-regression 24/24 PASS，Seven-page V4 UI/offline DOM 22/22 PASS；Bookmark gallery handoff、Resource Hub DOM、离线 Chromium popup/worker/gallery smoke、Chromium 网页提取与图库身份、书签历史与下载验证均通过。Artifact `17885182609`。
- **Workflow Syntax**：Run `51881178282` SUCCESS，actionlint 6/6。
- **自动化边界**：17 项 Python DOM、两个设置页统一管理器、原生 Chromium 上传文件身份、网页提取事务、书签/历史持久化、历史删除、IndexedDB 下载与陈旧快照防护均通过。Yandex TR 97-result 回执测试使用 synthetic fixtures；Chromium 页面提取/图库集成使用离线测试页。上述均不是 Google/Yandex/Pinterest/Bing 真实站点上传回执，也不是 Windows Chrome/Native Host 实机验收。
- **仍未关闭的历史门禁**：HOST-R2-17 六地区 Google 实站上传仍 PARTIAL；HOST-R2-18 真实 Google Document 更替复现仍 REGRESSION_FAIL，需同 task/attempt/tab/group 的新 BugChain；Windows Chrome/Native Host 安装、运行、回滚，Google 登录态/未登录态真实上传，以及浏览器/Worker 实际崩溃重启恢复仍 NOT_RUN。不得用本轮 CI 升级这些状态。
- **交付状态**：本轮不生成 TEST-ONLY 包、不合并、不发布；等待真实站点与 Windows 宿主验收后，再从最终精确 HEAD 构建唯一安装包。

---

## 2026-12-25｜PR102-BATCH-136｜生产诊断写入至 BugChain 导出闭环复验

- **精确源码/测试 HEAD**：`de09e9aff11056b9e8e19f961a588a1d3a164426`；其后当前 PR HEAD `9ba08f36d568b91784889b4b028a127f4d677228` 仅追加本验收证据并同步 Guard 台账 Blob pin，未改生产源码或测试逻辑；PR #102 OPEN / DRAFT / 未合并。
- **新增端到端测试**：`tests/diagnostic-bugchain.cjs` 从实际 `background.js` 提取并执行 `recordEngineDiagnostic`，隔离模拟 Chrome storage 写入后，将持久化日志输入真实 `JingSouBugChain.buildReport`；验证 QdEQIc 数量、tAPGc 数量、文件控件关联、不可读 iframe 数、跨域 iframe 数、扫描数、probe 完整度和白名单原因在存储与导出两段均保留。URL、token、data URL、图片内容/文件标识均不得出现。
- **CJS differential**：Run `51789589110` Artifact `17850362280`；merge checkout `6e98d430b06bf857bd87865465aa61715e419e1a`；394/394 PASS、0 FAIL、0 missing。分类：139 retained pass、1 recovered same test、87 changed test pass、167 new test pass；new failure / prior failure open / changed failure / missing 均为 0。报告中的 `diagnostic-bugchain.cjs` 明确包含 `PASS production recordEngineDiagnostic storage → BugChain timeline round-trip`。 当前 PR HEAD `9ba08f36d568b91784889b4b028a127f4d677228` 的最终精确 HEAD 复验：Main V4 Run `51790260685` SUCCESS 37/37，CJS Artifact `17850072915`，merge checkout `a4c43542f4de9eaf623ea67285f4dae988dfa226`，394/394 PASS、0 FAIL、0 missing；Download Evidence Run `51790260653` SUCCESS（24/24 + 七页面 22/22，Artifact `17849379358`）；Workflow Syntax Run `51790260695` SUCCESS 6/6。
- **Main V4 admission**：Run `51789589110` SUCCESS，37/37 steps；CJS Artifact `17850362280`，Main V4 evidence Artifact `17850336504`。
- **Download Evidence**：Run `51789589097` SUCCESS；download-evidence-regression 24/24，Seven-page V4 UI/offline DOM 22/22；Artifact `17850054297`。
- **Workflow Syntax**：Run `51789589224` SUCCESS，actionlint 6/6。
- **修复过程保留**：`e5851615` 的 VM 函数边界换行转义错误、`ddb1de87` 的跨 realm 数组严格比较错误均作为真实新测试失败保留在提交/台账历史；最终由 `de09e9af` 修正，未修改生产逻辑或删除断言。
- **未关闭门禁**：HOST-R2-17 六地区 Google 实站上传仍 PARTIAL；HOST-R2-18 真实 Google Document 更替复现仍 REGRESSION_FAIL，仍需同 task/attempt/tab/group 的新 BugChain；Windows Chrome/Native Host、Google 登录态/未登录态实站上传、真实浏览器/Worker 重启恢复仍 NOT_RUN。自动化通过不升级实机状态；本批不打包、不合并、不发布。
- **审查状态**：SELF_REVIEW；当前工具环境未提供真实独立 Agent spawn，不虚报并行 Agent 或独立审查。

---

## 2026-12-25｜PR102-BATCH-136 最终精确 HEAD 复验｜文档/Guard 收束后的三工作流重跑

- **PR 最终核对基线**：PR #102 OPEN / DRAFT / 未合并；当前精确 PR HEAD `83984f732727fe89f721e51d3e38f6ac0816de68`。相较生产/测试源码 HEAD `36933d371afc85b53d9814c9a72b26db76c40583`，本次只增加验收证据记录并同步 Guard 的活动台账 Blob pin；未改生产源码或测试逻辑。
- **Workflow Syntax**：Run `51787404399` SUCCESS，actionlint 6/6。
- **Main V4 admission**：Run `51787404448` SUCCESS，initial-v4-admission 37/37 steps；无失败步骤。
- **Download Evidence**：Run `51787404410` SUCCESS；download-evidence-regression 24/24、Seven-page V4 UI and offline DOM regression 22/22；无失败步骤。
- **CJS differential**：Artifact `17849261978`；merge-checkout `fa02499bdf2f53c4332adbc74b55572e081b89cc`；394/394 PASS、0 FAIL、0 missing。分类：retained_pass 139、recovered_same_test 1、changed_test_pass 87、new_test_pass 167；new_failure_same_test、prior_failure_still_open、changed_test_failure、new_test_failure、missing_test 均为 0。新增 production `createSearchPageAPI.contextProbe` 七阶段测试 PASS；50/100 部分结果保留且 replacement Document 不重绑测试 PASS。
- **集成证据**：Main V4 Artifact `17848094655`；CJS Artifact `17849261978`。均为自动化证据，不是安装包或实站回执。
- **未关闭门禁**：HOST-R2-17 六地区 Google 实站上传仍 PARTIAL；HOST-R2-18 真实 Google Document 更替复现仍 REGRESSION_FAIL，必须取得同 task/attempt/tab/group 新 BugChain；Windows Chrome/Native Host、Google 登录态/未登录态真实上传、浏览器/Worker 实际崩溃重启恢复仍 NOT_RUN。以上 CI 不升级这些状态；本批仍不打包、不合并、不发布。
- **纠错说明**：`36933d37` 是生产/测试源码与补充回归的精确验证提交；`83984f73` 是仅文档/Guard pin 的当前 PR HEAD，并已对该精确 HEAD 重新执行三条工作流。两者职责分开记录，避免把 merge-checkout SHA 或前一提交误称为当前 PR HEAD。
- **Skill/反模式**：Software Development Audit Skill V1.13.0 commit `6e19e6c8ab509c61ac0c74fb94e4224d05c79642`；LOW-EFFICIENCY-PRACTICES V1.8.4。命中 ANTI-START-11/17、ANTI-FAIL-03/06/10/13/18；SELF_REVIEW，无真实 Agent spawn；NEW_ANTI_PATTERN=NONE。

---

## 2026-12-25｜PR102-BATCH-136 补充复验｜生产 Document contextProbe 与联合回归精确 HEAD 结果

- **精确源码 HEAD**：`36933d371afc85b53d9814c9a72b26db76c40583`；PR #102 OPEN / DRAFT / 未合并。此 HEAD 包含前一补充提交 `42f870b1a7b6a81cf74aeed451254bd7dffe30a1` 的生产 helper 行为测试，以及本条记录和 Guard ledger pin。
- **Workflow Syntax**：Run `51786781323` SUCCESS，actionlint Job 6/6。
- **Main V4 admission**：Run `51786781299` SUCCESS，initial-v4-admission 37/37 steps；Guard、CJS differential、原生 Chromium 上传文件身份、17 项 Python DOM、网页提取事务与图库身份、IndexedDB 下载核验步骤均成功。
- **Download Evidence**：Run `51786781337` SUCCESS；download-evidence-regression Job 24/24，Seven-page V4 UI and offline DOM regression Job 22/22；两 Job 的 Guard/DOM/Chromium 步骤成功。
- **CJS differential**：Artifact `17848358228`；PR merge-checkout `cacd70bc40115b1e3fb8afa4cd5e7dc29fc79fc0`；394/394 PASS、0 FAIL、0 missing。new_failure_same_test、prior_failure_still_open、changed_test_failure、new_test_failure、missing_test 均为空；recovered_same_test 仅 `m-action-archive.cjs`。其中 `main-v4-bing-google-context-recovery.cjs` 明确输出 production `createSearchPageAPI.contextProbe` 七阶段行为回归 PASS，且原有 50/100 partial 与 replacement Document 不重绑保护通过。
- **集成证据工件**：Main V4 admission Artifact `17848939376`；CJS Artifact `17848358228`。这些是自动化证据，不是产品安装包。
- **未核销门禁**：HOST-R2-17 六地区 Google 实站上传仍 PARTIAL；HOST-R2-18 真实 Google Document 更替仍 REGRESSION_FAIL，仍需同 task/attempt/tab/group 的新 BugChain；Windows Chrome/Native Host、Google 登录态/未登录态真实上传、真实浏览器/Worker 重启与恢复仍 NOT_RUN。CI 通过不改变这些状态；不打包、不合并、不发布。
- **审查/反模式**：Software Development Audit Skill V1.13.0 main commit `6e19e6c8ab509c61ac0c74fb94e4224d05c79642`；LOW-EFFICIENCY-PRACTICES V1.8.4。命中 ANTI-START-11/17、ANTI-FAIL-03/06/10/13/18；按真实 Step 证据区分源码回归、Guard pin 和实机阻断；SELF_REVIEW，无真实 Agent spawn；NEW_ANTI_PATTERN=NONE。

---

## 2026-12-25｜PR102-BATCH-136 补充｜生产 Document contextProbe 直接行为回归

- **基线**：PR #102 OPEN / DRAFT / 未合并；补充测试提交 `42f870b1a7b6a81cf74aeed451254bd7dffe30a1`；生产源码不变，新增回归位于 `tests/main-v4-bing-google-context-recovery.cjs`。
- **补充原因**：既有 Google Document 更替测试已覆盖 continuation/session 的替换拒绝，但其 `contextProbe` 通过注入 stub 验证阶段映射，未直接执行 background.js 中生产 `createSearchPageAPI.contextProbe` 实现。为避免“stub 通过、生产 helper 漂移”，补充从实际 background.js 提取该函数并注入最小 Chrome/ResourceCollector 依赖的行为回归。
- **覆盖**：TAB_REMOVED、NAVIGATION_PENDING、URL_CHANGED、PAGE_LOADING、DOCUMENT_UNREADABLE、DOCUMENT_REPLACED、DOCUMENT_STABLE 七种阶段；同时核验前四种状态不触发 document script 执行，后三区分执行/不可读/身份变化，并确认返回值不含 URL 或 Document ID。
- **状态**：TEST_ADDED / GUARD_PIN_UPDATED / EXACT_HEAD_CI_PENDING。此测试不改变上传/结果页策略，不授权自动重绑；HOST-R2-18 仍 REGRESSION_FAIL，必须取得同 task/attempt/tab/group 的新真实 Google BugChain 才能定位实际触发点。无真实站点/Windows 证据，不核销实机门禁。
- **预检**：Software Development Audit Skill V1.13.0 commit `6e19e6c8ab509c61ac0c74fb94e4224d05c79642`；低效清单 V1.8.4。命中 ANTI-START-11/17、ANTI-FAIL-03/06/10/13/18；替代动作：同批原子同步测试/Guard/台账；生产 helper 直接行为测试；保持阶段状态分层。SELF_REVIEW；NEW_ANTI_PATTERN=NONE。

---

## 2026-12-25｜PR102-BATCH-136｜Google上传诊断证据、多引擎与网页采集联合回归补强

- **基线身份**：PR #102 OPEN / DRAFT / 未合并；本次开始时 HEAD `19ec87cc246c9c89b25ae58f48d44b940ff0ef5c`，runtime-source 基线 `4ae9d46135f4e33f5611e3f6c727a6ea73fbf300`。此前同一源基线的 Main V4 Run `51779712260`、Download Evidence Run `51779712255`、Workflow Syntax Run `51779712252` 均 SUCCESS；CJS 394/394，报告 merge checkout `5ef25da4cbaaace919180f1d79e5298f3f19dbe6`。这些仅作为本轮修复前基线，不外推到新提交。
- **联合纳入范围**：Google Lens QdEQIc/tAPGc/encoded_image DOM 上传身份及 Document 续接；Bing/Pinterest 正常上传路径保护；Yandex KZ/TR 路由；多引擎任务状态、失败恢复、attempt/context 隔离、来源证据；PAGE-WEB-COLLECT-PAGINATION-01、RESUME-01、DETAIL-01；GOOGLE-IMAGE-SOURCE-01、SOURCE-PROVENANCE-CROSS-ENGINE-01、GALLERY-SOURCE-PERSISTENCE-01、HD/原图详情候选隔离。只按当前 HEAD 的自动化证据更新，不核销实站或 Windows 门禁。
- **BugChain 诊断字段核查与补强**：serializer 已有原始字段白名单及 `googleQdEQIcPopupCount`、`googleTAPGcTriggerCount`、`googleFileControlAssociated`、`unreadableIframeCount` canonical aliases；但继续追到生产写入链后发现两处缺口：`recordEngineDiagnostic` 的第二层 `safe.metrics` 白名单仍只保存通用搜索计数，且 `visual-entry.js` 对不可读 iframe 只输出去重原因、不产生逐个计数，QdEQIc 模态分支还将 `scannedFrames` 固定为 0。本轮将补齐生产日志白名单与固定原因枚举过滤，并在有界 iframe census 中产生 `excludedUnreadableFrames` / `excludedFrames`，保持旧字段兼容；只导出有界整数、0/1 状态和枚举，不输出 URL、页面文字、图片/文件字节、文件名、token 或认证值。
- **新增回归**：除 `buildReport → timeline.metrics → JSON` 与隐私负例外，`diagnostic-bugchain.cjs` 现从实际 `background.js` 提取并执行生产 `recordEngineDiagnostic`，以隔离 Chrome storage VM 验证 Google 模态/触发器/文件控件关联、不可读 iframe 数、跨域 iframe 数、probe 完整度及原因枚举先写入持久化日志，再经真实 BugChain serializer 到 timeline 的完整 round-trip；URL/token/data URL/文件控件标识均验证不泄露。保留 Google 活跃 QdEQIc/tAPGc 模态与通用探针的单个/混合 iframe 计数断言。Bing/Pinterest 正常上传路径未改写；Google 模态绑定和结果 Document fail-closed 未放宽。 首次新 HEAD `e5851615` 的专项 CI 在该新 VM 夹具的换行定位断言失败（误将换行写成字面反斜杠-n，导致生产函数截取边界未命中）；已修正夹具转义，生产代码与指标契约未改。 后续 HEAD `ddb1de87` 再暴露 VM realm 数组与宿主 realm 严格深比较的夹具问题；改为 `Array.from` 后比较纯数据值，不改变生产逻辑。
- **同批既有源码覆盖**：当前精确 PR merge-checkout 的 CJS 报告已包含 `main-v4-visual-upload-recovery.cjs`、`main-v4-visual-entry-completeness.cjs`、`main-v4-bing-google-context-recovery.cjs`、`engine-run-manager.cjs`、`multi-engine-task-runtime.cjs`、`cross-engine-source-provenance.cjs`、`page-image-extraction.cjs`、`page-image-details.cjs`、`google-image-source-gallery-chain.cjs` 等测试；报告 394/394 PASS。Main V4 另完成原生 Chromium 上传身份、17 项 Python DOM、网页提取事务与图库身份、IndexedDB 下载验证；Download Evidence 与七页面离线 DOM 工作流均 SUCCESS。此证据证明离线/自动化契约，不代表 Windows Chrome 或真实外站上传回执。
- **未关闭状态**：HOST-R2-17 六地区 Google 实站上传仍 PARTIAL；HOST-R2-18 真实 Google Document 更替复现仍 REGRESSION_FAIL，保留首批50张部分结果且不自动重绑的自动化保护不替代新 BugChain；HOST-R2-16、YANDEX-KZ-HOME-CAMERA-01、UX-LEARN-01、UX-GALLERY-VERIFY-01 保持 OPEN/PARTIAL；分页续采/详情页/来源证据仍需真实网页、关闭重开、并发和宿主验证。I01–I12、27 RAW、历史失败记录不重写。
- **本轮新 HEAD 自动化结果**：PR source HEAD `d2a2d5eee3cab021be1294a437b8bd103c446e3d`；Main V4 Run `51784281467` / 37 steps SUCCESS；CJS merge checkout `7a8e4bfde1d0465f9badf4a23fb7d342e3d5eb95`，相对 baseline `86e8c324f33c45f5d2a85c687bc0ccb59c2d1427` 为 394 total / 394 PASS / 0 FAIL / 0 missing，changed/new/prior failure 与 missing 分类均为空，recovered_same_test=`m-action-archive.cjs`；报告 Artifact `17847369424`，ZIP SHA-256 `fe94367c159e44e68040586c11dc67788ea54d89d6aa6e3c56864a560bfbf478`。Download Evidence Run `51784281559`（采集/事务回归与七页面离线 DOM 两个 Job）全部 SUCCESS；Workflow Syntax Run `51784281473` SUCCESS；Main V4 与 Download Evidence 的 Guard/self-test 均 SUCCESS。
- **验收边界**：以上是当前 HEAD 的自动化与离线 Chromium/DOM 证据，不是人工视觉签收或真实 Google 上传；Google 登录态/未登录态实站、Windows Chrome、浏览器/Worker 重启与宿主安装回滚仍 NOT_RUN。TEST-ONLY 包未生成，PR 不合并、不发布。
- **TEST-ONLY 构建防提前触发**：用户明确要求本批完成前不得打包。已将 `.github/workflows/browser-test-package.yml` 从分支 `push` 自动触发改为仅保留手动 `workflow_dispatch`；旧的 push 触发运行应因 PR HEAD 前移而无法通过精确 HEAD 校验。只有本批全部源码、集成和回归准入完成后才人工触发唯一测试包。
- **回归失败与修复**：PR merge-checkout Run `51782873632` 的专项步骤在 `tests/diagnostic-bugchain.cjs:86` 失败，实际暴露了上一提交只增加字段测试、未把别名映射接入 `metrics()` 的实现缺口；已在 `diagnostic-bugchain.js` 增加 canonical mapping（commit `4a00cf3a5597d740affa8ec8e95d7b5f5c660ba8`），该失败作为历史反例保留，修复后必须在新 HEAD 重跑，不能将旧失败改记为通过。
- **本轮新增提交状态**：BugChain 语义别名与端到端测试已提交（`159ebfeb174095426592aa6af96149ba53802a17`、`dbf81a163efa1e8366fe2978d8236646296c067b`）；Guard 相关源码/测试 Blob pins 已更新（`4f89aae79e90688809e716b78dd547e2604e135a`）。完整 Guard、Main V4、Download Evidence 和 CJS 结果仍以最新 HEAD 实际 CI 为准；不清空历史、不自动重放不确定上传、不合并、不发布。TEST-ONLY 包仅在本轮源码与全部前置工作流重新通过后评估。

---

## 2026-12-25｜PR102-BATCH-135｜Google Lens 实际 DOM 上传、多引擎回归与 TEST-ONLY 构建闭环

- **PR/基线**：PR #102 当前 OPEN / DRAFT / 未合并；分支 `fix/v4-host-feedback-20261207`。本批初始基线 `f7917798d172863fb8f0eba541cf8d06dcfcd7fe`；最终 runtime-source HEAD `4ae9d46135f4e33f5611e3f6c727a6ea73fbf300`，Git tree `fd488d4c9f3d9ea4687dead87b0232e9e6fd45e1`。本轮之后仅同步验收台账与 Guard pin，不再改运行时源码。
- **用户 DOM 契约**：Google 相机入口 `div[role=button][jsname=R5mgy]`；上传窗口 `div[jsname=QdEQIc]`；窗口内文件选择触发器 `span[role=button][jsname=tAPGc]`；隐藏文件控件 `input[type=file][name=encoded_image]` / `input[type=file][jsname=pvR4Pb]` 位于窗口外的 document-level sibling；URL输入 `input[jsname=W7hAGe]`、URL搜索按钮 `div[jsname=ZtOxCb]` 只属于粘贴链接路径。自动交接要求唯一可见上传窗口、唯一可见 tAPGc 触发器和页面唯一精确文件控件，不要求文件控件成为弹窗后代。
- **源码整改**：
  1. Google `R5mgy` 相机入口与实际上传弹窗分开识别；活动 `QdEQIc` 必须含唯一可见 `tAPGc` 文件选择触发器，随后只绑定页面唯一精确 `encoded_image` / `pvR4Pb` 文件控件（该隐藏控件在用户实录 DOM 中是弹窗外的 document-level sibling）。多个弹窗/触发器/精确文件控件或缺失触发器均 fail-closed；不依赖 parentElement/contains。没有 `QdEQIc` 的旧页面继续走兼容路径。同源 iframe 仍参与旧路径的重复身份检测；只有通过 iframe src 或可读 document origin 证明为跨域时才排除；`contentDocument=null` 且无跨域证据、同源不可读或 frame origin 不明仍 fail-closed。
  2. 地区准入区分 `hl`（界面语言）与 `gl`（搜索市场）：允许一个有界安全 `hl` 值变化，区域市场仍严格匹配 `gl`；HTTPS、已知 Google host、根路径、查询键白名单、重复参数、凭据/端口/hash/lookalike 等限制保留。
  3. Bing/Pinterest 执行源码路径未改；Yandex KZ/TR 入口、Engine Run 调度、公平调度、失败隔离、上下文隔离、尝试历史和证据管理纳入同批回归保护。
  4. TEST-ONLY 构建门禁从易返回 404 的 Actions run-jobs API 改为精确 HEAD 的 Check Runs API，逐项要求 `initial-v4-admission`、`download-evidence-regression`、`Seven-page V4 UI and offline DOM regression`、`actionlint` completed/success；增加只读 `checks: read`，没有放宽准入条件。
- **首轮回归问题与修复**：先后修复两项测试发现的问题：Google 入口快路径的指标变量作用域错误、遗漏同源 iframe 重复目标；之后修正未知/不可读 frame 的边界，未知 frame 仍保持 fail-closed；再把新增两个 DOM 反例纳入专项测试总数。早期失败未隐藏，最终以当前 HEAD 的全量复验为准。
- **最终自动化验收（runtime-source HEAD 4ae9d461）**：
  - Main V4 initial integration admission：Run `51778427311` SUCCESS；PR merge checkout `eb365633d3b4652fc7be600937b5ea2f70c9e08e` 的 CJS differential `394/394 PASS`、`0 FAIL`、`0 missing`。报告 Artifact `17845549639`；Main V4 admission evidence Artifact `17845657848`。分类结果：`new_test_failure=[]`、`new_failure_same_test=[]`、`prior_failure_still_open=[]`、`missing_test=[]`；I01–I12 仍未达到功能 PASS，不因 CI 成功而提升。
  - Download evidence consistency regression：Run `51778427426` SUCCESS；`download-evidence-regression` 与 `Seven-page V4 UI and offline DOM regression` 均 SUCCESS；Guard admission PASS。Google 专项 `main-v4-visual-upload-recovery.cjs` 7/7 子测试通过，其中 visual-entry 113 项断言、runtime 36 项断言；Google 地区策略 8 区域静态路由通过；Google/Bing Document context recovery 5 provider groups PASS。
  - 多引擎与其他同批回归：Engine Run manager `11/11`；global task manager / 跨任务与跨引擎上下文隔离 `22/22`；Yandex KZ Images 双入口契约 PASS、视觉入口 `16/16`；Native Host 源码契约 `82 assertions PASS)。CJS 报告中 `kz-native-host-protocol.cjs=optional-native-host-not-built`，因此这些是源码/离线契约结果，不是 Windows 原生对话框实机验收。
  - Workflow syntax audit：PR Run `51778427322` SUCCESS；push Run `51778421412` SUCCESS。
- **TEST-ONLY 包**：Package Run `51778421418` SUCCESS；Artifact `17845873610`。产品 ZIP `JingSou-V4.0.0.28-TEST-ONLY.zip`，source commit `4ae9d46135f4e33f5611e3f6c727a6ea73fbf300`，source tree `fd488d4c9f3d9ea4687dead87b0232e9e6fd45e1`，207 个运行文件，`9,059,660` bytes；SHA-256 `cb9468266803458b82168b2d8eb6456240575888cab29b624dad7aedad5cdabe`。已下载产物复核：产品 ZIP `unzip -t` 无错误、CRC PASS、checksum sidecar 匹配、207 个文件均在产品 ZIP 根目录树中、98 个根级文件、嵌套 ZIP 数量 0；外层 GitHub Artifact 只承载产品 ZIP、SHA-256 sidecar 与 BUILD-REPORT，不属于产品 ZIP 嵌套。
- **真实宿主边界**：`BUILD-REPORT.host_acceptance=NOT_RUN`、`BUILD-IDENTITY.remote_sync=NOT_RUN`、`independent_review=NOT_RUN`；`license_review=BLOCKED for public distribution`。Windows Chrome 的 Google 各地区真实文件选择/上传接收/结果回传、Yandex KZ/TR 实站上传，以及跨引擎实机失败恢复仍待安装 TEST-ONLY 后验证。自动化通过不等于实站通过；不合并、不发布、不宣称官方发布包。
- **路线比较 / ANTI-START-23**：选择复用当前上传运行时和 provider selector 的最小修复；不做全量重写，不放宽任意 host/path 或未知 iframe 安全边界。Bing/Pinterest 正常路径不改生产逻辑，只做身份与回归保护。
- **Skill预检**：Software Development Audit Skill V1.13.0，main commit `8a6c02710ae949cced791cace92f835462da2d42`；检查 ANTI-START-21/22/23/25、ANTI-FAIL-01/03/05/06/08/09、ANTI-DELIVERY-18/19。**NEW_ANTI_PATTERN=NONE**。
- **第四轮 DOM 控件边界补强（按用户原始 HTML 层级校正）**：复核原始 DOM 后确认隐藏 encoded_image / pvR4Pb 文件输入位于 QdEQIc 弹窗外侧，是 document-level sibling，不能要求它是弹窗后代。最终绑定条件改为：唯一可见 QdEQIc + 弹窗内部唯一可见 tAPGc 上传触发器 + 页面中唯一精确文件输入；多弹窗、多触发器、缺失触发器或多精确文件输入均 fail-closed。background direct probe、visual-entry 与 upload-runtime 三处共用该契约；W7hAGe URL 文本框、tAPGc 触发器、ZtOxCb URL 搜索按钮均不作为文件输入。新增 sibling-input 正例、缺失触发器反例、重复文件控件与多弹窗反例。此前尝试的“必须为弹窗后代”实现已被本轮替换，不保留为最终行为。 最终 HEAD 4ae9 的 CJS 394/394、Download Evidence、Main V4、七页面离线 DOM 与 TEST-ONLY 构建均通过。
- **同批其他活动项**：多引擎任务状态/重试/attempt 隔离/来源证据、Bing/Pinterest 正常上传路径、Yandex KZ/TR 路由与 Engine Run 管理器纳入同批回归保护；HOST-R2-18 的真实 Google Document 替换复现、HOST-R2-16 / YANDEX-KZ-HOME-CAMERA-01 / UX-LEARN-01 的 Windows Native Host 与实站回执仍为独立 NOT_RUN/OPEN，不因本轮离线测试或 ZIP 自动关闭。HOST-R2-17 仍 PARTIAL，六地区实站上传未验。
- **新 HEAD 首轮回归失败与夹具修复**：Run 51777274864 的 Yandex KZ dual-entry 专项 16/16 PASS；同一 Job 随后的 main-v4-visual-upload-recovery 测试在“blank success”处失败。根因仅为本轮新增 runtime fixture 的默认 scan stub 把 ready=false 页面误设为 input-ready，导致原有 Baidu 空白页无交接保护测试误判；生产代码未触发该失败。现恢复 ready=false → not-found，保留 Google modal direct/outside 两个新场景与全部原有断言；重新提交后须以新 HEAD 全量复验。
- **第二个专项回归修正**：Run 51777488281 的 Yandex KZ dual-entry 16/16、Google QdEQIc visual-entry 与 direct runtime 的容器内/容器外交接场景均通过；随后新增的 background 静态绑定断言仅因期望字符串写成 modal.contains，而生产代码准确使用 modals[0].contains，产生单条测试失败。现将断言改为核对真实生产表达式，不改生产逻辑、不删断言；当前最新 HEAD 的三条完整工作流需重新执行。
- **DOM 夹具隔离修正**：Run 51778169963 的 QdEQIc sibling 正例与 runtime direct/no-trigger 回归通过；testEntry 的通用 root mock 把所有未知 selector 错误地回传按钮数组，导致普通 Google 按钮测试把一个按钮误识别成 QdEQIc 弹窗。现为 QdEQIc selector 添加显式空结果，只有专门的真实 DOM fixture 才返回 modal；不改生产逻辑、不降低任何断言。
- **第三轮 DOM 层级纠偏**：原始 HTML 中 file input 是 QdEQIc 的 sibling，上一提交的 descendant-only 条件过严。本轮在三处生产入口改为验证弹窗内唯一 tAPGc 触发器，再绑定页面唯一精确 encoded_image/pvR4Pb 文件输入；不依赖 parentElement/contains。旧兼容页无 QdEQIc 时仍走原路径。
- **本轮状态**：GOOGLE_QDEQIC_SIBLING_INPUT_BOUND / BACKGROUND_DOCUMENT_PROBE_SCOPED / RUNTIME_DIRECT_LANE_SCOPED / DOM_AND_HANDOFF_REGRESSION_PASS / CJS_394_OF_394 / MAIN_V4_PASS / DOWNLOAD_EVIDENCE_PASS / SEVEN_PAGE_OFFLINE_DOM_PASS / TEST_ONLY_SINGLE_LAYER_ZIP_PASS / HOST_ACCEPTANCE_NOT_RUN；不改 Bing/Pinterest 生产分支，不放宽 Google host/路径或未知 iframe 安全策略，不清空历史、不重放不确定上传、不合并、不发布。
- **状态**：RUNTIME_SOURCE_4AE9_AUTOMATION_PASS / CJS_394_OF_394 / MAIN_V4_AND_DOWNLOAD_EVIDENCE_PASS / TEST_ONLY_PACKAGE_17845873610 / SINGLE_LAYER_ZIP_CRC_SHA_PASS / HOST_ACCEPTANCE_NOT_RUN；PR 保持 OPEN / DRAFT / 未合并。

---

## 2026-12-25｜PR102-BATCH-134｜多引擎失败状态投影与错误码可见性修正

- **精确基线**：PR #102 原始 HEAD `78792d94d81e4255106ea85fa1cdf39d744c626c`；本轮候选 HEAD `cd23170ff4d2d3a79a53b200a465b87704b261af`；OPEN / DRAFT / 未合并。
- **用户现场现象**：Bing 与 Pinterest 当前正常；其他所选引擎仍失败。图库任务总览显示 10 引擎、排队 0、执行 0、成功 0、待处理 10、取消 0、历史尝试 14、证据 27 项。
- **源码确认缺陷**：`gallery.js:renderEngineRuntimeSummary` 将 `failed`、`partial`、`paused`、`interrupted`、`handoff-uncertain`、`result-timeout` 合并成“待处理”，导致终态失败被错误标注为待处理，无法直接区分执行失败与人工核验。
- **修复**：任务总览将失败、部分完成、待核验拆分计数；失败引擎的安全错误码仅放入总览 tooltip，不展示原始异常、URL、图片字节或 document token；不改变调度策略、上传重试安全边界或 Bing/Pinterest 执行路径。
- **回归**：新增现场数字等价用例（10 次当前失败、4 次历史尝试、27 项证据），以及失败/部分完成/待核验状态互斥用例；验证失败详情只显示受限错误码。
- **状态**：SOURCE_PATCHED / TEST_FIXTURE_ESCAPE_CORRECTED / REGRESSION_ADDED / GUARD_PIN_UPDATED / CI_PENDING；真实其他引擎失败根因仍须依据本次实际错误码与失败阶段进一步定位，不能以状态显示修复冒充引擎成功。
- **验收边界**：不清空历史，不自动重放不确定上传，不放宽 Google host allowlist；不合并、不发布。Windows Chrome 与真实站点验收保持独立。
- **流程记录**：首次源码写入前未完整展开仓库 AGENTS 与低效反模式清单，属于开工预检时序偏差；发现后已补读适用规则，再进行测试夹具与台账同步；未虚构独立 Agent 并行。

---

## 2026-12-25｜PR102-BATCH-133｜不确定 handoff 只读恢复的双重证据门禁

- **基线**：PR #102 HEAD `3f29ee813a8b3a192aef705f6e5551ef2c9057f4`；OPEN / DRAFT / 未合并。
- **故障修正**：完整 2304 组合历史真值表发现只读恢复策略的边界漏洞：`UPLOAD_HANDOFF_UNVERIFIED` 被列为 transient 后，通用条件 `!localUpload || handoffPossible` 会让非本地上传路径在无 handoff 证据时也进入恢复。现在对该错误码额外要求 `localUpload===true` 且 `handoffPossible===true`；其他只读结果读取策略不变。
- **安全边界**：只允许 reverse 四引擎族、当前任务、无既有结果、attempt=0；不确定 handoff 不允许无证据或非本地上传任务进入恢复，也不允许再次提交文件。
- **回归**：复用完整历史真值表穷举 2304 组合，覆盖本次发现的无 handoff 非本地上传反例。
- **状态**：更新 read-recovery 源码 Blob、Guard pin 与活动台账；最新 HEAD 重新跑全量 CJS/Chromium/CI 与 TEST-ONLY 构建。

---

## 2026-12-25｜PR102-BATCH-132｜历史只读恢复真值表与新策略对齐

- **基线**：PR #102 HEAD `ed98853413215884e0759a7364919c0f7ac2cc02`；OPEN / DRAFT / 未合并。
- **回归修复**：完整 CJS differential 实际发现历史测试 `main-v4-historical-read-recovery.cjs` 的 2304 组合真值表仍把 `UPLOAD_HANDOFF_UNVERIFIED` 全部视为禁止，和本批新增的“有 handoff 证据时只读检查原结果页”策略冲突。更新真值表：仅 reverse 四引擎族、任务仍当前、无已有结果、attempt=0，且 local upload 确有 handoff 时允许 read-only；其他条件仍拒绝。
- **禁止事项**：不改变二次文件提交策略；`UploadConfirmation.retry` 对不确定 handoff 仍拒绝再次上传。
- **状态**：同步更新 Guard 精确测试 Blob 与活动台账；须在最新 HEAD 重新执行完整 CJS、Guard、Chromium 与三项 admission workflows。

---

## 2026-12-25｜PR102-BATCH-131｜当前 HEAD 自动触发准入后 TEST-ONLY 构建

- **基线**：PR #102 HEAD `bbbfc3b5f85bbdf2fffbaa947a7ae002723472ca`；OPEN / DRAFT / 未合并。
- **构建闭环**：保留原有手动 `workflow_dispatch`，同时为指定 PR 分支增加 `push` 触发。每次提交仍必须先通过脚本核验 PR #102 当前 HEAD 与该提交完全一致，并等待同 SHA 的 Main V4、Download Evidence、Workflow Syntax 三项 workflow 的实际 Job 全部成功，才从该 SHA 干净 checkout 构建单层 runtime-only TEST-ONLY ZIP。
- **门禁不变**：不合并、不发布；构建身份仍明确 `host_acceptance=NOT_RUN`，不会将自动化回归冒充 Windows 实机验收。
- **回归**：新触发由 actionlint 校验；构建 workflow 自身会对新 SHA 执行完整准入轮询、精确源码构建、ZIP CRC、manifest/BUILD-IDENTITY 和 runtime-only 成员核验。

---

## 2026-12-25｜PR102-BATCH-130｜不确定上传结果的只读恢复闭环

- **基线**：PR #102 HEAD `0c51e1c9b160e7222d2bf1c6dbc8b59da581238a`；OPEN / DRAFT / 未合并。
- **功能修正**：当本地图片上传已有真实 handoff 可能性但文件回执/结果路由尚未确认时，Google、Bing、Pinterest、Yandex 反向搜索可进入现有有界只读恢复器；只检查当前任务原标签页、当前结果路由、同一 document 与结果证据，不导航、不再次提交图片。
- **安全边界**：没有 handoff 证据、任务已变化、已有结果或超过一次恢复准入均拒绝；`UploadConfirmation.retry` 仍拒绝对 `UPLOAD_HANDOFF_UNVERIFIED` 进行二次文件提交。读取失败仍保持不确定/失败，不伪造成功。
- **回归**：扩展 `tests/main-v4-bing-google-context-recovery.cjs`，覆盖四引擎族的 uncertain-handoff 只读策略、无 handoff/任务失效/已有结果拒绝及禁止重复提交。
- **状态**：源码、策略测试、Guard 精确 Blob pin 和本台账同批同步；真实站点/Windows Chrome 仍需独立验收。

---

## 2026-12-25｜PR102-BATCH-129｜上传交接证据边界修正

- **基线**：PR #102 HEAD `4ff8e1cca1fc21bd25a67881723bb727f837380f`；OPEN / DRAFT / 未合并。
- **根因修正**：`HANDOFF_ATTEMPTED` 原先在构造 `DataTransfer` 和加入文件之前记录，导致准备阶段异常也被误记为已尝试文件交接；现将证据标记紧贴实际 `input.files` 赋值，准备失败记为 `UPLOAD_HANDOFF_PREPARE_FAILED`，赋值后异常仍保留 `HANDOFF_UNVERIFIED`，不自动重放。
- **回归**：扩展 `tests/main-v4-upload-file-identity.cjs`，覆盖 DataTransfer 构造失败与 add 失败均不写入 input、不产生 handoff 记录；保留原有同元数据异字节替换、change 后替换及同字节重包装检查。
- **证据边界**：此修复纠正“尝试交接”的阶段定义，不代表 Bing / Pinterest / Yandex / Google 的实站上传已恢复；实站与 Windows Chrome 验收仍须单独取得证据。
- **当前状态**：本地容器无法访问 GitHub 克隆仓库；本批测试将由新 HEAD 的 Actions 实际步骤验证。

---

## 2026-12-25｜PR102-BATCH-128｜本轮自动化闭环复验结果

- **精确源码身份**：PR #102 HEAD `13c930e7ab312b513e9a56abff14b47905cb58f5`；PR OPEN / DRAFT / 未合并，TEST-ONLY。
- **Workflow syntax audit**：Run `51742250181` SUCCESS。
- **Main V4 initial integration admission**：Run `51742250175` SUCCESS，37/37 steps SUCCESS；包含当前 HEAD 的完整 CJS differential regression、detail-page/cross-engine provenance、offline Chromium integration 与 source admission。
- **Download evidence consistency regression**：Run `51742250210` SUCCESS，24/24 steps SUCCESS。
- **Seven-page V4 UI and offline DOM regression**：同 Run `51742250210`，22/22 steps SUCCESS。此项是自动 DOM/离线 Chromium 证据，不等于人工视觉签收，也不等于真实 Windows Host 验收。
- **本轮代码闭环**：多引擎 attempt history（每引擎最多 8 次）、跨任务/跨引擎历史隔离、失败/取消后的 upload handoff uncertainty 保留、retry 写后 readback、committed manifest 重算与 hash/count 对照、成功重试保留旧 manager runtime/history、任务级运行总览与每引擎证据摘要，均已进入上述成功 CI HEAD。
- **仍未完成的产品验收**：Windows Chrome 多站真实上传/搜索与真实页面来源证据；真实浏览器/Service Worker 崩溃重启及恢复回放；Native Host 安装、升级、通信、卸载/回滚；最终 TEST-ONLY 安装包在目标 Windows 环境的验收。均保持 `NOT_RUN`，不得用上述离线 CI 代替。
- **I01–I12**：保持此前状态，不因本轮自动化通过而改判 PASS。

---

## 2026-12-25｜PR102-BATCH-127｜gallery generation worker admission 夹具对齐

- **基线**：PR #102 HEAD `cb65b666dc21ca313cd7ce7774e67eb4e5daa41f`。
- **CI 事实**：Workflow syntax SUCCESS；detail-page/cross-engine provenance 29/29、gallery generation/render 31/31、source and retry helpers等分项通过；Download Evidence 的跨模块回归仅 `worker admission retry matching` 与 `legacy` 两项因测试 stub 仍返回布尔值 `true`，而生产 retry 已要求返回 gallery transaction readback object，导致 retry 未进入实际启动阶段。
- **修复**：`tests/main-v4-gallery-generation-joint.cjs` 的 worker admission fixture 改为返回传入 snapshot；保持 generation mismatch 与 legacy 兼容断言不变。
- **状态**：新 HEAD 等待 Main V4、Download Evidence、CJS、Guard 和 UI DOM 完整复验。

---

## 2026-12-25｜PR102-BATCH-126｜manifest 身份断言对齐实际生产上下文

- **基线**：PR #102 HEAD `f5644870cc049e92044c259a6061e42d8fbdd673`。
- **CI 诊断**：Run `51740905690` 的 CJS 回归发现旧静态断言仍要求 `engineId:engine.id` 出现在 manifest 调用表达式内部；当前生产实现已将完整身份放入前置 `runContext`，再把同一 `engine.id` 传给 `digestEngineResultManifest`。旧断言定位过窄，并非生产身份丢失。
- **修复**：断言改为同时验证 `runContext` 绑定当前 `engine.id`，以及 manifest digest 使用相同的 `engine.id`；不放宽未绑定变量检查。
- **状态**：新 HEAD 等待 CJS、Guard、Main V4、Download Evidence、UI DOM 复验；此前失败 Run 保留。

---

## 2026-12-25｜PR102-BATCH-125｜Download Evidence workflow Blob pin 同步

- **基线**：PR #102 HEAD `80c8f5e82c93e091ea87f8fbdcd2d46cb335154c`。
- **Guard 复核**：当前源码/测试 pin 已与实际 Blob 对齐；剩余 Main V4 admission Guard 不通过点定位到 `.github/workflows/download-evidence-consistency.yml` 的 supplemental Blob 仍锁旧值 `7606422bccbef762ee1baa67905aced880b3455d`，当前文件实际 Blob 为 `ed4096688398f5a38a97f759ac662b97432dbab4`。
- **修复**：更新该 workflow 的精确 pin；不改变 workflow 触发器、任务矩阵或测试门禁。
- **状态**：新 HEAD 需重新跑 Guard/Main V4/Download Evidence 与完整 CJS；先前失败 Run 保留。

---

## 2026-12-25｜PR102-BATCH-124｜取消与并发 retry 读回夹具统一

- **基线**：PR #102 HEAD `c107c0bb84ea29ac040f65098c98d6d197259a12`。
- **CI 事实**：Workflow syntax audit SUCCESS；Download Evidence 的 detail-page 15/15、DOM discovery 4/4、cross-engine provenance 29/29 均通过；safeRetryHarness 已完成连续两次重试及 attempt history/committed manifest 断言。随后取消场景在旧布尔返回 stub 处失败，尚未执行并发场景。
- **修复**：取消和并发两个旧 harness 的 `writeGalleryTask` stub 均改为返回传入快照，符合生产事务读回契约；保留原有取消码、并发调度与隔离断言。
- **状态**：新 CJS/Guard/Main V4/Download Evidence/UI DOM 等待复验；历史失败 Run 保留。

---

## 2026-12-25｜PR102-BATCH-123｜retry 集成夹具 Blob pin 最终同步

- **基线**：PR #102 HEAD `b142ed3c24d3ea2181364bc57a5c345e2a74925c`。
- **核对**：safeRetryHarness manager 双层对象闭合现已修正；Guard 中 `tests/main-v4-retry-final-write-fence.cjs` 在五处 authorized/supplemental 位置仍保留旧 Blob `4ceade722254d093e38d62fecb48f74a0eb08b66`。
- **修复**：将该测试的全部 pin 统一更新为当前 Blob `30da4a2fc3390c144a639177ed152678c5e1ed33`。
- **状态**：等待本次最终 CJS/Guard/Main V4/Download Evidence/DOM 回归；此前失败 Run 继续保留。

---

## 2026-12-25｜PR102-BATCH-122｜安全点测试语法与 gallery.html Blob pin 修复

- **基线**：PR #102 HEAD `888a61630530118c40cf57db62f65fea46d4cc30`。
- **CI 事实**：Run `51740401098` Workflow syntax SUCCESS；Run `51740401101` Download Evidence FAIL，detail-page 15/15、DOM discovery 4/4、cross-engine provenance 29/29 均通过，失败在新增 safePoint harness 的 manager 对象闭合语法；Run `51740401088` Main V4 Guard 仍失败，核对后发现 `gallery.html` 的 authorized after Blob 未随任务级汇总 UI 更新。
- **修复**：补齐 safeRetryHarness manager 属性与对象的双层闭合；Main Integration Guard 的 `gallery.html` after pin 更新到当前实际 Blob `0ec2fad6d3672796bb7f77336a09e71ef863ca48`。
- **状态**：新 HEAD 等待 Workflow syntax、CJS、Guard、Main V4、Download Evidence 和 UI DOM 完整复验。

---

## 2026-12-25｜PR102-BATCH-121｜多轮 retry 集成夹具与 Guard 剩余 pin 修复

- **基线**：PR #102 HEAD `858f040600d0fc019e9bba4013a331594bfdc6d2`。
- **CI 事实**：Run `51739989630` Workflow syntax SUCCESS；Run `51739989506` Download Evidence FAIL，detail-page 15/15、DOM discovery 4/4、cross-engine provenance 29/29 均通过，失败只在第二次 retry 的 safePoint harness 将累计执行计数误当作本轮执行计数；Run `51739989539` Main V4 仍在执行，Guard step 已报告 cleanup-boundary 测试 Blob pin 旧值。
- **修复**：safePoint harness 改为按每次 manager job 的 admitted/executed 基线比较，允许同一任务连续执行第二次 retry；Main Integration Guard 中 `tests/main-v4-runtime-cleanup-boundary.cjs` 的 pin 同步到当前实际 Blob `5ed5af8a1a5466a713c8194f12b372570c9bbbca`。
- **状态**：新 HEAD 等待完整 CJS、Guard、Main V4、Download Evidence 和 UI DOM 复验；此前失败 Run 保留，不回写为 PASS。

---

## 2026-12-25｜PR102-BATCH-120｜retry 成功覆盖旧状态导致历史丢失的生产根因修复

- **基线**：PR #102 HEAD `f41295336f5e4cf2aacd7d9ffd45dd7cfa35205f`。
- **生产根因**：`retryLiveEngine` 成功提交时曾以全新对象覆盖 `statuses[engine.id]`，丢失当前 attempt 的 `managerJob` 与已归档的 `engineRunHistory`；后续 done/readback 无法完整保留之前尝试的可追溯历史。
- **修复**：最终成功状态从当前状态行展开后更新，只替换状态/计数/恢复字段，保留 manager runtime 与 bounded attempt history。
- **集成回归**：扩展 safe retry harness 为带读写回读的持久图库存储；执行同一引擎两次成功重试，验证第二次运行保留第一轮 succeeded run、committed manifest hash/count 与历史记录，同时当前轮读回也含两张结果。
- **状态**：新 CJS 与 Main V4/Download Evidence/Guard 等待 CI；旧失败 Run 不回写。实机门禁仍 NOT_RUN。

---

## 2026-12-25｜PR102-BATCH-119｜运行总览隔离与历史保留上限

- **基线**：PR #102 HEAD `be62acd248d4b2fe9b817c8ae3c7cb3b142a508b`。
- **修正**：任务级运行总览按每个状态行自身的 `managerJob.engineId` 与 runtime.engineId 精确配对，拒绝重复/错绑运行记录；历史尝试数只读取合法数组。
- **测试补强**：增加 10 次尝试写入、仅保留最近 8 次的回归，覆盖 attempt history 上限，避免持久图库任务无限增长。
- **状态**：等待当前批次 CI；真实 Windows/Native Host 仍 NOT_RUN。

---

## 2026-12-25｜PR102-BATCH-118｜图库任务级多引擎运行总览

- **基线**：PR #102 HEAD `08bbe5f6e1080f62e3ed7b2c329bcda13f14222d`。
- **界面闭环增量**：图库结果区新增任务级汇总，按当前 taskId + generation 严格筛选 Engine Run，显示排队、执行、成功、待处理、取消、累计尝试和证据数量；不混入旧任务或不同代次。每引擎 tooltip 保留独立 attempt history 与 staged/committed manifest 摘要。
- **测试**：多引擎 CJS 增加任务级汇总 DOM/源码契约断言；当前等待新 HEAD 的 Workflow syntax、Main V4、Download Evidence 与 DOM 回归。
- **状态**：`CI_PENDING`；不改变 Windows 实机 NOT_RUN 和 I01–I12 原状态。

---

## 2026-12-25｜PR102-BATCH-117｜retry 事务读回测试夹具对齐

- **基线**：PR #102 HEAD `77ee1066ed7ad66373d768a047386868b667603d`。
- **新 CI 结果**：Run `51739093301` Workflow syntax SUCCESS；Run `51739093288` Main V4 admission 进行中；Run `51739093318` Download evidence regression FAIL。失败发生在 `tests/main-v4-retry-final-write-fence.cjs` safeRetryHarness：旧 stub 的 `writeGalleryTask` 仅返回布尔值 `true`，而新生产契约要求返回事务读回的 gallery snapshot；不是生产 readback mismatch。
- **修复**：测试夹具改为返回实际传入的事务快照，使其继续验证 retry 状态和结果证据的精确读回；不放宽生产校验，不删断言。
- **状态**：测试夹具修复后等待新 HEAD CI 复验；本次失败 Run 保留 FAIL。

---

## 2026-12-25｜PR102-BATCH-116｜多引擎尝试历史、交接不确定态与提交证据读回闭环

- **源码基线**：PR #102 当前 HEAD `01c25c717805c97f0051653d173894a9b91047e8`；OPEN / DRAFT / TEST-ONLY。
- **CI 事实**：Run `51738232992` Workflow syntax SUCCESS；Run `51738232961` Main V4 admission FAIL；Run `51738232941` Download evidence consistency FAIL；七界面 DOM/离线 Chromium 子任务 SUCCESS。两条失败工作流的最终错误均为 `active ledger historical baseline is unavailable`；CJS 新增失败数为 0。根因是台账改名后 Guard 的 `ACTIVE_LEDGER_BASE_COMMIT` 仍指向旧路径，历史基准读取不到新文件。
- **本批源码改进**：新增按 task generation / item / engine 严格隔离、最多保留 8 次的不可变 Engine Run attempt history；聚合器拒绝跨任务混合与同引擎多 attempt 重复计数；取消发生在可能已交接上传之后时保留 `handoff-uncertain`，不误判为可安全重试；Gallery retry 事务要求写后 readback，重新计算 committed manifest 并核对哈希/计数；引擎提示与品牌汇总显示运行态、历史尝试数和证据摘要。
- **门禁迁移**：将 Guard 的活动台账历史基准切换至首次采用新路径的提交 `5cec00f4ae2c7463fdd0a75837e28cf60e98e9d6`；同步本批生产源码、CJS 和 UI 的精确 Blob pin。
- **验证状态**：新增行为与集成断言随本提交进入 CI，状态 `CI_PENDING`；旧 Run 保留原 FAIL，不追溯改写。若 committed manifest readback 不一致，retry 不得回报成功。
- **实机边界**：Windows Chrome 多站真实上传、真实崩溃/重启恢复、Native Host 安装通信仍 NOT_RUN；I01–I12 保持原 adjudication。

---

## 2026-12-25｜PR102-BATCH-115｜多引擎批次门禁身份修复与行为闭环推进

- **基线**：PR #102 HEAD `efdabd5176bdb8662a0ccb4cca1c4bb75d90ac15`；本条记录按实际失败 Run 与当前分支重新对齐。
- **CI 事实**：Workflow syntax audit Run `51736732543` SUCCESS；Main V4 initial integration admission Run `51736732671` FAIL；Download evidence consistency Run `51736732519` FAIL。日志定位两类问题：Main Integration Guard 的 supplemental/authorized map 对 `tests/multi-engine-task-runtime.cjs` 保留旧 Blob；cleanup-boundary CJS 仍读取已改名的旧台账路径。
- **已整合修复**：cleanup-boundary CJS 现已引用 `docs/ACTIVE-ACCEPTANCE-001-012.md`（当前 Blob `5ed5af8a1a5466a713c8194f12b372570c9bbbca`）；本轮同步将 Guard 内该多引擎 CJS 的全部旧 pin 更新为当前 Blob `c832e264463305c8d159b3d1f56730d8e74afbc6`。
- **多引擎闭环事实**：现有运行时包含引擎级状态机、上下文匹配、证据引用、状态聚合；现有并发回归已覆盖单引擎失败不阻塞其他任务，以及 MV3 重启后进入显式恢复而不自动重放。尚未由本轮证据证明跨引擎隔离、retry 后提交 manifest 的持久读回、重复提交幂等及用户端恢复操作全链路全部完成，继续开发并补强行为回归。
- **状态**：门禁 pin 修复 `FIXED_CI_PENDING`；之前两个失败 Run 保留 FAIL，不回写历史结果。等待本次新 HEAD 的 CJS、Guard、Main V4、Download Evidence 和 Chromium 复验。
- **实机边界**：Windows Chrome 多站真实上传、真实崩溃/重启恢复、Native Host 安装通信仍 NOT_RUN；I01–I12 保持原 adjudication，不据此核销。

---

## 2026-12-25｜PR102-BATCH-114｜活动台账路径规范化与多引擎 retry 身份回归加固

- **精确源码基线**：PR #102 HEAD `474ae7bd63016a75a563bee1902e3ca453b86b03`；OPEN / DRAFT / 未合并。Source Tree `07389c56e7361aec50a4400024093d3675e045bb`。
- **台账入口修正**：将唯一活动台账从 `docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md` 改名为 `docs/ACTIVE-ACCEPTANCE-001-012.md`；同步仓库 `AGENTS.md`、`CURRENT-BASELINE.md` 与 Main Integration Guard 的路径常量和 Blob pin。历史 RAW、I01–I12、既有批次记录均原样保留。
- **当前 HEAD 源码核对**：`tests/multi-engine-task-runtime.cjs` 中 `background` 声明在首次 `background.includes(...)` 断言之前；`background.js` committed manifest 使用 `engine.id` 生成摘要并绑定 `engineId:engine.id`。本轮未对已正确的生产表达式作无证据改写。
- **防回归加固**：CJS 增加背景源码读取顺序、committed manifest 存在性、digest 引擎身份与 manifest 引擎身份一致、禁止 `engineId:engineId` 未绑定变量的静态断言。
- **本提交验证状态**：源码与引用已按精确 HEAD 核对；新增 CJS 尚待当前提交的完整 CJS/Guard/Main V4/Download Evidence/Workflow Syntax CI 复验，故标记 `CI_PENDING`，不继承旧 HEAD 的通过结果。
- **实机边界**：Windows Chrome 多站真实上传与回执、真实 Worker/浏览器崩溃重启、Native Host 安装通信仍按原台账保持 NOT_RUN；不合并、不发布。

---


## 2026-12-25｜PR102-BATCH-113｜拒绝 manager=done 与非终态 Engine Run 的不一致快照

- **精确基线**：PR #102 HEAD `e6ef7f0f1ffc8410a17eb163e2f532bfee43bb8d`；OPEN / DRAFT / 未合并。
- **边界缺陷**：BATCH109 已处理 manager 非 done，BATCH106 已处理 runtime 的 partial/failed/handoff uncertainty；仍有一类损坏快照：外层 status=done、manager.state=done，但 runtimeVersion=2 的 runtime.state 仍为 queued/preparing/uploading/waiting-result/collecting。旧 attention 集未包含这些 active states，因此任务级汇总与持久索引可能把非终态运行误报为已保存完成。
- **生产修复**：任务中心把 manager=done 但 runtime 不属于 `succeeded/cancelled` 的有效 v2 状态作为 attention；持久索引同时检查 manager v1 非 done 状态，以及 manager v2 done + runtime 非终态。只允许 `succeeded/cancelled` 作为 manager done 下的已解决 runtime；不自动重放。
- **新增反例**：task-center：manager done + runtime collecting => 需人工核对；durable index：manager done + runtime queued/preparing/uploading/waiting-result/collecting/partial/failed/handoff-uncertain/result-timeout/paused/recovering/interrupted => interrupted + requiresUserAction；manager running + runtime succeeded + 外层 done 也必须保持可操作。
- **精确 Blob**：`tasks.js` `fc6bf3d9109f86c7ec4195160b2c4c41046b4387`；`persistent-task-queue.js` `42d32185a6bd8679b1647348ffd238807d571f78`；`tests/main-v4-gallery-retry-generation.cjs` `a112ed1ba396243ea01ff9faa227c117cc8d02ac`；`tests/main-v4-concurrent-engine-recovery.cjs` `8b5ca8b6d325dcb1a19b6108dda2f5643f00c7e9`。
- **状态**：MANAGER_RUNTIME_TERMINAL_CONSISTENCY_FIXED / TASK_CENTER_AND_DURABLE_INDEX_NEGATIVES_ADDED / GUARD_PIN_PENDING / CI_PENDING。
- **实机边界**：Windows Chrome 真实 Google/Bing/Yandex/Pinterest 上传与回传、真实 Worker/浏览器崩溃重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；manager、runtime、gallery 外层状态三层一致性闭合；`NEW_ANTI_PATTERN=NONE`。

---


## 2026-12-25｜PR102-BATCH-112｜当前多引擎状态修复后的全套自动化集成回归

- **精确代码基线**：PR #102 HEAD `7aa6333906fdc47def1215e503ff2336f32e8ac6`；OPEN / DRAFT / 未合并。
- **Main V4 initial integration admission**：Run `51735277037` / Job `159933477068` SUCCESS，37/37 steps。Detail-page/cross-engine provenance、Guard pins、Alpha4 proof replay、CJS differential、Yandex TR receipts、Native Chromium upload file identity、17 Python DOM、Gallery action、B05/B06、两套设置页 unified engine manager、learning/recorder、离线 Chromium popup/gallery、网页提取、书签历史、IndexedDB 下载核验、七界面离线证据全部 PASS。
- **CJS differential**：Artifact `17827589916`，PR merge checkout `66e31dff70007794d45b36c146df6e90a31ebe9a`，baseline `86e8c324f33c45f5d2a85c687bc0ccb59c2d1427`；394/394 PASS、0 FAIL、0 missing。分类：139 retained pass、1 recovered same test、87 changed test pass、167 new test pass；new failure / prior failure open / missing 均为 0。
- **Download evidence consistency regression**：Run `51735277036`；`download-evidence-regression` Job `159934205978` SUCCESS，24/24 steps，包含真实 Chromium（离线 fixture）page extraction/gallery integration 和 Full V4 source admission Guard；`Seven-page V4 UI and offline DOM regression` Job `159934205659` SUCCESS，22/22 steps，七界面离线 Chromium/DOM 与身份截图证据通过。
- **Workflow syntax audit**：Run `51735277048` / Job `159933365848` SUCCESS，6/6 steps。
- **功能继承门禁分离**：同一 Main V4 日志明确 I01–I12 当前全部 `STATUS_NOT_PASS`；这些继承功能仍未验收，不得因 CJS/离线 Chromium 全通过而改成 PASS，也不作为本轮新增状态修复的伪通过。
- **实机边界**：Windows Chrome 真实 Google/Bing/Yandex/Pinterest 上传与结果回传、浏览器真实崩溃/重启后人工恢复、Native Host 安装/协议/本机通信仍 NOT_RUN。当前 CI 的 Chromium 使用离线 fixture，不等于真实站点/Windows Host 验收。
- **交付边界**：PR 保持 Draft / TEST-ONLY；未合并、未发布、未制作安装包。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；本轮修复的任务级状态聚合、持久索引、Engine Run 汇总和下载证据回归均在同一 HEAD 通过；`NEW_ANTI_PATTERN=NONE`。

---


## 2026-12-25｜PR102-BATCH-111｜Engine Run 汇总优先呈现混合失败/部分完成的待处理状态

- **精确基线**：PR #102 HEAD `9bff8bc67eeb089ba002d0c1dbb41b4e520cc6e8`；OPEN / DRAFT / 未合并。
- **聚合缺陷**：`multi-engine-task-runtime.js:summarizeRuns` 原先在 `done>0 || partial>0` 时先返回 `partial`，随后才检查 `needsAttention`；且 needsAttention 未计入 `failed/partial`。因此一个引擎成功、另一个引擎失败/部分完成时，整体状态被压成 partial，attention 计数也漏报。
- **生产修复**：`needsAttention` 纳入 failed/partial；聚合优先级改为全成功→running→全失败→全取消→needs-attention→partial→queued。全失败仍保留明确 `failed` 终态，混合成功/失败则明确为 `needs-attention`。
- **新增反例**：成功+失败 => needs-attention/1；全失败 => failed/needsAttention=1；成功+partial => needs-attention/1；保留成功+queued => partial 的既有语义。
- **精确 Blob**：`multi-engine-task-runtime.js` `cb84782f01407a1e762dbf59fe521f3a824580f2`；`tests/multi-engine-task-runtime.cjs` `dfbb0b87db8ceab9decbd22915b04d6c81ed116c`。
- **状态**：AGGREGATE_ATTENTION_PRIORITY_FIXED / MIXED_OUTCOME_NEGATIVES_ADDED / GUARD_PIN_PENDING / CI_PENDING。
- **实机边界**：Windows Chrome 多站真实上传回执、真实 Worker/浏览器崩溃重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；同时核对 per-engine runtime 与 task aggregate，避免成功兄弟引擎遮蔽失败引擎；`NEW_ANTI_PATTERN=NONE`。

---


## 2026-12-25｜PR102-BATCH-110｜active manager 测试按实际 runtime 阶段标签断言

- **精确基线**：PR #102 HEAD `54c6801ea56aab946a1ccf2c8495bb1ad3b38f88`；OPEN / DRAFT / 未合并。
- **测试修正**：BATCH109 的 active manager 反例中，runtimeVersion=2 且 runtime.state=collecting 时，任务行按有效 runtime 优先展示“采集中”，而不是 manager.state 的“管理器执行中”。将测试标签断言修正为实际 UI 投影；仍同时要求 task-level “需人工核对”，且不得显示“已保存结果”。生产源码不变。
- **测试 Blob**：`tests/main-v4-gallery-retry-generation.cjs` `bd9088869fa7b7b968e901996737ca76b594cbf0`。
- **状态**：FIXTURE_EXPECTATION_ALIGNED_WITH_RUNTIME_PROJECTION / GUARD_PIN_PENDING / CI_PENDING。
- **实机边界**：Windows Chrome 多站真实上传回执、真实 Worker/浏览器崩溃重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；断言 UI 实际优先级，不虚构 manager 标签；`NEW_ANTI_PATTERN=NONE`。

---


## 2026-12-25｜PR102-BATCH-109｜manager 非 done 状态也必须提升为任务级待处理

- **精确基线**：PR #102 HEAD `673f3ca54a4d04ff29a9657effc69d362139e9a2`；OPEN / DRAFT / 未合并。
- **补充缺口**：BATCH106/107 将 runtime attention 状态传播到 task-level summary 后，发现同一聚合仍遗漏有效 `managerJob.state!==done`。例如外层 status=done、manager.state=running、runtime.state=collecting 时，引擎行已显示“管理器执行中”，但任务顶部仍可能落入“已保存结果”分支。
- **生产修复**：引入 `managerNeedsAttention` / `managerAttentionFound`，将每引擎 manager 非 done 状态汇总到 task-level interrupted 判断；外层、manager、runtime 三层状态都不能相互掩盖。
- **新增反例**：外层 status=done，manager state=running，合法 Engine Run v2 state=collecting，任务汇总必须显示“需人工核对”和“管理器执行中”，不得显示“已保存结果”。同步更新静态契约测试，检查 manager/runtime attention 两条传播路径。
- **精确 Blob**：`tasks.js` `2f7da089296bcc744fb8825b727f4b5a699b6bcc`；`tests/main-v4-gallery-retry-generation.cjs` `30fe5176bb441ab2e894ba9cf84634df5f1f592a`；`tests/main-v4-task-download-chain.cjs` `d932a549cf5c574f1e8ed8017da73248e7c326e8`。
- **状态**：MANAGER_RUNTIME_TASK_SUMMARY_ALIGNED / NEGATIVE_CASE_ADDED / GUARD_PIN_PENDING / CI_PENDING。
- **实机边界**：Windows Chrome 多站真实上传回执、真实 Worker/浏览器崩溃重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；对照每引擎行级状态与任务级聚合，避免 manager 与 runtime 两个层级的 attention 漏传；`NEW_ANTI_PATTERN=NONE`。

---


## 2026-12-25｜PR102-BATCH-108｜任务汇总静态回归同步新 attention 聚合实现

- **精确基线**：PR #102 HEAD `51431f1347f17438bc1a7f23c5188bdc046aaef5`；OPEN / DRAFT / 未合并。
- **回归发现**：完整 CJS Artifact `17827982792`（merge checkout `00aa07132bce3ea97600a037e9469dbc68d3dfb2`）为 394 项 393 PASS / 1 FAIL；唯一失败 `tests/main-v4-task-download-chain.cjs:106`。旧静态断言硬编码 `runtimeIdentityMismatch||Boolean(runtimeValid&&attentionStates.has(runtime.state))`，与 BATCH106 将同一逻辑提取为 `runtimeNeedsAttention` 并新增 task-level `runtimeAttentionFound` 的生产实现不一致。
- **修正**：静态回归改为同时要求 `runtimeIdentityMismatch||runtimeNeedsAttention` 和 `runtimeIdentityMismatchFound||runtimeAttentionFound`，验证引擎级和任务级两个传播点，不再绑定旧实现的表达式形态。
- **测试 Blob**：`tests/main-v4-task-download-chain.cjs` `76e711e2fc43b830240c6c5f649df857ebcac481`。
- **状态**：STATIC_CONTRACT_UPDATED / SOURCE_SEMANTICS_UNCHANGED / GUARD_PIN_PENDING / CI_PENDING。
- **实机边界**：Windows Chrome 多站真实上传回执、真实 Worker/浏览器崩溃重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；静态断言验证行为传播契约而非冻结实现表达式；`NEW_ANTI_PATTERN=NONE`。

---


## 2026-12-25｜PR102-BATCH-107｜持久任务索引同步 Engine Run v2 的待核验状态

- **精确基线**：PR #102 HEAD `f2310ddacbac03a98507047767b632f9ef3e74d8`；OPEN / DRAFT / 未合并。
- **补充缺口**：BATCH106 修正任务中心 task-level 汇总后，持久任务索引 `galleryInput` 仍只检查外层 engine status。若 manager.state/外层 status 已是 `done`，但有效 v2 runtime 仍是 `partial/failed/handoff-uncertain/result-timeout/paused/recovering/interrupted`，durable index 可能继续写 `done`，与任务中心显示的人工核对状态不一致。
- **生产修复**：`galleryInput` 在外层 terminal status 之外，额外检查 `managerJob.runtimeVersion===2` 的 runtime attention state；命中即写 `interrupted + requiresUserAction=true`。仅 v2 runtime 触发该分支，legacy runtime 不被误读为新契约。仍然不授予自动重放权限。
- **新增反例**：manager/外层状态均 done，runtimeVersion=2，逐一注入 partial、failed、handoff-uncertain、result-timeout、paused、recovering、interrupted，持久索引必须保持可操作；runtimeVersion=1 的旧数据保持兼容。
- **精确 Blob**：`persistent-task-queue.js` `c3259adc2e5fb1e3810e3d1b642cd6fcc26753b8`；`tests/main-v4-concurrent-engine-recovery.cjs` `dab9db81ec0b931eda7678b25a3d1628ad5bc5b3`。
- **状态**：DURABLE_INDEX_RUNTIME_ATTENTION_BOUND / LEGACY_COMPATIBILITY_TESTED / GUARD_PIN_PENDING / CI_PENDING。
- **实机边界**：Windows Chrome 多站真实上传回执、真实 Worker/浏览器崩溃重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；统一 task-center 与 durable index 的 v2 runtime attention 投影，同时隔离 legacy schema；`NEW_ANTI_PATTERN=NONE`。

---


## 2026-12-25｜PR102-BATCH-106｜任务级汇总不得覆盖 Engine Run 的失败/待核验状态

- **精确基线**：PR #102 HEAD `940c7caa9098bdd1be6d7b082b325154c95ccf20`；OPEN / DRAFT / 未合并。
- **生产缺陷**：`tasks.js:galleryRecoveryDetail` 的引擎行已把有效 Engine Run 的 `partial/failed/handoff-uncertain/result-timeout/paused/recovering/interrupted` 显示为待处理；但 task-level `interrupted` 汇总只检查外层 engine status、checkpoint 和 runtime identity mismatch，没有汇总合法 runtime 的 attention state。若外层状态和 managerJob.state 已是 `done`，runtime 却是 `partial` 或 `handoff-uncertain`，任务顶部可能仍显示“已保存结果”，掩盖行级待核验状态。
- **生产修复**：在遍历每个引擎时记录 `runtimeAttentionFound`，并将其纳入 task-level manual-review 汇总；行级与任务级统一使用同一组 `attentionStates`。合法完成的 `succeeded` runtime 不受影响。
- **新增反例**：以身份完整、manager state=done、外层 status=done 的有效 runtimeSnapshot 为基线，分别把 runtime.state 改为 `partial`、`handoff-uncertain`、`failed`；三种情况都必须显示“需人工核对”，不得出现“已保存结果”，且保留对应引擎阶段标签。
- **精确 Blob**：`tasks.js` `224ab382b1e1389be687050251a59f5c9d240a95`；`tests/main-v4-gallery-retry-generation.cjs` `76addd0e2818cc993cf3b0d0f99ca2792e989ad4`。
- **状态**：SOURCE_PATCHED / TASK_LEVEL_NEGATIVE_TESTS_ADDED / GUARD_PIN_PENDING / CI_PENDING。
- **实机边界**：Windows Chrome 多站真实上传回执、真实 Worker/浏览器崩溃重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；同时检查引擎行级 projection 与任务级聚合，防止终态 manager 标签覆盖未解决 Engine Run；`NEW_ANTI_PATTERN=NONE`。

---


## 2026-12-25｜PR102-BATCH-105｜失败终态的旧测试预期改为显式人工恢复

- **精确基线**：PR #102 HEAD `a2364be52cb079e1ed4d88e797fd73b5ae0fa1c0`；OPEN / DRAFT / 未合并。
- **失败证据**：Run `51733082976` 的完整 CJS differential Artifact `17827103788`，394 项中 393 PASS / 1 FAIL / 0 missing。唯一失败 `tests/gallery-retry-queue.cjs:210`：旧断言把“失败引擎不会自动重放”与“任务索引应标 done”混为一谈；生产映射改为 `interrupted + requiresUserAction=true` 后，该旧断言仍期待 done。失败不是自动重放，也不是生产状态机回归。
- **修正**：测试改为断言 failed terminal engine 保持 `interrupted`、`requiresUserAction=true`、`GALLERY_INTERRUPTED:UNKNOWN`，同时明确任务索引只是恢复入口，失败引擎不会自动重放；保留已有显式用户操作门禁测试。没有回退或放宽 BATCH104 的生产修复。
- **测试 Blob**：`tests/gallery-retry-queue.cjs` `9c3bc3a0518ad0f73d47d8c0924e7092adddd3a8`。
- **状态**：LEGACY_EXPECTATION_CORRECTED / GUARD_PIN_PENDING / CI_PENDING；新 HEAD 重跑 Main V4、Download Evidence、Workflow Syntax。
- **实机边界**：Windows Chrome 多站上传回执、真实 Worker/浏览器崩溃重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；区分“terminal、不自动重放”与“任务可被隐藏为 done”，保持失败结果可见且恢复需用户授权；`NEW_ANTI_PATTERN=NONE`。

---


## 2026-12-25｜PR102-BATCH-104｜持久任务索引不得把失败/部分成功误收束为已完成

- **精确代码基线**：PR #102 HEAD `f4b46621235ca8ae1b5a9bd4be803d956eba5ca5`；OPEN / DRAFT / 未合并。
- **缺陷与根因**：`persistent-task-queue.js:galleryInput` 把 `partial`、`failed` 同列为 terminal，并只把 `interrupted` 识别为需人工操作；但 `tasks.js:galleryRecoveryDetail` 已将 `partial`、`failed` 纳入 attentionStates。于是一个引擎失败、另一个引擎成功的多引擎任务，持久任务索引可能写成 `done / requiresUserAction=false`，与任务中心的“需人工核对/重试”语义冲突，用户可能从恢复入口看不到待处理状态。
- **生产修复**：gallery index 的 resolved terminal 集合仅保留 `done/success/no-results/cancelled/skipped`；`partial`、`failed` 与未知/进行中状态一律进入 `interrupted` + `requiresUserAction=true`。不触发自动重放、不改变图库原始任务或引擎运行状态。
- **新增反例**：在现有 `tests/main-v4-concurrent-engine-recovery.cjs` 增加 galleryInput 契约测试，覆盖 failed、partial、interrupted、pending、searching、continuing、verification-required、done+failed 混合状态，以及 done/success/no-results/cancelled/skipped 的正常终态。
- **精确 Blob**：`persistent-task-queue.js` `1f2f4396a6722140b2cd1ee54cd74ce4c28096ab`；`tests/main-v4-concurrent-engine-recovery.cjs` `b1ba49a9f67a0e4065c928aeb3538e691be3704a`。
- **状态**：SOURCE_PATCHED / NEGATIVE_AND_POSITIVE_TESTS_ADDED / GUARD_PIN_PENDING / CI_PENDING。
- **实机边界**：Windows Chrome 多站真实上传回执、真实 Worker/浏览器崩溃重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；统一 task-center 与 durable index 的 terminal/attention 语义，避免一个模块已失败、另一个模块误标 done；`NEW_ANTI_PATTERN=NONE`。

---

## 2026-12-25｜PR102-BATCH-103｜BATCH99–102 当前 HEAD 集成回归验收结果

- **精确 PR 基线**：`a49cbc95e07c94da0c967abe48fd79128f0da3a9`；PR #102 OPEN / DRAFT / 未合并。
- **Main V4 initial integration admission**：Run `51729068191` / Job `159913599033` SUCCESS，37/37 steps。detail-page/cross-engine provenance、Guard authorized pins、Alpha4 exact proof replay、CJS differential、Yandex TR 专项、Native Chromium 上传文件身份、17 Python DOM、Gallery 8-action、B05/B06、两套 settings 页统一 engine manager、learning/recorder、离线 Chromium popup/gallery、网页提取事务、书签历史、IndexedDB 下载核验及七界面离线证据均 PASS。
- **完整 CJS differential**：Artifact `17826960068`，merge checkout `16727ace25c188be7ec415dcbb901c868bdaa7ce`，baseline `86e8c324f33c45f5d2a85c687bc0ccb59c2d1427`；394/394 PASS、0 FAIL、0 missing。分类：139 retained pass、1 recovered same test、87 changed test pass、167 new test pass；new failure / prior failure open / missing 均为 0。
- **Download evidence consistency**：Run `51729068096`：
  - `download-evidence-regression` Job `159913826021` SUCCESS，24/24 steps；包含 generation-scoped Worker recovery、atomic download ledger、original-byte SHA-256、disk evidence、gallery recovery、cross-session pagination、fair scheduler、original-byte contract、real offline Chromium extraction/gallery integration、full source admission Guard。
  - `Seven-page V4 UI and offline DOM regression` Job `159913826293` SUCCESS，22/22 steps；包含两套 settings engine manager、eight-stage learning、four-panel flow、offline Chromium popup/gallery、Native Chromium webpage extraction、bookmark/history/download verification、七张离线视觉证据身份核对。
- **Workflow Syntax Audit**：Run `51729068077` / actionlint SUCCESS，6/6 steps。
- **源码与 Guard 身份**：本条记录只汇总上述精确 HEAD 的 CI 结果；下一提交更新本条台账与 Guard pin 后必须对新 HEAD 重新跑 CI，不能把本记录外推到后续 HEAD。
- **产品验收边界**：本轮完成自动化/离线 Chromium 集成闭环；Windows Chrome 实机安装/升级/权限、Google/Pinterest/Yandex/Bing 多地区真实上传与结果页回执、真实浏览器/Worker 崩溃重启恢复、Native Host Windows 构建安装/通信仍 NOT_RUN。故“自动化集成回归通过”不等于“真实环境产品闭环完成”。PR 继续 DRAFT，不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；以 artifact + 具体 job/step 证据更新当前状态；`NEW_ANTI_PATTERN=NONE`。

---

## 2026-12-25｜PR102-BATCH-102｜修正恢复摘要测试 helper slice 与注入变量重名

- **基线**：PR #102 HEAD f2d015408bc5a8c5e36ef465e930e1cf24402a4e；OPEN / DRAFT / 未合并。
- **失败证据**：Download Evidence Run 51728746012 / Job 159912787901 的 `Page extraction, detail relations and cross-session pagination regression`，Node 20.20.2 抛 `SyntaxError: Identifier 'GALLERY_RECOVERY_PHASE_LABELS' has already been declared`。原因是 helper slice 起点仍从 phase-label declaration 开始，同时 new Function 又把同名标识符作为参数注入。
- **修复**：helper slice 起点改为 `GALLERY_ENGINE_RUN_STATE_LABELS`，让 `GALLERY_RECOVERY_PHASE_LABELS` 只由单独提取的生产常量注入；新增 `helperStart >= phaseLabelEnd` 边界断言，防止重复声明回归。
- **测试 Blob**：`tests/main-v4-retry-final-write-fence.cjs` `b943a061b78d1577cae523880a0b32adc37a55e3`。
- **状态**：TEST_FIXTURE_BOUNDARY_FIXED / GUARD_PIN_PENDING / CI_PENDING；新 HEAD 重跑 Main V4、Download Evidence。
- **此前证据**：同一 Download Evidence Job 的跨模块下载/原字节校验、Task DB 事务、图库恢复存储均通过；失败只发生在 task-center helper 动态装配。
- **未完成**：Windows Chrome 实际上传回执、真实 Worker/浏览器崩溃重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-101｜修复任务中心回归夹具阶段标签与身份不匹配预期

- **精确基线**：PR #102 HEAD 5dd1b944193b607750d028b7e973ad06427ae276；OPEN / DRAFT / 未合并。
- **失败证据**：Main V4 Run 51728221052 / Job 159910850156 的 CJS differential artifact 17825468469：394 项 392 PASS / 2 FAIL / 0 missing。失败 A：`main-v4-gallery-retry-generation.cjs:167` 仍期待跨引擎 runtime identity mismatch 显示“已保存结果”，与 BATCH99 的 task-level manual-review 生产行为冲突。失败 B：`main-v4-retry-final-write-fence.cjs:170` fixture 给 `GALLERY_RECOVERY_PHASE_LABELS` 注入空对象，导致合法的 `upload-handoff-pending/navigation-pending` 阶段被拒绝。
- **修复**：
  - gallery generation 测试改为要求“需人工核对 + 身份不匹配”，且不得出现“已保存结果”，保持生产 fail-closed 语义。
  - retry final-write 测试从 `tasks.js` 精确提取生产 `GALLERY_RECOVERY_PHASE_LABELS` 声明，并注入到动态构造的 `galleryRecoveryDetail`；不复制/硬编码阶段白名单。
- **精确测试 Blob**：`tests/main-v4-retry-final-write-fence.cjs` `79fcab05a1920181cdc4017adb98ddfb12f7e520`；`tests/main-v4-gallery-retry-generation.cjs` `efd555fa11ff600e2e842732c148a493c3ec53be`。
- **状态**：TEST_FIXTURES_CORRECTED / GUARD_PIN_PENDING / CI_PENDING。新 HEAD 需要重跑 Main V4、Download Evidence、Workflow Syntax。
- **已证实**：同一 Run 的 detail-page/cross-engine 前置步骤失败后，Alpha4 replay 与 Guard 仍 SUCCESS；CJS differential 394 项 392/394，两个失败都为 task-center fixture 与已更新身份/阶段契约不一致。
- **未完成**：Windows Chrome 多站真实上传回执、Worker/浏览器真实崩溃重启、Native Host 安装/通信仍 NOT_RUN；不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；不放宽产品身份门禁，只修正测试预期与生产标签注入；`NEW_ANTI_PATTERN=NONE`。

---

## 2026-12-25｜PR102-BATCH-101｜恢复摘要测试加载真实阶段标签常量

- **精确基线**：PR #102 HEAD `0ced20dcdb61ce8741bee1d409da98a69b053247`；OPEN / DRAFT / 未合并。
- **失败根因复核**：BATCH100 的 fixture 虽然恢复了 `galleryRecoveryDetail` 函数，但以空对象注入 `GALLERY_RECOVERY_PHASE_LABELS`，会使合法 checkpoint phase 无法映射，掩盖阶段显示测试；这不是生产 UI 的阶段标签行为。
- **修复**：两个动态 task-center 测试均从真实 `tasks.js` 的 `GALLERY_RECOVERY_PHASE_LABELS` 开始提取，包含 state labels、phase labels、Engine Run identity helper 和 `galleryRecoveryDetail`，不再传空标签映射。保留隐私脱敏、generation fence、跨引擎 checkpoint、Engine Run ID/itemIndex mismatch、证据摘要和人工核对状态断言。
- **测试 Blob**：`tests/main-v4-gallery-retry-generation.cjs` `b7181f255495fdb8d103d5dbb80b8291bf9c8f71`；`tests/main-v4-retry-final-write-fence.cjs` `9e39b3b92ced97fe276708da82255b7e44f08c1b`。
- **状态**：RECOVERY_LABEL_FIXTURE_BOUND_TO_REAL_CONSTANTS / GUARD_PIN_PENDING / CI_PENDING。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；动态 UI 测试不再用空标签映射替代生产标签；`NEW_ANTI_PATTERN=NONE`。
- **未完成**：Windows Chrome 实机、多站上传/回执、Worker/浏览器 crash-restart、Native Host 安装通信仍 NOT_RUN；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-100｜修复恢复摘要 fixture 缺少阶段标签依赖

- **精确基线**：PR #102 HEAD c3e0af9cecf284d8cc832f0cf7c12a23a8ac2574；OPEN / DRAFT / 未合并。
- **失败证据**：Main V4 Run 51727897848 / Job 159909831418 执行 `tests/main-v4-retry-final-write-fence.cjs` 时，在 `galleryRecoveryDetail` 首次调用抛 `ReferenceError: GALLERY_RECOVERY_PHASE_LABELS is not defined`。同一 Job 的 detail-page/cross-engine 29/29 断言通过；Guard 另报 supplemental pin SHA 格式错误，随后确认是前一台账 SHA 写入 Guard 时少了末位字符。
- **修复**：恢复摘要 fixture 的动态函数构造改为显式注入 `GALLERY_RECOVERY_PHASE_LABELS`（空映射 fixture），不再依赖真实 UI 模块的闭包全局变量；生产函数和阶段校验不变。同步该测试 Blob pin。
- **测试 Blob**：`tests/main-v4-retry-final-write-fence.cjs` `90391c968a5e6dcf73cc04a0424b448b030d9552`。
- **状态**：TEST_FIXTURE_PATCHED / GUARD_PIN_PENDING / CI_PENDING；新 HEAD 必须重跑 Main V4 与 Download Evidence。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；根据完整 Node 堆栈补齐唯一缺失依赖，不 stub 生产阶段行为；`NEW_ANTI_PATTERN=NONE`。
- **边界**：Windows Chrome、多站真实上传回执、Worker/浏览器真实重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-99｜身份不匹配必须提升为任务级人工核对状态

- **精确基线**：PR #102 HEAD `973e54767e9f79d8b21ed9e05559ad467d75137d`；OPEN / DRAFT / 未合并。
- **CI 证据**：Run `51727136380` 的 CJS differential `394` 项 `392 PASS / 2 FAIL / 0 missing`。一项是 gallery retry generation 旧 fixture 未提供新契约必需的 `itemIndex/engineRunId`；另一项是 retry final-write 的 task-center helper 提取范围在新 helper 插入后提前终止。BATCH98 已修正两个测试合同。
- **补充发现**：BATCH98 将 v2 runtime 身份不匹配纳入每引擎 row 的 `interrupted` 和“身份不匹配 · 证据待核对”阶段，但 task 级顶部状态汇总仍只检查 snapshot.running、engine status 和 recoveryCheckpoint；因此单纯的 v2 identity mismatch 可能显示在行内，同时顶部仍写“已保存结果”。
- **生产修复**：累计 `runtimeIdentityMismatchFound`，并纳入 task-level `interrupted` 汇总。任何 manager 已声明 runtimeVersion=2、但 engineRunId/itemIndex/task/attempt 等身份不匹配的任务，整体都显示“需人工核对”，不再显示“已保存结果”。
- **新增反例**：以有效 runtimeSnapshot 为基线，只替换 manager runtime 的 engineRunId；必须显示“需人工核对”和“身份不匹配”，且不能包含“已保存结果”。同时把合法 gallery fixture 补齐 itemIndex=null 与 engineRunId。
- **精确 Blob**：`tasks.js` `473b5b785d594273cfdbbf5a4bdcdc11194ba9f5`；`tests/main-v4-gallery-retry-generation.cjs` `aa4208c0ec507a3dc8cf40501bda296c64ef9229`。
- **状态**：TASK_LEVEL_FAIL_CLOSED / NEGATIVE_TEST_ADDED / GUARD_PIN_PENDING / CI_PENDING。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；检查行级与 task-level 两层 UI projection，避免局部警告被总状态覆盖；`NEW_ANTI_PATTERN=NONE`。
- **未完成**：Windows Chrome 实机、多站真实上传回执、Worker/浏览器崩溃恢复、Native Host 安装通信仍 NOT_RUN；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-99｜结果 manifest 按 attempt 精确筛选，隔离历史 attempt 卡片

- **精确基线**：PR #102 HEAD 3764d2136c753bf7904c926fbe46fd5bdbba29b7；OPEN / DRAFT / 未合并。
- **缺陷**：`digestEngineResultManifest` 遍历同一 engine 的全部 Gallery cards，并要求每张卡都带当前 attempt context。图库保留跨重试的同一资源卡时，其 `engineRunContexts` 合法地同时含旧/新 attempt；只属于旧 attempt 的历史卡则不应进入新 attempt manifest。原实现会因历史卡缺少当前 attempt 而抛 `ENGINE_RESULT_MANIFEST_CONTEXT_MISMATCH`，使 live publish / retry publish 被历史结果阻断；若直接放宽校验又会污染 manifest。
- **修复**：manifest 行只选择同时满足 engineId 且 `engineRunContexts` 包含精确当前 context 的卡片；合并跨 attempt 的同一资源卡会保留在当前 manifest（因其确实包含当前 attempt），仅旧 attempt 的卡被排除。helper 仍按规范化 context 生成摘要，不信任 URL/来源输入补写身份。
- **新增反例**：同一输入混合“run1+run2 共用卡”“仅 run1 旧卡”“仅 run2 新卡”；run2 manifest 只包含前两种中带 run2 的卡，旧卡被排除。测试 Blob `tests/cross-engine-source-provenance.cjs` `57b84d5432a8a18ca7498a1cfd1031b792996d7d`；生产 Blob `background.js` `01696f8327eca763256ec4f40349fca58ae80a9e`。
- **状态**：SOURCE_PATCHED / NEGATIVE_TEST_ADDED / GUARD_PIN_PENDING / CI_PENDING；必须对新 HEAD 重跑 Main V4、Download Evidence、Workflow Syntax。
- **证据边界**：manifest 仍是元数据摘要，不是原图字节 SHA 或站点 ACK；下载账本的原字节和磁盘验证仍是独立后续证据。
- **实机**：Windows Chrome、真实 Google/Pinterest/Yandex/Bing 上传与回执、真实 Worker/Chrome 崩溃重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；按 attempt 语义筛选而非简单放宽完整性约束；`NEW_ANTI_PATTERN=NONE`。

---

## 2026-12-25｜PR102-BATCH-98｜任务中心证据摘要与恢复面板测试同步

- **精确基线**：PR #102 HEAD `1aa8f5e53a2a56cdc3ce3992918efd3fda6c0641`；OPEN / DRAFT / 未合并。
- **CI 证据**：Run `51727136380` 的 CJS differential `394` 项中 `392 PASS / 2 FAIL / 0 missing`。失败分别是 `main-v4-gallery-retry-generation.cjs` 对旧“证据链 1 项”显示字符串的断言，以及 `main-v4-retry-final-write-fence.cjs` 的恢复摘要 helper 提取器在新增身份 helper 后提前截断。
- **修复**：
  - Gallery retry generation 断言改为验证“证据链 1 项 [kind:digest-prefix]”新 UI 合同，同时继续验证状态和页面身份绑定。
  - retry final-write 的恢复摘要 fixture 按真实函数边界从 `GALLERY_ENGINE_RUN_STATE_LABELS` 提取到 `refreshDownloadDiskEvidence` 之前，完整包含状态标签、阶段标签、Engine Run identity helper 和 `galleryRecoveryDetail`，不再被新增 helper 的右花括号截断。
- **测试 Blob**：`tests/main-v4-gallery-retry-generation.cjs` `3e7cc0f81bf4984b6b435e345acc7d9beec2fce6`；`tests/main-v4-retry-final-write-fence.cjs` `95b1948c4283a1ae339c37db3061aaa94d237bdf`。
- **状态**：UI_TEST_CONTRACTS_UPDATED / GUARD_PIN_PENDING / CI_PENDING；新 HEAD 重跑 Main V4 与 Download Evidence。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；按 CJS artifact 中两个具体失败分别修复断言与提取边界；`NEW_ANTI_PATTERN=NONE`。
- **未完成**：Windows Chrome 实机和 Native Host 仍 NOT_RUN；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-97｜任务中心严格校验 Engine Run 身份并展示证据摘要

- **精确基线**：PR #102 HEAD `8496cdea8ec67722abe228802fe7e11b90da8fce`；OPEN / DRAFT / 未合并。
- **发现的 UI 缺口**：`galleryRecoveryDetail` 对 runtime 只比较 task、generation、engine、attempt、manager 和 region，漏检 `engineRunId` 与 `itemIndex`；且当 manager 已声明 runtimeVersion=2 但 runtime 身份不匹配时，旧逻辑可能把它静默跳过，仍显示普通“已保存结果”。
- **修复**：
  - 抽出纯函数 `galleryEngineRunIdentityMatches`，要求 manager/runtime 的 engineRunId 与 itemIndex 同时匹配，并继续核验 task/createdAt/engine/attempt/manager/generation/region。
  - v2 manager 声明存在但 runtime 不匹配时，明确显示“身份不匹配 · 证据待核对”，纳入人工核对队列，不再静默隐藏。
  - 任务中心从合法 evidenceRefs 展示最多两个 evidence kind + SHA-256 前缀，并显示剩余数量，用户可以辨认 source/staged/committed/upload/download 等证据链类型，而非只有一个总数。
- **新增测试**：有效 identity 接受；foreign Engine Run ID 拒绝；foreign itemIndex 拒绝；身份不匹配必须进入人工核对；证据 kind/digest 前缀必须显示。
- **精确 Blob**：`tasks.js` `ea807abd2a93cf523ed50cfa52211b4bfd0b36fd`；`tests/main-v4-task-download-chain.cjs` `7c63d4cc4d32ed68f9cb4e36048cb98ccb675a8b`。Guard pins 待同步。
- **状态**：TASK_UI_IDENTITY_HARDENED / EVIDENCE_SUMMARY_EXPOSED / GUARD_PIN_PENDING / CI_PENDING。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；把 manager/runtime 投影核验扩展到完整 identity，避免 UI fail-open；`NEW_ANTI_PATTERN=NONE`。
- **未完成**：Windows Chrome 多站实机、真实上传回执、浏览器/Worker crash-restart、Native Host 安装通信仍 NOT_RUN；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-96｜retry final-write 12 场景提供匹配的历史 Engine Run

- **精确基线**：PR #102 HEAD `7bd176c44493734e9c31e7f035aaeb16d5d6c3ee`；OPEN / DRAFT / 未合并。
- **失败证据**：Download Evidence Run `51725692777` / Job `159902728123` 的日志：`main-v4-retry-final-write-fence.cjs` 12 场景仅 1 PASS；其余 stable、initial/staged/commit/failure generation/lease、normal-failure、commit-document/pending 均因 `ENGINE_RUN_CONTEXT_MANAGER_MISMATCH` 被拒绝。
- **根因**：该测试的 `retryLiveEngine` VM fixture 仍用孤立图库状态 `engineStatuses.E={status:"done"}`，没有 `managerJob.runtimeVersion=2` 和同 task/generation/engine 的 Engine Run v2 runtime。生产 retry 入口按新增身份契约拒绝无来源的重试，属于 fixture 不再符合真实任务合同，不是放宽生产身份门禁的理由。
- **修复**：为 E 引擎建立 task=T、createdAt=1、itemIndex=null、attempt/manager/generation/engineRunId 全匹配的真实 Engine Run v2；按 queued→preparing→uploading→waiting-result→collecting→succeeded 建立历史 runtime，并把同一身份写入 managerJob。所有 12 个 CAS/final-write 场景复用这份真实先前任务身份；generation/lease fault 仍在后续写入阶段触发。
- **测试 Blob**：`tests/main-v4-retry-final-write-fence.cjs` `3483c44d90535e1c26d594f9a96cdebb942271ef`。
- **状态**：RETRY_FIXTURE_IDENTITY_BOUND / GUARD_PIN_PENDING / CI_PENDING；新 HEAD 重跑 Main V4、Download Evidence、Workflow Syntax。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；保持生产 fail-closed 语义，用真实 manager/runtime fixture 替代孤立任务；`NEW_ANTI_PATTERN=NONE`。
- **未完成**：Windows Chrome 真实重试/多站回执、Worker/浏览器崩溃恢复、Native Host 安装通信仍 NOT_RUN；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-95｜retry final-write helper 提取修正转义后的换行边界

- **精确基线**：PR #102 HEAD `b17c2fb7630544fab20faf390d3d32e9be032489`；OPEN / DRAFT / 未合并。
- **失败证据**：Download Evidence Run `51725312650` / Job `159901702585`，步骤 `Page extraction, detail relations and cross-session pagination regression`。详情页 29/29、图库导航/取消等前置断言均通过；随后 `main-v4-retry-final-write-fence.cjs` 在 fixture 构建时报 `Engine Run context/manifest helper boundary missing`。
- **根因**：BATCH91 的动态 helper 提取器在 JS 源码字符串中把换行写成双重转义 `\\n`，运行时搜索的是字面反斜线+n，而生产源码中实际为换行符，故 `manifestHelperEnd` 得到 -1。retry manager 本身尚未执行到失败点。
- **修复**：把测试中的五处双重转义换行统一改为单层 JS 转义，确保按真实函数边界提取 `normalizeEngineRunContext` 到 `appendEngineImageBatch` 之前的 helper 段；保留四个独立 retry harness 的生产 helper 注入与所有 final-write / CAS 断言。
- **测试 Blob**：`tests/main-v4-retry-final-write-fence.cjs` `7b497055dd400c3bfaa2cbbcdc224ed7ca30e769`。
- **状态**：FIXTURE_NEWLINE_BOUNDARY_FIXED / GUARD_PIN_PENDING / CI_PENDING。新 HEAD 重跑 Main V4 与 Download Evidence。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；从实际日志确认动态提取边界未命中后修正字符串层级；`NEW_ANTI_PATTERN=NONE`。
- **未完成**：Windows Chrome 实机、多站真实上传/下载回执、浏览器/Worker 崩溃恢复、Native Host 安装通信仍 NOT_RUN；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-94｜单行 attempt 混合负向测试使用规范化 manifest 顺序

- **基线**：PR #102 HEAD `4192165ebdbb1f452c4f7fa34ac3e8f1ae421d7d`；OPEN / DRAFT / 未合并。
- **测试失败证据**：Download Evidence Run `51724964723` / Job `159900721397`，步骤 `Atomic download ledger and original-byte verification` 中，唯一失败为新增的“source identity fields must all resolve to one manifest row”负向用例；生产 validator 已执行单行联合匹配。
- **根因**：测试构造了两行合法 attempt manifest，但直接按创建顺序 `[context, mixedContext]` 序列化；生产 `validSourceRunManifest` 合同要求按 attemptId / engineRunId 规范排序，测试在到达联合绑定断言前先因非规范顺序触发 `INVALID_SOURCE_RUN_CONTEXT_MANIFEST`，而用例只捕获预期的 `INVALID_SOURCE_RUN_CONTEXT_BINDING`。
- **修复**：负向测试先按 `attemptId.localeCompare`、再按 `engineRunId.localeCompare` 排序并序列化；仍保留 attempt A + manager B 的混合身份输入，确认它通过 manifest 结构校验后，必须被单行联合绑定规则拒绝。没有修改或放宽生产 validator。
- **测试 Blob**：`tests/main-v4-download-verification-atomic-joint.cjs` `0992ae88e422ba4e58d6c0d4c156a2c3281ba8de`。
- **状态**：NEGATIVE_FIXTURE_CANONICALIZED / GUARD_PIN_PENDING / CI_PENDING；新 HEAD 必须重跑 Download Evidence、Main V4、Workflow Syntax。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；先确保负向样本满足上层 schema，再断言目标安全门禁；`NEW_ANTI_PATTERN=NONE`。
- **仍 NOT_RUN**：真实 Windows Chrome 多站上传/下载/磁盘核验、Worker/浏览器崩溃恢复、Native Host 安装通信；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-93｜来源 manifest 的 attempt 字段必须来自同一行

- **精确基线**：PR #102 HEAD `4845a2c47d0e1d671b4be275a8ed537a050a7437`；OPEN / DRAFT / 未合并。
- **发现的生产缺口**：`download-ledger.validateSourceRunFields` 对 `sourceAttemptId`、Engine Run ID、manager task/generation、region、itemIndex 分别执行 `rows.some(...)`。多 attempt manifest 允许同一 task/engine/item scope 下存在多行，因此恶意或损坏的下载记录可从 attempt A 取 `sourceAttemptId`，从 attempt B 取 managerTaskId/generation；每个字段分别存在就能通过，组合身份却从未真实存在。
- **生产修复**：先收集记录中实际提供的来源绑定字段，再要求 `rows.some(row => supplied.every(([field,key]) => row[key]===out[field]))`，即所有来源字段必须同时匹配同一条规范化 manifest row。未提供的可选 legacy 字段仍兼容；不会把字段从不同 attempt 拼成一个身份。
- **新增反例**：两行同 task/generation/engine/item、不同 attempt/manager/generation 的合法 manifest；构造混合来源记录（attempt A + manager B），尽管每个值分别出现在 manifest 中，仍必须抛 `INVALID_SOURCE_RUN_CONTEXT_BINDING`。
- **精确 Blob**：`download-ledger.js` `38b0ef24eeb4964d6ee3b7d0229c3aa8111d4c52`；`tests/main-v4-download-verification-atomic-joint.cjs` `c6318c5a5036d0d55935051ed9971deccf361a61`。Guard pins 与本条台账 pin 待同步。
- **状态**：SOURCE_PATCHED / MIXED_ATTEMPT_NEGATIVE_TEST_ADDED / GUARD_PIN_PENDING / CI_PENDING。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；把分字段存在性提升为单行联合身份约束；`NEW_ANTI_PATTERN=NONE`。
- **未完成**：真实 Windows Chrome 下载/磁盘核验、多站上传与回执、浏览器/Worker crash-restart、Native Host 安装通信仍 NOT_RUN；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-92｜磁盘核验回执必须持续绑定原始 Engine Run 来源上下文

- **精确基线**：PR #102 HEAD `571116000c9d586c1c8b3a63d18b5a0cc4fdd0ea`；OPEN / DRAFT / 未合并。
- **发现的生产缺口**：`download-ledger.putCheck` 在写入时已把 verification receipt 绑定 `sourceRunContextManifest`、digest、attempt/engine/manager/region/generation 等字段；但 `quality-core.currentVerification(check, record)` 在后续读取时只重验文件尺寸/字节/原图 SHA 与 task/result/engine 等字段，未将 check 的来源上下文与当前下载 attempt 行比较。若下载记录后来被合法重写成另一份自洽 Engine Run manifest，旧磁盘核验回执可能仍被 `summarize` 显示为 verified。
- **生产修复**：在任何强/弱 verification 结论返回前，比较 check 与当前 record 的九项来源绑定：`sourceRunContextStatus`、manifest、manifest SHA-256、source attempt、Engine Run ID、manager task ID、region、manager generation、item index。任一字段变化即返回 `verification-inconclusive / DOWNLOAD_SOURCE_CONTEXT_CHANGED`，并清除来源真实性和内容哈希的可信结论；缺失/空可选字段保持 legacy 兼容。
- **新增反例**：在一条已经通过磁盘字节/原图 SHA 核验的下载记录上，构造另一份字段完整、digest 自洽但 attempt/manager/generation 不同的合法 manifest，再用旧 verification receipt 调用 `summarize`；必须降级为 inconclusive，而不能继续显示 verified-original。
- **精确 Blob**：`quality-core.js` `89af0b67dd4c6a68f1bc731f26262951c218f459`；`tests/main-v4-download-verification-atomic-joint.cjs` `c5358787e491fe695f7ae131d0298858576454fc`。Guard pins 待同步后执行新 HEAD CI。
- **状态**：SOURCE_PATCHED / NEGATIVE_REGRESSION_ADDED / GUARD_PIN_PENDING / CI_PENDING。Windows Chrome 实际下载/磁盘文件/核验流程仍 NOT_RUN。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；补齐读取时的来源身份再验证，不仅依赖写入时检查；`NEW_ANTI_PATTERN=NONE`。
- **仍 NOT_RUN**：真实 Windows Chrome、多站上传/回执、浏览器/Worker 崩溃恢复、Native Host 安装/本机通信；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-91｜retry final-write fixture 补齐 manifest mapper 的真实作用域

- **精确基线**：PR #102 HEAD `d4d84b12df67130100662b396573a0c44492196c`；OPEN / DRAFT / 未合并。
- **失败证据**：Main V4 Run `51723093003` 的 CJS artifact `17824420506`，merge checkout `caf629db5c417828d75b7e140751a62c489781ef`：394 项 393 PASS / 1 FAIL / 0 missing。唯一失败 `main-v4-retry-final-write-fence.cjs` 的 Gallery Retry 12 场景中，stable / initial-generation / staged / commit / failure 等路径都在 manager 持久化时抛 `galleryRetryManifestEvidenceRefs is not defined`；此前的 `close rejected` 是关闭拒绝分支的预期 warning，测试已捕获并验证清理，不是额外失败。
- **根因**：测试夹具已从生产源码提取 `normalizeEngineRunContext` / `engineRunContextFromManager`，但只提取到 `galleryRetryManifestEvidenceRefs` 的函数起点之前；`retryGalleryEngineOnce` 内嵌的 `persistManagerJobState` 调用该 helper 时，动态 `new Function` 作用域未定义它。
- **修复**：从生产 `background.js` 按函数边界提取完整 `normalizeEngineRunContext` 到 `appendEngineImageBatch` 之前的连续 helper 段，包含 context validator、manifest evidence mapper 和 digest helper；把真实生产 helper 段注入 retryEntry、safe retry、cancel 和 concurrent retry 四个独立动态 harness。保留现有真实 `JingSouTaskRuntime` / `JingSouIdentity`、manager 生命周期、network admission、checkpoint 与 final-write CAS，不使用替代 mock。
- **测试 Blob**：`tests/main-v4-retry-final-write-fence.cjs` `b31b83dfac02dfec225b810be2293b02c99f829b`；Guard 6 个精确引用和活动台账 pin 待同步。
- **状态**：TEST_FIXTURE_HELPERS_PATCHED / GUARD_PIN_PENDING / CI_PENDING。必须新 HEAD 重跑 Main V4 CJS differential、Download Evidence、Workflow Syntax；旧 393/394 不作为当前 HEAD 通过。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16，基于失败栈补齐生产 helper 作用域；`NEW_ANTI_PATTERN=NONE`。
- **仍 NOT_RUN**：Windows Chrome 多引擎真实上传/回执、浏览器/Worker crash-restart、Native Host 安装/本机通信；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-91｜retry harness 完整注入 engineRunContextFromManager

- **基线**：PR #102 HEAD `d6b07854d58444ad89ce48bdce6d73f1c22d21f5`；OPEN / DRAFT / 未合并。
- **精确失败**：Main V4 Run `51722856028` 的完整日志显示，`main-v4-retry-final-write-fence.cjs` 在 12 个 final-write 场景中有 11 个因 `engineRunContextFromManager is not defined` 失败；此前 digest helper 已补齐，但 retry 成功/失败状态写入仍会从 manager job 恢复并校验 Engine Run 上下文。
- **修复**：retry harness 从生产 `background.js` 的 `normalizeEngineRunContext` / `engineRunContextFromManager` 连续函数区段提取真实 helper，并注入 safeRetry、cancel、concurrent 三个独立 `new Function` scope；gallery generation joint 的 retry fixture 也注入同一生产 helper。没有用 stub 替代 context matcher。
- **精确测试 Blob**：`main-v4-retry-final-write-fence.cjs` = `9ef386a557cba7f59dd1ab9a992d87c8ab4bf3c6`；`main-v4-gallery-generation-joint.cjs` = `5cb8e6c79f3add2ce3678e06b47020e312a1294f`。
- **状态**：PRODUCTION_CONTEXT_HELPER_BOUND / GUARD_PIN_PENDING / CI_PENDING。必须在新 HEAD 重跑 final-write 12 场景、gallery retry、完整 CJS differential 与 Download Evidence。
- **边界**：这仍是隔离 harness；真实 Worker restart/跨进程 IndexedDB/Chrome 关闭重开及 Windows/外站回执仍 NOT_RUN。TEST-ONLY / Draft，不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；避免测试替身绕过生产 context matcher；NEW_ANTI_PATTERN=NONE。

---

## 2026-12-25｜PR102-BATCH-90｜最终写入 12 场景夹具补齐 Engine Run context helpers

- **基线**：PR #102 HEAD `2a035d5fa995752b799333d7c247cf6e0f20d0b6`；OPEN / DRAFT / 未合并。
- **CJS 证据**：Main V4 Run `51722856028` artifact `jingsou-full-cjs-regression-a1ae0d13b694750a556660088683c7acd7d5a612`（SHA-256 `f619897c9766f02a974923e46001042671dd949c2a1ce436965144508d0fc09b`）：394 / 393 PASS / 1 FAIL / 0 missing。并发 retry、跨模块下载、原图 SHA、磁盘回执、Engine Run 状态测试均已通过；唯一失败是 `main-v4-retry-final-write-fence.cjs` 中 final-write 12 场景 harness 的 11 个子场景报 `engineRunContextFromManager is not defined`。
- **根因**：该 12 场景 harness 独立组合生产函数时只提取了 source-page helper 和 retry 函数，没有包含 `normalizeEngineRunContext` / `engineRunContextFromManager` / `galleryRetryManifestEvidenceRefs` / `digestEngineResultManifest`；其独立 env 也未注入 `JingSouTaskRuntime`。
- **修复**：在同一生产函数边界中加入 `imageVariants` 到 `isActualPublisherPage` 的 helper，以及 `normalizeEngineRunContext` 到 `applyContinuationProvenance` 的连续 helper 区段；为 env 注入真实 `JingSouTaskRuntime` 模块。digest 算法保持生产实现，不使用测试替身。
- **测试 Blob**：`b31b83dfac02dfec225b810be2293b02c99f829b`。
- **状态**：FIXTURE_DEPENDENCY_CLOSED / GUARD_PIN_PENDING / CI_PENDING。新 HEAD 必须重跑 12 个 final-write fault cases 与完整 394 CJS differential；不得将 393/394 报为通过。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-06/09/10/13/17/19；NEW_ANTI_PATTERN=NONE。
- **边界**：仍未执行真实 Windows Chrome Worker 崩溃/恢复、外站上传 ACK、原图下载目录字节回读与 Native Host 安装通信。TEST-ONLY / Draft，不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-90｜cross-engine resume merge fixture 补齐 source-page helper

- **基线**：PR #102 HEAD `1c4223147095a4272bf2b1ef85d17f704c40a390`；OPEN / DRAFT / 未合并。
- **根因**：`cross-engine-source-provenance.cjs` 的 resumed batch merge helper 单独用 `new Function` 编译；生产 `mergeResumedBatchImages` 会调用 `imageSourcePages`，但测试只注入 `JingSouSearchContinuation` 与 `crypto`，缺少第三个 helper 依赖。
- **修复**：append helper block 已返回真实生产 `imageSourcePages`，resumed merge harness 现在显式注入 `append.imageSourcePages`。保留同图跨 attempt 合并后同时保留两条 attempt context、并分别生成不同 manifest digest 的断言。
- **精确测试 Blob**：`tests/cross-engine-source-provenance.cjs` = `fe2fa3be732c382dcc55f8ce7c0fbacb4f6f2498`。
- **状态**：TEST_FIXTURE_DEPENDENCY_PATCHED / GUARD_PIN_PENDING / CI_PENDING。当前 HEAD 需重跑 Main V4 detail-page/cross-engine 步骤与 CJS differential；旧失败不能当作新 HEAD 失败或通过。
- **边界**：此修复只补测试 harness 的真实 helper 装配；真实多引擎页面隔离、外站上传 ACK、Worker crash/restart、Windows/Native Host 仍需独立验收。TEST-ONLY / Draft，不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；按运行时 ReferenceError 定位作用域依赖；NEW_ANTI_PATTERN=NONE。

---

## 2026-12-25｜PR102-BATCH-89｜concurrent retry harness 最终依赖注入 Blob

- **基线**：PR #102 HEAD `360965a6cde52e1ff449332f8e71e44d3e0515ca`；OPEN / DRAFT / 未合并。
- **修复内容**：`main-v4-retry-final-write-fence.cjs` 的并发 retry 独立 `new Function` scope 现在显式接收 `digestEngineResultManifest`，并注入返回合法 `committed-image-set`、count 与 64 位 SHA 的测试替身；其目的仅是测试两引擎并发共享 manager group、独立 FIFO lane 和 reservation release，不绕过专门的真实 digest/provenance 测试。
- **精确当前测试 Blob**：`a34326737eafe33fb0f4df24a9bea154c4b21108`。它替代 BATCH88 中间 Blob `bf79c49c762a04ac3f6dfc8a51c7faab1de72d9c`。
- **状态**：TEST_FIXTURE_FINAL_BLOB_IDENTIFIED / GUARD_LEDGER_PIN_PENDING / CI_PENDING。
- **边界**：真实 Worker 重启、Windows 下载原始字节回读、外站上传 ACK、Native Host 安装/通信仍 NOT_RUN。TEST-ONLY / Draft，不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；逐项复核独立函数作用域依赖；NEW_ANTI_PATTERN=NONE。

---

## 2026-12-25｜PR102-BATCH-88｜并发 retry harness 补齐 committed manifest helper

- **基线**：PR #102 HEAD `62a85d6c68c298fe9450a84aa8f60269878c9aca`；OPEN / DRAFT / 未合并。
- **精确失败**：Download Evidence Run `51722351897` 的 `Page extraction, detail relations and cross-session pagination regression` 组合步骤执行 `main-v4-retry-final-write-fence.cjs` 时，成功并发 retry harness 在 `concurrentRun` 路径报 `ReferenceError: digestEngineResultManifest is not defined`。
- **根因**：此前只给 safeRetryHarness 注入 committed manifest helper；同文件后续并发 retry harness 使用独立 `new Function` scope，未注入同一依赖。生产 helper 已在生产代码中存在。
- **修复**：并发 harness 增加显式 `digestEngineResultManifest` 参数并注入合法 committed-image-set 摘要替身；该测试聚焦并发组复用/每引擎 FIFO lane，manifest 哈希算法由 provenance 专项测试验证。
- **测试 Blob**：`tests/main-v4-retry-final-write-fence.cjs` = `bf79c49c762a04ac3f6dfc8a51c7faab1de72d9c`。
- **状态**：TEST_HARNESS_PATCHED / GUARD_PIN_PENDING / CI_PENDING。新 HEAD 需重跑 Download Evidence、Main V4 和完整 CJS differential。
- **边界**：测试替身不替代真实结果集 manifest 计算；Windows/真实站点/Worker restart/Native Host 仍 NOT_RUN。TEST-ONLY / Draft，不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；逐个检查独立 VM/new Function scope；NEW_ANTI_PATTERN=NONE。

---

## 2026-12-25｜PR102-BATCH-86｜按原始 CJS 报告修正 retry 与磁盘回执断言

- **基线**：PR #102 HEAD `b7924edb5c83810f6908c2a70bad7e5e940b6070`；OPEN / DRAFT / 未合并。
- **原始 CJS 证据**：Main V4 Run `51721099153` 在 HEAD `b1f76be9ab3b2a6cab95ebf10d3396b9be463721` 产出 artifact `jingsou-full-cjs-regression-309b0badc14234a4009e9c35ca63f638a0b13504`（SHA-256 `52e3fac01e3a303aef9a18ed7764dcda0a6e6e4bf2abbd2c2be473d48b98e6b6`）：394 tests / 389 PASS / 5 FAIL / 0 missing。失败类别已逐项核对，非同一根因。
- **并发 retry 测试修正**：生产结果卡会由统一 identity helper 生成稳定 `resultId`（如 `google-lens:0`），不保证等于输入 fixture 的 `engineId-new`。原测试只比 resultId 字面量，未核对图片 URL。现改为核对每引擎唯一结果行的精确 URL（成功 retry 必须是新 URL，失败 retry 保留旧 URL），并验证成功卡的 task/generation/engine/attempt 与 managerJob 匹配。
- **磁盘验证测试修正**：`putCheck` 对 `verified-pass` 且带 expected SHA 的结果要求 `originalAuthenticity=sha256-match` 与 `contentHashStatus=matched`；旧测试只给 SHA 值，未给验证状态。现补齐与生产契约一致的验证字段，不放宽 `download-ledger.js` 的校验。
- **同批已补的夹具缺口**：BATCH83 对 retry final-write harness 注入独立 committed-image-set 摘要函数；修正 live Engine Run 断言为当前真实函数签名；BATCH85 修复跨模块下载测试的外层模块 require。以上均等待同一最终 HEAD 的 CJS 复验。
- **新增 CI 根因/修复**：Download Evidence Run `51722351897` / Job `159892058640` 中，generation dedup、atomic ledger/original-byte、SHA/quality、disk evidence、task recovery、task DB transaction 等前置步骤通过；随后 Page extraction/detail/pagination step 因 `main-v4-retry-final-write-fence.cjs:374` 第二个并发 `new Function` harness 漏传 `digestEngineResultManifest` 报 ReferenceError。首个 safeRetryHarness 已注入该 helper，但 concurrentRun harness 未注入。本批已给第二个 harness 增加同一显式参数及按 kind/count 返回的 committed/staged manifest fixture；不 stub 生产 retry 入口。
- **精确 Blob**：`main-v4-concurrent-engine-recovery.cjs` `65e4038a9c06ecb5b0c3cf131d4a643336efe699`；`main-v4-download-verification-atomic-joint.cjs` `e056964fbba16fb4c4a824b8bde0bac7070e62dd`；`main-v4-retry-final-write-fence.cjs` `a34326737eafe33fb0f4df24a9bea154c4b21108`。
- **状态**：TEST_CONTRACT_PATCHED / SECOND_HARNESS_FIXED / GUARD_PIN_PENDING / CI_PENDING。Run 51722351897 的失败发生在旧测试 Blob；必须以本批新 HEAD 复验。旧 artifact 只用于根因定位，不能证明新测试通过。
- **预检**：Software Development Audit Skill V1.13.0，commit `8a6c02710ae949cced791cace92f835462da2d42`；ANTI-FAIL-06/07/09/10/13/17/19；NEW_ANTI_PATTERN=NONE。
- **边界**：本轮仍为 CI/CJS/离线 Chromium；Windows Chrome、外站上传 ACK、真实 Worker/浏览器重启、Native Host 安装/通信仍 NOT_RUN。TEST-ONLY / Draft，不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-87｜live Engine Run sync helper signature assertion 修复

- **基线**：PR #102 HEAD `ddefa5baeaaca894e2d7706bbbc5862109f662b4`；OPEN / DRAFT / 未合并。
- **精确失败证据**：Main V4 Run `51721737692` 的原始日志显示 CJS `tests/multi-engine-task-runtime.cjs:207` 失败：`initial live-search progress synchronizes the shared Engine Run state machine`。生产代码实际定义 `const syncLiveEngineRunStatuses=(target=engineStatuses)=>`，测试仍断言旧签名 `const syncLiveEngineRunStatuses=()=>`。
- **修复**：测试断言更新为当前真实函数签名；保留对初始多引擎 gallery dispatch 创建 versioned Engine Run、同步状态转换和运行时证据绑定的其他断言。
- **测试 Blob**：`tests/multi-engine-task-runtime.cjs` = `3aa4f9c6d725ae8ea64cabc6240672b3058314e1`。
- **状态**：TEST_ASSERTION_PATCHED / GUARD_PIN_PENDING / CI_PENDING。新 HEAD 必须重跑 detail-page/cross-engine、完整 CJS differential、Guard 和 Download Evidence；不能将上一 HEAD 的单项通过当作本批通过。
- **边界**：目前 worker restart 仍是离线 recovery fixture，不是 Chrome MV3 真机杀进程/重启；真实站点 ACK、Windows 下载字节回读、Native Host 安装通信仍 NOT_RUN。TEST-ONLY / Draft，不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；逐行核对失败断言与当前生产函数签名；NEW_ANTI_PATTERN=NONE。

---

## 2026-12-25｜PR102-BATCH-85｜下载回归 Engine Run fixture 外层模块绑定与正负例

- **基线**：PR #102 HEAD `a33f68022d1de44d005e1187dda471534f5d3a5b`；OPEN / DRAFT / 未合并。
- **精确失败证据**：Download Evidence Run `51721099073` 的 `Generation-scoped deduplication and Worker recovery` 在 `cross-module-storage-download-regression.cjs:377` 报 `ReferenceError: JingSouIdentity is not defined`。fixture 在 VM context 注入模块，却在外层 Node 作用域直接引用未声明变量；不是生产下载准入失败。
- **修复**：测试文件顶部显式 require `JingSouTaskRuntime` 与 `JingSouIdentity`，VM context 复用相同模块实例。attempt-bound 成功路径重新计算 committed-image-set manifest，并验证 `engine-run-verified` / `verified-original` / sourceAttemptId / sourceEngineRunId；独立 legacy task 无 run context，验证 `legacy-unbound` / `unverified-candidate`。
- **测试 Blob**：`6de5337b4902bbb52e317dcfc38d7fc82a1c93e7`。
- **Guard 状态**：旧测试 Blob `a5958cae28c6215b40b88fe917619eb89c387ffa` 的 AUTHORIZED/PINNED_FILES 两个引用与活动台账 pin 尚待同步。
- **状态**：TEST_FIXTURE_PATCHED / GUARD_PIN_PENDING / CI_PENDING；必须由新 HEAD 验证 manifest、attempt/run identity、原图字节 SHA/长度与 legacy 降级。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-06/07/09/13/17/19；NEW_ANTI_PATTERN=NONE。
- **边界**：离线 CJS/Chromium 不等于真实网站 ACK、Windows 下载字节回读、Worker crash/restart 或 Native Host 安装通信；这些仍 NOT_RUN。TEST-ONLY / Draft，不合并、不发布。


---

## 2026-12-25｜PR102-BATCH-84｜下载原图验证测试绑定当前 Engine Run attempt

- **基线**：PR #102 HEAD `9d48e9cf883f14c8117cbf0b6179cbf34376e72b`；OPEN / DRAFT / 未合并。
- **发现**：BATCH83 的下载回归已构造真实 gallery generation、result card `engineRunContexts`、matching managerJob/runtime 和 committed-image-set digest，但同一成功路径的断言仍期待 `legacy-unbound` / `unverified-candidate`，与测试输入及生产校验契约相矛盾。
- **修复**：该有效 attempt-bound 路径现在要求 `quality=verified-original`、`sourceRunContextStatus=engine-run-verified`，并逐字段核对 `sourceAttemptId` 与 `sourceEngineRunId`；保留另一个无当前 manager context 的旧任务用例作为 legacy-unbound 负例。
- **测试 Blob**：`592673cedae7582a6b4d871e64f74ab2b640ba02`。
- **状态**：TEST_CONTRACT_CORRECTED / GUARD_PIN_PENDING / CI_PENDING。必须在新 HEAD 验证来源 manifest 重新计算、attempt 一致性和原图字节 SHA/长度回执；不能只看状态字段。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-06/07/09/13/17/19；NEW_ANTI_PATTERN=NONE。
- **边界**：当前仍是离线 CJS/CI；真实网站上传 ACK、Windows Chrome 下载字节回读、Worker 重启与 Native Host 仍 NOT_RUN。TEST-ONLY / Draft，不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-83｜CJS harness 对齐新增 Engine Run 最终证据路径

- **精确基线**：PR #102 HEAD `2d06d7a1a6b545276a9e72b990856211cffbd578`；OPEN / DRAFT / 未合并。
- **上一轮真实 CJS 失败根因**：
  - `main-v4-gallery-generation-joint.cjs` 与 `main-v4-retry-final-write-fence.cjs` 的隔离 harness 未注入新生产路径调用的 `digestEngineResultManifest`，导致成功分支在提交 Engine Run committed manifest 时异常；本批给两个专项 harness 注入明确的 committed-image-set 摘要替身，专测其自身的调度/关闭/门禁契约，摘要实现由独立 provenance 测试覆盖。
  - `multi-engine-task-runtime.cjs` 仍断言旧函数签名 `function syncEngineRunStatuses()`，生产函数实际为 `function syncEngineRunStatuses(target=statuses)`；本批修正精确断言。
  - `wf-learned-upload-gallery.cjs` 对 `retryUploadReceiptEvidence` helper 的结束边界误传字面量反斜杠-n，导致源切片边界找不到；本批改为真实换行边界。
- **精确测试 Blob**：`main-v4-gallery-generation-joint.cjs` `5897fd484e7dd95233cbf377072161469ee49e0b`；`main-v4-retry-final-write-fence.cjs` `1b40a790582597d6edf44ff171f7a3ac3c0a598c`；`multi-engine-task-runtime.cjs` `e9dfb95c8bb6eb6fc4bb4ba6f516da8e6cdc2af3`；`wf-learned-upload-gallery.cjs` `e2c39db5a81b4c438434c17427f871c8813e7eae`。
- **生产竞态修复继承**：`publishLiveResults` 对 `manualRecovery` 引擎保留重试后的权威结果，防止迟到初始发布覆盖。此项需在最终 HEAD 的并发回归重新通过后才能记为 CI PASS。
- **状态**：TEST_HARNESS_PATCHED / GUARD_PINS_PENDING / CI_PENDING。此前 HEAD 的 CJS 输出是失败根因证据，不代表本批已通过。
- **闭环边界**：内部状态机、重试身份、结果 manifest、下载来源账本仍需在同一 HEAD 的完整回归通过；Windows/真实站点/真实 Worker 重启/Native Host 仍 NOT_RUN。TEST-ONLY / Draft，不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；逐项修复日志确认的首个失败；NEW_ANTI_PATTERN=NONE。

---

## 2026-12-25｜PR102-BATCH-82｜阻止迟到初始发布覆盖重试结果，并校正证据降级回归

- **精确基线**：PR #102 HEAD `29951d5b263fbe961ea92ab47206dca6760ed029`；OPEN / DRAFT / 未合并。
- **失败证据**：Main V4 Run `51720210506`（HEAD `1c517eb99f5abbe9c71ec77f3d346bf7cd949467`）差分日志中，`main-v4-concurrent-engine-recovery.cjs` 报 `overwritten engine google-lens`；Download Evidence Run `51720210552` 同 HEAD 的 `cross-module-storage-download-regression.cjs:377` 期待 `verified-original`，实际为 `unverified-candidate`。后一差异是测试期望未跟随新来源准入契约，不是放宽生产校验的理由。
- **生产根因与修复**：Gallery Retry 成功或失败后会以 `manualRecovery` 状态接管引擎结果；迟到的初始搜索发布 `publishLiveResults` 只保护 `continuedFromOpenTab`，可能把旧初始结果重新合并到已重试引擎。现在将 `manualRecovery` 同样纳入权威引擎集合，迟到发布保留当前重试结果/失败保留结果及其状态。
- **下载来源夹具补强**：将 legacy-unbound 样例升级为真实的 attempt-bound fixture：构造 `engineRunContexts`、manager/runtime 状态与 committed-image-set digest，验证真实 `engine-run-verified` 下载链，而不是跳过 attempt 验证。当前测试 Blob 为 `18fb3cbaf9a0fb3cf02b81003b1a17df3fc8fbe4`。
- **测试修订**：
  - 并发 retry 回归保留原有 16 组交错组合，并在失败信息中输出实际 resultId 与 engine 状态，直接暴露旧结果重入。
  - 无 Engine Run context 的旧下载样例断言 `legacy-unbound` + `unverified-candidate`，不把未绑定 attempt 的旧数据升级为原图验证。
  - Engine Run 专项断言要求 source-input、checkpoint 与 committed readback manifest 一并进入 evidenceRefs。
- **精确 Blob**：background.js `357441ffa3037552ccbd3ddc275f2c8b0ecd0f36`；cross-module-storage-download-regression.cjs `18fb3cbaf9a0fb3cf02b81003b1a17df3fc8fbe4`；multi-engine-task-runtime.cjs `d7cb22112b2fa4108ead04454f4706d897c31b31`；main-v4-concurrent-engine-recovery.cjs `306626cb4933ab27710a20f643472c1e37de8efb`。
- **当前状态**：SOURCE_PATCHED / REGRESSION_UPDATED / GUARD_PIN_PENDING / CI_PENDING。此前 HEAD `1c517eb9` 的 Syntax SUCCESS 不代表当前 HEAD 通过；Main V4 与 Download Evidence 失败已按实际断言分类，须在此批次最终 HEAD 重跑。
- **预检**：Software Development Audit Skill V1.13.0，main commit `8a6c02710ae949cced791cace92f835462da2d42`；ANTI-START-01/02/05/17、ANTI-FAIL-06/09/10/13/17/19；先读取首个因果失败，区分生产竞态与测试契约过期，修复后同步所有 Blob pin；NEW_ANTI_PATTERN=NONE。
- **边界**：CI 并发夹具仅证明离线生产函数组合；Windows Chrome、多站真实上传/结果回执、Worker/浏览器崩溃重启、Native Host 安装/通信仍 NOT_RUN。TEST-ONLY / Draft，不合并、不发布。


---

## 2026-12-25｜PR102-BATCH-81｜retry 与 learned-upload fixture 的 Guard pin 对齐（精确 HEAD 待复验）

- **基线**：PR #102 HEAD `3a01f9dda2b542e544650f19810c2ba95c6e2881`；OPEN / DRAFT / 未合并。
- **精确测试 Blob**：`tests/main-v4-search-never-auto-download.cjs` = `0853cb360c7b3c5f177c88e38c0d4ee99c4d9eff`；`tests/wf-learned-upload-gallery.cjs` = `0b4ee47cce4a0899d7619a968d90dccb9ecfda0e`。
- **本轮修订内容**：retry fixture 去除重复 managerJob 构造并传入匹配的 attemptId；learned-upload fixture 增加真实生产 `retryUploadReceiptEvidence` 与 `openCustomReverseSearches` helper 装载，避免测试仅执行局部流程。
- **Guard 发现**：Guard 的 AUTHORIZED/PINNED_FILES 中上述两测试仍引用旧 Blob（分别为 `326d0de3fac5be34525de6d79474d7cf1045cf81`、`be380febfdc5a3b70435627b31a50683a410dd58`）；下一步同步所有重复 pin 和活动台账。
- **精确 HEAD CI（当前提交）**：Workflow Syntax Audit Run `51719989410` SUCCESS；Main V4 Run `51719989414` Step 5 `Detail-page collection and cross-engine provenance regression` FAILED、Step 7 Guard FAILED，CJS 尚在执行；Download Evidence Run `51719989395` pending。Job log endpoint 返回 BlobNotFound，Step 5 根因尚未确认，不可推断为已修复。
- **状态**：SOURCE_PATHS_PRESENT / TEST_FIXTURES_UPDATED / GUARD_PIN_SYNC_PENDING / CI_NOT_PASS。
- **闭环边界**：下载准入已校验任务快照、结果卡、当前 Engine Run attempt 与 runtime manifest；下载账本持久化来源上下文。但这不能证明网站服务端 ACK。Windows Chrome、真实多站上传/结果回传、真实 Worker 重启、Native Host 安装/通信仍 NOT_RUN。
- **预检**：Software Development Audit Skill V1.13.0；精确 HEAD/Blob 核对；NEW_ANTI_PATTERN=NONE。
- **交付纪律**：TEST-ONLY / Draft，不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-76｜下载账本与磁盘核验绑定来源 Engine Run attempt（精确 HEAD CI 待复验）

- **精确基线**：PR #102 HEAD `cc60c76a7712e2e558da4052e143547919dda3fb`；OPEN / DRAFT / 未合并。
- **根因**：结果卡已有逐卡 `engineRunContexts` 和 Engine Run staged/committed result manifest，但下载账本只保存 taskId/taskCreatedAt/resultId/sourceEngine；磁盘核验回执没有来源 attemptId、engineRunId、managerTaskId、region、managerGeneration，下载结束后结果与实际文件之间缺少同一次 Engine Run 的持久化关联。
- **生产修复**：
  - 下载准入重新读取同一 Gallery generation 或批量任务 IndexedDB 快照，核对 task/generation/engine/itemIndex/resultId/规范图片身份。
  - 规范化结果卡的 Engine Run context，重算 staged/committed result manifest，并与 manager runtime evidenceRefs 中 SHA/count 对账；缺失或错配则拒绝下载。
  - 下载账本持久化 sourceRunContextStatus、完整 canonical manifest、manifest SHA-256、sourceAttemptId、sourceEngineRunId、sourceManagerTaskId、sourceRegion、sourceManagerGeneration、sourceItemIndex；旧数据明确为 legacy-unbound。
  - 原图 originalVerified 需要来源 attempt 已验证；磁盘核验回执继承同一来源字段，putCheck 对完整 manifest 重新计算 SHA-256，并把来源上下文纳入不可变 binding tuple。
  - Chrome download attemptId 原语义不变，Engine Run 来源 attempt 单列 sourceAttemptId。
- **新增故障回归**：ledger roundtrip 保留 manifest/attempt；篡改 attempt、manifest 或 manifest SHA 都拒绝；worker 下载入口必须读取同一任务结果卡并复核 runtime manifest；磁盘核验的 fallback 和正式 ledger 路径复用同一 provenance tuple。
- **精确 Blob**：background.js `8fc4e7250af39aceb5ab0d6d67fbb00f92203f78`；download-ledger.js `d0bcd6927b3a3b3571cc904a1005731a98cabddc`；quality-manager.js `19eeaab2495c00dc589a271c368d32ea54464737`；download verification joint test `619bf84ea5693bee56af922aef359fc24aad49ef`。
- **状态**：SOURCE_PATCHED / NEGATIVE_TESTS_ADDED / GUARD_PINS_SYNCED / CI_PENDING；新 HEAD 必须重跑 Main V4、Download Evidence、Workflow Syntax，不继承旧 CI。
- **边界**：项目内部 manifest 证明任务/attempt/card 的上下文关联，不是网站服务端 ACK；原图 SHA-256 是实际读取字节摘要。Windows Chrome、Google/Pinterest/Yandex/Bing 真实上传、真实浏览器/Worker 崩溃重启、Native Host 安装/通信仍 NOT_RUN。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-START-22、ANTI-FAIL-10/16、ANTI-FAIL-18；复用现有 Engine Run 模型；NEW_ANTI_PATTERN=NONE。
- **交付纪律**：TEST-ONLY / Draft，不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-78/79｜回执状态机与 live/retry 集成夹具闭环

- **基线**：从 PR #102 HEAD 422af3540c6ee0063e84435479a12795131429cd 接续；PR OPEN / DRAFT / 未合并。
- **BATCH-78 生产缺陷**：Main V4 Run 51717911874 的 CJS log 显示 confirmed collection 收到 provider 明确的 resultEvidenceConfirmed=false 后，stateFromEngineStatus 生成 handoff-uncertain，随后以 ENGINE_RUN_TRANSITION_FORBIDDEN:collecting:handoff-uncertain 报错。正确语义是拒绝已进入 waiting-result/collecting/partial/succeeded 后的显式未确认回执回退，返回 ENGINE_RUN_UPLOAD_RESULT_UNCONFIRMED；不能把 collecting 放宽为允许回退 uncertain。
- **BATCH-78 修复**：multi-engine-task-runtime.js 在 receipt guard 中增加“incoming uploadIntent 且 resultConfirmed=false、当前状态已越过上传阶段”的 fail-closed 分支；保留 uploading/handoff-uncertain/recovering 阶段进入 uncertain 的既有恢复语义。
- **BATCH-79 测试缺陷/修复**：
  - tests/main-v4-search-never-auto-download.cjs 原 retryLiveEngine fixture 没有 managerJob，真实 engineRunContextFromManager 正确拒绝其无身份输入；现在使用 Runtime.createEngineRun + JingSouIdentity.engineRunId 构造匹配 task/attempt/manager generation，并提供确认回执和逐卡 runContext。
  - tests/wf-learned-upload-gallery.cjs 的 VM 只载入 runLiveSearch，未载入新增的 imageVariants/imageSourcePages/engineRunContextFromManager/appendUnmergedResult/digestEngineResultManifest helper，导致 custom live 结果链未执行；现按语义函数边界装载生产 helper slice，非硬编码源码偏移。
  - BATCH-77 已将 main-v4-concurrent-engine-recovery.cjs 的 Gallery Retry helper 注入改为语义边界，避免新增 helper 改变源码偏移后遗漏依赖。
- **精确 Blob**：background.js 95e2ed87457d09cceae383ab9ce2cffc2e78b56e；multi-engine-task-runtime.js b4c8d14e9f25e575c5b70d0cc82cbeff938b7093；tests/main-v4-search-never-auto-download.cjs 326d0de3fac5be34525de6d79474d7cf1045cf81；tests/wf-learned-upload-gallery.cjs be380febfdc5a3b70435627b31a50683a410dd58；tests/main-v4-concurrent-engine-recovery.cjs 3c12b84a3d055bbb8db7197106be4550a2867dc2；Guard tools/main_integration_guard.py 10492d913c3d028aa6ff5638348d07a942c32efd。
- **CI 状态**：BATCH-78/79 修复及 Guard/台账 pin 同步后，当前最终 HEAD 尚待 Main V4、Download Evidence、Workflow Syntax 全量复跑；不继承旧 HEAD 的通过或失败结论。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-START-22、ANTI-FAIL-10/16；状态机 fail-closed，测试夹具使用实际 Engine Run identity 与生产 helper；NEW_ANTI_PATTERN=NONE。
- **边界**：仍未完成 Windows Chrome/Native Host 实机、真实外站多地区上传 ACK、Worker/Chrome 崩溃重启、图库持久化后原始图片字节回指。PR 继续 Draft / TEST-ONLY，不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-77｜并发重试 fixture 改为按生产函数边界提取完整 evidence helpers

- **基线**：PR #102 HEAD b397b427ddca5d1a4a2893e63749224b74d1ed94；OPEN / DRAFT / 未合并。
- **失败证据**：HEAD cfc67c8df34962079ec428b71ba718f41f6fd4a5 的 Download Evidence Run 51717911982 / Job 159877806302，`tests/main-v4-concurrent-engine-recovery.cjs` 首个 R3.6 场景报 `galleryRetryManifestEvidenceRefs is not defined`。此前 BATCH76 已补 context validator，但 retryLiveEngine 同时调用 manifest evidence mapper，仍缺一个生产依赖。
- **根因**：BATCH76 把 `normalizeEngineRunContext` 至 `galleryRetryManifestEvidenceRefs` 开始位置的固定数值 slice 写入测试夹具，漏掉后者；固定字符偏移也会随 background.js 增长而失效。
- **修复**：最新测试按生产函数名动态定位 `function imageVariants(` 到 `function applyContinuationProvenance(` 之间的完整连续 helper 区段；明确断言该区段包含 `engineRunContextFromManager`、`galleryRetryManifestEvidenceRefs`、`digestEngineResultManifest`。保留实际生产函数，不以 stub/mock 替换。
- **测试 Blob**：`3c12b84a3d055bbb8db7197106be4550a2867dc2`；Guard 当前旧 pin 尚待更新。
- **状态**：TEST_FIXTURE_BOUNDARY_HARDENED / CI_PENDING。需新 HEAD 重跑 Download Evidence、Main V4、Workflow Syntax。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16，移除固定偏移并对函数范围和关键依赖做显式断言；NEW_ANTI_PATTERN=NONE。
- **仍 NOT_RUN**：Windows Chrome 多站重试与真实回执、真实 Worker/浏览器重启、Native Host 安装/通信；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-76｜并发 Gallery Retry fixture 补齐生产 Engine Run context helper

- **精确基线**：PR #102 HEAD aa70664e307bc9d951c61da786749e188004105c；OPEN / DRAFT / 未合并。
- **CI 失败证据**：HEAD 2f9060427c57ff294a4497850d3d1ae439465819 的 Download Evidence Run 51717462153，Job 159875834822，在 `tests/main-v4-concurrent-engine-recovery.cjs` 第一组 R3.6 并发恢复场景失败：`engineRunContextFromManager is not defined`。A 引擎在 B 引擎进入并发闸门前异常退出；不是引擎调度器超时或产品并发状态机断言失败。
- **根因**：该测试通过 `new Function` 从 `background.js` 动态拼装 Gallery Retry 生产路径，但 helper 装配只提取 `isGalleryRetryGeneration` 到 `retryGalleryEngineOnce` 的旧区段；BATCH73/74 新增的 `normalizeEngineRunContext` 与 `engineRunContextFromManager` 位于另一个区段，测试夹具没有加载，导致生产路径调用新 helper 时出现未定义引用。
- **修复**：从当前生产 `background.js` 精确抽取 `normalizeEngineRunContext` 至 `galleryRetryManifestEvidenceRefs` 之前的原始函数段，装入同一 new Function fixture；保留现有 retry manager、调度器、recovery guard 和并发闸门；加入 fixture 必须包含生产 `engineRunContextFromManager` 的断言。未 stub 掉新身份校验，也未降低 attempt/task/generation 约束。
- **测试 Blob**：`tests/main-v4-concurrent-engine-recovery.cjs` `3320a606b026c718c487ad2844c884bce3a1eda7`。
- **状态**：TEST_FIXTURE_PATCHED / GUARD_PIN_PENDING / CI_PENDING。必须新 HEAD 重跑 Download Evidence 与 Main V4；旧失败只用作 fixture 根因证据。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；按实际失败栈补齐生产 helper 装配而不是更改调度器；NEW_ANTI_PATTERN=NONE。
- **仍 NOT_RUN**：真实 Windows Chrome 多站重试、Google/Pinterest/Yandex/Bing 真实上传和回执、真实 Worker/浏览器重启、Native Host 构建/安装/通信；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-75｜Gallery Retry staged 与 committed readback manifest 分离

- **基线**：从 PR #102 HEAD 63906556d43d31138c9b1d6d2bc69511830d863a 接续；PR OPEN / DRAFT / 未合并。
- **审查确认**：Gallery Retry 的成功提交路径先在同一 gallery generation/lease 下，将该引擎旧结果行替换为当前 attempt 的 staged rows，再经 writeRetry/readback 确认。因而成功后的 current.images[engineId] 是当前 attempt 结果集，可以安全生成 committed-image-set manifest；不是将旧 attempt 结果误绑定新 attempt。
- **证据规则**：保留 checkpoint stagedManifest（来自当前 attempt stagedRows）；成功提交后再从持久化图库 readback 生成独立 committedManifest。两个摘要不能互相冒充。partial retry 保持 runtime partial 与 staged manifest，不标成 committed。
- **实现/测试**：galleryRetryManifestEvidenceRefs 校验并保留 checkpoint committed/staged refs 与当前 attempt resultManifest；persistManagerJobState 成功态另行计算 committed readback manifest。tests/cross-engine-source-provenance.cjs 验证成功/partial 两种证据映射、按当前引擎替换旧行后再哈希、Engine Run 同时记录 staged/committed 两类 refs。
- **精确 Blob**：background.js 884b36d4e549994cfd6b95ba211ff6bc4a8aee0e；tests/cross-engine-source-provenance.cjs e813989265f987400ef467b02cf86a5f910bfa6a；Guard tools/main_integration_guard.py 71b36388b05160966adc062274dbb8408eb14037。
- **自动化状态**：当前 HEAD 的 Main V4、Download Evidence 与 Workflow Syntax 尚待完成；此前 HEAD 63906556 的 Syntax SUCCESS / Main queued / Download pending 不作为最终 HEAD 结论。
- **证据边界**：manifest 是结果标识与来源元数据摘要，不是图片原始字节哈希或站点服务器 ACK；Windows Chrome/真实站点/Worker 重启/Native Host 仍 NOT_RUN。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-START-22、ANTI-FAIL-10/16；保持 staged 与 committed readback 双证据，不以单个 digest 代替持久化验证；NEW_ANTI_PATTERN=NONE。
- **交付纪律**：TEST-ONLY / Draft，不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-74｜图库单引擎显式重试也纳入逐卡 attempt manifest

- **精确基线**：PR #102 HEAD d78d006185959dae31ed405f9d37f9d7d2850129；OPEN / DRAFT / 未合并。
- **缺口**：BATCH-70/73 已覆盖 batch worker 与 ordinary live/custom 结果，但图库显式单引擎 retry 的首屏和分页临时结果仍由 appendUnmergedResult 无 context 保存；retry checkpoint 仅保存资源 identity/count digest 和 payload，Engine Run v2 的 retry manager 最终只记录旧摘要引用。
- **生产修复**：
  - retryLiveEngine 在执行前从当前图库的 engineStatuses[engineId].managerJob.runtime 校验 task/generation/engine/null-item/region/attempt/manager identity，构建唯一 retryRunContext；显式 attemptId 与该上下文不符即拒绝。
  - 首屏 readiness 结果和后续页结果均调用带 retryRunContext 的 append helper；每张卡保存来源 attempt，不信任外部同名 contexts。
  - 每次 durable retry checkpoint 基于当前 stagedRows 生成 staged-image-set metadata manifest；lease.retryEvidence.resultManifest 持有它，persistManagerJobState 将其写入 Engine Run v2 evidenceRefs。
  - retry 成功提交后，从图库落盘的同引擎结果重新计算 committed-image-set manifest，并写入最终 Engine Run evidenceRefs；只对当前重试上下文可回指的卡片生成。
  - retryValue.partial 时将 Engine Run 终态设为 partial，避免 manager job 已结束而 Engine Run 被误标为 succeeded。
- **新增反例/联测**：tests/cross-engine-source-provenance.cjs 校验 retry 由持久化 manager runtime 获取 context、首屏/分页 append 使用它、checkpoint staged manifest、manager evidenceRefs 回写、成功提交 manifest 与 partial state 映射。live/custom/batch 原有断言保留。
- **精确 Blob**：background.js 2330f289d8beb139d86c39dfa583968b8cd05150；tests/cross-engine-source-provenance.cjs 191bd43c050836ef2689cc871e78d172ae37e6d4。Guard pins 与本条台账新 SHA 仍待同步并执行新 HEAD CI。
- **证据边界**：manifest 是结果标识/规范化资源 identity/来源页/attempt metadata 哈希，不是原始图片字节 SHA，也不是网站 ACK。独立下载 ledger 的原始字节证据仍须按 resultId/taskId/engineId/attemptId 精确连接。
- **状态**：SOURCE_PATCHED / NEGATIVE_STATIC_ASSERTIONS_ADDED / CI_PENDING。真实 Windows Chrome 重试、多站回执、真实 Worker/浏览器重启、Native Host 安装通信仍 NOT_RUN；不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-START-22、ANTI-FAIL-10/16；将同一 per-result manifest 合约延伸到 retry，不新建另一套证据体系；NEW_ANTI_PATTERN=NONE。

---

## 2026-12-25｜PR102-BATCH-74｜实时搜索安全检查点测试夹具依赖修复

- **基线**：从 PR #102 HEAD 89a609d66eac10f9fbd719555077c9e6009f15f1 接续；PR OPEN / DRAFT / 未合并。
- **失败证据**：Download Evidence Run 51716554581，Job 159872982336，tests/global-search-task-manager.cjs 第 266 行断言 safe-point signal 必须向 global manager 传播，但实际没有捕获 MANAGER_SAFE_CHECKPOINT。
- **根因复现**：将测试中的 searchEngine 生产函数精确抽取并用原测试 fixture 参数执行，得到 parkedMessage=engineRunContextFromManager is not defined，checkpointSeen=null，createTabCalls=0，releaseTabCalls=0，publishCalls=0。新生产入口在 safePoint 之前先校验 manager run context；旧测试 new Function 未注入该新依赖，因此根本没有运行到被测 safePoint。
- **修复**：仅在 tests/global-search-task-manager.cjs 的隔离执行器中注入 engineRunContextFromManager stub；保持生产代码和被测契约不变。仍要求安全检查点原样向调度器传播、暂停前不创建/导航 collector tab、释放空 collector scope，并平衡状态发布。
- **精确 Blob**：tests/global-search-task-manager.cjs 6dfb4c6924a95c46f44991f3a6693aff93ca22ba；Guard tools/main_integration_guard.py 8cbade8cf9ac2840928cbe56bd08b0914c4d8350。
- **自动化状态**：该 fixture 修复尚需最新 HEAD Actions 重跑；旧 HEAD 的 Download Evidence 失败不代表生产调度器失败，也不能当作通过。当前 Main V4 与 Download Evidence 均须重新确认。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16、ANTI-START-22；使用实际 CI 日志与同一生产函数复现，不用猜测；NEW_ANTI_PATTERN=NONE。
- **边界**：本批不改变真实任务运行逻辑。Windows Host、真实网站上传/回执、Worker/Chrome 重启、Native Host 安装通信仍 NOT_RUN；PR 继续 Draft / TEST-ONLY，不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-73｜实时/自定义搜索结果逐项绑定 Engine Run 与 manifest

- **精确基线**：从 PR #102 HEAD `13bb8c59107bcfa080baa9bd6883c4e05a67f1a3` 接续；PR OPEN / DRAFT / 未合并。
- **缺口**：BATCH-70 先为 batch-image workers 增加每卡 `engineRunContexts` 与 result manifest，但普通实时多引擎搜索、custom reverse-search 与自动读结果恢复仍有调用路径使用不带 run context 的 append helper，已有 Engine Run v2 的这些入口结果卡仍不可逐项回指 attempt。
- **生产修复**：
  - Engine Run context 规范化器允许 `itemIndex=null`（仅匹配 live/custom/gallery retry 的 null item scope）；负索引和身份错配仍拒绝。
  - 新增 `engineRunContextFromManager`：根据任务 ID、taskCreatedAt、engineId、itemIndex 组装且通过 `JingSouTaskRuntime.matchesContext` 验证 manager runtime；不从卡片或 provider payload 信任外部上下文。
  - 内置 live 结果首批/分页采集与自动读恢复，均写入该 attempt context；custom engine 报告卡在入图库前绑定其 manager runtime context。appendUnmergedResult 接收可选 context，并先移除输入卡中不可信的同名上下文。
  - 实时 publish 对状态与图片先形成同一不可变快照，再对每个有 runtime 的引擎生成 staged/committed result manifest；将 manifest digest 进入同一 Engine Run evidenceRefs 后，按队列写入图库。同步处理 built-in 与 custom manager projection，回写时只更新相同 attempt/manager identity 的 runtime 投影。
- **新增反例**：`itemIndex=null` live/custom context 正向通过；负索引拒绝；appendUnmergedResult 每卡记录精确上下文；live/custom manifest 生成成功；静态联测确认内置实时、custom、恢复读取调用点和 publish manifest 接入。
- **精确 Blob**：`background.js` `47f8b229375c6f3f4dc78b2eb6d60350eb57a350`；`tests/cross-engine-source-provenance.cjs` `56e744de4507026f81705a4c18f01ebc4e20c0ba`。Guard pins 与本条台账 pin 待同步后执行新 HEAD CI。
- **边界**：manifest 是结果 ID/规范化资源 identity/发布者 sourcePage/sourcePages/attempt contexts 的元数据 SHA-256；不等于原始图片字节哈希或网站 ACK。单引擎 retry manager 与 legacy/未建 Engine Run 的旧入口需后续单独审查，不能把本批自动外推为所有入口完成。
- **状态**：SOURCE_PATCHED / NEGATIVE_TEST_ADDED / CI_PENDING；Windows Chrome、真实 Google/Pinterest/Yandex/Bing 多地区上传/回执、真实 Worker/Chrome 重启、Native Host 安装通信仍 NOT_RUN。不合并、不发布。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-START-22、ANTI-FAIL-10/16；将同一逐结果上下文合同覆盖到 live/custom 运行时，而非另建一套 manifest 系统；`NEW_ANTI_PATTERN=NONE`。

---

## 2026-12-25｜PR102-BATCH-72｜结果 manifest 回归断言与生产快照参数对齐

- **基线**：PR #102 HEAD f33835c2ab0a5675fa1c63f8396d8a8de2a6a36c；OPEN / DRAFT / 未合并。
- **失败证据**：Main V4 Run 51715948385 在 tests/cross-engine-source-provenance.cjs 第 186 行失败；AssertionError: durable batch progress stores a context-bound result manifest in Engine Run evidence。逐字比对发现生产代码已将共享状态先 clone 为不可变快照参数 images，测试却断言旧变量名 imageRows；生产逻辑并非缺失，属于测试契约名不一致。
- **修复**：只将静态断言参数名修正为 images；保留 manifest 的逐项上下文、错引擎拒绝、重试 attempt 合并与 digest 差异断言，不放宽行为覆盖。
- **精确 Blob**：tests/cross-engine-source-provenance.cjs 6d24a68b0998675c2dbeb7b542307913cb6e6205；Guard tools/main_integration_guard.py a88cdbe5606a8830a7abaacd2878db35c360afe3。
- **CI 状态**：新 HEAD 必须重跑 Main V4、Download Evidence、Workflow Syntax；旧 HEAD d6a52015 的 Main V4 被后续提交取消，不能算通过。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；修复测试与生产实际变量契约，不删断言；NEW_ANTI_PATTERN=NONE。
- **未完成边界**：manifest 是结果 identity/sourcePage/attempt context 元数据哈希，不是图片字节 SHA，也不是站点 ACK；Windows Chrome、真实多地区上传、Worker 重启、Native Host 实机仍 NOT_RUN。
- **交付纪律**：TEST-ONLY / Draft；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-71｜Engine Run CJS 初始化顺序修复

- **基线**：PR #102 实际分支在本次测试修复提交之后的 HEAD `59c7e569c136b2913e30a9feef67ab78e1ceb5e2`；OPEN / DRAFT / 未合并。
- **失败证据**：HEAD `1821fbee9b96effffdd5fb6b07d4a0c3e12867d9` Main V4 CJS artifact `17819894062`，merge checkout `feabef79334497c5a7309205f4362e92f2bc7bfe`：394 项 393 PASS / 1 FAIL / 0 missing；唯一失败为 `multi-engine-task-runtime.cjs` 的 `ReferenceError: Cannot access 'background' before initialization`。
- **根因/修复**：静态调用点断言先于 `background.js` 文件读取声明。现将唯一读取声明移到首次调用之前；原有所有多引擎身份、状态投影、回执和事件断言保留。
- **测试 Blob**：`6d83afc65c7754297eac7e57d750184379ab5aef`。
- **状态**：TEST_FIXTURE_PATCHED / CI_PENDING；必须新 HEAD 重跑 Main V4、Download Evidence、Workflow Syntax。
- **预检**：Software Development Audit Skill V1.13.0；ANTI-FAIL-10/16；`NEW_ANTI_PATTERN=NONE`。
- **未完成**：Windows Chrome、真实 Google/Pinterest/Yandex/Bing 上传与结果回执、真实 Worker/浏览器崩溃重启、Native Host 安装通信均 NOT_RUN；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-71｜结果清单哈希与批量进度快照原子性修复

- **基线**：承接 BATCH-70 的结果卡逐项 attempt 上下文与 manifest digest；本批针对新增异步哈希带来的并发快照一致性风险继续修正。
- **风险**：如果 persistProgress 先 await SHA-256 再 clone statuses/images，其他并发引擎可能在哈希期间改变共享 Map/statuses，导致一次写入混合不同时间点的图片与状态；同时旧快照可能覆盖较新的 provider 状态。
- **修复**：
  - 先在 progressTail 的串行队列中同步 clone statuses 与 images，形成不可变同一时点快照，再异步计算各引擎 manifest。
  - syncEngineRunStatuses(target) 只转换传入快照，不直接修改共享状态。
  - manifest/状态完成后，仅把相同 attemptId/managerTaskId/managerGeneration 的已接受 runtime 投影回共享状态；不覆盖并发期间更新的 provider 字段或新 attempt。
  - onProgress 仍按队列顺序执行，确保旧快照不会排在新快照之后提交。
- **精确 Blob**：background.js 1b27671792521c645d0793328642114ec81640d6；tests/cross-engine-source-provenance.cjs 26009cf6c42a2ef6ca2171e3095ebeddf3b681b6；Guard tools/main_integration_guard.py 1c8ee88f4fc874038e0413ef416f9e63fb74407e。
- **本地工具级检查**：background.js 与跨引擎来源测试文件均通过 JavaScript 语法解析；持久化调用点全部 await persistProgress，未发现 fire-and-forget 的批量检查点写入。最终 CJS/Chromium/Guard 仍以新 HEAD Actions 为准。
- **自动化状态**：Guard 与活动台账 pin 同步后，需在最终 HEAD 重跑 Main V4、Download Evidence、Workflow Syntax；不继承 BATCH-68/69 旧 HEAD 结果。
- **证据边界**：manifest digest 覆盖结果 identity、来源页、来源页集合与 attempt context；它不替代原始图片字节 SHA-256，也不声称是网站 ACK。结果项与下载原始字节仍需通过独立下载 ledger 的精确 result/task identity 对接。
- **仍 NOT_RUN**：Windows Chrome 实机、真实多地区上传回执、真实 Worker/浏览器重启恢复、Native Host 安装通信、保存/关闭/重开图库后的外部原始字节回指。
- **交付纪律**：PR 继续 Draft / TEST-ONLY；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-70｜结果卡逐项绑定 Engine Run 与可回读证据清单

- **基线**：从 PR #102 HEAD 1821fbee9b96effffdd5fb6b07d4a0c3e12867d9 接续；OPEN / DRAFT / 未合并。
- **发现的证据缺口**：批量 Engine Run 有 task/item/engine/region/attempt/manager generation 身份，图片卡有 engineId/sourcePage，但卡片本身没有可验证的 originating attempt 关联。一次明确重试后，同一图片可能合并进旧卡；仅看任务行与引擎状态不能逐项证明图片属于哪次尝试。
- **生产修复**：
  - collectBatchImage 在 worker 启动时用 JingSouTaskRuntime.matchesContext 校验 managerJob 与当前 taskCreatedAt/itemIndex/engineId/region/attemptId/managerTaskId/managerGeneration/engineRunId。
  - 批量 appendEngineImageBatch 仅接受经上述运行时验证的上下文，并把 engineRunContexts[] 写入每张结果卡；拒绝 engineId 不匹配的上下文。非批量旧路径不伪造批次上下文。
  - mergeResumedBatchImages 在同一结果去重合并时保留全部 attempt contexts，避免重试覆盖原尝试来源。
  - 新增 digestEngineResultManifest：对同一引擎本次结果的 resultId、规范化 identity、sourcePage/sourcePages、run contexts 与 task/attempt context 生成 SHA-256 manifest；批量 persistProgress 把 staged/committed image-set digest 加入对应 Engine Run 的 evidenceRefs，再与图片、状态一起写入任务行。
  - 每个结果的 manifest 生成前，逐项确认其 engineRunContexts 包含当前 run context；缺失或串引擎会 fail closed。
- **证据边界**：该 SHA-256 是“结果身份与来源元数据 manifest”哈希，不是图片原始字节哈希，也不是站点服务器 ACK。下载原始字节仍由独立下载证据链验证；外部站点真实回执、浏览器文档身份及原始图片字节仍须宿主实测闭环。
- **测试**：扩展 tests/cross-engine-source-provenance.cjs，验证每张结果卡带精确 attempt 上下文、错引擎绑定拒绝、重试去重保留两个 attempt contexts、同一结果 manifest 按不同 attempt 得到不同 digest；同时静态核对批量生产发布器与 persistProgress 实际使用 runContext/manifest。
- **精确 Blob**：background.js 729e125097880f15e410f9bfe2c5a5c708f736cb；tests/cross-engine-source-provenance.cjs 26009cf6c42a2ef6ca2171e3095ebeddf3b681b6；Guard tools/main_integration_guard.py 782b3dfdd629538371f37456d42cf96549a7633a（background AUTHORIZED after、cross-engine test AUTHORIZED/PINNED_FILES 引用已同步）。
- **自动化状态**：源码和测试静态语法解析通过；最终 Guard/台账 pin 同步后，需在最终 HEAD 重跑 Main V4、Download Evidence、Workflow Syntax。旧 HEAD 的 CJS SyntaxError 已由 BATCH-69 合并重复 fixture 修复；新 HEAD 结果不继承旧 run。
- **仍未闭环**：原始图片字节哈希与 manifest 的同一资产回指；站点上传 ACK 的外部真值；Worker/Chrome 重启后的 Windows Host 恢复；真实 Google/Pinterest/Yandex/Bing 多地区上传回执与图库保存/关闭/重开；Native Host 安装通信。
- **交付纪律**：TEST-ONLY / PR Draft，不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-69｜Engine Run 回归重复声明修复（精确 HEAD CI 待复验）

- **基线**：PR #102 HEAD `5844bad6c3b80023129f7e5a7f7f5a5c1d49a4d7`；OPEN / DRAFT / 未合并。BATCH-68 的生产状态修复已进入该 HEAD。
- **失败证据**：Main V4 Run `51714876052` 的 CJS 步骤实际执行 Node.js 20.20.2，在 `tests/multi-engine-task-runtime.cjs` 第 180 行因 `stalePending` 变量重复声明而 SyntaxError；同一文件第 158–163 行已有 BATCH-67 stale provider projection 测试。
- **修复**：删除重复的旧 stalePending 夹具，将“事件数量不得变化”的幂等断言并入现存 BATCH-67 夹具；保留 runtime state、manager projection、静态调用点及事件不变四项验证。未删除测试覆盖或放宽断言。
- **测试 Blob**：`a1dc9025f02dc8fae8f35b7366acd7ffd37d53d4`；Guard 中 AUTHORIZED / PINNED_FILES 对该测试的所有旧 Blob 引用已同步。
- **状态**：DUPLICATE_DECLARATION_FIXED / GUARD_PIN_SYNCED / CI_PENDING。旧 HEAD 的失败仅作为根因证据，不作为当前 HEAD 结果；新 HEAD 需重新执行 Main V4、Download Evidence、Workflow Syntax。
- **预检**：ANTI-FAIL-10/16、ANTI-START-17；将重复夹具归并而非绕过 Node 语法错误；`NEW_ANTI_PATTERN=NONE`。
- **边界**：这次 SyntaxError 不能解释为生产状态机失败。实站、Windows Host、Native Host 仍 NOT_RUN；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-68｜失败/站点失联不能清除未确认上传状态（新 HEAD CI 待复验）

- **精确基线**：PR #102 HEAD `0660f13975337a70ece3fe8b2e43e34db27d33eb`；OPEN / DRAFT / 未合并。承接 BATCH-65 的回执字段缺省保护、BATCH-66 的回执确认事件持久化，以及 BATCH-67 的 manager/runtime 投影对齐。
- **生产缺陷**：`stateFromEngineStatus` 对 `failed/site-unreachable` 优先返回普通 failed；同一 attempt 已出现 uploading/handoff-uncertain 事件但 provider 后续快照省略回执字段时，`transitionFromEngineStatus` 会把可能已经提交的上传标成普通失败。
- **修复**：
  - provider 明确给出 possible handoff 且 receipt 未确认的 `failed/site-unreachable` 映射为 `handoff-uncertain`；明确 pre-handoff failure 仍为 `failed`。
  - 同一 run 历史已有 uploading/handoff-uncertain、但未有 `upload-result-confirmed` 时，即使后续快照省略回执并报告 failed/site-unreachable，仍保持 `handoff-uncertain`。
  - 不确定态可记录 provider errorCode，但不会被转写成普通 failed。
- **新增反例**：显式 possible-handoff failure、site-unreachable、显式 pre-handoff fail；历史上传事件后接无回执 failed/site-unreachable，均逐项断言最终状态和错误码。
- **精确 Blob**：runtime `922eb46cf79d3ecf7798a56f07f1f930263e2aa7`；test `ae162d2dcfc89ccd3d78a695971d61e9b1043efd`。
- **状态**：SOURCE_PATCHED / NEGATIVE_TEST_ADDED / GUARD_PINS_SYNCED / CI_PENDING。当前 HEAD 不继承任何旧 CI 结果。
- **预检**：Software Development Audit Skill V1.13.0，commit `6e19e6c8ab509c61ac0c74fb94e4224d05c79642`；命中 ANTI-START-17、ANTI-FAIL-10/16；`NEW_ANTI_PATTERN=NONE`。
- **实机边界**：Windows Chrome、真实 Google/Pinterest/Yandex/Bing 上传与结果回执、真实 Worker/浏览器崩溃重启、Native Host 构建/安装/通信均 NOT_RUN；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-67｜批量任务管理器与 Engine Run 状态分裂修复

- **基线**：本批从 PR #102 HEAD `c11ed78736c62e56caa1fb8cf102e6a7b3760e2e` 接续；PR OPEN / DRAFT / 未合并。
- **新发现的生产缺陷**：批量执行器 `syncEngineRunStatuses()` 先由本次 provider snapshot 调用 `stateFromEngineStatus(st)` 计算 manager state，再调用 `transitionFromEngineStatus(job.runtime, st)`。运行时可能因同一 attempt 的历史事件而拒绝旧 `pending` 快照回退（保留 `uploading`），但 manager projection 仍写入 `queued`，造成 Task Center / scheduler manager 与 Engine Run v2 状态分裂。
- **根因修复**：`background.js` 的 manager state 改为 `managerStateFromRun(runtime.state)`，唯一以状态机实际接受后的 run 状态作为 manager projection；不再从未被接受的 provider snapshot 独立推导。
- **最小反例**：同一 attempt 已进入 `uploading`，随后收到不带 upload intent 的 stale `pending`；状态机保持 `uploading`，manager 必须保持 `running`。新增专项断言同时核对生产同步代码实际使用 `runtime.state`。
- **精确 Blob**：`background.js` `7212358eea5f84dc54e1857566a47f2c56f6f61f`；`tests/multi-engine-task-runtime.cjs` `58e56a34de80a9c7cc80d7fa2f5576379e69d544`；Guard `tools/main_integration_guard.py` `05f056424279a000477fc5ae569e0e668554f2c8`（background AUTHORIZED pin、测试 AUTHORIZED/PINNED_FILES 引用已同步）。
- **自动化状态**：本修复的 CJS 与精确 HEAD Main V4 / Download Evidence / Workflow Syntax 仍待最终 Guard/台账 pin 后复验；不沿用旧 HEAD CI。前一 HEAD 的 Main V4 曾出现 detail-page/cross-engine regression failure，日志归档当时不可读，仍需从新 HEAD 工件确认是否复现或已消失。
- **四目标当前判断**：
  - 任务状态：Engine Run v2 与 manager/UI 有接入，但批量 projection 本轮才修复一个状态分裂缺口，尚待全链路运行证据。
  - 失败恢复：checkpoint、lease、interrupted 与手动恢复路径已有实现和自动化覆盖；真实 Worker/浏览器重启后恢复仍 NOT_RUN。
  - 跨引擎隔离：task/generation/engine/attempt/region 与 document identity 有绑定及拒绝错配逻辑；真实多站并发、地区跳转和跨任务污染仍需宿主验证。
  - 结果证据：当前 run 保存 SHA-256 digest/count 与来源上下文引用；部分 upload receipt digest 只摘要安全标志与计数，不是站点服务端 ACK，也不是逐结果原始资产 manifest。逐项原始结果、上传回执、页面身份、图库持久化回读之间的可审计外部真值链仍未完整闭环。
- **Skill 预检**：Software Development Audit Skill V1.13.0，commit `6e19e6c8ab509c61ac0c74fb94e4224d05c79642`；命中 ANTI-START-01/02/03/05/07/08/09/10/11/14/15/17、ANTI-FAIL-10/16/18；采用当前 HEAD 与精确 Blob pin、单一活动台账、最小反例和 manager/runtime 同源投影；`NEW_ANTI_PATTERN=NONE`。
- **仍 NOT_RUN**：Windows Chrome 安装/升级/权限/F4；真实 Google/Pinterest/Yandex/Bing 上传、回执和结果回传；真实浏览器/Worker 崩溃重启恢复；Native Host 构建/安装/通信；原始结果资产与图库 close/reopen 的真实端到端外部真值核对。
- **交付纪律**：PR 继续 Draft / TEST-ONLY；不合并、不发布，不将自动化或 mock 结果表述为实机验收。

---

## 2026-12-25｜PR102-BATCH-66｜确认回执历史事件落盘补强（当前 HEAD CI 待复验）

- **基线**：PR #102 HEAD `8ddaa45483134618cdd29e588c5cde66773b1873`；OPEN / DRAFT / 未合并。
- **BATCH-65 后续代码复核**：确认 handoff-uncertain 收到有效回执后，原转换路径先记录 `upload-receipt-reconciled` 并进入 waiting-result，但没有单独写入 `upload-result-confirmed` 历史事件。BATCH-65 新增的“之后 provider 再省略回执仍允许完成”正向断言因此要求显式持久化该确认事实；不能只依赖当前 status 对象瞬时字段。
- **补强**：uploading→waiting-result 现在直接记录 `upload-result-confirmed`；handoff-uncertain→recovering 后，只要同一快照提供有效确认回执，recovering→waiting-result 也记录同一确认事件。后续快照缺省回执时，状态机可从同一 run 历史读取已确认事实；无确认事件仍 fail-closed。
- **源码 Blob**：`multi-engine-task-runtime.js` `843789d65c1adf6dd8105c6b31163746fa81799e`；回归测试仍为 `tests/multi-engine-task-runtime.cjs` `791e2e0d89577c377571f3eb8c63670eb68412a0`。
- **上一 HEAD 自动化状态**：BATCH-65 HEAD `bfb4c84e0b93653ac2490e6240de3fa50b8f4351` 的 Workflow Syntax Audit Run `51714464580` SUCCESS；Main V4 Run `51714464592` 的 detail-page/cross-engine regression 合并步骤报告 FAILURE，CJS differential 尚在执行，日志接口当时未提供可读归档。该结果不外推到本 HEAD；失败根因待可读日志/报告确认。
- **状态**：SOURCE_PATCHED / NEGATIVE_AND_POSITIVE_TESTS_ADDED / GUARD_PIN_SYNCED / CI_PENDING。必须在本 HEAD Guard pin 同步后重新执行 Main V4、Download Evidence、Workflow Syntax；BATCH-64 的 394/394 不继承。
- **实机边界**：Windows Chrome、真实 Google/Pinterest/Yandex/Bing 上传与回执、Worker/浏览器重启、Native Host 安装与通信仍 NOT_RUN。

---

## 2026-12-25｜PR102-BATCH-65｜上传回执缺省快照绕过修复（CI 待当前 HEAD 复验）

- **基线**：PR #102 HEAD `0a0c133e428698140aaa6fac53dca33138a42d22`；OPEN / DRAFT / 未合并。
- **新发现的生产缺陷**：Engine Run v2 的状态转换仅从本次 provider status 读取 uploadIntent / uploadResultEvidence。若同一 attempt 已进入 uploading / handoff-uncertain，后续 provider 快照省略这些字段，`RESULT_READY` 仍可能推进 waiting-result，`done/partial` 仍可能晋升终态。之前测试只覆盖“明确携带未确认回执”，未覆盖“回执字段整体缺省”。
- **生产修复**：`multi-engine-task-runtime.js` 现在把当前 run 的 uploading / handoff-uncertain 事件作为粘性上传尝试证据；只有当前快照确认回执，或同一 run 历史已记录 `upload-result-confirmed`，才允许进入 waiting-result / collecting / partial / succeeded。回执缺省时拒绝结果就绪和终态提升，错误码保持 `ENGINE_RUN_UPLOAD_RESULT_UNCONFIRMED`；URL 搜索等没有上传事件的流程不受影响。
- **新增最小反例**：同一 attempt 进入 handoff-uncertain 后，分别省略回执发送 `done`、`partial`、`RESULT_READY` 均必须拒绝且原 run 不变；确认回执后，再省略字段的后续 done 才允许成功。
- **源码 Blob**：`multi-engine-task-runtime.js` `11a1fe467c5a77797fc902ef5ea97c3b58803df3`；`tests/multi-engine-task-runtime.cjs` `791e2e0d89577c377571f3eb8c63670eb68412a0`。
- **状态**：SOURCE_PATCHED / NEGATIVE_TEST_ADDED / GUARD_PIN_PENDING / CI_PENDING。此处不继承旧 HEAD 的 394/394 或任何旧 CI 结果；必须在 guard pins 同步后的新 HEAD 重跑 Main V4、Download Evidence、Workflow Syntax。
- **预检**：Software Development Audit Skill V1.13.0；命中 ANTI-START-17、ANTI-FAIL-10/16；按最小反例修生产状态转换而非放宽断言；`NEW_ANTI_PATTERN=NONE`。
- **实机边界**：Windows Chrome、真实 Google/Pinterest/Yandex/Bing 上传与回执、Worker/浏览器重启、Native Host 仍 NOT_RUN。

---

## 2026-12-25｜PR102-BATCH-63｜当前 HEAD 自动化准入闭环与 TEST-ONLY 包门禁

- **当前源码基线**：PR #102 `53cc746c5a55f3440a3bd3157d65741fbc8b3b54`，OPEN / DRAFT / 未合并。以下 CI 结果均关联此精确 source HEAD；CJS 的 merge-checkout SHA 单独记录，不混用。
- **Workflow syntax**：Run `51703859861` SUCCESS。
- **Main V4**：Run `51703859841` SUCCESS，37/37 steps；CJS Artifact `17815712905`，merge-checkout SHA `2817b637beafaa55407e8fe1850d8e58c8c04411`，394/394 PASS、0 FAIL、0 missing。分类 retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167；new_failure_same_test=0、prior_failure_still_open=0、changed_test_failure=0、new_test_failure=0、missing_test=0。
- **Download Evidence / 七界面 DOM**：Run `51703859870` SUCCESS；下载证据 Job 24/24、Seven-page UI/DOM Job 22/22。
- **关键回归**：`main-v4-search-never-auto-download.cjs` 6/6；`wf-learned-upload-gallery.cjs` 65/65；`engine-run-manager.cjs` 11/11；`main-v4-concurrent-engine-recovery.cjs` 7/7；`multi-engine-task-runtime.cjs` runner exit 0；跨引擎来源证据、批次去重、图库身份联动等专项通过。
- **集成证据**：Artifact `17815658369`；Python DOM 20/20；Native history 22/22，覆盖 10,000-row 持久化、close/reopen、backup/restore、并发容量与选择删除隔离。七界面离线截图覆盖 1440×900 和 390×844；metadata 明确 `visualAcceptance=NOT_RUN`，不代表人工视觉验收。
- **Native Host**：`kz-native-host-protocol.cjs` 为 `optional-native-host-not-built`；合约测试通过不等于 Native Host 已构建/安装。
- **TEST-ONLY 包工作流**：`.github/workflows/browser-test-package.yml` 已启用，使用 `workflow_dispatch`，必须输入当前 PR HEAD 的 40 位 `source_commit`；工作流会再次核验该 SHA 是 PR #102 当前 OPEN HEAD，且三条 admission workflow 的所有 Job 均成功，再从该 SHA 构建 runtime-only ZIP，生成 BUILD-IDENTITY / SHA-256，并写入 `host_acceptance=NOT_RUN`。本轮没有包 artifact；当前连接没有 workflow_dispatch 写入动作，不能替用户点击或伪称已构建。工作流入口：https://github.com/hc1239154642-tech/-/actions/workflows/browser-test-package.yml
- **仍 NOT_RUN**：Windows Chrome 实机安装/升级/权限与 F4、Google/Pinterest/Yandex/Bing 各地区真实上传与回执、浏览器/Worker 重启、Native Host 安装/协议/本机通信。I01–I12 仍须按当前有效宿主证据独立签收；离线 CI 不得替代。
- **交付状态**：自动化准入通过；TEST-ONLY 包待按精确当前 HEAD 手动 dispatch；不合并、不发布。

---

## 2026-12-25｜PR102-BATCH-62｜已确认回执不得倒退

- **基线**：PR #102 HEAD `60afe983d4603420ba6f4795eadd5150a2972fbc`；CJS Artifact `17815857232`：393/394 PASS、1 FAIL。唯一失败为 `multi-engine-task-runtime.cjs`：状态已进入 collecting 后，模拟 provider partial 携带 unconfirmed receipt，系统以通用 `ENGINE_RUN_TRANSITION_FORBIDDEN` 拒绝回退，而测试要求专用回执错误。
- **根因**：BATCH-61 已阻止 stale pending 回退并让 r15-s61 upload replay 通过；但专用回执错误条件只覆盖 handoff-uncertain，未覆盖已经进入 waiting-result/collecting/partial/succeeded 的已推进 attempt。
- **修复**：当同一 attempt 已推进到 handoff-uncertain 或更后阶段，而 provider 又报告 partial/done/success/no-results 且回执未确认时，统一抛出 `ENGINE_RUN_UPLOAD_RESULT_UNCONFIRMED`；不允许回执从 confirmed 退回 unconfirmed，也不把它转成成功或普通失败。
- **回归结果（精确 HEAD `7875931354af2f194b6c049752dff5bc626f72d7`）**：
  - Main V4 initial integration admission Run `51702701704` SUCCESS；原始 CJS differential `394/394 PASS`，0 failed / 0 missing；Detail-page/cross-engine provenance、M144、Alpha4、M149、Native Chromium upload identity、17 Python DOM、Gallery eight-action、B05/B06、双设置页统一管理器、七页面关联 DOM/Chromium 等全部适用步骤通过。
  - Download evidence consistency Run `51702701724` SUCCESS；download-evidence-regression 与 Seven-page V4 UI/offline DOM 两个 Job 均 SUCCESS。Engine registry/capability/fair scheduler 82 项、manager 13/13、暂停恢复 22/22、批量恢复/下载证据与跨模块回归均通过。
  - Workflow syntax Run `51702701694` SUCCESS。
  - 证据工件：Main V4 admission `17816445089`（2,153,754 bytes）；完整 CJS differential `17815803145`（218,993 bytes）；七页面 UI/DOM `17815917974`（1,934,923 bytes）。均为当前 HEAD 对应运行产物，尚未下载逐文件复核。
- **本批状态**：runtime `638a8450788f189b56a4b5f247784f4901a5f842` / focused assertion `28df840dcf85301d6a716f7920fa1644d23a6c14` 已通过上述精确 HEAD 自动化回归；SOURCE/INTEGRATION/AUTOMATED-CI=PASS。自动化证据不等于实站或宿主验收。
- **下一道门禁**：TEST-ONLY workflow 尚未触发。需在 [browser-test-package workflow](https://github.com/hc1239154642-tech/-/actions/workflows/browser-test-package.yml) 手动 Run workflow，`source_commit=7875931354af2f194b6c049752dff5bc626f72d7`；构建后核对 ZIP CRC、Manifest、BUILD-IDENTITY、source SHA 与包 SHA-256，再进行 Windows Chrome/真实网站/Native Host 实测。
- **实机边界**：Google 八地区、Pinterest JP/UK、Bing UK/AU、Yandex KZ/TR 的真实上传/回执/结果页、同任务恢复、跨引擎隔离、Worker/浏览器重启、安装回滚仍 NOT_RUN；I01–I12 仍按工作流报告保持 STATUS_NOT_PASS。

---

## 2026-12-25｜PR102-BATCH-61｜上传状态单调性与重放兼容修复

- **基线**：PR #102 HEAD `d692db1a6fa9b5f074ba5ded62ac7973024a6821`；CJS Artifact `17815448316`：392/394 PASS、2 FAIL。失败项：`multi-engine-task-runtime.cjs` 的 unconfirmed partial 异常断言；`r15-s61-upload-replay.cjs` 在重放入口收到旧 `pending` 状态时出现 `ENGINE_RUN_TRANSITION_FORBIDDEN:uploading:queued`。
- **根因 1**：状态归一化已把未确认的 provider partial 映射回 handoff-uncertain，因此同状态/重复 partial 不应被误认为成功晋升；原测试断言没有覆盖这个新的 fail-closed 映射。
- **根因 2**：上传重放入口会先收到旧的 `pending` 通知，但该 attempt 的 runtime 已经进入 uploading / waiting-result；旧 pending 不得把同一个 attempt 回退到 queued。
- **修复**：带 upload intent 的 pending 依据回执映射为 uploading / handoff-uncertain / waiting-result；没有 upload intent 的 stale pending 不得使已推进 runtime 回退；重复同状态更新成为幂等 no-op；handoff-uncertain 收到未确认的 provider partial/done/no-results 明确抛出 `ENGINE_RUN_UPLOAD_RESULT_UNCONFIRMED`。
- **新增回归**：stale pending 单调性、pending+confirmed receipt、pending+unconfirmed handoff、uncertain partial promotion rejection。
- **本批状态**：runtime `639d3e522446abc1768da9c80c179beb01e5ba89` 与 CJS 测试 `309bb86c398369edd72bc1a7bcf04e38f66e6283` 已修改，Guard pins / 精确 HEAD CI 待执行；392/394 是上一 HEAD 证据，不外推。
- **实机边界**：Windows Chrome、真实引擎站点上传回传、浏览器崩溃恢复、Native Host 仍 NOT_RUN。

---

## 2026-12-25｜PR102-BATCH-60｜终态回执绕过漏洞修复

- **基线**：PR #102 HEAD `f4f9ac921b0d7d04f4079fa3d0de9ae2423f5615`。BATCH-57 的 Download Evidence Run `51700752758` 报告旧 fixture 的状态机回归；BATCH-58/59 已修复 fixture 的独立回执模拟和确认时序。
- **生产缺陷**：源码复核发现 `stateFromEngineStatus` 对 `done/success/no-results/partial` 提前返回，可能让 `preparing + uploadIntent` 在没有本 attempt 结果回执时直接晋升终态；旧 transition guard 只约束当前 state 已是 uploading/handoff-uncertain 的情况。
- **生产修复**：新增统一 `uploadReceiptState`，先核对 upload intent/handoff/result receipt，再解释 provider terminal status。未确认回执统一保持 uploading 或 handoff-uncertain；confirmed upload 的事件必须保留 uploading→waiting-result，uncertain reconciliation 必须经过 recovering→waiting-result；从 queued 开始的已确认路径也补齐 preparing/uploading/waiting-result。
- **新增反例**：preparing + uploadIntent + done + unconfirmed receipt 必须产生 queued→preparing→uploading→handoff-uncertain；queued/preparing + confirmed terminal success 必须产生 queued→preparing→uploading→waiting-result→succeeded；无 upload intent 的 URL 搜索仍可直接成功。
- **本批状态**：生产源码与状态机测试待提交；runtime `ab9c6e43c95cd66b000536a76958d6fca31bd0f2`、runtime test `da337066dfe2d13dfa595170cc834a51fd922af2`；Guard pins 与精确新 HEAD CI 待执行。旧 HEAD 的 394/394 不继承。
- **验收边界**：仍需精确新 HEAD 的 CJS、Main V4、Download Evidence、Workflow Syntax、离线 Chromium；Windows/实站/Native Host 仍 NOT_RUN。

---

## 2026-12-25｜PR102-BATCH-59｜上传回执确认时序夹具修正

- **基线**：PR #102 HEAD `ba0b450a46f77383934e3cbfd828afd425b209cf`；Run `51701381097` 的 Download Evidence Job 暴露 `tests/main-v4-search-never-auto-download.cjs` 第 1/6 子测试失败（5/6 PASS）。错误为 `RESULT_EVIDENCE_NOT_CONFIRMED`，发生于结果发布回调。
- **根因**：夹具在调用 `onPage`（生产路径会立即执行发布回执校验）之后才设置 `resultEvidenceConfirmed`，确认顺序晚于发布，因此失败符合生产契约。
- **修复**：夹具先完成模拟结果路由和有效图片校验，再确认该 engine 独立的上传结果回执，最后调用 `onPage`；这不是预先伪造 handoff，也没有放宽生产门禁。上传/就绪/采集失败用例仍不确认回执。
- **状态**：fixture patched / Guard pin synchronized / CI pending。上一轮 394/394 不能继承为本 HEAD。
- **边界**：真实 Windows、实站上传回传、浏览器崩溃恢复和 Native Host 仍 NOT_RUN。

---

## 2026-12-25｜PR102-BATCH-58｜上传回执状态机回归夹具补齐

- **基线**：PR #102 HEAD `6d034cbd247e2d440d8289db1d369982f6d17d48`；BATCH-57 的上传回执门禁生产代码已提交，但 Download Evidence Run `51700752758` 暴露旧测试 `main-v4-search-never-auto-download.cjs` 仍使用 `wrap:x=>x` 和仅含 baselineCount 的假 session，既不记录 handoff，也不模拟结果页读取后的确认回执，导致正常成功用例在 final succeeded 阶段被正确拒绝。
- **根因**：测试夹具绕过了生产 `JingSouUploadResultSession.wrap/accept` 的回执推进语义；不是放宽状态机的理由。生产门禁继续要求 upload intent 存在时必须由该 attempt 的 resultEvidenceConfirmed=true 才能晋升。
- **修复**：fixture 改为每个 engine 独立维护 receipt；upload mock 返回 handoffAttempted 证据；只有模拟的结果页采集成功后才设置 resultRouteObserved / validUniqueImages / resultEvidenceConfirmed。失败采集不确认回执；各 engine 的 receipt 不共享。
- **本批 Blob**：test SHA `254e1b52f65931a3c547de186111dd05bcd71ca6`；生产 `multi-engine-task-runtime.js` 不作放宽。
- **状态**：fixture reordered so result collection completes before receipt confirmation / Guard pin synchronized / CI pending。BATCH-57 的新 HEAD 不继承前一 HEAD 的 394/394。
- **验收边界**：仍需完整 Main V4、Download Evidence、Workflow Syntax、CJS 与离线 Chromium 通过；Windows/真实站点/Native Host 仍 NOT_RUN。

---

## 2026-12-25｜PR102-BATCH-57｜上传回执先于结果采集的状态机门禁

- **基线**：PR #102 HEAD `448eee29acec88764dd728cc83bdfd55ecbf4ff2`。Run `51700092977` Workflow Syntax PASS；Run `51700093004` Download Evidence PASS；Run `51700093000` 的 CJS differential Artifact `17815105514` 为 394/394 PASS、0 FAIL；Main V4 其余 DOM/Chromium 工作仍在执行中。
- **CJS 失败收敛**：前一 HEAD `4ae11cc` 的唯一 CJS 失败是 `wf-learned-upload-gallery.cjs` VM 缺少 `JingSouIdentity`；后续提交补齐 identity、engine capability/health、read-recovery、upload-confirmation 与 upload-result-session 等真实模块依赖，新 HEAD 的 CJS 已恢复 394/394。
- **生产契约强化**：原状态映射先检查 page/collect 标志、后检查上传回执，可能允许“结果页可见”覆盖尚未确认的上传回执。现调整为：
  - upload intent / upload stage / write-attempt / handoff receipt 存在时，先核对该 engine attempt 自己的 `resultEvidenceConfirmed`；
  - handoff 可能发生但结果回执未确认 → `handoff-uncertain`；尚未 handoff → `uploading`；
  - 仅在回执确认后进入 `waiting-result` / `collecting`；uploading 进入 collecting/partial/succeeded 必须经过 waiting-result；uncertain 恢复必须经过 recovering；
  - 纯 URL 搜索没有 upload intent 时保留原有直接采集路径。
- **新增最小反例**：同一任务中即使 page=2 且页面可见，只要 upload receipt 未确认，状态仍为 handoff-uncertain；不得晋升 partial/succeeded；确认回执后恢复事件必须经过 recovering 再 collecting。
- **本批 Blob**：
  - `multi-engine-task-runtime.js` `8852ce4a63a1d8c28790577039c056649268d4ef`
  - `tests/multi-engine-task-runtime.cjs` `85d2a87cb3cac629c94ca2d765eb32ab0c1c398d`
- **当前状态**：SOURCE_PATCHED / NEGATIVE_TEST_ADDED / GUARD_PIN_PENDING / CI_PENDING。此批状态机硬化尚未在新 HEAD 执行；前一 HEAD 的 394/394 不得继承为本批结果。
- **完整闭环仍未签收**：还需新 HEAD 完整 CJS/Main V4/Download Evidence/Chromium/Workflow Syntax 全通过；随后 TEST-ONLY 包身份与 ZIP 完整性核对；最后 Windows Chrome 对 Google 八地区、Pinterest JP/UK、Bing UK/AU、Yandex KZ/TR 真实上传、同任务恢复、跨引擎隔离、Worker/浏览器重启与安装回滚逐项验收。实站与 Windows host 仍 NOT_RUN。
- **预检**：preflight_stage=HARDEN_AND_RETEST；matched_ids=ANTI-START-01/02/03/06/07/10/11/15/17/18/20/21、ANTI-FAIL-10/16/18；unknown_ids=NONE；NEW_ANTI_PATTERN=NONE；无真实子代理 spawn 能力，不把并行工具调用冒充子代理。

---

## 2026-12-25｜PR102-BATCH-56｜Engine Run v2 接入回归与 Guard 启动缺陷修复

- **基线**：PR #102 HEAD `a42be1bffa97c26b01fe19e72881353fc717e0ac`；BATCH-54 首次将统一 Engine Run v2 接入 live/custom/batch 路径，BATCH-55 已修正首次 live/custom restart fixture。
- **失败证据**：Run `51697619729` 首轮 CJS differential 为 391/394，失败为 `main-v4-gallery-retry-generation.cjs`、`multi-engine-task-runtime.cjs`、`wf-learned-upload-gallery.cjs`；修复前三项后复跑为 393/394，唯一剩余失败为 `wf-learned-upload-gallery.cjs` 的 VM 未注入 `JingSouIdentity`（前次已补入 `JingSouTaskRuntime`）；Run `51697619703` 的 Engine registry/scheduler Job 因同一 runtime fixture 失败；Main V4 Guard 在 `PINS` 初始化时报 `NameError: SOURCE is not defined`，M149 hardening 因 Guard 无法启动而连带失败。
- **根因与修复**：
  1. live/custom test fixture 错误地从 uploading 直接转 collecting；改为合法的 uploading→waiting-result→collecting 事件序列，不放宽生产状态机。
  2. batch restart test 对源码做连续字符串匹配，误把换行视为契约差异；改为允许空白换行的正则，身份条件仍逐项精确匹配。
  3. learned-upload VM fixture 只加载了主流程函数，遗漏新增的 SHA-256 证据 helper、TextEncoder、共享 SearchContinuation、`JingSouTaskRuntime` 与 `JingSouIdentity` 等 live/custom 调用链模块；将实际依赖一次性注入 VM，保持生产代码不变。
  4. Main integration Guard 的模块头/import/历史 SHA 常量在 BATCH-54 编辑时被误删；恢复来自已通过基线的完整前导定义，并补齐与 AUTHORIZED 之间的换行，避免模块语法损坏；再同步本批测试 Blob 与活动台账 Blob pins。
- **本提交状态**：回归夹具与 Guard 修复已写入；本轮 393/394 的最后一项身份/引擎共享模块依赖已补齐，CI 尚待新 HEAD 复跑。真实 Windows/实站/Native Host 验收仍独立 NOT_RUN。

---

## 2026-12-25｜PR102-BATCH-55｜首次实时/自定义 Worker 恢复测试夹具修正

- **基线**：PR #102 HEAD `4dd143467b7fa3dcea3b5d23ab179bcf3ae83d9d`；Run `51697254656` 的 CJS 步骤在 `tests/main-v4-gallery-retry-generation.cjs:152` 失败。
- **失败证据**：live/custom restart fixture 直接复制 UI 展示用的手写 runtimeSummary 对象，只覆盖 state/managerTaskId，没有通过 `TaskRuntime.createEngineRun` 构造完整的 Engine Run v2 event history。恢复器调用 `matchesContext` 时按运行时契约拒绝不完整 fixture，故状态保持 uploading；这不是生产 manager scope 或 transition 失败。
- **修复**：测试改为对 live/custom 分别调用 `TaskRuntime.createEngineRun`，再按 queued→preparing→uploading（custom 另到 collecting）构造合法 runtime；manager wrapper 与 runtime 的 task/generation/engine/attempt/region/manager ID 全部一致。保留恢复器 fail-closed 校验，不放宽生产身份验证。
- **当前测试 Blob**：`tests/main-v4-gallery-retry-generation.cjs` `ab4a6da6e2d93f1d33365782ac8751484fc8e4e9`。
- **状态**：测试夹具修复已生成，Guard 与台账指纹待同步；尚未复跑。
- **预检**：preflight_stage=FIX_TEST_FIXTURE；matched_ids=ANTI-FAIL-10/16/18、ANTI-START-10/17；unknown_ids=NONE；NEW_ANTI_PATTERN=NONE。

---

## 2026-12-25｜PR102-BATCH-54｜Engine Run v2 接入首次实时与自定义多引擎搜索

- **基线**：PR #102 当前 HEAD `32ac13275e24a3ef9744122de77a93aaa5a80cb6`；保留并继承 BATCH-53 的批量任务浏览器重启恢复与任务中心 batch identity 修复。Skill V1.13.0 / `8a6c02710ae949cced791cace92f835462da2d42`。
- **统一设计**：继续复用 `multi-engine-task-runtime.js`、现有 `globalSearchManager`、Gallery task、`JingsouTaskDB` 和原有 upload session；不创建新的 manager 或第二份任务状态库。
- **首次内置引擎 fan-out**：
  - 每个 provider 建立独立 attempt/run，绑定 gallery task/generation、engine ID、region、manager ID；同一 task 的 provider 之间不共享 attempt、页面身份或结果集。
  - publish 前通过统一 `transitionFromEngineStatus` 同步 queued/preparing/uploading/handoff-uncertain/waiting-result/collecting/partial/succeeded/failed/cancelled/interrupted。
  - source input、上传回执和每引擎 staged image-set 以 SHA-256 证据引用保存；页面身份仅在 tab/document receipt 可核实时绑定。
- **自定义引擎**：
  - `openCustomReverseSearches` 的 gallery task 路径使用独立 `custom-search:` manager ID、attempt 和 Engine Run v2；standalone 无 gallery task 时不伪造持久化 gallery runtime。
  - 导航、上传前、上传交接、结果观察、分页 checkpoint、最终结果/失败/人工核验阶段更新同一 runtime；结果回调保留 managerJob，防止覆盖 attempt 和证据。
  - 学习规则/权限复核失败、opened/input-set/manual 等需人工处理状态标记为 interrupted，不伪报成功；上传回执不确定时维持 uncertain，不能重发上传。
- **恢复与界面**：
  - 在 BATCH-53 已覆盖的 gallery-retry / batch-engine manager identity 之外，恢复器和任务中心增加精确初始 live task ID、custom-search manager scope；仍逐项核对 gallery generation、engine、attempt、manager generation 和 region。
  - batch 页面按 batchTaskId/generation/itemIndex/engine/attempt 校验 runtime，展示细分状态、证据数量和页面绑定状态；隐藏 SHA 摘要及 document token。
  - 批量 Worker 重启恢复将对应 engine status/runtime 标记 interrupted，保留已提交图片与证据；用户明确继续前不自动重传。
- **当前 Blob**：
  - `multi-engine-task-runtime.js` `473a3499876143a933599e19a1e0a1ff7f5f8a5c`
  - `background.js` `64e81ac0b1f005d74d08abdea8ba98034a0b90b3`
  - `tasks.js` `4e8ce31e28a36b9328bb7d821fdd9a74a40804c2`
  - `batch.js` `f32d2468e6b8a995f93b55ac8ecc02d60efb87b8`
  - `tests/multi-engine-task-runtime.cjs` `96da1262ede42d4617f52c897fcccf3c7a9fc3aa`
  - `tests/main-v4-gallery-retry-generation.cjs` `2a7cbd1b17b4ce3aa7641ce77328a8b2d73d60cb`
- **测试状态**：新增状态映射/uncertain 对账、首次 live/custom runtime、批量 UI 证据脱敏、跨引擎身份拒绝、Worker restart 状态转移断言；尚未运行新 HEAD CJS/CI。当前 SOURCE_PATCHED / TEST_ADDED / GUARD_PIN_PENDING / CI_PENDING。
- **验收边界**：当前自动化尚未执行；后续必须先跑完整 CJS、Main V4、Download Evidence、Chromium 和 Workflow Syntax。真实 Google/Pinterest/Yandex/Bing 区域上传、Windows Chrome 重启/安装回滚仍 NOT_RUN；不得把离线自动化描述为实机签收。
- **预检**：preflight_stage=INTEGRATE；matched_ids=ANTI-START-01/02/03/06/07/10/11/15/17/18/20/21、ANTI-FAIL-10/16/18；unknown_ids=NONE；NEW_ANTI_PATTERN=NONE；当前分支已前进 12 commits，所有修改均基于最新 HEAD 32ac，不回退 BATCH-53。

---

## 2026-12-25｜PR102-BATCH-53｜批量任务浏览器重启状态对齐

- **代码基线**：PR #102 源码 HEAD `c0cd77cd7d418e8b3a7d9765c73651089eb58db2`；background.js Blob `c251f2bb45b606463e1cff519f92700f8268fef5`；tasks.js Blob `fb789b06e466d498a316c7811d762630896efeac`；回归测试 Blob `32d200d5984bb2dd814380aff8d652471502f63c`。
- **根因**：浏览器重启时，普通批量任务使用 `batchTaskId/batchGeneration` 和 `batch-engine:` manager identity；原恢复器及任务中心只识别 Gallery Retry 的 `galleryTaskId/galleryGeneration`，导致外层状态与 V2 runtime 状态可能分离。
- **修复**：恢复器识别 Gallery Retry 与普通 batch-engine 两种 schema；严格匹配 task/generation/engine/attempt/manager generation 后，才为允许迁移的 V2 runtime 追加 `BROWSER_RESTART_INTERRUPTED`，保留原 evidenceRefs。任务中心同步识别 batch-engine runtime，展示状态、证据数量及页面身份，但隐藏 document token 与 evidence digest。
- **新增回归**：批量任务上传中重启、外层/manager/runtime 状态同步、重启事件、证据引用保留、任务中心身份匹配及脱敏；新测试 `main-v4-gallery-retry-generation.cjs` PASS。
- **精确 HEAD 自动化证据**：
  - Workflow syntax audit Run `51695424576` — SUCCESS。
  - Download evidence consistency regression Run `51695424590` — 两个 Job 均 SUCCESS；Full V4 source admission Guard PASS。
  - Main V4 initial integration admission Run `51695424581` — SUCCESS；37 steps 全部完成，无失败。
  - CJS differential Artifact `17812731708`：394/394 PASS、0 FAIL、0 missing；new_test_failure=0；`main-v4-gallery-retry-generation.cjs` PASS。
  - Main V4 evidence Artifact `17813242290`；离线 DOM、Chromium popup/worker/gallery、网页提取、历史/下载事务与七组离线证据身份核验通过。
  - Global task manager 22/22 PASS；Gallery Retry queue 13/13 PASS；跨引擎 provenance 回归 4 组 PASS；批量任务并发恢复 7/7 PASS。
- **验证边界**：上述为当前 HEAD 的自动化/离线 Chromium 证据，不等于真实网站或 Windows 实机验收。Windows Chrome 崩溃/重启、真实 Google/Pinterest/Yandex/Bing 上传与结果回传、插件关闭/浏览器重启后真实恢复、Native Host 安装/协议仍 NOT_RUN。CI 明确 `functional_acceptance=NOT_RUN`；cleanup/release 仍 BLOCKED，不得发布。
- **交付状态**：TEST-ONLY；PR 继续 OPEN / DRAFT，不合并、不发布，不自动重放不确定上传。


---

## 2026-12-24｜PR102-BATCH-52｜Guard 同名 Blob 误替换修正

- **基线**：PR #102 HEAD `76056381afe68eaafc8c52b216ec9d274964c79f`；BATCH-51 同步后 Guard 仍失败。
- **根因**：BATCH-51 更新 `tests/main-v4-batch-engine-dedup.cjs` 时，其旧 SHA `b62d20fc...` 与另一独立文件 `tests/page-image-extraction.cjs` 的正确 SHA 相同；全局替换误把后者的 supplemental pin 和 AUTHORIZED after/test_blob 一并改成了 batch-dedup 新 SHA `a4e6d23f...`。
- **修复**：按文件路径分别恢复 `tests/page-image-extraction.cjs` 的正确 Blob `b62d20fc6fc0823f0162dbce0eb0f27e2c08a144`，保留 `tests/main-v4-batch-engine-dedup.cjs` 的实际 Blob `a4e6d23feff517cba21266ef092bcdf5f52ebc6a`。
- **状态**：Guard 与台账 Blob 已生成，待提交后重跑；不改任何测试源码。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=76056381afe68eaafc8c52b216ec9d274964c79f；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-51｜AUTHORIZED 当前测试 Blob 指纹复核

- **基线**：PR #102 HEAD `814e1f2bd0543c8eda8b4fe9adebf02d68d454bb`；Main V4 Guard 步骤仍失败。
- **根因定位**：append-only ledger 与 supplemental `PINNED_FILES` 均逐字节匹配；进一步按 `AUTHORIZED.after` 核对当前 Git tree，发现两项旧指纹：
  - `tests/r15-s61-s63-persistence-fence.cjs`：Guard 5ab9b041db18fba480fcdf532a28cf24341fe519，当前 HEAD e7782bed9696e905c581843021e124389360058e。
  - `tests/main-v4-batch-engine-dedup.cjs`：Guard b62d20fc6fc0823f0162dbce0eb0f27e2c08a144，当前 HEAD a4e6d23feff517cba21266ef092bcdf5f52ebc6a。
- **修复**：将两项 AUTHORIZED 的 after/test_blob pin 同步到当前实际 Blob；不修改测试源码、不降低回归门禁。此前唯一 supplemental pin mismatch（r15-s61-upload-replay）已在 BATCH-50 同步。
- **状态**：Guard 与台账新 Blob 已生成，待提交后重跑 Main V4 Guard。
- **当前 Blob**：r15-s61-s63=e7782bed9696e905c581843021e124389360058e；main-v4-batch-engine-dedup=a4e6d23feff517cba21266ef092bcdf5f52ebc6a。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=814e1f2bd0543c8eda8b4fe9adebf02d68d454bb；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-50｜Guard 当前 HEAD 测试指纹同步

- **基线**：PR #102 HEAD `17ef89bf5bf69e6130c17c8d9114f85c54029b96`；Main V4 的 Guard 步骤仍失败。
- **根因**：逐项比较 Guard 声明的当前源码 Blob pins 与当前 Git tree，发现唯一不一致项为 `tests/r15-s61-upload-replay.cjs`：Guard 仍固定旧 Blob `6ef5d8e1260ca40aede4c9e27a2174f07bb27b79`，当前 HEAD 实际 Blob 为 `7bd3f9b2e3b382f209b47667cb22346a0c0b9c1a`。其余显式 path/blob pins 均匹配。
- **修复**：只把该测试的 Guard pin 更新为当前 HEAD 实际 Blob；不改测试内容、不跳过测试、不改变保护规则。
- **状态**：Guard 与台账新 Blob 已生成，待提交后重跑。
- **当前测试 Blob**：`tests/r15-s61-upload-replay.cjs` 7bd3f9b2e3b382f209b47667cb22346a0c0b9c1a。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=17ef89bf5bf69e6130c17c8d9114f85c54029b96；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-49｜任务中心 attempt 断言对齐源码分行

- **基线**：PR #102 HEAD `48b4977536e0fef057bee66b89a4707f3b66a00e`；Run 51616418537 Download evidence 在 `main-v4-gallery-retry-generation.cjs:93` 失败。
- **根因**：任务中心生产代码的 attemptId / managerTaskId / managerGeneration 校验跨两行书写；测试把三个条件要求为一个连续源码子串，属于格式敏感断言，不是身份校验缺失。
- **修复**：测试分别验证 attemptId+managerTaskId 子串和 managerGeneration 子串，继续要求两个字段同时存在；不放宽生产运行时的上下文匹配。
- **状态**：测试 Blob 已生成；Guard 与台账指纹待同步后提交，再由新 HEAD 自动重跑。
- **测试 Blob**：`tests/main-v4-gallery-retry-generation.cjs` 4a266981f0ac4644616bc0ba6c157002c2f887a0。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=48b4977536e0fef057bee66b89a4707f3b66a00e；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-48｜重试返回证据链测试契约同步

- **基线**：PR #102 HEAD `1b64d11f6f9052ce40b21397cc96bead5780e42b`；Run 51616009607 的 Download evidence 在 `main-v4-retry-final-write-fence.cjs` 的 stable 场景失败。
- **失败证据**：生产重试函数已返回 `{count,total,evidence}`，其中 evidence 含 taskId、taskCreatedAt、engineId、attemptId、page-committed phase、checkpoint digest、committed/staged image-set digest 与原 Document 身份；测试仍对整个返回对象执行旧的严格等值 `{count:1,total:1}`，把新增且必须保留的证据字段误判为回归。
- **修复**：测试改为分别断言 count/total 与完整的 evidence 身份字段、SHA-256 格式、两组图片计数、tabId/documentId；不删生产 evidence，不降低写入围栏。
- **状态**：测试 Blob 已生成；Guard 与台账指纹待同步，提交后重新跑 Download evidence、Main V4 与 Workflow Syntax。
- **测试 Blob**：`tests/main-v4-retry-final-write-fence.cjs` d3d1f2d329dd97f32088d4990eaa776d37a2ce62。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=1b64d11f6f9052ce40b21397cc96bead5780e42b；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-47｜跨 realm 任务输入与重试 harness 依赖闭合

- **基线**：PR #102 HEAD `d9e72edb6c1b90d634cbb0276143d36f65871ef6`；前序 Run 51614985108 / 51614985124 已完成并记录 CJS 失败。
- **失败证据**：
  1. `main-v4-concurrent-engine-recovery.cjs` 的 9 个并发/持久化故障场景统一在 Engine Run 建立时抛出 `ENGINE_RUN_INPUT_INVALID:object`。测试通过隔离执行器传入普通跨 realm 对象；运行时 `plain()` 仅接受本 realm 的 `Object.prototype`，误拒绝结构完全普通的跨 realm 输入，导致注册表变更、持久化故障、并发成功等场景未进入原故障点。
  2. `main-v4-retry-final-write-fence.cjs` 的取消和并发 harness 已扩展 `JingSouTaskRuntime/JingSouIdentity` 参数，但两个调用点未同步注入，造成参数错位；取消契约错误码未到达原断言。
- **修复**：
  1. `multi-engine-task-runtime.js` 的 plain-object 校验现在接受本 realm 或其他 realm 的普通 Object prototype，同时仍拒绝数组、非对象、自定义原型对象；不放宽状态字段、身份字段或证据字段校验。
  2. 新增跨 realm createEngineRun 与 matchesContext 回归，验证 taskId / generation / engineId 身份仍按原契约匹配。
  3. retry final-write fence 的取消和并发隔离 harness 补齐两个运行时依赖，保留确定性 UUID、Web Crypto 摘要和取消错误码断言。
- **未改变**：生产任务状态迁移、manager generation、attemptId、地区隔离、任务写入 CAS、上传不确定态不自动重放的规则。
- **状态**：补丁与 Guard 指纹已生成，待提交；下一 HEAD 自动重跑 Main V4、Download evidence、Workflow Syntax。未将旧 Run 失败改写为通过。
- **源码 Blob**：`multi-engine-task-runtime.js` 0e7f664515694e55fc4344630fc0456da36c575b；`tests/multi-engine-task-runtime.cjs` 50f510f8f69a84bf61119a029736c06c69a8a22f；`tests/main-v4-retry-final-write-fence.cjs` 96303cffb5877697cec8d8021c4df606be1810a9。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=d9e72edb6c1b90d634cbb0276143d36f65871ef6；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-46｜任务中心状态摘要测试夹具修正

- **基线**：PR #102 HEAD `a7faddcf2293e55c7cb526218836d0c328ac6d36`；BATCH-45 的任务中心集成已提交，自动回归正在运行。
- **发现**：新增的 `main-v4-gallery-retry-generation.cjs` 提取任务中心纯函数时，测试夹具把换行符写成了双重转义字面量，导致提取范围无法匹配；不是生产 `tasks.js` 语法或状态逻辑问题。
- **修复**：测试夹具恢复单层 `\n` 转义，使 `indexOf("\\nasync function ...")` 与 `new Function(... + "\\nreturn ...")` 在运行时实际匹配换行；保留状态、证据计数、跨引擎错配隔离和敏感字段不泄漏断言。
- **状态**：测试 Blob 已修复；Guard 与台账指纹待同一提交同步。BATCH-45 UI 集成与本批测试尚未获得新 HEAD 的最终回归结果。
- **测试 Blob**：`tests/main-v4-gallery-retry-generation.cjs` 31c0afcc04fe5309e10a7071d21f9e4410fb0c10。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=a7faddcf2293e55c7cb526218836d0c328ac6d36；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-45｜任务中心接入 Engine Run 状态与证据摘要

- **基线**：PR #102 HEAD `e955af1b33e79cadfb58433cb8474d99a078ae55`；前一提交的自动回归仍在执行/汇总中，本批 UI 集成尚未测试。
- **现状核查**：后台已将 V2 Engine Run 状态、任务/引擎/地区/attempt/manager generation 绑定、上传与图集 SHA 证据持久化到 `engineStatuses[].managerJob.runtime`；任务中心 `tasks.js` 原先只显示旧 recoveryCheckpoint / managerJob 状态，没有读取 V2 runtime 的 granular state/evidenceRefs。
- **集成**：任务中心现在识别 queued/preparing/uploading/handoff-uncertain/waiting-result/result-timeout/collecting/partial/succeeded/paused/recovering/interrupted/failed/cancelled；显示状态、有效哈希证据条目数量和“页面身份已绑定”提示，不显示 attemptId、Document token、URL 或哈希值。
- **隔离规则**：展示前同时验证 taskId、taskCreatedAt、engineId、attemptId、managerTaskId、managerGeneration、region 与 runtimeVersion；跨引擎或跨代次的 runtime 不会被错误挂到当前引擎卡片。
- **恢复边界**：现有“只读提交已验证结果”按钮与后台 resumeRetryCheckpoint 保持不变；仍须重新核对原标签页、Document、上传回执、已提交图片摘要和暂存图片摘要，不增加自动重传、自动导航或自动续页。
- **源码 Blob**：`tasks.js` 297e08e0a389dc0578ca732c9f43ee9d0f64b8da；`tests/main-v4-gallery-retry-generation.cjs` fd582bba7174e85147acae5b307df36b79381763；Guard 32a6c0476d3fa42f41a569c733bef53135a0cb01；台账待更新 Guard pin。
- **新增回归覆盖（待执行）**：完成态状态/证据摘要、上传交接不确定态提示、跨引擎 runtime 错配隔离、敏感 token/hash 不泄漏。
- **状态**：PATCH_READY；尚未提交、尚未执行本批测试。后续由同一新 HEAD 的 Main V4 / Download evidence / Workflow Syntax 自动回归；未完成前不标记 VERIFIED。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=e955af1b33e79cadfb58433cb8474d99a078ae55；preflight_stage=INTEGRATE；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-44｜Engine Run 回归断言与重试哈希夹具修复

- **基线**：PR #102 HEAD `7a3b0a26aece8726b57c69ed68189d4d40a1deae`；Main V4 Run 51613369267（运行中，CJS阶段失败证据已出现）；Workflow Syntax Run 51613369293 SUCCESS。
- **失败证据**：
  1. `tests/multi-engine-task-runtime.cjs:71` 的源码契约断言要求旧表达式 `status.managerJob?.runtime.attemptId!==checkpoint.attemptId`，而生产实现已升级为仅对 `runtime.version===2` 的记录执行 attemptId 对比；这是过期的源码字符串断言，不是生产恢复隔离失效。
  2. 同一测试在 `summarizeRuns` 上使用不存在的顶层 `summary.queued`；生产 API 返回 `summary.counts.queued`。
  3. `tests/main-v4-retry-final-write-fence.cjs` 的 safe retry harness 提供 `crypto.randomUUID`，但未提供持久重试检查点摘要所需的 `crypto.subtle.digest`；被测函数捕获依赖异常后导致结果未返回。
- **修复**：更新两处多引擎测试断言以匹配实际公开 API 和版本化 attempt 身份围栏；为 retry harness 补入 Node `webcrypto.subtle`，保留原确定性 UUID；同步更新 Guard 中两项测试 Blob pins。
- **未改变**：生产状态机、attemptId 生产契约、任务/引擎/地区隔离、失败引擎重试、上传不确定态恢复策略、跨会话分页事务与证据格式。
- **状态**：本批补丁与台账 Blob 已生成，等待提交及当前 HEAD 自动回归；不将 7a3b0a2 的失败回归标记为通过。Windows Chrome 真实引擎上传仍未签收。
- **源码 Blob**：`tests/multi-engine-task-runtime.cjs` 1afee1c4803fd04c4b7015f887dda796cdd7f752；`tests/main-v4-retry-final-write-fence.cjs` 95581ea15edf19f96b951aacad79620a69cedf93；Guard 待同步；基线台账原 Blob 5d916982e4326202e58457e73b91faa68c88b7a9。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=7a3b0a26aece8726b57c69ed68189d4d40a1deae；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-43｜Engine Run 汇总与重试测试夹具诊断修复

- **基线**：PR #102 当前失败 HEAD 6c0acd8d56bccdfbcc2e77339df66f99edcaf9a9；Main V4 Run 51588464057，Download evidence Run 51588464020。
- **新失败证据**：
  1. `multi-engine-task-runtime.cjs` 在 `summarizeRuns` 抛出 `ReferenceError: result is not defined`，定位为状态名 `waiting-result` 在属性访问中未加方括号，被 JavaScript 解析为减法表达式。
  2. `main-v4-retry-final-write-fence.cjs` 的测试隔离环境扩展了两个运行时依赖参数，但调用参数未同步前移，导致 retry reservation harness 参数错位；生产源码仍在任何启动 await 之前同步执行 `reserveGalleryRetry`。
  3. Batch Engine Run 在 `createEngineRun` 输入校验失败，原错误码缺少字段级诊断；本批增加安全的字段名级错误定位，待下一次 CI 精确确认失败字段，不猜测、不放宽校验。
- **修复**：`summarizeRuns` 改为读取 `counts["waiting-result"]`；修正 retry fence harness 的依赖注入顺序；`createEngineRun` 校验继续严格拒绝非法输入，但错误消息现在附带不含输入值的字段名列表。
- **未改变**：任务/引擎/地区隔离键、任务状态机合法迁移、任务代次 CAS、原任务群组预留、失败引擎隔离、上传不确定态人工恢复边界、原图/下载证据约束。
- **状态**：源码 Blob 与 Guard pin 已生成，尚未提交；尚未重跑测试。Batch Engine Run 的输入字段诊断和 CJS harness 兼容性必须由新 HEAD 自动回归确认。当前不宣称新增能力集成通过。
- **源码 Blob**：`multi-engine-task-runtime.js` 96f00b47180e54a039a3dbe614c8b48520d63f87；`tests/main-v4-retry-final-write-fence.cjs` 3305b666eaceac63d7e00629bb413a5ac05c6e70。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=6c0acd8d56bccdfbcc2e77339df66f99edcaf9a9；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-42｜运行时接入 CJS 差异回归修复

- **失败证据**：5fd0779 自动 Main V4 CJS 回归产物（Run 51587384521，Artifact 17768053615，jingsou-original-regression.json）记录 394 项中 7 项失败。失败项分别为 main-v4-gallery-generation-joint、main-v4-retry-final-write-fence、main-v4-retry-original-group、main-v4-search-never-auto-download、r15-s61-s63-persistence-fence、r15-s61-upload-replay、multi-engine-task-runtime。
- **根因分组与修复**：
  1. Engine Run 输入校验拒绝空地区字符串：Gallery/Batch 入口现在只接受白名单地区标识，空字符串或非法值显式归一为 null，不推断地区。
  2. 抽取函数的 CJS/VM harness 未加载新运行时依赖或未传任务范围：main-v4-gallery-generation-joint、main-v4-search-never-auto-download、r15-s61-s63-persistence-fence、r15-s61-upload-replay 补齐 JingSouTaskRuntime/JingSouIdentity/证据测试替身；批量测试显式传 taskCreatedAt 与 itemIndex；VM fixture 提供 TextEncoder。
  3. main-v4-retry-final-write-fence harness 缺少 webcrypto 声明：补入 Node webcrypto.subtle，保留确定性 randomUUID。
  4. main-v4-retry-original-group 的源代码断言仍要求旧七参数调用：更新为校验 sourceGalleryTabId 仍是第七参数、attemptId 是第八参数。
  5. multi-engine-task-runtime 断言未计入已设计的 source-input 证据：更新预期证据顺序，不删除该证据。
  6. BATCH-40 已把 attemptId 生成移到同步 reserveGalleryRetry 之后，确保 managerTaskId 的既有 UUID 序列和“预留先于启动等待”契约不变；本批继续保留该修复。
- **边界**：所有失败项保留，不通过放宽断言、跳过测试或把测试标成 continue-on-error 处理。未更改引擎上传路由、地区配置、任务数据库或调度器。
- **状态**：本批修复源码与 Guard pin 已生成，尚未提交；提交后由 PR 自动工作流重新验证。当前不手动运行测试，不能把 5fd0779 的 7 项失败报告标成通过。
- **精确源码 Blob**：background.js 3f983a1932724a6c6545affa14b2a024296f5224；tests/main-v4-search-never-auto-download.cjs cd05fe12033b4dc10988bf80ac0ac9b7ccf843f8；tests/r15-s61-s63-persistence-fence.cjs 5ab9b041db18fba480fcdf532a28cf24341fe519；tests/main-v4-gallery-generation-joint.cjs a51dbf84738208aa31859c5fbe1d9a26d8f7e097；tests/main-v4-retry-original-group.cjs d5bd1f369eec7b9c3cd028d1571ee5e3d383a19f；tests/main-v4-retry-final-write-fence.cjs c968bfc716e98f4b646d52ed34680817646cab21；tests/multi-engine-task-runtime.cjs 9194a4368dde3ee8ff2446abd21e8e7f5ec034e2；tests/r15-s61-upload-replay.cjs 6ef5d8e1260ca40aede4c9e27a2174f07bb27b79。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=5fd077987931b052d667d50bbffb4af0d7ad8914；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-41｜最终写入围栏测试夹具补齐

- **触发证据**：d357baf 自动 PR 工作流的 Main V4 与 Download evidence 回归均在 tests/main-v4-retry-final-write-fence.cjs 失败。日志中 retryValue 实际为 undefined，而断言期望 {count:2,total:2}。
- **根因定位**：该测试通过 new Function 抽取 retryGalleryEngineOnce，并注入一个只有 randomUUID 的 crypto 替身；在新运行时接线后，persistManagerJobState 会调用 JingSouTaskRuntime、JingSouIdentity，sourceInputEvidence 会调用 crypto.subtle。隔离 fixture 未注入这些依赖，异常被被测函数捕获后导致 retryValue 未赋值，最终表现为返回值断言失败。不是生产 retryLiveEngine 返回值契约变化。
- **修复**：tests/main-v4-retry-final-write-fence.cjs 的四个隔离 harness 统一注入 JingSouTaskRuntime、JingSouIdentity，并在保留确定性 randomUUID 序列的同时补入 Node webcrypto.subtle；不修改期望结果、不弱化 reserve/final-write fence 断言。
- **状态**：测试夹具修复源码已生成，Guard pin 与本活动台账同步；本轮不手动运行测试。最新 d357baf 工作流需在新提交上自动重跑，Main V4、Download evidence、Workflow Syntax 均按同一 HEAD 核查。
- **精确测试 Blob**：tests/main-v4-retry-final-write-fence.cjs 3e5efd534e63b865329cad6e94955b040ef677c9。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=d357baf1cfd386128fd77ae0db2b2b8b90b784d8；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-40｜批量任务与重试入口回归根因修复

- **触发证据**：PR 自动工作流 Main V4 Run 51585993113 与 Download evidence Run 51585993131 在新增运行时接入后失败。失败日志明确显示两类问题：
  1. collectBatchImage 被若干 CJS 测试抽取到隔离 VM 执行，函数引用外部 isBatchTaskGeneration，导致 ReferenceError；R15-S61 上传恢复测试同样未加载新 Engine Run/Identity 依赖。
  2. main-v4-retry-final-write-fence 的同步预留断言失败。新增 attemptId 在 managerTaskId 之前消耗 crypto.randomUUID 的首个值，改变了现有 managerTaskId 的生成顺序；原任务预留本身必须仍在任何启动等待前完成。
- **根因修复**：
  - collectBatchImage 的任务代次和 itemIndex 校验改为函数内联纯数值校验，不再依赖抽取环境中未注入的顶层 helper；无有效 taskCreatedAt/itemIndex 仍失败关闭。
  - Gallery Retry 先生成/选择 managerTaskId 并同步 reserveGalleryRetry，再生成 attemptId，然后才等待 recoveryStartup；保持原 manager identity 顺序与同步预留契约。
  - tests/r15-s61-upload-replay.cjs 注入 JingSouTaskRuntime、JingSouIdentity 和图片集合证据测试替身，并显式传入 taskCreatedAt/itemIndex；不跳过上传恢复流程，不放宽断言。
- **影响范围**：生产修复只调整任务运行时入口的身份顺序和独立 VM 可执行性；不改变上传路由、地区配置、恢复策略或结果数据语义。
- **状态**：源码和测试夹具修复后提交；本次不手动运行测试。后续自动 PR 工作流按新 HEAD 重跑，必须重新确认两个失败 job；不得把 9b575d 的失败记录标成 PASS。
- **精确源码 Blob**：background.js 2dc98bb6227c2704ad1a95ff6b49d9e12809210c；tests/r15-s61-upload-replay.cjs 617d7930e84c17cf33a263536901e5f82842836f。Guard AUTHORIZED/PINNED_FILES 将同步。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=9b575d245d23f10f1c35e5edf01eebc36358e2f6；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-39｜并发恢复测试夹具依赖补齐

- **触发证据**：自动 PR 工作流 Download evidence consistency regression（Run 51585267093，对应第一阶段提交 fcec4b08d6293b3e210ca1d1c75a5e4e4eca6878）在 tests/main-v4-concurrent-engine-recovery.cjs 的 R3.6 用例失败，错误为 JingSouTaskRuntime is not defined。该测试从 background.js 抽取函数并通过 new Function 构造隔离执行环境，没有把新增的 multi-engine-task-runtime.js 和既有 resource/identity.js 注入依赖表；这是测试夹具依赖缺失，不是浏览器 MV3 importScripts 缺失。
- **根因修复**：
  - 并发恢复 fixture 的 deps 注入 JingSouTaskRuntime 与 JingSouIdentity，使测试执行环境与真实 background 的依赖关系一致。
  - 原 R3.6 checkpoint digest 断言同步纳入 attemptId，并验证检查点 attemptId 与持久化 managerJob.runtime.attemptId 一致，避免测试仍按旧证明材料误报。
  - 不降低断言，不跳过并发恢复测试，不把该失败改为允许失败。
- **状态**：修复源码与 Guard pin 已准备并提交到 PR 分支；本次不手动运行测试。此前 fcec4b0 的 Main V4 工作流因后续提交被取消；c3a827d 自动工作流的结果应按最终 HEAD 重新核查，不能把旧 run 的 6/7 断言结果当作本次通过。
- **精确测试 Blob**：tests/main-v4-concurrent-engine-recovery.cjs 85c182d1612772e8b71caba7603b7f231a8c4cb7。其 Guard AUTHORIZED/PINNED_FILES 将同步更新。
- **预检记录**：skill_version=V1.13.0；skill_commit=8a6c02710ae949cced791cace92f835462da2d42；project_baseline_commit=c3a827d645d52c20e4770a3382adfc216a8f4ac4；preflight_stage=FIX；matched_ids=ANTI-FAIL-10,16,18；unknown_ids=NONE；new_anti_pattern=NONE。

---

## 2026-12-24｜PR102-BATCH-38｜批量搜索任务运行时与证据接入

- **开工基线**：PR #102 / `fix/v4-host-feedback-20261207`，本批写入前 HEAD `fcec4b08d6293b3e210ca1d1c75a5e4e4eca6878`；PR 仍 OPEN / Draft。承接 BATCH-37 的 Engine Run v2，不另建任务系统。
- **本批实施**：
  - `collectBatchImage` 的每个输入项、每个引擎独立创建 Engine Run v2；身份包含 `taskId + taskCreatedAt + itemIndex + engineId + region + attemptId + managerTaskId + managerGeneration`。同一批任务内多个图片/关键词输入不再共享模糊的引擎运行身份。
  - 运行记录写入现有 `JingsouTaskDB` 任务结果的 `results[index].engineStatuses[engineId].managerJob.runtime`，通过既有 `onProgress` 事务链持久化；不新增数据库、不替换 IndexedDB 权威存储，也不改变全局 scheduler。
  - 进度映射为 `queued → preparing → uploading → waiting-result → collecting → succeeded/partial/failed/cancelled`；状态随原有进度检查点写入，页面 tab/document 绑定当前引擎运行。
  - 每个运行附加输入字符串 SHA-256、经白名单字段归一化的上传回执摘要、暂存结果图片身份集合摘要及数量。上传回执摘要不包含 URL、Cookie、页面原始数据；输入字符串摘要不冒充原始文件字节 SHA。
  - Gallery Retry 保留 BATCH-37 的 attempt 级检查点、attemptId 摘要绑定、只读恢复身份围栏；批量任务以 `itemIndex` 补足同任务多输入的隔离维度。
- **数据与架构边界**：批量任务仍由 `task-db.js` 的 IndexedDB 记录作为权威；`persistent-task-queue.js` 仍仅是 advisory 索引；调度继续使用 `globalSearchManager`。`download-ledger.js` 的原图字节 SHA 与磁盘核验尚未与运行记录完成最终关联，保留为下一批，不复制其数据。
- **后续批次**：任务中心/图库界面显示 Engine Run 状态、汇总视图与单引擎失败恢复入口；把 `original-file` / `download-verification` 证据引用与 `download-ledger.js` 精确关联；再补齐所有其他入口的统一状态展示。完成这些集成后统一执行 CJS、Guard、Chromium、故障注入和 Windows Chrome 验收。
- **测试边界**：本批只增加测试源断言并保留 workflow 接线；没有人工运行测试。PR push 会自动触发已配置的工作流，自动运行结果须按本批最终 HEAD 独立核查；不得把 BATCH-37 的运行记录当作本批通过。Windows Chrome 与真实网站验收仍 NOT_RUN。
- **精确源码 Blob**：`multi-engine-task-runtime.js` `f3cfd29ebc37d7e281423767e820bed06b949b58`；`background.js` `d5dbc8fe2d9762dd9c716b9f6d6049701882f52c`；`tests/multi-engine-task-runtime.cjs` `5f23bf9a5e88012951276019da0f45cd12a2a3f2`；workflow 保持 `ef5f93d28325aea8f01c8459e161c6fe661a2f2f`。Guard AUTHORIZED/PINNED_FILES 将在本批提交内同步这些 Blob。
- **预检记录**：`skill_version=V1.13.0`；`skill_commit=8a6c02710ae949cced791cace92f835462da2d42`；`project_baseline_commit=fcec4b08d6293b3e210ca1d1c75a5e4e4eca6878`；`preflight_stage=START`；`matched_ids=ANTI-START-07,11,13,14,15,17,20,23`；`unknown_ids=NONE`；`new_anti_pattern=NONE`。

---

## 2026-12-24｜PR102-BATCH-37｜统一多引擎任务运行时第一阶段接入

- **Skill 权威版本与开工预检**：Software Development Audit Skill `V1.13.0`，权威仓库 `hc1239154642-tech/-software-development-audit-skills` / `main` commit `8a6c02710ae949cced791cace92f835462da2d42`。按 L 节执行 START 预检：命中 `ANTI-START-07/11/13/14/15/17/20/23`；`ANTI-START-21`、`ANTI-START-22` 未触发。失败/交付阶段规则只作边界检查，不将未运行测试或宿主验收记 PASS。`NEW_ANTI_PATTERN=NONE`。
- **实时基线**：PR #102 / `fix/v4-host-feedback-20261207` / 写入前 HEAD `e3acc859f6b7fc4b37f92ba9d48d41ed3150d131`；PR OPEN / Draft / 未合并。仓库 main 已前进，不能将 main 提交混入 PR 基线。本条取代顶部旧记录将 `0cd66883...` 描述为当前 HEAD 的过期信息。
- **既有实现盘点**：
  - `adaptive-search-scheduler.js` 已提供唯一全局调度器、动态 task group、engine job、pause/resume/cancel、safePoint、代次围栏；本批不创建第二调度器。
  - `background.js` 的 Gallery Retry 已接入 manager group，且 `managerJob` 已持久化 `queued/running/done/failed/cancelled`；但缺少 attempt 级身份、标准化生命周期、页面文档绑定和可追溯证据引用。
  - `retryLiveEngine` 已保存上传回执、结果页 Document、已提交/暂存图片身份摘要和只读恢复检查点；其恢复策略明确禁止 worker 重启后自动重放上传/导航。
  - `resource/identity.js` 已有稳定 `engineRunId(taskId,engineId)`；`download-ledger.js` 已保存原图 SHA-256、下载尝试及磁盘核验。两者继续作为既有权威，不复制原图字节或下载账本。
  - `task-db.js` 主要服务批量任务 IndexedDB；`persistent-task-queue.js` 是 advisory 恢复索引，不是网络执行状态的权威来源。
- **ANTI-START-23 技术路线比较**：
  1. **选定：在现有 manager + Gallery task snapshot 上做增量统一**。可直接复用唯一调度器、图库代次、持久恢复检查点和下载证据；改动局限于 Gallery Retry 运行记录与其正式入口。
  2. **淘汰：新建第二套 manager/队列/任务数据库**。会制造双重锁、状态源和恢复路径，增加任务群组错配、迁移及并发竞态风险。
  3. **暂缓：把 Gallery、批量任务和全部历史数据一次性迁入统一 IndexedDB**。当前不是完成本批能力所必需，迁移面过大，需先完成现有两类任务身份契约及兼容策略。
- **本批源码接入**：
  - 新增 `multi-engine-task-runtime.js`，提供严格 Engine Run v2 契约：`taskId + taskCreatedAt + engineId + region + attemptId + managerTaskId + managerGeneration`；`runId` 区分同一任务/引擎的每次尝试，原有稳定 `engineRunId` 保持兼容。
  - 状态机支持排队、准备、上传交接不确定、等待结果、采集、部分完成、暂停、恢复、被中断、失败、取消和成功；非法跳转失败关闭。总任务汇总把活动执行与需人工处理状态分开。
  - Gallery Retry 正式入口创建唯一 `attemptId`，并将 v2 运行记录追加到既有 `engineStatuses[engineId].managerJob.runtime`；保留旧 `managerJob.version/state` 供兼容调用方使用。
  - 上传/结果恢复检查点现在绑定 `attemptId`；`checkpointDigest`、写入后回读和只读恢复均校验尝试身份。只有检查点持久化及回读确认后，才向运行记录附加证据。
  - 证据引用明确区分 `committed-image-set` 与 `staged-image-set`，记录各自摘要和数量；这两个 SHA 是图片身份集合摘要，不冒充原图字节 SHA。原图字节/下载核验仍由 `download-ledger.js` 管理，后续批次再建立精确引用关联。
  - 地区只读取引擎显式 `market/region` 字段；未声明地区保持 null，不从域名、名称或别名推断。tabId/DocumentId 绑定只来自当前 attempt 的已持久化检查点。
- **精确源码 Blob**：`multi-engine-task-runtime.js` `f3cfd29ebc37d7e281423767e820bed06b949b58`；`background.js` `cf4b039627984811759f14ef46e4e7c9294534c6`；`tests/multi-engine-task-runtime.cjs` `702614abe7c123802e1288efd915359444818b54`；`.github/workflows/main-v4-initial-admission.yml` `ef5f93d28325aea8f01c8459e161c6fe661a2f2f`。上述精确 Blob 已在 Guard AUTHORIZED/PINNED_FILES 及 workflow/test 映射中同步；Guard 与本活动台账同一原子提交更新。
- **测试与验收边界**：新增 `tests/multi-engine-task-runtime.cjs` 并接入 Main V4 workflow，但按用户要求本阶段不执行新增功能测试；CJS/CI/Chromium 均待本批集成完成后统一执行。该批只完成 Gallery Retry 第一条接线；批量搜索 runner、任务中心状态展示、其他多引擎入口、原图/下载账本引用闭环仍列后续批次。Windows Chrome、真实网站上传/结果回传仍 NOT_RUN；不制作安装包、不标记产品验收 PASS、不合并、不发布。
- **预检记录**：`skill_version=V1.13.0`；`skill_commit=8a6c02710ae949cced791cace92f835462da2d42`；`project_baseline_commit=e3acc859f6b7fc4b37f92ba9d48d41ed3150d131`；`preflight_stage=START`；`matched_ids=ANTI-START-07,11,13,14,15,17,20,23`；`unknown_ids=NONE`；`new_anti_pattern=NONE`。

---

## 2026-12-24｜PR102-BATCH-36｜全量回归收口与 TEST-ONLY 精确 HEAD 准入就绪

- **精确源码 HEAD**：PR #102 / `fix/v4-host-feedback-20261207` / `0cd66883f62ecefe86e2de6385d8dd785a8900c7`。PR 继续 OPEN / DRAFT，不合并、不发布。
- **三个精确 HEAD 工作流全部 SUCCESS**：Workflow syntax audit Run `51562279185`；Main V4 initial integration admission Run `51562279204`；Download evidence consistency regression Run `51562279243`（两个 job 均成功）。
- **CJS**：393/393 PASS、0 FAIL、0 missing；Native Host protocol 明确 delegated 为 `optional-native-host-not-built`，不冒充 Native Host 已安装或协议实机通过。
- **Chromium / DOM**：17 项 Python DOM、B05 Yandex 入口与历史选择器、B06 Resource Hub/书签图库、两设置页统一引擎管理器、学习/试用/正式八阶段、四面板候选资源流、图库暂停与身份、popup/worker/gallery、网页提取事务、书签历史、持久删除、IndexedDB 下载核验及七组离线视觉证据身份核对均 PASS。
- **默认入口与快捷键**：默认反向入口为 Google 首个、Pinterest 首个、Yandex 首个、Bing 首个；旧版未自定义的 Pinterest 六入口默认状态迁移为四个品牌首入口。F4 默认启用迁移已回归，保留用户明确关闭的设置。
- **区域上传契约**：Pinterest JP/UK、Bing UK/AU 的准确入口、文件选择器、区域 canonical ID 与跨市场重绑定拒绝均纳入 CJS 回归并通过。该项是源码/路由契约，不等于这些地区真实站点已接收上传。
- **Yandex KZ**：仅允许 `yandex.kz` 的 `/images/` Images 路由，首页相机不再成为上传入口；精确文件控件、旧图库选择器兼容与 `FILE_SET` 浏览器夹具通过。浏览器夹具不证明站点已接收图片或真实结果已回传。
- **尚未签收**：Windows Chrome 实际安装/升级、权限提示、原生 OS 文件选择器、回退；Google 各地区、Pinterest JP/UK、Bing UK/AU、Yandex KZ/TR 真实网站上传与结果回传；Native Host 安装/连接仍 NOT_RUN。I01–I12 维持既有状态（7 PARTIAL / 5 OPEN），不得改判为产品 PASS。
- **TEST-ONLY 包**：`.github/workflows/browser-test-package.yml` 的三个精确 HEAD 前置工作流已全部 SUCCESS，当前 HEAD 已具备手动打包准入条件；但该 workflow 仅支持 `workflow_dispatch`，本次尚未触发，因此当前 HEAD 尚无新测试包 artifact。此前 PR 正文列出的旧 artifact 属于旧 HEAD，不得拿来替代本 HEAD 包。需从 GitHub Actions 手动运行 Browser test package，并将 `source_commit` 填为 `0cd66883f62ecefe86e2de6385d8dd785a8900c7`；产物仅供实机验证，不是正式发布包。

---

## 2026-12-24｜PR102-BATCH-35｜KZ 路由断言与隐藏历史别名界面计数收口

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / 整改前 HEAD `fae5410ec148924015252e1c29d12b08352acd4c`。
- **回归证据**：Main V4 run `51560208811` 的 CJS 报告曾为 392/393 PASS：一次中间提交把 `tests/yandex-kz-visual-entry.cjs` 的非 Images 首页预期改成 `not-found`，但生产扫描器的正式 fail-closed 状态是 `unsupported`；当前分支已恢复与源码一致的 `unsupported` 断言，等待新 HEAD 复跑。同轮 Chromium DOM 还发现首页相机 reason/重复按钮断言未同步，品牌入口测试把隐藏历史别名计入可见反向引擎数量。
- **修正**：CJS 首页扫描与首页相机断言统一为 `unsupported`；DOM reason 对齐生产 `KZ_IMAGES_ROUTE_REQUIRED`，重复首页相机预期 `unsupported`；canonical `yandex-kz` 在 `/images/` 无精确文件输入时预期 `not-found`（不能把它误判成首页入口）；品牌入口 DOM 的默认、全部及平铺模式计数均仅统计 `!legacyAliasOf` 的可见反向引擎，不把隐藏兼容 ID 作为独立入口。
- **源码边界**：本批不放宽 KZ 路由。生产仍要求 HTTPS `yandex.kz` + `/images/`（或受支持的 Images 子路由），非该 host/path fail-closed；历史 ID 仅保留旧图库/任务兼容，不出现在新引擎入口。
- **验收边界**：本批为测试契约同步，等待新 HEAD 重跑 CJS、B05 DOM 与品牌入口 DOM。真实 Yandex/Pinterest/Bing 网站上传、结果回传和 Windows Chrome 安装/权限仍按各批次状态保持 NOT_RUN，不得以离线 DOM 代替。

---

## 2026-12-24｜PR102-BATCH-34｜KZ 首页路由硬隔离、旧任务别名语义对齐及全量 CJS 失败收敛

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / 整改前 source HEAD `9dee8b70df279968e5b9ed973729431e2eb6a982`。上一轮 CI 的 Main Run `51557578263`、Download/DOM Run `51557578240`；CJS differential Artifact `17755888048`，merge checkout `cfb39c79c212fda903db65030c4907d39c8befcf`，393 项中 377 PASS / 16 FAIL。
- **根因一｜KZ 首页仍可触发相机**：`kzSurface` 计算 Images 路由标记却未早退，随后仍会扫描通用 camera button；`open()` 也无论页面路径都返回 runtime-owned，导致首页入口虽不应使用仍被报告为可用。现已在 KZ surface 首行对非 `/images/` 或 `/images/search` 返回 `unsupported`，并删除 KZ 通用相机按钮探测/点击回退。KZ Images 仅接受唯一、精确的 `CbirCore-FileInput` 或历史 `#image-search.image-search__picker` 文件控件；缺少精确输入时不点击首页相机。首页 `open()` 返回 `KZ_IMAGES_ROUTE_REQUIRED`，Images 页面仍由 runtime 接管。
- **根因二｜历史 KZ 别名能力矩阵**：旧图库任务仍需 `yandex-kz-reverse-images` 兼容调度并 canonicalize 到 `yandex-kz`；该别名虽然从新 UI 隐藏，仍须保留正式目录的 executable 兼容身份。当前引擎注册表、能力矩阵、formal bridge 和旧任务 dispatch 均保留该语义；不把“隐藏别名”误解为“禁止旧任务执行”。
- **全量 CJS 失败归因**：16 项失败覆盖 Yandex 模板/首页路由/上传 home、正式模式差分、引擎图标目录 fixture、能力矩阵/上传覆盖计数、Pinterest 入口预算测试源码边界、Lab KZ 旧任务 dispatch、R15 seed overlap 等。已按当前生产契约修正对应回归，不放宽产品 Guard；同步将 cross-module worker harness 补齐新增 `ensureDefaultEnabled()` API mock，避免启动迁移在旧 mock 中抛出无关异常。
- **已更新回归**：`tests/main-v4-yandex-entry-ambiguity-dom.py`、`tests/yandex-kz-visual-entry.cjs`、`tests/engine-registry.cjs`、`tests/104-engine-catalog-parity.cjs`、`tests/ad-formal-mode-bisect.cjs`、`tests/engine-icon-coverage.cjs`、`tests/host-bug-001-011.cjs`、`tests/m146-yandex-tr-and-visual-picker-contract.cjs`、`tests/m148d-104-engine-stage-matrix.cjs`、`tests/main-v4-pinterest-continuation-performance.cjs`、`tests/main-v4-visual-upload-recovery.cjs`、`tests/r15-s62-lab-formal-bridge.cjs`、`tests/r15-s63-design-provider-contract.cjs`、`tests/r15-s63-site-rule-continuation.cjs`、`tests/recovery-r15-integration.cjs`、`tests/recovery-seed-learning.cjs`、`tests/v4-feedback-r15-s43-engine-seeds.cjs` 及 `tests/cross-module-storage-download-regression.cjs`。KZ canonical upload home 统一为 `https://yandex.kz/images/`；正式 upload 覆盖 35，结果/上传重叠 33，M148D 未探测项 57（另 1 条为 legacy alias）。
- **Guard**：所有受保护源码、测试及历史映射 pin 已同步；当前 Guard Blob `942a27d69cbf6d8d2fe0006e8b147afbb5777ffe`。当前 source HEAD `7f9d1804ad42dea00c7c9bfb9fd4d05e6fef8b5f`。
- **当前 CI**：Exact-head Main Run `51559514905` IN_PROGRESS；Download evidence Run `51559514770` PENDING；Workflow syntax Run `51559514748` SUCCESS。新 HEAD 的 CJS/DOM/Guard 最终结果尚未取得，不提前记 PASS。
- **验收边界**：SOURCE_PATCHED / GUARD_PINS_UPDATED / EXACT_HEAD_CI_RUNNING。真实 Windows Chrome、KZ Images 网站接收/结果回传、旧图库原任务重搜及其他地区真实站点上传仍 NOT_RUN；PR #102 保持 Draft，不合并、不发布、不打包。

---

## 2026-12-24｜PR102-BATCH-33｜Pinterest JP/UK 与 Bing UK/AU 区域上传契约补齐

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / 整改前 HEAD `a5a2ec67438dc7186634451956e51e7b13b25536`。
- **用户已报告的失败地区**：Pinterest 日本 `https://jp.pinterest.com/lens-search/`、英国 `https://uk.pinterest.com/lens-search/`；Bing 英国 `?mkt=en-GB&setlang=en-gb`、澳大利亚 `?mkt=en-AU&setlang=en`。其他地区原有成功结果不得被本次修复破坏。
- **源码核查**：现有生产路由按地区首页 host/path/market 精确校验；Pinterest JP/UK host 映射到各自区域 ID，再 canonicalize 到统一上传规则；Bing UK/AU 校验 `mkt` 与 `setlang` 必须与所选市场完全一致，文件输入使用 `#sb_fileinput` / `#sbi_fileinput`。Pinterest 视觉入口已包含日文相机和上传面板标签。
- **回归补齐**：扩展 `tests/main-v4-final-entry-rebind.cjs`，分别验证 JP/UK 与 UK/AU 的精确入口、上传选择器、canonical ID，并验证 JP→UK 与 Bing UK→AU 跨市场重绑定被拒绝；总断言数由 30 扩展至 36。
- **验收边界**：上述是源码与自动化路由契约，不代表真实站点上传已成功。JP/UK 与 UK/AU 的真实 Chrome 页面文件选择、站点接收、结果回传图集仍 NOT_RUN，需 Windows Chrome 实机证据关闭。

---

## 2026-12-24｜PR102-BATCH-32｜KZ 首页扫描隔离与历史别名能力矩阵校正

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / 整改前 HEAD `7525af385f69cb346f782d1954faf6ef961bd5d1`。
- **回归证据**：PR CI run `51557578240` 的离线 Chromium DOM 回归发现 KZ 首页相机仍被 `kzSurface` 识别为 `button-ready`，首页路由围栏未生效；同轮 145 条引擎能力矩阵回归发现历史 KZ 别名的 `executable` 字段与正式目录调度能力不一致。不得将这轮失败隐藏或记作 PASS。
- **根因与修复**：`kzSurface` 曾计算 `routeOk` 却未执行早退，首页相机因此继续进入扫描；KZ `scan` 分支也未在非 Images 路由前隔离通用面板探测。现在 `kzSurface` 与 `scan` 双层强制 `/images/(/search)` 路由，首页及其他路径直接返回 `not-found`，不探测、不点击首页相机；Images 页原有精确文件输入和单个面板入口逻辑保留。能力矩阵中历史 ID 仍隐藏于新 UI，但因旧任务调度会 canonicalize 到正式 ID，`executable=true` 与目录语义一致。
- **测试修复**：同步更新 `tests/yandex-kz-visual-entry.cjs`、`tests/main-v4-yandex-entry-ambiguity-dom.py` 与 `tests/engine-registry.cjs`，明确断言首页相机忽略、非 Images 路由 fail-closed、历史别名能力字段一致。
- **验收边界**：本批修复已提交，等待新 HEAD 重跑 Guard、CJS、Chromium DOM 与 Download Evidence。Windows Chrome 真实上传、网站接收、结果回传和原任务图库重搜仍 NOT_RUN；Playwright FileChooser 仅是浏览器自动化 fixture，不是 Windows OS 文件对话框验收。

---

## 2026-12-24｜PR102-BATCH-31｜F4 旧版默认关闭值迁移为默认启用

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / 整改前 HEAD `548b83d1816061f95f79972b3b0d199d2b1ec0e1`。本批继续落实用户“F4 仍未默认启用、仍要点击”的反馈。
- **根因**：BATCH-20 只在 `shortcutEnabled` 缺失时写入 true。此前版本已将工厂默认 false 持久化的用户升级后仍保留 false；options 虽默认勾选，后台不会自动注册，设置页因此继续显示“授权启用 F4”。
- **生产修复**：`f4-control.js` 新增幂等 `ensureDefaultEnabled()`，用 `shortcutMigrationVersion=1` 完成一次迁移；旧值 false 且没有显式用户选择标记时迁移为 true。用户通过设置页/弹窗主动启用或关闭时写入 `shortcutEnabledUserSet=true`，明确关闭不会被升级覆盖。后台安装/更新与启动先迁移再调用 `activateIfPermitted`；options 与分组管理页对未显式选择状态显示默认启用，并统一修正 F4 权限提示文案。
- **权限边界**：Manifest 的 HTTP/HTTPS 全站访问仍是安装期必需权限；已授予权限时不再要求额外的设置页点击。若用户拒绝或撤销全站访问，仍需用户手势重新授权，不能静默越过 Chrome 权限边界。
- **测试**：扩展 `tests/bug014-f4-permission.cjs`，覆盖旧版 false 工厂值迁移、全新安装自动注册、显式关闭保持、浏览器权限拒绝/恢复、注册失败回滚，并核对 options 与分组管理页均默认勾选且不再提示所有用户必须手动启用。CI 待新 HEAD 运行。
- **验收边界**：源码与自动化迁移已提交；真实 Windows Chrome 升级安装、权限弹窗、F4 热键注入及用户显式关闭/恢复仍 NOT_RUN。不得将模拟 Chrome 权限生命周期表述为实机 PASS。

---

## 2026-12-24｜PR102-BATCH-30｜Yandex KZ 首页手动相机退役，收敛为单一 Images 自动上传

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / 整改前 HEAD `d642a87161dcbcaf232d686bb947d812e79bb384`。本批以用户 2026-12-24 05:42Z 明确约束为准：“首页手动相机都不要了，仅支持自动化提交图片并获得结果”；本记录 supersede BATCH-13 的 KZ 双入口恢复决定，不覆盖其历史事实。
- **根因**：当前生产链路仍把 `yandex-kz` 转成 `assist`，从首页 `/?source=tabbar` 启动 Native Host/UIA 手动文件选择；`yandex-kz-reverse-images` 才能走网页自动上传。后台 `asLocalUploadEngine`、`searchEngine` Native Host fallback、popup `localUploadEngine`、能力描述、视觉入口和 UploadRule 对同一站点存在分叉，造成界面入口、任务 ID、上传执行与图库结果身份不一致。
- **生产整改**：`yandex-kz` 现在是唯一正式可见 KZ 反向搜图 ID，首页改为 `https://yandex.kz/images/`，提交模板为 `/images/search?rpt=imageview&img_url={imageUrl}`；旧 `yandex-kz-reverse-images` 增加 `legacyAliasOf: yandex-kz`，从新入口隐藏，并在旧任务调度时 canonicalize。统一 UploadRules、能力预检、后台目标准入、直接文件控件 selector、popup 本地上传转换、视觉入口和 upload-runtime 状态机；移除 KZ 首页手动相机探测、Native Host picker handoff 与失败后切换第二引擎的 Native fallback。Manifest 的 `nativeMessaging` 必需权限保留，遵守既有本机应用通信权限要求；但 KZ 搜图不再调用 Native Host，也不在点击搜索时弹出额外权限请求。
- **测试整改**：更新 KZ 单入口合同、视觉 DOM 路由、UploadRule 数量、104 引擎运行时覆盖、图标目录身份、正式模式差分、Main V4 上传恢复及 Native Host 隔离合同；更新 EF-G、M148D、R09/R11/R12 与 ENGINE-144 能力矩阵。旧 ID 只验证历史兼容映射，不作为独立 UI/执行入口。
- **验收边界**：当前为源码与自动化整改；完整 CJS、Guard、Main V4、Download Evidence、DOM 回归需在最终新 HEAD 重跑。Google 八地区、Pinterest JP/UK、Bing UK/AU、Yandex KZ 实际站点上传/结果回传、删除搜索页后从原任务 Gallery 重搜、Windows Chrome 实机仍 NOT_RUN；不得把静态/离线 DOM PASS 写成实机 PASS。TEST-ONLY，不合并、不发布、不打包。

---

## 2026-12-24｜PR102-BATCH-29｜默认引擎排序去重及历史 CJS 兼容测试更新

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `545f7fa96a72060e3617eccd20772ccf7465a9de`。
- **CI 失败证据**：Run `51550735769` 的完整 CJS differential 报告为 393 项中 391 PASS、2 FAIL；失败仅为 `v4-feedback-r14.cjs` 与 `v4-n01-n06.cjs`。前者发现新安装排序长度从 45 变为 48，确认四品牌首入口插入时未从旧尾部移除重复的 Yandex/Pinterest/Bing ID；后者仍把 Manifest 当作可选 wildcard hosts，未记录 F4 迁入必需 host_permissions。
- **源码修正**：`initial-site-config.js` 的 reverseEngineOrder 先放四品牌首入口，再去重其余历史排序，保持总长度 45；`enabled.reverse` 仍为四个品牌首入口。
- **测试修正**：`v4-feedback-r14.cjs` 更新新安装默认选择数为 4；`v4-n01-n06.cjs` 明确断言两个 wildcard 已从 optional_host_permissions 迁入必需 host_permissions，并在历史 manifest 字段比较前恢复测试副本。
- **当前 Blob**：`initial-site-config.js` `afb4efe7299fa2b9bba34e36ccb4152323dc840b`；`tests/v4-feedback-r14.cjs` `1004c49869bcfb6cf9845a3838a4aced6b3ed966`；`tests/v4-n01-n06.cjs` `ba5638946ae1faa0483334f3e28a7e7fd26c91d7`；Guard 同步更新对应身份引用。
- **状态**：补丁已创建、尚未提交。必须重跑 CJS differential，目标 393/393 PASS、0 missing；之前的 391/393 不得覆盖。

---

## 2026-12-24｜PR102-BATCH-28｜Manifest 身份测试显式核验 optional_host_permissions 迁移

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `74bd13bdbe3374ac43a78991fe555568d35047c6`。
- **CI 失败证据**：Run `51550336511` 的 UI Job `159320605628` 中 Python DOM 19/20，唯一失败 `v4-version-identity.py`。精确对比发现旧 Manifest 的 `optional_host_permissions` 原本包含 HTTP/HTTPS wildcard；本批把它们迁入必需 `host_permissions`，但身份测试仍要求该字段原样保留。
- **修正**：测试显式断言 `optional_host_permissions` 已移除，并把该字段加入允许变化的 Manifest identity exclusion；必需 `host_permissions` 仍逐项逐序精确核对。
- **当前 Blob**：`tests/v4-version-identity.py` `7118067a1eb03fbfd877a28905824cb376a6b3d9`；Guard 同步更新测试 Blob pin。
- **状态**：补丁已创建，尚未提交；新 HEAD 重跑 Python DOM、Guard、CJS、Main V4、Download evidence。

---

## 2026-12-24｜PR102-BATCH-27｜Yandex Georgia host identity修正为实际 Manifest 的无 www 主机

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `627bc73607ed502b3e7c2d501d96d158555b482c`。
- **CI/源码对比**：当前 Manifest 的实际替换项是 `https://yandex.com.ge/*`，而测试预期误写成 `https://www.yandex.com.ge/*`；host 列表长度相同但身份不匹配。
- **修正**：将测试期望精确改为无 www 主机，不改 Manifest 生产权限；同步 Guard Blob pin。
- **当前 Blob**：`tests/v4-version-identity.py` `34038a7deea88fe8f76c5a354d1581796e9fee6b`；Guard `da03a574f5b1b500351a0a71b78af470237af1e9`。
- **状态**：补丁已创建，尚未提交；新 HEAD 需要重新运行 Python DOM 和全套 CI。

---

## 2026-12-24｜PR102-BATCH-26｜Manifest host 预期去除重复的 Google apex allowlist

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `5c1096af1d400ea10649d37442d8556ba7df0b32`。
- **CI 失败证据**：Run `51549739282` 的 UI Job `159318570751` 中 Python DOM 19/20，唯一失败 `v4-version-identity.py`。再次对比发现 Google apex allowlist 已包含在该测试读取的历史基线 Manifest 中；上一修正把这八项重复追加，造成 host_permissions 预期数组重复。
- **修正**：只保留历史基线已有 Google apex 项；在原顺序基础上替换 Yandex Georgia、插入 Bing apex、追加 Yandex .com.ge 与 F4 wildcard。测试现在与实际 Manifest 列表顺序一一对应。
- **当前 Blob**：`tests/v4-version-identity.py` `4fb7ef5f2ba5a270d2e1959f25a75b01171d1d54`；Guard 同步更新测试 Blob pin。
- **状态**：补丁已创建，尚未提交；新 HEAD 需要重新运行 Python DOM 与全套 CI。

---

## 2026-12-24｜PR102-BATCH-25｜补齐既有 Google apex 区域 host allowlist 身份预期

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `87bf4591203780d200b5f3ee01263148eccb7fb0`。
- **CI 失败证据**：Run `51549310186` 的 UI Job `159317137010` 中 Python DOM 19/20，唯一失败仍为 `v4-version-identity.py`。对比旧 Manifest 后确认，当前 Manifest 还已有 Google apex 区域域名 allowlist（google.com、.com.hk、.co.jp、.co.uk、.de、.fr、.ca、.com.au），原测试没有把这些先前已存在于当前 PR 的变更列入预期。
- **修正**：在保留 Yandex Georgia 替换、Bing apex、Google apex allowlist 与 F4 两个 wildcard host 的确切顺序下更新身份预期；不放宽其他 Manifest 字段。
- **当前 Blob**：`tests/v4-version-identity.py` `e2be001a6d2b1a9affe6e4871c3c57fd82bb9684`；Guard 同步更新测试 Blob pin。
- **状态**：补丁已创建，尚未提交；需要在新 HEAD 重跑 Python DOM 与全套 CI。

---

## 2026-12-24｜PR102-BATCH-24｜Manifest 全站权限顺序断言精确对齐

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `274c7e2a68946d5bd4e5118db8f4c13bb3474e1d`。
- **CI 失败证据**：Run `51548776117` 的 UI Job `159315456798` 中 Python DOM 19/20，唯一失败仍为 `v4-version-identity.py`。上次只把 wildcard hosts 加到 Yandex Georgia 列表后，Bing apex alias 的插入顺序导致预期数组与 Manifest 实际顺序不一致。
- **修正**：恢复原有 Yandex/Bing 预期构造顺序，先插入 Bing apex alias，再在末尾追加 F4 的 HTTP/HTTPS wildcard 权限，精确匹配 Manifest 顺序；其他字段不放宽。
- **当前 Blob**：`tests/v4-version-identity.py` `4fb7ef5f2ba5a270d2e1959f25a75b01171d1d54`；Guard 已同步更新两处测试 Blob pin。
- **状态**：补丁已创建，尚未提交；需在新 HEAD 重跑 Python DOM 和全套 CI。

---

## 2026-12-24｜PR102-BATCH-23｜默认引擎迁移测试跨 VM 原型断言修正

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `03089f491de653feb24dedb0cc10b294b2199994`。
- **CI 失败证据**：Run `51548216416` / Job `159313510636` 已执行到 KZ/default-engine 专项，唯一首个失败为 `tests/yandex-kz-dual-engine-contract.cjs:20`。被比较的空对象来自 `vm` 跨 realm，结构相同但原型不同，Node `deepStrictEqual` 拒绝；不是迁移逻辑失败。
- **修正**：仅将“无迁移时返回空对象”的跨 realm 深比较改为 `Object.keys(...).length === 0`，保留自定义选择/排序不被覆盖的语义断言；Guard 中所有该测试的重复授权引用统一更新到新 Blob。
- **当前 Blob**：`tests/yandex-kz-dual-engine-contract.cjs` `f489c6a238cda7a7f87877454ecb41bfa8b6c49a`；Guard `c50ad6926a371fa5a806890000079843eeecc2ea`。
- **状态**：工具侧语法及逻辑检查待新 Runner 确认；该修正尚未提交。不得把上次 7e8 Runner 结果写成 PASS。

---

## 2026-12-24｜PR102-BATCH-22｜F4 全站安装权限纳入 Manifest 版本身份回归

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `7e8f68b291b60eaf6ac1cd50abd02dbf3f85d627`。
- **CI 失败证据**：Run `51547865371` 的 UI Job `159312355591` 中 Python DOM 19/20，唯一失败 `tests/v4-version-identity.py`。测试仍把 Manifest host_permissions 约束为旧的 Yandex Georgia/Bing 变更，未纳入本批 F4 明确授权的 `http://*/*` 与 `https://*/*`。
- **修正**：仅扩展 Manifest 精确 host_permissions 预期并更新失败测试的 Guard Blob pin；其他 Manifest 字段与 content_scripts 保持既有身份约束。
- **当前 Blob**：`tests/v4-version-identity.py` `71185f627cf74eca7090ce28dad5a125d0e39d49`；Guard `a8658ab525af4b554098160e9a9a0e9090380b26`。
- **状态**：源码/测试补丁已创建，尚未提交；新 HEAD 需重跑 Python DOM、Guard、CJS、Main V4 和 Download evidence。F4 安装权限提示及真实 Windows Chrome 仍 NOT_RUN。

---

## 2026-12-24｜PR102-BATCH-21｜F4 自动注册接入回归夹具与 Guard 历史测试 pin 修正

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `11f08d3d39676d555de40e18f035fbc0ca9dce43`。
- **CI 失败证据**：前一提交 `5d7b72b` 的 Download Evidence Run `51547503510` / Job `159311165104` 在 `tests/cross-module-storage-download-regression.cjs:229` 失败：生产后台启动回调新增 `JingSouF4.activateIfPermitted()`，但该下载回归的隔离 VM 没有提供 F4 控制器 stub。Main V4 同轮报告 unresolved CJS regression，不能计 PASS。
- **修正**：仅在该测试 VM 注入无副作用的 `JingSouF4.activateIfPermitted: async () => false`，保持下载/Worker 测试不依赖站点权限。Guard 对同一 `tests/yandex-kz-dual-engine-contract.cjs` 存在多处历史引用，其中仍有旧 Blob `ee92e44...`，与当前 `e894c25...` 冲突；统一更新全部历史测试引用。同步更新 cross-module 测试的 AUTHORIZED 与 PINNED_FILES 精确 Blob。
- **当前 Blob**：`tests/cross-module-storage-download-regression.cjs` `870b42bd6606eb9eaf39bc9a30b838d1b22f52e1`；Guard `6c540e04f735bddec576410b4f2e99b4034f7273`。
- **状态**：修复 Blob 已创建，尚未提交；Node CJS、Guard、Actions 必须在同一新 HEAD 重跑。此前失败明确登记，不回写成通过。

---

## 2026-12-24｜PR102-BATCH-20｜F4 安装后自动启用与权限注册

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `2eea916bf7016dd9d09fdf59e789e26a622c9ca9` / Manifest 4.0.0.28。
- **用户目标**：F4 首次安装默认启用，不能只把复选框设为勾选、却要求用户安装后再点一次“授权启用”。
- **权限设计**：将 HTTP/HTTPS 全站访问从可选主机权限调整为安装期必需主机权限；Chrome 安装/更新时会明确展示该权限，用户仍须决定是否安装/允许。注册时不再对 Manifest 必需权限调用 permissions.request，避免权限 API 对必需权限的非法请求。不能绕过浏览器权限提示，也不能在用户关闭 F4 后伪称监听器仍工作。该权限范围较广，安装提示必须明确。
- **运行时修正**：后台加载统一 F4 控制器；安装/更新完成及浏览器启动时，如果 `shortcutEnabled=true` 且浏览器确有全站权限，自动注册持久化 `shortcut-listener.js`，不再依赖设置页按钮。用户主动关闭时只注销 F4 监听器，不尝试撤销 Manifest 必需的全站权限；浏览器限制站点访问或注册失败时保持未启用并给出状态。
- **回归**：`tests/bug014-f4-permission.cjs` 重写为安装权限存在时自动注册、用户关闭、浏览器权限受限、用户手动恢复、注销不撤销必需权限、注册失败六类场景。工具侧 JavaScript 语法与自动注册行为 harness PASS；原生 Node CJS、Guard、PR Actions 仍待复测。
- **当前变更 Blob**：`manifest.json` `39fe99d8dcaab2a71b7b950fb1c83ff773a286dc`；`f4-control.js` `b74301e60c1d5ae2cc2a0ae9da0959e50266b5b4`；`background.js` `cce1051f0d160d67aebfbfbae50b12b4b36cab81`；`options.js` `922d915554f141a65918b2611dc81903e6246645`；`tests/bug014-f4-permission.cjs` `1d36a72d186ceccf64773d2341a4388ed59401bf`。Guard 已同步更新对应源码和测试身份引用。
- **验收边界**：Chrome 安装权限提示、升级时权限迁移、Windows Chrome 首次启动 F4 热键、关闭/恢复与真实网页注入仍 NOT_RUN；本项尚未提交，不能称为完成。

---

## 2026-12-24｜PR102-BATCH-19｜反向搜图默认入口收敛为四品牌首入口

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `5ed1aacc8d3001b5b6b10ba4d30580d4922fcba2` / Manifest 4.0.0.28。
- **用户目标**：新安装默认只勾选 Google、Pinterest、Yandex、Bing 各自首个品牌入口，顺序固定为 `google-lens → pinterest-lens → yandex → bing-visual`；不再默认勾选 Pinterest 的六个地区入口。
- **源码修改**：同步修改 `DEFAULT_ENABLED.reverse` 与 `initial-site-config.js` 新安装选择和排序。增加严格工厂默认迁移：仅当已存选择数组精确等于旧版六项 Pinterest 工厂默认时替换为四个品牌首入口；仅当旧排序前四项精确等于旧版 Google 地区默认前缀时，将四个品牌首入口置顶。非工厂自定义选择/排序保持原样。
- **回归**：扩展 `tests/yandex-kz-dual-engine-contract.cjs`，验证 fallback、新安装默认、四品牌顺序、旧工厂默认迁移及自定义配置不被覆盖。当前工具侧 JavaScript 语法检查 PASS，迁移逻辑 V8 直接执行 PASS；原生 Node CJS、Guard、PR Actions 尚未执行。
- **当前变更 Blob**：`engines.js` `8810e098d60c5af7deae9bc4c2382e706e7d7867`；`initial-site-config.js` `814a08dba6db637e368f7eca60ea43e861918811`；`background.js` `f7ae58e2b0e1cffc40ff91df8e42145a537431c8`；`tests/yandex-kz-dual-engine-contract.cjs` `e894c25f5baf89b1b2d117da1d5552a349cd1193`；Guard 已同步更新源码、测试与活动台账精确身份引用。
- **验收边界**：本项尚未提交；F4 实际自动启用、Yandex KZ 首页手动入口退役、Yandex TR 用户要求的 `/images/` 路由及真实地区上传仍未收口；不得把本项局部验证写成整个批次完成。

---

## 2026-12-24｜PR102-BATCH-18｜Yandex TR 上传入口收窄到正式 CBIR 路由

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `7821bdbff5b773d00dc4e280332fe7febc438ab8`。
- **CI 实证**：run `51545335684` 的 `download-evidence-regression` Job `159303966069` 通过区域路由矩阵、KZ 双入口及能力表 82/82；随后 `tests/m148-yandex-tr-recovery-gallery-contract.cjs:129` 指出普通 `https://yandex.com.tr/` 仍被生产 `allowedRegionalEntry` 放行，与该合同要求拒绝普通首页不一致。
- **修正**：Yandex TR reverse 上传准入现在只接受精确的 `https://www.yandex.com.tr/gorsel/search?rpt=imageview`（同主机允许无 www 形式）；普通根首页、`/gorsel/` 及带额外参数入口全部拒绝。带合法 `img_url` 的结果页仍通过独立 `isYandexTrRemoteImageResultRoute` 识别为结果，不会被视为新上传入口。
- **验收边界**：此为收紧上传目标身份的生产修正；等待新 HEAD 的完整 CJS、Guard、Main V4、Download evidence 和七界面回归。Yandex TR 实站行为及 Windows Chrome 用户实测仍 NOT_RUN。

---
## 2026-12-24｜PR102-BATCH-17｜Yandex TR 旧路由断言清理

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `f4d1adbc4deb03c5a6f0d88a443246bd20cab31d`。
- **CI 实证**：run `51544886752` 的 `download-evidence-regression` Job `159302489420` 已通过 145 行能力表 82/82、区域路由矩阵和 KZ 双入口测试，随后在 `tests/m148-yandex-tr-recovery-gallery-contract.cjs:7` 被过时的 `/images/search` 字符串断言阻断。
- **修正**：将 Yandex TR 恢复/图库合同中的本地 CBIR 入口、远程结果 URL 和相关模拟路由全部统一为正式生产契约 `https://www.yandex.com.tr/gorsel/search?rpt=imageview`；保留 KZ 的 `/images/` 独立路径。没有改动生产上传路由。
- **验收边界**：此为历史测试夹具与断言同步，等待新提交 CJS/Guard/Main V4/Download evidence 重跑。Yandex TR 实站上传和 Windows Chrome 用户验收仍 NOT_RUN。

---

## 2026-12-24｜PR102-BATCH-16｜KZ Images 能力表显示名同步

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `c566f626889d6ab820e9df130237e6a8c12d6d7e`。
- **CI 实证**：run `51544414827` 的 `download-evidence-regression` Job `159300907701` 已通过上传规则数量契约（第 78 项 PASS），随后在 145-row capability map 断言失败：`yandex-kz-reverse-images` 的目录显示名为“Yandex KZ Images · 以图搜图”，CSV 仍为“Yandex 哈萨克斯坦（历史兼容）”。
- **修正**：只同步能力表中的该行显示名；保持其正式引擎 ID、`url` 模式、`https://yandex.kz/images/` 入口、`/images/search?rpt=imageview&img_url=...` 模板及直接 UploadRule 不变。首页手动入口仍是独立 `yandex-kz`，不加入通用自动上传表。
- **验收边界**：等待本次提交后的完整 145 行能力表检查、Guard、CJS、Main V4 和七界面回归。真实 Yandex/Google/Bing/Pinterest 上传与 Windows Chrome Native Host/OS Picker 仍 NOT_RUN。

---

## 2026-12-24｜PR102-BATCH-15｜KZ 手动入口计数契约对齐

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `0079434fc21edc7a271c132e5760d4db7b3932ff`。
- **CI 结果**：新提交 run `51543714167` 的 `download-evidence-regression` Job `159298588504` 在 `tests/engine-registry.cjs:145` 报 34 ≠ 35；原因是该测试将首页手动 Native Picker 计入自动文件上传规则数量，与 `tests/yandex-upload-selector-evidence.cjs` 对 `yandex-kz` 不得进入通用 UploadRules 的安全契约相矛盾。
- **修正**：将 `engine-registry.cjs` 断言调整为 34 个自动直接上传规则 + 7 个地区共享别名 = 41 个自动上传映射；显式验证 `yandex-kz` 不在通用 UploadRules、`yandex-kz-reverse-images` 独立网页上传规则存在；手动/assist reverse 无直接上传规则的清单加入 `yandex-kz`。不通过把首页入口重新塞回自动规则来满足旧计数。
- **验收边界**：此为测试契约修正，待新提交完整 CJS、Guard 与 GitHub Actions 复跑；真实地区上传、Windows Chrome Native Host/OS Picker 仍 NOT_RUN。

---
## 2026-12-24｜PR102-BATCH-14｜区域上传路由合同与 KZ 双入口 CI 修正

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / 实际分支 HEAD `68be4109e2e8c4138de75afc0d5fbdc132796007` / Manifest 4.0.0.28。
- **CI 实证根因**：Main V4 run `51537163672` / Job `159277092240` 的 CJS gate 报 `yandex-upload-selector-evidence.cjs`：`yandex-kz` 首页手动 Native Picker 不应出现在通用自动上传规则；同 Job 的 `engine-registry.cjs` 又因直接上传规则计数 35 而非 34 失败。Download evidence run `51537163655` / Job `159277092253` 的 145-row capability-map 断言报 KZ 显示名与入口模式不一致（引擎目录为首页手动入口，CSV 却记录为 Images 自动入口）。
- **源码修正**：从 `adapters/upload-rules.js` 移除 `yandex-kz` 首页手动入口的通用自动上传规则；保留 `yandex-kz-reverse-images` 的两个精确网页文件输入身份和 60 秒面板初始化时限。KZ 首页仍由现有专用 Native Host/用户手动选择路径处理；不合并双入口、不关闭 Native Messaging 授权。
- **数据修正**：将 145 行能力表中的 `yandex-kz` 行恢复为正式目录真实定义：名称“Yandex KZ 首页相机（手动）”、模式 `assist`、入口 `https://yandex.kz/?source=tabbar`、通用自动上传规则 `none`。KZ Images 行维持独立正式引擎。
- **地区隔离**：Pinterest 区域引擎仅接受其目录配置的 Lens 地区主机（基础入口保留国际 www 别名）；Yandex 国家引擎仅接受其 `uploadHome` 对应国家主机（允许 www 前缀差异）；Bing 市场的 `mkt/setlang` 必须与目录配置完全一致。新增离线路由矩阵覆盖 Google 八地区、Bing 九项、Pinterest 六项和 Yandex 各国家入口，并验证错市场/错主机/未知 query fail-closed。
- **路由约束**：Yandex TR 继续使用 `/gorsel/search?rpt=imageview`；KZ 首页与 KZ Images 继续双入口独立；不将 TR 改为 `/images`，不将 KZ 首页加入通用 UploadRules。
- **补丁身份**：`background.js` Blob `42ce4de752c36e09695c7b8ed80f27db0486c3ba`；`adapters/upload-rules.js` Blob `741dbd921abf5d42f5335924b279a7d38e690780`；`docs/ENGINE-144-CAPABILITY-MAP-2026-12-06.csv` Blob `974390b20bb708d590215076a3a5a365e906be72`；`tests/main-v4-visual-upload-recovery.cjs` Blob `d51b09df693af638f0ff7fb5e8f8ac97af546ce2`。上述仍是待提交补丁身份，不代表 CI 结果。
- **验收边界**：本轮补丁以 `68be4109...` 为父提交，CJS/Guard/Actions 尚待新提交执行。Google/Bing/Pinterest/Yandex 实际站点上传、Windows Chrome Native Host/OS Picker 与用户报告的 UK/AU、JP/UK 实机复测仍 NOT_RUN。PR 保持 OPEN / DRAFT / TEST-ONLY，不合并、不发布、不打包。


## 2026-12-24｜PR102-BATCH-13｜上传路由与 Gallery 任务窗口恢复（恢复双入口契约）

- **基线**：PR #102 / `fix/v4-host-feedback-20261207` / HEAD `78aa28c65bd709c68d86c6393ec345a6ef185c5e` / Manifest 4.0.0.28。此记录替换此前错误的旧 HEAD、KZ 单入口、TR `/images/` 与 F4 全站自动授权说明。
- **Gallery 窗口恢复**：保留 `resolveRetryGalleryWindow(taskId,sourceGalleryTabId)`。优先验证消息 sender tab；无效或缺失时只枚举扩展自身且 query 中唯一 `task` 精确匹配的 `gallery.html`。唯一匹配或唯一 active 匹配才取 windowId，多重歧义 fail-closed；没有原任务 Gallery 不猜测普通活动窗口。保留 `tests/main-v4-retry-original-group.cjs` 的六场景验证。
- **KZ 双入口恢复**：`yandex-kz` 仍为首页相机/手动选择（Native Host 文件选择器），`yandex-kz-reverse-images` 仍为 `/images/` 网页自动上传，两者是独立引擎，不互相隐藏或 canonicalize。保留 Native Messaging 用户授权、原生文件回执与仅 pre-selection 安全失败时转入 Images 备用入口。
- **Yandex TR 路由恢复**：恢复目录和结果协议到 `/gorsel/` 与 `/gorsel/search?rpt=imageview&img_url=...`，不再把它改为 `/images/`。沿用已有 TR 专项真实 DOM/URL 合同。
- **地区上传**：Google Lens 八地区保持精确 `encoded_image` / `pvR4Pb` 文件控件身份；Bing 地区保持 `sb_fileinput` 等精确 provider selector；Pinterest Lens JP/UK 保持 Lens 专属输入身份；Yandex BY/UZ/AZ/MD/AM 保持 CBIR 面板唯一输入、面板未就绪等待、Select file 按钮负向排除。不得把离线 DOM/selector 测试写成真实站点上传通过。
- **F4/权限边界恢复**：`shortcutEnabled` 默认勾选，但 wildcard host permissions 是可选权限；首次使用由用户在设置页点击“授权启用 F4”后同步请求；Manifest 保留既有必需 `nativeMessaging` 和 `management`，不把所有网站权限改为安装必需，也不后台静默申请。
- **CI 依据**：run `51532276767` 的 `download-evidence-regression` Job `159261190778` SUCCESS；同 run 七界面 Python Job `159261191221` 因 `tests/v4-version-identity.py` 的 manifest contract FAIL。Main V4 run `51532276787` FAIL；日志记录 canonical KZ 方案引发 104 engine parity、manual-assist、KZ homepage Native picker、Yandex TR gorsel template、B05/B06、UI screenshot fixture 等多项回归。此次恢复目标是逐条回归这些既有契约；新 HEAD 自动化必须重新执行。
- **新增根因与补丁**：run `51535497229` 的 `download-evidence-regression` Job `159271663350` 在 `tests/engine-registry.cjs:145` 报 `34 !== 35`。缺少的第 35 个直接映射是首页手动入口 `yandex-kz`；本次仅为其补回精确 `CbirCore-FileInput` / `#image-search.image-search__picker` 规则，`shouldAutoUploadLocalImage` 仍将 `mode:assist` 的首页入口拦在自动上传门外，Native Host 用户手动选择路径不变。新 CI 仍待执行。
- **Yandex TR 能力表同步**：`tests/engine-registry.cjs` 的 82 项数据一致性检查继续发现 `docs/ENGINE-144-CAPABILITY-MAP-2026-12-06.csv` 中 `yandex-tr.entry_url` 仍指向 `/images/search`，与正式引擎 `/gorsel/search` 不符。CSV 当前记录已改为 `/gorsel/search`；需新 HEAD 回归确认。
- **验收边界**：Google/Yandex/Bing/Pinterest 各地区真实站点上传、Windows Chrome Native Host/UIA 文件选择、F4 实际授权，以及“删除全部搜索页后从原任务 Gallery 重搜”的真实用户路径仍 NOT_RUN。PR 保持 OPEN / DRAFT / TEST-ONLY；不合并、不发布、不打包。

---

## 2026-12-23｜PR102-BATCH-10T｜001–006 精确 HEAD 全量自动化与 TEST-ONLY 工件核验

- **源码身份**：PR #102 / `fix/v4-host-feedback-20261207` / Manifest 4.0.0.28；本轮自动化与工件绑定代码 HEAD `3676e794f6d7eddb7edc5b367600309f59125473`、Tree `beea6ebf0c7ea60e26932294fc28dcfc34a6d296`。该 HEAD 在 10S 记录基础上仅修复 Guard 的活动台账 Blob pin；不改动 001–006 生产运行时代码。PR 保持 OPEN / DRAFT，不合并、不发布。
- **Guard 根因及修复**：10S 记录新增后，`tools/main_integration_guard.py` 的 `PINNED_FILES` 仍引用旧台账 Blob `ac991bc3beee7093fd6705203d5d9dc29d426c2d`，导致 07479 HEAD 的 Guard 身份检查失败。将该 pin 更新为当时活动台账 Blob `84b233b768088bdf211ce0190a74372fe012d095`；在本轮精确 HEAD 的 Main V4 Guard 与 append-only 台账检查中 SUCCESS。没有改写历史台账区段。
- **精确 HEAD 自动化证据**：
  - Main V4 initial integration admission：Run `51307669394` SUCCESS；完整 CJS 差分回归、无缺失/失败用例门禁、Yandex TR 票据契约、Native Chromium 上传文件身份与同元数据变更防护、17 项 Python DOM、图库联合回归、八阶段学习/试用/正式流程、离线 Chromium popup/worker/gallery、网页提取事务、历史持久化及下载验证均 SUCCESS。
  - Download evidence consistency regression：Run `51307669534` SUCCESS；Seven-page V4 UI and offline DOM regression 与 download-evidence-regression 两个 Jobs 均 SUCCESS。
  - Workflow syntax audit：Run `51307669506` SUCCESS。
  - Exact-source TEST-ONLY package：Run `51307669544` SUCCESS；artifact `17652476858`，外层工件 9,027,133 bytes，外层 SHA-256 `0b0c40c7032577c1ca1821e8704dcf695d00dde99115aeceb30b632baea9157b`。内层插件 ZIP 9,036,030 bytes、206 个 runtime 文件、ZIP CRC PASS，SHA-256 `ff6873d90d6f3ca29d2debef53917908eb116dddeaa32aa8792f5914825dfb7d`；sidecar SHA 与实际计算一致。BUILD-REPORT 明确 `host_acceptance=NOT_RUN`。
- **001–006 核销边界**：
  - 001 F4 默认勾选/首次安装默认值与 7/7 权限生命周期 CJS 通过；实际 Chrome 网页权限弹窗及用户授权仍待 Windows 实机。
  - 002 `management` 权限与设置页自动检测链路通过，明确只检测 NeatDownloadManager、FluxDown、IDM 三个已支持扩展，不宣称枚举所有下载器。
  - 003 `nativeMessaging` 安装/升级权限声明通过；权限提示不等于 Native Host 已安装或握手成功，Windows Host 安装/握手 NOT_RUN。
  - 004 Google 八地区路由/选择器契约与两种 Google 文件控件的离线 Chromium 身份测试通过；Google 八地区真实上传、Yandex KZ 首页与 Images 真实上传、OS 文件选择回执均 NOT_RUN，HOST_ACCEPTANCE 保持 OPEN。
  - 005 图库暂停/继续/取消一级内联控件、队列语义及七界面 DOM/Chromium 自动化通过；真实 Windows Chrome 布局和操作 NOT_RUN。
  - 006 引擎 ID/图标/地区标记/点击身份与 Yandex TR 规范路由契约通过；真实站点重定向仍 NOT_RUN。
- **未关闭门禁**：Windows Chrome 安装/升级权限提示、Google/Yandex 真实上传与站点重定向、Native Host 状态及握手、OS 文件选择回执均 NOT_RUN。七界面人工视觉签收不作为门禁；保留自动化 DOM/Chromium 检查。BUILD-IDENTITY 的 `independent_review=NOT_RUN`、`license_review=BLOCKED for public distribution` 如实保留；当前环境无真实独立 Agent spawn，不虚报五个子代理或独立审查。
- **交付状态**：TEST-ONLY 工件已构建并完成本轮下载回读、外层/内层 CRC、外层/内层 SHA-256 核验；不等于实机验收或正式发布。NEW_ANTI_PATTERN=NONE。

## 2026-12-23｜PR102-BATCH-10S｜001–006 精确 HEAD 自动化回归收束（代码源 HEAD da8b687324f0f2715617b231975166d0c3180a14）

- **源码身份**：PR #102 / `fix/v4-host-feedback-20261207` / Manifest 4.0.0.28；本记录对应代码源 HEAD `da8b687324f0f2715617b231975166d0c3180a14`、Tree `aafed630634289acd48963263a461cd96d99bc43`。PR 保持 OPEN / DRAFT；本记录仅补齐 001–006 状态与该精确源码 HEAD 的 CI 证据，不改变产品代码或 I01–I12 状态。

- **001 F4 默认启用**：options 与分组管理页均默认 checked；新增 `shortcutMigrationVersion=1` 与 `shortcutEnabledUserSet`，把旧版本遗留的“未显式选择但持久化 false”迁移为 true，同时保留用户明确关闭的选择。安装/更新及浏览器启动先迁移再自动注册；已授予 Manifest 全站权限时不再要求第二次设置页点击。若用户此前拒绝全站权限，仍须由用户手势重新授权，不能绕过 Chrome 权限边界。新增旧值迁移/显式关闭回归，`tests/bug014-f4-permission.cjs` 目标 7/7；CI 与真实 Chrome 权限弹窗待核验。
- **002 下载扩展检测**：Manifest 将 `management` 设为 required；设置页初始化时在权限已授予后自动读取已支持的 NeatDownloadManager、FluxDown、IDM 状态，按钮仅作为手动刷新。源码链路已核对；完整 CJS / Manifest / UI DOM 门禁通过。检测范围是当前代码明确支持的三个扩展，不宣称枚举所有第三方下载器。
- **003 本机应用通信权限**：Manifest 将 `nativeMessaging` 设为 required，安装/升级时由 Chrome 显示权限提示；权限获准不等于 Native Host 已安装或连接成功。本轮不构建、不分发 EXE、BAT 或 Native Host 安装器；Windows Native Host 安装/握手保持 NOT_RUN。
- **004 Google / Yandex KZ 图片上传**：Google 八地区策略统一由 `adapters/google-region-policy.js` 提供，popup 与 gallery 两入口保持所选地区；CJS 精确映射 8/8、未知地区 fail-closed。Pinterest JP/UK 与 Bing UK/AU 的准确首页 URL、文件输入选择器、区域 ID canonicalize 和跨市场拒绝现已纳入 CJS 契约回归；Pinterest 日文相机/上传面板标签已覆盖。Yandex KZ 统一使用 `yandex-kz` 的 `/images/` 自动上传与结果路由；原 `yandex-kz-reverse-images` 不显示为新入口，历史任务调度时 canonicalize 到正式 ID。首页相机控件不参与扫描，非 `/images/` 路由 fail-closed；Native Host/OS Picker 兜底已从 KZ 生产上传链路退役。上述地区的真实网站上传、结果回传及原任务图库重搜仍 NOT_RUN；Windows Chrome 实机验收保持 OPEN。
- **005 图库组合命令**：暂停、继续、取消三个现有重搜队列命令已从折叠/弹出区域改为筛选按钮右侧的一级内联控件；`gallery.js` 绑定现有队列状态、代次及引擎取消消息，未另建队列执行器。队列语义回归及当前七界面 DOM/Chromium 自动化通过；Windows Chrome 实际布局与操作仍 NOT_RUN。
- **006 引擎图标/地域身份**：popup 图标、checkbox value、`data-engine-id` 与点击闭包共用同一 engine.id；Google/Yandex 地区短码可见，gallery tile 的 region、aria-label 与 click handler 绑定同一 engine 对象。Yandex TR popup/gallery/background 上传目标统一为 `https://www.yandex.com.tr/gorsel/search?rpt=imageview`。现有 `tests/yandex-kz-dual-engine-contract.cjs` 检查 ID/图标/地区徽标/点击身份与路由契约；真实站点重定向仍 NOT_RUN。

- **精确 HEAD CI（上述代码源 HEAD）**：
  - Main V4 initial integration admission：Run `51303139803` SUCCESS；原始完整 CJS 差分回归、缺失/失败用例门禁、Native Chromium 上传文件身份、17 项 Python DOM、图库动作联合回归及实际离线 Chromium 集成步骤均 SUCCESS。未从归档报告读取该 HEAD 的用例总数，本记录不填写未经读取的通过数量。
  - Download evidence consistency regression：Run `51303139808` SUCCESS；两个 Jobs 均 SUCCESS，包含页面提取/详情/分页/跨引擎来源、引擎调度、Yandex KZ 双入口、下载磁盘证据、Native Chromium 与 Full V4 Guard。
  - Workflow syntax audit：Run `51303139786` SUCCESS；actionlint 全工作流检查通过。
  - Exact-source TEST-ONLY package：Run `51303139882` SUCCESS；工作流验证 PR 当前 HEAD、checkout 精确源 SHA、构建 runtime-only ZIP、ZIP CRC 与包内 BUILD-IDENTITY，并上传 artifact `17649966874`（artifact size 9,027,144 bytes）。工件内含 ZIP、`.sha256` 与 `BUILD-REPORT.json`；本次只核验到 artifact 元数据和构建步骤，未读取 ZIP 内部 SHA-256 值，不在此伪填哈希。
- **三轮审查记账**：第一轮源码与根因已在 BATCH-10 原记录；第二轮对 popup/gallery/background/Manifest/权限/队列及现有回归做了交叉源码核对；第三轮为本会话 SELF_REVIEW。当前工具环境未提供真实独立 Agent spawn，本记录不虚报并行 Agent 或独立审查通过。
- **验收状态**：001/002/003/005/006 的源码接线及自动化回归门禁在代码源 HEAD 上通过；004 的 Google/Yandex 真实上传仍 OPEN。Windows Chrome 安装/升级权限提示、真实站点上传与重定向、Native Host 是否已安装及握手、真实 OS 文件选择回执均 NOT_RUN。七界面人工视觉签收不作为门禁；保留 DOM/Chromium 自动化。PR 不合并、不发布；TEST-ONLY 不等于正式发布。
- **本轮后续**：仅在 Windows Chrome 对上述未运行路径取得真实回执后，按本台账原有子项更新 HOST_ACCEPTANCE；不得因 CI/模拟通过关闭实机项。NEW_ANTI_PATTERN=NONE。

## 2026-12-23｜PR102-BATCH-10R｜Google Lens 两阶段法语入口 DOM 合同补强
- **回归夹具修正**：首次 10R 断言误置于 `testEntry()` 函数外，触发 `ReferenceError: api is not defined`；不是生产代码失败。已将两项断言放回函数作用域，测试总数为 84，并更新 Guard pin。修正后在代码源 HEAD `0bd90a2cc31fe8c30469d702d12f682c9bdcb2ab` 的 Download Evidence 步骤和完整 CJS 中通过；当前 PR HEAD `3a34a3d34d79df94cf39d8302881ca1926a6f42c` 相对该代码源仅增加活动台账与 Guard 精确 pin 更新，无运行时/测试源码差异。


- **实站 DOM 证据**：图片搜索入口为 `div[role=button][jsname=R5mgy]`，包含 `svg.hWdRGb` 且标注 `Rechercher par image`；面板中真实上传控件为隐藏的 `input[type=file][name=encoded_image]`。另有 `jsname=tAPGc` 的“导入文件”按钮与 `jsname=W7hAGe` 的图片 URL 文本框，不能混作本地文件输入。
- **源码补强**：Google 图片搜索入口 selector 增加精确 `div[role=button][jsname=R5mgy]`，保留原 SVG/ARIA 备选；不点击 OS 文件选择器按钮。精确 `encoded_image` 输入仍优先接收插件内存图片，隐藏样式不构成拒绝理由。
- **回归**：在现有 Google region/visual upload CJS 覆盖中增加真实结构化 R5mgy 入口和隐藏 encoded_image 控件两项断言，分别验证“打开面板”与“面板内交接文件”两阶段身份。
- **注意**：用户提供的 URL `google.com.hk/?hl=fr&gl=FR` 与已配置的 Google 香港市场参数 `hl=zh-HK&gl=HK` 不一致；保持区域隔离策略，不把法国市场参数悄悄接纳为香港引擎。真实 Windows Chrome / Google 站点现场上传仍需独立验收。
- **源码/回归 CI 结果（精确源 HEAD `0bd90a2cc31fe8c30469d702d12f682c9bdcb2ab`）**：`Main V4 initial integration admission` Run 51301832117 SUCCESS；完整原始 CJS 报告 artifact 17648398144，393/393 PASS、0 FAIL、0 missing；PR merge checkout `dc6c0703e908b4dcc0250a3c3995d7aabd866ddb` 的第二父提交为该源 HEAD。新增 Google 两阶段 DOM 断言所在 `main-v4-visual-upload-recovery.cjs` 6/6 PASS；群组回归 `main-v4-retry-original-group.cjs` 保持 20 项通过并新增 3 项持久化映射测试通过；图库二次搜索会话 4/4 PASS。
- **其他门禁**：Download evidence consistency Run 51301832002 SUCCESS（下载回归与七界面离线 DOM 两个 jobs）；Workflow syntax audit Run 51301832017 SUCCESS。Guard 在 Main V4 admission workflow 中通过。
- **TEST-ONLY 工件**：Run 51301832141 SUCCESS，artifact 17649921184；runtime ZIP 206 files，SHA-256 `a2441f55ff97d6514243722319ed27d1284968ff361ae1955badf69900d88b48`；BUILD-IDENTITY 明确 `host_acceptance=NOT_RUN`、`independent_review=NOT_RUN`，仅供 Windows Chrome 实机复测，不可公开分发。
- **状态**：SOURCE_PATCHED / REGRESSION_PASS_ON_`0bd90a2cc31f` / HOST_ACCEPTANCE_NOT_RUN / NOT_RELEASED。

## 2026-12-23｜PR102-BATCH-10Q｜图库跨引擎重搜群组锚点持久化修复

- **现场问题**：首次以图搜图后，从图库选择首次引擎或首次未选择的其他引擎重搜，出现 `ORIGINAL_TASK_GROUP_UNAVAILABLE`；Yandex KZ Images 与 Google 香港均复现。
- **精确根因**：`runLiveSearch()` 将首次搜索产生的引擎标签保存在内存对象 `resultData.engineTabs`；但 `publishLiveResults()` 只从持久化的 `existing.engineTabs` 构造并写回标签映射，没有合并本轮 `base.engineTabs`。因此图库可能保存了 `resultPageReceipt`，却没有与之对应的 `engineTabs[engineId]`；Service Worker 重启后 `confirmedGalleryTabs()` 无法匹配回执，`recoverCollectorGroup()` 就失去原任务的可核验标签锚点并返回空群组。
- **生产修复**：`publishLiveResults()` 现在将本轮 base 中真实创建的 `engineId → tabId` 绑定合并进同一图库任务；保留已有引擎绑定，并对同一 tabId 被两个引擎占用的情况 fail-closed，避免跨引擎身份串线。
- **回归**：`tests/main-v4-retry-original-group.cjs` 新增三项 `publishLiveResults()` 真实源码抽取测试：首次多引擎标签持久化、跨轮旧绑定保留、跨引擎重复 tabId 冲突拒绝。原有群组文档回执、缓存 ID、任务隔离与导航竞争断言保留。
- **状态**：SOURCE_PATCHED / CURRENT_CODE_HEAD_CJS_393_OF_393_PASS / GROUP_RECOVERY_20_PLUS_3_PASS / CURRENT_DOC_GUARD_PIN_UPDATED / WINDOWS_CHROME_ACCEPTANCE_NOT_RUN / NOT_RELEASED。上述自动化结果不等于真实 Yandex/Google 站点验收通过；PR #102 继续 OPEN / DRAFT。

## 2026-12-23｜PR102-BATCH-10P｜Google pv4 文件控件 Chromium 身份夹具同步（HEAD c983d9faf08ba83dfccf1aaeb83b94929b962edd）

- **Chromium 失败证据**：Main V4 Run 51287069137 的 CJS 393/393 PASS、Guard/M149 契约通过；唯一离线 Chromium upload identity step 失败原因是 `tests/main-v4-upload-file-identity-chromium.py` 仍向 runtime 传旧单项 `name=encoded_image` directSelector，与生产 runtime 新的双身份精确选择器不一致。
- **修复**：Chromium fixture 统一使用 `name=encoded_image` / `jsname=pvR4Pb` 合并 selector；增加真实 Chromium `pvR4Pb` 控件写入用例，继续覆盖同元数据不同字节替换、同字节重包装及 20MB 性能边界。
- **状态**：CHROMIUM_FIXTURE_PATCHED / GUARD_PIN_PENDING / NEW_HEAD_CI_PENDING；真实 Google 站点仍 NOT_RUN。

## 2026-12-23｜PR102-BATCH-10N｜Google 双输入测试夹具重复身份修正（HEAD bc0f4a38d02604a66e72e2f1e304b9a6bd17e659）

- **复测证据**：当前 HEAD 原生 CJS Artifact 17643665053：393 总用例 / 392 PASS / 1 FAIL / 0 missing。唯一失败 `main-v4-visual-upload-recovery.cjs` 的旧“重复控件”夹具仍复制 Google 的空 id，导致第二个控件不再属于两种精确 Google 身份；生产选择器、runtime direct handoff、Yandex KZ 上传夹具均通过。
- **修复**：Google 重复控件夹具改为一项 `name=encoded_image` 加一项 `jsname=pvR4Pb`，明确验证跨身份双候选仍返回 ambiguous；其他引擎重复身份测试不变。
- **状态**：TEST_FIXTURE_PATCHED / GUARD_PIN_PENDING / NEW_HEAD_CI_PENDING；真实 Google 各地区上传仍 NOT_RUN。

## 2026-12-23｜PR102-BATCH-10M｜Google 双输入身份回归夹具同步（HEAD 23be939d3a862ccf0062636c4b6c428508fd373e）

- **CI 失败证据**：Run 51285709496 的 CJS 报告 Artifact 17642217100，393 总用例 / 391 PASS / 2 FAIL / 0 missing。两项失败均是旧测试夹具仍假设 Google 只有 `name=encoded_image`：`main-v4-visual-entry-completeness.cjs` 的 querySelectorAll fixture 未响应合并选择器；`main-v4-visual-upload-recovery.cjs` 仍断言旧 selector 字符串，导致 direct handoff fixture 拒绝新选择器。不是生产代码断言或跨引擎来源失败。
- **修复**：同步两份现有 CJS fixture，覆盖 `name=encoded_image` 与 `jsname=pvR4Pb`，并新增两种控件同时出现时 fail-closed 的断言；保留其他引擎既有身份。
- **状态**：TEST_FIXTURES_PATCHED / GUARD_PIN_PENDING / NEW_HEAD_CI_PENDING；真实 Google 八地区与 Windows Chrome 实机仍 NOT_RUN。

## 2026-12-23｜PR102-BATCH-10L｜Google Lens 第二种文件控件身份补齐（基于 HEAD fe7bb31ecb7195a53b64a0a1fe8bdc45cba474b2）

- **源码发现**：Google 直接上传探测、视觉入口 exact-host census 和上传运行时 directSelector 均只认可 `input[type=file][name=encoded_image]`；此前实测还观察到 Google Lens 使用 `input[type=file][jsname=pvR4Pb]`。该身份未被快速通道识别，可能导致已显示上传控件却无法进入精确文件交接。
- **本次修复**：视觉入口探测、background 文档绑定、upload-runtime exact selector 同步接受 `name=encoded_image` 与 `jsname=pvR4Pb` 两种精确身份；同页多个候选仍按歧义拒绝，不降级到任意文件输入。Google 地域 home URL 策略不变。
- **测试**：扩展 `tests/google-region-policy.cjs`，核对视觉入口、background 与 runtime 的选择器身份一致性。该测试仅为契约验证，不等同真实 Google 上传。
- **状态**：SOURCE_PATCHED / CONTRACT_TEST_ADDED / CI_PENDING；八地区真实站点、Windows Chrome 实际上传仍 NOT_RUN。

## 2026-12-23｜PR102-BATCH-10K｜最新 HEAD 阶段证据回写（HEAD 38630bb361707c6033e2dc2e4b4a3803b71cc4ad）

- 完整 CJS：Main V4 run 51275248960 / Job 158389592159；PR merge checkout 3c7f520de61ad83b462627bb7e9f4bbd2db41b24；报告 Artifact 17637253581；393 总用例 / 393 PASS / 0 FAIL；missing_test=[]、changed_test_failure=[]、new_failure_same_test=[]、prior_failure_still_open=[]。Artifact SHA-256 c182272332679bc387b3902f356e68cdcec5e0baf989a2d6273a77ea98ef0ba3；JSON SHA-256 d47d9cd70df5bbbb2db00bcb47c89ffd3ecfc3d96e5a39afef7f2749f673ef63。Native Host protocol 明确 delegated 为 optional-native-host-not-built，不冒充协议通过。
- 下载证据回归：Run 51275248934 / download-evidence-regression Job 158389419459 SUCCESS；Yandex KZ 双入口、下载字节/哈希/图库恢复、跨引擎来源、Guard 与 Chromium 相关步骤通过。
- 七界面 DOM：Run 51275248934 / Job 158389418728；Original Python DOM/Host scope、Yandex 入口歧义、书签图库/Resource Hub、两个设置页统一引擎管理器、学习记录器/标记工具栏、八阶段学习流程、四面板导航均 PASS；Offline Chromium popup/worker/gallery smoke 正在执行。
- Main admission：CJS、M149 Yandex TR 输出安全/回执身份/归档契约、Manifest 碰撞回归及工具语法已 PASS；离线 Chromium 集成尚未结束。
- 边界：Windows Chrome、真实 Google 各地域上传、Yandex KZ 两 URL 实站上传、Yandex TR 实际重定向/上传、Native Host 是否已安装/连接均 NOT_RUN。候选 ZIP 尚未交付，等待最新 HEAD 的完整门禁完成。
- 状态：CJS_393_393_PASS / DOWNLOAD_EVIDENCE_PASS / GUARD_PASS / PYTHON_DOM_PASS / OFFLINE_CHROMIUM_PENDING / REAL_HOST_NOT_RUN。

## 2026-12-23｜PR102-BATCH-10J｜旧 Manifest optional 基线含两项权限的测试修正（HEAD 1350a3437e6d77256836f445fe594bd8b8508856）

- **精确失败**：最新 CJS 为 392/393；唯一失败 v4-n01-n06.cjs。失败断言表明历史 baseline 的 optional_permissions 本身包含 management 与 nativeMessaging；本轮把两项移入 required 后，测试仍直接沿用完整旧 optional 数组，导致期望值错误。v4-version-identity.py 也有同一潜在预期错误。
- **修复**：两份 Manifest 对照测试在构造新 optional 预期时同时从历史 optional 中剔除 management/nativeMessaging，再加回原有四项 optional 新增项；N01–N06 测试恢复最终比较前直接还原完整历史 optional 数组，不用 slice 近似恢复。
- **状态**：TEST_CONTRACT_PATCHED_PENDING_FINAL_HEAD_CI；保留 required/optional 唯一性检查和完整历史 Manifest 差分。

## 2026-12-23｜PR102-BATCH-10I｜Google popup VM 测试状态夹具补全（HEAD 29ad0ef0e1e47f7c2cf478644350e0a8f0306916）

- **交叉检查**：popup localUploadEngine 读取全局 state.dataUrl 以判断当前是否为本地图片；函数边界解析已修正后，VM 测试上下文还需提供该既有全局状态。
- **修复**：为 popup VM context 注入确定性的 data:image/png fixture；不改生产代码、不放宽 Google 区域路由断言。
- **原子树重建**：本提交以 54dec HEAD 的 tree 为基底，重新应用 29ad 的 N01–N06/台账/Guard 三个 Blob，再叠加本次 Google 测试/台账/Guard Blob；parent 仍精确锁定 29ad HEAD。
- **状态**：TEST_HARNESS_PATCHED_PENDING_FINAL_HEAD_CI。

## 2026-12-23｜PR102-BATCH-10H｜N01–N06 Manifest optional 数量回滚断言修正（HEAD 54dec431ec1c8374f616c7e1ac91e442313a0abc）

- **交叉检查**：N01–N06 已将新增 required permissions 从 optional 预期中移除 1 项；同一测试尾部仍按旧的五项追加数执行 slice(0,-5)，会多删除一项历史 optional permission，造成测试自相矛盾。
- **修复**：将清理尾项数精确改为四项，与当前期望的 webNavigation/webRequest/clipboardRead/contentSettings 四项一致；保留后续与历史 Manifest 的完整 deep equality。
- **状态**：TEST_CONTRACT_PATCHED_PENDING_FINAL_HEAD_CI；生产 Manifest 未再变化。

## 2026-12-23｜PR102-BATCH-10G｜Google popup 测试函数边界解析修正（HEAD 47372c2f93cef76ef9c947b79f928dbd80032b34）

- **根因**：前两次测试修正仍因转义层数导致 popup 函数结束位置匹配错误；已停止依赖换行/正则反斜杠。
- **修复**：对 localUploadEngine 函数体做平衡大括号扫描，截取真实函数后直接在 VM 追加绑定语句；不改生产 popup.js，不减少八个地域断言。
- **状态**：TEST_HARNESS_PATCHED_PENDING_FINAL_HEAD_CI；必须以最终 HEAD 的完整 CJS 实跑结果核销。

## 2026-12-23｜PR102-BATCH-10F｜Google popup 测试提取转义二次校正（HEAD 00825f725f48152de3ab290961eafd48058872cc）

- **交叉复核**：读取真实 CJS 失败报告后发现第一次修正仍把正则反斜杠写成双转义，导致测试匹配的是反斜杠文本而不是 JavaScript 函数定义；不是生产 popup 路由缺失。
- **修复**：改用明确的函数起始位置和顶层闭合大括号定位截取 popup localUploadEngine，再以单层换行转义送入 VM；保留八个 Google 区域逐项 home/id/mode 断言。
- **状态**：TEST_HARNESS_PATCHED_PENDING_FINAL_HEAD_CI；此项不改变生产源码。

## 2026-12-23｜PR102-BATCH-10E｜CJS 三项变更测试修正（HEAD 784115fa1447e8904fd33a0a1190f2b0b6782a69）

- **精确失败**：同 HEAD CJS JSON 为 393 总用例 / 390 PASS / 3 FAIL；changed_test_failure 仅 google-region-policy.cjs、m146-yandex-tr-and-visual-picker-contract.cjs、v4-n01-n06.cjs；new_test_failure=0、new_failure_same_test=0、prior_failure_still_open=0。
- **修复**：Google popup 测试改用顶层函数闭合正则提取，纠正过度转义的换行；M146 历史 Yandex TR 测试同步 www.yandex.com.tr canonical uploadHome 及期望值；V4 N01–N06 测试仅将 management/nativeMessaging 两项按本轮授权移入 required permission，仍严格检查其余权限、Host、content_scripts、Manifest 其他字段和历史文件字节。
- **状态**：TEST_CONTRACT_PATCHED_PENDING_FINAL_HEAD_CI；所有失败测试继续保留，下一 HEAD 必须重跑完整 393+ CJS 和 Python DOM/Chromium/Guard。

## 2026-12-23｜PR102-BATCH-10D｜权限契约测试基线同步（HEAD d141b45cacc1a1c3aeaf02d07b8abe6805c6a977）

- **失败证据**：同 HEAD 七界面 UI/DOM Job 的 Original Python DOM 检查为 19/20；唯一失败 tests/v4-version-identity.py。日志明确为旧版 Manifest 权限精确快照仍要求 nativeMessaging 保持 optional，且未预期 management/nativeMessaging 新必需权限。这是本轮用户授权权限变化后的测试契约未同步，不是版本号或产品运行代码失败；其余 19 项均 PASS。
- **修复**：更新 v4-version-identity.py 的精确 Manifest 对照，仍要求 V4.0.0.28、原有权限/Host/content_scripts 其他字段完全不变，仅允许用户明确要求的 management 与 nativeMessaging 从 optional 移入 required；对两项权限各自断言唯一且不在 optional 列表。更新同一 Guard Blob pin。
- **状态**：TEST_CONTRACT_PATCHED_PENDING_FINAL_HEAD_CI；不删测试、不改版本、不放宽其他 Manifest 差异。下一 HEAD 必须重跑 20 项 Python DOM、完整 CJS、Guard、Chromium 和下载证据回归。

## 2026-12-23｜PR102-BATCH-10C｜弹出窗口地域图标标识（HEAD f1c21d54a0766740b26d8fd9eb1e72966f554b55）

- **第三轮发现**：popup.js 的引擎选择控件仅显示品牌图标，没有显示地域短码；Yandex 国际站、土耳其站、哈萨克斯坦站共享同一品牌图标，用户无法从图标顺序直接辨别地域。底层 checkbox value / data-engine-id / click handler 已按同一 engine.id 绑定，未发现数组索引错位。
- **修复**：popup 引擎图标增加地区徽标（TR/KZ/JP/HK/UK/DE/FR/CA/AU 等），aria-label 与 title 同时带引擎名称及 ID；不改变用户自定义排序、引擎启用状态或调度顺序。新增 CJS 断言保护徽标与 ID 映射。
- **状态**：SOURCE_PATCHED_PENDING_CI；本轮 popup.js / popup.css / Yandex 双引擎 CJS / 唯一活动台账 / Guard pins 同批提交。徽标 DOM/样式可由离线测试验证，实际 360px Chrome 弹窗布局仍由 Chromium 自动化及 Windows Chrome 实测核对。

## 2026-12-23｜PR102-BATCH-10B｜弹出窗口地域路由交叉修复（HEAD d2cfd2ac2aec53826b8a1991f0e776c3f8b2886d）

- **第二轮发现**：第一轮修复 gallery.js 后继续追踪真实弹出窗口入口，发现 popup.js 的 localUploadEngine 仍将所有 Google Lens 地区强制送往 www.google.com；Yandex TR 也走通用 Yandex /images/ fallback，无法保证 Turkish CBIR 入口。若只修图库，popup 用户仍会复现相同问题。
- **修复**：popup.html 在 popup.js 前加载同一 adapters/google-region-policy.js；popup localUploadEngine 对 Google 八个地区复用 JingSouGoogleRegionPolicy.home(engine)，对 Yandex TR 显式使用 www.yandex.com.tr/gorsel/search?rpt=imageview。Google 测试扩展为 popup+gallery 两入口逐地区映射；Yandex 双入口测试核对 popup icon/checkbox/id 绑定。
- **状态**：SOURCE_PATCHED_PENDING_CI；本轮新改 popup.js / popup.html / 两个 CJS 测试 / 唯一活动台账 / Guard pins。不得复用上一 HEAD 的测试结果；当前 d2cfd HEAD 的 Actions 正在运行，新增提交后需在最终 HEAD 重跑所有适用门禁。真实 Google/Yandex 站点和 Windows Chrome 仍 NOT_RUN。

## 2026-12-23｜PR102-BATCH-10｜用户新增 001–006 集中整改（当前 HEAD 94a8c6f1046930b3b43f20eddab52b35d7fd639c）

- **开工基线**：PR #102 / fix/v4-host-feedback-20261207 / 94a8c6f1046930b3b43f20eddab52b35d7fd639c；旧候选包与旧 CI 仅作该 SHA 历史证据，不作为本轮验证。当前核对 PR 仍 OPEN/DRAFT、Manifest 4.0.0.28、活动台账及源码 Blob。文件连接器未返回 commit tree 字段；复用同一 HEAD 先前精确构建报告的 source tree a6582876c1c79aaab664a5ef7b8d5d6ad4f982e3 作为本次原子 tree 基底，提交时使用 expected HEAD lease 防止并发覆盖。
- **Skill 预检**：Software Development Audit Skill V1.12.0，main Blob 5e9fb0a8a0ca5529c5d5f86d03887cdd475b9415；低效反模式清单 V1.12.0 Blob a813a0ad6741d1796b29a5784473a261e78d4edb；执行 L1–L4。命中/复用 ANTI-START-18/20/22/23、ANTI-START-21、ANTI-FAIL-03/04/06/07/09/13/18/19、ANTI-DELIVERY-01/13/16/18/19。路线选择：复用现有权限管理/下载扩展检测、Google 区域策略、Yandex 上传运行时、图库重搜队列和引擎身份，不新建第二套执行器。
- **001 F4**：当前 options HTML 已默认 checked，background 首次安装默认持久化 shortcutEnabled=true；保留该实现。F4 网页访问权限仍需用户手势授权，默认勾选不等于已获得站点访问权。加入契约测试保护这一区分。
- **002 下载扩展检测**：根因是 management 仅为 optional permission，设置页只在点击检测按钮后请求；改为安装/更新时默认请求 management，设置页初始化自动检测，手动刷新只重读、不重复请求权限。
- **003 本机应用通信权限**：按用户要求将 nativeMessaging 移入必需权限，使 Chrome 安装/更新时默认显示“与协作的本机应用通信”权限提示。此前普通扩展交付已取消 Native Host EXE 构建；本次不恢复 EXE/安装器，权限授权不等于本机 Host 已安装或协议已通过，真实 Native Host 连接仍 NOT_RUN。
- **004 Google / Yandex KZ 上传**：已证实图库本地图片转换 asGalleryUploadEngine 把所有 Google 地区强制改成 www.google.com，覆盖区域策略；改为复用 JingSouGoogleRegionPolicy.home(engine)，并确保 gallery 页面先加载同一策略。另已证实 Yandex KZ 首页在 uploadSearchImage 中无条件提前转入 Native Host，令 upload-runtime.js 已实现的精确网页 FileInput 自动交接分支不可达；改为先探测精确 DOM 输入，ready/loading 时走现有运行时，只有没有可用网页输入时才走 Native Host 回退。KZ Images 独立入口/结果路由继续保留。
- **005 组合命令**：移除弹出面板和开关监听；暂停、继续、取消三个现有命令直接放在筛选按钮右侧一级显示，保留原队列状态计算及灰/白状态样式。
- **006 引擎图标/地域顺序**：现行 tile 已按同一 engine 对象绑定 ID、region badge 和 click handler，没有发现索引错位的静态证据；已加强可访问标签中的地域标识，并将 Yandex TR 上传目标统一到官方 Chromium 预置的 www.yandex.com.tr/gorsel/search?rpt=imageview 入口。站点是否发生真实重定向仍须 Windows Chrome 实测。
- **本轮修改范围**：Manifest、options、background、gallery HTML/JS/CSS、四个既有 CJS 契约测试、此唯一活动台账及 Guard pins；不改 I01–I12、七界面人工验收决策、历史 RAW 或公开发布门禁。
- **状态**：SOURCE_PATCH_PENDING_CI；本提交后必须在同一新 HEAD 执行受影响 CJS、完整 CJS、Guard、Chromium/七界面 DOM、工作流语法和下载证据回归。Google/Yandex 实站、Windows Chrome、Native Host 是否安装/连接仍 NOT_RUN；独立 Agent 未提供真实 spawn 能力，本轮按 SELF_REVIEW，不虚报并行 Agent。NEW_ANTI_PATTERN=NONE。

## 2026-12-23｜PR102-BATCH-9C-WINDOWS-HOST-CANDIDATE-EXACT-HEAD-GATE-25
## 2026-12-23｜用户决策：取消七界面人工视觉验收

- 用户明确取消七界面人工逐页视觉验收与签收；UI-01—07 人工视觉签收不再是必做项或阻断门禁，不要求补做人工截图/确认。
- 保留七界面自动化 DOM/Chromium 联测、离线证据身份核对及各页面功能契约回归；这些证据只证明自动化覆盖，不称为人工视觉 PASS。
- 不改变真实 Windows Chrome、真实 Bing/Yandex TR 上传回执、原始素材身份/字节/重复上传/图库归属等其他验收要求。I01–I12 状态不得因本决策自动提升。
- 依据：用户在 2026-12-23 明确指示“七界面人工视觉验收取消”。


- **工作流审查**：Windows Host validation candidate 仅由 `workflow_dispatch` 手动触发，必须匹配 PR #102 当前 OPEN HEAD，并等待 Main admission、Download evidence、Workflow syntax 三条同 SHA 门禁及所有 Jobs 成功。
- **权限/产物约束**：GitHub token 仅 `contents/actions/pull-requests: read`；候选仅 runtime ZIP，校验源码 commit / manifest version / ZIP CRC / SHA-256；身份明确 `distributable=false`、`release=false`、`real_host_acceptance=NOT_RUN`，Artifact 保留 1 天。此工作流未触发、未构建、未上传产物。
- **交叉修复**：同步 Yandex TR Windows 回放执行单的实际 Blob SHA，并为候选工作流新增 CJS 安全合同，防止被改成自动构建、无 HEAD 锁定、扩大 token 权限或增加发布路径。
- **精确 Blob**：workflow `fde48f71958a8bd6debaad69a517d95f04998751`；replay doc `425f565275cde1b5a59bdb4dd269515d0610823f`；contract test `5722af699052d59e7db502370c40a178272f1c11`。
- **验收边界**：候选构建只是短期实机验证准备步骤，不是产品包或真实站点验收证据；PR #102 保持 Draft，不合并、不分发、不发布。

## 2026-12-23｜PR102-BATCH-9B-PROVIDER-ENTRY-INTERACTIVITY-FENCE-24

- **交叉审查发现**：`scanProviderEntryButton` 在命中 CBIR/SearchByImage 标记后，如果没有找到真实的 button/role=button/link/label/tabindex 控件，会把原始标记节点本身当成可点击目标。非交互容器因此可能被误判为上传入口。
- **生产修复**：入口扫描只接受真实交互节点、其交互祖先，或标记容器内唯一的交互后代；没有交互节点返回 `not-found`，多个后代返回 `ambiguous`。文件控件身份与上传规则不放宽。
- **回归**：新增纯 SearchByImage 容器拒绝、容器含两个交互后代时歧义拒绝；保留唯一 CBIR 按钮的正例。
- **精确 Blob**：adapters/visual-entry.js `18dacda9d9cce59d7beaf13f7d18d54629f04bd7`；tests/main-v4-visual-entry-completeness.cjs `98dc6ce69c6a24e9e8e96c4b03274165b0d90c8c`。
- **验收边界**：需由下一 HEAD 的 CJS/B05/七界面 DOM 复测；离线正例不代表真实 Yandex TR 站点上传完成。PR #102 保持 Draft，不打包、不合并、不发布。

## 2026-12-23｜PR102-BATCH-9A-VISUAL-ENTRY-MOCK-SEMANTIC-TEXT-23

- **回归失败根因**：`main-v4-visual-entry-completeness.cjs` 的假 DOM 查询器只读取 class/ARIA/title/test-id 属性，没有纳入按钮 `textContent`；因此带可见文本 `Search by image`、但无 aria-label 的既有 Google Lens 按钮被错误模拟为不存在。
- **修复**：假 DOM 查询器同时读取语义按钮文本，继续使用明确的 CBIR/visual-search 文本白名单；普通 `Ara` 和泛用 `camera` 仍不匹配。生产选择器不放宽。
- **精确 Blob**：`tests/main-v4-visual-entry-completeness.cjs` `f674134b93f842c70774bdecdc693fbc0710efb5`。
- **验收边界**：必须由最新 HEAD CJS 与 Yandex TR/Google Lens 入口回归重跑确认；真实网站上传仍未验收。PR #102 保持 Draft，不打包、不合并、不发布。

## 2026-12-23｜PR102-BATCH-9-YANDEX-TR-DEDICATED-CBIR-SELECTOR-22

- **交叉回归失败定位**：新 Yandex TR 专用 CBIR 选择器已替代旧的泛化 `scanProviderEntryButton("yandex",root)` 调用，但 `m148-yandex-tr-recovery-gallery-contract.cjs` 仍断言旧调用；`main-v4-visual-entry-completeness.cjs` 新增源码断言时遗漏了 `entry` 变量定义。
- **修复**：M148 合约测试现在检查专用 `YANDEX_TR_BUTTON_SELECTOR` 调用与常量；视觉入口测试显式读取 `adapters/visual-entry.js` 作为 `entry`。生产代码继续拒绝普通搜索按钮、泛用相机按钮和泛用文件输入，只允许经过验证的 CBIR 入口。
- **精确 Blob**：`tests/m148-yandex-tr-recovery-gallery-contract.cjs` `904a3e0f738fda45c1663da571dfdb74e6a61a58`；`tests/main-v4-visual-entry-completeness.cjs` `3b44d7b2e58718c495d98941e9d22657b9a1b140`。
- **验收边界**：必须由最新 HEAD CJS、Yandex 入口 DOM 与下载证据回归确认；本次不是 Yandex 真实网站上传结果。PR #102 保持 Draft，不打包、不合并、不发布。

## 2026-12-23｜PR102-BATCH-8A-VISUAL-ENTRY-REGRESSION-FIX-22

- **根因**：最新 Yandex TR 精确 CBIR 入口筛选回归新增了 `entry.includes(...)` 断言，但测试文件没有定义 `entry` 变量，导致视觉入口完整性 CJS 在断言处抛出 ReferenceError；这不是生产入口运行失败。
- **修复**：测试在执行生产 `adapters/visual-entry.js` 前显式读取并保留 `entry` 源文本，供源码契约断言复用。生产 selector 不做放宽，普通搜索按钮与泛化相机按钮仍拒绝；仅识别经过约束的 CBIR/SearchByImage 控件。
- **精确 Blob**：`tests/main-v4-visual-entry-completeness.cjs` `3b44d7b2e58718c495d98941e9d22657b9a1b140`。Guard 中视觉入口、图库布局和测试自身的四处授权测试指纹同步更新。
- **验收边界**：最新 HEAD 的视觉入口 CJS、Chromium DOM 与完整准入必须重跑；不能把源码修正当成 CI PASS。Yandex TR/KZ 真实网站上传和 Windows Chrome 仍待实机验证。PR #102 保持 Draft，不打包、不合并、不发布。

## 2026-12-23｜PR102-BATCH-8-RETRY-CHECKPOINT-READBACK-DIAGNOSTICS-21

- **问题**：`RETRY_CHECKPOINT_READBACK_MISMATCH` 原先主要以消息字符串传递，核验失败的具体分段（任务代次、checkpoint digest、staged payload 等）没有稳定的结构化错误码/安全诊断字段，影响重试失败定位。
- **生产修复**：`background.js` 在读回不一致时同时设置 `error.code` 与 `error.readbackPart`；重试失败状态保留白名单分段字段 `retryCheckpointReadbackPart`，Bug trace metrics 同步记录该字段，不暴露上传图片、搜索关键词或完整私有 URL。
- **回归**：`tests/main-v4-gallery-retry-generation.cjs` 验证错误码、三类 readbackPart 与 `UploadConfirmation.classify()`，并校验状态与 trace 的安全字段。另将一条源码字符串断言修正为与生产条件展开字段完全一致。
- **精确 Blob**：`background.js` `b4eeb3cfbebdc2224814e5551e603dc144322539`；`tests/main-v4-gallery-retry-generation.cjs` `2119e6d8917e07cbaff2bc741c923e30368d4303`。
- **验收边界**：必须由最新 HEAD 的 CJS 全量差分与 Download Evidence 回归确认；真实 Bing/Yandex 上传网站及 Windows Chrome 用户环境仍需独立实机验收。PR #102 保持 Draft，不打包、不合并、不发布。

## 2026-12-23｜PR102-BATCH-7B-REMOVE-RESIDUAL-NATIVE-HOST-WORKFLOW-20

- **交叉审查发现**：虽然主准入 workflow 已移除 `kz-native-host-windows`，`download-evidence-consistency.yml` 仍保留独立的 `windows-native-host` job（编译 EXE、执行协议、安装/卸载脚本测试），导致普通扩展 PR 仍会启动 Native Host 构建。
- **修复**：从下载证据 workflow 删除整个 Windows Native Host job；保留 Linux 下载证据、Chromium 回归和七界面离线 DOM 工作。M144 测试现在同时断言两个 PR workflow 都不存在 Windows Native Host 构建，并确认未构建的协议测试被明确标记为可选。
- **精确 Blob**：`.github/workflows/download-evidence-consistency.yml` `7606422bccbef762ee1baa67905aced880b3455d`；`tests/m144-workflow-single-trigger.cjs` `e1f8a1acce3987d26ca0b16b97abd8e0076b8812`。
- **验收边界**：最新 HEAD 必须通过 workflow syntax、M144、完整准入与下载证据回归。此项仅取消 Native Host 构建，不代表真实 Windows Chrome 扩展上传验收已完成。PR #102 保持 Draft，不打包、不合并、不发布。

## 2026-12-23｜PR102-BATCH-7A-M144-NATIVE-HOST-REMOVAL-CONTRACT-19

- **契约冲突**：普通浏览器扩展交付已决定不构建 Windows Native Host，但 `tests/m144-workflow-single-trigger.cjs` 仍强制要求 `kz-native-host-windows` job 存在，造成主准入 M144 断言失败。
- **修复**：M144 现在只要求唯一、限定当前 PR 分支的 `initial-v4-admission` job；明确断言没有 `kz-native-host-windows` job，并检查 `ad-full-original-regression.py` 将未构建的 Native Host 协议测试标记为 `optional-native-host-not-built`。PR / 下载证据 workflow 仍保持原有单触发约束。
- **精确 Blob**：`tests/m144-workflow-single-trigger.cjs` `e6e66cc000c2f4a445c17e6b8620334fafe3b154`。原历史准入记录不覆盖，新增记录置于台账前部。
- **验收边界**：必须由最新 HEAD M144 与完整准入 CI 复测；取消 Native Host 构建不等于已完成真实 Windows Chrome 扩展上传验收。PR #102 保持 Draft，不打包、不合并、不发布。

## 2026-12-23｜PR102-BATCH-6A-GALLERY-RETRY-DOM-STUB-18

- **复测根因**：Batch 6 的隔离测试已注入真实 `syncGalleryCommandButtons(snapshot)`，但其模拟 DOM 节点仍缺少 `classList.toggle()` 与 `setAttribute()`。队列通知层保护性吞掉该夹具异常，导致“retry unchanged”成功数量摘要断言仍失败。
- **修复**：`tests/main-v4-gallery-generation-joint.cjs` 为隔离 DOM 节点补齐这两个真实浏览器节点接口；保留原有 43 项断言，不跳过、不放宽。
- **精确 Blob**：`tests/main-v4-gallery-generation-joint.cjs` `517705793cb51d5e4c5ef43814f27497eb77be93`；Guard 的两处授权测试指纹已同步。
- **验收边界**：必须在最新 HEAD 的 Download Evidence Regression 重跑确认 43/43；本次仅修测试夹具，不代表生产功能或 Windows 实机验收通过。PR #102 保持 Draft，不打包、不合并、不发布。

## 2026-12-23｜PR102-BATCH-5A-GALLERY-RETRY-RESULT-NESTED-COUNT-17

- **交叉审查发现**：全局任务管理器可能将队列完成结果嵌套为 `event.result.result.count`；旧图库状态只读取 `event.result.count`，会在嵌套回执下错误显示“采集 0 张”。
- **修复**：当前 `gallery.js` 优先读取嵌套 count，兼容直接 count，最后回退 0；不改变任务调度、图片身份或结果数据。
- **精确 Blob**：`gallery.js` `7d32ee598ff612179997112051c8abe32fcf9906`。这是当前 HEAD 中已合入的交叉修复；CJS/Chromium/Windows 验收以最新 CI 为准。
- **准入状态**：SOURCE_PATCHED / GUARD_AND_LEDGER_PIN_UPDATE_IN_PROGRESS / CI_PENDING / WINDOWS_CHROME_PENDING。PR #102 保持 Draft，不打包、不合并、不发布。

## 2026-12-23｜PR102-BATCH-6-RETRY-QUEUE-HARNESS-FIX-17

- **CI 根因**：Run `51246573281` 的 `download-evidence-regression` 中图库重搜代次联测为 42/43。唯一失败 `retry unchanged` 断言成功回执的数量 `3` 未写入摘要。生产 `gallery.js` 队列 `onChange` 回调在每个事件先调用 `syncGalleryCommandButtons(snapshot)`，但该回归测试只抽取了队列回调代码片段，未向隔离执行环境注入该真实生产 helper；helper 的 ReferenceError 被队列通知层保护性吞掉，导致后续成功状态投影没有运行。此为测试 harness 环境不完整，不是生产源码失败。
- **修复**：`tests/main-v4-gallery-generation-joint.cjs` 从当前 `gallery.js` 精确抽取并编译真实 `syncGalleryCommandButtons(snapshot)`，注入队列回调的隔离环境，保留成功回执摘要和代次隔离断言，不删除、不弱化原断言。新测试 Blob：`cf9284676254c5860df21257cfe71fd98a4f0ee5`；Guard 对应 pin 已更新。
- **验证边界**：当前工具会话没有仓库本地 shell，不能声称已本地执行该 CJS。必须由新 HEAD CI 重跑确认 43/43；此外 Windows Chrome 实机上传及 UI 视觉验收仍未完成。
- **Native Host 资源决策**：用户明确要求取消仅为浏览器扩展交付而构建的 Windows x64 Native Host。Run `51246573283` 的 `kz-native-host-windows` job 已显示 cancelled；不再为普通 Chrome 扩展生成 EXE 安装器。浏览器交付保持 admission-gated ZIP / 解压目录；只有将来确认必须使用 Native Messaging 时才重新评估 Native Host。
- **准入状态**：TEST_HARNESS_PATCHED / GUARD_PIN_UPDATED / CI_RERUN_PENDING / WINDOWS_CHROME_PENDING。PR #102 保持 Draft，不合并、不发布。


## 2026-12-23｜PR102-BATCH-7-DROP-UNNEEDED-WINDOWS-HOST-BUILD-18

- **用户决定**：浏览器扩展不应为普通安装交付额外 Windows x64 EXE。Native Host 的源码/权限契约检查结果保留，但不继续消耗 Windows Runner 构建、安装器、注册表及 Chrome Native Messaging 握手资源。
- **CI 变更**：从 `.github/workflows/main-v4-initial-admission.yml` 删除整个 `kz-native-host-windows` 构建/安装/卸载/Chrome 握手 job；保留 Linux 主准入与浏览器扩展离线 Chromium 检查。CJS 差分将 `kz-native-host-protocol.cjs` 标记为 `optional-native-host-not-built`，不把未运行的 EXE 协议测试冒充通过；源代码及权限契约静态测试 `kz-native-host-contract.cjs` 仍纳入普通 CJS 差分。
- **交付边界**：普通 Chrome 扩展只交付 admission-gated ZIP / 解压目录，无 EXE 安装器。Yandex KZ 首页如果存在可安全核验的 DOM 文件输入则继续由扩展图库直接交接；若仅提供需要 Windows 原生文件窗口的相机入口，该路径保留人工文件选择，不以 Native Host 作为普通扩展的必需依赖。
- **精确 Blob**：workflow `c62b2a086cb2572deb75ec7b8a520d62b4d9a803`；CJS differential `6ccfcc6685abc4d55bdb304e8e01b715310bc538`；Guard 已更新上述源码指纹。
- **验证状态**：现有 Native Host job 已 cancelled；本次移除 job 的最新 HEAD CI 尚待执行。PR #102 保持 Draft，不合并、不发布、不生成安装器。

## 2026-12-23｜PR102-BATCH-5-GALLERY-TASK-COMMAND-MENU-16

- **用户明确的交互语义**：结果页 `☷ 筛选` 右侧设置常驻“任务命令”入口；命令指已有“当前引擎完成后暂停 / 继续队列 / 取消重搜任务”，不是启动搜索引擎组合。保留“导出 Bug 链”按钮及其原位置、行为。
- **生产源码**：`gallery.html` 将原先位于结果摘要下方、会随队列状态隐藏的控制组移入顶栏命令弹层；按钮始终可发现。 `gallery.js` 根据同一 `JingSouGalleryRetryQueue.snapshot(taskId,generation)` 推导每条命令的可用状态，复用原队列 API 和全局任务管理器消息，不创建第二套队列/调度。 `gallery.css` 对禁用命令使用灰底，对可执行命令使用白底，并提供键盘焦点样式。
- **精确 Blob**：gallery.html `ff15006ba8f5ed173133d9ce928c7f601450b17b`；gallery.js `35aefeda3ae20dd1e3b7d3779f6be3fb2aaffd04`；gallery.css `702aef40e317a061e1a8ce127a9ff8f5858b8a9b`；tests/gallery-retry-queue.cjs `39a66ef2e01fdc0ba15aacf1b7a5c3c6c4a02677`。
- **测试边界**：已增加静态 DOM/状态契约断言；当前会话没有仓库本地 shell/浏览器执行环境，尚未在本地运行 CJS、Chromium 或真实 Windows Chrome。必须等待最新 HEAD 的 Guard / CI 结果；CI 通过也不替代 Windows 实机视觉与交互验收。
- **准入状态**：SOURCE_PATCHED / GUARD_PIN_UPDATED / TEST_ADDED / CI_PENDING / WINDOWS_CHROME_PENDING。PR #102 保持 Draft，不打包、不合并、不发布。

## 2026-12-23｜PR102-BATCH-4-YANDEX-KZ-HOMEPAGE-FILEMANAGER-HANDOFF-15

- **问题澄清**：用户指出镜搜已有图片文件管理/图库输入能力，询问 https://yandex.kz/?source=tabbar 是否仍需人工选择文件。原代码 yandex-kz 被固定为 KZ_NATIVE_PICKER_MANUAL_ONLY，即使页面已存在精确 Yandex DOM 文件控件也会拒绝镜搜文件管理器交接；这比实际需要更保守。
- **修复**：Yandex KZ 首页现在先检查精确的 provider-owned CbirCore-FileInput / legacy #image-search DOM input。若唯一控件已存在且通过完整安全核验，复用统一 apply() 将镜搜已准备的 File/DataTransfer 字节交给该控件，执行原有文件名/MIME/size/byte-for-byte readback、input/change 事件及页面身份复核；若控件暂时 disabled，则每 500ms 等待同一控件启用后重新核验。全程不点击首页相机按钮、不调用 Windows 原生文件选择框、不使用通用 input fallback。
- **安全边界**：若首页只呈现相机按钮而没有可直写的精确 DOM input，仍明确返回 KZ_NATIVE_PICKER_MANUAL_ONLY，由用户手动选择；若控件初始化超过既有 provider deadline，返回 UPLOAD_CONTROL_INIT_TIMEOUT。此路径只证明网页控件文件交接，不能自动等同于 Yandex 服务器已接受或搜索结果已返回。
- **测试**：tests/yandex-kz-visual-entry.cjs 增加首页精确 DOM input 自动交接前置识别，以及 disabled→loading→ready 同一控件测试；原“仅相机按钮时绝不触发原生选择器”用例保留。该测试目前是 selector/DOM contract，不替代完整 upload-runtime 浏览器行为测试或实站验收。
- **Blob**：adapters/upload-runtime.js 94545aa9107f22b19e95eb99790a0a0f2b852001；tests/yandex-kz-visual-entry.cjs d0c01f347f6e03ac7146dd84ffdfebee879255f0。Guard pin 与新 HEAD 回归待完成。
- **独立 UI 需求待收敛**：结果区顶栏的 ☷ 筛选 右侧常驻“搜索引擎搜索组合命令”按钮。需在现有 engineStrip/搜索组合命令能力上复用，不复制第二套调度逻辑；后续核对现有组合命令入口、点击动作与筛选状态隔离后再落 UI 和交互回归。导出 Bug 链按钮保持现有位置与行为。
- **验收状态**：SOURCE_PATCHED / SELECTOR_TEST_ADDED / GUARD_PENDING / RUNTIME_TEST_PENDING / WINDOWS_CHROME_AND_LIVE_YANDEX_NOT_RUN。PR #102 保持 Draft；不打包、不合并、不发布。

---

## 2026-12-23｜PR102-BATCH-3-YANDEX-KZ-INIT-BOUND-14

- **等待上限校准**：用户反馈该站点控件初始化/启用明显偏慢。将 `yandex-kz-reverse-images` 专用 `timeoutMs` 从 30s 提高至 60s；只扩大等待初始化的有界时间，不改变 500ms 轮询、唯一精确控件身份、文件字节核验、上传事件和域名/路径限制。60s 后仍未就绪将返回 `UPLOAD_CONTROL_INIT_TIMEOUT`，不会重复点击或盲目写入。
- **精确 Blob**：`adapters/upload-rules.js` `${newHash}`；Guard pin 已同步。新 HEAD 的完整测试与 Guard 尚待运行，不能将时间上限调整计为功能通过。

---

## 2026-12-23｜PR102-BATCH-3-YANDEX-KZ-IMAGES-INPUT-INITIALIZATION-13

- **用户现场反馈**：Yandex KZ Images 上传控件长时间初始化，按钮/文件控件迟迟不可用。此前页面加载与官方帮助只能证明站点有图像搜索能力，不能证明真实上传成功。
- **当前 HEAD 根因定位**：`adapters/visual-entry.js::safeFileInput()` 将精确 `CbirCore-FileInput` / `#image-search` 文件输入的原生 `disabled` 状态直接归类为 `unsafe`；`kzSurface()` 随即返回终态。`adapters/upload-runtime.js` 的 KZ Images 循环把 `unsafe` 作为立即失败条件。因此站点在初始化期间先插入 disabled input 时，运行时不会等到同一控件启用。
- **生产源码修复**：新增仅用于观察阶段的 `allowDisabled` 安全选项：只容忍 input 自身暂时 disabled；若 disabled 来自 fieldset 等祖先、存在 capture / aria-disabled / inert、非图像 accept、负面身份或控件歧义，仍 fail closed。KZ Images 精确输入在通过其余安全核验但原生 disabled 时返回 `loading`；启用后必须重新通过原有严格检查才可 `input-ready` 并提交。没有放宽域名、路径、选择器、文件身份或上传确认规则。
- **运行时行为**：KZ Images 保持每 500ms 轮询并受既有 provider deadline 限制；等待期间不重复点击、不写入文件。若到期仍为 loading，返回明确诊断码 `UPLOAD_CONTROL_INIT_TIMEOUT`，与入口未找到/面板超时区分。
- **回归覆盖**：`tests/yandex-kz-visual-entry.cjs` 新增 disabled→loading→同一 input 启用后 input-ready 测试；保留 capture / aria-disabled / 非图像 accept 的 fail-closed 断言。Guard pin 已更新至生产源码与测试的新 Blob。
- **精确 Blob**：`adapters/visual-entry.js` `36ae8b6e8a8b8f208c68e1ad016ce1fb3e3b4cda`；`adapters/upload-runtime.js` `394859bc23e3f38b988d07bbed54666157ff00c9`；`tests/yandex-kz-visual-entry.cjs` `c07c60ba1e7d478623b1ce5a40fc07976e00ac36`。Guard 修改已提交，需在最终 HEAD 重跑专测、完整 CJS 与 Guard。
- **验收边界**：当前源码/测试修改不证明 Yandex 网站最终接受图片，也不证明搜索结果页返回有效结果。Windows Chrome 真实上传、站点响应、结果图像可见性仍 NOT_RUN；不打包、不合并、不发布，PR 保持 Draft。

---

## 2026-12-23｜PR102-BATCH-2-YANDEX-TR-ROUTE-TEST-FIX-12

- **执行基线**：PR #102 当前执行基线 `df20499694d50c89b8087e215ba8da42daf1affd`。本轮并行执行 Main V4 admission、Download evidence consistency、Seven-page UI/DOM、Windows Native Host。
- **新 CI 失败证据**：Download evidence Run `51237294133` / Job `158265220473` 的日志显示下载去重、原图 SHA-256、原图字节、回滚、跨任务证据、重定向/MIME/大小安全等此前 57+26 项检查均通过；随后 `tests/m148-yandex-tr-recovery-gallery-contract.cjs:168` 因引用未定义的 `FakeURL` 抛出 `ReferenceError: FakeURL is not defined`，Node 20.20.2 exit 1。该失败是测试自身未定义构造器，不是 Yandex 站点行为证据。
- **实际修复**：将测试中唯一的 `new FakeURL(raw)` 替换为 Node 原生 `new URL(raw)`，保留全部 hostname/path/query 精确断言；没有放宽地域入口判断、上传选择器或 result-route 与 upload-route 隔离。
- **Guard 身份闭环**：测试 Blob `271aa941898ae48b30260eb3df84fa589a03e55f` → `f7a6ed8aa1187cfa06accd6e188509594262f999`；Guard 中两处授权/测试 pin 已同步为新 Blob。修复测试提交 `753adad1974d19dc71d4867e9d4f09bbf09546a7`；Guard pin 提交 `677954e9dca5ef89f68ea9d0d839d1740f1ec35f`。
- **其他并行门禁**：同一基线的 Main V4 admission 正在执行完整 CJS 差分和 Windows Native Host 编译/协议/安装回滚检查；Download evidence 与 Seven-page UI/DOM 继续执行。当前仅 Workflow syntax audit 已 PASS，其他不得提前报 PASS。
- **下一轮要求**：必须在修复后 HEAD 重新执行 Download evidence、Main V4 admission、完整 CJS、七界面 UI/DOM、Windows Native Host。旧 run 在 FakeURL 之前通过的步骤仅保留为该旧 HEAD 局部证据，不可直接提升为新 HEAD 通过。
- **交付状态**：YTR_TEST_FIX_COMMITTED / GUARD_PIN_UPDATED / WORKFLOW_SYNTAX_PENDING / FULL_REGRESSION_PENDING / REAL_SITE_NOT_RUN。PR 继续 OPEN / DRAFT，不打包、不合并、不发布。真实 Bing/Yandex TR 网站上传仍需用户 Windows Chrome 实测。

---

## 2026-12-23｜PR102-BATCH-1-BING-DUAL-SELECTOR-REGRESSION-FIX-11

- **基线**：修复前 PR HEAD `580673caa01917d8e9fd62d6995f717d9e3c9457`；修复提交后 HEAD `19c9971dbd4c59c36159e42a0e5f254dbe8ae532`。PR #102 仍 OPEN / DRAFT，未合并。
- **失败证据**：旧 HEAD Download evidence Run `51235497481` / Job `158259443777` 的 Step 13 `Yandex KZ homepage manual-picker and Images dual-entry regression` 中，`tests/main-v4-visual-upload-recovery.cjs` 的 Bing 相关 3/6 断言失败；日志明确显示测试期待 `#sb_fileinput[type=file]`，而生产 `background.js::directUploadSelector()` 与 `adapters/upload-runtime.js` 已一致返回 `#sb_fileinput[type=file],#sbi_file[type=file]`。此外，测试模拟 DOM 对组合选择器没有正确返回文件输入，导致按钮查询误收按钮集合。属于测试夹具/断言与现行生产契约漂移，不是证据支持的生产上传逻辑缺陷。
- **实际修复**：更新 `tests/main-v4-visual-upload-recovery.cjs`：模拟 DOM 依据输入选择器语义区分文件输入与按钮查询，并同时识别 Bing 两种精确 provider input；两处 Bing 直接选择器契约断言更新为双选择器。未修改生产适配器、未放宽站点域名/输入唯一性/安全检查，也未删除失败用例。
- **Guard 身份闭环**：测试 Blob `188deb166b0e191fa71e512f2a9bd40dbbfe49fc` → `3a8ef1ab1ecb54071c6789e64345986cc734bd9e`；`tools/main_integration_guard.py` 三处精确授权/补充 pin 已同步。测试提交 `16560afdaef6ec3d80465891952943c3c4f79fb4`；Guard pin 提交 `19c9971dbd4c59c36159e42a0e5f254dbe8ae532`。
- **新 HEAD 已取得验证**：Push Run `51235821467` 和 PR Run `51235825241` 的 Workflow syntax audit 均实际 PASS；Guard pin 复核为新测试 Blob 命中3处、旧 Blob 命中0处。TEST-ONLY package Run `51235825123` 为 SKIPPED，不是包构建通过。
- **仍待执行**：上述修复尚未取得新 HEAD 的完整 CJS / Download / Main admission / Chromium / 七界面 / Windows Native Host 复测结果。旧 HEAD 下载 Job 的其余第4–12步 PASS 不可移作新 HEAD 证据；旧 HEAD 的 Bing 3项失败已作为测试夹具修复依据保留。真实 Bing/Yandex TR 网站上传、用户 Windows Chrome 桌面行为仍 NOT_RUN。
- **交付状态**：TEST_FIX_COMMITTED / GUARD_PIN_UPDATED / WORKFLOW_SYNTAX_PASS / FULL_REGRESSION_PENDING / HOST_NOT_RUN。保持 PR Draft；不打包、不合并、不发布。没有可调用的真实子 Agent spawn 能力，本轮为单 Agent 源码审查与修改。

---

## 2026-12-23｜PR102-BATCH-1-GALLERY-8-ACTION-ALIGNMENT-AND-DIAGNOSTIC-CODE-PRESERVATION-10

- **用户反馈**：左侧 8 个主操作应固定为 4 行 × 2 列并对齐；Bing 报告 `RETRY_CHECKPOINT_READBACK_MISMATCH`，Yandex TR 引擎筛选后显示 0 张但原任务有 50 张，要求筛选不阻断单引擎重新选择/重搜。
- **图库布局修改**：`gallery.html` 将 3 个搜索操作与 5 个图库核心操作纳入同一个 `source-primary-actions` 布局组；`gallery-sidebar-layout.css` 设为两列、四行、44px 等高，两个原子容器使用 `display:contents` 参与同一 Grid。验证记录维护区仍独立折叠，原按钮 ID 与事件绑定不变。
- **单引擎筛选隔离核对**：`gallery.js::retryEngine()` 以明确点击的 engine、原 taskId/createdAt 及原参考图/关键词提交重搜；`galleryRetryValue()` 使用原任务 `sourceImage/searchValue/engineSourceOverrides`，不读取 `state.visible` 或筛选后 0 张的可见列表。筛选 50 张全部排除只影响图库显示，不应成为单引擎重搜的输入前置条件。队列对已完成/失败项在 finally 中清除 known identity，允许该引擎在前一尝试终止后再次入队。
- **错误码诊断修复**：当前 Bug 链导出把未知的 checkpoint readback 错误归并到泛化 `RETRY_FAILED`。现将 `RETRY_CHECKPOINT_READBACK_MISMATCH` 加入精确分类，保留其根因标签；同时增加 CJS 断言。此次上传的 Bug 链文件实际不含该错误码（出现次数 0），Bing 链记录的是 `UPLOAD_TARGET_HOST_MISMATCH`，Yandex TR 同样记录该错误，随后均 `RETRY_ROLLED_BACK`。因此不得把 checkpoint mismatch 误认为已由这份日志定位或修复，也不得放宽 Bing/Yandex 地区域名围栏。
- **本次精确 Blob**：`gallery.html` `c15f8bd10e4e402fcc6428c7a51d4c50055cdc6c`；`gallery-sidebar-layout.css` `f4fc7c93c26edb87228041a5098d64138e264bba`；`diagnostic-bugchain.js` `b19a4bc083809ae7c64f17870740b58b56f41fec`；`adapters/upload-confirmation.js` `ec0193c8df624acf86caa340465517a09ae12d98`；`tests/v4-workspace-integration.cjs` `a0694f4801a75e9e3dd191ace22f21ba73316a76`；`tests/main-v4-retry-final-write-fence.cjs` `33a832ee3f88ffafdc000793911c4bd1c8285296`；`tools/main_integration_guard.py` `a7c8fece8452d4827e7368ee2734b9e5ce496743`。Guard pin 已更新，最终以新 HEAD 的 Guard 和 CJS 执行结果为准。
- **待验证**：本轮 UI/诊断回归已加入；Guard 与完整 CJS、Chromium DOM、Windows Native Host CI 仍需精确最终 HEAD 复测。真实 Bing/Yandex 网站上传、Chrome 用户桌面交互与布局视觉验收仍 NOT_RUN。PR #102 保持 OPEN / DRAFT，不合并、不发布。

---

## 2026-12-23｜PR102-BATCH-1-RETRY-CHECKPOINT-READBACK-AND-FILTER-INDEPENDENCE-09

- **用户现场反馈**：单引擎重搜队列出现 Bing RETRY_CHECKPOINT_READBACK_MISMATCH；Yandex 土耳其引擎筛选显示图库 0 张、原任务 50 张均被筛选排除。筛选结果不应成为重搜输入，也不应阻止用户重搜该引擎。
- **源码链路核验**：galleryRetryValue() 取原任务 sourceImage / searchValue，不读取 state.visible、state.images 或 activeEngineId；retryEngine() 将原任务 ID/代次及指定引擎提交后台。此路径本身不依赖引擎筛选后的可见结果，补充回归覆盖“筛选后 0 张、原任务仍有 50 张其他引擎结果”的 Yandex TR / Bing 情形。
- **检查点读回缺陷**：persistRetryCheckpoint() 对 Chrome Storage 读回的 stagedPayload 使用原始 JSON.stringify 比较。对象属性枚举顺序不是存储契约，属性顺序变化会造成内容等价但比较不等，进而误报 RETRY_CHECKPOINT_READBACK_MISMATCH。改为递归规范化对象键顺序，数组顺序和 serialized 原始字节内容仍严格比较；真实字段/内容变化继续失败关闭。
- **修改身份**：background.js Blob 5ee3e35143efa909de58855737f8b339404eae47 → 5e1167f301faf646be315ed0b9ed731206ff729f；tests/main-v4-retry-final-write-fence.cjs Blob e96c4f3f546b4bca640e7baa79bc2a518c1a1854 → 1022c1301c352a34fcc943938509283757f2250a；tests/main-v4-gallery-generation-joint.cjs Blob da6371acd49ff00b51a327c3a133e9ff6ab75104 → 48dfefb04d6ac34a599e2074aa4d48cee35cadb8。Guard pin 同步后方可视为完整源码身份闭环。
- **首轮 CI 发现并纠正测试自身语法错误**：下载专项 Run 51220386744 的 step 15 在执行 main-v4-gallery-generation-joint.cjs 时，于新加 compile() 测试夹具多写一个右括号（line 140）而退出；不是生产源码失败。已修正为正确的 compile() 调用并同步 Guard pin；当前修正后的新 HEAD 必须重新跑完整 CJS/下载/Guard，旧 run 只记为测试夹具首次失败，不得计为通过。
- **测试夹具语义校准**：根据正式引擎目录/能力矩阵，Yandex TR 与 Bing 原始目录项为 mode=url；重搜在原任务输入为 data URL 时再由 asGalleryUploadEngine 转为本地上传模式。筛选独立性用例已按这一真实入口状态构造（searchValue 与 sourceImage 一致、engine.mode=url），不再使用预转换后的 assist 夹具。
- **未混淆的其他失败**：同一 Bug 链还记录 Bing 与 Yandex TR 的 UPLOAD_TARGET_HOST_MISMATCH、Yandex KZ reverse 与 Pinterest 的 UPLOAD_HANDOFF_UNVERIFIED，以及 Google Lens 50 张已合并后 RESULT_CONTEXT_CHANGED。这些是独立故障；导出日志按隐私策略不含原始 URL，不能据此放宽地区/域名白名单或声称已修复真实站点上传。Google Lens 已合并的 50 张仍应保留。
- **本轮状态**：SOURCE_PATCHED / CJS_ADDED / FILTER_INDEPENDENCE_REGRESSION_ADDED / GUARD_PIN_PENDING / FINAL_HEAD_CI_PENDING；PR #102 保持 Draft，不合并、不发布。

---

## 2026-12-22｜PR102-BATCH-1-PINTEREST-CJS-ASSERTION-CORRECTION-08

- **当前 HEAD CJS 证据**：Run `51034785749` 在精确 HEAD `d96fcfa91861f3a3190d46fd7e8e37136d25eb54` 完整执行差分，391/392；原有失败分类为 0 new_failure_same_test、0 prior_failure_still_open、0 changed_test_failure、1 new_test_failure、0 missing_test。唯一失败为本轮新增 `main-v4-pinterest-exact-input-priority.cjs` 第 17 行断言。
- **精确根因**：生产 `pinterestDecision` 在 state 已锁存为 `camera` 后，对 `panel-open` 及随后残留的 red entry 按钮均返回 `{state:"camera",action:"wait"}`。这是“单次入口点击锁存，不允许重复入口”的既有契约；测试错误期待状态从 camera 变为 panel，属于测试预期错误，不是生产逻辑失败。
- **修正**：测试现明确断言 panel-open 不清除 camera click latch，red 入口残留也不能再次触发点击；input-ready 仍只提交一次，submitted/busy/login/unsupported 仍停止。未改变生产行为。
- **新测试 Blob**：`4b1f796d46302cb92cde9b6774c8285b87633c63`；Guard supplemental pin 已更新至该 Blob。后续新 HEAD 完整 CJS 与 Guard 必须重跑，不能把旧 HEAD 的 391/392 改记为 PASS。
- **平台与实站边界**：同一旧 HEAD 的 Windows Runner Native Host 编译、协议、Chrome for Testing 握手、安装/卸载所有权与回滚检查 SUCCESS；下载专项、七界面离线截图与 DOM 回归 SUCCESS。它们不是用户桌面验收。Google 登录态、Bing 多地区、Pinterest 多入口/多引擎及 Yandex KZ 真实网站上传仍 NOT_RUN。
- **当前状态**：TEST_ASSERTION_CORRECTED / GUARD_PIN_UPDATED / FINAL_HEAD_CI_PENDING / PACKAGE_BLOCKED；PR #102 仍 Draft，不合并、不发布。

---

## 2026-12-22｜PR102-BATCH-1-PINTEREST-STATE-MACHINE-FAULT-INJECTION-07

- **第三轮状态机穷举补强**：对 Pinterest 专用 `pinterestDecision` 增加真实生产函数的 Node CJS 状态迁移测试，覆盖 idle→camera/red 单次点击、按钮仍在时不得第二次点击、panel-open 后不得切换重放入口、input-ready 后只上传一次、submitted 后停止，以及 busy/login/unsupported fail-closed。
- **故障注入与安全不变量**：断言每个终态的 state/action 精确值；入口点击一旦锁存，即使页面继续显示相同按钮也只能 wait，不能重复触发。既有六地区 exact input、重复/隐藏控件、disabled/capture、busy、login、unsupported 路由测试保留。
- **精确 Blob**：`tests/main-v4-pinterest-exact-input-priority.cjs` `99e04d4fedde5e46148060b0f0b46852355b7535` → `c42b1bef4fba27f4b2eea140dd2b40907249243f`；Guard supplemental pin 同步。测试提交 `0269ee75ae7c5b439f28ed7257712ef0b37602aa`；Guard 提交 `0c0a987dc8403031e5850ae7543f82c813dd8135`。
- **待验证**：该新增 Node CJS 断言需当前最终 HEAD Runner 执行；它不替代 Pinterest 首页/Lens直达/多引擎真实站点验证，也不证明网站服务端接受上传。
- **本轮状态**：SOURCE_PATCHED / TEST_ADDED / GUARD_PINNED / RUN_PENDING；不将测试存在或静态阅读计为 PASS。

---

## 2026-12-22｜PR102-BATCH-1-GOOGLE-SELECTOR-FIXTURE-SECOND-PASS-06

- **第三轮测试夹具二分补正**：对 Google traditional-label fixture 的第一次修复再按生产选择器字符串复核。发现生产 `scanSpecific("google")` 使用 `SPECIFIC.google.button` 复合选择器（包含 `以圖片搜尋` 等），而夹具只对简化的 `button,[role='button']` 返回 camera，仍会漏掉真实生产查询。该遗漏由静态调用链对照直接发现；此前新 HEAD CJS 尚未完成，不能将其计为 CI 失败或通过。
- **修复**：夹具现在对真实 Google Lens 按钮选择器特征返回按钮集合；文件选择器仍只返回 file inputs，未知 selector 仍返回空集。保持生产选择器和域名规则不变。
- **精确 Blob**：`tests/main-v4-upload-evidence.cjs` `4da49922adc75ec3e6304c74b0714419fc4d9af2` → `81649c51094296cd8643f16a445c054a699482ac`；Guard 三处授权 Blob 引用已同步。修复提交 `8d532a3ab267c09d767fcb234cd2e0bff6f15b60`；Guard 提交 `939fd17722169a7822ef0b34b5fbbf666a19e211`。
- **执行纪律**：之前绑定 `f6f5807...` 的 CJS 运行不再作为最终依据；必须以本次最终 HEAD 重新运行完整 CJS differential。旧运行如完成，只作对照，不覆盖新 HEAD 结论。

---

## 2026-12-22｜PR102-BATCH-1-PACKAGE-EVIDENCE-DELIMITER-REPAIR-05

- **产品化交叉审查新增缺陷**：检查 admission-gated package workflow 时发现，Python heredoc 中 `GITHUB_OUTPUT`、ZIP SHA-256 sidecar 和 BUILD-REPORT 的换行字面量被双重转义（源代码为 `"\\\\n"`），实际会写出反斜杠+n，而非真实换行。尤其 `GITHUB_OUTPUT` 的 `source_commit` 输出可能无法被 Actions 正确解析，导致精确 HEAD checkout / 后续打包失败；报告文件格式也不规范。
- **生产修复**：三处统一改为单层 Python 换行转义 `"\\n"`；未改变 exact-head admission、CRC、runtime-only exclusions、manifest version、source identity 或 SHA-256 验证逻辑。
- **精确身份**：`.github/workflows/browser-test-package.yml` Blob `dc3d52a6e18232befa7cc0ce122accb9fddffe3e` → `16aa14b5cd5b7458bf4211bc7bbede1470f1936e`；Guard supplemental pin 已同步。修复提交 `b957a680d7186179776cff4b5e60f36426a25452`；Guard pin 提交 `e0125713d22e34835ff0cad80fa6034e968c333e`。
- **同时记录**：Google traditional-label CJS fixture selector-dispatch 根因已修复并同步 Guard；Download workflow 的两个原子下载测试已拆为明确的独立命令执行。
- **待验证**：package workflow 当前仍需新 HEAD 的完整 Main/Download/Workflow syntax success 后实际执行；本修复尚未取得新 HEAD 的 package artifact。不得将 YAML lint PASS 当成 ZIP 已生成。
- **交付边界**：仍只交付 TEST-ONLY ZIP 与对应构建报告/校验文件；不添加用户不需要的 BAT/NativeHost 安装启动卸载脚本。Windows 用户桌面和真实搜索站点验收继续单独标记。

---

## 2026-12-22｜PR102-BATCH-1-GOOGLE-FIXTURE-AND-CJS-REPAIR-04

- **当前源身份**：本轮上一检查点 `05fc59e0b1ace56016369ce91329432800920941`；PR #102 仍 OPEN / DRAFT。上一 HEAD Main CJS differential 报告为 BASELINE 192/227、CURRENT 391/392；唯一失败 `tests/main-v4-upload-evidence.cjs` 的 `traditional label`，不是生产 Google 规则失败。
- **精确根因**：该 CJS fixture 的 `root.querySelectorAll()` 对所有未识别选择器都返回 camera buttons。Google 专属 `input[type=file][name=encoded_image]` 精确探测因此错误拿到 button 作为 file input，先于传统中文标签按钮探测返回 unsafe。此前仅补齐 URL location 并未修复这个 selector-dispatch 错误。
- **测试夹具修复**：现在仅对 `button,[role='button']` 返回按钮；文件输入选择器只返回文件输入，并按 Google/Bing 精确身份过滤；未知 selector 返回空集。生产源码未放宽 host/selector 安全围栏。
- **精确 Blob**：`tests/main-v4-upload-evidence.cjs` `8778a1facea651fafcfdafaec930381bf5f20f32` → `4da49922adc75ec3e6304c74b0714419fc4d9af2`；Guard 的 AUTHORIZED after、test_blob、supplemental pin 三处均同步。测试修复提交 `42c3d92616a89e39d83f39597c3c8da8229dfc30`；Guard pin 提交 `a2088b573978ba233f123c616790d9252d22c59e`。
- **交叉审查修复**：另修复 Download evidence workflow 原子下载步骤的 YAML 命令折叠问题，确保 download-picker-attempt-fence CJS 作为独立命令运行；其 workflow Blob 与 Guard pin 已同步，详见上一条批次记录。
- **待复验**：上述测试 fixture 修复尚未由 Node 20 当前 HEAD CI 执行；完整 CJS、Guard、Chromium、七界面离线 DOM、Windows Native Host handshake 与 TEST-ONLY package 需以最终 HEAD 结果判定。
- **边界**：Google 登录态真实站点、Bing 多地区、Pinterest 多入口/多引擎真实上传、Yandex KZ 实站及用户 Windows 桌面仍 NOT_RUN；不得将本次夹具修复当成真实站点修复或验收通过。

---

## 2026-12-22｜PR102-BATCH-1-CROSS-MODULE-CI-WIRING-AND-RECHECK-03

- **当前源身份**：PR #102 / `fix/v4-host-feedback-20261207`；本轮开始 HEAD `05fc59e0b1ace56016369ce91329432800920941`。PR 保持 OPEN / DRAFT，未合并、未发布。
- **Guard 修复复核**：新 HEAD 的主准入 Guard 已通过；此前连续暴露的下载工作流 Blob 与活动台账 Blob pin 均已按实际 Tree Blob 精确同步，未删除或放宽 pin。
- **第二轮交叉审查新增 CI 接线缺陷**：`.github/workflows/download-evidence-consistency.yml` 的 “Atomic download ledger and original-byte verification” 原本使用单行 `run:`，下一条 `node tests/main-v4-download-picker-attempt-fence.cjs` 被 YAML 折叠为同一标量命令参数，未作为独立命令执行。现改为 block scalar，明确逐条执行 `main-v4-download-verification-atomic-joint.cjs` 与 `main-v4-download-picker-attempt-fence.cjs`；没有删除测试或降低断言。
- **精确修改身份**：workflow Blob `c5114a9a342ade17676b537a5a85f61498f9541e` → `8413b773d43f9045334f643cef6bded4516d3e2a`；Guard supplemental pin 已同步到该新 Blob。workflow 修复提交 `78b5b2bfc7959563d1d6c9d2a3cbc5e7ae7d0c0a`；Guard pin 修复提交 `86382ff10f1482bde6ed3dd8e98d40025ee1526c`。
- **本轮已取得的真实 CI 证据（前一 HEAD）**：主准入 Guard Step 7 PASS；detail-page/cross-engine provenance regression PASS；M144 single-trigger PASS；Windows Native Host 源契约、自包含 x64 构建、协议/完整性、安装与卸载安全及 Chrome for Testing Native Messaging handshake 已完成（handshake 当时仍运行中，需当前 HEAD 复测）；下载专项 Step 4–15 的下载代次、原图字节、SHA-256/质量、任务恢复、分页、调度器、Yandex KZ 双入口和视觉模型回归均 PASS；Chromium 与七界面离线 DOM 当时仍在运行。
- **待当前 HEAD 复验**：完整 CJS differential 仍运行中；下载 workflow 新增的独立 picker-attempt-fence 执行尚未获得新 HEAD 证据；Full V4 Guard、Chromium、七界面离线 DOM、Windows Native Host handshake、TEST-ONLY 包均需绑定最终 HEAD 验证。
- **真实验收边界**：Google 登录态、Bing 多地区真实上传、Pinterest 首页/Lens直达/多引擎联动、Yandex KZ 实站和用户 Windows Chrome 文件选择器均未被 CI 覆盖，继续标记 NOT_RUN / BLOCKED。
- **协作边界**：本环境未提供真实子 Agent spawn 能力；不将 CI jobs 冒充子代理。

---

## 2026-12-22｜PR102-BATCH-1-REGIONAL-PINTEREST-CONTROLLER-AND-CI-PIN-REPAIR-02

- **当前源身份**：PR #102 当前 HEAD `0439000852cda5b3bba064b3c13855c941fc68a3`，分支 `fix/v4-host-feedback-20261207`；PR 保持 OPEN / DRAFT，未合并、未发布。
- **问题 1 图集 8 个主入口**：当前 `gallery.html` 结构为 3 个搜索入口 + 5 个图库核心入口；图片完整性检查保留在“验证记录”折叠维护区，事件 ID 未删除。现有源码已符合 8 个主入口目标；最终关闭仍以当前 HEAD 的 Gallery 8-action joint regression 与 UI DOM 回归为准。
- **问题 4 Google 登录态差异**：当前已知未登录可用、登录失败；尚无同一浏览器/同一图片的登录态真实 DOM、上传回执及结果页证据。禁止把未登录夹具通过视为登录态通过；登录态生产修复暂不猜测，标记 REAL_SITE_NOT_RUN，待取得脱敏登录态证据验证精确文件输入、上传确认、提交及结果识别阶段。
- **问题 6 Pinterest Lens 根因与修复**：生产 `adapters/upload-runtime.js` 原先仅当 canonical engine ID 严格等于 `pinterest-lens` 才进入 Pinterest 单入口状态机；地区引擎 `pinterest-lens-us/uk/de/fr/jp` 因而绕过专用入口控制器。现使用受限地区 ID 正则覆盖基础及全部地区引擎，仍保持同一操作内最多一次入口点击、禁止重复交接。测试增加六个 Pinterest 引擎 ID 的 controller 调用断言及写入/事件闭环检查。此为已修改待 CI 复验，不代表真实站点已通过。
- **Google 标签测试夹具**：原 `tests/main-v4-upload-evidence.cjs` 只构造 `location.origin`，缺少 hostname/protocol/pathname，造成传统标签入口测试假失败；现改用完整 URL location 对象，保留 Google 域名围栏，不放宽生产规则。
- **CI/Guard 纠偏**：下载证据 workflow 删除对三个 archive refs 的 `git fetch`，只执行当前 HEAD Guard；Main admission workflow 已核对无对应历史分支 fetch。Guard supplemental/current-source Blob pins 已同步到当前 Pinterest runtime、视觉上传测试及上传证据测试。
- **最新验证状态**：当前 HEAD 的 workflow syntax、Main CJS、Download evidence、Windows Native Host 和 admission-gated TEST-ONLY package 已触发/排队；截至本记录时尚无当前 HEAD 最终结论。上一 HEAD 的 Main CJS 391/392，唯一失败为 Google traditional label fixture；上一 HEAD Download Guard 失败为产品下载上下文测试 Blob pin 不一致。两项均已分别修正/同步，必须等待新 HEAD 实测确认。
- **真实验收边界**：Google 登录态、Bing 登录/未登录、Pinterest 首页与 Lens 直达入口、Pinterest 单引擎与多引擎并发、锁/超时/恢复、真实结果识别及用户 Windows Chrome 均未由本轮 CI 证明；保持 NOT_RUN / BLOCKED，不得由离线模拟替代。
- **协作边界**：当前连接未提供真实子 Agent spawn 工具，本轮由单 Agent 多支线交替执行，不把并发 CI Job 冒充子 Agent。

---

## 2026-12-22｜PR102-BATCH-1-GALLERY-EIGHT-ACTIONS-AND-EXACT-UPLOAD-ENTRY-01

- **源码基线**：开始时 PR #102 HEAD 为 `b38991c6ca8004d0ae95b3f79a7bc1cc36e1888f`；本次统一修改连续提交在同一分支 `fix/v4-host-feedback-20261207`，未新建产品分支、未合并或发布。
- **BUG-01 图集入口收敛**：`gallery.html` 由 10 个显眼按钮调整为 8 个（3 个搜索入口 + 5 个图库核心入口）。移除重复的工具栏“链接找大图”入口；保留图片卡片级“找大图”本地操作；将“图片完整性检查”移动到“验证记录”折叠维护区，保留原 `verifySavedFileAction` 事件绑定。来源索引、像素证据维护、历史照片证据修复继续归入“验证记录”。没有删除原有核心图片核验/证据数据。
- **BUG-02 Bing 上传探测根因与修复**：旧路径先对全页面执行有界文件输入/Shadow DOM/iframe census；超过 2,500 节点会以不完整探测失败，即使主文档已经存在精确 `#sb_fileinput[type=file]`。新增 Bing/Google 站点专属稳定选择器优先探测；只接受唯一且通过 `safeFileInput` 的精确控件，重复、禁用、capture、非图片或已占用控件仍拒绝。未放宽通用扫描边界，也未把跨域 frame 当成可操作控件。
- **Yandex KZ Images 缺失入口链修复（进一步根因）**：`kzSurface()` 在 Images 路由找不到文件输入后立即返回 `not-found`，提前跳过了同一页面的语义相机按钮探测；但 `upload-runtime.js` 已有“唯一按钮点击一次→重扫输入→文件交接”的受控状态机，因此该入口状态此前不可达。现让 Images 路由在没有精确输入时继续检查唯一相机入口；重复按钮仍 ambiguous，首页 `yandex-kz` 仍保持 `KZ_NATIVE_PICKER_MANUAL_ONLY`，不会自动点击或代替 Windows 原生文件选择器。日志中的 `fileInputs=0` / `entryControls=0` 与该缺失路径相符；是否能在实时站点生成文件输入仍由最终页面/Windows实机验证。
- **跨模块身份冲突（交叉审查新增）**：进一步核对 `background.js::directUploadSelector()` 与 `adapters/upload-runtime.js::expected` 后发现，后台已向 Bing/Google/Pinterest 地区引擎传递精确选择器，但 runtime 原映射只允许基础引擎 ID（例如 `bing-visual`），未接受 `bing-visual-us/uk/de/fr/jp/ca/au/hk` 等地区 ID。现改为同一受限地区正则解析，仍要求传入 selector 与预期 selector 完全一致；新增覆盖 9 个 Bing、8 个 Google、6 个 Pinterest 入口及错误 selector 零写入反例。该接口不一致是本批次新增确证的跨模块缺陷。
- **BUG-03 Yandex KZ 上传探测根因与修复**：KZ Images 原路径先全量扫描再定位 `CbirCore-FileInput` / 旧版 `image-search__picker`，大 DOM 可在目标之前触发扫描上限。新增两个已观察精确控件身份的直接探测；重复控件仍 ambiguous，禁用/占用/不安全控件仍 fail-closed；首页人工原生文件选择器路径与 Images 自动上传路径保持分离，域名和路由围栏不变。
- **M144 workflow 契约同步**：原 `tests/m144-workflow-single-trigger.cjs` 仍强制要求 `unresolved-historical-replay` Job 存在，导致移除历史审查后当前 admission 失败；已更新契约测试为只要求当前 HEAD admission 与 Windows Native Host 两个 Job，并明确断言不存在历史 replay/branch corpus 门禁。
- **防止旧 PR admission 排队阻塞最新 HEAD**：Main admission 的 per-PR concurrency 改为 `cancel-in-progress: true`，新 HEAD 到来时取消旧 SHA 的排队/运行中准入，避免已删除的历史回放 Job 在旧事件中继续占用队列；当前 SHA 的完整门禁仍必须全部通过。
- **移除残留的 unresolved-historical-replay 独立 Job**：二次检查发现 Main workflow 仍有一个独立 Job 会 `git fetch --prune origin '+refs/heads/*'` 并对整个 unresolved 历史工作集做多 worker 回放；它不是当前 HEAD 产品回归，且会继续形成历史审查阻断。现已从 workflow 删除整个 Job；当前 HEAD Guard、CJS、Chromium、下载证据和 Windows Native Host 检查保留。单个已知 Alpha4 缺陷的隔离回归用例仍保留为当前测试。
- **按用户决策移除历史分支审查阻断**：Main admission workflow 不再 fetch/比对旧 archive refs、不再执行 `main_branch_audit.py` 的全分支枚举，也不再上传历史分支源码 corpus；`main_integration_guard.py HEAD` 改为仅核验当前 HEAD 的授权源码 Blob、补充回归测试 Blob、活动台账 append-only 与结构。Guard 的历史基线/归档辅助函数保留为历史记录和自测素材，但不再参与每轮阻断。Alpha4 精确缺陷回放作为独立回归用例保留，不再做分支/源码继承审计。
- **CI 显式接线**：将 `tests/main-v4-gallery-14-action-joint.cjs` 纳入 Main UI 准入 workflow；将 `tests/main-v4-visual-upload-recovery.cjs` 纳入 Download evidence workflow 的实际 Node 执行步骤和路径触发过滤，避免测试仅存在于 Guard pin/本地 harness 却未在目标 CI 执行。
- **测试夹具补强**：Bing 视觉入口测试改用真实观察到的 `sb_fileinput` 身份，并对 2,499/2,500/2,501/10,000 节点做边界二分与大 DOM 压测，另注入 disabled/occupied 控件；Yandex KZ 对同一节点边界做精确输入压测，并注入重复相机入口反例。修正测试 fake input 的 DOM 类型/连接/安全方法模拟，并将入口断言数更新为 77。
- **Chromium 交叉审查发现并修复旧准入断言**：PR 事件 HEAD `363fdc707c95af7a1fe7317f73d03eb1cb3a6eaa` 的 Download workflow 已实际跑过多数引擎/下载/原图回归；其中 Python DOM 20/20 PASS、Yandex KZ 双入口回归 PASS、Native Chromium 页面提取回归 PASS。七界面 UI Job 在 `tests/host-scope-icon-dom.py` 因旧断言仍要求 `.source-actions` 恰好 6 个按钮而失败；这与新的 5 核心 + 3 搜索 = 8 主入口布局冲突，不是产品运行时失败。已把该测试更新为精确断言 5 个核心、3 个搜索、总计 8 个；同时先打开“验证记录”折叠区，再点击移入其中的“图片完整性检查”，保留本地文件核验行为。旧事件 SHA 的 Guard 也因活动台账更新未同步而失败；当前分支已修正对应 Guard Blob pin，但需要新的 PR synchronize CI 才能验证最终 HEAD。
- **本地 V8 验证（非 Node/CI/实站）**：`main-v4-visual-upload-recovery.cjs` 六个注册测试在 V8 harness **6/6 PASS**；`yandex-kz-visual-entry.cjs` **12/12 PASS**；`main-v4-gallery-14-action-joint.cjs` **38/38 PASS**；七个修改 JS/CJS 文件语法解析 **7/7 PASS**。另行核对 HTML 主入口按钮计数为 8、完整性检查位于维护折叠区、卡片级“找大图”与原事件绑定仍存在。该 harness 不是原生 Node、真实 Chromium、真实网站或 Windows 宿主验收。
- **I01–I12 准入边界**：按用户已取消的约束，不再把 I01–I12 产品功能状态作为主回归 CI / TEST-ONLY 包的阻断前置；`tools/main-v4-admission-evidence.cjs` 继续报告 I01–I12 与校验源证据路径，但只有源码证据路径完整性阻断 CI。I01–I12 原始状态不被改写为 PASS，也不删除其独立记录。
- **精确修改 Blob**：`adapters/visual-entry.js` `73a2d11e5fdfd3d27fd0639af8a09eb7fc03aa77`；`adapters/upload-runtime.js` `c0e5d3adb4e19e2b1b927fce5a328ab4b9cd68a1`；`tests/main-v4-visual-upload-recovery.cjs` `a7a00eeda640f240d7f91bb766ac20b96876dfc0`；`tests/yandex-kz-visual-entry.cjs` `0e614ec70bc50a2f7be38ff9b0970ad2965fe077`；`gallery.html` `f31a79a623e447547fc7a594ec2d829225993f58`；`gallery.js` `53d895293001c74e583629e0b44a560e31ccd152`；`gallery-sidebar-layout.css` `1df6f5d6e8c7dc4c2f2f60a620eeccccd08a1ac2`；`tests/main-v4-gallery-14-action-joint.cjs` `be507d51fff62e7156038e7c46e9c7c4ce7a6bf0`；`tests/host-scope-icon-dom.py` `02b32b281b82943c5ed1f7a66410d2156d09343a`；`tools/main-v4-admission-evidence.cjs` `361370f5ccd946e4e947a86045d52eadfd76f860`；`.github/workflows/main-v4-initial-admission.yml` `58cf16c077c47b3039210cbc7bc2ce0d8933a710`；`.github/workflows/download-evidence-consistency.yml` `d96f62f7f154f0676c0237dedf3aa2cb0dcaf6b0`；`tests/m144-workflow-single-trigger.cjs` `69c6489a2cff68a4f0dee857e55d869132d3b521`；Guard `tools/main_integration_guard.py`（本批次各 Blob pin 已在 Guard 中同步核对，不在此处重复固定其自引用 Blob）。
- **待复验**：精确最终 HEAD 的 Main CJS/Guard/Chromium、Download evidence、七界面 DOM、Windows Native Host CI 尚待当前 SHA 的 Actions 完成；Bing 多地区与 Yandex KZ 真实网站上传、用户 Windows 原生选择器/用户 profile 安装升级回滚仍 NOT_RUN。CI 未完成前不得把本轮 V8 harness 结果提升为完整回归 PASS。
- **协作**：当前工具没有真实子 Agent spawn 能力；本轮单 Agent 多支线交替执行，不把 CI workflow 并发或独立工具调用冒充子 Agent。

---

## 2026-12-22｜PR102-HEAD-9CD588-CANONICAL-GENERATION-CROSS-MODULE-FINAL-CI-09

- **精确身份**：PR #102 source HEAD `9cd58880760641bdfc201b5dae61c3777456f63e`；主准入实际 merge-checkout `768828e37ac823f55d604b2683b615d202ab80fd`。Main Run `50963195976` / Job `157331654589`；Download Run `50963195973`；Workflow syntax Run `50963195983`。PR 仍 OPEN / DRAFT / 未合并。
- **全量 CJS 差分**：Artifact `17507074424`，`jingsou-original-regression.json` 绑定 merge-checkout `768828e3...`：BASELINE 192/227、CURRENT **392/392 PASS / 0 FAIL**；retained_pass=140、changed_test_pass=86、new_test_pass=165、recovered_same_test=1、new_failure_same_test=0、prior_failure_still_open=0、changed_test_failure=0、new_test_failure=0、missing_test=0。
- **Python DOM**：Artifact `17506698682` 的 `jingsou-original-python-dom.json` **20/20 PASS**。
- **Chromium / UI / 下载**：主准入 Job 的 R13 详情页、iframe/Shadow DOM/OG/JSON-LD、Native Chromium 上传身份、学习/试用/正式执行、四面板产品流、录制暂停/当前图库身份、popup worker、网页提取事务、书签搜索/历史持久化、历史事务删除、IndexedDB 下载核验等步骤全部完成且无失败。Download Run 的下载证据 Job、七界面离线 DOM Job、Windows Native Host Job **3/3 SUCCESS**；Full V4 source admission Guard PASS。七界面桌面/窄屏截图与身份校验成功，但视觉人工验收仍为 `NOT_RUN`。
- **Windows Native Host CI**：Main Windows Job 与 Download Windows Job 均 SUCCESS；包含 self-contained x64 构建、协议/完整性测试、安装/卸载安全和 Chrome for Testing Native Messaging handshake。该证据不是用户 Windows 桌面文件选择器、真实用户 profile 升级/回滚或真实搜索引擎站点验收。
- **历史源码审查**：Artifact `17507966168`：154 tip snapshots、3378 个唯一文本源码变体、3062 个导出 Blob、0 遗漏（72,443,785 bytes）。Branch Audit：recorded_refs=154、current_refs=163、recorded_pairs=225、matched_pairs=44、unmatched_pairs=181；`REVIEWED_CURRENT=0`、`STALE=141`、`NEEDS_REVIEW=1196`、remaining_source_review=1337。相较 90de 候选的 14 条 REVIEWED_CURRENT，本轮 merge candidate/tree 变化使其失效为 STALE；不能把旧候选语义审查迁移到新候选。
- **最终准入阻断**：Main Step 35 `Require semantic inheritance and real host evidence before merge admission` 因 I01–I12 全部 `STATUS_NOT_PASS` 而 BLOCKED；活动状态未提升。当前源码/测试/Guard/CI 结果通过，不等于历史功能继承、真实站点、独立审查或用户宿主 PASS。
- **交付纪律**：未打包、未合并、未发布。PR 继续 OPEN / DRAFT；不将 392/392、20/20、离线 UI 或 CI Windows 当作最终产品验收。

---

## 2026-12-22｜PR102-HEAD-90DE79-AUDIT-STALE-DEPENDENCY-CJS-CHROMIUM-WINDOWS-RECHECK-08

- **精确 PR HEAD**：`90de79e256eb2a9eba3d89280390e92f7816648d`；PR #102 仍 OPEN / DRAFT / 未合并。主准入 Run `50960872562`，主 Job `157324752707`；测试 merge-checkout `ac64f701bf7db88c43b01d31ded522aee08a4724`。下载专项 Run `50960872547`；Workflow syntax Run `50960872592`。
- **本轮审计修复**：`tools/main_branch_audit.py` 将依赖 Blob 锚点不一致的历史证据归类为 STALE，而非结构非法；自测增加 stale-dependency 反例，保留真正非法记录拒绝。Guard 精确 Blob pin 与审计源码匹配。
- **全量 CJS 差分**：`jingsou-original-regression.json`：BASELINE 192/227、CURRENT **392/392 PASS / 0 FAIL**；`retained_pass=140`、`new_failure_same_test=0`、`prior_failure_still_open=0`、`changed_test_failure=0`、`new_test_failure=0`。报告绑定 merge-checkout `ac64f701...`，不是 PR source HEAD；不混用两个身份。
- **Python / Chromium 主准入**：原始 Python DOM **20/20 PASS**。主 Job 的详情页/跨引擎来源、M144 workflow 单触发、历史 Alpha4 回放、Yandex TR 97 synthetic receipt validator、M149 对抗回归、Native Chromium 上传身份、17 项原 Python DOM、B05/B06、双设置页统一引擎管理器、学习/试用/正式执行 Chromium、四面板资源流、录制暂停与图库身份、popup worker、网页提取事务、书签历史持久化、历史事务删除、IndexedDB 下载核验及陈旧快照围栏等开发步骤均成功。七界面截图/文件身份检查成功，但 JSON 的人工视觉验收仍为 `NOT_RUN`，不计视觉 PASS。
- **下载专项**：Run `50960872547` 的七界面离线 DOM、下载证据一致性、Windows Native Host 三个 Job 全部 SUCCESS。
- **Windows Native Host CI**：主准入 Windows Job SUCCESS；Native Host 源契约、self-contained x64 构建、协议/完整性围栏、安装和卸载安全、Chrome for Testing Native Messaging 握手均通过。下载专项 Windows Job 亦 SUCCESS。该证据仍是 CI runner / Chrome for Testing，不是用户 Windows 桌面、文件选择器、用户配置升级回退或真实外站实机验收。
- **历史源审查**：artifact `17506247656` 的完整只读 corpus：154 个 tip snapshots、3378 个唯一文本源码变体、3062 个导出 Blob、0 个遗漏（72,434,657 bytes）。Branch audit：recorded_refs=154、current_refs=163、recorded_pairs=225、matched_pairs=56、unmatched_pairs=169；`REVIEWED_CURRENT=14`、`STALE=127`、`NEEDS_REVIEW=1196`、remaining_source_review=1323；1 个 invalid anchor record。该图谱/Blob 导出只证明历史源留存和比较，不证明语义继承、行为等价、独立审查或允许删除。
- **唯一最终阻断**：主 Job Step 35 `Require semantic inheritance and real host evidence before merge admission` 因 I01–I12 全部 `STATUS_NOT_PASS` 而 BLOCKED；I01–I12 原状态保持不变。CJS、DOM、离线 Chromium、CI Windows Native Host 和 source corpus 均不得替代逐项功能继承、真实站点/用户宿主及独立审查。
- **协作与交付**：未调用真实子代理；当前环境无 Agent spawn 能力，CI 并行 Job 不冒充子代理。未打包、未合并、未发布。继续以 I01–I12 与现有动态 BUG 台账为唯一验收队列，先做可由当前源码和证据闭环的功能支线，外站/用户 Windows 阻断隔离保留。

---

## 2026-12-22｜PR102-HEAD-784F5AB-CJS-DOM-DOWNLOAD-NATIVE-HOST-RECHECK-07

- **精确 PR HEAD**：`784f5abd468c9ce0f0da3cb4d579ef6833388772`；PR merge-checkout `ee06a5453fc5d16091b5b9ecf8470fbaa17a090d`；Main Run `50933715656`（job `157232423867`）；Download Run `50933715570`；Workflow syntax Run `50933715892`。PR 仍 OPEN / DRAFT / 未合并。
- **完整 CJS 差分**：Main job 输出 BASELINE 192/227、CURRENT 392/392；retained_pass=140、new_failure_same_test=0。CJS 回归门槛通过。
- **DOM / 浏览器回归**：R13 详情页、iframe、Shadow DOM、OG/JSON-LD 25/25 PASS；普通页面采集、分页、图库身份、书签历史、任务暂停/恢复等离线 Chromium 与 DOM 检查在 Main job 成功；下载验证四字段 `taskId/taskCreatedAt/resultId/sourceEngine` 篡改均返回 `VERIFICATION_IDENTITY_MISMATCH`，原回执不被覆盖；下载专项与七界面离线 DOM 专项均 SUCCESS。七界面桌面/窄屏截图仅通过文件/身份检查，元数据仍为 `visualAcceptance=NOT_RUN`，不代表人工视觉验收或用户宿主验收。
- **Windows Native Host CI**：Main Windows job SUCCESS；源契约 107 assertions、framed protocol 30 assertions、安装安全 32 assertions、卸载安全 25 assertions；真实 Chrome for Testing Native Messaging handshake 成功，回执 `NATIVE_SESSION_STARTED → NATIVE_CHUNK_ACCEPTED → NATIVE_IMAGE_VERIFIED → NATIVE_SESSION_ACKNOWLEDGED`，68 bytes，SHA-256 `d56519cbd3a1f830e3174bf4a0b5ce369f3ef5c389cd3e09b4b367ac5e3dd243`。该 CI 明确仍不覆盖 Windows UIA / 用户桌面文件选择器。
- **历史源图谱**：本 Run 输出 recorded_refs=154、current_refs=163、recorded_pairs=224、REVIEWED_CURRENT=14、STALE=127、NEEDS_REVIEW=1196、remaining_source_review=1323；唯一文本源码变体 3377、导出 Blob 3061、omitted_source_blobs=0。以上仅为源码差异留存/比较状态，不证明行为等价、独立语义审查或允许删除。
- **最终功能准入**：Step 35 仍因 I01–I12 全部 `STATUS_NOT_PASS` 而 BLOCKED；I01–I12 状态不变。CJS、离线 DOM、下载专项、CI Chrome Native Host 均不得替代真实站点、用户 Windows 宿主、独立审查及逐项功能继承证据。
- **协作边界**：本轮未调用真实子代理；CI 并行 Job 不冒充子代理。没有发现可据此直接修改生产源码的新失败，未为追求绿灯放宽准入。

---

## 2026-12-21｜PR102-HEAD-08FDA53-FOUR-FIELD-CHROMIUM-IDENTITY-AND-SOURCE-REVIEW-06

- **精确 PR HEAD**：`08fda53f9a9f45c194286100949edfbf34022ea6`；Main Run `50856646101`；Download Run `50856646246`。
- **完整 CJS**：Main job `156967735057` 差分报告 `BASELINE 192/227, CURRENT 392/392`；`retained_pass=140`、`new_failure_same_test=0`、`prior_failure_still_open=0`、`changed_test_failure=0`、`new_test_failure=0`。
- **下载四字段 Chromium 实测**：同一 Main job 的真实 Chromium IndexedDB 下载核验读回 `downloadId=101` 且类型为 number；随后对 `taskId`、`taskCreatedAt`、`resultId`、`sourceEngine` 各构造一个带有效重算回执的篡改输入。四项均精确返回 `VERIFICATION_IDENTITY_MISMATCH`，`checkCount=1`，原 `verificationReceipt` 未被覆盖。输出：`DOWNLOAD_VERIFICATION_IDENTITY_FENCE={"checkCount":1,"ok":true,...}`；异步解码期间选择锁定、清除/未完成记录拒绝及精确账本绑定均 PASS。
- **测试夹具修复过程**：第一次新测试提交把旧 receipt 原样带入篡改字段，生产 `clean()` 正确先拒绝为 `INVALID_VERIFICATION_RECEIPT`，未到身份比较；这不是身份比较失败。夹具现先按篡改后的 check 重新生成合法 receipt，再调用真实 `putCheck()`，使四字段身份比较真正执行；新 HEAD 实测全部通过。生产身份门禁未放宽。
- **DOM / 下载专项**：Main R13 25/25 PASS；七界面专项 job 22/22 SUCCESS；下载证据专项 job 24/24 SUCCESS；其 Windows job 15/15 SUCCESS。
- **Windows Native Host**：Main Windows job `156967734526` SUCCESS；真实 Chrome for Testing 执行 begin/chunk/finalize/ack，68 bytes，SHA-256 `d56519cbd3a1f830e3174bf4a0b5ce369f3ef5c389cd3e09b4b367ac5e3dd243`；30 项 framed protocol、25 项卸载安全及精确安装/卸载/注册清理通过。
- **历史源码审查增量**：I08 当前精确源差分账本新增 download-ledger.js 5、quality-manager.js 8、quality-core.js 6、gallery-quality.js 19 组历史 Blob 对照；本 Run 的 Branch Audit 输出 `recorded_pairs=169`、`REVIEWED_CURRENT=15`、`STALE=106`、`NEEDS_REVIEW=1216`、`remaining_source_review=1322`。完整 corpus 3376 个唯一文本源码变体、3060 个 Blob、0 遗漏；图谱仍不证明行为等价或授权删除。
- **主准入仍阻断**：所有自动化开发/DOM/下载/Windows 子 Job 成功；最终 Step 35 仅因 I01–I12 均非 PASS 而 BLOCKED。不能把 392/392、四字段 Chromium、真实 Chrome Native Host 或源差分自审转换为 I01–I12 PASS。PR 仍 OPEN / DRAFT / 未合并。
- **协作边界**：本轮单 Agent；没有真实子代理 spawn 能力，不将并行 CI job 冒充子代理。

---

## 2026-12-21｜PR102-HEAD-29E60E5-DOWNLOAD-IDENTITY-WINDOWS-CHROME-AND-SEMANTIC-GATE-05

- **精确 PR HEAD**：`29e60e5d8c2d4f51260040be8fe1212483397141`；Main Run `50781318463`；Download Run `50781318493`。
- **下载身份核验**：Main job `156709274743` 的 Chromium 下载验证输出 `DOWNLOAD_VERIFICATION_CHECK_READBACK=[{"downloadId":101,"type":"number"}]`，并明确 PASS：异步解码期间锁定所选 ID、清除/未完成尝试拒绝、精确账本证据绑定。下载专项 job `156708532509` SUCCESS。当前四字段绑定（taskId/taskCreatedAt/resultId/sourceEngine）仍保持 fail-closed；缺失可选 legacy 字段兼容，不接受已存在的非法类型或篡改身份。
- **完整 CJS**：Main job 原始差分报告记录 BASELINE 192/227、CURRENT 392/392，retained_pass 140，new_failure_same_test 0、prior_failure_still_open 0、changed_test_failure 0、new_test_failure 0；CJS 门槛通过。
- **Chromium / DOM**：R13 25/25 PASS；七界面离线 DOM 截图及元数据校验成功；下载专项七界面 job SUCCESS。截图仍标记 `visualAcceptance=NOT_RUN`，不等于人工视觉验收或真实站点验收。
- **Windows Native Host**：Main Windows job `156709274414` SUCCESS。真实 Chrome for Testing 回执为 `NATIVE_SESSION_STARTED → NATIVE_CHUNK_ACCEPTED → NATIVE_IMAGE_VERIFIED → NATIVE_SESSION_ACKNOWLEDGED`，68 bytes，SHA-256 `d56519cbd3a1f830e3174bf4a0b5ce369f3ef5c389cd3e09b4b367ac5e3dd243`；安装、注册、精确卸载及注册清理 PASS。Download workflow 的 Windows job `156708922704` 亦 SUCCESS。
- **主准入仍阻断**：Main job 最后仅在 I01–I12 功能继承准入失败；当前 12 组状态均非 PASS，不能因 CJS/DOM/下载/Windows 自动化成功而提升。历史来源审查 artifact `17429361618` 记录 154 个已记录 refs、163 个当前 refs、3376 个唯一文本源码变体、3060 个已导出 Blob（0 遗漏）；语义源码复核仍有 1337 项待处理（REVIEWED_CURRENT=0、STALE=120、NEEDS_REVIEW=1217）。该图谱/Blob 结果只证明留存与差分，不证明语义审查、功能继承或允许删除。
- **准入边界**：本记录只归档本 SHA 已实测的自动化证据，不改变 I01–I12 状态，不把离线 UI 截图当人工视觉验收，不把 Chrome for Testing CI 当用户桌面 Chrome 安装验收，不把源文件哈希/差分当独立语义审查。
- **协作**：当前运行环境无真实子代理 spawn 能力；本轮单 Agent 调用 GitHub CI 与源码证据，不冒充并行子代理。

---

## 2026-12-21｜I06-ENGINE-COUNT-PARITY-105-01：正式引擎目录与四份矩阵计数/ID 对齐

- **发现**：运行时 `engine-registry.js` 明确 `formal=105`，`engines.js` 的正式目录 105 个唯一 ID；但 I06 描述和 M148D-104 审计文档仍以 104 为当前计数，容易将历史文件标识误当成当前正式目录数量。
- **实证对照**：`docs/EF-G-104-engine-rule-matrix.csv`、`docs/EF-G-105-engine-rule-matrix.csv`、`docs/M148D-104-ENGINE-EXECUTION-MATRIX.csv`、`docs/M148D-105-ENGINE-EXECUTION-MATRIX.csv` 四份矩阵均为 105 数据行，ID 集合与运行时正式目录一致；宿主验收 CSV 为 105 个 engine + 22 个 bug，共 127 条数据行。
- **修复**：将 I06 当前功能标签与审计文档当前计数校正为 105；保留文件名中的历史“104”标识及历史 dated notes；扩展 `tests/v4-builtin-management-dom.py`，对运行时目录、四份矩阵和 105+22 宿主验收 CSV 做精确集合断言。同步 Guard test/gate pins。
- **准入边界**：此项只解决目录/矩阵静态身份一致性，不改变 I06 的 OPEN 状态；105 个引擎逐站 Windows Chrome 上传、站点接收、解析、分页、恢复与图库归属仍须各自真实回执，不能用矩阵数量或 DOM 模拟替代。
- **状态**：源码测试、I06 JSON 和审计文档已提交；等待新 HEAD 的全量 Python DOM、CJS、Guard 和主准入复测。

---

## 2026-12-21｜MAIN-ADMISSION-UBUNTU-26-APT-403-01：主准入 Chromium 环境失败修复

- **失败证据**：PR HEAD `8e6e825ad13a221c98843f02f59db84182a11017`，Main Run `50770041416` 的全量 CJS 差分 artifact `17424622141` 明确 **392/392 PASS、0 FAIL**；但主准入在 `Prepare browser for offline integration checks` 失败，随后 Chromium 步骤按依赖关系 SKIPPED。
- **精确环境根因**：`ubuntu-latest` 已落到 Ubuntu 26.04 / resolute；Playwright `install --with-deps` 执行 apt 时 Microsoft 生产源 `packages.microsoft.com/ubuntu/26.04/prod` 返回 HTTP 403，导致浏览器依赖安装退出码 100。此失败不是生产源码、Guard 或 CJS 回归失败。
- **修复**：将 `.github/workflows/main-v4-initial-admission.yml` 中主准入和历史回放两个 Ubuntu Job 都固定到 `ubuntu-24.04`，与已通过的下载专项 Chromium runner 保持一致；不跳过浏览器安装、不使用旧缓存绕过依赖，也不降低 DOM 测试门槛。
- **Guard**：工作流精确 Blob pin 已同步；本台账 Blob 将在下一提交同步。
- **状态**：等待新 HEAD 完整主准入、浏览器 DOM、Guard 和历史回放重跑。当前旧 HEAD 的 CJS 392/392 可作为该 SHA 证据，不迁移到新 SHA。
- **协作**：没有真实子代理 spawn 能力；本轮为单 Agent 定位与修复。

---

## 2026-12-21｜PR102-HEAD-3887-R13-CJS-UI-WINDOWS-RECHECK-04：R13 与完整 UI/下载回归闭环

- **精确 PR HEAD**：`3887e85f3f2fc75faf6fde2beaa82513f28cbe46`；Main merge-checkout `3e40933b57ac7704530cd30946aa240d11a4ce19`。
- **全量 CJS**：Main Run `50768827492` artifact `17423727905` 中原始差分报告为 **392/392 PASS、0 FAIL**。
- **Python DOM**：同一主准入 artifact 的既有 M144 Python/DOM allowlist 为 **20/20 PASS**；范围不含真实网站或 Windows 用户桌面验收。
- **七界面离线 DOM**：Download Run `50768827615` 的七界面 Job 22/22 steps SUCCESS；产物 `17424275847` 保留 7 页桌面/窄屏共 14 张 PNG 与逐页 JSON。截图仅证明捕获和身份校验成功，`visualAcceptance=NOT_RUN`，未标人工视觉 PASS。
- **R13**：同 Run 的 `tests/v4-r13-extraction-dom.py` **25/25 PASS**；同源 iframe child readyState 等待修复通过，Shadow DOM、iframe 图片/CSS、OG/JSON-LD 低置信候选和跨源 iframe 拒绝均有实际 Chromium 断言。
- **下载专项**：Run `50768827615` 下载证据 Job 24/24 SUCCESS；原子核验、下载身份、磁盘证据链通过。
- **Windows**：Main Run `50768827492` 的 Windows Job 29/29 SUCCESS；真实 Chrome for Testing Native Messaging begin/chunk/finalize/ack、SHA-256/68 bytes、安装/卸载、协议与回滚断言通过。
- **主准入阻断**：主 Job 仅在最后的 semantic inheritance / real host admission 步骤失败；I01–I12 仍全部 `STATUS_NOT_PASS`。历史分支审计 artifact 报告 source review remaining **1337**（REVIEWED_CURRENT=0、STALE=120、NEEDS_REVIEW=1217），不能将 CJS/DOM 通过替代历史源码语义复核、独立审查、许可与归档准入。
- **后续**：继续在新 HEAD `79292893f5cd98a3b06aeffac1274f65e9cd2c0c` 验证本轮下载身份类型 fail-closed 补强，并持续处理适用源码差异；不把旧 SHA 结果迁移到新提交。

---

## 2026-12-21｜DOWNLOAD-IDENTITY-MALFORMED-TYPE-FAIL-CLOSED-04：四字段身份类型不合法时不得折叠为 legacy 缺失

- **复核范围**：沿 `download-ledger.putCheck()` 的四字段绑定（`taskId`、`taskCreatedAt`、`resultId`、`sourceEngine`）重新检查兼容归一化与篡改拒绝边界。
- **发现**：文本字段比较把非字符串值也折叠为 `""`，理论上会使损坏的持久化基线与缺字段 legacy 身份落到同一规范值；代次字段也应明确排除 boolean、0、浮点和其他非法类型，而非让两侧同值通过。
- **生产修复**：缺失/空值的可选文本字段仍按 legacy 规则兼容；有效字符串继续走相同 redact 规范化；任何已存在的非字符串文本身份返回独立无效哨兵，必然与另一侧不匹配。代次仅接受正安全整数或其规范十进制字符串，显式 0、boolean、浮点、非规范/越界字符串均 fail-closed。没有放宽非空 task/result/engine 或代次绑定。
- **反例**：新增非字符串 `taskId/resultId/sourceEngine` 与 boolean/zero `taskCreatedAt` 基线必须拒绝且不得写入核验记录；保留缺字段 legacy 成功核验、数字字符串与数字同代次兼容，以及四字段逐一篡改拒绝。
- **状态**：生产 `download-ledger.js`、原子联测和 Guard pins 已提交；等待当前新 HEAD 原生 Node、Chromium 下载核验、Full V4 Guard 与主准入复测。
- **协作**：单 Agent 集中执行；没有真实子代理 spawn 能力，不虚报并行 Agent。

---

## 2026-12-21｜PR102-HEAD-BBE87-REAL-CHROME-CJS-R13-RECHECK-03：真实 Chrome 握手通过、R13 夹具竞态修复

- **精确 PR HEAD**：`bbe87b5587bac64f0a082928f70f07097558d48d`；对应主准入 merge-checkout `20d979bed2f087990ca10cf21fd3f3643f7ba302`。
- **全量 CJS**：Main Run `50767507038` 的原始差分 artifact `17424185498` 中 `jingsou-original-regression.json` 明确为 **392/392 PASS、0 FAIL**；不把这个结果迁移到后续 HEAD，后续提交仍需重新跑。
- **Windows 真实 Chrome**：同一 Run 的 Windows Job `156663055359` conclusion SUCCESS；Chrome for Testing `159.0.8154.112` 实际返回 `NATIVE_SESSION_STARTED → NATIVE_CHUNK_ACCEPTED → NATIVE_IMAGE_VERIFIED → NATIVE_SESSION_ACKNOWLEDGED`，验证 68 bytes、SHA-256 `d56519cbd3a1f830e3174bf4a0b5ce369f3ef5c389cd3e09b4b367ac5e3dd243`；安装后精确卸载及注册项清理 PASS。协议、安装安全、卸载安全与历史回放 Job 也均 SUCCESS。
- **下载专项**：Run `50767506969` 的下载证据一致性 Job `156662554378` 24/24 PASS；同 Run 的七界面 DOM Job 在 R13 iframe fixture 第 20 项失败，非下载身份链失败。
- **R13 根因与修复**：失败发生在 child iframe URL/图片节点已存在、但 document 尚未达到 complete 时，测试过早断言 readyState；已将等待条件扩展为同时等待图片、精确 URL 与 `readyState==='complete'`，并在断言失败时输出实际 frame probe。修改提交为本批后续 HEAD，等待新 Runner 复测。
- **主准入边界**：同一 Main Run 的最后一项功能继承准入明确 I01–I12 全部 `STATUS_NOT_PASS`，故主 Job 仍 FAIL / BLOCKED；没有伪造功能继承、独立审查、许可或用户桌面实机通过。
- **下一动作**：在新 HEAD `b7cd6488c49a87c9e0938eecf088e242e46f3ed6` 复跑完整 CJS、R13/七界面、下载专项、Guard 和 Windows Chrome；并继续按 I01–I12 原有证据要求处理未完成的源码继承/人工审查，不以生成哈希文件代替真实审查。
- **协作边界**：当前没有真实子代理 spawn 能力；本轮为单 Agent 集中修改与 SELF_REVIEW。

---

## 2026-12-21｜R13-IFRAME-READINESS-RACE-02：同源 iframe 文档 readyState 竞态修复

- **失败证据**：PR HEAD `bbe87b5587bac64f0a082928f70f07097558d48d`，下载证据 Run `50767506969` / UI job `156662554924` 的 R13 DOM 在第 19 项确认顶层与 iframe origin 一致后，第 20 项检查失败；失败断言要求 child document `readyState=complete`，但等待条件此前只要求 child img 和 URL 存在，存在文档已提交但尚未完成的竞态。
- **分类**：Chromium 测试夹具时序缺陷；此前的 iframe/shadow/OG/JSON-LD 采集断言已通过到第 19 项，不能将此误判为生产跨源隔离错误。
- **修复**：Playwright wait predicate 现在同时等待真实 child document、目标 URL、图片节点和 `readyState==='complete'`；失败断言附带实际 frame probe，便于下次定位。未改变生产采集策略、跨源拒绝条件或等待时长上限。
- **状态**：修复与 Guard 三处精确 Blob pin 已提交；需在新 HEAD 重跑 R13、七界面 DOM、下载专项和 Full V4 Guard。当前不记 PASS。
- **Windows 同 HEAD 进展**：Run `50767507038` 的真实 Chrome for Testing Native Messaging 握手步骤、安装/卸载安全步骤均显示 SUCCESS；待该 job 及主准入整体结束后归档最终结果。
- **协作**：本环境没有真实子代理 spawn 能力，本轮为单 Agent 串行集成与 SELF_REVIEW。

---

## 2026-12-21｜WINDOWS-CHROME-NATIVE-HOST-REAL-CHROME-01：真实 Chrome 首次执行失败定位与执行上下文修正

- **失败证据**：PR #102 HEAD `4daa45576517d79eccf1e6e03e27b31aa3d21c40`，主准入 Run `50749923784` 的 `kz-native-host-windows` 在 Chrome for Testing `159.0.8154.112` 上已完成 Native Host 构建、安装、注册和卸载路径；真实 Chrome 启动后，扩展测试页显示 `ERR_BLOCKED_BY_CLIENT`，`chrome.runtime.connectNative` 不可用，失败点在扩展页面执行上下文，不是 Native Host 协议或注册表回读。
- **根因边界**：旧夹具依赖从命令行加载的扩展页面 `test.html`，但 Chrome for Testing Runner 将该页面阻断；不能据此宣称协议成功，也不能把它归类为 Host 传输失败。
- **修复**：将真实握手测试迁移到 Manifest V3 background service worker，声明 `background.service_worker`，由扩展安装事件/worker 启动触发 begin → chunk → finalize → ack；保留实际 Chrome Native Messaging 连接、逐条回复码、SHA-256/字节长度核对，以及安装后卸载与注册项清理断言。测试不再依赖被阻断的扩展 HTML 页面。
- **Guard**：下一提交同步测试 Blob 和本台账 Blob；不放宽 Windows 主准入门禁。
- **状态**：修复已提交，等待同一新 HEAD 的真实 Chrome Runner 复测；尚未计 PASS。Windows 用户桌面环境安装/卸载/回滚仍需独立验收。
- **子代理**：本环境未提供真实子代理执行能力，本项未将并行审查冒充子代理成果。

---

## 2026-12-21｜PR102-HEAD-25FBE04-CHROME137-LOAD-EXTENSION-ROOT-CAUSE-30：改用官方 Chrome for Testing 执行真实 Native Messaging

- **根因证据**：Run `50749108531` 的 CDP `Runtime.evaluate` 读回扩展页实际为 `chrome-error://chromewebdata/`，正文 `onochgdfckecfknpfodgdobjhipccmfl is blocked / ERR_BLOCKED_BY_CLIENT`，`chrome.runtime` API 不存在。Chrome 进程及 target 存在，但扩展未被安装。官方 Chrome 文档与 Chromium Extensions 公告确认：Chrome 137 起 branded Chrome 移除 `--load-extension`，Chrome 142 起旧 `--disable-features=DisableLoadExtensionCommandLineSwitch` workaround 不再有效；Chrome for Testing / 非 branded Chromium 保留该测试开关。
- **整改**：Windows workflow 通过已签名固定提交 `browser-actions/setup-chrome@48ad923757ca74d66703209fe939badbdf80f2f4` 安装 Google 官方 Chrome for Testing stable，并将精确 `chrome-path` / `chrome-version` 传入 handshake 脚本。脚本在 CI 明确优先使用该 binary，缺失则 fail-closed；记录实际 browser kind/version/path。移除已失效的 Chrome 142 前 workaround flag，保留真实扩展页 target、script-loaded beacon、DevTools 页面诊断和完整 native begin/chunk/finalize/ack 回执。
- **验收边界**：这是 Google 官方 Chrome for Testing 浏览器上的真实 Windows Native Messaging 集成，不是模拟协议；它验证宿主注册、扩展 runtime、Native Messaging 和字节/哈希链。官方品牌 Chrome stable 的 GUI「Load unpacked」用户配置安装流程仍需独立人工/实机验收，不冒充已完成。
- **状态**：待新 HEAD Windows Runner 证明扩展实际加载与 native callback；host build、30 项协议、32 项安装安全、25 项卸载安全此前已通过，但不能继承为本轮 Chrome handshake PASS。

## 2026-12-21｜PR102-HEAD-A6B104-CDP-ARGUMENT-FIX-29：修正 DevTools target 数组到 Uri 的参数绑定

- **上一轮实际结果**：Run `50748515782` 的 Native Host 编译、自检、30 项协议、32 项安装安全、25 项卸载安全通过；DevTools target 明确包含 `chrome-extension://<id>/test.html`，但 ready beacon 缺失。新增 CDP 诊断函数本轮第一次执行时，在连接 WebSocket 前将 PowerShell `System.Object[]` 直接转换为 `Uri`，导致诊断本身失败；这不是产品或 Chrome 页面状态结论。
- **修复**：诊断函数显式接受对象参数、先选取单个 target、提取单个 `webSocketDebuggerUrl` 并验证非空，再建立 CDP WebSocket。页面只读表达式保持不变，下一轮将实际输出 document readyState/title/body、script 状态及 runtime API。
- **验收证据**：同一 Run `50748008319` 的 CJS 392/392、17 项 Python DOM、八阶段学习集成、四面板产品流、录制暂停/图库身份、popup worker、网页采集事务、书签/历史/下载 IndexedDB 和七份离线截图全部通过；最终 admission 仅因 I01–I12 均非 PASS 而 BLOCKED，未放行。
- **状态**：Chrome 页面执行及 Native Messaging handshake 仍 OPEN；新 CDP 诊断待新 Windows Runner。

## 2026-12-21｜PR102-HEAD-793A40-WINDOWS-CDP-DIAGNOSTIC-28：读取未执行的 Chrome 扩展页运行时状态

- **新 Runner 证据**：Run `50748008319` 中 Native Host 构建、自检、30 项协议、32 项安装安全、25 项卸载安全通过；Chrome 创建了 `chrome-extension://<id>/test.html` 的 DevTools page target，但 target `title` 为空，`script-loaded` beacon 未抵达本地 listener，脚本因此在 20 秒 ready 信号门槛失败。该结果证明页面 target 存在，不证明扩展 HTML/JS 已执行。
- **诊断改进**：在 ready 信号失败时通过该 page target 的 DevTools WebSocket 执行只读 `Runtime.evaluate`，收集 `document.readyState/title/body`、script URL/load state、`chrome.runtime.id` 与 `connectNative` API 可用性。只读、不改变页面、不放宽 Native Host handshake/最终回执准入；下一轮可区分扩展未加载、页面文档未提交、脚本资源未加载或 API 缺失。
- **CJS**：同一 HEAD 的 392 项差分已越过门槛；唯一 retry 断言按旧 `trustedVisualUpload` 标志不再控制显式内存重试的现行实现修正，等待最新 HEAD 再验证。
- **状态**：Chrome DevTools 页面运行时诊断待新 Windows Runner；尚无真实 Native Messaging begin/chunk/finalize/ack 成功证据。

## 2026-12-21｜PR102-HEAD-1944020-CJS-WINDOWS-OBSERVABILITY-27：修正显式重试标志预期并增加 Chrome 页面执行信号

- **CJS 差分**：Run `50747212691` 原始报告 SHA-256 `fbc26327de3fa4498550e6ee8d1c294c27e77ca30a30ceda166216bc35863958` 显示 392 项 391 PASS / 1 FAIL。唯一失败为 retry 测试对 `trustedVisualUpload` 旧兼容标志的预期与当前生产实现不一致：当前 `shouldAutoUploadLocalImage` 只依据反向引擎类别、data URL 与能力预检，retry 是用户明确触发的内存上传；旧标志已不再控制该路径（且初始设置会将其关闭）。测试现改为覆盖旧标志 true/false 两种档位均不触发磁盘下载、符合显式重试内存上传契约，并在失败信息中保留完整场景参数。
- **Windows Chrome 握手**：Run `50747212691` 的 host build、自检、30 项协议、32 项安装安全、25 项卸载安全均通过；Chrome 扩展页面 target 可发现，但 45 秒内无结果回报。为区分“页面 JS 未执行”与“Native Messaging 连接/回包未完成”，在测试扩展脚本加载时发送无导航的本地 image beacon，PowerShell 先验证 extension ID 与 `script-loaded` 阶段，再等待最终 begin/chunk/finalize/ack 回执；握手超时时同时记录 DevTools target type/title/url。此改动只增强真实 Chrome 验收可观测性，不预先记为 PASS。
- **状态**：以上修改待新 HEAD 完整 CJS、Guard、Windows Chrome handshake 重跑。

## 2026-12-21｜PR102-HEAD-07CFF-GUARD-PIN-26：最终同步本轮新增账本与 retry 用例 Blob

- **复核发现**：上一提交将 Guard 的旧账本 pin 从 `5e1fb78e…` 更新到 `286d96aa…`，但同一提交又追加了整改记录，账本实际 Blob 随之变为 `7a1157c9…`；retry 测试修正后 Blob 从 `8f539c95…` 变为 `3f4507df…`，Guard supplemental map 仍保留上一版测试 Blob。两个引用均必须绑定最终提交树中的精确 Blob。
- **修复**：先生成最终账本 Blob，再将 Guard 的 `PINNED_FILES` 中账本与 retry 测试两项分别更新为该最终 Blob；本提交不再二次改动账本，避免再次产生漂移。
- **验收**：待新 HEAD 的 Python Guard、完整 CJS、R13、Windows Chrome handshake 重跑；旧 Runner 结果不继承。

## 2026-12-21｜PR102-HEAD-924F4407-FOLLOWUP-25：补充证据 pin 与 CJS retry 断言作用域

- **Guard 根因**：Run `50746254116` 的下载证据专项中，网页采集/iframe/图库链均通过，失败仅在 Full V4 source admission Guard；日志精确报告 `docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md` 期望 Blob `5e1fb78e727b4db0af97e01548980168fac1f135`、实际 `286d96aaa085dc043eeaaf06ecc8016864950f40`。这是 Guard supplemental identity map 的独立旧 pin，现更新到当前账本 Blob，不更改任何 I01–I12 状态或证据准入要求。
- **CJS 根因**：Run `50746254177` artifact SHA-256 `b235ac6f016a9861795ea71f3dbdc09ecbde7495d8f83768ea24619b399313c2` 显示 392 项 391 PASS / 1 FAIL。最后失败仍是 retry 测试夹具：`fresh` 变量定义在 `fixture()` 内，却在外层 `checkCases()` 断言中引用；现改为明确比较 fixture 的固定新结果 URL 与 `google-lens` engineId，不改成功/失败场景、原结果保留或其他引擎隔离断言。
- **R13**：同一轮原生 Chromium 网页提取链的实际 Runner 日志已 PASS，包含同源 iframe、Shadow DOM、OG/JSON-LD 低置信候选、storage readback 和图库身份；R13 专项 Python fixture 的独立完整运行仍需后续准入步骤确认。
- **状态**：Guard 和 CJS 修正待新 HEAD 重跑；Windows Chrome 本轮仍未完成 native callback，不能标记通过。

## 2026-12-21｜PR102-HEAD-10BC7A00-REGRESSION-CLOSURE-24：CJS 两项、R13 iframe fixture 与 Chrome 握手诊断整改

- **CJS 证据**：Run `50736159063` 原始差分 artifact SHA-256 `59620a9f27e67fb535c4fe7e46713a2c5180326edcba0bb55b5d045ba97c8af0`，392 项中 390 PASS / 2 FAIL。`main-v4-gallery-close-reopen.cjs` 的 2 个重开竞争用例实际验证了生产逻辑执行恢复写入并递增 `galleryWriteRevision`，旧断言错误要求字节级回到未版本化快照；现改为验证 named row 与 alias 都恢复原任务数据且 revision 单调推进。`main-v4-search-never-auto-download.cjs` 的 retry 断言引用了 fixture 函数作用域之外的 `engine` 变量；改为绑定明确的 `google-lens` 目标身份，不放宽结果保留断言。
- **R13 iframe**：失败在测试夹具全局 abort route 的回调取消异常，前 18 项和实际 top-origin 检查已通过。改为一个显式 allowlist 路由，仅 fulfill 两个 `example.com` 同源 fixture 文档，其余全部 abort；保留 cross-origin 不可遍历断言与 iframe/shadow DOM 四类图片检查。
- **Windows Chrome**：Host 协议、安装和卸载安全通过，但 Chrome 启动后未回报。增加 `--no-sandbox`、禁后台节流、DevTools 动态端口；握手前先检查真实 extension page target，并收集 Chrome stdout/stderr 和 DevTools target 诊断，区分扩展页未加载与 Native Host 回调未到达。此为定位与稳定性整改，尚未证明 handshake PASS。
- **状态**：全部修改待新 HEAD CJS、R13 Chromium、Guard 和 Windows Chrome Runner 复测；不把当前 HEAD 的 390/392 或 Windows timeout 记为通过。

## 2026-12-21｜WINDOWS-CHROME-CANDIDATE-SCALAR-23：修正 Chrome 路径被截成首字符的根因

- **失败证据**：Run `50730512557` 的 Windows Native Host job 已通过 host build、自检、30 项 framed protocol、32 项安装安全、25 项卸载安全；Chrome handshake 在启动阶段报告尝试启动进程 `C`。
- **根因复核**：脚本用 `Where-Object` 过滤 `$ChromeCandidates`；PowerShell 管道只有一个结果时会将输出收缩为标量字符串。后续 `$ChromeCandidates[0]` 因此取字符串第一个字符 `C`，而非完整的 Chrome 路径。此前改用 `ProcessStartInfo.ArgumentList` 解决了参数传递，但没有修正此处的标量化根因。
- **修复**：索引前重新执行 `$ChromeCandidates = @($ChromeCandidates)`，并显式转为字符串；保留 Chrome 候选存在性检查、隔离 profile、真实 Native Messaging handshake 和进程清理。同步 Guard 两处活动 PowerShell Blob pin。
- **状态**：待新 HEAD Windows Runner 验证 Chrome begin/chunk/finalize/ack 全链路；此前 Windows host build/protocol/安装卸载安全 PASS 不替代真实 Chrome handshake，也不替代用户设备实机验收。

## 2026-12-21｜PR102-CURRENT-HEAD-CJS-REGRESSION-18：新 HEAD 失败闭环批次

- **当前 PR 基线**：PR #102 仍为 OPEN / DRAFT，分支 HEAD `a87bf9b585f9be6dce6a5aafc59da79b8445a31d`，未合并。
- **本轮真实测试基线**：Pull Request 合并检出 SHA `f3f889d4dcf317066f49c79038007aa90ddf6482`；主准入 CJS 完整差分报告为 **374/392 PASS、18 FAIL**。不得以更早 HEAD 的 PASS 替代该报告。
- **三条工作流证据**：
  - 主准入 Run `50719999283`：历史回放 PASS；Windows Native Host 构建/协议专项 PASS；CJS 全通过门槛 FAIL；主准入仍在执行后续 Chromium 上传身份检查。
  - 下载证据一致性 Run `50719999274`：Playwright 安装阶段因 Ubuntu 26.04 runner 上 Microsoft apt 源返回 HTTP 403 而 FAIL；同一工作流的七界面 UI DOM 联测仍在执行，尚不能确认七份视觉证据齐全。
  - Workflow 语法审计 Run `50719999287`：PASS。
- **18 项 CJS 失败的根因归类与本轮修复**：
  - 生产缺陷：自定义搜索的同步调度器快照在采集页签注册前检查 `galleryTabs`，导致新任务被过早取消；改为同步读取 `managerAlive`，由异步 owner/group generation 检查负责失效。
  - 真实身份/持久化夹具缺口：补齐 `galleryTabs`、详情页/图库来源清洗 helper、任务 generation、浏览器下载完成回执和持久化重读阶段变更模拟。
  - 调度/上传夹具缺口：补齐 `globalManagerSettingsReady`、`managedConcurrency`、retry generation、反向引擎 capability.kind 与 `createdAt` 控制参数。
  - 历史证据：修正 7 条 `tests/main-v4-visual-upload-recovery.cjs` 的历史 Blob 账本记录，使其与归档 merge commit 中实际 Git Blob 一致。
  - 测试语法/断言：修复字面量换行、无效正则、过期 Google 来源断言，以及旧 generation 任务必须 fail-closed 的断言。
  - 下载证据环境：将下载专项 runner 固定为 Ubuntu 24.04，避开当前 Ubuntu 26.04 镜像中不可用的 Microsoft apt 源；仍须等待新 Run 验证。
- **本轮状态**：修复已形成当前分支候选 Blob，正在同步 Guard 精确 SHA 与动态验收台账；新 HEAD 的完整 CJS、下载专项、七界面联测尚未复测通过，因此以上修复暂不计 PASS。
- **明确未完成**：Windows Native Host 最终安装/卸载/回滚及真实 Chrome 证据；七界面七份视觉证据；下载原图身份、字节证据、质量历史和图库归属的全链路闭环；搜索引擎适配器与视觉模型执行器的分别验收；三轮独立审核；最终产品化集成测试包。
- **发布边界**：PR #102 保持 Draft；没有宣称产品验收完成，没有生成或发布正式安装包。

---

## 2026-12-21｜CI-BATCH-REGRESSION-21：全量 CJS 差分报告无条件留存（CJS-REPORT-ARTIFACT-21）

- **交叉审查发现**：Main V4 admission 的 `ad-full-original-regression.py` 会生成 `jingsou-original-regression.json`，包含每个测试的 Blob、exit code、耗时、失败输出和历史差分分类；但失败门禁执行前没有上传该报告，Runner job 日志又可能暂时不可读取，导致失败名称与具体错误难以回溯。
- **修复**：在 CJS 差分步骤后、失败门禁前新增 `if: always()` artifact 上传，保留 14 天；`if-no-files-found: error` 确保报告缺失也不能静默通过。同步 Guard 的 workflow Blob pins；不改变 CJS 失败门禁、不豁免任何历史失败。
- **状态**：工作流和 Guard 已提交；下一轮 PR Runner 将产生可下载的完整 CJS 报告，之后按实际失败逐项修生产源码/测试。

## 2026-12-21｜CI-BATCH-REGRESSION-20：引擎调度测试结果标签与执行事实一致（SCHEDULER-TEST-EXECUTION-LABEL-20）

- **交叉审查发现**：`tests/engine-run-manager.cjs`（11/11）与 `tests/global-search-task-manager.cjs`（17/17）都通过 Node 入口实际执行异步调度器/任务管理器断言，但结尾仍输出 `native Node execution NOT_RUN`，与代码执行和 CI 调用事实矛盾，容易污染审计记录。
- **修复**：只纠正两份测试的结果标签为“executed by Node.js in the current regression suite”；不更改通过条件和测试数量。同步 Guard 中两份测试的所有活动 Blob pins（1 + 4）。
- **状态**：报告标签与执行事实一致；仍需新 HEAD CI 重新执行，不能继承旧 HEAD 的 11/11、17/17 作为新提交证据。

## 2026-12-21｜CI-BATCH-REGRESSION-19：下载核验可选身份字段归一化（DOWNLOAD-OPTIONAL-IDENTITY-19）

- **失败证据**：PR #102 HEAD `823a8e9e37d978640fdcd2b027e31a36e676d64b`，Run `50714800292` 的 Seven-page UI Job 在 `Native Chromium bookmark history and download verification` 失败；同一 HEAD 的下载专项核心 Node 回归、原图 SHA/质量、清理竞态、分页/详情页、引擎调度、Python Guard self-test 与 Full V4 source admission 均通过。Runner job log 下载端点暂时不可读，故不冒称已取得异常文本。
- **源码定位**：`download-verification-fence.py` 用最小兼容记录创建 completed attempt，`sourceEngine` 可缺省；`quality-core.checkFile()` 将其规范化为 `""`，而 `download-ledger.putCheck()` 原来把核验字段空字符串与基线缺失字段 `null` 严格比较，错误拒绝本应兼容的记录。修复为两侧采用同一字段级规范化；非空 task/result/engine/generation 仍精确绑定。
- **回归补强**：`tests/main-v4-download-verification-atomic-joint.cjs` 新增缺失可选文本身份字段的旧记录成功核验用例；保留已有 taskId、generation、resultId、sourceEngine 逐字段篡改拒绝测试。Guard after Blob 同步。
- **状态**：源码及测试已提交，等待同一新 HEAD 的 Node、Chromium UI、Guard 和主准入复测；未标记 PASS。

## 2026-12-21｜CI-BATCH-REGRESSION-18：Chromium 下载核验失败路径增加可诊断读回

- **依据**：Run `50709871244` / job `156478531345` 与 Run `50709871199` / job `156478363769` 在同一 HEAD `73432c565c17cd013e5ee68683166a833e83636d` 上，`tests/download-verification-fence.py` 等待核验记录超时。之前仅能看到最后值 null，无法区分 UI handler 抛错、确认拒绝或 IndexedDB 未写入。
- **测试改进**：轮询现同时等待成功读回或 UI 明确显示的“核验失败”结果；若 handler 拒绝，将把真实错误作为断言上下文输出，不再等到超时丢失原因。测试 Blob `29578d7646d024a14b79cb0ab6513f7c978f6237`；Guard after pin 同步于提交 `bb803b2f8ff71a54cde2f11a871bb798e0e0a732`，Guard Blob `5e5e32d704b8b0e862ed82c81cd40701593e8ea9`。
- **状态**：仅增加失败诊断，不改变产品核验逻辑；等待新 Runner 提供明确错误后再做生产修复。下载专项和主准入尚未 PASS。

## 2026-12-21｜CI-BATCH-REGRESSION-15：无效下载代次必须在浏览器提交前失败关闭

- **失败证据**：Run `50709871244` / job `156478531601`，HEAD `73432c565c17cd013e5ee68683166a833e83636d`；`tests/cross-module-storage-download-regression.cjs:379` 读取 `ledger.get(3).quality` 时为 undefined。真实原因不是生产代码错误放行，而是测试把显式 `taskCreatedAt: 0` 当作应生成 `unverified-candidate` 的可提交任务；生产 `downloadTaskGeneration()` 将显式 0 判为无效，`downloadImages()` 在调用 Chrome 下载 API 前拒绝该任务，符合 fail-closed 契约。
- **修复**：将断言改为 queued=0、failed=1、无下载账本行，并增加 Chrome 下载调用计数，证明无效代次未提交浏览器下载。测试 Blob `e41710d699582def004ff437f577cc38db10ede5`；Guard 中该测试的两个显式 Blob pins 已同步，Guard 提交 `1a88d186b81cfc55cd3974347df2cf4d0bc76138`，Guard Blob `44073aeeefe87286db9c67e416358d4feb8a4001`。
- **待验证**：上述修复后的新 HEAD 尚未取得 Runner 结果；不得把旧 HEAD 的失败/其他 PASS 迁移。本项仍未 PASS。

## 2026-12-21｜CI-BATCH-REGRESSION-16：下载异步核验等待仍超时（待修复）

- **失败证据**：Run `50709871244` / job `156478531345` 的步骤 `Native Chromium bookmark history and download verification`，以及 Run `50709871199` / job `156478363769` 同一测试；`tests/download-verification-fence.py:92` 等待 `JingSouDownloadLedger.checks()` 返回单条核验记录时超时，最后值为 null。前置 Chromium DOM、R13 抽取 25/25、IndexedDB 22/22 等测试通过，但不能抵消该失败。
- **当前判断**：Python 轮询已正确等待异步 evaluate Promise，但核验记录没有在 5 秒窗口内形成；需要检查真实文件选择/解码回调、输入事件、选择锁与 putCheck 触发链，不能再仅延长超时掩盖缺失写入。
- **状态**：PENDING；未声称下载验证、原图 SHA 或图库关联联合回归通过。

## 2026-12-21｜CI-BATCH-REGRESSION-17：跨模块下载回归之外的集成失败证据

- **同一 HEAD**：`73432c565c17cd013e5ee68683166a833e83636d`。下载专项先在 cross-module test line 379 失败，导致后续下载步骤被跳过。
- **主准入**：Run `50709871199` / job `156478363769` 的跨引擎/详情页步骤中出现多个 CJS 失败，包括历史源码对象缺失、测试沙箱未注入依赖变量、若干独立测试 fixture/contract 不匹配；其后 IndexedDB 下载核验同样超时。最终 admission evidence 明确报告 I01–I12 均非 PASS。
- **已通过的隔离证据**：同一 Runner 的 R13 DOM 抽取 25/25、原生 IndexedDB 22/22、Windows Native Host 构建/协议 job 成功；这些只代表各自测试范围，不等于产品验收。
- **状态**：主准入失败；必须逐个按失败日志修复并同步 Guard/测试/台账，不得以忽略失败或降级 gate 处理。

## 2026-12-21｜CI-BATCH-REGRESSION-14：download-ledger 授权 Blob 与当前源码漂移

- **核对基线**：PR #102 分支 `fix/v4-host-feedback-20261207`；上一笔 Guard 同步提交 `1638f32f87296e78c9b0fe6e6f32208c3e03b93e`。当前 `download-ledger.js` Blob 为 `93c7d190506a1f1e50eb496c1c5fc5eb1fc2c687`，固定 SOURCE `958b006b004d6ff05dde6dcc06ba3e6295ca626b` 的 before Blob 为 `b568936d46635abcb1edc363608e818567cda959`。
- **真实阻断**：Guard 的 `AUTHORIZED['download-ledger.js'].after` 仍指向旧 Blob `85d3bb985e7c6f758a6253710fdc96bc3eb21b74`，与当前源码不一致；其他本轮核对的下载核心源码（quality-core、download-disk-evidence、quality-manager、gallery-quality、background）及关联回归测试的显式 Blob 引用均与 Guard 当前映射相符。
- **修复**：只将 download-ledger 授权 after Blob 精确更新为当前实际 Blob `93c7d190506a1f1e50eb496c1c5fc5eb1fc2c687`；不改生产逻辑、不改测试断言、不放宽准入。Guard 更新提交 `1638f32f87296e78c9b0fe6e6f32208c3e03b93e`，Guard Blob `82a67611f6ee3489ae7a97f88a066b777d627a0e`。
- **测试状态**：该提交触发后的原生 Node 下载专项、Python Guard self-test、Full V4 source admission 与 Windows Native Host 结果尚未取得，均保持 PENDING；此前 HEAD 的成功/失败结果不迁移。本记录只关闭已定位的静态 Blob 漂移，不表示第 1 项联合回归 PASS。

## 2026-12-21｜CI-BATCH-REGRESSION-13：task generation 正则转义修复

父基线：4a352beffb2e2d72bab39179f55c59c08d6dea27。taskGeneration 正则仍含双反斜杠，实际匹配反斜杠+d 而非数字，数字字符串代次不能归一化。修正为单反斜杠数字类并移除 trim，严格拒绝带空白的非规范代次；quality-core-sha256.cjs 增加空白代次隔离断言。Guard 同步 quality-core.js 和测试 Blob。待最新 Runner 验证，不外推旧 HEAD 证据。

## 2026-12-21｜下载核验异步读回改为 Python 轮询（DOWNLOAD-FENCE-PYTHON-POLL-20）

- 失败证据：Run 50706406541 / UI Job 156466803614，HEAD 53cb688ecfa0fb289c3b3c7e77c41443b52c4a64。R13 25/25 PASS，Native IndexedDB 22/22 PASS；下载核验记录诊断仍为空数组。原因是 Playwright wait_for_function 对 async predicate 同样把返回 Promise 当 truthy，不等待其完成；上一轮 async predicate 改法未解决竞态。
- 修复：新增 Python 端 wait_for_async_page 轮询，每次调用 page.evaluate(async () => ...) 并等待 Promise resolve；初始下载账本就绪和核验记录写入两处都改为真实异步读回轮询。只在记录数达到预期时返回，保留 downloadId=101 / JS number 的精确断言。同步检查不再使用 async wait_for_function。
- 准入状态：这是测试等待机制修正，未改生产 quality-manager.js 或 download-ledger.js。新 SHA 必须重跑 UI download verification、Full V4 Guard；当前 download/Chromium/Guard/Windows Runner 证据均为上一个 SHA 53cb，不外推为新 SHA PASS。

## 2026-12-21｜下载核验 IndexedDB 等待条件修正（DOWNLOAD-FENCE-ASYNC-WAIT-19）

- **失败证据**：Run `50706056150` / UI Job `156465700981`，HEAD `35330b85c2e6b995ba31c4fb7d5d4a766e6f7373`。诊断输出 `DOWNLOAD_VERIFICATION_CHECK_READBACK=[]`；书签 IndexedDB `22/22 PASS`，R13 `25/25 PASS`，其它 UI 步骤均通过。
- **根因**：测试以 `wait_for_function("JingSouDownloadLedger.checks().then(...)")` 等待异步 IndexedDB 事务；Playwright 的 wait predicate 把 Promise 对象当作 truthy 值，未等待事务 resolve，造成读回抢跑。生产 `putCheck` 已使用事务完成回调后 resolve，ID 经 `clean/validId` 规范化为 number；现有证据不支持修改生产账本。
- **修复**：等待表达式改为 `async () => (await JingSouDownloadLedger.checks()).length === 1`，确保真正等待 IndexedDB 事务提交；保留 `downloadId===101` 且 `typeof === "number"` 的精确断言和诊断输出。并检查此测试文件不存在其它 Promise-truthy wait predicate。
- **准入状态**：新 HEAD 需重跑 download-verification-fence、UI job 与 Guard；旧 HEAD 下载专项/Full V4 admission/Windows Runner 证据仍有效但不替代新 SHA 复测。PR #102 OPEN / DRAFT / TEST-ONLY。

## 2026-12-21｜下载核验记录 ID 精确回读诊断（DOWNLOAD-FENCE-ID-READBACK-18）

- **失败证据**：Run `50705534830` / UI Job `156464183109`，HEAD `57050fdc5c6a0013397920e3db4203d2874a0998`。R13 同源 iframe 专项 `25/25 PASS`；Native Chromium 书签/IndexedDB `22/22 PASS`；`download-verification-fence.py` 的 JavaScript 语法修复后已越过 SyntaxError，但在核验后读取 `checks().map(downloadId)` 与预期 `[101]` 的精确断言处失败。
- **已核实生产路径**：`quality-manager.js` 捕获所选 ID 后调用 `putCheck({...result,downloadId:Number(id)}...)`；`download-ledger.js` 的 `clean(record,true)` 对数字字符串执行 `validId` 规范化并以数值 `downloadId` 写入 IndexedDB。因此当前证据不足以断言生产 ID 类型错误。
- **诊断修复**：将测试读回改为显式 async/await，打印每条记录的 `downloadId` 和 JS `typeof`，断言必须为数值 101；用于区分 Playwright 表达式回读问题、UI 选中 ID 竞态与生产账本字段异常。尚未改变生产核验逻辑。
- **准入状态**：当前同一 SHA 的 download/Node/Chromium/Guard 全部 PASS，Windows Runner 构建/协议/安装卸载安全全部 PASS；七界面 UI Job 仅因此 ID 精确读回断言失败。诊断改动新 SHA 尚未执行，保留 PENDING；PR #102 OPEN / DRAFT / TEST-ONLY。

## 2026-12-21｜下载核验 Chromium 夹具 JavaScript 条件表达式修复（DOWNLOAD-FENCE-JS-FIXTURE-17）

- **失败证据**：Seven-page V4 UI Run `50704930040` / UI Job `156462359226`，HEAD `386bfdd5511fe22e219e65fcf71a5582bd8ed6c0`。步骤 6–15 SUCCESS；步骤 16 `Native Chromium bookmark history and download verification` 中书签 IndexedDB 原生 Chromium `NATIVE PASS 22/22`，随后 `tests/download-verification-fence.py` 在首个 `page.evaluate` 报 `SyntaxError: Unexpected token 'if'`。
- **根因**：JS fixture 对 `filename/bytesReceived/totalBytes` 使用 Python 的 `a if condition else b` 语法，浏览器 JS 无法解析；与生产 `quality-core.js`、下载账本或核验事务无关。现改为 JavaScript 三元表达式，并使用 `Number(...)` 进行数值转换；保留 ID 104 的错配文件/字节反例与其余精确核验场景。
- **准入状态**：测试 Blob 与 Guard 所有对应 pin 同步；新 HEAD 必须重新执行 Chromium download verification fence、七界面 job 与 Full V4 admission。旧 HEAD 的 22/22 IndexedDB 结果保留，不能将语法修复记为 fence PASS。PR #102 OPEN / DRAFT / TEST-ONLY。

## 2026-12-21｜Full V4 Guard 自检 supplemental Blob 占位符修复（R13-GUARD-SELFTEST-PIN-16）

- **失败证据**：Download evidence Run `50704930040`，checkout HEAD `386bfdd5511fe22e219e65fcf71a5582bd8ed6c0`。Node 跨模块步骤 4–15 均 SUCCESS；Chromium 步骤 18 SUCCESS，日志覆盖 lazy/srcset/picture、CSS 背景、open Shadow DOM、same-origin iframe、OG/JSON-LD、storage readback 与 exact gallery tab。步骤 19 `python tools/main_integration_guard.py --self-test` 实际执行并失败：`authorized self-test blob mismatch: tests/v4-r13-extraction-dom.py`。
- **根因**：Guard supplemental pin（约第 2546 行）已指向 R13 当前 Blob `6b58e14a54cbc83cb3b7d23f5acffa6324359370`，但 `AUTHORIZED['tests/v4-r13-extraction-dom.py']` 的 `after/test_blob` 两处仍残留字面占位符 `R13_NEW_BLOB`，导致 self-test 拒绝。现将两个授权值都绑定到同一实际 Blob；未改变测试/生产逻辑、before Blob 或安全检查。
- **旧 HEAD 状态**：同一 Run 的 Full V4 source admission 因步骤 19 失败被 SKIPPED；主 admission Run `50704929888` 当时仍 pending / Jobs=[]，不作通过。R13 专项脚本由 download workflow step 28 / main admission step 205 执行，步骤 18 的 Chromium E2E 通过不等于 R13 专项脚本通过。
- **准入状态**：Guard placeholder 已修复并生成新 commit；新 HEAD 必须重跑 Node、Chromium、Python Guard self-test、Full V4 admission。R13 专项与 Windows Native Host install safety 仍需分别看新 Runner 的实际步骤。PR #102 OPEN / DRAFT / TEST-ONLY；不打包、不合并、不发布。

## 2026-12-21｜R13 同源 iframe 真实文档夹具修正（R13-IFRAME-REAL-DOCUMENT-15）

- **精确父基线**：PR #102 HEAD `8d9579c8fe6d00df1ad89569d25f10e7e728bfd0`；`tests/v4-r13-extraction-dom.py` Blob `92c0e0236406bd420e6bd246b147b9659f3de3fd`。
- **失败证据**：Run `50704029142` / UI Job `156459412623` 的 OG/JSON-LD、Shadow DOM 与 Shadow CSS 伪元素断言通过，唯一失败落在 iframe 的 `frame-image.png`。旧夹具用 `srcdoc`，未明确绑定实际子文档 URL/origin；现在通过 route.fulfill 建立真实 `https://example.com/frame-child` 子文档，显式断言 child URL、origin 和 readyState 后再调用生产提取函数。跨源 iframe 拒绝断言保留。此修改只修正测试夹具真实性，不放宽生产同源访问策略。
- **准入状态**：新 fixture 和 Guard Blob pin 已更新；必须在新 HEAD 重新执行 R13 Chromium、完整 UI DOM、Full V4 Guard。旧 SHA 失败不直接视为新 SHA 失败，也不把 fixture 修改记为 PASS。PR #102 OPEN / DRAFT / TEST-ONLY。

## 2026-12-21｜统一任务管理器上传并发上限行为断言（UPLOAD-KIND-CAP-13）

- **精确父基线**：PR #102 HEAD `c0f9a207d148b88329cee7383feb216f909748e6`；`tests/global-search-task-manager.cjs` Blob `9263ea898e8ef1a0ea685e3dedceb95f56082f4a`。
- **补强内容**：将上传失败隔离测试扩展为真实并发时序：首个 upload 持有槽位等待门闩，断言第二个 upload 不得提前启动、keyword lane 仍能并行推进、上传活动数峰值不超过 1；释放首个失败 upload 后，后续 upload 必须补位完成，且所有 job 正常收敛、无 skip、全局活动槽归零。
- **意义**：同时验证自动补位、上传专属并发保护、关键字与上传 lane 互不阻塞，避免只检查配置值或只测单个 worker 函数。
- **准入状态**：测试与四处 Guard identity pin 更新后，新 HEAD Node/CJS 与 Full V4 Guard 尚未取得结果，保持 PENDING；PR #102 OPEN / DRAFT / TEST-ONLY。无真实子代理能力，本批单 Agent。

## 2026-12-21｜统一任务管理器上传失败隔离行为回归补强（UPLOAD-FAILURE-ISOLATION-12）

- **精确父基线**：PR #102 HEAD `7fbea99eb0cf55cfc6df1714d5cef8588a6e9921`；`tests/global-search-task-manager.cjs` Blob `ff0e1aacc6ed93227588852de1c50ef4c402d703`。
- **审查发现**：近期历史 CJS 测试将“单上传引擎失败不拖累后续引擎”的断言从原始 worker catch 路径改为只检查 `createGlobalManager` 配置，未实际执行生产统一任务管理器的失败隔离行为。
- **回归补强**：在真实 `createGlobalManager` 测试中同时提交失败 upload、后续 upload 与 keyword job；断言失败任务归类为 `other-failure`、另外两个任务均完成、没有任务被错误 skip，且全局 active slot 归零。保持上传 kind concurrency=1，验证失败释放槽位后同类上传可补位。
- **生产代码**：当前 `adaptive-search-scheduler.js` 的 per-job catch 已将单个异常转换为独立 outcome 并释放 domain/kind/global slot；本次不改生产逻辑，只补足此前缺失的行为级回归。
- **准入状态**：测试和 Guard 精确 pin 更新后，必须在新 HEAD 重跑 global manager CJS、完整 Node/CJS、Python Guard 与 Full V4 admission；未执行前保持 PENDING。PR #102 OPEN / DRAFT / TEST-ONLY；本批单 Agent，无真实子代理能力。

## 2026-12-21｜原图字节响应状态分类修复（ORIGINAL-BYTE-HTTP-CLASSIFICATION-11）

- **精确父基线**：PR #102 HEAD `34aca830b3583f758c58d68b251161459a3d994a`；`gallery.js` Blob `8cb988181e4b95fcc31c0650578663cc7112d806`；`tests/main-v4-legacy-187ed1f2.cjs` Blob `1980cfac2d8ad7d0a0c768b8fb22c2ed40c30f29`。
- **根因**：`measureOriginalImage()` 先用 `status!==200` 拦截，再检查 `response.ok`，使明确 HTTP 错误（例如 403）被误报为不完整响应，后面的 `HTTP_403` 分支不可达；现有回归已要求 403 归入 HTTP 错误，但此前测试没有区分 opaque 与 206 partial。
- **生产修复**：先将 opaque/status 0 归为 `ORIGINAL_RESPONSE_NOT_COMPLETE`，再将非成功 HTTP 响应保留为 `HTTP_<status>`，最后拒绝 206 等非完整成功响应；原有 HTTPS/重定向权限、MIME 签名、16 MiB 上限、像素尺寸和 SHA-256 校验不变。
- **测试补强**：同一原图字节读取器回归增加 opaque 响应与 206 partial 反例，继续断言 403 为 `HTTP_403`、status 0 为不完整响应、恶意 HTTP 重定向拒绝、缺少目标 origin 权限拒绝。
- **准入状态**：本次为生产源码 + 回归测试 + Guard 精确映射修改；新 HEAD 的 Node/CJS、Chromium、Python Guard、Full V4 admission 尚未执行，均保持 PENDING。PR #102 仍 OPEN / DRAFT / TEST-ONLY；未构建/发布包。无真实子代理 spawn 能力，本批为单 Agent 执行。

## 2026-12-21｜CI-BATCH-REGRESSION-10：Batch gallery test dependency pin

父基线：PR #102 HEAD 36b3cbcb2d445ca4174b1de9ae917f8be02f2350。Run 50701509804 的 Full Guard 已通过 Python syntax/self-test，但 source admission 随后精确失败于 batch.html -> tests/main-v4-batch-gallery-identity-joint.cjs。该测试在 cd025e 已更新，实际 Blob 为 39540deadc9825f0162b827fb8c0fbec0d59695a，Guard 中 batch.html 和 batch.js 两处 test_blob 仍为 6d82c33feeba89d676921a8fb9d801490bdde119。现同步两处依赖 pin；不改产品逻辑、不跳过测试。新 HEAD 必须重新执行 Full Guard 与 CJS 回归。

## 2026-12-21｜CI-BATCH-REGRESSION-09：R13 同源 iframe 夹具与下载 CI 单触发

父基线：PR #102 HEAD 3a533c6dda265a9a226aba0fb6ec277715e6d74b，分支 fix/v4-host-feedback-20261207，OPEN / DRAFT / 未合并。

- Run 50701266831 的 UI DOM 回归中，R13 的 Playwright 生命周期修复已生效，OG/JSON-LD 和 Shadow DOM 断言通过；iframe-image 仍未采集。定位为测试夹具将顶层页面留在 about:blank，却向提取函数传入 https://example.com/frame-page，导致实际 iframe origin 与模拟 location.origin 不一致。生产代码正确拒绝 origin 不匹配；现改为 route.fulfill + goto 到真实 https://example.com/frame-page，再建立 srcdoc 同源 iframe，并显式断言顶层 origin，保留跨源 iframe 拒绝断言。
- 同一 Run 的 Full V4 Guard Python 语法和 self-test 通过；唯一阻断是 quality-core.js 的下载验证回归测试 Blob 与 cd025e 新测试不一致。已在 3a533c 提交中将该依赖精确同步到 810660...，待新 Runner 确认。
- Download evidence workflow 原来同时监听 push 与 pull_request，同一 PR 更新可能生成重复事件并互相替换 pending run。现改为 PR-only，保留 main 分支 PR synchronize 触发；扩展 paths 覆盖 R13、历史快照、CJS runner、原图候选、m150、下载验证测试及两个 admission workflow。tests/m144-workflow-single-trigger.cjs 增加下载工作流单触发断言，防止 push/PR 双重运行回归。
- 同步 Guard 中 R13 Python test、统一触发契约 test 和 download-evidence workflow 的精确 Blob pin。
- Run 50701273142（24e5a6b）中 Windows native-host build/protocol 14/14 PASS、historical replay 7/7 PASS；CJS gate 仍未通过。新的 R13 fixture、Full Guard、CJS 和 Windows job 必须在最新 HEAD 重新执行，不能把旧 HEAD 的 PASS 搬到新 HEAD。

## 2026-12-21｜CI-BATCH-REGRESSION-08：quality-core 依赖测试 Blob 闭环

父基线：PR #102 HEAD 24e5a6b4ff5c6224fdbb4fb5c76b4270664a3ba3。Run 50701266831 的 Full V4 Guard 已通过 Python 语法和 self-test，但最终 admission 明确阻断于 quality-core.js -> tests/main-v4-download-verification-baseline.cjs 的 regression identity mismatch。生产 quality-core.js 已在 cd025e 更新，关联测试实际 Blob 为 810660d7b13d8fd88fbb344266f001ba3d20b291，Guard 仍登记旧 Blob 22eae6e48da5f7fb3307567bbf63edfb5e4ecc9d。本次仅同步该依赖测试的精确 Blob，不改测试预期、不绕过 Guard。新 Runner 仍须验证 Full Guard、CJS、Chromium 和 Windows Native Host。

## 2026-12-21｜CI-BATCH-REGRESSION-07：下载证据、原图候选与 CI 准入闭环

父基线：PR #102 HEAD cd025ea485c1af52bdf6eb2e55526b70aa2589b6，分支 fix/v4-host-feedback-20261207，OPEN / DRAFT / 未合并。并行提交 11a060c 已修复 R13 Playwright 生命周期与图库批次租约所有权；cd025e 已修复下载身份分组及历史字节证据语义，本批次保留两项成果。

- Main admission 的 IMU 来源测试此前在 fixture restore 之前执行；缺源 SKIP 不能作为 CI 验收。已将带 SHA-256/Git blob/字节数三重校验的 fixture restore 前移，并在主 admission Job 设置 IMU_SOURCE，确保外部来源验证真实执行。
- Windows install safety 测试替身在 dotnet 正常返回路径只设置全局 LASTEXITCODE；已增加调用者脚本作用域同步，保留非零退出注入和 rollback 断言。
- search-continuation.js：原图候选 provenance 的有界保留由 32 提高到 48，修复 v4-abcd-r12 的 40 条有效候选被截断；不扩大 HD 扫描 16 项上限，不把详情页候选混入原图候选池。
- tests/main-v4-admission-evidence.cjs：历史 run 的 current_tests Blob 改用记录的 merge_head/current_snapshot.commit 和 Tree SHA 验证，避免把当前 PR 工作树合法修改误判成历史快照漂移。V4-FUNCTION-INHERITANCE-GATE.json 的八个历史 Blob 值逐字节恢复到原始快照。
- tests/ad-full-original-regression.py：kz-native-host-protocol.cjs 需要真实 Windows host.exe，改为显式 delegated_tests 并由 Windows native-host job 执行；Linux 通用 CJS gate 精确检查委派清单，整体 workflow 仍受 Windows job 成败约束。
- Guard 同步 workflow、PowerShell test、历史快照 test、CJS runner、source-audit JSON、search-continuation 与 v4-abcd-r6 dependent pin；gallery.js 与 persistent-task-queue 的 m150 test 依赖、search-continuation 的 v4-abcd-r12 test 依赖一并登记。
- 完整 CJS 差分仍有多项 VM fixture 缺少 globalSearchManager、galleryGenerationValue、isGalleryRetryGeneration、globalManagerSettingsReady、mutateSearchHistory、syncPageCollectionResume 等上下文，以及 gallery close/reopen、selected-search dispatch、download-picker source anchors、M149 等失败。没有删测试或放宽失败门槛；完整 CJS gate 仍 BLOCKED，必须在新 HEAD 逐项复测并清零后才可构建测评包。

## 2026-12-21｜PR #102 HEAD 711ed4e4 两项 CI 阻断复核（CI-ENV-PY-SYNTAX-RECHECK-02）

- **精确基线**：PR #102 `711ed4e44ae2c3319662aecec95223be9a4c9b1c`，Tree `120dadacb86ddfdba225a346714130664fcc3825`，分支 `fix/v4-host-feedback-20261207`，OPEN / DRAFT / 未合并。此记录只前置，不改写本条之后的历史台账字节。
- **JINGSOU_UI_EVIDENCE 复核**：当前 `.github/workflows/download-evidence-consistency.yml` Blob `1acb21b61da5f2e7406fc9f0f46b223535618d28` 中，`JINGSOU_PR_HEAD` 与 `JINGSOU_UI_EVIDENCE` 已在 `full-v4-ui-dom-regression` Job 级 `env` 声明；`mkdir -p "$JINGSOU_UI_EVIDENCE"` 位于同一 Job 的 Prepare browser step。当前源码不存在“该 Job 未声明变量”的缺口，不重复添加并行环境配置。此前变量为空的失败在此 HEAD 尚未取得新 Runner 复现。
- **Python 语法复核**：`tests/host-scope-icon-dom.py` Blob `c32fb029f1ea47f92f7988370fdb6e5bd0e241cb` 中箭头函数位于传给 Playwright `evaluate()` 的 Python 字符串参数内（例如 `"(el) => !el.open"`），不是 Python 语句；当前文件的源码结构未见所述 JS 箭头函数裸写为 Python 表达式。该脚本仍须由本次 Chromium/UI Runner 实际执行，不能仅凭静态检查记为测试 PASS。
- **Guard 精确授权**：`tools/main_integration_guard.py` Blob `7a48a9d449b0492d873121ac6c6152c40137266b` 已将 host-scope test 的 AUTHORIZED before/after 固定为 `f98be287902a4c0e7ac0ec7eb094dbd7546cfcfd` → `c32fb029f1ea47f92f7988370fdb6e5bd0e241cb`，self-test blob 与 after 一致；download workflow supplemental pin 为 `1acb21b61da5f2e7406fc9f0f46b223535618d28`。两处授权在当前 Guard 中已同步。
- **新 SHA Runner 状态**：PR Run `50697272619` Workflow syntax audit / actionlint SUCCESS；PR Run `50697272629` Download evidence consistency 仍 PENDING、Jobs=[]；PR Run `50697272655` Main V4 initial admission 仍 PENDING、Jobs=[]。因此本 HEAD 的 Chromium、七界面后续联测、Python Guard self-test、Full V4 admission、Windows Native Host 均未取得新执行证据。不得把 actionlint 成功扩展为产品测试通过。
- **处理结论**：本轮两个报告问题在当前 HEAD 的源码/工作流中均未复现为缺失配置或裸 Python 语法；不制造重复修复，不删减测试、不降低断言。等待上述 PR Runner 分配并核验实际 Steps/日志；若新 Runner 仍复现变量空值或 SyntaxError，再按该 SHA 的日志直接修复并同步 Guard。Windows 用户主机、真实搜索站点、105 引擎上传验收、I01–I12 与 TEST-ONLY 构建仍按原门禁保持未完成/未运行。

## 2026-12-21｜跨模块 CI 失败链集中修复（V4-CI-FAILURE-CHAIN-20261221-01）

- **基线**：PR #102 HEAD `cf043b85f34cb7e15ba2c4ad4e13a2f396ec2247`，分支 `fix/v4-host-feedback-20261207`，OPEN / DRAFT / 未合并。Run `50657324057` 的 Node/CJS、原生 Chromium 主网页采集交易、Native Host build/protocol/uninstall 等已通过的独立步骤保留原证据；Full V4 admission 仍因多个真实失败项 BLOCK。
- **网页分页续采**：R13 失败已定位到 `extractPageImages()` 自身的注入函数白名单（与另一个续采管理器中的相似正则不同）；前一补丁改到了错误位置。本次在实际被 Chromium 测试执行的 `moreLabels` 中增加精确的 `load more images` 匹配，保留最多三轮、唯一可见 button、非链接/非表单、页面 URL 不变和滚动恢复约束。
- **Chromium 离线 DOM 夹具**：`tests/host-scope-icon-dom.py` 引用了不存在的根目录 `identity.js`，真实文件位于 `resource/identity.js`；改为加载正确依赖路径，仍保留无浏览器错误、4 个 HD 候选链接和零权限请求断言。
- **下载核验夹具**：两条下载 attempt 使用相同 resultId，生产 UI 正确按逻辑任务合并成 1 组，而测试误等“下载任务 2”导致 5 秒超时。改为等待 1 个逻辑任务组，并同时确认 IndexedDB 中 ID 101/102 两条 durable attempts 均存在后再触发文件解码，未放宽 stale snapshot fence。
- **Windows Native Host 安装夹具**：Run `50657324067` 的 install safety 报 `EXPECTED_INSTALL_FAILURE_HOST_BUILD_FAILED_GOT_`；dotnet mock 的 native process exit code 未稳定传播到 installer 调用环境。本次在模拟 native command 后显式同步全局 `LASTEXITCODE`，仍要求失败路径实际触发 HOST_BUILD_FAILED 并验证旧 exe/manifest/registry 回滚。
- **Guard**：同步 background.js、R13、host-scope DOM、download verifier、Windows install safety 的精确 Blob pins 和 AUTHORIZED source/test mapping；新 Runner 的首次 Guard self-test 揭示 host-scope 自身测试变更的 `before` 必须绑定 Guard 的 SOURCE commit（`f98be287...`），不能绑定前一 PR HEAD；现已修正该基线映射，未删除 Guard、未降低断言。
- **待 Runner 复核**：上述改动仅为源码/测试/Guard/report 提交，必须由新 SHA 的 Linux Chromium、Windows install safety、Python Guard self-test、Full V4 admission 再跑后才能记 PASS。Windows 用户主机安装/卸载/升级回滚、7 UI 实测、Google/Bing/Yandex/Baidu/Sogou/360 真实网页与 TEST-ONLY ZIP 仍未完成。

## 2026-12-20｜高清候选 UI 断言诊断与 Windows dotnet Mock 作用域修正（UI-HD-DIAGNOSTIC-WIN-MOCK-28）

- **精确父基线**：PR #102 HEAD `2767288efcb4a3157039132e4e4610ad35667770`；host-scope UI test Blob `d76318d0ac23159f4823c37f5ffbc048ac41a70c`，Native Host install-safety test Blob `e789c485da3f6acea86e6a680a5e04a416097501`。
- **当前 Runner 事实**：Push Run `50654852148` 的 download-evidence Job 已 PASS（含 Full V4 source admission Guard）；UI Job `156304447203` 的 Python DOM 聚合器 `20/20 PASS`，host-scope 前 23 项 PASS，唯一失败在“查看 4 个候选”后合并断言 `HD details no silent network`。该断言同时检查候选链接数和权限请求计数，当前日志没有拆出两项实际值。
- **UI 诊断修正**：将候选链接数与权限请求数分别采集并打印 `HD_DETAILS_DIAGNOSTIC`，失败消息同时携带实际值；不先放宽 4 候选或零权限请求预期，待下一次真实 Chromium 结果确认是候选数据/fixture 还是无意权限请求。
- **Windows Runner 事实**：同一 Run 的 Windows Job `156304721343` 已 PASS Native Host source contract `101 assertions`、构建、自测、framed protocol `30 assertions`、uninstall safety `25 assertions`；install safety 首次成功安装用例报 `HOST_BUILD_FAILED`。测试 mock 用 PowerShell function 替代 native `dotnet` 命令，但只设置 global `LASTEXITCODE`，没有设置调用者脚本作用域的变量；installer 从其脚本作用域读取退出码，因此模拟成功被误判为失败。
- **Windows mock 修正**：dotnet mock 在正常与参数错误分支均同步设置 global 与 caller-scope `LASTEXITCODE`，让 function shim 正确模拟外部命令退出码；生产 installer 的退出码检查和错误路径不放宽。
- **Guard 同步**：两个测试文件新 Blob `43f1cde9874ef2f5a9d24d273f7007ccb5fee441` / `cfe37226c9c95fbed6d74cc096e903c062dbccca` 更新其精确 Guard test pins；install-safety 的 AUTHORIZED test blob 与 supplemental pin 均同步。
- **待验证**：UI diagnostic 与 Windows dotnet mock 修正尚未在新 SHA Runner 执行；候选详情权限行为、安装事务 staging/rollback 所有断言继续 PENDING。父 SHA 的 Windows build/protocol/uninstall PASS 不等于 install safety PASS。PR #102 仍 OPEN / DRAFT / 未合并 / TEST-ONLY。

## 2026-12-20｜Native Host 安装安全 Windows 夹具前置目录修复（KZ-INSTALL-SAFETY-LOCALAPPDATA-26）

- **精确父基线**：PR #102 HEAD `f0c78d2a7994e11b4c8c7d1ba5f493bb9183ff9c`；install-safety PowerShell test Blob `ca97edb07365569b967c009e08232d148f808945`。
- **真实 Windows Runner 结果**：Push Run `50654267114` / Windows Job `156302786032` 已成功完成 Native Host source contract `101 assertions`、Windows x64 self-contained build、host self-test、framed protocol `30 assertions`、uninstall safety `25 assertions`。唯一失败发生在新 install-safety 测试的第二个用例：预期 `INSTALL_REGISTRY_MANIFEST_PATH_MISMATCH`，实际先得到 `INSTALL_LOCALAPPDATA_MISSING`。
- **根因**：测试将 `LOCALAPPDATA` 改指向 `$ForeignRoot`，但没有先创建该目录；生产安装器先验证用户 LocalAppData 必须是现存目录，行为正确。继续检查同一测试发现 `$SuccessRoot` 也未创建，若只修第二用例，首次成功安装用例仍会被相同前置条件挡住。
- **修复**：在外部注册表拒绝接管用例和首次成功安装用例中，分别先创建独立的 `$ForeignRoot` 与 `$SuccessRoot`，再设置 `LOCALAPPDATA` 并执行安装器。只修正测试夹具环境，不放宽生产路径检查或预期错误码。
- **Guard 同步**：`tests/kz-native-host-install-safety.ps1` 新 Blob `e789c485da3f6acea86e6a680a5e04a416097501` 同步更新 installer source contract 的 test blob 与 supplemental pin 两处。
- **待验证**：该夹具修复尚未由新 Windows Runner 执行；Native Host install safety 全部断言保持 PENDING。此前父 SHA 的 Windows 构建/协议/卸载 PASS 仅作为该 SHA 的独立证据，不扩展为安装事务 PASS。PR #102 仍 OPEN / DRAFT / 未合并 / TEST-ONLY。

## 2026-12-20｜图库验证记录面板点击状态回归修正（GALLERY-EVIDENCE-PANEL-TOGGLE-25）

- **精确父基线**：PR #102 HEAD `16495206aa5de4ab5530123953c0f9aa04263265`；host-scope DOM test Blob `8c12bf3666e6669a3da5cf88dc74763e9a090eec`，download workflow Blob `6e9b1bb44216cc36e1ea144093602c88c809d65f`。
- **本轮成功项**：Push Run `50654267114` 的 download-evidence Job `156302497931` 已完成 Node 跨模块回归、Playwright Chromium page extraction、Python Guard self-test 与 Full V4 source admission，全部 SUCCESS；Full V4 Guard 不再因 workflow pin 阻断。七界面 Python 聚合器 `20/20 PASS`，Native Messaging optional-only 版本身份检查 PASS。
- **新 UI 失败根因**：同一 Run UI Job `156302497670` 已执行 host-scope 测试前 5 项 PASS，随后第 26 行断言失败。测试在点击“验证记录”按钮之前手动把 `details#galleryEvidenceMaintenance` 设置为 open；生产按钮的正式 click handler 是 toggle，因此点击后正确地将已打开面板关闭。错误在测试预置状态，与产品 toggle 行为一致性相反。
- **测试修复**：删除首次测试流程中手动预开面板的副作用，先断言默认 closed，再通过真实按钮 click 验证 open；保留正式注册 click/contextmenu handler，不注入替代生产 handler。将 `tests/ad-original-python-dom.py`、`tests/host-scope-icon-dom.py`、`tests/v4-version-identity.py` 纳入 PR path filter，确保改动这些测试本身也触发对应回归。
- **Guard 同步**：host-scope test 新 Blob `d76318d0ac23159f4823c37f5ffbc048ac41a70c`、download workflow 新 Blob `1acb21b61da5f2e7406fc9f0f46b223535618d28` 同步更新精确 Guard pins。
- **待验证**：本修复尚未由新 SHA Runner 执行；七界面后续用例、UI-01—07 离线截图证据、Windows Native Host build/protocol/install/uninstall safety 仍须逐项看新 Run 结果。父 SHA 上的 Windows Job `156302786032` 尚未取得终态，不提前标记 PASS。PR #102 继续 OPEN / DRAFT / 未合并 / TEST-ONLY。

## 2026-12-20｜download workflow 的 PowerShell publish scalar 修正（WORKFLOW-YAML-PUBLISH-COMMAND-22）

- **actionlint 已给出精确根因**：PR Run \`50653232575\` 下载 actionlint 成功并执行 lint；日志报告 \`.github/workflows/main-v4-initial-admission.yml:295\` 的未引用 \`run: dotnet publish ... -p:PublishSingleFile=true -o "$env:RUNNER_TEMP\\..."\` 无法解析为 YAML。后续提交已将 main workflow 改为 \`run: |\` block scalar（当前 Blob \`2706f876...\`）。
- **本提交**：\`download-evidence-consistency.yml\` 第 208 行存在相同 plain scalar，现改为 \`run: |\` 并保持 PowerShell 命令内容不变；Guard 的 workflow pin 同步更新。该问题解释了此前该 workflow push Run Jobs=0 的现象。
- **验证要求**：新的 actionlint PR Run 应对所有 workflow 继续 lint；download workflow 新 push Run 应实际创建 Linux/Windows Jobs。若 actionlint 发现其他 YAML/Actions schema 错误，继续按日志修复；未取得 Windows install-safety 和 Full V4 Guard SUCCESS 前不提升安装事务准入状态。
- **交付边界**：PR #102 OPEN / DRAFT / 未合并；无 package job，历史 TEST-ONLY artifact 未交付用户。

## 2026-12-20｜CI 工作流零 Job 诊断与 actionlint 独立校验（WORKFLOW-ZERO-JOBS-DIAGNOSIS-19）

- **安装事务源码已落入基线**：提交 \`ee98a503...\` 将 Native Host 安装改为 staging + backup + registry readback/rollback；新增 \`tests/kz-native-host-install-safety.ps1\`，覆盖外部目录/注册表、root/nested junction、构建失败、注册表写失败回滚和成功更新。随后提交 \`6da51ea...\` 将 nested-junction test Blob 更新为 \`ca97edb...\` 并同步 Guard pin。
- **CI 当前阻断**：新提交后 \`download-evidence-consistency.yml\` Run \`50652034197\`（HEAD \`ee98a503...\`）与 \`50652443048\`（HEAD \`6da51ea...\`）均立即结束为 FAILURE，Jobs=0 / Artifacts=0，Run name 显示 workflow 文件路径；因此不能把 Windows install-safety test、Full V4 Guard 或完整回归声称为已执行。同期 \`main-v4-initial-admission.yml\` 在此 feature branch 上零 Job 与其分支准入条件一致，不把它误报为产品测试失败。
- **独立诊断措施**：新增最小化 \`.github/workflows/workflow-syntax-audit.yml\`，固定 actionlint 1.7.7，push/PR 均执行全仓 workflow lint；Guard 增加该文件的精确 Blob pin。此工作流自身必须先由 GitHub 分配 Runner，才能提供 YAML/Actions schema 的独立诊断。
- **先前成功证据边界**：Run \`50651219964\` / \`50651223576\` 是较早 HEAD \`14e0f445...\` 的成功证据，包含 Linux Guard、Yandex KZ 双入口和 Windows Native Host 旧测试；它们不覆盖之后的 install transaction 新代码和新增 PowerShell test。
- **当前验收状态**：install transaction 功能回归、Windows 安装/回滚安全、Full V4 Guard 对本次源码提交均 PENDING；未把零 Job 记为 PASS。PR #102 仍 OPEN / DRAFT / 未合并。无 package job，历史 TEST-ONLY artifact 未交付用户。

## 2026-12-20｜Native Host 安装事务化、更新回滚与归属预检（NATIVE-HOST-INSTALL-TRANSACTION-18）

- **上一轮基线**：PR #102 HEAD \`14e0f4454e4985d9351f941b7bb17759a4eaf516\` 的 Push Run \`50651219964\` 与 PR Run \`50651223576\` 均 SUCCESS；Linux 跨模块回归、Yandex KZ 双入口/视觉入口契约、Chromium fixture、Python Guard 与 Full V4 source admission PASS；Windows Native Host source contract \`92 assertions\`、self-test、framed protocol \`30 assertions\`、卸载安全 \`25 assertions\` 均 PASS。该 Windows Runner 仍不等于用户主机实测。
- **新发现的生产风险**：旧 \`install.ps1\` 在执行 \`dotnet publish\` 前直接创建/写入 live \`NativeMessagingHost\` 目录，更新时可能覆盖现有可用宿主；未先核验现有 HKCU 注册路径与 manifest 所有权，构建失败也可能留下半成品。仅有 PowerShell parser 和静态 contract，不足以证明安装事务安全。
- **本提交的源码修复**：安装器改为同级唯一 staging 目录先构建、校验非空 exe 和 staged manifest readback；对现有 registry manifest path、安装目录、manifest name/path/exe、目录内 reparse point、并发变更和旧安装 SHA-256 做预检；通过后才将旧目录移入 backup、提升 staged 目录、写入并回读 HKCU 注册。构建失败不触碰旧安装；注册表写入/回读失败会删除新目录、恢复 backup 和原注册值；rollback 自身失败会明确报 \`INSTALL_ROLLBACK_FAILED\` 并保留 backup，不静默吞掉。
- **新增 Windows 回归**：\`tests/kz-native-host-install-safety.ps1\` 覆盖外部目录不覆盖、外部 registry path 不接管、install-root junction 和 nested junction fail-closed、dotnet 构建失败保留旧 exe/manifest/registry、注入 registry write failure 后回滚、成功更新和 staging/backup 清理；Node contract 同步增加 staging-before-live-mutation 与 registry-after-promotion 顺序断言。Workflow 已将此测试加入 Windows Job 和 PR path filter；Guard 同步固定 install 源码、contract test、新 PowerShell test、README 与 workflow Blob。
- **准入状态**：上述安装事务修复为本提交新增内容，必须等待新 Windows Runner 实际执行 \`kz-native-host-install-safety.ps1\` 并通过 Full V4 Guard；在新 Runner 成功前标记 PENDING，不把旧 Windows uninstall PASS 扩大为 install PASS。
- **交付边界**：PR #102 仍 OPEN / DRAFT / 未合并；当前 workflow 不含 package job，历史 TEST-ONLY artifact 未交付用户；不发布。

## 2026-12-20｜当前直接父 HEAD 的台账逐字节前置校正（LEDGER-CURRENT-PARENT-PREFIX-17）

- **前两次复测仍失败的准确原因**：Run `50650450979` / Linux Job `156290766932` 的 Node 与 Chromium 全部通过，Full V4 Guard 仍拒绝 ledger。再次核对 Git commit parent 后发现，上次提交仍取了祖父版本而非它的直接父 HEAD 台账。
- **本次采用无歧义构造**：本次更新前 PR HEAD 为 `0bd1e6b305a7caae433580869e36edc2a6153456`，其台账 Blob 为 `9ecb878516b91421e39ccf44b6e1a7301d806322`。新台账严格构造为“本条记录 + 该直接父 HEAD 的完整原始台账字节”，不再从任何历史 SHA 选择父内容。该直接父 Blob 必须成为新文件的完整 suffix；新记录仅在文件最前面。
- **验收门槛**：Guard 的动态表前缀/suffix 不变量仍原样执行；本条不改 Guard、不改产品源码、不降低准入阈值。等待本提交的新 Runner 对 Full V4 source admission 返回 SUCCESS 后，才恢复 Guard PASS。
- **当前状态**：历史 Run `50649461367` 的 Linux/Windows CI 仍是其精确 checkout SHA 的成功证据；历史 TEST-ONLY artifact `17374244935` 未交付用户，当前 workflow 没有 package job。PR #102 仍 OPEN / DRAFT / 不合并、不发布。

## 2026-12-20｜视觉模型、授权 API 与 105 引擎真实执行范围核验（MODEL-ENGINE-SCOPE-15）

- **统一注册规模**：`engine-registry.js` Blob `3f18cec8759d0120eac8ccd0591630369d7075d3` 登记计数 formal 105、sourceCandidates 50、excludedResearch 10、pending 40、total 145。105 是正式搜索引擎目录，不是 105 个已完成宿主验证的模型。
- **105 引擎执行矩阵**：`docs/M148D-105-ENGINE-EXECUTION-MATRIX.csv` Blob `c954d6c71057b1141aa215bfe1157f790ce5dc1b` 共 105 行；公开入口 {"ENTRY_REACHABLE":47,"NOT_PROBED":58}；hostAcceptance {"OPEN":105}；Windows Chrome 上传 {"NOT_RUN":105}；站点接收 {"NOT_RUN":105}；结果路由/解析、分页、原图、图库归属、重复上传/重复卡片、失败反例及恢复目前均 NOT_RUN。不得将注册、入口链接或 CI 合同测试推断为真实引擎集成完成。
- **可执行授权 API 范围**：`visual-v4/live-api.js` Blob `2136ae123c6a350b59d2e76358f1e0d6bcfffed0` 当前有 3 个执行适配器（adobe、vision、shutterstock）：Adobe Stock、Google Cloud Vision、Shutterstock。CI 对这些适配器运行请求/响应/权限/原图字节契约回归，不代表已提供有效供应商凭据或完成真实外部 API 调用。
- **仅审查、不直接执行的 API**：`visual-v4/api-review.js` Blob `a82a2e760978803a3c45b41738e7eb9b79c669ab` 列有 adobe、vision、shutterstock、cloudinary；Cloudinary 限定用户自有且已索引媒体库，API Secret 应留在受保护服务端，不是扩展内全网反搜执行器。该模块导出 `productionApproval:false`，审查记录不自动授予生产执行许可。
- **语义模型候选边界**：ChatGPT、Gemini、Perplexity、Claude、Copilot 目前在候选/研究目录中，属于人工或研究状态，没有对应的 live API 执行适配器；不能称为已集成的模型 API。`visual-score.js` Blob `4d1a010a7d626c00f6ce13ad8a3141ee58c512f3` 明确声明当前实现是 RGB/空间边缘/透明覆盖的本地像素相似度，不是 CLIP 或语义 embedding。
- **交叉回归边界**：Run `50649461367` 在精确 HEAD `ca3defaf71b91ca0112fd7855263bdd623366d93` 上 Linux 跨模块回归、Playwright 本地 Chromium fixture、Full V4 Guard 与 Windows Native Host CI 均 SUCCESS；该 Run 没有外部供应商真实请求，也没有 105 引擎实站矩阵回执。后续验收台账前置修正触发的 Guard Run 仍需按最新 HEAD 单独复测。
- **审核结论**：I01–I12 仍为 7 PARTIAL / 5 OPEN / 0 PASS；host/visual/independent review 未运行，三轮产品级审核未完成。此记录只澄清集成范围和证据层级，不提升任何准入状态、不启用 research 候选、不绕过供应商授权。
## 2026-12-20｜活动台账直接父提交逐字节保留（LEDGER-IMMEDIATE-PARENT-PRESERVATION-16）

- **再次精确化**：Guard 在候选提交上取 `rev-list --parents` 的直接父提交（PR merge checkout 时取最后一个父提交），而不是更早祖先。上一条修正误用了祖父提交 `3d78f615...`；本提交改用当前直接父提交 `e648f5525122ec15d2732d59b5e499a769607496` 的完整台账 Blob `63bc8346bd54a59d173c2c3322088dec1daf02c9`。
- **字节规则**：新记录只前置；父提交的整个活动台账内容（包括其动态表前后所有区段）作为不可变 suffix 原样保留。Guard 必须验证 `ledger_is_append_only` 的 prefix/suffix 两项条件；未取得新 HEAD Full V4 Guard SUCCESS 前仍不记 PASS。
- **历史失败归因**：Run `50650179056` 是 Node/Chromium 全通过、Full V4 Guard 因 ledger order 失败；后续 `e648f55...` 的修正因使用了祖父版本而非直接父版本，也不构成有效通过。当前修正针对直接父 SHA，不修改 Guard 逻辑、不降低门槛。
- **交付状态**：TEST-ONLY 历史 Artifact `17374244935` 未交付用户；当前 workflow 无 package job；PR #102 继续 OPEN / DRAFT / 未合并。

## 2026-12-20｜活动台账前置记录的父版本字节保留修正（LEDGER-PARENT-SUFFIX-PRESERVATION-14）

- **上次修正仍未通过的原因**：Run `50650179056` / Linux Job `156289732147` 的所有 Node 跨模块步骤、Chromium fixture、Python Guard self-test 均 SUCCESS；最后 Full V4 Guard 再次报 `active acceptance ledger rewrote prior history; new records must be prepended`。复核 `ledger_is_append_only` 后确认：除在动态表之前前置新记录外，还必须让父提交在动态表之后的 suffix 原样保留；不能把父提交末尾的历史记录移到动态表之前。
- **本次精确修正**：父提交 `95af46d4e9a7909985859f2a40a888bf458df775` 的活动台账 Blob `e3741b82844851aef09fcdfcffba44baab49244e` 将完整作为新文件的逐字节 suffix；本条新记录只前置在该父文件之前。这样同时满足 `current_prefix.endswith(previous_prefix)` 与 `current_suffix == previous_suffix`，不移动、不改写任何既有历史区段。
- **回归范围**：Run `50650179056` 的产品 Node / Chromium 测试均已通过，失败仅限 Guard 的台账布局不变量；本提交后必须以新 HEAD 重新执行 Full V4 Guard，未看到新 Run 的 Guard SUCCESS 前仍标 `PENDING`，不得把旧 Run 升级为 PASS。
- **交付边界不变**：历史 TEST-ONLY artifact `17374244935` 不是当前 HEAD 构建，也未交付给用户；当前 workflow 没有 package job。PR #102 继续 OPEN / DRAFT / 未合并，不发布。

## 2026-12-20｜生产脚本拼接审计与图库重试夹具依赖闭包（SCRIPT-COMPOSITION-AND-RETRY-HARNESS-03）

- **权威基线**：PR #102 \`fix/v4-host-feedback-20261207\` HEAD \`d7a6c78aa102ac212eb1722e2a88c71b5cc558d8\`，OPEN / DRAFT / 未合并。当前生产 Blob：\`background.js\` \`cea15994f3d2997ed31eb28932d9b98a8c8546e8\`；\`gallery.js\` \`4733283341da2998142a4e79f1876f61d5d19008\`；\`gallery-retry-queue.js\` \`bf85cd9882041666205fbe77d3e690452a6a6899\`；\`manifest.json\` \`8c69a2f339d3aa1667bdc88b51334adf8810cd14\`。
- **生产拼接检查**：将 \`tests/main-v4-retry-final-write-fence.cjs\` 扩展为真实 MV3 worker \`importScripts\` 顺序组合解析、后台入口连接解析、Manifest content_scripts 链解析，以及每个 HTML 页外部脚本和内联脚本按文档顺序的组合解析；检查路径越界、缺失、重复加载和跨脚本词法声明冲突。PR Runner Run \`50640419577\` / Job \`156259167958\`（HEAD \`04f58c10b6ef8609d31bfed64d82b4519656868c\`）实际执行并输出：worker imports 42、9 条 HTML chains / 115 个外部脚本、1 条 content-script chain / 2 个脚本，组合检查 PASS。该日志未单独打印 inline script 数量；当前源码测试已包含 inline 组合解析，但需新 HEAD Runner 再确认。
- **失败归因｜TEST_FIXTURE**：Run \`50640233664\` / Job \`156258564265\`（HEAD \`58ba27f80bc8daf86d7e0a59c0fb5cf1a831ba79\`）在 Page extraction step 执行了生产拼接 PASS 后，图库重试 12 例仅 1/12 通过；日志根因是隔离 harness 漏载生产 \`shouldAutoUploadLocalImage\`。Run \`50639954742\` 对应更早夹具也暴露 \`persistQueuedDownloadAudit\` 缺失。现已把 \`shouldAutoUploadLocalImage\` 纳入 retry harness，并让 PDF 资源下载 fixture 使用生产 \`persistQueuedDownloadAudit\`、\`reconcileDownloadAuditItem\`、\`scheduleDownloadAuditReconciliation\` 的真实源码闭包和故障注入依赖；不是据此修改生产业务行为。
- **图库页面队列夹具**：Run \`50640419577\` 的 Bookmark / learner / gallery step 失败，首因是 \`tests/main-v4-gallery-generation-joint.cjs\` 的 retryEngine harness 漏注入 \`galleryRetryQueue\`，导致 6 个 retry case 报 \`galleryRetryQueue is not defined\`，该步骤合计 30/41 PASS。现已改为使用真实 \`gallery-retry-queue.js\` 的 \`create()\`，提取并执行 \`gallery.js\` 的真实 \`onChange\` 回调，且等待指定 task/generation 队列 idle 后断言 UI 状态；测试 Guard tuple pin 已同步。
- **当前精确身份**：\`tests/main-v4-retry-final-write-fence.cjs\` \`01e4cecb106309831aa1dc43cdfccc4c530aeebb\`；\`tests/main-v4-gallery-generation-joint.cjs\` \`3ea78b327cac1766077c8ee546677abe6a167e8a\`；\`tests/main-v4-concurrent-engine-recovery.cjs\` \`cbc6dcfa2735981279d1b5ebc471e283465637f2\`；\`tests/main-v4-bookmark-dispatch-current-joint.cjs\` \`2b9b5650c9e23ed829ba27367b06b6772fdbed3a\`；Guard \`tools/main_integration_guard.py\` \`ea8f20d10098ee03431b4206293027549f532faa\`。相关 Guard pins 已回读匹配。
- **最新 Runner 状态**：当前 HEAD 的 PR Run \`50640684955\` 与 Push Run \`50640681112\` 在本次回读时仍无已分配 Job（Jobs=[]），因此对上述最新夹具修复及 inline script 组合检查标 \`PENDING / CI_NOT_EXECUTED\`，不能记 PASS。当前 HEAD 的主 Initial Admission Push Run \`50640679935\` 仍 failure / zero jobs / zero artifacts；这是 workflow/job scheduling 级阻断，不是产品测试失败。Windows Chrome、真实站点、下载目录原图字节回读及七界面视觉验收仍 NOT_RUN。
- **反模式归类**：ANTI-FAIL-06 / 15（区分夹具缺失与产品缺陷、按真实 Manifest/页面装载补齐 fixture）及 ANTI-FAIL-19（以精确 HEAD、Job、Runner、Steps、日志确认实际执行）。\`NEW_ANTI_PATTERN=NONE\`。本项保持 \`PATCH_READY / PENDING_RUNNER\`，不得升级 VERIFIED / CLOSED。

---

## 2026-12-20｜持久化任务队列完成态防旧写入复活（PERSISTENT-QUEUE-DONE-TERMINAL-FENCE-01）

- **根因｜STATIC_PROVEN**：`persistent-task-queue.js` 的通用状态机曾允许 `done → running`，没有要求批任务重试或图库恢复的显式授权。旧 worker / 延迟镜像写入可以将已完成的 advisory queue entry 重新标为运行中；原有测试只覆盖 cancelled batch 的显式重试，没有覆盖 done 终态复活。
- **生产源码整改**：将 `done` 的普通后继收紧为仅 `done`；保留 `cancelled → running` 的显式 batch retry、`done → interrupted` 的显式 gallery recovery，其它任务种类不能借通用 upsert 重开完成态。IndexedDB 权威任务不回滚，队列索引仍按原有读回契约失败关闭。
- **回归补强**：`tests/main-v4-concurrent-engine-recovery.cjs` 新增 batch/gallery/resource/visual-review 四类完成态，逐类注入同 ID、同代次的迟到 running 写入；均要求 `PERSISTENT_QUEUE_TRANSITION_REJECTED`，并回读确认状态仍为 done。测试接入既有 Node 20 CI 步骤，没有新建并行 workflow。
- **精确 Blob / Guard**：`persistent-task-queue.js` `d14409fa7be1a99abd64a16d30d96138103add49`；`tests/main-v4-concurrent-engine-recovery.cjs` `e24befc5cf84d5d2cc25d82c29a6e415010aaf24`；Guard `tools/main_integration_guard.py` `0e87db6c9b71677fe1d0fd835bf9f4d05e0717c7`。Guard 将该跨模块回归加入持久化队列模块授权映射，并与 background / task-db 的现有引用同步。
- **原生 CI 证据**：PR Run `50633950372` / Job `156238885031` 与 Push Run `50633947584` / Job `156238848368`，同一 HEAD `41234a9835a625439500f85d199b962992ee97d9`，各 1 Job / SUCCESS；`Task database transaction completion and batch generation fences`、下载专项其余 Node 回归、Guard self-test 与完整 `python tools/main_integration_guard.py HEAD` 均 PASS，Guard 输出 `admission: PASS`、`append_only: true`。两次 Run 均无 artifacts；专项 workflow 已移除自动 TEST-ONLY ZIP 构建/上传步骤。
- **验收边界**：这是任务队列状态机与下载证据专项的原生 Node / Guard 证据，不代表普通网页采集、分页恢复、详情页实站关联、全量 V4 功能、七界面视觉或 Windows Chrome 宿主验收完成。主 `main-v4-initial-admission.yml` 在本分支 Push Run `50633946065` 为 Jobs=0，归类 `CI_NOT_EXECUTED / NOT_RUN`；不以专项 CI 替代全量 Chromium / Windows 验收。未打包、未合并、未发布。
- **Skill 预检**：Software Development Audit V1.11.9 / main `9cf9509960799cb5d0280c24a4725c6d07441aa3`；ANTI-START-01/02/04/05/11/17/18/21、ANTI-FAIL-03/04/07/09/13/19；NEW_ANTI_PATTERN=NONE。



## 2026-12-20｜下载证据专项 CI、全量源码 Guard 与 TEST-ONLY 包身份回执（RUN-50632542241）

- **PR 分支 HEAD**：`237bcf2c9433c5d25e43e33b4dd91d954487c03e`；PR #102 仍 OPEN / DRAFT / TEST-ONLY。PR workflow 使用 GitHub 合成 merge commit `6b33d088e46c9eb01c7a9f11e251bb7707c228f8`（merge base `c96974d8703c285e40ed97ff960b95d31dddfc03`），Tree `2768cf13ac26e595b756d468dced2a1b442b0207`；该 merge commit 不是 PR 已合并的证明。
- **原生 Runner**：PR Run `50632542241`（Run 150）与 Push Run `50632538828`（Run 149）均 SUCCESS，各有 1 Job；PR Job `156234411663` 的 14 个业务步骤全部 PASS。覆盖 generation-scoped 去重/Worker 恢复、下载账本原子事务/原图字节验证、原图 SHA-256/质量证据、共享实时磁盘回读/清理签名、任务恢复/图库来源链、任务 DB 事务/批次代次 fence、下载清理竞态、Guard self-test 与完整 `python tools/main_integration_guard.py HEAD`。
- **全量源码准入**：Guard 对该合成 merge HEAD 返回 `admission: PASS`；精确 V4 文件 481 项、候选文件 1,053 项、active ledger `append_only=true`。同一 Runner 随后构建并核验 exact-source TEST-ONLY ZIP；runtime 206 文件、163 项引用检查、ZIP CRC 与逐文件字节回读 PASS。
- **包身份**：source commit `6b33d088e46c9eb01c7a9f11e251bb7707c228f8`；ZIP SHA-256 `ae53a48a0fc484d28ac4e3bf89f571290e9a38f43ee27ab4fe246ebe8e77dcb0`；大小 9,026,099 bytes。Actions artifact `17368184688`，外层 artifact digest `c2a174492cc45330c6561f0cc2ecb83a6ab74554c88bf515ba1ef8c6eca88858`，保留至 2027-01-03 13:40:55Z。
- **重要边界**：这次 focused Runner 与完整 source admission Guard 通过，不等于完整 V4 功能验收；主 `main-v4-initial-admission.yml` Push Run `50632537517` 仍是 Jobs=0 / Artifacts=0，不能计为测试失败或通过。Windows Chrome 安装/升级、真实下载文件落盘/删除/改名、本机 SHA-256 对照、普通网页真实分页恢复/跨会话持久化、详情页关联实站样本、七界面人工验收及独立审查仍 NOT_RUN。host_acceptance=NOT_RUN、functional_acceptance=NOT_RUN、release=BLOCKED；不合并、不发布。

## 2026-12-20｜下载事件监听器 patch 词法遮蔽造成 TDZ（DOWNLOAD-AUDIT-ONCHANGED-PATCH-TDZ-01）

- **真实失败证据**：Node 20 PR Run `50630192431` / Job `156227087871`，下载去重/Worker 步骤日志：`Cannot access 'patch' before initialization`；随后事件回归断言浏览器当前 complete 应落为 completed，实际仍为 queued。
- **根因**：onChanged 外层 `const patch=extractDownloadDelta(delta)` 被异步 IIFE 内同名 `const patch` 遮蔽，导致前置 `const evidence={...patch}` 命中 TDZ。
- **生产修复**：内层最终投影重命名为 `reconciledPatch`，写入与 alarm 条件统一使用新名称；保留外层事件快照、Chrome 当前状态回读及终态保护。
- **回归与 CI**：`tests/cross-module-storage-download-regression.cjs` 保留“事件 delta 与当前 DownloadsItem 状态冲突时以当前状态为准”的原断言。后续 harness 装配问题也已修正；Run `50631559910`，PR Node 20 focused workflow，1 Job completed / SUCCESS；下载去重、原图字节、SHA/质量、磁盘回读、任务恢复、任务 DB 事务、清理竞态与 Guard self-test 全部步骤 PASS。
- **精确 Blob**：background.js `6dda898a38496cfcd766f1f1bdbd4304d1ce8c86`；跨模块回归 `930fe325fa76a963c1320b7768b35d0b351e9d6f`；Guard `9cc847823dddd2c462dab53275d4361dd8db68d7`。
- **边界**：该 Runner 仅证明下载证据链与 Guard self-test；完整 V4 source admission、真实 Chrome MV3 与 Windows 文件系统实机仍需独立验收。PR #102 OPEN / DRAFT / 未合并 / TEST-ONLY。

## 2026-12-20｜下载事件并发回读按 downloadId 单调收敛（DOWNLOAD-AUDIT-SEARCH-ORDER-CAS-04）

- **根因｜原生 CI 反例 + 源码确认**：同一 downloadId 的多个 `chrome.downloads.search()` 可并发完成且回包顺序与发起顺序不同；旧的 interrupted/in_progress 查询可能在较新的 completed 查询之后才进入串行账本写队列，造成旧浏览器快照覆盖新状态/字节证据。仅串行写入不能保证读取顺序。
- **生产源码整改**：`background.js / searchDownloadAuditItem` 为每个 downloadId 分配单调 search epoch；只有当前最新 epoch 的查询结果可交付调用方，迟到旧查询以 `DOWNLOAD_AUDIT_SEARCH_SUPERSEDED` 拒绝。旧事件遇到 superseded 只保留 `reconciliationPending`，不再提交旧状态、失败原因或字节信息；由周期协调器重新回读当前 Chrome 状态。超时、Worker 恢复与原有 terminal 状态保护保持不变。
- **回归**：`tests/cross-module-storage-download-regression.cjs` 注入同一 downloadId 的两次查询，后发起 completed 先返回、早发起 interrupted 后返回；要求最终账本保持 completed 且保留最新 bytesReceived。并保留 MV3 alarm、快速完成、审计准入重试、失败取消、单飞协调器等回归。
- **精确 Blob**：`background.js` `6dda898a38496cfcd766f1f1bdbd4304d1ce8c86`；跨模块回归 `930fe325fa76a963c1320b7768b35d0b351e9d6f`；Guard `tools/main_integration_guard.py` `e8a4efc6d8290e9937095d09648b0db1ff471ffb`。
- **原生 PR CI**：Run `50631331410`，事件 `pull_request`，Node 20，1 Job `download-evidence-regression` completed / success；去重与 Worker 恢复、下载账本原子事务与原图字节核验、SHA/质量证据、共享磁盘回读、任务恢复/图库来源证据、任务 DB 事务、下载清理竞态、Python Guard syntax/self-test 全部步骤 PASS；Artifacts 0。Run head `e5ed888dedee01cfb7c4b9654c29b0fe8afd5a9c` 与记录前核对的 PR head 一致。
- **验证边界**：本次原生 PR Runner 为 PASS；Python Guard 仅执行 workflow 中 syntax/self-test，完整 `python tools/main_integration_guard.py HEAD` 的全 V4 source admission 仍需单独执行。真实 Chrome MV3/Windows 文件落盘 SHA-256、文件删除/改名、跨页面实机恢复仍 NOT_RUN。PR #102 继续 OPEN / DRAFT / 未合并 / TEST-ONLY。

## 2026-12-20｜下载磁盘探针超时不得提前释放跨页全局槽（DOWNLOAD-DISK-PROBE-TIMEOUT-LEASE-02）

- **根因｜STATIC_PROVEN**：上一轮全局 Web Lock 包裹的是超时包装 Promise，而不是底层 `chrome.downloads.search()` Promise。若浏览器 API 调用超过调用方超时仍未 settle，超时包装会先 reject 并释放 Web Lock；底层请求仍在飞行，另一扩展页面即可重新占用该槽并发起新查询，导致真实未完成查询数超过六槽预算。
- **生产源码修复**：Web Lock 现在覆盖底层 Chrome 查询 Promise；调用方超时在锁外观察，超时后立即将本次结果标为 unknown、释放账本 probe lease，但底层查询未 settle 前仍持有全局槽。排队请求超时后通过取消标记禁止在槽稍后释放时启动迟到查询。Chrome API 永不返回时对应槽持续占用，优先保证并发上限而不伪造释放。
- **反例回归**：两个独立页面共享锁，令第一页 6 个底层查询持续 pending；确认调用方超时后第二页面不启动查询；释放底层 Promise 后，已超时的排队请求也不得迟到启动。原有正常双页并发、上限 6、超时 unknown、代次/CAS/审计回归保留。
- **精确 Blob**：生产 `download-disk-evidence.js` `865ee3ce32e1dc873302d6b138540c89fa54b481`；回归 `tests/download-disk-evidence.cjs` `95cc7ff85cfd3ad92fe0510143446a99b563f435`；Guard `tools/main_integration_guard.py` `b155a0f2d2c3f0cc344fcbf7b5ea52f77e50e6f9`。
- **验证边界**：PR Run `50630979036`（HEAD `41737feb7310fec462c782197e7e9ef071eb9ba5`）Node 20 focused workflow 1 Job / SUCCESS；跨页面 in-flight timeout fence、超时占槽、迟到排队取消与 CAS 回归 PASS；Python Guard `py_compile` / `--self-test` PASS。真实 Chrome MV3 多页面与 Windows 实机仍 NOT_RUN。PR #102 继续 OPEN / DRAFT / TEST-ONLY。

## 2026-12-20｜任务中心与质量页磁盘探针共享全局并发槽（DOWNLOAD-DISK-PROBE-GLOBAL-SLOTS-01）

- **根因｜STATIC_PROVEN**：共享磁盘回读器虽将每次 refresh 的 worker 数限制为 6，但任务中心和质量页在不同 extension page context 中可同时各启动 6 个 worker；账本行级 lease 只保护同一 attempt 的提交权，不限制不同 attempt 的 Chrome Downloads.search 总并发，因此跨页合计可能达到 12。
- **生产源码整改**：download-disk-evidence.js 使用同一 extension origin 的 Web Locks 创建 6 个全局 probe slot；每个 Chrome 下载查询在持有 slot 期间执行，所有页面共享预算。单次 refresh 仍最多 6 个 worker；无 Web Locks 的测试/旧环境保留本地有界路径，账本锁仍负责数据一致性。
- **回归**：tests/download-disk-evidence.cjs 并发启动两个独立 ledger/page refresh，各 6 条记录，使用共享 Web Lock 模拟器验证总活动查询大于 1 且始终不超过 6；既有 50 条上限、超时、失败隔离、代次与 CAS 回归保留。
- **精确 Blob**：download-disk-evidence.js ab657f3556e65572146d8eeb0ac7436ae385bec1 → f36b8b2ff2e6dda360062965ebd2e63dfd869d27；测试 cda83ef8d1c200c4422abb3305fd98daea5a469a → 7fa0f443519f0150d273344d2aaa38a246eb1a9b；Guard d658633b19cc06b9d3ef86c8d92ea0fc841ce0ad。
- **验证边界**：PR Run `50630979036`（HEAD `41737feb7310fec462c782197e7e9ef071eb9ba5`）Node 20 focused workflow 1 Job / SUCCESS；两个 extension-page context 的全局六槽预算及底层查询 pending 超时反例 PASS；Python Guard 自检 PASS。真实多标签页 Chrome MV3 并发观测与 Windows 实机仍 NOT_RUN。Skill V1.11.9 / ANTI-FAIL-07/09/19；NEW_ANTI_PATTERN=NONE。

## 2026-12-20｜下载审计单飞协调器与批次执行器分离所有权（DOWNLOAD-AUDIT-RECONCILE-LOCK-OWNERSHIP-04）

- **根因｜STATIC_PROVEN + deterministic regression**：reconcilePendingDownloadAudits() 与 reconcilePendingDownloadAuditsPass() 共用并互相覆盖同一个 downloadAuditReconcilePromise。批次函数在内部设置并清空外层单飞 Promise，导致 owner 生命周期不由单一协调器控制；外层循环最后一轮及最终释放窗口收到的新请求可能被清除而不再触发下一轮。
- **生产源码整改**：批次执行器改为纯 pass，不再读写全局 single-flight promise/request；外层协调器独占 Promise，使用运行实例身份检查清理，防止旧 finalizer 清除新 owner；最终释放前再次检查迟到请求并补建周期 alarm。原有 100 条游标批次、6 worker、3-pass 上限、单项失败隔离与 1 分钟恢复 alarm 不变。
- **回归**：tests/cross-module-storage-download-regression.cjs 保留“扫描快照后新增任务”的真实队列回归，并新增 pass/owner 分离静态契约及 microtask 注入：在最后一轮和 finalizer 窗口注入 join，要求三轮上限不变且额外 alarm 被安排。
- **精确 Blob**：background.js 449939adefd6196c65264988e56a0fdf4ffa4574 → 8c0cbde7626c22b4516232d9749c135051791077；跨模块回归 0fbeda2b5a74e0cec2737846043b97d13a441618 → 573ba52413d63a9c65061943656a3333b54cb6cb；Guard 3b9cf4908e5d6e6ee6ba81e7c24c8811b037515c。
- **验证边界**：CJS 语法解析 PASS；原生 Node/PR Runner 待新 Commit 结果。Chrome MV3 service-worker 重启/Windows 实机仍 NOT_RUN。Skill V1.11.9 / ANTI-FAIL-03/07/09/19；NEW_ANTI_PATTERN=NONE。

## 2026-12-20｜补齐视觉与抽取变更的精确准入映射（GUARD-V4-PRESENTATION-EXTRACTION-05）

- 真实失败证据：PR #102 的原生 Node/Runner 已通过下载代次、下载账本、原图 SHA-256、共享磁盘回读及任务恢复测试；Guard 随后报告 diagnostics.js、gallery-sidebar-layout.css、options.css、tests/v4-r13-extraction-dom.py 四项 V4 路径缺少授权映射。
- 源码处理：diagnostics.js 的当前差异删去了历史独立故障估算及“本次操作故障”区分，造成诊断信息降级；恢复固定 SOURCE Blob 1f54503d580f9e1f0df5638e3d7621e820fd1551。保留六个核心图库动作的 2×3 布局、独立搜索/证据维护区，以及 options 全局任务管理器布局；补上对应 UI/任务管理回归。保留 R13 抽取测试对当前 async extraction 入口的适配，并将其自身精确 Blob 纳入 Guard。
- 精确身份：gallery-sidebar-layout.css 19ae54afc21dcd7f3335c79d9dc50bbba6ade821 → 7ee52d0694d5c1511a049e5d2582a341d0c4f40f；options.css bb3be365aa6737c72512984c6076fe46566a3bf1 → 829033e5e77786f44bf43eb8e6ab889dd7ad4a84；tests/v4-r13-extraction-dom.py 8d0409ffa9dc16a9548a1c932875c86eb652c6a3 → fc18eda6b78cb8b79bb51b244e8376b4a5c15e72。诊断 UI 回到固定 SOURCE Blob。
- 回归：tests/diagnostic-bugchain.cjs 锁定历史故障与本次操作故障分离；tests/main-v4-visual-entry-completeness.cjs 锁定六按钮及独立搜索/证据维护布局；tests/global-search-task-manager.cjs 锁定任务、优先级和 job 层级样式；R13 浏览器抽取测试继续由现有 Chromium workflow 执行。所有测试引用与 Guard/Supplemental pins 在同一提交同步。
- 验证边界：四项准入差异已完成精确身份核对：diagnostics.js 与 SOURCE Blob 1f54503d580f9e1f0df5638e3d7621e820fd1551 完全一致；gallery-sidebar-layout.css 7ee52d0694d5c1511a049e5d2582a341d0c4f40f、options.css 829033e5e77786f44bf43eb8e6ab889dd7ad4a84、tests/v4-r13-extraction-dom.py fc18eda6b78cb8b79bb51b244e8376b4a5c15e72 均与 Guard AUTHORIZED.after 精确匹配。Run 50630979036（PR HEAD 41737feb7310fec462c782197e7e9ef071eb9ba5）Node 20 focused Runner 与 Python Guard syntax/self-test PASS；这不是 full Guard HEAD PASS。main 分支当前 main-v4-initial-admission.yml 的 job if 仅允许 integration/v4-convergence，PR #102 的 fix/v4-host-feedback-20261207 不满足该条件，故全量 admission job 未执行，full Guard HEAD 仍 NOT_RUN。Windows 实机与七界面视觉验收仍 NOT_RUN。Skill V1.11.9 / ANTI-START-17、ANTI-FAIL-19、K2.2；NEW_ANTI_PATTERN=NONE.

## 2026-12-20｜下载去重、审计、原图字节与质量历史统一链原生 PR CI 回执（DOWNLOAD-CONSISTENCY-NATIVE-CI-20261220）

- **PR / 源码身份**：PR #102，base `c96974d8703c285e40ed97ff960b95d31dddfc03`，本记录写入前已核对源码 HEAD `b10752040edf81d07e0436819bb5644e20058eab`，PR 与分支 HEAD 一致，OPEN / DRAFT / 未合并 / TEST-ONLY。
- **核心源码 Blob**：background `449939adefd6196c65264988e56a0fdf4ffa4574`；download-ledger `7fcf6c7eaa4db95b3d3702f5034a9c1448b7cbf1`；download-disk-evidence `ab657f3556e65572146d8eeb0ac7436ae385bec1`；quality-core `e9f68ce64378a571f40fceb532e7865d5de044b1`；quality-manager `3c0492c4bf3e6b709493338623866171e0a5e413`；gallery-quality `b0f12a7987d3aa073aab2547cdeb1874af530333`；gallery `4733283341da2998142a4e79f1876f61d5d19008`；tasks `f974dcda3174a038d86c3f10ace712f9177b6743`；tasks.html `84b4481c341722e57e44378e1ec22e7f72676e18`；gallery.html `153f93447e496b08c00102dff939f294f6ea5241`。
- **回归 / CI Blob**：跨模块去重、Worker 恢复与轮转 `0fbeda2b5a74e0cec2737846043b97d13a441618`；下载账本原子事务与原图字节核验 `e78b7c27f8f12361e5e06bedd5db9921306b0b92`；SHA/质量历史 `8118fe0904f6fa21674f1e14bc1797f7123a0780`；实时磁盘证据 `cda83ef8d1c200c4422abb3305fd98daea5a469a`；任务恢复来源链 `229e1b69fcae6240e6e2f4d54084bb26c79be831`；focused PR workflow `740b8680f49d19c8a4b2621dcdad3c0e0a7f2b61`；Guard `6bfe6a9384f9d2aaf257a4f4f1aff698870640f9`。
- **原生 CI 结果**：Run `50621268837`，事件 `pull_request`，Node 20，1 Job，completed / success，Artifacts 0（TEST-ONLY）。五组 CJS：去重/Worker/alarm、下载账本原子事务、SHA/质量、实时磁盘证据、任务恢复/图库来源全部 PASS；Python Guard `py_compile` 与 `--self-test` PASS；日志含 64 条 PASS 行。不是 V8 模拟结果。
- **测试装配修复**：修正 background 分段 VM 测试对完整脚本后置提升函数的装配；补齐有效 task generation；启动恢复异步任务 join 与公平轮转 fixture 隔离；恢复下载 search mock、注入 clearTimeout；原子账本 mock 初始化 meta store、durableAudit 和 ledger migrate，并提供真实 actual bytes 字段。严格生产断言未被跳过或放宽。
- **一致性链现状**：下载去重使用摘要 + taskId/resultId 元组 + taskCreatedAt + 状态白名单；中断记录允许同代次重试，活动/完成记录阻止重复。原图 SHA-256 / byteLength 与 photo evidence ID 绑定 attempt 和 verified-pass 回执；回执写入检查原图 SHA、真实性声明、contentHashStatus 和字节长度。任务恢复与质量历史共用实时磁盘读取器，最近 50 条、并发上限 6，失败/超时/非终态/代次竞争/窗口外均为 unknown；历史核验回执与当前磁盘状态分离。
- **全量 V4 准入边界**：focused PR workflow 只验证本条下载证据链与 Guard 自检，不冒充全量 V4 准入。最近一次 full Guard HEAD 尝试 `50620949135` 曾被未授权并行变更阻断，报告路径为 `diagnostics.js`、`gallery-sidebar-layout.css`、`options.css`、`tests/v4-r13-extraction-dom.py`；这些路径仍在当前树中，但未纳入当前下载链授权映射。全量 Guard HEAD 尚未 PASS，不能据 focused CI 推断整体 PR 已获准。
- **工作流边界**：原 `main-v4-initial-admission.yml` Push Run `50621264988` 为 Jobs 0 / Artifacts 0，不计通过；新增 focused PR workflow 已取得真实 Runner 并成功。Chrome 真实 IndexedDB/Downloads API、Windows 扩展安装升级、文件落盘/删除/重命名与本地 SHA 对照仍 NOT_RUN；未生成安装包，不合并、不发布。

## 2026-12-20｜统一修复 Guard supplemental test pin 漂移（GUARD-SUPPLEMENTAL-PIN-DRIFT-04）

- **真实 CI 证据**：PR #102 的 Run `50619898488`、`50620230998`、`50620310544` 均已分配 Runner 并执行 Node/Guard 步骤；在 Guard self-test 中依次暴露 `wf-hd-background-dom.py`、`gallery-retry-queue.cjs`、`main-v4-m151-identity-compat.cjs` 的旧 supplemental pin。后续对当前 HEAD Git Tree 与 Guard 所有 path/blob 引用做全量差分，另发现 4 个仍漂移的 pin。
- **根因｜STATIC_PROVEN**：Guard 主授权映射与 `PINNED_FILES` / supplemental pin 存在多份独立 Blob 记录；并行模块更新测试后，部分映射未在同一提交同步，导致 Guard self-test 每次只暴露第一个 stale pin，修一个后又暴露下一个。
- **集成整改**：按当前 HEAD Git Tree 对 Guard 中所有显式 path/blob pin 做差分；一次性修正 `tests/main-v4-visual-entry-completeness.cjs`、`tests/ad-chromium-page-extraction.py`、`tests/yandex-kz-dual-engine-contract.cjs`、`tests/m144-workflow-single-trigger.cjs` 四项剩余 stale SHA。已由其他并行提交修正的 `wf-hd-background-dom.py`、`gallery-retry-queue.cjs`、`main-v4-m151-identity-compat.cjs` 保留最新值。
- **防复发**：下一轮 Guard self-test 通过后，仍需确认所有 path/blob pins 与该提交 Git Tree 的全量差分为零；Guard 不得仅靠单个错误逐项修补。
- **后续历史准入复测**：Run `50620475763` 已通过 Guard self-test，但精确源准入暴露 `tests/r15-s63-r12-site-pagination-policy.cjs` 的 `before=None` 与固定 SOURCE commit 中既有 Blob 不符；后续提交修正该 before，Run `50620614097` 又暴露 `tests/wf-hd-background.cjs` 同类 baseline 错误，当前 HEAD 已修正，两项 baseline 差分现为 0。随后对 `AUTHORIZED.after` 与当前候选 Git Tree 做全量差分，发现并同步修正 `diagnostic-bugchain.js`、`popup.js`、`options.html`、`options.js`、`manifest.json`、`gallery.css`、`adapters/visual-entry.js` 七项 after SHA 漂移。
- **验证边界**：当前 Guard 与固定 SOURCE 的 before 差分为 0，候选 after 差分在本提交后需再次核对；完整 PR Runner 尚待执行。Windows Chrome 与七界面宿主验收不因 Guard 通过而升级。Skill V1.11.9 / ANTI-FAIL-19、K2.1；NEW_ANTI_PATTERN=NONE。

## 2026-12-20｜下载审计单飞合并不得丢失扫描快照之后的新任务（DOWNLOAD-AUDIT-RECONCILE-COALESCED-QUEUE-02）

- **真实失败证据**：PR #102 / Node 20 Runner Run `50619178751`，Job `156192704863`，步骤 `Generation-scoped deduplication and Worker recovery`。原生 `node tests/cross-module-storage-download-regression.cjs` 在公平轮转用例失败，日志显示 `firstBatch.length` 实际 0、预期 100；Runner、Node 20、step 与可读日志均已确认，不是零 Job。
- **根因｜STATIC_PROVEN**：MV3 alarm/startup 与下载准入可并发调用 `reconcilePendingDownloadAudits`。原单飞实现对活跃 Promise 直接返回，后续调用方即使在首个 IndexedDB 列表快照之后新增 queued/pending 记录，也只等待旧扫描，不触发新快照；新记录可能延迟到下一周期，启动回调与公平游标测试也因此产生竞态。
- **生产源码整改**：单飞期间的后续调用置位 `downloadAuditReconcileRequested`；当前有界扫描结束后最多再执行两个补偿 pass，重新读取权威 IndexedDB 队列。仍有并发请求时保留 recurring alarm，避免无界循环。每 pass 原有 100 条上限、6 路并发、游标轮转及逐项失败隔离不变。
- **回归补强**：扩展 `tests/cross-module-storage-download-regression.cjs`，延迟首个队列快照并在快照后新增 queued 记录，验证 coalesced 调用触发后续 pass 并完成该记录。
- **精确身份**：background.js Blob `449939adefd6196c65264988e56a0fdf4ffa4574`；cross-module regression CJS Blob `00cdb389901f3ac48a54180b5ba8e351cf4ad270`；Guard 同步精确替换授权 Blob。继续使用既有 Node 20 PR workflow。
- **验证边界**：原始失败为真实 CI 执行；本修复后的原生 Node/PR Runner 重跑待取得。Windows Chrome 宿主仍 NOT_RUN。Skill V1.11.9 / L2、ANTI-FAIL-19；对单飞队列契约按 ANTI-FAIL-17 做影响域复核；NEW_ANTI_PATTERN=NONE。

## 2026-12-20｜分页签名轮换时强制刷新主高清候选（SEARCH-CONTINUATION-FRESH-CANDIDATE-02）

- **根因｜STATIC_PROVEN**：分页资源身份已按签名剥离后的 canonical URL 去重，但 `joinProvenance` 的早退条件只比较来源页和候选数组。若候选数组已包含新 URL、主 `originalCandidateUrl` 仍指向旧签名 URL，后续页再次返回新签名时会被判为“无变化”并保留已过期的主下载地址。
- **生产源码整改**：合并时独立比较并刷新与既有资源 canonical identity 一致的 `originalCandidateUrl` / `originalUrl`；候选数组与来源页即使完全不变，也不能阻止主抓取 URL 更新。资源身份改为只接受规范化后的 HTTP(S) URL 或 data:image，畸形 URL、非 HTTP(S) scheme 和 URL 内嵌凭证不再以原始字符串进入去重及 replay fingerprint。
- **回归补强**：扩展 `tests/r15-s63-r12-site-pagination-policy.cjs`，新增“候选数组不变但主签名轮换”的反例，以及 javascript:/畸形 URL/用户密码 URL 的身份拒绝。
- **集成身份**：search-continuation.js Blob `bf381e520c502051261004d0cacab0e8aff4a306`；分页策略 CJS Blob `dbdc9ab3c5ac5f0ef3f4aa05fa39b994b41283e7`；Guard 同步替换上述精确 Blob 授权与 PIN；既有 `main-v4-initial-admission.yml` 已执行该 CJS，无需新增并行 workflow。
- **验证边界**：本次源码与测试的定向运行尚待原生 Node/PR Runner；不把静态读取、工具侧逻辑推演或零 Job Actions 记作通过。PR #102 仍 OPEN / DRAFT / TEST-ONLY。

## 2026-12-20｜下载去重与质量历史按任务代次隔离（DOWNLOAD-TASK-GENERATION-IDENTITY-01）

- **根因｜STATIC_PROVEN**：图片下载锁与持久化去重身份原先只按 `taskId + resultId`，忽略图库任务的 `taskCreatedAt` 代次。同一 taskId 在新一代任务中复用时，旧代次 `completed` 记录会错误阻止新代次下载；质量历史的 `logicalKey` 也会把同一哈希的不同代次归并，混淆下载次数、验证结果和原图 SHA-256 归属。
- **生产源码修复**：`queuedAudit.taskCreatedAt` 现在统一复用 `downloadTaskGeneration()` 写入规范整数；数字字符串不会在去重时识别为有效代次、落盘时却被降成 0。工具侧完整 `downloadImages()` 函数 harness 已验证数字字符串 `100` 最终落盘为整数 `100`，并保留 64 位旧兼容 identityHash 与 verified-original 字段。`background.js` 新增严格 `downloadTaskGeneration` 规范化（安全正整数与数字字符串），活动锁 key 改为 `[taskId,generation,resultId]`；持久化 `identityHash` 保持旧算法稳定以兼容历史，重复判定另比较代次；两个已知且不同的正代次互不阻断；任一方缺少代次的旧记录按歧义处理并保守阻断，避免历史记录被误判为新任务。`quality-core.js` 的下载历史 `logicalKey` 将规范化代次作为独立维度，同代次仍合并，不同代次隔离；进一步发现显式存在但非法的 `taskCreatedAt`（null/undefined 字段值、空串/空白、boolean、0/负数、小数、非有限数、超安全整数、非法字符串）原先被折算为 0，可能混入缺失代次的 legacy 组。现将显式损坏代次按 `unconfirmed-attempt + download ID` 单独隔离；只有字段确实缺失的旧记录仍使用 legacy generation 0，兼容旧历史而不混合损坏身份。
- **回归与接线**：`tests/cross-module-storage-download-regression.cjs` 增加同代次去重、不同代次放行、同一新代次并发锁、缺代次旧记录保守阻断、数字字符串兼容；`tests/quality-core-sha256.cjs` 增加同代次合并、不同代次分组隔离、legacy 无 hash 行隔离，以及 14 类显式非法代次逐条隔离、真正缺失代次仍按 legacy 规则合并。两项 CJS 均已接入既有 `main-v4-initial-admission.yml`；Guard 对 background/quality-core 与两份测试 Blob 精确 pin。
- **精确身份**：background.js 24cc59e70629b2714db4304716adb961d3dc328a；quality-core.js e9f68ce64378a571f40fceb532e7865d5de044b1；cross-module test 79e3b47b3f6086b8a6aa1050e47e70c78538be6b；quality-core SHA test 8118fe0904f6fa21674f1e14bc1797f7123a0780；workflow e2c3509bd8440f5b519b4b98cf8c91ee5c870ec0；Guard 1911bf72fc5f1b8845e1f15493fbe80099f2c2f1。
- **本轮定向验证**：4 个 JS/CJS 文件语法解析 4/4 PASS；从实际 background.js 提取的下载身份函数 V8 harness 9/9 PASS；从实际 quality-core.js 执行 `quality-core-sha256.cjs` 的 V8 兼容 harness 6/6 PASS。V8 harness 使用工具侧兼容垫片/确定性摘要 mock，不冒充原生 Node、真实 IndexedDB 或浏览器下载。
- **CI/宿主边界**：新增 14 类显式非法代次的 V8 定向回归全部拒绝，字段确实缺失的 legacy 记录仍按旧兼容规则合并；完整 CJS 仅做语法解析，未冒充原生 Node 执行。Push Run `50616462878` completed/failure，但 Jobs=[]、Artifacts=[]，归类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不是测试失败也不是通过；PR event runs=[]。原生 Node 完整 CJS、Python Guard、Chromium/Playwright、真实 CDN 下载与文件 SHA-256 回读、Windows Chrome 均 NOT_RUN。PR #102 保持 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布。Skill V1.11.9 / ANTI-START-18、ANTI-FAIL-19、K2.1；NEW_ANTI_PATTERN=NONE。当前工具无真实子代理 spawn 能力，本轮单 Agent。

---

## 2026-12-20｜下载原图 SHA-256 质量核验回归正式接入（QUALITY-CORE-SHA256-REGRESSION-WIRING-01）

- **根因｜STATIC_PROVEN**：`quality-core.js` 已实现本地文件 SHA-256 与原图 `verifiedOriginalSha256` 精确比较、缺失本地哈希/基线失败关闭、预览文件不冒充来源真实性；`tests/quality-core-sha256.cjs` 已覆盖这些行为，但此前没有接入当前 `main-v4-initial-admission.yml` Node 回归步骤，也没有纳入 `quality-core.js` 的 Guard 授权测试映射。源码能力和回归执行链脱节，后续改动可能不触发该专项回归。
- **生产/测试接线**：在现有 `main-v4-initial-admission.yml` 的下载核验回归段新增 `node tests/quality-core-sha256.cjs`；`tools/main_integration_guard.py` 的 `quality-core.js` 授权项现同时精确绑定 `tests/main-v4-download-verification-baseline.cjs` 与 `tests/quality-core-sha256.cjs`，防止测试被移除或替换而 Guard 不知情。未新增并行 workflow、未改变原图资格/下载策略。
- **精确身份**：quality-core.js `c99b22c9fb000c12867c0d2965abaebc9e1b049b`；quality-core-sha256 test `e7041ebeb407c3a7d76d57ec49086953f3e94e0d`；workflow `3b29d3d0514bac33c8e5577a90ac63024e3b0f63`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。
- **本轮工具侧验证**：生产 quality-core.js 与回归 CJS 语法解析 PASS；以真实生产 `quality-core.js` 执行该测试逻辑的 V8 兼容 harness，5/5 PASS（真实字节 SHA helper 接口、原图摘要匹配、摘要不符、缺失本地 SHA/基线失败关闭、preview-only 不声称来源真实性、JSON/CSV 保留证据）。Harness 使用确定性 WebCrypto/Node 兼容 mock，不是原生 Node 或真实下载文件读取。
- **CI/宿主边界**：该回归已接入 workflow，但本轮尚未取得有效 Actions Job/Runner；原生 Node 完整 CJS、Python Guard、Chromium/Playwright、真实 Chrome 下载目录文件回读、真实高清原图下载 SHA-256、Windows Chrome 仍 NOT_RUN。PR #102 继续 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布。Skill V1.11.9 / ANTI-START-18、ANTI-FAIL-19、K2.1、K2.2；NEW_ANTI_PATTERN=NONE。无真实子代理 spawn 能力，本轮单 Agent 执行。

---

## 2026-12-20｜图片与资源文件下载共用可恢复审计准入（DOWNLOAD-AUDIT-ADMISSION-HELPER-03）

- **根因｜STATIC_PROVEN**：图片下载在 queued 审计失败时有三次重试与取消保护，但 PDF/PPTX/MP4 的 `downloadResourceFile` 仅尝试一次，吞掉账本错误并仍返回 `queued:1`；且图片与资源下载各自实现快速完成回读，状态修复容易分叉。
- **生产源码修复**：新增 `persistQueuedDownloadAudit` 作为统一准入边界：最多三次有界写入重试；仍失败时取消浏览器下载并抛出 `DOWNLOAD_AUDIT_PERSIST_FAILED`；成功后查询当前 DownloadsItem 并统一补齐快速完成/中断状态、实际 bytes 和 MIME 元数据。图片与 PDF/PPTX/MP4 资源下载均调用同一 helper；资源下载不再吞掉审计失败。
- **回归补强**：扩展 `tests/cross-module-storage-download-regression.cjs`，覆盖资源下载共用 helper、首次账本写入失败后恢复快速完成、三次写入失败触发下载取消及错误传播。
- **精确 Blob**：`background.js` `168c0cc36fa1d290bc9a47a2f59a5e080ab4ac74` → `42aec1c7bb4227066435560bee25a8e43af623e9`；`tests/cross-module-storage-download-regression.cjs` `95f2edc673a20093cc67ebd01803e74bfc8a2617` → `4cb1de205c85d8ab243206df4a482670662df531`；Guard `639c96b563e0f817f5354b7e762029e72a608c12` → `88b066c3f41d0f4d8c23c1c52b390e51c7dd3e1c`。
- **工具侧验证**：`background.js` 与回归 CJS 语法解析 PASS 2/2；V8 helper harness PASS：首次账本写入瞬时失败后重试成功并回读 completed/77 bytes，连续三次写入失败会取消下载并抛出 `DOWNLOAD_AUDIT_PERSIST_FAILED`。**仍待执行**：原生 Node 完整 CJS、Python Guard、有效 Actions Job、真实 Chrome 下载文件字节核验。PR #102 保持 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布。

---

## 2026-12-20｜下载审计乱序事件不得覆盖浏览器当前终态（DOWNLOAD-AUDIT-EVENT-ORDER-CAS-02）

- **根因｜STATIC_PROVEN**：`downloads.onChanged` 的终态回调异步调用 `chrome.downloads.search`，但原逻辑只取回 bytes/MIME，仍用最初事件的状态更新账本。下载在等待 search 时已从 interrupted 恢复并完成，迟到的 interrupted 回调仍可能把审计状态写成 interrupted。原终态保护还允许 completed 被另一个 terminal patch 覆盖。
- **生产源码修复**：事件回读 `DownloadsItem.state` 并用浏览器当前状态覆盖排队的旧 delta；账本转移增加 completed 最高优先级保护，迟到 queued/downloading/interrupted/canceled 不得降级 completed；interrupted/canceled 仍可被后续浏览器确认的 completed 升级。
- **回归补强**：`tests/cross-module-storage-download-regression.cjs` 捕获真实生产事件监听器，注入“旧 interrupted delta + search 返回当前 complete”乱序；验证最终状态 completed、bytesReceived 保留、迟到 terminal patch 不能降级、confirmed completion 可以升级 interrupted。
- **精确 Blob**：`background.js` `a2610c934ac50dd3d7c1ea0db9792be85b81852c` → `168c0cc36fa1d290bc9a47a2f59a5e080ab4ac74`；`tests/cross-module-storage-download-regression.cjs` `e4d2cde6c9994773d4f9720ce7b31de266d0f71a` → `95f2edc673a20093cc67ebd01803e74bfc8a2617`；Guard `639c96b563e0f817f5354b7e762029e72a608c12` → `970b0cc85badbc1c88283070cbce95dee60d9814`。
- **工具侧验证**：`background.js` 与回归 CJS 语法解析 PASS 2/2；V8 事件乱序 harness PASS：旧 interrupted delta + 浏览器当前 complete 最终保持 completed，bytesReceived 正确，迟到 interrupted patch 不降级完成状态，interrupted 可升级为后续确认 completed。**仍待执行**：原生 Node 完整 CJS、Python Guard、有效 Actions Job、真实 Chrome Downloads API/恢复下载时序。PR #102 保持 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布。

---

## 2026-12-20｜下载审计瞬时写入失败与快速完成竞态修复（DOWNLOAD-AUDIT-TRANSIENT-RETRY-01）

- **根因｜STATIC_PROVEN**：downloadImages() 在 Chrome 已接受下载请求后，首次写入权威 IndexedDB 下载账本若遇到瞬时失败，只记录 console warning 并继续；与此同时，chrome.downloads.onChanged 的终态事件在找不到已归属的 queued 记录时会按设计忽略。若下载在 queued 写入成功前已完成，完成事件会被丢弃，且旧逻辑没有强制补齐归属记录，造成浏览器已完成但下载历史缺行。
- **生产修复**：queued 审计记录现在最多进行 3 次有界重试；只有权威写入成功后才计入 queued 回执。三次仍失败时尝试取消浏览器下载并将该条计为失败，不再吞掉持久化错误。成功后仍立即查询 Chrome DownloadsItem，回读并合并快速完成/中断状态及浏览器报告字节数、MIME；原图 SHA-256 仍表示下载前真实读取的原图字节摘要，实际保存文件的核验必须通过下载文件回读检查，不能用 DownloadsItem 元数据冒充文件字节哈希。
- **回归补强**：扩展 tests/cross-module-storage-download-regression.cjs，注入首次 IndexedDB put 瞬时失败，并令 Chrome 查询立即返回 completed；验证重试后历史记录最终为 completed，保留 photo evidence SHA-256 与真实浏览器 bytesReceived。保留既有预览/未同步证据不得标为 verified-original 的保护。
- **精确 Blob**：background.js 42aec1c7bb4227066435560bee25a8e43af623e9；tests/cross-module-storage-download-regression.cjs e4d2cde6c9994773d4f9720ce7b31de266d0f71a；tools/main_integration_guard.py 0dcbe24d42f247d1349a32e25dee1be1decdc151。
- **本轮验证**：两文件 JS/CJS 语法解析 PASS；从当前生产源码提取 downloadImages / updateDownloadAudit 的工具侧 V8 行为 harness，注入首次账本写入失败及快速完成回读，最终 queued=1、failed=0、账本 status=completed、bytesReceived=100、verifiedOriginalSha256 保持一致，PASS。该 harness 使用工具侧 V8 mock，不是原生 Node、真实 IndexedDB 或 Chrome Downloads API。
- **未运行边界**：原生 Node 完整 CJS、Python Guard、有效 Actions Job、Chromium/Playwright、真实 CDN 下载、下载目录文件 SHA-256 回读、Windows Chrome 均 NOT_RUN。当前最新 Push Run 若仍为零 Job，不计 CI 通过。PR #102 保持 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布。无真实子代理 spawn 能力，本轮单 Agent 执行。


**追加根因与修复（DOWNLOAD-VERIFY-DISK-RECEIPT-02）**：

- **根因｜STATIC_PROVEN**：下载文件核验 API 仅验证调用方传入的 attempt 是否为 completed，缺少独立的浏览器磁盘存在回执；并行改动曾把 fileExists 错误地作为 expectedAttempt 字段要求，但 expectedAttempt 必须与 IndexedDB 原记录逐字段一致，UI 没有也不应篡改快照字段。这导致核验要么可绕过磁盘存在检查，要么在正确快照下被拒绝。
- **生产源码整改**：background.js 在终态/快速完成回读时记录 Chrome DownloadsItem 的 fileExists 与 diskCheckedAt；download-ledger.js 的 putCheck(record, expectedAttempt, diskItem) 强制要求完整、同 ID、completed 的 expectedAttempt，并将 taskId/taskCreatedAt/resultId/sourceEngine 与当前 attempt 做强绑定；另收 Chrome DownloadsItem 作为独立 diskItem，必须满足相同 downloadId、state=complete、exists=true、bytesReceived 与 attempt 快照完全一致，已知 totalBytes 时也必须一致。expectedAttempt 的完整 canonical 快照在打开 IndexedDB 前固定，readwrite transaction 内仍与当前 attempt 比较，任一变化即拒绝。通过磁盘回执后，putCheck 在同一 IndexedDB readwrite transaction 中将 attempt 的 fileExists=true/diskCheckedAt 与核验记录一起写入，修复旧的缺失/false 磁盘标志；quality-manager.js 在文件解码/哈希前及之后再次调用 chrome.downloads.search，最终确认的 DownloadsItem 传给 putCheck，并以该回执重建核验输入；quality-core.js 在摘要回读时再次核对身份字段、文件存在标志与字节数。download-ledger.js 的 putCheck(record, expectedAttempt, diskItem) 现在强制要求完整、同 ID、completed 的 expectedAttempt；另收 Chrome DownloadsItem 作为独立 diskItem，必须满足相同 downloadId、state=complete、exists=true、bytesReceived 与 attempt 快照完全一致；已知 totalBytes 时也必须一致。expectedAttempt 的完整 canonical 快照在打开 IndexedDB 前固定，readwrite transaction 内仍与当前 attempt 比较，任一变化即拒绝。quality-manager.js 在文件解码/哈希前及之后再次调用 chrome.downloads.search，最终确认的 DownloadsItem 传给 putCheck；不把 fileExists 塞进 attempt 快照。
- **质量语义补充**：原图字节 SHA-256、Chrome 下载状态/字节数、磁盘文件存在回执是三个独立证据；不再允许其中任一项替代另外两项。SHA-256 必须来自用户选择文件的真实 ArrayBuffer，浏览器 DownloadsItem 只负责确认下载 ID、存在性和传输字节数，不冒充文件内容哈希。
- **兼容回退路径补强**：当 gallery 页面未加载 IndexedDB ledger 模块时，不再只写 downloadQualityChecks。fallback 现在要求同一 completed attempt 与最终 Chrome DownloadsItem 回执，使用共享 Web Lock 名称 `jingsou-download-ledger-sync`，在一个 storage.set 调用中同步更新 downloadAudit.fileExists/diskCheckedAt 与 downloadQualityChecks，并对两个键分别做精确读回；attempt 已变化、磁盘回执无效、锁不可用或读回不一致均失败关闭，不会显示为已核验。
- **回归与接线**：tests/main-v4-download-verification-atomic-joint.cjs 新增缺失基线、错误 ID、未完成 attempt、缺少磁盘回执、错误 ID、未完成下载、文件不存在、bytesReceived/totalBytes 漂移、跨 taskId/taskCreatedAt/resultId/sourceEngine 身份混淆、旧 fileExists 标志原子刷新测试，并保留完整快照 CAS 与清理竞态；该 CJS 入口已加入 main-v4-initial-admission.yml 的 Node 回归组。tests/download-verification-fence.py 增加 Chrome Downloads API 的 exists/bytes receipt 夹具及无基线拒绝检查。
- **精确 Blob**：background.js fe2ccd22aba61403585471af6734e23b695066ff；quality-core.js d95c5b16d0d5fcc5f6e0fafb13a4b5f9f296a582；download-ledger.js 9cccc4e9b4149e064fb2cc2167ec0b58ce8b391f；quality-manager.js 69648f760e27e6ef42a8dbb86eb921011df42b9e；tests/main-v4-download-verification-atomic-joint.cjs 233869b22224f4b30af5e484af70a2f4dfaa493c；tests/download-verification-fence.py 36371346623558c665646f18489b8d40a0d8a3eb；.github/workflows/main-v4-initial-admission.yml c6c482115758f219b5865d4f16e9a5e130c93249；tools/main_integration_guard.py c886a0237d2ef3c4ee76dbb61927b694ec1aeb36。
- **本轮验证**：5 个 JS/CJS 文件通过工具侧 V8 语法解析；从精确生产 download-ledger.js 提取的行为 harness 验证 13 种不合规 baseline/disk/identity receipt 全部拒绝，合法 completed attempt + disk receipt 成功写入并读回，同时把原 attempt 的 fileExists=false 刷新为 true 并更新 diskCheckedAt；fallback 行为 harness 另验证 stale attempt、错误磁盘回执、无锁和读回失败均拒绝，正常路径保留其他下载核验记录。此 harness 使用模拟 IndexedDB，不是原生 Node、真实浏览器 IndexedDB 或 Chrome Downloads API。Guard 与 workflow 精确 Blob 映射已静态回读一致。
- **未运行边界**：原生 Node 完整 CJS、Python Guard 实际执行、Actions 有效 Job、Chromium/Playwright、真实 Chrome 下载目录文件 SHA-256 回读、Windows Chrome 均 NOT_RUN；GitHub 零 Job 不计测试通过。PR #102 继续 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布。当前工具环境无真实子代理 spawn 能力，本轮单 Agent 执行。


---

## 2026-12-20｜图库重试与恢复全链 generation 身份统一（GALLERY-RETRY-GENERATION-STRICT-01）

- **根因｜STATIC_PROVEN / SHARED-CONTRACT-REOPEN**：上一轮只修复 galleryRetryGeneration 与单引擎重搜入口，但同一身份契约仍被多个下游边界绕过：resumeRetryCheckpoint 初始/异步最新快照/最终写锁 CAS、重搜启动后的第二次持久化读取、retryLiveEngine、管理器状态持久化、取消/暂停/关闭消息入口、MV3 中断恢复，以及图库存储 CAS/别名所有权判断，仍有 Number(createdAt)||0 或先 Number(message.createdAt) 再校验的路径。缺失/null/空字符串/布尔值可能与显式 generation 0 或 1 碰撞，造成旧任务被错误认领、取消/暂停命中错误代次、恢复资格与最终提交身份不一致。该问题触发 ANTI-FAIL-17 的共享契约复审：不叠加局部补丁，统一沿 gallery task generation 身份闭包整改。
- **生产源码修复**：保留单一 isGalleryRetryGeneration 作为安全整数 number / 非空安全数字字符串校验器；新增 galleryGenerationMatches(row,taskId,generation)，统一绑定 taskId 与规范化 generation。图库重搜 key、group key、初始取消 key 拒绝非法身份；resumeRetryCheckpoint 在初始读取、异步最新读取和最终 CAS 重新核验；retryGalleryEngineOnce 在 startup 后第二次读取复核；retryLiveEngine、manager queued/running/done/failed 状态写入及网络 admission current fence 共用严格匹配；管理器 pause/resume/cancel、图库重搜组控制、单引擎取消入口先验证原始消息值再转数字；interruptedGallery 不再把缺失 generation 视为 0；writeGalleryTask 要求显式合法 generation，named/alias CAS、关闭回滚与 live publish 只认严格同代次；现有 focus / 已打开结果页采集入口复用同一身份 helper。合法 generation 0 与数字字符串兼容，不自动重放网络请求、不放宽 checkpoint 的人工确认边界。
- **回归补强**：扩展 tests/main-v4-gallery-retry-generation.cjs，执行真实生产 helper 的 number/numeric-string/0/缺失/null/空白/布尔/非有限/小数/超安全整数/taskId 不匹配测试，并检查 checkpoint 初始/最新/最终 CAS、重搜第二次读取、retry worker、storage writer、MV3 恢复和原始控制消息入口均使用统一契约。测试已接入现有 PR workflow。
- **精确 Blob**：background.js 42aec1c7bb4227066435560bee25a8e43af623e9；测试 364f2ba85a2da8bbd2e3ce3880ad99cac221aac7；Guard 79a0080c2f7db3f11db2a937a1e5cc252cfd20b0；workflow 01f1dff9a765d861e18da1c0fcdcf937e90bdd55。
- **工具侧验证**：以精确远端生产 Blob 为输入，实际执行完整新增 CJS 测试文件（V8 harness 提供 assert/fs 兼容层），行为与结构断言全部通过；生产 background.js 与测试文件语法解析通过；Guard background after pin、测试 Blob pin、workflow 接线精确回读匹配。此为工具侧 V8 执行，不冒充原生 Node CJS 或 Python Guard。
- **CI/验收边界**：原生 Node CJS、Python Guard、有效 Actions Runner、Chromium/Playwright、真实 MV3 Worker 重启、真实多个任务中心并发、Windows Chrome、七界面视觉验收和 I01–I12 仍须独立执行；CI 无实际 runner/steps 时一律 CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN。PR #102 继续 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布。

---

## 2026-12-20｜图库跨上下文写入版本 CAS、恢复领取与任务中心回读一致性（GALLERY-STORAGE-REVISION-CAS-02）

- **Git 基线**：PR #102 / fix/v4-host-feedback-20261207；本轮起始 HEAD e1073b45f0fd6d7b7203f20324c4d6f6353d900c；base main c96974d8703c285e40ed97ff960b95d31dddfc03；PR OPEN / DRAFT / 未合并。
- **已证实根因**：writeGalleryTask 虽通过 navigator.locks 进入共享锁，但仍将锁外构造的旧 snapshot 整体写回，未验证持久化版本，也未回读 named record / extractedImages alias。galleryWriteQueue 只是当前 Service Worker 内存队列，Worker 重启后消失，不能单独阻止跨页面旧快照覆盖。commitGalleryEvidence、分页 claim、关闭状态转换也必须推进同一持久化 revision，否则旧写入者仍可能通过 CAS。
- **生产源码修改**：background.js 增加 galleryWriteRevision CAS、named/alias revision 一致性检查、写后完整回读和条件补偿恢复；commitGalleryEvidence 每次实际更改证据时推进 revision；分页 resume claim 和 gallery close/reopen 推进 revision 并回读；gatherAllPages 新快照初始化 revision；publishLiveResults 从最新 existing 快照重建写入内容，保留并发新增状态，仅对 revision conflict 做最多三次有界 rebase。saveBatchTask 在更新镜像/通知前回读 IndexedDB 权威任务，读回不一致即停止。
- **并发恢复保护**：resumeRetryCheckpoint 的最终图片集合替换复用 revision-fenced writeGalleryTask；两个任务中心页面并发领取时，只有一个旧 revision 能成功，另一请求失败关闭，不会重复覆盖或重放。controlBatchTask 保留 taskId 级 navigator.locks 串行化。
- **精确 Blob**：background.js 88bcfe1ffd4188a21f6b24c057fe60539c01f9ec；gallery-quality.js 425bc6499aef0072b723a6509b2a59c512d63f50；tests/main-v4-retry-final-write-fence.cjs 01a906c6bce91a20ab8f9d169affb0705b4daaad；tests/m148-photo-evidence-sync.cjs 191ac297b0394d52c410509e61991cd4914c5587；Guard 0c762ea335886177d0ec2e204bd6b8e338116eee。
- **本轮验证**：background.js / gallery-quality.js / 两个回归 CJS 语法解析 4/4 PASS；从生产 writeGalleryTask 提取的双 writer V8 harness PASS：首个写者将 revision 2 推进至 3，模拟 Worker 重启的新上下文持有 revision 2 的旧图片集合被拒绝，已提交图片保持；named/alias revision 不一致失败关闭。附加结构断言覆盖 evidence commit revision、pagination claim revision+readback、close readback、live publication rebase、task-center per-task lock、IndexedDB 权威写后回读、并发只读恢复的最终 CAS。该结果是工具侧 V8 模拟，不是原生 Node、真实 Chrome Web Locks 或真实 MV3 重启证据。
- **未运行/发布边界**：原生 Node 完整 CJS、Python Guard、有效 GitHub Actions Job、Chromium/Playwright、真实多个任务中心页面同时操作、MV3 Worker 实际终止/重启、真实图库关闭重开、Windows Chrome 仍 NOT_RUN。无真实子代理 spawn 能力，单 Agent 执行，不虚报并行。PR #102 继续 OPEN / DRAFT / TEST-ONLY；不合并、不打包、不发布。

---

**2026-12-20｜完成图库终态在 MV3 重启后显式重开索引（PERSISTENT-GALLERY-RECOVERY-TERMINAL-REOPEN-01）**：根因｜STATIC_PROVEN：图库任务在已完成后仍允许用户对单引擎重搜；管理器 job 进入 queued/running 后若 MV3 Service Worker 重启，`interruptedGallery` 会正确将图库转换为需人工处理的 interrupted，但持久化索引 `upsert` 禁止 `done → interrupted`，导致 advisory index 保留旧 done 状态。图库原始任务与任务中心直接扫描的恢复记录仍保留，未证明图片数据丢失；缺陷是跨模块状态镜像不一致。**生产整改**：`persistent-task-queue.js` 新增严格 opt-in 的 `explicitGalleryRecovery`，只允许 `kind=gallery` 且 `done → interrupted`；仅在 `reconcileInterruptedLiveSearch` 已识别重启中断并写回权威图库记录后传入该标志。批量任务、资源任务、其它终态转换仍走原有状态机，默认调用不放宽。**交叉回归**：`tests/main-v4-retry-final-write-fence.cjs` 新增真实 `galleryInput → upsert → list` 流程：默认拒绝终态重开、明确恢复后索引变 interrupted、worker lease 为空、要求用户操作、阶段不泄露 URL；并验证同一 override 不能重开 batch。**Skill 预检**：Software Development Audit V1.11.9 / main `9cf9509960799cb5d0280c24a4725c6d07441aa3`；命中 ANTI-START-01/02/05/07/11/17/18/21，复用现有权威图库记录与队列状态机、只扩展窄权限转换；NEW_ANTI_PATTERN=NONE。真实子代理不可用，单 Agent 执行。

## 2026-12-20｜原图字节证据拒绝 HTTP 部分内容响应（ORIGINAL-BYTE-EVIDENCE-HTTP-200-FENCE-01）

- **精确基线**：PR #102 / `fix/v4-host-feedback-20261207`；修复前 HEAD `2a612332898331091b5a89dda6c0b189c25195de`；当前 HEAD `1b96ab3368707de331f790b89d299d60bdb47643`。PR 继续 OPEN / DRAFT / TEST-ONLY。
- **根因｜STATIC_PROVEN**：`gallery.js` 的 `measureOriginalImage` 原先只检查 `response.ok`。Fetch 对 HTTP 206 Partial Content 返回 `ok=true`，因此 Range/部分内容可能被当成完整原图读取、解码并计算 SHA-256；摘要实际只绑定部分响应字节，不能作为完整原图字节证据。HTTP 204 也属于成功响应但没有完整图像表示。
- **生产源码整改**：在任何读取响应体、解码、尺寸证明或 SHA-256 前，强制 `response.status===200`；其它状态以 `ORIGINAL_RESPONSE_NOT_COMPLETE` 失败关闭。原有安全 URL、最终重定向权限、MIME 签名、16 MiB 流式上限、栅格尺寸、解码一致性及 SHA-256 逻辑保持不变。
- **回归补强**：`tests/m148-photo-evidence-sync.cjs` 增加 HTTP 206 与 HTTP 204 两个真实生产函数调用反例，均要求在产生任何 byteEvidence 前拒绝；原有成功 200、MIME 不匹配、危险重定向、权限缺失、超限及解码尺寸测试保留。
- **精确 Blob / Guard**：`gallery.js` `126a0f0f5325747169c5552db188ff95f605cbff`；`tests/m148-photo-evidence-sync.cjs` `aa5840c778116e77372aeb213343bae7f4eb2a67`；`tools/main_integration_guard.py` `86d0add2e08aaece56c4b3894f60d645f0f2fda2`。Guard 的 gallery.js after pin、gallery.js 回归列表、m148 独立 after/test_blob pins 均精确匹配。
- **本轮实际验证**：从当前生产源码提取的 HTTP 状态门禁在 V8 中 5/5 PASS（200 接受；206、204、404、0 拒绝）；生产测试文件已写入 206/204 两个断言；源码与 Guard Blob 回读一致。该 V8 结果只验证生产状态谓词，不冒充完整 CJS 测试已运行。
- **未运行/验收边界**：原生 Node 完整 `tests/m148-photo-evidence-sync.cjs`、Python Guard、有效 Actions Job、Chromium/Playwright、真实 CDN Range/下载、Windows Chrome、图库保存关闭重开与 SHA-256 全链仍 NOT_RUN。JS/CJS 语法检查、定向 V8、原生 Node 完整 CJS、Chromium、真实网站、Windows Chrome、高清原图真实下载+SHA-256 七项状态继续按用户确认的矩阵分别记录，不互相替代。当前没有真实子代理 spawn 能力，本轮单 Agent 执行，不虚报并行。PR 不合并、不打包、不发布。

---

## 2026-12-20｜未分组标签页恢复身份兼容（RETRY-CHECKPOINT-UNGROUPED-TAB-11）

- Chrome 的 `tabs.Tab.groupId` 对未分组标签页使用合法哨兵值 `-1`。此前恢复证明要求 groupId 非负，会让普通未分组搜索标签页永远无法取得恢复资格。
- 生产源码现允许且仅允许 `-1` 作为未分组值；小于 `-1` 仍失败关闭。恢复前后仍逐项核对 tab/window/group/Document，不放宽标签页身份绑定。
- 回归测试新增 `groupId=-1` 接受与 `groupId=-2` 拒绝用例。当前 background blob `dcdcbf617294c99d4a73a9ebf382b45a68ea98fa`，retry test blob `6fad0919896efb1d899d99351375e90e28de98db`，Guard blob `8af01f8315373b28f0517c9f89c4aee2ee120cd6`；Guard pins 已同步。
- 尚待原生 Node 与 Python Guard 运行；工具侧没有本地 repo runtime，未将此项标为完整测试通过。

## 2026-12-20｜UTF-8 payload 边界回归补强（RETRY-CHECKPOINT-UTF8-PAYLOAD-10）

- 暂存 payload 的生产实现按 UTF-8 实际字节数限额；补充包含中文标题的回归用例，避免 UTF-16 字符数被误当成持久化字节数。
- 当前 retry 测试 blob：`2e6f42c2686010e32b964360aa0845882f32a84b`；Guard blob：`166db05cf54211dfd05a93791532cc5877747c34`。background 摘要加固 blob：`f6e052825c31b5fac695d501729cb750568d2698`，Guard 中 background pin 匹配。
- 此项仍待原生 Node CJS 与 Python Guard 实际运行；工具侧只完成语法解析及确定性垫片字段绑定检查。

## 2026-12-20｜Retry checkpoint 摘要覆盖控制元数据（RETRY-CHECKPOINT-CONTROL-DIGEST-09）

- **生产源码**：`retryCheckpointDigest` 与 checkpoint 创建时的 proof material 现在共同覆盖 version、phase、task generation、engine、tabId、tabIdentity、cursor、page/pageUrl/nextUrl/documentId/mode、上传回执、已提交/暂存图片摘要、实际暂存 payload、localImage、recoveryProofEligible、requiresUserAction、replaySafe。原先部分控制字段只单独判断而未绑定摘要，现统一纳入 SHA-256 证明材料；篡改阶段、导航字段、版本或用户动作标志都会导致摘要不匹配。
- **回归测试**：新增 10 个字段篡改用例，覆盖 phase/version/tabId/page/pageUrl/nextUrl/documentId/mode/requiresUserAction/replaySafe；同时验证未修改 checkpoint 摘要稳定。
- **源码**：`background.js` blob `f6e052825c31b5fac695d501729cb750568d2698`；`tests/main-v4-retry-final-write-fence.cjs` blob `0cc808b860f51ea74cb74583b019868719a0f678`；Guard blob `a80cfd7f7ab53224ab282e5ac42170e62977636e`。Guard 的 background 与 retry test pins 均精确匹配。
- **定向验证**：background.js / tasks.js / retry test CJS 语法解析 3/3 PASS；10 项字段篡改断言通过。工具侧验证使用确定性测试摘要垫片，仅验证字段绑定关系，不冒充真实 SHA-256 执行。
- **未运行**：原生 Node CJS、Python Guard、有效 GitHub Actions jobs、Windows Chrome 与真实引擎测试仍为 NOT_RUN；需由可执行 repo runtime 验证原生 WebCrypto SHA-256 和完整存储事务。PR #102 保持 OPEN / Draft / TEST-ONLY。

## 2026-12-20｜只读重试恢复终态状态 CAS 防覆盖（RETRY-CHECKPOINT-STATUS-CAS-09）

- **精确基线**：PR #102 / `fix/v4-host-feedback-20261207`；修复前 HEAD `f54b5ab4a1eced29271c516f12a1e6cf767089ff`。代码提交 `b542e400f0307e7158b473c96bab44626c0428bd`；回归测试提交 `626b273fa13a4a1e39df9d6c8d55e70060d5fb5d`；测试导入顺序修正 `7b68273db46118f2663d8c1c67b185f9cc6a0bc8`；Guard 同步 `137fd5599d6f6988924c495ef75f65bd9ccd7d52`。
- **根因｜STATIC_PROVEN_RACE_WINDOW**：`resumeRetryCheckpoint` 在初始读取验证后经历多次异步 tab/Document/摘要读取；最终提交前虽重读 task、checkpoint digest 与图片摘要，但没有验证最新 engine status 仍为 interrupted/failed/partial，也没有在图库写锁 CAS 回调内复核该状态。并发状态迁移可能被旧的初始 `status` 对象覆盖，造成将新的 searching/done/manager-active 状态回写为 done。
- **生产修复**：新增 `retryCheckpointStatusEligible`；初始读取、latest snapshot 和最终写锁 CAS 三处都要求状态仍属于 interrupted/failed/partial，且 managerJob 不处于 admitting/queued/running。构造完成状态时改用 `latestStatus` 保留最新元数据，避免旧快照覆盖新状态。原有 taskId/generation/checkpoint digest、tab/window/group/Document、上传回执、提交图片摘要、一次性恢复及写后读回门禁保持不变。
- **回归补强**：`tests/main-v4-retry-final-write-fence.cjs` 新增状态正反例、管理器活动态拒绝、latest snapshot 与 final CAS 双重状态复核、latest metadata 保留断言；修正测试函数必须在 `assert/fs` imports 后执行。
- **精确 Blob**：`background.js` `ac35df36a3e006e8424b318a49c6aebf71640468`；测试 `184b213b1885fcfdafbcb2e9c7e08af4c74cb2c9`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。Guard 的 background after pin 已同步；五处 retry test 精确引用均更新到当前测试 Blob，旧测试 pin 无残留。
- **定向验证**：精确提取生产状态谓词，V8 11/11 状态组合通过；从当前测试文件提取并执行新增回归函数，17/17 断言通过；源码 latest/CAS/latestStatus 结构检查 PASS；回读确认 PR HEAD、三文件 Blob 与 Guard pins 一致。上述均为工具侧 V8/静态验证，不冒充原生 Node。
- **CI 状态**：当前代码 HEAD `137fd5599d6f6988924c495ef75f65bd9ccd7d52` 的 Push Run `50598346919` completed/failure，但 Jobs=[]、Artifacts=[]；同 SHA 的 pull_request runs=[]。分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不归因为产品测试失败，也不能标 PASS。没有对零 Job 盲目重试（ANTI-FAIL-19）。
- **CI 根因补充｜BASE_WORKFLOW_ADMISSION_FILTER**：实时读取 main 的 workflow Blob `0ea667f503ebbeb5402c5d836942b3ab020be788`，其 `initial-v4-admission` job `if` 只允许 `integration/v4-convergence`，明确排除本 PR 的 `fix/v4-host-feedback-20261207`；PR 分支 workflow Blob `fd450c3f4655fc869a45e11e88c819519385f295` 已包含当前分支，但 PR 头分支不能替代 base 分支上的 job admission 条件。当前不直接改 main、不合并 PR；因此有效 PR Actions Job 仍是流程门禁阻断，不能靠 push 事件绕过。
- **预检与边界**：按仓库 AGENTS 与通用 Skill V1.11.9 执行阶段化预检；ANTI-START-01/02/05/07/11/14/17/18/21 命中项均采用实时 SHA、原有任务链、原子 pin 对齐及集中修改；NEW_ANTI_PATTERN=NONE。当前工具没有真实子代理 spawn 能力，本轮为单 Agent 执行，未虚报并行。原生 Node 全量 CJS、Python Guard、有效 Actions Job、Chromium、真实网站、Windows Chrome、七界面视觉验收和 I01–I12 仍 NOT_RUN/BLOCKED。PR #102 继续 OPEN / DRAFT / TEST-ONLY；不合并、不打包、不发布。

---

## 2026-12-20｜用户主动只读恢复已完成重试结果（RETRY-CHECKPOINT-MANUAL-READONLY-COMMIT-08）

- **生产链路整改**：只有 `NO_NEXT_PAGE` 明确终止、存在最后一页完整 `galleryPageReceipt`、原 Document 回读确认且实际 staged payload 落盘后，才写入 `collectionComplete=true` 的 `same-document-read-only` checkpoint。分页中的普通 `onPage` 回调不再被误判为最终完成；`PAGE_LIMIT`、`navigation-pending`、下一页链接和中途停止均不发放可执行恢复凭证。
- **显式恢复入口**：任务中心新增“只读提交已验证结果”按钮，仅对带有效终止 checkpoint 的 interrupted/failed/partial 引擎显示。后台 `resumeRetryCheckpoint` 只接受 `tasks.html` 扩展页发送的用户点击消息；不启动搜索、不上传文件、不导航、不重新采集。
- **恢复前验证**：核对 taskId/createdAt/engineId、checkpoint digest、持久化 payload 的序列化与字节数、staged identity count/SHA、原已提交图片集合 count/SHA、上传 handoff/writeAttempt/result-route/result-count 回执、原 tab/window/group/Document、完整页面状态及引擎结果路由。任务/初始搜索/管理器仍运行、tab 被其它引擎占用、身份变化、任何摘要不匹配均失败关闭。
- **一次性提交**：在图库写入锁内异步重新核对原 checkpoint、任务代次、tab/Document 与原图片集合；单次写入同时替换该引擎的图片集合、写入 resultPageReceipt 并将 checkpoint 标记为 `recoveryState=committed`。写后回读核对 staged image digest；重复点击因 checkpoint 已领取/提交而拒绝。
- **源码与回归**：`background.js` dbdac23686e13fe9aa2c6da42abd62b76c95dca4；`tasks.js` 0f1b276f48997f9966924537eacbdf7ca88dfd06；`tests/main-v4-retry-final-write-fence.cjs` bd66274742d9c9e76478c7b0c6b2fb2cc8af0a6f；Guard a9eeddf7c44edd53373df514b36687d2e0195002。Guard 精确 pins 已同步。
- **本轮定向验证**：background.js / tasks.js / retry test CJS 语法解析 PASS；生产 helper 的 12 项行为断言 PASS；6 项静态调用链/发送者/一次性提交契约检查 PASS；Guard 对 background/tasks/test 三个 Blob pins 全部匹配。工具侧 V8 使用 TextEncoder 兼容垫片执行，不能替代原生 Node 完整测试。
- **未完成验证**：原生 Node 完整 CJS、Python Guard、有效 GitHub Actions Job、Windows Chrome、真实 Google/Bing/Yandex 等引擎仍为 NOT_RUN。当前 HEAD 的 Push Run `50597387288` completed/failure，但 Jobs API 返回 `[]`；同 HEAD 的 `pull_request` runs 也为 `[]`，分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不能将空 Job 记作产品测试失败或通过。不得将 V8 定向测试写成实机或 CI PASS。PR #102 仍 OPEN / Draft / TEST-ONLY，不合并、不打包、不发布。

## 2026-12-20｜重试暂存图片随检查点持久化（RETRY-STAGED-PAYLOAD-DURABILITY-07）

- **生产缺口**：引擎重试的 `staged` 结果原先只存在 Service Worker 内存 Map；checkpoint 仅记录数量与 SHA-256 摘要。MV3 worker 重启后无法从摘要重建待提交图片，旧实现没有持久化实际暂存记录。
- **源码整改**：新增 `retryStagedPayloadSnapshot`，按引擎绑定、记录对象/图片 URL 完整性、最多 300 条及 768 KiB 序列化上限构造有界持久化 payload。每次 checkpoint 将实际序列化图片记录、计数与摘要证据写入同一 gallery task 的 `engineStatuses[engineId].recoveryCheckpoint`，并纳入 checkpoint digest；写入后立即回读核对 checkpoint digest 与 payload 完整内容。超限、无效记录或序列化异常时不生成 payload，恢复仍失败关闭，不会假装可恢复。
- **安全边界**：本次只补齐“数据实际落盘”这一层，不自动恢复、不重放上传/导航，也不放宽 `retryCheckpointReadOnlyRecoveryEligible`；在用户主动恢复 handler、原 tab/document 与上传/结果证据完整性闭环完成前，`recoveryProofEligible` 仍受原有严格条件限制。
- **回归覆盖**：增加实际 payload 往返、引擎错绑、缺失引擎身份、超过 300 条上限、空 URL、不可序列化对象失败关闭测试。
- **精确 Blob**：`background.js` 2fb66c560518ba9401750a9e120e9cd4c941ffb2；`tests/main-v4-retry-final-write-fence.cjs` 0eba1c5b3e4aacd86910d95641909f825dbaff06；`tools/main_integration_guard.py` 0705c917a8ab290695d1fa7c19e59e13dd31a14d。
- **验证状态**：已完成源码写入、测试源码与 Guard pins 同步；V8 定向执行及语法检查待完成。原生 Node 完整测试、Python Guard、Actions Runner、真实 Chromium/Windows Host/真实搜索引擎仍为 NOT_RUN。PR #102 保持 OPEN / Draft / TEST-ONLY，不合并、不打包、不发布。

## 2026-12-20｜图库重搜队列与全局调度器身份/生命周期集中修复回读（BATCH-READBACK-03）

- **实时 Git 身份**：PR #102，分支 `fix/v4-host-feedback-20261207`，HEAD `263e2582a4495fd25055e0e41292d1a2829fffcd`，base `c96974d8703c285e40ed97ff960b95d31dddfc03`；OPEN / DRAFT / 未合并。
- **本轮新增生产修复**：
  1. `gallery-retry-queue.js`：pause/resume 作用域统一使用严格 generation 判断，防止 null/空字符串/布尔值把 task-wide 查找与 generation 0/1 key 混用；新增真实 `started` 通知；以 Symbol 区分 stale skip 与合法 null 成功结果。
  2. `adaptive-search-scheduler.js`：全局 manager 的 enqueueTask/openTaskGroup/taskFor 统一严格 generation 身份验证，拒绝 null/undefined/空白/boolean/NaN/Infinity/小数，避免无效输入别名到真实 generation 0/1；numeric string 兼容保留。
- **当前精确 Blob**：queue `60a1f55543df86ea7ce5a9c7fb720a8aa61e741e`；queue test `c9f57ef6a87240c370587d6dad3f86fee9c27332`；scheduler `23132ed84fbca477b0c5b496ffedcace384ae701`；manager test `1592b13639e43833c5997e96b3d5641bf4390d22`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`；本台账 `a6bbc82b63fa3a3ebaaabd5a352e4c18a6767751`（本条回读输入 Blob；本次报告写入会推进一次提交）。
- **证据回读**：Guard 精确 pin queue/source、queue/test、scheduler/source、manager/test 均匹配；workflow 已接入 `node tests/gallery-retry-queue.cjs` 与 `node tests/global-search-task-manager.cjs`。工具侧 V8 对 queue 的作用域、started/stale/null-result 与 generation-specific 行为验证通过；manager 对 9 类非法代次拒绝、null 不得命中真实 generation 0、numeric-string 兼容验证通过；两个 CJS 文件语法解析通过。
- **Actions 分类**：HEAD `263e2582a4495fd25055e0e41292d1a2829fffcd` Push Run `50596597813` completed/failure，但 GitHub 返回 Jobs=[]、Artifacts=[]；pull_request event runs=[]。该 run 没有执行任何 step，分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不算测试 PASS，也不归因产品测试失败。
- **未完成边界**：原生 Node CJS、Python Guard、完整 Actions Runner、Chromium、真实网页、Windows Chrome/Host、七界面视觉验收与完整 I01–I12 仍 NOT_RUN/BLOCKED。当前环境没有真实子代理 spawn 能力，未虚报并行 Agent。PR 继续保持 Draft / TEST-ONLY，不合并、不打包、不发布。

---

## 2026-12-20｜来源卡片与普通网页采集入口统一拒绝尾点搜索引擎主机（SOURCE-CARD-PUBLISHER-HOST-CANONICALIZATION-01）

- **Git 基线**：PR #102 / fix/v4-host-feedback-20261207；修改前 HEAD d39f8f736a410659f264f47f0701239955aeff60，base main c96974d8703c285e40ed97ff960b95d31dddfc03。
- **根因｜STATIC_PROVEN**：imageSourcePages、gallery.js 与 search-continuation.js 已在 provider hostname 检查前去除尾点，但 background.js 的 publisherUrl（搜索结果卡来源提取）及 runPageImageExtraction 内部 safePublisherPageUrl 仍直接使用 hostname.toLowerCase()。带尾点的 www.google.com. / bing.com. 等搜索结果页可绕过 publisher 排除规则，进入卡片来源或普通网页来源状态。
- **生产源码整改**：publisherUrl 与 safePublisherPageUrl 在 provider 域名判断前统一 hostname 小写并移除末尾 DNS 点；不改写最终 publisher URL、不改变非 provider URL、不改变图片候选/下载 URL。
- **回归补强**：tests/cross-engine-source-provenance.cjs 不再复制一份 publisherPageUrl 测试 stub，改为从 background.js 提取真实 publisherUrl/publisherPageUrl 与 sourcePageFromCard 组合；新增 AWS signed query 清洗与尾点 Google 搜索结果拒绝用例。
- **精确 Blob**：background.js e270c88e5f7fc5e1ba1d0593820727537c8584ac；tests/cross-engine-source-provenance.cjs 4e76b02a06336817224bb30eae124581423d51fa；tools/main_integration_guard.py dd05ba7f2dc77e5cfe708b978107d76a47dc1203。
- **本轮验证**：V8 语法 PASS；2/2 行为 PASS：真实生产 sourcePageFromCard 对 AWS presigned URL 清洗后保留 view；对尾点 Google provider host 返回空来源。Guard 的 background.js 与 background/search-continuation/gallery 三个来源回归 Blob 精确同步。
- **CI 分类**：父 HEAD d39f8f736a410659f264f47f0701239955aeff60 Push Run 50593659146 completed/failure 且 Jobs=[]；PR event runs=[]；CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN。
- **边界**：本修复只关闭 provider-host trailing-dot 旁路，不代表 Google/Bing/Yandex/Baidu/Sogou/360 真实 DOM、普通网页分页恢复、详情页跟进、Windows Chrome 与完整 V4 验收完成。PR #102 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布；当前工具无真实子代理能力。

---

## 2026-12-20｜AWS/GCS/CDN 预签名查询键覆盖补强（SIGNED-URL-CREDENTIAL-QUERY-COVERAGE-01）

- **Git 基线**：PR #102 / fix/v4-host-feedback-20261207；修改前 HEAD 83276af048a161b0d5477604eedd7721e9dc4a17，base main c96974d8703c285e40ed97ff960b95d31dddfc03。
- **根因｜STATIC_PROVEN**：原敏感查询键正则覆盖 token/access_token/auth/signature/session 等通用字段，但未覆盖 AWS S3/CloudFront 的 X-Amz-*、Google Cloud 的 X-Goog-*、AWSAccessKeyId、GoogleAccessId、Key-Pair-Id、auth_key、hdnts/hdnea 等签名/CDN 凭据。签名轮换后，来源 URL 可能仍泄漏临时凭据；HD 与原图比较 key 也可能把同一资源误识别成不同候选。
- **生产源码整改**：background.js（publisherUrl/safePublisherPageUrl/imageSourcePages）、search-continuation.js、gallery.js、gallery-hd-rules.js（sourcePageKey/candidateUrlKey）、gallery-quality.js（candidateResourceKey）统一扩展凭据键集合；新增 accessToken/authToken/sessionId 等大小写/下划线/连字符形式、x-amz-*、x-goog-*、AWSAccessKeyId、GoogleAccessId、Key-Pair-Id、Policy、Expires、hdnts、hdnea、__gda__、cf_clearance、__cf_bm。来源网页清洗移除这些凭据字段；图像候选仅在身份比较 key 中移除，不修改候选下载 URL。非敏感 view 等参数仍保留。
- **回归补强**：tests/cross-engine-source-provenance.cjs 覆盖卡片来源、continuation、append persistence、gallery resolver 的 AWS presigned URL；tests/v4-abcd-r6.cjs 覆盖 AWS 签名变化下来源页索引匹配和详情候选隔离；tests/main-v4-m151-identity-compat.cjs 覆盖 AWS 签名详情候选不进入原图池及 preview redirect 拦截。修正 search-continuation.js 在 main_integration_guard.py 中过期的 cross-engine test Blob pin。
- **精确 Blob**：background.js 53d8d0572ad734d4c96005acb07ffaf164db477e；search-continuation.js fc6a2dfd5fda8e57ee2b46dd2fbaae2b73e314d3；gallery.js 48af97c7fdd636c493878a50172523b05f9797b0；gallery-hd-rules.js f065f87360a3f58eedb932ba4e405ee33cb4fe6d；gallery-quality.js 36fb32ded1d46fe0b85a33e13728473a2abd2386；tests/cross-engine-source-provenance.cjs f3463ed7aa3ee20579c649b0cbef51a05231d8a1；tests/v4-abcd-r6.cjs a9adab2f9a9c3677f7a953f457ee6579bc1ece5c；tests/main-v4-m151-identity-compat.cjs bbe68127d8b23aed3930fdcfd95589c17c892a71；tools/main_integration_guard.py 93a399f20f82b5645ba68257908adedef9f8b62e。
- **本轮验证**：8 个 JS/CJS 文件语法解析 PASS；V8 行为 6/6：continuation、append、gallery 来源解析清洗 AWS 签名字段；HD 来源页 direct/index 仍可匹配且保留 view；HD 详情候选 AWS 变体被隔离；原图候选池 AWS 详情变体被隔离。V8 不冒充原生 Node/CI/真实 CDN。
- **CI 分类**：父 HEAD 83276af048a161b0d5477604eedd7721e9dc4a17 Push Run 50593152097 completed/failure 且 Jobs=[]；PR event runs=[]；CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN。
- **方法与边界**：Software Development Audit V1.11.9 / 低效做法清单 V1.8.4；ANTI-FAIL-13/14/19：零 Job 不原样重试；继续本地 V8 行为验证。当前工具无真实子代理启动能力，单 Agent 执行，不冒充并行 Agent。真实 AWS/GCS/CloudFront 页面、signed image 下载、原图 SHA-256/4MP、Windows Chrome、七界面与完整 I01–I12 验收仍 NOT_RUN；PR #102 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布。

---

## 2026-12-20｜原图验证候选源与预览重定向共用签名安全资源身份（ORIGINAL-DETAIL-CANDIDATE-ISOLATION-01）

- **Git 基线**：PR #102 / fix/v4-host-feedback-20261207；修改前 HEAD 73490c343a48aec72018c9420f2755a96ffe5273，base main c96974d8703c285e40ed97ff960b95d31dddfc03。
- **根因｜STATIC_PROVEN**：gallery-quality.js 的 candidateResourceKey 只去 fragment；originalCandidateSources 用它排除 detailPageCandidates，但 detail URL 的 signature/token 变化或 variants 镜像可绕过排除并进入 candidates/chooseOriginalCandidate。该 key 同时用于 redirectsToPreview，若原图请求重定向回同一 preview 资源但 token 不同，也可能无法识别为预览重定向。
- **生产源码整改**：candidateResourceKey 在比较身份时将 hostname 小写并去除 DNS 尾点，移除 token/access_token/auth/authorization/session/sessionid/sid/signature/sig/key/api_key 与 fragment；originalCandidateSources 对显式原图字段与 variants 统一使用详情页排除集；redirectsToPreview 使用同一 canonical resource key。只改变比较 key，不改写实际原图候选 URL、签名参数或下载请求。非敏感 view 等查询参数仍保留，避免把不同变体误合并。
- **回归补强**：tests/main-v4-m151-identity-compat.cjs 新增 detailPageCandidates 旧签名、originalCandidateUrl 新签名、variants 无签名及尾点主机的隔离；另验证 preview URL token 与 finalUrl token 不同仍判定为同一预览资源，并保留非敏感 view 参数差异。
- **精确 Blob**：gallery-quality.js 7eb4e124d687d2f4588a72d062de1777f1fa960f；tests/main-v4-m151-identity-compat.cjs 83f55d02ff9fd0f1503adcabfb02fa0c80509424；tools/main_integration_guard.py 19ed2861429b47b6d60946337ad70aee2ddca0a3。Guard 的 gallery-quality.js after pin 与 m151 test Blob 同步。
- **本轮验证**：V8 语法 PASS；行为 4/4：详情页签名/variants 资源不进入原图 candidates、chooseOriginalCandidate 不选择详情页资源、非敏感 view 查询保持区分、签名变化的 preview redirect 不可通过原图验证。V8 不冒充原生 Node/CI/Chromium。
- **CI 分类**：父 HEAD 73490c343a48aec72018c9420f2755a96ffe5273 Push Run 50593005796 completed/failure 且 Jobs=[]；PR event runs=[]；CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN。
- **边界**：本轮加固原图候选资格与预览重定向身份，不代表真实高清原图自动获取完成。真实 CDN、详情页跟进、字节 SHA-256、4MP、下载、图库保存重开、Windows Chrome 仍待验收。PR #102 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布；当前工具无真实子代理能力，不虚报并行 Agent。

---

## 2026-12-20｜原图验证候选源与预览重定向共用签名安全资源身份（ORIGINAL-DETAIL-CANDIDATE-ISOLATION-01）

- **Git 基线**：PR #102 / fix/v4-host-feedback-20261207；修改前 HEAD e197f0db2fa26b22682e466c4755ef6f4a0f26cf，base main c96974d8703c285e40ed97ff960b95d31dddfc03。
- **根因｜STATIC_PROVEN**：gallery-quality.js 的 candidateResourceKey 只去 fragment；originalCandidateSources 用它排除 detailPageCandidates，但 detail URL 的 signature/token 变化或 variants 镜像可绕过排除并进入 candidates/chooseOriginalCandidate。该 key 同时用于 redirectsToPreview，若原图请求重定向回同一 preview 资源但 token 不同，也可能无法识别为预览重定向。
- **生产源码整改**：candidateResourceKey 在比较身份时将 hostname 小写并去除 DNS 尾点，移除 token/access_token/auth/authorization/session/sessionid/sid/signature/sig/key/api_key 与 fragment；originalCandidateSources 对显式原图字段与 variants 统一使用详情页排除集；redirectsToPreview 使用同一 canonical resource key。只改变比较 key，不改写实际原图候选 URL、签名参数或下载请求。非敏感 view 等查询参数仍保留，避免把不同变体误合并。
- **回归补强**：tests/main-v4-m151-identity-compat.cjs 新增 detailPageCandidates 旧签名、originalCandidateUrl 新签名、variants 无签名及尾点主机的隔离；另验证 preview URL token 与 finalUrl token 不同仍判定为同一预览资源，并保留非敏感 view 参数差异。
- **精确 Blob**：gallery-quality.js 7eb4e124d687d2f4588a72d062de1777f1fa960f；tests/main-v4-m151-identity-compat.cjs 83f55d02ff9fd0f1503adcabfb02fa0c80509424；tools/main_integration_guard.py 19ed2861429b47b6d60946337ad70aee2ddca0a3。Guard 的 gallery-quality.js after pin 与 m151 test Blob 同步。
- **本轮验证**：V8 语法 PASS；行为 4/4：详情页签名/variants 资源不进入原图 candidates、chooseOriginalCandidate 不选择详情页资源、非敏感 view 查询保持区分、签名变化的 preview redirect 不可通过原图验证。V8 不冒充原生 Node/CI/Chromium。
- **CI 分类**：父 HEAD e197f0db2fa26b22682e466c4755ef6f4a0f26cf Push Run 50592733567 completed/failure 且 Jobs=[]；PR event runs=[]；CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN。
- **边界**：本轮加固原图候选资格与预览重定向身份，不代表真实高清原图自动获取完成。真实 CDN、详情页跟进、字节 SHA-256、4MP、下载、图库保存重开、Windows Chrome 仍待验收。PR #102 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布；当前工具无真实子代理能力，不虚报并行 Agent。

---

## 2026-12-20｜高清来源页与详情页资源比较身份统一规范化 DNS 尾点（HD-CANDIDATE-IDENTITY-CANONICAL-01）

- **Git 基线**：PR #102 / fix/v4-host-feedback-20261207；修改前 HEAD 14df6c1f4ec7a4b8f38b90cf2c53ec241e481f5c，base main c96974d8703c285e40ed97ff960b95d31dddfc03。
- **根因｜STATIC_PROVEN**：sourcePageKey 与 candidateUrlKey 虽已忽略凭据查询键/fragment，但 URL hostname 尾点仍被保留。DNS 中 example.com 与 example.com. 指向同一主机，跨引擎来源页会因此漏关联；详情页候选若一条 URL 带尾点、一条镜像 URL 不带尾点，也可能绕过 detailPageCandidates 比较隔离。
- **生产源码整改**：sourcePageKey 与 candidateUrlKey 仅在比较身份时将 hostname 小写并移除末尾 DNS 点；继续移除已知敏感查询键与 fragment；不改变展示 URL、签名原图 URL、请求 URL 或候选下载行为。保留非敏感 view 查询区别及所有 detail-page fail-closed。
- **回归补强**：tests/v4-abcd-r6.cjs 新增 sourcePage direct/index 跨尾点正例，以及 detailPageCandidates 尾点 CDN URL 对无尾点 originalCandidateUrl/variants 的隔离反例。
- **精确 Blob**：gallery-hd-rules.js 5f702e12c708ed51135b4cc01e66a997b8e212db；tests/v4-abcd-r6.cjs 060cc967fdfbcb0b02fbdfb399b4c0388dd46d3a；tools/main_integration_guard.py a9b2c23560627fb0a56820328060c0dd3436c17e。
- **本轮验证**：V8 语法 PASS；行为 7/7：来源页 direct/index 跨尾点匹配；详情候选 variants/explicit/URL peer/same-page peer/indexed combined 均不回流。不是 Node 原生 CJS、真实 CDN 或 Windows 实机。
- **CI 分类**：父 HEAD 14df6c1f4ec7a4b8f38b90cf2c53ec241e481f5c Push Run 50592601604 completed/failure 且 Jobs=[]；PR event runs=[]；CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN。
- **边界**：实际请求 URL 不做尾点改写；只对身份比较 key 规范化。详情页自动跟进高清原图、真实网站来源、4MP/SHA-256 原图核验、Windows Chrome 尚未完成。PR #102 OPEN / DRAFT / TEST-ONLY；当前工具无真实子代理能力，不虚报并行执行。

---

## 2026-12-20｜详情页候选隔离扩展到跨引擎 URL peer 与同来源页 peer（HD-DETAIL-CANDIDATE-ISOLATION-02）

- **Git 基线**：PR #102 / fix/v4-host-feedback-20261207；修改前 HEAD 339192cf5ee40522e050f10005b3d4b49d32d92e，base main c96974d8703c285e40ed97ff960b95d31dddfc03。
- **新增根因｜STATIC_PROVEN**：上一轮虽已阻止 detailPageCandidates 通过 originalCandidateSources/observedCandidates 回流，但 peerCandidates 和 sourcePeerCandidates 仍可能从 all[] 中取出父图 detailPageCandidates 指向的同一资源；特别是 peer 的 URL 与父图 explicit URL 相同、peer.originalUrl 或 token/signature 变体不同的情况。
- **生产源码整改**：peerCandidates、sourcePeerCandidates 共用 detailPageCandidateKeys；在 peer 入选前检查 peer.url/originalCandidateUrl/originalUrl 的规范化 key 是否属于父图详情页候选集合，并在发出 URL 前再次过滤。候选 URL 本身不改写，签名参数只在排除比较 key 中忽略；保持 20,000 行上限、同引擎排除、尺寸/宽高比约束和 advisory-only。
- **回归补强**：tests/v4-abcd-r6.cjs 新增跨引擎 URL peer 与同详情页 peer 反例：父图详情候选旧签名、父图 originalCandidateUrl 新签名、peer.url 新签名、peer.originalUrl 另一签名，peerCandidates、sourcePeerCandidates、candidateIndex 全部不得重新输出这些 URL。
- **精确 Blob**：gallery-hd-rules.js 5bfecb14b64da6937da37622ffb86de48c905b77；tests/v4-abcd-r6.cjs fdc9987591fdd1f80309dd8cc2dc087344c1d929；tools/main_integration_guard.py 2c2f392209c2d8b6ac69d1345879146e906d21ec。
- **本轮验证**：V8 语法 PASS；4/4 行为 PASS：显式/variants 排除、URL peer 排除、同来源页 peer 排除、candidateIndex 合并路径排除。不是 Node 原生 CJS、Chromium 或真实站点验收。
- **CI 分类**：父 HEAD 339192cf5ee40522e050f10005b3d4b49d32d92e Push Run 50592440752 completed/failure 且 Jobs=[]；PR event runs=[]；CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN。
- **状态边界**：详情页低置信度候选不进入高清比较池的静态/定向行为门禁已加固，但详情页真实 DOM 关联、HD 原图自动跟进、高清字节验证、原图身份、Windows Chrome 仍未验收。PR #102 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布；当前工具无真实子代理能力，不虚报并行 Agent。

---

## 2026-12-20｜详情页低置信度候选无法通过 variants/签名变体回流高清候选池（HD-DETAIL-CANDIDATE-ISOLATION-01）

- **Git 基线**：PR #102 / fix/v4-host-feedback-20261207；修改前 HEAD 08eef35b8c59bbcb36ea489a9b243d3cfe7d25ee，base main c96974d8703c285e40ed97ff960b95d31dddfc03；Manifest 4.0.0.28。
- **根因｜STATIC_PROVEN**：gallery-hd-rules.js 的 originalCandidateSources 只将 detailPageCandidates 与 originalCandidateUrl/originalUrl/originalCandidateUrls 作原始 URL key 比较；observedCandidates 另行追加 image.variants，未应用详情页排除集。相同详情页资源若以不同签名查询参数出现在显式原图字段或 variants 中，可能再次进入高清候选池。
- **生产源码整改**：candidateUrlKey 在比较身份时移除 token/access_token/auth/authorization/session/sessionid/sid/signature/sig/key/api_key 与 fragment（不修改实际候选 URL）；新增 detailPageCandidateKeys；originalCandidateSources 和 observedCandidates 共享排除集，对显式候选与 variants 一并过滤。candidateIndex、forImage、combinedCandidates 因复用 observed/forImage 而继承隔离；detail-page-image 本身的 fail-closed 行为不变。
- **回归补强**：tests/v4-abcd-r6.cjs 构造 detailPageCandidates 中旧签名 URL、originalCandidateUrl 中新签名 URL、variants 中无签名 URL 三路同资源变体，验证 forImage、observedCandidates、candidateIndex 全部排除。
- **精确 Blob**：gallery-hd-rules.js 7b071cf68ef96e7f14d90b95ef300056fd998bc1；tests/v4-abcd-r6.cjs f84e312b50ca7d45878eb2d8cf33020f7362c29f；tools/main_integration_guard.py 7dd59c2a3eeaf4c2d61b163e070687349def39dd。v4-abcd-r6 已在 main-v4-initial-admission.yml CJS 步骤接线。
- **本轮验证**：gallery-hd-rules.js 与 tests/v4-abcd-r6.cjs V8 语法解析 PASS；V8 行为 3/3：explicit signed candidate 排除、variants 镜像排除、candidateIndex 不回流。V8 不是原生 Node/Chromium/真实站点验收。
- **CI 分类**：父 HEAD 08eef35b8c59bbcb36ea489a9b243d3cfe7d25ee Push Run 50592237795 completed/failure、Jobs=[]；PR event runs=[]。CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN，不归因源码测试失败。
- **边界**：本修复不代表详情页高清原图自动跟进已完成；详情页真实 DOM 关联、来源页证据、高清字节下载、原图身份与 4MP/SHA-256 资格、Windows Chrome 仍待实机验收。PR #102 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布。当前工具无真实子代理能力，单 Agent 执行，不冒充并行子代理。

---

## 2026-12-20｜图库最终写入与恢复路径来源安全边界收口（GALLERY-SOURCE-PERSISTENCE-01）

- **Git 基线**：PR #102 / fix/v4-host-feedback-20261207；修改前 HEAD a38a66793687e30e3b1dd3ab011024cea6509e16，base main c96974d8703c285e40ed97ff960b95d31dddfc03；Manifest 4.0.0.28。
- **根因｜STATIC_PROVEN**：append 层 imageSourcePages 已脱敏仍不足以保证存储安全。background.js 另有直接写入 extractedImages 的分页续采 claim、rollbackPendingGallery 旧图库恢复、tabs.onRemoved 关闭/重开恢复和 gatherAllPages 旧全分页入口；这些路径此前直接写入未经规范化的 image/sourcePage/sourcePages。writeGalleryTask 也会将 snapshot 与旧 named/alias 交给 preserveGalleryEvidence 后直接写盘，旧图库数据可随合并继续携带敏感来源 URL。
- **生产源码整改**：新增 sanitizeGallerySourceProvenance，对含来源字段的图片统一调用 imageSourcePages，重新生成 sourcePage/sourcePages/sourcePageStatus。writeGalleryTask 在 incoming snapshot、existing named/alias 及 preserveGalleryEvidence 输出三处执行规范化，named record 与 active alias 共用同一安全快照。分页续采 claim 把 sanitized claimedPayload 同时写盘并用于 extractPageImages 的 checkpoint images 与 expectedExistingCollectionSnapshot，避免清洗导致 CAS 快照不一致。rollback、关闭恢复、重开恢复及 gatherAllPages 直接写入均使用同一 helper。
- **回归补强**：tests/cross-engine-source-provenance.cjs 将真实 writeGalleryTask helper 的提取起点扩展至 sanitizer，注入生产 imageSourcePages；新增含 token/view/fragment 来源与 userinfo 来源两类图片，保存后逐项核验 named record 与 active alias 的 sourcePage/sourcePages/sourcePageStatus；并检查 resume/rollback/close/gather 入口接线。
- **精确 Blob**：background.js 0e860c3ecbaf04fd26fd51ab2c926a4d627b775a；tests/cross-engine-source-provenance.cjs 0645988283b7e2c0eed3701422fa394f09a8f538；tools/main_integration_guard.py 357cd94e59f8d48d0305b9f9c49bf41add642865。Guard 同步 background.js 与 cross-engine test 在 background.js / gallery.js 两个授权块中的精确 pin。
- **本轮验证**：背景 JS 与 CJS 语法解析 PASS；V8 URL-shim 实际执行 imageSourcePages + sanitizeGallerySourceProvenance + writeGalleryTask：named/alias/旧 existing 读入规范化 3/3；rollbackPendingGallery 恢复旧图库 alias 1/1；resume/gather/close/rollback 4 个直接写入接线断言 PASS。工具侧 V8 不是原生 Node 或真实浏览器。
- **CI 分类**：父 HEAD a38a66793687e30e3b1dd3ab011024cea6509e16 的 Push Run 50591821030 completed/failure 但 Jobs=[]，PR event runs=[]；按 CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN 记录，不归因源码测试失败，不计 PASS。
- **Skill / 方法**：Software Development Audit V1.11.9（main 9cf9509960799cb5d0280c24a4725c6d07441aa3），低效做法清单 V1.8.4；命中 ANTI-START-01/02/05/07/11/17/18/21、ANTI-FAIL-13/14/19、ANTI-DELIVERY-01/08/13；复用唯一持久化入口与原事务 CAS，不另建第二套图库存储，不对零 Job 原样重试。NEW_ANTI_PATTERN=NONE。
- **协作与发布边界**：当前工具无真实子代理启动能力；单 Agent 源码整改与 SELF_REVIEW，不冒充 5 个子代理或独立审查。真实 Node CJS、完整 CI、Chromium、真实分页网站、Google/Bing/Yandex/Baidu/Sogou/360、Windows Chrome、图库跨会话关闭重开仍 NOT_RUN。I01–I12、27 RAW、高清原图 4MP/SHA-256 资格及七界面视觉状态不因本轮关闭。PR #102 保持 OPEN / DRAFT / TEST-ONLY；不合并、不打包、不发布。

---

## 2026-12-20｜来源持久化边界与高清候选批量索引一致性修复（SOURCE-PROVENANCE-HARDENING-02）

- **Git 基线**：PR #102 / fix/v4-host-feedback-20261207；修改前 HEAD 572cb00cdd99a262c4c400c93243b48c78648c57，base main c96974d8703c285e40ed97ff960b95d31dddfc03；Manifest 4.0.0.28。当前 PR 保持 OPEN / DRAFT / 未合并。
- **来源链根因｜STATIC_PROVEN**：background.js 的 imageSourcePages 是 append/persistence 的最后来源规范化层，但此前仅做 provider host 检查，未拒绝 userinfo、未处理尾点 provider hostname、未清除输入 sourcePages 的敏感查询参数/fragment；非数组 sourcePages 也会被展开。gallery.js 的 getImageSourcePage 同样允许 userinfo，且尾点 provider host 可绕过精确域名排除。上游 publisherUrl/knownSources 已清洗不等于持久化边界可信任输入。
- **来源链生产整改**：background.js 在 appendUnmergedResult、appendEngineImageBatch、applyContinuationProvenance 共用的 imageSourcePages 中拒绝 URL userinfo、规范化 hostname 尾点、仅遍历数组 sourcePages、移除 token/access_token/auth/authorization/session/sessionid/sid/signature/sig/key/api_key 与 fragment；gallery.js 来源链接 resolver 同步拒绝 userinfo 和尾点 provider host。候选图片 URL/签名查询参数不被改写。
- **高清候选根因｜STATIC_PROVEN**：sourcePeerCandidates 已使用敏感查询键/fragment 归一化，但批量 candidateIndex 的 byPage 索引仍以原始 sourcePage 为 key，索引快速路径未复用直接扫描的归一化，造成同一发布者页面在 token/fragment 变化时漏检。
- **高清链生产整改**：gallery-hd-rules.js 提取唯一 sourcePageKey，统一直接候选匹配、candidateIndex 建索引及查询；保留非敏感 view 参数区别、20,000 条索引上限、engineId/尺寸/宽高比/detail-page 限制；只规范化 publisher sourcePage，不改写 signed image candidate URL、不自动晋升原图。
- **回归与工作流**：tests/cross-engine-source-provenance.cjs 新增 append/unmerged 持久化凭据、userinfo、尾点 provider、sourcePages 类型测试，以及图库 resolver 负例；tests/v4-abcd-r6.cjs 新增 candidateIndex 同页归一正例与 view 区分反例。main-v4-initial-admission.yml 已把 node tests/v4-abcd-r6.cjs 接入现有 CJS 回归步骤；不改变 pull_request-only 触发策略。Guard 同步 background.js、gallery.js、gallery-hd-rules.js、两个测试及 workflow 精确 Blob。
- **精确 Blob**：background.js 7967e53d1f3e481d18bd375563ac803d8e57ab67；gallery.js 1156b689dc0b6ad2476c7314305bc96ae4248a2b；gallery-hd-rules.js 24d32c2a4328dcadaab9079b384b4a0df905868a；tests/cross-engine-source-provenance.cjs c87c216f95299ece4f9502be917f542808f2f7b1；tests/v4-abcd-r6.cjs 221c9f66bb9a4558cea63e6fdbf8724854275fe8；workflow fd450c3f4655fc869a45e11e88c819519385f295；tools/main_integration_guard.py 789411508378199adead8f507387264bcedefa2a。
- **本轮验证**：5 个 JS/CJS 文件语法解析 PASS；工具侧 V8 执行生产 helper 12/12（append 正常/未合并来源清洗、userinfo/尾点 provider 拒绝、sourcePages 非数组保护、图库来源 resolver 安全、高清索引 token/fragment 正匹配、view 不同拒绝、签名图像 URL 保留）。V8 URL shim 是定向行为验证，不冒充原生 Node、Chromium 或宿主。
- **CI 分类**：父 HEAD 572cb00cdd99a262c4c400c93243b48c78648c57 的 Push Run 50591387005 completed/failure 但 Jobs=[]；workflow 仅 pull_request 触发，当前无可用 PR job。按 Skill C2 / ANTI-FAIL 记录 CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN，不归因为源码测试失败，也不将结论标签计为 PASS。
- **Skill / 反模式**：Software Development Audit V1.11.9，main commit 9cf9509960799cb5d0280c24a4725c6d07441aa3；低效做法清单 V1.8.4。命中 ANTI-START-01/02/05/07/11/17/18/21；按真实 Git HEAD、现有 append 入口、唯一 sourcePageKey、精确 Blob Guard 与测试接线整改；ANTI-FAIL-13/14/19：零 Job 不重复原样重试，继续本地可执行 V8 行为验证；ANTI-DELIVERY-01/08/13：不将 V8/零 Job 冒充 CI/宿主 PASS。NEW_ANTI_PATTERN=NONE。
- **协作与边界**：当前工具没有真实子代理启动能力；本轮为单 Agent 多支线串行写入与 SELF_REVIEW，不冒充 5 个子代理或独立审查。I01–I12、27 RAW、PAGE-WEB-COLLECT、Google 实站、详情页原图自动关联、4MP/SHA-256 原图认证、Windows Chrome、七界面视觉验收状态均不因本轮局部修复关闭。PR #102 保持 TEST-ONLY；不合并、不打包、不发布。

---

## 2026-12-20｜重试回执测试提取边界修正（RETRY-UPLOAD-RECEIPT-TEST-HARNESS-05）

- 修复新增回执测试的函数截取边界字符串：原测试误将换行写成字面反斜杠-n，导致测试运行时无法定位 `retryLiveEngine` 边界。现改为真实换行转义；测试只执行纯判定 helper，不触发上传或导航。
- 当前源码身份：`background.js` `5c6afb4923074773e291404e53b86a0ec3bf18bf`；`tests/main-v4-retry-final-write-fence.cjs` `440b18516f8a1492317fe6c6f6cc32ac754f0b40`；`tools/main_integration_guard.py` `aec1b5cac5d4cbe96a519fbf988b6eb8f5c8c27e`。
- Run 50591217447 为 push 事件 completed/failure 且 Jobs 为空，属于无作业运行，不能计为测试失败或通过；当前 PR HEAD 未返回 pull_request 事件运行。Node/Guard/Windows/实机保持 NOT_RUN。

## 2026-12-20｜引擎重试 checkpoint 上传回执证明收紧（RETRY-CHECKPOINT-UPLOAD-RECEIPT-04）

- **生产源码修复**：新增 `retryUploadReceiptConfirmed(localImage, receipt)`。本地图片上传场景必须同时有 handoff 已发生、明确 writeAttemptEvidence、resultEvidenceConfirmed、resultRouteObserved 和至少一张已确认有效结果图；receipt 缺失、空结果、路由未确认或字段不完整均不能令 checkpoint 获得 recoveryProofEligible。非上传路径仅接受 receipt=null；意外出现的 receipt 不再被忽略。
- **目的**：防止不支持上传回执会话的引擎、回执未确认或上传/结果导航状态不明时，因 `uploadReceipt===null` 被宽松视为“无需上传证明”，从而错误标记 checkpoint 可恢复。此处只收紧资格判定，不自动重放上传或导航。
- **回归覆盖**：`tests/main-v4-retry-final-write-fence.cjs` 新增有效回执、缺失回执、handoff 未发生、写入尝试证据缺失、结果证据缺失、结果路由未确认、零结果、非法计数及非上传路径异常 receipt 的判定。Guard 同步更新 background 与测试 blob pins。
- **源码身份**：`background.js` Blob `5c6afb4923074773e291404e53b86a0ec3bf18bf`；`tests/main-v4-retry-final-write-fence.cjs` Blob `8ffda1c4813f2b18a703b93b4a38df0a82876fb8`；`tools/main_integration_guard.py` Blob `aec1b5cac5d4cbe96a519fbf988b6eb8f5c8c27e`。
- **验证状态**：函数级回归逻辑与语法检查待执行；GitHub Actions 当前 commit 尚无关联 pull_request run，故 Node/Guard/Actions/Windows Chrome/真实引擎测试均为 NOT_RUN。不能把静态源码检查或 blob pin 更新报告为 PASS。PR #102 保持 Draft / TEST-ONLY。

## 2026-12-20｜分页续作凭证竞态与任务绑定加固（PAGE-IMAGE-RESUME-CLAIM-CAS-03）

- **源码修复**：分页续作在共享图库存储锁内重新验证最新 receipt 必须仍为 `resumeAvailable===true`、模式仍为 `same-origin-pagination`、token 仍匹配、状态未领取，且原始 `sourceIdentity` 与锁外观察到的原标签页/Document 完全一致。此前仅排除 `resumeState==="claimed"`，并未排除其他写入者将 receipt 关闭但保留 token 的状态；现在这种状态不能被旧点击覆盖。
- **任务绑定**：`claimPageImageResumeReceipt` 将 `resumeClaimedForExtractionId` 写入一次性 claim；存储回读同时核验 extractionId、claim task id、token、sourceIdentity 和完整 proof。跨任务、跨 Document、并发关闭或回读不一致均失败关闭。
- **回归覆盖**：`tests/page-image-extraction.cjs` 新增锁内 receipt 已关闭拒绝、原 Document 身份一致性和 claim extractionId 回读静态门禁，并扩展 claim helper 对任务绑定字段的断言。Guard 精确 pin 已更新。
- **源码身份**：`background.js` Blob `5c6afb4923074773e291404e53b86a0ec3bf18bf`；`tests/page-image-extraction.cjs` Blob `86a68952f2df23206fd0f2bc17c3d000d01a7ce8`；`tools/main_integration_guard.py` Blob `d1db9f8e85643afa231b802757e5dab981ff33b9`。
- **验证边界**：本轮已完成 GitHub 源码写入和 blob 身份核对；尚未执行 Node 测试、Guard、Actions Runner、Windows Chrome 或真实网页续采。上述项目保持 NOT_RUN，不将源码写入等同于 PASS。PR #102 仍为 Draft / TEST-ONLY，不合并、不发布。

## 2026-12-20｜PR #102 最新统一基线回读（BATCH-READBACK-02）

- **PR/Git**：本次回读输入 HEAD `f8d05780c611bd2e4e0a07d13ece0b25303f1b74`（本报告更新提交随后推进分支），base `c96974d8703c285e40ed97ff960b95d31dddfc03`，OPEN / DRAFT / 未合并。分支所有本轮成果均收敛于 `fix/v4-host-feedback-20261207`。
- **本轮图库重搜队列**：`gallery-retry-queue.js` Blob `37a064736262df7980a1ba51c3d07578ccb937b5`；`tests/gallery-retry-queue.cjs` Blob `4005671d71e941207bf1025c2171ec4f6e7b300c`；Guard 当前整合 Blob `aec1b5cac5d4cbe96a519fbf988b6eb8f5c8c27e`。远端回读确认 Guard 同时 pin 当前 queue source/test 与分页续作 background/test Blob。既有 workflow Blob `995f0c26c6628d559d71d10fc90cf48887f5ffc2` 已包含 `node tests/gallery-retry-queue.cjs`，不重复接线。
- **分页续作 CAS 保留性**：`background.js` Blob `5c6afb4923074773e291404e53b86a0ec3bf18bf` 与 `tests/page-image-extraction.cjs` Blob `86a68952f2df23206fd0f2bc17c3d000d01a7ce8` 仍含同任务图片集合/receipt 快照 CAS、锁内 claim 关闭态与 extractionId 绑定反例；Guard 精确绑定当前两项 Blob。并发集成未覆盖或回退本轮 CAS。
- **验证**：精确生产 queue Blob 的 V8 behavioral harness 通过：双代次 task-wide pause/resume/cancel、聚合 snapshot、waitForIdle 等待旧代次、8 类非法 generation 拒绝、数字字符串兼容；测试中 pending 列表顺序断言已按真实实现修正。V8 harness 不等同 Node CJS。原生 `node tests/gallery-retry-queue.cjs`、Guard、Chromium、Windows Chrome 与真实网页均 NOT_RUN。
- **Actions**：本次回读输入 HEAD `f8d05780c611bd2e4e0a07d13ece0b25303f1b74` 的 Push Run `50591242372` completed/failure，但 Jobs=0、Artifacts=0；该运行没有执行任何 Step。当前 pull_request 事件仍无可用 run。当前测试状态 `CI_NOT_EXECUTED / NOT_RUN`，不得把零 Job 计为通过或产品测试失败。
- **协作/交付**：当前工具未提供真实子代理启动能力，本轮按单 Agent 多支线交替执行并做 SELF_REVIEW，不虚报并行 Agent。保持 PR Draft / TEST-ONLY，不合并、不制作中间包、不发布。

## 2026-12-20｜PR #102 本批次最新回读与零作业工作流状态（BATCH-READBACK-01）

- **Git 身份**：fix/v4-host-feedback-20261207 分支与 PR #102 head 均为 1826af2939840902925dd18f53760d32e3726147；PR OPEN / DRAFT / 未合并。源码提交链：800bf5838df9cb3135603a0524633af3674e8ea6（来源凭据脱敏）、a9eca2f0e8d4a75b7f4a7fba7c5e0f95d1b68c54（高清候选 MIME 字节签名）、e150ee2b296d544ef325cdeffef6b517cc3277b0（高清跨引擎来源页归一）；对应台账提交 fb33049ade4a419aafa02e4e0aabebae6ea18687、c6eed03798d9ab9c0d9a0af06121de722177532e、1826af2939840902925dd18f53760d32e3726147。
- **定向验证回读**：来源 URL 脱敏链 V8 PASS；后台高清 descriptor 对真实字节签名与 Content-Type 不一致时失败关闭的 V8 PASS；高清 sourcePeerCandidates 在 token/fragment 不同但发布者页一致时返回 advisory candidate、非敏感 view 不同时拒绝、签名原图 URL 保持不变的 V8 PASS。修改后的 JS/CJS 文件语法解析 PASS。工具侧 V8 不等同 Node 原生测试或浏览器实机。
- **Actions 状态**：最新 Push Run 50589127867 状态 completed/failure，但 GitHub 返回 Jobs=[]；该运行没有执行步骤、日志或测试断言。当前 head 的 pull_request 事件没有可用 workflow run。判定为 WORKFLOW_ZERO_JOBS / CI_NOT_EXECUTED / NOT_RUN，不归因为源码测试失败，也不虚构 PASS。
- **Guard 回读**：tools/main_integration_guard.py 已绑定 background.js、search-continuation.js、gallery.js、gallery-hd-background.js、gallery-hd-rules.js 的新 after Blob，并绑定 page extraction、cross-engine provenance、HD DOM、v4-abcd-r6 回归文件 Blob；但 guard 本身未在有效 CI job 中执行，状态仍 NOT_RUN。
- **验收与报告边界**：CURRENT-BASELINE 与 V4-FUNCTION-INHERITANCE-GATE 的 I01–I12 为 7 PARTIAL / 5 OPEN。manifest 为 V4.0.0.28（75 host permissions、2 optional host permissions）。docs/MAIN-V4-FINAL-CONSOLIDATED-EVIDENCE-2026-12-04.md 属 PR #100 历史综合证据；docs/FINAL-TEST-1.19.30.md 属旧版本/旧 PR 报告，均不得覆盖 PR #102 当前验收。最新 Release v1.19.31 与当前 V4.0.0.28 Draft PR 不同线；BUILD-IDENTITY 标记 SOURCE_TREE_METADATA，不是可安装产物身份。
- **本批次交付边界**：已真实修改生产源码及回归/Guard/活动台账；未生成或发布安装包。Node 原生 CJS、完整 workflow、Chromium/Playwright、真实 Google/Bing/Yandex/Baidu/Sogou 页面、Windows Chrome、图库保存关闭重开、原图 SHA-256 与下载链仍 NOT_RUN。I01–I12、详情页高清原图自动关联、失败分页一键恢复、低置信度 OG/JSON-LD 资格、七界面与 Windows Host 验收均不关闭。
- **协作真实性**：当前可用工具没有真实子代理启动能力；本批次为单 Agent 源码执行与 SELF_REVIEW，不将并发 API 请求或自审冒充 5 个子代理。Software Development Audit V1.11.9 与仓库 AGENTS.md 继续为执行依据。

## 2026-12-20｜高清跨引擎来源页身份归一与本批次定向验证补记（HD-SOURCE-PEER-CANONICAL-01）

- **根因｜STATIC_PROVEN**：gallery-hd-rules.js 的 sourcePeerCandidates 原先将 sourcePage 按完整原始 URL 精确比较，并要求无 fragment。普通网页来源凭据脱敏前已保存的旧图库记录，可能因 token 不同或 fragment 不同而无法关联同一发布者页面，导致高清跨引擎同页候选漏检。不能通过放宽候选图片 URL 校验来修复，否则会误动签名原图地址。
- **生产源码整改**：新增独立 safePage 归一化，只作用于发布者 sourcePage：移除 token/access_token/auth/authorization/session/sessionid/sid/signature/sig/key/api_key 查询键并清除 fragment，保留 view 等非敏感查询；peer.url 继续走原有严格 safe 校验，候选图片 URL 不改写、不删除签名、不自动晋升。
- **回归补强**：tests/v4-abcd-r6.cjs 新增同一发布者页面在 token 与 fragment 不同情况下仍能产生 advisory candidate 的测试，并验证非敏感 view 查询不同仍拒绝匹配。现有跨引擎不同 engineId、尺寸、宽高比、detail-page 隔离规则保留。
- **精确身份**：源码提交 e150ee2b296d544ef325cdeffef6b517cc3277b0 / Tree 05e8df29e1d568da9157e5239f202f9a62bac844；gallery-hd-rules.js Blob 37f6106752bb5e0d6f616169c311a7c15f1d32df，tests/v4-abcd-r6.cjs Blob 0280f69925b863d30155f032bf43cb6b292ae830，tools/main_integration_guard.py Blob ee8fe6ad841d9730065a1cef81736a5e3c532b47。
- **定向验证**：V8 语法解析 PASS；sourcePeerCandidates 行为 PASS（不同 token/fragment 同页返回 1 个 advisory candidate；不同 view 参数返回 0；签名原图 URL 的 signature=keep 原样保留）。本批次来源隐私链 V8 行为 PASS（publisherUrl、safePublisherPageUrl、knownSources、mergePageResults.sourcePage、gallery 来源链接均移除敏感键并保留 view=full）；后台高清描述器 V8 行为 PASS（正确 PNG 签名正常返回 image/png，PNG 字节却声明 image/webp 时以 MIME_SIGNATURE_MISMATCH 拒绝）。
- **CI/实机边界**：当前 Push workflow run 50588813350 Jobs=0；没有可用 job log 或原生测试结果，CI/Node CJS/Chromium DOM/Playwright/真实搜索站点/Windows Chrome/图库重开/原图字节全链仍 NOT_RUN。工具侧 V8 测试不冒充 Node 或实机 PASS。
- **报告与基线辨识**：已读取 docs/MAIN-V4-FINAL-CONSOLIDATED-EVIDENCE-2026-12-04.md（PR #100 历史综合证据）及 docs/FINAL-TEST-1.19.30.md（旧版/旧 PR 测试报告）；两者均不是当前 PR #102 V4.0.0.28 的最新验收。当前 CURRENT-BASELINE 与 V4-FUNCTION-INHERITANCE-GATE 仍为 I01–I12：7 PARTIAL / 5 OPEN；manifest 4.0.0.28。Skill 执行版本为 Software Development Audit V1.11.9。当前可用工具没有真实子代理启动能力，本批次单 Agent 执行，不虚报并行子代理。
- **状态保护**：详情页低置信度候选仍不进入原图核验；4MP、SHA-256、真实字节 MIME、预览重定向、图库事务及 Windows Host 门禁未关闭。PR #102 保持 OPEN / DRAFT / TEST-ONLY；不合并、不打包、不发布。

## 2026-12-20｜后台高清候选预检 MIME 字节签名一致性（HD-BACKGROUND-MIME-SIGNATURE-01）

- **根因｜STATIC_PROVEN**：后台高清候选描述器此前只要求 Content-Type 以 image/ 开头，之后虽检查真实栅格尺寸并执行 createImageBitmap 解码，却把响应头 MIME 直接写入候选证据。错误标记为 image/webp 的 PNG 字节可能通过像素解码，形成不真实的 MIME 元数据。该路径是候选对比/后台续核，不是原图身份确认；原图正式核验仍由 gallery-quality.js 的真实字节 SHA-256、MIME 签名、像素尺寸与预览重定向门禁负责。
- **生产源码整改**：gallery-hd-background.js 将声明 MIME 限制到 JPEG/PNG/WebP/GIF/BMP/AVIF/TIFF 白名单；读取有界响应字节后，调用 JingSouPixelsV3.rasterMime 对文件签名识别，并要求签名 MIME 与 Content-Type 一致，否则以 MIME_SIGNATURE_MISMATCH 失败关闭；候选证据 mimeType 改为字节签名识别结果，而非响应头原文。未改变候选 URL、签名参数、授权范围、下载权或原图自动晋升规则。
- **回归补强**：tests/wf-hd-background-dom.py 保留真实 PNG fetch、尺寸/OffscreenCanvas 特征对比和坏栅格拒绝；新增有效 PNG 字节却声明 image/webp 的路由夹具，要求在解码前拒绝 MIME_SIGNATURE_MISMATCH。Guard 将 gallery-hd-background.js after Blob 与 m148 既有 CJS、该 Chromium DOM 回归精确绑定。
- **精确身份**：源码提交 a9eca42495da56b82d21f7b575ba450cce260c58 / Tree 38c2554fbac0464ac4062148d4dcc20abc6b7097；gallery-hd-background.js Blob 6d014ed5f0a2373ded275626dd8e1842aeb26053，tests/wf-hd-background-dom.py Blob be30b2604b17636057da6f8da3dd5c440fa6b4fa，tools/main_integration_guard.py Blob 5fd27d5e487db8fe963c18e8efccda78f6a79704。
- **验证边界**：修改后的 gallery-hd-background.js 已通过工具侧 V8 语法解析；本轮尚未在 Chromium/Playwright 执行 DOM 路由测试，也未执行 native Node CJS、真实 CDN、Windows Chrome、高清图下载/原图证据完整链。相关项目记 NOT_RUN，不将既有离线夹具历史 PASS 冒充本轮 PASS。
- **状态保护**：详情页低置信度候选仍不进入原图核验；原图/预览身份隔离、4MP 阈值、字节 SHA-256、MIME 签名和图库事务门禁不变。高清图实际可用性及 Windows Host 验收不关闭；PR #102 仍 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布。

## 2026-12-20｜来源网站凭据参数脱敏与续采持久化一致性（SOURCE-PROVENANCE-PRIVACY-01）

- **根因｜STATIC_PROVEN**：普通网页来源 sourcePage、跨引擎卡片 publisherPageUrl 与续采 knownSources 之前只验证协议、来源站点及图片文件路径；没有清理 URL 查询凭据。续采新结果合并时即使 sourcePages 已清洗，仍会原样保留输入对象的 sourcePage 字段，导致凭据继续进入图库持久化数据。旧详情页 URL 白名单已有部分敏感键拒绝规则，但未覆盖普通网页/跨引擎来源的写入链。
- **生产源码整改**：background.js 的 publisherUrl 与普通网页 safePublisherPageUrl 在保存来源前移除 token/access_token/auth/authorization/session/sessionid/sid/signature/sig/key/api_key 等敏感查询键并清除 fragment；非敏感参数（例如 view=full）保留。search-continuation.js 的 knownSources 统一清洗 sourcePage 与 sourcePages，且 mergePageResults 新增结果时将 sourcePage 重设为清洗后首个发布者来源，避免原始字段旁路。gallery.js 的来源链接解析对历史旧记录也执行相同脱敏；原图候选 URL 与其必要签名参数不改动，避免破坏高清图实际获取。
- **回归补强**：tests/page-image-extraction.cjs 增加含 token 的普通网页来源输入，要求持久化只保留 ?view=full；tests/cross-engine-source-provenance.cjs 覆盖卡片 publisher URL、续采新记录的 sourcePage/sourcePages、图库来源链接三个入口，验证凭据不进入持久化/展示。既有 provider 搜索页排除、图片文件 URL 排除和诊断日志不泄露断言保留。
- **精确身份**：源码提交 800bf5838df9cb3135603a0524633af3674e8ea6 / Tree 9f8af482623d3324e43e22670fcb3032a20bbc75；background.js Blob 8080acfc68c0b15da71de28e7ea65dab10fe8dae，search-continuation.js Blob b2f74c158b12fa88ff827a9839a242a00d2818bc，gallery.js Blob 90237beb5186c9ea7eb2b5b2613a9a3291eac52b，网页采集测试 Blob 9c430810c90645214b4aec796971c243bd927499，跨引擎来源测试 Blob 25d234a1551a39e687400c62d35c5819fbe41b5f，source guard Blob 2a485bda61b0bfd859be479e1a7d313d92dd2077。Guard 同步三份生产源码 after Blob、两份测试自授权与交叉测试映射；保留分支最新已有的任务恢复 CAS、图库重试与视觉性能改动。
- **验证边界**：本轮已对修改后的 JS/CJS 文件执行工具侧 V8 new Function 语法解析，均 PARSE_PASS；这不是 Node 原生测试，也不是行为测试。新增 Node 回归、完整 CJS、PR Actions、Chromium、真实 Google/Bing/Yandex/Baidu/Sogou 页面、Windows Chrome、图库保存关闭重开及高清图字节验证均尚未执行，记 NOT_RUN，不冒充 PASS。gallery-hd-rules.js 与 gallery-hd-background.js 的高清资格/字节门禁保持原样，本项只保护发布者来源 URL，不修改签名图像 URL。
- **Skill / 方法**：Software Development Audit V1.11.9（main 9cf9509960799cb5d0280c24a4725c6d07441aa3）；命中 ANTI-START-01/02/05/07/11/17/21、ANTI-FAIL-06/09/10、ANTI-DELIVERY-01/08/13；NEW_ANTI_PATTERN=NONE。当前可用工具不提供真实子代理启动能力，本轮为单 Agent 源码执行与 SELF_REVIEW，不把工具并发或自审冒充独立 Agent。
- **状态保护**：SOURCE-PROVENANCE-CROSS-ENGINE-01、PAGE-WEB-COLLECT-PAGINATION-01、PAGE-WEB-COLLECT-DETAIL-01、GOOGLE-IMAGE-SOURCE-01、高清图真实字节/原图证据、I01–I12、27 RAW、七界面及 Windows Host 验收状态均不因本轮局部源码修复而关闭。PR #102 继续 OPEN / DRAFT / TEST-ONLY；不合并、不打包、不发布。

## 2026-12-20｜普通网页分页续作最终写入同任务快照 CAS 补强（PAGE-IMAGE-RESUME-SNAPSHOT-CAS-03）

- **审查发现｜STATIC_PROVEN**：续作入口先在图库共享锁内把原凭证标记为 claimed，随后排入 `pageImageExtractionQueue`；真正采集完成后，`runPageImageExtraction` 再次进入共享存储锁。原最终写入门禁只比较 `previousValue.extractionId`。若排队/采集期间同一 extractionId 下的 `images` 或 `collectionReceipt` 被更新，旧续作仍可通过任务 ID 检查，并以旧 checkpoint 结果覆盖较新的集合/游标。该缺口位于领取凭证锁与最终提交锁之间，旧的“同任务 ID 替换”反例未覆盖同 ID 内容变化。
- **生产源码修复**：`extractPageImages` 新增 `expectedExistingCollectionSnapshot` 约束并传递至 `runPageImageExtraction`。最终写入锁内，除原 extractionId 检查外，还对当前存储的 `images` 与 `collectionReceipt` 执行规范化精确比较；任一变化均以 `EXTRACT_TASK_CHANGED` 拒绝写入，保留更新后的图库状态。续作调用传入领取后已确认的图片集合及 claimed receipt；普通首次采集不受影响。
- **回归补充**：`tests/page-image-extraction.cjs` 新增同一 extractionId 下图片集合变化、分页 pages/cursor 变化两种竞态负例，并加入精确 claimed snapshot 正例；负例要求拒绝写入且新状态完整保留。
- **Guard 同步**：`tools/main_integration_guard.py` 已将 `background.js` after Blob 与 `tests/page-image-extraction.cjs` Blob 更新为本轮精确值。
- **精确源码身份/提交**：生产源码当前分支 Blob `5c6afb4923074773e291404e53b86a0ec3bf18bf`；回归当前分支 Blob `86a68952f2df23206fd0f2bc17c3d000d01a7ce8`；Guard 当前分支 Blob `307cc7336359b21fce0e8605a49178a19daa6446`。当前分支回读确认 `expectedExistingCollectionSnapshot`、同任务图片集合变化与分页游标变化反例仍保留，Guard 已同步绑定当前 background.js 与 page-image-extraction.cjs Blob；本条历史提交 SHA 仅作变更来源追溯，不替代当前 Blob 身份。三项均写入现有 PR 分支，未强推覆盖。
- **验证边界**：源码、测试和 Guard 已写入远端；PR event 对提交 `0c6188c07b0ddbc455a81fb105af4eaf65fd3449` 返回空运行列表；Push Run `50588268469` completed/failure 但 Jobs=0。按 Skill C2 分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不是产品测试失败，也不是 PASS。原生 Node、真实网页或 Windows Chrome 本轮均未执行；新增测试保持 TEST_ADDED / NOT_RUN。最新分支回读：PR HEAD `fc3e04246a558120e8e21fa1bb24bc115f295567`；该 SHA 的 push 与 pull_request workflow run 查询均为空，上一已观测 Push Run `50591023046` 对应较早 HEAD `eea0d16e8022b5af1df47218286e8426d7d8cc73`，Jobs=0、Artifacts=0。按 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN` 处理；不得将历史零 Job 状态冒充当前提交测试结果。PR #102 继续 Draft / TEST-ONLY，不合并、不打包、不发布。
- **本轮预检**：Software Development Audit Skill V1.11.9，main commit `9cf9509960799cb5d0280c24a4725c6d07441aa3`；低效做法清单实际读取为 V1.11.8 Blob `3a34eeae3991a36e7d941f83bcd5ad274745432c`，与项目 AGENTS 中的 V1.8.4 文件名不一致，按仓库精确文件内容/Blob 记录，不伪称版本一致。命中 ANTI-START-01/05/11/17/21；NEW_ANTI_PATTERN=NONE。

## 2026-12-20｜普通网页分页续作原标签页、Document、图片集合与一次性游标证明（PAGE-IMAGE-RESUME-IDENTITY-IDEMPOTENCY-02）

- **基线与并发保护**：从 PR #102 实时 HEAD `c4debe107f0cef8622662319753179b2ad44116d` 开始实现；发现原 PR 分支先后并发前进至 `5076993e565fc4c64c76f5aca2d08d707b5de5af`、`80ac4e865dd2eec53a2dcaf6a9faed439b2a56c0`、`3d9a139086fd4da1092f6bfd5a2ba7501093555c` 后，未强推覆盖。保留图库多标签清理、像素解码栅栏和并发测试门禁，再将分页恢复整改合入当前树。
- **生产源码实现**：`background.js` 新增原标签页 Document receipt 读取与精确比较，绑定 tabId/windowId/groupId/规范 URL/documentId/complete；初始分页采集前及提交前各核验一次，分页每页读取前后继续核对原 Document。分页续作不再接受 detached/null tab；必须找到原标签页并证明仍为同一 Document。
- **提交图片与游标完整性**：对已提交图片的稳定身份集合（HTTP(S) URL 去 fragment、data:image 完整身份）排序后计算 SHA-256；独立计算分页 cursor（mode/sourceUrl/nextUrl/pages/sourceIdentity）摘要，再生成组合 proof。续作入口在操作前及存储锁内重新读取后各自计算并比对；图片集合、分页历史、下一页游标或原页面身份任何变化均拒绝。
- **用户触发与幂等**：图库按钮携带本次 receipt 的一次性 resumeToken；后台验证 gallery sender、原 tab/document、权限和 proof 后，在图库共享存储锁内将凭证原子标记为 claimed 并写后回读。重复点击、旧 token、已 claim 凭证或写入状态不确定时失败关闭。领取凭证后即使后续采集失败也不复用旧 token，避免未知状态下重复执行。
- **导航安全边界**：只允许对已证明的下一页游标执行只读分页采集；`next-page-timeout-or-identity-change` 与 `page-tab-identity-changed` 从 resumableReasons 移除。导航结果不确定时清空 nextUrl 且 resumeAvailable=false；不重放上传，不重放不确定导航。仅页读取失败/超时及已知游标的时间预算停止可申请用户续作。
- **回归修改**：`tests/page-image-extraction.cjs` 覆盖同 URL 不同 Document、window 重分配、错误/重复 token、一次性 claim、图片身份变更、cursor 变更、fragment 稳定身份、导航超时禁止续作、detached source 拒绝，以及原有分页保留与跨域游标拒绝。既有 workflow 已包含 `node tests/page-image-extraction.cjs`，未新增重复 workflow。
- **源码身份**：`background.js` Blob `bbf97509cd82576642ab6cd411302c364772620c`（同时保留并发多标签关闭/manager group 生命周期修复）；`gallery.js` Blob `d7250f03b2cadfda51fbb93f62c1aa370e5baa70`（同时保留像素解码前置栅栏）；`tests/page-image-extraction.cjs` Blob `63117bbf2f582b4f2e92a799329ac94633cd2ff1`；`tools/main_integration_guard.py` Blob `f90cdccb4a185c864666ff64ae547c79362c132b`。Guard 的 background.js after pin 与 page-image-extraction test pin 已同步，且保留并发视觉像素与 retry write-fence 测试 pin。
- **验证状态**：源码与回归已整合为待同步 PR 的单一 tree commit；原生 Node 测试、PR Actions Runner、真实网页、浏览器重启后同 Document 续作和 Windows Chrome 尚未执行，统一标记 NOT_RUN。不得将源码写入或测试断言新增等同于测试 PASS。同步 PR 后读取真实 Job/Step/日志；空 Jobs 仍按 CI_NOT_EXECUTED / NOT_RUN。
- **边界**：此项是普通网页分页只读续作，不涉及图片上传；图库引擎上传回执与 staged/committed 图片摘要继续沿用 checkpoint v2 既有实现，上传状态不确定时不重放。PR #102 维持 Draft / TEST-ONLY，不合并、不打包、不发布。真实子代理启动工具不可用，本批为单 Agent 串行源码推进，未伪称并行或独立审查。

## 2026-12-20｜图库重搜恢复检查点身份与幂等证据绑定（GALLERY-RETRY-RECOVERY-IDENTITY-01）

- **基线**：PR #102 / `fix/v4-host-feedback-20261207`；本轮写入前 PR HEAD `468fb834dc88f418fda81ad6fdf2170d46b34110`，base `c96974d8703c285e40ed97ff960b95d31dddfc03`；Manifest 4.0.0.28。按仓库 AGENTS 与 Software Development Audit Skill V1.11.9 执行。
- **确认缺口**：图库单引擎重搜已有持久化 checkpoint、taskId/taskCreatedAt/engineId、tabId、page URL、next URL、documentId 与人工恢复标志，但 checkpoint 本身没有把原标签页窗口/分组现场、上传结果回执、图库已提交图片集合、当前 staged 图片集合和分页游标作为同一份可校验身份凭证绑定。单独字段存在不等于它们属于同一恢复现场。
- **实际源码修改**：`background.js` 将图库重搜 checkpoint 升为 v2；写入时读取原 tab 当前现场并保存 tabId/windowId/groupId/observedUrl/pending/complete，并使用实际 ResourceCollector document receipt 回读确认同一 documentId，再同时绑定到 tabIdentity 与 cursor；只有 page-committed、标签页稳定、URL 与 Document 完全匹配且上传回执足以证明结果时才标记 recoveryProofEligible；navigation-pending、上传未确认仍不可续作；把 page/pageUrl/nextUrl/documentId/mode 归并为 cursor；保存上传 session 的结构化回执快照；分别对该引擎已提交图片和本次 staged 图片的稳定 identity 集合排序并计算 SHA-256；再将任务代次、引擎、标签页、cursor、上传回执及两组图片摘要组成 checkpointDigest。所有凭证同一检查点写入，并继续强制 `requiresUserAction:true`、`replaySafe:false`，不自动重放上传或不确定导航。
- **回归与正式接线**：扩展 `tests/main-v4-concurrent-engine-recovery.cjs`，检查并发引擎的 v2 checkpoint 同时绑定原标签页窗口/分组、document/cursor、上传回执（仅本地上传场景要求非空）、已提交与 staged 图片集合 SHA-256 及整体 checkpointDigest；夹具明确提供 complete tab 状态。将该测试加入现有 `.github/workflows/main-v4-initial-admission.yml` 的既有定向回归步骤，不另建 workflow。
- **精确 Blob**：`background.js` 新 Blob `f3ac8bbcd356df283ef7411dae7107f8c077fd0b`；`tests/main-v4-concurrent-engine-recovery.cjs` 新 Blob `cae6542f97adc5faa34cd5637ff743119982dd43`；workflow 新 Blob `995f0c26c6628d559d71d10fc90cf48887f5ffc2`。本台账新 Blob 以本次提交回读为准。
- **回归加固**：测试进一步按生产 JSON 字段顺序重算 checkpointDigest，并验证 committed/staged 图片 SHA 与精确 identity 集合一致、游标篡改会使原 digest 失效。测试最终 Blob 为 `b627dd1c136a46b18c24c3e089c861ec6f7a04f0`；测试接线仍在同一既有 admission workflow。
- **验证状态**：background.js 与 CJS 测试通过工具侧 V8 语法解析；digest helper 的工具侧执行因该工具环境不提供 WebCrypto/TextEncoder 而未完成，不能记为功能测试通过。原生 Node、完整 CI、浏览器或 Windows 宿主测试均未运行。PR 新 HEAD `59002014ed4fed8f2a567305f623298b065a32cf` 的 pull_request workflow runs 为空，分类 `CI_NOT_EXECUTED / NOT_RUN`，不以空运行列表冒充 PASS。后续需在 Node 20 Runner 执行 `node tests/main-v4-concurrent-engine-recovery.cjs`、`node tests/main-v4-retry-final-write-fence.cjs` 及相关回归。 `node tests/main-v4-concurrent-engine-recovery.cjs`、`node tests/main-v4-retry-final-write-fence.cjs` 及相关回归，并检查 Actions 是否实际分配 Runner/Steps。
- **边界与剩余工作**：该改动补齐 checkpoint 的证据绑定，不等于已经实现跨重启自动续作。checkpoint 仍不可重放；后续任何真正续作入口必须由用户明确触发，并在执行前重新读取原 task generation、原 tab/window/group、实际 document、上传回执、已提交图片集合及 cursor，逐项与 checkpointDigest 绑定内容比对；无法证明幂等时拒绝续作。上传状态不确定或 navigation-pending 不得重放。真实子代理启动能力当前不可用，未伪称并行 Agent 或独立审查。
- **发布保护**：PR #102 保持 OPEN / DRAFT / TEST-ONLY；不合并、不打包、不发布；I01–I12、27 RAW、七界面及 Windows Host 状态不因本项局部修改而改变。

## 2026-12-20｜视觉匹配模型 V3 第五轮任务代次隔离（VISUAL-MATCH-MODEL-V3-05）

- **发现问题**：V3 排名已按 resultId、URL、当前原始集合唯一性及 taskId 绑定分数；但同一 taskId 在重新生成任务时若被复用，旧记录仍可能被当作当前代次证据。
- **源码修复**：图库 rank scope 新增 createdAt 代次约束；gallery.js 调用评分排序时传入当前 taskCreatedAt。只有 resultId、URL、唯一性、taskId 和 createdAt 全部吻合，才允许视觉分数参与融合排序。
- **回归**：新增同 taskId、不同 createdAt 的负例；原有 stale URL、重复 resultId、跨 taskId 测试继续通过。
- **局部验证**：工具侧 V8 isolate 加载精确源码和 CJS 测试，V3 模型、V2 兼容、高清候选门槛、描述符版本拒绝、URL/身份/task/generation 隔离均通过。未声称原生 Node 或真实浏览器验收。
- **追加调用链审查（同属 V3-05）**：发现“联合证据排序”实际走 `gallery.js → JingSouFusionV3.view → measure`，旧实现只核 taskId/URL，没有校验记录 createdAt；同一 taskId 被复用时，旧视觉分数可进入该排序分支。该问题与 `visual-score.rank` 的已修复路径不同，不能由 V3-05 原有 rank 反例覆盖。
- **源码补强**：`gallery-fusion-v3.js` 的视觉记录现在必须同时匹配唯一图片 URL、taskId，以及安全正整数 createdAt；缺失/非法代次一律不提供视觉分数。`gallery.js` 将 `state.taskCreatedAt` 传入联合证据视图，和普通视觉排序使用同一任务代次边界。
- **新增反例**：同 taskId、同 URL、旧 createdAt；缺失 createdAt；跨 taskId；当前代次正例；实际 gallery 调用必须传递 createdAt。均纳入已接入 PR admission 的 `tests/visual-score-v3.cjs`。
- **CI 现状**：本轮最新源码 HEAD `dec4d6b79ae11f00a5849b7c8fa1dfb60fee1cde` 的 Push Run `50585827251` conclusion=failure 但 Jobs=0，PR event runs=[]；按 Skill V1.11.9 C2 归类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不是产品测试失败；没有 Runner/Steps/日志证据，不重复盲触发。
- **同路径代次边界补齐**：进一步发现图库任务 `createdAt` 缺失时，初始化会回落为 0；此前 `calculateVisualSimilarity` 仍可能计算并写入 generation=0 的视觉记录，而普通 `visual-score.rank` 在 scope 与 record 都为 0 时会接受它。现已要求 scoped record 匹配必须有安全正整数 createdAt，且评分入口在任务 ID/代次缺失或无效时直接拒绝运行；与联合证据排序统一失败关闭。
- **历史测试兼容更新**：`tests/v3-alpha4-6.cjs` 与 `tests/v3-final-evidence-scope.cjs` 的视觉记录夹具补上明确 generation=123/101，保留原有融合、折叠、文本分数及卡片身份断言；新增零代次与缺代次负例。
- **局部验证**：基于 HEAD `dec4d6b79ae11f00a5849b7c8fa1dfb60fee1cde` 的精确 GitHub Blob，在工具侧 V8 isolate 执行 `tests/visual-score-v3.cjs` 与 `tests/v3-final-evidence-scope.cjs`，103 项断言全部完成且无异常；同时解析 8 个 JS/CJS 源文件。此为 V8 + Node builtin shim，不是原生 Node/CJS、完整 `v3-alpha4-6.cjs`、真实浏览器或 Windows 宿主验收。
- **状态**：PR #102 保持 Draft / TEST-ONLY；不改变其他验收项，不合并、不打包、不发布。

## 2026-12-20｜视觉匹配模型 V3 第四轮版本边界防降级（VISUAL-MATCH-MODEL-V3-04）

- **根因**：描述符校验已严格要求 V3 完整特征，但未来/未知的 descriptor version 若不包含 V3 专属字段，仍可能被识别成旧版并进入 V2 兼容公式。
- **源码修复**：明确只接受未标版本的历史 V2、显式 V2、完整 V3；未知版本号拒绝，不允许向旧算法静默降级。V2 descriptor 携带 V3 字段、V3 缺字段及 V2/V3 混合比较仍失败关闭。
- **回归与验证**：新增 version=4 负例；工具侧 V8 isolate 执行当前精确模型与测试 Blob，V3 正反例、V2 兼容、未知版本拒绝、异常数组、身份隔离及高清候选门槛通过。原生 Node/浏览器/真实照片验收仍未执行。
- **发布保护**：PR #102 维持 Draft / TEST-ONLY，不合并、不打包、不发布。

## 2026-12-20｜视觉匹配模型 V3 第三轮图库身份隔离整改（VISUAL-MATCH-MODEL-V3-03）

- **基线**：PR #102 / `fix/v4-host-feedback-20261207`；基于本轮执行时分支 HEAD `a03685333d06e27c60f3262084118671ff8e260c` 增量修改，保留并发提交；main base `c96974d8703c285e40ed97ff960b95d31dddfc03`。
- **发现问题**：`visual-score.rank` 在未提供 scope 时直接信任 Map 中同 result key 的视觉记录，没有始终核对候选 URL 与当前列表唯一性；同一 resultId 被复用、URL 改变或重复卡片可能继承旧视觉分数。生产 gallery 当前传入 task scope，但模块本身的安全边界仍应自洽。
- **源码整改**：不论是否提供 scope，均按当前 raw/visible 集合建立身份计数；视觉记录必须同时匹配唯一 result key、唯一可见卡片、原始 URL、记录 URL。提供 scope 时额外要求 taskId 一致。重复身份、URL 变化、跨任务记录全部降为视觉未核验，不把旧分数用于排序。
- **回归**：新增 stale URL、duplicate result identity、stale task 三类负例；保留原 V3 模型、V2 兼容、文本证据和 URL-only 不得冒充文本证据测试。
- **局部验证**：工具侧 V8 isolate 执行当前精确模型及测试 Blob，V3 合成夹具、严格描述符校验、预计算联合颜色匹配、V2 兼容、高清候选门槛、URL/重复身份/task 隔离全部通过。不是原生 Node 或浏览器实机证据。
- **状态**：CI/Windows/真实照片 Top-K 仍未执行；不更改既有总体验收状态。当前没有真实子代理启动工具，未伪称并行 Agent 审查。PR #102 继续 Draft / TEST-ONLY，不合并、不打包、不发布。

## 2026-12-20｜视觉匹配模型 V3 第二轮性能与输入完整性整改（VISUAL-MATCH-MODEL-V3-02）

- **基线**：PR #102 / `fix/v4-host-feedback-20261207`；本轮代码修改基于最新分支父提交 `fde8de49afee43748ca72689892bf82a1bd45218`，保留并发提交；base main `c96974d8703c285e40ed97ff960b95d31dddfc03`。
- **模型性能根因**：V3 联合 RGB 软匹配此前每张候选都重新构造并排序 4096 个 bin-pair 对象；图库批量比较重复支付相同排序及对象分配成本。
- **性能整改**：将 4096 个联合颜色 bin 配对按距离/i/j 稳定顺序预计算为模块级常量；每次比较复用顺序，距离达到 6（原软核贡献为 0）即停止，参考直方图质量匹配完成后提前退出。保留原距离核、排序次序与 V3 融合权重，不改变既有合成样本预期分数。
- **描述符完整性整改**：64 位 dHash 必须为二值；RGB 与联合 RGB 直方图必须为有限、非负、归一化数据；空间颜色只允许有限 [0,1] 或透明空格 null；16 格边缘和覆盖率必须有限且位于 [0,1]。V3 标记/任一 V3 字段出现时必须提供完整 V3 特征；不完整 V3 不得静默降级 V2；禁止 V2/V3 混合比较。旧 V2 完整描述符仍走历史公式。
- **生产接线**：图库视觉评分状态文案同步更新为 V3 的 dHash、联合 RGB、空间布局、边缘及覆盖率特征；预览透明 letterbox 处理保持不变。
- **新增回归**：异常 hash、NaN RGB、负联合 RGB、超范围 coverage、不完整 V3、V2/V3 混合、未归一化联合直方图均要求失败关闭；源码结构测试锁定联合 bin 顺序必须预计算、单次比较不得重新 sort、无贡献距离必须跳过、质量匹配完成必须提前退出。
- **微基准**：工具侧 V8 isolate 对旧 V3 与优化后 V3 各执行 250 次同一对合成描述符比较；旧路径 464 ms，新路径 104 ms，约 4.46×；输出视觉分数均为 95。该数据是单次微基准，不代表浏览器实机或所有图片分布下的端到端提速。
- **局部验证**：工具侧 V8 isolate 执行 GitHub 精确 Blob：V3 合成夹具、严格描述符拒绝、V2 兼容、高清候选门槛、预计算匹配结构、透明采样及图库方法文案检查全部通过。合成输出仍为同图 100、反向布局 84、斜向异构构图 82、0.8 曝光 90、联合颜色反例 50、透明覆盖反例 50。V8 harness 不等于原生 Node/浏览器 CI。
- **未冒充验收**：原生 Node、Chrome/Edge 实机、真实景观照片人工标注、Top-K 准确率、Windows 宿主和图库跨会话重开仍未执行；不改变 I01–I12、27 RAW、R2-15/R2-16、七界面及 Windows Host 验收状态。
- **审查/并发**：当前工具集没有可启动真实子代理的能力；未将并行工具调用冒充子代理或独立审查。状态 SELF_REVIEW。
- **发布保护**：PR #102 保持 Draft / TEST-ONLY；不合并、不打包、不发布。

## 2026-12-20｜视觉匹配模型 V3 集中优化（VISUAL-MATCH-MODEL-V3-01）

- **源码基线**：PR #102 / `fix/v4-host-feedback-20261207`；本轮父提交 `08920712740c7628971db648b6bc095bac5a0d21`，base main `c96974d8703c285e40ed97ff960b95d31dddfc03`。沿用现有 dHash/RGB V2 入口，不引入远程服务、第三方模型或新权限。
- **根因与模型边界**：独立 RGB 边际直方图会丢失 RGB 联合颜色关系；dHash 与 4×4 平均色不足以完整区分局部纹理；空间采样空区此前未形成独立覆盖证据；图库采样将 letterbox 先铺成白色，导致透明覆盖信息在进入特征提取前丢失。该模型仍是本地像素近似，不是 CLIP、视觉语义 embedding 或人工相关性判断。 高清候选 comparePreview 同步输出 jointColor/edge/coverage；V3 的联合颜色低于 70、边缘低于 70 或覆盖率低于 85 时强制 REVIEW_REQUIRED，不得仅凭总分提升为 SIMILAR_CANDIDATE；V2 旧描述符保持原门槛。
- **生产源码修改**：`visual-score.js` 新增 V3 4×4×4 联合 RGB 直方图、alpha 加权空间颜色、4×4 Sobel 边缘强度和覆盖率；联合颜色采用邻近色软匹配，缓解轻微曝光造成的硬分箱跳变。融合权重：dHash 36%、全局 RGB 10%、联合 RGB 10%、空间布局 34%、边缘 5%、覆盖率 5%；分项结果写入 `visualSimilarityEvidence`。V2 descriptor 继续走旧公式，避免旧会话/历史特征读取断裂。
- **生产接线**：`gallery.js` 预览与高清 descriptor 取消白色 letterbox 预填充，保留透明留白，使覆盖率信息能进入 V3；dHash 仍在特征层按白色背景合成灰度。新增 `tests/visual-score-v3.cjs` 并接入 `main-v4-initial-admission.yml`；`tools/main_integration_guard.py` 同步 gallery.js、visual-score.js 与测试 Blob pins。
- **局部验证**：工具侧 V8 isolate 加载 GitHub 精确 `visual-score.js` 与 `tests/visual-score-v3.cjs`；合成反例全部通过。样本输出：同图 100、反向布局 84、斜向异构构图 82、0.8 曝光 90、同 RGB 边际不同联合颜色 50、透明覆盖相似度 50。该证据为 V8 harness，不是原生 Node 或浏览器实机。
- **CI/宿主**：当前 HEAD 的 `pull_request` 与 `push` workflow run 尚无可读执行结果；状态 `CI_NOT_EXECUTED / NOT_RUN`。Windows Chrome、Edge、真实景观照片 Top-K 人工标注、真实图库持久化重开及用户验收均 `NOT_RUN`。不将合成样本分数称为准确率。
- **路线选择记录**：选择在现有本地 V2 上增量增加联合颜色/空间边缘/覆盖率，保留零外部依赖和旧描述符兼容；预训练语义模型路线因当前仓库未提供已核验模型权重、推理运行时、许可与目标宿主资源，暂不引入；云端视觉 API 路线会引入图片外传、网络依赖和服务成本，不符合本地像素核验现有边界。语义模型能力仍是独立待研究项，不冒充本轮完成。
- **审查/并发**：本轮由单 Agent 通过 GitHub 源码接口串行完成；未调用真实子代理，不记并行 Agent 或独立审查 PASS。当前记录为 `SELF_REVIEW`。
- **状态保护**：PR 仍 Draft / TEST-ONLY；不合并、不打包、不发布。I01–I12、27 RAW、R2-15/R2-16、UI-01—07、Windows Host 与独立审查状态不因本轮模型源码及合成测试而改变。
## 2026-12-19｜图库多引擎重搜 FIFO 排队与视觉入口跨引擎边界审计（GALLERY-ENGINE-RETRY-FIFO-01 / VISUAL-ENTRY-PROVIDER-MATRIX-01）

- 当前基线与提交身份：PR #102 / fix/v4-host-feedback-20261207；修改前 HEAD 8273737eda18f2d192affd3ee6cb192dbd8956b2；本批产品源码提交 HEAD 7ca7e659c74195f5048198472a5a36a1d57b8a97；Manifest 4.0.0.28。生产 Blob：gallery-retry-queue.js ee59f1864c6212c4440a0e7c5c86b83aa2e6f10b、gallery.js 90fabe17e8e40549dd3ef826a3666040d46cd80f、gallery.html be11869cc4e3092431440e633347e64e5e33044b；测试 Blob：tests/gallery-retry-queue.cjs 87d09c55f8579175cf70567dee978de48ecb3816、tests/main-v4-visual-entry-completeness.cjs 82ba5a9945a581fc7d8c2e7d69b184896f5e3f4b；workflow Blob 9cde3fdd101fdc33985db35f687ad05478e204d8。当前活动验收台账仍为唯一动态验收记录。
- 已确认根因：图库引擎右键重搜每次直接发送 retryLiveEngine；同一图库不同引擎在 UI 层没有排队。后台对同一 task 使用相同 network owner，第二次请求会因 owner lock 已占用而报“同一网络任务正在执行”；recovery-guard.js 的租约本身按 taskId+engineId 区分，故 UI 串行队列可复用现有后台单引擎重试链，不改上传/结果提交契约。
- 实际源码整改：新增 gallery-retry-queue.js，按图库 taskId 建立内存 FIFO，串行执行单引擎重搜；同一 task/generation/engine 去重；单引擎失败后继续下一项；每项执行前后校验图库代次、原参考图、关键词、旋转草稿及引擎来源覆盖身份；旧任务/输入变化时跳过尚未执行项。队列不持久化图片、data URL、上传载荷或凭据。保留首次多引擎搜索的原并发策略与 uploadHandoffLimit=1。
- 视觉入口跨引擎审计：已对照 Google/Bing exactHostInput、Yandex/KZ、Pinterest、Baidu/Sogou、Lenso、3D66、知末/集简的实际分派路径。确认 Google/Bing 的跨域 iframe 处理属于精确 provider identity 例外；Baidu 的 ranked selector 路径仍在扫描不完整时失败关闭；Yandex KZ、Pinterest、Lenso、3D66、知末/集简有独立路由/控件状态逻辑。当前没有证据支持把 Google/Bing 例外扩大到所有引擎；未将未观察的外站 DOM 差异登记为已证实缺陷。
- 回归接线：新增 tests/gallery-retry-queue.cjs 覆盖 FIFO 串行、重复引擎抑制、失败继续、输入过期跳过、暂停/恢复/取消待执行项；扩展 tests/main-v4-visual-entry-completeness.cjs 覆盖 Bing exact input 与跨域 iframe、Baidu ranked scan 仍失败关闭；workflow 将两项纳入 PR 初始专项。
- 执行与 CI 分类：本轮在工具侧 V8 isolate 中执行实际 queue CJS 逻辑 5/5，并通过 V8 shim 执行 visual-entry completeness 测试 1 组；这是 V8 shim evidence，不是原生 Node 命令。gallery.js、gallery-retry-queue.js 及两个 CJS 测试完成语法解析。产品源码 HEAD 7ca7e659c74195f5048198472a5a36a1d57b8a97 的 push Run 50473296473，以及台账同步 HEAD 2089eb5eabe1ae1df4f88dd3f8ce826f7c4a3e01 的 push Run 50473333332，均 conclusion=failure 但 Jobs=0；对应 pull_request runs=[]，分类 CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN，不归因产品测试失败，不重复触发相同 API-only 空 Job。原生 Node 22、真实 Google/Bing/Yandex/Pinterest/Baidu/Sogou/Lenso/3D66/知末/集简站点、Windows Chrome 宿主均待实际执行。此项不改变 I01–I12、27 RAW、R2-15/R2-16、七界面 UI-01—07 或 Windows Host 状态；TEST-ONLY，不打包、不标 Ready、不合并、不发布。

## 2026-12-17｜普通网页图片 DOM 覆盖矩阵扩展（PAGE-WEB-COLLECT-PAGINATION-01）

- **生产能力复核**：background.js 当前采集入口已对开放 Shadow DOM、同源 iframe document、img/srcset/picture、data-src/data-lazy-src、CSS background 与 OG/JSON-LD 元数据建立有界遍历；跨域 iframe、closed shadow root 明确不自动访问。此次不重复造采集器、不扩大权限，只补齐端到端离线 Chromium 的正例证据。
- **测试夹具修改**：tests/ad-chromium-page-extraction.py 增加 lazy data-src、responsive srcset、picture source、open Shadow DOM image/background、same-origin srcdoc iframe image/background、OG image 和 JSON-LD image；元数据候选断言必须保持 publisher-metadata/low confidence/originalUrl empty。测试还继续核对 storage readback、精确 gallery tab、隐私脱敏与 egress guard。
- **执行状态**：测试文件已推送且 workflow 原有 Native Chromium webpage extraction transaction step 已运行入口；HEAD 1758c5f7a45189b4f7f8e833a5aba08c6802138d 的 Run 49951378235 与最新文档 HEAD 8f94dccde0dba55ce5d63a2eacc5fc301b1cdc76 的 Run 49951463469 均 conclusion=failure、Jobs=0、Artifacts=0，PR event runs=[]；分类 CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN。本轮没有可用 Runner/Playwright 实际执行，故仅记 TEST_WIRED / NOT_RUN，不记 Chromium PASS。跨域 iframe 与 closed shadow root 作为明确安全边界，不是漏测后擅自放宽。
- **下一步**：先在可用 Node/Chromium Runner 执行 CJS 与离线 Playwright；随后真实普通网页对照 shadow/iframe 可见图、懒加载、响应式候选、元数据候选和图库回读；对 OG/JSON-LD 永远维持低置信度，不把它们升级为真实尺寸/原图证据。

## 2026-12-17｜分页超时与源标签竞态保护（PAGE-WEB-COLLECT-PAGINATION-01）

- **确认缺口**：collectPageImagePagination 对每页 collectOne 直接 await；5 分钟 deadline 只在阶段边界检查，页面提取若 pending 不会超时。source tab 在每页提取前检查，但提取完成后未复核，用户在提取期间导航可能导致旧来源数据被并入结果。后续源码审计发现 next-link DOM probe 的 chrome.scripting.executeScript 也未纳入共享 deadline，renderer/执行调用长期 pending 时会卡住分页任务，且 finally 无法清理临时 crawl tab。
- **实际修改**：background.js 新增 awaitPageImageBudget，将 collectOne 与 next-link DOM probe 都纳入共享 deadline；next-link probe 超时转为 partial / next-link-inspection-timeout，保留此前完成页并清理临时 tab。由于超时时并不知道下一页 URL，明确不生成续采凭证，避免猜测下一页。页面提取超时仍保留已完成页、撤销当前页 visited 标记并生成可续采 checkpoint。提取完成后、写入 pages/merged 前重新核验源 tab ID/URL/pendingUrl；源 tab 已变化则丢弃当前页数据并停止。跨会话 resume 复用同一执行器，因此同样获得提取与探测超时保护；不改页数/图数/总时长上限，不扩大权限。
- **回归与 CI 接线**：tests/page-image-extraction.cjs 增加源 tab 在采集期间导航、挂起第二页提取超时、已完成页保留与 checkpoint 可续采；修正 harness 以抽取真实生产 awaitPageImageBudget helper。workflow 增加 node tests/page-image-extraction.cjs，与 detail、Google source-gallery、cross-engine provenance 测试同一专项步骤执行。
- **证据身份**：background.js commit e15ab3a707abeb5d506b0f64e799e6410c8904f8 / Blob 8ee4519b6c35107e564d7a07fa3efb0b8af2b6ae；tests/page-image-extraction.cjs commit 8767e501de316edc991cfc0558dc859ba924aeed / Blob 167261d62a9471a7487f2c5d8c50664ec9bcd12e；workflow commit 2a25d13ef936d77c7e04f07006990a63c9171c7a / Blob 5ac93bd367779d682669adb09c9c7ac9a9feab23。background/test V8 语法解析 2/2；生产 helper V8 URL-shim/Mock 执行：普通三页完成、源 tab 导航拒绝、挂起提取超时并可续采 3/3。不是原生 Node CJS、离线 Chromium 或真实宿主验收。
- **新增回归**：tests/page-image-extraction.cjs 的注入 Chrome harness 增加 executeScript 永不 resolve 的 next-link probe 反例，要求共享 deadline 到期后返回 partial、保留已完成页、清理临时 tab，并且因 next URL 未知而不开放 resume；这是针对新根因的最小故障注入，原有跨域、循环、分页上限、提取超时及跨会话 checkpoint 反例保留。
- **下一验收**：原生 Node tests/page-image-extraction.cjs；浏览器关闭/重启后使用已保存 checkpoint 一键续采；实机验证 source tab 导航、临时 crawl tab 清理、已完成页保留、当前失败页重试、重复图片跨页合并及 sourcePages 回读。用户切换任务/标签时不得把旧任务的页面结果写入新任务。
- **状态保护**：PAGE-WEB-COLLECT-DETAIL-01 与 PAGE-WEB-COLLECT-RESUME-01 保持未实机验收；GOOGLE-IMAGE-SOURCE-01、SOURCE-PROVENANCE-CROSS-ENGINE-01、I01–I12、27 RAW、R2-15/R2-16、UX/UI 状态不变。TEST-ONLY，不打包、不标 Ready、不合并、不发布。

## 2026-12-17｜详情页采集硬预算与候选数据白名单（PAGE-WEB-COLLECT-DETAIL-01）

- **唯一基线**：PR #102 / fix/v4-host-feedback-20261207；修改前 PR 记录 HEAD 5c5375f3ebf06a3ab8d76ea14415b2f6cee22aae；Manifest 4.0.0.28。权威 Software Development Audit Skill V1.11.9，Blob a1e20205e0bedfa4c5b3d112bad7defaed4e3668；数据飞轮 V1.9.0 Blob 23f0f9344cb6eef0cfedca50e0ae16bb09891e8e；AGENTS Blob 5f937431a4744409c28db9f6e2c6d48bbeb064df。按 ANTI-START-02/04/06/07/10/11、ANTI-FAIL-03/06/09/13/19 执行；NEW_ANTI_PATTERN=NONE。
- **确认缺口**：旧 detailCandidatePayload 先 spread 任意详情提取对象再按黑名单删除，未来新增的证据字段可能漏删并进入图库；详情跟进 45 秒 budget 未覆盖可能长期 pending 的 collectOne/资格注入操作；详情提取期间源 tab 可导航，原流程只在打开详情页前检查身份。
- **实际修改**：page-image-details.js 将详情候选改为显示字段 allowlist；waitForReady、详情页资格检查与 collectOne 全部纳入共享 deadline 超时，超时归类为 partial/budget-exhausted 并执行临时 tab 清理；提取完成后再次检查 source tab ID/URL/pendingUrl，变化则拒绝候选关联。没有扩大 host permission，没有改原图验证/高清规则/Manifest。
- **测试与门禁接线**：tests/page-image-details.cjs 修正 metadata-only 假阳性夹具（此前父图预置了 detailPageCandidates），新增源 tab 导航竞态、挂起提取硬超时/清理，以及原图候选、verified、SHA、MIME、bytes、pixel、HD、download 等伪证据字段不得透传；总计 13 个场景。Workflow main-v4-initial-admission.yml 加入 detail-page、page-image-extraction、Google source-gallery、cross-engine provenance 四个 CJS 入口。
- **提交身份**：page-image-details.js commit 309be5f533dac3573edb8e4316b4d7c1753c9a62 / Blob bc1a767130f5925014ad81322568863b90d2ef31；tests/page-image-details.cjs commit 3a9fb23b811a7261074bd1fa871a838d48a1594a / Blob 335171a1f94fbfa127507255be5d6392b5a40ec8；workflow commit e2cd95d7f244f12bd7abff142705e11e09595f65 / Blob 6ece568d56436adcdcc689e5485a511c50400d9e。两份 JS/CJS 源码 V8 语法解析 2/2；生产 helper 的 URL-shim/Mock 执行验证白名单隔离、源 tab 导航竞态、挂起提取硬超时与临时标签清理 3/3。PR 最新文档 HEAD 2cceb0a7215157258ef84251c3a58957e8c04043 的 Push Run 49950662265 conclusion=failure，但 Jobs=0、Artifacts=0；同 SHA PR event runs=[]，按 V1.11.9 记 CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN，不是产品测试失败。原生 Node CJS、真实网页 DOM、Windows Chrome 均未执行。容器网络 DNS 无法解析 github.com，不能把网络失败改记成测试结果。
- **剩余验收**：运行三项 CJS 回归及完整 CJS；确认 Promise 超时后晚到的底层提取不会改变已保存图库；在真实普通网页验证 shadow/iframe、图片主图关联准确率、详情页重定向/登录墙、源 tab 导航与关闭；图库保存→关闭→重开→切任务→返回，核对父图/详情候选/来源/原图证据身份。详情候选仍是低置信度候选，不得升级为原图或高清候选。
- **状态保护**：PAGE-WEB-COLLECT-PAGINATION-01、PAGE-WEB-COLLECT-RESUME-01、GOOGLE-IMAGE-SOURCE-01、SOURCE-PROVENANCE-CROSS-ENGINE-01 的状态不因本批源码加固而关闭；I01–I12 7 PARTIAL / 5 OPEN / 0 PASS，27 RAW 2 RAW_PASS / 25 RAW_NONZERO，R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01、UI-01–07 维持原状态。TEST-ONLY；不打包、不标 Ready、不合并、不发布。

## 2026-12-17｜跨搜索引擎来源恢复与图库持久化闭环（SOURCE-PROVENANCE-CROSS-ENGINE-01）

- **基线**：PR #102 / `fix/v4-host-feedback-20261207`；修复前 HEAD `de9deb39abc18ab85e4d46e79a68cb4846d08c0c`；PR OPEN / Draft / 未合并；Manifest `4.0.0.28`。通用 Software Development Audit Skill 权威 main 为 V1.11.9 / `9cf9509960799cb5d0280c24a4725c6d07441aa3`；本轮按当前权威版本执行，AGENTS.md 内固定 V1.11.8 视为历史版本记录。
- **根因证据**：Google 专用 DOM 路径已有 `googleSourcePage`，但 Bing/Yandex 结构化卡片路径主要只读 `purl/detail_url/sourceUrl/source` 与首个 anchor；未对卡片自身有限祖先链的来源属性及 `m/data-m/data-bem/data-state` 结构化元数据作统一恢复，DOM 字段换位会使 sourcePage 为空。另有三层 provider-host 过滤不一致：background publisher URL、continuation `knownSources`、gallery `getImageSourcePage` 只覆盖部分引擎，Baidu/360/Yahoo/Startpage/Qwant/DuckDuckGo 等结果页可能被误存/误显示为发布者来源。background `add()` 对非 Google 仅用 `publisherUrl`，未排除图片文件 URL。
- **本批源码修改**：`background.js` 增加有界、卡片作用域的 `sourcePageFromCard`，读取来源属性、受限 JSON 元数据及单图卡片链接；Bing/Yandex parser 在显式字段失败时使用该 helper，并扩充结构化来源键。所有引擎统一通过 `publisherPageUrl` 验证来源，图片文件路径不再冒充网页。background `publisherUrl`、`imageSourcePages`、`search-continuation.js` 的合并来源验证、`gallery.js` 来源链接显示采用同一搜索提供商域名排除集合。
- **新增回归**：`tests/cross-engine-source-provenance.cjs` 覆盖 Bing/Yandex 的 `m.purl` / `data-bem.detail_url`、单图 anchor 与多图歧义拒绝、图片文件 URL 拒绝；覆盖 15 个引擎族的 provider URL 过滤、同引擎去重后发布者来源保留，以及命名图库快照和活动 alias 保存/重开回读。原有 Google 专项测试不替代此新增矩阵。
- **最终源码身份**：最后一次源码/测试修改 HEAD `114a9e5e9d3e6e44ac4f648f28e0ddc4991c82b5`；background Blob `d0d75a5ce38d48a234a26f519929150238b3d54c`，search-continuation Blob `496dee7a711fe3cb8b0051b011c74300d149f649`，gallery Blob `b1fc392d87345f71600336801675ce350bc905af`，新增测试 Blob `a614c96bd918f42d0f78c77ad4ba72663adbf2f6`。随后仅同步本台账；本次同步前 HEAD `627cbcf27a47dde37237be3517d95aa1d5ac84f9`。四个 JS/CJS 文件 V8 语法解析 4/4；15 个 provider-host 样本覆盖断言通过。另对生产 helper 做 V8 URL-shim 执行：Bing/Yandex DOM 来源恢复 2/2、15 个 provider URL 在来源合并与图库解析中拒绝 15/15、同引擎去重后保留发布者来源 15/15。此为 helper 级执行，不是原生 Node CJS、真实 provider DOM 或宿主验收。
- **CI 分类**：HEAD `627cbcf27a47dde37237be3517d95aa1d5ac84f9` push Run `49948559858` conclusion=failure，但 Jobs=0、Artifacts=0；PR event runs=[]。按 V1.11.9 分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不是源码测试失败，也不记 PASS_CI。不得对相同零 Job 路径盲目重试。
- **未关闭验证**：原生 Node CJS、完整回归、真实 Bing/Yandex/其他 provider DOM、Windows Chrome 实际图库关闭/重开及用户点击来源链均 NOT_RUN；新增测试尚不得标 PASS_LOCAL。
- **下一轮实机验收入口**：同一搜索任务分别从 Google、Bing、Yandex（含 KZ/JP 可用地区）、Baidu、Sogou/360 采集；对照卡片来源链接与原始详情 URL；保存图库→关闭图库→重新打开→切换任务→返回原任务；验证来源链接仍指向发布者页面、绝不指向搜索结果页/CDN 图片；同图同引擎重复结果合并保留来源、跨引擎仍独立；无来源卡明确显示缺失而非伪造。记录浏览器/扩展版本、engineId、taskId、tabId/documentId、页面 URL、原始 DOM 字段、图库 taskId 与截图/日志。
- **状态保护**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01、YANDEX-KZ-HOME-CAMERA-01、UI-01–07 均不因离线源码补强而关闭。保持 TEST-ONLY；不合并、不打包、不发布。NEW_ANTI_PATTERN=NONE；复用 ANTI-START-02/04/07/11/15/21/24、ANTI-FAIL-03/06/09/12/17/18、ANTI-DELIVERY-01/09/13/18/19。

## 2026-12-13｜HOST-R2-16 Native Host 文件名读回顺序契约加固

- **唯一基线**：PR #102，分支 `fix/v4-host-feedback-20261207`，修复前 HEAD `ca3d5d9c61d8b431a43b6db670d387231b3883ee`，Tree `ec7b99f2ad8ed9ffaf5584659ccefac86be23efe`；本次只改 Native Host contract 与现有 ACTIVE-ACCEPTANCE 台账，不改生产 C# 行为，不改 main，不新建 PR。
- **静态根因**：生产 `SelectUnique` 已按 SetValue→Current.Value→大小写不敏感比较→窗口身份复核→Invoke 正确执行；旧 contract 仅检查 SetValue、Current.Value、错误码三个 token 是否存在，未约束它们在同一生产方法内的顺序，未来将读回移到 Invoke 后也可能通过。
- **最小整改**：新增两个断言：在 `SelectUnique` 方法范围内严格验证 SetValue、Current.Value、`NATIVE_DIALOG_VALUE_READBACK_MISMATCH`、Invoke 的先后关系；同时锁定 `StringComparison.OrdinalIgnoreCase`。不放宽安全门禁、不改 fallback allowlist、不改真实产品行为。
- **验证边界**：对当前 HEAD 实际读取的生产源码与测试文本执行了远端工具侧断言预检；这是 patch 前静态 fixture 验证，不是完整 Node contract 执行。完整 `node tests/kz-native-host-contract.cjs`、C# 编译、Windows `--self-test`、framed protocol、真实 Chrome UIA 均待当前新 HEAD 的 PR CI / Windows 实机执行，均不记 PASS。
- **状态守恒**：HOST-R2-16、YANDEX-KZ-HOME-CAMERA-01、UX-LEARN-01 继续 OPEN；I01–I12 保持 7 PARTIAL / 5 OPEN / 0 PASS；27 条 RAW 保持 2 RAW_PASS / 25 RAW_NONZERO；不合并、不打包、不发布。
- **触发限制**：此前 Git Database API `update_ref` 的记录证明它未产生 PR synchronize Run；本次仅建立源码提交与远端 HEAD，随后重新查询 Actions。若仍无 PR Run，不重复制造 API-only commit；恢复真实 Git transport 后再执行完整回归。
 
## 2026-12-13｜Arm 唯一权威快照优化后的身份与 CI 回读

- **源码检查点**：PR #102 / `fix/v4-host-feedback-20261207`，最新代码提交 `41b0e7b8f0d83270e94abbfa80c3a9af8974c577` / Tree `c03695fc4d284cd18da5481f178d7abf15201617`；Program.cs Blob `6bbef3dc303eb5aa4c38373f5e10147daecf2429`，contract Blob `e621a9a9961d015da4e4e6b11974dac064bfaf64`，protocol Blob `d89d91b8661fa09acc62ea77dfd22625876b5ed2`，README Blob `950dcd429812576b6cc44e125ab02e3c7e4e1946`。本条为本次活动台账同步前的源码身份；PR 仍 OPEN / DRAFT / 未合并。
- **进一步优化**：Begin 不再执行随后必被覆盖的早期 HWND 扫描；它只建立未授权会话。Arm 在完整 finalize 后、相机 click 前执行唯一权威快照；快照失败则拒绝 Arm，重复 Arm 先撤销旧授权；Select 再次要求 `DialogArmed=true`。减少冗余 UIA 枚举，不降低窗口身份围栏。
- **本轮静态复核**：12 项结构/顺序/状态一致性探针 12/12 命中，包括 Begin 无快照、Arm 唯一快照、Arm 先撤销再授权、Select 必须已 Arm、contract/protocol 动态计数、README 协议一致。此结果仅为静态源码回读，不是 Node、C# 或 Windows 测试。
- **最新代码 CI**：Run `49057536198`（HEAD `41b0e7b8f0d83270e94abbfa80c3a9af8974c577`）completed/failure，Jobs=0、Artifacts=0；前序文档同步 Run `49057461689` 同样 Jobs=0。没有 runner、step 或测试日志，分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`；不能归因产品编译或测试失败，也不再对同类零 Job 环境原样重试。
- **状态保护**：I01–I12=7 PARTIAL / 5 OPEN / 0 PASS；27 RAW=2 RAW_PASS / 25 RAW_NONZERO；HOST-R2-16、R2-15、R2-16、UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01 及 UI-01–07 状态不变。Windows 编译、自检、协议执行、真实 Chrome 文件窗口、网页字节回读、Yandex 接受和独立 KZ Images 实际切换仍 NOT_RUN；TEST-ONLY，不打包、不合并、不发布。

---

## 2026-12-13｜移除 Native Host Begin 阶段重复 HWND 扫描

- **基线身份**：修复前 HEAD `0f462c42c2aaa1c3f17ffcce92017f5309afcc70`；Program.cs Blob `cb666060a37befcb18353c712c9c59a4d85af76b`，contract Blob `2b3c386c5df5dcfabadf9c7a4bfbbd07fab4c7f2`，README Blob `c63e37ca0aeb97c9ab7b329194c5a43a129ec9d9`，活动台账 Blob `3931aa8a5783b58686133dfdc377ec0096c6d630`。
- **原因**：Arm 已在完整图片 finalize 后、目标 document 相机 click 前重新获取唯一有效的 HWND 基线；Begin 时的早期快照随后必然被 Arm 覆盖，不参与 Select 判定，属于无效重复 UIA 扫描，并额外增加 Native Host 启动阶段开销。
- **优化**：Begin 直接初始化空的未授权 HWND 集合，保持 `DialogArmed=false`；Arm 是唯一负责取得并写入权威 HWND 快照的阶段。Arm 快照失败仍失败关闭，Select 仍强制检查 `DialogArmed`。没有放宽父进程、唯一窗口、标题、控件或 Invoke 后身份校验。
- **回归契约**：新增断言要求 Begin 不得调用快照方法、Arm 必须调用；此前的失败快照、重 Arm 撤销旧授权、未 Arm Select 拒绝和运行时动态计数继续保留。仅完成源码静态一致性检查，Node/C# 尚未执行。
- **状态保护**：I01–I12=7 PARTIAL / 5 OPEN / 0 PASS；27 RAW=2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01、UI-01–07 原状态不变。CI 仍 Jobs=0；Windows 编译/自检/协议与真实 Chrome/Yandex 实测仍 NOT_RUN；TEST-ONLY，不打包、不合并、不发布。

---

## 2026-12-13｜Native Host 快照失败关闭与 Arm 状态门禁收口

- **唯一基线**：PR #102 / `fix/v4-host-feedback-20261207`；本批产品源码 HEAD `635847fb0e0d8969816b586d425719d64e17e453` / Tree `b74dc214bd0dd4896e11738707b5bec5952472c4`；PR OPEN / DRAFT / 未合并。上一批检查点 `6ee76ea8fe6452afae072fd83e775bf71d436754`。当前活动台账仍为本文件；CURRENT-BASELINE 只保留索引。
- **文件身份**：Program.cs `cb666060a37befcb18353c712c9c59a4d85af76b`；contract `2b3c386c5df5dcfabadf9c7a4bfbbd07fab4c7f2`；protocol `d89d91b8661fa09acc62ea77dfd22625876b5ed2`；background.js `59c3da3a33dfe93ef8c4292535a05edf239e3202`；README `c63e37ca0aeb97c9ab7b329194c5a43a129ec9d9`。
- **STATIC_PROVEN 根因与修复**：上一版快照 API 用空数组混淆“成功枚举但无既存窗口”与“Chrome 父进程/枚举失败”；Arm 曾把空数组签为成功，导致既存合标题窗口可能被误认。现改为显式 `DialogSnapshot(Ok,Code,Handles)`；缺失父进程、非 Chrome 父进程、枚举异常均失败；Arm 先撤销旧 `DialogArmed`，只有本次快照成功才重新授权；Select 独立拒绝未 Arm 会话。新增 `NATIVE_DIALOG_SNAPSHOT_FAILED` 安全前置回退码；Invoke/断连/超时/readback 不确定继续禁止自动重交。
- **协议/契约变化**：Node 子进程不是 Chrome Native Messaging 父进程，因此协议测试现在验证 finalize 前 Arm 拒绝、非 Chrome 父进程 Arm 拒绝、未 Arm Select 拒绝；真实 Chrome 父进程成功 Arm 留给真实 Windows Chrome。contract 与 protocol 测试输出改为运行时动态计数；修正原 contract 56 个断言点却输出 45 的错误统计。工具侧对远端源码执行 14 项结构/顺序/状态一致性探针，14/14 命中；这是静态回读，不是 Node/C# 测试。
- **CI**：最新代码提交对应 Run `49057360214`（HEAD `635847fb0e0d8969816b586d425719d64e17e453`）completed/failure，jobs=0、artifacts=0、无 runner/steps/log；标记 `CI_NOT_EXECUTED / ENVIRONMENT_BLOCKED / NOT_RUN`，不归因产品测试失败。Run `49057297332`（前一代码 HEAD `3ef9ea6d`）同样 Jobs=0。按 ANTI-FAIL-13/14 与 Skill C2/ANTI-DELIVERY-08，停止原样重试，不删减工作流、不放宽门禁。
- **执行纪律**：已回读仓库 `AGENTS.md` Blob `5f937431a4744409c28db9f6e2c6d48bbeb064df`、CURRENT-BASELINE 索引 Blob `6d435f416b22cddec9853a7e6ec2b2b1d66c680a`；通用 Skill V1.11.8 main commit `7478b9d5168bf2984159e436d1831489ccc040ed`。复用 ANTI-START-21/23/24；失败分类 ANTI-FAIL-06/13/14；交付保护 ANTI-DELIVERY-08/09/13；D1 本批无删除，`NEW_ANTI_PATTERN=NONE`。三轮均为单模型 SELF_REVIEW，不声称独立审查。
- **状态保护**：I01–I12 仍为 7 PARTIAL / 5 OPEN / 0 PASS；27 条历史 RAW 仍为 2 RAW_PASS / 25 RAW_NONZERO；R2-15、R2-16、UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01、UI-01–07 状态不变。Windows 编译、自检、协议真实执行、Chrome 文件窗口、网页字节回读、Yandex 接受及 KZ Images 实际切换均 NOT_RUN；TEST-ONLY，不打包、不合并、不发布。

---

## 2026-12-13｜Arm 快照授权复核与测试契约同步

- **基线身份**：修复前 HEAD `3ef9ea6de80a423a0ff033ffdccbdd7886220e08`；Program.cs Blob `4d1ae338609ba9b7a39d9e02c4963f4a8f50e4b3`，contract test Blob `92b6d45744ec0db9fa0bbb38b4cd9196543d52fd`，活动台账 Blob `6de04f2335f40438a917bc441645f1cbc01a2604`。
- **二次审查修正**：将 Arm 改为先撤销已有 `DialogArmed` 授权，再获取当前 Chrome 父进程与 HWND 快照；只有本次快照成功才重新设置授权。这样即使重复 Arm 时快照失败，也不会遗留上一次的有效授权。
- **契约同步**：修正上一提交中仍引用旧变量名 `existingDialogHandles` 的静态断言，改为检查 `snapshot.Handles` 与 `DialogArmed=true` 的原子更新；增加失败重 Arm 撤销授权断言。contract/protocol 断言计数由运行时动态输出，避免硬编码统计漂移。
- **CI 结果**：Run `49057297332`（HEAD `3ef9ea6de80a423a0ff033ffdccbdd7886220e08`）completed/failure，Jobs=0，Artifacts=0；没有编译或测试日志。继续标记 `CI_JOB_CREATION_BLOCKED / NOT_RUN`，不以重复 push 代替环境修复。
- **状态保护**：I01–I12=7 PARTIAL / 5 OPEN / 0 PASS；27 RAW=2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01、UI-01–07 不变。Windows 构建、自检、协议、真实 Chrome、网页字节回读、Yandex 接受及独立 KZ Images 切换仍 NOT_RUN；TEST-ONLY，不打包、不合并、不发布。

---

## 2026-12-13｜Native Host Arm 快照失败关闭

- **基线身份**：修复前 HEAD `6ee76ea8fe6452afae072fd83e775bf71d436754`；Program.cs Blob `7a4ab41efc00d250c7c6f621852920b8da8a7ca0`，background.js Blob `08745492c4ff4a41ce5e89c3c6a2275fe1d34c0b`，contract/protocol tests 分别为 `27ade1ce1877027a266411c78a8107be7def6368` / `02fe3ca4b70bbb38e8bdb6c57f8ed8e1ecef6fda`。
- **根因（STATIC_PROVEN）**：`SnapshotCurrentDialogHandles()` 在 Chrome 父进程无法识别、进程查询失败时返回空数组；`Arm()` 无条件把空数组写为成功快照并回 `NATIVE_SESSION_ARMED`。空快照导致 `SelectUnique` 无法区分既存窗口与 arm 后新窗口，可能将既存的合标题文件窗口误当成本任务窗口。
- **修复**：快照返回显式 `DialogSnapshot(Ok,Code,Handles)`；无 Chrome 父进程、父进程非 Chrome、枚举异常分别失败关闭。Begin 可保存非授权初始快照，但 Arm 只有在快照成功后才设置 `DialogArmed=true`；Select 增加独立 `DialogArmed` 检查，不能绕过 Arm。新增 `NATIVE_DIALOG_SNAPSHOT_FAILED` 的前置失败安全回退分类；断连/超时/Invoke/readback 不确定仍不允许回退。
- **协议测试调整**：CI framed protocol 由 Node 子进程启动 Host，父进程不是 Chrome，因此不再错误地断言 Arm 成功；新增 finalize 前 Arm 必须拒绝、非 Chrome 父进程 Arm 必须拒绝、未 Arm 的 Select 必须拒绝。真实 Chrome 父进程下 Arm 成功仍留给 Windows Chrome 实测，不以 Node 子进程模拟。
- **测试计数修正**：contract 与 protocol 测试改为运行时动态计数，不再硬编码可能过期的 assertions 数字。原 contract 源码包含 56 个动态断言点，却输出 45；此次修复消除报告数字与真实断言数量不一致的问题。
- **验证边界**：本次仅修改源码、契约和协议测试；尚未实际执行 Node、C# 编译或 Windows 自检，不能记 PASS。GitHub Actions Run `49056577427`（HEAD `6ee76ea8fe6452afae072fd83e775bf71d436754`）Jobs=0；继续不对零 Job 环境原样重试。
- **状态保护**：I01–I12=7 PARTIAL / 5 OPEN / 0 PASS；27 RAW=2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01、UI-01–07 原状态不变。真实 Chrome HWND、网页字节回读、Yandex 接受和独立 KZ Images 切换仍 NOT_RUN；TEST-ONLY，不打包、不合并、不发布。

---

## 2026-12-13｜Native Host 对话框身份基线缩短到相机触发前

- **基线身份**：修复前 HEAD `d7c00f88f8b7b93ba35be4c47202eff7e831b47b`；`background.js` Blob `7b74c18cdf9dd1c401ba7a070ac990a085450a03`，`tools/kz-native-host/Program.cs` Blob `77b66fcdb2f571bbc8aba8219cbc4ad65519dfc0`，Host contract/protocol test 分别为 `f8ff1ea14a66ab29548d260f98d68ae66765dc72` / `d8c0dfbe894ff5550be9a24dac9a989b9a9edf10`。
- **修复后源码身份**：当前代码与测试提交 `25dfa694227b681086b1fbf2b4c8645f4f48fe9a` / Tree `9b37e41fbfcb8c231a31f9580d027b62a724fd3f`；background `08745492c4ff4a41ce5e89c3c6a2275fe1d34c0b`、Program `7a4ab41efc00d250c7c6f621852920b8da8a7ca0`、contract `27ade1ce1877027a266411c78a8107be7def6368`、protocol `02fe3ca4b70bbb38e8bdb6c57f8ed8e1ecef6fda`。本段台账当前版本随同一源码提交原子写入。
- **根因（STATIC_PROVEN）**：宿主原先只在 `begin` 时快照 Chrome `#32770` HWND，之后还要传输全部分块并 finalize，再触发目标 document 的相机点击。窗口识别只要求“Begin 后新出现”，所以这段传输时间内由用户在 Chrome 其他标签页打开的新文件窗口也可能被误认作目标窗口；Native session 的 tab/document/URL 绑定并不能证明 HWND 来自该目标标签页。
- **修复**：增加 `arm` 协议命令；完整字节 finalize 后、执行目标页面相机 click 前，扩展要求宿主刷新当前 HWND 基线。宿主只接受 arm 之后新出现的唯一 Chrome 文件窗口，并继续复核 HWND、父进程、标题、控件与 Pattern。保留 begin 初始快照作为早期记录，不降低既有围栏。
- **回归资产**：Host contract 增加 arm 命令、快照覆盖及扩展调用顺序断言（45 assertions）；framed protocol 增加 arm 请求/回执正例（26 assertions）；README 更新协议序列。工具侧对远端源码执行了匹配/顺序/白名单一致性探针，但这不是仓库 Node 测试运行，Node/C# 实际执行仍 NOT_RUN。
- **Skill 预检/数据飞轮**：通用 Skill V1.11.8 main commit `7478b9d5168bf2984159e436d1831489ccc040ed`；START 复用 ANTI-START-21/23 与已有源码资产；FAIL 命中 ANTI-FAIL-06/13/14，三次零 Job 后依 DF-02.8/9 换轨，不再盲重试；DELIVERY 命中 ANTI-DELIVERY-08/13；`NEW_ANTI_PATTERN=NONE`。
- **验证与限制**：近期三次 push CI Run `49056274357`、`49056324847`、`49056350943` 均 Jobs=0；依 DF-02.8/9、ANTI-DELIVERY-08，不再对相同零 Job 环境原样重试。当前可用容器有 Node 但无 .NET SDK，且 GitHub clone DNS 不可用；没有第二个真实 Windows runner，Windows 编译/自检/协议仍 NOT_RUN。下一步需恢复有 Job 的 Windows runner 或提供可执行 Windows 环境；不能以静态断言代替。
- **状态保护**：I01–I12=7 PARTIAL / 5 OPEN / 0 PASS；27 RAW=2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01、UI-01–07 均不变。真实 Chrome HWND、网页字节回读、Yandex 接受及独立 KZ Images 实际切换仍 NOT_RUN；TEST-ONLY，不打包、不合并、不发布。

---

## 2026-12-13｜Native preselection fallback 白名单执行修复

- **基线身份**：修复前 PR #102 / `fix/v4-host-feedback-20261207` HEAD `0eb4af1c0ee933283d207395771838566e4c542f` / Tree `b215220a8a77d3eaeb5fe341c31755078ae116d2`；产品源码 `background.js` Blob `132236a7076e5bb9dff08bcd688d35d2cd00f276`，Host contract test Blob `507fd8f2c70409c6ab87df59425f3fe8dcd5163b`。只修改当前活动分支，不触碰历史 RAW 原件。
- **修复后身份**：代码与回归测试原子提交 `da5d0a8ab32fb3a6cd2a697b60de72b77aea5d95` / Tree `52d43ab7ea837c8cea907b6b0349281c855d40c9`；`background.js` Blob `7b74c18cdf9dd1c401ba7a070ac990a085450a03`，contract test Blob `f8ff1ea14a66ab29548d260f98d68ae66765dc72`。本次以台账更新触发当前源码身份的 push CI，不改变任何验收状态。
- **根因（STATIC_PROVEN）**：`kzNativeCall` 已按 `KZ_NATIVE_PRESELECTION_FALLBACK_CODES` 和显式本地错误标记安全状态，但 `runKzNativePickerHandoff` 的 catch 又把所有未点击前的 `NATIVE_*` / `KZ_NATIVE_*` 错误统一提升为 fallback-safe，覆盖了 `KZ_NATIVE_HOST_DISCONNECTED`、`KZ_NATIVE_HOST_TIMEOUT` 等明确 false 的结果，导致白名单失效。
- **修复**：删除 catch 阶段两条宽泛标记；保留 `kzNativeCall` 的精确 Host 错误白名单，以及各调用点显式传入的本地 preselection 安全标志。Invoke 不确定、Host 断连/超时、selection/readback 不确定不被 catch 重新授权。
- **回归保护**：`tests/kz-native-host-contract.cjs` 新增白名单抽取与负例（当前 Blob `f8ff1ea14a66ab29548d260f98d68ae66765dc72`），明确排除 Host 断连、超时、Invoke 不确定和网页字节回读不确定，并断言 catch 不得直接写入 `kzNativeFallbackSafe=true`；matcher 已校正为匹配源码真实 Set 声明，契约断言由 34 项扩展为 42 项。本次仅完成源码/测试契约修改；尚未实际运行 Node 测试或 Windows 构建，不能记 PASS。
- **CI 证据**：HEAD `95602a72` 的 Run `49055329117`、文档 HEAD `0eb4af1c` 的 Run `49055366427`，以及本次修复提交链 Run `49056274357`（HEAD `eeee98da`）、`49056324847`（HEAD `da5d0a8`）、`49056350943`（HEAD `4fba726`）均为 completed/failure、Jobs=0；已逐一读取 jobs endpoint，三条新 Run 同样 `jobs=[]`、artifacts=0，之前两条 check-runs=0 且 logs endpoint 404。当前 workflow 文件确有三个 Job 且 workflow state=active；三次真实 push 触发仍未创建任何 Job，故保持 `CI_JOB_CREATION_BLOCKED / NOT_RUN`，不归因于产品编译或测试失败，也不再原样重试。
- **验收状态保护**：I01–I12 仍为 7 PARTIAL / 5 OPEN / 0 PASS；27 条历史 RAW 仍为 2 RAW_PASS / 25 RAW_NONZERO；R2-15、R2-16、UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01、UI-01–07 均保持原状态。Windows 编译、自检、协议、真实 Chrome 文件窗口、网页字节回读、Yandex 接受及 KZ Images 实际切换仍 NOT_RUN；保持 TEST-ONLY，不打包、不合并、不发布。

---

## 2026-12-13｜Native Messaging 失败分级与 KZ Images 自动回退收束

- **源码身份**：PR #102 活动分支在本记录前的产品源码提交为 `95602a72b2cc8913666edf00a975928d4dd062a8` / Tree `57776f1f43a536e5438ac172117eabcc694e9b92`；本批仅在现有 `background.js`、Native Host contract test 和 README 内收束，不新增产品入口或第二条实现。
- **失败分级修复**：新增 `KZ_NATIVE_PRESELECTION_FALLBACK_CODES` 白名单，涵盖没有对话框、父进程不匹配、预存/未知/多窗口、控件/Pattern/身份/权限围栏失败等可证明尚未 Invoke 的前置错误。后台只对该白名单设置 `kzNativeFallbackSafe`，由现有统一失败路径停止首页任务并启动独立 `yandex-kz-reverse-images`；`NATIVE_DIALOG_ACTION_FAILED`、Host disconnect/timeout、selection-issued 后 file-change/hash readback 不确定均不加入白名单，避免重复提交。
- **回归契约**：`tests/kz-native-host-contract.cjs` 扩展到 34 assertions，核对安全回退白名单完整性并明确排除 Invoke 不确定错误；README 同步失败边界。源码与静态契约已回读，未实际运行。
- **验证状态**：Actions 最新可读 push run `49055256518`（HEAD `b1b65cf6292611588a695a6843425a17cba3637e`）仍 Jobs=0；本次源码提交尚无 Windows runner 证据。Windows 编译、自检、协议、真实 Chrome UIA、网页字节读回、Yandex 接受/结果回执仍 NOT_RUN；不得记 PASS。
- **状态保护**：UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01、HOST-R2-16 保持 OPEN；I01–I12 保持 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 原始回放不改写；不打包、不合并、不发布。

---

## 2026-12-13｜Native Host UIA 对话框身份围栏补强

- **当前唯一源码身份（本记录写入前）**：PR #102 / `fix/v4-host-feedback-20261207`，产品源码 HEAD `db7ea5c3d3942869f5aef94ad900c655531e4bb7`，Tree `0f9c07b2cc68200da48df84e48f416cbbb425a6d`；PR 仍 OPEN / Draft / TEST-ONLY / 未合并。当前唯一活动台账继续为本文件；CURRENT-BASELINE 仅保留索引。
- **新增已实现的安全围栏**：`tools/kz-native-host/Program.cs` 在 Native session `begin` 阶段先快照 Chrome 父进程现存 `#32770` 模态窗口 HWND；`select` 只接受 begin 后新出现的唯一窗口，拒绝既存窗口、未知标题、多窗口；填写路径后再次核对同一 HWND，避免把用户先前打开的文件窗口误当成本任务相机弹窗。新纯逻辑分类器覆盖 `NATIVE_DIALOG_PREEXISTING` / `NATIVE_DIALOG_READY` / `NATIVE_DIALOG_UNRECOGNIZED`；Windows 自检新增三项反例。文件 Blob：Program.cs `41bd08e0c57b8a08dd1982780b992c24d980be7d`，Native host contract test `a7190762346294866721e9382244b68608808958`，README `7ca3954f41de5151f358ff8829eff2c972c0dbc0`。
- **安装与权限约束继续保持**：Manifest 无稳定 `key`；`nativeMessaging` 仅 optional；HKCU 安装器要求用户确认当前实际加载扩展 ID，host manifest 仅写精确 `chrome-extension://<ID>/` origin；不使用通配符、不申请 `debugger`。扩展后台已有 connectNative、task/tab/document/URL 绑定、192 KiB chunk、SHA-256、TTL、首页相机触发、file-change 与 File.arrayBuffer 哈希回读；网站接受仍须后续真实结果回执。
- **UIA 身份围栏验证层级**：源码和静态契约已更新，Windows 编译、`--self-test`、协议测试尚无可读取 runner 结果；不能把新自检源码或 README 说明当成实际 PASS。程序化相机点击是否打开真实 Chrome 原生文件窗口、UIA HWND 唯一性、真实网页 file-change/readback、Yandex KZ 接受与结果回执均仍 NOT_RUN。
- **CI 分支阻断**：Run `48954586279`、`49054792296`、`49054913128`、`49055024884` 等 push runs 均显示 `Jobs=0`；本轮已从“依赖 PR payload 的 job if”换轨为“仅活动分支 push、三个 Job 无 job-level if、HEAD 绑定 github.sha”，但最新可读 run `49055024884` 仍未创建任何 Job。不能继续原样重试，也不能归因为 C# 失败；标记 `CI_JOB_CREATION_BLOCKED / NOT_RUN`，需要从 GitHub Actions workflow 详情/仓库运行权限或实际 Git push/runner 环境另行定位。workflow/test 源码改动保留在当前分支，不放宽测试或删减步骤。
- **状态保护**：I01–I12 仍 `7 PARTIAL / 5 OPEN / 0 PASS`；27 条历史 RAW 仍 `2 RAW_PASS / 25 RAW_NONZERO`；UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01、HOST-R2-15/16、UX-GALLERY-VERIFY-01、UI-01–07 均不因本次 UIA 静态补强而关闭。未制作产品安装包，未合并、未发布。

---

## 2026-12-13｜活动分支 push 准入条件二次收束

- **修复后的代码身份**：PR #102 当前分支在本记录写入前为 `a6479953819cd1cbfd59a8c57e3e1e7fdb6f31d6` / Tree `37f0695f06278a6dcce49400d33bac777aa5626c`；前序原子提交 `74aa032bc2422eccef59a591dff93442e1770ec1` 增加精确分支 push 触发、三个 Job push 准入和 HEAD fallback；`51f2173b406de24ad8f631bafc5335e2e3bc61e7` 修正测试中的正则转义；`a6479953819cd1cbfd59a8c57e3e1e7fdb6f31d6` 将 Job 条件简化为精确 `github.ref` 与 PR head 条件，避免依赖 push payload 中不存在的 pull_request 字段。
- **原始失败保留**：Run `48954586279`（HEAD `3c99f11d`）与 Run `49054792296`（HEAD `d585da7a`）均为 push 事件、Jobs=0、failure；没有测试步骤执行，故不能归类为产品源码或 Windows 编译失败，也不能记作修复通过。
- **本次触发策略**：Git Database API 的 create_commit/update_ref 只推进 ref，未观察到相应 Actions push run；为使最新完整 HEAD 获得真实 push 触发，本次通过唯一活动台账的正常 contents 更新形成后续提交。以新提交的实际 workflow run/job/steps 为准；如果仍无 runner 或 jobs，保持 NOT_RUN/ENVIRONMENT_BLOCKED，不重复原样重试。
- **验证修正守恒**：`tests/m144-workflow-single-trigger.cjs` 已核对触发器限定活动分支、三个 Job 的分支条件、push 下 `JINGSOU_PR_HEAD` 使用 `github.sha`，并保留原 M144 单触发规则。文件尚待最新 runner 实际执行，静态回读不记测试 PASS。
- **未改变的产品门禁**：Native Messaging 权限仍为 optional、Manifest 不固定 key、安装器精确绑定用户当前扩展 ID；不使用通配 origin 或 debugger。Windows host compile/protocol、UIA 唯一窗口、Chrome 实际相机弹窗、网站 file-change/bytes readback/Yandex 接受及结果回执仍分别验收，不以 CI workflow 修复代替。

---

## 2026-12-13｜KZ Native Messaging 交接闭环接续：修复活动门禁触发条件

- **当前唯一源码身份（本记录写入前）**：PR #102 / `fix/v4-host-feedback-20261207` → `main`；源代码修复提交 `74aa032bc2422eccef59a591dff93442e1770ec1`，Tree `1524ed742097d8c871f07639d89e64807a8a5ab7`，父提交 `3c99f11da5c22d08bc705f67fdb3bd22d198baf3`。PR 仍 OPEN / Draft / TEST-ONLY / 未合并。
- **最新源码盘点**：Native Host 已存在于当前分支：`tools/kz-native-host/Program.cs` Blob `a6ae75c2fbe5d8fe9d570674780b7ef8b234a051`；项目文件 `ea7f79b06acdfd2295d0e138358b546d74b308ab`；安装脚本 `34f4f8e301f32ce4455b00517ede55a318aeab46`；卸载脚本 `ce8c7a458369a4fbe5e24aa7fb63a5a92ab8264f`；协议测试 `d8c0dfbe894ff5550be9a24dac9a989b9a9edf10`；安装/权限契约测试 `b395f42900aea2cc8e2f194b9e9f928a9cbf0a9e`。Manifest 没有稳定 `key`，`nativeMessaging` 仅列在 `optional_permissions`；安装脚本要求用户输入并二次确认当前实际加载的 32 位扩展 ID，host manifest 的 `allowed_origins` 只写入该唯一 ID，不含通配符。
- **扩展侧接线核实**：`background.js` 已有 `chrome.runtime.connectNative("com.jingsou.kz_native_host")`、192 KiB 分块、SHA-256、taskId/tabId/documentId/URL 校验、按 documentId 注入首页相机触发、UIA 选择后 file-change 与 File.arrayBuffer SHA-256 读回；popup 搜索用户手势路径请求 optional `nativeMessaging`。`upload-runtime.js` 仍保留首页 manual-only fail-closed 作为非后台通道的保护，不得误判为 Native 主链已完成。网站接受/搜索结果必须由后续正式 readiness 与结果回执确认，Native host 的 selection-issued 不是站点接受回执。
- **CI 根因（真实失败证据）**：Run `48954586279` 对提交 `3c99f11da5c22d08bc705f67fdb3bd22d198baf3` 为 `push` 事件、conclusion=failure、Jobs=0；Run `48954582909` 同样 Jobs=0。主 workflow 原仅声明 `pull_request`，而 PR 分支新增的 workflow 尚未在 base 分支，且 Job 条件只读 `github.event.pull_request.*`；删除独立 Windows workflow 后，branch push 无可运行 Job。此为 workflow 准入条件/触发事件错配，不能记作 C# 编译或协议测试失败。
- **本次原子修复**：提交 `74aa032bc2422eccef59a591dff93442e1770ec1` 同时修改 `.github/workflows/main-v4-initial-admission.yml` 与 `tests/m144-workflow-single-trigger.cjs`：新增仅限活动分支的 push trigger；初始准入、历史回放、Windows Native Host 三个 Job 均允许该精确 push ref；`JINGSOU_PR_HEAD` 在 push 事件回退到 `github.sha`；增加 workflow trigger/job gate/HEAD 绑定回归断言。未改产品上传逻辑、权限范围或历史证据。
- **本次修复后的验证状态**：Git ref 已 fast-forward 到 `74aa032bc2422eccef59a591dff93442e1770ec1`，PR #102 head 回读一致。该提交目前没有可读取的 Actions run 或 status；因此 workflow 修复测试、Windows 编译、自检、协议测试均为 `NOT_RUN`，不能因源码/测试存在而记 PASS。旧 Run 489545 的 0-job 失败保持原始记录，不重分类覆盖。
- **Native Host 后续风险/验收**：Windows UIA 仍只由 Windows runner 编译/协议夹具覆盖；程序化相机点击是否打开真实 Chrome 原生文件窗口、唯一对话框定位、实际文件 change、原 document 字节读回、Yandex KZ 接受和结果回执仍需真实 Windows Chrome + 真实站点验证。Host 的 UIA 选择回执仅代表选择动作已发出。必须保留 KZ Images 独立备用入口，出现身份变化、权限拒绝、超时、UIA 歧义、hash/readback 不符或结果未接受时 fail-closed；不得重试可能已发生的同一首页交接。
- **状态保护**：I01–I12 维持 `7 PARTIAL / 5 OPEN / 0 PASS`；27 条历史 RAW 维持 `2 RAW_PASS / 25 RAW_NONZERO`；UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01、HOST-R2-15/16、UX-GALLERY-VERIFY-01、UI-01–07 不因本次 CI workflow 修复而关闭。未制作产品安装包，未合并、未发布。

---

## 2026-12-12｜Run 489433 最新 HEAD 全量回归及 KZ Native Messaging 路线锁定

- **唯一源码身份**：PR #102 / `fix/v4-host-feedback-20261207` → `main`；PR HEAD `54ab54fdd7046c6793e493d4fb7562e9a6ad7a9f`；测试 merge checkout `6ac0bf7518311d2a8d2b5ecfef8daec6793ad560`。Run `48943343283`；主 Job `150533277856`，历史回放 Job `150533277563`。PR 仍 OPEN / Draft / TEST-ONLY / 未合并。
- **自动化回归**：主 Job Steps 5–33 全部 PASS；Step 34 按正式准入设计 BLOCKED。CJS `379/379`（147 retained PASS、79 changed PASS、152 new PASS、1 recovered same-test、0 new failure、0 changed failure、0 missing）；Python DOM `20/20`；native IndexedDB/history `22/22`。CJS/DOM/IndexedDB均不等于真实 Windows Native Messaging host 验收。
- **重点产品链**：Step 19 B05 Yandex KZ 入口/歧义 DOM 12 PASS + 10 项额外边界 PASS；Step 22 学习器录制/标记、Step 23 八阶段学习/试运行/正式执行、Step 24 四面板候选流、Step 25 暂停与图库身份均 PASS；Step 27 网页提取事务与 gallery tab 身份 PASS；Steps 28–30 书签/历史/IndexedDB 下载回归 PASS。以上均为离线 DOM/Chromium 或模拟导航，不是外站或 Windows OS 证明。
- **TEST 构建**：精确 merge checkout 构建 `JingSou-consolidated-local-test.zip`，203 runtime files、8,956,318 bytes、160 reference checks、CRC/完整回读 PASS，SHA-256 `1d2e27fa4f162132f201e32038ad09001a7e8182a937b2076e3da5d1afaef28e`；`publish=NOT_PUBLISHED`。主证据 artifact `16604235704`（11,571,180 bytes），ZIP SHA-256 `1e7d701f5e74a29d0fe3715eeebf27ab5ec8ab946ec811d27410eed4c2ede2bb`。不是正式安装包或发布。
- **历史原始回放保护**：Job `150533277563` SUCCESS；27 条结果仍为 `2 RAW_PASS / 25 RAW_NONZERO`，未覆盖、未重分类。artifact `16603154695`（25,774 bytes），ZIP SHA-256 `c1700f6e97e32c23a3092175f6b296cbeb1d7539ab3537948b802fefd848d71a`。历史源证据 artifact `16603089948`（22,057,014 bytes），ZIP SHA-256 `9d60a881609fa18c5b6a0bb3e507acb2e74a47550653e7ea851f0041faabd162`。branch audit：154 recorded refs / 162 current refs / 153 unique heads；3,215 unique text-source variants / 2,899 exported blobs / 0 omitted；source review 131 pairs（51 matched / 80 unmatched），remaining 1,328（2 REVIEWED_CURRENT / 118 STALE / 1,210 NEEDS_REVIEW）；cleanup 仍 BLOCKED，不授权语义退役。
- **正式准入与状态保护**：Step 34 明确 I01–I12 全部 `STATUS_NOT_PASS`；活动状态维持 `7 PARTIAL / 5 OPEN / 0 PASS`。`functional_acceptance=NOT_RUN`、`host_acceptance=NOT_RUN`、`independent_review=NOT_RUN`、`license_review=BLOCKED for public distribution`、`cleanup=BLOCKED`、`release=BLOCKED`。UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01、UX-GALLERY-VERIFY-01、HOST-R2-15/16、UI-01–07 不因本轮离线 PASS 而关闭。
- **KZ 原生交接战略选型（ANTI-START-23）**：路线 A 选 Native Messaging + Windows UI Automation：唯一能在不申请 `debugger` 权限的前提下，让扩展把图片交给本机主机并操作已打开的 Windows 文件对话框；使用 HKCU 注册、精确 `allowed_origins`、安装器输入当前扩展 ID、分块传输、SHA-256、临时文件 TTL、task/tab/document/URL 绑定、file-change/bytes readback、站点结果回执。路线 B `debugger`/CDP `setFileInputFiles` 不采用（权限过宽且违反本项目不申请 debugger 的约束）。路线 C 保留现有 `yandex-kz-reverse-images` Images 页面作为独立备用入口，不把它冒充首页相机。路线 D 仅用 DataTransfer 不能生成真实 Windows 文件选择器，不符合目标。Chrome 官方 Native Messaging 要求 host manifest 的 `allowed_origins` 精确列出扩展 ID、Windows 通过 HKCU NativeMessagingHosts 注册；协议为 4 字节长度前缀 JSON，host→extension 单消息上限 1 MB，故传输采用小块和回执，不把整张图片塞入单条返回消息。
- **源码现状与实现边界**：当前 Manifest 没有 `nativeMessaging`、没有稳定 `key`；`visual-entry.js` 首页 `open('yandex-kz')` 仍返回 `KZ_NATIVE_PICKER_MANUAL_ONLY`；`upload-runtime.js` 对首页明确 fail-closed；`background.js` 的 `localUpload` 排除 `yandex-kz`。所以当前尚无自动主机、安装器或端到端交接。安装器必须绑定用户当前加载的精确扩展 ID；若未固定扩展密钥，移动 unpacked 扩展目录可能改变 ID，需重新注册。程序化相机点击能否打开 Chrome 原生文件窗口、UIA 对话框定位和文件 change/readback 必须通过真实 Windows Chrome 实测，未验证前不开放自动模式。
- **下一轮实施顺序**：先增加可卸载 HKCU host installer 与最小 host protocol/Windows CI compile+protocol tests；然后在扩展 popup 用户点击时请求 `nativeMessaging` optional permission；background 绑定精确 tab/document/task/URL 后先触发首页相机，再由 host 对唯一 Chrome 文件对话框执行 UIA 文件选择，最后在原 document 读回文件 SHA 并等待站点结果回执。任何多对话框、身份变化、权限拒绝、超时、hash mismatch 或 UIA 歧义均 fail-closed，切换独立 KZ Images 备用引擎。真实 Windows/真实 Yandex 接受之前保持 OPEN；不申请 debugger、不提前打包/合并/发布。

---

## 2026-12-12｜Run 489427 全量回归、TEST archive 构建与 I01–I12 准入阻断

- **唯一基线**：PR #102 / `fix/v4-host-feedback-20261207`，PR HEAD `fc3e8760eb6ba51dcce9499e8fa32b7192ffc1a1`；测试 merge checkout / CJS HEAD `63dd41289f0c5f1a74d81f14673eaee8c8c62fdd`。Run `48942725471`；主 Job `150531298911`，历史回放 Job `150531299092`。PR 保持 Draft / 未合并。
- **主 Job 结果**：Step 5–33 全部 PASS；唯一失败为 Step 34 `Require semantic inheritance and real host evidence before merge admission`。Step34 明确报告 I01–I12 全部 `STATUS_NOT_PASS`，因此整体 Job conclusion=FAIL / functional admission=BLOCKED。活动台账细分状态保持 `7 PARTIAL / 5 OPEN / 0 PASS`，不因 CI 输出而改写。
- **全量回归**：CJS `379/379`，147 retained PASS、79 changed-test PASS、152 new-test PASS、1 recovered same-test、0 new failure、0 changed-test failure、0 missing test；Python DOM `20/20`；native storage/history probe `22/22`。后者是 IndexedDB/本地历史事务测试，不是 Windows Native Messaging 或文件选择器实机验收。
- **产品离线链**：Step19 B05 Yandex 入口/歧义/历史精确选择器 PASS（仍验证 manual-only 合同）；Step20 B06 Resource Hub PASS；Step21 两设置页统一引擎管理 PASS；Step22 学习器录制/标记 PASS；Step23 八阶段学习/试运行/正式执行 Chromium PASS；Step24 四面板候选到资源流 PASS；Step25 暂停/图库身份 PASS；Step26 popup/worker/gallery 离线烟测 PASS；Step27 网页提取事务与 gallery 身份 PASS；Step28 书签搜索/采集历史持久化 PASS；Step29 历史事务及耐久选中删除 PASS；Step30 IndexedDB 下载与陈旧快照围栏 PASS。
- **构建与视觉证据**：Step31 从精确 merge checkout 构建 `JingSou-consolidated-local-test.zip`，203 runtime files、8,956,320 bytes、160 reference checks、ZIP CRC/exact readback PASS，SHA-256 `247343cf490ca83d2434abf2ee62889cabb0b2373ddf30d8ccbe7a3b430f8c68`。这是 CI TEST archive，不是正式安装包或发布。Step32 七个离线视觉视图的截图身份核验 PASS；不是人工视觉验收。Step33 报告归档 PASS。
- **主证据工件**：artifact `16603341221`（11,571,167 bytes），ZIP SHA-256 `0f0c391c738116cc90ea7e8523692c41d130fcf7ba80bb6601a88c8f0ce9ab41`；CJS report SHA-256 `d0d988674a0a3ba68d5c732d088833022a5c9e404d07a69ad5d969a392ae3cb9`；Python DOM report SHA-256 `682a0acf99f7821beeedb009be359add76777a7723246643a71a9414fa076847`；branch audit SHA-256 `ecc0ff2c796f369c8dab87b70a2d97534d78a0c509da930fbd5818bcf4470a89`；native history log SHA-256 `b38c947f82719dd10829d96c86d0da6d9e9bda8e2ee3ce0fcfb45a0786663d49`。
- **源码与历史证据**：branch audit `154 recorded refs / 162 current refs / 153 unique heads`；142/142 recorded unique heads retained；3,215 unique text-source variants、2,899 exported blobs、0 omitted source blobs、66,159,507 uncompressed bytes。Source review `131` pairs、51 matched / 80 unmatched，剩余 `1,328`（2 REVIEWED_CURRENT / 118 STALE / 1,210 NEEDS_REVIEW）；cleanup 仍 BLOCKED，source comparison 不构成语义退役许可。历史回放 Job SUCCESS，27 条 RAW 仍为 `2 RAW_PASS / 25 RAW_NONZERO`，未覆盖/重分类；artifact `16603675756`（25,778 bytes），ZIP SHA-256 `585fb681118b644b0167e51ea4202bf94f8477edeccd168b098eca1aabc0b7b6`，report SHA-256 `389070805e46d56fb5aba497aec1baba9175923ae325d74f6210c48f01d54491`。历史源码证据 artifact `16603635198`（22,057,825 bytes）保留。
- **阻断与产品边界**：`functional_acceptance=NOT_RUN`、`host_acceptance=NOT_RUN`、`independent_review=NOT_RUN`、`license_review=BLOCKED for public distribution`、`cleanup=BLOCKED`、`release=BLOCKED`。Yandex KZ 首页仍 `KZ_NATIVE_PICKER_MANUAL_ONLY`，无 Native Messaging host/installer；Windows 原生文件选择器、真实站点上传接受和文件 SHA 读回仍 NOT_RUN。UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01、UX-GALLERY-VERIFY-01、HOST-R2-15/16 保持 OPEN；UI-01–07 不因离线截图身份核验而改为视觉 PASS。
- **下一批唯一执行线**：继续在既有 `YANDEX-KZ-HOME-CAMERA-01` 与 `UX-LEARN-01` 合并实现 Native Messaging + Windows UI Automation host/可卸载 HKCU installer、精确 extension ID allowed_origins、分块图片传输与 SHA-256、临时文件 TTL、task/tab/document/URL 绑定、真实 file-change/readback/site receipt；保留 Yandex KZ Images 独立备用引擎及失败前置回退。不得申请 debugger，不把 manual-learning candidate 当正式执行回执。
---

## 2026-12-12｜Run 489416 Guard supplemental pin 长度错误定位与诊断强化（待新 HEAD CI）

- **唯一基线与身份**：PR #102 / `fix/v4-host-feedback-20261207`；被测 PR HEAD `6f9878e352a02018d6c98f4d623cbe9d14eb2cc3`，merge checkout `31d4b93d9dbd305ac57d91aaa513199e2d185369`，Tree `ee55784828761fbad8476aa29783c8816c5af3a0`。Run `48941614741`；主 Job `150527699921`，历史回放 Job `150527699766`。PR 仍 Draft / TEST-ONLY，未合并。
- **原始结果（保留）**：主 Job FAIL（Step 5 Guard）；历史回放 Job SUCCESS。CJS differential `379/379`，`new_test_failure=0`、`changed_test_failure=0`、`missing_test=0`；其中 `main-v4-admission-evidence.cjs` 已 PASS，`v4-workspace-integration.cjs` 当前结果 `36 PASS`。Python DOM `20/20`。不能把主 Job记为完整 CI PASS。
- **Step 5 Guard 根因已由原始日志、Git tree 与精确 Blob 三方核实**：唯一失败 pin 为 `tests/main-v4-search-never-auto-download.cjs`。Guard 误写 41 字符 `8e9387505682bbfcc4bca0ecaebef525a54ca4739`，真实 Git Blob 是 40 字符 `8e9387505682bbfcc4bca0ecaebef525a54ca473`，文件 mode `100644`；实际文件与测试本身均未失败。130 个 supplemental pins 中只有这一项长度异常，路径无重复。属于 Guard 元数据尾部多写一个 `9`，不是产品逻辑或测试失败。
- **Guard 诊断修正**：pin 改为真实 40 字符 Blob；`self_test` 新增全部 supplemental pin 唯一路径、40 位小写十六进制校验；`verify_pinned_files` 对 SHA 格式先行拒绝，并在身份不符时输出 expected/actual mode 与 Blob，避免只报路径。新增 malformed-SHA 和 expected/actual 诊断自测。Guard 新 Blob `c18a65ca64115dc95253a8ec278411f9d948af8a`。未放宽任何回归条件，未改生产代码。
- **上一轮 Gate 修正已验证有效**：Run 489416 CJS `379/379`、Step 11 admission evidence PASS；Gate 当前 gallery test Blob 映射与 Guard Gate pin 均通过。上一轮旧 Blob 与旧 PASS 证据仍在 `previous_evidence`，没有覆盖。
- **历史回放保护**：历史回放 Job SUCCESS，27 条原始结果仍为 `2 RAW_PASS / 25 RAW_NONZERO`，未覆盖、未重跑改写或重新分类。artifact `16602303466`，ZIP SHA-256 `1fd74d25023b414efa5ce55c23f67b3d73099534da59afb2559afb9bacd60043`，report SHA-256 `58670b013c278bda51dd3637525ad401c3d55001cfad76eb1cd988ad52ec064f`。
- **主证据工件**：artifact `16603102113`，ZIP SHA-256 `4f6be64d9f35d9e9aa0f7f43bd0a7b21ce3d851a6219906a68036ee3efc00803`；CJS report SHA-256 `d4ed54031635b3d22328616090a1af1e20ebe4d56dc58a8b316dcfdd320ae19a`；Python DOM report SHA-256 `fb3c57a6c79a26ea5f91f6a97dc638de5dcf5ca2a3b2840f9047a243aa93afc0`；branch audit SHA-256 `cbe2a8a1678c0cbbb1c40fffcc4c8498010059f8b9591b16e64fd85e8f9e9604`；保留的 `jingsou-native-history.log` SHA-256 `a6c0207119f02e50cc05430ee781ca39a3123c354854e51f0d675f87ca76c658`。该 native-history 文件是历史原始日志；当前 CJS 报告中 `v4-workspace-integration.cjs` 为 code=0、36 PASS，不将历史日志误判为当前失败。
- **来源与归档复核**：branch audit 153 unique heads、3,215 unique text-source variants、2,899 exported blobs、0 omitted source blobs、66,153,433 bytes；cleanup 仍 BLOCKED，不授权语义退役。B01 archive 112 rows / 49 unique archive paths 均与 Blob 精确匹配；40 个 retired paths 在 candidate 均不存在且在 retirement ancestor 中 Blob 精确；38 个非 retired legacy destinations 与旧 Blob 精确。主 reconciliation ledger 963 unique rows（old 281、source 756、shared 74）；结构与目的地检查完成，不替代完整语义闭环。
- **离线功能结果**：Step 18 Python DOM `20/20`；Step 19 B05 Yandex KZ 入口/歧义/历史精确选择器 PASS；Step 20 B06 Resource Hub PASS；Step 21 两个设置页统一引擎管理 PASS；Step 22 学习器录制/标记 PASS；Step 23 八阶段学习、试运行及正式执行 Chromium PASS；Step 24 四面板候选到资源流 PASS；Step 25 暂停与图库身份 PASS；Steps 26–30 离线 Chromium 上传身份、网页提取/读回、书签历史、IndexedDB 下载验证 PASS；Step 32 七个离线视觉截图身份核验 PASS；Step 33 报告保留 PASS。Step 31 TEST archive build 因 Step 5 失败而 SKIPPED。
- **正式准入与状态保护**：Step 34 按设计 BLOCKED，I01–I12 仍 `7 PARTIAL / 5 OPEN / 0 PASS`。R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01、YANDEX-KZ-HOME-CAMERA-01 均保持 OPEN；Windows host acceptance、真实站点、independent review、人工视觉仍 NOT_RUN。首页相机仍 manual-only，无 Native Messaging host/installer；未打包、未合并、未发布。
---

## 2026-12-12｜Run 489406 双重证据 pin 漂移定位与同步修正（待新 HEAD CI）

- **唯一基线与身份**：PR #102 / `fix/v4-host-feedback-20261207` → `main`；被测 PR HEAD `23b747118687ddba229ce927cac0fe958eb13048`，merge checkout `605d02990476cd40403f774692ae6528c4891246`，Tree `b8d1ba7fc684a07cd9ab7806f55b3f003333bee4`。Run `48940608253`；主 Job `150525188823`，历史回放 Job `150525188507`。PR 仍 Draft / TEST-ONLY，未合并。
- **原始结果（不可改写）**：主 Job FAIL，历史回放 Job SUCCESS。CJS differential `378/379`，唯一失败 `tests/main-v4-admission-evidence.cjs`；分类 retained_pass=147、changed_test_pass=79、new_test_pass=151、new_test_failure=1、missing_test=0。Python DOM `20/20`。Run 489406 不记作完整 CI PASS。
- **Step 5 Guard 根因已由原始日志确认**：Guard 正常与 `python -O` self-test 均 PASS；正式检查报 `supplemental regression or evidence identity mismatch: docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json`。Guard `639c96b563e0f817f5354b7e762029e72a608c12` 仍固定旧 Gate Blob `0c963cef4988807593d852bfe2f1bd6f22fc9d74`，实际 Gate Blob 为 `dca9359d7e120ad02281475febef507b08bb8b5d`。这是 Gate 更新后 Guard pin 未同步，不是生产代码回归。
- **Step 11 CJS 根因已由完整失败输出确认**：Gate 的 `current_source_reconciliation.current_tests` 中 `tests/main-v4-historical-gallery-byte-sort.cjs` 仍记录 Blob `b02726e1f4a94642bfc6559364f537b96c78daf0`，PR HEAD 实际 Blob 为 `0778f4f7995fe55d3dc37ad7f8386bd8a1c97372`。当前测试新增了 render wiring 断言；该测试本身在同一 Run 中 code=0，输出 SHA-256 `a4686d961c62eddd4f9064fe1b2a263f824926e9b1a9c2cd27dd61fba13e1c1f`。唯一 CJS 失败是 admission evidence 的旧 Blob 映射，不是 gallery 生产逻辑失败。
- **最小同步修正**：Gate 当前测试映射更新为实际 Blob `0778f4f7995fe55d3dc37ad7f8386bd8a1c97372`，当前行登记 `CI_PASS_RUN_48940608253` / artifact `16602925755` / 输出 SHA，并将旧 Blob、旧 PASS Run `48459854493`、artifact `16360779084` 与旧输出 SHA 放入 `previous_evidence` 保留历史。更新后 Gate Blob `db6ad3e074b0da61249456dda11514c15cabea4c`；Guard 精确 pin 同步到该 Blob，Guard 新 Blob `068532ad031a13259019df0fb93fa0d2279b8d37`。未改生产代码、未放宽 Guard、未删除测试。
- **历史回放保护**：历史回放 Job SUCCESS，27 条结果仍为 `2 RAW_PASS / 25 RAW_NONZERO`；不覆盖、不改写、不重新分类。回放 artifact `16601819818`，ZIP SHA-256 `8f906c9d398ffb8dee987d052e7009a0fa1e6833046a772e19c7f0f9c5b55af7`，report SHA-256 `401f59717d9ca1052febf76a86d969e2da6eb31ddc95d3a0dfb66453fb3ef61b`。
- **主证据工件**：artifact `16602925755`，ZIP SHA-256 `9e864c98362d5e8b0a05a546461e1ec3ce42eec9e21c0684eba1b0ce031ca3e7`；CJS report SHA-256 `a4e56db04de3414d7acbe3ffa3ac1d0dc0cf81eb81784a7cb7beadffd1977da1`；Python DOM report SHA-256 `890f8695421914ec71d28bde344d1ea71512f55dba7c400cec332551aa8c3a03`；branch audit SHA-256 `1747e22f1e739f74745fe453f9fd9e96340e3a212f5bb39ada7aab9151b8c3e8`。完整源码盘点 154 recorded refs / 162 current refs / 153 unique heads、3,215 unique text-source variants、2,899 exported blobs、0 omitted source blobs；cleanup 仍 BLOCKED，不授权语义退役。
- **离线功能结果**：Step 18 Python DOM `20/20`；Step 19 B05 Yandex KZ 入口/歧义/历史精确选择器 PASS；Step 20 B06 Resource Hub PASS；Step 21 两个设置页统一引擎管理 PASS；Step 22 学习器录制/标记 PASS；Step 23 八阶段学习、试运行及正式执行 Chromium PASS；Step 24 四面板候选到资源流 PASS；Step 25 暂停与图库身份 PASS；Steps 26–30 离线 Chromium 上传身份、网页提取/读回、书签历史、IndexedDB 下载验证 PASS；Step 32 七个离线视觉截图身份核验 PASS。均不等于真实站点、Windows 原生文件窗口或人工视觉验收。Step 31 TEST archive build 因前序门禁失败而 SKIPPED。
- **正式准入与状态保护**：Step 34 按设计 BLOCKED，I01–I12 均 `STATUS_NOT_PASS`；维持 `7 PARTIAL / 5 OPEN / 0 PASS`。R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01、YANDEX-KZ-HOME-CAMERA-01 均不关闭；Windows host acceptance、真实站点、independent review、人工视觉仍 NOT_RUN。首页相机仍 manual-only，无 Native Messaging host/installer；未打包、未合并、未发布。
---

## 2026-12-12｜Run 867 精确 Blob 断言漂移闭环（待新 HEAD CI）

- **唯一基线**：PR #102 / `fix/v4-host-feedback-20261207` → `main`；本轮被测源码 HEAD `fca2e9ceb84d13d3c4de5e05cc4467f7e6611393`；Run 867 `48939478262` 的 merge checkout `aa07de7de982e0f9ebdedba42f0ca8e93e8b3e8a`。PR 仍 Open / Draft / TEST-ONLY，未合并。
- **Run 867 原始结果（保留，不覆盖）**：主 Job FAIL；历史回放 Job SUCCESS。CJS differential 为 378/379，唯一失败 `tests/main-v4-admission-evidence.cjs`；报告分类 retained_pass=147、changed_test_pass=79、new_test_pass=151、new_test_failure=1、missing_test=0。Guard Step 5 PASS；原始历史回放步骤 PASS；原始 Python DOM 17 项、B05、B06、统一管理器、学习器、四面板、录制、离线 Chromium 上传/采集、图库和历史持久化等步骤均 PASS。Step 34 最终准入按设计 BLOCKED：I01–I12 当前均非 PASS。Run 867 不作为完整 CI PASS。
- **首个失败断言已由完整日志确认**：`tests/main-v4-admission-evidence.cjs` 在逐项校验 Gate 的 `current_tests[].blob` 时发现 `tests/main-v4-search-never-auto-download.cjs` 记录仍为旧 Blob `628d7a3fbe7419aaf9f31527769f511ff7df21a9`，而 Run 867 merge checkout 中该测试的真实 Git Blob 为 `8e9387505682bbfcc4bca0ecaebef525a54ca473`。这与 Run 862 记录的测试修正目标一致；此前 Gate 的两个语义映射仍残留旧 Blob，属于验收映射未同步，不是生产上传实现失败。
- **最小修正**：仅将 Gate 中上述两个 `current_tests[].blob` 从旧值改为实际当前测试 Blob；保留两个条目的 `CI_PENDING`、全部 `previous_evidence`、历史依赖与原始 27 条 RAW。Gate 更新前 Blob `a6b9e44f6fe4cee09b7afed293f0eee862f25d1c`，更新后 Blob `dca9359d7e120ad02281475febef507b08bb8b5d`，更新提交 `0c25158f5897054c7510170f3aa6eec678378b92`。未修改生产代码、测试逻辑或 Guard 精确授权。
- **新 HEAD 验收状态**：Gate 映射修正已提交；本条台账记录随后追加，等待绑定最终新 PR HEAD 的完整 CI。Run 867 的 CJS 378/379 与 FAIL 保留为修复前证据；不得回填为 PASS。离线 DOM/Chromium 通过不等于真实网站、Windows Chrome/原生文件选择器、七界面人工视觉或独立审查通过。
- **保护项**：I01–I12 保持 7 PARTIAL / 5 OPEN / 0 PASS；27 条 RAW 原始回放及 97 张历史素材不改写；R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01 和 Windows host acceptance 不提升、不覆盖。无打包、无合并、无发布。

---

## 2026-12-12｜Run 862 两项 CJS 新失败闭环与语义依赖重验

- **Run 862 原始结果（不可改写）**：Run 48928000047，测试 PR HEAD 5f3ba9f74e7f153f1158556ab392a4ae1804bd5f；主准入 Job FAIL，历史回放 Job SUCCESS；CJS 377/379。两项新增失败为 tests/main-v4-admission-evidence.cjs 的当前语义依赖 Blob 漂移（tests/v4-workspace-integration.cjs 期望旧 Blob 8f8e980b2d293abe2bfa2896dcbdcf916f18b878，实际 2c678e0fcf0c3b4c91d4be4b7e9f847199c79f38）和 tests/main-v4-search-never-auto-download.cjs 将不含上传函数的 helper source 误纳入 memory-path 断言。历史回放 Job SUCCESS 不代表 27 条历史 RAW 全 PASS：仍为 25 RAW_NONZERO / 2 RAW_PASS；不改写任何 RAW。
- **语义依赖处理**：只更新 Gate 中 tests/v4-workspace-integration.cjs 当前语义依赖 Blob 到实测 Blob 2c678e0fcf0c3b4c91d4be4b7e9f847199c79f38，原 Blob 与 Run 48481016951、48476191254 的历史 PASS 元数据保留在 previous_evidence / previous_blob。对应当前测试状态为 CI_PENDING；历史语义行和历史 RAW 记录不重新标记、不覆盖。
- **搜索测试处理**：保留对 helpers/live/batch/retry 全部 source 的磁盘/下载路径禁用检查；memory upload uploadSearchImage() 只对实际执行的 live/batch/retry 路径断言，避免把共享 helper 片段误判为执行入口。没有放宽生产上传实现或自动下载边界。
- **Guard 精确授权**：tests/main-v4-search-never-auto-download.cjs 新 Blob 8e9387505682bbfcc4bca0ecaebef525a54ca473 已替换 Guard 单一精确 pin；Guard 新 Blob f3ed6ef471cc09586c364d14f6649424faf77b95。工作流没有另建、也没有放宽 PINNED_FILES。
- **准入边界**：Run 862 的 node tools/main-v4-admission-evidence.cjs 仍因 I01–I12 均非 PASS 而 BLOCKED；这是既有功能/宿主准入状态，不得因本轮 CJS 修复伪造为 PASS。历史回放 Job 的 RAW_NONZERO 记录与 I01–I12 状态不改写。Windows Chrome、真实 Yandex 站点/原生文件选择器、人工证据真实性审查继续 NOT_RUN；不打包、不合并、不发布。
- **本轮修正状态**：两项 CJS 失败均已有针对性源码/台账修正，Guard pin 同步，等待绑定新 PR HEAD 的 CI 重新验证；在新 CI 结束前状态保持 CI_PENDING，不把 Run 862 作为修正通过证据。

---

## 2026-12-12｜Yandex TR 97-case 原始素材保护、构建门禁与回执身份集中整改

- **唯一基线**：PR #102 / `fix/v4-host-feedback-20261207` → `main`；起始源码 HEAD `e2bbd81c3fce62fa692cd4393c471e5abd18446d`，Tree `7c3319c6efe4339309e9dc37678b9f3376f5bb61`；PR Open / Draft / 未合并。Guard immutable SOURCE 为 `958b006b004d6ff05dde6dcc06ba3e6295ca626b`。本轮开始前最新 Run 844 `48860140251` 绑定起始 HEAD：历史回放 Job SUCCESS；主 Job CJS 零失败门禁、B06、七界面截图身份和最终准入步骤 FAIL。Run 844 原始结果不改写；缺完整断言日志的根因保持 UNKNOWN。
- **最终基线筛选**：对照 PR HEAD、main base 和 Guard SOURCE；manifest/replay 输出覆盖、回执身份、replay 路径越界、assert 优化模式失效、build/RC3 文件集不一致均在最终基线仍存在。Guard `639c96b563e0f817f5354b7e762029e72a608c12` 当前只有一个 AUTHORIZED 条目并列出两条测试依赖，重复键报告已解决，不新增任务、不重复整改。
- **路线比较**：输出保护比较“每个脚本单独实现”与“共享路径身份/原子写 helper”，选共享 helper，避免两个工具对 symlink/hardlink 语义漂移；文件集比较“在 RC3 单独追加排除项”与“构建器/审计器共用 runtime contract”，选共享契约；工作流复用现有 Main V4 initial admission，不增加第二条全量 workflow。范围仅限本批安全和构建门禁，不改真实历史数据或用户执行逻辑。
- **YTR-OUTPUT-PATH-SAFETY-01 / P1**：新增 `tools/output_path_safety.py`，输出与输入比较 resolve 规范路径及已有文件 samefile（覆盖符号链接、硬链接），使用同目录唯一临时文件、flush/fsync、原子替换；失败删除临时文件。manifest 写出前保护原图、CSV、97 张结果图；replay 保护 manifest、receipt、实际安装包、输入/结果图及证据文件。输出别名冲突在任何写入前拒绝。
- **YTR-IMAGE-PATH-CONTAINMENT-01 / P1**：replay 输入图及每张结果图统一通过 `resolve(strict=True)` 后 `relative_to(images-root)`；符号链接解析到根外即拒绝，缺失原件保持 BLOCKED。prepare 原有 contained 路径检查保留。
- **YTR-RECEIPT-IDENTITY-01 / P1**：receipt schema 升级 v2；CLI 强制传入 trusted expected commit、extension version、archive SHA-256、实际安装 ZIP 路径和 Chrome version；对实际 ZIP 字节重算 SHA，回执需逐项匹配 commit/archive/version/Windows/Chrome/带时区 runAt；`uploadInputSha256` 必须匹配原始输入图；至少两份证据文件以 receipt 目录为根解析并核对实际字节 SHA，拒绝路径越界、缺失、重复和摘要篡改。结构校验 PASS 固定返回 `accepted=false` / `PENDING_MANUAL_REVIEW`，哈希不能证明素材确来自历史搜索，人工现场核验独立保留。
- **BUILD-GATE-OPTIMIZATION-01 / P1**：`build_alpha.py`、`render_engine_icons.py`、`imu_inventory.py` 的版本/依赖/ZIP CRC/包内回读、SVG Blob/PNG SHA、IMU 原件 SHA/主机唯一性/行引用改为显式 `require`；同时把 `main_integration_guard.py` 的 AST 重复键、授权依赖、台账后缀等 self-test 从 assert 改为 require。现有 Main V4 workflow 增加 `python -O ... --self-test`。
- **ARCHIVE-FILESET-CONTRACT-01 / P2**：新增 `tools/runtime_archive_contract.py`，build 与 RC3 共用同一文件集定义；DEV_ONLY 路径及其符号映射在 helper 单点定义，排除 AGENTS、CURRENT-BASELINE、docs/tests/tools、DEV_ONLY 与未许可 research 资源。
- **Guard / 测试接线**：复用并扩展既有 `tests/m149-yandex-97-manifest-preparation.py` 和 `tests/yandex-tr-97case-replay-validator.py`；新增 `tests/m149-yandex-97-hardening.py` 覆盖规范/符号/硬链接、根外 symlink、文件集差分和三种 Python 优化模式。现有 initial admission workflow 调用 replay、hardening、manifest preparation、py_compile 与 schema JSON 检查；不新建第二个全量 workflow。Guard `639c96b563e0f817f5354b7e762029e72a608c12` 最终 Blob `47f85101ba6bc6c3fb164e16135e71c02c18ef9a`；Main V4 initial admission workflow Blob `124b00084c610ce1b3b7cb44904d3a2470e0088e`。Guard AUTHORIZED 与 workflow PINNED_FILES 同步精确 before/after/test Blob；`resource/hub.js` 唯一条目和两测试依赖保持。
- **历史证据保护**：历史任务 `d8a70fe0-8543-4efe-bdc7-359476e2f10b`、源日志 SHA `98d722554e99aa980e1966bfa6d5cabc156f77d49203de704bd9a7c6c1fee5de`、4 次上传接受事件、29 事件及 97 张保留结果均不改写。缺原图/97 张原结果/cardKey 仍 BLOCKED；合成97图只用于测试。Windows Chrome 实机、真实站点、证据真实性人工审查仍 NOT_RUN；不打包、不合并、不发布。
- **Skill 预检**：Software Development Audit Skill V1.11.8，main commit `7478b9d5168bf2984159e436d1831489ccc040ed`，SKILL.md Blob `dade7151a4db47b6e48c2118a24af16ce9439c4a`；低效做法清单 Blob `3a34eeae3991a36e7d941f83bcd5ad274745432c`。ANTI-START-01/02/04/06/11/17/18/21/23/24 HIT；ANTI-FAIL-06/09/13/17/19 按 Run 844 失败与新反例换轨；ANTI-DELIVERY-01/09/18/19 保留源码/工件/实机分层。NEW_ANTI_PATTERN=NONE。
- **Run 845/850 原始结果（保留）**：Run 845 CJS `370/379`，Run 850 CJS `372/379`；Run 850 Python DOM `19/20`。Run 850 的 Guard Step 5 因 `tests/r15-s61-s63-persistence-fence.cjs` 缺精确授权而失败，已在 Guard 增加 SOURCE→HEAD Blob 授权；Yandex 回执测试前 22 项通过后暴露 `Path` 下标错误；B06 暴露品牌 DOM 夹具漏载 `gallery-keyword-engine-selection.js`，导致后续 UI-01 证据缺失。以上原始失败不改写、不归因于 Run 845/850 的历史 RAW 回放。
- **本批新增修正**：真实 continuation identity 接入 live/batch 测试夹具；回执文件路径改为 `images / imageFile`；3D66 fixture 使用 `www.3d66.com`；视觉入口 fixture 不再把按钮误当 iframe；图库多行渲染上下文断言去除格式耦合；品牌 DOM 夹具加载生产 keyword-selection 资产。历史 current-test Blob 映射更新为 `CI_PENDING` 并保留至少两份旧 CI PASS 作为 `previous_evidence`；不触碰 27 条 RAW 原始回放及 97 张素材。
- **状态**：源码、回归测试、Guard 精确 pin、功能继承 Gate 当前测试身份及唯一动态台账已更新；等待最新 HEAD 的新 CI（CI_PENDING）。Run 845/850 不作为本轮修正的通过证据；Windows Chrome、真实 Yandex 网站/原生文件选择器、人工证据审查仍 NOT_RUN；不打包、不合并、不发布。

---

## 2026-12-12｜Run 843 CJS 失败定位补强与探测状态机闭环

- **基线**：PR #102，起始 HEAD `7724c068b842ffb525f5a855c4189c0547987c36`，Tree `6a7b24849b9a31bf517f9841aef192b6c9a30508`；Run 843 `48857861786` 已绑定该 HEAD。历史回放 Job SUCCESS；主 Job CJS 零失败门禁 Step 11 FAIL，主 Job其余离线浏览器步骤仍在执行中。Job logs API 返回 404 BlobNotFound，逐测试输出证据暂不可读；不把本轮静态缺陷直接等同 Run 843 首个失败断言。
- **新增源码复核发现**：`scanSpecific()` 在删除旧 `denied` 正则后仍留有一个 `denied.test()` 调用，入口按钮扫描会触发未定义引用；本轮改为统一 `isNegativeEvidence()`，并增加实际按钮扫描回归。该缺陷是当前源码事实，是否为 Run 843 的 CJS 首因仍 UNKNOWN。
- **运行时状态闭环**：上传运行时只将 `ambiguous` 映射为 `UPLOAD_CONTROL_AMBIGUOUS`，不识别 `incomplete`。现将探测不完整统一映射为 `ambiguous`，同时在 metrics 保留 `probeComplete:false`、`probeIncomplete:true`、`truncated:true` 和原因/计数，避免超时伪装成 not-found。
- **跨上下文完整性**：同源 iframe 继续参与控件唯一性；跨源、不可读或无 origin 的 iframe 现在显式标记探测不完整，不把无法读取的作用域当作“没有第二个控件”。全局 2500 节点/2500 frame、16 scope、根220/Shadow90 上限不变。
- **入口状态边界**：修复剩余的按钮筛选负例引用；3D66 精确/作用域 fallback 的已有 files 返回 busy，不再作为新交接目标。
- **回归**：扩展现有 `tests/main-v4-visual-entry-completeness.cjs`，覆盖同源 iframe 第二控件、跨源/不可读 iframe、Shadow scope 与单 Shadow 91 个匹配项、全局节点上限、221控件、按钮扫描、已有 files、disabled/capture、hidden input 与正负例；两测试由 `tests/ad-full-original-regression.py` 的 `tests/*.cjs` glob 自动执行。
- **保护项**：Run 843 的 Step 11 FAIL 保留；Run 842 所有原始状态、27 RAW 回放、I01–I12（7 PARTIAL / 5 OPEN / 0 PASS）、R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01 不改写。Windows/Chrome、真实网站与原生文件选择器实机验收仍 NOT_RUN；不打包、不合并、不发布。
- **状态**：本提交源码/测试/Guard 精确 Blob/台账原子更新；CI_PENDING，未宣称测试通过。

---

## 2026-12-12｜P1 接线复核纠错与 fail-closed 完整性补齐

- **基线**：PR #102 / `fix/v4-host-feedback-20261207`；本轮起始 HEAD `b8192982602195504036b3f62498472492126ff0`，Tree `7c30f7fac472126a861b8d35e7da93430fe3f7d8`；PR Open / Draft / 未合并。Skill V1.11.8 已按仓库 AGENTS 与权威 main commit `7478b9d5168bf2984159e436d1831489ccc040ed` 复核；ANTI-START-01/02/11/17/18/21/23/24 命中，ANTI-FAIL-06/09/13 在失败后按新证据核对，ANTI-DELIVERY-09/18/19 在提交前核对。
- **Run 842 原始结果（不可改写）**：Run `48853372456` 绑定 HEAD `b8192982602195504036b3f62498472492126ff0`。历史回放 Job SUCCESS；主 Job FAIL：Guard Step 5、CJS 零失败门禁 Step 11、B06 Step 17、七界面截图完整性 Step 29、最终准入 Step 31。未取得失败步骤的完整断言/日志，未确认根因的失败均记 UNKNOWN；不把本轮静态发现倒推成 Run 842 的失败原因。
- **前一轮接线错误，当前基线已证实**：`runLiveSearch()` 虽声明了 `publishedImageKeys` / `publishImages`，但首批 `yandexFirstImages` 和 `onPage.info.newImages` 仍调用 `appendUnmergedResult()`，实时搜索去重未生效；`collectBatchImage()` 的首批与续采调用了 `publishImages()`，但此前声明位于另一个函数 `runLiveSearch()` 的词法作用域，批量 worker 内没有声明，构成未定义函数风险。旧测试只检查字符串存在，未检查声明作用域和两条完整路径；不得将旧 PATCH_READY 记录解释成已验证。
- **Guard 原子授权错误**：当前 Guard 的 `AUTHORIZED` 字典有重复的 `background.js` 与 `adapters/visual-entry.js` 键；其 AST self-test 明确拒绝重复键。现合并为唯一源文件授权条目，保留原有测试引用并加入本轮测试精确 Blob；Run 842 Guard Step 5 的实际首个失败断言仍未读取日志，故不将本静态发现直接等同 Run 842 根因。
- **BATCH-RESULT-DEDUP-01 / P1**：已将 helper 接入实时搜索首批与续采；批量搜索的 Map/闭包移入每个 worker 自身。每个引擎、每次执行独立 Map；同引擎重复保留原卡 ID、合并来源页/变体；跨引擎卡片隔离；带有不匹配 engineId 的样本拒绝发布。任务身份检查和 uploadSession.assertPublish 仍在每次发布之前；保留 parsed/added 计数及 updatedImages 来源回写。状态 PATCH_READY，待新 CI 证据。
- **VISUAL-PROBE-COMPLETENESS-01 / P1**：现有 `queryDeepSnapshot` 的 scope node/frame 计数此前按作用域重置，2500 限制并非全扫描总上限；现改为跨 root/Shadow DOM/同源 frame 共享总计数，scope 总数仍为 16、根匹配 220、Shadow 匹配 90、总节点与 frame 扫描各 2500。返回 items、complete、truncationReasons、scopeCount、scannedNodes、scannedFrames；影响文件输入唯一性、入口控件与面板判断的调用方不完整时统一返回 incomplete，禁止交接/点击。隐藏真实 input 仍可用。
- **入口负例 / P2**：统一英文 token 边界和中文负例策略；`interface` / `surface` 不误拒绝，face-upload、avatar-image-upload、profile-photo、create-pin-image-upload、attachment、login 与中文个人资料/验证码/登录等继续拒绝。精确控件已存在但 disabled/capture/负例不再被误判为 not-found；已有 files 返回 busy。
- **回归与工作流**：复用 `tests/main-v4-batch-engine-dedup.cjs` 与 `tests/main-v4-visual-entry-completeness.cjs`，扩展实际行为边界及调用作用域断言。现有 `tests/ad-full-original-regression.py` 使用 `tests/*.cjs` 自动枚举；PR #102 当前 workflow 调用该全量 CJS differential，无需新增重复 workflow。源码、测试、Guard 精确 before/after/test Blob、台账在同一提交原子更新。
- **GUARD-LEDGER-IDENTITY-01 / P2**：动态 ACTIVE 台账仍使用结构校验与历史后缀验证，不恢复精确 Blob pin；修正验证器在 PR merge checkout 下的父提交选择，改为比较实际 PR source HEAD 的台账字节；仅活动任务表允许更新，表前既有历史记录与表后历史正文必须逐字节保留。历史正文不可改写约束保留。
- **保护项**：不修改 I01–I12（7 PARTIAL / 5 OPEN / 0 PASS）、27 条 RAW 回放、R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01；Run 842 的 FAIL 结果保持原样。真实网站、Windows 原生文件选择器、Windows Chrome、人工视觉、独立审查均 NOT_RUN；无打包、无合并、无发布。
- **开发状态**：上述任务 PATCH_READY / CI_PENDING；UPLOAD-CLASSIFY-PERF-01 仍 DEFERRED，未做无量测性能改动。

---

## 2026-12-12｜批量结果去重、上传探测完整性与 Guard 台账结构化整改

- **唯一父批次 / 基线**：HOST-20261207-R2 / PR #102；分支 `fix/v4-host-feedback-20261207`；整改前 HEAD `8b32927a72e39fd596d6caf4877ee64980af8497`，Tree `ff5ed348dc86465a8a3af2a634cd9b7d4d48857b`；PR Open / Draft / 未合并。按当前最终基线复核，不从已淘汰支线直接移植修复。
- **Run 841 原始状态（保留）**：Run `48847411012` 绑定上述 HEAD；历史回放 Job SUCCESS；主 Job CJS 零失败门禁 Step 11 FAIL、B06 Step 17 FAIL、七界面截图完整性 Step 29 FAIL、最终准入 Step 31 FAIL。未取得各失败的完整日志/断言，根因保持 UNKNOWN；不将其归因于本批新整改。
- **BATCH-RESULT-DEDUP-01 / P1 / STATIC_PROVEN**：批量 worker 首批 `readiness.first.images` 与续采 `info.newImages` 分别写入 `collected`，没有共享 identity 集合；`appendUnmergedResult` 每次生成新卡片 ID，同一引擎同一次任务跨阶段重复图可能重复入库。现建立 worker 级 `publishedImageKeys`，首批和续采统一调用 `appendEngineImageBatch`；重复图保留首卡 ID、合并来源页及变体；跨引擎独立 Map，不跨引擎合并。保留 `updatedImages` 来源回写、任务状态、上传/文档身份围栏及计数语义。新增反例：首批 [A,B] + 续采 [A,B,C] → 同引擎 3 卡；跨引擎同图 2 卡；重复页来源与变体回并；重复尾页不删除已有结果。状态 PATCH_READY，CI_PENDING。
- **VISUAL-PROBE-COMPLETENESS-01 / P1 / STATIC_PROVEN**：原 `queryDeep` 在根节点 220、Shadow Root 90、作用域 16、节点扫描 2500 处截断，却只返回普通数组；唯一性判断可能把部分视图当完整页面。现改为 `queryDeepSnapshot` 返回 `items / complete / truncationReasons / scopeCount`；上传 input、点击入口或面板判断调用方均检查完整性，不完整一律 `incomplete`，禁止交接/点击。隐藏真实 file input 仍合法，不强制显示；任务/文档/上传接受/结果页证据独立。新增第 221 个同身份控件及隐藏 input 回归。状态 PATCH_READY，CI_PENDING。
- **VISUAL-NEGATIVE-BOUNDARY-01 / P2 / STATIC_PROVEN**：通用负例中的裸 `face` 子串会命中 `interface` / `surface` 祖先类名。现改为语义 token 边界并显式覆盖 face-upload/photo/image/recognition；avatar/profile/selfie 等负例继续拒绝。新增正例 `interface`、`surface` 与负例 face-upload/avatar/profile 回归。状态 PATCH_READY，CI_PENDING。
- **GUARD-LEDGER-IDENTITY-01 / P2 / STRUCTURAL_REDESIGN**：Guard 原把动态 ACTIVE 台账作为普通精确 Blob 授权条目；每次合法更新都要同步变动 Guard SHA，形成脆弱双处维护。当前源码没有证明台账记录 Guard 自身 SHA，故不称“循环依赖”。现移除动态台账精确 Blob pin，改为结构检查、关键历史标记校验及 PR 源分支前一提交后缀校验，确保新记录前置追加、旧历史字节不可改写；稳定源码/测试精确 pin 与历史证据约束保持。Guard self-test 增加追加/篡改反例。状态 PATCH_READY，CI_PENDING。
- **UPLOAD-CLASSIFY-PERF-01 / DEFERRED**：错误码排序/正则预编译收益未量测，本批不做无证据性能改动；仅在取得调用频率/耗时基线后评估。
- **保护项**：不改写 27 条 RAW 回放、不改 I01–I12 原状态（7 PARTIAL / 5 OPEN / 0 PASS）、不改变 R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01 及 Windows host acceptance 状态；真实网站、Windows 原生文件选择器、独立审查、人工视觉仍按 NOT_RUN/OPEN 记录。无打包、无合并、无发布。
- **Skill 预检**：Software Development Audit Skill V1.11.8，main commit `7478b9d5168bf2984159e436d1831489ccc040ed`，SKILL.md Blob `dade7151a4db47b6e48c2118a24af16ce9439c4a`；低效做法清单 Blob `3a34eeae3991a36e7d941f83bcd5ad274745432c`。命中 ANTI-START-01/02/04/05/10/11/17/18/21/23/24、ANTI-FAIL-06/09/13、ANTI-DELIVERY-09/18/19；源码/测试/Guard/台账同一原子提交，保留历史证据。NEW_ANTI_PATTERN=NONE。

---

## 2026-12-12｜外部静态审查五项候选问题的当前基线复核与目录计数统一

- **唯一父批次**：HOST-20261207-R2 / PR #102；PR base `main`（base SHA `c96974d8703c285e40ed97ff960b95d31dddfc03`）；本轮起始 PR HEAD `ed88359480d687461e4b73829eae8d5d2512c76b`，分支 `fix/v4-host-feedback-20261207`。按“只整改当前最终基线仍存在的问题”筛选，不从历史支线直接复制补丁。
- **四项已有修复，不重复开发**：
  - `GALLERY-ENGINE-CATALOG-01`：当前 PR 源码 `gallery.js` Blob `db6209160a5ce42075b4237c80f7defc6fe63c40` 已使用 `prepareCatalog(ENGINE_CATALOG, settings.customEngines, ["reverse","keyword","design"])`；测试 Blob `994719a69f92521d3569d18f2522f7589fb7c219` 覆盖三类目录、ID 去重。保留原子项，等待本轮最终 CI，不再重贴同一修复。
  - `GALLERY-PAGE-INDEX-01`：当前 `gallery.js` 已将 `budget.start + index` 传作全局卡片索引，并保留页内 index 作为加载优先级；同一测试覆盖 125 张样本第二页 121–125。保留原项，不重复修改。
  - `POPUP-IMG-BITMAP-01`：当前 `popup.js` Blob `feffa3dc75b848ce9e00fff1c5adc6be3fa516b9` 已在 `finally` 关闭 bitmap；测试 Blob `887e17e84a2a2d5dbb4875e22473ffc3b129de28` 覆盖成功、Canvas context 缺失、绘制异常及编码失败。此前 Run 488428 的 CJS Step 10–11 通过，但 Guard Step 5 失败；后续 `ed883594` 已修正 supplemental pin，完整新 CI 仍待本轮确认。
  - 图片尺寸预检：当前 `selected-image-preparer.js` Blob `2aace2c1bb5121231a85ef8612372aa3b06ba006` 的 `uploadCopy()` 已先执行 `preflightDimensions()`；测试 Blob `8db6540e48e92b8d64f0110f455321bf178a8c8d` 覆盖 9 种规范化入口组合，确认超大/无效头部在解码前拒绝。当前 PR 不再重复增加同一保护。
- **管理页面跳转建议不采纳**：`options.html` 本身包含 `#builtinEngineManager`，其管理器位于可见的 `#keywordSiteManager` 区域；`group-management.css` 的页面隐藏规则没有隐藏该管理器。现有 `tests/main-v4-group-registry-product-dom.py` Blob `232299267eeb0b03e19436abd3688b4419a33e57` 已在两个设置入口验证 145 个唯一管理项、105 正式 / 40 待核验。因此保留 `options.html#builtinEngineManager`，不做无依据的 URL 改道。
- **确认仍存在的计数缺陷并已修复**：`engine-registry.js` 的 `summary.total` 是管理目录真实总数 145；原 `workspace-registry-status.js` 按钮仍写死 144，两个设置页也保留 104 + 40 / 144 的旧说明。现统一改为按钮读取 `${s.total}`，两个页面删除硬编码数量并由现有 `#builtinManageCount` 动态摘要展示。没有改动正式目录、候选目录、执行资格或管理入口。
- **本轮修改身份**：生产/页面源码检查点 `${codeCheckpoint}`；`workspace-registry-status.js` Blob `caf4f738c1f3223d7e32a42dae06b319db189c92`；`options.html` Blob `96bf9a4702a0afe6427a31f5322efac9c7a8e836`；`group-management.html` Blob `8edfd8721ece836a96163fc6aa6bd9151d143af9`；回归测试 `tests/v4-workspace-integration.cjs` Blob `2c678e0fcf0c3b4c91d4be4b7e9f847199c79f38`。新增运行时断言验证 145 条按钮文案及原 options 深链接；静态断言验证两个页面不再残留 104/144 硬编码。
- **Guard / 验收边界**：现有 `tools/main_integration_guard.py` 已同步新增 helper 授权差异、更新两个页面与测试的精确 after Blob。当前代码提交尚未执行最终 PR CI；本地 Node/Chromium、真实网站、Windows Chrome、人工视觉及独立审查均 `NOT_RUN`。不生成安装包、不合并、不发布。
- **历史证据保护**：I01–I12 原状态不变；27 条 RAW 历史不覆盖、不改写、不重新分类；Windows host acceptance 与 R2-15/R2-16 仍按原台账独立记账。
- **反模式**：Skill V1.11.8；ANTI-START-01/11/17/21（锁定当前 PR HEAD、复用已有修复、按共享 UI 契约集中同步）；ANTI-FAIL-06（不把历史失败误判成当前缺陷、不重复重贴已存在修复）。NEW_ANTI_PATTERN=NONE。

---

## 2026-12-12｜Gallery 反搜目录与分页全局索引修正（待 CI）

- **唯一父批次**：HOST-20261207-R2 / PR #102；本轮父提交 `62a01b1697204e6c2879eed7a1e915d53d0947c6`。新增稳定子项 `GALLERY-ENGINE-CATALOG-01` 与 `GALLERY-PAGE-INDEX-01`，开发状态均为 `PATCH_READY`。
- **GALLERY-ENGINE-CATALOG-01 根因**：`renderSourceConsole()` 原逻辑只保留 `isCustomReverseEngine()` 或 keyword/design；该 helper 仅识别 `custom-` 前缀的自定义反搜引擎，故内建 reverse 引擎被过滤。修复为复用现有 `JingSouKeywordEngineSelection.prepareCatalog()`，明确传入 reverse/keyword/design，保留稳定 ID 去重与有效目录校验。
- **GALLERY-PAGE-INDEX-01 根因**：非虚拟分页将 `budget.items` 直接交给 GridReconcile，卡片默认编号及签名索引从页内 0 重新计数。现创建卡片时传 `budget.start + index` 作为全局索引，仍传页内 `index` 作为图片加载优先级；`galleryCardRenderContext.indexAt` 同样映射到全局索引。
- **回归**：新增 `tests/main-v4-gallery-source-console-catalog.cjs`，覆盖三类目录与自定义项、ID 去重、125 张图片第二页 121–125 的全局索引及页内加载索引。生产 `gallery.js` Blob `db6209160a5ce42075b4237c80f7defc6fe63c40`；测试 Blob `994719a69f92521d3569d18f2522f7589fb7c219`。测试尚未运行，状态 `CI_PENDING`。
- **前序修复状态**：`POPUP-IMG-BITMAP-01` 已修改 `popup.js` Blob `feffa3dc75b848ce9e00fff1c5adc6be3fa516b9`，测试 Blob `887e17e84a2a2d5dbb4875e22473ffc3b129de28`；Run 488428 的 CJS differential 与零失败/缺失门禁 Step 10–11 PASS，但该 Run 的 Guard Step 5 因活动台账 Blob 未同步而 FAIL，不能记为完整 CI 通过。本提交同步修正该 pin。
- **Guard 与历史**：`tools/main_integration_guard.py` 同步 popup、gallery、CJS 测试及唯一活动台账精确 Blob；27 条 RAW 历史、I01–I12 状态及 Windows/视觉验收均不改写。
- **验收边界**：离线 CJS、CI、真实浏览器/站点、Windows 宿主与视觉验收分层记账。尚未完成本提交 CI、三轮审查和真实宿主验收；不打包、不合并、不发布。
- **Guard 失败闭环**：Run 488428 / 488442 的 Step 5 失败不是业务源码问题。精确定位到 `tests/main-v4-popup-clipboard-button.cjs` 同时受 `AUTHORIZED['popup.js']` 与 `PINNED_FILES` 保护；前者已更新至 Blob `887e17e84a2a2d5dbb4875e22473ffc3b129de28`，后者仍锁旧 Blob `4aca747c6c7af7fc96ea62bf0081bd57a255356f`，触发 self-test 的 supplemental pin mismatch。现同步更新唯一 `PINNED_FILES`，不放宽检查。Run 488428 CJS differential 与 no-failure/no-missing 门禁 Step 10–11 PASS；整轮仍因 Guard 失败不能记完整 CI PASS。
- **反模式**：Skill V1.11.8；ANTI-START-01/11/17/21，源码/测试/授权映射/补充 pin/台账原子同步；ANTI-FAIL-06/17，失败后定位到双重 pin 的具体冲突，不重复盲跑、不降低 Guard。NEW_ANTI_PATTERN=NONE。

---

## 2026-12-12｜POPUP-IMG-BITMAP-01 图片剪贴板 PNG 转换资源闭合（待 CI）

- **登记与范围**：将外部静态审查中有源码依据的图片转换资源问题纳入本轮集中批次；其余未经现行源码证实的建议不采纳。任务 ID：`POPUP-IMG-BITMAP-01`，开发状态 `PATCH_READY`。
- **根因**：`popup.js` 的 `toPng()` 在 `createImageBitmap()` 后，若画布上下文创建、`drawImage()` 或 `convertToBlob()` 失败，原实现均没有关闭 ImageBitmap；这属于可确认的资源释放缺口，不代表已观测到用户侧故障。
- **最小修复**：使用 `try/finally` 确保成功与异常路径均调用 `bitmap.close()`；同时显式拒绝空 Canvas 2D context。未改变剪贴板权限、格式或回退行为。
- **长期回归**：扩展既有 `tests/main-v4-popup-clipboard-button.cjs`，覆盖转换成功、上下文缺失、绘制异常和编码拒绝，均断言 bitmap 恰好关闭一次。生产/测试精确 Blob 已同步 `tools/main_integration_guard.py`。
- **精确身份**：修改前基线 `d353f28dc1f048e9acee039714d3cf2264989e08`；新 popup Blob `feffa3dc75b848ce9e00fff1c5adc6be3fa516b9`；新 CJS Blob `887e17e84a2a2d5dbb4875e22473ffc3b129de28`；Guard 的 popup/test 精确 Blob pin 已在后续检查点同步；不在台账内写入会与 Guard 自身互相引用的 Blob。测试断言经静态复核后修正，最终 CJS Blob 已回填；本记录提交前状态为 PATCH_READY；远端 CI、完整回归及独立审查均 `NOT_RUN`，不得提前核销。
- **反模式预检**：Skill V1.11.8；ANTI-START-01/11/17/21，先验证唯一 HEAD、同批原子同步源码/测试/精确 pin，保留原断言并只增加防回归用例；ANTI-FAIL-06，区分资源风险与已观测产品故障。NEW_ANTI_PATTERN=NONE。

---

## 2026-12-12｜Run 834 全量回归恢复与 UX 产品化任务归并

- **唯一代码身份**：PR #102，分支 fix/v4-host-feedback-20261207，源码 HEAD 48c8d3adf16200fd8448bd92e6d6c05d64cba9c3；Run 834 / GitHub Run ID 48840500189，实际测试 merge checkout 91e77b9979e19f6ee28de85267d99e6cfd376c41，测试 Tree dcdf02ee647854fce656a274c4d8e7798c9b5198。PR Open / Draft / 未合并。
- **Run 834 回归**：CJS differential 376/376 PASS，报告 SHA-256 be03d4a091f9cd60958c86211c4a3db29334addc4b2a6577d9bfeb4fa7629a8c；Python DOM 20/20 PASS，报告 SHA-256 37f14e9d4c6a392cbf7f812932a69235e398c557ee43982fb39710465ec57ee2。B05 Yandex KZ 离线入口回归 PASS；录制/标记、八阶段学习链、四面板、暂停/图库身份及后续离线 Chromium 回归通过。
- **TEST-only 构建**：Step 28 从精确 merge checkout 构建验证 PASS；构建身份 JingSou-consolidated-local-test.zip，8,955,115 bytes，SHA-256 5814e901267bf71c159b1081efdf39097621af227aa38ead2b9c0374bc1ebad6。这是 CI 内部构建证据，不是本轮交付安装包；host_acceptance=NOT_RUN、independent_review=NOT_RUN、license_review=BLOCKED for public distribution。没有发布或提供下载包。
- **七界面截图**：Step 29 的 7 个离线夹具页面、两种 viewport 和截图身份校验 PASS；每页元数据仍明确 visualAcceptance=NOT_RUN，只能证明离线截图归档完整，不能冒充人工视觉验收或 Windows 实机验收。
- **正式准入**：Step 31 BLOCKED，I01–I12 全部返回 STATUS_NOT_PASS；台账原状态继续冻结为 7 PARTIAL / 5 OPEN / 0 PASS。R2-15/R2-16、Windows host acceptance、independent review、remote sync 仍未关闭。
- **证据**：主 Artifact 16552759116，ZIP SHA-256 08621f50c91812b28982edeb9f5e7c7c86ece57d64fb5f9badf675a8de24c6ad；历史回放 Artifact 16553023443，ZIP SHA-256 06189aaad24366a271725e49541654addbc9f78488c1f6089859001c71c49fd0，报告 SHA-256 21082961760fee966958e81ab9b0ca6a21935628fa73c56d46b287199bdee9c4。27 条历史 RAW 仍为 2 RAW_PASS / 25 RAW_NONZERO；本轮只保留新回放副本，不覆盖、不改写、不重新分类原始结果。
- **分支/源码审计快照**：recorded refs 154、current refs 161、unique heads 152、归档保留 142/142；source comparison 131 对中 51 matched / 80 unmatched，remaining source review 1327（2 REVIEWED_CURRENT / 118 STALE / 1209 NEEDS_REVIEW）；cleanup 仍 BLOCKED，不授权删除分支、提交或源文件。
- **学习器状态**：stoppedContext 共享作用域生产修复已由 Python DOM 20/20 及 CJS 376/376 验证；这只关闭该离线缺陷，不关闭 UX-LEARN-01。Yandex KZ 首页相机已明确作为 UX-LEARN-01 子项；技术路线选 Native Messaging + Windows UI Automation，不申请 debugger；当前仍无 host/installer，首页仍 manual-only。/images/ 反向搜图与关键词搜索保持独立规则、独立结果和独立验收。
- **图库状态**：新增 UX-GALLERY-VERIFY-01，固定六入口 2×3：本地大图候选、高清核验、视觉评分、续采结果、验证记录、图片完整性检查；删除重复链接找大图入口但保留单图找大图通道，来源索引与证据清理移入记录维护。
- **Skill 基线**：通用 Software Development Audit Skill V1.11.8，main commit 7478b9d5168bf2984159e436d1831489ccc040ed，SKILL.md Blob dade7151a4db47b6e48c2118a24af16ce9439c4；低效做法清单 Blob 3a34eeae3991a36e7d941f83bcd5ad274745432c。AGENTS 与 CURRENT-BASELINE 索引同步该权威来源。
- **本批边界**：本次只更新既有 ACTIVE 台账、任务父子关系、CURRENT-BASELINE 索引、AGENTS Skill 引用和 Guard 精确 Blob；不改 I01–I12 状态、不触碰历史 RAW 语义、不声称 Native Messaging 或 Windows 实机已经完成。

---
## 2026-12-12｜Run 833 学习器 DOM 生产修复验证与 CJS 断言收束

- **唯一代码身份**：PR #102，分支 `fix/v4-host-feedback-20261207`，源码 HEAD `dc591b625bd808365e866779ef760d0b89527714`，Tree `79f390b5171e3a07e95da665a83bfdbd43b2130e`；Run 833 / GitHub Run ID `48839482310`，实际测试 merge checkout `d5b8fc8595a2dbaac6f9f7670fc84595ba58a7f3`，Tree `79f390b5171e3a07e95da665a83bfdbd43b2130e`。
- **Run 833 原始结果**：Guard Step 5 PASS；CJS 376 项，375 PASS / 1 FAIL；唯一失败 manual-learning-handoff-ui.cjs 的新增断言错误地要求 stoppedContext 独立 let 声明，而生产修复正确将其纳入共享状态逗号声明，导致断言计数 0/1。该失败是测试表达式错误，不是生产代码回归。Python DOM Step 15 20/20 PASS；B05 Step 16 PASS；学习器录制/标记 Step 19、八阶段链 Step 20、四面板 Step 21、暂停/图库身份 Step 22 均 PASS；Step 28 因 CJS 门禁失败 SKIPPED；Step 31 仍 BLOCKED。
- **证据**：主 Artifact 16553890930，SHA-256 a9ebf357702651f17d48c9d5b122d6ea24f57881560f8c070f4bb1ef9805678e；CJS 报告 SHA-256 dda9ac2a65ac7f5a3e000352fdd52d00f1ebe71d431b45fb5325e74ecb9006a2；Python DOM 报告 SHA-256 089b968f1ea2bfc6c5138f25e6e81cda5f292dec22f037a48b9d657058b87591。DOM 20/20 已验证 stoppedContext 共享作用域修复。
- **历史证据保护**：历史回放 Job SUCCESS；Artifact 16553112244，SHA-256 06a578f1da69994fc3c3a9fe8f3dffd48ac22b3d3db13fb884efc11d462859dc，28 entries / CRC 完整；报告 expected=27，summary 仍为 2 RAW_PASS / 25 RAW_NONZERO。JSON 中 status 文本同时出现在 summary 与 results，不能按全文字符串计数误读成 3/26；27 条结果未改写。
- **本轮修正**：把 CJS 断言改为验证共享状态声明只出现一次，而非要求独立 let 语法；Guard 同步新的测试 Blob 和唯一 ACTIVE 台账 Blob。没有修改生产代码、I01–I12、历史 RAW 或 host acceptance。
- **状态冻结**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；UX-LEARN-01 OPEN、I04 OPEN、I09 PARTIAL；R2-15/R2-16 OPEN；Windows host acceptance、independent review、remote sync NOT_RUN。未合并、未发布、未生成正式安装包。

---

## 2026-12-12｜Run 832 学习器绑定根因、修复与 Yandex KZ 原生交接合并批次

- **唯一代码身份**：PR #102，分支 `fix/v4-host-feedback-20261207`，源码 HEAD `ebb28efee3a510da756ffa5c21f13ea103be8263`，Tree `1111cbfa97465bbefdda4043f8add96bee62339c`；Run 832 / GitHub Run ID `48837289905`，测试 merge checkout `836ded71c5ad67f4432f8cd451f09b3610a8377e`，Tree `1111cbfa97465bbefdda4043f8add96bee62339c`。PR Open / Draft / TEST-ONLY / 未合并。
- **Run 832 原始回归**：Guard Step 5 PASS；CJS Step 10 376/376 PASS，报告 SHA-256 `7a932eed417f6f8f064ec7fd95839abf3f31ce95f593efb7ebeea304cf4a31c9`；Python DOM Step 15 为 19/20，唯一失败 `r15-s57-s63-learned-upload-dom.py`；B05 Yandex KZ 双入口离线专项 Step 16 PASS；学习器录制/标记 Step 19、八阶段学习/试运行/正式执行 Step 20、四面板产品流 Step 21、暂停与图库身份 Step 22 均 PASS；TEST archive build Step 28 因 DOM 失败 SKIPPED；Step 31 仍因 I01–I12 非 STATUS_PASS 而 BLOCKED/FAIL。主证据 Artifact `16550824041`，SHA-256 `35bc2219d96e7359002420eca43b4633d25ef1485ddb41c62b770d0beae22adf`；DOM 报告 SHA-256 `34bac5b303a52a23dfbf8f39f9f27c26ba117dbcb2630f3db04e6f18c9c5bff8`。
- **已证实生产根因**：DOM 调试回执 `BIND_DEBUG` 显示目标文本为空、discover 仍 disabled、页面状态 `未完成：stoppedContext is not defined`，无 pageerror。`resource/learner.js` 的顶层 `bind()` 清理 `stoppedContext`，但该变量原先只在 `if($('startActionChain'))` 块内局部声明；顶层绑定逻辑无法访问，导致绑定流程中断。不是测试夹具问题。当前修复将 `stoppedContext` 提升到 IIFE 共享状态作用域，并移除块内遮蔽声明；CJS 增加唯一共享声明及作用域回归，原 Python DOM 绑定路径继续验证真实生产页面脚本。
- **Run 831 失败复盘**：Run `48836450663` Step 5 Guard FAIL 的原因已证实为更新 ACTIVE 台账后漏同步 Guard 中该台账的精确 Blob pin；Run 832 Step 5 已 PASS。Run 831 CJS 376/376 PASS；其 Python DOM 失败发生在诊断补丁缩进错误的中间提交，未作为产品根因证据。该错误已在 Run 832 前修正，失败记录保留。
- **历史回放保护**：Run 832 历史回放 Job SUCCESS；Artifact `16551618128`，SHA-256 `4199193e3481f92073fb36d1de286fe9cb62277eeedfa4804afb8209bd93f264`，28 entries / CRC 完整；27 条原始回放仍为 `2 RAW_PASS / 25 RAW_NONZERO`，不覆盖、不重跑、不改写。
- **Yandex KZ 源码现状与技术路线边界**：`visual-entry.js` 对首页 `yandex-kz` 返回 `KZ_NATIVE_PICKER_MANUAL_ONLY`；`upload-runtime.js` 明确 fail-closed；`background.js` 排除首页 data-URL 自动注入并将 collector tab 前置供用户手动 gesture。当前 Manifest 未声明 `nativeMessaging` 或 `debugger` 权限；仓库树没有 Native Messaging host/installer；Manifest 未提供稳定 `key`/扩展 ID。Run 832 Step 16 仅证明离线 DOM 合同通过，不证明 Windows 原生窗口或真实 Yandex 接受。用户已授权将首页自动交接与学习器整体整改合并；目标实现尚未完成，Windows host acceptance NOT_RUN。
- **正式状态冻结**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；UX-LEARN-01 OPEN、I04 OPEN、I09 PARTIAL；R2-15/R2-16 OPEN；Windows host acceptance、independent review、remote sync NOT_RUN。未合并、未发布、未生成正式安装包。
- **执行规则**：本批命中 ANTI-START-17（源码/测试/Guard/台账精确 Blob 同提交）、ANTI-START-21（复用唯一差异与历史证据）、ANTI-START-23（先比较路线与资源成本）、ANTI-START-24（保留旧成果与清理门禁）、ANTI-START-25（固定唯一基线）；ANTI-FAIL-06/13/15（区分产品、测试夹具、Guard 与 CI 门禁，DOM 失败必须读取页面状态）。NEW_ANTI_PATTERN=NONE。原始 RAW 证据、I01–I12 和七界面视觉状态均不因本次离线 PASS 自动核销。

---

## 2026-12-12｜Run 488248 原始回归失败定位与下一批学习器整改锚点

- **唯一代码身份**：PR #102，分支 `fix/v4-host-feedback-20261207`，源码 HEAD `af99cddece19dbfe06ca258eca7f07f8534c3ebb`，Tree `28e036206e71789fccb42a45823094a182cf91a0`；Run 488248（GitHub Run ID `48824883990`）实际测试 merge checkout `209e2f502aa9e155f7cbe244ab684d412b7ec51d`，Tree `28e036206e71789fccb42a45823094a182cf91a0`。PR Open / Draft / TEST-ONLY / 未合并。
- **主回归原始结果**：CJS differential 376 项，375 PASS / 1 FAIL；唯一失败 `manual-learning-handoff-ui.cjs`。失败断言仍要求旧版仅监听 `changes.customEngines` 的窄表达式；现行 `resource/learner.js` 已同时监听 `customEngines` 与 `JingSouLearnerState.KEYWORD_CANDIDATE_KEY`。这是测试契约陈旧，不是已证实的生产功能缺失。原始报告 SHA-256 `5ee9b24708aa03c024aadf940c68664691b6205ca60472cff13f44d7650258bd`。
- **Python DOM 原始结果**：20 项，19 PASS / 1 FAIL；唯一失败 `r15-s57-s63-learned-upload-dom.py`，在绑定目标后等待 `#discover` 解除禁用时 5 秒超时。当前原始报告没有足够的 DOM/页面错误状态，根因仍 UNKNOWN；不得先归咎于生产代码或测试夹具。报告 SHA-256 `4515e02d57e30181340946409acb37a7a5cf53847641ef46edf93371b7ab0fff`。下一提交只为该失败增加绑定阶段诊断输出，以新 CI 证据决定修复方向。
- **离线专项结果**：Yandex KZ 专项 12 PASS；学习器阶段/录制、八阶段流程 15/15、四面板产品流 43/43、图库与原生 Chromium 相关离线检查通过。它们不代表真实 Yandex 接受、Windows 原生文件窗口或用户宿主验收。
- **历史证据保护**：历史回放 Job SUCCESS；原始 ZIP Artifact `16545500443`，SHA-256 `a983fa07a77420dd2e62a17223dae0c170eccae7f7041def16fca0cdfc6e94e8`，28 entries / CRC 完整；27 条原始结果仍为 `2 RAW_PASS / 25 RAW_NONZERO`，不覆盖、不重跑、不语义改写。
- **Yandex KZ 产品边界**：首页相机仍为手动原生选择器交接；独立 `yandex-kz-reverse-images` 保留历史 Images 精确控件路径；本轮尚未实现 Windows Native Messaging / 原生宿主自动交接。首页相机自动交接与学习器整体整改合并为同一产品批次，后续不得拆成孤立补丁。
- **状态冻结**：I01–I12 仍为 7 PARTIAL / 5 OPEN / 0 PASS；UX-LEARN-01、I04、I09、R2-15、R2-16 及 Windows host acceptance 状态不因离线结果变化。Host acceptance、independent review、remote sync 未取得证据；不合并、不发布、不生成正式安装包。
- **本提交范围与后续 Guard 失败**：同步修正过时的学习器 CJS 断言、为唯一 Python DOM 失败增加可读诊断，并将 Run 488248 原始结果登记于本唯一台账；不改生产运行时代码、不修改 I01–I12、不改写 27 条 RAW 历史证据。新 Run 831（`48836450663`，HEAD `f63cb0b470a4250bc62f2097ac41f923ef062de5`）历史回放 Job SUCCESS；Step 5 Guard FAIL。对照当前 Guard 与实际 Git Blob 后已定位为本台账更新后的 Blob `27daf2d37e347a283da07756b3cea8c68cba1216` 未同步至 `AUTHORIZED['docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md']['after']`（仍锁旧 Blob `c3e7970840e43129d2aa82bf4b8c61e0aff61435`），属于本次漏同步的精确 pin，不是生产源码失败。与此同时发现上次新增 Python 诊断块缩进未留在 `trial()` 内，现一并修正。Step 10 当时仍在执行，结果不预判；本次只修正 Guard 台账 pin 与诊断代码缩进，不动生产运行时代码、I01–I12 或 27 条 RAW 历史证据。

---

## 2026-12-11｜Yandex KZ 双入口恢复、Run 488202 与历史身份闭环

- **代码与 CI 身份**：PR #102，分支 `fix/v4-host-feedback-20261207`，被测 HEAD `1bf0be9f547d0c3eed8e1efd362055c4c4428fb2`，Tree `927ea7dc2bec4cbf4bac3d4a3efe560110672811`；Run 488202（`48820208075`）实际 merge checkout `2f3fc6c1ff4cc69ef75b152aa8839c38d4e066a5`，Tree 同为 `927ea7dc2bec4cbf4bac3d4a3efe560110672811`；本节文档提交 HEAD `07d5cfc01e11edd2e4f405861ef84d789590b61a`（仅台账/Guard 更新，不含运行时代码）。PR base `c96974d8703c285e40ed97ff960b95d31dddfc03`，仍 Open / Draft / 未合并。
- **Yandex KZ 历史来源已回读**：历史分支 `work/yandex-kz-engine-gesture-fix-20261211`（Commit `3aac65afdb23174999311e574b543d1618bad7e2`）和 `work/yandex-kz-final-sync-20261211`（Commit `781ef0839cc0b6328aad40ff77bacf08d5a2fb42`）均保留旧 KZ 反向搜图模板 `/images/search?rpt=imageview&img_url={imageUrl}`、`input.CbirCore-FileInput[type=file]` 与 `input#image-search.image-search__picker`。这是历史源码/控件来源证据；不把离线 `FILE_SET` 当作旧站点真实接受证明。历史 Run 487056（`48705616408`）KZ 离线 DOM 12 PASS，但旧 R03 测试曾错误要求 `svg.search3__svg_camera`，实际控件为关联 label；该测试差异已在当前版本按真实 label 规则修正。
- **当前三条入口边界**：
  - `yandex-kz`：首页相机，保留为用户手动点击入口；扩展不代点、不自动注入文件，必须由用户完成 Windows 原生文件选择器操作。
  - `yandex-kz-reverse-images`：独立 Images 反向搜图入口，地址 `https://yandex.kz/images/`，恢复历史 CbirCore / `#image-search` 精确选择器及结果模板。
  - `yandex-kz-images`：原关键词搜索入口保持不变。
  两个反向入口是独立正式引擎 ID，均进入 105 项正式目录、145 项管理目录和逆搜排序；默认新配置可用，已有用户保存的启用偏好不被覆盖。用户可分别勾选/运行，避免单一路径失败。仅允许在明确的交接前失败后切换；`FILE_SET`、请求已发出或服务端状态不确定后不自动二次上传，防止重复提交。
- **Run 488202 自动化结果**：历史回放 Job `150106675849` SUCCESS，27 条 RAW 记录仍为 `2 RAW_PASS / 25 RAW_NONZERO`，未改写任何原始记录；Replay artifact `16543125151`，ZIP SHA-256 `481327b9e2d60ce714d1259a48056eb6e04b80c2d148de2f0e102d187a524b17`。主 Job `150106676643`：CJS differential `376/376 PASS`、0 failed、0 missing；基线 192/227，148 retained pass、1 recovered、78 changed-test pass、149 new-test pass；CJS report SHA-256 `5769645f90207a7f3ec3255ace93435e98a1c1573d4400028994f5f3a4e99903`。Python DOM `20/20 PASS`，report SHA-256 `04d2e946e9166483f898dc2110c0a7548a9029d99d16d0003d5f88ef3938d552`。
- **KZ 专项与其他离线回归**：B05 / Yandex KZ 专项 `12 PASS`，覆盖首页手动-only、重复相机 fail-closed、Images 精确 CbirCore/历史 label 选择器、label-only 拒绝、Playwright FileChooser（明确仅浏览器自动化）、精确文件 `FILE_SET`。Step 17 Resource Hub 95 PASS；Step 18 两个设置入口统一引擎管理 PASS；Step 19 学习器/标记工具栏 PASS；Step 20 八阶段流程 15/15；Step 21 四面板产品流 43/43；Step 22–27 离线 Chromium 交互/事务/历史/下载回读均通过。所有结果仍是离线 DOM、fixture 或模拟扩展 API；没有真实 Yandex 服务端接受证据，没有 Windows OS 原生窗口交接证据。动态创建 input 后脚本注入文件的模拟不计入验收证明。
- **构建与视觉证据**：Step 28 从精确 merge checkout 构建 TEST archive PASS（未发布、未交付）；Step 29 七个离线页面截图身份核验 PASS（不是人工视觉验收）；Step 30 报告留存 PASS。主证据 artifact `16542291248`，11,567,936 bytes，ZIP SHA-256 `8b00e96d0cd94a343d5714bf8dece62a26461d7f2a618f9a08cfcc84fbe74ff3`；历史源码 artifact `16541835227`，ZIP SHA-256 `a4cc36d8fb52418110604a5b2d16368ad835639addac80d3dcd2415c1e9d4325`。
- **失败闭环**：Run 488098 的旧矩阵断言仍按 104 项计数，已同步到 105 项；Run 488189（HEAD `d977b0fe869400a6faa898deb8a11c28fb31041f`）随后暴露 `main-v4-admission-evidence.cjs` 的当前测试 Blob 映射仍指向旧 Blob `1346f58e...`，实际已变为 `c8a8e674...`。本轮只更新 `latest_current_tree_replay.records` 的当前测试身份和精确证据状态，保留两条旧 CI PASS 作为 previous_evidence，未修改 consolidated semantic review 的历史依赖 Blob。Run 488202 已在精确新 Blob 上验证 CJS 376/376 PASS。
- **分支与正式门禁**：Step 31 仍因 I01–I12 全部 `STATUS_NOT_PASS` 而 BLOCKED；状态保持 I01–I12 = 7 PARTIAL / 5 OPEN / 0 PASS，不得因本轮离线回归更改。source comparison 仍 131 对（本轮 Step 6 输出 51 matched / 80 unmatched，remaining 1327）；source corpus 152 tip snapshots、3176 unique text-source variants、2860 exported blobs、0 omitted、63,750,447 bytes。R2-15 / R2-16、UX-LEARN-01 与 Yandex KZ 双入口均保持 OPEN；Windows host acceptance、独立审查、remote sync NOT_RUN；未合并、未发布、未交付正式安装包。
- **Skill / 反模式**：Software Development Audit Skill V1.11.8，main Commit `21e1a64a0ec3f3a922126301ba7b7c632313d3a6`，SKILL Blob `dade7151a4db47b6e48c2118a24af16ce9439c4a`；本轮复用 ANTI-START-01/02/04/05/21/23/24、ANTI-FAIL-19、ANTI-DELIVERY-09。失败后定位到精确 stale Blob 引用再修正，没有重复盲跑或改写原始回放。NEW_ANTI_PATTERN=NONE。

---

## 2026-12-11｜Run 751 完整回归、学习台状态一致性复核与单一台账治理

- **权威台账规则**：本文件 `docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md` 是唯一权威验收台账，包含当前基线、CI 轮次、I01–I12、历史回放、功能继承、学习台、真实宿主和发布门禁。根目录 `CURRENT-BASELINE.md` 仅保留指向本文件的兼容索引，不再复制状态、计数或结论。所有后续轮次只在本文件追加；每轮明确区分被测 PR HEAD、测试 merge checkout、文档提交 HEAD 和证据 Artifact 身份。
- **Run 身份**：Run 751，GitHub Run ID `48743271122`；PR #102 被测 HEAD `9d7e4251f8a37808277ec58f8b6bdfe1de2b755c`；分支 `fix/v4-host-feedback-20261207`；实际 merge checkout `384c9fe4777fe2228b7c707e1419fb189751ff18`，tree `510d10efe25819c31024f5d59aa0cb9385a6dd0a`。PR 仍 Open / Draft / 未合并。
- **主 Job**：`149840503620`，完成。Step 1–30 成功，Step 31 唯一失败；Step 31 原始输出为 I01–I12 全部 `STATUS_NOT_PASS`，故正式准入正确保持 BLOCKED。不得把该最终准入失败归类为前 30 步自动化回归失败。
- **CJS differential**：`374/374 PASS`，失败 0、缺失 0；基线 227 项 / 192 PASS。分类：157 retained pass、2 recovered same test、68 changed test pass、147 new test pass、0 new failure、0 changed test failure、0 prior failure still open、0 missing test。报告 SHA-256 `f11490c10120257767daf995a496a1e2d3a09fa98345a5ad72e9d8f7bf97558a`。
- **DOM / 离线交互**：Python DOM `20/20 PASS`，报告 SHA-256 `e9a3ab3560bd5e0b71a615e5f52d8bc7f05314ae3fd395c64aa3a11add244e99`。Step 17 B06 Resource Hub DOM 95 PASS；Step 18 两个引擎管理入口 PASS；Step 19 学习器录制/标记 DOM 与手动交接状态回归；Step 20 八阶段学习、试运行/正式执行离线 Chromium `15/15 PASS`；Step 21 四面板产品流 `43/43 PASS`；Step 22 录制暂停/图库身份；Step 23–27 原生 Chromium、网页提取/图库读回、书签与历史持久化、IndexedDB 下载围栏均通过。所有这些仍是离线 fixture / Chromium 自动化，不代表真实站点、用户 Windows Chrome 或人工视觉验收。
- **历史回放**：Job `149840504061` SUCCESS。27 条逐项原始记录为 `2 RAW_PASS / 25 RAW_NONZERO`；两条 PASS 仍为 I11 round-four contract（Blob `c569d85de353ae19639ed1bb8d17f87e3acc177b`）及 M144 single-trigger（Blob `846cc0d3452f769a8efde6f8b22cbe4269fc02bb`）；25 条 NONZERO 的 test Blob、原始日志、exit、test SHA、log SHA 均在原始 replay ZIP 的 `report.json` 中保留。无语义推断、无宿主验收。Replay artifact ID `16500220870`，ZIP SHA-256 `00719f356c957e488e00a5f09386c358b0e79c47ad95434891497e5c7ce5beda`；report SHA-256 `8bdbf1937f4527227f0741c2a88d3b8e7c672b9a99c6346594977ce99519dc80`；report ledger SHA-256 `da2cf0ed4868977ce601ead95d0c76ea94568edb45a12e24ea7fd1ab1281901a`。ZIP 28 entries，CRC 无损。
- **主证据与 TEST 构建**：主证据 artifact `16499837637`，ZIP SHA-256 `81f469c5545c60422e952d2a0d899cdac85a0360997ab1278d7acb98bc20c831`；历史 source evidence artifact `16499009331`，ZIP SHA-256 `5b0d3fbb51480db8e2ed75b16ea3752ec4640a470d388f1b83dddd065f561104`。TEST-ONLY ZIP 从精确 merge checkout 构建：202 runtime files，8,951,869 bytes，SHA-256 `37549c2ffabd7fb2998d0baf9fa016a8c89ff6f9027413ab693611e6da8f9c97`，CRC/精确读回 PASS，未发布。BUILD identity 明确 remote_sync / host_acceptance / independent_review NOT_RUN，public distribution license review BLOCKED。
- **分支/源码审查快照**：154 recorded refs / 161 current refs，152 unique heads；source comparisons 131 对（82 matched / 49 unmatched），remaining source review 1325；source corpus 3119 unique text-source variants、2803 exported blobs、0 omitted blobs、62,780,271 bytes。已验证的原 128 对继续复用、不重跑、不复制；此前新增的 3 对 I05 comparison 继续保留，故本轮总数 131。以上是 source/Blob 差异审查，不是语义核销或删除授权。
- **UX-LEARN-01 / I04 / I09**：Run 751 的学习器、八阶段流程和四面板离线回归继续通过；I04 仍 OPEN、I09 仍 PARTIAL，UX-LEARN-01 仍 OPEN。当前引导状态链已具备关键词模板→登记→当前样本→资源工作台双样本试运行，以及图片候选→草稿→双文档上传验证→兼容上传引擎登记→V8 八步行为链绑定的分支表达。代码核对同时发现仍需补强的状态一致性边界：关键词登记读取以 mode+template 为主，需进一步确认站点身份绑定；图片引擎登记状态主要由当前页面内存态更新，重新绑定/重载后的持久登记读回需补齐；图片草稿“已应用”目前由 selector/uploadFlow 非空推断，需改为带来源身份的应用回执，防止同站旧值或手工填写造成状态误报。以上列为下一轮源码修复与负例回归，不将当前离线 PASS 当作关闭 UX-LEARN-01 的证据。
- **正式状态保持不变**：I01 PARTIAL、I02 PARTIAL、I03 PARTIAL、I04 OPEN、I05 PARTIAL、I06 OPEN、I07 OPEN、I08 PARTIAL、I09 PARTIAL、I10 OPEN、I11 PARTIAL、I12 OPEN（7 PARTIAL / 5 OPEN / 0 PASS）。27 条 RAW 记录原样不变；R2-15 / R2-16 仍 OPEN；Windows 宿主验收单独记账为 NOT_RUN，不由离线 CI 替代。未合并、未发布、未交付正式安装包。

---

## 2026-12-11｜Run 750 文档更新回归、学习台/图库链复验

- **代码身份**：Run 750（`48742627435`）测试的源码 HEAD 为 `4ca43718151ac3d0c75bd52ec4082681527092f7`；这是 Run 749 之后仅更新两份动态台账的文档提交，不包含运行时代码变更。PR #102 仍 Open / Draft / 未合并。
- **Run 750 主 Job**：`149838348761`。Step 5–30 全部 SUCCESS，Step 31 唯一 FAILURE。Step 10–11 全量 CJS 与零失败/零缺失门禁 PASS；Step 14–18 上传身份、17 项 DOM、B05/B06、设置页统一引擎管理 PASS；Step 19 学习器录制器/标记工具栏 PASS；Step 20 八阶段学习、试运行和正式执行 Chromium 集成 PASS；Step 21 四面板/候选到资源产品流 PASS；Step 22 录制暂停/图库身份 PASS；Step 23 离线扩展冒烟 PASS；Step 24 网页提取事务/图库身份 PASS；Step 25–27 书签历史、历史事务、IndexedDB 下载验证 PASS；Step 28 TEST archive 精确 merge checkout 构建 PASS；Step 29 七页离线视觉产物身份核验 PASS；Step 30 报告留存 PASS。Step 31 仍因 I01–I12 全部 `STATUS_NOT_PASS` 阻断正式准入。
- **Run 750 历史回放**：Job `149838348247` SUCCESS；27 条原始回放仍为 `2 RAW_PASS / 25 RAW_NONZERO`，I11 两条 PASS 为 round-four contract 与 M144 single-trigger；25 条 NONZERO 原样保留。Artifact ID `16499977320`。与 Run 749 一致，不存在历史状态自动核销。
- **全分支/Blob 快照**：152 unique heads；154 recorded refs / 161 current refs；source comparisons 131 对（82 matched / 49 unmatched），remaining source review 1325；3119 unique text-source variants、2803 exported blobs、0 omitted blobs、62,773,143 bytes。仅为源/Blob 差异盘点，不能代替语义闭合或授权清理。
- **UX-LEARN-01 连续回归**：Run 749 与 Run 750 均在各自精确 HEAD 上通过 Step 19–21。Run 750 再次证明学习器录制/标记、八阶段试运行/正式执行和四面板候选流的离线交互回归没有因台账更新而回退。最新引导状态映射仍区分关键词模板、登记、当前样本、正式双样本部署，以及图片上传草稿、双文档验证、兼容上传引擎登记、V8 图片行为链绑定。真实站点与 Windows 用户宿主验收仍未完成；UX-LEARN-01 继续 OPEN。
- **R2-15 / R2-16 CI 更新**：Run 749 Step 24 与 Run 750 Step 24 均通过六地区 Pinterest Lens parser（in/www/uk/de/fr/jp）、Pinterest `search/pins` 关键词归档及首页推荐图排除；同 Step 还通过原生 Chromium 本地 fixture 的网页提取→storage 写入/读回→精确 gallery tab 身份检查和八阶段诊断。此为离线 fixture/Chromium 自动化，不是 Pinterest 真实站点、Windows 原生文件窗口或用户宿主验收；R2-15/R2-16 仍 OPEN。
- **正式边界**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 OPEN；host_acceptance、independent_review、remote_sync NOT_RUN；public distribution license review BLOCKED；cleanup/release BLOCKED。未合并、未发布、未生成正式交付包。

---

## 2026-12-11｜Run 749 最新 HEAD 学习台引导闭环复核与动态基线

- **代码身份**：PR #102，分支 `fix/v4-host-feedback-20261207`，本次验证的源码 HEAD 为 `ab4759cfb00b87583b947769e3eabb6018ffbd96`；PR Open / Draft / 未合并。Run 749（`48740804688`）测试的正是该 HEAD。后续若只提交台账文档，必须继续区分被测代码 HEAD 与文档提交的新 HEAD。
- **Run 749 主 Job**：`149832675268`。Step 5–30 全部 SUCCESS，Step 31 唯一 FAILURE。已逐项核对 Step 5 精确源码/历史归档 Guard、Step 6–9 分支与历史证据、Step 10–11 全量 CJS differential / 零失败零缺失、Step 12–18 既有 DOM/Chromium/设置页、Step 19 学习器录制器与标记工具栏、Step 20 八阶段学习/试运行/正式执行、Step 21 四面板及候选到资源产品流、Step 22–30 录制/图库身份/网页提取/历史持久化/IndexedDB/TEST archive/离线视觉证据与报告留存，均通过。Step 31 仍因 I01–I12 全部 `STATUS_NOT_PASS` 阻断正式准入；不能把离线回归通过写成 I 项 PASS。
- **Run 749 历史回放**：Job `149832675898` SUCCESS；27 条原始回放为 `2 RAW_PASS / 25 RAW_NONZERO`。I11 两条 RAW_PASS 为 round-four contract 与 M144 single-trigger；25 条 NONZERO 原样保留，不改写、不折算、不因新离线测试覆盖而核销。Artifact ID `16497584919`。
- **全分支/Blob 审查快照**：152 unique heads；154 recorded refs / 161 current refs；source comparisons 累计 131 对（82 matched / 49 unmatched），remaining source review 1325；3119 unique text-source variants、2803 exported blobs、0 omitted blobs、62,765,555 bytes。此为源码/Blob 盘点与差异统计，不等于行为语义核销；不得据此清理历史分支或删除文件。
- **UX-LEARN-01 当前源码复核**：最新 `learner-guide.js` 已把引导状态推进到登记后阶段：关键词路径区分模板候选、引擎登记、当前结果样本和资源工作台正式双样本试运行；图片路径区分上传规则候选、草稿应用、双文档验证、兼容上传引擎登记及 V8 八步图片行为链绑定。引导层只导航到既有操作，不替用户自动授权/保存/部署；自动识别仍是主路径，人工标注只补缺。最新 `learner.js` 将目标绑定、录制/停止、关键词模板/样本、引擎登记、图片 V8 绑定、上传草稿应用和 manual-only 状态同步给引导层。静态核对所有引导目标 ID 均存在于当前 HTML；该检查不等于真实用户操作。
- **UX-LEARN-01 回归证据**：Run 749 Step 19、20、21 PASS；学习器专项测试覆盖录制中返回停止按钮、关键词交接、图片草稿应用、manual-only 禁用，以及登记后关键词/图片引擎进度与正式试运行导航。八步流程与四面板产品流离线 Chromium 通过。仍未证明真实目标网站交互、真实搜索结果/分页、原图身份、真实上传/双样本、Windows Chrome 安装升级回滚或人工视觉验收。UX-LEARN-01 维持 OPEN，状态为“实现中 / 离线 CI 验证通过 / 真实用户与宿主验收未完成”。
- **正式验收状态**：I01–I12 仍为 7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 OPEN；host_acceptance、independent_review、remote_sync 为 NOT_RUN；license review BLOCKED；cleanup/release BLOCKED。未合并、未发布、未生成正式交付包。
- **下一批执行边界**：继续复用当前学习器/ResourceAdaptive/ResourceCollector/正式注册链，不重写已有能力；下一轮优先补齐真实站点可复现的搜图与关键词双路径验收证据，并将真实 Windows 宿主操作与离线 CI 分开记账。不得仅靠截图、DOM、模拟 Chrome API 或登记状态关闭 UX-LEARN-01。

---

## 2026-12-11｜Run 738 学习台引导闭环、回归结果与下一轮检查点

- **PR/代码身份**：PR #102，分支 `fix/v4-host-feedback-20261207`，本轮已完成的学习器代码修正检查点 `dfa1b155c80c49611bc066bf286e53a6e4a60d60`；PR 仍 Open / Draft / 未合并。Run 738（`48734106994`）实际测试的是前一代码提交 `dc2c03408bcd7895b8bfed6a06ad5ad305f7ba59`，不可将 Run 738 的 PASS 追溯套用到后续 `dfa1b155` 的新增修正。当前报告提交只更新动态台账，不改变该代码验证边界。
- **Run 738 完整 CI**：主 Job `149810995337`，Step 5–30 全部 PASS：精确源码/历史归档 Guard、全量 CJS differential regression、零失败/零缺失门禁、17 项 Python DOM、原生 Chromium 文件身份、B05/B06、统一设置页引擎管理、学习器 DOM、八步学习/试运行/正式执行、四面板导航与候选资源流、录制暂停/图库身份、网页提取/图库身份、书签/历史持久化、IndexedDB 下载验证、TEST archive 精确 merge checkout 构建及七界面截图身份检查均通过。Step 31 唯一失败：I01–I12 全部 `STATUS_NOT_PASS`；这是正式功能继承/宿主证据准入阻断，不是 Step 5–30 的源码或离线回归失败。
- **历史回放**：历史回放 Job `149810995149` SUCCESS，27 条原始记录为 `2 RAW_PASS / 25 RAW_NONZERO`。两条 PASS 仍是 I11 round-four contract 与 M144 single-trigger；25 条 NONZERO 原样保留，不覆盖、不重写、不因现行离线覆盖而自动核销。回放 artifact ID `16496293011`，ZIP SHA-256 `c1dbd950cc05c284a64ec352d48bc4de35efd4d311f525bdf0eb029f715d9fdf`。
- **源码证据批次**：Step 6/7 全量读取 152 个 tip snapshots；152 unique heads；154 recorded refs / 161 current refs；source comparison 累计 131 对（82 matched / 49 unmatched），remaining source review 1325；source corpus 3119 unique text-source variants、2803 exported blobs、0 omitted blobs、61,327,512 bytes。原有 128 对继续复用，未重跑；新增记录纳入后累计 131 对。此处只代表源码差异审查，不代表行为语义或宿主验收。
- **证据工件**：主 admission evidence artifact ID `16496279126`，11,565,137 bytes，ZIP SHA-256 `f09645a8c919bc14248c8929ab34239b327065bb8ff0e2366c09e6132a8c74e1`；历史 source evidence artifact ID `16495992029`，21,174,529 bytes，ZIP SHA-256 `0fdfcf1c5a5e7de839772b3fee3774d2d8ab922e8aefff41b06a2febc9dfe314`。
- **UX-LEARN-01 状态**：由单纯问题登记进入 **实现中 / CI 离线交互验证通过 / 真实用户验收未完成**，正式状态仍 OPEN。新增非破坏式引导层：先选关键词或图片学习模式；按目标绑定、真实操作录制、候选提炼/上传规则验证、送交预览/登记逐步引导；自动识别仍是默认主路径，人工标注用于补缺；高级规则/权限/历史留在原功能区，未删除原有能力。关键词路径交接到设置页预览，仍需人工保存及资源工作台双样本试运行；图片路径将录制候选填入既有上传规则草稿，需核对空字段、结果规则、双文档试运行后才可登记并绑定 V8 八步图片行为链。候选、结构识别、草稿和登记均不等于真实站点成功、原图认证或正式启用。
- **本轮独立检查**：Run 738 Step 19 学习器记录器/标记工具栏 DOM PASS；Step 20 八阶段学习、试运行和正式执行 Chromium 集成 PASS；Step 21 四面板导航及候选到资源工作台产品流 PASS。Step 29 仅核验七个离线视觉产物身份，不等于人工视觉验收。Windows Chrome 实际站点操作、窄屏/键盘可用性、真实站点搜索结果与分页、安装/升级/回滚仍 NOT_RUN。
- **后续新增修正**：在 `dfa1b155` 中，录制进度状态增加 `!actionTraceToken` 条件，避免存在单页动作录制令牌时，旧的已完成多页录制结果被误显示为“已完成”；`tests/manual-learning-handoff-ui.cjs` 增加 7 项引导状态/导航断言，覆盖录制中返回停止按钮、关键词交接、图片草稿填入、草稿应用后规则入口和 manual-only 禁用边界；Guard 同步精确 learner.js/test Blob。该新增修正未包含在 Run 738，必须由后续 CI 重新验证。
- **正式边界**：I01–I12 仍为 7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 保持 OPEN；host_acceptance、independent_review、remote_sync 均 NOT_RUN；public distribution license review BLOCKED；cleanup/release BLOCKED。Run 738 Step 28 只验证 TEST archive 可从准确 merge checkout 构建，不是发布或实机安装。未合并、未发布、未交付正式安装包。
- **本批路线决策与 Skill**：保留既有 learner.js / ResourceAdaptive / Collector / 上传产品化 / 关键词交接链，只在上层增加引导和导航，优于重写整页或删除高级能力；复用既有安全身份围栏、双样本验证、人工授权和正式注册路径，降低回归面。已执行 ANTI-START-01/02/03/04/05/07/11/14/15/17/18/21/23/24；Skill main V1.11.8，Commit `21e1a64a0ec3f3a922126301ba7b7c632313d3a6`，Blob `dade7151a4db47b6e48c2118a24af16ce9439c4a`；低效做法清单 Blob `3a34eeae3991a36e7d941f83bcd5ad274745432c`。NEW_ANTI_PATTERN=NONE。

---



## 2026-12-11｜I05 source comparison schema 修正（Run732 原因已证实）

- Run731 Step6 原因：三条新增 source comparison 使用临时 merge checkout `1c2d8344...` 作 reviewed_commit，runner 本地 Git 不含该对象，`git ls-tree` 返回128。
- Run732 Step6 原因已由原始日志证实：`source_review_overlay` 抛出 `ValueError: invalid source comparison record`。复核发现第二、第三条记录的 dependencies 误包含了各自被审查的主路径（`resource/bookmark-dispatch.js` / `resource/hub.js`），违反“依赖表不得包含 row.path 本身”的 schema 约束。
- 已移除这两条自依赖；三条记录现在分别有 18 / 17 / 17 个依赖 Blob。reviewed_commit 保留为可达分支 tip `5217228b9a134f2b0b828a78f35ace4cd6db68b1`；已用其 Git tree 逐项验证三条主 Blob与所有依赖，0 missing / 0 mismatch，且 schema 本地检查通过。
- Run733 将检验修正后的 source overlay。三条记录仍是源码级比较，behavior_acceptance NOT_INFERRED、host_acceptance NOT_RUN；I05 与 I01–I12 状态不变。未改运行时代码或原始历史回放。

---

## 2026-12-11｜I05 source comparison anchor 迁移到当前分支 tip

- Run731 Step6 的原始日志已确认：`git ls-tree -r -z 1c2d8344...` 返回 128；该 SHA 是上一轮临时 PR merge checkout，不是可依赖的远端 branch ref。Run732 使用父分支提交 `0eea4f2a...` 后 Step6 仍 FAIL，Run732 具体日志尚待 Job 结束后回读。
- 为避免继续使用非当前 tip 的历史 anchor，现将三条 I05 comparison 的 `reviewed_commit` 改为当前可见 PR 分支 tip `5217228b9a134f2b0b828a78f35ace4cd6db68b1`。已通过 GitHub tree API 核对该 commit 的 tree：18/18 生产、界面、manifest 与测试依赖 Blob 全部精确匹配，0 missing / 0 mismatch。新 Run733 将验证 runner 本地 Git clone 是否能读取该 branch-tip anchor 并完成 source overlay。
- 旧/新 source pair、basis、decision 不变；仍只标 `SOURCE_DIFF_SELF_REVIEW` / `NOT_INFERRED` / `NOT_RUN`。I05 仍 PARTIAL，I01–I12 状态不变。若 Run733 Step6 仍失败，将按原始异常定位，不再盲目更换 anchor。

---

## 2026-12-11｜I05 源比较锚点可达性修正

- Run731（`48721386326`）Step5 Guard PASS、Step10/11 CJS PASS；Step6 branch audit FAIL。三条新 I05 source comparison 原先将 `reviewed_commit` 指向 Run729 的临时 merge checkout `1c2d8344...`。为避免后续 CI clone 依赖不可持久的 PR merge ref，现改锚定到可达的分支提交 `0eea4f2a21754902e9ad4e3ace5da6b07fc34084`；该提交仅含报告更新，18 个生产/界面/测试依赖 Blob 与 Run729 merge checkout 对照值一致。此次修正不改变 legacy/target pair、basis 或 I05 状态。
- Run731 Step6 失败的具体异常日志尚未取得；不能仅凭阶段名认定根因已完全证实。新锚点提交后由 Run732 的 Step6 与 Step31 重新验证；若仍失败，将以原始日志继续定位，不重复提交无证据修复。
- 三条 source comparison 仍是 `SOURCE_DIFF_SELF_REVIEW` / `NOT_INFERRED` / `NOT_RUN`，不关闭行为或宿主验收。

---

## 2026-12-11｜I05 书签派发三组历史 Blob 对照（新增源码级记录）

- 基线父 HEAD：`0eea4f2a21754902e9ad4e3ace5da6b07fc34084`；本轮三组历史 pair 均锚定 Run729 精确 merge checkout `1c2d8344fb675ae56232ad9f4ad6b9195f57d995`，并固定 18 个当前生产/界面/测试依赖 Blob。原 128 对没有重跑、没有覆盖。
- 新增三组唯一 comparison：`background.js`（旧 dispatchBookmarkSearch handler）、`resource/bookmark-dispatch.js`（旧 M150 prepare）、`resource/hub.js`（旧 openSearches）；三组旧 Blob 均来自同一历史 tip `ee9936fd59bd0e095673f2713220725af73990b2`。对照结果是当前任务身份、逐站派发、正式 GET/POST 路径、Google site: 只读预览、历史/回执与陈旧选择围栏的架构迁移；没有将其描述为逐字节或真实宿主等价。
- 支撑依赖包含 manifest、Hub HTML/CSS、identity/catalog/search-scope、bookmark-dispatch、Hub、background，以及派发计划、结果围栏、M148/M153 历史/队列和实际 Hub DOM 测试。Run729 Step10 全量 CJS、Step21 产品流、Step24 原生离线 Chromium 事务均 PASS。
- 新记录仍严格标为 `SOURCE_DIFF_SELF_REVIEW`、`behavior_acceptance=NOT_INFERRED`、`host_acceptance=NOT_RUN`；I05 仍 PARTIAL，不改变 I01–I12，不授权删除历史实现。此次 source overlay 预期将 128 对增加到 131 对；是否计入匹配及剩余数以新 CI Step31 的原始输出为准。
- Run730（`48720016421`）是上一轮报告提交触发的 CI，当前正在执行；本次 gate/Guard/报告更新将触发下一轮完整 CI。PR 仍 Draft、未合并；不发布、不打包。

---

## 2026-12-11｜Run 729 与全分支源码证据最新状态

- PR #102 当前 HEAD：`fdbcb4f445f9b4ffb336a20cc446a6abc0c91d98`，分支 `fix/v4-host-feedback-20261207`，Open / Draft / TEST-ONLY / 未合并。Run 729（`48719289091`）绑定此 HEAD；其准确 merge checkout candidate 为 `1c2d8344fb675ae56232ad9f4ad6b9195f57d995`。
- Run 729 已完成：历史回放 Job SUCCESS；主 Job Step 5、10、11、13、16、21–30 全 PASS；Step 31 最终准入 FAIL。即 Guard、全量 CJS、零失败门禁、B05、四面板/候选资源流、原生离线 Chromium 提取/图库身份、精确 merge checkout TEST archive 构建和七项离线视觉证据身份检查均通过。Step 28 是构建验证，不是安装包交付。
- Step 31 原始输出：I01–I12 全部 `STATUS_NOT_PASS`；154 recorded refs / 161 current refs；152 unique heads；source comparison 128 对（79 matched / 49 unmatched），remaining source review 1328；历史记录头 142/142 保留。source corpus：152 tip snapshots、3113 unique text-source variants、2797 exported blobs、0 omitted blobs、61,440,691 bytes。remote_sync、host_acceptance、independent_review 均 NOT_RUN；license_review BLOCKED for public distribution；cleanup/release BLOCKED。
- 已从 Run 728 历史源码工件取回并完成两层 ZIP CRC 完整性检查：外层 SHA-256 `b2f433f4cdb140b83bb4abbf2c7740ae91ed78d93af539d0937a43204c88b001`；内层源码语料 SHA-256 `9dc624a9dad88ffe935a734fdbaa86ec4335f297e4c3211bfc76a2cba646fc5d`。对高影响模块做了路径/Blob 变体盘点（如 background.js 66、gallery.js 55、manifest.json 45、resource/collector.js 20、resource/hub.js 19、resource/learner.js 19、adapters/upload-runtime.js 17、adapters/visual-entry.js 13、search-continuation.js 11）。这只是审计排序与源材料完整性检查，不是语义核销；已有128对 comparison 继续复用，不重跑、不重复记数，尚未新增任何正式 source comparison。
- I01–I12 仍为 7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 不变。日本共享 Google host alias 只有代码级回归通过；通用 Lens 的 `RESULT_CONTEXT_CHANGED` 只增加脱敏阶段诊断，尚未有新真实 BugChain。六地区 Windows Chrome 实际上传、Document 续接、图库持久化完整读回仍 NOT_RUN。
- 本次仅更新既有活动验收报告与 CURRENT-BASELINE；未改运行时代码、I01–I12、raw-27 历史回放或 host receipt；不合并、不发布、不交付安装包。

---

## 2026-12-11｜Run 728 最新状态（当前唯一检查点）

- PR #102：Open / Draft / TEST-ONLY / 未合并；当前分支 `fix/v4-host-feedback-20261207`，HEAD `6a6d778662d3e9bb98db9a8dac09c44f3b051235`。本节为当前有效状态；下方更早的 Run/HEAD 记录仅作历史追溯，不能覆盖本节。
- Run 728（`48714616206`）绑定本 HEAD，已完成：历史回放 Job SUCCESS；主 Job Step 5、10、11、13、16、21–30 全 PASS；Step 31 最终准入 FAIL。Step 10 全量 CJS、Step 11 零失败门禁通过；Step 13–30 的离线 Chromium、B05、四面板/候选资源流、网页提取事务/图库身份、TEST archive 构建验证、七项离线视觉证据身份检查均通过。Step 28 仅验证 TEST archive 从准确 merge checkout 可构建，不是用户安装包发布或 Windows 实机验收。
- Step 31 原始输出：I01–I12 全部 `STATUS_NOT_PASS`；source refs 154 recorded / 161 current；unique heads 152；source comparisons 128 对（79 matched / 49 unmatched），remaining source review 1328；历史记录 HEAD 142/142 保留。全量源码证据索引覆盖 152 个 tip snapshots、3113 个 unique text-source variants、2797 个 exported blobs、0 个 omitted blobs，未压缩 61,436,469 bytes。该语料只是可复核的精确源码材料，不等于逐项语义核销。
- I01–I12 当前权威账本状态仍为 7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 不变。Step 31 的 remote_sync、host_acceptance、independent_review 均 NOT_RUN；license_review 为 BLOCKED for public distribution；cleanup/release BLOCKED。
- 地区入口修复与上下文诊断代码未在 Run 728 文档提交中改变。日本入口共享 Google host alias 已有代码级回归；通用 Lens 的 `RESULT_CONTEXT_CHANGED` 已增加只读阶段诊断，但未获得新的真实页面 BugChain 复测。因此六地区真实上传、Document 续接和图库完整读回仍 NOT_RUN。
- 本次只同步现有活动验收报告与 CURRENT-BASELINE；不修改 I01–I12、raw-27 历史记录、host acceptance，不合并、不发布、不交付安装包。

---

## 2026-12-11｜Google Lens 六地区上传故障与结果上下文新增证据

- 实时锚点：PR #102 Open / Draft / 未合并；当前 Git HEAD `fa9539fd4ccf8dcdebe04369e540a4ba8bbe8a41`。地区 host 生产修复/回归已进入 `e29fa8a7`、`d7498ca7`；上下文只读诊断代码/测试在 `f6365afd`；当前 Guard pin 同步在 `fa9539fd`。Run 722（`48707182154`）绑定该 HEAD：历史回放 Job SUCCESS；主 Job Step 5 源码继承 Guard FAIL；Step 10 原始 CJS differential regression SUCCESS，Step 11 零失败门禁 SUCCESS；B05–B06 及后续离线 Chromium 步骤成功。Step 5 原始日志为 `missing or changed V4 paths: tests/r15-s63-site-rule-continuation.cjs`。该文件并未缺失：固定源 Blob 为 `fa11bcfdbec331e39230e68647a62ee03fee13a0`，候选 Blob 为 `dea17096e3b51079139c019afb13320e6852949a`；差异仅为 Yandex KZ 入口期望从旧相机 SVG 改为实际 label[for=image-search] 关联，属于未登记的测试差分，不是文件删除。现已在 Guard 中登记精确 before/after 与 KZ DOM 回归。Step 5 失败阻止后续精确 TEST 构建，不能把本 Run 记为完整 CI PASS。
- Run 723（`48711058585`）已结束：Step 5 因 KZ 测试差分未登记而失败，Step 11 因旧 Google UK 入口断言而失败；不作为修复后准入结果。
- Run 723（`48711058585`）已结束：Step 5 因 KZ 测试差分未登记而失败；Step 10/11 的唯一 CJS 失败为 `main-v4-final-entry-rebind.cjs` 仍拒绝正确地区参数的 `google.com/?hl=en-GB&gl=GB`（29/30）。后续保留 KZ 测试改动并登记精确 Guard 差分，同时将 UK 正确市场别名改为正例。
- Run 724（`48711347204`）Step 5 Guard PASS，但 Step 11 仍被旧 `main-v4-final-entry-rebind.cjs` UK 断言阻断；Run 725 已修正该断言。Run 725（`48711922633`）Step 5、10、11、16、24、30 全 PASS；仅 Step 31 失败。Step 31 原始输出：I01–I12 全部 `STATUS_NOT_PASS`；source comparison 已记录128对、匹配79对、未匹配49对、剩余 source review 1328；历史头142/142保留；宿主功能验收 NOT_RUN。故当前代码/CJS/离线 DOM回归通过，但整体合并准入仍 BLOCKED。
- Run 726（`48712950019`）上下文诊断代码/测试：Step 5 因 Guard 的 `background.js` after Blob 漏同步失败（旧 `210cd90e...`，实际 `c21d681f...`）；Step 10/11、13、16、21–30 均 PASS；Step 31 仍因 I01–I12 门槛失败。该 Guard pin 已在 `fa9539fd` 修正。
- Run 727（`48713178889`，HEAD `fa9539fd4ccf8dcdebe04369e540a4ba8bbe8a41`）Step 5、10、11、13、16、21–30 全 PASS；仅 Step 31 失败。原始门禁输出：I01–I12 全部 `STATUS_NOT_PASS`；recorded_refs 154 / current_refs 161；unique_heads 152；source comparison 128 对（79 matched / 49 unmatched），remaining_source_review 1328；历史头 142/142 保留；remote_sync、host_acceptance、independent_review 均 NOT_RUN；license_review BLOCKED for public distribution。Step 28 仅验证 TEST archive 从准确 merge checkout 构建，不等于发布或实机安装。
- 日本链 BugChain 的失败阶段为 PAGE_LOADED，错误码 UPLOAD_TARGET_HOST_MISMATCH，且无 Document 绑定/控件探测/文件交接。源码已定位到 resolveQueuedEntry → allowedRegionalEntry；地区 Google 首页 host 被要求与 region policy 的 ccTLD 完全相同。JP 配置为 `www.google.co.jp`，用户实际入口是 `www.google.com/?hl=ja&gl=JP`；这与美国通用入口可用的差异吻合。修复保持 Google 域名白名单和精确 hl/gl，只添加受控共享域名别名。
- 通用链不是上传失败：文件交接已接受、结果首批50张确认、总采集100张，但终态为 PARTIAL / RESULT_CONTEXT_CHANGED。Document 续接根因仍待进一步定位；不得放宽 Document/Tab/Task 身份围栏。
- 当前改动包括地区入口准入修复、结果上下文失败的只读阶段诊断及回归；不改变 I01–I12、R2-15/R2-16 状态，不合并、不发布、不打包。Windows Chrome 六地区实机验收仍 NOT_RUN。

---

## 2026-12-11｜最新 PR HEAD 与专项回归证据

- 当前 PR #102 HEAD：`adc293454031df8a1786b8210d7348c20af4021f`，Open / Draft / TEST-ONLY / 未合并。生产源码与回归测试 Blob 仍为下文记录的最终版本；Guard 最新 Blob `7fe23d5cd9cadcc91907d1547c31985409a19278`，修复提交 `14a6ff9d3e854697d010275922df9eca4edab059`。
- Run 719（`48705803847`）绑定当前 HEAD，状态 PENDING，等待前一 PR 工作流释放并执行。
- Run 716（`48705616408`）绑定前一 HEAD `781ef0839cc0b6328aad40ff77bacf08d5a2fb42`：Step 5 因 Guard supplemental test pin 仍旧而失败（已在后续提交修正）；Step 11 全量 CJS 零失败门禁失败，当前无可读日志，原因未证实；B05 Yandex entry Step 16 PASS，离线 Chromium Step 13–24 已完成且成功。该 Run 不代表最新 Guard 通过。
- 专项隔离 V8：引擎手势 18/18 PASS；图库联动 39/39 PASS。它们不是 Node 原生全量 CJS，也不替代 Run 719。
- Windows Chrome 实际原生文件窗口、真实 Yandex KZ 上传接受、结果页与完整用户宿主验收仍 NOT_RUN；不打包、不合并、不发布，I01–I12 与 R2-15/R2-16 状态不变。

---
## 2026-12-11｜Guard supplemental pin 根因与修复

- Run 716（`48705616408`）检查的是 PR HEAD `781ef0839cc0b6328aad40ff77bacf08d5a2fb42`。Step 5 的 Guard 自检仍失败；已从 `main_integration_guard.py` 自检契约定位到 supplemental `PINNED_FILES` 中 `tests/main-v4-gallery-14-action-joint.cjs` 仍锁定旧 Blob `4c5601b2...`，而 `AUTHORIZED` 的 after/test Blob 已更新为 `0da57afd...`，两者不一致会触发自检失败。
- 已将 supplemental pin 同步为 `0da57afd2e54daa5a2f999f78eb022686cf1ba80`。Guard 新 Blob `7fe23d5cd9cadcc91907d1547c31985409a19278`，修复提交 `14a6ff9d3e854697d010275922df9eca4edab059`。
- Run 716 绑定旧 HEAD，不能验证该修复。当前 PR #102 最新 HEAD 为 `14a6ff9d3e854697d010275922df9eca4edab059`；等待该 HEAD 的新 CI 回执。PR 仍 Open / Draft / TEST-ONLY，不合并、不发布。

---
## 2026-12-11｜PR #102 同步与最新回归待执行

- 生产/测试检查点：`bafdae4ce6690ab48da122358d5d9db7c845b575`；Guard 检查点：`e1e4db171440c04aeebb19287252d2ae0a1b973d`。PR #102 已先 fast-forward 到源码与报告提交链，仍 Open / Draft / TEST-ONLY / 未合并。
- Run `48705045397`（Run 712）绑定的是较早提交 `3e2b842118f1684ddd93984800d0f43741196aa9`，不是包含最终手势测试 harness 修正的最新源码检查点。该旧 Run 的 Step 5 源码 pin 校验失败，工作日志下载返回 BlobNotFound；不得把它当作最新代码回归结论。其余 CJS 步骤仍在执行/等待，未形成完整结论。
- 当前最终代码、测试与 Guard 已再次同步在隔离分支；下一次 PR 分支 fast-forward 将触发新 HEAD 的完整 CI。**最新 HEAD 回归待执行，不记 PASS。**
- Windows Chrome 原生文件窗口、真实 Yandex KZ 上传接受、结果页和用户宿主验收仍 NOT_RUN；I01–I12、R2-15/R2-16、正式准入状态不变。

---
## 2026-12-11｜引擎图标交互统一与 Yandex.kz 原生文件选择器适配

- **源码/测试检查点**：本批生产与回归代码提交 `ec695b594a05eb13d283bbdc4d48968a4583d892`；Guard 最终同步提交 `fc836abc0930b22f6542efec4a711866fd5ff631`。这是隔离整改分支检查点，待完整回归后再 fast-forward 到 PR #102；当前未合并、未发布、未打包。
- **UI-02 引擎图标交互**：统一为左键单击筛选、左键双击打开、右键重新搜索、Ctrl+右键采集当前页、Shift+左键续采。Shift+右键不再触发采集；Shift+Ctrl 组合不执行插件动作；Shift+右击保留浏览器原生菜单，只有普通右击和 Ctrl+右击在引擎图标范围内阻止原生菜单。真实 handler、图标 tooltip、图库帮助文案及状态提示同步调整。
- **HOST-R2-12 / Yandex KZ**：针对用户提供的 div.image-search.search3__camera、label[for="image-search"][data-testid="image-search.choose"] 与 input#image-search.image-search__picker 结构，补充相机 label 与唯一 file input 的关联读回，但 label 仅作为入口身份元数据，绝不作为自动化点击目标。人工点击 label 仍由浏览器打开 Windows 原生文件选择器；自动文件交接直接绑定唯一 input，不点击相机、不伪造网页内弹窗；缺少精确 input 时 fail-closed。文件 change 与 File 对象读回仍是交接证据；FILE_SET 只表示文件已设置，不代表网站已接受或搜索结果已完成。
- **新增回归**：扩展 tests/main-v4-gallery-14-action-joint.cjs 覆盖单击/双击/右击/Ctrl+右击/Shift+左击/Shift+右击/组合修饰键/过期任务；扩展 tests/main-v4-yandex-entry-ambiguity-dom.py 覆盖用户给出的 KZ DOM、原生文件选择器、选图 change 读回、input#image-search 直接交接及无精确 input 时不点击相机的 fail-closed。测试已写入长期回归入口，**本轮 CI 尚未执行，当前证据为 SOURCE_UPDATED / TEST_ADDED，不记 PASS**。
- **未关闭边界**：Windows Chrome 实际文件窗口、真实 Yandex KZ 网站上传接受、结果页出现及完整任务回执仍 NOT_RUN；I01–I12、R2-15/R2-16 与 PR 正式准入状态不因本次代码修改而改变。

---
## 2026-12-10｜R2-15 Pinterest Chromium 故障根因与修复待验证

- Run `48526351889`（PR HEAD `0c24252ea965dfd79809e10c3ab3711f62ed665b`）历史回放 Job PASS；Step 24 失败，故 Step 28 TEST 构建 SKIPPED、Step 31 准入 FAIL。日志唯一定位到 `tests/ad-chromium-page-extraction.py:171`：in.pinterest.com Lens fixture 预期 3 条 Pin 卡，实际 0 条；诊断显示 5 个 Pin 链接、9 个选择器节点、6 张图，说明不是路由/选择器缺失。
- 根因：Pinterest 卡片解析器用 `img.naturalWidth || img.width` 作为尺寸依据。真实 Chromium 扩展 CSS 将结果图片渲染尺寸压缩为 52×18；外部图片在离线测试被阻断时 `naturalWidth=0`，于是有效 Pin 因渲染尺寸误判为小装饰图而过滤。该判断依赖 CSS 后的布局尺寸，不是原图尺寸证据。
- 修复提交 `fb703117cebb872ebf4ca6183c96b3d737d1c59d`：解析优先使用解码后的 naturalWidth/naturalHeight，其次使用 DOM width/height 属性，再退回布局尺寸；回归 fixture 显式把三张有效 Pin 图片 CSS 压到 52×18，同时保留 40×40 小图负例，验证结果不能因扩展样式被误滤。同步更新 Guard 的 background.js 和测试 Blob pins。
- **状态：代码已提交，CI 尚未在该修复 HEAD 上执行/确认；R2-15 仍 OPEN。** 不将离线 Chromium fixture 结果预先记 PASS，不代表真实 Pinterest 网站或 Windows Chrome 宿主验收。
- Run 485263 中网页提取/采集的其余自动化路径（Step 24 前已完成的原图选择器、原生上传、图库、提取业务测试）不得替代 Pinterest Lens 本项失败；本次只修复明确根因，不改低图过滤阈值、不放宽 Pin 来源校验。

---


## 2026-12-10｜R2-15 / R2-16 专项补强

- **R2-16 网页提取**：Run `48524023803` 的 `tests/page-image-extraction.cjs` 13 项故障注入随 CJS 全量回归通过；Step 24 Native Chromium 实际标签页提取、storage 写入/读回、8 阶段诊断和图库标签页身份核对 PASS。已证明自动化代码路径，不代表 Windows 用户宿主或真实站点验收；R2-16 保持 HOST OPEN。
- **R2-15 Pinterest 结果归档**：当前专用 parser 识别 Pin 卡片并写入 `engineId/sourceEngine/sourcePage`，但此前没有覆盖六地区 Lens 结果卡片与关键词结果卡片的原生 Chromium 解析回归。新增离线真实 Chromium 测试，覆盖 in/www/uk/de/fr/jp 六地区、Pin 来源身份、原图候选、无效/小图过滤及首页推荐图禁止误采；另覆盖 Pinterest 关键词 `search/pins` 路由。Run 749（主 Job `149832675268`）Step 24 `tests/ad-chromium-page-extraction.py` 已实际执行并 PASS：in/www/uk/de/fr/jp 六地区 Lens 均保留有效 Pin 卡片及 engine/source provenance；Pinterest `search/pins` 关键词结果归属关键词引擎；首页推荐图不混入 Lens 结果；同一 Step 的原生 Chromium 提取事务写入/读回及精确图库 tab 身份也 PASS。以上仅为本地 fixture/离线 Chromium 自动化，不是 Pinterest 真实站点、Windows 原生文件窗口或用户宿主验收；R2-15 仍 OPEN。
- **Run 485240**：CJS 374/374、0 失败、0 缺失；Step 5–30 全部 PASS，历史回放 Job PASS，TEST-ONLY 构建 201 文件、SHA-256 `cbceb34838afbdae05ecb2a5f2915a8a745e569aad2e97467913a355fd724497`。Step 31 仍因 I01–I12 全部 STATUS_NOT_PASS 而 FAIL；构建标记 host_acceptance NOT_RUN、independent_review NOT_RUN、license_review BLOCKED for public distribution。不得把 CI PASS 或 TEST ZIP 作为正式准入/交付。
- **当前源审查覆盖**：128 条 source_comparisons，117 matched / 11 unmatched；REVIEWED_CURRENT 102、STALE 15、NEEDS_REVIEW 1,206，remaining_source_review 1,221。I01–I12 仍 7 PARTIAL / 5 OPEN；R2-15 待新测试 CI，R2-16 自动化代码验证 PASS、真实宿主 OPEN。

---


## 2026-12-10｜Run 485225 回执与 Gate 文本修正

- Run `48522581282` 的历史回放 Job SUCCESS；Step 5–10 已执行，Step 5 源码/历史 pin PASS，Step 10 CJS 执行结果 374 项中 373 PASS、1 FAIL；失败仅为 `tests/main-v4-runtime-cleanup-boundary.cjs` 检测 Gate 描述文本仍引用已退役的旧上传脚本路径。该路径不是运行依赖，而是本轮审查文字误带入；已从 Gate 说明中移除，并同步更新 Guard pin。Step 12–27 已执行项 PASS，Step 28 TEST 构建因 Step 11 门禁失败 SKIPPED，Step 31 准入 FAIL。不可把该轮称为完整回归通过。
- Run 485225 source overlay：`source_comparisons=128`、`matched=117`、`unmatched=11`；`REVIEWED_CURRENT=102`、`STALE=15`、`NEEDS_REVIEW=1,206`，`remaining_source_review=1,221`。53 对历史共享模块比较与 1 对 MIME 修复差分已在 source review 维度计入；原始 pending queue 不删除、不改写。

---


## 2026-12-10｜MIME 修复自身差分补记

- 53 对历史共享模块比较（manifest 16、gallery 25、gallery-quality 12）之外，另将本批 MIME 修复前 gallery.js Blob `fdfcded5964345861ce1e0016b94db5e78034efa` → 修复后 Blob `f15f3a3b7900358bf1a3bd0c1dcb329aac16446d` 单独加入 I03 source_comparisons。该新增记录绑定父 Commit `c7d1b77a778a87c16513ca2521cfd17309ae0ed6` 和当前依赖 Blob；不与 53 条历史差异混计。
- Run 485214 的 CJS 374/374、失败 0、缺失 0；Step 5 失败为 m148 测试文件被另一个授权项引用，交叉 test_blob pin 未同步。该依赖 pin 已在 c7d1b77a 中统一修正，后续 CI 待验证；Run 485214 的 TEST 构建因 Step 5 失败而 SKIPPED，Step 31 仍未准入。

---

## 2026-12-10｜MIME 字节签名修复与 53 对共享模块源审查

- **源码检查点**：PR #102 HEAD `c7d1b77a778a87c16513ca2521cfd17309ae0ed6`；MIME 修复在 `gallery.js` / `gallery-pixels-v3.js`，独立反例 `tests/main-v4-original-mime-signature.cjs`；原有生产函数测试 `tests/m148-photo-evidence-sync.cjs` 同步增加 PNG bytes + image/jpeg 拒绝断言。Run 485201 的 CJS 首轮失败为测试夹具未提供新 rasterMime API；更新夹具后 Run 485214 Step 10/11 均 PASS。Run 485214 Step 5 因 gallery-hd-background.js 对 m148 测试 Blob 的交叉 pin 未同步而失败；已在检查点提交 c7d1b77a 修正依赖 pin，需由后续 CI 确认。
- **MIME 缺陷状态**：生产函数现在先执行 rasterSize/尺寸边界，再用 rasterMime 对照 Content-Type；image/tif 规范化为 image/tiff；未知签名、签名/MIME 错配拒绝写入证据。独立签名测试覆盖 8 类格式及未知/截断；m148 生产函数回归包含 PNG/image/jpeg 故障注入。源码已提交，行为状态待最新 HEAD 完整 CI 复核。
- **53 对源比较闭合**：本次对照 16 manifest.json、25 gallery.js、12 gallery-quality.js；6 条旧记录重锚定，47 条新记录加入现有 Gate，合计 53 条，reviewed_commit=`c7d1b77a778a87c16513ca2521cfd17309ae0ed6`，依赖均绑定当前精确 Blob。仅标 SOURCE_DIFF_SELF_REVIEW；不把源级映射推断为行为或宿主 PASS。manifest 权限迁移已对照当前 runtime；znzmo 裸域名及 yandex.ge 的真实重定向仍需宿主证据。gallery 的 emoji 装饰图筛选与低分辨率阈值差异仍待真实图库样本验证。
- **状态边界**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 真实宿主验收 OPEN。27 项 RAW replay、历史 refs 和旧 Blob 不改写、不删除；不合并、不发布、不交付 TEST ZIP。
- **Skill 预检**：Software Development Audit Skill V1.11.8，main commit `7478b9d5168bf2984159e436d1831489ccc040ed`。START 已检查 ANTI-START-18/20/21/22/23/24/25；ANTI-START-24 已评估，当前无满足语义核销、依赖闭合、恢复验证及授权条件的安全删除对象，因此不删除历史 refs/Blob。FAILURE 复核按 Step 定位并区分测试夹具缺失 rasterMime 与 Guard 交叉 test_blob pin 不一致；不引用未定义的 ANTI-FAIL 编号。NEW_ANTI_PATTERN=NONE。

---

## 2026-12-10｜Run 485156 完整回执与下一批缺陷定位

- Run 48515632232：历史回放 Job SUCCESS；主 Job Step 5 exact source/pin、Step 6 source anchor、Step 11 CJS admission evidence PASS。CJS 373/373，failed=0、missing_test=0；retained_pass 160、recovered_same_test 2、changed_test_pass 65、new_test_pass 146。Python DOM 20/20；native history/transaction 22/22。
- 真实 Chromium 上传字节身份测试 5/5 PASS：input 事件后同元数据异字节替换拒绝且不发 change；change 事件后替换在最终复核时拒绝；原文件与同字节重包装通过；20 MiB 同字节重包装 265.3 ms。Step 15–30 已执行项 PASS，含 TEST-only 精确构建、下载/事务验证与截图身份核验。内部 TEST ZIP 未发布；真实 provider/Windows host acceptance 仍 NOT_RUN。
- Run 485156 source overlay：REVIEWED_CURRENT=53、STALE=16、NEEDS_REVIEW=1,253；recorded_pairs=80、matched_pairs=67、unmatched_pairs=13；remaining_source_review=1,269，raw queue=1,322。25 对 upload-runtime/upload-confirmation/visual-entry 历史 Blob 已入账；29 条依赖重锚定中 20 条进入当前，stale/unmatched 保留，不强行核销。
- **GALLERY-QUALITY-MIME-MISMATCH**：对当前 measureOriginalImage 做确定性函数级故障注入，PNG 字节配 image/jpeg Content-Type 会被接受并以 image/jpeg 写入证据。旧 sniffRasterFormat 按字节签名记录格式；当前 rasterSize 只回传尺寸，未将签名格式与响应 MIME 比对。此项尚未修复，下一批先补回归并 fail-closed。
- 下一批共享模块源审查已定位 manifest.json（16 对）、gallery.js（25 对）、gallery-quality.js（12 对）；gallery 的旧函数迁移已逐项映射，但 isSearchDecoration→isResultDecoration 的 emoji/logo/低分辨率候选筛选语义仍需真实图库样本验证。以上 53 对尚未写入 source_comparisons，不计入已核销数量。
- Step 31 正式准入仍 BLOCKED：I01–I12 均非 STATUS_PASS；台账维持 7 PARTIAL / 5 OPEN / 0 PASS。R2-15/R2-16 真实宿主验收仍 OPEN。27 项 RAW replay、历史 refs 与旧 Blob 不改写、不删除；PR 不合并、不发布、不交付 TEST ZIP。

## 2026-12-10｜Run 485134 根因核销、历史上传对照入账与测试身份修复

- **Run 48513486535**：历史回放 Job SUCCESS；主 Job Step 5/6/11/31 FAIL。Step 5 的真实日志为 guard AUTHORIZED/PINNED_FILES 对 runtime、测试及 workflow 的旧 Blob 未同步；Step 6 为 12 条 source_comparisons 已指向新 runtime Blob，但 reviewed_commit 仍为 b032a8d，导致该 commit tree 无法解析新依赖；Step 11 的 CJS 执行汇总为 failed=0、missing_test=0，但 tests/main-v4-visual-upload-recovery.cjs 被历史 27 项 current_tests 绑定到旧 Blob 361223，改写测试文件导致 current test blob drift。因此恢复该历史测试文件原 Blob，不改写历史证据；新回归拆到独立测试文件。
- **上传字节身份修复的独立证据**：Step 14 真实 Chromium 生产代码测试 5/5 PASS：正常交接、input 事件同元数据异字节替换拒绝、change 事件同元数据异字节替换拒绝、同字节新 File 包装允许、20 MiB 同字节包装允许。20 MiB 场景实测 231.2 ms；input 替换在 change 事件前拒绝，change 替换在最终复核时拒绝，均未重放上传。Step 15–27 已执行项 PASS；Step 28 TEST 包构建因前置门禁失败而 SKIPPED；Step 29 截图身份核验 PASS。Step 31 正式准入仍 BLOCKED，12 组均非 STATUS_PASS。
- **门禁根因修正**：12 条引用 upload-runtime 的比较记录将 reviewed_commit 更新为包含新 runtime Blob 的 61f2556e；更新 runtime、workflow、CJS/Chromium 测试的 AUTHORIZED/PINNED_FILES；将原 main-v4-visual-upload-recovery.cjs 恢复到历史 Blob 361223，新增 main-v4-upload-file-identity.cjs 承载四个源码级字节身份回归，避免改写历史 27 项 current_tests 的 test Blob 身份。gate pin 与 gate JSON 同一原子提交。
- **25 对历史上传模块源语义映射**：9 对 upload-runtime、8 对 upload-confirmation、8 对 visual-entry 的 legacy Blob 与当前目标 Blob 已逐个校验 SHA 并写入 source_comparisons；当前总数 80 条。旧 runtime 的临时 pending/result baseline 存储由 background 任务与 UploadResultSession 承担，但不宣称旧 chrome.storage 临时键兼容；该差异仍属行为层待验证。所有 25 条均标记 SOURCE_DIFF_SELF_REVIEW / behavior_acceptance=NOT_INFERRED / host_acceptance=NOT_RUN。12 条依赖锚点与 25 条新记录的 reviewed_commit 均指向已含对应源 Blob 的 61f2556e。
- **下一轮门禁验证**：需确认 Step 5 guard 自检、Step 6 source anchor、Step 11 历史测试 Blob 身份全部通过，并重新读取 overlay 计数；不得预先宣称 80 条比较全部 current 或历史队列已清零。
- **正式边界**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 真实宿主验收仍 OPEN。27 项原始 RAW replay、历史 refs 与旧 Blob 不改写、不删除；不合并、不发布、不交付内部 TEST ZIP。

## 2026-12-10｜Run 485124 回执、上传字节身份修复与真实 Chromium 注入

- **CI 回执**：Run 48512449536 在父 HEAD `b032a8d253aaa4694457cfb43abb6064ff53325a` 完成。Step 5–29 全部 SUCCESS（源码 pin、历史引用枚举、CJS differential/zero missing、Python DOM、Yandex TR 合成回执、八阶段 Chromium、四面板、图库身份、网页提取、书签/历史/下载、精确 checkout TEST 构建及七界面截图身份）；历史回放 Job SUCCESS。Step 30 正式准入仍 FAIL，I01–I12 未达 STATUS_PASS。该轮完整 artifact 的 source overlay 细项尚未重新读取，不沿用旧计数冒充新结果。
- **上传字节身份修复**：当前 upload-runtime 曾只比较文件名/size/MIME，确定性反例证明同步 input 事件替换成同元数据不同字节文件仍会返回成功。现将 apply 改为异步字节逐项比较（相同 File 对象走不可变对象快速路径；不同对象比较 arrayBuffer 内容并缓存原始字节），在 input 与 change 事件后各复核一次；任何身份不一致 fail-closed，不重放 HANDOFF_ATTEMPTED。5 个调用点均 await apply。新 Blob `7aa883f378159d6f2b9e8f7f86157abe07809891`。
- **测试补强**：CJS 增加 input 事件替换、change 事件替换、同字节重新包装三类回归；新增真实 Chromium 脚本，以生产 upload-runtime/upload-confirmation 执行上述五种场景，并对 20 MiB 同字节重新包装测量耗时（15 秒上限）。新测试与代码尚待本次提交后的 CI 实际回执，不能提前宣称通过。
- **依赖快照**：本次 runtime Blob 更新使 12 条既有 source_comparisons 的 upload-runtime 依赖快照同步重锚定；gate JSON 与 guard pin 同一原子提交。其余 29 条目标/依赖闭合记录仍保持 SOURCE_DIFF_SELF_REVIEW / NOT_INFERRED / NOT_RUN。
- **历史上传模块语义审查**：25 对 pending path/blob（runtime 9、confirmation 8、visual-entry 8）旧 Blob 与当前目标 Blob 均逐项通过 Git blob SHA 校验。runtime 的 Pinterest helper 已迁入 visual-entry；旧短版 runtime 的临时 pending/result baseline 存储由 background 任务及 UploadResultSession 承担，仍需专项验证该旧临时事务迁移，不声称持久化键兼容。confirmation 现行补齐 noHandoffEvidence/preHandoffRetry/runPreHandoffRetry；visual-entry 集中安全输入/拖拽及 Pinterest/KZ/3D66 入口。25 条 gate 语义记录待本次字节身份修复 CI 通过后再原子写入，不提前升级。
- **正式边界**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 真实宿主验收仍 OPEN。27 项原始历史回放、历史 refs 与旧 Blob 不改写、不删除；不合并、不发布、不交付内部 TEST ZIP。

## 2026-12-10｜Run 485097 后依赖重锚定与上传完整性反例

- **源码身份与CI**：本次基于 PR #102 当前 Draft HEAD `c32f3767bbdf9ce21e3379f2cb21a25fb9ea766c`；最近完整 CI 为 Run 48509735598。Step 5–29 PASS；CJS 372/372、Python DOM 20/20、原生历史事务 22/22；历史回放 Job SUCCESS；Step 30 正式准入仍 FAIL。I01–I12 不改状态。
- **依赖快照重锚定**：对 gate 中 29 条既有 source_comparisons 完成逐项目标 Blob 与依赖 Blob 核对并刷新依赖快照：I06 26 条、I05 recovery-guard 1 条、I03 当前 selected-image-preparer target 2 条。legacy Blob、target Blob、decision、basis 均保留；selected-image-preparer 的两个旧 target（`5279f798...`）继续保留 stale，不借新证据覆盖旧目标。所有记录仍为 SOURCE_DIFF_SELF_REVIEW / behavior_acceptance=NOT_INFERRED / host_acceptance=NOT_RUN；这不是功能准入或 PASS。
- **新增上传完整性反例（源码级）**：从当前 `adapters/upload-runtime.js` 原样隔离 `apply` 函数执行确定性故障注入：页面在同步 `input` 事件中将文件替换为同名、同 size、同 MIME、不同字节内容的 File。当前函数仍返回 true，阶段到达 INPUT_READY / HANDOFF_ATTEMPTED；期望字节 `AAAA`，实际 input 字节 `BBBB`，元数据检查通过但对象/内容不同。说明当前 sameFile 元数据比较不能证明交接文件内容身份。**尚未修复，也未完成真实 Chromium/真实站点验证**；下一批应增加真实浏览器故障注入、内容指纹校验及大文件性能回归，再决定修复实现。
- **历史与准入边界**：27 项原始 RAW replay、历史 refs、旧 Blob 均未改写或删除；25 项待补历史上传模块语义闭合仍未标记完成。R2-15/R2-16 真实宿主验收保持 OPEN；不合并、不发布、不交付内部 TEST ZIP。

## 2026-12-10｜Run 48507965284 完整 CI 回执与上传/结果依赖审查

- **PR/源码身份**：PR #102 仍 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207`，本次 CI 测试的 PR HEAD `9766987dd9c52b91479e1901ee8d1d13f9277e5c`，实际 merge checkout `64c19ee126e6f86484d6c0887d464d63aa760b11`。
- **源码门禁**：Step 5 精确源码及历史归档 pin PASS；分支/历史引用审计与 full-tip source evidence 保留 PASS。
- **完整回归**：CJS 372/372、失败 0、缺失 0；new_failure_same_test=0、prior_failure_still_open=0、changed_test_failure=0、new_test_failure=0、missing_test=0。Python DOM 20/20；Yandex TR 合成回执验证 PASS；Step 15–29 的学习/正式执行 Chromium、四面板流程、录制图库身份、离线 popup/worker/gallery、网页提取事务、书签/历史持久化、历史事务、下载验证、精确 checkout TEST 构建及七界面截图身份检查均 PASS。Step 30 正式功能准入 FAIL，原因仍为 I01–I12 未达 STATUS_PASS。
- **历史原始回放**：27 项仍为 RAW_PASS=1、RAW_NONZERO=26；本轮只重新执行原始回放并保存新日志，没有改写任何原始结果、历史 refs 或旧 Blob。
- **源码比较 overlay（本次 CI 的依赖重锚定前快照）**：source_comparisons=55，matched=42、unmatched=13；REVIEWED_CURRENT=8、STALE=36、NEEDS_REVIEW=1,278，remaining_source_review=1,314；pending_path_queue=1,322。队列不删减。
- **共享模块归并**：当前队列中 background.js 32 对、上传适配器合计 23 对、manifest.json 16 对、gallery.js 25 对、gallery-quality.js 12 对、visual-entry.js 8 对、engines.js 7 对、search-result-readiness.js 4 对、provider-readiness.js 3 对、read-recovery.js 2 对、result adapters 2 对。按调用链合并审查，不拆成单文件零散验收。
- **依赖闭合审查发现**：现有 29 条比较记录需要重锚定：I06 的 provider-readiness、result-confirmation、keyword-result-route-guard、search-result-readiness、upload-result-session、upload-rules、result-rules 共 26 条；I05 recovery-guard 1 条；I03 当前 target 的 selected-image-preparer 2 条。原 legacy/target 身份保持不变；旧 selected-image-preparer target 仍保留为 stale，不将已被后续修复替代的证据强行刷新。当前目标及依赖 Blob 已对照 PR HEAD 与本次 CI merge checkout 核实，但尚未写入 gate JSON，因此仍按原 overlay 计数，不提前升级。
- **调用链复核**：上传入口由 upload-rules → visual-entry / upload-runtime，background 保持任务、入口 host、locked entry 与文件交接约束；engines.js 当前增加 revision/upgradeExpected 的学习规则身份围栏，visual-entry 对不安全 input fail-closed。结果路由由 result-rules → search-result-readiness → upload-result-session → result-confirmation；恢复链由 read-recovery 与 background 的 bindSearchPage 精确 documentId 绑定、二次读取及 publish fence 共同约束。源码和离线回归证据不代表真实站点或 Windows 宿主验收。
- **正式状态与交付边界**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 真实宿主验收保持 OPEN。CI 内部 TEST-only 构建仅用于精确 merge checkout 构建身份验证，未向用户交付；PR 不合并、不发布、不清理历史 refs。
- **基线同步提示**：本文件为本轮最新动态报告；CURRENT-BASELINE 尚停留在 Run 485052 快照，后续与 gate JSON / pin 一并同步，不把旧基线误当作 Run 485079 的结果。

## 2026-12-10｜共享核心源审查首轮正式回执（Run 48501097884）

- **CI 正式结果**：历史回放 Job SUCCESS；Step 5–29 PASS；CJS 372/372、零失败/零缺失；Yandex TR 15/15；Python DOM 20/20；Step 30 正式功能准入 FAIL。失败不属于 CJS 回归失败，I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS。
- **source_review_summary**：REVIEWED_CURRENT=7、STALE=30、NEEDS_REVIEW=1,281，剩余 1,311；source_comparisons=48、matched=37、unmatched=11。background.js / gallery.js / gallery-quality.js 首轮三条源比较已由 overlay 确认；仅 SOURCE_DIFF_SELF_REVIEW / REVIEWED_CURRENT，behavior_acceptance=NOT_INFERRED、host_acceptance=NOT_RUN。
- **历史回放**：27 项原始记录 RAW_PASS=1、RAW_NONZERO=26，未改写。历史回放工件 ID 16380812721，ZIP SHA-256 86a1bda4bbefe15f305093339fe780d7f6f638118c03534f7e251fa5871209ab；report.json SHA-256 22f5499a20b3411b158f5f65b39d0161ab936a7ea55055da03c97c74266b6dfa。
- **源码/主证据工件**：源码证据工件 ID 16379583426，ZIP SHA-256 a642b43c31254eb1d627666b2ad7338bbc71f6e5ee4e584fc558210489699c9f；主证据工件 ID 16380363411，ZIP SHA-256 be54b84857cd2096d7706aa6d580aad44b2bd79a78b7aa08b4e0a46ce9aaa64c。Run 485010 的 TEST zip 为修复前产物，8,943,388 bytes，SHA-256 7172762b2e3ccaa22b6f2d2d99c17c98a9c6d4db1e0b65a3bcd3d9f1a0cbd8c1；不得作为 BUG-004 修复包交付。
- **下一轮共享依赖批次**：已追加 background.js 旧 Blob 067342bb、gallery.js 旧 Blob 9d31400a、gallery-quality.js 旧 Blob 05fa44c 三条比较，合计 source_comparisons=51；全部锚定代码提交 011a43583c61760e351726b0088294d56d006046，等待下一轮 overlay，不提前计入 7 条正式回执。原始 1,318 path/blob pairs 保持完整。
- **优先队列**：background.js 32 对、gallery.js 25 对、gallery-quality.js 12 对；继续按共享依赖、调用链、身份和事务边界归并，不按历史分支拆成重复开发任务。

## 2026-12-10｜BUG-004 原图字节核验格式兼容退化（I03）

- **缺陷证据**：历史 gallery-quality.js Blob 05fa44c 与 gallery.js Blob 9d31400 在三个历史提交中共存。旧 readOriginalImageBytes/sniffRasterFormat 可识别 BMP/AVIF；迁移后的 measureOriginalImage MIME 白名单仍接受这些类型，但当时 JingSouPixelsV3.rasterSize 仅解析 PNG/GIF/WebP/JPEG，导致 BMP/AVIF 在 createImageBitmap 前抛出 UNSUPPORTED_OR_OVERSIZE_RASTER。
- **复现**：对旧 reader 与当前 measureOriginalImage 注入相同 BMP/AVIF 字节头、fetch 和解码夹具；旧 reader 返回尺寸，修复前当前 reader 在 rasterSize 阶段拒绝。该问题不是推测性 UI 问题，而是确定的格式解析路径缺口。
- **修复候选**：代码提交 011a43583c61760e351726b0088294d56d006046 已增加 BMP DIB、AVIF/AVIS primary item 的 ipma→ispe、classic TIFF IFD 解析；BMP/AVIF/TIFF 仍受字节上限、尺寸限制及浏览器解码尺寸一致性约束；截断、损坏、超限、无主图关联和 BigTIFF fail-closed。
- **本地验证**：v3-alpha7-9 60/60；main-v4-legacy-91379777 原图字节核验 17/17；16/16 个相关 CJS 测试文件通过。Run 485052 已包含该修复：完整 CJS differential regression、原始 17 项 Python DOM、历史回放 Job 及 Step 5–9 均通过；BUG-004 的 CI 回归门禁已通过，真实图片站点/宿主验收仍 NOT_RUN。
- **状态**：FIXED_IN_SOURCE_CI_PASS_HOST_NOT_RUN；I03 仍 PARTIAL。未执行真实 Windows、真实图片站点或真实宿主验收，不将 CI 夹具结果提升为 HOST PASS。


## 2026-12-10｜Run 48499398062 完整 CI 与四条源比较 overlay 回执

- **精确源码身份**：PR #102 分支 fix/v4-host-feedback-20261207，PR HEAD 5aa3047002c47ded4ddf412dc4d997960adafc82；CI 测试 merge checkout 3e778261505af2c603c3f0ee31dfeb2d924abc10 / Tree bdcb4842e5bf222ab346ae6a29cdfce1e843cacb。
- **CI 结果**：历史回放 Job SUCCESS；Step 5–9 PASS；CJS Step 10 为 372/372（基线 192/227），Step 11 零失败/零缺失 PASS；Step 12 Yandex TR 合成验证 15/15；Step 14 Python DOM 20/20；Step 15–28 全部 PASS；Step 29 TEST 报告与构建保留 PASS、未发布；Step 30 正式准入 FAIL。主 Job 失败原因属于最终准入门禁，不是 CJS/DOM 回归失败。
- **27 项原始历史回放**：RAW_PASS=1、RAW_NONZERO=26，逐项原始结果不修改。回放工件 ID 16380746000，ZIP SHA-256 a709586f78d2704e21c69b394dc89d70bdbcc75bb59a4def4b6dddbabcbf2dc9；report.json SHA-256 8497515396e4fc13f87a2d752525646ff9ef2dded1376531d285455734685f00。
- **source_review_summary 正式确认**：REVIEWED_CURRENT=4 / STALE=30 / NEEDS_REVIEW=1,284，remaining_source_review=1,314；45 条已记录比较、34 条匹配、11 条未匹配。四条 REVIEWED_CURRENT 为 I03 selected-image-preparer.js（历史 Blob 38f349c9、fb28c454 → 当前 2aace2c1）及 I06 adapters/read-recovery.js（历史 Blob 77801128、9da6dbdd → 当前 17beac1d）。这是源级自审证据，不是行为语义、宿主或功能准入 PASS。
- **共享依赖待审计量**：当前队列 background.js 32 对、gallery.js 25 对、gallery-quality.js 12 对、engines.js 7 对，均 NEEDS_REVIEW；这些是 path/blob pairs，不是功能缺陷数。1,318 原始队列保留，四条只从待审状态转为 REVIEWED_CURRENT，不删除历史差异。
- **TEST-only 构建**：201 runtime files，8,943,385 bytes，来源 merge checkout 3e778261505af2c603c3f0ee31dfeb2d924abc10 / Tree bdcb4842e5bf222ab346ae6a29cdfce1e843cacb；ZIP CRC 与逐项读取 PASS；SHA-256 b2a994f54f6bfe1a6fc66396b6a5128a3e15c28b3d007cd5903fa4d8fe3793ac，NOT_PUBLISHED。工件 ID 16380226515，ZIP SHA-256 293b600cb96e6922765131c98e61096817bb262cdab24fd7f8295238570e0e60。
- **准入状态不变**：I01/I02/I03/I05/I08/I09/I11 = PARTIAL；I04/I06/I07/I10/I12 = OPEN，即 7 PARTIAL / 5 OPEN / 0 PASS。真实 Windows/站点验收 NOT_RUN；R2-15/R2-16 保持 OPEN；七界面 visual acceptance NOT_RUN；independent review NOT_RUN；public distribution license BLOCKED；cleanup/删除 BLOCKED。未合并、未发布、未删除历史 refs。

## 2026-12-10｜Run 48498485400 最新完整CI回执与源比较集中复核

- **源码身份**：PR #102 Draft/OPEN，HEAD a51baa99d2faadd7b4d2d94721a910a926f3e1b1；Run 48498485400测试merge checkout 8d373f12505a1b994caf9cb35e7cf65c52b57423 / tree 5f34174534c8efee81e6015427047cb15fe4c393。
- **完整CI**：历史回放Job SUCCESS；Step5 pins PASS；Step6–9审计/历史Alpha4/IMU fixture PASS；CJS 372/372（基线192/227）；Yandex TR合成15/15；Python DOM 20/20；Step15–28所有离线DOM、学习、导航、录制、原生Chromium提取/历史/下载集成均PASS；Step29保留TEST报告/构建但不发布；Step30正式准入FAIL。
- **R2-16**：Step23原生Chromium网页提取事务再次PASS：源tab→扩展service worker/scripting DOM→chrome.storage写入/读回→精确gallery tab；八阶段诊断PASS且不含源URL/标题/图片字节。仅本地fixture，非Windows文件选择器或真实站点/用户主机验收，HOST-R2-16仍OPEN。R2-15真实Pinterest用户主机验收仍缺，HOST-R2-15仍OPEN。
- **原始历史回放**：RAW_PASS=1、RAW_NONZERO=26，未改写；artifact ID 16378971365，ZIP SHA-256 ff29066184dcea24a2912405793cbe9570f2b91d7b2c3cffe440f23e8dc3b498。历史源码工件ID 16379111323，ZIP SHA-256 2384befab978ea17abd8d5fce0e4c6fbeff6ea3c20fe04a57318a6204d5aff89。
- **TEST构建**：201 runtime files，8,943,388 bytes，来源8d373f12505a1b994caf9cb35e7cf65c52b57423，SHA-256 d2a61372d6f8f8f54957dfe5c75bf9e71ba672b21650d9c8b4807ab4102cd7e9，ZIP CRC/读回PASS，NOT_PUBLISHED。证据工件ID 16379551326，ZIP SHA-256 1be6b132e3de77fe3507bf0f890e1cbc5d65d76837051a97861da1639eec9b81。
- **准入**：I01–I12全部STATUS_NOT_PASS，7 PARTIAL / 5 OPEN / 0 PASS；host acceptance NOT_RUN，visual acceptance NOT_RUN，independent review NOT_RUN，license review BLOCKED_PUBLIC_DISTRIBUTION；源审查Run快照0 REVIEWED_CURRENT / 34 STALE / 1,284 NEEDS_REVIEW，cleanup BLOCKED。
- **源比较集中复核**：45条旧记录覆盖17个唯一目标模块、7个I组、4个历史review anchor；因共享依赖Blob变更而全部失效，主要涉及background.js(36条)、engines.js(15)、gallery.js(12)、gallery-quality.js(9)。本次基于精确当前树，重新锚定4条记录：I03 selected-image-preparer.js 两个历史Blob→当前Blob 2aace2c1，复核共享preflightDimensions、popup文件选择入口及当前提取事务依赖；I06 adapters/read-recovery.js 两个历史Blob→当前Blob 17beac1d，复核documentId绑定、tab完成状态和采集后上下文回读。依赖均指向当前PR树，source overlay尚待下一轮CI验证；仅SOURCE_DIFF_SELF_REVIEW，不代表行为、语义或宿主PASS。其余源比较不自动继承，原始队列不减少，I01–I12状态不变。
- **处置**：不合并PR、不发布、不把TEST ZIP当正式交付、不删除任何历史refs。

## 2026-12-10｜Run 48491579889 最新完整CI回执（PR HEAD eddbd97c）

- **源码身份**：PR #102 Draft/OPEN，分支 fix/v4-host-feedback-20261207，HEAD eddbd97c7827a8733eab6472025e66e2cb4c6547；base main c96974d8703c285e40ed97ff960b95d31dddfc03。Run 48491579889 实际测试 merge checkout 1f82ebebe79b3bfcf01b3d0ab4498a60aaf5af3d / tree 8faca468abb179fe35d86e93981a6c4a19865698。
- **CI结果**：历史回放 Job SUCCESS；Step 5 source/archive pins PASS；Step 10/11 CJS差异与零失败/零缺失门禁 PASS（BASELINE 192/227、CURRENT 372/372）；Step 12 Yandex TR 合成身份验证15/15；Step 14–28 DOM、学习/试运行、四面板导航、录制、离线 Chromium、网页提取事务、书签/历史原生持久化、下载验证、TEST构建和截图身份检查均PASS。Step 29保留TEST报告/构建但不发布；Step 30正式功能准入FAIL。
- **R2-16新增真实Chromium自动化证据**：Run 484915 Step 23 输出：真实Chromium扩展 service worker 从实际源tab调用 scripting DOM采集，经 chrome.storage 写入及读回，再打开并核验精确 gallery tab；八个阶段诊断按序PASS，诊断记录不含源URL、标题或图片字节；仅本地fixture请求，无外部provider流量。测试文件 tests/ad-chromium-page-extraction.py Blob 705628c945b750020a77437459be97aa741f5f13；事务Node专项 tests/page-image-extraction.cjs Blob d2c216ae652e690eab0bd238a1209dd37e696f60；运行时 background.js Blob a2cee120d8cb3772c10f97a594e90b572101f227。该证据不证明真实Pinterest/真实网站、Windows系统文件选择器或用户主机最终图库渲染。HOST-R2-16仍OPEN。
- **历史原始回放**：RAW_PASS=1、RAW_NONZERO=26，保持原始状态不变；工件ID 16373589374，上传ZIP SHA-256 ec1ecb5d8db018a1e6f5e28db0b9f2c300e68776fcaf319d42bd26afb51900f1。Job成功不等于27项原始脚本全部通过，也不自动改变逐项语义状态。
- **I01–I12正式准入**：Step 30逐项报告 I01–I12 全部 STATUS_NOT_PASS。现行门禁仍为 I01/I02/I03/I05/I08/I09/I11 PARTIAL，I04/I06/I07/I10/I12 OPEN，合计7 PARTIAL / 5 OPEN / 0 PASS；不因离线自动化测试、历史语义映射或TEST包构建提升状态。
- **构建及视觉证据**：TEST-only JingSou-consolidated-local-test.zip 来源 merge checkout 1f82ebebe79b3bfcf01b3d0ab4498a60aaf5af3d，201 runtime files，8,943,386 bytes，SHA-256 9515e60b3664b8688c921963b076cf15585bdc872c809f1382d66195269347ec，CRC/逐文件读回PASS、NOT_PUBLISHED。主证据工件ID 16375597030，上传ZIP SHA-256 245c4a176ec513206477ed4fd183db6057fe317396501aceb9bdb9402766eb73。七界面只完成离线fixture桌面/窄屏截图身份检查，visualAcceptance仍NOT_RUN。
- **仍然阻断**：HOST-R2-15 Pinterest真实站点/Windows验收OPEN；HOST-R2-16 Windows文件选择器、真实站点权限/提取及最终宿主验收OPEN；host acceptance NOT_RUN；independent review NOT_RUN；public distribution license review BLOCKED；源审查1,318 path/blob pairs（0 REVIEWED_CURRENT / 34 STALE / 1,284 NEEDS_REVIEW）；cleanup/删除BLOCKED。
- **处置**：不修改任何I01–I12状态、27项RAW结果或历史语义裁决；不合并PR、不发布、不交付TEST ZIP为正式插件、不删除历史refs。

## 2026-12-10｜R2-16 事务整改、27项历史语义裁决与最新 CI（Run 48483910749）

- **PR 与精确测试身份**：PR [#102](https://github.com/hc1239154642-tech/-/pull/102) 仍为 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207`，最新 PR HEAD `b0a9b560edd325dcd0253b802632a9da9bdd363e`。Run [48483910749](https://github.com/hc1239154642-tech/-/actions/runs/48483910749) 的测试 merge checkout 为 `d97475a14f8f229fc3028cb065fbe659b29568bc` / Tree `1cc1a30e30bd01709ea3b94d0b306f5641bc1909`。
- **最新完整回归**：源码/历史归档 pin Step 5 PASS；完整 CJS 差异 Step 10 PASS，Step 11 无缺失/失败门禁 PASS：基线 192/227，本轮 372/372，失败0、缺失0；Python DOM Step 14 为 20/20；Yandex TR 97卡身份合成验证 15/15（合成夹具，不是真实97卡现场）；原生 Chromium 历史持久化 22/22。Step 15–28（图库、Resource Hub、学习/录制、四面板、书签历史、IndexedDB、TEST 构建和截图身份）均通过。
- **历史27项原始回放**：历史回放 Job SUCCESS，但原始分类仍为 1 RAW_PASS / 26 RAW_NONZERO。原始回放 artifact ID `16371339126`，ZIP SHA256 `78f2fc3f0a02387d5eae5c6c3ab3a5312e0c272eec25215e3b2b68477b88a661`；该 SHA 是上传 ZIP 摘要，不是逐项报告 SHA。原始回放状态不因语义核销改写。
- **历史语义裁决**：27个精确历史 Blob 已逐项裁决为 18 `SEMANTIC_VERIFIED_OFFLINE`、9 `PARTIAL_EQUIVALENCE`、0未裁决。各行保留历史 Blob、原始日志 SHA、当前测试 Blob 及部分等价未映射断言；同名不同 Blob 不继承结论。语义离线核销不等于真实宿主验收。
- **R2-16 网页提取事务**：运行时代码提交 `33e3a47262cbae318804dcea2095cc1853cb0fea`；`background.js` Blob `a2cee120d8cb3772c10f97a594e90b572101f227`；专项测试 Blob `d2c216ae652e690eab0bd238a1209dd37e696f60`。复用图库共享存储锁，写入前快照、写入后规范化完整读回、失败回滚并再次确认；图库 tab 创建后核验 tabId 和精确扩展 `gallery.html` URL。13类专项故障/边界场景在 Run 484810 有独立通过证据；同一测试 Blob 已纳入 Run 484839 的完整 CJS 372/372。真实 Windows 文件选择器、真实站点权限/提取和最终宿主渲染仍 NOT_RUN，R2-16 保持 OPEN。
- **R2-15 Pinterest**：搜索 Chrome tab group、图库 taskId/engineId 归档、gallery 独立 tab 继续分别核验。真实 Pinterest DE Lens 上传、验证码/登录挑战处理、结果回执、刷新后归档和首次/重试 groupRef 仍缺用户主机收据，R2-15 保持 OPEN。
- **最终准入**：Step 29 仍 BLOCKED。I01/I02/I03/I05/I08/I09/I11 为 PARTIAL；I04/I06/I07/I10/I12 为 OPEN，即 7 PARTIAL / 5 OPEN / 0 PASS。没有更改任何 I01–I12 状态，也没有将历史语义核销提升为功能准入 PASS。
- **TEST-only 构建**：`JingSou-consolidated-local-test.zip`，来源精确 merge commit `d97475a14f8f229fc3028cb065fbe659b29568bc` / Tree `1cc1a30e30bd01709ea3b94d0b306f5641bc1909`，201个运行文件，8,943,387 bytes，SHA256 `50beb1ca56c24f64b569b3791a77de199c709fdd84da3ce434c898ee03dc545e`，ZIP CRC/精确读回 PASS，`NOT_PUBLISHED`。这是CI TEST archive，不是已通过宿主验收的安装包。
- **仍未关闭的独立门禁**：真实 Windows/站点 host acceptance NOT_RUN；七界面14张截图已采集但 visual acceptance NOT_RUN；independent review NOT_RUN；public distribution license review BLOCKED。源码比较/清理队列仍 1,318 path/blob pairs（0 REVIEWED_CURRENT、34 STALE、1,284 NEEDS_REVIEW），cleanup/删除授权 BLOCKED，保留历史 refs。
- **最终处置**：本批不发布、不合并PR、不删除历史分支与证据；不把 TEST archive 当正式交付包。

---


## 2026-12-09｜语义覆盖核对与最新精确 CI（最新状态）

- **实时Git/CI核验（2026-12-09）**：PR #102 Draft/OPEN，分支 `fix/v4-host-feedback-20261207`；运行时代码基线 `ee176b1c7fe1b1a4bbc6a76c1127fe0700dc0aaf` / Tree `2826639c2170a761cdc9a13766a7ae9d87589850`；main `c96974d8703c285e40ed97ff960b95d31dddfc03`。最新完整运行时代码 CI [Run 48290568557](https://github.com/hc1239154642-tech/-/actions/runs/48290568557)：历史回放 Job、CJS Step10/11、Python DOM Step14、Step15–25、TEST 构建 Step26、离线截图身份 Step27 均通过；I01–I12 正式准入 Step29 失败。文档提交会推进 PR HEAD，不代表运行源码变化；每次会话须实时读取 PR HEAD。

- **I01–I12 / 27项同批增量｜基线 `81bb33d5`**：Run [48235147401](https://github.com/hc1239154642-tech/-/actions/runs/48235147401) CJS369/369、Python DOM20/20、原生IndexedDB22/22；新增真实Chromium MV3书签历史存储测试通过，实际 hub 消息→background→chrome.storage.local，搜索/采集回执独立，禁用历史不写入，关闭并重开同一profile后回执仍在。该Run唯一源码准入失败是功能继承Gate精确Blob pin未同步，现已同步更新；Step29仍按I01–I12 STATUS_NOT_PASS正确BLOCKED。I05历史终结器59e304ed/f49dd869、I02身份封套862074ae/d454be4f、I09上传证据1d889855/30163a02六项历史断言现升级为SEMANTIC_VERIFIED_OFFLINE；累计9/27已核实，1项PARTIAL_EQUIVALENCE，1项TARGETED_EQUIVALENCE_PASS_CI_PENDING，16项尚未逐项审查，剩余18项开放/待CI。I06精确历史断言ca72f01复现真实Google Lens/HK连续空动态样本过早终止问题；现已修复为最多两次、仅已确认动态推进/已有结果前缀/仍有页数预算时容忍，Bing不放宽，首屏空结果和第三次空样本仍终止；63断言及8个关联回归本地通过，CI待验。原始27项RAW_PASS/RAW_NONZERO不修改，I01–I12仍7 PARTIAL/5 OPEN；真实Windows/站点、七界面视觉和独立审查仍NOT_RUN。Skill V1.11.5；ANTI-START-21/23/24，ANTI-FAIL-06/13/18，ANTI-DELIVERY-09/13/15；NEW_ANTI_PATTERN=NONE。未打包、未合并、未删除历史refs。

- **同批回归增量｜Run 48233961124 / HEAD `7b418797`**：原始回放 Job PASS；CJS 368/369 唯一失败为语义审查依赖表仍 pin 旧 workflow Blob `05ddd730`，实际新 workflow `3cbf4c86`，已更新唯一过期依赖，不改审查结论。新增真实 Chromium bookmark storage 测试的第一阶段已通过：真实 hub sender、background handler、`chrome.storage.local` start/search/collection 三种回执、禁用历史不写入；第二阶段 `chrome.runtime.reload()` 未触发 Playwright serviceworker 事件（30秒超时），改为关闭并重开同一持久 Chromium profile 验证真实持久性，不改变产品代码。新测试脚本更新为关闭/重开浏览器配置目录。原生 IndexedDB 22/22、其余已运行浏览器检查通过；本轮新测试CI待复测，I05不得提前核销。Run 482339 最终准入仍 BLOCKED。

- **准入测试契约修复｜基线 `059747f94ec99bd35330497bd1f858611d21ab7c`**：Run [48226860856](https://github.com/hc1239154642-tech/-/actions/runs/48226860856) CJS 368/369，唯一失败 `tests/main-v4-admission-evidence.cjs:157`，实际 `NOT_INFERRED_FROM_RAW_REPLAY` 与测试硬编码旧值 `NOT_INFERRED` 不一致；27条逐行原始记录仍保持 `NOT_INFERRED`。仅修正聚合状态精确断言并更新 `tools/main_integration_guard.py` 的测试Blob pin；不修改任何历史状态、语义核销数或I01–I12准入状态。新HEAD完整CI待验，正式准入仍独立BLOCKED。

- **精确候选（实时核验）**：PR #102，分支 `fix/v4-host-feedback-20261207`，运行时代码基线 `ee176b1c7fe1b1a4bbc6a76c1127fe0700dc0aaf` / Tree `2826639c2170a761cdc9a13766a7ae9d87589850`，base main `c96974d8703c285e40ed97ff960b95d31dddfc03`；最新完整代码 CI [Run 48290568557](https://github.com/hc1239154642-tech/-/actions/runs/48290568557) 的开发回归与 TEST 构建步骤通过，I01–I12 最终准入仍失败。
- **已有功能继承成果已核实**：
  - M148–M151：23/23 FUNCTION_INHERITANCE PASS；23个精确历史Blob、4条历史分支、19个历史测试文件；3项旧脚本原样回放PASS、20项RAW_NONZERO；25个当前映射CJS测试已纳入Run 48208937705；23条历史记录现已逐行补齐原始失败分类、等价行为和当前测试Blob映射。
  - M03–M08：8/8 FUNCTION_INHERITANCE PASS；已补齐8个历史测试脚本的精确路径、Blob和第5条历史分支HEAD；原样回放4个套件PASS、4个RAW_NONZERO；9个当前回归文件的准确计数为 **252项PASS**（此前230，已纠正）。
  - 两组合计31条功能继承决策，覆盖5条历史分支、27个历史测试文件。此结果属于离线功能继承，不等于真实Windows/Chrome宿主验收或发布准入。
- **与PR #102的27项原始回放交叉核对**：M148–M151有5个完全相同的(path, Blob)身份已有功能继承PASS；另有4个同路径但Blob不同的历史版本，禁止按文件名继承；18项没有M148同路径决策；M03–M08与这27项无精确重叠。5个精确身份为 `39ef4a80`、`19daea63`、`f49dd869`、`5f37ca6d`、`862074ae`。其中 `f49dd869` 在27项语义账本仍为PARTIAL（功能继承PASS不替代原生书签持久化证据）；`862074ae` 的离线功能继承PASS不关闭真实旧档案迁移门禁。
- **27项语义账本维持独立口径**：13项 SEMANTIC_VERIFIED_OFFLINE、4项 PARTIAL_EQUIVALENCE、10项尚未逐项裁决；该统计不替代27项原始回放口径，也不改变 I01–I12 正式准入状态。
- **其他已有成果**：7个历史功能族的22份现行回归证据均通过；27模块/1232个具名函数的静态清点中，1228个有现行函数名、4个旧名有后继映射，但静态清点不是语义证明。对照本次合并树，27个模块中8个当前Blob与旧清点一致、13个已变化、6个未记录当前Blob，13个变化模块仍需精确复核。
- **最新源审查与清理门禁**：45条已记录源比较中32条匹配、13条不匹配；当前CI源审查摘要为 REVIEWED_CURRENT=0、STALE=34、NEEDS_REVIEW=1284，剩余1318项。清理仍BLOCKED，不删除历史refs、唯一源码或证据。
- **当前正式准入不变**：I01–I12仍7 PARTIAL / 5 OPEN / 0 PASS；正式准入BLOCKED。七界面7组桌面/窄屏截图已采集但未完成视觉验收；离线测试构建 `JingSou-consolidated-local-test.zip` SHA256 `e4d83f0f1bdf2c58fdffbb9752d92050df7c82d2520919bb31987b61c089be4c`，仅TEST-ONLY，不是最终安装包。Windows Chrome/真实站点宿主、独立审查、许可审查和发布门禁仍未完成。
- **记录修正**：M148决策文件23项实际来自4条分支；第5条分支属于M03–M08。M03–M08当前回归统计从230更新为252。两份决策账本、精确CI、历史身份交叉表已写入唯一功能继承门禁，并更新guard的Blob pin。此次仅更新核销证据与文档，不修改产品运行源码，不打包、不删历史、不合并PR。

---

# JingSou 当前活动验收台账｜HOST-TEST 实机反馈后动态整改


## 2026-12-09｜27项历史回放与现行行为映射（同一集中批次）

- **同批I05/I08增量｜0fb53619**：CI [48208234667](https://github.com/hc1239154642-tech/-/actions/runs/48208234667) 的原始回放Job、CJS步骤10/11实际通过，后续宿主前置离线检查仍运行中，不提前称全CI通过。I08旧版两个禁止自动下载契约限定离线核实：58初搜/批搜、55原重搜、2导航反例通过；无确认群组拒绝打开属更严格安全替代，已确认原群组关闭后仅对新重搜tab重建的现行真实函数回归保留，不恢复旧弱校验。新增I05原两份finalizer历史映射的现行聚合/派发完整入口测试，实际生产控制器+真实共享派发器、模拟外部I/O，8/8通过：全成功/部分成功、历史确认缺失/关闭/创建失败/创建未确认、上下文读回失败、正式采集未保存。保留搜索与采集终态独立，禁止历史关闭时伪造正式图库交接，不宣称真实后端或站点通过。复用原测试文件，Blob d7d2d1666bae7ff04cbca5b337d53968ebe2a92b、本地完整测试日志SHA256 06356cc92702298ab7e8548123f26ef12fc0a24ac1b1ee8e24dc5529187fc1c9，对应两历史finalizer版本仍PARTIAL_EQUIVALENCE。3/27限定离线语义核实、24项仍开放或待证；I01–I12仍7 PARTIAL/5 OPEN。原始回放/实机/视觉/独立审查门禁不变。Skill V1.11.5，ANTI-START-21、ANTI-FAIL-04/06/13、ANTI-DELIVERY-13/15。NEW_ANTI_PATTERN=NONE。未打包、不删refs、不合并。

- **同批增量｜aad0081f**：精确 CI [48207022496](https://github.com/hc1239154642-tech/-/actions/runs/48207022496) 历史回放 Job PASS、开发回归/Chromium/IndexedDB/构建全部通过，正式准入 Step28 FAIL；I02前次身份归属修复与原58搜索场景已获CI证据。I08按原始Blob 02c5039d3c52dbde017551585f036431f6c4e483 的44+10+1场景复用现行retryLiveEngine；无原群组确认时现行拒绝创建，而非历史夹具允许无确认创建再保留，闭合群组重建由既有真实函数回归覆盖，保留该差异待审。新增pendingUrl及loading两组实际生产函数反例：旧错误绑定到新页，新保留标签页不改图库绑定。原58初搜/批搜场景与55重搜场景、2导航反例共115场景，6/6 Node子测试通过（旧4/6）；既有图库44/44、群组46/46、写入围栏12/12、批量身份70/70、已选上下文13/13通过。两份原始记录中初搜/批搜离线语义核实，重搜定向通过但仍待新CI及契约差异审查，历史原始状态不修改。当前2/27限定离线语义核实，25项开放或待CI；I01–I12仍7 PARTIAL/5 OPEN。原始回放、真实站点/Windows、独立审查、七页视觉与发布门禁独立保留。新生产Blob 35468e5f7e3a6900272432075874923871dd7e94、新测试Blob e275b51a22f6ef8f390212acc6eea06319d30334，旧日志SHA256 c0ec006aae5521e68375a1418d8eec4bfd01d28297267d9b7eec628e2951bba9、新 62d806bac263f34fa31634a815cb08f976d70b57e0f8125e6f5af0fa0080c918。Skill V1.11.5，ANTI-START-21、ANTI-FAIL-04/06/13、ANTI-DELIVERY-13/15；NEW_ANTI_PATTERN=NONE。未打包、不删除历史、不合并PR。

- **本批增量｜fe1e2031**：最新精确CI [48199600679](https://github.com/hc1239154642-tech/-/actions/runs/48199600679) 开发回归/离线构建通过，Step28正式准入失败，历史回放1 RAW_PASS/26 RAW_NONZERO；下载源档案16233974701与回放16233849809，恢复964个精确文本Blob，27份原始日志及脚本SHA256逐条验证，本地45映射测试44 PASS/1缺Git祖先环境阻断。I02真实跨任务身份迁移漏洞修复：旧版相同测试失败，新版通过，拒绝跨任务/资产、畸形身份及既存错误旁表；两图库同字节独立证据、迁移锁回归补齐。I08初始/批量搜索58场景补强真实readiness调用计数与trusted=false，live/batch两项故障注入红→绿。I11精确原始single-trigger契约离线核销1项，新增现行依赖Blob保护；五目标探针映射部分通过，旧环境变量断言仍有差异。当前原始27项中1项限定离线语义已核实、26项仍开放或待CI；I01–I12仍7 PARTIAL/5 OPEN，独立审查、视觉、真实Windows/站点及正式准入不变。两份新测试精确Blob为LOCAL_NODE22_PASS_CI_PENDING，旧CI证据保留，现行映射校验动态核验43旧CI已通过/2本地待CI，禁止以旧CI冒充新Blob。详情见现行账本consolidated_semantic_review。Skill V1.11.5；ANTI-START-21/23，ANTI-FAIL-06/13/18，ANTI-DELIVERY-09/13/15；NEW_ANTI_PATTERN=NONE。未打包、未删分支、未合并PR。

- **I06 安全入口新增证据（非新批次）**：2026-12-09 I06 Lenso 安全入口定向修复（基线9a198692）：沿旧 R3.12 专用入口与现行 upload-runtime→scan/open→safeFileInput 链对照，实际离线 Chromium（模拟 URL、真实DOM/File/DataTransfer、禁外网）同一18场景旧8/18、新18/18；旧 disabled 控件退回按钮点击并实际填入1文件、登录页实际填入1文件，均为夹具复现；新拒绝非标准端口、凭据、登录/账号路径、可见密码/验证码门禁，精确但不安全输入不得回退点击，复用共享safeFileInput，保留隐藏正常输入、新搜索仅一次点击、隐藏密码控件不误拦及不宣称站点接收。3D66既有21/21、Node语法和Python语法通过；本地原TR/KZ测试脚本在KZ拦截导航遭ERR_BLOCKED_BY_ADMINISTRATOR（非产品失败），完整CI仍待验。旧日志SHA256 b3cdab30b9ed9b84abf97e53d61908a2d7e3f680dacb1022d1963c8aeb8b6ea5，新日志SHA256 3b862fe7bb7d90b0225c1e015f3215fa937abdaf9b80eba9c8a68c2f07edaedb。新生产Blob 66954ea3ca09d73477060877a61fc29ec5c22537，测试Blob d1383ca6be7174f1834fb5c6fc69dc2a7c19bccd；历史source_comparisons保留原历史审查身份，变更依赖相关源比较按原规则失效复核，不提前核销I06；真实Lenso/Windows/独立审查NOT_RUN。 Skill V1.11.5，ANTI-START-21/23/24、ANTI-FAIL-06/13、ANTI-DELIVERY-09/13：复用现行共享校验，不重建Lenso适配器；原逻辑与原断言保留，采用实际DOM最小反例红→绿；同步生产、测试、源保护及I06原行，未删历史、不打包。NEW_ANTI_PATTERN=NONE。

- **当前证据增量（2026-12-09，基线 57d318b6c55e35fda3a2ca1429e805360a310a57）**：Run [48197666653](https://github.com/hc1239154642-tech/-/actions/runs/48197666653) 原始CJS 368/369，唯一失败为映射校验发现同一上传测试Blob的6处陈旧引用；历史回放Job成功、正式准入仍失败。下载真实工件16232604995，校验CJS报告SHA256 `fe4a0d453ad36a4e9a742581424ee5cb450d88bff5a5a9a7af1e8e7880bad9b2`；上传测试Blob `791cd15f19869508f89c358d60199639faa51f14` 的CI退出码0，本地Node22.16.0专项4/4（含6个baseline场景）。在独立目录按工件精确Blob恢复964个文件（43个非本项必需资源未包含）；逐条校验27份原始日志（Run48120942464工件16193978313）SHA256及45个当前映射测试文件身份，发现此前I10日志来自另一轮CI，已恢复同一工件的原始哈希，保留另一轮证据来源；同步更新6处映射、账本和guard pin；本地实际执行原验收证据测试PASS（17结构场景、5文件契约、11源码路径故障注入、27映射/45测试Blob验证）。无生产源码修改、无断言放宽；旧版本R3.7的错误页采集语义与现行空入口短路不能直接等同，仍保留NOT_INFERRED；未核销、未打包、未删分支。Skill V1.11.5 main 7b43d2c4be654f98cd5bdb55141a941803bb5a08；ANTI-START-21、ANTI-FAIL-13/18、ANTI-DELIVERY-13/15：修改测试后提交前检查全部映射引用及同轮工件身份，原验证器先红后绿，复用已有反模式，不新建报告。NEW_ANTI_PATTERN=NONE。后续CI须独立按新HEAD验证。

- 历史完整CI证据快照（非当前HEAD）：PR #102 HEAD 1fd3bb34a88162c378f880d8d6f6b96f0942a95f；Run48120942464 对应 merge 0e009e79c3c488932eb12d758896bfe15c5b6eea / Tree beb7465dab18c62db933477f8d2df5dc1c3a5db8。当前基线见上方增量及实时Git。
- 历史原始脚本在各自精确历史快照中：**27/27 PASS**（Run 48085138937）。这只是历史基线特征，不是现行语义核销。
- 最新当前树原样回放：**1 RAW_PASS / 26 RAW_NONZERO**（Run [48120942464](https://github.com/hc1239154642-tech/-/actions/runs/48120942464)，原始工件 16193978313，报告 SHA256 e47a0bb348c58fc927ba5b969b44ad368997e847639eb0cb5822ed3a9ef60eb5）。26 个非零项按旧模块迁移、测试夹具缺少当前依赖、当前文档身份/导航围栏及静态源码边界变化分类；不自动视为产品缺陷，也不自动视为通过。
- 同一精确 CI Run 48120942464：当前 CJS **369/369**，DOM **20/20**。上一轮 Run 481192 的单个失败已定位为 Node 测试夹具缺少 navigator，全程未改生产源码；本轮修正后全部通过。七界面截图生成不等于视觉验收；真实 Windows/Chrome/站点宿主验收仍为 NOT_RUN，正式准入仍 BLOCKED。
- 已建立27个原始 path/blob 到当前长期测试的映射，共 **45个唯一当前测试文件**：其中45个均已在当前 CI 通过（42个原有测试加3个新回归）：
  1. Pinterest 六个受支持地区的真实适配器精确上传控件优先级（Run 481192 PASS）；
  2. 统一导出文件名、本地时间、下载命名冲突处理及保存后读回（Run 481192 PASS）；
  3. 初始/批量搜索不触发下载的58组当前生产函数回归（修正 navigator 测试夹具后 Run 481209 PASS）。
- 45个映射测试本地复测44通过、1项因本地快照没有 .git 历史对象而环境阻断；该项在完整 CI 中通过，不把本地环境阻断记为产品失败。Run 481209 已复测 CJS 369/369、DOM 20/20。
- 已将映射、精确 Blob、原始日志 SHA256、失败分类和不核销声明写入现行 I01–I12 继承门禁，并接入结构回归防止映射路径或 Blob 漂移。Run 481209 同时完成 7 个 UI 页面双视口离线截图身份检查，以及 TEST-only 构建：JingSou-consolidated-local-test.zip，SHA256 551dfa8fe82e120260a2d7f47acb4b8a9d6fad03cda8380ae3ca254c63794f76，201个运行文件，CRC/逐文件读回 PASS；未发布。**正式准入仍因 I01–I12 全部 STATUS_NOT_PASS 被正确阻断；真实视觉验收、Windows/Chrome宿主验收、独立审查及公开分发许可仍未完成；未合并 PR、未删除历史分支或证据。**


## 2026-12-20｜详情页跟进拒绝签名凭证 URL（DETAIL-PAGE-SIGNED-URL-PRIVACY-01）

- **根因｜STATIC_PROVEN**：page-image-details.js 的 safeDetailPageUrl 原敏感参数名单只覆盖 token/access_token/auth/session/signature/key/api_key 等少数名称；AWS/GCP 签名字段（X-Amz-*、X-Goog-*）、AWSAccessKeyId、GoogleAccessId、key-pair-id、policy、expires、JWT、hdnts/hdnea、__gda__ 与 Cloudflare 凭证可通过。跟进成功后，item.detailUrl 会进入 detailPageCandidates[].detailPageUrl、候选行 detailPageUrl、sourcePages 与 collectionReceipt.detailPages[].url；background.js 的来源页清洗仅覆盖 sourcePage/sourcePages，不能保证清除上述 detailPageUrl/receipt 字段中的凭证。
- **生产源码修复**：扩展 SENSITIVE_QUERY 为统一的敏感参数拒绝表；任何命中凭证参数的详情页链接在导航前失败关闭，不访问、不写入候选行和回执；保留同源、协议、登录/支付路径、图片路径及普通分页参数规则。
- **回归补强**：tests/page-image-details.cjs 增加 17 类凭证参数反例，覆盖大小写与 AWS/GCP/Cloudflare 常见签名字段；普通 ?page=2 仍允许。工作流已有 node tests/page-image-details.cjs，无重复接线。
- **精确 Blob**：page-image-details.js 4377085edcb7a567882435b2d03e99b1cf1642ba；测试 984977b46ca106d61090fc9a26c399ecb6252b05；Guard 79a0080c2f7db3f11db2a937a1e5cc252cfd20b0；workflow 5fcc34cd94c2beec3fd10390bf0b60f777bfba14。
- **工具侧验证**：精确生产模块在 V8 harness 中对 17/17 敏感参数均拒绝，普通分页参数保留；生产 background.js 与测试 CJS 语法解析 PASS；Guard 对 page-image-details.js 与 CJS 的全部 5 个测试 pin 已同步，旧 Blob 引用数为 0；workflow 接线回读匹配。V8 URL shim 行为验证不冒充 Node 原生测试。
- **验收边界**：原生 Node CJS、Python Guard、有效 Actions Runner、Chromium、真实同源站点、Windows Chrome 均 NOT_RUN；最新 Push Run 若 Jobs=0/Artifacts=0，按 CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN。PR #102 继续 OPEN / DRAFT / TEST-ONLY。

---

## 0. 唯一动态 BUG / 开发任务状态表（新会话先读）
### 2027-01-02｜第三轮修复准备（以 run 53283554888 为依据）

- exact-HEAD CJS run 53283554888 的 A5 专项测试已 PASS；A3 的 storage context fixture 仍失败，已改为显式 vm.createContext + vm.runInContext，确保读回对象和被测模块处于同一 realm。
- runLiveSearch / retry / batch 的隔离测试切片原先以 ensureKeywordResultRoute 作为 helper 结束标记，但该标记位于 helper 之前，导致 slice(-1) 把后台事件监听器整段带入测试。统一改为 getSettings 作为 helper 结束边界。
- A5 搜索/重试回归 fixture 仍需在下一轮确认；重试生成器的 chrome 依赖已通过显式 stub 注入，gallery late-error 测试等待队列也改为处理预期拒绝。
- popup 统计断言、候选 review 文案和 host-permission 断言按当前实际实现修订；A3/A5 测试、A1 matrix 和 Guard pins 同步更新。
- 下一轮 exact-HEAD CJS / A5 专项 / Guard / DOM 测试尚未运行；不得将本轮修复当成通过。Windows Chrome、真实站点和 TEST-ONLY 包仍 NOT_RUN / NOT_BUILT。

### 2027-01-02｜第二轮 exact-HEAD 回归诊断

- HEAD: 1f5ba04dd9d62750e8f5ebca363847189651bb87；Actions run 53281971984。
- A1 source audit 已 PASS；完整 CJS 仍有 16 项失败；A5 专项回归与 Guard 未通过，故不能推进到验收通过。
- 诊断出 A5 后台缺少全局 isKeywordSearchCategory helper；search-continuation 内部 const 不会向 background 全局暴露。后台现补齐兼容 helper，并把 persistResourceCategoryMigration 放在 getSettings 之后、onInstalled 之前，确保函数切片与 startup migration 的顺序一致。
- A3/A5 测试 storage stub 的外层对象也必须来自同一 VM realm；只 clone 内层值仍会触发 GROUP_IMPORT_CONTEXT_CHANGED / INVALID_BUILTIN_GROUPS。
- 旧候选类别与两域测试仍有若干断言需更新；host permission、候选 review 文案、popup category counts 和 group-order legacy fixture 正在按真实源码调整。
- 本轮修复尚未执行下一轮 Actions；所有测试仍待精确 HEAD 复验。Windows Chrome、真实站点和 TEST-ONLY 包仍 NOT_RUN / NOT_BUILT。

### 2027-01-02｜A1–A6 集成回归修复轮次

- **回归证据**：首轮 exact-HEAD CJS run 53280045798（merge checkout 84b7dff6742c73879b680de372df1c66c4976b57）出现 32 项失败；主要分为历史 design→keyword 迁移证据未更新、测试 VM 跨 realm fixture、独立函数切片漏载 isKeywordSearchCategory、旧工作流断言、图库迟到错误预期，以及 A1 audit 在 A2 已迁移源上未保留历史分类。
- **源码修复**：后台增加串行、回读确认的 persistResourceCategoryMigration，在 getSettings、install/update、startup 读取前执行；旧 design 仍兼容读取，但只写入 reverse/keyword 两个业务域。
- **A1 审计修复**：A1 audit generator 从上一版矩阵读取原始类别，避免 A2 canonicalization 后将六条历史 design 记录误判为原始 keyword；同步重建 105 条矩阵与审计报告 source Blob 引用。
- **回归修复**：A3/A5 VM storage fixture 改为同 realm structured-clone 语义；批量/续采/恢复测试加载生产分类 helper；旧 design 测试改为验证迁移后 keyword，不再要求第三个业务分类；CSV 规则与阶段矩阵同步。
- **Guard**：本轮改动文件均更新 exact Blob pin；新增缺少 pin 的专项回归脚本自 pin。A3/A5 test 和 A5 动态报告保持可追溯。
- **状态**：上述改动尚待第二轮 exact-HEAD CI 实际运行；不能提前标记 PASS。Windows Chrome、真实站点、TEST-ONLY 包仍 NOT_RUN / NOT_BUILT。

### 2027-01-02｜A1–A6 FINAL INTEGRATION CONTINUATION

- **集成候选**：`integrate/resource-catalog-two-groups-a1-a6-final-20270102`；本轮起始 HEAD `c98cddb3141dab7e1533d2b9e47541fdc83b499b`；授权 clean 基线 `0319c63a91b15dfe364bdec57c9e02cb894029f6`。当前分支保持 0 behind，未修改 main、未强推、未重置任何专业分支。
- **A1–A5 归集**：A1 审计矩阵/报告保留；A2 资源分类迁移、候选 28 reverse / 12 keyword、历史 design 兼容；A3 设置/分组/迁移 helper；A4 popup 两分类和候选隔离；A5 gallery、background、route guard、continuation 与 review-only candidate panel 已进入同一候选 tree。
- **A6 本轮新增**：加入 `tests/a5-two-domain-task-chain.cjs`；Guard 补齐 A2/A3/A4/A5 源码及测试 Blob pin；admission workflow 允许本批 PR 目标 clean 分支，并纳入 A3/A5 专项测试；增加 A5 动态报告。
- **源码与测试身份**：A3 test `c70b6390ed9c249f9891f494aacf4baf4f2ebfaa`；A5 test `b64e0fa3ffa29e80039ec8f063ed914de21ead25`。Guard、workflow 与活动台账均在本次集成提交中绑定。
- **自动化状态**：本轮新增测试已接入工作流，但尚未收到新精确 HEAD 的 Actions 回执；Guard self-test、完整 CJS differential、Chromium/DOM、workflow syntax 均 PENDING CI，当前不可标 PASS。
- **真实宿主状态**：Windows Chrome、真实外部站点、真实旧配置升级/重启、人工候选网站逐项核验均 NOT_RUN；TEST-ONLY 包 NOT_BUILT；公开发布 BLOCKED。
- **功能守恒**：正式 reverse/keyword 两域保持分离；候选保持 pending-review / disabled / non-executable；图库左侧分组与搜索模式入口保留；不得将模拟或静态探针提升为实机结论。
- **后续动作**：以本轮提交精确 HEAD 建立 PR 触发 CI；修复任何真实失败并重跑受影响域和完整门禁；自动化通过后才制作单层 TEST-ONLY 包，仍需真实 Windows Chrome/站点验证后再决定是否进入下一发布门禁。
- **NEW_ANTI_PATTERN**：NONE。

## 2026-12-30｜GALLERY-MULTI-GROUP + YANDEX-KZ-ASYNC-UPLOAD（集中批次进行中）
- **2026-12-31｜本批最终自动化闭环记录（PR #114，已验证源码 HEAD `37d681b46bb1f98cb172a86c90555a7008ccf155`）**：Main V4 Run `52886805923` SUCCESS（38/38 步骤）；Download Evidence Run `52886805837` SUCCESS（Seven-page UI/DOM 22/22、download-evidence 24/24）；Workflow Syntax Run `52886805812` SUCCESS（actionlint 6/6）。以上三条工作流均绑定同一 PR source HEAD。CJS 差分在实际 PR merge checkout `4996127ac0253bd2138a815ce993ba3aa3227acc` 完成：394/394 PASS、0 FAIL、0 missing；retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167，所有失败分类为 0；`kz-native-host-protocol.cjs` 单项明确委派为 `optional-native-host-not-built`，未冒充 Native Host 实测。Python DOM 报告 20/20，Native Chromium history log 22/22；Main V4 Native Chromium 文件身份、B06 资源中心/图库任务切换围栏、图库八动作、Yandex 入口歧义/选择器等均通过。证据 Artifact：CJS `18297892569`（SHA-256 `adcef2d96d3b952b26d78115895aa54f4f76ca6da72617875581eabe2f9887ca`）；Main V4 `18297793481`（SHA-256 `d14e13ff623f5426e5f11fe53fbdf05faf12086d0c5e52473b76a9a2c6067a31`）；Seven-page UI/DOM `18296664859`（SHA-256 `e4219f68735de45df5df1d2ec9d0d32fefa8d3e9e13814d5cba3791bd9f6d0ab`）。PR #114 保持 OPEN / 可合并但尚未合并；main 仍为 `46c46e218586a09034c43e53efab82bda5741ce5`，PR #111 仍为 `69ee04c3de5b0b36071b65fd5ce27d0ec937438e`，PR #113 仍为 `d56c039353eb34469f5eb8ef2b3a3ba804955c33`。Windows Chrome 实机安装/Native Host、Yandex KZ/TR 真实网站文件选择与网站接收回执均保持 `NOT_RUN`；离线 Chromium 或 FILE_SET 不提升为实站通过；本批未生成安装包。
- **2026-12-31｜CJS 测试匹配器二次修正**：PR #114 HEAD `556645d9d8802c8735c3d41e765569da8217b55a` 的复测仍为 393/394；复核确认 `main-v4-engine-open-publisher-joint.cjs` 使用完整 `gallery.js` 源码，失败不是截取范围问题，而是新增正则把 `\s/\S` 额外转义，导致 handler 匹配返回 null。现把模式恢复为正确的 `[\s\S]*?`，保留前一轮增加的五项安全契约断言；该修正仅改测试与 Guard pin，随后对新 SHA 重新完整复测。
- **2026-12-31｜CJS 首轮差分失败分类（PR #114，HEAD `49221317f3393780f033e885a443f4e8c7ebb8d7`）**：Run `52885937872` 的 394 项 CJS 差分为 393 PASS / 1 FAIL，缺失 0；唯一新失败 `main-v4-engine-open-publisher-joint.cjs` 的运行时用例已 29/29 PASS，失败发生在静态源码匹配器仍要求旧版“无任务围栏”的精确 click-handler 文本，而生产代码已正确加入刷新就绪与 task-context fence。该失败归类为过时测试断言（不是运行时失败），现改为验证独立 listener、preventDefault/stopPropagation、刷新就绪检查、任务上下文检查，以及上下文检查先于 openEngineGroup 派发；保留既有调用行为，未放宽产品断言。修正后必须对新精确 HEAD 重跑完整差分。
- **2026-12-31｜任务身份及渲染就绪隔离差分整改（PR #114）**：对上一精确 HEAD `b1d6cbd1d9a875c3c184dbbc4acdafca196d181e` 的三项 Actions（Main V4、Download Evidence、Workflow Syntax）复核均为 SUCCESS，Main V4 35 个实质步骤全绿；独立复审发现 `sourceConsoleSelectedGroups` 仅按“类别＋分组名”持有选择，没有绑定任务身份。按 ANTI-FAIL-23 最小修复：选择上下文绑定 `taskId/taskCreatedAt/engineCategory/categoryMode`；图库刷新开始时先清空旧上下文，并设置分组控件未就绪；等待设置、目录和分组 DOM 全部重新构建后才解除禁用，整个旧引擎目录刷新期间保持 inert；批量派发和原“打开本组”入口都核验任务上下文，避免旧选择或旧 DOM 在异步窗口串入新任务。新增 Playwright Chromium 反例：任务切换后立即派发必须零新增 `openSearches`；人为挂起设置读取期间，旧分组复选按钮、全选和批量按钮均禁用，恢复后只解锁新 DOM。该补丁和反例已纳入当前源码变更；新精确 HEAD 的 CI 待运行，未沿用旧 SHA 的绿色回执。
- **恢复点/分支关系核验**：用户指定恢复锚点 `69ee04c3de5b0b36071b65fd5ce27d0ec937438e` 仍是 PR #111 当前 HEAD；PR #114 当前分支以 main `46c46e218586a09034c43e53efab82bda5741ce5` 为 base，与该恢复锚点的合并基点为 `662b34a02e67e655afeffad36c8b054499245bcc`，不是其后代。PR #113 HEAD 为 `d56c039353eb34469f5eb8ef2b3a3ba804955c33`，独立保留。未重置、强推、覆盖或改动 PR #111/#113。

- **权威恢复点**：仓库 `hc1239154642-tech/-`；基线 main HEAD `46c46e218586a09034c43e53efab82bda5741ce5`。本批独立分支 `fix/gallery-multi-group-yandex-kz-async-main-20261230` 从该精确 main HEAD 创建；不重置、不覆盖任何现有开发分支或 PR；Manifest 4.0.0.28。
- **用户可观察条件 GALLERY-MULTI-GROUP-SEARCH-01**：图库现有 `engineStripCategory` / `engineStripMode` 保持不变；在按分组模式下，每个折叠分组标题可直接勾选，无需展开；全选/反选/清空作用于当前可见分组；一次“批量搜索所选分组”把所选分组的唯一引擎 ID 汇总交给现有 `openEngineGroup()`，沿用任务、图片、创建代次、引擎启用/隐藏、区域和自定义顺序校验。按品牌/平铺模式不显示分组批量操作。
- **用户可观察条件 YANDEX-KZ-ASYNC-UPLOAD-READY-01**：`document.readyState=complete` 不再结束 KZ 入口等待；复用规则 60 秒总截止时间，DOM 变化唤醒 + 500ms 有界复核；相机入口至多点击一次；迟到文件控件必须仍通过 Yandex CBIR 面板、唯一、可见、启用、当前 Document 与任务身份校验；超过总预算给出明确超时。TR 和其他引擎保持原处理路径。
- **路线与反模式预检**：Software Development Audit Skill V1.13.2 / main commit `3fabb95023430edaa2803cde402f1ed9df1ea0b3`；AGENTS.md 已读取。图库选用复用现有品牌分组/批量派发路径，淘汰重写图库/改变单引擎手势；上传选用现有 KZ CBIR 适配器局部等待状态机，淘汰泛化文件输入、重复点击及无界等待。命中 ANTI-START-01/02/04/07/18/20/23/26/27/28/29；预防动作：精确 HEAD、唯一活动台账、共享契约、任务/Document fence、最小权限、兼容 TR、差分故障注入；ANTI-START-22 不触发（不改共享采集/代理入口）；NEW_ANTI_PATTERN=NONE。
- **回归记录**：Main V4 Run `52722732784` / job `163172289669` 的首个综合步骤失败；首轮源码复核发现 `gallery.js` 的 `sourceConsoleSignature()` 声明重复（由补丁拼接引入），已删除重复声明并补充唯一声明断言及 50 秒迟到入口用例。该首轮结果保留为 REGRESSION_FAIL；修正后的精确 HEAD 必须重新运行完整 CI，不能沿用旧回执。
- **第二轮 CI 故障注入发现**：Run `52723258674` 的 Yandex KZ 上传回归确认 20/30/50 秒迟到控件均可接管，但 60 秒超时证据被 `upload-confirmation.js` 分类为 `UNKNOWN`，因为错误枚举未登记 `UPLOAD_CONTROL_INIT_TIMEOUT`。已将该码纳入分类并加入不自动重传策略；修正后须重新跑同一测试与完整 Guard/CI。
- **精确源码 HEAD 自动化验收（PR #114）**：PR source HEAD `10ba2eec10699adc42a639705b5e0aed30f90a20`；Main V4 Run `52723703114` SUCCESS（全部 35 个实质步骤成功、无失败）；Download Evidence Run `52723703107` SUCCESS（`download-evidence-regression` 与 Seven-page UI/DOM 两个 job 均成功）；Workflow Syntax Run `52723703080` SUCCESS（actionlint 6/6）。
- **CJS 差分**：merge checkout `de0023f778aece45de8786473ba17a19e37e6e1b`；BASELINE 192/227，CURRENT 394/394；retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167；new_failure_same_test=0、prior_failure_still_open=0、changed_test_failure=0、new_test_failure=0、missing_test=0。仅委派 `kz-native-host-protocol.cjs`（optional-native-host-not-built）。
- **重点回归**：Yandex KZ 20/30/50 秒迟到控件、50 秒迟到入口、60 秒预算超时分类与不自动重传通过；Yandex TR M149 历史回执/输出安全/身份与归档回归通过；Native Chromium 文件身份及同元数据字节变化防护通过；原 17 项 Python DOM、图库八动作 38/38、B05/B06、学习/设置及下载历史 DOM/Chromium 集成均通过。七界面离线 UI/DOM、Download Evidence 回归成功；不等于真实供应商页面验收。
- **证据制品（非安装包）**：CJS Artifact `18229343962` / SHA-256 `645e7375ad1589d0a1917f5e350d29663f3a2f9e31ce585a07d99cf2f10ed8ae`；Main V4 Evidence Artifact `18228289102` / SHA-256 `7cf1574e0fef28e5229d1117e8803f18e4360842e0f586461ef04bf505e3e864`；UI/DOM Evidence Artifact `18229827316` / SHA-256 `16d2e43d93b8956a6445495ed72dabc1fe38373f4976a6f0b7ecfbfb14122f3f`。
- **图库分组真实 DOM 交互补测**：扩展现有 Playwright Chromium 离线品牌/分组页用例，覆盖折叠分组勾选、全选/反选/清空、保持折叠状态，以及多个分组一次性汇总为单个 `openSearches` 派发；当前精确 HEAD 的此项回归待 CI 运行。
- **第三轮 UI 故障注入发现**：Playwright 首次真实点击分组复选框时，虽然阻止了事件冒泡，`<summary>` 默认激活行为仍会展开 `<details>`；修正为复选框 click 中阻止默认动作、手动切换 checked 并派发 change，确保只选择分组、不展开面板。前三项交互（折叠复选框可见、全选、清空、反选）已通过；批量派发后的折叠保持用例因此触发回归并待重跑。
- **第四轮 UI 处理**：原生 checkbox 在 `<summary>` 中存在浏览器默认激活/回滚语义，改为原生 button + ARIA checkbox (`role=checkbox` / `aria-checked`)，保留 Enter/Space 按钮键盘激活并由代码维护勾选状态；批量全选/反选/清空同步 `aria-checked`，避免原生 checkbox 与 `<details>` 激活冲突。Chromium 真实分组勾选、保持折叠、合并派发测试已更新，待最终 CI。
- **第五轮 UI 回归复核**：分组选择按钮已移到独立行容器，与 details 为兄弟节点；首次失败的测试断言错误地假定所有分组初始都折叠，但现有 `sourceConsoleOpen` 会恢复用户保存的展开状态。现将测试改为记录勾选前打开的 details 数量，并验证选择两个分组后数量保持不变；保留用户原有展开/折叠状态。
- **第六轮 UI 测试夹具修正**：批量派发测试未发出 `openSearches`，原因是离线测试截取的 `gallery.js` 片段不包含后续定义的 `asGalleryUploadEngine()`；生产 `openEngineGroup()` 捕获该缺失并按失败计数。已在测试夹具提供等价的 engine/value 映射 stub，继续验证单次批量消息，不修改生产派发逻辑。
- **第七轮 UI 测试夹具补齐**：继续追踪发现同一离线片段还依赖扩展页面共享脚本提供的 `isCustomReverseEngine()`；该函数不在截取的 gallery.js 片段内，导致派发前分类异常。测试夹具现明确 stub 该共享判定为内置引擎，避免把未加载的共享脚本误判为产品缺陷。
- **第八轮 UI 派发诊断**：补齐测试夹具依赖后，真实 Chromium 结果为 2 条 `openSearches` bucket 消息、33/33 个搜索页已打开或聚焦；这是 `openEngineGroup()` 按引擎交接 mode 分桶的既有设计，不是重复发起两批任务。原测试错误地要求 RPC 恰好 1 条，现改为验证一次按钮动作下所有 bucket 共用同一 taskId/groupTitle、引擎 ID 全覆盖且无重复，符合“一个批量搜索任务、内部按交接模式分桶”的产品语义。
- **验收边界**：Yandex KZ/TR 实站真实上传、Windows Chrome 安装/系统文件选择器/Native Host、网站接收与结果回执仍 `NOT_RUN`；本批未生成 TEST-ONLY 安装包，未将 `FILE_SET` 视为网站已接收。PR #114 当前待集成，未把 CI PASS 说成实机 PASS。
- **保护范围**：Google HK/其他区域上传路由、Bing、Pinterest、Yandex TR、百度/搜狗、任务身份、单引擎打开/右键重搜、图标状态、分组管理、设置中引擎启用/排序及配置持久化不得因本批退化；若有差异即 REGRESSION_FAIL 并继续修复。

- **2026-12-31｜KZ 延迟上传测试独立性更正（PR #114，复核 HEAD 36cb763572f3eba7c85e31ba28e39945d313cac5）**：源码交叉审查发现此前 main-v4-visual-upload-recovery.cjs 的 KZ 延迟夹具误用 yandex.com.tr/，并 stub JingSouVisualEntry.scan() 人为返回 button-ready；因此该用例只能证明模拟状态机，不证明真实 yandex.kz/images/ 扫描器会发现相机入口或点击一次。实际 visual-entry.js 的 KZ 专用 kzSurface() 只接受 https://yandex.kz/images[/search] 上唯一、精确且安全的 CBIR 文件控件；当前实现不会把不确定相机或原生文件选择器标签当网页按钮点击，扫描器也不返回 button-ready。旧“迟到入口点击”断言降级为无效模拟证据，不再作为实站行为证明。现将 CJS 夹具修正为 yandex.kz/images/ 并覆盖 20/30/50 秒迟到精确文件控件、65 秒超出 60 秒总预算、零点击/单次写入/单次 change/不自动重传；另扩展真实 Playwright Chromium 集成测试，加载生产 visual-entry.js 与 upload-runtime.js，先等 MutationObserver 订阅，再异步插入精确 .CbirCore-FileInput，断言真实 KZ host/path、单次交接、Observer 及时唤醒与释放、零点击及 FILE_SET。该结果仍仅证明浏览器离线 DOM 的文件控件交接，不代表 Yandex 网站接收或 Windows 系统文件选择器；本次仅测试/台账/Guard 调整，源码上传运行时不变。当前状态：TEST_CORRECTED / CI_PENDING / LIVE_SITE_NOT_RUN。
---

**PR102-BATCH-12｜001–004 用户复测失败｜2026-12-24**
- 用户复测：图库 Google 图片搜索报 `ORIGINAL_TASK_WINDOW_UNAVAILABLE`；删除全部搜索网页后图库重搜无效；Yandex BY/UZ/AZ/MD/AM 卡在上传面板；Google HK 与其他地区未完成上传。
- 最新开工基线：PR #102 HEAD `b60681dc7d8a51ac6a7356e09bd652efdf4cf9ac`；父提交 `ba080d2868ec013c035dff34217412623052fccb`；Manifest 4.0.0.28。
- 静态根因 A（窗口身份）：`retryGalleryEngineOnce` 接收 Gallery sender 的 `sourceGalleryTabId`，但调用 `retryLiveEngine` 时漏传；后者变量未绑定，导致严格 `gallery.html?task=` 窗口验证不会使用，删除全部搜索标签后没有 fallbackWindowId，报 `ORIGINAL_TASK_WINDOW_UNAVAILABLE`。修复只传递已验证 sender tab 身份，不放宽 task URL、窗口或群组核验。
- 静态根因 B（Google 地区入口）：`upload-runtime.js` 的 `shortWaitVisual/scopedVisual` 只包括基础 `google-lens`，未包括 HK/JP/UK/DE/FR/CA/AU，地区页绕过 `JingSouVisualEntry.scan()` 精确 Google Lens DOM 适配器。修复为严格八地区 ID 正则，新增八地区 runtime 路由断言。
- 静态根因 C（Yandex 面板）：`yandexPanelInput` 在面板可见但暂未找到文件输入时返回 `not-found`，可能继续通用入口评分；`chooseControl` 还会把 `CbirPanel-FileControlsButton` 的 Cbir 类名作为相机入口证据。修复在无输入时保留 `panel-open`，排除 Select file 按钮，增加有界面板等待并禁止点击原生文件选择按钮；追加 BY/UZ/AZ/MD/AM host/panel 用例。
- 回归资产：`tests/main-v4-retry-original-group.cjs` 检查 Gallery sender tab 从协调器传到 `retryLiveEngine`；`tests/main-v4-visual-upload-recovery.cjs` 覆盖 Google 八地区 runtime 路由、Yandex 五地区 CBIR 输入、Select file 不点击、panel-open 无输入的有界超时。
- 自动化结果（PR 源 HEAD `1fea65c728573a1dddcd7be705c4a7e869eb13a1`）：Main V4 Initial Integration Admission Run `51510800820` / Job `159191482008` SUCCESS；Download Evidence Consistency Run `51510800917`（UI Job `159191481823`、download-evidence Job `159191482249`）均 SUCCESS；Workflow Syntax Audit Run `51510800971` / Job `159191482219` SUCCESS。
- CJS 差异报告 Artifact `17737322368`，merge checkout HEAD `fc4b7cb6859dd0a19d8527f489f8bdd5920963da`，基线 `86e8c324f33c45f5d2a85c687bc0ccb59c2d1427`：393 total / 393 PASS / 0 FAIL / 0 missing；`changed_test_failure=[]`、`new_test_failure=[]`、`new_failure_same_test=[]`、`prior_failure_still_open=[]`、`missing_test=[]`；`recovered_same_test=[m-action-archive.cjs]`。其中 `main-v4-retry-original-group.cjs`、`main-v4-visual-upload-recovery.cjs` 为 `new_test_pass`，`google-region-policy.cjs` 为 `changed_test_pass`。CJS ZIP SHA-256 `dcb5ed66221a53eee1a858e9190ae8113275aeba5709ae75a56345d02e087f70`。
- 自动化边界：七界面 DOM/Chromium、原生 Chromium 文件身份/同元数据字节防护、历史事务和下载校验 PASS；不代表人工视觉签收。Google/Yandex 实站真实上传、全部搜索网页删除后的 Windows Chrome 重搜、系统原生选择器及安装/回滚仍 NOT_RUN。TEST-ONLY package workflow 为 `workflow_dispatch`，本轮没有启动或声称已生成包。
**PR102-CONTINUATION｜RAW-SITE-BACKUP-RECOVERY｜2026-12-24**
- 生产源码提交：`ba080d2868ec013c035dff34217412623052fccb`；runtime tree：`89f80fc5630a92c6133aa8f89d008281eabf389c`；Manifest 4.0.0.28。
- 修复：新增原始网站存储 JSON 备份导入（两种设置页共用），支持结构/字段/HTTPS 模板校验、预览确认、合并/替换；跳过本地学习上传证据与复杂 uploadFlow，不覆盖现有学习证据。原始备份导出增加 1MiB 限制。配置提交后读回失败会尝试恢复旧值；若观察到外部并发写或备份快照变化则拒绝覆盖。
- 测试：原始备份 schema/坏字段/学习证据排除、部分写入回滚、写入异常回滚、外部冲突拒绝覆盖、原有快照恢复均通过；两个实际设置页 raw-backup DOM 控件通过。
- CI：Main V4 SUCCESS；CJS 393/393；Download Evidence UI + download SUCCESS；Workflow Syntax SUCCESS。CJS artifact：`17737445392` / SHA-256 `4c415047dc71f7b40e11c64727011cd806b7f169f8b7644f481308f73fc56aaf`。
- 验收边界：I01–I12 / 27 RAW 未升级；Google/Yandex/Pinterest/Bing 实站上传与 Windows Chrome 安装/运行/回滚仍 NOT_RUN。TEST-ONLY workflow 现为手动触发；本轮不生成中间包，实机安排时从最新源码 HEAD 构建。

**PR102-BATCH-11｜001–014 全链路集中整改｜2026-12-24**
- 基线：PR #102 / `fix/v4-host-feedback-20261207` / `241656627a9c2a37b2189c2c20254b3b1e4b55a3` / Tree `cd4633dc20677f53f5cb26c47073826bb21b4e6d`；Manifest 4.0.0.28。
- Skill：Software Development Audit Skill V1.12.0；SKILL.md Blob `5e9fb0a8a0ca5529c5d5f86d03887cdd475b9415`；低效清单 V1.8.4 Blob `a813a0ad6741d1796b29a5784473a261e78d4edb`；数据飞轮 V1.9.0 Blob `23f0f9344cb6eef0cfedca50e0ae16bb09891e8e`。
- A1 路线比较：①复用现有视觉入口、Google 区域策略、上传确认/结果会话和图库任务恢复，增加严格 provider-panel 语义兜底（选中）；②重写通用任意文件输入上传器（淘汰：扩大误选头像/附件/发布表单风险）；③回退旧包或为地区复制独立脚本（淘汰：无同条件实机证据、重复实现且可能丢失当前有效身份/回执保护）。本轮只做源码与自动化，实站/Windows 宿主 NOT_RUN。
- 预检：ANTI-START-01/02/03/04/06/07/08/09/11/13/15/18/20/22/23；锁定 HEAD、复用单一台账、路线比较、共享写集串行、精确身份与 fail-closed；无真实 Agent spawn 能力，SELF_REVIEW；NEW_ANTI_PATTERN=NONE。
- **GOOGLE-LENS-REGION-HOST-METADATA-01**｜修复图库八地区 localHost 映射；Google 正式 home 仍由 `JingSouGoogleRegionPolicy.home()` 生成；popup/gallery 八地区 route 与 host identity 合同通过。SOURCE_PATCHED / TEST_ADDED / CJS_393_393_PASS；真实站点 NOT_RUN。
- **GOOGLE-LENS-ANONYMOUS-ENCODED-IMAGE-01**｜用户提供的未登录 DOM 确认隐藏 `input[type=file][name=encoded_image]`；现有精确身份与 CJS 已覆盖 `name=encoded_image` 和登录态 `jsname=pvR4Pb` 两种控件，不把 DV7the 上传按钮当文件输入。CONTRACT_COVERED / CJS_393_393_PASS；真实登录/未登录上传 NOT_RUN。
- **YANDEX-CBIR-PANEL-ALL-REGIONS-01**｜Cbir 面板—唯一图片输入关联、9 层祖先结构核查、多候选 fail-closed；不把 Select file 按钮误判为相机入口，TR 入口 selector 已排除 CbirPanel-FileControlsButton。SOURCE_PATCHED / TEST_ADDED / CJS_393_393_PASS / DOWNLOAD_EVIDENCE_PASS；实站 NOT_RUN。
- **PINTEREST-LENS-JP-UK-REGIONAL-UPLOAD-01**｜保留精确 lens-file-upload；地区 ID 不同时仅在 Lens 专用路由、唯一 image accept 输入且无输入祖先 Create-Pin 负向证据时兜底；全局导航的 Create Pin 文案不再误阻断 Lens，多候选拒绝。SOURCE_PATCHED / TEST_ADDED / CJS_393_393_PASS；JP/UK 实站 NOT_RUN。
- **BING-VISUAL-DEFAULT-UK-AU-REGIONAL-UPLOAD-01**｜保留 sb_fileinput/sbi_file 精确身份；补充有 Visual Search 语义的 dialog 和精确 provider panel 关联；普通 sbi/visual-search 类名不单独授权，要求唯一 image accept 候选。SOURCE_PATCHED / TEST_ADDED / CJS_393_393_PASS；默认/UK/AU 实站 NOT_RUN。
- **GALLERY-RETRY-EMPTY-GROUP-RECREATE-01**｜保留逻辑任务/原图身份，并可从已核验图库窗口重建物理群组；补充所有搜索 tab 删除、tabs map 为空的回归。TEST_ADDED / CJS_393_393_PASS；Windows Chrome 实测 NOT_RUN。
- **CI-回合记录**：首轮 download-evidence 回归发现入口测试夹具被误插入 `testRuntime` 作用域（入口计数仍为 88，运行时辅助函数 fake 不可见）；已将 9 个新增断言移回 `testEntry`，保留 97 项总数断言，下一 HEAD 重新跑完整测试。该失败是测试夹具定位错误，不作 PASS 处理。
- **交叉审查修正**：第二轮发现 Bing 对话框兜底曾把文件输入自身/普通父级的 `sbi` 或 `visual-search` 类名误当作上传面板；现仅接受明确的 provider 面板容器 ID 或具有上传图片语义的 dialog，且从父级开始检查。回归用例 `Bing refuses generic sbi/visual-looking file inputs` 保留并必须通过。
- **Guard 身份修正**：首轮 Guard 日志明确显示活动台账 Blob 仍钉在旧 `b98f0cc7…`，当前台账已变更，导致 supplemental regression/evidence identity mismatch；本提交同步更新活动台账精确 Blob pin，随后必须以最新 HEAD 重跑 Guard。
- **Yandex TR 安全边界补充**：移除 `button.CbirPanel-FileControlsButton` 对相机入口选择器的注册；该控件是面板内“选择文件”而不是相机入口，自动点击可能打开系统原生文件选择器。新增 TR 专项 selector 负向断言。
- **Google 区域回归测试修正**：现有 Google 区域测试已覆盖 popup/gallery 正式 home 的八地区映射；本轮新增测试只负责图库 `localHost` 元数据，避免重复提取 popup 函数并与既有作用域变量冲突。
- **CJS 差异回归复核**：PR merge checkout 的 393 项 CJS 为 392 PASS / 1 FAIL / 0 missing；唯一新增失败 `main-v4-upload-evidence.cjs` 的 `Bing panel`，根因是区域面板改造未保留显式 `node.closest(spec.panel)` 容器关联。已恢复精确 panel closest（排除输入自身），同时继续拒绝泛化 class；Pinterest 的 Create Pin 全局导航文案不再误阻断 Lens，负向证据只看输入及祖先。
- **CROSS-ENGINE-UPLOAD-RESILIENCE-01（008–014 风险审查）**｜Manifest host 权限、Google 登录/未登录双身份、严格地区准入、FILE_SET 与站点结果确认分离、UploadResultSession/provider readiness/gallery publish 的任务身份、单引擎失败隔离、交接前重试与交接后禁止重复上传均复用现有实现。MAIN_V4_PASS / CJS_393_393_PASS / DOWNLOAD_EVIDENCE_PASS / OFFLINE_CHROMIUM_PASS / WORKFLOW_SYNTAX_PASS；真实网站与宿主故障注入 NOT_RUN。
**PR102-BATCH-11｜FINAL-OFFLINE-EVIDENCE｜2026-12-24**
- PR source HEAD：`ad479fa8f01bff1f67081f9d1b37c94a1c7c66c2`；runtime source tree：`66f048ed03d22eea539dede97c5bd3bac301663c`；Manifest 4.0.0.28。
- Main V4 initial admission：Run `51499432992` / Job `159154156811` SUCCESS；CJS artifact `17733510457`。CJS merge checkout：`cdf629291a9a6e73bd80ec1b902ea595bd6821df`；baseline：`86e8c324f33c45f5d2a85c687bc0ccb59c2d1427`（227 total / 192 baseline PASS）；current：393 total / 393 PASS / 0 FAIL / 0 missing；`changed_test_failure=[]`、`new_test_failure=[]`、`new_failure_same_test=[]`、`prior_failure_still_open=[]`；`recovered_same_test=[m-action-archive.cjs]`。CJS ZIP SHA-256 `1099b3e1e6bbcd994ac8124764eb6434a4d2aa5f3d0e3e800be4ed70c1fa6f8a`；JSON SHA-256 `8f8b3111a3fdf981b18f927efd8d32d2fbf5b1cd28adc933269dbe3400916f66`。
- Download Evidence Consistency：Run `51499432934`；Job `159154156417` SUCCESS；七界面 offline UI/DOM/Chromium job `159154156869` SUCCESS；Yandex KZ B05 入口歧义、跨引擎来源、分页/详情采集、下载字节/哈希与图库恢复均通过。
- Workflow Syntax Audit：Run `51499432947` / Job `159154156342` SUCCESS。
- TEST-ONLY package：Run `51499432966` / Job `159154156163` SUCCESS；Artifact `17732453367`；wrapper SHA-256 `17bb59fe58c487c483684d82a246b683f81f2884616d1b0163e26b9272dec542`；inner ZIP SHA-256 `83feb5cc9d1250cec94760c048d61ec64c4f7e59af761c490c1dd2504e62d29f`；V4.0.0.28 / 206 runtime files / CRC PASS / runtime-only exclusions PASS；`distributable=false`、`release=false`、`host_acceptance=NOT_RUN`。
- 自动化边界：七界面 DOM/Chromium 与离线证据身份核验 PASS；不代表人工视觉签收。Google/Yandex/Pinterest/Bing 真实站点上传、Windows Chrome 安装/运行/回滚均按用户选择 NOT_RUN。I01–I12 原状态与 27 RAW 记录未提升或改写。
**GROUP-MANAGER-PAGE-INIT-01｜设置→分组管理：内置以图搜图网站全部丢失**：**2026-12-24 精确 HEAD `6b8856bc5c906c9ef1dad5bdadb01bd5d85e3abb` 自动化复测：Main V4 Run `51479482692` / Job `159088249663` 34 个步骤全部 SUCCESS；全量 CJS 393/393、0 FAIL、0 missing；Download/UI Run `51479482686` 两个 Job SUCCESS；TEST-ONLY Artifact `17725026019` 已独立下载核验。Windows 用户配置恢复/真实 Google、Yandex 上传/用户 Chrome 实机仍 NOT_RUN，不能据此核销宿主验收。** 内置目录专项 `v4-builtin-management.cjs` 111 PASS；两个真实设置页面的统一引擎管理器 DOM 回归通过（UI Job `159088249732` Step 9；Main Job Step 22）。Windows Chrome 本机页面读取和存储读回仍 NOT_RUN。当前生产源码仍保留 145 项统一引擎目录及内置以图搜图站点；已修复分组管理页与设置页共用脚本时的页面专属控件依赖，两个页面均使用统一引擎管理器。此次在两个页面增加原始网站存储备份和上次导入前快照恢复入口。此前基础 HEAD 5bdfd9a86d0aaaf63dcdfe3d603eb79ef34d7b64 的完整 CJS 为 393/393，Main V4 准入 SUCCESS；最终 UI/备份入口 HEAD f45864a22ae3b3c28d68ff0e2f22696a2c028b61 的复测待跑。Windows Chrome 实际设置页验收 NOT_RUN。；2026-12-24 续批：原始网站存储备份此前只有导出入口及本地 lastGroupImportSnapshot 恢复入口，缺少对用户已保存 raw JSON 的导入路径。现增加双页面原始备份文件导入、严格 schema/字段/HTTPS 模板校验、学习证据与 uploadFlow 跳过、合并/替换前预览确认；commitLocalImport 新增写后回读失败的受控补偿回滚，并在检测到外部冲突时拒绝覆盖。测试加入部分写入、写入抛错、外部并发冲突及 raw schema 反例。SOURCE_PATCHED / TEST_ADDED / GUARD_PIN_UPDATED / CI_PENDING；真实用户 Chrome profile 读回与旧数据恢复仍 NOT_RUN。；Main V4 首轮 CJS（Run 51508121045）393 项中 392 PASS / 1 FAIL，唯一新失败是本次 `main-v4-historical-group-import-readback.cjs` 的故障注入夹具：`write-throws-partial` 在回滚调用时重复抛错，阻断了验证补偿本身；已将故障注入改为 one-shot，生产源码不变，等待重跑。；2026-12-24 最终离线自动化证据（生产源码提交 `ba080d2868ec013c035dff34217412623052fccb`）：Main V4 Run `51508593464` / Job `159184371213` SUCCESS；CJS merge checkout `d638237fd283e00b7faed0658e5161c14a2a0917` 相对 baseline `86e8c324f33c45f5d2a85c687bc0ccb59c2d1427` 为 393/393 PASS、0 FAIL、0 missing，`new_test_failure=[]`、`changed_test_failure=[]`、`prior_failure_still_open=[]`、`recovered_same_test=[m-action-archive.cjs]`；CJS report artifact `17737445392` SHA-256 `4c415047dc71f7b40e11c64727011cd806b7f169f8b7644f481308f73fc56aaf`。Download Evidence Run `51508593433`：七界面 UI/DOM Job `159184261286` SUCCESS、download-evidence Job `159184261463` SUCCESS；Workflow Syntax Run `51508593475` / Job `159184261527` SUCCESS。两个实际设置页的 raw-backup 控件 DOM 检查通过。I01–I12 原状态和 27 RAW 历史记录未提升/改写；真实网站与 Windows Chrome 仍 NOT_RUN。TEST-ONLY package workflow 已切为手动触发，本续批未生成中间包，待实机安排时从最终源码 HEAD 手动构建。
**SITE-MANAGEMENT-STORAGE-RECOVERY-01｜关键词与设计素材网站管理：原有网站全部丢失**：**2026-12-24 精确 HEAD `6b8856bc5c906c9ef1dad5bdadb01bd5d85e3abb` 自动化复测：Main V4 Run `51479482692` / Job `159088249663` 34 个步骤全部 SUCCESS；全量 CJS 393/393、0 FAIL、0 missing；Download/UI Run `51479482686` 两个 Job SUCCESS；TEST-ONLY Artifact `17725026019` 已独立下载核验。Windows 用户配置恢复/真实 Google、Yandex 上传/用户 Chrome 实机仍 NOT_RUN，不能据此核销宿主验收。** 设置页统一管理器自动化回归通过（UI Job `159088249732` Step 9；Main Job Step 22），相关内置目录/备份管理专项 `v4-builtin-management.cjs` 111 PASS。用户本机旧 customEngines 数据是否仍可从快照/导出恢复，必须在该 Chrome profile 读回核实；没有快照或旧导出不能凭空重建，实机恢复 NOT_RUN。customEngines 存储异常时不再将对象/损坏值静默归一为空数组；展示层使用安全行模型，写入路径 fail-closed，保留原始数据并提供原始存储导出；存在 lastGroupImportSnapshot 时可恢复导入前配置。恢复能力依赖本机仍有快照或用户另有旧导出；没有备份时不能凭空重建已丢失的自定义网站。两个设置页面均显示原始备份入口。最终 HEAD f45864a22ae3b3c28d68ff0e2f22696a2c028b61 的回归待跑；本机存储恢复 NOT_RUN。；2026-12-24 续批：原始网站存储备份此前只有导出入口及本地 lastGroupImportSnapshot 恢复入口，缺少对用户已保存 raw JSON 的导入路径。现增加双页面原始备份文件导入、严格 schema/字段/HTTPS 模板校验、学习证据与 uploadFlow 跳过、合并/替换前预览确认；commitLocalImport 新增写后回读失败的受控补偿回滚，并在检测到外部冲突时拒绝覆盖。测试加入部分写入、写入抛错、外部并发冲突及 raw schema 反例。SOURCE_PATCHED / TEST_ADDED / GUARD_PIN_UPDATED / CI_PENDING；真实用户 Chrome profile 读回与旧数据恢复仍 NOT_RUN。；Main V4 首轮 CJS（Run 51508121045）393 项中 392 PASS / 1 FAIL，唯一新失败是本次 `main-v4-historical-group-import-readback.cjs` 的故障注入夹具：`write-throws-partial` 在回滚调用时重复抛错，阻断了验证补偿本身；已将故障注入改为 one-shot，生产源码不变，等待重跑。；2026-12-24 最终离线自动化证据（生产源码提交 `ba080d2868ec013c035dff34217412623052fccb`）：Main V4 Run `51508593464` / Job `159184371213` SUCCESS；CJS merge checkout `d638237fd283e00b7faed0658e5161c14a2a0917` 相对 baseline `86e8c324f33c45f5d2a85c687bc0ccb59c2d1427` 为 393/393 PASS、0 FAIL、0 missing，`new_test_failure=[]`、`changed_test_failure=[]`、`prior_failure_still_open=[]`、`recovered_same_test=[m-action-archive.cjs]`；CJS report artifact `17737445392` SHA-256 `4c415047dc71f7b40e11c64727011cd806b7f169f8b7644f481308f73fc56aaf`。Download Evidence Run `51508593433`：七界面 UI/DOM Job `159184261286` SUCCESS、download-evidence Job `159184261463` SUCCESS；Workflow Syntax Run `51508593475` / Job `159184261527` SUCCESS。两个实际设置页的 raw-backup 控件 DOM 检查通过。I01–I12 原状态和 27 RAW 历史记录未提升/改写；真实网站与 Windows Chrome 仍 NOT_RUN。TEST-ONLY package workflow 已切为手动触发，本续批未生成中间包，待实机安排时从最终源码 HEAD 手动构建。
**GOOGLE-LENS-UPLOAD-INPUT-IDENTITY-02｜Google 登录态及八地区上传控件**：**2026-12-24 精确 HEAD `6b8856bc5c906c9ef1dad5bdadb01bd5d85e3abb` 自动化复测：Main V4 Run `51479482692` / Job `159088249663` 34 个步骤全部 SUCCESS；全量 CJS 393/393、0 FAIL、0 missing；Download/UI Run `51479482686` 两个 Job SUCCESS；TEST-ONLY Artifact `17725026019` 已独立下载核验。Windows 用户配置恢复/真实 Google、Yandex 上传/用户 Chrome 实机仍 NOT_RUN，不能据此核销宿主验收。** 八地区 URL/路由合同回归通过，Native Chromium 文件输入身份与同元数据换字节防护通过（Main Job Step 17）；此为离线/合同验证，未证明登录账户真实页面上传成功。Google 八地区实站上传仍 NOT_RUN。保留八地区路由准入修复；新增登录态相机入口 div.etxtjc[jsname=R5mgy] / svg.hWdRGb 与隐藏多选文件控件 input[jsname=pvR4Pb][type=file][multiple] 精确识别，同时保留 name=encoded_image 身份；地区 ccTLD 可按规则省略 locale 参数，共享 www.google.com 仍要求精确 hl/gl，上传执行入口二次地区门禁，增加失败阶段诊断。基础 HEAD 5bdfd9a86d0aaaf63dcdfe3d603eb79ef34d7b64 CJS 393/393、Chromium 文件身份测试通过；Google 实站登录态与 Windows Chrome 八地区上传 NOT_RUN。
**YANDEX-TR-LEGACY-UPLOAD-INPUT-01｜Yandex TR 相机图标直接打开 Windows 文件选择器**：**2026-12-24 精确 HEAD `6b8856bc5c906c9ef1dad5bdadb01bd5d85e3abb` 自动化复测：Main V4 Run `51479482692` / Job `159088249663` 34 个步骤全部 SUCCESS；全量 CJS 393/393、0 FAIL、0 missing；Download/UI Run `51479482686` 两个 Job SUCCESS；TEST-ONLY Artifact `17725026019` 已独立下载核验。Windows 用户配置恢复/真实 Google、Yandex 上传/用户 Chrome 实机仍 NOT_RUN，不能据此核销宿主验收。** Yandex KZ 双入口/选择器合同 `yandex-kz-visual-entry.cjs` 16 PASS，B05 精确 selector/歧义回归通过（Main Job Step 20）；未在用户 Windows Chrome 真正调用 OS 文件选择器或上传，实站/OS 回执 NOT_RUN。已根据 label[for=image-search]、data-testid=image-search.choose 和 input#image-search.image-search__picker 增加地区专属文件控件识别；扩展不点击关联 label，避免把网站原生文件选择器误当作网页上传面板，而是直接对精确 file input 进行文件交接。保留 KZ Images 与 TR 的地区入口差异、竞争控件歧义拒绝和单控件身份校验。基础 HEAD 5bdfd9a86d0aaaf63dcdfe3d603eb79ef34d7b64 CJS 393/393、Yandex 入口专项回归通过；Yandex 实站及 Windows Chrome NOT_RUN。
**GALLERY-RETRY-ORIGINAL-TASK-GROUP-01｜图库原引擎重搜与追加首次未选择的引擎**：**2026-12-24 精确 HEAD `6b8856bc5c906c9ef1dad5bdadb01bd5d85e3abb` 自动化复测：Main V4 Run `51479482692` / Job `159088249663` 34 个步骤全部 SUCCESS；全量 CJS 393/393、0 FAIL、0 missing；Download/UI Run `51479482686` 两个 Job SUCCESS；TEST-ONLY Artifact `17725026019` 已独立下载核验。Windows 用户配置恢复/真实 Google、Yandex 上传/用户 Chrome 实机仍 NOT_RUN，不能据此核销宿主验收。** `main-v4-retry-original-group.cjs` 原群组恢复 20 PASS，另有首次搜索引擎标签持久化/追加映射 3 PASS；来源链 `google-image-source-gallery-chain.cjs` 11/11 PASS、跨引擎来源合同 4 组通过。用户 Windows Chrome 跨站真实重搜及浏览器重启后复测仍 NOT_RUN。修复首次实时搜索 engineTabs 持久化缺口；重搜消息携带图库发送标签页 ID，并验证 gallery.html?task= 精确任务身份；仅允许使用仍存活的原任务标签页窗口或已验证图库标签页窗口创建替代群组，过期群组缓存不能单独授权；原群组丢失时在验证窗口中创建替代群组，不移动原任务标签页，保持原任务/原图身份，单引擎失败隔离。图库引擎列表默认切换为“全部·按分组”，仍保留“当前任务”筛选，因此首次已选引擎可重搜，首次未选引擎也可直接追加。基础 HEAD 5bdfd9a86d0aaaf63dcdfe3d603eb79ef34d7b64 CJS 393/393、图库恢复专项测试通过；最终 HEAD f45864a22ae3b3c28d68ff0e2f22696a2c028b61 完整复测待跑；Windows Chrome 实机多引擎重搜 NOT_RUN。
**2026-12-22｜图库 generation 解析跨模块统一及错误作用域隔离（GALLERY-GENERATION-CANONICAL-CROSS-MODULE-02）**：第二轮交叉审查发现首轮仅修复统一管理器仍不够：图库重搜队列、background retry validator、gallery UI parser、gallery-quality storage fence 都仍以宽松 `Number(value)` 解析，`"017"/"17.0"/"1e3"/"+17"/空白包裹/"-0"` 可折叠到同一代次；重搜队列还会把非法 scope 当 task-wide，可能误暂停/恢复/取消同 task 的其他代次。现统一图库专用规则为非负安全整数 number 或其规范十进制字符串；保留 `0`、`"0"`、正常数字字符串兼容，拒绝负值及非规范别名。队列控制另区分明确 task-wide scope（undefined/null/空串/boolean，沿用现有行为）与 malformed generation：非法 scope 不再扩散成 task-wide 操作；入队、pause/resume、cancelPending/cancel 和 waitForIdle 均有 fail-closed 处理。测试扩展覆盖管理器、队列、background resolver、gallery UI parser、gallery-quality storage read/commit 的非规范别名与 task-wide 误操作边界。精确 Blob：scheduler `72ad969052006be630f2f93f49b4e9c7ae4b608b`；global manager CJS `ec07c58d937c9191da977caa8a2ca45a640306b4`；queue `fe35bf26b0d8f509d121f33a32a3a34fffd526a0`；background `5ee3e35143efa909de58855737f8b339404eae47`；gallery UI `5671e2f56e17b430d8b8728fd2eab06b406f7d3e`；gallery quality `348e6741c4316ed71a64e73fd15fdd11c342b002`；queue CJS `a5d807d6d8f21f9f050d4310c584c2adb91fe657`；gallery retry-generation CJS `c1f0949543dbdefa3a0ab0db302bbe8d0cde6aa8`。Guard 源码及活动测试 pins 已同步；当前 SOURCE_PATCHED / TEST_ADDED / GUARD_PINNED / RUN_PENDING，尚未把新 HEAD 的原生 Node、全量 CJS、Guard、Chromium 记为 PASS。
**2026-12-22｜统一引擎管理器 generation 字符串规范化碰撞（ENGINE-GENERATION-CANONICAL-01）**：源码审查发现 `hasGeneration()` 仅用 `Number.isSafeInteger(Number(generation))` 接受字符串，再由 `taskKey` 转成数值；因此 `"17"`、`"017"`、`"17.0"`、`"1e3"`、`"+17"`、空白包裹数字和 `"-0"` 等非规范写法可能被折叠成相同任务/代次键，破坏 generation 精确身份隔离。生产修复保留 number 安全整数和规范十进制字符串兼容，要求字符串满足 `String(Number(value))===value` 且数值为安全整数；不再 trim 或宽松解析。既有 `tests/global-search-task-manager.cjs` 的 malformed generation 矩阵新增上述 8 类别名反例，任务入队与动态 group 两个入口均必须拒绝；原数字字符串 `"17"` 兼容及 number 0 的身份隔离保持。精确 Blob：scheduler `72ad969052006be630f2f93f49b4e9c7ae4b608b`；CJS `ec07c58d937c9191da977caa8a2ca45a640306b4`；Guard `02acd21c91c7e72cf8a64eef7c0c15a6fa856927`。当前状态 SOURCE_PATCHED / TEST_ADDED / GUARD_PINNED / RUN_PENDING；尚未把原生 Node、全量 CJS、Guard 或 Chromium 复测记为 PASS。
**2026-12-21｜I06 引擎管理 DOM 回归精确 Blob 授权修复（I06-ENGINE-MATRIX-DOM-PIN-01）**：Run `50772908327` 的下载专项功能回归、Chromium 真实 fixture 与 Python Guard self-test 均通过，Full V4 Guard 最终因 `tests/v4-builtin-management-dom.py` 的活动回归身份 pin 仍指向旧 Blob `6b27921d…`，而分支当前实际 Blob 为 `01407bd0…`，拒绝准入。已只更新 Guard 中该测试的 `after` 与 `test_blob` 精确授权，保留 `before` 历史基线及 I06 OPEN 状态；105 引擎矩阵一致性测试内容不作放宽。
**2026-12-21｜Native Host 文件选择授权改为一次性消费（NATIVE-PICKER-ARM-ONESHOT-01）**：`Select()` 原先检查 `DialogArmed` 后直接调用 UI Automation，但成功或失败后均未消费授权；在同一 session 的重复 `select` 请求下，旧的对话框快照仍可再次使用，可能对同一个/后续新弹出的 Chrome 文件窗口重复执行 Open。现于任何 UIA 操作前把 session 的 `DialogArmed` 置 false 并写回；重试必须显式重新 `arm`，重新取得新窗口句柄快照。增加 C# runtime self-test 与 CJS 合同顺序断言，Guard Program/测试 pin 同步。该修复待 Windows Runner 编译、自检及真实 Chrome 集成复测。
**2026-12-21｜Native Host 临时目录重解析点与清理越界防护（NATIVE-TEMP-REPARSE-CLEANUP-01）**：生产 `Program.cs` 启动时原先直接 `Directory.CreateDirectory(TempRoot)` 并遍历整个 Temp 目录删除所有超过 TTL 的文件；若 `LocalAppData\\JingSou`、`NativeHost` 或 `Temp` 被 junction/reparse point 替换，宿主可能把外部目录当作自己的缓存；同时旧清理逻辑没有文件名归属过滤，可能删除目录内无关文件。现在逐层创建并拒绝每一级应用目录的 `FileAttributes.ReparsePoint`，Begin 前重新验证路径；清理仅允许 32 位随机 GUID 命名且后缀为 host 支持图片/part 的文件，并跳过 reparse/directory 条目。Windows `--self-test` 新增根目录 junction、嵌套 junction、无关旧文件保留与 host-owned 过期文件清理验证；CJS 合同测试和 Guard Program/测试 Blob pin 已同步。该项待新 Windows Runner 的真实 self-test 与协议回归证明。
**2026-12-21｜Gallery close/reopen 失败原因精确暴露（GALLERY-CLOSE-REOPEN-ERROR-TRACE-01）**：现行 12 场景回归已从测试参数同名冲突修复到真实执行，但失败输出只显示 `[true,false]`，无法区分事件处理器异常与状态回滚断言。将测试夹具保留原预期，并输出捕获到的具体异常消息，便于下一轮按真实失败修复，不屏蔽错误或降低断言。
**2026-12-21｜本地输入自动上传回归按显式兼容授权校正（SEARCH-OPTIN-MEMORY-EXPECTATION-01）**：`main-v4-search-never-auto-download.cjs` 原断言在 `trustedVisualUpload=false` 时仍要求每个本地输入触发内存上传，与生产 `shouldAutoUploadLocalImage` 的显式授权门禁相矛盾。将 live/batch 及单引擎重试断言改为只有 `local && trustedVisualUpload` 时才允许调用内存上传；磁盘/下载调用仍严格为 0，未放宽来源身份、就绪确认或失败隔离断言。
**2026-12-21｜历史语义复核依赖 Blob 证据纠偏（SEMANTIC-DEPENDENCY-BLOB-RECONCILE-01）**：完整 CJS 报告定位到 `main-v4-admission-evidence.cjs` 对历史语义依赖的精确校验失败：`tests/main-v4-retry-final-write-fence.cjs` 在记录的 `historical_commit=f3b3a646…`（树 `3d0b8d5a…`）中的真实 Blob 为 `ad9c3e…`，而三条语义复核依赖记录误写为 `e96c4f…`。同一文件在 CI Run 48451825723 的 HEAD `bcc7c910…` 也核实为 `ad9c3e…`。现仅纠正 consolidated semantic review 中三处依赖 Blob；保留历史 commit、CI run、原始日志 SHA、语义状态及宿主状态，不把修正等同于新语义通过。
**2026-12-21｜Gallery close/reopen 回归夹具作用域修复（GALLERY-CLOSE-REOPEN-FIXTURE-SCOPE-01）**：12 个关闭/重开、代次别名和异常回滚场景此前均在执行前因测试参数 `galleryTabs` 与生产片段内同名声明冲突而失败；现将注入参数改名为 `galleryTabsFixture`，并把生产片段 Map 初始化绑定到该夹具，保留原断言，不更改生产逻辑或降低验收标准。
**2026-12-21｜m-nine-gap 真实 gallery generation helper 显式注入（M9-GALLERY-GENERATION-FIXTURE-01）**：Run 50715830091 的 CJS 差分中 `m-nine-gap.cjs` 在执行实际 `handleStorageUpdate` 片段时报告 `ReferenceError: galleryGenerationValue is not defined`。生产 helper 位于 `gallery.js` 顶层；测试原先依赖大段 prefix 的隐式声明，VM 片段拼接边界不够明确。现在在同一 VM context 中先显式提取并执行 `galleryGenerationValue` 的真实源码，再执行原始 prefix 和被测 handler；不复制 helper、不 mock 逻辑、不更改生产行为。待新 HEAD CJS 复测。
**2026-12-21｜主准入历史 merge tree 回归的 Git 对象显式取回（ADMISSION-HISTORICAL-TREE-FETCH-01）**：Run 50715830091 的完整 CJS 差分报告在 `tests/main-v4-admission-evidence.cjs` 失败，错误为 `git rev-parse d97475a14f8f229fc3028cb065fbe659b29568bc^{tree}` 找不到对象。GitHub API 确认该 SHA 是真实已签名历史 merge commit，tree 为 `1cc1a30e30bd01709ea3b94d0b306f5641bc1909`；当前 workflow 的完整 checkout 与所有分支 refs 不保证该 merge commit 可达。修复在 Guard/self-test 前显式 `git fetch --no-tags origin <exact-commit-sha>`，保留真实 tree 验证，不跳过、不 mock、不改写历史比较。待新 HEAD CJS 与 Guard 复测。
**2026-12-21｜CJS 真实依赖装配与历史回归合同修订（CJS-FIXTURE-CONTEXT-03）**：补齐图库动作回归中的 `syncPageCollectionResume`，关闭/重开测试中的来源清洗和重试组清理上下文，Writer/Live failure 测试的真实 sanitizer，Search retry 的 generation helper；补齐下载审计的磁盘存在性基线、图库关闭事件的代次字段，以及 historical admission snapshot 的精确 commit fetch。旧历史断言已按当前统一引擎管理器与图库按钮真实文案更新，不放宽产品门禁。所有活动测试 Blob pins 同步到新内容，等待 Runner 证据。
**2026-12-21｜自定义引擎管理器同步门禁修复（CUSTOM-DISPATCH-SYNC-GATE-01）**：`openCustomReverseSearches` 将 Promise 型 `options.isCurrent` 当同步布尔值比较，导致管理器层错误判定任务失效。管理器层现在只做同步 gallery group membership 检查；异步 `options.isCurrent` 继续由每个 Worker 的 `groupCurrent`/`ownerCurrent` 在派发前、上传前和结果回调前 await 检查，避免把 Promise 误判成 false，也避免管理器 callback 同步化。同步更新 `background.js` Guard Blob pin。
**2026-12-21｜下载专项 workflow 授权 Blob 同步（DOWNLOAD-WORKFLOW-GUARD-PIN-01）**：真实 Runner 的下载证据测试已全部通过，Full V4 Guard 随后阻断，精确指出 `.github/workflows/download-evidence-consistency.yml` 的授权 Blob 仍为 `451d5755…`，当前实际为 `e291a789…`。已将 Guard 中唯一对应 pin 更新到当前 workflow Blob；未改变 workflow 触发器或准入条件。
**2026-12-21｜CJS 测试夹具第二轮闭环与 Worker 取消隔离（CJS-FIXTURE-CONTEXT-02）**：Runner 日志进一步定位到测试装配遗漏：下载上下文夹具未提供 `readGalleryDownloadEvidence`/`navigator.locks`，上传重放夹具未注入 `globalSearchManager`，学习采集夹具漏掉 `cancelledInitialSearchKeys`，分页失败 fixture 的迟到任务漏掉 `createdAt`，图库重试 fixture 的失败路径缺 `taskId`；均已补齐并同步 Guard pins。`main-v4-live-publish-generation.cjs` 的源码拼接换行转义也已改为真实换行。另有一项生产问题已修复：`collectBatchImage` 的 `managerIsCancelled` 原先在 Worker 外层闭包中未定义，现在按 Worker 显式传递取消回调，避免并发任务在启动阶段抛 ReferenceError。上述改动等待同 HEAD Runner 验证。
**2026-12-21｜批量采集 Worker 取消信号作用域修复（BATCH-WORKER-CANCEL-SCOPE-01）**：完整 CJS 回归中，`collectBatchImage` 的任务级 `isCurrent()` 闭包引用了未定义的 `managerIsCancelled`，导致每个 Worker 在启动时抛出 `ReferenceError`，并遮蔽真实的持久化失败/注册表变更断言。将管理器取消函数作为显式参数传入 `isCurrent(managerCancelled)`，每个 Worker 只读取自己所属的 manager cancellation closure，避免并发 Worker 之间共享可变取消状态；同步更新生产 `background.js` Guard Blob pin。
**2026-12-21｜下载账本十进制代次规范化正则修复（DOWNLOAD-LEDGER-GENERATION-REGEX-01）**：真实 Runner 的原子下载证据回归中，`download-ledger.js` 将 legacy 十进制字符串 `taskCreatedAt` 与数字代次比较时返回 `VERIFICATION_IDENTITY_MISMATCH`。根因是十进制数字正则把 `\d` 双重转义，实际匹配字面反斜杠而非数字。已改为单层 `\d`，只规范化正整数安全整数；其他身份字段仍按原规则严格比较。
**2026-12-21｜全量 CJS Runner 失败的测试装配修复（CJS-FIXTURE-CONTEXT-01）**：同一 HEAD 的完整 CJS 差异回归显示 147 项通过、26 项失败；日志表明多项不是生产行为失败，而是测试抽取真实函数时遗漏生产依赖或构造参数错位。已修正测试夹具中的图库代次 helper、批量管理器调度上下文、上传分类 helper、`initialSearchKey`、图库来源清洗 helper、任务 `createdAt`，并修复 `searchSelected` 测试损坏的 `new Function` 参数列表及 Google 来源表达式空白断言。相关 Guard Blob pins 已同步到当前修订。修订仍须由新 Runner 验证，不能计作 PASS。
**2026-12-21｜SHA 合并组保留多来源结果身份（QUALITY-RESULT-PROVENANCE-30）**：第二轮数据链交叉审查发现 `logicalKey` 为同任务/代次下相同 SHA-256 合并不同 `resultId`，但 summary 只保留首条 `resultId`，attempt 与 CSV 每行也复用 group.resultId，导致字节去重后来源结果关联丢失。修复为 group.resultIds 去重集合 + 每个 attempt 独立 resultId；CSV/JSON 每行输出对应 attempt 的 resultId，并附组内 resultIds；导出 schema 版本提升到 1.19.29。新增跨结果 ID 合并仍保留逐次来源关联的回归断言。
**2026-12-21｜下载账本双迁移标记回归对齐（DOWNLOAD-MIGRATION-MARKERS-29）**：新加的旧零代次规范化使用独立 marker，原迁移幂等测试仍把 meta 记录数固定为 1，造成测试与合法新迁移状态不一致。已改为断言 legacy snapshot 与 generation normalization 两个精确 marker 均存在，而不是仅按数量判断；保留删除后再次 migrate 不复活记录的原断言。
**2026-12-21｜下载生产者不再写入伪造代次零（DOWNLOAD-PRODUCER-27）**：第二轮沿真实生产链追到 `background.js`：`downloadTaskGeneration` 将“字段缺失”和“显式无效值”都折叠成 0，随后 `queuedAudit` 无条件持久化 `taskCreatedAt:0`；这与 `quality-core.js` 的规则“缺字段才是 legacy，显式 0 是 malformed”冲突。修复生产者：缺字段返回 legacy 0 但在账本中不写代次字段；正安全整数/规范数字字符串写入规范数值；显式 malformed 值在下载提交前 fail-closed，不触发浏览器下载。补充原子下载集成测试：legacy 不落 0、malformed 单项隔离不拖累其他下载。
**2026-12-21｜下载代次边界按生产数据契约收紧（DOWNLOAD-GENERATION-BOUNDARY-26）**：第三轮故障注入暴露上一版将显式 `taskCreatedAt:0` 也接受为 legacy，与当前 Guard/质量历史测试的 fail-closed 约定冲突。现恢复明确规则：字段缺失才是 legacy generation 0；显式正安全整数及规范数字字符串有效；显式 0、空值、空白字符串、布尔值、非整数和越界值均隔离为 malformed。保留核验结果字段存在性：旧记录缺字段时不伪造 0；显式 0 不得冒充旧记录。修正对应反例，保留数字字符串与数值型相同代次归一化。
**2026-12-21｜下载身份解析器结构回归修正（QUALITY-ID-PARSER-25）**：第三轮语法与旧新差分审查发现上一轮自动修正 `validDownloadId` 时把字符串规范化放进了条件块，导致数值 ID 路径失去 return，函数边界也错位；同时 taskGeneration 正则仍为双反斜杠。已恢复完整 ID 规范化函数与单反斜杠十进制正则，并移除字符串 trim，严格拒绝空白包裹的非规范代次；修复测试文件残留的字面量换行转义。需在新 HEAD 重新跑完整 CJS、质量核验、Guard；文本检查不是执行通过。
**2026-12-21｜质量测试 CommonJS 顶层绑定冲突预防（QUALITY-TEST-CJS-SCOPE-23）**：第二轮语法/装载交叉检查发现新增的摘要投影反例使用顶层 `const module`，会与 Node CommonJS 包装器注入的 `module` 参数重声明冲突。改为 `qualityModule`，保持测试在 CommonJS 环境可加载；该修复先纳入本轮同批回归，不以源码提交成功视为测试通过。
**2026-12-21｜下载尝试视图保留代次有效性（DOWNLOAD-GENERATION-PROJECTION-22）**：第二轮交叉审查发现虽然逻辑分组已隔离 malformed `taskCreatedAt`，但质量摘要 attempts 仍用 `num()` 将任意非法字符串强制显示为 0，造成“隔离身份”与“展示为 legacy”不一致。改为输出同一 `taskGeneration()` 规范化结果：缺失/合法 legacy 0/正整数/数字字符串分别保留其定义，非法值输出 null；新增摘要投影反例，防止诊断/CSV 误报代次。
**2026-12-21｜下载核验旧记录代次字段精确保留与真实 Helper 回归（DOWNLOAD-GENERATION-READBACK-21）**：Run 50706406541 / UI Job 156466803614 在 R13 25/25 后，真实质量核验记录读回空数组。根因：测试使用没有 `taskCreatedAt` 的旧下载记录；`quality-core.js` 把字段缺失强制写成数值 0；`download-ledger.js` 的 `putCheck` 对 attempt 与 check 执行精确身份比较，0 与字段缺失不相等，拒绝保存。修复为按原始字段是否存在保留身份：旧记录继续缺字段，真实 producer 写入的 legacy 0 继续保留 0；合法数字字符串代次按现行 producer 规则规范化，其他 malformed 值隔离并返回 inconclusive。同步将 batch control test 改为提取生产 `isBatchTaskGeneration`，不再复制本地 stub。新 HEAD 需重跑真实 Chromium IndexedDB 读回和 Full Guard。
**2026-12-21｜下载 SHA 身份分组与历史磁盘状态语义校正（DOWNLOAD-HASH-AND-DISK-HISTORY-01）**：`quality-core.js` 的 SHA-256 逻辑分组键错误地额外绑定 `resultId`，导致同一任务/代次内字节完全相同的下载记录因展示 ID 变化而分裂；现改为按 SHA-256 + taskId + generation 分组，仍隔离不同任务/代次与不同哈希。磁盘文件后续删除/存在性未知不应伪造“历史验证失败”：保留当时的 `verified-pass` 收据，同时输出 `currentDiskStatus=missing|unknown`，并让当前 `group.verified=false`，避免把历史字节证明冒充当前磁盘存在。对应测试从要求把历史 receipt 降级为 inconclusive，改为分别验证历史状态与当前磁盘状态。另修正批量控制隔离测试：实际 `controlBatchTask` 明确要求 `createdAt`，测试片段未注入 `isBatchTaskGeneration` 且错误地允许 legacy 无代次消息；现在提供真实 helper 等价实现，并断言缺失代次必须 fail-closed。
**2026-12-21｜照片核验队列运行态退出租约修复（PHOTO-LEASE-RELEASE-02）**：`m150-photo-batch-recovery.cjs` 的前三项 owner-scoped 恢复断言通过后，暂停当前新 batch 仍因 `PERSISTENT_QUEUE_LEASE_HELD` 失败。根因是 `photoBatchQueueUpsert` 在目标状态为 paused/done 时把 workerId 传为 null，队列因此无法确认当前运行 worker 对 lease 的释放权。现在所有状态转换都提交当前 tab 的 `photoVerifyWorkerId`；队列 `make()` 只在目标状态 running 时保留 lease，其他状态仍将 workerId 清空。必须以新 HEAD 重新跑 M150 与完整队列回归。
**2026-12-21｜R13 DOM Playwright 生命周期与活动测试 Blob 同步（R13-PLAYWRIGHT-SCOPE-01）**：旧 Runner 在 `tests/v4-r13-extraction-dom.py` 的前 11 项浏览器断言通过后，退出 `with sync_playwright()`，却在上下文外继续调用 `page.set_content()`，导致 `Event loop is closed`。将 OG/JSON-LD、Shadow DOM、同源 iframe 测试段收回同一 Playwright 生命周期；保留实际 DOM/iframe 检查，不用静态断言替代。另将 `main-v4-concurrent-engine-recovery.cjs` 当前测试 Blob 更新到真实 SHA `cbc6dcfa2735981279d1b5ebc471e283465637f2`，只改活动 current-tree replay 映射，历史语义/RAW 证据不动。
**2026-12-21｜V4-ABCD-R6 CI 外部文件依赖隔离（V4-ABCD-R6-CI-EXTERNAL-INPUT-01）**：下载专项与主准入在 `tests/v4-abcd-r6.cjs` 的首个来源清单断言失败，唯一原因是该历史测试硬编码读取 runner 不存在的 `/mnt/data/Image Max URL.js`。改为仅当用户提供的 `IMU_SOURCE` 或原路径实际存在时才执行 SHA-256 与 19 条行号/来源主机校验；缺失时明确输出 `SKIP`，其余 Pexels/Pixabay 规则、分页、来源 peer、高清候选隔离、masonry 和差分测试继续完整运行。该外部文件的来源行证据仍为未验证，不会被算作 PASS。
**2026-12-21｜PR #102 队列租约恢复与准入测试基线同步（QUEUE-RECOVERY-SCOPE-01）**：基于 HEAD `60707d97bb311d75b78192e946f9b63360aa85c5` 的真实 Runner 失败证据，`m150-photo-batch-recovery.cjs` 在恢复同任务旧照片核验 lease 时触发 `PERSISTENT_QUEUE_LEASE_HELD`。新增 owner/kind/id-prefix 限定的 `recoverOwner` 原子恢复接口，图库仅在持有任务照片核验互斥锁时恢复 `batch:photo-verify:` 记录，并补测同任务其他 batch 与其他任务不被中断。`r15-s61-s63-persistence-fence.cjs` 的 VM 片段未包含 background 顶层 `globalManagerSettingsReady`，补齐测试上下文 Promise。`main-v4-batch-engine-dedup.cjs` 的源码定位锚点与生产 `searchEngine(engine, options)` 签名脱节，改为当前签名；准入工作流将 PR HEAD 证据绑定改为仅取 `github.event.pull_request.head.sha`。活动 current-test identity 的四条映射更新到当前测试 Blob `2b9b5650c9e23ed829ba27367b06b6772fdbed3a`，历史语义依赖和 RAW 回放未改。修复尚未取得新 HEAD Runner 复测，不宣称 PASS。
**2026-12-20｜Windows Native Host 安装回滚夹具退出码传播修复（WIN-HOST-INSTALL-EXITCODE-FIX-05）**：Windows Runner Run `50656775186` 的 Native Host source contract 101 assertions、self-test、framed protocol 30 assertions、uninstall safety 25 assertions均 PASS；install safety 在首次成功安装路径触发 `HOST_BUILD_FAILED`。根因是测试用 PowerShell `dotnet` 函数手动写 `$global:LASTEXITCODE` 和父作用域变量，未模拟原生 dotnet 进程退出码，安装脚本因此读到陈旧值；现由 mock 在完成 staging exe 写入后执行 `cmd /c exit <configured-code>`，让安装脚本读取真实 native-process `$LASTEXITCODE`，保留后续构建失败/注册表写失败回滚断言，不放宽安装器。必须在新的 Windows Runner 重跑全部安装/回滚场景后才能记 PASS。
**2026-12-20｜HD 候选对话框测试依赖顺序修正（HD-DIALOG-IDENTITY-DEPENDENCY-04）**：Run `50656775186` 的 30 项图库操作/批量范围 DOM 检查均 PASS；HD 详情弹窗测试在点击后捕获 `JingSouIdentity unavailable` 与 `JingSouGalleryQuality is not defined`，根因是离线测试夹具先加载 `gallery-hd-rules.js` / `gallery-quality.js`，却未先加载 `identity.js`，导致 gallery-quality 初始化失败、对话框未创建。本次按真实生产依赖顺序加载 `identity.js` → `gallery-quality.js` → `gallery-hd-rules.js`，保留零权限请求与 4 候选链接断言，不放宽验收。
**2026-12-20｜Full V4 Guard 新增源文件授权与高清候选 DOM 失败诊断（V4-GUARD-AUTHZ-AND-HD-DIALOG-DIAG-03）**：PR Run `50656144533` 的 Node 跨模块、Chromium 页面提取和 Python Guard self-test 均 PASS；Full V4 source admission 因本批新增 `diagnostics.js` 与 `tests/wf-hd-batch-resume.cjs` 仅加 supplemental pins、未登记为 AUTHORIZED source deltas 而失败，现补齐 before/after/test evidence 授权，不删除 pin。相同 Run 的 UI DOM 检查在 HD details 断言失败：本地候选按钮显示 4 个候选、权限请求为 0，但点击后 DOM anchor 数为 0；本次为第二个 Chromium page 增加 pageerror、dialog existence/text 的诊断输出，不把 0 links 改判通过。
**2026-12-20｜主准入 Chromium/CJS 失败链二次收敛（V4-ADMISSION-CHROMIUM-CJS-TRIAGE-02）**：Run `50654272269` 绑定旧 HEAD `16495206aa5de4ab5530123953c0f9aa04263265`。Windows Native Host CI 编译、自检、协议 30 assertions、卸载安全 25 assertions均 PASS；历史 Alpha4 replay PASS。Full CJS differential report `349/393 PASS、44 FAIL`（5 个同测试新失败、9 个变更测试失败、30 个新增测试失败），`Require no missing or failed CJS cases` 正确 BLOCK；报告归档在 Artifact `17377253621`，不能将 349/393 记为通过。首个跨模块 step 4 的明确失败是 `diagnostic-bugchain.cjs`：diagnostics UI 未显示模型已计算的 `estimatedDistinctFailureRecords` 与 `latestOperationFailureRecords`；本次补齐历史去重估算与本次操作故障数显示。`v4-n01-n06.cjs` 对 manifest 的 optional permission 预期漏掉 Native Host 所需的 `nativeMessaging`，现精确纳入并断言它仍不属于 required permissions。Chromium step 28 的 `v4-r13-extraction-dom.py` 将 `extractPageImages` 的注入函数切片到后续 `});`，产生 `Unexpected token '}'`；现改用真实函数闭合边界。step 31 的下载核验测试在下载账本异步水合前就触发文件 change，导致 `finishDecode` 未创建；现等待 UI 显示两条 durable 下载记录后再交互。`wf-hd-batch-resume.cjs` 的 expected 对象漏了生产接口显式返回的三个 nullable metrics（coverage/edge/jointColor），现同步断言。`v4-feedback-r14.cjs` 的模拟执行仍返回 error，本次仅增加测试侧错误码捕获以便定位，不把它改判 PASS。主准入 step 34 的 I01–I12 仍 STATUS_NOT_PASS；Full V4 release/cleanup/functional acceptance 继续 BLOCKED。
**2026-12-20｜UI DOM 回归夹具语法与 Playwright 证据目录 job 归属修复（UI-DOM-FIXTURE-ENV-SCOPE-01）**：本记录绑定 HEAD `7a8d1dc3b58dbd3ee63320fdd7cefc4b26b01c6b`。PR Run `50653937942` 的七界面离线 DOM job 中，原有 Python allowlist `20/20 PASS`（包含 `tests/v4-version-identity.py` 对 optional `nativeMessaging` 的更新）；随后 `tests/host-scope-icon-dom.py` 在第 22 行因把 `el=>...` 直接写成 Python 表达式而触发 SyntaxError，现改为传给 Playwright 的 JS 字符串并覆盖全部四个调用点。相同 Run 的 download-evidence job 在 Playwright Chromium 安装完成后因 `mkdir -p "$JINGSOU_UI_EVIDENCE"` 被插入到没有该 job-level 环境变量的 download-evidence job 而失败；现移除错误位置并将目录创建移动到定义 `JINGSOU_UI_EVIDENCE` 的 `full-v4-ui-dom-regression` job。Artifact 路径对齐后，UI evidence Artifact `17377043599` 已成功上传，SHA-256 `8b2a5f062b09313a12da13e7ad2196940ed61770e6a4ed8645237168cd85100e`，保留期至 2027-01-03；其中 20/20 Python DOM 汇总报告可追溯。该 Run 的 full Chromium extraction 与 Full V4 source admission 因前置 Playwright setup 失败而 SKIPPED，不记 PASS。
**2026-12-20｜CI 工作流语法与证据链集中修复（WORKFLOW-ACTIONLINT-AND-UI-EVIDENCE-01）**：本记录证据绑定旧 HEAD `00ce58b677d2239ad7f524136df0abe95616b5b4`，后续源码修复须在新 HEAD 重新执行。actionlint Push Run `50653414487` 与 PR Run `50653418687` 均 SUCCESS，确认修复 actionlint 下载 URL 的 Shell 变量未展开、job-level `runner.temp` 非法 context，以及 Native Host PowerShell YAML 标量解析错误。Download evidence PR Run `50653418665`：12 组 Node 跨模块回归 PASS，原生 Chromium 页面提取/详情/分页/图库来源链 PASS，Python Guard `py_compile` 与 `--self-test` PASS；Full V4 source admission 明确失败于 Guard 对 `.github/workflows/workflow-syntax-audit.yml` 的 supplemental Blob pin 过期（expected `dc1dd0a3d7bac040bd411dca72c998916287f5b7` / actual `ce55ba023c77c02c26d296143ad0c3d9f9a55d2c`），现同步修正。七界面离线 DOM 工作流失败于 `tests/v4-version-identity.py`：当前 manifest 已按 Native Host 合同将 `nativeMessaging` 作为唯一 optional permission，但历史版本身份测试未纳入该合法权限；本次仅扩展精确预期并继续断言它不进入 required permissions。另发现 `JINGSOU_UI_EVIDENCE` 指向 workspace，但 Artifact 仍上传旧 Runner Temp 路径，导致 UI evidence 未上传；本次统一目录并加入 Python DOM JSON 报告归档。`tests/wf-hd-background-dom.py` 实际 Blob `be30b2604b17636057da6f8da3dd5c440fa6b4fa` 与 Guard pin 一致；Native Host install safety test Blob `ca97edb07365569b967c009e08232d148f808945` 与 Guard 授权一致。以上为 CI/静态/离线 Chromium 证据，不是 Windows Chrome 用户主机验收或 UI-01—07 视觉 PASS；主 admission run `50653418670` 仍 pending / Jobs=[]，不作通过。PR #102 继续 OPEN / DRAFT / TEST-ONLY；无真实子代理 spawn 能力，本批单 Agent 执行，未虚报并行。
**测试包准备｜PRIVATE-TEST-ONLY-ARCHIVE-01**：在 Node 20 定向回归与完整 V4 Guard HEAD admission PASS 后，接入现有 `tools/build_alpha.py` + `tests/build-archive-identity.py`，从精确 `HEAD`、固定 SOURCE baseline `958b006b004d6ff05dde6dcc06ba3e6295ca626b` 构建 `JingSou-V4.0.0.28-TEST-ONLY.zip`，验证 runtime 文件集、依赖引用、ZIP CRC、逐文件字节回读、manifest 版本和 BUILD-IDENTITY；仅上传 14 天私有 Actions artifact，明确 host_acceptance/remote_sync/independent_review NOT_RUN、license_review BLOCKED for public distribution，不发布 CRX/Release。PR Run `50632542241` SUCCESS：artifact ID `17368184688`（14 天保留），包名 `JingSou-V4.0.0.28-TEST-ONLY-6b33d088e46c9eb01c7a9f11e251bb7707c228f8`；archive SHA-256 `ae53a48a0fc484d28ac4e3bf89f571290e9a38f43ee27ab4fe246ebe8e77dcb0`，9,026,099 bytes，206 runtime files，163 reference checks，ZIP CRC/逐文件字节回读 PASS，独立 `build-archive-identity.py` PASS，`publish: NOT_PUBLISHED`。source commit `6b33d088e46c9eb01c7a9f11e251bb7707c228f8` 的 source tree `2768cf13ac26e595b756d468dced2a1b442b0207` 与该 PR HEAD 的 runtime tree 一致；host_acceptance/remote_sync/independent_review NOT_RUN，license_review BLOCKED for public distribution。workflow Blob `8096117883a0e387f74072ad8f81d3ad16a1673a`；Guard pin Blob `b5a0a2849def44a174d3f133e26d36d346f203e0`。

**准入补强｜FULL-GUARD-HEAD-IN-FOCUSED-RUN-01**：下载/事务/恢复 focused workflow 已连续通过 Node 20 与 Guard self-test；为消除主 admission workflow base-branch job 条件导致的 full Guard HEAD NOT_RUN，本轮将既有 `python tools/main_integration_guard.py HEAD` 命令纳入同一 PR focused workflow，并先显式 fetch 三个既有 archive refs。该步骤运行的是现有 full source admission Guard，不新建验收体系；PR Run `50632184625` 已返回完整 Guard HEAD `admission: PASS`；精确 V4 文件 481 项、候选文件 1,053 项、active ledger append_only=true。该回执仅证明源码准入，不代表 functional acceptance。workflow Blob `1e83bc9b173336d8684f5484e9bed2eb0ff14f85`；Guard pin Blob `ad0f37de4a93c3d9211a5d752b7ac73dd496e687`。
**调试补充｜FULL-GUARD-HEAD-IN-FOCUSED-RUN-01**：Run `50632020410` 的 Node 20 / focused regression / Guard self-test 均 PASS，新增 full Guard HEAD 首次执行阻断于 `tests/recovery-gallery-storage.cjs`：该文件在固定 SOURCE 中已有 Blob `7dbeae294818473dd15df5813cfab5bc8e82b13a`，当前提交 Blob 为 `931978e3b22eae6a710e26d72419a235216b5179`，但此前仅有 supplemental pin、缺少 AUTHORIZED before/after 映射。已按真实 SOURCE 与当前 Tree 补齐该测试文件的精确授权，并将其自身作为回归 Blob；没有改动测试内容或放宽校验。Guard Blob `ac9e127add8a052b53587b8150de0ab23e9a43e7`。PR Run `50632184625` 已通过完整路径/Blob/ledger 差分；`functional_acceptance: NOT_RUN`、`cleanup: BLOCKED`、`release: BLOCKED` 仍按 Guard 输出保留。
**复核结论｜FULL-GUARD-HEAD-IN-FOCUSED-RUN-02（2026-12-20）**：PR #102 最新核验 HEAD `b7f4ca1c49e1ffcbc568a7222fb47ca06fcaa24b`。该 HEAD 的 `Download evidence consistency regression` Run `50632179144`（push）及 `50632184625`（pull_request）均 SUCCESS；push Run 的 12 个业务/Guard 步骤全部 PASS，其中第 12 步 `Full V4 source admission Guard` 成功执行 `python tools/main_integration_guard.py HEAD`，已补齐此前 full Guard HEAD NOT_RUN 的证据缺口。主 `main-v4-initial-admission.yml` 的 Push Run `50632177929` 仍 completed/failure，但 Jobs=0、Artifacts=0；无测试日志，不得归类为测试失败或准入通过。当前主工作流的 Push 触发与历史 `tests/m144-workflow-single-trigger.cjs` / 本台账既有 pull_request-only 约束存在冲突，且 PR 仍为 Draft；不通过盲改业务源码或伪造执行记录处理。主完整准入、多模块原始回放、Windows 原生 Host、真实网站与七界面人工视觉验收仍 NOT_RUN。PR 保持 OPEN / DRAFT / TEST-ONLY；不合并、不生成安装包、不发布。


**调试补充｜DOWNLOAD-CLEANUP-EVIDENCE-JOINT-TEST-HARNESS-02**：Run `50630300793` 的新接入清理联合测试暴露旧 harness 未跟进 quality-manager.js 的 durable refresh 重构：cleanupSignature 读取 `durableAudit` 而夹具只注入 `audit`；refresh 入口由旧 `async function refreshDurableAudit` 改为 single-flight `function refreshDurableAudit` + `refreshDurableAuditOnce`，并对并发请求 coalesce 后再跑一轮。已同步修复夹具变量名、抽取边界和两轮（每轮 initial/latest）快照推进，验证第二个 coalesced request 的较新快照最终胜出；不修改生产清理逻辑。测试 Blob `f83a1f1faeeb3eac3df6e5d458ae4b3fc7d09624`；Guard Blob `0cd5db20746067e8fe1e2b9a96460dddc225d061`。 PR Run `50630979036`：cleanup signature、durable refresh single-flight 回归 PASS；`download-ledger-cleanup-race.cjs` 与 `recovery-gallery-storage.cjs` PASS，恢复/证据回归合计 16 PASS。 Follow-up PR Run `50631559910`（HEAD `0d406973f6acb90f872ab4ebdb5d52650d632b17`）Node 20 focused workflow 1 Job / SUCCESS；所有下载、并发重试、清理竞态、图库恢复测试及 Python Guard self-test 全部 PASS。

**2026-12-20｜下载事件处理器内层 patch 变量遮蔽导致审计更新抛 TDZ（DOWNLOAD-AUDIT-PATCH-TDZ-01）**：原生 Node 20 Run `50630109792` 在 `tests/cross-module-storage-download-regression.cjs` 明确失败：`Cannot access 'patch' before initialization`，账本状态实际保持 `queued`、预期 `completed`。根因是 downloads.onChanged listener 外层 `const patch=extractDownloadDelta(delta)`，异步 IIFE 内又声明 `const patch=evidence.status===undefined?... `；IIFE 内层词法绑定遮蔽外层 patch，导致前面的 `{...patch}` 在 TDZ 中读取自身。**生产修复**：将内层变量改名为 `reconciledPatch`，保留外层事件 patch、当前 DownloadsItem 回读、SUPERSEDED 保护、browserConfirmed 与 reconciliation alarm 行为不变。**回归**：保留现有跨模块原生 Node 事件回读用例，要求旧事件 + 当前浏览器 complete 最终写入 completed、bytesReceived，并防止迟到事件降级。生产 Blob `6dda898a38496cfcd766f1f1bdbd4304d1ce8c86`；Guard Blob `95dec3e3296b745b6ba1fae7daecf91be44f77b2`。PR Run `50630979036` 的 cross-module storage/download regression 与 Python Guard self-test PASS，确认下载事件 `patch` TDZ 修复有效。 Follow-up PR Run `50631559910`（HEAD `0d406973f6acb90f872ab4ebdb5d52650d632b17`）Node 20 focused workflow 1 Job / SUCCESS；所有下载、并发重试、清理竞态、图库恢复测试及 Python Guard self-test 全部 PASS。Windows Chrome 真实 Downloads API 仍 NOT_RUN.

**调试补充｜GALLERY-RETRY-CROSS-ENGINE-SERIAL-LANE-01**：原生 Node 20 Run `50629642482` 在同引擎 reservation 断言之后挂起，根因是并发 fixture 将两个 local-image 任务归类为 upload，但把 upload lane cap 固定为 1；生产调度器按资源保护正确只启动一个上传，fixture 却等待两个同时进入。将该并发压力夹具 upload cap 调为 2，仅用于隔离验证跨引擎 retry lane；生产默认 upload cap 不变，现有 `global-search-task-manager.cjs` 仍验证正式上传资源上限。测试 Blob `cc3ec76732b85dfac870c4e2813d094c7d39929d`；Guard `b5ca898ed2a75a793abce54faafe651a6d400fa6`。


**2026-12-20｜同一图库代次的不同引擎重试被共享 serial lane 错误串行化（GALLERY-RETRY-CROSS-ENGINE-SERIAL-LANE-01）**：根因｜NATIVE_NODE_CI_CONFIRMED：原生 Node 20 Run `50629001749` 的 `tests/main-v4-concurrent-engine-recovery.cjs` 首个 R3.6 用例挂起；任务调度器按 `serialKey` 独占执行，同一图库代次的不同引擎却都使用 `gallery-retry:+groupKey`，导致第二个引擎不能进入 collector，而测试等待两个独立引擎同时进入后才释放首个 gate，形成确定性死锁。该串行键与引擎级任务隔离/并发调度契约冲突；同引擎重复仍由 `reserveGalleryRetry(retryKey,...)` 独立拒绝，图库持久化由 `livePublishQueue` 串行化，故无需跨引擎共享 lane。**生产修复**：将 manager serial key 改为 `gallery-retry:+retryKey`，按 taskId+generation+engineId 隔离执行 lane；不同引擎可并发，同一引擎防重复、任务代次围栏、共享图库提交队列和 group lifecycle 保持不变。**回归**：在原生 Node R3.6 生产集成测试中增加显式 serial-lane 源码契约断言；保留 33 组初始采集/本地上传/完成顺序/混合失败/群组歧义场景，要求两个引擎均进入执行并分别完成。**精确 Blob**：background.js `5be361925205003b394d0354091fc5d1c7bbf9b7`；`tests/main-v4-concurrent-engine-recovery.cjs` `56f47f05b1b94401cea2983ce14d906b45351a68`；Guard `15977bb2a9689ca3c3e390547aa174bdea48595a`。**验证状态**：PR #102 Node 20 Run `50630979036` / Job `156229524027` completed/success；R3.6 33 组初始采集/本地上传/完成顺序/混合失败/群组歧义场景通过，同引擎重复 reservation、完整 checkpointDigest 与 tab/window/group/document 绑定通过；下载链前五组、task-db/batch-generation 回归及 Python Guard syntax/self-test 全部 PASS，Artifacts=0（TEST-ONLY）。测试夹具整改：waitForTabReady 明确将模拟 tab 置为 complete；digestMaterial 与生产 retryCheckpointDigest 的完整字段及顺序一致；run fixture 显式传入 task generation=1000；重复 reservation 断言改为实际错误 GALLERY_RETRY_ALREADY_ACTIVE；并发压力夹具 upload cap=2 仅用于同时验证两个上传重试，生产默认资源上限不变。此 focused Runner 不等于全量 Guard HEAD PASS：main 分支 admission workflow 的 job if 仅允许 integration/v4-convergence，当前 PR 分支不满足，full admission job 未运行，Guard HEAD 仍 NOT_RUN。真实 Chrome 多标签/群组、MV3 Worker 重启和 Windows Host 仍 NOT_RUN；不把离线并发回归替代实机。Skill V1.11.9 / ANTI-START-07/08/11/17、ANTI-FAIL-17/19；NEW_ANTI_PATTERN=NONE。
- **最终回归回执**：Follow-up PR Run `50631559910`（HEAD `0d406973f6acb90f872ab4ebdb5d52650d632b17`）Node 20 focused workflow 1 Job / SUCCESS；所有下载、并发重试、清理竞态、图库恢复测试及 Python Guard self-test 全部 PASS。


**2026-12-20｜持久任务队列所有者无法结束自己的活动租约（PERSISTENT-QUEUE-OWNER-LEASE-RELEASE-01）**：根因｜NATIVE_NODE_CI_CONFIRMED：`persistent-task-queue.js` 的 `upsert()` 将现有 running row 的 `old.workerId` 与 `next.workerId` 比较；但 `make()` 对 cancelled/done/paused/interrupted/failed 等非-running 状态按 schema 正确写入 `next.workerId=null`，导致原租约所有者也被误判为另一 worker，正常终止/取消被 `PERSISTENT_QUEUE_LEASE_HELD` 拒绝。**生产修复**：租约所有权改为比较现有 `old.workerId` 与本次调用者传入的 `workerId`；只有不同 worker 才被拒绝，原 worker 可以正常结束并清空 lease。recover() 的 stale-worker 回收、interrupted 用户动作门禁、explicitBatchRetry 和 generation conflict 围栏均保留。**回归**：`tests/recovery-gallery-storage.cjs` 新增 foreign worker 不得取消 worker-b 的活动租约、worker-b 自己可以取消并将 workerId 清空的断言，同时保留 cancelled retry 及 createdAt 冲突检查。**精确 Blob**：`persistent-task-queue.js` `04638a038f93751ae12d4c6b46b9ff29067d90c9`；`tests/recovery-gallery-storage.cjs` `931978e3b22eae6a710e26d72419a235216b5179`；Guard `15977bb2a9689ca3c3e390547aa174bdea48595a`。**验证状态**：PR #102 Node 20 Run `50630979036` / Job `156229524027` completed/success；step 4 cross-module storage/download regression、step 10 download cleanup race + recovery gallery storage（3 个 CJS）、其他下载账本/原图 SHA/磁盘回读/task-db/batch generation 回归及 Python Guard syntax/self-test 全部 PASS；Artifacts=0（TEST-ONLY）。Run 不是 full Guard HEAD admission；main 分支 admission job if 仍只允许 integration/v4-convergence，PR #102 当前分支不满足，full Guard HEAD 仍 NOT_RUN。Chrome 真实 IndexedDB/Downloads API 与 Windows 文件落盘、删除、重命名、SHA 对照仍 NOT_RUN；PR #102 保持 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布。



**2026-12-20｜质量历史将过期的 fileExists 快照误作当前磁盘证明（DOWNLOAD-QUALITY-HISTORY-LIVE-DISK-01）**：根因｜STATIC_PROVEN：任务恢复中心已做实时回读，但图库质量历史页仍直接从 IndexedDB 读取旧 `fileExists=true`；用户在核验后移动/删除文件时，质量页可能继续以“本地 SHA 与原图一致”描述当前文件，且失败/未查询记录可能沿用旧存在状态。**生产整改**：新增 `download-disk-evidence.js`，质量历史刷新只对最近 50 条 completed attempt 并发上限 6 回读 Chrome DownloadsItem；仅当前条目仍 complete 且 exists 为布尔值时，才在下载账本锁内复核 attempt 身份并写回当前磁盘状态/时间；generation、结果、引擎、字节或 SHA 基线变化时拒绝陈旧回写；查询失败、非终态、身份变化及窗口外记录在本次质量视图显示 unknown，不把历史 true 冒充当前存在。历史 SHA/质量回执保留，但 UI 明确区分当前文件状态与历史核验结果。**回归**：`tests/download-disk-evidence.cjs` 覆盖 50 条窗口、并发 6、存在/缺失、查询失败、任务代次竞争和权威账本写回；加入 PR admission workflow。**精确 Blob**：gallery.html `a91d3bfa0aba7bd9d89b33510abae0a23aaa973b` → `153f93447e496b08c00102dff939f294f6ea5241`；quality-manager.js `eb69b5e01adec250a02b97c9043c2599af5c4da5` → `71309b0ee8aad7c6ef584327bd133e6513155973`；quality-core.js `220913937e71f938270a7c75a4f70b931fc81149` → `e9f68ce64378a571f40fceb532e7865d5de044b1`；quality-core CJS `decaa63cf8e78058841afaf922601702346cfd08` → `8118fe0904f6fa21674f1e14bc1797f7123a0780`；helper `fe9cdd789b62e7ffd4bb358665baa4f51afbe757`；CJS `042eb94b4eec2976cdb86dae21ef9631415f542c`；workflow `e2c3509bd8440f5b519b4b98cf8c91ee5c870ec0`。工具侧 V8 行为探针：50 条查询、并发峰值 6、当前缺失覆盖旧 true、失败/竞争/窗口外均 unknown、陈旧代次不回写，全部通过；工具侧质量核心探针确认历史 SHA 回执保留、当前 missing/unknown 不计入当前 verified、JSON/CSV 导出当前磁盘状态；原生 Node、Guard、PR Actions 和 Chrome/Windows 实机仍待执行。


**2026-12-20｜图库原图重试存在异步回读后的任务代次 TOCTOU 窗口（GALLERY-RETRY-GENERATION-TOCTOU-01）**：根因｜STATIC_PROVEN：批量/单张原图重试先异步回读照片证据，随后再从可变的 `state.taskId/taskCreatedAt` 读取任务代次构造下载消息；若回读完成后图库切换代次，旧图片可能被重新标记为新代次并写入错误任务链。**生产修复**：在异步回读前捕获不可变 taskId+createdAt token；回读后和发送消息前双重核对当前代次；下载消息只使用捕获 token，绝不从可变 state 重新取值。批量和单张重试共用同一代次栅栏。**回归**：`tests/main-v4-gallery-14-action-joint.cjs` 执行 token 变更失效测试，并锁定批量/单张重试都必须双重校验且提交捕获代次。**精确 Blob**：gallery.js `20ecc5f3254ebe03ea4528dd59ef292f15c44833` → `4733283341da2998142a4e79f1876f61d5d19008`；CJS `0da57afd2e54daa5a2f999f78eb022686cf1ba80` → `2f15e7e048f98e8f31d4669dd182b429f3896ba1`；Guard `fedecd9b26c1bd854e779a65c3bc3930ee8cc015`。工具侧 helper/CJS 语法验证后补；原生 Node、真实 Chrome 多标签切换和 Windows 实机仍 NOT_RUN。


**2026-12-20｜任务恢复与质量页共享磁盘回读器并防止过期并发探针覆盖（TASK-RECOVERY-DISK-EVIDENCE-LIVE-READBACK-01）**：根因｜STATIC_PROVEN：任务中心原有独立 `refreshDownloadDiskEvidence()` 与质量页 `JingSouDownloadDiskEvidence.refresh()` 重复实现；跨页面/刷新并发时，较早启动但较晚返回的 `chrome.downloads.search` 结果可能覆盖较新的文件存在性观察，且旧任务代次/下载字节变化后必须拒绝写回；进一步核对发现，手工列举的 CAS 字段遗漏原图字节长度、宽高、质量状态、MIME、identityHash、retryMode 和 reconciliationPending，任一字段在探针期间变化都可能被旧回执覆盖。**生产整改**：任务中心与图库质量页统一使用 `download-disk-evidence.js`，最近 50 条 completed attempt 并发上限 6；质量页存储变更风暴通过单飞 refresh + dirty rerun 合并，20 次并发刷新请求实际只执行 2 轮，不再为每次 onChanged 重启 50 条探针；每次探针先在下载账本锁内写入唯一 `diskProbeId`，回读完成后只有仍持有该 token 且完整持久化 attempt 快照未变时才可提交 fileExists/diskCheckedAt；比较采用两记录全部键的并集，自动覆盖新增持久字段，仅排除内部 diskProbeId 与视图态 diskEvidenceFresh。Chrome Downloads.search 增加 10 秒超时，超时返回 unknown 并释放 lease，不让质量页永久等待挂起的浏览器 API。被新探针、浏览器终态更新或文件核验事务取代的旧响应不能回写；`putCheck` 也必须检查 `diskProbeId` 不存在，且 `fileExists/diskCheckedAt` 与本次核验基线一致；若另一标签页已有进行中的探针或已提交更新的磁盘状态，则拒绝本次核验回执，不再清除 lease 后用较早的 `diskItem` 覆盖较新的缺失观察；非 completed、查询失败、代次变化、超出窗口均返回 diskEvidenceFresh=false/fileExists=null，不复用历史存在值伪装当前状态。历史质量 receipt 保留，当前磁盘状态单独回读；内部 diskProbeId 只用于账本提交栅栏，必须从返回的任务快照中剔除，避免瞬时令牌污染 putCheck 的完整快照 CAS。**回归**：`tests/download-disk-evidence.cjs` 覆盖 50 条上限、并发上限 6、查询失败/超时、代次变化、原图字节长度/宽高/质量/MIME/身份/重试/补偿字段变化、旧状态清空和双探针乱序；下载核验原子测试验证 putCheck 拒绝 in-flight token 和较新磁盘观察覆盖；跨模块测试验证浏览器审计更新使旧探针失效。**精确 Blob**：模块 `ab657f3556e65572146d8eeb0ac7436ae385bec1`；账本 `7fcf6c7eaa4db95b3d3702f5034a9c1448b7cbf1`；background `696365d035a0d2bcdba2649d334fedd67cfa531f`；磁盘测试 `cda83ef8d1c200c4422abb3305fd98daea5a469a`；核验测试 `a351985d44b170904f5e182d1a1da24661970a1a`；跨模块测试 `76552001a674fe7bcda91620fb742f8586200e24`；Guard `38009c8d6e8cb7304f63ac8aa61eaeae3725a913`。**状态**：源码与回归补丁已写入待提交 Git blobs，工具侧 V8 完整 CAS 字段探针 8/8 拒绝陈旧回写、完整快照成功读回、内部 lease 忽略、未来新增字段自动纳入、挂起查询 5ms 故障注入后释放 lease，均 PASS；原生 Node、Python Guard、有效 Actions Runner、Chrome MV3/Windows 文件系统实测仍 NOT_RUN。


**2026-12-20｜下载仍在传输时未持续调度浏览器状态核对（DOWNLOAD-ACTIVE-TRANSFER-RECONCILE-03）**：根因｜STATIC_PROVEN：补偿扫描能继续检查 `queued/downloading`，但首次准入后若 `chrome.downloads.search` 已确认 `in_progress`，`reconcileDownloadAuditItem` 会把 `reconciliationPending` 清零并返回成功，准入方不再创建 alarm；`onChanged` 也仅在 pending 仍为 true 时调度。此时若后续终态事件丢失，任务会永久停留 downloading。进一步检查发现 `chrome.downloads.search` 在事件监听和 Worker 补偿入口均无超时；若 API Promise 长时间不返回，单例 reconciliation Promise 会长期占用，游标扫描无法继续。**生产修复**：浏览器确认状态仍为 downloading 时继续保留一分钟周期核对；下载事件路径与准入/恢复路径使用同一调度入口。新增共享 `searchDownloadAuditItem()`，对两条路径的 Chrome 查询统一施加 10 秒上限；超时不伪造终态，事件路径保留 reconciliationPending 并安排后续 alarm，Worker 扫描由现有异常隔离继续处理后续记录。另修复 stale terminal event 将已 completed/canceled 记录重新置为 pending、造成无意义永久 alarm 的问题：终态保护分支保留原有 pending 值，interrupted 仍保留 pending 以识别真实恢复。**回归**：跨模块 CJS 在 interrupted→in_progress 的浏览器回读场景断言周期 alarm 被保留，并注入永不 resolve 的浏览器查询验证 5ms 测试超时；与启动恢复、alarm 分发、100 条上限及游标公平性联合覆盖。**精确 Blob**：background `6231085a43b2eff809ed7873e4dfdf5b182f2aa1` → `696365d035a0d2bcdba2649d334fedd67cfa531f`；cross-module CJS `fcb2b570bb23c8e2d4b76b1cf67af48108392ff0` → `76552001a674fe7bcda91620fb742f8586200e24`；Guard `38009c8d6e8cb7304f63ac8aa61eaeae3725a913`；workflow `e2c3509bd8440f5b519b4b98cf8c91ee5c870ec0`。Push Run `50616462878` completed/failure，Jobs=0、Artifacts=0；归类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`。工具侧 V8 探针验证 `in_progress` 保留一分钟周期 alarm、`complete` 停止重排；Worker 扫描改为最多 6 个并发 worker、每条失败隔离；20 条注入 1 条失败时其余 19 条完成，最大并发实测 6，失败项继续 pending 并重排 alarm；新共享查询 helper 正常回读与挂起超时探针通过，事件和 Worker 恢复均绑定该 helper；生产 `updateDownloadAudit` V8 探针确认 completed/canceled 不被迟到事件重新置 pending，interrupted 仍保持待核对；原生 Node、Python Guard、真实 Chrome、有效 Actions Job、Windows 实机仍 NOT_RUN。原生 Node、Python Guard、真实 Chrome、有效 Actions Job、Windows 实机仍 NOT_RUN。


**2026-12-20｜下载补偿 alarm、Worker 重启与恢复下载状态形成闭环（DOWNLOAD-RECONCILIATION-ALARM-DELIVERY-02）**：根因｜STATIC_PROVEN：待核对下载状态此前虽有持久化标记，但 alarm 分发、启动恢复和批量扫描公平性未闭合；此外浏览器原生恢复下载后，`interrupted → in_progress` 被终态保护错误挡住，账本会继续显示 interrupted；迟到的 in_progress 事件还可能与浏览器已完成状态竞争。**生产整改**：`reconciliationPending` 纳入 IndexedDB attempt 白名单；图片与资源下载准入先持久化 queued，再按当前 Chrome DownloadsItem 状态回读；onChanged 对状态变更统一 search 当前 DownloadItem，只有浏览器确认 `in_progress` 才允许 interrupted 恢复为 downloading，当前 complete 优先于迟到事件；MV3 启动恢复和单一 alarm listener 触发有界补偿，周期 1 分钟、每轮最多 100 条、ID 游标轮转，缺失下载历史时保持未决并继续公平重试，不猜测终态。**回归**：跨模块 CJS 覆盖 interrupted 恢复、迟到事件不降级 completed、Worker 重启回读、缺失项保持 pending、alarm 分发、启动恢复、100 条批次和 105 条缺失记录的轮转公平性。**精确 Blob**：background `42bd357b3fec62cc8d6d589a14293731f76d3ce9`；download-ledger `159aa87883aed2ff693bbbdac6b362e4fc658ee1`；CJS `8e66ae83ef08c1ad1cd2f9e81fd6976f415db525`；Guard `e805388f50a0b1da55fa6300d5acc044eaf0d761`。**工具侧验证**：V8 状态迁移/补偿探针 5/5 PASS；105 条 pending 记录两轮各检查 100 条，游标轮转到后续 ID 且周期 alarm 保留；不是原生 Node/Chrome 实机验证。**未运行**：原生 Node 完整 CJS、Python Guard、有效 Actions Job、Chrome MV3 Alarm/Downloads API 与 Windows 实际下载仍 NOT_RUN。PR #102 OPEN / DRAFT / TEST-ONLY。


**2026-12-20｜任务恢复来源回执必须绑定实际下载原图 SHA、字节长度与尺寸（TASK-DOWNLOAD-SOURCE-EVIDENCE-READBACK-01）**：根因｜STATIC_PROVEN：恢复中心此前只核对 `photoEvidenceId` 与图库 receipt 的对应关系，未验证下载 attempt 自身 `verifiedOriginalSha256 / verifiedOriginalByteLength / verifiedOriginalWidth / verifiedOriginalHeight` 是否仍等于 receipt；被损坏或错配的 attempt 因此可能被显示为来源已绑定。**生产整改**：任务恢复摘要先按精确 taskId+createdAt 读取锁内图库快照与照片证据库，再同时要求 attempt 的 quality=verified-original、SHA-256、原图字节长度、宽高与规范 receipt 完全一致，随后由 `photoEvidenceMatchesImage` 核对 resultId、engine、来源页、候选/最终 URL、MIME、assetId 与当前图片。任一字段漂移均不计 sourceEvidenceBound；原图声称无凭据计 sourceEvidenceMissing，孤立或失配 ID 计 sourceEvidenceUnverified。**回归**：真实 `photoEvidenceRecord` 夹具覆盖正确 receipt、SHA 不符、byteLength 不符、宽高不符、preview-only、来源页漂移、缺失回执及长 resultId 有界 join。**精确 Blob**：tasks.js `f974dcda3174a038d86c3f10ace712f9177b6743`；tasks.html `84b4481c341722e57e44378e1ec22e7f72676e18`；task-chain CJS `229e1b69fcae6240e6e2f4d54084bb26c79be831`；共享模块 `download-disk-evidence.js` `82d8296b871c184f90846af913308b449aa2f505`；模块 CJS `ddcc7e1a472a8fede4a01fd29aba4e29ad2ade9b`；账本 `download-ledger.js` `88a9acb447a9c9a2ff20827cf0188e3dcf365dc3`；workflow `e2c3509bd8440f5b519b4b98cf8c91ee5c870ec0`；Guard `1911bf72fc5f1b8845e1f15493fbe80099f2c2f1`。发现原任务中心仍使用独立的内联 `chrome.downloads.search`，未接入新共享磁盘证据模块；已删除重复实现，`tasks.js` 统一委托 `JingSouDownloadDiskEvidence.refresh`，`tasks.html` 在 `tasks.js` 前加载共享模块，模块缺失时任务恢复摘要 fail-closed 清除陈旧 `fileExists`。共享模块通过 IDB 锁内 `sameAttempt` CAS 后持久化磁盘状态，最近 50 条、并发最多 6；只有浏览器当前 complete 且 ledger 记录未变化才返回 `diskEvidenceFresh=true`，非 complete、搜索失败、CAS 失败及未抽样项均为 unknown。工具侧 V8 task-chain CJS harness PASS，覆盖 receipt 绑定、共享模块委托、HTML 加载顺序、实时文件存在性、generation CAS、探测后重新读取最新账本快照，以及并发状态变化不冒充完成；模块 CJS V8 harness PASS，覆盖 50 条上限、并发最多 6、失败 unknown、10 个 attempt identity 字段 CAS、diskProbeId 清洗白名单、旧探测不能覆盖新探测、状态漂移后释放 lease、内部 token 不泄漏。原生 Node、Python Guard、真实 Chrome/IndexedDB 与任务中心 DOM 仍 NOT_RUN。当前 Push Run `50616462878` completed/failure，Jobs=0、Artifacts=0；有效 Runner 仍 NOT_RUN。


**2026-12-20｜详情页跟进拒绝签名凭证 URL（DETAIL-PAGE-SIGNED-URL-PRIVACY-01）**：状态 SOURCE_PATCHED / TEST_ADDED / V8_HARNESS_PASS / CI_NOT_EXECUTED。详情页安全 URL 入口现拒绝 AWS/GCP 签名、JWT、Cloudflare、AWSAccessKeyId/GoogleAccessId、policy/expires、hdnts/hdnea 等 17 类凭证参数，避免凭证进入 detailPageUrl、detailPageCandidates 和 collectionReceipt；普通 page 参数不受影响。生产 Blob 4377085edcb7a567882435b2d03e99b1cf1642ba；CJS 984977b46ca106d61090fc9a26c399ecb6252b05；Guard 9dda2db68def5d0ec84e4515979c28c08aacbb4b；workflow 3f6a72dba8dc93406d9e2796aeefa1c4c3e77bef。工具侧 V8 行为验证 17/17 拒绝、普通分页允许；Node/Python Guard/Runner/Chromium/Windows 仍 NOT_RUN。

**2026-12-20｜图库重试 generation 身份全链统一（GALLERY-RETRY-GENERATION-STRICT-01）**：状态 SOURCE_PATCHED / TEST_ADDED / V8_HARNESS_PASS / CI_NOT_EXECUTED。共享契约复审已覆盖重搜入口、checkpoint 恢复初始/最新/最终 CAS、重搜启动二次读取、retry worker、manager 状态持久化、控制消息原始参数、MV3 中断恢复、图库存储 CAS/alias 与 live publish。生产 Blob background.js fe2ccd22aba61403585471af6734e23b695066ff + gallery-quality.js b0f12a7987d3aa073aab2547cdeb1874af530333 + gallery.js ed14ad932112d56b19c7a69248fa73ffe6583b91；CJS 3aacf8614413588c94f9bf18d7ee070450823f08；Guard 9dda2db68def5d0ec84e4515979c28c08aacbb4b；workflow 3f6a72dba8dc93406d9e2796aeefa1c4c3e77bef。精确生产源码与完整 CJS 在工具侧 V8 harness 通过；Node 20 Push Run `50639065059` 与 PR Run `50639069987` 均在验证 HEAD `9ca1accacf2b8da79f597ed8cd3dbee834b04b02` 上 SUCCESS。Page extraction/detail/pagination 回归各自输出 15 detail-page policy/transaction + 4 DOM smoke、10 pagination policy/transaction、29/29 pagination identity/candidate PASS；图库重试最终写入隔离矩阵 `12/12 PASS`；队列存储 `16 PASS`、图库恢复索引 `6 PASS`、相关来源链/事务/Guard步骤均 PASS。Full V4 source admission Guard 与 Python Guard syntax/self-test 均 PASS。新增生产装载拼接检查真实 Runner PASS：Manifest worker `42` 个 importScripts 依赖，`9` 条 HTML 页面链共 `115` 个脚本，`1` 条 content_scripts 链共 `2` 个脚本；逐文件语法与跨文件组合解析均通过，未发现 lexical redeclaration。当前 test Blob `ce54bfe08d5196e83bd8a2a7dbe8f83ea5d3b422`，Guard 精确 pin 匹配；Guard 文件 Blob `848c6dfba88c34b2046bf3d5ce24bc5df5fe4493`。同一验证 HEAD 的主 Initial Admission Push Run `50639063580` 仍 failure / `0 jobs`，不是产品测试失败或准入通过；PR 事件使用 main 基线的 job 条件限制，尚未通过主准入门禁。Windows Chrome 原生安装/下载落盘与 SHA 对照、真实多搜索引擎网站、七界面视觉验收仍 NOT_RUN。

**2026-12-20｜批量任务控制与恢复拒绝缺失/非法 generation（BATCH-TASK-GENERATION-FENCE-01）**：状态 SOURCE_PATCHED / TEST_ADDED / V8_TARGETED_PASS / CI_NOT_EXECUTED。根因｜STATIC_PROVEN：processBatchTask 原以 null 作为 generation 初始化哨兵，task.createdAt 缺失时会把 undefined/null 当成已绑定身份继续进入 worker；controlBatchTask 仅在 clearBatch 检查 createdAt，其他 pause/resume/cancel/retry 消息可省略代次；saveBatchTask/mutateBatchTask 也未统一拒绝损坏的 task generation。可能导致损坏任务在恢复时进入网络执行，或无代次的旧控制消息修改任务。生产修复：新增 isBatchTaskGeneration，只接受正安全整数；saveBatchTask、mutateBatchTask、processBatchTask 与所有 controlBatchTask 消息均先校验代次，任务读取后再做精确代次匹配；resumePendingBatchTasks 经 mutateBatchTask 复核，损坏任务失败关闭，不进入 worker。回归补强：在既有 tests/main-v4-concurrent-engine-recovery.cjs 增加正安全整数/非法类型边界与 save/mutate/control/worker 源码使用检查；原 workflow 已执行该测试入口。精确 Blob：background.js fe2ccd22aba61403585471af6734e23b695066ff；CJS 92a0c28524197f29be0907283478a84ea46bd970；Guard 9dda2db68def5d0ec84e4515979c28c08aacbb4b；workflow 3f6a72dba8dc93406d9e2796aeefa1c4c3e77bef。工具侧 V8 执行新增 batch generation 测试块与生产 helper，非法代次全部拒绝、正安全整数通过；完整 CJS 语法解析 PASS。原生 Node、Python Guard、有效 Actions Runner、浏览器与 Windows Host 仍 NOT_RUN。

**2026-12-20｜IndexedDB 任务库只读事务提前返回（TASK-DB-TRANSACTION-COMPLETION-01）**：根因｜STATIC_PROVEN：`task-db.js` 原实现的只读分支在 `IDBRequest.onsuccess` 中立即关闭数据库并 resolve；IndexedDB request success 早于 transaction complete，事务仍可能随后 abort，因此 `JingsouTaskDB.get/list` 会把未成功完成的只读事务暴露为成功结果。`saveBatchTask` 的权威读回、任务中心刷新和启动恢复都依赖该数据库封装，故这是跨调用方的数据一致性风险。**生产源码修复**：统一所有 get/put/delete/list 只在 `transaction.oncomplete` 后 resolve；事务 `onabort` 拒绝；请求错误与同步异常使用一次性 settle，并在最终完成/失败时只关闭一次连接。保留事务模式与公开 API，不改变任务 schema。**回归补强**：在既有 `tests/main-v4-concurrent-engine-recovery.cjs` 增加生产 `task-db.js` VM 夹具：验证只读读取必须等事务完成、请求成功后事务迟到 abort 必须 reject、连接恰好关闭一次；既有并发恢复测试继续由 `main-v4-initial-admission.yml` 执行。**精确 Blob**：旧 `task-db.js` `e8127b339412e669934ca6483f962e26b6d51697` → 新 `8f03f78ade527d85e4908d3d6e695e281b7b9420`；回归测试 `92a0c28524197f29be0907283478a84ea46bd970`；Guard 同步更新 task-db 授权映射及测试精确 pin。**验证状态**：源码与回归断言已写入远端；已将该 CJS 接入现有 download-evidence focused PR Runner（触发路径包含 task-db.js 与本测试），Guard workflow pin 同提交更新；本次新 Runner 回执待执行，当前不得标 PASS。Skill V1.11.9 / main `9cf9509960799cb5d0280c24a4725c6d07441aa3`；命中 ANTI-START-01/02/05/07/11/17/21，复用现有任务库和现有回归入口；NEW_ANTI_PATTERN=NONE。PR #102 保持 OPEN / DRAFT / TEST-ONLY，不合并、不打包、不发布。


**2026-12-20｜图库重搜队列 task-wide 控制跨代次一致性修复（GALLERY-RETRY-QUEUE-TASK-SCOPE-02）**：根因｜STATIC_PROVEN：`gallery-retry-queue.js` 将每个 `(taskId,generation)` 独立存队列，但未传 generation 的 task-wide API（pause/resume/cancelPending/cancel/waitForIdle/snapshot）通过 `findQueue` 只命中 Map 中最后一个同 taskId 队列；同一 taskId 的旧 generation 仍在运行时，任务级暂停/取消可能遗漏旧代次，waitForIdle/snapshot 也可能提前报告空闲或只反映最新代次。原有 generation-scoped 路径保留。**生产修复**：新增 `hasGeneration/findQueues`；明确 generation 时仅操作精确队列，省略 generation 时枚举同 taskId 的所有活跃代次；task-wide pause/resume 同步控制全部代次，cancelPending/cancel 汇总全部队列并清理任务级暂停状态，waitForIdle 等待全部代次，snapshot 聚合运行/暂停/取消及待处理引擎。复用既有 Map、epoch、合作取消和队列通知机制，不改 UI、存储格式、后台管理器或调度并发策略。另发现 enqueue 原校验使用 `Number(entry.generation)`，会把 `null`、空字符串、布尔值强制转换成合法的 0/1 代次，造成非法输入与真实代次身份碰撞；现统一以 `hasGeneration` 限定安全整数 number 或非空且可解析为安全整数的 numeric string，拒绝 null/undefined/空白/boolean/NaN/Infinity/小数，同时保留数字字符串兼容。**回归**：`tests/gallery-retry-queue.cjs` 新增双代次并行执行、task-wide pause 阻止两代次待执行项、resume 双队列补位、cancel 汇总两代次四个 worker、waitForIdle 必须等待较旧代次释放的竞态测试；既有 generation-specific 隔离与 taskId 分隔符碰撞测试保留。既有 workflow 已运行此测试入口，无重复接线。**精确 Blob**：`gallery-retry-queue.js` `a175143463e70a8b5f06cda17118a8e11d9254b0`；`tests/gallery-retry-queue.cjs` `1d8d34d4c1caaf422a2dc424bd6af503a73a5c8e`；Guard `639c96b563e0f817f5354b7e762029e72a608c12` 当前整合 Blob `8cc7a1899c42ad8f08320dffc47e6e6d9d48a4ee`。**验证状态**：对生产 `gallery-retry-queue.js` 最终精确 Blob 执行 V8 behavioral harness：task-wide 双代次 pause/resume/cancel、聚合 snapshot、waitForIdle 等待旧代次、8 类非法代次拒绝及 numeric-string 兼容均 PASS；V8 执行同时暴露并修正测试 pending 顺序断言。原生 Node CJS、PR Runner、Chromium 尚未执行，新增 CJS 为 TEST_ADDED / NOT_RUN，不将 V8 harness 等同 Node PASS；既有 PR workflow 已包含 `node tests/gallery-retry-queue.cjs`，无需重复接线。PR #102 保持 Draft / TEST-ONLY，不合并、不打包、不发布。
**追加根因与修复（GALLERY-RETRY-QUEUE-SCOPE-CANONICALIZATION-03）**：`pause/resume` 原先用 `Number.isSafeInteger(Number(generation))` 判断作用域，而 `findQueues`/入队身份使用严格 `hasGeneration`。`null`、空字符串及布尔值因此会同时被解释为 task-wide 队列枚举与 generation 0/1 暂停键，造成现有代次被暂停但后续新代次不继承暂停。生产修复统一以 `hasGeneration` 选择 queue key 或 taskId 级 key。新增 null、空字符串、true/false、undefined 五种作用域的跨未来代次暂停/恢复回归，并保留 generation-specific 隔离。精确验证：生产 Blob `27983cdb616797d35628a28e882d81a5187e2181`；CJS Blob `b240f08e61ed9e7dd98a1c4cd41d53302a539080`；Guard Blob `818d59e482b9f3534c2edd9561a0126a08d36c2c`。V8 对精确生产源码验证五种 task-wide scope 均先暂停后恢复执行，generation-specific isolation 保持；测试 CJS 语法解析 PASS，Guard 精确 pin source/test PASS。原生 Node CJS、Python Guard、Actions Runner、Chromium、Windows Host 仍 NOT_RUN。
**追加生命周期通知与结果判别修复（GALLERY-RETRY-QUEUE-LIFECYCLE-04）**：发现 `gallery.js` 存在 `started` UI 分支，但队列生产代码从未发出该事件；同时 `launch` 将 `run()` 的合法 `null` 成功结果与内部 stale-skip 共用 `null` 哨兵，导致成功任务不发 `succeeded` 通知。生产源码现于第二次 current-generation fence 通过后发出 `started`，并用私有 `Symbol` 区分 stale skip，保留合法 null result 的 `succeeded` 事件。回归新增 started 事件、二次 fence 过期时不得 started、null result 仍 succeeded。精确 Blob：source `a175143463e70a8b5f06cda17118a8e11d9254b0`；test `1d8d34d4c1caaf422a2dc424bd6af503a73a5c8e`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。V8 精确源码行为验证 17 项全部 PASS；CJS 语法解析 PASS；Guard source/test pins PASS。原生 Node CJS、Python Guard、Actions Runner、真实 Chromium/Windows Host 仍 NOT_RUN。
**追加取消前置暂停意图清理（GALLERY-RETRY-QUEUE-ORPHAN-PAUSE-CANCEL-05）**：发现 taskId/generation 队列尚未创建时允许先写入 pause intent（支持 UI 与调度异步先后），但 `cancel` 在 `findQueues` 返回空数组时提前返回，未清除 `pausedTasks` 中的 taskId 或 generation key；`cancelPending` 对无队列的 generation 也留下同类状态。之后若 taskId/generation 被复用，新队列会继承已经取消的旧暂停意图而永久不调度。生产修复在查找队列后、任何 early return 前，按 `hasGeneration` 统一清除精确 generation 或 task-wide pause intent；不存在活动队列时仍如实返回未取消活动工作的结果。回归覆盖 generation-specific cancel、generation-specific cancelPending、task-wide cancel 后重新 enqueue 均不再继承 stale pause。精确 Blob：queue `bf85cd9882041666205fbe77d3e690452a6a6899`；test `eec1a0f3a764a64ec3c2d9cf5b777b795ddcb134`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。V8 精确生产源码行为检查与 CJS 语法解析通过，Guard source/test pins 匹配；原生 Node、Python Guard、Actions Runner、Chromium、Windows Host 仍 NOT_RUN。
**追加启动前取消围栏（GALLERY-RETRY-QUEUE-PRESTART-CANCEL-FENCE-06）**：`launch()` 在 `enqueue()` 同步 pump 后通过 Promise 微任务调用 worker；用户可在 `submitted` 通知回调或 enqueue 返回后立即 cancel，cancelEpoch 虽已递增，旧代码仍会继续调用 `entry.run()`，导致已取消的任务在 UI 标记 cancelled 后仍执行导航/采集等副作用。生产修复在启动微任务入口先检查 cancelEpoch（避免重复调用外部 current fence），并在 current-generation fence 通过后、发出 started 前检查 cancelEpoch，并在 started 通知回调后再次检查，任何启动前取消均发出 `cancelled {notStarted:true}` 并以私有 SKIPPED 结束，不调用 worker；取消发生在提交同步回调/微任务前时，current fence 不重复调用；已开始的任务仍使用合作取消信号。回归覆盖立即取消与 submitted 回调同步取消两种竞态。精确 Blob：queue `bf85cd9882041666205fbe77d3e690452a6a6899`；test `eec1a0f3a764a64ec3c2d9cf5b777b795ddcb134`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。V8 对精确生产源码两种取消时序均验证 worker 调用 0 次、started 事件 0 次、notStarted cancelled 事件存在；CJS 语法与 Guard pins PASS。原生 Node、Python Guard、Actions Runner、Chromium、Windows Host 仍 NOT_RUN。

**2026-12-20｜全局搜索调度器代次身份严格校验（GLOBAL-MANAGER-GENERATION-IDENTITY-01）**：根因｜STATIC_PROVEN：`adaptive-search-scheduler.js` 的 `enqueueTask/openTaskGroup` 使用 `Number.isSafeInteger(Number(generation))`，会把 null、空字符串、布尔值强制转换成 0/1；`taskFor` 也无输入校验，故无效身份可与真实 generation 0/1 碰撞，错误 pause/resume/cancel/isTaskCurrent 可能命中真实任务。**生产修复**：新增与图库重搜队列一致的 `hasGeneration`（安全整数 number 或非空 numeric string）；入队与动态组创建严格拒绝 null/undefined/空白/boolean/NaN/Infinity/小数，`taskFor` 对无效代次 fail-closed；保留数字字符串兼容及 canonical numeric key。**回归**：`tests/global-search-task-manager.cjs` 对 enqueueTask 与 openTaskGroup 覆盖 9 类非法身份，验证 null 查找/暂停不能命中有效 generation 0，验证数字字符串仍可创建动态组。现有 workflow 已执行此 CJS，无重复接线。**精确 Blob**：scheduler `23132ed84fbca477b0c5b496ffedcace384ae701`；test `1592b13639e43833c5997e96b3d5641bf4390d22`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。V8 精确源码验证非法身份拒绝、null 与真实 0 代次隔离、numeric-string 兼容；CJS 语法 PASS；Guard source/test pins PASS。原生 Node、Python Guard、Actions Runner、真实宿主仍 NOT_RUN。

**2026-12-20｜图库六项工具回归接入现有 Chromium 工作流**：将 `python tests/host-scope-icon-dom.py` 接入 `.github/workflows/main-v4-initial-admission.yml` 现有 `browser_setup` 成功门禁之后的 DOM 检查步骤；同时同步 workflow 的 `AUTHORIZED.after`、`PINNED_FILES` 与关联测试 Blob，`gallery.js`、`gallery.html` 和 UI 测试的授权 Blob 均与远端当前树逐项一致。最新提交 `c8c5f8ba6609e0f42ff64f6ea0a88ed2c93c1ba2` 的 push Run `50563571400` 为 completed/failure 但 jobs=0；该 workflow 仅配置 pull_request 触发，本提交未获得 PR workflow run，因此 Chromium/Playwright 测试仍 NOT_RUN，不将 0 jobs 计为 PASS 或失败测试。

Skill预检：Software Development Audit V1.11.9，main commit `9cf9509960799cb5d0280c24a4725c6d07441aa3`；低效做法清单命中 ANTI-START-01/02/05/07/11/17/18/21，按实时 HEAD、原生完整性执行器、最小 UI 改动、精确 Blob/测试映射与原台账追加处理；NEW_ANTI_PATTERN=NONE。当前无真实子代理启动能力，未伪称并行 Agent 或独立审查。

**2026-12-20｜六项入口中的本地图片完整性能力接线补正**：复核发现当前 `gallery.js` 已有 `verifySelectedSavedImage`，会对用户选择的本地文件读取真实字节头、检测 PNG/JPEG/GIF/WebP/AVIF/BMP 格式、调用 `createImageBitmap` 解码尺寸，并在不超过 64 MB 且加密接口可用时计算 SHA-256；不会上传文件。本轮据此将六项主工具调整为：本地大图候选、高清核验、视觉评分、续采结果、验证记录、图片完整性检查。验证记录折叠面板承载来源索引、预览像素核验、证据清除及历史证据迁移；新增两个 UI 事件只负责展开记录面板和触发现有本地文件选择器，不另造重复校验器。对应 UI 行为加入 `tests/host-scope-icon-dom.py`，同时更新 gallery.js/html Blob 授权映射。该测试尚未在 Chromium/Playwright 执行，不能记运行 PASS。

**2026-12-20｜图库左侧六项核心工具收敛（UI-01—07 视觉视图待实机复核）**：`gallery.html` 将原本混排的搜索操作与图库工具分组；左侧主工具区固定为六项：本地大图候选、高清核验、视觉评分、续采结果、来源索引、预览像素核验。重新搜索/所选搜索/关键词二搜/链接找大图移入独立搜索操作区；清除像素证据与历史照片证据迁移移入折叠的“证据记录维护”，原 DOM ID 与既有 JS 事件绑定保留。`gallery-sidebar-layout.css` 改为 2×3 主工具布局，并为搜索区和维护区分别定义网格。`tests/host-scope-icon-dom.py` 增加六个主按钮数量、维护动作不泄漏到主工具区及折叠区重置证据行为检查；`tools/main_integration_guard.py` 的 `gallery.html` 授权 Blob 与关联测试映射同步更新。当前仅完成源码布局与测试契约，Chromium/Windows 实机截图与 UI-01—07 视觉验收仍 NOT_RUN；未增加虚构的“图片完整性检查”入口（当前源码无对应完整性检查执行器）。

**当前批次：** HOST-20261207-R2，PR [#102](https://github.com/hc1239154642-tech/-/pull/102)，`fix/v4-host-feedback-20261207` → main。用户明确反馈上传完毕，并要求删除 JingSou-V4.0.0.28-HOST-TEST-5949affc 之前的整改清单。**原22项旧开发任务及旧执行清单已从当前文档移除，不能继续当作待办或沿用其完成率。** [冻结旧台账与原验收证据（只读历史）](https://github.com/hc1239154642-tech/-/blob/0fbb4d28aba1e85bcffaac97a0c3e1e31b1ef8ba/docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)。原源码和测试、历史有效功能、冻结界面契约及正式准入条件保留；旧未验收条件不等于通过，也不重复建成开发项。

**测试身份：** 用户反馈对应上一轮交付包 JingSou-V4.0.0.28-HOST-TEST-5949affc.zip，源码 head `5949affcb91c4cb60da2be03b8a6c197cd7c7c39`，构建 merge `464108fbb9ace845f9a10aba8cdfa94de8961cbd` / Tree `92276aeacfab7b2f903ec592198bb01306d3a335`；ZIP SHA256 `e4ce9fcd130462a49ec4def82e548793c5224c88c0541322588cb61c0fb01aec`。日志仅证明版本4.0.0.28和任务身份，不独立证明现场安装文件hash；下轮实机补 BUILD-IDENTITY/扩展ID/Chrome版本。最新读取旧文档HEAD `0fbb4d28aba1e85bcffaac97a0c3e1e31b1ef8ba`，Tree `6e939982a695388be71506d067e12c3066b38b55`，[Run47776461575](https://github.com/hc1239154642-tech/-/actions/runs/47776461575) Job146484920561 Steps4–24 success、Step25 failure；不能代替实际用户反馈。原冻结包 [Run47775573267](https://github.com/hc1239154642-tech/-/actions/runs/47775573267) 的 CJS323/323、Python DOM19/19、B06 79/79 是旧基线证据，不是本轮通过。

**最新开发回归（当前唯一检查点，2026-12-08）：** 原177个历史版本中，已有102个具备当前适配回放证据，75个仍缺等价适配回放；优先域剩31个（I09 11、I05 9、I06 11）。这些数字只代表回放覆盖，不代表语义核销。最新27项原始脚本在匹配历史源码快照中27/27通过（Run48085138937），但对当前候选树的精确原样回放为1/27 RAW_PASS、26/27 RAW_NONZERO（Run48098415583 / artifact 16184997630）；两种口径不得混淆。当前 I01–I12 为7 PARTIAL、5 OPEN、0 CLOSED。

**最新完整CI回执：** PR #102 源码 HEAD `7612c0d4dc1827f411e68b85e94d141d0e6d87be`，精确 merge `f7746e99e255156468cdcdf5a77cfe0c02ffcdee` / Tree `80c5c04806c8911e4df7f5eb9f53347116c20353`；[Run48098415583](https://github.com/hc1239154642-tech/-/actions/runs/48098415583) 历史回放 Job success；原始 CJS 365/366 个测试文件通过，唯一失败文件 `main-v4-gallery-second-search-session.cjs` 的4个子测试失败；Python DOM 20/20，Steps12–24 的 Yandex、书签工作台、统一引擎管理、学习器、离线 Chromium、原生历史与 IndexedDB 测试通过；Step25 TEST 构建因前置 CJS 失败而 SKIPPED；Step28 正式准入失败。七界面只完成离线截图采集，不构成视觉验收。

**CJS失败根因及当前修正：** 实际产品 `gallery.html` 的脚本顺序为 `engines.js → gallery-keyword-engine-selection.js → gallery-keyword-second-search.js`；旧夹具漏载真实引擎依赖，且把图片说明传为不被正式入口读取的 `query`，成功回执也缺少 `opened/taskId/galleryTabId`。按真实脚本顺序加载生产模块、使用真实 `alt` 字段及完整成功回执后，本地 Node.js 22.16.0 专项测试4/4通过；没有改产品运行时代码，没有删减原断言。该修正与 source guard 精确 Blob pin 同批原子更新，新的完整 CI 尚待执行。

**D1安全清理检查：** 最新分支审计工件对应 154 个记录分支、157 个当前分支、148 个唯一 HEAD、1318 个唯一源码路径/Blob差异；11个同 SHA 重复引用候选全部仍被 `docs/INTEGRATION-REGRESSION-AND-CLEANUP-GATE.md` 跟踪，11/11 `BLOCKED_TRACKED_REFERENCE`、`delete_authorized=false`，全局 cleanup 为 BLOCKED。142/142 历史唯一 HEAD 仍保留于归档引用，但本轮未取得独立空目录恢复证据；因此不删除分支、测试、报告或唯一资料。清理对象与功能准入门禁分开记录。

**Skill执行：** 当前权威 Skill V1.11.6，main commit `508306b385982ba54a404ed3aacfcc556fe75360`；本轮先按 AGENTS 核验实时基线、当前CI、历史证据和截图，复用既有代码与台账，不重做已完成调查；仅维护反馈证据，未改业务源码。检查 ANTI-START-01/02/15/18/21/25；NEW_ANTI_PATTERN=NONE。

GitHub Run [47999905498](https://github.com/hc1239154642-tech/-/actions/runs/47999905498) / Job147252237744 对应 bc4803f3：Steps4–26 success，Step27正式准入FAIL。

2026-12-08：历史 M148 action-event identity / M151 recorder lifecycle 对照现行统一 V2 记录，实际 V8 固定 HTTPS URL 夹具加载生产 adaptive.js 与 identity.js，旧校验允许文档开始前事件、信号边沿与实际信号矛盾、信号边沿及无封面事件携带选择器；现复用现行校验链拒绝四种损坏证据，正常事件/伪造eventId拒绝保持，旧2/6、新6/6。原生Node长期测试增补，未运行全量新CI；旧断言接口/档案隐私语义差异仍未核销，92个版本计数不变。保留原始数据，不改授权、录制格式和现有执行链，不删历史。Skill V1.10.0 main ecd2453792ed71136f13dad8bdcb26aad7b6c0f0；ANTI-START-01/07/11/17/20/21/23，选择最小现行校验修复而非恢复重复旧录制器或重写，ANTI-FAIL-04/06，ANTI-DELIVERY-01/13；完整新CI及真实宿主仍未验。NEW_ANTI_PATTERN=NONE。

GitHub Run [48001002481](https://github.com/hc1239154642-tech/-/actions/runs/48001002481) / Job147255799100 对应74ec9b52：Steps4–26 success，Step27正式准入FAIL。

2026-12-08 M151 历史搜索/终态回执差分：复用现行 background.updateBookmarkSearchHistory，修复 taskId 缺失/冲突仍能按 id/searchTaskId 写入，以及对象字段重排导致真实写入后误报未确认；现三重身份一致才允许原任务更新，使用保留数组顺序的规范比较，原状态冲突/重复幂等/目标重排/数量变化仍严格拒绝。生产函数+真实 identity +模拟Chrome存储12组，旧9/12、新12/12；新增长期m153测试，不复建旧finalizer，不改变正式采集回执门禁；新完整CI未验。原M151旧接口/图库交接断言尚待逐条等价回放，不计历史版本核销。

2026-12-08 M01 read-recovery 历史原始测试 Blob d3873695388b11426e0f3631b041e306906dda97：V8 原始14个回调（实际现行read-recovery/engine-health/adaptive-scheduler及background源，Node断言/FS/计时器夹具）11 PASS，含2304组合策略、阻断/上下文、超时与延迟回执隔离；3未通过：旧入口字符串断言、异步检查点计数与现行增加回读不同、旧诊断夹具缺JingSouUploadConfirmation依赖。未修改原断言或恢复旧接口；该历史版本继续开放，非真实Node/外站证明。

Skill V1.10.0 Blob bb36d56a4d5975419bb22c96e49b28e9104592c0；ANTI-START-01/07/11/17/20/21/23，复用现行终态及回读契约而不恢复旧模块；ANTI-FAIL-04/06/18，旧回放失败不放宽断言；ANTI-DELIVERY-01/13，保留92历史版本、28本地非零及正式门禁。NEW_ANTI_PATTERN=NONE。

GitHub Run [48001920364](https://github.com/hc1239154642-tech/-/actions/runs/48001920364) / Job147258846144 对应7a22ce38：Steps4–26 success，Step27正式准入FAIL。

2026-12-08 集中批次执行方式调整（非新开发批次）：唯一原台账177个(path,blob)版本，已具85回放证据，未具92；优先I09 15、I05 15、I06 12合计42，之后同批其它50。新增同一PR工作流内unresolved-historical-replay证据Job，以最新merge的精确Tree、原始历史Blob和不可变运行镜像ID为身份；每个测试仅覆盖临时副本中的原测试路径，不恢复旧生产模块、不改原断言，容器禁网、只读根、非root、限CPU/内存/时间、各案独立目录；完整原始日志和JSON报告，RAW_PASS/RAW_NONZERO/TIMEOUT/INFRA_BLOCKED分别统计，不能自动语义核销。先优先域后其余域，不将单个版本变成开发批次；原324 CJS/DOM及正式准入Job独立保留。Python3.13语法、优先序/计数/路径/Blob校验及真实git对象+Node22临时用例已本地通过（Docker调用替身，真实隔离环境尚未执行）；脚本精确Blob与本地已验相同。实际92项CI回放、原断言适配、共享根因修复、28本地非零归类、三轮独立审查、Windows/视觉仍开放。Skill V1.10.0 ecd2453792ed71136f13dad8bdcb26aad7b6c0f0；ANTI-START-01/07/11/17/21/23：沿用旧账本及现行回归，不重复读取已核销版本；替代本地DNS阻断路径，非逐项提交；ANTI-FAIL-06/18，不把夹具/环境与产品混同；ANTI-DELIVERY-01/13。NEW_ANTI_PATTERN=NONE。

2026-12-08 同一集中批次实际完成92/92原始CI回放（Run48003010366/Job147262427973，92 RAW_NONZERO，非92个源码缺陷；工件16141248747），现行完整CI CJS 324/324、Steps4–26 PASS、正式门禁Step27 FAIL；源码档案16141168344已取回并精确校验，148快照/2682 Blob，本地实际对照全部92个版本对应310组不同源码身份（优先42涉及166组，源码缺失0，22组旧审查精确匹配源码对但依赖已变化，保留复核义务）；按原测试Blob匹配并在最接近现行相关源码的历史快照运行原断言，Node22 90/92 PASS，优先42/42 PASS，另两项历史本身非零（bug-001-008-workspace-regression b6ab8e90、engine-registry f2e3416e）。集中修复I09归档V2会话/标签/开始时间替换与降级，I05历史终态及预览双正向回执，I06无上传会话恢复精确文档绑定与发布复查；4生产文件本地实际修改，新增1共同回归测试；旧4/14、新14/14、61/61现行关联脚本通过，源码Blob与本地实测精确相同。92历史语义核销仍开放，现行测试与原始断言差异不能等同；新完整CI、最终独立审查、实机、视觉及正式门禁未验，不打包。对照/旧快照回放/关联回归证据SHA256见I01–I12账本 consolidated_replay_execution.evidence。Skill V1.10.0，避免逐文件重复远程读取，先源档案本地差分、原版基线验证、共享链集中修复、一次提交；不重复恢复旧模块，不将原始回放退出状态当语义结论。

**2026-12-08 同一集中批次最新行为回放（非新批次）：** 精确基线 `68be8683e28a86a22d26ff2adc8cfd292bea61bc`，[Run48008132827](https://github.com/hc1239154642-tech/-/actions/runs/48008132827) Steps4–26 PASS、Step27 正式准入FAIL，原始92历史全部RAW_NONZERO。继续按共同功能契约逐版本迁移：17历史版本有新增现行回放证据（I09 4、I05 6、I06 1、I08 1、I10 5），原177版本现102具回放证据，75尚无（优先三域剩31：I09 11/I05 9/I06 11；其它44）。不是完全断言等价或正式语义核销。实际修复 AUTO_RECOVERY_EMPTY 终态诊断保留、同会话归档已观测事件及分段不可篡改；保留合法补序、导航与完成。真实 Node22 定向13/14→14/14、1/9→9/9、书签派发实际现行链25/25。相同档案文本源码环境，12秒每脚本，本地296/325→299/328，29非零文件集合一致；Git/二进制/IMU夹具缺失及超时独立列证，未把非零当PASS。两次长进程超时改分组执行，避免重复全量。新源码及测试以Blob固定；报告SHA256 `7ced6e16cd26becafa7899eabcba03fd42f6ff66e6a3e768820d11eb292d1cce`，全量报告 `916cfef49c29f3d3453dbca4c0609a2b5be59c240b609cdf2cb64bd8d744456c`。历史M151隐私/其它残余断言、三轮独立审查、真实Windows/Chrome及正式准入继续开放。Skill V1.10.0：共享链最小修复、不恢复旧模块、不逐项提交、不新增中间包。

**2026-12-08 同一集中批次共享边界集中修复：** 基线 `ce7f37b8f9c0284b7006a140dc1fac0a6c30243f`，[Run48011885944](https://github.com/hc1239154642-tech/-/actions/runs/48011885944) Steps4–26 PASS、Step27正式准入FAIL。实际发现3类跨模块缺陷：书签正式派发与采集样本校验不一致（重复、缺失、私网、非HTTP、稀疏、非规范URL，旧8/14→新14/14）；V2录制无标记时推断允许伪造事件ID（旧历史适配反例失败→通过）；图库关键词二搜失效/部分失效选择静默改用另一参考图（旧6/8→新8/8）。复用现行校验和原正式入口，不恢复旧执行器。M01适配保留10回调，Yandex GE保持人工，M148事件身份与V2推断适配，图库二搜两版本及实时编辑1版本共9回调；新增5历史版本适配证据，累计107/177，剩70缺适配（I09 10/I05 6/I06 10，其他44）。真实Node22关联76/76；原M151生命周期3/5，持久化tabId隐私及旧静态入口断言差异仍待核销，不能以现行记录身份要求替代原隐私契约。完整语义核销、29个本地非零项环境差异、实机、视觉、独立审查及正式门禁未关闭；不打包。报告SHA256 5ecd2cd5faac0acd5f31f147f9b75e797ee2c2fc59747f272b558f6469a71659；回归 8f807809875c62ea9bfba6b14f186f540a11be9337ac71c5938dd64f27e384c0。Skill V1.10.0：本地源级证据、共享根因整改、原台账行更新，不分中间批次。

**2026-12-08 原集中批次70项统一对照：** 基线 `eed97604a2a72e699d6531aecd03784f22bbc88d`，[Run48014723156](https://github.com/hc1239154642-tech/-/actions/runs/48014723156) CJS331/331、Steps4–26 PASS、Step27正式准入FAIL；原样70/70非零。全部70项逐版本审查原始断言、252组精确源码对、现行契约；新增21原脚本适配回放通过、15现行同路径测试在精确前一CI通过且对照变更断言，累计143/177具回放证据，34仍缺（I09 6/I05 6/I06 6，其余16）；不等于历史全部语义核销。实际修复设置导入先备份回读再写、确认完整配置回读（检测部分写入但不承诺自动回滚），图库筛选/排序/标签统一当前已核验原图字节数，旧元数据不当成认证。新旧72关联脚本63/72→65/72，同7项缺Git历史对象，非产品通过；两新增长期回归。21适配脚本及全部70原始回放、精确源码对和日志见证据ZIP JingSou-consolidated-70-review-evidence.zip，报告SHA256 d52b11c4c313adf29e491e5aa9b305492bd02c1001336b42802208962e880eaa，ZIP SHA256 15d4c7a3a4758c08d7a519049b58e4c6d3daf1412e0a096f4db21c373b06cd10。旧M151持久化tabId隐私、书签历史禁用下的持久化契约、搜索文档/重试恢复等34项仍开放；不恢复已退役调试器或弱证据门禁。Skill V1.11.2。新完整CI、正式语义及Windows宿主/视觉未验；未打包、未合并、未删历史分支。

**2026-12-08 同一集中批次：34项原始日志对照与共享边界整改。** 基线 `85d5008f9a6f8c642237a66d23f61ae6a74886ad`，[Run48019714787](https://github.com/hc1239154642-tech/-/actions/runs/48019714787) CJS333/333、Steps4–26 PASS、Step27准入FAIL；34项原样回放均非零，复用精确失败证据。Skill 已更新到 [V1.11.4](https://github.com/hc1239154642-tech/-software-development-audit-skills/commit/7f3a7d9a27eb85713caeeadac4073d3ac9c412a3)，强化既有反模式，Skill CI无步骤且日志不可取，未确认结构套件通过。实际整改录制归档/导出脱敏、会话实时身份仅内存、恢复记录无继续录制授权；旧归档读取脱敏并在后续有效写入时更新，旧工作流修订不静默改变字节/授权哈希。书签三类回执复核历史启用状态、三重任务ID及规范化读回；不能保证与其他外部设置写入原子化。搜索只读恢复及重搜最终写入复核待导航与精确文档，保留旧结果。15新增故障注入3/15→15/15，重搜12/12，历史M151原5回调迁移5/5。79个相关脚本69通过，10项与基线一致缺Git/IMU资源，不能当作PASS。新长期测试进入tests/由现行完整CI执行；1个历史版本新取得适配回放证据，累计144/177，剩33（优先17），不等于语义关闭。此前21个临时适配脚本仍缺长期归档接线。34项原始证据及未关闭原因见报告ZIP JingSou-34-review-and-reconciliation-evidence.zip，SHA256 c075a649ccd30eb2f68fe6809b5bb03abd522231d1f278febe0f1fe1044730d8，报告 25b0914ec79d9ebbcbeed01e05633c0fac8376cb10905321081a341f7baac4cf。真实工具边界：本轮未能完成全部33项等价断言迁移、最终三轮独立审查、新完整CI、Windows宿主及正式准入；不把局部成功称为批次结束或承诺后台执行。

**2026-12-08 集中批次收束检查点（尚未最终关闭）：** 基线 `7f92c3840a1cd1c9d06f0e953f5f8112641b4f38`，[Run48025125886](https://github.com/hc1239154642-tech/-/actions/runs/48025125886) Step10 唯一已定位失败为 gallery-patch6-behavior VM 夹具缺 retryPageReceipt，Step24 构建跳过，Step27 准入FAIL；33原样历史版本非零证据保持。修正旧夹具不放松文档校验，44/44；重搜12/12。实际复现批量恢复仍带旧 completedAt 的缺陷，started 投影清除旧完成时间，保留计数/代次，反例先FAIL再PASS。此前21个临时回放版本全部重新通过并迁移到19个不同的长期CJS（3个相同迁移合并）；另新增6个历史适配版本60个回调，图库渐进、跨引擎归并、照片证据两个版本、批量历史及书签历史。全部25个新增长期CJS实际通过。当前本地完整360 CJS：332 PASS、28因缺Git/IMU原件历史基线未完成，未计通过；主集成guard自测PASS，远端完整环境待CI。累计150/177具回放证据，27缺回放（优先域16），仅为回放覆盖，非语义核销。证据ZIP JingSou-consolidated-closure-evidence.zip SHA256 f77c0c95269ca1ee3e77e4a1278e0575740c8a55be67238994edb4c4ab513acf，报告 6ecd86af5cded62d987b3bce096b7eeaceb886548c4d56a9b4e6a93d0351f7f8。七界面、Windows/Chrome、站点及独立验收继续开放。不打包、不合并、不删除历史分支。Skill V1.11.4，命中ANTI-START-04/11/21、ANTI-FAIL-06/13、ANTI-DELIVERY-01/13，实际长久回归接线和同一权威台账更新。


**2026-12-08 最新27项原始回放与历史基线双向核查（同一集中批次，不核销）：** PR源码测试基线 `8d555b1252ece696476fd188c33b46b912e64b5b`，[Run48033508525](https://github.com/hc1239154642-tech/-/actions/runs/48033508525)：原始历史回放Job成功执行27/27，但27项均为 `RAW_NONZERO`；功能准入Step27失败，I01–I12仍为7 PARTIAL、5 OPEN、0 CLOSED。工件16155646230保留逐项原始日志；准入工件16155139421保留完整CJS/DOM/Chromium/IndexedDB/构建及门禁证据。随后直接从历史源码档案16155032417中按精确(path,legacy_blob)定位每项原始测试所在的历史快照，在Node.js 22.16.0下从该快照原路径执行未修改原测试，27/27通过；逐项快照SHA、测试Blob、运行状态已写入同一I01–I12账本的`historical_test_replay_workset.current_27_historical_baseline_replay`。这只证明原测试在对应历史源码基线可运行，不能证明当前源码语义等价、不能把27项核销，也不能替代真实站点/宿主验收。当前RAW_NONZERO已定位到多类旧接口/旧模块路径、旧夹具依赖及静态入口契约差异；不得恢复重复模块或修改原始断言。下一步以27个精确身份逐项映射当前共享实现，补长期行为回归并执行反例/故障注入；只有当前实现满足原始行为意图且当前CI证据绑定新HEAD后，才可更新对应语义状态。当前源码仍未完成27项语义核销、I01–I12准入、三轮独立审查、Windows/Chrome实机及七界面视觉验收；不打包、不发布。

### 状态使用规则

- REGRESSION_FAIL：已观察实际异常或明确失败证据；READY：新增要求/待复现或因果待查；RUNNING / PATCH_READY / INTEGRATED / VERIFIED / BLOCKED / DEFERRED / CLOSED 沿用仓库 AGENTS 定义。每次更改原行，附根因、差异、测试、准确Commit及回执，CLOSED 需要所有适用验收证据。
- 14个稳定ID，P0 9项、P1 5项；动态状态以当前行计数：10项INTEGRATED（仅部分或待验整改）、4项REGRESSION_FAIL、0项READY；无新安装包。共因经源码复现后合并实现，不删验收义务。状态统计只数本表HOST-R2叶子；七UI和正式门禁独立统计。
- 用户已明确授权开始R2集中整改；按原单一工作树集中执行，不逐项确认、不打中间包。

### 当前问题与任务（2026-12-07 实机反馈）

| ID / 旧关联 | 优先级 | 整改目标 | 开发状态 | 最新实机证据与边界 | 下一步 / 关闭条件 |
|---|---|---|---|---|
| GALLERY-ENGINE-RETRY-FIFO-01 | P1 | 同一图库多引擎重搜 FIFO、同引擎去重、失败继续、输入/任务代次隔离、暂停恢复、整队取消与活动引擎安全取消  / SYNCHRONOUS_RETRY_RESERVATION_BEFORE_STARTUP_WAIT / PERSISTED_GENERATION_VERIFIED_AFTER_RECOVERY_GATE / DUPLICATE_REQUEST_REJECTED / STALE_GENERATION_REJECTED / PREFLIGHT_FAILURE_RELEASES_RESERVATION / V8_TARGETED_RACE_PASS / CLOSE_PROMISE_REJECTION_CLEANUP / STANDALONE_CLOSE_FAILURE_ALWAYS_RELEASES_RESERVATION / CLOSE_PROMISE_REJECTION_TEST_AWAITS_SETTLEMENT / CLOSE_FAILURE_LOGGING_OPTIONAL_CHAINED / V8_NO_CONSOLE_WARNING_DEPENDENCY / CLOSE_REJECTION_LOGGING_GUARDED_WHEN_CONSOLE_ABSENT|SOURCE_PATCHED / ALL_UNPAUSED_RETRIES_SUBMITTED_TO_GLOBAL_MANAGER / MANAGER_SERIAL_LANE_FIFO / CROSS_GALLERY_SHARED_CONCURRENCY / CONCURRENT_GROUP_ID_STABLE / CANCEL_ALL_SUBMITTED_JOBS / TAB_SCOPED_SHARED_TASK_CLEANUP_PATCHED / CLOSING_GROUP_REUSE_FENCE_PATCHED / V8_TARGETED_REGRESSION_PASS / PER_ENGINE_CANCEL_CODE_PRESERVED_TO_UI / PREOPEN_PAUSE_INTENT_CLEANUP / MANAGER_WIDE_CANCEL_STATUS_UI / SOURCE_GUARD_PINS_UPDATED / V8_QUEUE_13_OF_13_PASS / V8_MANAGER_17_OF_17_PASS / V8_RETRY_GROUP_HARNESS_12_OF_12_PASS / V8_SYNTAX_8_OF_8_PASS / NATIVE_NODE_NOT_RUN / CI_NOT_EXECUTED_JOBS_EMPTY / HOST_NOT_RUN / DURABLE_RETRY_PHASE_JOURNAL_PATCHED / PRE_NAVIGATION_ONNEXT_JOURNALED / UPLOAD_HANDOFF_PHASE_JOURNALED / MANUAL_REPLAY_GATE / RECOVERY_CENTER_V8_9_OF_9_PASS / MANAGER_JOB_STATE_V8_23_ASSERTIONS_PASS / MANAGER_RESTART_MANUAL_GATE_WIRED / MANAGER_GENERATION_RESOLVED / EXPLICIT_GALLERY_RECOVERY_TERMINAL_REOPEN_PATCHED / RETRY_CHECKPOINT_DIGEST_REVALIDATED_AT_LATEST_SNAPSHOT_AND_FINAL_CAS / STAGED_PAYLOAD_UTF8_AND_CANONICAL_JSON_VALIDATED / FOCUSED_V8_PASS / NATIVE_CJS_NOT_RUN / CI_NOT_EXECUTED_JOBS_EMPTY / RETRY-CHECKPOINT-LIVE-DIGEST-CAS-12 / RETRY-STAGED-PAYLOAD-CANONICAL-13|`gallery-retry-queue.js` 现在只承担同图库去重、代次状态、暂停 staging、提交状态和用户控制；非暂停状态下将全部待执行引擎请求立即提交后台。后台并发 retry admission 通过 `galleryRetryManagerGroupIds` 预留稳定 manager taskId，避免多个首批引擎同时启动时各自创建不同任务组；所有同一图库 taskId+createdAt 的 manager jobs 使用相同 `serialKey`。`adaptive-search-scheduler.js` 在候选选择中只允许同一 serial lane 最早 sequence 执行，并在 active lane、safePoint park/resume、完成/取消后正确释放；同图库 FIFO 不被后续高 priority 引擎越过，不同图库仍可共享全局槽位。取消按钮向全部已提交 engineId 发送独立取消请求；manager 的 cancelled outcome 通过 background runtime response 保留 `TASK_CANCELLED` code，再由 `gallery.js` 传给本地队列，因此单引擎取消显示为取消而不是失败；状态文案区分本地待提交项和已提交 manager jobs 的取消过程。空任务组关闭时清除尚未打开的暂停意图及 groupId。显式暂停期间新增项仍留在本地暂停 staging，恢复后再提交，避免 pause 消息未确认前发生误启动。safePoint 仍只覆盖 recovery lease 后的网络准入前；本轮补入重搜阶段日志：创建采集页前、上传交接前/返回后、结果就绪后、分页中间批次/页提交、下一页导航前均写入 taskId+createdAt+engineId+tabId+page/document 身份；checkpoint 明确 requiresUserAction=true、replaySafe=false，成功提交清空，失败保留；分页目标只接受同源 HTTP(S) URL，documentId 限长并拒绝控制字符。该日志用于判断恢复边界，不代表可自动续跑；MV3 worker restart 自动恢复仍未完成。 本轮补齐图库终态恢复窄权限：仅显式 gallery recovery 可将 gallery done→interrupted，批量任务和普通图片任务不开放该转换。只读恢复 checkpoint 在最新快照及最终写锁 CAS 内重算 SHA-256；暂存 payload 校验真实 UTF-8 byteLength 与规范 JSON 序列化。定向 V8 正例/篡改反例通过；Node/CI/Host 未运行。| 下一步将已持久化的阶段 checkpoint 与人工续作路径形成幂等协议：核验原 tab/document、上传回执、已提交图像和分页游标后，只对可证明安全的阶段开放用户触发的继续；不确定上传/导航仍拒绝自动重放。随后执行原生 Node、真实 Actions Runner、Chromium、真实网站及 Windows Host 分层验收。；关闭单个图库标签前检查是否仍有其他标签引用同一 taskId；存在兄弟标签时不取消任务组、不写取消围栏。最后一个标签离开才取消并关闭 manager group。关闭状态在 close promise 完成前保持，拒绝重复 close 和新重试复用旧 taskId；异步清理仅在 Map 仍指向原 group 对象时删除对应 generation 的 groupId。V8 isolate 双标签共享、最后标签关闭、重复 close 针对性回归通过；原生 Node/CI/Host 仍待执行。
| INITIAL-ENGINE-RUN-MANAGER-01 | P1 | 全局搜索任务管理器（完整 9 项范围）：多独立任务共享唯一槽位；关键词/图片上传分通道；Gallery Retry/每引擎重试/自定义反向引擎/批量引擎/legacy 搜索统一调度；安全暂停并释放槽位；协作式取消；全引擎手动优先级与管理总览/每引擎控制 UI；可观测资源信号；公平调度、动态降载、代次围栏和已采结果保护 | GLOBAL_MANAGER_CORE_PATCHED / INITIAL_SEARCH_SHARED_POOL_WIRED / GALLERY_RETRY_DYNAMIC_GROUP_WIRED / GALLERY_RETRY_ALL_UNPAUSED_JOBS_SUBMITTED / GALLERY_SERIAL_LANE_FIFO / CROSS_GALLERY_SHARED_SLOTS / CONCURRENT_GROUP_RESERVATION_FENCED / SAFEPOINT_REQUEUE_PRESERVES_LANE_HEAD / MANAGER_WIDE_RETRY_CANCEL_UI / PER_ENGINE_CANCEL_CODE_PRESERVED / CUSTOM_REVERSE_ENGINE_SHARED_POOL_WIRED / BATCH_ENGINE_SHARED_POOL_WIRED / LEGACY_SEARCH_GROUPS_SHARED_POOL_WIRED / GLOBAL_TASK_OVERVIEW_UI_WIRED / GLOBAL_ENGINE_PRIORITY_UI_WIRED / PER_ENGINE_PENDING_PAUSE_CANCEL_UI_WIRED / GLOBAL_TASK_CANCEL_WIRED / OBSERVED_RESOURCE_TELEMETRY_FEATURE_DETECT_WIRED / RESOURCE_PRESSURE_DOWNSHIFT_WIRED / MANAGER_TESTS_17_OF_17_PASS / GALLERY_QUEUE_TESTS_13_OF_13_PASS / RETRY_GROUP_HARNESS_12_OF_12_PASS / V8_SYNTAX_8_OF_8_PASS / GALLERY_PAUSED_STAGING_REMAINS / DURABLE_RETRY_PHASE_JOURNAL_PATCHED / NAVIGATION_ONNEXT_JOURNALED / UPLOAD_REPLAY_FAIL_CLOSED / RECOVERY_TEST_V8_23_ASSERTIONS_PASS / MV3_AUTO_REPLAY_REMAINS_DISABLED / RECOVERY_INDEX_STAGE_HINT_PATCHED / RECOVERY_INDEX_V8_5_OF_5_PASS / RECOVERY_CENTER_STAGE_GUIDANCE_PATCHED / RECOVERY_CENTER_V8_TEST_9_OF_9_PASS / DURABLE_MANAGER_JOB_LIFECYCLE / RESTART_RECONCILIATION_V8_7_OF_7_PASS / CHECKPOINT_TASK_GENERATION_FENCE_PATCHED / PERSISTENT_QUEUE_DONE_TERMINAL_FENCE_PATCHED / PERSISTENT_QUEUE_TARGETED_NATIVE_NODE_PASS / NATIVE_NODE_NOT_RUN / CI_NOT_EXECUTED_JOBS_EMPTY / HOST_NOT_RUN / UPLOAD_FAILURE_ISOLATION_BEHAVIOR_TEST_WIRED / UPLOAD_KIND_CAP_BEHAVIOR_TEST_WIRED / CURRENT_HEAD_CJS_PENDING / UPLOAD_FAILURE_ISOLATION_AND_KIND_CAP_CI_PASS_386BF / CURRENT_HEAD_GUARD_RECHECK_PENDING / CURRENT_HEAD_CJS_394_OF_394_PASS / ENGINE_RUN_MANAGER_11_OF_11_PASS / CONCURRENT_ENGINE_RECOVERY_9_OF_9_PASS / GALLERY_RETRY_ORIGINAL_GROUP_21_SCENARIOS_PASS / MAIN_V4_37_OF_37_PASS / DOWNLOAD_EVIDENCE_24_OF_24_PASS / SEVEN_PAGE_UI_DOM_22_OF_22_PASS / WORKFLOW_SYNTAX_6_OF_6_PASS| PR #102 当前检查点 Commit `9f37fb2ce96283c0d193923e3f5661fffc129694` / Tree `c3a0ac6ecec1a1cdb77f6917ce6b2c598ceab7d0`；本轮 Manager 生命周期源码 Commit `80d7644ff963ff825ffa2383e603e483b1538968` / Tree `b02b44bc454263b0e4cbc1bf74eecaa429d9ee15`；产品 Manifest `4.0.0.28` Blob `8c69a2f339d3aa1667bdc88b51334adf8810cd14`，`CURRENT-BASELINE.md` Blob `6d435f416b22cddec9853a7e6ec2b2b1d66c680a`。源码 Blob：`adaptive-search-scheduler.js` `6d498226be6fb4096341ab51f9182eb119825b7e`；`background.js` `0643271b6a37ac136f94a9a314b13107d2d8df09`；`gallery.js` `b74b9d1f65cd48c8dbe365857c375c1b4dfd0f26`；`tasks.js` `da3628b5e4a4381d01268b459c011785fe7be634`；`gallery-retry-queue.js` `daadd98fa6b07dba45478cd689d7c3776ff69d88`。测试 Blob：`tests/global-search-task-manager.cjs` `11fe52a0a833ce2f3fed632fd54c361e104ff4cb`；`tests/gallery-retry-queue.cjs` `94d771b94e931317cfd9b4b0bf4fb107fbdfd8b1`；`tests/main-v4-retry-final-write-fence.cjs` `f0bc00210b8e38082fb54025814c72f9a0952d69`。`tools/main_integration_guard.py` Blob `c4b078357c50df2ce17c09b811837019a7456179` 已更新 scheduler、background、gallery、gallery-retry-queue 和三份相关测试的精确 Blob pins；workflow Blob `74421d46306da9249c27a3b8b0ca6cabb7481a78` 已包含三个 CJS 入口。工具侧 V8 isolate/harness：manager 17/17、Gallery Retry queue 13/13、retry write-fence / concurrent group / cancellation-code harness 12/12、8/8 JS/CJS 语法解析通过；这些不是 Node 原生进程执行。PR pull_request runs=[]；Push Run `50566476867` completed/failure 但 jobs=[]、artifacts=[]，分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`。本机 Node v22.16.0 可用，但容器无法解析 github.com，无法建立源码 checkout，因此原生 Node 测试 NOT_RUN。Windows Chrome、真实站点、独立 Agent 审查均 NOT_RUN。PR #102 仍 OPEN / Draft / 未合并；不打包、不 Ready、不发布。源码和首轮测试以一个 tree commit 集中写入，后续根据新测试证据分别迭代，guard 与 ledger 随后追齐；最终源码—测试—guard 不是同一 commit 原子写入，按 ANTI-START-21 留痕，未重写历史。Gallery Retry manager job 生命周期已按精确图库代次持久化并在 Worker 重启时人工恢复对账；下一步仅推进阶段 checkpoint 的用户触发幂等续作，不自动重传或导航。其他 manager 任务类型仍按各自持久化协议独立验收。 本轮补齐通用持久化队列终态防复活：普通 done→running 被拒绝，仅保留显式 cancelled batch retry 与 gallery done→interrupted recovery。源码 `persistent-task-queue.js` `d14409fa7be1a99abd64a16d30d96138103add49`，回归 `tests/main-v4-concurrent-engine-recovery.cjs` `e24befc5cf84d5d2cc25d82c29a6e415010aaf24`，Guard `0e87db6c9b71677fe1d0fd835bf9f4d05e0717c7`。PR Run `50633950372` / Job `156238885031` 与 Push Run `50633947584` / Job `156238848368` 同 HEAD `41234a9835a625439500f85d199b962992ee97d9`，Node 20 回归与完整 source Guard 均 PASS，Guard admission PASS / append_only true；两次均无 artifacts。该项已获定向原生 CI 证据，但全局管理器其余契约、真实 MV3 重启及 Windows Host 仍 NOT_RUN。 最新精确证据：PR HEAD b5ee0e5a5f65b93226eb1073e4d7804ea6812972（生产/测试源码提交 5e7e02a1bfedb8317980cea06d9a98dbe43d9487；merge checkout 062e9ce789403e547706791d2ee2b1bc11c2ac28）。Main V4 Run 51884568234 37/37 PASS；CJS 394/394、0 FAIL、0 missing；Download Evidence Run 51884568218（24/24）与七页面离线 DOM 22/22 PASS；Workflow Syntax Run 51884568208 actionlint 6/6。 另：engine-run-manager.cjs 11/11、main-v4-concurrent-engine-recovery.cjs 9/9、main-v4-retry-original-group.cjs 21 个原群组恢复场景均在当前 CJS 报告中执行通过；跨引擎来源回归 4 组为 synthetic fixture。真实 MV3 Worker 崩溃重启、Windows Chrome/Native Host 与真实站点仍 NOT_RUN；本轮为 SELF_REVIEW，无真实独立 Agent spawn。
| VISUAL-ENTRY-PROVIDER-MATRIX-01 | P1 | 审查视觉搜索入口跨引擎共享扫描器与 provider-specific 路由，避免未经证据扩大跨域 iframe 例外 | AUDIT_SOURCE_COMPLETE / BING_BAIDU_CASES_WIRED / NATIVE_NODE_NOT_RUN / LIVE_SITE_NOT_RUN | 已审查 Google/Bing exact input、Yandex/KZ、Pinterest、Baidu/Sogou、Lenso、3D66、知末/集简分派；新增 Bing exact input 与 Baidu ranked scan 失败关闭反例。其它引擎的独立路径已有专项资产，但不等于本轮实站验证。 | 原生 Node visual-entry completeness、visual upload recovery、Yandex KZ/ TR、Pinterest、3D66、Lenso、Sogou DOM 专项；随后真实站点逐引擎验证 input-ready、handoff、结果回执与图库回读。 |---|
| YTR-OUTPUT-PATH-SAFETY-01 | P1 | manifest/replay 输出路径不得与原图、CSV、97 张结果图、manifest、receipt、安装包或证据文件重合；规范路径、符号链接、硬链接统一识别 | INTEGRATED |Run 850（PR HEAD `23ebe225`）Step 13 `m149-yandex-97-hardening.py` PASS：同路径/规范别名、符号链接、硬链接保护、原始字节不变、原子写入失败清理及根外 symlink 拒绝；生产 helper 与 hardening 测试 Blob 未在后续修改。Run 859 新 HEAD 全量复核待执行。；Run 862 主准入 CJS 377/379、整体 FAIL，不能作为本项全量通过；本项源码已集成，最新 PR HEAD 7dbdb7fa94fcc73fedb5eb115620b50d655e9d63 的 Run 866 仍排队，保持 CI_PENDING，未标 VERIFIED。| 同路径、规范别名、符号链接、硬链接及报告输出冲突回归通过；所有原始字节不变，失败临时文件清理；历史 97 张素材与原始日志保持只读 |
| YTR-RECEIPT-IDENTITY-01 | P1 | 回执绑定可信 commit、实际安装 ZIP SHA-256、扩展版本、Windows/Chrome、带时区 runAt、上传输入 SHA 与证据文件摘要 | INTEGRATED |Run 850 的回执验证前 22 项通过：历史素材不变、97 张路径、candidate/ZIP/input SHA、Windows Chrome、时区、证据字节摘要及错任务/错图拒绝均 PASS；随后失败是测试夹具将 `images` Path 当 dict 下标，已改为 `images / imageFile`，未改 receipt 逻辑。Run 859 待复验。；Run 862 主准入 CJS 377/379、整体 FAIL，不能作为本项全量通过；本项源码已集成，最新 PR HEAD 7dbdb7fa94fcc73fedb5eb115620b50d655e9d63 的 Run 866 仍排队，保持 CI_PENDING，未标 VERIFIED。| 错候选/错包/错输入/错误平台、无时区、证据缺失或篡改反例通过；accepted 始终 false，人工验收独立 |
| YTR-IMAGE-PATH-CONTAINMENT-01 | P1 | replay manifest 的 input/result image 路径 resolve 后必须仍位于 images-root 内 | INTEGRATED |Run 850 先通过 `all 97 images and input path are contained` 与外部路径拒绝检查；完整回执遍历在测试夹具 `Path` 下标错误处中断，未得全量结果。现修正路径拼接，Run 859 待完整验证。；Run 862 主准入 CJS 377/379、整体 FAIL，不能作为本项全量通过；本项源码已集成，最新 PR HEAD 7dbdb7fa94fcc73fedb5eb115620b50d655e9d63 的 Run 866 仍排队，保持 CI_PENDING，未标 VERIFIED。| 根内文件可读、外部符号链接拒绝、缺原件 BLOCKED；不补造历史素材，历史原图与回放记录不改写 |
| BUILD-GATE-OPTIMIZATION-01 | P1 | build_alpha、render_engine_icons、imu_inventory、main_integration_guard 的强制门禁不依赖 Python assert | INTEGRATED |Run 850 Step 13 `m149-yandex-97-hardening.py` PASS：构建/图标/IMU/Guard 的显式 require、AST 无优化型 assert、普通与优化模式负例及 IMU 原始夹具恢复均通过；Run 859 新 HEAD 复核待执行。；Run 862 主准入 CJS 377/379、整体 FAIL，不能作为本项全量通过；本项源码已集成，最新 PR HEAD 7dbdb7fa94fcc73fedb5eb115620b50d655e9d63 的 Run 866 仍排队，保持 CI_PENDING，未标 VERIFIED。| AST 无 Assert；普通、python -O、PYTHONOPTIMIZE=1 同一反例保持失败；构建依赖/CRC/回读、SVG/PNG SHA、IMU 唯一性/行引用门禁均回归 |
| ARCHIVE-FILESET-CONTRACT-01 | P2 | build_alpha 与 rc3_audit 共用单一 runtime ZIP 文件集规则 | INTEGRATED |Run 850 Step 13 PASS：构建器/RC3 共用 `runtime_archive_contract.py`、精确 ZIP 成员集合、DEV_ONLY 名称/符号单点定义及交接文档排除均通过；Run 859 新 HEAD 复核待执行。；Run 862 主准入 CJS 377/379、整体 FAIL，不能作为本项全量通过；本项源码已集成，最新 PR HEAD 7dbdb7fa94fcc73fedb5eb115620b50d655e9d63 的 Run 866 仍排队，保持 CI_PENDING，未标 VERIFIED。| 同一 commit/tree 下 expected ZIP 集一致；AGENTS/CURRENT-BASELINE、docs/tests/tools、DEV_ONLY 与任意非 runtime 根文件边界通过 |
| BATCH-RESULT-DEDUP-01 | P1 | 实时搜索与批量搜索按引擎/单次执行合并首批和续采重复结果，保留来源与原卡身份 | INTEGRATED |Run 850 已将 `r15-s61-upload-replay.cjs` 与 `r15-s61-s63-persistence-fence.cjs` 从失败集合中修复；剩余 live/batch 搜索夹具缺少 `identity/joinProvenance`，现通过 spread 真实 `search-continuation.js` 补齐而不替换生产 helper。Run 859 待全量 CJS 验证。；Run 862 主准入 CJS 377/379、整体 FAIL，不能作为本项全量通过；本项源码已集成，最新 PR HEAD 7dbdb7fa94fcc73fedb5eb115620b50d655e9d63 的 Run 866 仍排队，保持 CI_PENDING，未标 VERIFIED。| 新 CI CJS 全量回归、空尾批保留中间结果、跨引擎隔离、任务切换围栏及来源回读 PASS；真实站点另验 |
| VISUAL-PROBE-COMPLETENESS-01 | P1 | DOM/Shadow DOM/同源 frame 探测全局有界且不完整时禁止唯一控件交接 | INTEGRATED |Run 850 两个失败来自测试环境：3D66 busy 样本错误使用 `lens.google.com`，视觉按钮 fixture 将非 iframe 查询返回按钮节点并触发不完整扫描；已分别修正 host 与 iframe selector。生产 scanner fail-closed 逻辑未放宽，Run 859 待复验。；Run 862 主准入 CJS 377/379、整体 FAIL，不能作为本项全量通过；本项源码已集成，最新 PR HEAD 7dbdb7fa94fcc73fedb5eb115620b50d655e9d63 的 Run 866 仍排队，保持 CI_PENDING，未标 VERIFIED。| 完整唯一/双控件/第 221 控件/Shadow scope 与91匹配/全局节点/同源与不可读iframe/hidden/busy/disabled/capture回归；真实网站与Windows Chrome验收 |
| VISUAL-NEGATIVE-BOUNDARY-01 | P2 | 统一语义负例边界，避免 interface/surface 误伤并保留个人资料/发布负例 | INTEGRATED |Run 850 visual-entry 用例在最终 3D66 host fixture 断言失败前已执行语义正/负例；该轮不记整体 PASS。现仅修正错误域名夹具，保持 `interface/surface` 正例及 face/avatar/profile/create-pin/中文登录验证码负例约束，Run 859 待复验。；Run 862 主准入 CJS 377/379、整体 FAIL，不能作为本项全量通过；本项源码已集成，最新 PR HEAD 7dbdb7fa94fcc73fedb5eb115620b50d655e9d63 的 Run 866 仍排队，保持 CI_PENDING，未标 VERIFIED。| interface/surface 正例、face/avatar/profile/create-pin/中文登录验证码负例通过，并复查全部调用点 |
| GUARD-LEDGER-IDENTITY-01 | P2 | 动态台账结构验证与即时父提交历史后缀保护，稳定源码/测试继续精确 pin | INTEGRATED |Run 850 Guard Step 5 明确拒绝 `tests/r15-s61-s63-persistence-fence.cjs` 未授权的 SOURCE→HEAD Blob 变化；已补精确 before/after/test Blob 条目，并同步本批所有受影响测试 pin。Run 859 待验证 Guard self-test 与真实 PR merge checkout。；Run 862 主准入 CJS 377/379、整体 FAIL，不能作为本项全量通过；本项源码已集成，最新 PR HEAD 7dbdb7fa94fcc73fedb5eb115620b50d655e9d63 的 Run 866 仍排队，保持 CI_PENDING，未标 VERIFIED。| Guard self-test、PR merge checkout 与直接分支 HEAD 两种父关系测试；验证活动表外旧字节不可改写 |
| HOST-R2-01 / 旧 HOST-003-A/D、004-F；UI-02 | P0 | 聚合任务历史建立失败／排队卡死 | INTEGRATED | 08:17:21 聚合三站排队、0条、历史建立失败提示；后续搜索页存在，但尚不能证明由同一次失败提交打开；源码证实openSearches先beginAggregate排队，history admission拒绝只finishAggregate改消息不终止站点；已对真实失败分支与本次异常收尾增加terminal状态，未开始/运行站标failed，保留已成功站及已得计数；拒绝仍不派发，保留后端返回的有界错误文本。真实身份冲突或写入失败的底层原因尚未取得；待实机独立关键词日志。  后台历史创建新增仅书签准入路径的锁内关闭复查、损坏存储拒绝、冲突/写入/回读明确错误码；不覆盖异常历史；实机具体根因仍待日志。 本轮复现真实saveSearchHistory在书签任务写入后仅对象字段顺序改变时错误报BOOKMARK_HISTORY_CREATE_NOT_CONFIRMED（已写一份、派发阻断）；复用现有批量历史规范化比较，允许字段顺序差异，不允许数组记录顺序、任务/目标值变化；写入后读取异常单列BOOKMARK_HISTORY_READBACK_FAILED，禁止误派发或自动重复写入。原生产函数反例及4组V8故障注入通过（实际身份模块、模拟Chrome存储/URL），JS语法PASS；新增完整Node测试随CI验证。原用户现场原因仍需原任务诊断，不能由模拟反例直接认定。 原任务正式采集入口补耐久历史身份校验：旧函数find首条记录可在重复任务或别名碰撞情况下误接管，且按关键词猜测旧任务；新函数只接受唯一id/taskId/searchTaskId及已终结的原生已完成目标、确定性targetRunId、无重复目标与选择，不把定向或未确认历史转成正式采集。11组13断言V8生产函数+实际identity模块通过，旧重复任务反例失败；完整Node CI、宿主、独立审查待验。 CI47815593476/Job146618398042 唯一CJS失败m153-bookmark-collection-identity.cjs：旧夹具缺id/taskId/status/searchMode、VM缺JingSouIdentity且旧正例允许无历史。按生产实际历史结构及身份契约更新夹具、注入实际Identity，保留原目标越界拒绝，新增删除历史、定向目标、重复历史反例；V8执行该真实测试区段11断言PASS。未放宽生产门禁，完整Node CI待复验。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 | 重现从搜索提交→原子历史创建→派发→结果回执；查身份冲突/写入失败具体错误，不绕过历史写入保护。失败必须终止并说明；成功只创建一份任务，状态可读回。 |
| HOST-R2-02 / 旧 HOST-003-A/B/C、004-F；UI-02/06 | P0 | 无结果、异常、超时及任务终态 | INTEGRATED | 08:17:39 牛博网 Google 定向页明确无匹配；聚合仍等待。两图关联需以任务回执确认；Pinterest 异常不等同无结果；Google现有同文档双读保留；新增明确中文/英文无结果文本且无结果标题的识别，必须两次同文档都确证才能返回空数组，单次/不稳定/普通采集空仍拒绝；终态empty单列，禁止保存空预览；历史准入失败不再无限排队。取消、独立超时及完整站点终态仍待补齐，不提前关闭。 聚合取消独立显示cancelled，已核验批次保留；实际派发共享isCurrent判定，不覆盖后续新任务；普通正式采集增加逐站及采集检查输入围栏，不将改变的输入写入新批次。 全失败回执锁内取消围栏保留原原子写入；实际CI唯一M153旧null断言已更新为checkInputs及锁内写前验证。  确证empty时同步清除同站旧预览，避免0条仍显示旧卡片。 本轮源码以本行Git blame为准，未核销实机；最新完整CI待验。 Google定向无结果识别补人机验证文本优先拒绝：复现无captcha控件但异常流量／验证提示与残留无结果文案同时存在时旧函数误报empty；新函数识别明确中英文challenge，保留正常确证空结果，5组V8 DOM替身测试通过。不能据空解析或人工验证关闭标签。自动关闭配置与全引擎现场仍待独立核验。 旧反例失败，新源码语法PASS；完整Node CI、实机、独立审查仍待验，以本行Git blame关联精确提交。 新增本次搜索默认不勾选的Google定向确证无结果自动关闭选项；仅初始派发新建后台tab，同文档双读明确无结果后再独立文档绑定读取，连续检查当前任务、tab/window/URL/加载状态、未激活/未固定/未播放/未丢弃，关闭成功删除原绑定，失败保留。18组36断言模拟Chrome故障注入PASS；Chrome tabs.remove不是文档原子操作，末次检查后仍存在极小竞态，Windows实机待验。无证据的其他引擎不自动关闭，后续按真实页面判据接入。 Google定向结果在原有限等待轮次耗尽时返回明确GOOGLE_PREVIEW_TIMEOUT，聚合和诊断显示timeout终态，不把加载未完成/采集空当确证无结果，不自动关闭超时页；同文档双读确证empty及未知异常保留原语义，原历史打开回执独立不改写。重搜/学习入口保留原文档约束；13断言生产函数+模拟Chrome故障注入通过（加载、未渲染、空解析、上下文变化、权限、验证、确证空、有效结果及陈旧卡片清理）。不声称Chrome API卡死有硬截止或已覆盖全部引擎，真实宿主与独立审查待验。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 | 公共状态机区分排队、加载、采集、成功、确证无结果、超时、失败、取消、部分成功；单站有界结束，全站终止后整任务结束。保留已得结果；确认真实无结果后按配置关闭本任务拥有的页，不关闭用户原页或需要人工验证页。建议30s/30s/20s/30s及单站90s只是候选，先审计现有阈值/排队/站点差异再定，不盲改。 |
| HOST-R2-03 / 旧 HOST-003-A/C/D、004-F；UI-02/06 | P0 | 聚合刷新、停止、指定站重搜 | INTEGRATED | 08:17:21 聚合页面未见直接刷新、停止及异常站重搜入口 聚合工具栏新增当前视图刷新与停止后续派发；取消状态与迟到回执隔离，保留本次已核验批次，正式采集不自动启动；正在执行的外部动作按原安全门禁结束，不宣称撤销已提交请求。跨阶段停止正式采集已接入：聚合自动采集、公共排队、每站和落盘前围栏；已提交的原子写入安全结束；新增聚合原任务恢复按钮，复用既有恢复条件。指定站独立重搜与历史回执仍未完成。生产停止函数11断言通过。 补齐派发结束但历史写入尚未完成时取消围栏，阻止已请求停止的任务触发自动正式采集。 新增指定站原标签重搜/复核：保留原task/targetRunId/文档绑定；Google原标签精确文档发一次GET并要求新文档，原生规则只复核原已提交文档，POST不再提交；其他站、群组、历史原成功结果不变。历史新增单站CAS回执，不放宽原初次终态；无文档、原规则变化、归档预览、待恢复任务禁用。无原标签/文档时不能原组重搜，明确禁用；已保存原生采集快照不扩大，后续正式采集计划扩展仍待验。生产门禁7组、history planner10断言（依赖夹具）通过，完整CI与真实宿主待核。  指定站重搜已接原文档并受原任务回执保护；Run47796426793 CJS322/323 唯一m148旧调用参数断言失败，本提交补回调身份断言。 Run47797544009 CJS323/323、B06实际离线DOM82/82通过。刷新从纯重绘升级为原任务存储双读：核验task/query/target/原生计划/预览来源，正式保存与待恢复分别显示；不触发网络或写入、不接管外部任务、不覆盖本次二次核验证据。历史视图使用原archive/preview ID重新核验，缺失或变化保留旧视图并提示。生产投影V8依赖夹具6组通过，真实模块17断言及CI待核。 Run47799353085 HEAD718299dd 完整CJS323/323、B06通过，正式回读源码已集成；真实Windows交互仍待验。 本轮生产回读补正式采集失败历史回执投影：保留原搜索样本、不冒充已保存，失败计数/消息独立；全失败且无本任务正式快照时提供原任务采集恢复，必须同任务已确认历史、同会话样本；自动/人工采集与恢复后回读。原正式快照扩展仍需保持图库planFingerprint契约，本次不放宽该门禁。 本轮源码以本行Git blame为准，未核销实机；最新完整CI待验。 集中补齐指定站重搜后正式采集追加：原任务历史回执确认、同会话原文档样本保留；显式补采选择后冻结原有计划前缀，追加新站，成功旧批次不重采；规则/查询/任务/目标身份变更拒绝，恢复沿用精确计划顺序。图库仅接受原v2计划SHA精确有序前缀且新增目标有正式历史回执的扩展，旧批次指纹及原图项身份仍保持原严格核验，不覆盖旧卡片或用户操作。 原实现拒绝合法追加的反例复现；V8 17断言通过（身份、URL、摘要实现为夹具，Node真实WebCrypto测试已添加未运行），语法PASS。完整CI、真实Windows及独立审查待验，不核销。 补完整生产调用链回归：原collectResources入口8种（显式追加/取消/查询变化/无样本/旧规则变化/授权期间变化/他任务/重复ID）41断言；实际catalog/identity/gallery发布函数6种（追加、规则改变、旧批次改变、异任务回执、回执待补偿、保留用户删卡）22断言，旧发布代码BOOKMARK_GALLERY_EXISTING_CONFLICT反例复现，新代码PASS。V8依赖URL、摘要、Chrome存储模拟，Node真实WebCrypto与实际gallery-quality测试已登记，完整CI尚待确认；不以夹具替代真实站点和独立验收。 CI47810251583 / Job146598833325 对应697d7598，Steps4–24完整开发回归成功，Step25正式准入失败；前次补采及图库新增用例已随真实Node CI通过。 原任务正式采集入口补耐久历史身份校验：旧函数find首条记录可在重复任务或别名碰撞情况下误接管，且按关键词猜测旧任务；新函数只接受唯一id/taskId/searchTaskId及已终结的原生已完成目标、确定性targetRunId、无重复目标与选择，不把定向或未确认历史转成正式采集。11组13断言V8生产函数+实际identity模块通过，旧重复任务反例失败；完整Node CI、宿主、独立审查待验。 CI47815593476/Job146618398042 唯一CJS失败m153-bookmark-collection-identity.cjs：旧夹具缺id/taskId/status/searchMode、VM缺JingSouIdentity且旧正例允许无历史。按生产实际历史结构及身份契约更新夹具、注入实际Identity，保留原目标越界拒绝，新增删除历史、定向目标、重复历史反例；V8执行该真实测试区段11断言PASS。未放宽生产门禁，完整Node CI待复验。 指定站重搜入口不再采用首条匹配历史：检查唯一三重身份、终态、全部原目标/模式/host/sourceOrigin；授权、FIFO及正式规则异步复查之后重新读取原历史，变化则不派发；耐久回执后复读原采集交接上下文和目标已完成状态，拒绝跨工作台接管其他任务，不宣称可补采未确认样本。12组48断言生产重搜函数故障注入PASS（模拟Chrome、URL/规则/采集依赖），真实外站仍待验。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 书签命名图库原样重开旧别名冲突门禁补齐：现行 catalog 提早返回路径先校验旧别名，并在最后回读时复核。实际函数依赖模拟旧1/3、新3/3；长期回归新增2组未运行，源码 9a2c56d389fe373e55dd3a5d69f82c0f42426020，测试 58b88a9f50de971a668db5f0db5200fa008eeae7；27历史项、完整CI及宿主状态不变。 | 保留已确认聚合布局；自动渐进更新，刷新只读回当前任务，停止有界取消，重搜异常站仍属原群组；禁用理由、空状态和进度真实，禁止迟到回执覆盖新任务。 |
| HOST-R2-04 / 旧 HOST-003-B/E、004-E/G；UI-02 | P0 | Google 定向结果返回与二次采集 | INTEGRATED | 08:18:10 文轩网定向搜索显示1个搜索入口链接；不是一本具体书籍；聚合回执缺失原因仍待核对 Google定向预览增加同一文档最多8组双读、未渲染/非终态空数组才重测、确证无结果或稳定链接立即返回、矛盾无结果/换文档/来源异常拒绝；卡片明确网站入口/搜索入口/未核验文件格式/未核验详情链接，预览卡提供学习／补采规则入口，未确认规则不自动采集。V8实际延迟结果4读1等待、链接形态5断言通过；独立详情规则二次采集仍待站点证据。 Google定向重搜追加新目标预览快照时验证原站点/任务/历史，拒绝覆盖已保存的原预览或复活已删除快照；同一页面绑定回读，仍不冒充已核验详情资源。  仅当前定向预览的精确同源详情、现行正式部署规则且有来源图能力、额度1–3内，经授权/原任务/规则复查与双读字节核验后可追加预览来源图证据；不改历史、不宣称原图。 Run47797544009 CJS323/323、B06 82/82；详情来源图核验已接入公共验收，但真实网站能力/回执仍待验。 本轮复现同URL先出现Google预览、后出现原生资源时，聚合去重错误继承预览标题/类型/封面并以正式卡片显示；统一聚合先采用原生/归档证据作为主来源，混合卡片明确标注定向预览来源数量，独立筛选定向仍保持预览，保留原数据、原站点及去重契约。生产catalog聚合反例复现，新14断言V8模拟通过，URL为夹具；Node/真实站点待验。 定向预览入口在明确人工验证文字下拒绝读取或确证空结果，避免挑战页面误归类。 旧反例失败，新源码语法PASS；完整Node CI、实机、独立审查仍待验，以本行Git blame关联精确提交。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 | 可核验链接及时回传；区别网站入口/搜索页/具体详情/文件，保留来源预览；有已验证规则且权限与身份匹配才二次采集，无规则保留预览并提供学习/补采；链接数与真实资源数独立。不得凭入口生成书籍、封面、作者或原图。 |
| HOST-R2-05 / 旧 HOST-004-H；UI-01 | P1 | 书签树单行省略与悬停全称 | INTEGRATED | 08:20:29 长网站名称跨行，复选框与文字对齐不统一；现有书签节点文本换为带完整title的span，单行ellipsis、复选框与箭头对齐，保留原层级与选择逻辑；CSS针对实际长名换行修复，完整页面DOM/Windows未验，拖动列宽待核。  新增可拖动及键盘操作的书签栏宽度控件230–520px，受窗口宽度限制；独立页面和嵌入页面共享宽度变量；窄屏自动单列，切回桌面恢复当前会话宽度，不修改用户书签或持久存储。V8生产控制器12断言通过；新增实际离线Chromium几何、键盘、筛选选择保护及窄屏6项断言已登记，尚待CI。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 | 每个网站/文件夹固定一行，省略号，悬停显示全称/网址；保留层级、展开与勾选，统一行高及箭头，核对栏宽调整、深层缩进、窄屏；不修改原书签。 旧M148 bookmark-filter原测试通过仅夹具导入别名映射到现行真实filterBookmarkTree，旧现行5/6→修复后6/6；现行m160 8/8（NFKC多词跨字段、文件夹路径、13,896叶、大树与原树隔离）。复用resource/search-scope.js，不恢复重复模块。原图书签选择/派发契约保留；实际宿主未验。新Blob a689ce8482f1c5b332580b5222aad334d059ecb1 / 7628fa2739ede1668d340ac76c49de154ea4c84f。 |
| HOST-R2-06 / 旧 HOST-004-B/D/E/H、005；UI-01–06及主面板/图库 | P1 | 全插件复选框与多选统一 | INTEGRATED | 用户明确复选框复用现有多种选择方式 资源工作台书签叶、搜索计划、收藏、正式/定向历史接入既有gallery-selection稳定ID Shift范围；增加筛选内反选、保留筛选外选择、显示筛选外数量及批量操作确认；收藏与历史保留原记录快照，变化记录不再选中；书签文件夹原半选和全选保留。V8 13896条选择夹具10断言通过；全界面其他入口与实际DOM待核。  网站规则表增加共享书签选择、Shift范围、当前筛选全选/反选/清除，筛选外保留，规则编辑共享原选择。 增加13896实际离线DOM夹具，跨70页最后一站选择、筛选外保留、全选/反选使用正式界面；CI待核。 Run47799353085 B06 89/89，13,896条实际离线DOM跨页及过滤范围批选通过；本次补主面板普通搜索历史Shift连选/反选/清空，复用gallery-selection并保持筛选外选择和焦点，实际生产逻辑8断言通过，新增离线DOM待CI。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 本轮补批量图库框选：复用公共JingSouGallerySelection.intersects；实际旧函数模拟反例存在取消/失焦/跨pointer/替换任务或DOM后误选、残留高亮，修复任务对象/原渲染节点/手势身份围栏与取消清理。新增12组实际生产函数V8模拟事件回归，旧9组失败/新12组通过；不宣称真实Windows视觉或交互通过，完整新CI待验。  补齐批量图库Shift连选：复用公共apply，按实际展示顺序，锚点绑定原记录身份，重复索引拒绝选择，隐藏结果计数明确展示，原全量全选/反选语义保留并明示；10组实际函数V8模拟通过，完整CI与真实宿主待验。  批量下载复用现有公共downloadImages，前置独立任务库读回及选择/链接身份核验，页面同一次提交互斥，拒绝旧记录或更换选择；选择数量与提交回执分开、明确排队/重复/失败，不把提交当落盘。初始化先订阅再读，避免首读遗漏更新；13组生产函数V8故障注入通过，实际Chrome下载与完整CI待验。  同批离线报告导出归并重复图片URL请求（500个唯一来源上限、4并发），互斥提交、任务切换停止后续取图、部分内嵌明确按图片卡片计数、无图片数组安全处理；旧源码5组反例与新源码5组差分见测试，真实下载待验。  离线报告独立于扩展CSP，补URL协议与栅格data白名单、正整数尺寸、无referrer、noopener及报告自身CSP，非法地址不取图、不生成可执行链接；5组实际函数模拟通过，旧代码5组失败。原0ce11278完整CI Run47870570440 Steps4–25 PASS，Step26准入FAIL；本次新修改CI待验。  收束轮新增正式batch.html/CSS/JS离线Chromium页面回归，复用原Python并行回归入口，覆盖Shift、121条隐藏结果、耐久身份变化、下载回执、离线报告过滤及删除任务；真实页面加载，Chrome API/任务库为夹具，新增6项测试尚待CI执行，不提前记PASS。  | 先盘点现有选择公共模块，复用单击/Ctrl/Shift连续区间、全选、反选、清空、文件夹子级与半选；当前筛选范围操作不误改隐藏项，计数、焦点、样式、批量动作契约统一。禁止另造每页多选器。 旧M148 bookmark-filter原测试通过仅夹具导入别名映射到现行真实filterBookmarkTree，旧现行5/6→修复后6/6；现行m160 8/8（NFKC多词跨字段、文件夹路径、13,896叶、大树与原树隔离）。复用resource/search-scope.js，不恢复重复模块。原图书签选择/派发契约保留；实际宿主未验。新Blob a689ce8482f1c5b332580b5222aad334d059ecb1 / 7628fa2739ede1668d340ac76c49de154ea4c84f。 |
| HOST-R2-07 / 旧 HOST-004-E；UI-05 | P1 | 网站规则管理布局失衡 | INTEGRATED | 08:23:52 网站名列占据大量空间，状态短字换行，操作堆叠行高过大；原自动table布局列宽失衡、五按钮纵向常显；改固定列比例和单行标题/域名提示、紧凑操作details，保留原五个入口与证据。B06调整为先展开菜单再触发原动作，新增默认折叠与列宽比例断言；桌面/窄屏实际测试待CI。  修复嵌入模式非搜索页仍占用隐形书签列的CSS覆盖冲突；结果/资源库/规则/历史/诊断恢复单列全宽，已确认聚合卡片布局不重画。实际几何回归已登记，最终视觉及Windows仍待核。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 | 重新分配列宽、稳定短状态列、操作集中菜单/详情、单行名称悬停、筛选与批量操作合理；封面/来源图/搜索/采集/分页独立，保留修订试运行与回退，不删功能。桌面与窄屏实际几何及截图验证。 |
| HOST-R2-08 / 旧 HOST-004-E/H；UI-01/05 | P1 | 13,896书签列表与规则分页/性能 | INTEGRATED | 08:20:29 书签计数13896；08:23:52 规则只显示前200站；尚无性能实测；原rows.slice(0,200)隐藏剩余站；沿用200行上限改为全量筛选后分页、页码与范围、筛选重置；实际生产分页函数13896/69→13800–13896，70页边界及筛选缩小/0条夹具通过。未完成大规模实际渲染计时及跨页统一选择。 以13896合成稳定ID条目测试跨筛选/范围/反选/变化记录隔离，不是实际渲染计时；既有100行计划、200行规则分页保留。  规则分页200站保持；筛选多选共享稳定ID，未以合成规模冒充真实Windows性能。 新增实际Chromium 13896平铺书签、首屏100叶/规则200行、末页96行、筛选与选择边界及初始渲染计时，待CI取得测量值，非Windows实机。 Run47799353085 B06 89/89，13896规模实际离线Chromium初始render 55.9ms（该单次Runner测量，不代表Windows），树首屏100、规则200行、末页96、筛选与全选/反选均PASS；真实宿主规模未验。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 | 支持全量筛选、稳定分页或虚拟化、选中跨页保持、目录展开、滚动与批选；明确当前范围与数量。以13896真实规模或等规模合成夹具做计时/渲染数量/交互边界回归，不凭目测宣称快。 |
| HOST-R2-09 / 旧 HOST-003-D、004/006/007；I01–I04 | P0 | 单引擎重搜新建标签群组（历史复发） | REGRESSION_FAIL | 08:25:26 原以图搜图·搜索组与新以图搜图·实时搜索组并存；日志未含groupId，具体源码根因待查 源码发现popup单引擎同图提交始终新建live task；已限定popup且同一原图/原值、唯一打开多引擎图库、原任务含该引擎时调用既有retryGalleryEngineOnce并传generation，不另造群组；多匹配拒绝，异图/新增引擎仍独立新任务。V8实际候选函数8组通过；实机群组仍待验。 新诊断可记录实际群组与标签随机别名，便于实机验证同图重搜群组；不以日志别名代替Chrome实机。  新增首次/重搜阶段的显式原tab所有权别名，后续实机能够对照attemptRef与同组groupRef，而非仅看最终图片数。  CI47800022550实际CJS322/323，唯一失败gallery-patch6-behavior.cjs旧精确截取结束锚点未包含collectorTabId，导致VM误包含catch；已更新锚点并强制检查区间，保留全部生产重搜/旧标签关闭断言；V8实际截取块两种群组场景通过，完整新CI待核。 本轮补充实际recoverCollectorGroup竞态：原函数在所属tab初读后仍接受pendingUrl、第二读导航或owner变化，V8四组反例复现错误群组接纳；改用首次owner/URL快照，待导航/身份变化显式拒绝，不修改群组；保留原10组并增加5组（含document-verified pending），20断言PASS，JS语法PASS。当前源码提交以本行Git blame为准；完整CI/Windows/独立审查仍未验，不核销。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 **最终集中批次源码差分：** 新旧源码差分：原群组恢复在第三次tab读取时可接受group/window/owner改变，已确认的回执也可在异步核验后失效；旧popup在查找中新增/关闭图库或换任务代次会误接管。新增原任务快照、二次精确回执与最终tab归属核验；保持既有同组复用/受控恢复。20组群组、11组popup实际函数V8模拟回归通过，旧反例失败。 新完整CI、真实外站/Windows及独立审查待验，原REGRESSION_FAIL不核销。 | 核对首次、popup/图库/右击/实时/失败重搜调用链及任务、window/tab/group所有权；同图原任务复用原群组，缺失原组才按受控恢复，不误认其他组；显式独立新任务才新组，结果仍归原图库，验证Chrome实机及跨任务/关tab/重启边界。 |
| HOST-R2-10 / 旧 HOST-001-A/B、009；I01/I02 | P0 | Pinterest DE 首次上传控件未找到 | REGRESSION_FAIL | 日志首次 UPLOAD_CONTROL_NOT_FOUND：70.968s，文件输入0、交接0、接受0；总92.300s。重搜同359824字节，点击入口/红按钮各1，输入接受1；最终42张/3页 新增完整页面连续无入口15s早停；保留已观察到的入口、面板、登录及原选择器安全条件，不声称首次上传成功。 统一上传控件阶段无进展计时createEntryIdle接入Pinterest/KZ/集简/主要视觉入口及通用显式控件；页面加载/进展重置无进展窗口，阶段切换不继承前一阶段耗时，原外层硬预算与单次交接门禁保留；未知同源POST/自定义结果增加文档绑定探针，不把未验证路由标为成功。旧反例失败，V8阶段断言12、Pinterest场景8、通用探针9通过；真实站点及性能待验，状态不提前核销。 补Pinterest面板迟到精确输入恢复，仅无文件写入证据、原文档同任务，双读唯一控件，不重复点击。  上传运行时的精确绑定doc加入诊断，记录上传失败/无确认/入口变化对应原尝试。 本次集中自审发现入口曾ambiguous后退回not-found会错误分类为可重试的普通缺控件；锁存歧义证据，仅在尚无确证入口时保留歧义终态；真实唯一控件随后出现仍可首次交接。新增2组V8反例/正例，原8组保留。 旧反例失败，JS语法PASS，当前提交以本行Git blame为准；完整CI/实机/独立审查未核销。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 **最终集中批次源码差分：** 原预交接只读探针允许pendingUrl/加载中及探针期间导航的旧tab。现仅完整稳定入口，执行探针后重新检查tab身份、URL、加载及导航。九组V8实际函数模拟通过，旧pending反例失败；不改变既有首传成功路径。 新完整CI、真实外站/Windows及独立审查待验，原REGRESSION_FAIL不核销。 | 对照实际首次与成功重搜生产路径，定位入口点击/页面准备/控件及上下文，复用已成功路径；检查其他Pinterest地区，首轮成功或准确终止，勿伪报已上传。 |
| HOST-R2-11 / 旧 HOST-001-B、009；I01/I02 | P0 | Pinterest 首次上传失败自动恢复被跳过 | REGRESSION_FAIL | 日志 AUTO_RETRY_SKIPPED / UPLOAD_FAILURE；后续 RETRY_STARTED 到成功56.323s 未改变现有无写证据有限重试契约；无入口早停仅缩短一次无效尝试，不将未知交接或已点击入口变成可重传。 首次失败后确证无交接、未被接受、无结果、原doc，最多5秒锁外只读探针，队列内复核后一次精确直传；第二次尝试、换doc、阻断及已写入拒绝。V8生产10组通过；实机首传待核。  本轮R2-11有界恢复补充：旧生产函数可接受5秒之后返回的检查/控件探针，并在异步记录后不复查阻断或取消；新增超预算不入队、日志后复核任务/阻断，真实上传动作仍重新核验精确文档/控件。旧反例失败，原17组Pinterest/TR联合测试保留，增加5组（检查/探针/重试日志超时、排队日志后取消/阻断），22组V8模拟通过，JS语法PASS；源码提交以本行Git blame为准，实际宿主仍待验，不核销。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 **最终集中批次源码差分：** 复用同一预交接检查，保护既有精确文档、单次恢复及队列复核；九组导航/阻断/取消测试通过，不盲传；保留原5秒发现预算。 新完整CI、真实外站/Windows及独立审查待验，原REGRESSION_FAIL不核销。 | 查恢复分类与前置条件，允许有证据的有限恢复；不重复盲传、不放宽登录/授权/文档身份，不创建新组；耗尽则明确异常及手动重试。与10共享上传路径、与09共享身份门禁。 |
| HOST-R2-12 / 旧 HOST-002-A/B、006/010；I01/I02 | P0 | Yandex TR 首次 CBIR 上下文丢失 | REGRESSION_FAIL | 日志 input接受1，操作34ms；AUTO_READ_RECOVERY_FAILED / CONTEXT_LOST；WAIT_YANDEX_CBIR / RESULT_CONTEXT_CHANGED 121.014s；后续 CONTINUATION_DONE 5.990s /20张；用户补充：上传等待按页面结果自适应，不统一强制等待；实际TR地址结构 /gorsel/search?rpt=imageview&url=…&cbir_id=…&cbir_page=search-by-image（不公开用户完整识图ID）。现有resultRoute已认此结构，45s/95s为预算上限而非固定睡眠；新增TR首次有效结果路由（含pendingUrl，仅进度信号）出现后一次性至少20s渲染余量，整体不超过既有95s预算；无路由仍按原45s短预算结束，快速得到已验证图片即返回。继续保持任务/标签/文档及图片确认，pending不可发布、不自动重复上传；12s空输入早停保护保留。实际生产waitForYandexFirstResults六组模拟时间场景20项断言通过（即刻、迟到路由、无路由、无图、pending、上下文变化），JS语法通过；真实站点CI/Windows未验。此为阶段预算初始工程参数，需以实际耗时校准，未解决上下文丢失根因、焦点队列阻塞或所有引擎统一自适应，不改R2-12/13原状态。 源码最小反例：TR空采集原先也锁定lastDocument，随后同URL新文档无法重新capture；现仅TR且尚无任何已接受图片时，空读不建立发布文档锁，仍校验原收据、任务、路由和文档，旧批次及已接受结果后的换文档一律拒绝。V8生产模块生命周期测试19/19通过（含新增2组；旧实现TR新增用例失败），非TR原门禁保留。实机根因仍需对照。 后续源码核对：live/retry正式路径trusted=false，原45s条件不可达；现以已确认input-set交接启用45s无路由预算，识别到有效TR结果路由（含pending）恢复原95s硬上限，首次有效图片立即返回；未确认交接、batch及其他地区维持原95s，Google/Bing/Pinterest原预算不变。V8正式adapter.run计划9组、实际TR等待7组、已有共同readiness 14组通过；旧计划和等待反例失败。未验证真实页面耗时，不提前关闭。 本轮公共makeBudget/预算策略、各站独立路由和图片门禁、live/retry/batch及普通上传开页/旧顺序入口接线；取消检查、进展延长至硬上限且不反复重置、结果即返；关键词/设计/未知reverse替代固定sleep，未知同源POST仅保留legacy采集且不标就绪，手动/桌面引擎维持阻断。目录实际分发组合429、通用探针8、公共预算6、既有共同就绪14、TR7、既有计划9组V8测试通过；实际外站、队列耗时、所有引擎真实页面、独立审查仍NOT_RUN，不关闭任务。 首次读取TR时确证同一CBIR URL已换文档、已明确input-set、未接受任何图片时，丢弃旧批次，双读新doc后只重读一次；不同路由/已接受/取消/重复变化拒绝。实际生产session+wait联合7组通过；真实宿主待核。  TR自适应等待与上下文恢复阶段使用真实所属tab的脱敏attempt/document标记；不以阶段链接替代真实宿主。 本轮补TR单次文档恢复二次竞态：原confirmUnpublishedDocumentReplacement仅返回布尔值，导致下一轮重新capture可接纳未验证第三文档或不同结果路由；改为返回精确双读凭据并在后续首次采集持续绑定该URL/documentId，换页拒绝，不重传。旧反例失败，原22组联合测试保留，新增立即再换文档、换CBIR路由、空读后再换文档3组；25组/80断言V8模拟PASS，JS语法PASS。此前2d903ba1 CI47803063265开发步骤4–24 PASS、最终准入FAIL。本次源码以本行Git blame为准，完整CI/外站/Windows/独立审查仍待验，未核销。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 **最终集中批次源码差分：** 旧landing仅比较URL，初次检查、排队、session建立之间同URL新文档可触发第二次上传；新landing探针只认顶层精确documentId，三阶段重复核验，同一doc才传入现行uploadSearchImage严格绑定接口；有效迟到结果仍优先只读恢复。旧代码三种换doc场景均写入1次，新代码0次；稳定正例仍1次，15组既有+新增恢复场景通过（V8模拟）。 新完整CI、真实外站/Windows及独立审查待验，原REGRESSION_FAIL不核销。 | 首次自动采集与后续已有结果采集对照，核对导航/文档/任务/CBIR身份；只恢复可证明同任务文档，正确采集和来源关联，不放宽跨任务或原图资格。保留KZ已实现入口；2026-12-11 补充用户实际 DOM 的 label[for="image-search"] 与 input#image-search 关联读回；label 不是自动点击目标，缺少精确 input 时 fail-closed。原生 Windows 文件选择器是正常人工操作路径；本轮离线测试已新增，CI/真实站点仍待验。 |
| HOST-R2-13 / 旧 HOST-001-B、004；I01/I11 | P0 | 焦点上传通道阻塞与搜索效率 | INTEGRATED | Google Lens 排队56.918s，首批97张147.989s，最终194张166.657s；Pinterest上传失败紧邻Google进入队列，因果仍待源码验证；用户补充：上传等待按页面结果自适应，不统一强制等待；实际TR地址结构 /gorsel/search?rpt=imageview&url=…&cbir_id=…&cbir_page=search-by-image（不公开用户完整识图ID）。现有resultRoute已认此结构，45s/95s为预算上限而非固定睡眠；新增TR首次有效结果路由（含pendingUrl，仅进度信号）出现后一次性至少20s渲染余量，整体不超过既有95s预算；无路由仍按原45s短预算结束，快速得到已验证图片即返回。继续保持任务/标签/文档及图片确认，pending不可发布、不自动重复上传；12s空输入早停保护保留。实际生产waitForYandexFirstResults六组模拟时间场景20项断言通过（即刻、迟到路由、无路由、无图、pending、上下文变化），JS语法通过；真实站点CI/Windows未验。此为阶段预算初始工程参数，需以实际耗时校准，未解决上下文丢失根因、焦点队列阻塞或所有引擎统一自适应，不改R2-12/13原状态。 Pinterest 生产入口原完整45s预算在完整页面持续not-found时也被占用；现同一完整页面连续15s无入口提前结束，加载、错误恢复控件、已打开面板保留原硬预算，仍仅一次点击、无写证据才允许原有有限重试。V8生产分支8场景通过，旧代码missing反例失败；不是Windows性能实测，实际队列因果及跨引擎公共等待仍待验证。 后续源码核对：live/retry正式路径trusted=false，原45s条件不可达；现以已确认input-set交接启用45s无路由预算，识别到有效TR结果路由（含pending）恢复原95s硬上限，首次有效图片立即返回；未确认交接、batch及其他地区维持原95s，Google/Bing/Pinterest原预算不变。V8正式adapter.run计划9组、实际TR等待7组、已有共同readiness 14组通过；旧计划和等待反例失败。未验证真实页面耗时，不提前关闭。 本轮公共makeBudget/预算策略、各站独立路由和图片门禁、live/retry/batch及普通上传开页/旧顺序入口接线；取消检查、进展延长至硬上限且不反复重置、结果即返；关键词/设计/未知reverse替代固定sleep，未知同源POST仅保留legacy采集且不标就绪，手动/桌面引擎维持阻断。目录实际分发组合429、通用探针8、公共预算6、既有共同就绪14、TR7、既有计划9组V8测试通过；实际外站、队列耗时、所有引擎真实页面、独立审查仍NOT_RUN，不关闭任务。 统一上传控件阶段无进展计时createEntryIdle接入Pinterest/KZ/集简/主要视觉入口及通用显式控件；页面加载/进展重置无进展窗口，阶段切换不继承前一阶段耗时，原外层硬预算与单次交接门禁保留；未知同源POST/自定义结果增加文档绑定探针，不把未验证路由标为成功。旧反例失败，V8阶段断言12、Pinterest场景8、通用探针9通过；真实站点及性能待验，状态不提前核销。 首次统一策略提交1a9c296b全量CI Run47787656707 CJS 321/323，失败r15-s61-upload-replay.cjs/recovery-dispatch.cjs，日志为VM未装载JingSouProviderReadiness/waitForProviderReadiness；补入真实公共模块、实际通用就绪函数、文档绑定与任务检查断言，不删除原恢复/存储反例；V8生产接线探针与语法通过，完整Node回归需新CI复验。 Pinterest迟到探针位于焦点锁外，只经既有直传队列，原焦点互斥不变。  统一自适应预算与直传通道已接入并通过上一精确CI；真实焦点队列时长和跨引擎外站性能待验。 本次公共等待补齐软截止后异步进展不得复活已结束窗口，保留截止前一次扩展至原硬预算；实际目录分发矩阵429组合及原6场景复测，新3组（迟到route/loading、恰到截止）通过；未宣称外站性能。 旧反例失败，JS语法PASS，当前提交以本行Git blame为准；完整CI/实机/独立审查未核销。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 | 查原3直传槽+1焦点槽、同tab锁、排队超时与实际执行锁。只在证据表明可安全直传时分流；压缩无效控件等待、分阶段有界，取消/超时真实、不可提前释放正在执行的焦点锁；保护Google成功194张样本，不以单次数量作普遍KPI。 |
| HOST-R2-14 / 旧 HOST-004-F、QA-03；UI-06 | P1 | 诊断失败链、恢复与任务身份证据完整性 |INTEGRATED / MULTI_ENGINE_CLOSURE_PARTIAL / GOOGLE_DIAGNOSTIC_CHAIN_OFFLINE_VERIFIED / CURRENT_HEAD_HOST_PENDING / GROUP_LOOKUP_FAILURE_TRACE_PATCHED / EXACT_HEAD_CJS_394_394_PASS / STALE_CONTEXT_PROBE_LEASE_FENCE_PATCHED / CJS_TEST_ADDED / EXACT_HEAD_CJS_394_394_PASS / MAIN_V4_SUCCESS / DOWNLOAD_SUCCESS / SYNTAX_SUCCESS|导出1任务3链、52阶段4日志，failures=2/finalFailures=0；Yandex最终done仍有历史失败记录，Pinterest重搜success覆盖最终态；文件无groupId和关键词任务证据 聚合诊断状态白名单新增cancelled及实录转换；仍未补全跨尝试、group/tab/document关联。 新增真实Chrome group/window/tab绑定回读与文档receipt，生成worker/task范围随机attemptRef/tabRef/groupRef/documentRef，原始数字ID、URL及documentId不导出；报告独立列observedContexts且不把晚到绑定日志当终态；V8实际生产上下文11断言通过。仅绑定阶段证据，跨重启及全部尝试归属仍待验。 单站重搜记录retryCount/lastRetryAt于原目标，先比较历史全快照再原子写入，保留旧结果及采集记录；操作期间独立取消围栏。  刷新只读区分已保存站、历史定向站、待恢复记录及正式回执待确认；不以暂存样本冒充持久保存。 补齐首次/重搜/批量上传、等待、首图、续采阶段与终态的显式tab所有权关联；同步快照task/engine匹配的随机别名，原数字ID在进入serializer前移除，不推测未绑定事件。报告分attempt显示链接阶段数/失败记录/末阶段，不将异步绑定事件当终态；V8真实serializer+owner24断言通过，保留祖先公共块逐字保护，精确限定两处新增逻辑。跨Worker重启仍不推断旧tab身份。 原任务只读刷新及尝试/阶段显式别名均已有源码集成；BugChain 时间线复核发现 EXISTING_RESULTS_STARTED 未纳入操作边界，导致 Yandex 已有结果续采成功后仍显示旧上传/上下文失败为 latest；本轮纳入边界并补 3 组回归，历史失败总数保留，latest 只统计本次操作。诊断页区分历史失败与本次失败。另针对 12/19 Bing/Google `fileInputs=1, eligibleInputs=0` 的歧义，serializer 已有 canonical aliases；本轮进一步修复生产 recordEngineDiagnostic 第二层 safe.metrics 白名单，补足 visual-entry 的逐个 unreadable iframe 计数和 QdEQIc 模态 frame census。固定原因枚举过滤，不改入口授权。新 HEAD CJS 394/394、Main V4/Download Evidence/Workflow Syntax 与 Guard 均通过；真实站点与跨重启仍未验。  CI47800022550实际CJS322/323，唯一失败gallery-patch6-behavior.cjs旧精确截取结束锚点未包含collectorTabId，导致VM误包含catch；已更新锚点并强制检查区间，保留全部生产重搜/旧标签关闭断言；V8实际截取块两种群组场景通过，完整新CI待核。 本次失败记录估计去重仅在相同attemptRef（或双方均无绑定的旧记录）配对，避免跨尝试吞并独立失败；保留三种原群组错误分类而不泄漏原文。新增7组V8通过。 旧反例失败，JS语法PASS，当前提交以本行Git blame为准；完整CI/实机/独立审查未核销。 正式采集失败进入诊断异常统计，不覆盖搜索已核验身份；原失败回执旧投影缺失已直接复现，新联合测试15断言通过（V8依赖夹具），保留所有旧测试。 本轮源码以本行Git blame为准，未核销实机；最新完整CI待验。 诊断增加明确collectionFailed标志；原失败回执已被新保存批次取代但历史回写待补偿时，单列待确认而不同时计作当前失败。 原实现拒绝合法追加的反例复现；V8 17断言通过（身份、URL、摘要实现为夹具，Node真实WebCrypto测试已添加未运行），语法PASS。完整CI、真实Windows及独立审查待验，不核销。 复现旧attemptRef的迟到失败事件在新RETRY_STARTED及成功回执之后覆盖最终状态；保留原完整时间线与历史失败统计，最新重搜范围排除可证实属于先前尝试的别名，兼容未绑定旧记录及可复用同尝试的CONTINUATION_STARTED。12项V8真实serializer断言通过。无证据的跨Worker别名不推断。 旧反例失败，新源码语法PASS；完整Node CI、实机、独立审查仍待验，以本行Git blame关联精确提交。 原任务正式采集入口补耐久历史身份校验：旧函数find首条记录可在重复任务或别名碰撞情况下误接管，且按关键词猜测旧任务；新函数只接受唯一id/taskId/searchTaskId及已终结的原生已完成目标、确定性targetRunId、无重复目标与选择，不把定向或未确认历史转成正式采集。11组13断言V8生产函数+实际identity模块通过，旧重复任务反例失败；完整Node CI、宿主、独立审查待验。 诊断写入队列迟延反例：旧recordEngineDiagnostic在真正落盘时采Date.now，早先失败可被排至后续重搜完成之后；调用时捕获observedAt，存储与健康统计沿用观察时间；V8真实生产函数及serializer模拟排队5断言PASS，旧5000!=1000反例失败。补Node回归、保持全部既有证据及状态。 CI47815593476/Job146618398042 唯一CJS失败m153-bookmark-collection-identity.cjs：旧夹具缺id/taskId/status/searchMode、VM缺JingSouIdentity且旧正例允许无历史。按生产实际历史结构及身份契约更新夹具、注入实际Identity，保留原目标越界拒绝，新增删除历史、定向目标、重复历史反例；V8执行该真实测试区段11断言PASS。未放宽生产门禁，完整Node CI待复验。 指定站重搜入口不再采用首条匹配历史：检查唯一三重身份、终态、全部原目标/模式/host/sourceOrigin；授权、FIFO及正式规则异步复查之后重新读取原历史，变化则不派发；耐久回执后复读原采集交接上下文和目标已完成状态，拒绝跨工作台接管其他任务，不宣称可补采未确认样本。12组48断言生产重搜函数故障注入PASS（模拟Chrome、URL/规则/采集依赖），真实外站仍待验。 Google定向结果在原有限等待轮次耗尽时返回明确GOOGLE_PREVIEW_TIMEOUT，聚合和诊断显示timeout终态，不把加载未完成/采集空当确证无结果，不自动关闭超时页；同文档双读确证empty及未知异常保留原语义，原历史打开回执独立不改写。重搜/学习入口保留原文档约束；13断言生产函数+模拟Chrome故障注入通过（加载、未渲染、空解析、上下文变化、权限、验证、确证空、有效结果及陈旧卡片清理）。不声称Chrome API卡死有硬截止或已覆盖全部引擎，真实宿主与独立审查待验。 2026-12-25 多引擎任务闭环续批（BATCH-67–79，当前 HEAD b7fc8d0a426b1a13d646c6e8ca4a45ef2f616649）：批量 Task Center manager state 只投影 Engine Run 实际接受的 runtime.state，stale pending 不再把 uploading 显示回 queued；上传意图/回执状态保持 sticky，站点失联不自动重放；batch、实时内置、custom 与 Gallery Retry 结果卡绑定 taskId/taskCreatedAt/itemIndex/engineId/region/attemptId/managerTaskId/managerGeneration/engineRunId，重试去重保留 attempt contexts；SHA-256 staged/committed result manifest 覆盖 resultId、identity、sourcePage/sourcePages 与 run context，并与不可变状态/图片快照按队列写入 Engine Run evidenceRefs。Gallery Retry 成功时替换该引擎旧结果，再从图库 readback 独立计算 committed manifest；partial retry 保留 staged/partial 语义。background.js Blob 95e2ed87457d09cceae383ab9ce2cffc2e78b56e；multi-engine-task-runtime.js Blob b4c8d14e9f25e575c5b70d0cc82cbeff938b7093；cross-engine-source-provenance.cjs Blob 1bdb58b9db4b9873e28fe0e784cd588d9a30c100；global-search-task-manager.cjs Blob 6dfb4c6924a95c46f44991f3a6693aff93ca22ba；main-v4-concurrent-engine-recovery.cjs Blob 3c12b84a3d055bbb8db7197106be4550a2867dc2；main-v4-search-never-auto-download.cjs Blob 326d0de3fac5be34525de6d79474d7cf1045cf81；wf-learned-upload-gallery.cjs Blob be380febfdc5a3b70435627b31a50683a410dd58；Guard Blob 2ab93f68099c8b1740575c12ae15f3eb85a2523e，当前源码/测试/Guard pins 已同步。BATCH-73 覆盖 live/custom/自动读恢复；BATCH-74 修复 safe-point 单测夹具依赖；BATCH-75 保留 staged 与 committed readback 双证据；BATCH-76 修正过期的 manifest 静态断言；BATCH-77 改用语义源码边界加载 Gallery Retry helper；BATCH-78 修复 collecting 后显式 unconfirmed receipt 回归的状态机错误码；BATCH-79 补齐 retryLiveEngine 的 Engine Run managerJob/confirmed receipt/result-context fixture，并给 learned-upload gallery VM 注入实际 live context helpers。当前精确 HEAD 的 Main V4 Run 51719525326 pending、Download Evidence Run 51719525333 pending、Workflow Syntax Run 51719525299 queued；必须等最终 HEAD 全部完成，旧 HEAD 结果不继承。Manifest 是来源元数据摘要，不是图片字节 SHA 或站点 ACK。Windows Chrome、真实 Google/Pinterest/Yandex/Bing 多地区上传回执、Worker/浏览器重启、Native Host 安装通信及图库关闭重开后的原始字节回指仍 NOT_RUN。 **最新完整开发回归：** [Run47848620431](https://github.com/hc1239154642-tech/-/actions/runs/47848620431) CJS324/324、Steps4–25 PASS；历史实机状态及本行关闭条件不变。 本轮复现并修复：contextProbe 的诊断异步等待期间调用方 lease 可能撤销而 tab owner 尚未变化；现于 tabs.get 与 executeBound 前后重新校验 isCurrent 和 owner 身份，过期返回 ATTEMPT_CHANGED，不写 Document ref；补充旧 owner、调用前已过期、探针中撤销三类反例。 首轮 CJS 发现新增用例夹具未把 isCurrent 传入 createSearchPageAPI 工厂（传给外层 new Function 无效），属于测试夹具接线错误；已改为 factory(isCurrent)，保留三种过期/撤销反例，等待新 HEAD 全量重跑。 精确 PR source HEAD `8cc5bc0352c16f2fb902cc3bbcfb2ff752c52d71` 的最终回归（merge checkout `b02c71666b29947f4fbc7c1f55470360a4d8682f`）：CJS 394/394 PASS、0 fail、0 missing；`main-v4-bing-google-context-recovery.cjs` SHA-256 `dc90c542c4e5cffd2dc011b6c789849de5dfd58615481d355d399eee1c163ec4`，新用例通过。Main V4 Run 51952991708 SUCCESS；Download Evidence Run 51952991769 两个 Job SUCCESS；Workflow Syntax Run 51952991687 SUCCESS。Python DOM 20/20、Native history 22/22、Native Chromium upload file identity / same-metadata mutation fence PASS；UI 七页面仅离线 DOM/Chromium，visualAcceptance=NOT_RUN。CJS artifact 17912874786 SHA-256 036dd43ba570135c3a43612414a2d91dec99c757b67f79c05b9f04e7656c9a57；Main artifact 17913632957 SHA-256 99780f210f803889a68db7a141b41bd51237d595c63cdce33b32c0637a3fcf93；UI artifact 17914440273 SHA-256 681d03c7c28edb7b85b026c377d4543211d765c02d9a5eee5e89e93ccae3f1a0；三个 ZIP CRC 均通过。| 区分首次尝试、后续恢复、最终状态，按task/attempt/engine及脱敏group/tab/document归属关联；真实队列/入口/等待/结果/终态，诊断与实际落盘一致，保留隐私白名单、错误证据，不导出URL/图片/关键词/认证；另采关键词聚合日志，不能从本文件推断聚合根因。；2026-12-27 Bing INIT 错误可观测性补强：safeInitFailureCode 仅提取消息开头白名单 token，BugChain 显式保留 ORIGINAL_TASK_WINDOW_UNAVAILABLE；生产函数+serializer V8 7/7 PASS，CJS 新增 TASK_FAILED/隐私反例，背景/serializer/测试 Blob 971ede98b7d1303de50f69c1f112e105da5300a2 / 603d84948a8da1b6f0355d257a414bfb2b680543 / 8666a5ecf797929126439227d6b438bb4bfb4f06；本 HEAD Main/Download NOT_RUN，不核销实机。 |
| GOOGLE-UPLOAD-DIAGNOSTIC-EVIDENCE-01 | P1 | QdEQIc 弹窗数、tAPGc 触发器数、文件控件关联状态及不可读 iframe 计数，从生产探针经诊断日志白名单到 BugChain timeline/JSON 全链路保留；仅导出脱敏结构化数据 | VERIFIED_OFFLINE / CJS_394_394_PASS / MAIN_V4_PASS / DOWNLOAD_EVIDENCE_PASS / WORKFLOW_SYNTAX_PASS / GUARD_PASS / LIVE_GOOGLE_NOT_RUN / WINDOWS_HOST_NOT_RUN | 生产 visual-entry 逐个 iframe 计数、QdEQIc 模态 frame census、recordEngineDiagnostic safe.metrics 白名单与固定枚举过滤已集成；Run 51784281467 CJS 394/394、Main V4 37 steps SUCCESS；Run 51784281559 Download Evidence 两个 Job SUCCESS；Run 51784281473 Workflow Syntax SUCCESS，Guard/self-test PASS。真实 Google 与 Windows Host NOT_RUN。 | Node CJS、Main V4、Download Evidence、Workflow Syntax、Python Guard；随后 Google 登录态/未登录态真实上传与 Windows Chrome，确认报告仅含计数/布尔/枚举，不含 URL、图片、Cookie、Token 或认证信息。 |
| HOST-R2-15 / UI-02；用户反馈002 | P1 | Pinterest Lens 可见结果未进入当前任务图库；Chrome 搜索标签群组、图库任务/引擎归档及图库页标签归属必须分层核验 | OPEN | 原始现场证据保留：图库曾显示0张可见/任务总采集189张，筛选器当时处于引擎筛选状态；Pinterest DE 的 download.json 记录出现 UPLOAD_FILE_INPUT_SET、随后 RETRY_ROLLED_BACK / SITE_REQUIRES_VERIFICATION、count=0；首次与重试 groupRef 不同。PR #102 父提交 `39f738d0` 的源码复核：① 搜索 Chrome tab group：`createRetryCollectorTab` 优先尝试原 groupId，仅在原组不存在/窗口不匹配或已关闭时才恢复新组；② 图库内部归档：按 `galleryTask:${taskId}`、`images[].engineId`、`engineStatuses` 读取和筛选；③ gallery 页面本身独立创建为 tab，不等同于采集 tab group。Pinterest 页面探针 `inspectPinterestPageState` 对验证码/密码类控件先排除 hidden/inert/aria-hidden，再核实连接状态、可见矩形、display、visibility、opacity；隐藏 password input 不再单独阻断，可见验证控件、验证文案和登录/挑战路径仍阻断。Run 48483910749 的 CJS 372/372、Python DOM 20/20、离线 Chromium/原生历史回归通过，不证明真实 Pinterest Lens 上传或图库归档通过。当前 background.js Blob `a2cee120d8cb3772c10f97a594e90b572101f227`（本轮只增加网页提取事务流程，R2-15 分支行为未改），gallery.js Blob `2ae531da568705b8b028c1ae60008f1376fcfe11`。 Runs 489406/489416/489427 Step 27 PASS：六地区 Pinterest Lens 结果卡片保留来源身份，search/pins 关键词结果归属正确，首页推荐图排除；本地 Chromium 提取、storage 读回与精确图库 tab 身份通过。仅离线 fixture，不代表真实 Pinterest/Windows，仍 OPEN。 Run 489433 Step 27 PASS：本地 Chromium 网页提取、任务来源身份、storage 写入/完整读回与 gallery tab 身份链通过；真实 Pinterest/Windows 仍 NOT_RUN，保持 OPEN。| 同一 taskId 上核对真实 Pinterest DE Lens URL/DOM、真实上传回执、Pinterest 图片写入 taskId/engineId、刷新后的完整读回、engineStatuses、首次/重试 tabId 与 groupRef。原组仍有效必须复用；只有原组已关闭或失效才允许新组恢复。图库页 tab 与 Chrome 搜索分组独立记录。真实 Windows Chrome/站点证据尚未取得，保持 OPEN。 |
| HOST-R2-16 / UI-01（网页提取关联 UI-02） | P1 | 图片输入与提取入口失效：Windows 本地文件选择、预览点击、网页提取后打开图库、框选截图分别验收 | OPEN / NATIVE_HOST_INSTALL_EXITCODE_FIXTURE_PATCHED / CURRENT_HEAD_WINDOWS_RUN_PENDING / NATIVE_HOST_INSTALL_EXITCODE_MOCK_PATCHED / WINDOWS_INSTALL_SAFETY_RUN_PENDING| popup 本地文件选择/拖放与网页提取事务继续保留；KZ Native 主链包含后台 connectNative、分块/哈希/TTL、task/tab/document/URL 绑定、首页相机触发及文件读回。Native Host 不再在 Begin 做无效的过早 HWND 扫描；完整字节 finalize 后、目标 document 相机 click 前新增 `arm` 命令刷新 HWND 基线，UIA 只接受 arm 后新出现的唯一文件窗口，并在 Invoke 前复核同一 HWND；UIA 文件名 SetValue 后立即读回并与会话临时文件路径逐字比对；不一致返回 `NATIVE_DIALOG_VALUE_READBACK_MISMATCH`，作为 Invoke 前安全失败。 当前 contract 原先只检查 API/error token 存在，未锁定生产方法内的 SetValue→readback→mismatch rejection→Invoke 顺序及 Windows 路径大小写不敏感比较；本次增加精确顺序与比较断言，避免未来回归只改源码顺序而静态 token 仍全部存在。 首次远端源码 V8 契约执行 78 assertions PASS，但故障注入发现 Invoke 索引若从 readIndex 开始搜索会漏掉更早的 Invoke；已将索引改为从 SelectUnique 方法起点查找第一次 Invoke，确保反例不能被后续第二次 Invoke 掩盖。预先存在/未知标题/多窗口均拒绝。已新增明确的 pre-selection fallback 错误白名单：窗口不存在、旧窗口、未知标题、多窗口、控件/权限/身份围栏失败及文件名UIA读回不匹配可停止首页任务并切换 KZ Images；Invoke 已派发、文件已选或网页 file-change/字节 readback 不确定不得重复提交；只有 Invoke 前 UIA 文件名读回失败才允许回退。Native Host 快照现为显式 DialogSnapshot(Ok/Code/Handles)，父进程缺失/非 Chrome/枚举异常时 Arm 失败；Select 独立要求 DialogArmed=true，失败重 Arm 先撤销旧授权。contract/protocol 断言数改为运行时动态计数；协议测试只验证 Node 非 Chrome 父进程拒绝 Arm/Select，不冒充真实 Chrome 成功 Arm；均未实际运行；Windows 编译、自检、协议仍 NOT_RUN。当前 HEAD 4ae9 的 CJS differential 394/394 包含 windows-host-validation-candidate-contract PASS 与 kz-native-host-contract 82 assertions PASS；但 kz-native-host-protocol.cjs 标记 optional-native-host-not-built，Windows 编译/自检/真实 Chrome 文件窗口仍 NOT_RUN。真实 Windows Chrome 文件窗口、网页 change/readback、网站接受仍 NOT_RUN；网页提取/存储读回只有离线 Chromium 证据。 | 恢复可创建 Job 的 Windows runner 并运行 compile/self-test/protocol（含 arm framed handshake）；随后真实 Windows Chrome 分别验证预览/首页相机、唯一窗口、选择/取消、file-change、File.arrayBuffer SHA-256 读回；再验证网站接受和图库结果身份。UI-01视觉验收仍需真实宿主截图，不因源码或离线测试关闭。 |
| HOST-R2-17 / Google Lens 六地区用户反馈 | P0 | 地区入口 host 校验、实际 Lens DOM 文件控件识别与 iframe 覆盖边界 | PARTIAL | 历史 BugChain 曾在 PAGE_LOADED 阶段以 UPLOAD_TARGET_HOST_MISMATCH 终止，未绑定 Document/未交接文件。按用户提供的 R5mgy/QdEQIc/encoded_image/pvR4Pb/W7hAGe/tAPGc DOM 修复顶层精确控件识别；hl 作为界面语言、gl 作为市场身份，区域 host 与 gl 仍严格校验。同源重复控件保持 ambiguous；确认跨域 frame 可排除，未知/不可读 frame 仍 fail-closed。runtime-source HEAD 4ae9 CJS differential 394/394、Google视觉上传恢复7/7（visual-entry 113项、runtime 36项断言）、地区策略与 Chromium 回归通过；QdEQIc + tAPGc + sibling encoded_image 已在视觉入口/background probe/runtime direct lane 三处一致绑定；TEST-ONLY 单层 ZIP Artifact 17845873610 已通过 CRC/SHA/根目录与无嵌套检查。真实六地区 Windows Chrome 文件上传/结果回传仍 NOT_RUN，因此此项保持 PARTIAL。**真实六地区 Windows Chrome 文件上传/结果回传仍 NOT_RUN，因此此项保持 PARTIAL，不标记实站 PASS。** 2026-12-29：PR #105 已合入 main（merge `f981ed9b`），修复手动 Windows host candidate 的精确 PR #103 源码准入；候选仍未手动派发，Windows Chrome 实机上传与结果回执未运行，故 PARTIAL 保持。 PR #107 已合并（`d4e92f2a`）；手动 Windows host candidate 已改为校验 PR #107 精确源码 HEAD `ceb5a3d2f3091ebd5967d51d65b6914472b65c23`，工作流仅手动触发，当前尚未派发/构建，Windows Chrome 六地区上传与结果回执仍 PARTIAL。 | 六地区逐一实测 canonical ccTLD 与 google.com+正确gl；验证文件选择、上传回执、结果页、图库证据和任务状态闭环；失败时保留脱敏阶段码，不重放不确定上传。 最新 PR HEAD b5ee0e5a：CJS 394/394、Main V4 37/37；自动化未升级实站状态，六地区 Google Windows Chrome 上传/结果回传仍 NOT_RUN，继续 PARTIAL。 |
| YANDEX-KZ-HOME-CAMERA-01 / UX-LEARN-01-KZ | P1 | UX-LEARN-01 子项：Yandex KZ 双入口容错：首页相机 Windows 原生文件选择器自动交接 + 历史 Images 反向搜图；与学习器整体整改同批产品化，不另开独立补丁线 | OPEN / CURRENT_HEAD_CJS_394_PASS / YANDEX_KZ_DUAL_ENTRY_PASS / WWW_KZ_RESULT_ROUTE_PASS | 当前分支已有首页 Native Messaging 源码链：Manifest 无稳定 `key`，`nativeMessaging` 仅 optional；安装器要求用户确认实际加载扩展 ID，host `allowed_origins` 精确绑定，不用通配符；后台 connectNative 执行 192 KiB 分块、SHA-256、TTL、taskId/tabId/documentId/URL 绑定，按 documentId 触发首页相机，UIA 文件名先读回，再选择后检查 file-change 与 File.arrayBuffer 字节哈希；Native Host 不再执行 Begin 过早 HWND 扫描，在 finalize 后、相机 click 前通过 arm 刷新基线；只接受 arm 后新出现的唯一 Chrome 文件对话框；父进程/窗口快照无法可靠取得时 Arm 明确失败，Select 不接受未授权会话。已将可证明未执行 Invoke 的窗口/控件/身份/权限前置失败列入自动 KZ Images 回退白名单；Invoke 不确定、选择已发出或 readback 不确定时停止，不重复提交。KZ Images `yandex-kz-reverse-images` 仍为独立备用引擎，关键词 `yandex-kz-images` 不混并。当前 PR Run 51778427426 的 Yandex KZ dual-entry 与视觉入口契约通过（16/16），CJS Native Host 源码契约 82 assertions PASS；但 kz-native-host-protocol.cjs 为 optional-native-host-not-built，C# 编译/自检/协议与真实 Windows Chrome 对话框仍 NOT_RUN；程序化 click 是否打开真实 Chrome 对话框、真实网页 change/readback、Yandex 接受及最终结果回执均 NOT_RUN，故保持 OPEN。 | 恢复可创建 Job 的 Windows runner，完成 host compile/self-test/protocol（含 arm handshake）；再用实际安装的扩展 ID 执行 Windows Chrome + Yandex KZ 首页相机实测，验证唯一 HWND、选中文件、网页 change、字节 SHA-256 回读、网站接受和结果回执；故障注入覆盖权限拒绝、host 缺失、旧窗口、未知标题、多窗口、超时、任务/tab/document/URL 变化及哈希不符。只有已证明未发生交接的失败才可自动切到独立 KZ Images；交接可能发生或回读不确定时停止重复提交。 当前默认反向搜图已启用 Yandex KZ Images，KZ/TR 作为独立地区入口；KZ canonical 与 www 结果路由自动化契约通过（CJS yandex-kz-dual-engine-contract.cjs，Download Evidence B05）。首页相机 Native Messaging / Windows 原生文件选择器、网页 change/readback、Yandex 实站接受和结果回执仍 NOT_RUN，故本行继续 OPEN。 |
| HOST-R2-18 / Google Lens BugChain | P1 | 上传后 Document 更替与结果上下文续接导致部分采集 | REGRESSION_FAIL / SOURCE_MERGED / WINDOWS_EVIDENCE_PENDING | 通用 google-lens 链已回读 fileInputs=2 / eligibleInputs=1 / handoffAttempted=1 / fileInputAccepted=1；随后确认首批结果50张、图库首张可见，采集计数达到100，但终态 partial / RESULT_CONTEXT_CHANGED。attempt 同 task/group，存在两个 Document refs。源码链为 JingSouSearchContinuation.collect + JingSouUploadResultSession.wrap，采样/滚动期间严格绑定同 URL 与 Document receipt；不得在已确认结果后自动换 Document 续采。已增加只读 contextProbe 与脱敏阶段码，可区分 DOCUMENT_REPLACED、URL_CHANGED、NAVIGATION_PENDING、PAGE_LOADING、TAB_REMOVED、DOCUMENT_UNREADABLE 等；runtime-source HEAD 4ae9 的 CJS differential 394/394，包含 main-v4-bing-google-context-recovery.cjs 5 provider groups PASS，验证 Google 首批50张部分结果保留且 replacement Document 不自动重绑；已补充 COLLECTOR_GROUP_UNAVAILABLE 脱敏事件及 binding-only 报告分类；代码 HEAD bc9dee33 的 CJS 394/394、Main V4、Download Evidence、Workflow Syntax 全部通过；仍未取得真实 Google 同 task/attempt/tab/group 新 BugChain，故实际触发点未核销，故实际触发点仍待复测，状态继续 REGRESSION_FAIL。 2026-12-29 复核发现 `recordBugTraceBatch` 的 Storage 写失败被 catch 后仍 resolve，`traceCollectorDocument` 写前提交 lastDocumentId 导致重试被抑制。分支 `fix/host-r2-18-trace-write-failure-20261229` 已改为 opt-in rejection + per-owner 串行 Document 队列，只有持久化成功且 owner 未换代才提交 documentRef；同一 Document 写失败可重试。新增 storage get/set 故障注入、legacy best-effort 保持、失败后队列恢复、同 Document retry/dedupe、并发重复 probe 测试；当前精确源码/测试/Guard Blob 见本节顶部记录，CI 尚待。真实 Windows Chrome 同 task/attempt/tab/group BugChain 仍未取得，实机 REGRESSION_FAIL 不变。 PR #107 已以普通 merge commit 合入 main：`d4e92f2a316a99de4ab68f7515993f61ee659255`；source HEAD `ceb5a3d2f3091ebd5967d51d65b6914472b65c23`。最终精确 HEAD CI：Syntax 6/6；Main V4 38/38、CJS 394/394（0 failed/0 missing）、Guard、M149、Chromium、离线 DOM 全过；Download Evidence 24/24、七界面离线 UI/DOM 22/22。Artifacts：CJS `18131391143`、Main V4 `18130437774`、Download/UI `18131011779`。真实 Windows Chrome 同 task/attempt/tab/group replacement-Document BugChain 和 durable readback 仍未执行，故 REGRESSION_FAIL 保持，不能以 CI 改判 PASS。 | 使用相同 task/attempt/tab/group 重现并导出新的 BugChain；确认首次偏离发生于 URL、Document、pending navigation、页面加载或探针不可读；继续保持跨任务/跨Tab/错误host/同URL reload fail-closed；如确有合法结果页导航，必须有明确导航收据与新主 Document 绑定后才可继续；50/100结果合并、迟到回执、图库持久化读回与故障注入全部闭环。 最新已验证 PR HEAD 888ff5e4：CJS 394/394、Python DOM 20/20、Native history 22/22，Main V4 37/37、Download Evidence 两 Job SUCCESS；这些均为自动化/离线证据。PR source HEAD 24ea7ff0 的专项回归 CJS 394/394 PASS；探针已把验证到的 replacement Document 记录为新的 opaque documentRef，且 owner 换代时不写入新 attempt。该项只补齐 BugChain 证据链，不自动重绑、不继续采集。仍无真实 Google 同 task/attempt/tab/group 新 BugChain，故实际触发点与宿主行为未核销，状态继续 REGRESSION_FAIL。HOST-R2-18 维持 REGRESSION_FAIL，必须取得同 task/attempt/tab/group 的真实 Google BugChain；不得自动重绑或以 CI 升级实机状态。 2026-12-30 增量整合：基于当前 main 与 PR #109 既有分支构造保留式双父集成提交（main 第一父、PR109 原 HEAD 第二父），不 reset/force、不覆盖主线；复用 main 已合入 PR #107 的 Document 持久化失败可见与重试语义，并补齐 TAB_BOUND/GROUP_OBSERVED 写入失败时的 throwOnError 检查、owner 只在群组事件落盘后提交 groupRef、失败时删除未验证 owner；主多引擎、单引擎重搜、批量路径均检查 traceCollectorTab 返回值，避免诊断失败后仍继续执行。新增 tab/group Storage 写失败故障注入及调用点 fail-closed 断言；最终 CJS/Guard/CI 待新双父 HEAD 执行。 首轮 Main V4/Download Evidence 暴露测试夹具兼容性：`main-v4-retry-final-write-fence.cjs`、`r15-s61-upload-replay.cjs`、`r15-s61-s63-persistence-fence.cjs`、`main-v4-search-never-auto-download.cjs` 的成功路径把 `traceCollectorTab` stub 成 undefined；新 fail-closed 调用契约要求成功返回 true。现只修测试替身，不放宽生产检查；原测试和失败场景保留，待新 HEAD 重跑。 2026-12-30 首轮完整 CI 精确绑定 HEAD `e6c7c65369071822952ae62a05f5c75b830d33b2`：Main V4 Run `52708844630` SUCCESS 38/38，CJS differential retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167、missing_test=0（合计394，0 failed）；Download Evidence Run `52708844722` 两 Job SUCCESS，24/24 与 22/22；Workflow Syntax Run `52708844646` actionlint 6/6。上述是该 HEAD 自动化证据；候选流程现同步改锁 PR #109，候选工作流/契约/回放文档更新后需再跑最终 HEAD CI。
| UX-LEARN-01 | P1 | 学习器整体产品化：网页交互学习 → 自动识别与人工标注融合 → 适配规则生成 → 网页控件/浏览器文件输入/Windows 原生文件选择器交接 → 网页接收验证 → 图片搜索与关键词搜索独立验证 → 可用引擎注册 | OPEN | 学习器录制/标记、八阶段链、四面板候选流、暂停与图库身份保留既有离线证据（Run 489433 Steps 22–25、CJS 379/379、Python DOM 20/20），不重做已通过部分。新增 Native 主链已在 `background.js` 接入首页相机、host session、chunk/hash/TTL、身份绑定、UIA选择与文件字节回读；安装/权限/Host/协议契约源码已存在，UIA 以 Arm 作为相机 click 前唯一权威 HWND 基线，删除无效的 Begin 过早扫描；快照缺失/非 Chrome/枚举异常失败关闭，Select 强制 DialogArmed；明确区分可安全回退的 pre-selection 错误与 Invoke/readback 不确定状态。以上仅是源码实现和静态契约，不代表学习器规则已完整携带 handoffType/窗口/文件身份，也不代表正式 G1–G6 通过。当前 HEAD 4ae9 的 CJS differential 394/394，包含 learner-state-persistence、learned-upload-continuation、Engine Run manager 与多引擎上下文隔离回归；Native Host protocol 仍 optional-native-host-not-built，正式 G1–G6、Windows 编译/自检和真实站点网站接受未运行；真实站点、文件选择器、网站接受、搜索结果与正式规则注册回执仍 NOT_RUN。UX-LEARN-01 保持 OPEN。 | 在现有学习器/ResourceAdaptive/ResourceCollector/正式注册链内补齐可持久化 handoffType、目标窗口身份、文件身份/hash、task/tab/document/URL 绑定及分级回执；将候选学习→规则生成→Native/KZ Images 双入口执行→网站接受→结果回执→引擎正式注册串成可回读链。先恢复有 Job 的 CI，再完成 Windows/真实网站实测与 arm 窗口身份/失败切换故障注入；不得重写已通过四面板/八阶段功能，不以 selection-issued 或 FILE_SET 代替网站接受。 |
| UX-GALLERY-VERIFY-01 | P1 | 图库图片验证状态中心：六个入口共用图片身份、验证状态、证据索引与回写 | OPEN / QUALITY-CORE-SHA256-REGRESSION-WIRING-01 / DOWNLOAD-TASK-GENERATION-IDENTITY-01 / ORIGINAL_BYTE_HTTP_CLASSIFICATION_PATCHED / HTTP_403_OPAQUE_206_TEST_WIRED / CURRENT_HEAD_CJS_PENDING / ORIGINAL_BYTE_HTTP_CLASSIFICATION_CI_PASS_386BF / CURRENT_HEAD_GUARD_RECHECK_PENDING / DOWNLOAD_VERIFICATION_FENCE_JS_FIXTURE_PATCHED / CURRENT_HEAD_CHROMIUM_RECHECK_PENDING / DOWNLOAD_VERIFICATION_ID_READBACK_DIAGNOSTIC_PATCHED / CURRENT_HEAD_UI_RERUN_PENDING / DOWNLOAD_VERIFICATION_WAIT_AWAIT_FIXED / CURRENT_HEAD_UI_RERUN_PENDING / DOWNLOAD_VERIFICATION_PYTHON_ASYNC_POLL_PATCHED / CURRENT_HEAD_UI_RERUN_PENDING| 当前 8 个左侧操作存在重复和错层：searchMaxUrl 与单图找大图重复；预览像素与原图尺寸分开；来源索引、证据清理占用主工具区。现有单图找大图通道必须保留  Run 489427 Step25 recording/gallery identity and Step32 seven offline visual-capture identities PASS; no human visual review or Windows host evidence, six-button validation remains OPEN.| 固定 2×3 六入口：①本地大图候选 ②高清核验（合并预览像素+原图尺寸）③视觉评分 ④续采结果 ⑤验证记录（来源索引、清除证据、历史迁移维护移入记录区）⑥图片完整性检查（字节签名/MIME、解码、尺寸、SHA-256 精确重复）。统一图片 ID/任务身份和独立证据状态；验证结果回写图库；重复只标记关联，不自动删图或合并。先复用现有模块，再清理重复入口和无效调用 |

| PAGE-WEB-COLLECT-PAGINATION-01 | P1 | 当前网页/选定网页/Chrome 标签组统一采集；同源分页、有界显式加载更多、来源页与部分回执 |INTEGRATED / HARD_TIMEOUT_ADDED / SOURCE_TAB_RECHECK_ADDED / OFFLINE_DOM_MATRIX_EXPANDED / CSS_BACKGROUND_URL_REGEX_FIXED / NATIVE_CHROMIUM_PASS / NATIVE_CJS_PASS / CI_NOT_EXECUTED / LIVE_SITE_NOT_RUN / HOST_NOT_RUN / SIGNED_CDN_RESOURCE_IDENTITY_NORMALIZED / ROTATING_SIGNATURE_DEDUP_PATCHED / LATEST_FETCHABLE_CANDIDATE_RETAINED / FOCUSED_V8_PASS / CURRENT_NATIVE_CJS_NOT_RUN / CI_NOT_EXECUTED_JOBS_EMPTY / SEARCH-CONTINUATION-SIGNED-IDENTITY-05 / R13_REAL_SAME_ORIGIN_FIXTURE_PATCHED / CURRENT_HEAD_CHROMIUM_PENDING / R13_REAL_SAME_ORIGIN_FIXTURE_PATCHED / GUARD_SELFTEST_PIN_REPAIRED / R13_SPECIAL_RUN_PENDING / CURRENT_HEAD_CJS_394_PASS / PAGE_IMAGE_EXTRACTION_10_SCENARIOS_PASS / OFFLINE_CHROMIUM_PAGE_EXTRACTION_PASS / LIVE_SITE_NOT_RUN / HOST_NOT_RUN| 原有当前页/选定页/标签组入口与30页/600图/5分钟边界保留。collectOne 现纳入5分钟共享 deadline；超时保留已完成页、当前页不写入并生成可续采 checkpoint；读取后再次核验源 tab ID/URL/pendingUrl，变化则丢弃当前页结果并停止。新增挂起提取超时、源 tab 导航竞态回归；V8 URL-shim/Mock 生产 helper 3/3。离线 Chromium 端到端 fixture 扩展为 inline/lazy data-src/srcset/picture/CSS background/open Shadow DOM/same-origin iframe/OG/JSON-LD 低置信度候选；全分页 gatherAllPages 增加锁内起始快照 CAS，防止网络采集期间图库被其他任务更新后旧结果覆盖新图库。该 Python/Playwright 测试本轮仍未执行。跨域 iframe、closed shadow root 仍不在自动采集范围，保持安全边界。 |原生 Node tests/page-image-extraction.cjs、离线 Chromium/Playwright 扩展端到端、真实分页网站及 Chrome 实机；不得以隔离 V8 夹具核销宿主门禁 search-continuation 跨页身份比较只去除敏感签名/token/auth/session 参数及 fragment，保留 width/format 等非认证变换；相同图片轮换 CDN 签名不再重复插入，候选列表去重并保留最新可抓取签名 URL，sourcePages 合并。定向 V8 行为验证通过；CJS/CI/实站未运行。 最新精确 PR HEAD b5ee0e5a：page-image-extraction.cjs 10 个分页策略/事务场景 PASS；Main V4 离线 Chromium 网页提取事务与图库身份 PASS。真实分页站点、用户 Chrome 标签组/分页续采仍 NOT_RUN，保持宿主门禁开放。 |
| PAGE-WEB-COLLECT-RESUME-01 | P1 | 分页中断后跨会话一键续采；保留既有结果、来源页和当前图库身份 |SOURCE_PATCHED / LOCKED_TASK_ID_CAS / ALL_PAGINATION_WRITERS_LOCKED / STALE_GATHER_CAS / RESUME_CLAIM_REVISIONED / CLAIM_READBACK_REVISION_VERIFIED / REGRESSION_WIRED / NATIVE_CJS_PASS_HISTORICAL_ONLY / CURRENT_NATIVE_CJS_NOT_RUN / CI_NOT_EXECUTED / LIVE_CONCURRENCY_NOT_RUN / HOST_NOT_RUN / MV3_STARTUP_CLAIM_RECOVERY_PATCHED / DOCUMENT_IDENTITY_RECHECKED / IMAGE_CURSOR_SHA256_RECHECKED / INLINE_DATA_URI_PROOF_FIXED / FOCUSED_V8_PASS / CURRENT_NATIVE_CJS_NOT_RUN / CI_NOT_EXECUTED_JOBS_EMPTY / PAGE-IMAGE-RESUME-CLAIM-STARTUP-RECOVERY-04 / CURRENT_HEAD_CJS_394_PASS / CROSS_SESSION_RESUME_CONTRACT_PASS / OFFLINE_CHROMIUM_PAGE_EXTRACTION_PASS / LIVE_CONCURRENCY_NOT_RUN / HOST_NOT_RUN| 续采把预期 extractionId 穿过队列传入事务，在共享锁内快照比较；此次进一步给一次性 claim 的 extractedImages 写入递增 galleryWriteRevision，并在写后回读核验 revision、resumeState、resumeToken、sourceIdentity 与 resumeProof。claim 竞争者必须在同一共享锁下看到已 claimed 状态或更高 revision，失败关闭，不可重复续作。原有起始快照 CAS、source tab/Document/权限和图片集合证明保留。当前 V8 结构/契约断言已加入 retry fence 测试；原生 Node、真实并发网页续采、关闭重开和 Windows Host 仍待验证。 |原生 node tests/page-image-extraction.cjs、真实并发网页采集、图库关闭重开、浏览器重启续采、权限撤销及读回/回滚故障注入；不升级父项为 CLOSED 新增 startup-only claim reconciliation：只在 extractionId/token/claim time/page cursor、原 tab/window/group/URL/Document、已提交图片与 cursor proof 均一致，且 storage lock 内二次核验同一 claim 时释放为 available；source Document 或图片集合变化则保持 claimed，不自动导航/重放。修正 data:image proof 正则，inline payload 差异进入 SHA-256。V8 定向模拟通过，真实 MV3/Node/CI 未运行。 最新精确 PR HEAD b5ee0e5a：page-image-extraction.cjs 覆盖跨会话 checkpoint 续采、原 Document/window 身份与 SHA-256 cursor proof；CJS 394/394、Main V4 离线 Chromium PASS。真实 MV3 启动恢复、并发网页续采、关闭重开与 Windows Host 仍 NOT_RUN。 |
| GOOGLE-IMAGE-SOURCE-01 | P1 | Google 图片结果来源网页 URL 与来源状态跨重复合并、图库保存及重开回读 | HISTORICAL_NATIVE_CJS_PASS_10_10 / CROSS_ENGINE_HISTORICAL_PASS_4_GROUPS / APPEND_SOURCE_SANITIZED / AWS_PRESIGNED_QUERY_SANITIZED / SOURCE_CARD_TRAILING_DOT_PROVIDER_REJECTED / PAGE_EXTRACTION_TRAILING_DOT_PROVIDER_REJECTED / X_AMZ_X_GOOG_CREDENTIAL_KEYS_STRIPPED / STORAGE_WRITE_BOUNDARY_PATCHED / V8_STORAGE_PASS_4_4 / CREDENTIALS_REJECTED / TRAILING_DOT_PROVIDER_REJECTED / V8_HARNESS_PASS_12_12 / CURRENT_HEAD_CJS_394_PASS / GOOGLE_SOURCE_GALLERY_CHAIN_11_OF_11_PASS / CROSS_ENGINE_SOURCE_PROVENANCE_4_GROUPS_SYNTHETIC_PASS / LIVE_PROVIDER_NOT_RUN / HOST_NOT_RUN | 既有 Google DOM 来源提取及 joinProvenance 状态推导继续保留。本轮发现 sourcePage 在 parser/continuation 清洗之后仍有 append 层旁路：background.js 的 imageSourcePages 直接信任输入 sourcePage/sourcePages 并原样持久化，且允许 URL userinfo、尾点 provider host；gallery.js 来源解析也允许 userinfo，并因未去掉尾点而可能把搜索引擎页当发布者页。现于 imageSourcePages 统一拒绝 userinfo、规范化尾点 provider host、清除 token/access_token/auth/authorization/session/sessionid/sid/signature/sig/key/api_key 与 fragment，并仅接受数组 sourcePages；图库来源显示同步拒绝 userinfo 与尾点 provider host。跨引擎测试新增 appendEngineImageBatch、appendUnmergedResult、图库来源解析的凭据/尾点/数组类型反例。工具侧 V8 实际执行 12/12；不是 Node 原生 CJS、真实 provider 或宿主验收。 | 原生 Node node tests/cross-engine-source-provenance.cjs、真实 Google/Bing/Yandex/Baidu/Sogou/360 来源 DOM、图库保存关闭重开、来源链接点击、Windows Chrome；不得以搜索结果页/CDN 图片替代发布者来源。 最新精确 PR HEAD b5ee0e5a：google-image-source-gallery-chain.cjs 11/11 PASS；cross-engine-source-provenance.cjs 4 groups PASS（synthetic fixtures）；CJS 394/394、Main V4 37/37。真实 Google/Bing/Yandex 等发布者来源 DOM、真实图片来源链接点击与 Windows Chrome 关闭重开仍 NOT_RUN。
| SIGNED-URL-CREDENTIAL-QUERY-COVERAGE-01 | P1 | 来源网站、跨引擎高清身份及原图核验统一识别常见签名/CDN凭据查询键 | X_AMZ_X_GOOG_FIELDS_STRIPPED / AWS_ACCESS_ID_KEYPAIR_HDNTES_FILTERED / VIEW_QUERY_PRESERVED / SOURCE_APPEND_CONTINUATION_GALLERY_HD_ORIGINAL_ALIGNED / V8_PASS_6_6 / NATIVE_CJS_NOT_RUN / CI_NOT_EXECUTED / HOST_NOT_RUN | 原敏感键集合覆盖 token/access_token/auth/signature 等通用键，但遗漏 AWS S3/CloudFront、Google Cloud signed URL、部分 CDN 常见 X-Amz-*、X-Goog-*、AWSAccessKeyId、GoogleAccessId、Key-Pair-Id、hdnts/hdnea、auth_key 等字段，签名轮换时来源链接仍可能保留凭据，HD/原图候选身份也可能把同一资源识别为不同 URL。本轮在 background.js、search-continuation.js、gallery.js、gallery-hd-rules.js、gallery-quality.js 统一扩展比较/来源清洗键集合；只移除 sourcePage 的敏感键，图像候选 URL 仅在比较 key 中去敏，不改写下载 URL；保留 view 等非敏感查询差异。跨引擎、HD 与 m151 回归分别加入 AWS 预签名正反例。 | 原生 Node CJS、真实 AWS/GCS/CloudFront/CDN 来源页面、实际 signed image fetch、图库重开及 Windows Chrome；确认签名仅从来源链接/比较 key 中移除，不影响真实图像下载请求。
| GALLERY-SOURCE-PERSISTENCE-01 | P1 | 所有图库存储/恢复路径统一执行来源 URL 凭据清理，并对 named/alias 图片集合、恢复领取及证据写入执行跨上下文版本 CAS | CENTRAL_WRITE_SANITIZATION / NAMED_AND_ALIAS_WRITE_SANITIZED / RESUME_CLAIM_SANITIZED / ROLLBACK_RESTORE_SANITIZED / CLOSE_RESTORE_SANITIZED / GATHER_ALL_PAGES_SANITIZED / GALLERY_REVISION_CAS_ADDED / STALE_SNAPSHOT_FAIL_CLOSED / NAMED_ALIAS_REVISION_COHERENCE / READBACK_COMPENSATION / EVIDENCE_COMMIT_REVISIONED / CLOSE_AND_PAGINATION_CLAIMS_REVISIONED / LIVE_PUBLISH_REBASE_RETRY / TASK_CENTER_IDB_READBACK / V8_GALLERY_CAS_PASS / CURRENT_NATIVE_CJS_NOT_RUN / PYTHON_GUARD_NOT_RUN / CI_NOT_EXECUTED / LIVE_CONCURRENCY_NOT_RUN / HOST_NOT_RUN | 既有 sanitizeGallerySourceProvenance 继续覆盖 incoming snapshot、existing named/alias、preserveGalleryEvidence 输出及旧直接写入路径。本轮确认 writeGalleryTask 虽在 navigator.locks 下串行执行，但使用调用方先前构造的整份 snapshot，未对持久化版本做 CAS，且无写后回读；MV3 Worker 重启会丢失 galleryWriteQueue 内存队列，两个页面的旧快照仍可能依次覆盖新图片集合。现增加持久化 galleryWriteRevision：锁内比对调用方 expected revision、named record 与同代 alias revision；成功写入递增版本并核验 named/alias 完整回读；部分写入回读失败时只对仍等于本次提交值的键执行补偿恢复，并再次核验，无法恢复则显式失败。commitGalleryEvidence、分页续采 claim、图库关闭/重开状态转换均递增版本并核验回读；新 gatherAllPages 初始快照写入 revision 1。publishLiveResults 改为以锁内最新 existing snapshot 为基底，保留并合并最新引擎元数据，遇到版本冲突最多重新读取/合并三次，不重试其它错误。resumeRetryCheckpoint 仍通过 writeGalleryTask 最终 CAS，两个任务中心页面同时点击时仅一个版本可提交，竞争者以 RETRY_RECOVERY_ALREADY_CLAIMED 失败关闭。批量任务中心操作继续使用 taskId 级 navigator.locks；saveBatchTask 现在在发布 Chrome Storage 索引/通知前回读 IndexedDB 权威任务，内容不一致则 BATCH_TASK_WRITE_READBACK_FAILED。回归测试模拟两个独立 writer context 共享同一锁及 MV3 Worker 重启后的 stale writer，验证旧 revision 不能抹除新图片；并覆盖 alias revision 分歧、分页 claim/关闭状态回读、证据 revision、task-center IndexedDB readback 与并发恢复领取结构门禁。工具侧 V8 gallery CAS 测试 PASS；JS/CJS 语法解析 4/4 PASS；当前原生 Node、Python Guard、Actions 有效 Job、真实多页面并发、MV3 实际重启和 Windows Chrome 尚未运行，不得将模拟锁测试冒充实机。 | 原生 node tests/main-v4-retry-final-write-fence.cjs 与 tests/m148-photo-evidence-sync.cjs、Python Guard、有效 Actions Job、Chromium/Playwright、真实多个任务中心页面并发恢复、MV3 Worker 实际重启、图库保存关闭重开及 Windows Chrome；确认 named/alias revision 一致、旧图片集合不丢失、证据账本与卡片双向回读。 |
| HD-SOURCE-PEER-INDEX-01 | P1 | 高清跨引擎同发布者页面候选发现与有界批量索引一致性 | SOURCE_PAGE_INDEX_CANONICALIZED / TOKEN_FRAGMENT_VARIANCE_MATCHED / TRAILING_DOT_HOST_NORMALIZED / AWS_SIGNATURE_KEYS_NORMALIZED / NONSENSITIVE_QUERY_DISTINCTION_PRESERVED / V8_HARNESS_PASS_3_CASES / REGRESSION_WIRED / NATIVE_CJS_NOT_RUN / CI_NOT_EXECUTED / LIVE_SITE_NOT_RUN / HOST_NOT_RUN | 既有 sourcePeerCandidates 已将 sourcePage 的敏感凭据查询键及 fragment 归一，但批量 candidateIndex 的 byPage 建索引和查询仍使用原始 sourcePage 字符串，导致本地直接扫描可关联、图库真实批量路径却漏掉 token/fragment 不同的同页跨引擎候选。本轮提取唯一 sourcePageKey 并让直接候选匹配、byPage 建索引、forImage 查询共用同一归一化；仅规范化来源网页，不改写带签名的候选图片 URL；保留 view 等非敏感查询区分、20,000 条索引上限、尺寸/宽高比/engineId/detail-page 门禁。tests/v4-abcd-r6.cjs 新增批量索引正反例并接入现有 PR 工作流。V8 实际行为验证通过：token/fragment 不同仍返回 advisory candidate，view 不同拒绝，签名候选 URL 保留。不是 Node/CI/真实站点/Windows 验收。 | 原生 node tests/v4-abcd-r6.cjs、真实多引擎同详情页候选链、高清字节验证及图库保存重开；不得自动晋升原图或放宽 detail-page 隔离。
| HD-DETAIL-CANDIDATE-ISOLATION-01 | P1 | 详情页低置信度候选在高清候选池多字段/多签名变体下的隔离 |DETAIL_URL_KEY_CANONICALIZED / SIGNATURE_VARIANCE_MATCHED / TRAILING_DOT_HOST_NORMALIZED / VARIANT_PATH_FILTERED / FOR_IMAGE_OBSERVED_INDEX_PEER_SOURCE_PEER_EXCLUDED / V8_PASS_7_7 / REGRESSION_WIRED / NATIVE_CJS_NOT_RUN / LIVE_SITE_NOT_RUN / HOST_NOT_RUN / BACKGROUND_DESCRIPTOR_HTTP_200_ONLY / HTTP_204_206_REJECTED_BEFORE_BODY / COMPLETE_200_PRESERVED / DETAIL_ASSOCIATION_CAP_12 / FOCUSED_V8_PASS / NATIVE_CJS_NOT_RUN / CI_NOT_EXECUTED_JOBS_EMPTY / HD-BACKGROUND-FULL-RESPONSE-200-FENCE-02|原有 originalCandidateSources 会排除与 detailPageCandidates 完全相同的 URL，但 observedCandidates 另外收集 variants，未复用 detailPageCandidates 排除集；候选图片 URL 若通过不同签名查询参数或镜像 variants 再次出现，可能绕过详情页低置信度边界；peerCandidates/sourcePeerCandidates 也曾未检查父图 detailPageCandidates，可能从跨引擎 peer 行回流。本轮 candidateUrlKey 仅用于比较时移除已知敏感签名参数与 fragment，detailPageCandidateKeys 统一过滤 originalCandidateSources、observedCandidates、peerCandidates、sourcePeerCandidates；同时检查 peer 的 url/originalCandidateUrl/originalUrl。实际候选 URL 不改写、不自动晋升、不放宽 4MP/SHA-256/原图门禁。测试覆盖签名参数不同的 explicit originalCandidateUrl 与无签名 variants 镜像同一 detail URL，forImage、observedCandidates、candidateIndex 均排除。 后台高清 descriptor 不再仅依赖 response.ok，统一要求 HTTP 200；retainBlob 模式另要求最终 URL 与核验 URL 完全一致。204/206 在读取响应体前拒绝，200 完整响应保持可用；定向 V8 验证通过。详情页父图关系容量同步为 12，避免低置信度候选从隔离集合溢出。| 原生 node tests/v4-abcd-r6.cjs、真实详情页关联与多引擎图库候选回放；确认低置信度详情页候选仍只作 advisory，不进入原图核验。
| ORIGINAL-DETAIL-CANDIDATE-ISOLATION-01 | P1 | 原图字节核验候选池排除详情页低置信度资源及签名/尾点变体 | SIGNED_DETAIL_URL_CANONICALIZED / AWS_PRESIGNED_URL_VARIANTS_FILTERED / VARIANTS_FILTERED / PREVIEW_REDIRECT_SIGNATURE_VARIANCE_BLOCKED / NONSENSITIVE_QUERY_PRESERVED / V8_PASS_4_4 / M151_REGRESSION_WIRED / NATIVE_CJS_NOT_RUN / CI_NOT_EXECUTED / HOST_NOT_RUN | gallery-quality.js 的 candidateResourceKey 原先仅移除 fragment，originalCandidateSources 虽排除与 detailPageCandidates 完全相同的 URL，却未归一化 signature/token 查询和 DNS 尾点；detail URL 可通过签名轮换或 variants 重新进入 candidates/chooseOriginalCandidate。相同缺陷还会令 preview redirect 的最终 URL 因 token 不同而逃过 redirectsToPreview，导致预览字节被误当成独立原图证据。本轮仅在比较 key 中规范化 hostname 尾点并移除已知敏感凭据查询键/fragment；实际候选 URL 与下载签名保持原样；variants、显式 originalCandidateUrl/originalUrl/originalCandidateUrls 共用详情页排除；redirectsToPreview 复用相同 key。非敏感 view 查询继续区分。 | 原生 node tests/main-v4-m151-identity-compat.cjs、真实详情页候选关联、CDN preview redirect、4MP/SHA-256 字节核验与 Windows Chrome。
| ORIGINAL-DETAIL-CANDIDATE-ISOLATION-01 | P1 | 原图字节核验候选池排除详情页低置信度资源及签名/尾点变体 | SIGNED_DETAIL_URL_CANONICALIZED / VARIANTS_FILTERED / PREVIEW_REDIRECT_SIGNATURE_VARIANCE_BLOCKED / NONSENSITIVE_QUERY_PRESERVED / V8_PASS_4_4 / M151_REGRESSION_WIRED / NATIVE_CJS_NOT_RUN / CI_NOT_EXECUTED / HOST_NOT_RUN | gallery-quality.js 的 candidateResourceKey 原先仅移除 fragment，originalCandidateSources 虽排除与 detailPageCandidates 完全相同的 URL，却未归一化 signature/token 查询和 DNS 尾点；detail URL 可通过签名轮换或 variants 重新进入 candidates/chooseOriginalCandidate。相同缺陷还会令 preview redirect 的最终 URL 因 token 不同而逃过 redirectsToPreview，导致预览字节被误当成独立原图证据。本轮仅在比较 key 中规范化 hostname 尾点并移除已知敏感凭据查询键/fragment；实际候选 URL 与下载签名保持原样；variants、显式 originalCandidateUrl/originalUrl/originalCandidateUrls 共用详情页排除；redirectsToPreview 复用相同 key。非敏感 view 查询继续区分。 | 原生 node tests/main-v4-m151-identity-compat.cjs、真实详情页候选关联、CDN preview redirect、4MP/SHA-256 字节核验与 Windows Chrome。
| PAGE-WEB-COLLECT-DETAIL-01 | P1 | 普通网页图片的同源详情页有界跟进，并把详情页更大图片候选关联回父缩略图；不自动认证原图 |SOURCE_PATCHED / TIMEOUT_HARDENED / DISPLAY_ALLOWLISTED / VM_REALM_ARRAY_ASSERTION_FIXED / SHARED_DEADLINE_COVERS_PERMISSION_DISCOVERY_AND_TAB_OPERATIONS / LATE_TAB_CREATE_CLEANUP_ADDED / REGRESSION_WIRED / NATIVE_CJS_NOT_RUN / CI_NOT_EXECUTED / LIVE_SITE_NOT_RUN / HOST_NOT_RUN / DETAIL_RELATION_CAP_ALIGNED_TO_12 / PARENT_HD_POOL_ISOLATION_PATCHED / FOCUSED_V8_PASS / CURRENT_NATIVE_CJS_NOT_RUN / CI_NOT_EXECUTED_JOBS_EMPTY / HD-DETAIL-RELATION-CAP-ISOLATION-03 / CURRENT_HEAD_CJS_394_PASS / PAGE_IMAGE_DETAILS_15_POLICY_4_DOM_PASS / OFFLINE_CHROMIUM_DETAIL_INTEGRATION_PASS / LIVE_SITE_NOT_RUN / HOST_NOT_RUN| 本批复核发现旧黑名单无法保证详情提取对象不携带未来新增的原图/字节/像素/下载/高清证据字段；改为仅复制 engineId/显示名/title/alt/尺寸/MIME/格式/pageTitle 等显示白名单。详情链接发现原先只用 img.currentSrc/img.src 作为父图 URL；懒加载 data-src、srcset/picture 且 src 为空时无法关联采集结果，空 src 还可能被解析为来源页 URL。本轮新增有限的 data-src/data-lazy-src/data-original 等别名及 srcset/picture 候选，仍要求与已采集父图 URL 精确匹配；无候选时拒绝。原 45 秒预算此前在权限检查与详情链接发现之后才启动，导致挂起的 discoverCandidates 可绕过硬预算；现把权限查询、链接发现、源/详情 tab 读写、就绪等待、资格检查和详情提取纳入同一 deadline Promise.race，并为超时后迟到返回的 tab.create 回执附加清理；详情提取返回后再次核对源 tab ID/URL/pendingUrl，防止用户导航后把候选回写旧页面。修正原 metadata-only 测试的假阳性（旧夹具预置 detailPageCandidates），新增源 tab 导航中断、永不完成提取超时/临时标签清理、额外原图/字节/像素/下载/HD 伪证据字段隔离；新增永不完成的详情链接发现超时与 tab.create 迟到回执清理回归，总计 15 个策略/事务场景定义；本轮尚未在 Codespaces 执行。Workflow 已接入 node tests/page-image-details.cjs、node tests/page-image-extraction.cjs、Google 来源图库链与跨引擎来源回归；离线 Chromium 端到端 fixture 也加入 Shadow DOM/iframe/OG/JSON-LD 与 lazy/srcset/picture 矩阵，尚未执行。Run 49950662265、49951378235 与最新 Run 49951463469 均为 0 Job/0 Artifact，PR event runs=[]，分类 CI_NOT_EXECUTED / NOT_RUN，尚无原生 CJS/Chromium 执行证据。 |原生 Node CJS、PR workflow Run/Jobs/Steps、真实普通网页 DOM、Windows Chrome 临时标签/源 tab 导航、图库关闭重开及原图/高清候选消费者全量回归 详情页父图关联索引从固定 8 条改为与 MAX_CANDIDATES=12 一致；四个详情页×每页三候选的定向 V8 采集验证保留全部 12 条，直接高清候选及批量 candidateIndex 均不回流这些低置信度详情页资源。新 CJS 场景已接入现有 workflow/Guard，尚未原生执行。|

### 最新运行诊断证据（只保留脱敏摘要，不上传私人原始截图或日志）

来源：镜搜-Bug链-V4.0.0.28-20261207-162740.json；原始文件 SHA256 `65ad01e739950758763df8bc7c1cf9cfc4da537a6c68927e5bba0f5ef3a8d272`。schema jingsou-bugchain-v1，1任务、3引擎、52阶段事件、4诊断日志、2条出现失败的引擎链、最终失败0。首次只有Google成功（1/3，仅本次样本）；最终保留194+42+20=256张（跨引擎未去重，不代表原图核验或所有结果）。Yandex后续采集与Pinterest重搜不能覆盖首次失败。原始诊断未包含groupId和关键词聚合任务，不凭它推断标签群组或聚合存储根因。截图来源文件名 image(20261207-081721).webp、081739、081810、082029、082352、082526、082708；用户上传于同一反馈会话，未复制到公开仓库。

### 七界面独立整改与视觉验收视图（当前活动，不能隐藏在功能进度中）

七个UI条件不计入14项开发任务。FAIL为当前反馈确认的视觉或交互偏差，PARTIAL仅有旧局部证据或本轮关联，最终PASS仍为0。所有界面需与真实宿主、冻结参考及实际操作对照；缺原图时对应视觉验收BLOCKED，不用新概念图代替。原始七页独立契约和旧证据参见[冻结旧台账第0节](https://github.com/hc1239154642-tech/-/blob/0fbb4d28aba1e85bcffaac97a0c3e1e31b1ef8ba/docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md#0-唯一动态-bug--开发任务状态表新会话先读)。 最新精确 PR HEAD b5ee0e5a：page-image-details.cjs 15 个详情策略/事务场景 + 4 个 DOM discovery smoke PASS；Main V4 离线 Chromium 集成 PASS。真实普通网页详情页候选关联、高清原图实站核验和 Windows Chrome 仍 NOT_RUN。
| 界面 ID / 当前关联 | 界面 | 验收条件（保留历史冻结契约） | 当前视觉/交互状态 | 现有证据及下一步 |
|---|---|---|---|---|
| UI-01 / R2-05/06/08 | 资源搜索 | 左书签树与筛选/勾选；右关键词/以图搜图、站点原生/定向状态；单一主搜索入口；普通模式不暴露调试/研发交接控件；搜索后立即进入聚合 | FAIL | 书签树已见换行；原搜索、图片输入、目录与单主入口契约仍保留；最终截图与操作对照待验。；R2对应源码局部修复已接线，实机原FAIL证据未被核销，新完整CI及实际视觉仍待验。  桌面宽度控件及嵌入窄屏、非搜索页全宽CSS已整改；新增几何回归待CI，未取得宿主及原参考对照。 已在既有DOM夹具接入1440×900与390×844两张实际离线截图及精确PR/merge SHA、Manifest、夹具来源元数据；CI归档并检查七页覆盖，未运行前不声称截图生成。 工作台截图为模拟Chrome API及合成数据。 原确认参考、实机与人工视觉审查仍待验，不改状态。 a3c0d53a Run47815004695 Job146616014901 Step24七页14张截图文件/身份校验PASS、Step25归档PASS；为离线夹具证据，非最终视觉PASS。 新增本次搜索默认不勾选的Google定向确证无结果自动关闭选项；仅初始派发新建后台tab，同文档双读明确无结果后再独立文档绑定读取，连续检查当前任务、tab/window/URL/加载状态、未激活/未固定/未播放/未丢弃，关闭成功删除原绑定，失败保留。18组36断言模拟Chrome故障注入PASS；Chrome tabs.remove不是文档原子操作，末次检查后仍存在极小竞态，Windows实机待验。无证据的其他引擎不自动关闭，后续按真实页面判据接入。；[最新离线截图归档及核验](https://github.com/hc1239154642-tech/-/actions/runs/47848620431/artifacts/16073128094)已完成，真实宿主和冻结参考对照仍未通过。 旧M148 bookmark-filter原测试通过仅夹具导入别名映射到现行真实filterBookmarkTree，旧现行5/6→修复后6/6；现行m160 8/8（NFKC多词跨字段、文件夹路径、13,896叶、大树与原树隔离）。复用resource/search-scope.js，不恢复重复模块。原图书签选择/派发契约保留；实际宿主未验。新Blob a689ce8482f1c5b332580b5222aad334d059ecb1 / 7628fa2739ede1668d340ac76c49de154ea4c84f。 历史书签图库源链：原resource/bookmark-gallery-bridge.js d32fa0eb8d518daebb35db0f6e0c64d79d57199e 的逐站失败/空结果及资源类型、标识、元数据语义迁入现行resource/catalog.js；严格匹配本地历史task/target/native/host/count回执，不能确认标partial。重试更新失败站终态，不覆盖原卡。gallery.js新增已保存来源本地筛选，不进入正式引擎目录/执行动作，代次隔离；原生数据未核验不提升。真实Node旧代码第9组失败→现行11/11；Chromium旧源码第20项失败→现行27/27；原桥接16/16、实际Hub DOM通过；现行v3-alpha4-6夹具补齐真实函数79/79。 |
| UI-02 / R2-01–04/09/16-B | 聚合结果 | 顶部搜索及参考图、七类筛选、来源/排序/卡片列表、卡片封面标题来源及操作、各站实时状态、同群组重搜及历史交接；最终布局必须与已确认参考一致 | FAIL | 无限等待、操作缺口、定向结果回传待验证；已确认概念图仍为唯一视觉基准，不重设计；最终截图与操作对照待验。；R2对应源码局部修复已接线，实机原FAIL证据未被核销，新完整CI及实际视觉仍待验。  同URL混合来源主证据优先原生，保留定向预览标注；嵌入结果不再有隐形书签列；实际视觉仍未验。 已在既有DOM夹具接入1440×900与390×844两张实际离线截图及精确PR/merge SHA、Manifest、夹具来源元数据；CI归档并检查七页覆盖，未运行前不声称截图生成。 工作台截图为模拟Chrome API及合成数据。 原确认参考、实机与人工视觉审查仍待验，不改状态。 a3c0d53a Run47815004695 Job146616014901 Step24七页14张截图文件/身份校验PASS、Step25归档PASS；为离线夹具证据，非最终视觉PASS。 新增本次搜索默认不勾选的Google定向确证无结果自动关闭选项；仅初始派发新建后台tab，同文档双读明确无结果后再独立文档绑定读取，连续检查当前任务、tab/window/URL/加载状态、未激活/未固定/未播放/未丢弃，关闭成功删除原绑定，失败保留。18组36断言模拟Chrome故障注入PASS；Chrome tabs.remove不是文档原子操作，末次检查后仍存在极小竞态，Windows实机待验。无证据的其他引擎不自动关闭，后续按真实页面判据接入。 指定站重搜入口不再采用首条匹配历史：检查唯一三重身份、终态、全部原目标/模式/host/sourceOrigin；授权、FIFO及正式规则异步复查之后重新读取原历史，变化则不派发；耐久回执后复读原采集交接上下文和目标已完成状态，拒绝跨工作台接管其他任务，不宣称可补采未确认样本。12组48断言生产重搜函数故障注入PASS（模拟Chrome、URL/规则/采集依赖），真实外站仍待验。 Google定向结果在原有限等待轮次耗尽时返回明确GOOGLE_PREVIEW_TIMEOUT，聚合和诊断显示timeout终态，不把加载未完成/采集空当确证无结果，不自动关闭超时页；同文档双读确证empty及未知异常保留原语义，原历史打开回执独立不改写。重搜/学习入口保留原文档约束；13断言生产函数+模拟Chrome故障注入通过（加载、未渲染、空解析、上下文变化、权限、验证、确证空、有效结果及陈旧卡片清理）。不声称Chrome API卡死有硬截止或已覆盖全部引擎，真实宿主与独立审查待验。；[最新离线截图归档及核验](https://github.com/hc1239154642-tech/-/actions/runs/47848620431/artifacts/16073128094)已完成，真实宿主和冻结参考对照仍未通过。 | R2-16-B 网页「提取图片」入口已独立核验调用链，仍 OPEN；消息/采集/存储/图库打开失败阶段尚未定位。
| UI-03 / R2-06 | 资源库 | 左个人分类含未分类，右检索/类型、卡片列表、来源日期，分类移动、批量选择/移除；与新搜索隔离 | PARTIAL | 本轮无新增独立实机缺陷；多选公共规范适用，分类/卡片列表/来源日期/批量操作仍待最终实机；最终截图与操作对照待验。  已在既有DOM夹具接入1440×900与390×844两张实际离线截图及精确PR/merge SHA、Manifest、夹具来源元数据；CI归档并检查七页覆盖，未运行前不声称截图生成。 工作台截图为模拟Chrome API及合成数据。 原确认参考、实机与人工视觉审查仍待验，不改状态。 a3c0d53a Run47815004695 Job146616014901 Step24七页14张截图文件/身份校验PASS、Step25归档PASS；为离线夹具证据，非最终视觉PASS。；[最新离线截图归档及核验](https://github.com/hc1239154642-tech/-/actions/runs/47848620431/artifacts/16073128094)已完成，真实宿主和冻结参考对照仍未通过。  M05 历史同源代表图差分（旧 M08 3313de4a 与现行01aa0e9e）：旧 gallery-cross-engine.verified 仍按 URL+尺寸承认已核验，遗漏现行 gallery-quality 的真实字节、候选及assetId契约；导致大尺寸旧卡抢占真实已核验代表图。复用 verifiedOriginalMatches，不改同源分组、原始成员、选择身份及真实预览尺寸；同一实际生产模块固定HTTPS解析夹具运行旧测试失败、新测试通过（6类负例，正例、原图候选回退、选择及预览排序；非真实网络或Node）。现有 v3-alpha4-6 新增长期回归，精确guard更新。M08 gallery-selection 原/新文件内容完全相同，HD progress 现行禁止未完成显示100%，read-recovery 现行增加精确文档及超时围栏；这些源文件对照不等于完整支线核销。I07 保留OPEN，完整CI和实机待验。  2026-12-08：现行原图核验已增加 assetId 字节哈希一致性门禁，但图库增量 DOM 签名漏记 assetId；真实 Node 读取精确旧运行文件，验证同一原图证据在 assetId 匹配/不匹配时 verifiedOriginalMatches true/false、旧 signature 相同。新增签名字段；V8纯函数差分通过，现有 product-evidence-refresh 回归新增同卡由有效→失效→恢复及不变时复用测试；最新CI与真实浏览器待验。 |
| UI-04 / R2-01/06/09 | 历史资源 | 搜索、日期、类型、勾选，缩略图/关键词或图片/站点/计数，原任务打开、重搜、详情，已选/7/15/30天/全部删除；防止新旧任务混淆 | PARTIAL | 历史建立故障关联，非断言历史页面本身已复现；保留回读/缩略图/筛选/删除/原任务重搜；最终截图与操作对照待验。  已在既有DOM夹具接入1440×900与390×844两张实际离线截图及精确PR/merge SHA、Manifest、夹具来源元数据；CI归档并检查七页覆盖，未运行前不声称截图生成。 工作台截图为模拟Chrome API及合成数据。 原确认参考、实机与人工视觉审查仍待验，不改状态。 a3c0d53a Run47815004695 Job146616014901 Step24七页14张截图文件/身份校验PASS、Step25归档PASS；为离线夹具证据，非最终视觉PASS。；[最新离线截图归档及核验](https://github.com/hc1239154642-tech/-/actions/runs/47848620431/artifacts/16073128094)已完成，真实宿主和冻结参考对照仍未通过。 2026-12-08 历史分组配置→学习证据契约退化修复：旧现行 group-settings-transfer 515f8a843a6479a38748a833a527fe179a0cf17e 的同入口合并/替换可清掉本地 uploadRule/History/Status/Receipt/active revision/workflowSource（最小真实Node反例失败）；修复 a5908eacd1df6058232377d820fc0901b5f6af63 将便携配置与本地执行证据分离，精确同ID同入口只改展示属性，保留原始证据及历史；拒绝导入审批字段、变更学习入口、歧义ID、替换删除本地已核验规则；不把未核验跨设备配置激活。历史6个真实Blob（0dfa9ade662e496d05ebe2d72b09a51aa630a032、15bb65aea7c443259fecf671c208177012148627、5023cee30bcb4292d01ba85f383da2ac8c895c77、9962b289a6302ef97859936c7af3a33d38cc2297、a65f3c904ab961c5773c1eb9f3917ffe42e8f916、b170c8c61a79a5abc57ca9375212a8a78e49e862）原exportSettings实际Node执行→现行normalize/mergeSettings，6/6通过（V1保留reverse与顺序，V2合并保留本地证据、替换拒绝删除）；bm-l-contracts 29/29（新增12组）、完整上传流程31/31、真实离线Chromium两管理入口2/2。复杂uploadFlow仍禁止经便携配置迁移，需学习台核验。此为本地行为证据，不是全宿主验收。 历史书签图库源链：原resource/bookmark-gallery-bridge.js d32fa0eb8d518daebb35db0f6e0c64d79d57199e 的逐站失败/空结果及资源类型、标识、元数据语义迁入现行resource/catalog.js；严格匹配本地历史task/target/native/host/count回执，不能确认标partial。重试更新失败站终态，不覆盖原卡。gallery.js新增已保存来源本地筛选，不进入正式引擎目录/执行动作，代次隔离；原生数据未核验不提升。真实Node旧代码第9组失败→现行11/11；Chromium旧源码第20项失败→现行27/27；原桥接16/16、实际Hub DOM通过；现行v3-alpha4-6夹具补齐真实函数79/79。 |
| UI-05 / R2-06/07/08 | 网站规则 | 站点搜索与状态筛选，规则列表、详情/修订、试运行、学习台、版本回退；搜索/采集/分页/原图独立能力状态；禁用理由 | FAIL | 列宽与操作区失衡、前200条显示；现有规则能力/修订/试运行/回退不得删减；最终截图与操作对照待验。；R2对应源码局部修复已接线，实机原FAIL证据未被核销，新完整CI及实际视觉仍待验。  嵌入非搜索页全宽布局修复，规则视图原固定列/分页不变。实际视觉仍待验。 已在既有DOM夹具接入1440×900与390×844两张实际离线截图及精确PR/merge SHA、Manifest、夹具来源元数据；CI归档并检查七页覆盖，未运行前不声称截图生成。 工作台截图为模拟Chrome API及合成数据。 原确认参考、实机与人工视觉审查仍待验，不改状态。 a3c0d53a Run47815004695 Job146616014901 Step24七页14张截图文件/身份校验PASS、Step25归档PASS；为离线夹具证据，非最终视觉PASS。；[最新离线截图归档及核验](https://github.com/hc1239154642-tech/-/actions/runs/47848620431/artifacts/16073128094)已完成，真实宿主和冻结参考对照仍未通过。  2026-12-08 历史 API 治理入口差分：fix/144-learning-api-governance-integration-r3 的独立审查候选入口在现行 options.js 仅尝试对144管理项生成 API 链接，而四个 API 候选均被排除，故入口不可达；现有独立审查页亦未读取 kind 参数。复用现行 excludedResearch / kindForId 与原审查库，在两设置页共享管理器内独立折叠显示四个只读审查入口，精确定位审查供应商且不改变实际请求供应商、104/40/144 计数、正式执行权、权限及数据。17项实际生产函数 V8 夹具断言通过（模拟DOM/目录及查询解析）；原两页真实离线DOM及Node深链接回归已追加，最新完整CI待验，真实供应商、正式准入及历史整支线仍未核销。  Run47968144809 Step15 failure exact log: locator('#builtinEngineManager summary') resolved to two headings after restoration of independent API research. Correct test to exact direct-child summary, keep 144/104/40 and four API link/zero-write assertions. Steps4–14 succeeded, full corrected CI pending; no promotion.  2026-12-08 历史 API 治理数据（9fde8e0284c3，api-governance.js 230953f0）：旧键 jingsouApiGovernanceV1 与现行追加版本审查键不同，历史权限/证据日期/旧审核记录无法读取。复用现行审查表单及唯一正式审查库，显式只读旧资料→待审草稿，映射官方URL、认证/搜索能力、原图/下载/商用、配额/限速/留存、原审核人及日期说明；不继承审核结果、隐私/许可确认、执行授权或勾选，不自动写入、不删除旧库；损坏/重复/超界/疑似凭据拒绝，保留原始记录。恢复历史并发审查围栏，正式UI保存绑定已显示最近reviewId，在共享锁内拒绝陈旧版本。实际模块及UI handler固定HTTPS V8模拟夹具新增7组（旧0/7、新7/7），长期Node用例和精确guard同步。真实旧浏览器数据/完整CI仍待验，I04/I02不提前关闭。 2026-12-08 历史分组配置→学习证据契约退化修复：旧现行 group-settings-transfer 515f8a843a6479a38748a833a527fe179a0cf17e 的同入口合并/替换可清掉本地 uploadRule/History/Status/Receipt/active revision/workflowSource（最小真实Node反例失败）；修复 a5908eacd1df6058232377d820fc0901b5f6af63 将便携配置与本地执行证据分离，精确同ID同入口只改展示属性，保留原始证据及历史；拒绝导入审批字段、变更学习入口、歧义ID、替换删除本地已核验规则；不把未核验跨设备配置激活。历史6个真实Blob（0dfa9ade662e496d05ebe2d72b09a51aa630a032、15bb65aea7c443259fecf671c208177012148627、5023cee30bcb4292d01ba85f383da2ac8c895c77、9962b289a6302ef97859936c7af3a33d38cc2297、a65f3c904ab961c5773c1eb9f3917ffe42e8f916、b170c8c61a79a5abc57ca9375212a8a78e49e862）原exportSettings实际Node执行→现行normalize/mergeSettings，6/6通过（V1保留reverse与顺序，V2合并保留本地证据、替换拒绝删除）；bm-l-contracts 29/29（新增12组）、完整上传流程31/31、真实离线Chromium两管理入口2/2。复杂uploadFlow仍禁止经便携配置迁移，需学习台核验。此为本地行为证据，不是全宿主验收。 |
| UI-06 / R2-02/03/13/14 | 高级采集与诊断 | 运行/成功/异常统计、任务进度、失败链细节、重检/补采/学习/导出；高级工具集中，普通模式不混杂 | PARTIAL | 日志有真实失败证据，但本轮未提供诊断页最终布局截图；保留统计、重检/补采/学习/导出；最终截图与操作对照待验。  已在既有DOM夹具接入1440×900与390×844两张实际离线截图及精确PR/merge SHA、Manifest、夹具来源元数据；CI归档并检查七页覆盖，未运行前不声称截图生成。 工作台截图为模拟Chrome API及合成数据。 原确认参考、实机与人工视觉审查仍待验，不改状态。 a3c0d53a Run47815004695 Job146616014901 Step24七页14张截图文件/身份校验PASS、Step25归档PASS；为离线夹具证据，非最终视觉PASS。 Google定向结果在原有限等待轮次耗尽时返回明确GOOGLE_PREVIEW_TIMEOUT，聚合和诊断显示timeout终态，不把加载未完成/采集空当确证无结果，不自动关闭超时页；同文档双读确证empty及未知异常保留原语义，原历史打开回执独立不改写。重搜/学习入口保留原文档约束；13断言生产函数+模拟Chrome故障注入通过（加载、未渲染、空解析、上下文变化、权限、验证、确证空、有效结果及陈旧卡片清理）。不声称Chrome API卡死有硬截止或已覆盖全部引擎，真实宿主与独立审查待验。；[最新离线截图归档及核验](https://github.com/hc1239154642-tech/-/actions/runs/47848620431/artifacts/16073128094)已完成，真实宿主和冻结参考对照仍未通过。 |
| UI-07 / R2-04/10/11/12 | 学习台 | 五阶段流程，左八步行为链、右当前节点，录制器/标记笔/采集器/附件；草稿、试运行、审核部署；原 BUG-001 十项及 002/003 跨页交接见下方 | PARTIAL | 本轮无新独立视觉截图；五阶段/八步、录制/标记/采集/附件、草稿/试运行/审核/部署保留；最终截图与操作对照待验。  已在既有DOM夹具接入1440×900与390×844两张实际离线截图及精确PR/merge SHA、Manifest、夹具来源元数据；CI归档并检查七页覆盖，未运行前不声称截图生成。 学习台截图使用HTML/CSS八步模拟节点，非真实学习数据。 原确认参考、实机与人工视觉审查仍待验，不改状态。 a3c0d53a Run47815004695 Job146616014901 Step24七页14张截图文件/身份校验PASS、Step25归档PASS；为离线夹具证据，非最终视觉PASS。；[最新离线截图归档及核验](https://github.com/hc1239154642-tech/-/actions/runs/47848620431/artifacts/16073128094)已完成，真实宿主和冻结参考对照仍未通过。 Run47961401800 / Job147124429707：上一版唯一CJS失败 manual-learning-handoff-ui.cjs:25（43!==42，新增绑定入口已有运行时人工候选门禁，历史固定计数未同步）；修复为将 bindWorkflowSamples 纳入现有显式入口守卫列表并核对43处调用，同时补齐手动候选/只读授权/忙碌/无目标时按钮禁用。使用实际文件内容运行原测试复现失败、修订后的全部静态断言通过（V8，非完整Node CI）；不删除断言、不放宽业务门禁。原Run Steps10–22、24–25成功，23构建因CJS失败跳过，26正式准入失败。I09仍PARTIAL，待最新完整CI与真实宿主。 Run47962051284 step4 未通过：新增 manual-learning-handoff-ui.cjs 断言的冻结来源 Blob fcaa50486e000df953646cda71c74c67d0728209 与现行 b9a409f7ee4e586cee1e6c5a8bcd1409a960cbf9 不同，原提交漏登记对应的授权差分（当前CI尚未结束，具体step4日志待核）。现以精确源Blob、精确新Blob及原测试文件本身补充 AUTHORIZED 项，不关闭任何原准入规则。历史审计 Run47961401800 实际报告共1318项唯一差异（其中产品/资源348不同Blob、178仅分支、131分支删除未批准、5归档非活动；分类含旧scripts），79个不同现有产品路径，不是已核销数量。分支独有运行模块排除脚本/安装包后9个Blob：aria2原型2、书签过滤1、搜索派发3、API治理/界面3。当前已核实旧API审查界面被live.html/live-ui.js/api-review.js继承，四个API审查选项仍存在、12项审核及脱敏日志和版本追加已接入，API治理旧通用账本是否覆盖全部候选及旧数据迁移待进一步验证；旧书签筛选当前由search-scope.filterBookmarkTree正式调用，保留路径和NFKC且旧实现的双反斜线正则不能正确按空白分词，不直接恢复旧模块。旧搜索派发先前已对比，共享执行链保留；aria2旧native原型未等同于现行FluxDown，真实依赖、安装与运行未证实，暂不恢复。所有历史ref继续保留，未核销。 2026-12-08 独立样本执行围栏反例收束：已绑定样本修订为负例后，旧围栏在删除或30天归档过期后错误重新放行（缺失=无变化）；明确选择只对已主动绑定独立样本的规则采用缺失即重新采样核验，旧未绑定规则保留原兼容。已绑定规则修改不得通过普通保存静默丢掉样本，新修订必须显式重新绑定；在原 workflow→archive 锁顺序下串行样本修改/删除与完整绑定写入，避免最后复读至提交间并发变更。实际生产函数+原归档校验固定HTTPS V8夹具6组旧3/6、新6/6，长期Node测试追加删除、过期、普通修改及原锁顺序、新修订恢复。UI删除提示说明影响；原V7/V8 schema不变。源码及测试语法通过，最新完整CI、真实宿主、独立审查仍待验；I09仍PARTIAL。 2026-12-08 V8图片交接收束：独立样本写入新修订后，原引擎仍引用旧token，重复登记同入口会被拒绝。复用正式图片引擎身份/规则门禁抽为 requireImageWorkflowEngine；对显式V8样本绑定在 workflow→archive→jingsou-custom-engines 原有锁内核验唯一已登记引擎、活跃上传回执、历史来源token及相同上传引用/采集规则，将原engineId的workflowSource和新修订一次storage.set提交并双读核验。无新引擎/新上传授权，不执行搜索；旧token拒绝，原证据修订可修复旧引用；正式围栏返回真实token.sha256。关键词及未绑定旧路径保持。生产帮助函数7组依赖夹具通过（身份/摘要为模拟），实际Node V8联合测试新增缺失、撤销、错误来源、重复保存、原引用恢复及锁顺序；源码语法通过。Run47962450942 前置完整开发Steps4–25实际PASS，26正式准入FAIL；最新源码完整CI和实机仍待验，I09保持PARTIAL。 2026-12-08 全量历史分支头语义差分发现真实旧数据兼容缺陷：历史V6 adaptive.js Blob 3b1c9f85373afe17725d5eece1c6086c05a28b67 与现行共用 resourceAdaptiveWorkflowRevisionsV1，旧actionSessions/annotations记录因现行stageVerdicts结构不同可阻断历史库。复用现行学习器、修订库及执行围栏，新增精确旧schema只读复核；保留原记录/样本历史/父子链，GET/POST转待审草稿，八步重新确认；历史会话摘要不转成正式动作轨迹或独立样本绑定，不继承执行许可。现行V6无formReplay待审草稿不再误拒。导入明确确认，历史加载共享复核入口。源Blob adaptive b948d67a646a24c8aef85d4b2e47b6e210bb6ce3、learner ad0d82df2e8005326a87734fc8393203fcf716d2、长期测试 288a4cc12bdae875320f27d989aaf83690908b9d，均与本地实测逐字节一致。真实Node旧代码新增用例失败、新代码51/51；324项本地全跑296通过、28缺历史Git对象或固定IMU夹具受阻，不计通过。上次精确merge 9256cc809b174e4cc21eba0d2fa8fa50becf6f5a / Run47976175011 步骤4–26 PASS、27正式准入FAIL；本次最新完整CI及真实宿主待验。 2026-12-08 全tip语义集中复核：历史V6资料已可从学习台载入待审草稿，但资源工作台只读预审仍调用严格parseWorkflow，导致同一历史文件入口行为不同。仅预审复用parseWorkflowForReview，旧动作会话及人工样本概要以文本显示，明确需回学习台复核，不进入正式预审/部署/联网/写入；正式执行解析器保持原契约。实际Node旧handler拒绝同一夹具、新handler13/13通过（mock DOM/Chrome，正例、错站反例、零联网/写入、保留全部原用例）；工作台源码Blob 59c56d27cc4d22d8e59027138438675b174be037，测试Blob d08349a7c3ef8d19b95452f7fda7d7291eb4da4d 与本地实测逐字节一致。学习器51/51复测通过；完整实机待验。 2026-12-08 学习上传历史修订回退复核：旧V1样本无触发器结构association；原回退入口仅按revision查找即标active，未核对当前站点、真实控件或哈希。现复用严格登记定义与现行规则校验，仅唯一引擎/唯一修订且站点、选择器、规则结构、哈希均一致方可回退；保留原历史，不授予旧证据执行权限。专项Node 57/57（新增7个拒绝用例，包括旧无association、损坏哈希、站点/选择器变化、重复版本/引擎、缺引擎）；失败不写入。源码0860a4f31f9b451c08195e751e93144d5726edea，测试cfe051a4b35f28b96c464690d9bd448e9f604384与本地一致。旧登记同入口重新核验升级仍需独立完成；V8绑定变更和真实宿主未验，不关闭门禁。 历史学习上传重新核验升级：旧未版本化登记及历史V1无association的规则保留原引擎ID/分组/旧修订；仅同站同入口同选择器，原历史哈希及回执正确，现行新双样本证据通过，锁内原行前后核验方可原位升级。旧复杂流程不同则拒绝，不覆盖历史；已绑定工作流不由此入口改写。追加规则也核验唯一引擎、站点控件及递增唯一修订身份。正式执行严格验证不降级。现行测试保留原57组并新增旧升级、追加身份及拒绝写入检查，实际Node通过；r15 unified 17/17、完整上传流程31/31及反馈测试通过。真实浏览器与站点未验。源码/测试Blob 058279249c9b14a36b34e302d060ec9b688ee6d5 / cf6d8ec81aafba16be619b81db9361c9095918aa / ef9eefe84fd7922b820f73d8d754f4f946fbcfd9。 2026-12-08 历史分组配置→学习证据契约退化修复：旧现行 group-settings-transfer 515f8a843a6479a38748a833a527fe179a0cf17e 的同入口合并/替换可清掉本地 uploadRule/History/Status/Receipt/active revision/workflowSource（最小真实Node反例失败）；修复 a5908eacd1df6058232377d820fc0901b5f6af63 将便携配置与本地执行证据分离，精确同ID同入口只改展示属性，保留原始证据及历史；拒绝导入审批字段、变更学习入口、歧义ID、替换删除本地已核验规则；不把未核验跨设备配置激活。历史6个真实Blob（0dfa9ade662e496d05ebe2d72b09a51aa630a032、15bb65aea7c443259fecf671c208177012148627、5023cee30bcb4292d01ba85f383da2ac8c895c77、9962b289a6302ef97859936c7af3a33d38cc2297、a65f3c904ab961c5773c1eb9f3917ffe42e8f916、b170c8c61a79a5abc57ca9375212a8a78e49e862）原exportSettings实际Node执行→现行normalize/mergeSettings，6/6通过（V1保留reverse与顺序，V2合并保留本地证据、替换拒绝删除）；bm-l-contracts 29/29（新增12组）、完整上传流程31/31、真实离线Chromium两管理入口2/2。复杂uploadFlow仍禁止经便携配置迁移，需学习台核验。此为本地行为证据，不是全宿主验收。  Run832：Step19 录制/标记、Step20 八阶段链、Step21 四面板产品流、Step22 暂停/图库身份均 PASS；CJS 376/376 PASS。Python DOM 19/20，唯一失败已定位为 `resource/learner.js` 顶层 bind() 访问块内局部 `stoppedContext`，页面状态明确报 `stoppedContext is not defined`；这是生产代码缺陷，不是测试夹具问题。当前修复将该状态提升到 IIFE 共享作用域，移除块内遮蔽，并加 CJS 作用域反例。离线结果不等于真实站点、Windows host 或最终视觉验收。  Run833 Python DOM 20/20 PASS，证明 stoppedContext 共享作用域修复真实运行通过；Step19/20/21/22 均 PASS。CJS 375/376 的唯一失败是本轮新增断言要求独立 let stoppedContext=null，与正确的共享逗号声明语法不符；已改为验证共享状态声明恰好一次。生产修复未回退。 |回归初始绑定、重新绑定、录制开始/停止、停止后人工标记修订、上传规则验证、换站/换文档/过期状态清理；完整 CJS/Python DOM/Chromium 交叉回归及三轮审查。UX-LEARN-01 保持 OPEN，直到真实用户路径和宿主验收完成。 先完成 CJS 断言修正后的全量回归，再继续学习器双路径规则生成、人工补标/自动识别、失败证据回读与正式引擎准入；UX-LEARN-01 保持 OPEN，直到真实用户路径、Native host 与 Windows 宿主验收完成。 

**UI-07 原 BUG-001 十项独立验收条件（关联原编号，不恢复旧执行队列）：** 001-01 空白与异常纵向色块；001-02 人工标记/修正重复；001-03 重复说明；001-04 按钮零散与主次；001-05 布局与操作顺序；001-06 录制/标记/采样/人工经验/规则管理混杂；001-07 禁用理由；001-08 文字、输入、按钮尺寸间距；001-09 调试功能暴露；001-10 用户附件。另核对 BUG-002/003 工具栏遮挡、录制与标记分离、只读与人工操作边界、成果交接。现有五阶段、折叠、附件等源码和回归证据继承，不重复实现；每项尚待最终截图与交互对照，不整体标记已验收。

**其他 UI 关联：** 主面板及图库不属于冻结七页，仍须保留历史 005 空状态、尺寸语义、筛选和批量操作验收，以及 I03/I04/I07 主面板/图库/统一引擎界面门禁；不得因七页统计而遗忘。未找到当前 Git 树中的已确认概念图原始文件（图像资产仅见图标等），故冻结图像级对照证据缺失，文字契约仍有效；不新画替代图，不声称截图对照通过。能取得原图与实际宿主时补原图引用及逐页截图；在此之前继续源码与离线布局检查，不因最终宿主阻断而停止可执行任务。

### 集中整改支线与收束顺序（不重复计数）

- A 公共任务状态与聚合交接：R2-01–04；先复现历史创建失败和准确终态，随后接入渐进结果、刷新/停止/重搜及定向二次采集。
- B 搜图任务身份与群组：R2-09；复用现有任务、tab归属和群组管理，与A/C共享身份契约。
- C 上传、上下文恢复及并发：R2-10–13；对照首次与后续成功链，先修实际失败，保护Google成功链、焦点互斥及Yandex证据约束。
- D 统一界面组件：R2-05–08；书签/规则布局、现有多选复用、等规模性能；不改已确认聚合视觉方案。
- E 诊断与验收：R2-14；统一尝试阶段/恢复/最终状态证据及回归，保护旧有效功能。A–D 无冲突部分并行，公共文件串行；同一集中批次内穷举、二分、故障注入、整改及回归，三轮审查；一次统一实机包。

### 独立正式验收门禁（不属于当前14项待修 BUG）

I01–I12 的准入账本继续以 [V4-FUNCTION-INHERITANCE-GATE.json](source-audit/V4-FUNCTION-INHERITANCE-GATE.json) - **2026-12-31｜PR #114 精确 HEAD 自动化闭环（被测源码 HEAD `7724f89af89ee4400b101bc5197a8fd404755c15`）**：Main V4 Initial Integration Admission Run `52891095554` / Job `163743016797` SUCCESS（38/38 steps）；PR 实际 merge checkout `bf7528b5962c63eecb03e055d8bd10fafb221882` 的原始 CJS 差分 394/394 PASS、0 FAIL、0 missing，retained_pass=139、recovered_same_test=1、changed_test_pass=87、new_test_pass=167，new_failure_same_test/prior_failure_still_open/changed_test_failure/new_test_failure 均为 0；唯一委派 `kz-native-host-protocol.cjs=optional-native-host-not-built`。CJS 报告 Artifact `18298787860`，ZIP SHA-256 `3fa79baa0b1643b09327baa9a792cb4d7fb6f7d4814d883188a53f8aa57cbf07`；Main V4 Evidence Artifact `18299028267`，ZIP SHA-256 `4ae928d7f33398c6f27b6ed50403749644117b906f5698ea9e48ac01aa537925`。Download Evidence Run `52891095558`：Seven-page V4 UI/DOM Job `163743016932` 22/22 SUCCESS，download-evidence Job `163743017132` 24/24 SUCCESS；UI Artifact `18298713939`。Workflow Syntax Audit Run `52891095562` / actionlint Job `163743016784` 6/6 SUCCESS。专项实际执行：图库分组选择/生产 handler Chromium DOM 41/41 PASS；Yandex KZ 入口/文件控件 Python DOM 12/12 PASS（其中异步精确控件测试：`host=yandex.kz`、`path=/images/`、0 clicks、1 change、1 file、MutationObserver created/callback/disconnect=1、active=0）；CJS `main-v4-visual-upload-recovery.cjs` 9/9 PASS，模拟延迟状态覆盖 20/30/50 秒及 65 秒超预算，但不可提升为实站时延。PR #114 仍 OPEN、未合并；本批未生成安装包。I01–I12 仍由主工作流明确报告 `STATUS_NOT_PASS`，不得随 CI 通过自动核销。Windows Chrome 安装/Native Host、Yandex KZ/TR 实站上传、供应商接收回执均 `NOT_RUN`；`FILE_SET` 仅表示浏览器文件控件交接完成，不表示网站已接收图片。

## 集中清理收口：已验证范围与剩余条件

**已验证清理范围：** 累计16个无调用生产函数、1个旧上传入口、1项不再使用的debugger权限；去除10次重复身份校验，唯一规则入口AGENTS.md；48份旧过程报告归档、1个相同Blob副本移除，2个开发证据模块不随包分发。仓库1032→983文件，文档330→282；精简TEST包203文件、8,918,605字节，SHA256 `a9d51e6423e9f1a86535f7ecf07bcd85b84dc44b70ff088c13afd32e99f9501b`，[真实CI证据工件](https://github.com/hc1239154642-tech/-/actions/runs/47848620431/artifacts/16073128094)，未发布。原测试、功能入口、许可证、模型及回退保护保留。142/142记录历史唯一提交已验证归档可达；当前157个refs未删除。

**开发范围收口状态：VERIFIED（仅本次已证实的冗余清理与离线回归）。** 不以删文件数为目标继续无依据清理。未证实等价的语义相似函数、动态依赖、唯一历史成果及现行验收文档保持保护；历史refs退役、真实站点与宿主、七界面最终视觉、独立审查、I01–I12仍属BLOCKED/未完成，不能合并或正式发行。后续只以新失败证据重开清理项；剩余R2优先按原行关闭条件推进，而非重复历史清理。

**历史过程记录：** 之前逐检查点追加的全部原始记录（包含失败、补丁、测试和精确SHA）保留于[冻结原文](https://github.com/hc1239154642-tech/-/blob/07827fa43f9e42dd2f0687b69283e9dc54e65a28/docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)，原Blob `d513a71d443ebc46e4d070d3593e5bd791366790`，不再重复追加过期状态。当前14行、七界面及正式准入条件保留，自动化新证据更新原行；下一次实时核对HEAD/CI。


**最终集中批次三轮检查证据（前置 `9a403c42b43a83dc4263d79eae12556cc9217571`）：** [Run47856236316](https://github.com/hc1239154642-tech/-/actions/runs/47856236316) 对应6e87a047dbcea435588cff52d0da50c733087797，Steps4–25 PASS，Step26正式准入FAIL。第一轮回读AGENTS、活动14行/7界面/I01–I12、当前入口及Skill V1.9.5、L节；START命中01/07/11/17/18，实际比对旧/新生产函数，复用现有执行器及上传严格document绑定，不新增重复模块。第二轮按群组所有权、导航阶段、TR落地文档身份二分反例，三类源码补强同一原子提交，实际生产函数V8模拟154断言（含差分），另核对TR三种同URL换文档旧写入1次/新0次及稳定正例；完整测试及精确pin同步，不改变原断言。第三轮需新HEAD完整Node/Chromium/构建回归、实际站点及七界面冻结参考/真实宿主和独立审查，未取得则保留BLOCKED；单Agent自审，不虚构独立Agent。NEW_ANTI_PATTERN=NONE。未产生中间发布包。

**集中批次历史继承与入口复核：** 实际回读旧最佳证据基线、V4源基线与 `3d2d2ac9ee841df9bae18a4d96c584231eacf42a` 文件树，JS/HTML/CSS分别52/154/157个，唯一缺失旧入口已按清理记录明确退役；119个生产JS、15个HTML，Manifest/页面script/后台importScripts及F4动态注册全覆盖，静态载入边零缺失、零孤立JS（不含两个开发专用模块及vendor）。核对资源派发/历史归档、学习上传/人工学习/图库交接实际调用；原有跨模块回归保留。将该差分及加载边检查接入现有全量CJS，非全站语义通过；详见现有功能继承索引。真实宿主、冻结视觉与独立审查仍阻断，I01–I12状态不提前更改。

**最终集中批次验收路径整改及最新回归：** 实际生产代码提交 `3d2d2ac9ee841df9bae18a4d96c584231eacf42a`，[Run47857918743](https://github.com/hc1239154642-tech/-/actions/runs/47857918743) / merge `cd4e33197be60a80dddd7b35491326c60301ae76`，CJS324/324、Steps4–25 PASS（含实际离线Chromium与七页14张截图身份、203运行文件、ZIP精确回读），Step26仅正式准入仍阻断。[对应真实CI证据](https://github.com/hc1239154642-tech/-/actions/runs/47857918743/artifacts/16076932210)。现行源码功能通过本轮已覆盖开发回归，不替代宿主；后续入口回归和验收工具提交必须按其实际HEAD重新核对。核实I10原CSV路径拼写缺AND导致404，改为实际原文件，新增对全部147条来源路径的存在、类型、重复、路径越界和符号链接校验，旧错误反例及8组V8结构反例已实测，新完整CI待验。保持14项/7UI/I01–I12原状态、保留全测试、无虚构独立审查，ANTI-FAIL-04/06/10/13及ANTI-DELIVERY-01/13执行：纠正引用并加强门禁，未放宽产品准入。

### 最终集中宿主验收操作（同一个测试批次，非新任务表）

使用最终对应CI的唯一TEST候选，先核对ZIP SHA256、BUILD-IDENTITY、Manifest、安装扩展ID/Chrome版本；备份旧安装目录及配置/书签/历史/下载记录，勿覆盖唯一回退副本。所有14项原行的关闭条件均适用；优先在同一Chrome会话验证R2-09～12：同一参考图多引擎首搜→记录task/group/tab别名→单引擎原组重搜→换图新任务对照；Pinterest DE首次上传（登录正常/控件迟到/取消/失败）→无交接时一次自动恢复→旧结果保留、无二次写入；Yandex TR首次上传→CBIR有效路由/文档→首次图片及续采→同URL换文档与迟到路由→不得跨任务采集或重复上传。对R2-13/14同步记录排队、阶段耗时、有效图片数量、终态、attempt/group/document脱敏归属及恢复，不以模拟日志冒充站点回执。其余原行按关闭条件执行聚合/书签/选择/历史/下载真实读回；七页逐一与用户已确认参考及1440×900/390×844实际视图对照，缺参考仍BLOCKED。I01–I12单独按正式账本核验，包括104站与候选、升级回退、真实下载、独立审查及公开发行许可。每个实际失败保留原任务、预期/实际、复现步骤、截图与脱敏诊断，不上传账户凭据或完整个人URL；实际未运行保持NOT_RUN。不得把开发CI或工件下载视为用户验收。

### 2026-12-08 仓库清理检查点

**活动状态：SOURCE_DONE / REGRESSION_PENDING，非正式验收。** 本集中清理批次前置记录[冻结原文](https://github.com/hc1239154642-tech/-/blob/2d6e43abc29a5f51f1096baa4b3b84c9a8fd6504/docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)保留所有逐节点失败、证据和精确提交；此处只维护当前汇总，不继续重复旧状态。R2 14行、UI七界面和I01–I12保持独立，不核销宿主或准入。

| 范围 | 实际成果 / 尚缺证据 |
|---|---|
| 资料、文件 | 在既有48份过程报告归档基础上再退役22份；2份无加载边旧图库CSS归档；精确文件Blob盘点无重复、无临时包/缓存；保留所有唯一原始证据、许可、模型、回退及有效测试。 |
| 公共源码 | 在既有16个无调用函数基础上，再删除废弃磁盘上传空壳及3个仅转发公共引擎接口的局部封装、1个旧Bing采集中转函数；正式内存上传、图标、品牌及站点分组接口保留。删除1处窄屏CSS重复规则。 |
| 静态入口 | 15个HTML、原21份CSS、35份图标映射检查；13个核心JS简单函数体未发现精确跨文件重复；15模块同名声明检查确认前后台消息入口、不同页面初始化、不同安全策略/状态的函数不能按名称合并。非全量语义证明。批量图库框选命中复用公共选择逻辑，新增手势及刷新身份保护（原反例见R2-06），无新增重复模块。 |
| 回归 | 5fa791fc 对应 Run47863170528 Steps4–25 PASS、Step26 FAIL；真实合并检查 a8c9c6becb908cb17d134e40a651204cb6eb4511，203运行文件，ZIP SHA256 ab624557431a3e16ff8077d2e0c7836bd2f8edd36929d8b24ada0e32ca827419，未发布。[证据](https://github.com/hc1239154642-tech/-/actions/runs/47863170528/artifacts/16077594599)。fc8f5a11 的 Run47863675053 step9 因旧注释截取边界失败，8ca06972已修复该夹具，保留原断言；该提交独立CI被后续提交取消，后续2d6e43ab对应Run47865802837 Steps4–25全部PASS，Step26仅正式准入FAIL；201运行文件，ZIP SHA256 c01673e0a9262438c615901a54f23cefa6aa8dc3ac56043af2e62585ccee08f3，[实际证据](https://github.com/hc1239154642-tech/-/actions/runs/47865802837/artifacts/16080542652)。 |
| 审查与阻断 | 第一轮自审：实时读取AGENTS、台账、基线、Skill V1.9.5 main 456a0762adca77d6b30f31df1375f1ab4ea5acae；检查调用、消息层、引用及资源。第二轮自审：保留原接口和测试，对公共分组包装/直调做317组真实生产函数差分（V8，含未知和非内置输入），JS解析通过，更新精确pins；DOM夹具旧源码覆盖改用实际历史包装实现，不降低原断言。此次合并Bing旧消息与公共采集消息的响应/异常处理，保留旧协议的固定引擎、不续页、无generation语义；24组原/新真实消息分支+模拟采集器差分一致（含故障注入），增加持续回归；原BML夹具截取结束改为下一实际函数，保留所有原断言。7份旧报告按祖先精确Blob归档；CHANGELOG仍引用的旧报告保留。Run47868005862 step9唯一失败ad-original-collector-runtime.cjs：旧全局保护把两个保留的兼容消息字符串误判为函数引用。实际历史声明集合差分复现唯一误报；仅精确排除两个双引号协议字面量，并额外严格验证字面量计数、已退役函数不存在、实际调用/裸符号禁止，其他历史声明保护原逻辑不变；注入旧函数调用/第三处消息字面量反例仍拒绝。原24组协议行为回归保留。新完整CI待验。第三轮：完整新HEAD CI、Windows/真实站点、冻结视觉、独立审查、I01–I12仍未验，不虚构并发或实机。 |

防复发：ANTI-START-01/07/17/18、ANTI-FAIL-04/06/10/13、ANTI-DELIVERY-01/13。已证实的删除不重复开发；未证实语义等价或兼容的代码不为数量强行删除；继续以实际失败证据定位。未制作中间安装包或公开发布。

### 历史支线融合与核销（同一集中收束批次）

实时远端157分支/146个不同现行HEAD、23个未关闭PR；Run47954477342 实际合并检查覆盖154条历史记录、148个历史+现行HEAD，64 ANCESTOR、82 DIVERGED、1 UNRELATED、1 ARCHIVE_RETENTION_ONLY；142/142原历史HEAD可达归档`4ecdd09ecea8a3846f52a4fe2a79f368accf2bf4`。11组完全相同的当前HEAD仅为重复引用候选，不等于对应功能验收。当前`tools/main_branch_audit.py`增加按路径+旧Blob+当前Blob+状态合并的唯一待审队列（保留全部受影响HEAD），先处理产品/资源而非重复查同一源码；新增重复引用候选、固定回退SHA、保留ref及现行/主分支的完整git grep引用扫描；仅冻结历史清单引用不算现行依赖。保留旧分类、归档门禁及全局cleanup BLOCKED。测试自检接入实际审计入口，CI尚未运行完成。23个开放PR继续保留；重复别名仍须排除活动PR和仓库外构建/链接依赖，不自动核销语义功能。连接器没有删除ref动作，因此本次不虚报删除，不移除/重写任何历史引用。后续逐唯一差异对照现有M03–M08、M148–M151功能继承记录，缺失才移植，等价或更优须可回归后核销。正式I01–I12未通过，归档和真实宿主证据门禁不降低。

历史支线M151首轮逐模块核对（固定52a62ead51184fa4e8295b4cdc79f1f2cb237968）：原5个独有运行模块中，identity-migration、photo-evidence-reconcile已在产品目录且具额外原始数据保护/读回/回滚逻辑；原search-dispatch由resource/bookmark-dispatch及Hub现行共享FIFO/身份/文档回执链替代；原bookmark-gallery-bridge由现有后台正式图集交接及16组回归覆盖；原upload-handoff-contract由visual-v4/manual-handoff的uploadHandoffReceipt/continueFormalReceipt及现行正式桥替代。不可按缺失文件名盲目恢复旧模块。实际旧search-dispatch.safeUrl有8192字符边界，当前替代模块遗漏，现恢复并补规范化后上限，保留当前更严格主机/凭据过滤。新增4组长期Node回归，覆盖8191/8192/8193及编码膨胀，超限计划应在admit前拒绝；V8语法通过，但当前V8执行隔离区无URL对象，首次差分不具有效性，不记PASS，改用现有真实Node CI。仅核对这些接口及既有测试指向，不视为完整M151支线功能核销；最新CI待验。未删除任何分支。

M153五条分叉HEAD末端提交为测试修订（派发唯一性、历史回放、终态、目录身份及重复测试清理）；比对旧b4c1b9bd与当前bookmark-dispatch/catalog/manual-result-reader/formal-bridge/image-candidate-handoff五模块命名函数，无旧有命名函数缺失（不等于全语义证明）；原三份M153测试仍在当前基线，历史采集失败覆盖搜索状态的旧断言已由当前独立搜索/采集状态测试替代。继续比较历史目录身份契约：restore声称损坏数据返回null，却在短task或带空白/控制符siteId时由现行严格bookmarkTargetRunId抛错；统一使用bookmarkSearchTaskId及受控目标校验，保留无searchTaskId的旧快照读取；checkpoint v2使用同一严格身份门禁。现有书签query回归追加9组（固定HTTPS URL夹具V8差分，原真实Node CI待验），旧7组失败，新9/9。未声明整支线核销，未删分支。

M150集中整改支线 ee9936fd59bd0e095673f2713220725af73990b2：旧后台共享网络准入已由Hub逐目标共享FIFO、正式执行回执及10站分波/最多30站策略替代；旧prepare的9项契约对照当前，旧同源不同路径冲突策略不直接恢复（当前需保留独立已选书签身份，原生同址重提已有门禁）。发现历史关键词非法控制字符拒绝未继承，已在正式build/validPlan/定向快照共用validQuery，补非法UTF16编码拒绝；UI构建异常在任何历史/网络操作前显示明确错误。新增8组Node回归，固定HTTPS URL夹具实际V8差分旧4/8、新8/8；全量CI待验。不宣称M150整支线已核销。继续保留归档及未核销refs。


M148 shared identity 支线 b7b15d6f3d558f8773c546b6f49ffef8211c5e91：旧字节证据独立测试文件未在现行路径，现行 gallery-quality 已具更严格 MIME/字节长度/最终URL/候选/证据账本，但逐项差分发现显式 assetId 与 byteEvidence.sha256 不一致仍被 verifiedOriginalMatches 判为高清，且无上下文验证未生成资产身份，审计快照遗漏资产身份。复用现有 Identity.assetId 补齐，保留缺少 assetId 的旧卡只读兼容；拒绝冲突的显式 checked.assetId，新验证写入规范资产ID，资产变化使陈旧核验失效。固定HTTPS URL夹具加载实际新旧生产模块，9断言旧 2/9、新9/9（V8，非真实URL解析/Node/宿主）；追加到现有 M151 长期回归并同步精确pins。M150 P0 支线 1b3d8edf6990eb4e3f9e14203c1a0e943dab97ca 的多独立会话/逐样本修订 V6 与现行 V6–V8 stageVerdicts/actionTrace/uploadRuleRef 同版本号异构；六个旧入口未原样存在，现行八步单链证据及执行门禁并非独立双样本的等价证明。列为 I09 学习证据待继续融合，不能直接覆盖现行版本或核销该支线。完整CI与实际宿主、独立审查待验，无分支删除。


2026-12-08：M150 八步证据重绑真实入口差分：workflowWithCurrentActionTrace 旧实现固定 V7 导致 V8 规则带 uploadRuleRef 时严格 schema 拒绝；更换独立录制或标记时旧阶段证据残留，早期 V1–V4 升级缺字段或 GET 方法。现复用现行 workflowDraft，保留 V8 上传规则引用，同一证据保留人工判定/说明，证据变化重置八步判定，不把原审核转授新样本；V1–V5 填补现行字段并保留 POST。同步导出版本和提示。现行录制历史已自动 checkpoint，但不是多独立样本标注/修订完整融合；I09 保持 PARTIAL。实际生产入口 V8 固定严格契约夹具旧 1/8、新8/8；现有导航回归和真实 workflowDraft 的 Node UI 测试已扩展，未运行新完整CI/真实宿主。前置 ca301473 对应 Run47958158888 Steps4–25 实际成功，Step26正式准入失败。


2026-12-08 M150 独立会话与八步人工审查继承：复用 resourceActionArchivesV1、原录制快照验证、实际 inferActionChain 阶段事件、历史 revision/同一锁与写后读回；新增可选 sampleReviews（旧归档兼容），每阶段绑定真实录制事件、预期/实际/失败原因/判定、10次保留修订。同源独立 UUID 会话分组，重复会话、恢复/不完整/暂停录制排除，跨站不合计，异常/未决判定不达人工复核候选条件。学习历史原界面折叠增加读取、保存修订及比较选中样本，原跨范围导出携带明确 review-only 样本证据；不改变 V6–V8 规则格式、不直接授权正式执行。实际生产模块固定 HTTPS URL 夹具 V8 12组通过（旧接口缺失），含存储回读、伪造事件、重复/跨站、负例修订、陈旧 revision、原始录制保护与旧 checkpoint；新增真实 Node 后端及 UI handler 回归，语法通过，新完整 CI、实际学习站点与宿主未验。历史样本语义已接入现行学习历史，正式规则绑定样本证据、独立审查仍未完成，I09 PARTIAL，不核销支线。


M150 独立样本证据边界二次收束：实际 createActionChain 只能连续 document-1…n，早期段必须确认 navigation，末段必须确认 stopped；检查跨段时间顺序、录制事件不早于分段且不晚于归档、修订不得早于对应事件。异常终止/文档顺序/未来证据7组固定URL夹具生产函数差分，旧1/7、新7/7，长期Node反例已增加。Run47959372773 对应前置1fe632de 的 Steps4–25 已实际通过，正式门禁26仍失败；29a3ff87 的独立样本实现及本轮加固需对应新CI，未以旧成功替代。


2026-12-08 M150 独立样本正式规则交接：复用现行 workflowJournal/HeadToken/保存锁和正式执行器围栏，不改 V7/V8 pack 版本或旧记录，显式绑定本站2–8份完整独立录制的不可变快照到新修订；当前录制及标记必须精确匹配主样本、搜索模式相同、适用阶段双独立符合预期且主样本事件与人工判定对应，不适用阶段不得存在冲突样本。现行候选预审门禁仍保留；写入前复读精确样本版本与草稿，已有正式部署旧token拒绝，正式关键词/图片及试运行围栏对仍在本地且发生修订的样本拒绝执行，归档正常删除/过期仍保留不可变证据。原学习历史界面新增显式绑定入口；不自动部署或上传。固定HTTPS夹具实际模块候选检查8组通过（旧无接口），源码及新增长期Node真实修订/正式执行围栏测试语法通过；真实Node、宿主及独立审查待验。保留 I09 PARTIAL 和历史分支，不能以人工样本替代站点回执。

### 2026-12-09 V1.11.5 严格验收增量检查点

- **2026-12-09 14:35 后续核查**：PR HEAD `d1a3ed0570d61576813ac5f5ac5e075a960a78c8` 的 Run `48238070340`，CJS 主体及 Python DOM 20/20通过，但 admission-evidence 脚本因读取过期报告字段 `current_ci.cjs.passed/total` 而抛 TypeError；实际报告使用 `cjs_pass/cjs_total/cjs_fail`，同一报告明确 369/369、0失败。属于验收脚本 schema drift，不是生产功能失败。已将读取改为兼容并严格验证两种schema、整数计数、零失败和 passed=total；更新 `tools/main_integration_guard.py` 精确 Blob pin。新测试 Blob `beeebea3af1a8a45f5b594e7aa8c1a7cb997be05`，完整 CI 待新 HEAD 重跑。历史原始回放仍1 RAW_PASS/26 RAW_NONZERO；不得据此宣称27项语义核销或I01–I12通过。

- Skill 权威版本：Software Development Audit Skill V1.11.5，Skill commit `7a8a1ae9707cb837ec445a3f8ddce8431340ecd8`。本轮已按 ANTI-START-01/02/04/05/21/23/24、ANTI-FAIL-01/06/10/13/18、ANTI-DELIVERY-01/08/09/10/11/13 执行增量预检；数据飞轮按 DF-01/02/03/05/06 复用现有活动台账，不新建重复报告。NEW_ANTI_PATTERN=NONE。
- 基线：PR #102，分支 `fix/v4-host-feedback-20261207`，提交 `404e3622c6c104e4b41657117c973fbab0818f7e`，Tree `9a3a01ef0c9d91744267f5b251bd100a986aadaa`；工作树只读核验，未把历史聊天或旧 HEAD 当当前事实。
- 最新完整工作流 Run [48122361467](https://github.com/hc1239154642-tech/-/actions/runs/48122361467)：历史回放 Job PASS；CJS 368/369，唯一失败为 `tests/main-v4-admission-evidence.cjs:113` 的原始回放日志 SHA256 字段缺失；Python DOM 20/20；BML 43/43；POST 分页8组；原生 HTTPS 34/34；功能准入 I01–I12 全部 BLOCKED。不得将该次 CI 记为 PASS。
- 根因已由真实工件确认：`unresolved-historical-replay-481223.zip/report.json` 中，历史记录 `scripts/v1.21-r3.8-real-dom-test.cjs` / legacy Blob `372edc1b4370f9b1b304a343b8c7a935e5948e86` 对应日志 `017-372edc1b4370f9b1b304a343b8c7a935e5948e86.log`，实际字节 SHA256 为 `85381da3077f9506ac67120d24931e4fe656b48110abb8cc088238a3609df98c`（1054 bytes），与 report.json 的 log_sha256 一致。仅补齐该原始证据字段，不改历史断言、RAW_NONZERO、semantic_acceptance=NOT_INFERRED 或 host_acceptance=NOT_RUN。
- 本次变更同步更新功能继承账本和 `tools/main_integration_guard.py` 的精确 Blob pin；原始日志哈希来源、工件 ID 16195543438、工作流 Run 48122361467 与旧记录身份绑定。后续完整 CI 必须在新 HEAD 重新执行；新 CJS 通过仍不等于历史语义核销或 I01–I12 通过。
- 当前仍保留七界面最终视觉/真实宿主、Windows Chrome 实机、独立审查、历史语义核销及 I01–I12 正式准入阻断。未打包、未发布、未删除任何历史 refs。

### 2026-12-09 I09 历史 R3.7 Pinterest 空错误页断言补回

- 新HEAD前置 `329be65691d4671df85a1b6b9e8e1955c7d8c512` 的 Run [48196954814](https://github.com/hc1239154642-tech/-/actions/runs/48196954814)：CJS 原始回归与完整离线/Chromium/IndexedDB/TEST构建均通过；唯一失败为正式语义/真实宿主准入 Step28，I01–I12 状态仍按账本保持 PARTIAL/OPEN。不得将其称为完整验收通过。
- 对 I09 的两份 R3.7 历史测试 Blob 做了精确差异：`1d889855f704832d6f2af82d1db5cdeff79b312d` 比 `30163a020a8c27c08c8f0c9f55b4229384fc87c7` 多一个 `empty-error-page` 负载情形。当前 `tests/main-v4-upload-evidence.cjs` 只覆盖5个 baseline 情形，遗漏历史版本中的第6个场景。
- 对照现行 `background.js:createUploadResultSession`：Pinterest 空 Lens/error entry 通过真实 DOM 证据 `emptyLens` 分支跳过旧结果采集；即使采集器在该场景会失败，也必须在采集前识别并安全继续上传。为此将长期测试扩为6个场景：新增 `empty-error-page`，让 DOM 探针返回明确空入口，同时将采集器设为若被调用即抛错，并断言采集调用次数为0、空 baseline、上传会话可继续；保留原5个场景及所有既有断言。
- 同步更新 `tools/main_integration_guard.py` 三处精确测试 Blob pin。此项是针对一个遗漏历史场景的定向补测，不代表 I09 或 R3.7 历史版本整体 SEMANTIC_VERIFIED；其余历史断言仍按原状态 NOT_INFERRED/OPEN。新 HEAD 完整 CI 待验，真实 Pinterest 站点与 Windows Chrome 宿主仍 NOT_RUN。
- 本轮数据飞轮复用 DF-02/03：有效做法是精确对比同名历史 Blob 的差异并恢复遗漏场景；最小反例是 empty error page + collector would throw，预期在采集前短路。NEW_ANTI_PATTERN=NONE。


### 2026-12-09 Run 48250978193｜双报告结构严格门禁与 I09/I06 语义复核

- 基线：PR #102，HEAD `f3b3a6463bb313b7c3c93397589d54c5878d2a35`，精确合并树 `8d54450a1068f4c753534476d9793041ca18cf7a` / Tree `3d0b8d5aa2421b443b1852a8afb598b44a956355`。本次仅更新历史语义证据、当前 CI 证据和精确 Blob pins；I01–I12 十二行状态逐项保持原值：PARTIAL 7、OPEN 5、PASS 0。
- 报告结构门禁：`tests/main-v4-admission-evidence.cjs` 同时兼容嵌套 `current_ci.cjs/python_dom.{passed,total,failed}` 与扁平 `cjs_pass/cjs_total/cjs_fail`、`python_dom_pass/python_dom_total/python_dom_fail`。所有三项必须是非负安全整数且 total>0；failed 必须显式存在并等于0；passed 必须等于 total；嵌套对象损坏时不回退读取扁平字段。新增4个有效结构用例、8个缺失/字符串/小数/负数/非零失败/计数不等/畸形嵌套拒绝用例。当前 CJS 中 admission-evidence 测试通过；最终准入脚本仍按 I01–I12 状态阻断。
- 精确来源门禁：更新 `tools/main_integration_guard.py` 中 `search-continuation.js`、Lens viewport 回归测试、功能继承账本及准入测试的实际 Blob pins。Run 48250978193 Step 5「初始集成源码及历史归档身份校验」PASS；121 个 PINNED_FILES 与 151 个 AUTHORIZED 源码差异均与精确合并树匹配。
- 自动化结果：历史回放 Job PASS，27条原始日志完整留存，仍为 1 RAW_PASS / 26 RAW_NONZERO；原始报告 SHA256 `d7c5a8d5631ec5bd0298e36143688a350d642ecfba2253a68de85901a033cdda`，工件 SHA256 `f69989e93727e9c8b06a4441d28bcd70f2a3f7a56a42ec72d5b3cdce1124a0a9`。当前 CJS 369/369、Python DOM 20/20，45/45 映射测试均由该 CI 覆盖。CJS 报告 SHA256 `b2e52c29b019fb2cb28345f6844cdc0767c412850d135bb5584bcb5cb18b5926`；Python DOM 报告 SHA256 `25fbbef46611c2c6c02639ccaff6bf88768df3b7c130425958ccdf9876ed0283`。
- TEST 构建：4.0.0.28，201个运行文件，ZIP SHA256 `a88a2d8fd9bd016dbc21c72e894da4ff862d3f19dc1dbb6334c80b5a13eace1d`，CRC/精确读回 PASS，`NOT_PUBLISHED`。七个离线界面各有桌面/窄屏截图，共14张；状态仅为 CAPTURED_NOT_VISUALLY_ACCEPTED，不替代视觉验收。
- 最终 Step 29 仍 BLOCKED，失败内容仅为 I01–I12 均非 PASS；没有修改其准入状态。Windows/真实站点宿主、独立审查、视觉验收、公开发行许可仍分别 NOT_RUN/BLOCKED；未向用户交付安装包、未发布、未删除历史 refs。
- 历史语义增量：I09 五项原始 Blob（v1.20.4 session、M01 handoff、R3.7 两个独立版本、R3.8 runtime handoff）逐项映射当前生产依赖与 CI 测试，新增 5 项 SEMANTIC_VERIFIED_OFFLINE；I06 recovery 两个版本、region session、concurrent recovery、visual upload recovery 新增 5 项 SEMANTIC_VERIFIED_OFFLINE。I06 Lens viewport 保留 PARTIAL_EQUIVALENCE：当前实现刻意移除旧的 Google Lens 空最终动态样本容忍分支，避免无新结果时发出完成回执；不把更严格行为冒充逐字节等价。新语义行绑定历史 Blob、当前测试/生产 Blob、Run 48250978193 的逐文件输出摘要及组合日志 SHA256。汇总：27项中 13 项 SEMANTIC_VERIFIED_OFFLINE、4 项 PARTIAL_EQUIVALENCE、10 项仍未逐项复核；原始 1/26 退出状态不变，所有 host_acceptance 仍 NOT_RUN。
- Skill：Software Development Audit Skill V1.11.5；ANTI-START-21/23、ANTI-FAIL-06/13/18、ANTI-DELIVERY-01/13；NEW_ANTI_PATTERN=NONE。


### 2026-12-09 BUG-002 / BUG-003 集中整改批次（关联 HOST-R2-15 / HOST-R2-16，不新增重复主编号）

本批次将两个用户反馈作为同一大型集中整改批次推进，保留原 HOST-R2-15、HOST-R2-16 的 OPEN 状态及全部 I01–I12 门禁；不把源码局部修复、离线夹具通过或截图采集折算为真实宿主验收。不得制作中间安装包。

#### BUG-002｜搜索结果没有正常进入可见图库（P0，结果交付链路）

现场现象：采集统计 189 张、图库显示 0 张，并提示 189 张被图库筛选条件排除。另有 Pinterest DE 页面卡片截图，但尚未证明该页是有效 Lens 结果路由。现有 download.json 记录显示 Pinterest DE 有 UPLOAD_FILE_INPUT_SET，随后 RETRY_ROLLED_BACK / SITE_REQUIRES_VERIFICATION，Pinterest DE count=0；首次 groupRef 与重试 groupRef 不同。全局任务总数、单引擎采集数、筛选排除数必须分字段展示与核对，不可互相代替。

集中检查顺序：
1. 以同一 taskId + createdAt 贯穿采集、持久化、图库加载、筛选、引擎状态及重试；核验写入后双读回执。
2. 对每条图片记录核验 engineId、engineName、resultId、sourcePage、URL、格式、尺寸、字节数、质量状态及排除原因；定位计数增加但实际图片数组为空/丢失的边界。
3. 对照图库初始化、刷新、筛选默认值及历史状态恢复，排除新任务错误继承旧筛选、活动引擎筛选或旧任务快照。
4. 核对左侧引擎目录、engineStatuses、图片记录 engineId 与 taskId 是否同源；未知/缺失引擎身份不得静默丢弃，应明确标注并保留可诊断记录。
5. 逐项审查质量/尺寸/格式/来源过滤；每张被排除图片必须有可审计原因和数量，不能出现“采集189、显示0”却无逐项解释。
6. 修复 Pinterest 的可见性探针：input[type=password] 不得仅凭存在就判定验证；结合 getComputedStyle、尺寸、可见性、遮挡/禁用状态、关联表单及真实 CAPTCHA/验证文案判断。隐藏密码控件不能阻断有效结果读取；真实验证仍必须保留安全阻断。真实 Pinterest DOM 证据未取得前，误判仅登记为已确认风险，不标记根因已证实。
7. 将群组/分组拆为三个身份：搜索网页 Chrome tab group、图库内部 taskId/engineId 归档、gallery 页面 tab。首次搜索页通过 taskId 进入 collector group；重试在原 groupId 仍存在且窗口一致时必须复用原组；只有原组确已关闭/失效时才允许创建仅含重试页的恢复组，并记录 groupRef 与原因。runLiveSearch 当前单独创建 galleryTab，完成后折叠 collector group 并激活 galleryTab，未把 galleryTab 加入该组；是否需要加入按冻结产品交互契约独立验收，不能将其与图库内部引擎分组混淆。

通过条件：有效结果写入当前 taskId；engineId 与目录/状态一致；刷新及重新打开图库可读回；筛选显示准确；每张排除项有原因；重试群组身份与恢复原因可追溯；其它引擎结果不丢失。必须有真实 Pinterest Lens 页面、脱敏 DOM/任务回执及 Windows Chrome 运行证据，离线测试不能代替。
#### BUG-003｜图片选择、网页提取与框选功能失效（P0，图片输入链路）

三条入口分别验收，不得以一个按钮的修复代替整条输入链：
- **16-A Windows 本地文件选择：** 预览区点击及「选择」按钮分别弹出 Windows 文件选择窗口；单/多图导入、取消不覆盖旧图、拖放和文件预处理保持。
- **16-B 网页提取后打开图库：** popup「提取图片」→ background 消息处理 → 当前网页图片提取 → extractedImages 持久化/读回 → gallery.html 创建及初始化。此链使用独立 extractedImages，不等于 Pinterest 搜索任务的 galleryTask。
- **16-C 框选截图：** 支持完成、Esc取消、pointercancel、失焦/切页恢复并生成可用图片输入。
- 回归保护：粘贴图片、普通截图、网页提取、提取后图库打开、原有多图导入与预览均不得回退。

当前源码事实（以当前 Git 为准）：popup.js 已有本地选择器同步绑定、showPicker/input.click 回退及消息异常提示；selection.js 已迁移 Pointer Events 并清理取消/失焦/页面隐藏状态。网页提取入口的消息回执此前存在，但缺后台阶段诊断、持久化读回与图库标签身份确认；本轮通过 33e3a472 源码提交补齐事务性读写与 tab 验证，具体证据以 HOST-R2-16 原行及新 HEAD CI 为准。

通过条件：16-A 两个入口真实弹窗及单/多图读入通过；16-B 真实点击后消息、权限、提取、存储双读、gallery tab 创建和图库渲染全链通过；16-C 框选、取消与恢复通过。Windows Chrome 实机证据必需。
#### 本批次统一执行与停止条件

第一轮：基于当前 PR HEAD/精确 Blob 对照历史修复与现行实现，复现最小失败样本，锁定 task/engine/group/document 与输入状态契约；共享接口先定义后并行修改。第二轮：交叉审查身份传递、异步竞态、持久化双读、筛选解释和 UI 状态；发现缺陷直接修复。第三轮：穷举、二分、故障注入、跨模块回归（生产函数、Node、离线 Chromium、真实站点 DOM）；失败两次且无新证据时更换定位方法。收束：完整 CI、三轮审查记录、真实 Windows Chrome 与 Pinterest 站点验收清单统一核验。实机条件阻断时继续完成所有可执行源码工作，但状态保持 BLOCKED/NOT_RUN；不得虚报通过、不得绕过准入、不得提前打包。


## 2026-12-10 动态整改执行记录（增量批次）

本节只记录本轮已取得的源码、任务记录和 CI 证据；未完成的真实主机验收继续保持 OPEN / NOT_RUN，不将代码修复或离线测试等同于主机通过。

### BUG-002：189 张结果与图库 0 张

- `download.json` 记录 189 张结果：Yandex TR 25、Google Lens 84、Bing Visual 80、Pinterest DE 0。
- 截图中的图库当前选中 Pinterest DE 单引擎筛选，因此 189 张其它引擎结果被当前视图过滤；没有证据表明 189 张原始结果已被删除。
- `gallery.js` 已增加逐张排除原因和汇总诊断；会显示当前引擎、该引擎结果数、任务原始数、可见数、排除数及恢复全部引擎的提示。
- 默认 All 视图继续允许尺寸未知的候选图；只有用户主动设置更高最小宽/高、像素或方向条件时，未知尺寸才按对应筛选条件排除。
- 原始 `state.images` 不被筛选器删除或改写。

### HOST-R2-15：Pinterest Lens 验证误判

- `background.js` 的 Lens 结果等待及重试前检查已从“DOM 中存在任意 password input 即阻断”改为检查可见验证控件、验证文案及登录/挑战路径。
- 隐藏 password input 不再单独触发 `SITE_REQUIRES_VERIFICATION`；可见验证控件、明确验证文案和登录/挑战路径仍保持阻断。
- 已新增隐藏/可见控件、验证文案、上传中、登录路径及重试前检查用例。
- 真实 Pinterest DE 页面 DOM 与实际上传结果尚未在用户主机验证，HOST-R2-15 继续 OPEN。

### BUG-003 / HOST-R2-16：框选与图片选择入口

- `selection.js` 已改为 Pointer Events，补齐指针捕获、反向/越界坐标、pointercancel、lostpointercapture、Esc、失焦、页面隐藏及卸载清理。
- `popup.js` 的框选启动增加后台失败回执与异常提示，不再在后台未成功时直接关闭弹窗。
- 新增自动测试覆盖框选消息、截图裁切、pendingCapture 持久化、弹窗交接和失败提示。
- Windows 文件选择器、真实网页截图权限及实际文件导入仍需用户主机验证，HOST-R2-16 继续 OPEN。

- **2026-12-10 网页提取事务增量（source commit 33e3a472）**：`runPageImageExtraction` 已接入页面采集入口；共享图库存储锁内执行原值快照、set、完整规范化读回比较及异常回滚读回；独立诊断最多20条且不含页面/图片内容；`tabs.create` 后要求tabId和扩展 `gallery.html` URL双重确认。新增13个专项成功/失败/边界场景：Run 484810专项输出通过，Run 484839完整CJS 372/372也通过。真实Windows/站点仍NOT_RUN，HOST-R2-16不关闭。

### 分组语义核对

- `download.json` 中 Yandex TR、Google Lens、Bing Visual 的 Chrome 标签页共享同一 `groupRef`；浏览器标签页并未脱组。
- 管理器中的“未分组”是另一套用户管理分组：`keywordBuiltinGroups` 没有对应引擎映射时，管理器按设计显示“未分组”。本轮不擅自覆盖用户分组偏好，也不将两种分组状态混为一谈。

### 自动回归与证据门禁

- Run `48451825723`：CJS 368/369；唯一失败为历史语义证据仍引用旧 `background.js` Blob。随后已按实际测试输出重新核对并更新 12 条受该文件影响的语义证据依赖与日志摘要。
- Run `48453268577`（实际测试 HEAD `b5bd44ad829b0073798f83d60215c4353f194c4a`）：历史回放 Job PASS；CJS 368/371。框选新测试与图库诊断新测试均 PASS。另有两项旧图库测试依赖旧源码片段位置，及一项图库语义依赖 Blob 过期；前两项已改为对新语义辅助函数做行为断言，并更新授权 Blob。
- 上述 Run 不是最新分支 HEAD 的回归证明；后续提交尚待新一轮 CI。不得据此标记本轮全量回归 PASS。
- 随后在集成守卫预检中发现 `tests/gallery-patch6-behavior.cjs` 自身授权记录的 `test_blob` 仍指向重构前 Blob `84979d25`；已同步修正为当前测试 Blob `1b86e92f`。这是测试授权元数据不一致，不是运行时代码回退；必须由最新 CI 复验。
- I01–I12 的既有状态、27 项历史回放原始记录及 HOST 接纳状态均未擅自改写；真实主机验收仍为 NOT_RUN。


### 2026-12-10 最新回归与历史语义补强

- Run `48454866674`（测试 HEAD `31679ee60a9a3d1b30b2458b418e50e4f6f354ba`）：集成源码/历史归档守卫 PASS；Python DOM 20/20 PASS；历史回放 Job PASS；CJS 370/371。唯一 CJS 失败为 `main-v4-admission-evidence.cjs` 的 I08 证据依赖 Blob 过期，首个明确失配为 `tests/gallery-patch6-behavior.cjs`；另已扫描确认 4 条 `gallery.js` 历史语义依赖也需要同步更新。不是运行时功能测试失败。
- 随后已补强 R3.8 与 R3.9 的既有测试：R3.8 增加 14 个引擎区域身份与 6 条当前上传入口路由断言；R3.9 增加错误码归类、隐私脱敏、最终失败聚合、Pinterest 超时和恢复边界断言。R3.8 的 Google UK/JP 入口按当前明确区域策略分别使用 `google.co.uk` / `google.co.jp`，不再沿用旧测试中的通用 `google.com.hk` 字面值。
- 以上新增断言位于最新提交 `8a302ccb747e09dad618c82bc8fc264628fcb613`，尚未被 Run 484548 覆盖；需由后续 CI 验证。语义审查状态暂不提前增加，待新测试结果和逐条依赖核对后再更新。
- 本轮没有修改 I01–I12 状态，也没有将 27 条历史原始记录的 `semantic_acceptance=NOT_INFERRED` 或 `host_acceptance=NOT_RUN` 改成通过。


### 2026-12-10 最新 HEAD 回归核验（Run 48486877373）

- 测试 HEAD：`ca36485ecf67445b2cd210f3dcd4373ef3bb22a4`；PR #102 仍为 Draft/Open，未合并。
- Step 5 源码与历史归档 pin、Step 10 完整 CJS 差异回归、Step 11 零缺失/零失败 CJS 门禁、Step 12 Yandex TR 97项合成回执校验均 PASS；Step 14–28 的 DOM、离线 Chromium、原生 Chromium 持久化/事务、下载验证、TEST 精确 merge checkout 构建及七页截图身份检查均 PASS。CJS 差异日志：BASELINE 192/227、CURRENT 372/372；new_failure_same_test=0、prior_failure_still_open=0、changed_test_failure=0、new_test_failure=0、missing_test=0。
- 历史回放 Job PASS，但原始结果仍为 `RAW_PASS=1`、`RAW_NONZERO=26`；回放流程成功不等于历史原始用例通过。
- 唯一失败为 Step 29 正式功能准入：I01–I12 全部仍为 STATUS_NOT_PASS。此处是现行门禁按账本状态拒绝准入，不是 CJS 回归失败；不得修改状态或绕过门禁。账本当前状态继续以 `V4-FUNCTION-INHERITANCE-GATE.json` 为准（7 PARTIAL、5 OPEN、0 CLOSED）。
- 本次生成的 TEST-only 构建及证据工件仅用于CI核验，不构成用户安装包交付、真实 Windows Chrome/真实站点验收、七界面视觉验收、独立审查或发布许可。HOST-R2-15/16 与 I01–I12 不关闭，PR 不合并。


## 2026-12-10｜Run 48505229009 完整CI回执、格式修复验证与共享依赖审查进度

- **PR/源码身份**：PR #102 仍为 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207`，HEAD `98e619cebedeaccabd530bdaa87c80dfb1c2ecb2`。Run [48505229009](https://github.com/hc1239154642-tech/-/actions/runs/48505229009) 实际测试 merge checkout `deaadff64efd0c3c0483dc82b87cfb2fc4aeb9b4`。
- **源码门禁**：Step 5 精确当前源码及历史归档 pin 校验 PASS；修复 `tests/ad-chromium-page-extraction.py` 后同步更新 `tools/main_integration_guard.py` 中 AUTHORIZED 与 CURRENT_TESTS 两处精确 Blob 引用，未放宽门禁。
- **完整回归**：Step 10 完整 CJS differential regression PASS；Step 11 零失败/零缺失门禁 PASS；Step 14 原始 17 项 Python DOM PASS；Step 19 八阶段 Chromium 集成 PASS；Step 20–22 四面板导航、录制/当前图库身份、离线 Chromium popup/worker/gallery 联动 PASS；Step 23 原生 Chromium 网页提取事务及图库身份 PASS；Step 24–26 书签搜索/采集历史持久化、历史事务/持久删除、IndexedDB 下载验证与 stale snapshot fence PASS；Step 27 精确 merge checkout TEST 构建检查 PASS；Step 28 七界面离线视觉证据身份检查 PASS；Step 29 报告/构建保留 PASS、未发布。Step 30 正式准入 FAIL，原因是 I01–I12 全部为 `STATUS_NOT_PASS`，不是前述自动化回归失败。
- **网页提取事务范围**：Step 23 本地真实 Chromium 扩展 service worker、源 tab DOM 提取、`chrome.storage` 写入/读回及精确 gallery tab 身份均通过；仅本地 fixture/离线网络边界，不代表真实 Pinterest/第三方站点、Windows 文件选择器或用户宿主验收。R2-16 保持 OPEN。
- **BMP/AVIF/TIFF**：当前测试源码 `gallery-pixels-v3.js` Blob `2e215fb2d0bf15854583399e80caa758aadf9ce8`、`gallery-quality.js` Blob `5b54d6c912d9b2cd7485d3338805436655d6b9f6`、`tests/v3-alpha7-9.cjs` Blob `bb9cf182ca495019d29c2d2b2cb1831ea74a2a7c`、`tests/main-v4-legacy-91379777.cjs` Blob `a8d10576ebb1e27edae4159297a71a69842d682d` 已纳入当前测试 checkout。专项覆盖 BMP DIB/像素偏移与截断、AVIF primary-item→ipma→ispe 关联及损坏/缺失关联、classic TIFF IFD 与 BigTIFF 拒绝；原图字节路径核验 MIME/长度/解码尺寸。CI 回归整体通过；本记录不把 fixture 解析通过提升为真实格式样本/宿主验收。
- **source_review_summary**：REVIEWED_CURRENT=10、STALE=30、NEEDS_REVIEW=1,278；51 条比较记录，40 条匹配、11 条未匹配，剩余 1,308 对。原始队列未删减；本轮 3 条共享核心源比较已进入 overlay。源级自审不推断行为等价或宿主 PASS。
- **共享依赖审查锚点**：`background.js` 当前 Blob `a2cee120d8cb3772c10f97a594e90b572101f227`；`gallery.js` `2ae531da568705b8b028c1ae60008f1376fcfe11`；`gallery-quality.js` `5b54d6c912d9b2cd7485d3338805436655d6b9f6`；`adapters/upload-runtime.js` `6dda19e58cbfdc0fc20d6953d10da7c83e5e4914`；`adapters/provider-readiness.js` `522c1d9b0a370c88900f6ae9ee8fe2e9276fc803`；`search-result-readiness.js` `b1f3ce6ee96bb911bd2ed0461660aa248814e62b`；`adapters/upload-rules.js` `302f240a1aa04bacacad00d98c06ae453308a65c`；`adapters/result-rules.js` `ed3bd7f99469fdc533f314b0314655d072164892`。继续以共享调用链、任务/图库身份、锁与事务、provider readiness、上传/结果路由为单位归并，不按历史分支重复开发。
- **准入与历史不变式**：I01–I12 仍为 7 PARTIAL / 5 OPEN / 0 PASS；27 项历史原始回放结果保持原样；历史分支/refs 不删除；真实宿主、独立审查、公开分发许可及清理门禁未通过前不合并、不发布、不交付 TEST 包。



## 2026-12-10｜BUG-005 Image Max URL 历史外部交接恢复（待 CI）

- **历史语义差异**：gallery.js Blob `cd80f559`（4 个来源 HEAD）与 gallery.html Blob `fc05a80e`（30 个来源 HEAD）保留“链接找大图”按钮及 Image Max URL 深链交接。迁移版曾只保留“本地大图候选”和复制链接；二者不等价。
- **当前修复候选**：工作分支 `work/v4-maxurl-restore-20261210-r2` 恢复独立“链接找大图”按钮，保留原有本地大图候选；交接前重新读取图库证据并校验任务/选择上下文，只接受 HTTP(S) 图片候选；剪贴板失败不阻断打开；无直链时回退来源页。
- **本地验证**：gallery action binding 38/38；download/card context 19/19、single 8/8、card actions 20/20、navigation 11/11；20 个相关 CJS 文件 19 PASS、1 BLOCKED（`ad-original-collector-runtime.cjs` 需要真实 Git 历史基线，当前提取语料无该 Git 历史），0 FAIL。上述不替代 PR CI 或宿主验收。
- **共享源比较**：新增 gallery.js cd80f559、gallery.html fc05a80e、gallery-quality.js a586d1d3、background.js 7716df24 四条记录，source_comparisons 总数 55；精确依赖 Blob 已核对，尚未经过 PR CI overlay，不计入 Run 485052 的 10 条 REVIEWED_CURRENT。
- **共享依赖解释**：gallery-quality.js 旧版质量/原图核验函数均有当前实现对应，当前增加字节证据、可信资源身份、尺寸测量和取消/过期上下文约束；background.js 旧 Yandex 固定重试、可信上传、弱特征合并及下载等待分别迁移到 readiness/recovery、selected-image-preparer/upload-runtime、resource identity/quality、download ledger。源级自审不推断真实行为或宿主通过。
- **门禁状态**：I03 保持 PARTIAL；R2-15 Pinterest、R2-16 Windows 文件选择器/真实站点验收保持 OPEN。该批次待 fast-forward 到 PR #102 后跑完整 CI；不发布、不交付、不清理历史 refs。



## 2026-12-10｜Run 48592169830 完整回执与 I04 / I09 / I11 集中续核

- **精确身份**：PR #102 仍 OPEN / Draft / 未合并；分支 `fix/v4-host-feedback-20261207`；PR HEAD `39cf4b9d5ab0a2edc9a47b5dbf7cb58b355d9b38`。Run `48592169830` 的实际 merge checkout 为 `ad82ae9f30c5ac5ce4913cf28f2b585f9c2738b6`，tree `39047514240fafb44cdae8a502bb3e27ec3d3cb9`。不得混淆 PR head 与 merge checkout。
- **Run 完整结果**：历史未决回放 Job SUCCESS；主 Job 的源码/历史 pin、分支头枚举、全量 source evidence 工件保留、历史 Alpha4 回放、IMU fixture、CJS 执行及零失败/零缺失门禁、Yandex TR 合成回执、原生 Chromium 上传字节身份、17 项 Python DOM、B05/B06、双设置页统一引擎管理、学习器工具栏/标记、八阶段学习/试运行/正式执行、四面板导航、录制暂停/当前图库身份、popup/worker/gallery、网页提取事务、书签/历史持久化、原生历史事务、下载验证、精确 merge checkout TEST 构建、七界面截图身份检查均按各步骤回执 PASS。最终 Step 31 `tools/main-v4-admission-evidence.cjs` FAIL：I01–I12 全部仍为 `STATUS_NOT_PASS`。该失败是功能继承/真实宿主准入未闭合，不应误报成 CJS 或离线交互回归失败。
- **TEST 构建身份**：201 runtime files，8,946,597 bytes，SHA-256 `09f5b432520e0405b08f8194e6c17f1be38dc6b479764cf7b4d9e5df7d063315`；ZIP CRC/逐项精确读回 PASS；来源 merge checkout `ad82ae9f30c5ac5ce4913cf28f2b585f9c2738b6`。仅 `TEST-ONLY`，`NOT_PUBLISHED`；host acceptance `NOT_RUN`、independent review `NOT_RUN`、public distribution license `BLOCKED`。证据工件 ID `16427777661`，artifact ZIP SHA-256 `48a798c565515f0022ddc06d9e0f4a3c6a999651dfa5dfd2c37452fdff9132bc`。
- **I04 现行继承**：Run Step 18 双设置页统一引擎管理、Step 21 四面板导航/候选到资源流程、Step 22 录制暂停与当前图库身份检查 PASS。保留原 144/104/40 等管理范围及既有候选隔离契约；此轮仅证明离线 Chromium 流程，不证明真实安装配置中的分组/备份/恢复、实际视觉表现或宿主操作。I04 仍 `OPEN`，不得提升。
- **I09 现行继承**：Run Step 19 学习器工具栏/标记回归、Step 20 八阶段学习/试运行/正式执行 Chromium 集成 PASS；Step 14 上传文件字节身份及同元数据异字节替换防护 PASS。正式执行自动化链已在离线 Chromium 通过，但真实站点人工交接、真实上传成功回执、断点恢复、真实结果采集及站点权限/执行证据仍未取得。I09 仍 `PARTIAL`，不得将学习记录、人工授权、上传交接和正式执行回执合并成单一通过条件。
- **I11 历史语义差异**：复用现有两份语义决策账本及既有 128 条 `source_comparisons`，不重复运行旧 source comparison。既有精确账本显示 raw-27 语义状态为 `SEMANTIC_VERIFIED_OFFLINE=18`、`PARTIAL_EQUIVALENCE=9`、`NOT_YET_ADJUDICATED=0`；9 条部分等价仍需逐条核实其残余限制/CI/旧配置条件，不能因本 Run 的 unresolved historical replay Job SUCCESS 自动核销。M148–M151 决策账本 23 行、M03–M08 决策账本 8 行的 function-inheritance/offline 证据与 raw-27 的精确 path+Blob crosswalk 继续分层保留；同路径不同 Blob 不继承。Run 485921 未提供可把 9 条部分等价升级为语义完成的逐项新证据，I11 仍 `PARTIAL`。
- **源比较复用约束**：既有 128 条 source comparison 的精确身份和历史 reviewed anchors 保持原样；本次 Run 不重跑、不复制、不把 CI 离线测试通过转换成 source semantic PASS。新增/失效比较仅在真实新增差异或 Blob/依赖锚点变化时按原 gate 追加。
- **正式状态与后续门禁**：Run 485921 的七界面只完成 offline fixture 截图身份检查，视觉验收仍 `NOT_RUN`；Windows Chrome、真实站点、安装/升级/回退、许可与独立审查均未运行/未完成。继续 I04/I09 真实证据链和 I11 九条部分等价逐项收束；所有可离线执行项先继续，不因最终实机验收放在最后而停止。PR 不合并、不发布、不删除历史 refs。


### Run 485921 历史回放工件逐项核对补充（修正 Job 状态与原始测试状态的口径）

- **工件身份**：unresolved historical replay artifact ID `16427641964`；ZIP SHA-256 `9257fa032657d8d80f673ff99f003f987090dc965b1df469149070ff7db82ead`；`report.json` SHA-256 `c0119dae70f95649f5b4c0f0f8816c17baa77bbce2ba4e90eedfcc94b405ace1`。报告绑定 merge checkout `ad82ae9f30c5ac5ce4913cf28f2b585f9c2738b6` / tree `39047514240fafb44cdae8a502bb3e27ec3d3cb9`，PR head `39cf4b9d5ab0a2edc9a47b5dbf7cb58b355d9b38`，原 gate ledger SHA-256 `9664b5dc27cfc0bc581f39f92ea012aeccb7b27150006d513a88fdad4db405eb`。
- **必须区分**：历史回放 Job 的 `SUCCESS` 表示 27 条原始测试均完成执行并生成报告，不代表 27 条全部通过。逐项结果为 `RAW_PASS=1`、`RAW_NONZERO=26`；原始报告未写入任何语义核销或宿主 PASS。
- **I09 五条原始差异**：5/5 `RAW_NONZERO`。原始日志分别出现 Chrome runtime listener fixture 缺失（`addListener` undefined）及旧函数静态顺序断言不匹配；M01 handoff 的 `UPLOAD_TARGET_CHANGED`；R3.7 evidence 的旧 recovery outcome / `recordBugTraceBatch` fixture 接口不匹配（同一版本 2/4 断言通过）；R3.8 runtime handoff 的 `UPLOAD_TARGET_CHANGED`。这些是精确旧测试对当前快照的失败事实；尚未逐项证明等同于产品缺陷或纯测试过时。需对照现行 upload-confirmation / upload-runtime / manual-handoff / background 调用链及 Run 485921 Step 14、19、20 的离线证据逐项映射，保留身份、授权、文件字节和不重放围栏，不得放宽 `UPLOAD_TARGET_CHANGED`。
- **I11 两条原始差异**：`tests/m144-workflow-single-trigger.cjs`（Blob `846cc0d3452f769a8efde6f8b22cbe4269fc02bb`）`RAW_PASS`，且 Run Step 4 当前单触发工作流检查 PASS；另一条 `tests/104-engine-keyword-result-probe-round4-contract.cjs`（Blob `c569d85de353ae19639ed1bb8d17f87e3acc177b`）`RAW_NONZERO`。精确失败根因是 replay snapshot 缺少其历史依赖 `tests/104-engine-keyword-result-probe-round4-targets.cjs`；该依赖仍在不可变归档中，Blob `3be45acf6634be13cc45013f205a1b5bdd48b699`，归档路径 `docs/legacy/branch-assets-b01/3be45acf6634be13cc45013f205a1b5bdd48b699/tests/104-engine-keyword-result-probe-round4-targets.cjs`。未恢复该旧夹具前，不能把 raw failure 当成生产代码失败。
- **I11 后续源码核对发现的第二层差异**：原契约在取得目标 JSON 后还要求 `tests/104-engine-keyword-result-probe.py` 支持 `JING_SOU_KEYWORD_PROBE_EXPECTED_IDS`，以便五站第四批与默认第三批分离运行；当前文件仍将 `EXPECTED` 固定为 `startpage/dogpile/qwant/oscobo/gibiru`，未实现该环境变量覆盖。该差异与缺失的历史目标生成器是两个独立问题；先前失败在启动子进程时即退出，尚未执行到这组 Python 源断言。M161 原始文档声明支持该变量，当前源码与文档不一致。当前 I11 五站探测只能证明旧目标契约未闭合，不能把静态 URL 模板或只读探测提升为真实站点适配通过。
- **分组计数**：I02 4、I05 5、I06 6、I08 2、I09 5、I10 3、I11 2，共 27；本轮原始回放中没有 I04 行。I04 的 Run Step 18/21 PASS 属于当前离线交互证据，不代替 I04 历史语义/真实用户配置核查。
- **语义状态继续分层**：raw-27 语义台账仍为 `SEMANTIC_VERIFIED_OFFLINE=18`、`PARTIAL_EQUIVALENCE=9`、`NOT_YET_ADJUDICATED=0`；本次 1/26 是该 27 项未决回放工件的原始执行结果，不能与 18/9 语义判定混算。I11 继续 PARTIAL，I09 继续 PARTIAL，I04 继续 OPEN；不更改 I01–I12 状态。
- **source comparison**：继续复用已核验 128 条精确 `source_comparisons`，本次没有重新比较或复制记录。下一步只针对 I09 五条原始差异与 I11 目标生成器/环境变量契约做语义证据闭合。


### I04 / I09 现行实现对照补充（Run 485921 merge checkout）

- **I04 四面板**：`tests/main-v4-group-registry-product-dom.py` Blob `8ed53c5127cad75ebc622ae48fb9aeec3ad0e109` 在 Step 18 对两处真实设置页统一引擎管理器做 Chromium DOM 检查；`tests/main-v4-four-panel-product-dom.py` Blob `dc6896025cb3475802aa5469ae166b0181d54c31` 与 `tests/v4-imu-discovery-dom.py` 在 Step 21 检查四面板/候选发现流程。两步骤 PASS 只代表 CI 内 Chromium fixture/DOM 证据，不是用户 Chrome profile 的配置迁移、分组备份恢复或最终视觉验收。
- **I04 学习器与录制**：Step 19 执行 `tests/g-action-chain-dom.py`、`tests/main-v4-learner-toolbar-dom.py`、`tests/main-v4-learner-stage-layout-dom.py`、`tests/main-v4-product-marker-integrity-dom.py`；Step 22 执行 `tests/main-v4-product-recording-pause-dom.py` 与 `tests/main-v4-product-hd-context-dom.py`。当前 CJS 另有 `tests/main-v4-product-recording-controls.cjs`（Blob `c1e35708347e25c8bd1a991bb2deba33a5547da5`）覆盖 start/pause/resume/stop/marker 操作。仍须保留旧用户配置与真实 UI/持久化验收门槛。
- **I09 上传文件身份**：Step 14 `tests/main-v4-upload-file-identity-chromium.py` Blob `96457245c81ebaa6026979c822267cdf78a0c8ad` 在真实 Chromium DOM 中覆盖上传 input 事件前/后异字节替换、同字节包装对象和大文件同字节路径；CJS `tests/main-v4-upload-file-identity.cjs` Blob `b2e8ae047042f1c2aa8f1174310e03de56b0b6d9` 有 4 个身份断言。该证据直接覆盖文件身份/字节围栏，不等于真实第三方站点接受文件。
- **I09 目标上下文与不重放**：`tests/main-v4-product-upload-ready.cjs` Blob `28d717e740479d515368254477fe97dd845ac8c9` 覆盖 ready/loading/timeout/wrong URL/pending navigation/cancel/unknown status，并明确导航或 URL 改变必须拒绝（`UPLOAD_TARGET_CHANGED`）。现行 `adapters/upload-runtime.js` Blob `7aa883f378159d6f2b9e8f7f86157abe07809891` 在写入前执行 scope 和 safe input 检查；不得为使旧测试通过而移除该防护。
- **I09 回执分层**：`tests/main-v4-shared-upload-receipt.cjs` Blob `a52910a8732e9423dc5b3150a297f1ba710a707a` 逐阶段区分 `HANDOFF_ATTEMPTED`、`FILE_SET`、`SITE_ACCEPTED`、`RESULT_ROUTE`、`RESULT_IMAGES`；上传文件写入不自动构成站点接收或搜索成功。Step 20 运行 preflight、trial、formal GET、formal POST+pagination、post-boundary、post-native-HTTPS 六组 Chromium 检查并 PASS。
- **I09 旧失败解释边界**：`49edd2d0` 的 fixture 未提供 `chrome.runtime.onMessage.addListener`，并按旧 background.js 字符串边界查找 trusted-upload expression；`238e79c4` 的直接上传 fixture 未建立当前生产代码要求的有效目标上下文，触发 `UPLOAD_TARGET_CHANGED`；`1d889855/30163a02` 的旧 Sogou/Pinterest 夹具分别出现旧 recovery outcome、缺失 `recordBugTraceBatch` 注入或 baseline 调用顺序差异；`e3d8b853` 的 runtime fixture同样未建立现行 entry/safe-file scope。当前代码与当前回归已证明若目标 URL/文档变化必须拒绝；但上述五条历史测试的完整语义等价尚未逐项重放成功，故只记录为旧夹具/接口边界候选解释，I09 维持 PARTIAL。
- **最终状态**：I04 `OPEN`、I09 `PARTIAL` 不变。CI offline Chromium、Node/VM 和 DOM 结果不代替 Windows Chrome、真实站点、安装/升级/回退及许可验收。


### I11 M161 第四批关键词探测：归档资产与现行 CI 的精确差异

- `V4-BRANCH-ONLY-ASSET-ARCHIVE-B01.json` 已将 M161 计划文档 Blob `63af4da6a279c6cef873565b62c8950f23ad9999`、round-four contract Blob `c569d85de353ae19639ed1bb8d17f87e3acc177b`、round-four target generator Blob `3be45acf6634be13cc45013f205a1b5bdd48b699` 全部标记为 `EXACT_BLOB_ARCHIVED_NOT_ACTIVE`，且 `functional=OPEN`。这不是现行主线已经运行的第四批功能。
- 现行 `.github/workflows/jingsou-m144-regression.yml` 只接线第三批 Startpage / Dogpile / Qwant / Oscobo / Gibiru：运行 `tests/104-engine-keyword-result-probe-contract.cjs`、第三批 targets 生成器及 Python 只读探测；没有 M161 round-four contract、round-four target generator 或五站 round-four 探测步骤。
- 现行 `tests/104-engine-keyword-result-probe.py` 的 `EXPECTED` 固定为第三批五个 ID；GitHub 源码检索确认 `JING_SOU_KEYWORD_PROBE_EXPECTED_IDS` 只存在于 M161 归档文档/归档 contract，不存在于现行活动源码。故即使从归档恢复 round-four target generator，现行 Python 探测器也无法按 M161 契约接受 Swisscows、Yahoo TW、Leptons、PaulGo、Naver 五个目标。
- 原 M161 文档声明的是公开 GET + 初始 DOM 只读探测，不是自动上传、图片解析、分页或真实站点适配。不得把五个静态模板通过、第三批探测通过或当前 104 引擎 catalog 存在，误当作 M161 第四批继承完成。
- **语义结论**：I11 这条历史差异确认为“第四批探测工作流未继承到现行活动 CI，且配置化目标 ID 能力缺失”；历史 raw failure 的直接触发仍是归档 helper 未进入 replay snapshot。保留 `PARTIAL`，需要后续明确决定是否把 M161 只读探测恢复为现行活动 CI；本轮不擅自恢复旧 workflow、不恢复历史脚本到活动测试根、不改变任何站点 acceptance 状态。


### I11 历史回放依赖恢复修正（后续 CI 复验）

- Run 485921 与后续 Run 486056 的历史回放工件均显示 round-four contract Blob `c569d85de353ae19639ed1bb8d17f87e3acc177b` 在启动子进程时因缺少配套 target generator 而 RAW_NONZERO；这不是有效的产品行为断言。已从不可变资产归档核实配套文件 Blob `3be45acf6634be13cc45013f205a1b5bdd48b699`。
- 修正 `tools/replay_open_historical.py`：仅对上述精确 test path + test Blob，按精确 archive path 读取 helper，先验证 Git blob SHA，再恢复到临时 replay case 的原始 `tests/...` 路径；记录 `restored_dependencies`。目的目录已存在、路径越界、符号链接或 Blob 不符均硬失败。其他历史测试不受影响；不把 helper 恢复到活动 tests 根，不改产品 runtime，不改旧断言、不重跑 128 条 source comparison。
- 恢复 helper 后，该 contract 将继续执行其余原始断言，包括当前 Python probe 对 `JING_SOU_KEYWORD_PROBE_EXPECTED_IDS` 的环境变量覆盖契约；现行探测器尚未实现该能力，预期可能暴露独立的源码差异。该差异必须由下一次原始回放日志验证，不能预先标为通过或失败。
- 本修正只消除已证实的回放夹具缺失，不改变 raw-27 的 18/9 语义计数，不改变 I11 `PARTIAL`，不激活 M161 第四批站点工作流，不改变 I01–I12 状态。


### 回放修正的门禁 pin 同步

- Run 486063 的历史回放已验证 exact helper 恢复逻辑进入临时 case，并在 report 中记录依赖路径与 Blob；I11 round-four 原始契约不再因 `MODULE_NOT_FOUND` 退出，而是继续执行并暴露下一层断言：现行 `104-engine-keyword-result-probe.py` 缺少 `JING_SOU_KEYWORD_PROBE_EXPECTED_IDS` 环境变量覆盖能力。原始测试仍为 `RAW_NONZERO`，语义状态不变。
- 同一 Run 的 Step 5 严格源码门禁因 `tools/replay_open_historical.py` 已更新但 `tools/main_integration_guard.py` 的 supplemental exact-blob pin 仍指向旧 SHA `53d9a464...` 而失败。这是 pin 同步缺失，不是产品源码测试失败。已将该 pin 更新为新 replay helper Blob `e8db054c...`，保留完整 exact-byte 比对和其余 126 项 pin，不放宽门禁。
- 后续 Run 必须重新验证 `main_integration_guard.py --self-test`、`main_integration_guard.py HEAD`、所有历史资产 Blob pins、全量 CJS/Chromium 和最终 admission；本次 Run 的 Step 5 不追溯改判。



### I11 配置化目标 ID 契约修复候选（待新源码 CI 验证）

- Run 486079 的原始回放报告已记录：round-four target helper 通过精确 Blob 校验恢复到隔离临时 case（path `tests/104-engine-keyword-result-probe-round4-targets.cjs`，Blob `3be45acf6634be13cc45013f205a1b5bdd48b699`）；原始 contract 仍 `RAW_NONZERO`，但失败点已从依赖缺失推进为现行 Python probe 不包含 `JING_SOU_KEYWORD_PROBE_EXPECTED_IDS`。
- 已在 PR #102 分支提交最小源码修复：commit `adca1d1c8b3603630e3a08703a8290f424bb7d70`；`tests/104-engine-keyword-result-probe.py` 新 Blob `3b8b479614ee24127b0e20b44f1b6bf49bf6eca8`。默认第三批五个 ID 保持不变；设置该环境变量时按逗号分隔的 ID 集合覆盖，并拒绝空值、重复项及非法 ID。未修改旧测试、预期断言、runtime、站点适配状态或 M161 活动 CI 接线。
- 当前已确认 PR #102 HEAD 为上述 commit，PR 仍 OPEN / Draft / 未合并。尚未取得绑定该新 HEAD 的 CI 回执；Run 486079 的主 Job 最终因 Step 31 admission FAIL，历史回放 Job SUCCESS，但其 I11 contract 仍为 `RAW_NONZERO`。不得把该 Run 追溯认定为新修复通过。
- **后续验证门槛**：需对新 HEAD 重新运行历史原始回放，确认 helper 仍以精确 Blob 恢复、round-four contract 原始断言通过；同时验证默认第三批 ID 不变、第四批五 ID 环境变量覆盖、空/重复/非法输入拒绝。再核对原始日志与报告的 SHA、恢复依赖清单及回放结果。通过这些测试仍只证明测试契约/探测器配置能力，不代表五站真实站点探测、适配器、分页或语义核销完成。
- I11 保持 `PARTIAL`；raw-27 的 `18/9` 语义计数、既有 128 条 source comparisons、I01–I12 状态均不变；不恢复 M161 活动 workflow，不合并、不发布、不交付。


### I11 配置化 probe 修复的门禁闭合

- PR HEAD `adca1d1c8b3603630e3a08703a8290f424bb7d70` 已恢复 M161 原始 probe 的配置化目标 ID：默认仍为第三批五个 ID；显式环境变量按逗号分隔解析，拒绝空值、重复项和非法 ID。该提交与原始 M161 Python Blob `817671e97ec0615ef196ccad20262ca50a9d02bb` 的核心目标覆盖一致，并增加更严格输入校验。
- 随后 Step 5 发现该文件属于基线源树中的既有文件，不能只修改源文件而不更新集成 guard 的授权差异清单。已按基线 Blob `43dc7fbd...` → 新 Blob `3b8b4796...` 建立精确 `AUTHORIZED` delta；更新活动 probe contract，增加默认五 ID、环境变量存在、非法输入拒绝、五目标数量约束和 targetIds 输出断言；并将两个新 Blob 纳入 supplemental exact pins。没有放宽原有源码差异门禁。
- 该修复仍只恢复只读探测器的目标集合配置，不启动 M161 工作流，不发送真实站点请求，不实现 parser，不修改任何引擎 `liveVerified` / host 状态。新 Run 必须证明 guard self-test、HEAD admission、全量 CJS、原始 M161 contract replay 和其他离线回归通过；I11 仍 PARTIAL，raw-27 18/9 和 128 条 source comparisons 保持原样。


### I11 probe contract断言校准（不改变探测输出协议）

- 对照精确现行 Python probe Blob `3b8b479614ee24127b0e20b44f1b6bf49bf6eca8` 后，校准活动 contract 的断言范围：现行实现固定每次五目标（`len(targets) != 5`），使用 `ids != EXPECTED` 验证集合一致；没有 `targetIds` 输出字段，也不使用 `len(EXPECTED)` 作为五目标约束。此前草拟的 `targetIds` / `len(targets) != len(EXPECTED)` 两条静态断言与现行报告 schema 不符，已移除，避免引入未经授权的输出协议变化。
- 现行 contract 现检查默认第三批五 ID、环境变量覆盖存在、非法输入错误、重复 ID 拒绝、实际 ID 集合一致、目标数量固定为五，以及只读/不升级适配边界。更新 exact authorization 与 pin 到 contract 新 Blob；Python 源码 Blob 不变。
- 此项只校准测试断言，不更改 M161 探测器代码、站点列表、workflow、parser 或接受状态。I11 仍 PARTIAL，待 Run 486103/后续新 HEAD 的原始回放与全量 CI 验证。


### Run 48613624202 完整离线回归与 raw-27 最新回执

- **身份**：PR #102 仍 OPEN / Draft / 未合并；PR HEAD `36bb9dd9753a526e7a64903ce5ae24fddfcfe515`；实际 merge checkout `5732aaffcda8548e42c45e40548a326bfff3ad25`。
- **主回归**：CJS `374/374`、失败 `0`（report SHA-256 `d84bd187737887a8e3dc992c8052fd348073179d58de64d436058a599d15da2c`）；Python DOM `20/20`（report SHA-256 `f8089f1fa129c7b67ae514d73e0b39f83b700d235efba0652d0a8573d81eeabb`）；Step 5、10、11、14–30 全部 PASS。I04/I09 相关离线链：Step 18 双设置页统一引擎管理、Step 19 学习器工具栏/标记、Step 20 八阶段学习/试运行/正式执行、Step 21 四面板导航/候选资源、Step 22 录制暂停/图库身份均 PASS；Step 14 上传文件身份、Step 17 B06、Step 23–27 原生 Chromium 流程、Step 28 精确 merge checkout TEST 构建、Step 29 七界面截图身份也 PASS。主工件 ZIP SHA-256 `d3970309a1270b282e07a57a7c5b40ba5d9de5e9b4d0a9c2e9d7d25a50d0ecb5`，artifact `16437383929`。七界面仍只是离线截图身份检查，不是人工视觉/Windows 实机验收。
- **最终门禁**：Step 31 `tools/main-v4-admission-evidence.cjs` 明确 BLOCKED：I01–I12 全部 `STATUS_NOT_PASS`。不得合并、发布或把离线通过误报成 host acceptance。
- **I11 原始回放最新结果**：Run `48613624202` / replay artifact `16437073487` / report SHA-256 `38935fb1c4c8da46f76481bddbd77765073603aa3e963b89dc0591fa88944fd4`：raw-27 `2 RAW_PASS / 25 RAW_NONZERO`。新增 RAW_PASS 为 M161 round-four contract（精确旧 test Blob `c569d85de353ae19639ed1bb8d17f87e3acc177b`，依赖 helper Blob `3be45acf6634be13cc45013f205a1b5bdd48b699` 已在临时 replay case 精确恢复）及 M144 single-trigger（Blob `846cc0d3452f769a8efde6f8b22cbe4269fc02bb`）。两项 `semantic_acceptance=NOT_INFERRED`、`host_acceptance=NOT_RUN`；M161 五站仍未真实探测，I11 仍 PARTIAL。
- **历史 I09 raw failures 与现行覆盖对应**：
  - `49edd2d...`：旧 fixture 缺少 `chrome.storage.onChanged.addListener`，四个二搜 session 场景在产品逻辑前即异常；旧静态代码边界也已迁移。现行覆盖由 `main-v4-product-keyword-context.cjs`、`main-v4-gallery-keyword-learner-joint.cjs`、`main-v4-pinterest-exact-input-priority.cjs`、`main-v4-product-upload-ready.cjs` 承担。
  - `238e79c...`：前 3 个回执分离断言 PASS；后续普通上传 fixture 缺少现行 `entryUrl/origin/current tab` 上下文，导致安全拒绝 `UPLOAD_TARGET_CHANGED`；旧 trusted-upload 函数边界已迁移至 adapter。现行覆盖：`main-v4-product-upload-ready.cjs`、`main-v4-shared-upload-receipt.cjs`、`main-v4-upload-file-identity.cjs`。
  - `1d88985...` 与 `30163a0...`：旧 Sogou fixture 未注入 `ResourceCollector.executeBound`、frame/document receipt 等当前依赖；Pinterest baseline fixture 未提供 `recordBugTraceBatch`、`chrome.scripting` 等依赖。现行 `main-v4-upload-evidence.cjs` 覆盖 12 个 Sogou 交互场景及 Pinterest baseline/error/context 6 类场景；已明确空 Lens entry 跳过 baseline read 的新语义。
  - `e3d8b85...`：旧 runtime fixture 不含当前 entry URL/origin 身份，触发 `UPLOAD_TARGET_CHANGED` fail-closed。现行 `main-v4-visual-upload-recovery.cjs`、`main-v4-upload-file-identity.cjs` 覆盖精确上下文、文件字节、重复/歧义/失败/恢复边界。
  - 上述对应均为离线测试映射，不把历史 raw nonzero 自动核销为语义等价；I09 仍 PARTIAL，真实站点人工交接、站点接收、正式执行与恢复回执仍未取得。
- **账本计数**：同步 `rawCurrent` 为 `27 total / 2 pass / 25 nonzero`，并写入两条 latest replay 的 test/log SHA 与恢复依赖；raw-27 语义状态仍 `18 SEMANTIC_VERIFIED_OFFLINE / 9 PARTIAL_EQUIVALENCE / 0 NOT_YET_ADJUDICATED`；既有 128 条 `source_comparisons` 未重跑、未复制、未改变。
- **未完成实机验收**：Windows Chrome 实际安装/升级/回退、真实站点（含 M161 五站）、正式许可/分发审查、七界面人工视觉验收仍未运行。当前 TEST 工件不发布；I04 OPEN、I09 PARTIAL、I11 PARTIAL，I01–I12 不提升。


### raw-27 最新计数与不可变历史快照分层

- Run 486136 的最新 raw-27 结果为 `2 PASS / 25 NONZERO`；旧嵌套对象 `current_27_historical_baseline_replay.latest_current_tree_replay` 仍是 Run 484839 的不可变历史快照（`1/26`），不应被覆盖成最新结果。
- 现已在 `raw27SemanticLedger.latestReplay` 单独保存 Run 486136 最新回执，并在 `tests/main-v4-admission-evidence.cjs` 中明确区分两者：历史快照仍验证 `1/26`；最新 `rawCurrent` 与 `latestReplay` 的 `2/25` 必须相等。更新该 gate test 的 exact Blob pin，避免将新结果写进旧快照造成证据混淆。
- 128 条 source comparisons 与 raw-27 语义计数 `18/9/0` 不变；I11 仍 PARTIAL。下一 Run 需重新通过 Step 5、CJS Step 10–11 和最终 admission（预期仍因 I01–I12 实机证据未齐而 BLOCKED）。


### Run 48617141716（Run 708）完整回执与历史语义证据续记

- **身份**：PR #102 仍 OPEN / Draft / 未合并；PR HEAD `b33d1266d9f63127ada9eec2f5c9cfa3bc395c4f`；实际 merge checkout `f9cdddf376ce6c54892dfce0c526bcaaecbc0cc9`。本条只记录已完成 CI，不改变功能验收状态。
- **全量回归**：Step 5–30 PASS；CJS `374/374`、失败 `0`、缺失测试 `0`。差异分类：基线 `192/227`，当前 `374/374`，retained pass `159`，recovered same test `2`，changed test pass `66`，new test pass `147`，new failure `0`，missing test `0`。原生 Chromium 上传身份、34 项 loopback HTTPS 检查、四面板/图库/学习器离线交互、历史事务与 IndexedDB 检查均按 Job 原始日志通过；这些测试明确不代表真实站点或 Windows 宿主验收。
- **Python/界面**：原始 Python DOM 检查与离线交互组通过；七个离线界面页在两种视口完成截图身份核验，日志明确 `visualAcceptance=NOT_RUN`，不作为人工视觉验收。
- **TEST 构建**：Step 28 从精确 merge checkout 构建 `JingSou-consolidated-local-test.zip`，201 个 runtime 文件，8,946,594 bytes，SHA-256 `bf1223d86114eb34925afdd24e73815e98fe9c14e848044efdb2f474ea3d9278`；ZIP CRC 与精确读回 PASS；`publish=NOT_PUBLISHED`。构建源 commit 为 merge checkout `f9cdddf...`，不是 PR HEAD 本身。
- **Step 31 最终准入**：明确 BLOCKED：I01–I12 全部 `STATUS_NOT_PASS`。这是现有 OPEN/PARTIAL 状态和缺少正式 review evidence 的正确门禁结果，不是自动化回归失败；不得修改状态或放宽门禁以追求全绿。
- **I11 raw-27 回放**：Run 708 历史回放 Job SUCCESS；27 条逐条结果为 `2 RAW_PASS / 25 RAW_NONZERO`。两条 PASS 仍为 M161 round-four contract（依赖 helper 在临时 replay case 精确恢复）与 M144 single-trigger；25 条 NONZERO 保留原始结果，不因离线覆盖或旧 fixture 差异而自动核销。回放 artifact ID `16438737143`，ZIP SHA-256 `2b1db429139110da0ec1123cb1126c86d4abda08ee9d0010c424a5ab043fa752`。CI 日志未输出内部 replay report 文件的独立 SHA-256，因此台账仅登记 artifact ZIP digest，不伪装成 report digest。
- **工件留存**：历史 source evidence artifact `16438963249`（ZIP digest `ad0d9500df907ebd9d3c5bcf787d0b6860d2cb22c6fdedfa102f782eb6899bc0`）；主 admission evidence artifact `16438173307`（ZIP digest `d115b871de437a999707363f1b5fd5951b7c7f6b0aac1b2fd2404ae02f6356f3`）。均保留于 Run 708，不替代原始文件哈希。
- **历史比较与状态不变**：复用既有 `128` 条 source comparison，不重跑、不复制；`source_review_summary` 仍为 `38 REVIEWED_CURRENT / 79 STALE / 1206 NEEDS_REVIEW`，128 对中 `114 matched / 14 unmatched`；raw-27 语义计数仍 `18 SEMANTIC_VERIFIED_OFFLINE / 9 PARTIAL_EQUIVALENCE / 0 NOT_YET_ADJUDICATED`。I01–I12 状态保持原样：I01 PARTIAL、I02 PARTIAL、I03 PARTIAL、I04 OPEN、I05 PARTIAL、I06 OPEN、I07 OPEN、I08 PARTIAL、I09 PARTIAL、I10 OPEN、I11 PARTIAL、I12 OPEN。
- **后续约束**：不得将 Run 708 的 2/25 raw 结果解释为 I11 完成；不得合并 PR、发布正式插件或宣布 Windows/真实站点/许可验收完成。Step 31 应继续阻断，直至每项对应证据与审查闭合。


### Run 48683658338（Run 709）完整回归、构建与历史回放续记

- **PR/源码身份**：PR #102 仍 OPEN / Draft / 未合并；PR HEAD `85fd9797ec66e07ebfd50bb27adfba05e2983b22`；实际测试 merge checkout `28ec50c88fc1f0a82c90cb5b586d77b1b1372243`，tree `4c659905d919df1b1f8c2408541a78583979ea71`。候选源码身份不可与 PR HEAD 混写。
- **主回归**：Step 5–30 全部 PASS；Step 31 按正式准入规则 BLOCKED。CJS `374/374`，失败 `0`、缺失 `0`；基线 `192/227`；retained pass `159`、recovered same test `2`、changed test pass `66`、new test pass `147`、new failure `0`、prior failure still open `0`。Python DOM `20/20`。
- **Chromium/离线交互**：原生上传文件身份和同元数据变更防护、B05 Yandex 精确选择器、B06 资源中心/图库交接/简易高级工作区、两设置页统一引擎管理器、学习器记录器/标记工具栏、八阶段学习/试运行/正式执行、四面板导航、记录暂停/图库身份、Popup/Worker/图库、网页提取事务/图库身份、书签集合历史、历史删除持久化、IndexedDB 下载验证与陈旧快照防护均通过。以上是离线 Chromium/DOM 测试，不代表真实网站或 Windows 宿主认证。
- **Yandex TR 97 条**：Step 12 的 15 项 synthetic validator fixtures 全部 PASS；日志明确没有重放原始 97 卡片语料，也没有 Windows Chrome 验收，不得表述为原始 97 条实测通过。
- **TEST 构建**：从精确 merge checkout 构建 `JingSou-consolidated-local-test.zip`；201 个文件，压缩包 `8,946,595` bytes，SHA-256 `14e2001c50a435564debcc5d4f4a70fd36201341a93ff1e0d7e9f6e173fd06fc`；下载后独立读回 ZIP CRC 检查无损。包内 BUILD-IDENTITY 标注 `TEST-ONLY`、`host_acceptance=NOT_RUN`、`independent_review=NOT_RUN`、`license_review=BLOCKED for public distribution`。未发布安装包。
- **七界面截图**：UI-01–UI-07 均有 desktop/narrow 两视口截图和 JSON 身份记录；测试 merge SHA、PR source HEAD、Manifest `4.0.0.28` 一致。所有记录明确 `visualAcceptance=NOT_RUN`，因此只核验截图产物和身份，不等于人工视觉验收。
- **主证据归档**：artifact ID `16472333844`，ZIP SHA-256 `a2e72e066c4296f5a42903f30b68fa5d8285b7b5dc0882f50f6505f04facdb77`；包含 CJS/DOM JSON、分支审计 JSON、原生历史日志、14 张界面截图和 TEST ZIP。TEST ZIP 的独立 SHA-256 已单独登记。
- **I11 raw-27**：历史回放 Job SUCCESS；原始 27 条为 `2 RAW_PASS / 25 RAW_NONZERO`。M161 round-four contract 的 helper 依赖 `tests/104-engine-keyword-result-probe-round4-targets.cjs` 已按精确 Blob 在隔离 case 中恢复；M144 single-trigger PASS。其余25条保留原始 NONZERO，不自动归为生产缺陷、依赖缺失或语义核销。Replay artifact ID `16471739023`；ZIP SHA-256 `30972fb732e970240192925acbf27fbcdedbcdc302e122bafcf5cf83d9d0fb30`；从下载 ZIP 解出的 `report.json` SHA-256 `cc70c56331c7b2eafa7c373fc70ebbc5e79bf79e46830ca4b04d352ef956fe3c`。历史 source evidence artifact ID `16471514483`，ZIP SHA-256 `d42d2e8db02e9485cdf79186710f27171e4f3cc433fb37b976e6db702f10b128`。Replay report 内 `ledger_sha256` 与归档中 gate JSON 原始字节 SHA-256 精确一致：`b1edad4598a44f2c68f5122c1e20ee12a0f5335b61660f0f86aade8571d74865`。
- **Step 31 准入**：明确 `I01–I12:STATUS_NOT_PASS` 全部阻断；报告中的 `functional_acceptance=NOT_RUN`。此为缺少正式功能/宿主/独立审查证据的正确门禁结果，不是 Step 5–30 自动回归失败。
- **历史比较与状态不变**：复用既有 `128` 条 source comparison，不重跑、不复制；`114 matched / 14 unmatched`；source review `38 REVIEWED_CURRENT / 79 STALE / 1206 NEEDS_REVIEW`；raw-27 语义分类 `18 SEMANTIC_VERIFIED_OFFLINE / 9 PARTIAL_EQUIVALENCE / 0 NOT_YET_ADJUDICATED`，剩余 `9` 项保持开放或 CI pending。I01–I12 状态不变：I01 PARTIAL、I02 PARTIAL、I03 PARTIAL、I04 OPEN、I05 PARTIAL、I06 OPEN、I07 OPEN、I08 PARTIAL、I09 PARTIAL、I10 OPEN、I11 PARTIAL、I12 OPEN。
- **边界**：不得将 raw-27 的 `2/25` 解释为 I11 完成；不得将 synthetic Yandex validator、离线 Chromium、七界面截图身份核验替代真实站点/Windows/人工视觉/许可验收；不得合并 PR、发布正式插件或解除 Step 31 门禁。


## 2026-12-11｜Run 752：集中产品化 TEST 包构建与测试交付

- **Run 身份**：Run 752 / GitHub Run ID `48756147376`；PR #102 被测 HEAD `e7e52bafdf8a1e85db3496200a2a5661ac37aaed`；Run workflow head SHA（触发时文档提交）`b84916eacf3c672c6a657c848e5a99a8483a829f`；实际 merge checkout `e7e52bafdf8a1e85db3496200a2a5661ac37aaed`。分支 `fix/v4-host-feedback-20261207`。PR 仍 Open / Draft / 未合并。
- **CI**：主 Job `149883986943` Step 1–30 全部成功；Step 31 正式准入失败，原因为 I01–I12 均未达到正式验收状态。历史回放 Job `149883987362` SUCCESS。Run 752 不是正式发布准入。
- **CJS differential**：374/374 PASS，失败 0；基线 227 项 / 192 PASS。分类：157 retained pass、2 recovered same test、68 changed test pass、147 new test pass、0 new failure、0 changed test failure、0 prior failure still open、0 missing test。报告位于主证据 ZIP 的 `jingsou-original-regression.json`。
- **离线交互证据**：Step 17 Resource Hub DOM 95 PASS；Step 18 两个设置页统一引擎管理入口通过；Step 19 学习器录制/标记工具栏 DOM 回归通过；Step 20 八阶段学习/试运行/正式执行 15/15 PASS；Step 21 四面板候选到资源流 43/43 PASS；Step 22 录制暂停与图库身份通过；Step 23–27 离线 Chromium popup/worker、网页提取与图库身份、书签/历史持久化、IndexedDB 下载和过期快照围栏通过。自动化均不能替代真实站点/Windows Chrome/人工视觉验收。
- **产品包已提取交付测试**：从 Run 752 主证据 artifact `16507057055`（证据 ZIP SHA-256 `042c1bd95deb4512a16661f118f3d5a72938b1c8bbb05eb6addf88c003ba9f89`）提取内层 `JingSou-consolidated-local-test.zip`。文件名 `JingSou-V4.0.0.28-Run752-TEST-ONLY.zip`；源提交 `e7e52bafdf8a1e85db3496200a2a5661ac37aaed`；source tree `115d76a4839ad09a405d1d2b6876e12f3472bba9`；版本 `4.0.0.28`；202 runtime files；8,951,869 bytes；SHA-256 `928a80d1f22029e8fb8fd69b73a114bc05f2539463be0a9748adb84b4f3fa2d2`。内层 ZIP 202 entries，CRC 检查及完整读回 PASS。BUILD-IDENTITY 明确 `remote_sync=NOT_RUN`、`host_acceptance=NOT_RUN`、`independent_review=NOT_RUN`、`license_review=BLOCKED for public distribution`。仅 TEST-ONLY 私有测试候选，不是正式发布包。
- **Run 752 证据身份**：主证据 artifact ID `16507057055`；历史回放 artifact ID `16507636158`，ZIP SHA-256 `def46cade93785b63bbf32c2e593c3c6fa4d22bfe144c791b4a5606eb7f01008`；历史回放 27 条 RAW 原始记录继续保持不变，回放 Job SUCCESS。历史 artifact 未用来改写 RAW 分类。
- **源码/分支审查**：154 recorded refs / 161 current refs / 152 unique heads；source comparisons 131（82 matched / 49 unmatched）；remaining source review 1325；source corpus 3119 unique text-source variants、2803 exported blobs、0 omitted blobs、62,740,187 bytes。原 128 对及之前已核验结果继续复用，不重复运行。
- **功能状态保持**：I01–I12 状态仍为 7 PARTIAL / 5 OPEN / 0 PASS；I04 OPEN、I09 PARTIAL；UX-LEARN-01 OPEN；R2-15/R2-16 OPEN。不得因 Run 752 的离线交互 PASS 提升正式验收状态。Windows 宿主验收仍单独记账 NOT_RUN。
- **交付边界**：本轮向用户提供上述 TEST-ONLY ZIP 供安装测试；不得发布到公开渠道，不得称为正式版，不得把自动化回归成功表述为实机验收通过。安装前建议保留现有配置/数据备份，并在 Chrome 扩展管理页使用“加载已解压的扩展程序”测试解压目录；ZIP 本身不是可直接点击安装的商店包。



## UX-LEARN-01 / YANDEX-KZ-HOME-CAMERA-01 — 2026-12-11

- 用户补充截图：Yandex KZ 首页 https://yandex.kz/?source=tabbar 搜索框右侧相机入口未被 JingSou 正确识别，图片无法进入粘贴/上传搜图流程。
- 新增独立缺陷，不覆盖既有 Yandex KZ 图片搜索页入口证据，也不将离线 DOM 测试当作真实网站验收。
- 修复方向：唯一语义相机按钮可识别并单次点击；随后重新读取唯一、精确、可用的图片 file input；只有文件 change/readback 成功才记录 FILE_SET。重复相机、缺少输入、原生文件选择器标签不得误触。
- 专项测试证据分级（已纠正）：点击后动态创建 input 并由脚本/运行时注入文件，仅是合成 DOM 路径；Playwright `expect_file_chooser()` + `set_files()` 仅是 Chromium 浏览器自动化 FileChooser 事件与文件/change 回读。两者都没有启动或操作 Windows OS 原生文件选择窗口，不能证明原生交接或真实上传闭环；撤销此前将其作为原生上传通过证据的效力，只保留 `SIMULATION_ONLY` / `BROWSER_AUTOMATION_ONLY`。
- 源码 Blob：6619e218449f3962ee4db88605fb08c6041dcbbe
- 测试 Blob：fbecd922c68470b659df2bcbca65e148256540e3
- 状态：OPEN（等待完整 CI、线上页面验证及宿主验收）；不改变 I01–I12 状态、27 条 RAW 历史记录和 PR 准入门禁。


- **Run 772 离线回归补证**：B05 在精确 merge checkout `51eb7d0d1bb3b5f961d7ade1b5adfa3bdfc2de5c` 通过；KZ 附加 8 个场景 PASS，覆盖首页相机识别、重复相机拒绝、面板优先级、动态 input 模拟、Playwright FileChooser fixture 和文件 change/readback。测试 Blob：`tests/yandex-kz-visual-entry.cjs` `74a132b7e7aa9befddcda2596967cada6c0c7291`；`tests/main-v4-yandex-entry-ambiguity-dom.py` `91e8c4dc14cad1f81173e23a953feca9bc9365c3`。这些仅证明离线/浏览器自动化回归，不证明真实 Yandex 页面或 Windows OS 对话框。当前 `adapters/upload-confirmation.js` 明确 `FILE_SET` 仅代表文件已写入控件，`siteAccepted` 仍为 false；不得将 `uploaded=true` 或 `FILE_SET` 解释为服务端接受。
- **双入口拆分（源码整改，待 CI）**：现有 `yandex-kz` 固定为首页 `assist` 手动入口，`JingSouVisualEntry.open()` 不再程序化点击首页相机（`KZ_NATIVE_PICKER_MANUAL_ONLY`）；新增 `yandex-kz-reverse-images`，入口 `/images/`，复用历史 `input.CbirCore-FileInput[type=file]` 与 `input#image-search.image-search__picker`，并拥有独立上传规则和 Yandex 结果解析。`yandex-kz-images` 关键词入口原样保留。首页与 Images 页面使用不同 engineId、路径围栏和验收证据。
- **源码路径静态风险边界**：当前 KZ runtime 在首页相机 `button.click()` 后等待控件；如果真实 Windows 原生选择器由该点击弹出，真实用户选择后的已填充 input 会被 `kzSurface()` 分类为 `busy`，runtime 当前 fail-closed 返回 `UPLOAD_IN_PROGRESS`。这只是源码路径推导，尚未在真实 Windows 站点复现；不能据此认定产品根因已证实，也不能绕过 busy 围栏。下一步必须在真实宿主确认首页点击后的实际 DOM/事件顺序，并单独验证 `/images/` 入口是否可走现有精确 file-input 路径。
- **当前验收拆分**：W1 真实网页层（首页与 `/images/` 分别验证）= NOT_RUN；W2 Windows OS 原生文件选择器层（窗口出现、真实用户选择、trusted change、字节身份读回）= NOT_RUN；Yandex 服务端接受/结果路由 = NOT_RUN。缺陷继续 OPEN。

## 2026-12-11｜Run 767 原始回执与 Yandex KZ 上传证据纠偏

- **被测身份**：PR #102，分支 `fix/v4-host-feedback-20261207`，被测 HEAD `df339bf5b549f714eca9ccf684c6e69e1d39fc77`；Run 767 / `48760482227`。PR 仍 Draft / 未合并。
- **Run 767 原始结果**：历史回放 Job SUCCESS；主 Job Step 5 Guard FAIL、Step 11 CJS differential FAIL、Step 16 B05 Yandex DOM FAIL；Step 28 TEST 构建 SKIPPED，Step 31 准入 FAIL。不得记为完整回归通过。
- **Step 5 根因**：`tools/main_integration_guard.py` 中 `tests/r15-s63-site-rule-continuation.cjs` 的补充测试映射仍固定旧 Yandex DOM 测试 Blob `9249c2b6...`，候选实际为 `fbecd922...`；属于精确授权映射未同步，不是运行时代码缺失。
- **Step 11 根因**：`manual-learning-handoff-ui.cjs` 的两条断言仍要求 `JingSouLearnerState.readRegistrations` 出现在 `learner.js`；现行实现由 `learner.js` 调用 `JingSouLearnerState.loadRegistrations`，底层 `readRegistrations` 属于 `learner-state.js`。测试断言跨错模块边界，现已按真实模块职责修正。
- **Step 16 根因**：离线 KZ fixture 中上传面板与首页相机按钮同时存在时，`kzSurface()` 先返回 `button-ready`，未优先识别 `panel-open`；同时首页 fixture 未拦截真实网络导航。现已调整面板状态优先级，并将首页导航改为拦截式离线 fixture。原生 OS 文件窗口仍不在 CI 能力范围内。
- **Yandex KZ 分层验收**：W1 网页真实站点 DOM/相机点击/上传响应与结果回执 = NOT_RUN；W2 Windows 原生文件选择器出现、用户选取本地文件、网页接收回读 = NOT_RUN；Yandex 服务端接受及真实反向搜图结果 = NOT_RUN。可访问 `/images/` 只证明入口页面可达，不证明以上任一层。
- **本轮代码/测试纠正**：面板优先级、离线 fixture 网络隔离、浏览器 FileChooser 与 Windows OS 原生窗口证据标签、学习器注册读取器测试边界、Guard 精确 Blob 映射已同步；新 CI 结果待本次文档提交触发后读取。
- **正式状态不变**：`YANDEX-KZ-HOME-CAMERA-01` 保持 OPEN；I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；I04 OPEN、I09 PARTIAL；27 条 RAW 历史回放记录不改写；R2-15/R2-16 OPEN；Windows host acceptance NOT_RUN；不合并、不发布正式包。


## 2026-12-11｜Yandex KZ 证据分层纠偏后的源码检查点

- **当前分支 HEAD**：`e5d55c4bf103f1c3aeef46906c5b50a622a306f7`，PR #102 仍 Draft / 未合并。此前 Run 767 仍只对应 `df339bf5b549f714eca9ccf684c6e69e1d39fc77`，不能套用到本检查点。
- **已写入的修正**：`adapters/visual-entry.js` Blob `47164f66e68ab531c2b9bc5252a246c92c4f7663`（上传面板优先于仍挂载的相机按钮）；`tests/main-v4-yandex-entry-ambiguity-dom.py` Blob `91e8c4dc14cad1f81173e23a953feca9bc9365c3`（离线路由拦截、面板状态预期、Playwright FileChooser 与动态 input 明确标为非 Windows 宿主证据）；`tests/manual-learning-handoff-ui.cjs` Blob `7d47d808eb45e6860859afc79af01598255d5ba5`（断言与实际 `loadRegistrations` / `learner-state.js` 模块职责一致）；Guard Blob `8b4d0773598e6f03066d63491348121ee6c3aebf`（同步两个授权映射的精确测试 Blob 与生产 Blob）。
- **验证状态**：新 HEAD 当前尚无对应 GitHub Actions run 或 status check，以上修正的 CI 状态为 NOT_RUN；Run 767 的失败记录保留，不以源码提交或静态回读替代新 CI。容器网络无法访问 GitHub，未伪称本地克隆或本地运行成功。
- **Yandex KZ 门禁**：`YANDEX-KZ-HOME-CAMERA-01` 仍 OPEN；W1 真实网页 DOM/相机交互/上传响应 NOT_RUN；W2 Windows OS 原生文件选择器交接 NOT_RUN；服务端接受与真实结果页 NOT_RUN。动态 input 和 Playwright FileChooser 两项只作为模拟/浏览器自动化覆盖，不具备 Windows 原生交接证明效力。
- **其他正式状态**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；I04 OPEN、I09 PARTIAL；27 条 RAW 记录原样保留；R2-15/R2-16 OPEN；host acceptance NOT_RUN；不合并、不发布、不生成正式包。


- **Guard 二次闭合**：复核发现学习器测试 Blob 还被 `resource/learner.js`、`resource/learner-guide.js`、`resource/learner.html` 的授权映射及 supplemental pins 共引用 6 次；已全部同步至新测试 Blob `7d47d808eb45e6860859afc79af01598255d5ba5`，不保留旧 `47cd0c14...`。当前代码/测试/Guard 检查点为 `f49e48a75098b0b9c339b8f52c8c75eff365c819`。
- **最终验证状态**：该检查点仍没有对应 Actions run 或 status check，CI = NOT_RUN；Run 767 不能替代新 HEAD 验证。W1/W2 Windows 与真实站点验收继续 OPEN / NOT_RUN。


## 2026-12-11｜Run 772 精确回执、Yandex KZ 离线回归与准入阻断

- **PR / 源码身份**：PR #102，分支 `fix/v4-host-feedback-20261207`，PR HEAD `81b4c9150e6689f6ee175ce938ee723763d27e8c`；本次实际测试 merge checkout `51eb7d0d1bb3b5f961d7ade1b5adfa3bdfc2de5c`，Tree `9d9353e42c4249f962d38e6c4d4c0bc76ebc73c3`。Run 772 / `48763523231`；主 Job `149910232283`，历史回放 Job `149910231743`。PR 仍 Open / Draft / 未合并。
- **主 Job 原始结果**：Step 1–30 全部 SUCCESS；Step 31 最终准入 BLOCKED，唯一原因是 I01–I12 全部 `STATUS_NOT_PASS`。这是正式功能/宿主/独立审查证据尚未满足的正确门禁，不是前 30 步自动化回归失败；不得通过改状态字段或放宽准入脚本消除。
- **CJS differential**：375/375 PASS，失败 0、缺失 0；基线 227 项 / 192 PASS。分类：157 retained pass、2 recovered same test、68 changed test pass、148 new test pass、0 new failure、0 changed test failure、0 prior failure still open、0 missing test。原始报告 SHA-256 `97531f1a6d7f353467ab227ee2ba1ce0b93b4033e5f84b57da010b9e9be15bdb`。
- **Python DOM / Yandex**：Python DOM 20/20 PASS。B05 Yandex 离线测试通过；KZ 附加 8/8 PASS，明确包括动态 input `SIMULATION ONLY`、Playwright FileChooser `NOT Windows OS native picker`。Lenso 附加 18 项亦为拦截式离线 fixture。无真实 Yandex 网络上传或 OS 文件窗口证据。
- **历史回放**：Job `149910231743` SUCCESS；27 条仍为 `2 RAW_PASS / 25 RAW_NONZERO`，原始报告 SHA-256 `751eb1bcd906f11b285cab9ab1e13afdb3636058a72a557d4aa12cbfe679ffc7`，ZIP SHA-256 `ee53a5d4051e87cce5aa5fc930f322bd09328def6475a4cb34cf3b00c8c51a33`，报告 ledger SHA-256 `da2cf0ed4868977ce601ead95d0c76ea94568edb45a12e24ea7fd1ab1281901a`。与此前相同，不改写、不语义核销。
- **源级审查快照**：154 recorded refs / 161 current refs / 152 unique heads；source comparisons 131（82 matched / 49 unmatched）；source review 3 REVIEWED_CURRENT / 117 STALE / 1208 NEEDS_REVIEW，remaining 1325。既有 128 对继续复用，不重跑。此为源码差异盘点，不是功能语义或宿主验收。
- **TEST-only 构建身份**：版本 `4.0.0.28`，203 runtime files；构建 source commit `51eb7d0d1bb3b5f961d7ade1b5adfa3bdfc2de5c` / tree `9d9353e42c4249f962d38e6c4d4c0bc76ebc73c3`；内层 `JingSou-consolidated-local-test.zip` 8,954,366 bytes，SHA-256 `9bc4f9000bf9bdab7ef33f4e478cdb27b56ff20676b6831629ae966f67f70f5c`，203 entries，CRC/readback PASS。BUILD-IDENTITY：`remote_sync=NOT_RUN`、`host_acceptance=NOT_RUN`、`independent_review=NOT_RUN`、公开分发许可 `BLOCKED`。主证据 artifact `16512605193`，ZIP 11,564,964 bytes，SHA-256 `d9a98a2891acfa53bd13387d2b0ac38d3770813d33000a17ce245cce259dab13`。该构建只记 TEST-ONLY，不构成宿主验收或正式发布。
- **UI 证据**：七页双视口截图身份和 SHA/PNG 结构检查通过，但元数据 `visualAcceptance=NOT_RUN`；不计人工视觉 PASS。
- **状态不变**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；I04 OPEN、I09 PARTIAL；UX-LEARN-01 OPEN；`YANDEX-KZ-HOME-CAMERA-01` OPEN；R2-15/R2-16 OPEN；Windows host acceptance NOT_RUN；27 条 RAW 历史记录不变；不合并、不发布正式包。
- **Skill / 反模式**：权威 Skill V1.11.8，main commit `21e1a64a0ec3f3a922126301ba7b7c632313d3a6`，Skill Blob `dade7151a4db47b6e48c2118a24af16ce9439c4a`；低效做法清单 Blob `3a34eeae3991a36e7d941f83bcd5ad274745432c`。本轮按 ANTI-START-01/02/05/10/11/15/17/18/21/23/24/25、ANTI-FAIL-01/06、ANTI-DELIVERY-18/19 执行；将最终 Step 31 解释为准入状态阻断，不重复修复已通过的前置自动化步骤；NEW_ANTI_PATTERN=NONE。

- **Run 774 / 775 回归结果**：两轮主 Job Step 1–30 均 SUCCESS；Step 31 仅因 I01–I12 仍非 PASS 而按门禁 BLOCKED。Run 774 = `48768675762`，Run 775 = `48768713522`。不能将 Step 31 的功能准入阻断解释为 Yandex KZ 自动化测试失败，也不能因此提升 Yandex KZ 状态。


## 2026-12-13｜KZ 相机点击注入不确定性必须阻止重复备用上传（源码待 CI）

- **当前源码身份**：修复前 PR #102 HEAD `c05e95e4a234e793bbd0ce0877562e77ca95506b`；分支 `fix/v4-host-feedback-20261207`；PR 仍 OPEN / DRAFT / 未合并。此前产品代码提交 `41b0e7b8f0d83270e94abbfa80c3a9af8974c577`，文档同步提交 `c05e95e4a234e793bbd0ce0877562e77ca95506b`。
- **新增静态根因**：`background.js` 的 `runKzNativePickerHandoff` 在 catch 中原先执行 `error.handoffMayHaveOccurred=Boolean(error?.handoffMayHaveOccurred)`，这是把原值再赋回去的无效操作。更重要的是，`chrome.scripting.executeScript` 可能在页面脚本已派发相机 click 后、响应回到 service worker 前失败；旧代码没有区分“注入已派发但响应不确定”与“已明确返回点击前失败”。若错误仍带有 preselection fallback-safe 标志，可能错误进入独立 KZ Images 备用上传，造成重复提交风险。
- **本轮最小修复**：分别跟踪 `cameraInjectionDispatched` 与 `cameraInjectionResolved`；注入已派发但未收到确定响应，或相机 click 已确认但 Native Host selection 尚未确认时，统一设置 `handoffMayHaveOccurred=true`。非 Error 拒绝值会包装为明确的不确定交接错误。只有注入已返回且明确表示点击前失败的错误，才保留原有安全备用资格；没有放宽 fallback allowlist。
- **新增回归契约**：`tests/kz-native-host-contract.cjs` 增加断言，要求区分注入派发/响应、对未决注入及 click 后失败置不确定标志，并禁止旧 no-op 赋值。测试仍需 Windows runner 实际执行；源码回读不等于测试 PASS。
- **CI 调查**：Run `49057578550`（HEAD `c05e95e4a234e793bbd0ce0877562e77ca95506b`）与 Run `49057536198`（HEAD `41b0e7b8f0d83270e94abbfa80c3a9af8974c577`）均为 push event、completed/failure；GitHub Actions workflow `440448391` 状态 active，配置含 `initial-v4-admission`、`unresolved-historical-replay`、`kz-native-host-windows` 三个 job，但两个 Run 的 jobs API 及 attempt-1 jobs API 均返回 total_count=0，artifacts=0。记录 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`；新增代码提交 Run `49059024575`（HEAD `08be6baf62525b415870b1491e0687449a992cb0`）同样为 push event / completed-failure，jobs=0、artifacts=0；因此第三个连续观察点仍未执行任何 job。零 Job 根因仍 UNKNOWN，不将其推断为 runner 分配失败、YAML 错误或代码失败；停止同条件盲重试。
- **验收保护**：I01–I12 维持 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 维持 2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UX-LEARN-01、YANDEX-KZ-HOME-CAMERA-01 与 UI-01–07 均不因本源码修改提升状态。Windows 编译/自检/协议、真实 Chrome OS 文件窗口、网页原字节读回、Yandex 服务端接受与 KZ Images 实际切换仍 NOT_RUN；TEST-ONLY，不打包、不合并、不发布。
- **反模式复用**：ANTI-START-21/23/24/25、ANTI-FAIL-13/14/19、ANTI-DELIVERY-08/09/13/18/19；三轮审查仅 SELF_REVIEW，未调用独立 Agent；D1 无删除，`NEW_ANTI_PATTERN=NONE`。


## 2026-12-13｜恢复有效 PR CI 触发路径并加固不确定交接异常封装（待实测）

- **唯一基线**：修复前 PR #102 HEAD `2759d53e42c3a10e016f5af80f427308bc366ae4`；Tree `76e66de7dea82e89480fabda329b967d5eb2728c`；分支 `fix/v4-host-feedback-20261207`；base main `c96974d8703c285e40ed97ff960b95d31dddfc03`。本轮没有改动 main、没有关闭/重开 PR、没有创建第二条 PR。
- **CI 根因证据与边界**：Run `48768713522` 的 event 是 `pull_request`，有 `initial-v4-admission` 和 `unresolved-historical-replay` 两个实际 Job（主 Job 31 个步骤；Step 1–30 SUCCESS，Step 31 因 I01–I12 未 PASS 而按准入规则 BLOCKED；历史回放 Job SUCCESS），并产生 3 个 artifact。近期 push Run `49059024575` / `49059061312` 均 Jobs=0 / Artifacts=0。当前 PR 分支工作流此前只声明 push；main 版本的 PR Job 条件只接受 `integration/v4-convergence`，不接受本 PR 的 `fix/v4-host-feedback-20261207`。因此旧有效 PR 触发契约与当前分支/默认分支准入条件不一致，是已证实的触发路径配置缺口；GitHub API 未提供零 Job 失败的底层调度原因，不宣称已证明是 runner、权限或 GitHub 平台故障。
- **本轮工作流修复**：将 `.github/workflows/main-v4-initial-admission.yml` 恢复为已实际成功创建 Job 的 `pull_request` 触发（main base，opened/reopened/synchronize/ready_for_review），以 PR number 做 concurrency 分组；三个 Job 均精确限定本仓库活动分支，`JINGSOU_PR_HEAD` 改为 `github.event.pull_request.head.sha`。不保留已观察到零 Job 的 push-only 触发；独立 M144 工作流仍保持其 push + workflow_dispatch 单工作流契约，防止重复跑完整 M144。
- **产品异常安全加固**：对相机注入派发/响应不确定或点击后未确认选择的错误，不再直接给任意 rejection object 写属性；改为新建 `kzNativeError(code,false,true)` 包装并保留 `cause`。保留已有诊断 code，原 rejection 为 primitive 时使用 `KZ_NATIVE_HANDOFF_UNCERTAIN`。这样即使原对象被冻结/不可扩展，也不会因赋值失败丢失 `handoffMayHaveOccurred=true` 或遗留 preselection fallback grant。
- **新增动态契约反例**：Native Host contract 使用 Node `vm` 执行真实提取的 error helper，覆盖 frozen Error、原诊断码保留、fallback grant 撤销、handoff uncertainty 置位，以及 primitive rejection 的 code/cause；不是只检查字符串。测试和工作流契约仍待新 PR CI 实际执行。 本地容器对同一 helper 片段运行 8/8 focused assertions；此为片段行为测试，不是完整仓库 contract 测试。
- **工作流契约测试自身修正**：新分支范围断言原先用 `indexOf('\n  ')` 截取 job header，会在四空格缩进的 `if:` 行处过早截断，导致 job guard 检查失真。现改为只匹配两个空格缩进的下一个顶层 job key；这是测试检查器缺陷修复，不能记为 CI 已执行。
- **Native Host 对话框输入回读加固**：在 UIA `ValuePattern.SetValue(filePath)` 后、再次核对 HWND 与 `Invoke()` 之前，立即读取 `ValuePattern.Current.Value` 并与会话唯一临时文件路径逐字比较（Windows 路径大小写不敏感）。不一致返回 `NATIVE_DIALOG_VALUE_READBACK_MISMATCH`；该错误发生于 Invoke 前，加入精确 preselection fallback 白名单，允许停止首页任务并走独立 KZ Images，而不把未确认的文件名当成已选择。contract 新增真实源码契约断言并将该码纳入安全前置错误列表；尚未在 Windows UIA 上验证 ValuePattern 回读语义。
- **验证边界**：当前容器为 Linux，Node v22.16.0 可用但没有仓库工作树、无 .NET SDK、无 Windows host。DNS 无法解析 GitHub，不能在本地获取完整仓库；本轮没有运行 Node contract、完整 CJS、C# 编译、Windows self-test 或真实 Chrome。`new Function` 对 `background.js`、Native Host contract 和 workflow contract 做语法解析均 PARSE_OK；仅是语法检查，不是运行测试。不能把静态回读记为测试 PASS。
- **新增触发实测边界**：本轮通过 Git Database API `update_ref` 更新 PR HEAD 后，Run `49059717170`（HEAD `bd5514de…`）及 `49059828905`（HEAD `66a69f45…`）仍是 push event、Jobs=0/Artifacts=0；同 SHA 的 `pull_request` event 查询均为空。 后续最新台账提交 HEAD `d4ad785546f4229476630616c544d8e6af980a9a` 的 Run `49059918587` 同样是 push / 0 Job / 0 Artifact，且没有 PR synchronize Run；这次仅重复确认同一 API 触发特征，不再扩大观察样本。由此确认该 API ref 更新路径只产生 push Run，没有产生 PR synchronize Run；不再用同一 API 反复触发。PR 保持 OPEN/DRAFT，不关闭重开、不标记 Ready。当前需真实 Git transport push 一个新 commit 才能产生 PR synchronize 事件；在用户本机完成前，CI 继续 `CI_NOT_EXECUTED / ENVIRONMENT_BLOCKED / NOT_RUN`。
- **状态守恒**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO；HOST-R2-16、YANDEX-KZ-HOME-CAMERA-01、UX-LEARN-01、R2-15/R2-16、UI-01–07 均不因源码/工作流修改提升状态。Windows host acceptance、真实网页 bytes readback、Yandex 接受/结果回执、独立审查和视觉验收仍 NOT_RUN/OPEN；TEST-ONLY，不打包、不合并、不发布。
- **Skill / 反模式 / 数据飞轮**：权威 Skill V1.11.8，main commit `7478b9d5168bf2984159e436d1831489ccc040ed`，SKILL Blob `dade7151a4db47b6e48c2118a24af16ce9439c4a`；数据飞轮 V1.9.0 Blob `23f0f9344cb6eef0cfedca50e0ae16bb09891e8e`；避坑清单 Blob `3a34eeae3991a36e7d941f83bcd5ad274745432c`。命中 ANTI-START-21/23/24/25、ANTI-FAIL-13/14/19、ANTI-DELIVERY-08/09；以旧 PR Job 实证换轨，不盲目重试 push；D1 未删除任何历史对象，`NEW_ANTI_PATTERN=NONE`；三轮均为 SELF_REVIEW，未调用独立 Agent。
 


## 2026-12-16｜网页图片采集第三轮：分页与显式加载更多（TEST-ONLY，待浏览器/CI回归）

- **唯一基线**：PR #102 / `fix/v4-host-feedback-20261207`，起点 HEAD `5c4ac94696936f522ca5f853aebacf04dcde688a`，Tree `49f095209486e920faf56bc043cd94616990d7c1`；分页实现提交 `6db4f01c42b0db9d9a72312c0878adf6089b14bd`，回归/故障边界修正提交 `a4ca7f41afe2f2fdc69973e5aa30b088fc5a6e21`；CJS/DOM 测试抽取修正 `ced1bb99299c014c29a8b7483e9ac4285422db20`；测试正则边界修正 `d6ba4f925a70f1d4f7f54329b2fe7e1409a4162c`；明确错误码 `63b9e39d461bd3315ff8d69761b50d76ff1acda4`；单页错误身份闭环 `214399b1691ae05615dc2080aa8d2cfd6e9439ba`；台账更新 `76a3aee7df8795ba0d4fe731aac98ad03ba06f08`；最新 HEAD `233b93c57c4393b84280e67227cc2e011189c08d`，Tree `b2a3ca27f32816637ae07c49b170759b414ce26e`；产品版本仍为 Manifest 4.0.0.28。权威 Skill V1.11.8，main `7478b9d5168bf2984159e436d1831489ccc040ed`，Blob `dade7151a4db47b6e48c2118a24af16ce9439c4a`；避坑清单 Blob `3a34eeae3991a36e7d941f83bcd5ad274745432c`。开工预检：ANTI-START-01/02/04/05/07/10/11/15/18/21/23/24/25；HIT：01/02/04/05/07/10/11/15/18/21/23/25，已执行替代动作：复核当前HEAD/唯一台账、复用既有采集事务、比较路线、保留历史和权限围栏、原子提交；ANTI-START-24 D1 检查不删除任何历史对象；UNKNOWN：本地真实 Node/Chromium 执行环境未提供。NEW_ANTI_PATTERN=NONE。
- **路线选择（ANTI-START-23 / STRATEGY_READY）**：A 扩展现有 `extractPageImages → runPageImageExtraction → extractedImages` 事务，复用现有存储锁、快照、回滚、读回及图库 tab 身份校验；B 新建独立分页采集器/图库写入链，会重复权限、身份、去重、持久化和回滚；C 把普通 Chrome 标签页塞进 `lastSearchTabs`/引擎结果汇总，会混淆用户标签组与 JingSou 搜索任务。按当前源码实际入口、依赖与已存在功能，A 的改动和回归面最小，B/C 排除；`resource/collector.js` 是结构化资源规则采集器，不作为网页图片采集器复用。未知：真实网站分页 DOM 差异、跨站重定向、CORS/iframe/Shadow DOM 覆盖，均不扩大自动化权限。
- **源码修改**：复用现有右键采集入口，新增“抓取当前网站全部分页（最多30页）”；只在临时非活动标签中运行，原标签不导航；需对源 origin 获得可选 host permission。仅跟随唯一、可见的 `rel=next` 或明确“下一页”链接；严格同源 HTTP(S)，拒绝跨域、凭据、登录/验证码/支付/挑战页、歧义链接、循环和身份变化。30 页、600 图、5 分钟总时长、单页20秒导航上限；失败保留已完成页与来源页回执；临时标签 finally 清理。原始当前页提取增加最多3次明确标签的非表单“加载更多”按钮尝试，仍保留5次滚动懒加载和滚动位置恢复；不点击链接/提交表单、不猜测分页 URL。分页图像继续写同一 `extractedImages`，新增 `collectionReceipt` 与 `partial` 状态，不新增存储表或第二图库。`gallery.js` 直接从 `extractedImages` 读取该结果，`sourcePage/sourcePages` 进入现有来源索引/回写链；卡片选择身份目前仍按既有 `resultId || url` 规则，未宣称新增 `resource/identity.js` 的 deterministic `galleryItemId`。
- **测试修改**：扩展既有 `tests/page-image-extraction.cjs`（由现有 `ad-full-original-regression.py` 自动 glob 全部 `tests/*.cjs`），覆盖 URL 安全策略、同源3页去重/来源归属、跨域/登录/歧义拒绝、循环、失败页保留、导航失败、探针异常、30页上限、临时标签清理及回执持久化。生产 helper 的隔离 V8 注入行为检查 12 项 PASS（非 Node CJS、非 CI）；`tests/page-image-extraction.cjs` 在隔离 V8 兼容层执行 25 项断言全部 PASS（自定义 URL/Node API shim，非 Node runtime，不能标记 Node/CI PASS）；新增 `tests/v4-r13-extraction-dom.py` 覆盖唯一显式加载更多按钮与表单/链接/多按钮歧义拒绝，并接入现有 workflow Chromium 步骤；修正脚本异步函数提取和浏览器提前关闭问题；同步调整 CJS 生产事务 helper 的边界匹配，防止新增分页函数被误截入事务函数夹具。Playwright/真实 Chrome/Windows 宿主尚未运行。Actions Run `49752752517` 对应提交 `76a3aee7df8795ba0d4fe731aac98ad03ba06f08`，event=`push`、conclusion=`failure`、Jobs API=0，分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不是产品测试失败。Git Database API 与 Contents API 两条写入路径均只产生 push event，未产生 PR synchronize；当前 HEAD `233b93c57c4393b84280e67227cc2e011189c08d` 仍未获得有 Job 的 PR run。
- **三轮自审与失败换轨**：SELF_REVIEW-1 安全边界（同源/权限/登录挑战/临时标签/原标签身份）；SELF_REVIEW-2 数据闭环（来源归属/去重/部分失败/读回/临时标签清理）；SELF_REVIEW-3 集成回归（原右键入口、现有事务、CJS自动发现、Python DOM接入）。未调用独立 Agent。发现分页链接探针异常可能丢失已采集页，现捕获异常并返回部分回执；按 ANTI-FAIL-03/06/07/09 修正，不扩大重试；完整 CJS 夹具暴露现有生产事务把 `EXTRACT_RESULT_INVALID` 错误码吞并为通用 DOM 失败，本批同步保留单页明确错误码，原有 collector exception 仍归类为 DOM 执行失败；发现单页 inner catch 曾吞掉 typed error，已按单页/多页语义修复：单页传播 typed error，多页仍记录失败 tab 并保留其他页面。
- **范围与风险**：详情页自动跟进、跨会话续采 UI、通用 OG/JSON-LD 低置信度候选、跨域 iframe/Shadow DOM、需要用户交互的分页仍未实现；不绕过登录、验证码、付费墙或访问限制。多页任务若超限/部分失败，当前回执可识别未完成状态，但图库内一键续采入口仍待实现。
- **状态守恒**：不改 `lastSearchTabs` 搜索引擎任务语义；不改 UX-GALLERY-VERIFY-01、UI-01–07、I01–I12、27 RAW、HOST-R2-15/R2-16 等既有验收状态；不打包、不合并、不发布。三轮为单模型自审，非独立 Agent。

- **CI 触发约束**：`tests/m144-workflow-single-trigger.cjs` 明确要求 `main-v4-initial-admission.yml` 只监听 `pull_request`、不得监听 `push`，并验证准入必须由 PR synchronize/ready_for_review 触发。不得为求跑 CI 而添加 push trigger。当前 PR 为 Draft；可用的受支持触发事件是 `ready_for_review`，但临时标记 Ready 会通知 reviewer。等待用户授权后，可短暂标记 Ready 触发 PR workflow，完成后立即恢复 Draft；不合并 PR。
## 2026-12-15｜网页图片采集首轮：有界懒加载与伪元素背景发现（待浏览器回归）

- **唯一基线**：PR #102 / `fix/v4-host-feedback-20261207`，修复前 HEAD `f2574412470e13734f5e4e8b03275856de7a8dcf`。本轮仅在现有网页提取链路上增强，不新建平行采集器，不改引擎结果页采集器。
- **源码整改**：`background.js` Blob `28b0463857502cbe2d2d240087d4059fba6e893d`。当前页 DOM 提取改为异步注入；最多 5 次、每次 180ms 的有界滚动触发常见懒加载，限定原 document URL 不变，完成后恢复用户原滚动位置；不点击“加载更多”、不猜测下一页、不绕过登录/验证码。CSS 背景扫描上限 4000 个节点，并增加 `::before` / `::after` 背景图发现。既有 `img`、`picture/source`、`srcset`、lazy data 属性及外层图片链接逻辑保留。
- **回归资产**：`tests/v4-r13-extraction-dom.py` Blob `855efb968eabe987ad3405e909b21a91d8651293`，新增懒加载触发、伪元素背景和滚动位置恢复离线 Chromium 断言；尚未执行该 Python/Playwright 测试。工具侧 `new Function` 对完整 `background.js` 与提取后的异步 DOM 函数语法解析均 PASS；仅为语法解析，不计功能测试或浏览器验收。
- **范围与阻断**：本轮仅完成当前网页单页有界懒加载/伪元素发现。选定网页、Chrome 标签组、全部分页/Load more、可恢复多页任务与图库身份读回尚未实现；不能把既有 `lastSearchTabs` 引擎结果组当作 Chrome 用户标签组。下一批继续复用现有 `runPageImageExtraction` / `extractedImages` 事务写入与读回边界，不覆盖原始历史记录。
- **状态守恒**：UX-GALLERY-VERIFY-01、UI-01–07、I01–I12、27 条 RAW、HOST-R2-15/R2-16 等既有验收状态全部保持不变；未运行完整 CJS/Python、真实网站、Windows Chrome 宿主验收；不打包、不合并、不发布。

## 2026-12-15｜网页图片采集第二轮：选定标签与 Chrome 标签组批量采集（待实机回归）

- **基线身份**：承接 PR #102 上一检查点 `1baaf57a2536f02a0e0bef4341e972de88edd722`；本轮只扩展既有 `runPageImageExtraction` 事务，不把 `lastSearchTabs` 引擎结果记录误作 Chrome 用户标签组。
- **源码修改**：`background.js` Blob `42de478c536303ffb2d2af9d685327c0d7237519`。原“抓取当前网页”入口保留；新增“抓取选定网页”和“抓取当前标签组”右键入口。选定网页按当前窗口 highlighted tabs 取样；标签组按当前 tab.groupId 取样；仅接收已加载 HTTP(S) 页面，最多 12 个，超限明确拒绝。多来源页面缺少 host permission 时请求对应可选 origin 授权，拒绝则不读取。
- **数据闭环**：同一提取事务按页面顺序采集，单页失败不抹掉已成功页面；成功结果写入统一 `extractedImages`，同 URL 预览图合并并保留 `sourcePage/sourcePages` 来源身份，回执标记 `partial` 与失败 tab ID；继续沿用原存储锁、快照、写入、读回校验、回滚与图库标签页身份验证。诊断只记录 tab ID/计数，不写入来源 URL、标题或图像内容。
- **回归资产**：`tests/page-image-extraction.cjs` Blob `42e211a8c5f086f2665438efb4c9b412ad23a9a2`，增加多标签去重/来源归属、部分页面失败保留及菜单/权限/数量上限契约。工具侧用注入存储和标签 API 执行当前生产事务 helper：多标签聚合、精确重复合并、来源回执、部分失败恢复、存储读回与图库 tab 身份共 5 项 PASS；完整 CJS 测试文件尚未运行。背景脚本与 CJS 测试语法解析 PASS，不等同 Chrome 扩展实机验收。
- **本轮增量回归**：扩展既有 CJS 生产事务测试加入分页 URL/临时标签/部分失败/回执场景；生产 helper 的 V8 注入行为检查 12 项 PASS（工具隔离执行，非 Node CJS/非 CI）。新增探针异常保留已完成页的断言。`tests/v4-r13-extraction-dom.py` 修正异步入口定位并增加显式加载更多按钮、表单/链接/多按钮拒绝；同一 workflow Chromium 步骤接入该脚本。完整 Node CJS、Playwright、Actions runner 仍 NOT_RUN。
- **未完成范围**：跨页面分页/下一页遍历、页面内“加载更多”按钮语义识别、长时间无限滚动续采/恢复、真实权限弹窗与多标签现场测试尚未完成；不自动点击任意分页链接或绕过登录/验证码。当前标签组最多 12 页，超出须用户缩小范围。
- **状态守恒**：UX-GALLERY-VERIFY-01、UI-01–07、I01–I12、27 条 RAW、HOST-R2-15/R2-16 等状态不变；未运行完整仓库回归、真实网站/Chrome 实机/Windows 宿主验收；不打包、不合并、不发布。

## 2026-12-15｜第二轮提交后的 Actions 精确回读

- **代码身份**：PR #102 HEAD `0678329907ecd6349a3c9fef8a36e4bd298a940b`，Tree `f5c29165592239b3770a9863b609ae81c4db3c21`；PR 仍 OPEN / DRAFT / 未合并。
- **Actions 原始结果**：Run `49521027747`，event=`push`，head SHA 与上述提交一致，结论 `failure`；Jobs API 返回空数组（0 Job），无 runner/step/test log。分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不能归因于产品测试失败。按既有 ANTI-FAIL 规则，不重复原样重试 Git Database API 触发路径。
- **本轮行为验证边界**：工具侧直接执行生产 `runPageImageExtraction` helper 的注入存储/标签 API 夹具 5/5 PASS；完整 `tests/page-image-extraction.cjs`、Python Playwright、真实 Chrome 标签组/权限提示、真实网站和 Windows 宿主均未执行。
- **状态守恒**：不改变 UX-GALLERY-VERIFY-01、UI-01–07、I01–I12、27 RAW、HOST-R2-15/R2-16 的任何既有状态；不打包、不合并、不发布。


## 2026-12-16｜网页图片采集第四轮：开放 Shadow DOM 与同源 iframe（TEST-ONLY）

- **唯一基线与身份**：PR #102 / `fix/v4-host-feedback-20261207`；修复前 HEAD `c7800351710bb98c4628027eee493183e08217a7`，修复后源码/测试提交 `933afbf233b082c798db77333f52a5b610f2685e`，Tree `6b1e835667442a6582e6fa1e48b56bf4673e198a`。`background.js` Blob `f190a8a095a901881bf2752880d6029830ad802a`；`tests/v4-r13-extraction-dom.py` Blob `7641fae6defcdcd89bc3db6e60dfb9f75dca25a7`。PR 仍 Draft、未合并。
- **源码整改**：继续复用既有 `extractPageImages → runPageImageExtraction → extractedImages` 链，不新增第二采集器。DOM 扫描从仅顶层 document 扩展为最多 24 个根、最多 4000 个遍历节点；覆盖开放 Shadow Root 和同源 iframe document，并按各自 `baseURI` 解析相对图片/CSS URL。跨域 iframe、关闭的 Shadow Root、不可访问/异常 document 不进入扫描；图片与 CSS 背景节点仍受 4000 项上限约束。原页面身份、同源分页、权限、临时标签、登录/挑战页保护和图库事务读回不放宽。
- **回归资产**：`tests/v4-r13-extraction-dom.py` 新增 Shadow DOM 图片、Shadow CSS 伪元素背景、同源 iframe 图片/伪元素背景和跨域 iframe 不采集场景；保留原 Pinterest、懒加载、滚动恢复、Load more 安全测试。工具侧对完整 `background.js` 执行 JavaScript 语法解析 PASS；该结果仅为语法解析。Python/Playwright、Node CJS、完整仓库回归、真实站点、真实 Chrome 和 Windows 宿主均 NOT_RUN。
- **CI / 触发证据**：该 Git Database API 提交对应 Push Run `49779914084`，completed/failure；Jobs API 返回空数组（0 Job），无可执行 Step/测试日志，分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不是产品测试失败。相同 HEAD 的 `pull_request` Runs 查询为空；按既有证据不再用相同 API ref 更新路径盲目重试，不擅自标记 Ready 通知 reviewer。
- **当前未完成范围**：跨会话失败分页一键续采及其持久化状态机/图库 UI、详情页自动跟进与通用原图关联、通用 OG/JSON-LD 低置信度候选仍未实现；不将本轮 Shadow/iframe 覆盖误记为这些功能完成。I01–I12、27 条 RAW、R2-15/R2-16、UX-LEARN-01、UI-01–07 和 Windows host acceptance 状态全部保持不变；不打包、不合并、不发布。
- **反模式与审查**：复用 ANTI-START-21/23/24、ANTI-FAIL-06/07/09/13/19、ANTI-DELIVERY-08/09/13；D1 未删除历史对象，`NEW_ANTI_PATTERN=NONE`。三轮均为单模型 SELF_REVIEW，不声称独立 Agent。


## 2026-12-16｜网页图片采集第五轮：通用 OG / JSON-LD 低置信度候选

- **唯一基线与身份**：承接本台账第四轮提交 `5261fdd46defd96891a3ee0891a9dd57155236c9`；本轮代码/测试提交 `ea84b9ff914e8685f3a07fbd4e07d670b67e1c01`，Tree `291665ed20fc388271cdab277d296f04e6553b5d`。`background.js` Blob `a3fd4f560f82418ce4666e378b1b23114d5264d9`；`tests/v4-r13-extraction-dom.py` Blob `fc18eda6b78cb8b79bb51b244e8376b4a5c15e72`。PR #102 保持 Draft / OPEN / 未合并。
- **源码整改**：在既有网页图片提取器内读取有限数量的 Open Graph/Twitter 图片 meta 和嵌入式 JSON-LD `image` 字段；限制 meta、script、JSON 字节、递归深度、节点预算和候选总数。仅接受无凭据的 HTTP(S) URL；不发起元数据 URL 网络请求，不解析任意脚本，不执行候选。若候选 URL 与已发现 DOM 图片相同，只附加来源提示；否则作为独立 `candidateKind=publisher-metadata`、`candidateConfidence=low` 项显示。明确不写入 `originalUrl` / `originalCandidateUrls`，不把元数据声明当作已验证原图、尺寸或像素证据。
- **回归资产**：DOM 测试新增 OG meta、JSON-LD string/object/array 图片值、危险 scheme 拒绝及低置信度/不提升原图字段断言。完整 `background.js` JavaScript 语法解析 PASS（仅语法解析）；Python/Playwright、Node CJS、完整仓库回归、真实网站/Chrome/Windows 均 NOT_RUN。
- **CI 触发证据**：Push Run `49780153074` completed/failure，Jobs API 空数组（0 Job），无 runner/steps/log；标记 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`。相同 HEAD 的 `pull_request` Runs 查询为空。Git Database API 更新只产生 push 事件的既有触发限制仍在；不重复盲重试，不擅自标记 Ready。
- **功能状态保护**：通用 metadata 候选已实现为低置信度提示，不等于详情页自动跟进、原图关联或跨会话分页一键续采；后续任务仍 OPEN。I01–I12、27 条 RAW、R2-15/R2-16、UX-LEARN-01、UI-01–07 与 Windows host acceptance 状态不变；TEST-ONLY，不打包、不合并、不发布。
- **反模式与审查**：复用 ANTI-START-21/23/24、ANTI-FAIL-06/07/09/13/19、ANTI-DELIVERY-08/09/13；D1 未删除历史对象，`NEW_ANTI_PATTERN=NONE`。三轮均为单模型 SELF_REVIEW，未调用独立 Agent。


## 2026-12-16｜网页图片采集第五轮补充：图库显式标记元数据候选（TEST-ONLY）

- **源码身份**：承接 metadata 候选提交 `ea84b9ff914e8685f3a07fbd4e07d670b67e1c01`；本轮图库 UI / CSS / CJS 契约提交 `c26633d5085405bb3458baa75ec088b3ac69c1db`，Tree `42ceaaa58a33510480047107af6f2bab64ffcaf9`。Blob：`gallery.js` `81b698c0d46a0e11db3ce63291693a7a57e1e75a`；`gallery.css` `1c768225378754da40868198a6878a3cbaf2b4fd`；`tests/page-image-extraction.cjs` `49120042d88510f5b83615f72e68fde9095fcbae`。
- **UI / 契约修改**：图库卡片对 `candidateKind=publisher-metadata` 或同 URL 的 `publisherMetadataCandidate` 显示“网页元数据候选 · 低置信度”标签，并明确提示未验证原图身份、尺寸或像素；CJS 测试增加标签与证据边界的源码契约断言。没有更改原图候选、像素核验或下载资格。
- **验证边界**：`gallery.js` JavaScript 语法解析 PASS；CJS / Python / Playwright、完整仓库回归、浏览器视觉检查均 NOT_RUN。Push Run `49780395469` completed/failure、Jobs API=0，分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`；同 SHA 的 PR Run 查询为空。
- **状态守恒**：网页图片采集本轮已实现 bounded open Shadow DOM / same-origin iframe 扫描与低置信度 OG/JSON-LD 候选可视标记；跨会话续采 UI/状态机、详情页自动跟进与通用原图关联仍 OPEN。I01–I12、27 条 RAW、R2-15/R2-16、UX-LEARN-01、UI-01–07 和 Windows host acceptance 不变；不打包、不合并、不发布。
- **反模式与审查**：复用 ANTI-START-21/23/24、ANTI-FAIL-06/07/09/13/19、ANTI-DELIVERY-08/09/13；D1 未删除历史对象，`NEW_ANTI_PATTERN=NONE`。三轮均为 SELF_REVIEW，不声称独立 Agent。


## 2026-12-16｜网页图片采集第六轮：跨会话分页续采与图库入口（TEST-ONLY）

- **唯一基线**：PR #102 / `fix/v4-host-feedback-20261207`；起始 HEAD `58caf1421249ec2706b02e89423bf7dc3134ea50`；代码与测试最终检查点 HEAD `a8432648fa52371e30f931caf83822e4059edd94`，Tree `001e96b1a5c84910ea1927d0567cd814ed746342`。本轮未更改 Manifest，版本仍 `4.0.0.28`。PR OPEN / Draft / 未合并。
- **源代码身份**：`background.js` Blob `16be8eb7b6c39df97ac476cbdcc6edda4a1a86a9`；`gallery.js` `75eaaddd2e55972253599ba063c4d44d84006005`；`gallery.html` `a1615043e89d170449c2823a9b125c7bfe18a3ef`；`gallery.css` `5844f65c843f53f1304e13e9008a7902e3b46e6a`；`tests/page-image-extraction.cjs` `e247ecbea99f43660b74e31d7b32fdb5c5db256e`。
- **根因**：原分页回执虽保留 `pages/pageCount/imageCount/reason`，但仅对 page-limit/time-limit 写入 `nextUrl`；页面读取失败或下一页导航超时后，失败目标 URL 丢失，图库没有恢复入口。原临时标签每次重新从首页开始，且要求原始 source tab ID 仍存在，无法跨浏览器会话恢复。
- **实现**：沿用原 `runPageImageExtraction → extractedImages` 锁/快照/写入/读回/回滚事务，不新建采集器或并行存储。回执增加来源页 URL、已完成页清单、下一页恢复凭证、`resumeAvailable`；可恢复失败页从 visited 集合撤回，避免将失败页误判为已完成。图库在存在有效续采凭证时显示“从第 N 页继续采集”入口。点击后由图库申请精确来源 origin 权限，后台校验 gallery sender、原 extractionId、同源 nextUrl、已完成页顺序与图片数组；以显式 `detachedResume` 标记允许无原 tab ID 的续采，在独立临时标签从失败页开始，不导航用户原标签；沿原事务写入并读回，复用当前图库，不额外打开第二个图库标签。成功后 storage change 自动刷新当前图库。
- **安全及数据保留**：只允许 HTTP(S)、无凭据、同源、唯一且非登录/验证码/挑战等路径的下一页；拒绝重复页、跨源、过期/伪造检查点；续采仍受总 30 页/600 图片/5 分钟边界限制。保留旧页结果、来源页/去重关系、原有原图证据；内联 `data:image` 图片也保留。失败时仍保留已采集结果和可恢复 nextUrl；未知下一页、循环、登录/挑战边界不提供自动续采。
- **回归资产与实际执行**：`tests/page-image-extraction.cjs` 新增 detached descriptor/事务写入、失败页恢复、历史图片/来源页合并、data URL 保留、跨源检查点在创建临时标签前拒绝等场景。对同一 HEAD 的完整 CJS 测试逻辑在隔离 V8 harness 中执行，使用 Node assert/fs/vm 兼容垫片；输出 28 条 PASS 日志，包含既有事务/回滚/权限/分页循环及本轮续采场景。另以生产函数执行 detached resume → crawler → storage transaction 集成夹具，验证合并后 4 张图、来源页三页归属、存储读回、无重复图库标签 PASS；完整后台/图库 JavaScript 语法解析 PASS。该结果不是原生 Node 命令、Playwright、CI 或 Chrome 实机。
- **CI**：Push Run `49784812972` completed/failure，Jobs API 返回空数组（0 Job）；同 SHA pull_request Runs=0。分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不得归因产品失败或计作 CI PASS；不对相同 Git Database API 触发路径盲目重试。
- **当前状态**：`PAGE-WEB-COLLECT-RESUME-01` = SOURCE_DONE / V8_HARNESS_PASS / CI_NOT_EXECUTED / HOST_NOT_RUN；原分页功能 `PAGE-WEB-COLLECT-PAGINATION-01` 状态不降级。普通网页详情页自动跟进/详情页候选与父图关联仍 OPEN，未把元数据候选误记为原图证据。I01–I12、27 条 RAW、R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01、UI-01–07 和 Windows host acceptance 状态全部不变；不打包、不合并、不发布。
- **路线与反模式**：选择同源有界临时标签续采＋原 storage transaction；淘汰原标签重新导航（破坏用户上下文）、重启后重抓首页（重复网络/去重/时间成本）、另建完整副本存储（额外配额和双真相）。复用 ANTI-START-21/23/24、ANTI-FAIL-03/06/07/09/13/19、ANTI-DELIVERY-01/08/09/18/19；新失败反例定位后修正 visited 状态，未原样重试；D1 不清理任何历史对象，`NEW_ANTI_PATTERN=NONE`。三轮为单模型 SELF_REVIEW，未调用独立 Agent。


## 2026-12-17｜网页图片采集第七轮：同源详情页候选跟进与父图关联（TEST-ONLY）

- **启动基线**：PR #102 / `fix/v4-host-feedback-20261207`，启动 HEAD `10337cd5e5c18263235b729925829ce652c0af4f`；产品 Manifest 仍为 `4.0.0.28`。本批使用 GitHub 远端 Contents API 顺序写入，检查点提交依次为 `6a2db6aefd20eec059feab6fe4dbe74f0958378b`（新增模块）、`6db0bb1ad9b1bd18f894b8bdc4ec99bdf1bf5805`（后台接线）、`1571331b0a86f256c2b2850e59aac6e2714fdf8a`、`8b2cfddcdbf76a604f448792395c4b48e62c147d`、`6961079a405fccc4e7134e571f2c5d245eedc5b3`、`f367025d50d3820379c3d653edb3c3f8264eb202`、`36db35e39695972d62146566a43e716fb8d40fe6`、`630d13fffa227959198983fbdc6ef81311d12960`、时间预算测试提交 `b1534354a02b4848511448775cbdeeb02e79773f`；图库低置信度标签修正 `bcf4a7cae3e610126ab8f182c1a2f079c4639a22`；最终集成测试提交 `0931815125a9cb5e28f7f00ed00b6ed0c5b6f6e9`。GitHub Connector 的提交回执未暴露 Tree SHA，故 Tree 身份标记 UNKNOWN，不冒称已核验；分支文件 Blob 已回读。
- **战略选择（ANTI-START-23 / STRATEGY_READY）**：A 复用现有 `extractPageImages → runPageImageExtraction → extractedImages` 与图库事务，只增加独立同源详情跟进 helper；B 新建第二采集器/存储事务会重复权限、身份、去重、回滚；C 后台直接 fetch 外站会受 CORS/脚本渲染限制且不能复用浏览器可见 DOM。选择 A。新入口独立于原“抓取当前网页全部图片”，仅用户明确点击详情页入口时才申请精确 origin 权限。
- **实现**：新增 `page-image-details.js` 并由 service worker `importScripts` 加载；新增右键项“抓取网页图片及同源详情页（最多4页）”。仅从包裹图片的可见链接发现详情 URL，必须同源 HTTP(S)、无凭据、无片段、非直接图片文件、非登录/支付/验证码/挑战/上传/删除路由，拒绝 token/session/signature 等敏感查询参数。使用非活动临时标签逐页访问；导航最多12秒且受总45秒预算约束；最多4个详情页、12个候选图，每页最多3张；无递归详情跟进，完成后 finally 清理临时标签。源标签 URL 身份变化、重定向、页面挑战/密码控件、权限缺失均失败关闭。
- **父图关联与证据等级**：详情页图片须有真实 DOM 尺寸，且面积大于父缩略图阈值（至少250,000像素或父图面积的1.2倍）；父图增加 `detailPageCandidates` / `originalCandidateUrls` 关联，详情候选作为单独图库候选行，写入 `parentImageUrl`、`detailPageUrl`、来源页链。候选固定 `candidateConfidence=low`、`originalLinkStatus=candidate`、`originalUrl=""`、`originalVerified=false`；不将 OG/JSON-LD 元数据行（无实际图像尺寸）升级成详情图候选，不声称原图已验证。
- **测试与回归**：新增 `tests/page-image-details.cjs`，现有 `tests/ad-full-original-regression.py` 的 `glob('*.cjs')` 自动发现新测试。实际在隔离 V8 兼容 harness（自定义 URL shim、Mock Chrome tabs/permissions/scripting）执行8类场景：同源跟进/父图关联/低置信度不升级、无权限不打开临时页、重定向拒绝与清理、详情提取失败保留原页结果、登录/挑战拒绝、4页上限、元数据候选拒绝、总时间预算耗尽；8/8 PASS。后台、模块、CJS 测试语法解析 PASS。此证据不是原生 Node、Playwright、完整仓库回归、CI 或真实 Chrome。
- **CI 与宿主**：前一检查点 Push Run `49852780186` completed/failure，Jobs API 返回空数组（0 Job）；同 SHA PR Runs 为空。最终详情页代码/测试提交 `0931815125a9cb5e28f7f00ed00b6ed0c5b6f6e9` 的 Push Run `49853423271` completed/failure、Jobs=0；此前代码提交 `b1534354a02b4848511448775cbdeeb02e79773f` 的 Push Run `49853066749` Jobs=0；活动台账提交 `08ccbf7b8739b4939361e37c9a9fbdb965e6b1ca` 的 Push Run `49853181352` Jobs=0；对应 pull_request Runs 均为空。分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，没有 runner/steps/log，不是产品测试失败或 PASS。不为获得绿色结论而将 Draft PR 标记 Ready，不重复对零 Job 的 push 路径盲目重试。真实网站、Chrome 详情页标签行为、Windows 宿主均 NOT_RUN。
- **最终文件身份**：`background.js` Blob `3c0f4014c54785108417487a4ec93e625d1b4967`；`page-image-details.js` `f48866e3694b9ecddc514f890f0e0715281370b4`；`gallery.js` `e88ca0d36277c41500b5dfde9881ecf77913f97b`；`tests/page-image-details.cjs` `4739b69c85094b2ee14db9f75166a10ba658bbda`；原 `gallery.css` Blob `5844f65c843f53f1304e13e9008a7902e3b46e6a` 复用现有 badge 样式。图库标签与详情候选链接文案回归已在最终8场景 harness 中重跑。
- **第七轮后续审计修正（本轮集中批次）**：复核原图与高清候选消费者后，发现上一版把详情页图片 URL 同时写入父图的 `originalCandidateUrls`，即使详情候选行被标记低置信度，仍可能被旧消费者当作普通原图候选。已删除父图/候选行的该字段写入；父图只保留 `detailPageCandidates` 关系。新增 `originalCandidateSources` 过滤，`gallery-quality.js` 的原图候选决策和回退路径、`gallery-hd-rules.js` 的卡片与 peer 高清候选路径均排除详情页关系及 `candidateKind=detail-page-image`。该修正是必要的数据语义隔离，不提升任何证据等级。
- **共享详情页重复访问优化**：发现多个父缩略图链接到同一个详情 URL 时，旧流程会重复创建临时标签。现在按详情 URL 分组，每个详情页只访问一次，提取到的候选可以关联到多个满足尺寸阈值的父图；候选行记录 `parentImageUrls`，每个父图保留独立的 `detailPageCandidates` 关系。硬上限仍为4个详情页、12张候选图、每页最多3张及45秒总预算。
- **新增回归证据**：隔离 V8 兼容 harness 当前从远端回读的 `page-image-details.js`、`gallery-quality.js`、`resource/identity.js`、`gallery-hd-rules.js`、`background.js`、`gallery.js`、`tests/page-image-details.cjs` 执行，11/11 场景 PASS：原图/高清池污染隔离、同源关联、精确权限、重定向清理、失败保留原页结果、登录挑战拒绝、4页上限、共享详情页只访问一次并多父图关联、每页/总候选上限、元数据不升级、总时间预算。7个 JS 文件语法解析通过。仍为 V8 shim + Mock Node/Chrome API，不是原生 Node/完整仓库测试/Playwright/真实 Chrome。
- **本轮远端身份校正**：PR HEAD 已由此前看到的 `548c77ae6d0af30e57ef188411d16fd43ac61c3a` 前进到 `6243d83bc6cee4aaab1e1177117e5888f83288ca`；最新 PR 信息确认仍 Draft/open。最新 HEAD Push Run `49856956528` completed/failure，Jobs API 返回空数组（0 Job）；不归类为产品测试失败，也不是 CI PASS。GitHub Connector 未提供可验证 Tree SHA，仍标 UNKNOWN。
- **最新源文件 Blob**：`page-image-details.js` `f6e6fff7bc247abb573f824348d4844909a65139`；`gallery-quality.js` `53f1d815c50052916b87b2fb7d2106061fb22431`；`gallery-hd-rules.js` `60bf79d46b0b5ce1242a149af6d69e4c3f7d9776`；`tests/page-image-details.cjs` `62dae92cc63a81eb29179550cf5827f29e874720`。
\n- **状态守恒**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01、UI-01–07 与 Windows host acceptance 全部不变。Manifest 未改；不打包、不合并、不发布。三轮为 SELF_REVIEW，未调用独立 Agent。
- **反模式与网络稳定**：复用 ANTI-START-01/02/18/21/23、ANTI-FAIL-03/06/07/09/13、ANTI-DELIVERY-01/08/13；ANTI-START-24/25 本轮无删除、无构建/安装/回滚，未触发。以串行临时标签、4页/12候选/45秒硬边界、精确权限和失败关闭降低网络负载与跨会话中断影响；没有可用的独立网络保活/会话守护插件动作，未声称底层网络可被保持在线。D1 未删除任何历史对象，`NEW_ANTI_PATTERN=NONE`。


## 2026-12-17｜详情页候选隔离第二轮：原图证据清除与高清候选闭包

- **唯一基线**：PR #102 / `fix/v4-host-feedback-20261207`；修复前 HEAD `b2c1e8f7437df455d13468b9d4efbb1145a8fd3a` / Tree `7cc256e35291cd5609289a99442a8b1a7d29832b`；PR OPEN / Draft / 未合并；Manifest 仍为 `4.0.0.28`。仓库 AGENTS.md Blob `5f937431a4744409c28db9f6e2c6d48bbeb064df`；通用 Software Development Audit Skill V1.11.8 Blob `dade7151a4db47b6e48c2118a24af16ce9439c4a`，main commit `7478b9d5168bf2984159e436d1831489ccc040ed`。
- **根因一（源码静态确认）**：`page-image-details.js` 以 `...candidate` 创建详情候选，仅覆盖 `originalUrl/originalSource/originalVerified`；若详情页提取行携带 `originalCandidateUrl(s)`、`variants`、`verifiedOriginalUrl`、尺寸/字节/照片证据或资产 ID，这些字段会残留在低置信度详情候选对象中。质量模块当前有类型短路，但其它消费者可能直接读取旧字段，故只在消费者侧过滤不构成数据契约隔离。
- **根因二（源码静态确认）**：`gallery-hd-rules.js` 的 `originalCandidateSources` 对详情候选返回空数组，但 `forImage` 仍把 `image.url` 放入候选种子，可能从详情候选自身 URL 推导 CDN 变体；跨引擎与同源 peer 扫描也未显式排除详情候选行。同一父图的详情关系 URL 与原图候选仅差 fragment 时，旧高清规则按原始字符串比较，可能漏过滤；`gallery-quality.js` 则按去 fragment key 过滤，形成两模块契约不一致。
- **本轮源码修改**：`page-image-details.js` 新增详情候选 payload 清洗，删除原图候选 URL、variants、原图验证 URL/尺寸/字节证据、照片证据和资产 ID，再显式写入低置信度字段；`gallery-hd-rules.js` 新增详情候选统一识别与 URL key 规范化，详情候选自身不再生成本地/观察/peer 高清候选，同源及跨引擎 peer 也忽略详情候选，父图详情关系按去 fragment URL key 排除。
- **回归修改**：`tests/page-image-details.cjs` 增加恶意/陈旧字段清洗断言、详情候选自身 `forImage/combinedCandidates` 必须为空、同源 peer 污染拒绝、candidateIndex 入口拒绝以及 URL fragment 别名过滤。**本轮新增测试仅写入，尚未执行原生 Node CJS；不记 PASS。**此前 11 项 V8 兼容场景是本轮修复前证据，不代表本轮修改后的测试通过。
- **最终源码/测试身份**：代码、测试与动态台账原子提交 `519703d9ecf67c12157d30288433203e68639fde`，Tree `555fc4b69b3300cd7072b856dc68d984f59a18d7`，父提交 `b2c1e8f7437df455d13468b9d4efbb1145a8fd3a`。Blob：`page-image-details.js` `4b87a17e8d9a195a4725850a72b67583f5c5ffb6`；`gallery-hd-rules.js` `414c3db79e4baeeba48fdecd899ee2fd3dc997c6`；`tests/page-image-details.cjs` `b1612b6c5d5f6eb0b9213a8d2d7148322dc9f23e`；本台账 `99400018caecb73aa72b911e03f61b8ad5af8838`。远端 PR API 与分支 ref 均已回读到该 HEAD，PR 仍 OPEN / Draft / 未合并。
- **Actions**：前序 HEAD `b2c1e8f` Push Run `49937276924` 与本次代码/测试 HEAD `519703d9` Push Run `49942505503` 均 completed/failure、Jobs=0、无 Steps/Artifacts；本次同 SHA `pull_request` Runs 查询为空。分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不是产品测试失败或 CI PASS。按 ANTI-FAIL-13/14 不对相同零 Job API ref 更新路径盲目重试。
- **状态守恒**：`PAGE-WEB-COLLECT-DETAIL-01` 维持未验收；I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01、UI-01–07 与 Windows host acceptance 均不因静态源码修改而升级。未合并、未打包、未发布；不更改 Manifest 版本，不清理历史 RAW/Blob/报告。
- **下一步**：在可写仓库工作树/可执行 Node 环境中执行 `node tests/page-image-details.cjs`，随后执行 `tests/ad-full-original-regression.py` 所定义的全量 CJS 回归与 `tests/v4-r13-extraction-dom.py`；逐个处理真实失败，不以 V8 shim 代替。再检查原图/高清/视觉评分/下载/像素证据/图库持久化消费者，最后进行真实普通网页与 Chrome 临时标签实测。当前无本地 Git 工作树，远端 API 写入不能替代本机 Node/Chrome 验证。
- **执行环境核验**：本轮容器有 Node `v22.16.0` 与 Git `2.47.3`，但没有项目工作树（`/workspaces` 不存在）；一次 `git ls-remote` 对 `github.com` 返回 DNS `Could not resolve host`。因此本轮无法在本机执行仓库 CJS/Playwright 测试；该网络路线不原样重试，继续保留 `NOT_RUN`，不以静态远端回读代替实际测试。


## 2026-12-17｜详情页候选隔离第三轮：排除原图审计与大图筛选

- **基线**：承接代码/测试/台账提交 `519703d9ecf67c12157d30288433203e68639fde` / Tree `555fc4b69b3300cd7072b856dc68d984f59a18d7`；当前 PR #102 分支 `fix/v4-host-feedback-20261207`。Manifest 仍 `4.0.0.28`。
- **新增根因（源码静态确认）**：即使 `gallery-quality.candidates()` 对详情候选返回空，`selectAuditBatch()` 仍将详情候选作为未审计图片纳入批量原图核验；`verifyCandidates()` 会将其作为 no-original 结果走审计写回流程，造成无意义任务与错误语义标记。同时 `keepLarge()` 仅看预览像素，可能把详情页低置信度候选混入“大图”筛选集合。
- **本轮修改**：`gallery-quality.js` 对详情候选在 `selectAuditBatch` 的默认/显式选择路径均排除；`verifyCandidates` 增加直接调用防线，不对详情候选发起网络读取；`keepLarge` 不将详情候选作为高清大图池成员。真实图片尺寸仍保留在候选卡片上作预览元数据，不升级为原图证据。
- **测试增量**：`tests/page-image-details.cjs` 增加默认批量审计、显式选中审计、直接原图核验零网络读取及大图筛选排除断言。本轮新增测试尚未执行，状态 NOT_RUN。
- **源码/测试提交身份**：本轮修改与回归断言随提交 `258b9b8a586d7ad476a78d3c2f856f9fb7a106fb` / Tree `dff5fabff138295b9eeeae41f636b6b81355e432` 写入，父提交 `9eddfb73afa853c3854f4495f943063629259a95`。Blob：`gallery-quality.js` `8b481564735e05aea19cd452ca9e61bd9e6c830f`；`tests/page-image-details.cjs` `1fd0d55e0a9a0e2c90763ad33ffad7ed7406210c`。
- **Actions**：该代码/测试 HEAD 的 Push Run `49942779136` completed/failure，Jobs=0、无 Steps/Artifacts；同 SHA PR Runs 为空。分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不归因于产品失败，也不重复同路径盲重试。
- **状态边界**：本轮仍为源码与契约修复；不提升 `PAGE-WEB-COLLECT-DETAIL-01` 验收，不改变 I01–I12（7 PARTIAL / 5 OPEN / 0 PASS）、27 RAW（2 RAW_PASS / 25 RAW_NONZERO）、R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01、UI-01–07 或 Windows host acceptance。CI Runner/Jobs 未恢复前不重复 API push 触发；不打包、不合并、不发布。


## 2026-12-17｜Google 图片来源网页 URL 丢失：结果卡片来源解析补强

- **唯一基线**：PR #102 / `fix/v4-host-feedback-20261207`；修复前 HEAD `93db18b6582b509d8636cbaf370007d69031bbb7` / Tree `fd957cededa1a321422eab932591d6790d16150e`；Manifest `4.0.0.28`；PR OPEN / Draft / 未合并。
- **用户现象**：Google 图片关键词搜索结果有图片，但图库卡片没有可打开的来源网页 URL。
- **源码根因（静态确认）**：Google 解析器允许只有 `imgurl` 的 Google 包装链接进入结果（`if (!source && !wrapped) continue`）；但来源解析只从 `imgrefurl`、图片/卡片的 `data-lpage` 和有限锚点提取。包装链接存在但不带 `imgrefurl` 时，图片仍被收录，`sourcePage` 被写为空；而卡片 UI 只能显示通用“来源待获取”。此外，来源解析没有递归检查 Google 卡片的有限结构化元数据字段，部分新 DOM 形态会漏掉 `purl/pageUrl/sourceUrl` 等真实来源字段。
- **修复**：扩展 Google 包装 URL 的严格解包（仅 `imgrefurl`，以及 Google `/url?q|url`）；新增有界 DOM 祖先属性、卡片链接和 JSON 元数据来源提取（只认明确来源键，不把通用 `url`、图片 CDN、Google 搜索页当来源）。来源地址统一通过 `publisherPageUrl` 验证，拒绝图片文件、Google/Gstatic/Googleusercontent、凭据 URL、图片自身 URL。图片结果仍可保留，但 `sourcePageStatus` 明确记录 found/missing，并在候选合并时保留来源页；不再把 Google 搜索结果页作为兜底来源。
- **UI**：Google 图片/Google Lens 缺来源时显示“Google 来源缺失”，悬浮说明明确不会拿 Google 搜索页或图片 CDN 冒充来源；其它引擎保留原“来源待获取”。
- **回归测试**：新增 `tests/google-image-source-provenance.cjs`，从生产 collector 源码提取真实 `googleLink/googleSourcePage` helper，覆盖 `imgrefurl`、`/url?q`、`data-lpage`、JSON `purl`、结果卡片锚点，以及搜索页/CDN/图片文件/凭据/来源与图片地址相同等拒绝场景。测试尚未在本轮执行；测试夹具为合成 DOM，不代表实时 Google 页面实测。 首次静态回读发现测试源码中的换行转义多一层，导致 helper 提取边界无法匹配；已修正为单层 JS 转义。当前工具执行环境没有可用的 URL global，无法在工具侧运行该 helper fixture；测试仍为 NOT_RUN，不将语法检查冒充运行通过。
- **验收边界**：此修复解决“解析器已有真实来源字段但未提取”的路径；Google 不提供来源字段的结果仍只能明确标记 missing，不能凭图片 URL 反查并猜测来源站点。需要在真实 Google 图片页面（至少默认、HK、JP 三地区）核对 DOM 结构、来源链接提取率和图库双读持久化后，才可验收。详情页跟进、分页契约、其它引擎来源提取均不因本修复升级。
- **CI/执行环境**：当前容器没有项目工作树且 GitHub DNS 不可达；本轮无法执行原生 Node CJS。Actions 是否创建 runner/job 以新 HEAD 查询为准；零 Job 记 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不记 PASS。
- **状态守恒**：`PAGE-WEB-COLLECT-DETAIL-01` 不变；I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01、UI-01–07 与 Windows host acceptance 不变。Manifest 不变；不打包、不合并、不发布。


## 2026-12-17｜Google 来源状态跨去重与图库持久化闭环补强

- **基线**：PR #102 / `fix/v4-host-feedback-20261207`；唯一修复前 HEAD `518dcc5d7a1330cc9744e4729e733acfa79b93f4` / Tree `35d2ca96e8446802b80f3b427757251ba52145ef`；PR OPEN / Draft / 未合并；Manifest `4.0.0.28`。仓库 AGENTS.md Blob `5f937431a4744409c28db9f6e2c6d48bbeb064df`。通用 Skill 已核实更新为 V1.11.9，main commit `9cf9509960799cb5d0280c24a4725c6d07441aa3`（项目 AGENTS 中固定的 V1.11.8 记录为历史值，本轮按最新 main 执行）。
- **调用链与根因**：Google parser 的 `add()` 生成 `sourcePage/sourcePageStatus`；`appendEngineImageBatch`、分页 `mergePageResults` 和 continuation provenance 均复用 `JingSouSearchContinuation.joinProvenance`；`writeGalleryTask` 通过 `preserveGalleryEvidence` 写入 `galleryTask:<taskId>` 与活动 `extractedImages`，图库读取按任务身份回读。来源 URL 字段沿此路径保留；真正的字段缺口是 `joinProvenance` 只返回 `sourcePage/sourcePages/originalCandidateUrls`，遗漏 `sourcePageStatus`。若旧记录为 missing、新重复行有来源或反向到达，状态字段不能可靠反映最终合并来源。
- **最小修复**：`search-continuation.js` 的合并契约现在从合并后的有效来源页集合推导状态：集合非空固定 `found`；集合为空固定为 `missing`；不会保留无来源 URL 的伪 `found`。同一函数覆盖分页重复合并、单引擎采集去重与后续来源更新，不改跨引擎独立卡片、图片身份、原图候选或来源 URL 验证规则。
- **回归资产**：新增 `tests/google-image-source-gallery-chain.cjs`，由 `tests/ad-full-original-regression.py` 现有 `tests/*.cjs` 自动发现；覆盖 missing→found、found→missing、missing→missing、真实生产 `appendEngineImageBatch` 同引擎去重，以及生产 `writeGalleryTask/readGalleryTask` 的存储与重开回读。工具侧以 URL shim + Mock Storage 执行同一生产 helper 链，9/9 PASS；CJS 源码语法解析通过，但原生 Node CJS 仍 NOT_RUN，不把 V8 兼容 harness 冒充 Node 执行。
- **预检与反模式**：Skill V1.11.9 / `9cf9509960799cb5d0280c24a4725c6d07441aa3`；START 检查 ANTI-START-01/02/04/07/10/11/15/17/21，复用唯一 PR HEAD、当前调用链与自动 CJS glob；FAIL 检查 ANTI-FAIL-03/06/07/09/12，按数据转换链定位而非叠加 UI fallback；DELIVERY 检查 ANTI-DELIVERY-08/13，提交后回读精确 Blob、Tree、分支和 PR。ANTI-START-24 / ANTI-DELIVERY-09 本轮无清理对象，NOT_TRIGGERED；`NEW_ANTI_PATTERN=NONE`。三轮为 SELF_REVIEW，未调用独立 Agent。
- **验证边界**：当前执行器无项目工作树；本轮进行了远端源码/测试/台账回读，并以 V8 URL shim + Mock Storage 执行生产合并/图库写入读取和图库来源链接解析 helper，10/10 PASS。原生 Node CJS、全量回归、CI Runner、真实 Google 默认/HK/JP DOM、真实 Chrome 图库关闭重开与来源链接点击均 NOT_RUN。当前 HEAD 对应 PR Actions 查询为空；不得把零 Job 或无 Run 说成 CI 通过。
- **状态守恒**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UX-LEARN-01、UX-GALLERY-VERIFY-01、UI-01–07、PAGE-WEB-COLLECT-PAGINATION-01、PAGE-WEB-COLLECT-RESUME-01、PAGE-WEB-COLLECT-DETAIL-01 和 Windows host acceptance 均不因本次源码补丁升级。Manifest 不变；不打包、不合并、不发布。


## 2026-12-17｜来源域名拒绝与所有后台来源写入路径统一

- **新增反例**：继续审查发现 `search-continuation.js:knownSources` 只检查 HTTP(S) 与凭据，可能把 Google/Bing/Yandex 搜索结果页纳入来源集合；后台 `appendUnmergedResult`、`appendEngineImageBatch` 和 `applyContinuationProvenance` 虽使用更严格的 `imageSourcePages` 过滤来源 URL，但旧路径仅覆盖 URL 列表，可能保留输入对象上的过期 `sourcePageStatus=found`。因此来源 URL 已被过滤时仍可能出现状态矛盾。
- **补强**：`knownSources` 与后台 `isActualPublisherPage` 使用一致的搜索域拒绝边界；`joinProvenance` 只按过滤后的来源集合导出 found/missing；后台新插入、同引擎去重、续采更新三条写入路径都在最终来源过滤后重新计算状态。跨引擎仍保持独立卡片。
- **测试扩展**：同一 `tests/google-image-source-gallery-chain.cjs` 增加 Google 搜索结果页拒绝、无来源状态规范化、unmerged 写入、continuation 更新等反例；V8 URL shim + Mock Storage 对生产 helper 执行 10/10 PASS。原生 Node CJS、完整回归、真实 Google 页面、Chrome 实机仍 NOT_RUN。


## 2026-12-17｜Google 来源链最终身份与本轮验证收束

- **产品源码/测试最终检查点**：PR #102 分支 `fix/v4-host-feedback-20261207`，代码与测试提交 `8d0d5483ffeb1143d718b0e3a7b2249bbfb60796` / Tree `f4ac63d9e9951fb7d9caf869d5e9485ac1c4712c`，父提交 `d5061dbe89229e956467fda5d6c1a847b5d53401`。最终 Blob：`background.js` `eb0f0dd23d9cc99b7b35027dfd1bb1b439e48b52`；`search-continuation.js` `11789ccac4c4cd2dbde5958084096c01e6dcdccb`；`gallery.js` `fbe25f375cb67edaee33b616a040f9aa22930e49`（复用，未改）；`tests/google-image-source-gallery-chain.cjs` `558f80fa3a3e4a5228e4006543fc3ba32c7a0a43`。Manifest Blob `8c69a2f339d3aa1667bdc88b51334adf8810cd14`，版本仍 `4.0.0.28`。
- **测试**：当前源码、测试文件和生产 helper 均通过 V8 语法解析；URL shim + Mock Storage 执行 10/10 场景 PASS，覆盖合并顺序、缺失状态规范化、搜索结果域名拒绝、未合并/去重/续采三条后台路径、图库来源链接 resolver、named snapshot 与活动 alias 保存/回读。该结果是隔离 V8 兼容 harness，不是原生 Node CJS。
- **CI**：最新 Push Run `49946718268` 对应精确 HEAD `8d0d5483ffeb1143d718b0e3a7b2249bbfb60796`，completed/failure；Jobs API 返回 0 Job、无 runner/steps/log。分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不是代码测试失败，也不是 CI PASS。停止对相同零 Job 触发路径盲目重试。
- **远端状态**：代码/测试提交后已回读 PR head 与分支 ref 一致；PR 保持 OPEN / Draft / 未合并。台账更新不改变产品源码 Blob 或 Manifest。真实 Google 默认/HK/JP DOM、真实 Chrome 图库关闭重开/来源点击、原生 Node CJS 与完整回归仍 NOT_RUN；不打包、不合并、不发布。

## 2026-12-17｜网页分页续采任务身份 CAS 修复（PAGE-WEB-COLLECT-RESUME-01）

- **当前权威 Skill**：通用 Software Development Audit Skill V1.11.9，main commit 9cf9509960799cb5d0280c24a4725c6d07441aa3（本轮实时读取 SKILL.md Blob a1e20205e0bedfa4c5b3d112bad7defaed4e3668；AGENTS.md Blob 5f937431a4744409c28db9f6e2c6d48bbeb064df）。按实际开发/缺陷整改阶段读取，不加载会话交接规范；复用 ANTI-FAIL 根因定位/最小反例、单一动态台账、源码与测试同批接线。
- **基线与身份**：PR #102 / fix/v4-host-feedback-20261207，修改前 HEAD ecb027ac9a780e6982084a998b17377b25bd7572。顺序提交：生产修复 533ab59d4e8c4d6e4374587c68a1a73144153568，测试反例 b6509b6f9267dfc0ff8e92ca494dafdd0793de26，snapshot 错误码保留修正 6de34d95109114878d5ccc488c3e3abd9ff4f83f，legacy all-pages 写入共享锁 2bbe400aeb8959361c082ede4a790743dc15db05，写入锁契约测试 ee81319137f580a30407f40c6f187f360799aa50。最终 background.js Blob 9e39d6e0a614bc44448fad0ce6708070fe622b87；测试 Blob 99555080a54f20d9e1df54e3718544cff3f8e7d9。
- **缺陷与根因**：续采 message handler 在进入队列前校验旧 payload 的 extractionId，但 extractPageImages 会等待 pageImageExtractionQueue；等待期间另一个网页采集任务可能写入新的 extractedImages。旧续采随后仍用之前读取的 checkpoint 继续执行。此前事务仅在锁内取快照并保存新 payload，没有检查该快照是否仍是续采所依据的旧任务，形成 stale-write/任务覆盖风险。
- **修复**：从 resume message 将 expectedExistingExtractionId 穿过 extractPageImages 队列传入 runPageImageExtraction；共享 storage lock 内读取 extractedImages 快照后、写入前执行 compare-and-set 身份校验。若当前 extractionId 不等于预期值，返回 EXTRACT_TASK_CHANGED 并在任何 extractedImages 写入前失败；snapshot catch 保留该专用错误码。对源码所有 extractedImages 写入点做了复查，发现旧 gatherAllPages 路径直接 chrome.storage.local.set 绕过共享锁，已改为使用同一 JingSouGalleryQuality.withGalleryStorage(navigator.locks)；防止该分页功能与续采事务并发覆盖。普通新采集不传预期 ID，原有新任务行为不变；不更改存储键、权限、分页上限或来源/图片合并。
- **新增最小反例**：tests/page-image-extraction.cjs 在获取共享锁前模拟图库被另一任务替换；旧续采预期 resume-task-001，当前数据 newer-task-002。断言事务以 EXTRACT_TASK_CHANGED 拒绝、没有 set:extractedImages、新任务数据原样保留、诊断记录专用失败码。测试已写入远端，尚未执行。
- **验证与阻断**：通过 GitHub Contents API 将生产源码、长期回归测试与唯一活动台账顺序写入同一 PR 分支；没有可执行仓库工作树/本地 Node 命令执行能力。五项门禁 node tests/page-image-details.cjs、node tests/page-image-extraction.cjs、node tests/google-image-source-gallery-chain.cjs、node tests/cross-engine-source-provenance.cjs、python tests/ad-chromium-page-extraction.py 均本轮 NOT_RUN；最终源码/测试/台账 HEAD 6dc6a123a0511aba82379ac631121925d431120a 对应 Push Run 49961370075 completed/failure，但 Jobs API 返回 0 Job；PR event runs=[]。按 Skill V1.11.9 C2 / ANTI-FAIL-13 / ANTI-DELIVERY-08 分类 CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN，不是产品测试失败，也不记 PASS；不对相同零 Job 触发路径盲目重试。真实 Chrome、浏览器重启、并发任务切换、Windows 实机仍 NOT_RUN。
- **状态守恒**：PAGE-WEB-COLLECT-RESUME-01 为 SOURCE_PATCHED / REGRESSION_WIRED / NATIVE_CJS_NOT_RUN；PAGE-WEB-COLLECT-PAGINATION-01 与 DETAIL-01 不升级；I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS，27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO，R2-15/R2-16、UX/UI 与 Windows Host 门禁不变。PR 继续 OPEN / DRAFT / 未合并；TEST-ONLY，不打包、不标 Ready、不发布。
- **复盘**：旧门禁只测试进入事务前的 ID 有效，没有模拟排队窗口内任务替换，故未覆盖真实 stale-write 边界。新增长期反例锁定锁内快照必须与续采基准身份一致，避免仅在 message handler 预检的浅层保护再次通过。D1 清理无已核销且独立可清理对象；NEW_ANTI_PATTERN=NONE，复用现有 ANTI-FAIL 与 ANTI-DELIVERY 规则。


## 2026-12-17｜网页采集并发写入闭包与交付门禁复核

- **权威身份**：PR #102，分支 fix/v4-host-feedback-20261207，批次开始 HEAD 3360255a3f4342a2d29a3d4c35cc3fb919a8af25。实际写入顺序：gatherAllPages 锁内旧快照 CAS 修复 b6d6621a58e44e0555fd3869b43f11cb536d2686；对应回归断言 ec05b2feba06e74ab7f3549b5007ee4cd0faffaa；项目 AGENTS Skill 指针更新 e92696f24cf79a72cc0feb2044ef05a6c4ace7db。最终 PR HEAD e92696f24cf79a72cc0feb2044ef05a6c4ace7db；background.js Blob 64def32501dbd2746b997b6e1963822e939a755b；tests/page-image-extraction.cjs Blob 2e062eeec67b57556fe538a097406b6c0a6f0cab；AGENTS.md Blob 486e8d41ee4c7a6246887dddab1dc155cefe4fca。当前台账为本次最终提交之后继续更新。
- **继续审查的写入点**：对 background.js 全部包含 extractedImages 的 set/remove 写入位置做了逐点定位。writeGalleryTask / rollbackPendingGallery / tabs.onRemoved 清理使用 galleryWriteQueue 与 JingSouGalleryQuality.withGalleryStorage；runPageImageExtraction 的提交与 rollbackInLock 在同一 withStorageLock 回调内；gatherAllPages 是单独的网络采集路径，虽已改用共享锁，但此前只把 set 放进锁内，快照是在网络请求开始前无身份约束，故旧 gather 仍可能在网络抓取期间被新图库替换后覆盖。
- **根因与修复**：gatherAllPages 开始时读取 extractedImages 的存在状态和完整快照；网络抓取后进入共享锁，重新读取当前状态，按键排序的稳定 JSON 对比与初始快照做 CAS。存在状态或内容发生任何变化时抛出 GALLERY_TASK_CHANGED，拒绝写入；两个并发 gather 也只有首个基于相同基线成功，后续旧基线任务安全失败。新增 page-image-extraction.cjs 静态契约断言，确认起始快照、锁内比较及失败错误存在。原始图库未改变时维持原有写入行为和字段形态。
- **Skill / 反模式**：权威 Skill V1.11.9，main commit 9cf9509960799cb5d0280c24a4725c6d07441aa3，SKILL.md Blob a1e20205e0bedfa4c5b3d112bad7defaed4e3668；低效清单 Blob 3a34eeae3991a36e7d941f83bcd5ad274745432c；数据飞轮 V1.9.0 已读取。命中 ANTI-START-01/02/04/05/21/25（以当前远端 HEAD/唯一任务/源码差分/基线身份/唯一台账续接；不制作中间包）；ANTI-FAIL-03/06/19（根因 CAS、最小反例、零 Job 不误判）；交付检查 ANTI-DELIVERY-08/13/18/19。AGENTS.md 旧指针 V1.11.8 已更正为 V1.11.9；没有改动通用 Skill 本体。
- **验证边界**：本轮通过远端文件回读确认源码、测试和 AGENTS Blob；未取得仓库完整工作树，无法运行 Node/Playwright 或从干净 checkout 执行 tools/build_alpha.py。最终台账提交 HEAD 8ad488e8d9c26867e94db0e81b2512cd8b5229dc 对应 Push Run 49963184656 completed/failure，Jobs API 返回 []（0 Job），Artifacts API 返回 []（0 Artifact），无 runner/steps/logs；按 C2/ANTI-FAIL-19 记录 CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN，不归类产品测试失败，也不重复盲目重试。page-image-details.cjs、page-image-extraction.cjs、google-image-source-gallery-chain.cjs、cross-engine-source-provenance.cjs、ad-chromium-page-extraction.py 本轮均 NOT_RUN。
- **测试包交付判断**：用户请求本批最终产品化集成测试包；本轮不满足 ANTI-START-05、ANTI-DELIVERY-18/19 的交付条件。tools/build_alpha.py 要求固定 Git commit 的干净本地 checkout、完整 Git tree、baseline/r313、全部运行时依赖、版本身份和逐字节校验。本会话只有 GitHub 文件级读写能力，没有可运行 Git 工作树；无法证明包内 300+ runtime files 来自 FINAL_SOURCE_ID，也无法构建、解压回读、核验 ZIP CRC/SHA 和下载链接。不得用旧 Artifact、局部源码 ZIP 或伪造 sandbox 链接冒充安装测试包。保持 TEST-ONLY / ARTIFACT_BLOCKED / LINK_NOT_DELIVERED；不标 PR Ready、不合并、不发布。
- **状态守恒**：I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UI-01—07、UX、Windows Host 及三个网页采集父项均不核销。PR 仍 OPEN / DRAFT / 未合并。D1 无可安全清理对象；NEW_ANTI_PATTERN=NONE。

## 2026-12-18｜Codespaces 原生回归首轮结果与测试夹具修正

- **执行环境与基线**：用户在 Codespaces /workspaces/- 确认 checkout e5aa71f9cd0f3abe2c57bcfceec6dcf245d7166a（detached HEAD）。实际运行原生 Node v24.22.2 测试入口。
- **真实执行结果**：node tests/page-image-extraction.cjs 全部输出通过，含续采任务身份 CAS、分页 stale snapshot、来源页、超时与事务回滚场景；node tests/google-image-source-gallery-chain.cjs 为 10/10 PASS。node tests/page-image-details.cjs 在 assert.deepStrictEqual 比较 VM realm 返回数组与 Node realm 空数组时失败；结构同为 []，但跨 realm 原型不同。node tests/cross-engine-source-provenance.cjs 在 gallery resolver source boundary 断言失败：测试错误假设 getImageSourcePage 位于 getMaxUrlCandidates 之后，实际生产文件中 getImageSourcePage 位于 isImageHttpUrl 之前。两项目前均归类 TEST_HARNESS_FAILURE，不能记产品功能失败或 PASS。python tests/ad-chromium-page-extraction.py 的用户回传日志只显示测试标题，未提供退出码、结果或回到 shell 的提示，状态 UNKNOWN / NEEDS_RESULT，不记 PASS。
- **最小测试修正**：tests/page-image-details.cjs 对 VM realm 导出的候选数组使用 Array.from 归一到 Node realm 后再做严格内容断言，不改变生产逻辑或断言语义；提交 68b6b566af5ed0d264b1d6f91a02650d7d7b01f8，Blob 24a1ff858913bf9cf4065027719348f2453f67f1。tests/cross-engine-source-provenance.cjs 改为按函数名独立定位 getImageSourcePage，不再假设其相对位置；仍抽取真实生产 isImageHttpUrl 与 getImageSourcePage helper，不放宽域名拒绝断言；提交 9b838acd554f2837589534e4cbb903ae3d58f3fe，Blob 843bc98f90dbcd0b37150bd532e4a77f47d3a77f。
- **最新身份**：PR #102 HEAD 9b838acd554f2837589534e4cbb903ae3d58f3fe，PR OPEN / Draft / 未合并。以上测试修正尚未在 Codespaces 重跑；五项门禁仍未全绿，Chromium、打包与包身份校验未完成。
- **状态守恒**：网页采集分页/续采/详情父项不升级；I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UX/UI、Windows Host 状态不变。保持 TEST-ONLY，不打包、不标 Ready、不合并、不发布。
## 2026-12-18｜Chromium iframe 采集失败诊断接线

- **用户实测**：Chromium 页面采集测试在断言 iframe 图片 `/fixture-frame.png` 未进入 image_urls 时失败；返回列表含 data URI、lazy、picture、responsive srcset、Shadow DOM、OG、JSON-LD 候选，缺少 iframe 图片。此项归类 `IFRAME_EXTRACTION_REGRESSION_OR_FIXTURE_ENVIRONMENT / FAIL_NEEDS_ROOT_CAUSE`，不得记 PASS。
- **源码初查**：background.js 当前实现声明遍历 bounded open Shadow DOM 与 same-origin iframe documents，并以 `child.location.origin === location.origin` 检查同源，再以 child document baseURI 解析图片地址。现有失败日志不足以区分 iframe contentDocument/origin/baseURI 在 Chromium fixture 中的实际状态，暂不盲改生产采集器。
- **诊断补丁**：tests/ad-chromium-page-extraction.py 增加 SAME_ORIGIN_IFRAME_PROBE 输出，记录 top origin、frame src、child origin/URL/baseURI、图片 src/currentSrc/complete/naturalWidth，以确认失败发生在 DOM 可访问性、同源判定、URL 解析还是后续采集。提交 5993c331bb80e74b6cc4f7c43f1170e10c6f6f45，Blob 1d520f6ec9e385328e49f18e9f80409b1347d062。
- **下一验证点**：必须 checkout 最新分支 HEAD，先重跑已修正的 page-image-details 与 cross-engine-source-provenance 测试，再重跑 Chromium fixture 并回传 probe。不得沿用 e5aa71f9 的旧结果；当前尚未确认两项测试夹具修复是否通过，也未完成 iframe 根因闭环。
- **状态守恒**：网页采集分页/续采/详情父项、I01–I12、27 RAW、R2-15/R2-16、UX/UI 与 Windows Host 状态不变。PR 保持 OPEN / Draft / 未合并；TEST-ONLY，不打包、不标 Ready、不发布。
## 2026-12-18｜回归复测暴露的测试夹具根因与修正

- **用户实测基线**：checkout `4646faf45b52531403fe25a6da3a690c7b45a5f4`。测试 2 `page-image-extraction.cjs` PASS；测试 3 `google-image-source-gallery-chain.cjs` 10/10 PASS。测试 1 在 `gallery-hd-rules.js:185` 报 `require is not defined`；测试 4 仍在 source boundary 断言失败；测试 5 iframe 图片缺失。
- **根因 A（测试 1）**：HD rules VM fixture 没有注入测试已创建的 `JingSouGalleryQuality` 全局 API，导致生产模块的 Node/CommonJS fallback `require()` 在 VM 中被触发。测试沙箱现已注入同一 quality API，保持生产代码不变。提交 `8962c2dbdf03249b511347884680d55d51653955`，Blob `43ba47805b9a9a2ad32c05e31aef9513d0fb9c01`。
- **根因 B（测试 4）**：修正后仍遗留 `gallerySourceStart > galleryUrlEnd` 的函数物理顺序假设。生产 `getImageSourcePage` 实际位于 `isImageHttpUrl` 前面。断言现只分别验证两个函数区间完整有效，不要求顺序；抽取仍指向真实生产函数。提交 `cf3b88adc73a0f053407ea418a425442469d0b05`，Blob `4d717bbb9ccad5579019ed7473faced82a5cb2c1`。
- **根因 C（测试 5）**：fixture 使用 `srcdoc` iframe，Chromium 报告 child origin 为 `null`（opaque origin），虽然 baseURI 与父页相同；生产采集器有意只读取真实 same-origin frame，故拒绝该 frame 正确。测试错误地将 srcdoc 标为 same-origin。现改用同一 `https://lens.google.com` origin 下独立 `/offline-iframe-document` 文档，由本地 route 提供 HTML，验证真实 same-origin iframe，不放宽生产采集权限。保留 iframe 图片与背景图断言及 probe。提交 `089778149a44b1a7a168dacbc1bd53e01ec4943e`，Blob `b43274399a167848908340baa7fabfb119e051cd`。
- **状态**：以上三项均为测试夹具修正，尚未在 Codespaces 重跑。生产 iframe 采集逻辑未更改；不能据此声称 iframe 已 PASS。测试 2、3 通过状态仅对应用户已执行的 `4646faf` 源码版本。需要在最新分支 HEAD 上重跑全部五项后再判定。未打包，PR 继续 Draft / TEST-ONLY。
## 2026-12-18｜第二次复测：iframe 已进入真实同源路径，剩余两项测试夹具修正

- **实测 HEAD**：`de11335fdd7282474e7e0cdc865714a910521e25`。测试 2 PASS；测试 3 10/10 PASS；测试 4 4 groups PASS。测试 1 在共享详情页 `parentImageUrls` 断言处再次暴露 VM 跨 realm 数组比较；测试 5 已成功采集真实同源 iframe（probe 显示 childOrigin 与 topOrigin 均为 `https://lens.google.com`，frame 图片完整且 naturalWidth=1），随后在 `<picture>`/`srcset` 断言处失败。
- **测试 1 修正**：`parentImageUrls` 断言使用 `Array.from` 归一化 VM 数组，与此前同文件的跨 realm 处理一致。提交 `1d423cc918b548737c3b2b44b91fcde2379ea765`，Blob `d36d71bc72f442bc1f936abae10de6e352f1b48d`。
- **测试 5 修正**：Chromium 已将 `<picture>` 与 `srcset` 中实际选中的资源提升为 `img.currentSrc`，生产采集器正确将其作为实际图片 URL，而非重复列为独立 `originalCandidateUrls`。断言改为检查 `image_urls + candidate_urls`，继续要求两个资源均实际出现，不降低采集覆盖要求。提交 `500f2f289e3db35f30d6dbc9f9508c404f8d069d`，Blob `d3d2b76e1dab19956f1df92d8af25ce640fd2c27`。
- **尚未复测**：以上最新两项修改未在 Codespaces 执行。测试 5 的 iframe 与 shadow DOM 图片、lazy image 已通过到达后续断言的路径；picture/srcset 的新断言及后续背景图、metadata、隐私诊断断言仍待完整通过。生产代码本轮未修改。PR 仍 Draft / TEST-ONLY，不构建包。

## 2026-12-18｜第三次 Codespaces 复测：CSS 背景采集根因与最小修复

- **用户实测身份**：Codespaces 原生 Node v24.22.2 / Chromium，checkout 精确 HEAD `b5b070e97ec88e97deb766ad57c32222611c13ab`。测试 1 在前 8 个详情页场景通过后，于 `detailPages.map(...)` 数组断言再次触发跨 VM realm 原型不一致；测试 2 分页事务全场景 PASS；测试 3 Google 来源链 10/10 PASS；测试 4 跨引擎来源 4 groups PASS。测试 5 的真实 same-origin iframe probe 证明 frame 与顶层同源，iframe image 已进入后续断言；picture/srcset 两项已越过，随后失败于 Shadow DOM CSS 背景图缺失。
- **根因 A（测试夹具）**：`page-image-details.cjs` 对 VM realm 的 `detailPages.map()` 返回数组直接执行 Node `deepStrictEqual`，未归一化原型。改为 `Array.from(detailPages, mapper)`，保留 [3,3,3,3] 内容语义，不放宽断言。提交 `6f6a61ffbba48b1c6154266701796c58359ffae3`，测试 Blob `2d3a758834511b678049f5e8a51a8b7dcfb3978a`。
- **根因 B（生产实现）**：对照离线 Chromium fixture 与实际生产注入函数，`background.js` CSS 背景 URL 正则写成 `/url\\\\(...\\\\)/g`，实际匹配字面反斜杠而非 CSS 标准 `url(...)` token；因此普通 DOM、开放 Shadow DOM 和同源 iframe 中的 CSS 背景图片都会被漏采。将其修正为匹配 `url(...)` 的正则，不扩大 DOM 范围、不访问 closed shadow root/跨域 iframe、不改变 URL 安全过滤。提交 `d9d6a500df7a26bbca9455162185f7a3227f19e4`，background Blob `05732f50da61cda5c34b45ce61b77041d867bf4f`。
- **当前验证边界**：两个补丁已顺序写入同一 PR 分支；新产品/测试源码尚未在 Codespaces 复测。五项门禁中测试 2/3/4 的 PASS 仅对应旧实测 HEAD `b5b070e`，不可直接移植为新 HEAD 通过；测试 1/5 待新 HEAD 全量重跑。尚无同一 SHA 的 CI Job 证据、真实网页/Windows Chrome host 证据、安装包或包身份核验。
- **状态守恒**：唯一动态任务表已更新 PAGE-WEB-COLLECT-PAGINATION-01（CSS 背景 URL parser 修复，待复测）与 PAGE-WEB-COLLECT-DETAIL-01（VM 数组断言修复，待复测）；PAGE-WEB-COLLECT-RESUME-01 不因本轮变化升级。I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UI-01—07、UX 与 Windows Host 状态不变。PR #102 继续 OPEN / Draft / 未合并；TEST-ONLY，不打包、不标 Ready、不发布。
- **低效反模式复核**：按 Skill V1.11.9 ANTI-FAIL-03/06/19 与 ANTI-DELIVERY-18/19：用用户日志定位两个独立根因，不把测试 harness failure 混为产品失败；CSS 缺图经源码正则直接定位，避免再盲目改 DOM 遍历；先复测同一精确 SHA，再决定是否扩展范围。NEW_ANTI_PATTERN=NONE。


## 2026-12-18｜Codespaces 同一 SHA 五项原生门禁全部通过

- **唯一实测身份**：用户在 Codespaces `/workspaces/-` checkout 并确认 `aa8d4c5239b766a46836dbc90b85f3910b54e8df`，Node v24.22.2；五项命令均在该 SHA 执行，输出退出码均为 0。用户粘贴命令中 TEST2_EXIT 标签误写为 TEST5_EXIT，但测试 2 本身明确输出 `TOTAL 10 pagination policy/transaction scenarios PASS` 且退出码 0；后续 Chromium 测试实际输出 `TEST5_EXIT=0`，因此五项均有明确通过证据。
- **原生 Node 详情页**：`node tests/page-image-details.cjs` 13 个策略/事务场景全部 PASS，包含同源详情页关联、来源权限、重定向/登录挑战拒绝、遍历上限、共享详情页复用、候选上限、metadata-only 不建立父图关系、预算超时、源 tab 导航竞态和挂起提取清理。
- **原生 Node 分页事务**：`node tests/page-image-extraction.cjs` 10 组分页策略/事务场景 PASS，输出覆盖共享锁、读回/回滚、续采身份 CAS、分页 30 页边界、来源页、循环/跨域拒绝、超时 checkpoint、跨会话续采等注入场景。
- **Google 来源图库链**：`google-image-source-gallery-chain.cjs` 10/10 PASS，包含来源状态合并、拒绝搜索引擎结果 URL、图库链接校验、同引擎去重与保存/重开。
- **跨引擎来源**：`cross-engine-source-provenance.cjs` 4 groups PASS，覆盖 15 个引擎族的来源拒绝、同引擎去重及图库持久化回读。测试明确说明 fixture 为 synthetic，不代表实时 provider 页面。
- **原生 Chromium 端到端**：`python tests/ad-chromium-page-extraction.py` 退出码 0。真实同源 iframe probe 显示 childOrigin 与 topOrigin 同为 `https://lens.google.com`，iframe 图片完整且 naturalWidth=1；最终端到端断言 PASS，覆盖 inline/lazy/srcset/picture、CSS 背景、开放 Shadow DOM、same-origin iframe、OG/JSON-LD 低置信度候选、storage readback 与 exact gallery tab；八阶段诊断 PASS，诊断记录不含来源 URL/title/图片字节；离线 egress guard 仅允许本地 fixture host。
- **门禁结论**：五项原生门禁在同一 SHA 全部 PASS。此结论仅限离线/合成 fixtures 与原生 Node/Chromium 回归；不代表实时 Google/Bing/Yandex/Pinterest 等 provider 页面、真实分页网站、Windows Chrome Host、七界面视觉验收或正式安装包验收通过。
- **CI 与交付边界**：本次回读 PR #102 HEAD 仍为本 SHA，PR OPEN / Draft / 未合并。该 SHA 未发现 GitHub Push workflow runs/status checks；CI 仍 CI_NOT_EXECUTED。无 Windows Host / live provider / UI-01—07 实测、无 build archive identity / SHA / 安装包证据；不打包、不标 Ready、不合并、不发布。
- **状态守恒**：本轮仅把 PAGE-WEB-COLLECT-PAGINATION-01、PAGE-WEB-COLLECT-RESUME-01、GOOGLE-IMAGE-SOURCE-01、PAGE-WEB-COLLECT-DETAIL-01 的对应原生离线门禁更新为 PASS，不关闭父级实机验收。I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、UX、UI-01—07、Windows Host 状态不变。NEW_ANTI_PATTERN=NONE。


## 2026-12-18｜五项门禁后的 GitHub Actions 事件核验

- **测试源码身份**：五项原生 Node/Chromium 用户日志对应代码 SHA `aa8d4c5239b766a46836dbc90b85f3910b54e8df`。其后仅追加本动态台账文档提交 `d47f09c00934debffb9130b32a25ef918e340a87`；没有在五项实测后改动被测生产代码或测试代码。PR HEAD 当前为文档提交 `d47f09c`。
- **Actions 事件**：GitHub 返回 Push workflow Run `50271743248`，workflow `.github/workflows/main-v4-initial-admission.yml`，status=completed / conclusion=failure；进一步读取 Jobs 与 Artifacts 均为空数组（0 Jobs / 0 Artifacts），Combined Status 为空。按证据归类 `CI_NOT_EXECUTED / JOBS_EMPTY / NO_ARTIFACTS`，不能称为产品测试失败，也不能称为 CI PASS。
- **门禁结论**：五项原生门禁仍为同一被测代码 SHA 的 5/5 PASS；GitHub Actions 没有实际执行测试任务。PR #102 仍 OPEN / Draft / 未合并。不得因该空 Run 标记 CI 失败根因已定位为产品代码，也不得因此提前标 Ready。


## 2026-12-19｜Google / Bing 精确上传控件被跨域 iframe 探测阻断（VISUAL-EXACT-INPUT-SCOPE-01）

- **基线与身份**：PR #102，分支 `fix/v4-host-feedback-20261207`；修复前 HEAD `8bf7d1d8b18f220e882227e327db2865ea8664b8`。本批产品源码提交 `786c7b9e14c8114e77e10b8ed71b4ca31d0140e8`，测试提交/当前已回读 PR HEAD `7067d78bd3df76df42db389c1fb95e26e80151d2`。生产 Blob `adapters/visual-entry.js` = `5837f95ffa11f50f849304159334d73d643e1fb4`；测试 Blob `tests/main-v4-visual-entry-completeness.cjs` = `12ab5c3c6eec05dbb8fb7398ccb30505a7e3afc0`。
- **外部失败证据**：2026-12-19 Bug-chain 同任务中，Bing Visual 与 Google Lens 各报告 `fileInputs=1 / eligibleInputs=0 / rankedInputs=0 / handoffAttempted=0`；Google HK 对照链报告 `fileInputs=2 / eligibleInputs=1 / handoffAttempted=1 / fileInputAccepted=1` 并取得 89 个结果。用户 DOM 观察另确认 Bing `#sb_fileinput`、Google `name=encoded_image` 均存在且 enabled。上述 DOM 观察没有记录 iframe 数量，因此不能据此声称真实页面当时必然含跨域 iframe。
- **源码根因（STATIC_PROVEN；现场触发条件 UNVERIFIED）**：Google/Bing 走 `exactHostInput()` → `queryDeepSnapshot(..., frames=true)`。遍历遇到任意跨域 iframe 时记录 `frame-cross-origin`，令整个快照 `complete=false`；`exactHostInput()` 随即在匹配精确 host input 前返回 `incompleteProbe()`，把已发现的顶层精确 input 计为 raw file input，却将 eligible/ranked 置零。跨域 frame 本身仍不可访问，不能通过扩大权限或读取其 DOM 修复。该控制流能解释失败指标，但真实失败页是否命中此条件仍需现场新诊断确认。
- **实际修复**：仅当扫描不完整的唯一原因是 `frame-cross-origin`，且可访问 DOM 已发现精确 host input 时，允许继续对该候选执行既有唯一性与资格判断；新增 `excludedCrossOriginFrames` 计数并保留 `probeComplete=false` 诊断。若没有精确候选，或同时存在 frame unreadable、origin unreadable、selector/scope cap、query failure 等任一其他不完整原因，仍失败关闭。可访问的同源 iframe 继续参与唯一性判断；重复精确 input 仍 ambiguous；没有取消安全负面证据、disabled/capture、文件身份、tab/document/URL 绑定或 handoff 回执围栏。
- **回归资产**：扩展既有 `tests/main-v4-visual-entry-completeness.cjs`：修正夹具 root.origin（此前缺失导致所谓 same-origin iframe 实际被当成 cross-origin）；保留同源重复候选 ambiguous；新增“跨域 frame + 唯一顶层精确 input → input-ready”、无精确候选仍 ambiguous、跨域与 unreadable 混合仍 ambiguous，以及排除计数/不完整状态断言。测试源码已推送，但本轮未在原生 Node/Chromium 环境执行，状态 TEST_WIRED / NOT_RUN，不记 PASS。
- **预检/失败分类**：按 Skill V1.11.9 与 ANTI-START-21 复用现有 visual-entry completeness 测试和历史边界；ANTI-FAIL-06 命中（区分静态源码控制流与未确认的现场 iframe 条件），ANTI-FAIL-07/09 以正反例及旧安全边界补齐。此为单一 adapter 入口局部修复，不改变公共数据/权限/宿主契约；ANTI-START-23/ANTI-FAIL-17 未触发。NEW_ANTI_PATTERN=NONE。
- **未关闭验收**：原生 `node tests/main-v4-visual-entry-completeness.cjs`、`node tests/main-v4-visual-upload-recovery.cjs`、完整回归与当前 HEAD CI 均待执行状态回读；真实 Google/Bing 实机重试与现场 iframe 诊断 NOT_RUN。I01–I12 仍 7 PARTIAL / 5 OPEN / 0 PASS；27 RAW 仍 2 RAW_PASS / 25 RAW_NONZERO；R2-15/R2-16、七界面 UI-01—07 与 Windows Host 验收不变。TEST-ONLY；不打包、不标 Ready、不合并、不发布。


## 2026-12-19｜Yandex KZ 双入口契约测试断言过时（TEST-HARNESS-STALE-ASSERTION）

- **实测身份**：用户在 Codespaces 原生 Node v24.22.2 执行本轮矩阵/来源/图库/Lens 测试，HEAD 为 `2434744bd15051dbc13e853da3d5391e0b1078cd`。Yandex KZ 双入口契约测试在第 40 行失败，错误断言为 `background.includes('engine.id!=="yandex-kz"')`。
- **生产源码核验**：当前 `background.js`（Blob `05732f50da61cda5c34b45ce61b77041d867bf4f`）在 `runGuardedUpload` 路径中先执行 `if(engine.id==="yandex-kz") return runKzNativePickerHandoff(...)`，再进入通用 `chrome.scripting.executeScript(...)` 文件交接。该专用分支明确将 KZ 首页导向用户原生文件选择器；自动 data-URL 文件注入路径在该分支之后。 `adapters/upload-runtime.js`（Blob `a0e270d04904d380111a7381c460c9863fc0dcf8`）仍保留 `KZ_NATIVE_PICKER_MANUAL_ONLY` 失败关闭检查。
- **根因分类**：`TEST_HARNESS_FAILURE / STALE_SOURCE_STRING_ASSERTION`。旧测试绑定已替换的源码表达式，而不是验证实际控制流。现有证据不支持认定为 Yandex 首页自动注入产品回归。
- **最小测试修正**：测试改为定位 Yandex KZ 专用 `runKzNativePickerHandoff` 分支，并断言该分支出现在通用 `chrome.scripting.executeScript` 注入之前。没有删除首页手动操作要求，没有放宽入口身份、用户手势或 Windows 原生文件选择器边界。测试文件新 Blob/提交以 GitHub 回读为准；Codespaces 原生重跑尚未执行，状态 `PATCHED / NOT_RUN`。
- **验收边界**：此前同一 SHA 的目录矩阵、来源页、图库持久化、Lens 虚拟滚动及 Yandex 入口测试结果按各自实际输出保留；本项契约测试在修正后必须重跑。Yandex 实际网站上传和 Windows OS 原生选择器验收仍未完成。LIVE VERIFIED 仍为 0/105；I01–I12、27 RAW、R2-15/R2-16、七界面及 Windows Host 基线不变。PR #102 保持 OPEN / Draft / TEST-ONLY。


## 2026-12-19｜分页 next-link 探测共享 deadline 故障注入与 CI 身份回读（PAGE-WEB-COLLECT-PAGINATION-01）

- **源码/测试提交**：`083bfcc94f42fd5ac4455a5c57fccb46ebd0db77`；Tree `af5c4d04454a7f7be7bda239cfe5161db690ae98`。background.js Blob `0b7a92846842bfd827d1cdb8e50e5d86a5a95e9f`；tests/page-image-extraction.cjs Blob `4a96d4c2bb15e7f480fd7a870f234437bf307281`。
- **修复内容**：分页每页图片提取已有共享 deadline，但 next-link DOM probe 的 `chrome.scripting.executeScript` 未纳入预算。现将 probe 包入 `awaitPageImageBudget`；超时返回 partial，保留已完成页并清理临时 crawl tab。由于超时时未知下一页 URL，不生成 resume 凭证。
- **故障注入**：测试 harness 新增 executeScript 永不 resolve 的场景，要求 deadline 后仍能返回部分结果、临时 tab 被清理、未知 next URL 不开放续采。测试已接入现有 `tests/page-image-extraction.cjs`；本工具侧只完成源码/测试静态回读，Codespaces 原生 Node 尚未运行，状态 PATCHED / NOT_RUN。
- **CI 分类**：push Run `50476880608` 对应此 SHA，completed/failure，但 jobs=[]、artifacts=[]；PR event runs=[]，commit statuses=[]。分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不是产品测试失败或 PASS；不对同类 API-only 零 Job 路径原样重试。
- **下一步**：Codespaces checkout 本提交后执行 `node tests/page-image-extraction.cjs`，再执行 `node tests/page-image-details.cjs`、`node tests/google-image-source-gallery-chain.cjs`、`node tests/cross-engine-source-provenance.cjs`。失败按首个断言定位；通过只升级对应 CJS/Mock 层级，不升级真实网页或宿主验收。
- **状态守恒**：PAGE-WEB-COLLECT-PAGINATION-01 / PAGE-WEB-COLLECT-RESUME-01 / PAGE-WEB-COLLECT-DETAIL-01 仍未完成真实网页/跨会话浏览器验收；I01–I12、27 RAW、R2-15/R2-16、UI-01—07、Windows Host 不变。PR OPEN / Draft / TEST-ONLY，不打包、不标 Ready、不合并、不发布。


## 2026-12-19｜Google 来源状态在触屏图库卡片中始终可见（GOOGLE-IMAGE-SOURCE-01 增量）

- **基线**：PR #102 HEAD `d5d0e4f0d0a0076a8ca8bc866928b0cd7bc272b1`；本轮只读核验仓库 AGENTS.md、通用 Software Development Audit Skill V1.11.9（main commit `9cf9509960799cb5d0280c24a4725c6d07441aa3`）、并行编排 V1.8 与数据飞轮 V1.9.0。无真实子代理启动接口；本轮采用 SERIAL_ORCHESTRATION / SELF_REVIEW，不虚报 5 Agent。
- **截图与版本证据**：截图卡片显示“打开原图”，当前 HEAD 的图库源码按钮标签由 `makeLink(..., "原图")` 生成；运行版本/安装包身份未随截图提供，因此截图不能绑定到本 HEAD。现有来源状态组件位于图片角落操作层，卡片信息区没有稳定显示来源状态。
- **最小整改**：将来源链接/来源缺失状态移入始终可见的卡片信息行，保留同一 `getImageSourcePage` URL 校验、来源点击任务身份绑定及“Google 来源缺失”文案；从图片角落操作层移除重复来源入口。无来源或仅搜索结果/CDN URL 时仍显示缺失，不伪造发布者地址。
- **回归**：扩展既有 `tests/google-image-source-gallery-chain.cjs`，新增卡片信息区来源状态工厂正例、缺失反例及 provider URL 拒绝断言；目标测试预期 11 项。提交后需在 Codespaces 对精确 HEAD 运行原生 Node CJS 与受影响回归；当前尚未执行，不能标 PASS。
- **样式补齐**：`gallery.css` 为信息行来源链接、键盘焦点和缺失状态增加独立样式，避免原先仅适用于角落操作层的 `.image-action-unavailable` 规则失效。
- **本轮新增根因与修复（当前批次）**：Google DOM 解析原先仅在卡片恰好一张图片时收集卡片链接；多图卡片可能漏掉携带 imgrefurl 的来源包装链接。新增卡片链接有界收集：图片自身外层 anchor 作为直接 DOM 关联；多图卡片的兄弟包装链接必须以 imgurl 精确匹配当前图片候选，否则拒绝，避免把相邻图片来源串卡。新增 tests/google-image-source-gallery-chain.cjs 多图 A/B 对应、错配拒绝及单图直接链接正反例。
- **普通网页来源缺口**：普通网页 DOM collector 的图片行原先不附加当前网页 URL（只有 OG/JSON-LD 候选带 sourcePage），单页采集时 runPageImageExtraction 直接存 rows，因此图库可有图片却无来源。现在单页每行附加已验证的实际网页 URL 到 sourcePage/sourcePages，保留已存在的合法来源；多页合并也保留行内来源并聚合实际采集页 URL。tests/page-image-extraction.cjs 增加单页来源绑定回归，既有多页 sourcePages 断言继续覆盖多页关联。
- **保存重开与来源点击**：继续复用既有 writeGalleryTask/readGalleryTask 命名快照与活动 alias 双读回归，不重写来源合并；来源点击测试直接抽取生产 cardNavigationUrl/bindCardNavigation，核验点击前重读并打开当前有效发布者 URL。新增 Google 多图来源提取测试及来源点击测试已完成 V8 语法解析；尚未执行 Node CJS，因此生产 helper 行为仍 NOT_RUN。完整 Node CJS、原生 Chromium、真实 Google DOM、真实网页与触屏/Chrome 保存重开仍 NOT_RUN。

- **2026-12-19 当前 HEAD 复核增量**：PR HEAD 已前进至 `326f01f3fb1042d4a8b9cd9cbe293bedc92d1643`，复核该精确 HEAD 的 `background.js`、`gallery.js`、`gallery.css`、`page-image-details.js`、`manifest.json` 及 Google/网页提取测试。Google 多图来源匹配、错配拒绝、图库来源状态、点击前耐久回读、命名快照与活动 alias 保存/重开测试均已存在；普通网页单页来源绑定、多页 sourcePages 合并及分页恢复测试亦已存在。未重写已完成的来源合并和持久化逻辑。
- **本轮实际探针**：从 HEAD 的生产 `googleLinksForImage` / `googleSourcePage` 提取真实函数，在 V8 isolate + 最小 URL/DOM shim 执行 4/4：多图 A/B 精确来源匹配、错配兄弟来源拒绝、单图发布者链接保留。该探针只证明上述生产 helper 在夹具条件下的行为，不等于 Node CJS、真实 Google DOM 或浏览器实机通过。尝试直接调用原生 URL 全局失败（V8 isolate 未提供该全局），改用显式 URL shim；未把初次夹具形状不匹配计作产品失败。
- **本轮调用链审查**：Google 提取→publisherPageUrl→add/sourcePageStatus→同引擎去重/continuation→writeGalleryTask/readGalleryTask→getImageSourcePage/createCardSourceStatus→cardNavigationUrl/bindCardNavigation 的既有回归覆盖存在；普通网页采集→实际 source tab URL 绑定→分页 sourcePages→持久化的既有回归覆盖存在。完整 Node CJS、Chromium、真实网站、移动触屏仍 NOT_RUN；当前 HEAD PR event workflow runs=[]，CI_NOT_EXECUTED / NOT_RUN。
- **Android 后续适配阶段已纳入同一产品范围（尚未改 Manifest 或宣称兼容）**：优先以现有 MV3 Chromium 代码为主线，建立 Android Chromium 扩展宿主与 Firefox Android WebExtensions 两条兼容性评估；先核对 `service_worker`、`offscreen`、`tabGroups`、`nativeMessaging`、`sidePanel`/popup、tabs/windows/downloads/storage 等 API/Manifest 支持矩阵，再决定单包条件能力或独立 Firefox 构建。界面按手机端可选配置：底部/抽屉式操作、单列图库/紧凑双列、来源与原图状态常驻、触控目标尺寸、手势冲突、横竖屏与安全区、窄屏筛选/排序、长任务后台恢复。浏览器支持扩展与镜搜功能兼容分开验收；不以桌面缩放 CSS 代替实机。
- **Android 宿主路线依据**：Firefox Android 官方说明可从其 Add-ons 管理器安装扩展，但部分扩展不兼容；Kiwi 官方仓库已归档并声明 2025-01 后不再维护，不列为长期正式目标。Chromium Android 浏览器需逐一确认实际可安装扩展与 MV3 API，不能把 Edge/Canary 社区说明或桌面 Chromium API 表当作稳定宿主承诺。参考：Mozilla Android 安装说明、MDN API 差异说明、Kiwi 官方归档说明。
- **本轮状态与执行主体**：SERIAL_ORCHESTRATION / SELF_REVIEW；当前工具无真实子代理启动能力，未虚报 5 Agent。新增经验 NONE，复用 ANTI-START-01/02/04/07/08/09/11/15/18/21/23、ANTI-FAIL-01/03/06/07、ANTI-DELIVERY-01/13/18/19。原有 GOOGLE-IMAGE-SOURCE-01、SOURCE-PROVENANCE-CROSS-ENGINE-01、PAGE-WEB-COLLECT-PAGINATION-01、RESUME-01、DETAIL-01 均不核销；I01–I12、27 RAW、R2-15/R2-16、UI-01—07、Windows Host 状态不变；TEST-ONLY，不打包、不标 Ready、不合并、不发布。

- **状态边界**：GOOGLE-IMAGE-SOURCE-01、PAGE-WEB-COLLECT-PAGINATION-01、PAGE-WEB-COLLECT-RESUME-01、PAGE-WEB-COLLECT-DETAIL-01 不因本轮源码/夹具更新核销；I01–I12 7 PARTIAL / 5 OPEN / 0 PASS，27 RAW 2 RAW_PASS / 25 RAW_NONZERO，R2-15/R2-16、UI-01–07、Windows Host 保持原状态。TEST-ONLY；不打包、不标 Ready、不合并、不发布。
- **最终源码检查点**：当前提交 c3ecafee0678a472dd65287c200b20e60d8b3530；background.js Blob 07df455efb37b70e19f9ebe4162a596768bc7991，Google 来源测试 Blob 9f8f0b1ea4d25f3087862811fe6d7a9ec0ef7155，普通网页提取测试 Blob dc1800abe32f63e9798439a5cf36f2ff08e7c7bb。三份 JS/CJS 在工具侧 V8 语法解析通过；这不是原生 Node 执行。Push Run 50505156298 conclusion=failure、Jobs=0，PR event runs=[]，按 CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN 分类；不得归因源码测试失败或记为 PASS。
- **验收边界**：真实 Google 默认/HK/JP DOM、当前用户安装版本、触屏实机截图、来源链接点击及图库关闭重开仍 NOT_RUN。I01–I12、27 RAW、R2-15/R2-16、UI-01—07、Windows Host 基线不变；TEST-ONLY，不打包、不标 Ready、不合并、不发布。


## 2026-12-19｜并搜引擎统一运行管理器需求确认（INITIAL-ENGINE-RUN-MANAGER-01）

- 用户确认采用单一管理器控制全部并搜引擎；不是在各引擎适配器中分别实现控制。每个引擎需独立暂停、继续、重试和查看状态；管理器统一维护任务队列、并发上限、自动补位、优先级、状态和异常隔离。
- **范围调整**：用户明确取消 Android 浏览器适配；从当前开发与验收范围移除，不修改 Manifest、不宣称 Android 兼容。此前 Android 讨论仅保留为历史记录，不作为当前待办。
- **路线比较（ANTI-START-20/23）**：A）扩展现有 `adaptive-search-scheduler.js` 并吸收/整合 `gallery-retry-queue.js` 的引擎任务控制，保留 `queueSearchUpload` 的底层文件交接互斥；B）新增第二套全新调度器同时并行管理初次搜索与重试，存在双状态/双队列和任务归属分裂风险；C）保留两个调度器并增加跨调度 semaphore，仍会产生双 UI、双状态和控制优先级冲突。选择 A：复用现有调度与健康证据，最小扩展为统一管理器；在证明全部入口迁移与回归前，不删除旧模块或旧测试。
- **关键安全边界**：暂停为协作式暂停，在站点 API/文件交接/DOM 采集等不可安全中断操作抵达检查点后挂起；挂起释放管理器并发槽，继续时重新排队取得槽位。已提交的网页动作不能声称撤销；重试不删除旧结果，所有回执绑定 `taskId + createdAt/generation + engineId`，旧任务迟到回执不得覆盖新任务。服务工作线程重启后不自动重放网络任务，按现有恢复契约标记 interrupted，需用户明确继续/重试。
- **预检**：仓库 AGENTS.md Blob `486e8d41ee4c7a6246887dddab1dc155cefe4fca`；Software Development Audit Skill V1.11.9 main commit `9cf9509960799cb5d0280c24a4725c6d07441aa3` / SKILL Blob `a1e20205e0bedfa4c5b3d112bad7defaed4e3668`；避坑清单 V1.8.4 已读取。命中 ANTI-START-20/23（共享调度核心/高影响选型），路线比较已完成；复用 ANTI-START-21、ANTI-FAIL-06/07/09/17/18/19、ANTI-DELIVERY-01/08/13/18/19。源码尚未修改；STRATEGY_READY 仅限进入统一管理器实现，不代表验收通过。
- **执行主体与限制**：当前可用工具没有真实子代理启动能力（ALL_TOOLS 无 Agent/Subagent/Spawn 工具）；因此不能声称启动 5 个子代理。本轮使用并行 GitHub 只读文件获取与单模型多支线自审，执行标记 `SERIAL_ORCHESTRATION / SELF_REVIEW`。若后续环境提供真实子代理，将按不重叠写集和公共契约先行原则最多并行启动 5 个。
- **验收状态**：本记录仅登记需求、范围与路线，不修改产品源码、不将既有测试状态升级。`SOURCE_NOT_PATCHED / NATIVE_TEST_NOT_RUN / CI_NOT_RUN / HOST_NOT_RUN`；PR #102 维持 OPEN / Draft / 未合并、TEST-ONLY。


## 2026-12-19｜统一并搜管理器调度规则补充确认（INITIAL-ENGINE-RUN-MANAGER-01）

用户进一步明确，管理器必须同时支持以下策略，而不是只有静态 FIFO + 固定并发：

1. **自动调度**：某引擎完成/释放槽位后，管理器按当前有效优先级自动选择下一个可运行引擎补位。
2. **手动调度**：用户可指定引擎优先级与启动顺序；手动顺序在当前任务中优先于默认风险排序，但不得突破全局并发、域限流或资源保护约束。
3. **失败调度**：失败只影响该引擎；其它引擎继续。重试只重启目标引擎的新 attempt/generation，不重放其它引擎，也不清除已采结果；重试需退避/限次，避免失败引擎占槽或形成无限重试。
4. **资源保护**：允许用户设定最大并发数（上限配置）；管理器依据运行状态、浏览器负载可观测信号、超时、429/限流、导航失败等证据动态选择实际并发，自动降载/恢复。资源信号不可观测时采用保守上限，不猜测浏览器 CPU/内存。不能用单一超时把所有引擎统一降级；需区分站点限流、导航超时、浏览器整体拥塞和用户主动暂停。
5. **搜索任务隔离**：每个引擎独立 task/attempt 状态机。暂停目标引擎仅在安全检查点协作挂起并释放槽位；其它引擎及其已完成结果不受影响。已完成引擎状态保持终态；暂停/重试不回滚已完成数据。
6. **并发语义**：用户设置的是最大并发上限，不是强制同时跑满的固定数量。系统按当前搜索状态和资源反馈计算有效并发，空槽有合格队列任务时自动补位；若系统判定应降载，则可低于用户上限运行。
7. **单一管理器边界**：所有运行控制 UI 和调度策略集中在管理器；引擎适配器只执行搜索并报告阶段/结果/可取消检查点，不持有独立队列或并发设置。保留上传文件交接互斥作为底层资源锁，不把它误当成另一套引擎调度器。

验收必须覆盖：手动优先级胜过默认队列但不越过硬约束；完成自动补位；目标引擎暂停后其它引擎继续并释放槽位；单引擎失败与重试隔离；429/超时导致动态降载及健康窗口后恢复；用户最大并发上限即时生效；旧 attempt 迟到回执无法污染新 attempt；浏览器负载不可观测时安全回退。当前仅为需求补充，产品源码尚未修改，原生 Node/Chromium、CI、真实站点与 Windows Host 验收状态不升级。


### 2026-12-19｜统一并搜管理器第一阶段源码集成

- 扩展现有 `adaptive-search-scheduler.js`，新增 `managedConcurrency` 与 `runManaged`；`background.js` 将初次普通直搜和图片上传从两个并行通道迁移到同一个全局任务池。
- 最大并发读取 `searchMaxConcurrency`（1–6，默认 3）；初始有效并发取配置最大值与同浏览器已验证健康上限的较小值。连续正向命中逐步加一，拥塞证据立即降一；释放槽位后自动补位；相同 hostname 的直搜与上传共用域锁。
- 保留 `queueSearchUpload` 底层文件交接锁。未完成：最大并发 UI、手动顺序 UI、引擎独立暂停/继续/重试及安全检查点、图库重搜队列迁移、浏览器负载指标、自定义引擎统一、MV3 worker 中断恢复。
- 本轮源码完成静态检查；原生 Node/CJS、Chromium、真实网站、CI、Windows Host 均 NOT_RUN。状态 `SOURCE_PATCHED / STATIC_REVIEW_ONLY / NATIVE_TEST_NOT_RUN / CI_NOT_RUN / HOST_NOT_RUN`。
- 执行主体 `SERIAL_ORCHESTRATION / SELF_REVIEW`；当前工具没有真实子代理启动能力。


### 2026-12-19｜最大并发设置与手动顺序接入

- 设置页新增“并搜最大并发数”1–6，默认 3，保存至 `searchMaxConcurrency`；后台任务池每次新建任务读取该上限，动态有效并发不超过配置值。
- 初次任务池按主面板提交的引擎数组保留顺序，避免健康风险排序覆盖用户已设置的反向搜图顺序；直搜与上传混合任务按同一数组进入队列，仍受全局槽位及 hostname 硬约束。
- 现有拖动排序 UI 只覆盖反向搜图；关键词/设计引擎的独立优先级/拖动 UI 尚未完成。服务端队列现支持 priority 字段，但当前生产入口未暴露独立 priority 配置。
- 原生 Node/CJS、Chromium、CI、真实网站、Windows Host 均 NOT_RUN。


### 2026-12-19｜运行中最大并发上限动态生效

- 统一管理器在每次补位前读取当前配置快照；设置页修改 `searchMaxConcurrency` 后，后台监听存储变更并更新正在运行的管理器上限。降低上限不会中断已执行中的不可取消浏览器动作，但会阻止后续补位直至活动数回落；提高上限仍受当前自适应有效并发与健康反馈控制。
- 新增测试覆盖运行期间从 3 降至 1 时不再启动新任务；测试尚未在原生 Node 执行。


### 2026-12-19｜台账状态更正

- 最大并发设置 UI 已在 `options.html/options.js` 接入，运行中上限变更也已接入后台管理器监听；将任务状态从“UI 未接入”更正为 `MAX_CONCURRENCY_UI_WIRED / ACTIVE_LIMIT_UPDATES_WIRED`。
- 统一管理器测试文件当前包含 6 个断言组，修正测试汇总行以匹配实际覆盖数；仍为 `TEST_SOURCE_ADDED / NATIVE_TEST_NOT_RUN`，未将断言写入等同于测试通过。


### 2026-12-19｜调度器动态上限钩子位置修正（SELF_REVIEW_FINDING）

- V8 isolate 运行新增动态上限测试时发现，动态上限读取钩子被插入旧 `runProgressive` 而非新 `runManaged`，会导致旧函数引用未定义变量，且新管理器无法响应运行中降载。
- 已将钩子移动到 `runManaged.pump` 内，旧 `runProgressive` 保持原逻辑；需重跑完整 V8 测试与原生 Node CJS。此前动态上限测试失败属于本轮实现缺陷，未记 PASS。


### 2026-12-19｜统一调度核心 V8 行为探针回归

- **精确源码身份**：PR #102 HEAD `a456f90af157078158bd3d62e13442dfd667eeed`；`adaptive-search-scheduler.js` Blob `b96b21e8187725b130ac075f236f737f878eb8b4`。
- **第一组 6 项 V8 isolate 行为探针 PASS**：最大并发配置归一化/硬上限；直搜与上传共享全局槽；完成自动补位；手动 priority 排序；运行中最大并发由 3 降至 1 后阻止新任务补位；同域锁阻止同 host 并发。
- **第二组 4 项 V8 isolate 行为探针 PASS**：旧 `runProgressive` API 兼容；连续健康窗口后逐步恢复并发；单引擎 429 失败被分类为拥塞且其它引擎继续；task 当前性失效后跳过尚未启动的任务。
- **边界**：以上为从当前 HEAD 读取的生产调度器在 V8 isolate 中的纯逻辑行为探针，不是仓库 CJS 原生命令、浏览器 Chromium、真实站点、CI 或 Windows Host 验收。原生 `node tests/engine-run-manager.cjs` 仍待执行。
- **自审纠错**：V8 首次动态上限测试发现钩子曾落在旧 `runProgressive`，已在本 HEAD 移除旧函数中的错误引用并准确放入 `runManaged.pump`；随后旧 API 兼容探针通过。首次失败保留为修复证据，不计入通过数。


### 2026-12-19｜后台脚本语法门禁发现并修正转义缺陷

- 对精确 HEAD 执行 V8 语法解析时，发现新改动中的浏览器 UA 正则误写成双反斜杠，导致 `background.js` SyntaxError: Unexpected token '.'；基线版本同一解析器通过，确认是本轮新增差异引入。
- 已将 Edge/Chrome UA 正则恢复为单反斜杠；修正后的完整后台脚本待重新执行语法解析。此为静态语法门禁，不替代原生 Node/Chrome。


### 2026-12-19｜修正后语法回归与当前源码身份

- 当前 HEAD `4fa8baf8f00104fd16556f68cfea4c5064e9c895` 的 `background.js` Blob `13341f08b15c1ab34fd64c42a86485b52cb91ce8`、`adaptive-search-scheduler.js` Blob `b96b21e8187725b130ac075f236f737f878eb8b4`、`options.js` Blob `4632f9f731e3a27b2220adf7b45882558d802a62`、`tests/engine-run-manager.cjs` Blob `4f219569b839615c72bbb7e928a2d8ccef10e5f7` 均通过 V8 `new Function` 语法解析。
- PR #102 当前仍 OPEN / Draft / 未合并；该 HEAD 的 PR workflow runs=[]，combined statuses=[]，CI 记为 `NOT_RUN`，不把零 Job/零 Run 记为通过。
- 原生 Node CJS、Chromium、真实站点与 Windows Host 仍未执行。


### 2026-12-19｜补充统一管理器故障与兼容探针

在同一生产调度器 Blob `b96b21e8187725b130ac075f236f737f878eb8b4` 上继续执行 4 项 V8 isolate 行为探针并通过：
1. 旧 `runProgressive` API 仍可运行；
2. 连续健康窗口将有效并发从 1 逐步恢复至 3；
3. 单引擎抛出 429/限流错误时被识别为 congestion，其他引擎仍完成；
4. 任务 current fence 失效后，尚未启动的任务被跳过。
累计 V8 行为探针 14 项 PASS；仍不代表仓库 CJS 原生执行。


## 2026-12-20｜双通道并发配额与统一公平调度集中批次

- **提交检查点**：产品源码提交 `3740410bd408ef1b4272f702987e17b89d14a775` / Tree `da0d63c50a52912ee489f446274992b5840ff246`。PR 保持 OPEN / Draft / 未合并。

- **基线**：PR #102，`fix/v4-host-feedback-20261207`，修复前 HEAD `a05c2490a54aaffbe54e61b5c959e823ab1d69e1`；`adaptive-search-scheduler.js` `b96b21e8187725b130ac075f236f737f878eb8b4`、`background.js` `13341f08b15c1ab34fd64c42a86485b52cb91ce8`、`options.html` `546f1bee95656b40577d53673ad9af53e1343354`、`options.js` `4632f9f731e3a27b2220adf7b45882558d802a62`、`tests/engine-run-manager.cjs` `4f219569b839615c72bbb7e928a2d8ccef10e5f7`。PR 仍 Draft/TEST-ONLY。
- **源码整改**：统一调度器新增全局上限与 keyword/upload 各自上限；默认值为全局4、关键词3、图片上传1。只有 storage 中不存在旧 `searchMaxConcurrency` 时才回退4，已有用户值保持不变。设置页新增三项独立配置；运行中监听三个键变化，降低上限不取消已运行网络操作，只阻止超额补位。
- **调度语义**：队列选择跳过当前类型已满或同域锁占用的任务，避免 FIFO 队头阻塞；显式 priority 高于公平平局，等待 aging 与跨类型轮转避免同优先级持续关键词任务饿死上传。类别 congestion 只降低对应类别 adaptive cap；只有明确 `globalCongestion` 观察才降低全局 cap。保留 hostname 锁、任务 current fence、`queueSearchUpload` 上传文件交接互斥。
- **健康证据**：既有同浏览器直搜证据只作为关键词通道初始自适应 cap，不再把关键词风险压低误用为全局并发；健康结果逐步恢复到用户配置的类别上限。
- **回归资产**：扩充 `tests/engine-run-manager.cjs`，覆盖两类配额与总上限、上传队列饱和时关键词越过、持续关键词下上传公平机会、显式优先级、运行时类别/全局降限、类别拥塞隔离、全局拥塞、同域锁、任务代次围栏与完成结果保留。生产 scheduler Blob `ae56be453b58cd2055c9d83706654c90a941b073` 上执行 11 项新增 V8 行为探针 11/11 PASS；另执行旧 `runProgressive` 兼容、429 分类、限流 helper 与默认/上限规范化 4 项，合计本轮 V8 行为探针 15/15 PASS。`adaptive-search-scheduler.js`、`background.js`、`options.js`、测试 CJS 的 V8 `new Function` 语法解析 4/4 PASS。测试文件尚未在原生 Node 运行。
- **源码身份**：`adaptive-search-scheduler.js` Blob `ae56be453b58cd2055c9d83706654c90a941b073`；`background.js` Blob `80e4dc94c81e72ae2fd908b79857edc58f51aee9`；`options.html` Blob `7cf780d082762257244fe548ed9eba665a05ea4c`；`options.js` Blob `8453ba037435ed943ffc663944f54c61fb2d90fe`；`tests/engine-run-manager.cjs` Blob `c413840ac9106dcb5e17e81bd52decb3b490cb46`。
- **验证边界**：V8 运行时行为探针 15/15 PASS；四个 JS/CJS 文件 V8 `new Function` 语法解析 4/4 PASS。以上均为工具侧 V8 isolate，不是原生 Node CJS、CI、Chromium、真实网站或 Windows Host 验收。产品源码提交 `3740410bd408ef1b4272f702987e17b89d14a775` 的 PR workflow runs=[]、combined statuses=[]；按当前证据标记 CI_NOT_RUN，不把空结果记 PASS。
- **二次探针发现并修正**：新增设置即时唤醒探针先后暴露两处遗漏：`registerWake` 参数虽已接入后台调用，但调度器未真正注册 pump 回调；补上后，探针又发现用户提高类别上限时 adaptive ceiling 仍被旧值钳制。现已同时修正 wake 注册和动态上调逻辑：配置上调时提高该类 adaptive ceiling 并立即 pump；配置下调时只收紧 ceiling，不取消 active 网络操作。失败与修正过程保留，不将首次失败覆盖成通过。
- **未完成**：图库右键重试队列尚未迁入；独立暂停/继续/重试 UI 未完成；Native Node、CI、Windows/Chromium/真实站点均 NOT_RUN；保持 TEST-ONLY，不打包、不合并、不发布。

- **本轮补充（2026-12-20）**：MV3 worker 启动恢复图库任务时，先将仍处于 running/searching/pending/continuing 的引擎标记为 interrupted 并保留已提交图片；现将该状态同步写入现有 persistent-task-queue.js 的脱敏 advisory index（gallery:<taskId>），不保存 URL、搜索词、图片字节或上传载荷，也不触发网络重放。galleryInput() 将 worker-owned running 统一映射为 interrupted + requiresUserAction，避免生成缺少 worker lease 的非法 running index。新增 tests/gallery-retry-queue.cjs 断言覆盖中断索引、显式用户恢复门槛和已完成计数；仅增加测试源码，未执行原生 Node，记 TEST_SOURCE_ADDED / NATIVE_NODE_NOT_RUN。图库执行仍由本地 FIFO 排队，本轮没有宣称完成 Gallery Retry 全量迁移；safePoint 仍未接入真实执行器，检查点仍为内存态。


## 2026-12-20｜图库恢复索引未知/排队状态失败关闭（GALLERY-RETRY-RECOVERY-STATE-01）

- **根因**：worker 重启恢复只把 `searching/pending/continuing` 映射为 interrupted；其他非终态（例如 queued）或未来新增/未知状态可能原样留在图库快照。`galleryInput()` 只检查 `running/interrupted`，因此 `running=false` 且状态未识别时可能错误写入 `done` advisory index，掩盖待处理任务。
- **源码修复**：`background.js` 对非终态/未知引擎状态统一失败关闭为 `interrupted`，保留已提交图片并要求人工继续；`persistent-task-queue.js` 以明确终态 allowlist 判定，任何未知或非终态均生成 `interrupted + requiresUserAction`。明确终态 `done/success/partial/no-results/failed/cancelled/skipped` 不触发网络重放。索引仍为脱敏 advisory，不自动重放网络请求。
- **回归源码**：`tests/gallery-retry-queue.cjs` 新增 queued、unknown-state 和 terminal-failed 三个反例断言；测试文件输出计数更新为 10/10。此为测试源码变更，尚未执行原生 Node/CI，不能记 PASS。
- **状态边界**：本修复只收紧 MV3 重启后的状态识别，不等于 Gallery Retry 迁入 global manager；图库 FIFO、manager safePoint adapter 接入、持久 checkpoint 和 Windows/真实网页验收仍未完成。PR #102 保持 OPEN/Draft/未合并，TEST-ONLY。


## 2026-12-20｜全局调度器未知任务身份失败关闭（GLOBAL-MANAGER-TASK-FENCE-01）

- **根因**：`createGlobalManager.isTaskCurrent(taskId,generation)` 在 task map 中找不到对应任务时返回 `true`（`!t` 分支）。该行为把不存在/已清理/错误代次的 manager task identity 当作当前任务，削弱调用方的代次围栏；虽然当前主要调用路径在 enqueue 后执行，但缺失身份不应默认授权。
- **源码修复**：仅当精确 taskId+generation 已登记、未取消且外部 current fence 明确返回 `true` 时，`isTaskCurrent` 才返回 true。未知、缺失、已取消任务一律 false；不改变任务提交、调度优先级或取消语义。
- **回归源码**：`tests/global-search-task-manager.cjs` 增加未登记 taskId/generation 反例，并将源码输出计数更新为 9/9。测试尚未原生 Node 执行。
- **验收边界**：这是全局 manager identity fence 加固；图库 FIFO 仍未迁入 manager group task，safePoint 仍未接入 Gallery Retry 的真实 adapter。未改变任何 Windows/真实站点验收状态。


## 2026-12-20｜图库 FIFO 代次隔离与暂停状态隔离（GALLERY-RETRY-GENERATION-ISOLATION-01）

- **根因**：`gallery-retry-queue.js` 仅以 taskId 为队列 Map key，后续 enqueue 会覆盖队列 generation；相同 taskId 被复用到新 createdAt 时，新代次可能排在旧代次 FIFO 后，旧代次的 pausedTasks 也可能暂停新代次。各 entry 的 current fence 能跳过旧项，但无法阻止旧活动请求占住 FIFO，导致新代次重搜被旧任务拖延。
- **源码修复**：队列按 taskId+generation 独立建组；队列清理按内部 key 精确删除；pause/resume/cancel/cancelPending/waitForIdle/snapshot 支持精确 generation，保留旧 taskId-only 调用兼容。图库 UI 的状态渲染与控制入口均传入当前 createdAt，避免控制错代次。
- **回归源码**：新增同 taskId 不同 generation 并行隔离，以及旧代次暂停不影响新代次的反例。测试源码计数更新为 11/11；尚未原生 Node 执行。
- **边界**：此修复解决本地 FIFO 的代次串扰，不等于 FIFO 已迁入 global manager；真实 adapter safePoint、跨 worker 执行续接仍未完成。


- **本条复测补充**：第一次 V8 执行 generation-isolation 新逻辑发现 `enqueue()` 中两个遗留局部变量引用（旧 `key` 标识符）会触发 ReferenceError；保留该首次失败并立即修正为 queueId/identityKey。修正后再执行生产模块行为探针，不把首次失败覆盖为通过。


## 2026-12-20｜图库代次隔离与全局任务身份围栏复核证据（本批次收口记录）

- **最终源码检查点**：本记录写入前 HEAD `9d20aaabca78cf09b2bf6403eb9a8ee79424d4cf`；其前序检查点包括 `817e2804f55951977adea8d6db5d1c95d2d73925`（manager identity fence）、`0f5bfbf47bd11a935df0aaaee11d0ac821d43aa5`（generation-scoped gallery queue）、`0fee31958e4f92aae6bc9be41cbd336632c5799a`（queue key 修正）及 `9d20aaabca78cf09b2bf6403eb9a8ee79424d4cf`（遗留 key 引用修正）。
- **生产模块 V8 行为复核**：从精确 HEAD 读取 `gallery-retry-queue.js` 并执行：新代次不等待旧代次活动 FIFO、旧代次仍可独立等待、两个代次快照互不串扰、旧代次 pause 不影响新代次，4/4 PASS。另从精确 HEAD 读取 `adaptive-search-scheduler.js` 并执行未知 task identity、正确 task identity、错误 generation 三类 fence 行为，4/4 PASS（其中完成后仍登记的任务按其外部 current fence 判断，符合当前实现语义）。这些是工具侧 V8 isolate 生产模块探针，不是原生 Node CJS。
- **语法回归**：`background.js`、`persistent-task-queue.js`、`adaptive-search-scheduler.js`、`gallery.js`、`gallery-retry-queue.js`、`tests/gallery-retry-queue.cjs`、`tests/global-search-task-manager.cjs` 精确 HEAD V8 `new Function` 语法解析 7/7 PASS。
- **首次失败保留**：generation-scoped queue 首次 V8 运行发现遗留局部变量 `key` 引用导致 `ReferenceError`；随后修正为 `queueId/identityKey`，并再次执行生产模块行为探针 4/4 PASS。首次失败未抹除。
- **CI**：精确 HEAD `9d20aaabca78cf09b2bf6403eb9a8ee79424d4cf` Push Run `50557887566` completed/failure，但 jobs endpoint `total_count=0`、`jobs=[]`；分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不是测试步骤失败，不重复制造相同零 Job 触发。
- **仍未关闭的真实边界**：原生 Node 两份 CJS 未执行；Gallery Retry 仍保留本地 generation-scoped FIFO，尚未整体改为一个 manager group task；真实 adapter 未调用 manager safePoint，因此不宣称可在 active retry 的任意网络阶段安全 checkpoint；manager checkpoint 仍内存态，不能承诺跨 MV3 worker restart 自动续接。PR #102 继续 OPEN/Draft/TEST-ONLY。


## 2026-12-20｜图库复合队列键无碰撞与代次暂停清理（GALLERY-RETRY-QUEUE-KEY-02）

- **根因**：taskId 与 generation 通过可出现在 taskId 中的文本分隔符拼接，理论上可构造复合键碰撞；同时 generation-scoped cancel 清理暂停标记时也删除 taskId-only 兼容标记，可能解除同 taskId 其他代次的 legacy pause。
- **源码修复**：复合键改为 `JSON.stringify([String(taskId), Number(generation)])`，结构化编码避免分隔符歧义；generation-scoped cancel/cancelPending 只清理精确代次暂停键，仅旧式 taskId-only 调用才清理 legacy pause 标记。
- **回归源码**：增加含分隔符样式文本的 taskId 组合键隔离断言；测试源码计数更新为 12/12。测试尚未原生 Node 执行。


## 2026-12-20｜图库队列 current fence 异常不再卡死 FIFO（GALLERY-RETRY-FENCE-THROW-01）

- **根因**：`gallery-retry-queue.js` 在 pump 中直接调用 `entry.isCurrent()`，且调用位于执行器 try/catch 之外。若任务/图库状态读取异常，pump 会提前退出；`q.active` 与 known identity 未清理，队列可能永久处于 active/running 不一致状态，后续引擎无法推进，waitForIdle 也可能悬挂。
- **源码修复**：current fence 调用改为异常安全且严格要求返回 `true`；抛错或非 true 一律 fail-closed 跳过当前 entry，记录有限长度错误信息，并继续处理后续队列项。清理 active/known 后可正常进入 idle。
- **回归源码**：新增 fence 抛错后后续引擎仍运行、异常原因可观测、队列最终 idle 的回归断言；测试源码计数更新为 13/13。尚未原生 Node 执行。


## 2026-12-20｜Manager task-level safePoint 回归契约补齐（INITIAL-ENGINE-RUN-MANAGER-01）

- **基线**：PR #102 / `fix/v4-host-feedback-20261207`，修改前 HEAD `4785838616b213112b9c7902892a2c87ee7bf33f`；PR OPEN / Draft / 未合并。
- **根因/缺口**：既有 safePoint 测试只覆盖单引擎 pauseEngine；manager 同时公开 task-level pause/resume，缺少活动任务在 task pause 状态下到达 adapter safePoint 后释放全局槽位、保持 task.paused 并 park checkpoint、resume 后恢复的独立反例。task-level pause 不设置 job.paused 标记，而是由 task.paused 阻止 pump；断言必须检查 task 状态，不能错误复用 engine-level pending job.paused 断言。
- **修改**：仅扩展现有 `tests/global-search-task-manager.cjs`，新增 task-level active safePoint 测试：活动 job 在 gate 后调用 safePoint，断言活动槽位释放、task snapshot 保持 paused、pending job 仍在队列，resume 后再次调用 run 并收到 checkpoint。将测试源码计数由 9/9 更新为 10/10；未改生产调度器行为。
- **验证边界**：测试源码与台账更新；原生 Node 执行 NOT_RUN，CI/真实 adapter/Windows Host NOT_RUN。此测试验证 manager task-level 协议，不证明 Gallery Retry adapter 已接入 safePoint，也不证明 checkpoint 可跨 MV3 worker 重启。
- **状态**：INITIAL-ENGINE-RUN-MANAGER-01 继续 OPEN；Gallery Retry 本地 FIFO 仍保留，safePoint adapter 接入、持久 checkpoint、跨 worker 恢复均未关闭。TEST-ONLY；不打包、不标 Ready、不合并、不发布。


## 2026-12-20｜Gallery Retry 启动窗口取消竞态修复

- **基线**：`8605d5647c2fa363a38e00789cf54b3a1ee08cca`；PR #102 保持 OPEN / Draft。
- **问题**：Gallery Retry UI 可在队列活动项已启动、background 的 `retryGalleryEngineOnce` 尚未完成 recovery/manager 注册时发出取消。旧 handler 先查 manager map，找不到即返回 `RETRY_NOT_ACTIVE`，并未设置取消 fence；稍后注册的 manager task 因而可能继续派发网络动作。
- **修复**：取消 handler 现在先将 task/generation/engine 复合 retryKey 写入 `cancelledGalleryRetryKeys`，再查 manager map。若尚未注册，明确返回 `starting:true` 的已接受取消；后续重试入口在执行前检查 fence，阻止派发。若 manager 已注册，仍通过 manager cooperative cancel 停止活动项。
- **回归契约**：在现有 `tests/main-v4-retry-final-write-fence.cjs` 中调用生产 helper `markGalleryRetryCancelled`，分别验证 manager 尚未注册和已注册两种状态均先安装取消 fence；handler 不再把 startup race 误报为 RETRY_NOT_ACTIVE。
- **边界**：这是源码与测试契约修复；原生 Node 执行、完整 retry race runtime、Chrome 实机均未执行。INITIAL-ENGINE-RUN-MANAGER-01 及 Gallery Retry group migration 仍 OPEN。


## 2026-12-20｜图库证据卡片复用视觉代次身份校验（VISUAL-MATCH-MODEL-V3-05）

- **基线**：PR #102 当前分支 HEAD `fb062bb49c33595e297cb02c72f56f0dcbb31c5c`；承接并行提交 `fix(visual): bind gallery scores to task generation`。
- **发现问题**：视觉排序入口已传入 `createdAt` 并拒绝旧代次评分，但图库卡片证据弹层仍只检查 taskId 与 URL；同一 taskId 被复用时，旧评分可能在证据弹层中显示为当前证据。排序和卡片展示形成不一致的身份边界。
- **修复**：在 `visual-score.js` 提供共享 `recordMatches` 身份判定，统一检查 result key、URL、taskId 与可选 createdAt；排序和图库证据卡片共用该函数。卡片展示同时要求当前图库内该 result key 唯一。
- **回归**：新增当前代次通过、旧代次拒绝、旧 URL 拒绝三个正反例；更新现有 guard 的 gallery/visual/test Blob pins。
- **验证边界**：以精确生产模块与完整 CJS 测试源码运行 V8 isolate harness；原生 Node、CI runner、Windows Chrome、真实照片准确率仍 NOT_RUN。
- **状态**：视觉代次展示隔离源码修复；视觉模型真实样本精度与 UI 实机验收仍 OPEN。PR #102 保持 OPEN / Draft / TEST-ONLY，不打包、不合并、不发布。


## 2026-12-20｜Gallery Retry 动态 Manager Task Group 接入与回归

- **实现检查点**：PR #102 分支 `fix/v4-host-feedback-20261207` Commit `36ef0bf6d326ceab3d9c3565ef177a08efb2ed9b` / Tree `cfabff97398439b4a4f2b22b2d54987f6a7fedbd`；PR OPEN / Draft / 未合并。该 commit 是本条源码实现检查点；本台账同步为后续文档提交。
- **管理器能力**：`adaptive-search-scheduler.js` 增加动态 task group 生命周期：open 时允许 0 pending 而保持存活；addTaskGroupJob 动态入队并返回 jobPromise；closeTaskGroup 显式 seal；task promise 仅在 sealed 且 pending/active 全部清空后 resolve。job promise 对完成、跳过和取消结算；group 复用既有全局并发、类别上限、域锁、优先级、任务代次 fence、pause/resume/cancel 与 safePoint，不创建第二套调度器。
- **Gallery Retry 接入**：后台同一图库 taskId+createdAt 建立 manager group；每个活动引擎动态追加为一个 manager job。引擎级取消使用 cancelEngine，避免误取消整组；队列暂停/恢复同步 manager task，并用 pausedGalleryRetryGroups 保留 group 创建前的暂停意图；图库 idle 事件显式 close；图库 tab 关闭时取消并 seal group；idle close 检查 retry reservation，避免新一轮 admission 与旧 idle 通知竞态。popup 单引擎复用路径使用独立 one-shot group 并在结束后 seal。
- **仍保留的边界**：gallery-retry-queue.js 仍负责本地 FIFO 顺序与 UI 状态；目前只把当前活动项动态加入 manager group，没有把所有 pending FIFO entries 预先交给 manager，因此不宣称队列已完全 manager-native。safePoint 仍只在 recovery lease 后、网络准入前触发；在途导航、上传、分页阶段的可恢复 checkpoint 未完成。MV3 worker restart 仍标 interrupted + requiresUserAction，不自动重放。
- **验证证据**：工具侧 V8 isolate/harness：`tests/global-search-task-manager.cjs` 17/17；`tests/main-v4-retry-final-write-fence.cjs` 12/12；`tests/gallery-retry-queue.cjs` 13/13；8 个 JS/CJS 文件语法解析 8/8。测试源码已加入 `.github/workflows/main-v4-initial-admission.yml`，但上述 harness 不是原生 Node 执行。
- **CI/宿主状态**：PR pull_request runs=[]；Push Run `50564344768` completed/failure、jobs=[]、artifacts=[]，分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不是测试步骤失败。Native Node、CI runner steps、Chromium、真实网站、Windows Host、独立 Agent 审查均 NOT_RUN。PR #102 保持 TEST-ONLY；不打包、不 Ready、不合并、不发布。


## 2026-12-20｜Gallery Retry 全量提交与 Manager FIFO Serial Lane

- **实现**：代码集中提交 `afea8fa8d7eeab2ded7f0ea2c8e7e3b376432d6e`（Tree `6570f4072a06aa10704e9f37ab2f9c305d8dd91f`）；后续测试/边界修正提交 `51b80ff6b23e3116641762e9a806f511558e5f35`、`5e05ae4fefb66dce1543c9b658fb06e722371b42`、`2710bff7195595f494e4f7dcd3009bab3f636c5d`、`ec9277b95d522c08d3deba5b1b5cfa79ec7dc2c8`；source guard 更新 `970de37ee57a5951216e1c3c6ce7cac5d7d13b59`。PR #102 当前 OPEN / Draft，HEAD `970de37ee57a5951216e1c3c6ce7cac5d7d13b59` / Tree `2a3a4dc531c4143e4e03a74daf6d4bf32a45e67b`。
- **调度架构**：Gallery Retry 本地 FIFO 不再逐个等待前一个请求完成才提交；非暂停状态下一次将所有排队引擎请求交给后台，由全局 manager 接管。新增 manager `serialKey`：同一图库 taskId+createdAt 只允许最早 sequence 执行；同一图库后续高 priority 不可越过队首；不同图库可同时使用全局槽位。safePoint park 时 job 重新排队且 lane head 保留，resume 后先恢复原引擎再运行后续引擎。
- **并发入组与取消**：`galleryRetryManagerGroupIds` 在第一个 retry await 前预留稳定 manager taskId，多个引擎同时启动时加入同一个 group；idle close 会检查 reservations，未打开的空组关闭时也会清理 pause intent 和 groupId。UI 取消会向全部已提交 engineId 发送 cancel 请求，而不只取消第一个请求。显式暂停期间新增项留在本地 staging，恢复后提交，避免 pause 消息未确认导致误启动。
- **V8 证据**：`tests/global-search-task-manager.cjs` 17/17（含跨图库并发、同图库 lane、优先级不越队、safePoint park/resume）；`tests/gallery-retry-queue.cjs` 13/13；`tests/main-v4-retry-final-write-fence.cjs` 12/12（含并发首批 retry 共用 manager group、未打开暂停组清理）；8 个 JS/CJS 文件语法解析 8/8。测试在工具侧 V8 isolate/harness 执行，不是原生 Node。
- **source guard / workflow**：`tools/main_integration_guard.py` 更新 scheduler、background、gallery、gallery-retry-queue 及三份测试的精确 Blob pins；workflow 已包含这三份 CJS 入口，workflow 本身未改动。
- **未运行与阻断**：PR pull_request runs=[]；Push Run `50565927050` completed/failure 但 jobs=[]、artifacts=[]，标记 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不是代码测试失败。Node v22.16.0 可用但容器 DNS 无法解析 github.com，未能建立 checkout，原生 Node NOT_RUN。Chromium、真实站点、Windows Host、独立 Agent 审查 NOT_RUN。导航/上传/分页在途 checkpoint 与 MV3 worker restart 恢复仍未完成；PR 维持 TEST-ONLY，不打包、不合并、不发布。


## 2026-12-20｜Gallery Retry Manager FIFO lane 与取消状态收口

- **最新检查点**：PR #102 分支 `fix/v4-host-feedback-20261207` HEAD `a3ad88f2f97f775aec2ede17ed1e2b16798bf036` / Tree `1e35b08f2b971f4e942d08fa6d315c2fc465776d`。本轮代码集中提交 `afea8fa8d7eeab2ded7f0ea2c8e7e3b376432d6e`，后续迭代提交 `51b80ff6b23e3116641762e9a806f511558e5f35`、`5e05ae4fefb66dce1543c9b658fb06e722371b42`、`2710bff7195595f494e4f7dcd3009bab3f636c5d`、`ec9277b95d522c08d3deba5b1b5cfa79ec7dc2c8`、`b20e81cdb3953e43c4231f0d2d63a34c81158836`，source guard `a3ad88f2f97f775aec2ede17ed1e2b16798bf036`。
- **最新验证**：工具侧 V8 harness manager 17/17、Gallery Retry queue 13/13、retry final-write-fence 12/12、8/8 JS/CJS 语法解析通过。更新后队列取消状态区分本地 staging 和已提交 manager jobs，避免 UI 将多个并发取消任务误报为单个当前引擎。
- **边界**：显式暂停期间新增引擎仍留在本地 staging，恢复后提交；在途导航/上传/分页 checkpoint、MV3 worker restart 恢复、原生 Node、真实 Runner、Chromium、Windows Host、独立 Agent 审查均未通过或未运行，不得核销。PR 保持 Draft / TEST-ONLY。


## 2026-12-20｜Manager FIFO queue final pin refresh

- Latest source follow-up Commit `b20e81cdb3953e43c4231f0d2d63a34c81158836` updated `gallery-retry-queue.js` Blob `daadd98fa6b07dba45478cd689d7c3776ff69d88`, `gallery.js` Blob `88042768e83e160dc169d1f15ea338c892d7ba77`, and `tests/gallery-retry-queue.cjs` Blob `94d771b94e931317cfd9b4b0bf4fb107fbdfd8b1` to report manager-wide cancellation accurately; V8 queue regression remained 13/13 PASS.
- Source guard Commit `1e2aa5467bed50585da74d7c3dec1e373a52c0bd`, Blob `dbd3b0cdf565701091732eb25634b73528a1a747`, refreshes the queue test pin in both source mapping and global pin list. All seven current source/test Blob identities match the guard; all seven stale identities were checked absent.
- This is an append-only correction to the previous checkpoint. Historical suffix content above is preserved verbatim; the active rows at the beginning carry the current state.


## 2026-12-20｜Manager cancellation outcome reaches Gallery Retry UI

- Commit `27220d8429d8d4be1ece31ef3cfb922b93823dfb` updates the retry adapter so a manager `outcome: cancelled` becomes an Error with `code: TASK_CANCELLED`; the background runtime response includes the code and `gallery.js` preserves it when rejecting the local queue promise. Per-engine manager cancellation therefore enters the queue's cancelled state rather than being misreported as an ordinary retry failure.
- Regression Commit `3ce146f4334e036991a10d2fcbaf6a84aa6bc187` adds a manager-cancel outcome harness and asserts the reservation is released. V8 retry harness 12/12, manager 17/17, queue 13/13 and syntax 8/8 remain PASS.
- Source guard Commit `db6fb74af6f20a20bda42343229c28a25859e548` refreshes the background/gallery/test Blob pins. Native Node, CI Runner, Chromium, real sites, Windows Host and independent Agent review remain NOT_RUN.


## 2026-12-20｜Gallery Retry 在途阶段恢复日志与安全围栏（GALLERY-RETRY-RECOVERY-JOURNAL-01）

- **源码身份**：PR #102 / `fix/v4-host-feedback-20261207`；源码检查点 Commit `68870d7bd3c724f7556ef4e629e0a813d556b490` / Tree `70a62806e7818cfb36d0f3e25ce8ed00df5ae6e2`；父提交 `2c817bb6537883dd971c5d7bcc5c4969a5b88a41`。本节为后续证据归档提交，不改写上述源码身份。
- **根因**：`retryLiveEngine` 在途阶段只更新进度计数；分页器已有 `onNext` 导航前持久化钩子，但图库重搜未接入。MV3 worker 中断后，仅凭 `running` 或旧 tab 数字 ID 无法判断上传/导航是否已经发生；自动重放会有重复上传、重复导航和重复采集风险。
- **源码整改**：`background.js` 新增版本化 `recoveryCheckpoint`，覆盖 collector 创建前、上传交接前/返回后、结果就绪、页内采集、页提交和下一页导航前；记录 taskId、taskCreatedAt、engineId、tabId、page、pageUrl、nextUrl、documentId、mode 与更新时间。下一页意图在导航前经 `onNext` 写入。URL 仅接受无凭据 HTTP(S)，nextUrl 必须与 pageUrl 同源；documentId 限长并拒绝控制字符。checkpoint 显式设置 `requiresUserAction=true`、`replaySafe=false`；最终提交成功清空，失败保留，旧图库结果仍受原最终写入围栏保护。
- **测试改动**：`tests/main-v4-concurrent-engine-recovery.cjs` 扩展并发重搜夹具，覆盖导航前 nextUrl 意图、任务/引擎/tab 身份、人工恢复门禁、成功清理及失败保留。测试源 Blob `2beaef48fa9b1a512f7b84a1f22e094fc39f943e`；本轮未执行该 CJS 行为测试。
- **精确 Blob**：`background.js` `df27a2c3480db1cfc1fb0fc78be2f42194a9f18d`；`tests/main-v4-concurrent-engine-recovery.cjs` `2beaef48fa9b1a512f7b84a1f22e094fc39f943e`；`tools/main_integration_guard.py` `9ba7f6b4f29153d6a7de749a5d734aa783dde902`。Guard 已同步新源码和测试 Blob，旧 pin 不再存在。
- **本轮实际验证**：工具侧 V8 isolate 对完整 `background.js` 与 CJS 测试源做语法编译，2/2 `V8_PARSE_PASS`；这是语法解析，不是测试执行。Push Run `50567286991` 状态 completed/failure，但 Jobs=[]、Artifacts=[]，分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`；pull_request runs=[]。原生 Node、真实 Chromium/网站、Windows Host、七界面和用户操作链均未运行。
- **恢复边界**：本轮建立的是可审计阶段日志和 fail-closed 人工恢复门禁，不是 MV3 自动续跑。Service Worker 重启后任务仍须由专用恢复流程核对当前 task generation、标签页 document receipt、上传回执和已提交图片身份；这些自动恢复动作尚未实现，不得重放不确定的上传或动态分页。无可用真实子代理启动工具，独立审查 NOT_RUN / SELF_REVIEW。
- **发布保护**：PR #102 仍 OPEN / Draft / TEST-ONLY；不合并、不打包、不发布。下一项继续补齐恢复流程的显式用户动作、任务/作业状态回读和幂等提交确认，再做原生 Node 与真实宿主分层验收。


## 2026-12-20｜图库恢复索引阶段提示与隐私脱敏（GALLERY-RECOVERY-INDEX-STAGE-01）

- **根因**：Service Worker 启动恢复会将图库任务改为 interrupted 并保留原 engineStatuses，但持久化任务索引的 `lastError` 只有统一的 `GALLERY_INTERRUPTED`，无法区分中断发生在上传交接、结果就绪、页内采集或下一页导航；索引不应复制完整 URL、查询词或 document 细节。
- **源码整改**：`persistent-task-queue.js` 的 `galleryInput` 只从 `requiresUserAction=true` 且 `replaySafe=false` 的 checkpoint 中选取最新、白名单 phase，并将其压缩为 `GALLERY_INTERRUPTED:<PHASE>` 写入安全的短文本 `lastError`。未知 phase 归为 `UNKNOWN`；不写入 pageUrl、nextUrl、搜索词、图片字节或 token；不改变 interrupted 状态和人工恢复门禁，不触发自动重放。
- **测试**：扩展已在 workflow 中的 `tests/main-v4-retry-final-write-fence.cjs`，覆盖阶段白名单、上传阶段提示、未知 phase 拒绝、URL/query 脱敏和终态 done 不显示恢复提示。测试已加入但本轮未执行。
- **精确 Blob**：`persistent-task-queue.js` `d033f9b6391d0caba33762b9a4603085df796933`（baseline `958b006...` 对应 Blob `3d68fede047a0c64abb247af3dc50dc92fa0beb6`）；`tests/main-v4-retry-final-write-fence.cjs` `75d2dbdf66636f50dff7db9f3ad85128c5e6fc41`；`tools/main_integration_guard.py` `3612e038016c50f5ba16d942e8a353a5eb89412f`。Guard 新增 persistent-task-queue.js before/after 与测试映射，并同步 background/test pins。
- **验收边界**：该改动只改善持久化恢复索引中的阶段可见性，不等于 UI 已提供一键恢复，也不改变 MV3 重启后禁止自动重放的安全策略。原生 Node、Actions Runner、浏览器、Windows Host 与用户操作验收均 NOT_RUN。


## 2026-12-20｜恢复索引 task/generation 围栏 V8 定向验证（GALLERY-RECOVERY-INDEX-GENERATION-02）

- **源码身份**：Commit `736599bbb13898f4057a5c8dce23badae9283d24` / Tree `810ac1117a55c02fb4a22cefcc15eabf23ff60e1`；父提交 `ebb663479cd51075f89187fa7feaac98dd97bb5d`。源码 Blob：`persistent-task-queue.js` `a233709fd70ebb5b6b10edd9b3fe5e31255d1734`；测试 `tests/main-v4-retry-final-write-fence.cjs` `eb5e6f27bbceaf40b6b57d0703f8ba6774eba216`；Guard `639c96b563e0f817f5354b7e762029e72a608c12` `e3251eed54b28f163b33f207e0d52c7b4d59f8be`。
- **额外硬化**：阶段提示现在必须同时匹配图库 taskId、taskCreatedAt、非空 engineId、白名单 phase、requiresUserAction 与 replaySafe=false；跨任务或跨 generation 的陈旧 checkpoint 不得泄漏到当前恢复索引。
- **工具侧 V8 运行**：加载 GitHub 精确 `persistent-task-queue.js` Blob，5/5 定向断言通过：匹配阶段输出、未知 phase 降级 UNKNOWN、错 taskId 拒绝、错 generation 拒绝、终态任务不显示中断提示；并完成 Queue schema validate/readback 1/1。完整 `background.js` 与 CJS 测试源语法编译 2/2 `V8_PARSE_PASS`。这是工具侧 V8 运行/语法证据，不是 Node 原生测试或完整 CJS 测试执行。
- **CI**：Push Run `50567890345` completed/failure，但 Jobs=[]、Artifacts=[]，分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`；不得归因为产品测试失败或通过。原生 Node、真实 Chromium、真实网站、Windows Host、七界面和独立 Agent 审查仍 NOT_RUN。
- **边界**：该索引只显示阶段代号，不包含 pageUrl、nextUrl、搜索词、图片或 token；不产生自动重放权。PR #102 继续 OPEN / Draft / TEST-ONLY，不合并、不打包、不发布。


## 2026-12-20｜活动验收台账完整性恢复记录（ACTIVE-LEDGER-RESTORE-01）

- **发现**：文档后续提交 `736599bbb13898f4057a5c8dce23badae9283d24` 的活动台账 Blob `125cce3b2a0271d6a911278f07fc661e46c01666` 仅有 1,300 字节，意外只保留新增恢复索引段，未保留活动表与历史内容。该提交没有改业务源码，但造成活动台账文件不完整。
- **恢复依据**：从父历史 Commit `ebb663479cd51075f89187fa7feaac98dd97bb5d` 回读完整台账 Blob `540eb8a7c49571d81e00ce17e2a5a7ab33a8e00a`（357,017 字节），确认 GALLERY-ENGINE-RETRY-FIFO-01、INITIAL-ENGINE-RUN-MANAGER-01 与本批已记录的阶段日志/恢复索引条目均存在；在该完整内容上追加 task/generation 验证证据并恢复动态状态标记，没有从摘要重建历史。
- **恢复结果**：Commit `f3546d4aa6a329605231e450a10059b7c5863e41`，Tree `9fef5c9ad6b8a240f2495876a040b98f6c79c14a`，恢复后台账 Blob `ddf19d05cd2fc3ccdb1c62068b403b75e06e3fb7`（358,291 字节）。完整动态表、历史区及本批三个恢复证据 section 均已回读存在。
- **防复发**：后续对大台账写入前，强制核对 fetched content 的合理长度与稳定锚点（活动表 ID、历史区、最新 section）；生成 blob 后再次核对字节长度和关键锚点，禁止用只含追加片段的内容覆盖完整文件。未创建第二份台账。


## 2026-12-20｜图库恢复中心阶段指引接线（GALLERY-RECOVERY-CENTER-STAGE-01）

- **根因**：任务中心的“可恢复工作台”只列出具名图库与图片数量；虽然后台已保存上传/结果/分页/导航 checkpoint，用户仍无法从恢复入口区分中断阶段。旧文案对所有非运行快照统一显示“已保存；按图库状态人工继续”，也会让已完成图库产生误导。
- **源码整改**：`tasks.js` 新增纯函数 `galleryRecoveryDetail`，按 taskId + createdAt + engineId + `requiresUserAction=true` + `replaySafe=false` + phase 白名单验证后显示阶段指引和有界页码；旧代次、跨引擎和未知 phase 只显示“阶段未知”；不符合安全 ID 字符集的引擎键统一显示“自定义引擎”，不回显任意键。详情只显示引擎 ID/阶段映射，不显示 pageUrl、nextUrl、搜索词、documentId 或 token。已完成图库改为“已保存结果 · 可打开查看”；运行快照缺少阶段证据时仍提示人工核对，不自动重放。
- **回归**：扩展已接入 `.github/workflows/main-v4-initial-admission.yml` 的 `tests/main-v4-retry-final-write-fence.cjs`，新增 8 组任务中心摘要断言：合法阶段映射、隐私脱敏、陈旧代次、跨引擎、未知 phase、已完成图库与缺阶段运行态。该 CJS 仍待原生 Node Runner 执行；本轮工具侧 V8 验证会单独记录，不替代 Chromium DOM 实机。
- **源码身份**：`tasks.js` before Blob `07bed389d1210386983e4cb16ffb95aaebd67aed` / after Blob `b477cf216a11c084561602a2c9ba73d920c2a4db`；`tests/main-v4-retry-final-write-fence.cjs` before Blob `eb5e6f27bbceaf40b6b57d0703f8ba6774eba216` / after Blob `392c2d2c32b970cfc867927acb4c7353a5349716`；Guard Blob `d0c9172405f8b2564afeef9f590326b439da79d6`。Guard 已增加 tasks.js 精确 before/after 与测试映射，并刷新 retry test 在 queue/background 映射中的引用。
- **边界**：该修改是恢复入口的阶段可见性和安全人工导航，不是自动恢复按钮；仍不重传不确定图片、不自动翻页、不自动执行 Manager job。原生 Node、Actions Runner、真实 Chromium、真实网站、Windows Host 和独立 Agent 审查仍 NOT_RUN。


## 2026-12-20｜图库恢复中心摘要隔离 V8 验证（GALLERY-RECOVERY-CENTER-V8-02）

- **执行对象**：Commit `b57c101589b79fab2b30c59f0dd0bc38e42e7c3c`；`tasks.js` Blob `053fec95fa2cfcd2ac10ddae2ac96d63198cddab`；`tests/main-v4-retry-final-write-fence.cjs` Blob `856bfb31b1e1d884bb215b6b19eb23d16635dfd3`；Guard Blob `7ced8cacd19cc761adc797e9dc3c7ae4993c38a9`。
- **工具侧 V8 实际执行**：从提交后的 CJS 中提取 `verifyGalleryRecoveryCenterDetail`，使用精确提交的 `tasks.js` 作为输入，运行 9/9 断言通过（包括 helper 存在、合法阶段/页码、URL/query/token 脱敏、陈旧代次、跨引擎、未知 phase、不安全引擎键脱敏、完成态与缺阶段运行态）。`tasks.js`、测试 CJS、`persistent-task-queue.js` 语法编译 3/3 PASS。该证据是工具侧 V8 执行，不是 Node 原生完整 CJS 或 DOM/Chromium。
- **Actions 证据**：Push Run `50569236306` completed/failure；回读 Jobs=[]、Artifacts=[]，按 Skill V1.11.9 归类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`，不将 conclusion 作为测试结果。PR event runs=[]。
- **源码保护**：Guard 已绑定 tasks.js before/after、测试 Blob 和 queue/background 现有测试映射；精确 pin 回读均匹配。PR #102 保持 OPEN / Draft / TEST-ONLY；不合并、不打包、不发布。


## 2026-12-20｜Gallery Retry Manager 作业状态持久化与 MV3 重启人工恢复（GALLERY-MANAGER-DURABLE-JOB-STATE-01）

- **根因**：全局 manager 的 task/job 队列、pendingJobs、activeJobs 和 completed 结果只存在 Service Worker 内存。Worker 重启后 manager group 与 job Promise 消失；图库 checkpoint 只能说明采集阶段，却不能区分原 job 当时排队、执行或已经终态。只读 snapshot 无法恢复已消失的内存对象。
- **源码整改**：`retryGalleryEngineOnce` 在入队前把版本化 `managerJob` 状态写入对应图库引擎记录（managerTaskId、managerGeneration、galleryTaskId、galleryGeneration、engineId、state、updatedAt），按 queued → running → done/failed/cancelled 更新；所有写入经现有 `livePublishQueue` 与 `writeGalleryTask`，先回读当前图库并绑定精确 task/generation，避免兄弟引擎状态互相覆盖。Retry 入口现在从持久化图库快照解析真实 generation；调用方未提供 generation 时自动绑定快照代次，提供过期 generation 时拒绝入队。
- **重启对账**：`interruptedGallery` 仅接受版本、managerTaskId 格式、gallery task/generation、manager generation 与 engineId 全部匹配且 state 为 queued/running 的记录；将其转换为 `managerJob.state=interrupted`、engine status=interrupted 并记录 recoveredAt。保留所有已提交图片；不自动恢复 Promise、不自动重传、不自动导航、不自动续页。任务中心优先显示匹配的 checkpoint 阶段，否则显示管理器排队/执行/重启中断/失败/取消状态；不显示 managerTaskId 或私密 URL。
- **generation 回归**：新增 `galleryRetryGeneration`，覆盖从真实快照推导 generation、匹配请求、过期请求拒绝、图库缺失拒绝，防止空 generation 形成不可恢复的 manager 身份。
- **源码身份**：Commit `80d7644ff963ff825ffa2383e603e483b1538968`；`background.js` Blob `0643271b6a37ac136f94a9a314b13107d2d8df09`；`tasks.js` Blob `da3628b5e4a4381d01268b459c011785fe7be634`；`tests/main-v4-retry-final-write-fence.cjs` Blob `f0bc00210b8e38082fb54025814c72f9a0952d69`；Guard Blob `c4b078357c50df2ce17c09b811837019a7456179`。Guard 已同步 background/tasks/test pins，并继续保留 persistent-task-queue 对应精确 pin。
- **工具侧 V8 验证**：Manager generation resolver、MV3 restart reconciliation、恢复中心阶段/manager 显示共 23/23 定向断言通过；`background.js`、`tasks.js`、测试 CJS、`persistent-task-queue.js` 语法编译 4/4 PASS。只运行了提取的生产函数/断言，不是完整 Node CJS 进程或真实 Worker restart。
- **CI**：Push Run `50569831602` completed/failure，Jobs=[]、Artifacts=[]，按 V1.11.9 分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`；PR event runs=[]。原生 Node、真实 Chromium、真实网站、Windows Host 和独立 Agent 审查仍 NOT_RUN。
- **边界**：本次完成的是 manager job 生命周期持久化、重启对账和人工恢复状态呈现，不是自动重放。用户打开原图库后仍须检查当前结果、原标签页/文档、上传回执及已提交图片，再通过现有单引擎重搜入口显式发起新 job。PR #102 仍 OPEN / Draft / TEST-ONLY；不合并、不打包、不发布。


## 2026-12-20｜重试恢复凭证收紧为同文档只读（RETRY-RECOVERY-READONLY-PROOF-06）

- **生产问题**：旧的 `recoveryProofEligible` 仅依赖 page-committed、Document 绑定、tab complete 和上传回执；没有证明该检查点能在不导航、不重传且不依赖已丢失内存对象的情况下安全续作。尤其 `stagedImages` 只保存摘要，Worker 重启后无法重建实际暂存记录。
- **源码整改**：新增 `retryCheckpointReadOnlyRecoveryEligible`，只有 `page-committed`、完整上传回执、当前页安全 HTTP(S) URL、原 tab/window/group/Document 完全匹配、tab complete 且无 pending 导航、显式 `same-document-read-only` 模式、无 nextUrl（不执行导航）、暂存集合为空及已提交集合摘要格式有效时才返回 true。现有分页回调产生的 `next-link` / `first` / `early-visible` 模式不会误获该资格；任何暂存图片、导航游标或身份不一致均失败关闭。该项只收紧证据资格，不添加自动重放。
- **回归**：`tests/main-v4-retry-final-write-fence.cjs` 增加同文档只读正例，以及 navigation-pending、next-link/cross-origin cursor、Document 替换、pending tab、上传回执缺失、非空易失暂存图片、危险 URL 等拒绝用例。
- **精确源码身份**：`background.js` Blob `7d4a1dee375019da1f568bfa404e8555d2e3e087`；测试 Blob `297c9fd99000d9a8ea5e671bd0361557d7b11c8e`；Guard Blob `5d40714e20a9bf6f01bce32e9339fcf9cc7195f5`。恢复游标现同时绑定 tabId/windowId/groupId，任一身份与当前 Document 不一致均拒绝。
- **验证边界**：工具侧 V8 对精确生产 helper 执行 12/12 定向断言通过（安全同文档只读正例；导航 pending、next-link、跨源游标、Document/tab/group 身份变化、上传回执缺失、易失暂存图片、危险 URL 等拒绝）；background.js 与测试 CJS 语法解析通过。原生 Node 完整 CJS、Python Guard、Actions Runner、真实 Chromium/Windows Host/真实引擎尚未执行，状态 NOT_RUN。PR #102 仍 OPEN / Draft / TEST-ONLY；不合并、不打包、不发布。

## 2026-12-20｜视觉评分任务代次缺失/非法输入拒绝回归（VISUAL-MATCH-GENERATION-FAIL-CLOSED-03）

- **当前基线**：PR #102 分支 HEAD `c4debe107f0cef8622662319753179b2ad44116d`；`gallery.js` Blob `8af2a61541f87ceeee43047e3769ae91edb9ffcb`；`visual-score.js` Blob `1115a37913a07d33c8b1c322d3f4625b55f47358`；`gallery-fusion-v3.js` Blob `8e9f0710fc13648287a3d76e664aed3af111a8e5`。
- **边界核查**：任务初始化/Storage 更新会把 `createdAt` 映射为 `state.taskCreatedAt`；视觉评分入口同时校验 taskId 与 `Number.isSafeInteger(createdAt) && createdAt>0`，并在评分后再次核对 taskId、代次及参考图。视觉分数记录、普通排序和联合证据排序均要求精确代次一致；缺失/零/小数代次不能成为有效证据。
- **回归补强**：在 `tests/main-v4-product-visual-batches.cjs` 增加三组生产函数入口负例：缺失 taskCreatedAt、0、100.5。三组均要求无参考图/候选图读取、无视觉记录写入；缺失代次还验证状态提示。测试 Blob：`8194ebf2bb22e063334181564d852d662981641b`。Guard 的该测试精确 pin 已同步；Guard Blob：`32a1f39740ea032092755aa63a4a35497ccc122b`。
- **工具侧 V8 执行**：以测试 Blob `8194ebf2bb22e063334181564d852d662981641b`、`gallery.js` Blob `8af2a61541f87ceeee43047e3769ae91edb9ffcb` 及对应 `gallery-pixels-v3.js` / `gallery-quality.js` / `resource/identity.js` 精确 Blob，运行完整 `main-v4-product-visual-batches.cjs`；12/12 用例通过，含原有任务代次变化、异步中断、身份漂移和新增缺失/零/小数代次负例。V8 shim 经动态全局上下文修正后再执行通过；此结果不是原生 Node/CJS 或 Actions Runner。Chrome/Edge、Windows Host 和真实照片 Top-K 仍 NOT_RUN。
- **状态**：PR #102 保持 OPEN / Draft / TEST-ONLY；不合并、不打包、不发布。

## 2026-12-20｜视觉像素解码前置栅栏（VISUAL-PIXEL-DECODE-PREFLIGHT-04）

- **当前基线**：`5076993e565fc4c64c76f5aca2d08d707b5de5af`；`gallery.js` 与 `tests/main-v4-product-visual-batches.cjs` 同步更新，测试及 Guard 精确 Blob pin 已刷新。
- **生产问题**：此前 `pixelDescriptor` 只在传入 `decodeFrame`（像素重复/高清比较）时执行编码栅栏；视觉相似度默认路径直接 `createImageBitmap`，未先检查栅格格式、编码尺寸和解码后尺寸。SVG/未知格式可能进入默认路径，超大尺寸也可能在 Canvas 缩放前触发高内存解码。
- **生产整改**：所有像素消费者统一先通过 `JingSouPixelsV3.rasterSize` 与消费者对应尺寸上限，再调用 `createImageBitmap`；解码后再次检查实际位图尺寸，避免编码头与解码结果不一致。未知容器/SVG 失败关闭。data URL 在 fetch 前增加按字节上限推导的字符串长度保护；流式字节上限保持不变。
- **回归新增**：SVG 在 bitmap 分配前拒绝、超大编码尺寸在 bitmap 分配前拒绝、解码尺寸膨胀拒绝且释放 bitmap、超长 data URL 在 fetch 前拒绝。测试 Blob `6480482af3d51d4ed319b6eceadf688d1aae4023`；Guard Blob `58ae05d3ff3f90e6b463c84d29948d0d7e531342`。
- **验证边界**：工具侧 V8 isolate 对精确 GitHub Blob 的 `pixelDescriptor` 生产函数执行 4 类边界场景、8 项断言，全部 PASS（SVG/超大编码头在 bitmap 分配前拒绝；解码尺寸膨胀后释放 bitmap；超长 data URL 在 fetch 前拒绝）。这是隔离函数验证，不等同原生 Node 完整 CJS、真实 Chromium 或 Windows Host。原生 Node、真实浏览器及 Windows 宿主验收仍需独立证据。
- **状态**：PR #102 保持 OPEN / Draft / TEST-ONLY，不合并、不打包、不发布。

## 2026-12-20｜视觉批次测试语法门禁修复（VISUAL-BATCH-TEST-PARSE-01）

- **发现**：视觉像素预检回归夹具在函数之间包含字面量反斜杠-n（`\\nfunction fixture()`），导致整个 `tests/main-v4-product-visual-batches.cjs` 在解析阶段 `SyntaxError: Invalid or unexpected token`，新增像素解码安全测试和既有批次用例均无法启动。
- **修复**：将该字面量转义替换为真实源码换行；不改变测试逻辑。新测试 Blob：`3602e62ca5e383718c035c088ee9bdd67db4db4c`；Guard 精确 pin 同步更新，Guard Blob：`373fd50ef0ee4fff80d9613d40d4b7ec902a8cb1`。
- **验证**：修复后测试文件语法编译 PASS；完整测试主体尚待重新执行。原生 Node/Actions Runner 与浏览器验收仍未执行。

## 2026-12-20｜V3 边缘特征提取热循环优化（VISUAL-EDGE-LOOP-OPT-05）

- **生产问题**：`visual-score.features` 的 Sobel 边缘采样循环在每个内部像素上新建 `at(x,y)` 箭头闭包；对高分辨率预览的数百万像素会制造大量短命函数对象和额外调用开销。
- **生产整改**：将边缘采样改为每行一次计算 top/mid/bottom 线性偏移、每像素直接数组索引；Sobel 运算次序、像素坐标、边缘归一化、空间分格与融合权重不变，不改变评分语义。
- **回归约束**：V3 专项测试增加源码结构断言，确保边缘循环使用行偏移且不再创建逐像素 reader 闭包。新视觉源码 Blob `4d1a010a7d626c00f6ce13ad8a3141ee58c512f3`；测试 Blob `c0817d6ccf7b139c2908bcf6b61bffdcc4373c2f`；Guard Blob `4940c9a44ef20182e6f278849d3ae984396dfdf7`。
- **验证边界**：待以旧/新精确 Blob 对相同像素缓冲区做描述符逐字段一致性与微基准；在此之前不宣称性能收益或浏览器端到端提升。
- **状态**：PR #102 保持 OPEN / Draft / TEST-ONLY，不合并、不打包、不发布。


## 2026-12-20｜剩余模块源码整改与交叉集成回合（持续中）

- **源码检查点**：PR #102 source HEAD `29bfc624e9acafd96209f83fc41f8f213fbeb9cf`；本次仅同步活动台账，不改变上述源码检查点。PR 当前 `OPEN / DRAFT`，未合并、未发布。
- **本轮稳定项增量**：`GALLERY-ENGINE-RETRY-FIFO-01`（显式图库终态恢复、checkpoint 双阶段摘要重验、payload UTF-8/规范 JSON）；`PAGE-WEB-COLLECT-PAGINATION-01`（轮换 CDN 凭证稳定身份与最新候选保留）；`PAGE-WEB-COLLECT-RESUME-01`（MV3 startup claim 恢复、Document/图片/cursor 二次核验、inline data URI proof）；`PAGE-WEB-COLLECT-DETAIL-01` 与 `HD-DETAIL-CANDIDATE-ISOLATION-01`（12 候选关联上限、父图高清池隔离、后台 HTTP 200 完整响应门禁）。原有稳定 ID 行已更新，本轮未新建平行活动清单。
- **验证分层**：V8 定向行为探针覆盖上述状态转换、摘要/字节篡改拒绝、204/206/200 响应、12 个详情页候选隔离、原 Document claim 恢复/变化拒绝、轮换签名去重/最新 URL 保留；受影响 JS/CJS 语法解析通过。以上是定向 V8/静态解析，不是原生 Node 完整测试。
- **CI/宿主**：Push Run `50603197035` conclusion `failure`，Jobs `0`，Artifacts `0`；`CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`。PR event runs 尚未形成可核验完整 Job/Step；Windows Chrome、真实分页站点、真实 CDN、MV3 Service Worker 实际重启及独立 Agent 审查均 NOT_RUN。不得核销为 PASS。
- **Skill 预检**：Software Development Audit Skill V1.11.9，main commit `9cf9509960799cb5d0280c24a4725c6d07441aa3`，SKILL.md Blob `a1e20205e0bedfa4c5b3d112bad7defaed4e3668`；按 AGENTS.md 执行 K2.1、L、LOW-EFFICIENCY 清单。checked IDs：ANTI-START-01/02/04/05/07/08/09/10/11/21/25、ANTI-FAIL-03/07/09/10/19、ANTI-DELIVERY-01/08/13。命中项替代动作：核对唯一 HEAD/Blob/Guard，按稳定 ID 更新原行，集中共享契约写入，失败后改用精确文件回读与单文件顺序写入，V8 定向探针与 CI 空 Job 分层；无真实子代理调用，标 SELF_REVIEW，不虚报并行。NEW_ANTI_PATTERN=NONE。
- **批次状态**：本轮不是整个批次完成。后续继续检查剩余网页采集、来源回写、图库事务、调度器和视觉候选模块的交叉调用链；所有未执行宿主/CI门禁保持 OPEN / NOT_RUN。


## 2026-12-20｜下载账本—磁盘落盘—图库来源—任务代次一致性链（DOWNLOAD-DISK-GALLERY-GENERATION-01）

- **根因**：下载终态只记录 Chrome state=complete、bytesReceived/totalBytes 与 MIME；未保存 DownloadsItem.exists。因此“传输完成”与“下载文件仍实际存在”无法区分。质量核验只在用户选取本地文件时检查大小/像素/SHA，既未在读取前、提交前重新确认浏览器下载项仍存在，也未将磁盘存在性绑定到同一下载尝试。图库下载请求虽携带 taskId/resultId，但未携带 gallery createdAt，任务 ID 与恢复代次之间缺少闭合关联。
- **生产源码整改**：
  1. download-ledger.js 增加 fileExists、diskCheckedAt、taskCreatedAt；文件核验记录额外绑定 taskId/taskCreatedAt/resultId/sourceEngine。IndexedDB 的 putCheck 只接受 exact completed attempt 且 fileExists===true，未知/缺失/已删除文件均拒绝。
  2. background.js 在终态事件与快速完成回读时读取 Chrome DownloadsItem.exists 并写入账本；图片下载的 queued audit 同时持久化合法 taskCreatedAt。这只是浏览器文件存在快照，不把 exists 当作内容正确或来源真实的证明。
  3. gallery.js 的普通下载、原图重试、单图重试及本地高清候选下载均携带当前图库 generation；避免恢复后同一 taskId 的旧代次下载凭证被误关联。
  4. quality-core.js 将 fileExists===true 设为传输文件核验的必要条件；磁盘文件不存在/状态未知分别返回明确的 inconclusive 原因。核验回执携带 taskId、taskCreatedAt、resultId、sourceEngine；当前账本基线任一字段变化时旧回执降级为 DOWNLOAD_VERIFICATION_BASELINE_CHANGED。
  5. quality-manager.js 在读取所选本地文件前、写入核验结果前各重新查询一次 chrome.downloads.search({id})，要求同一下载项仍为 complete、exists=true 且 bytesReceived/totalBytes 与原始尝试一致；不保存绝对文件路径、不上传文件。
- **回归补强**：更新 tests/main-v4-download-verification-baseline.cjs（磁盘文件删除、存在性未知、图库 generation 漂移）；tests/quality-core-sha256.cjs 与 tests/main-v4-download-verification-atomic-joint.cjs（核验基线必须带 fileExists）；tests/cross-module-storage-download-regression.cjs（图片与 PDF 资源快速完成回读保留 exists=true）。Guard 的 quality-core/download-ledger/quality-manager/background/gallery 与测试 Blob pins 已同步。
- **精确 Blob**：download-ledger.js 44a3d8624f43915434000c064fca3e82b42400e7；background.js 5f7cf79c347b29b397fe786324f2ed686c6534a4；gallery.js ca04848ea55d383a7f751c4e680906ef7d631037；quality-core.js c99b22c9fb000c12867c0d2965abaebc9e1b049b；quality-manager.js 42db6dc512524cab05cde4c43917580dd4a18a96；baseline test 22eae6e48da5f7fb3307567bbf63edfb5e4ecc9d；SHA test e7041ebeb407c3a7d76d57ec49086953f3e94e0d；atomic joint test fd41d7d26c431702ac12ead537e2fee15b2febc7；cross-module test e8f5b8166811b6cccbdc45bd339862178239e3bd；Guard b78ebf7e908aab5bda9ff97e10109a4e0215574d。
- **工具侧验证**：受影响 JS/CJS 文件已做 V8 语法解析；以当前 quality-core.js 精确 Blob 运行定向 V8 断言：合法磁盘存在且原图 SHA 匹配返回 verified-pass；fileExists=false 返回 DISK_FILE_MISSING；旧核验回执遇到磁盘状态或 taskCreatedAt 变化均返回 DOWNLOAD_VERIFICATION_BASELINE_CHANGED。该验证不等于完整 Node CJS 执行。
- **仍未执行**：原生 Node 完整 CJS、Python Guard、有效 GitHub Actions Job、真实 Windows Chrome 下载目录/磁盘删除再核验/浏览器重启恢复、真实图库来源页面与跨代次重开操作均 NOT_RUN。Chrome exists 是下载项存在性快照，不代替用户选定文件的字节与像素核验，也不证明来源真实性。
- **下一步**：继续把任务中心恢复读取、图库 generation、下载账本 attempt 与 source/photo evidence 做交叉回读；特别验证图库重开后按 taskId+taskCreatedAt+resultId 找回对应下载尝试及核验状态，禁止跨代次借用旧证据。


## 2026-12-20｜下载账本核验回执身份原子绑定补强（DOWNLOAD-DISK-GALLERY-GENERATION-01 续记）

- **复核发现**：IndexedDB `putCheck()` 原先只验证下载 ID/完成态和传入的浏览器 `diskItem`，没有在账本边界验证 attempt 自身 `fileExists/diskCheckedAt`，也没有要求回执中的 `taskId/taskCreatedAt/resultId/sourceEngine` 与 attempt 完全一致。
- **生产源码修复**：`download-ledger.js` 现在要求 attempt 为 completed、`fileExists===true` 且 `diskCheckedAt` 是正安全整数；四个图库/来源身份字段必须逐项与 attempt 相同，否则拒绝 `VERIFICATION_IDENTITY_MISMATCH`。浏览器当前 `DownloadsItem` 仍需单独确认 `state=complete / exists=true / bytesReceived` 匹配。约束位于 IndexedDB 持久化入口，不依赖界面。
- **回归**：原子联合测试增加缺失磁盘存在性/检查时间，以及 `taskId`、`taskCreatedAt`、`resultId`、`sourceEngine` 四类跨身份回执拒绝用例；原有键顺序、账本竞态、总字节变化和清理原子性测试保留。
- **精确 Blob**：`download-ledger.js` `f7fd09a75e953d4e391ca49d628d5e7653d80a0f`；`tests/main-v4-download-verification-atomic-joint.cjs` `7db51840c182358502e02b5f7c202da7a6ba61a5`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。
- **验证边界**：两份 JS/CJS 已通过工具侧语法解析。原生 Node 完整 CJS、Python Guard、有效 Actions Job、真实 Windows/Chrome 落盘与删除后复核仍 NOT_RUN。


## 2026-12-20｜下载账本兼容快照防复活（DOWNLOAD-AUDIT-IDB-AUTHORITY-02）

- **根因**：`updateDownloadAudit()` 每次下载事件都把 `chrome.storage.local.downloadAudit` 当作迁移源重新导入 IndexedDB。即使 IndexedDB 已经删除某条历史尝试，只要兼容快照因异常/旧版本滞留，后续任意下载事件就可能重新导入该记录，破坏“IndexedDB 是唯一权威账本”的删除语义。
- **生产修复**：下载事件更新不再触发 legacy migrate，也不再在 IndexedDB 可用时回退读取兼容快照；只有当前 IndexedDB 中存在的记录才接受终态更新，新下载仍以 queued 准入创建记录。一次性 legacy 导入保留在质量管理器初始化流程，兼容快照只用于旧 UI/备份过渡，不再参与每次写入的权威判断。
- **回归与工具侧 V8**：`tests/cross-module-storage-download-regression.cjs` 增加“IDB 记录已删除但 Storage 快照仍残留”场景，执行生产 `updateDownloadAudit` 片段后断言旧记录未复活；另以当前 background.js 精确片段运行 3 项 V8 行为探针：缓存残留不复活、新下载可落账、迟到 interrupted 不降级 completed，3/3 PASS。
- **精确 Blob**：background.js `8df35a7a8707515902b80ba9bb69ac328c49e3c5`；交叉回归 `7dbc778b6c9a661411e64cbac5dcb0cef80ef5ce`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。
- **边界**：这是工具侧 V8 定向行为探针，不是原生 Node 完整 CJS、Python Guard、Actions Job 或真实 Chrome/Windows 文件删除验收；这些仍 NOT_RUN。


## 2026-12-20｜图库下载来源证据闭环（GALLERY-DOWNLOAD-SOURCE-RECEIPT-01）

- **断点**：图库卡片的 `photoEvidenceSyncStatus="synced"` 是可变快照字段；下载入口此前只检查该标志与 `photoEvidenceId`，没有在实际提交前回读规范照片证据库，无法排除证据记录被清理、源页面/候选 URL/字节摘要变化或任务代次错配。
- **生产修复**：`gallery-quality.js` 新增 `readGalleryDownloadEvidence()`，在与照片证据写入相同的 Web Lock 下，一次读取具名图库/活动别名和照片证据库，并校验 taskId+createdAt；新增 `photoEvidenceMatchesImage()`，把 receipt 的 evidenceId、任务代次、engineId、resultId、preview/candidate/final URL、SHA-256、字节长度、MIME、原图尺寸、assetId、sourcePage/sourcePages 与当前卡片逐项匹配。没有匹配规范 receipt 的“synced”卡片会在下载 payload 中降级为 not-synced 并清除 photoEvidenceId，后台不得把它记为 verified-original。
- **下载入口集成**：`gallery.js` 的下载前重读改为同时读取图库快照和照片证据库；继续检查本地任务代次、卡片身份、下载选择及来源页面未漂移。保留空 taskId 的 legacy extractedImages 读取路径，但其没有规范照片 receipt，不能获得 verified-original 资格。
- **回归**：`tests/m148-photo-evidence-sync.cjs` 增加规范 receipt 正例、sourcePage 漂移拒绝、gallery generation 漂移拒绝、同锁快照/证据联合读取及 stale task 拒绝。工具侧 V8 对精确生产 helper 执行 6/6 定向断言通过（receipt 匹配、来源漂移、代次漂移、锁内快照联合读取、stale claim、generation mismatch）。
- **精确 Blob**：`gallery-quality.js` `90d01902d5767989a313fe42f270e0d677570cb1`；`gallery.js` `96faf990991814e22a0aecc71b4f41027f2c8fe9`；`tests/m148-photo-evidence-sync.cjs` `71121cfe0745feeffa140f4dc44f4168d6746f4f`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。
- **边界**：helper 级 V8 行为探针不等于原生 Node 完整 CJS/完整测试文件运行，也不证明真实网站/Windows/Chrome 实际文件字节；这些仍 NOT_RUN。


## 2026-12-20｜任务恢复中心接入下载一致性摘要（TASK-RECOVERY-DOWNLOAD-CHAIN-01）

- **生产改动**：任务恢复中心现在加载 IndexedDB 下载账本与质量摘要模块；对每个具名图库只按精确 `taskId + taskCreatedAt` 关联下载尝试和核验回执，展示下载项数、传输完成数、上次确认文件存在/缺失/未知数、核验通过数及缺失来源凭据数。显示“上次确认”而非“当前存在”，不把历史 `DownloadsItem.exists` 快照冒充实时磁盘检查。其他代次记录不会混入当前恢复卡片。
- **恢复安全**：仅增加只读证据展示；不自动恢复下载、不自动重传、不自动导航、不自动续页。恢复中心原有的原 Document/上传回执人工核对门槛保持不变。
- **回归与 V8**：新增 `tests/main-v4-task-download-chain.cjs`，以真实 `quality-core.js` 汇总函数检查同任务/同代次关联、已核验与来源凭据计数、磁盘缺失/未知分层及跨代次隔离。工具侧 V8 语法解析 4/4 PASS；行为断言 3/3 PASS。不是原生 Node 完整 CJS。
- **精确 Blob**：`tasks.js` `f9e2b46e4db9b9b186dcd3ae4b21e1341f3571ce`；`tasks.html` `e9f8750a8ffc997c10066f26b5dfcf1b2d7ad980`；测试 `e45eb91930456d2c9624babebd8d828b8e706afd`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。
- **边界**：真实浏览器文件是否仍存在，仍须在核验时重新调用 Chrome Downloads API；本恢复卡片只呈现账本的历史快照。原生 Node、Python Guard、有效 Actions Job、Windows/Chrome 实机与实际字节验收仍 NOT_RUN。


## 2026-12-20｜下载提交入口代次完整性收口（DOWNLOAD-ENTRY-GENERATION-CLOSURE-02）

- **交叉检查发现**：图库有一个单图直接下载入口虽然已在提交前重读图库，但 payload 漏带 `taskCreatedAt`；此外，后台 `downloadImages` 原图认证门禁虽记录代次，却未把有效代次/任务/结果/引擎身份设为 `verified-original` 的必要条件。其他入口已有 generation 字段，单图入口是遗漏路径。
- **生产修复**：`gallery.js` 单图下载补传 `context.createdAt`；`background.js` 现在要求 taskId、正安全整数 gallery generation、resultId、sourceEngine 与已同步 photoEvidenceId 同时存在，才允许写入 `quality="verified-original"`。缺失或非法代次仍可下载，但只会记录为 unverified-candidate，不获得原图认证。
- **回归**：交叉下载测试为有效 fixture 补齐任务身份，并增加 taskCreatedAt=0 时不能获得 verified-original 的负例；任务下载链测试增加单图入口 generation 结构断言。
- **精确 Blob**：`gallery.js` `ed14ad932112d56b19c7a69248fa73ffe6583b91`；`background.js` `218acd76c1df8798b5d1dbaaacbb2342951041f7`；`tests/cross-module-storage-download-regression.cjs` `1b0c24183f243324ef525381c1a18c45f8c3f696`；任务下载链测试 `2f06f7767b988a77256491471a2b514c570f9b04`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。
- **验证边界**：受影响 JS/CJS 已做工具侧语法解析；完整交叉 CJS 仍待原生 Node 运行，真实 Chrome 下载项、Windows 文件字节与恢复操作仍 NOT_RUN。


## 2026-12-20｜规范照片回执元数据逐字段复核（GALLERY-SOURCE-RECEIPT-METADATA-02）

- **追加收口**：在原有 task/generation/result/engine、原图 URL、SHA、字节数、MIME、尺寸与 sourcePage/sourcePages 比对上，进一步要求规范照片证据的 verification status 与图库卡片一致；若卡片带有 searchTaskId、engineRunId、galleryId、galleryItemId、evidenceId、verificationId、sourceId、sourceUrl 等身份元数据，也必须逐字段与规范 receipt 一致。任何字段漂移都将该卡片的同步标志降级，不再把它用于 verified-original 下载认证。
- **回归与验证**：`tests/m148-photo-evidence-sync.cjs` 增加 sourceId 和原图验证决策漂移负例。工具侧 V8 对精确 `photoEvidenceMatchesImage` 生产函数执行 5/5 定向断言通过；JS/CJS 语法解析 2/2 PASS。完整原生 Node 测试尚未执行。
- **精确 Blob**：`gallery-quality.js` `b0f12a7987d3aa073aab2547cdeb1874af530333`；`tests/m148-photo-evidence-sync.cjs` `be9eba02e75b0b1efe1c55d247f158435e4ab3ab`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。


## 2026-12-20｜下载账本旧快照一次性迁移与去重权威统一（DOWNLOAD-LEDGER-ONE-TIME-MIGRATION-03）

- **进一步根因**：上一轮虽阻止 `updateDownloadAudit()` 每次重导旧快照，但 `reserveDownloadIdentity()` 仍把 Storage 兼容缓存与 IndexedDB 合并用于重复判断。这样删除后的陈旧缓存虽不再复活账本，却仍可能永久阻止同一图库结果重新下载；完全忽略缓存又会漏掉尚未迁移的旧记录。
- **生产修复**：`download-ledger.js` 升级 IndexedDB schema 到 v2，新增 `meta` store 与 `legacy-snapshot-v1` 持久标记；`migrate()` 在一个 IndexedDB 事务内只导入一次，标记存在后绝不再次从兼容缓存导入。下载准入在第一次 reservation 时先调用该一次性迁移，然后只用 IndexedDB 记录做去重；Storage 快照不再参与权威判断。常规下载状态更新仍不触发迁移。
- **回归**：原子账本测试覆盖首次导入、删除后重复迁移不复活、标记后新增旧缓存行也不导入；跨模块测试覆盖旧缓存首次迁移仍能阻止重复下载，以及 IDB 删除后旧缓存不再阻止新下载。工具侧 V8 对真实迁移函数执行 4/4 断言，对真实 reservation 片段执行 2/2 断言通过。
- **精确 Blob**：`download-ledger.js` `9cccc4e9b4149e064fb2cc2167ec0b58ce8b391f`；`background.js` `fe2ccd22aba61403585471af6734e23b695066ff`；`tests/main-v4-download-verification-atomic-joint.cjs` `233869b22224f4b30af5e484af70a2f4dfaa493c`；`tests/cross-module-storage-download-regression.cjs` `724e0f91f22e2a08aab63113a6877d6680740d77`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。
- **边界**：以上是工具侧 V8 定向执行，不是原生 Node 完整 CJS/IndexedDB 浏览器实现；真实扩展升级、旧用户数据迁移、Chrome/Windows 文件落盘和实际字节核验仍 NOT_RUN。


## 2026-12-20｜失败下载重试入口统一经过图库证据回读（GALLERY-RETRY-SOURCE-PROOF-03）

- **交叉发现**：标准下载和单图下载已走规范照片证据回读，但“仅重试勾选原图”批量入口及单项失败重试仍直接使用页面内存中的图片对象，绕过了 `readGalleryDownloadEvidence()`，因此陈旧的 `photoEvidenceSyncStatus="synced"` 可能在重试入口被重新信任。
- **生产修复**：新增 `rereadGalleryDownloadImages()`，在同一图库 Web Lock 下重读任务快照与照片证据库，验证任务代次、卡片身份、来源页及原图候选 URL；规范 receipt 缺失/不匹配时将卡片降级为 not-synced 并清空 photoEvidenceId。批量原图重试和单项原图/预览重试均必须先通过该回读，源/候选地址漂移则拒绝提交。
- **回归与 V8**：任务下载链测试静态约束批量/单项重试均调用该 helper；工具侧 V8 对精确 helper 执行 3/3 行为断言：正确回执保留、回执缺失降级、来源变化阻断重试。完整原生 Node CJS 仍待执行。
- **精确 Blob**：`gallery.js` `20ecc5f3254ebe03ea4528dd59ef292f15c44833`；`tests/main-v4-task-download-chain.cjs` `50603c28e2545491df681bddb6be225aa6b81449`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。


## 2026-12-20｜恢复中心来源回执按锁内当前快照复核（TASK-RECOVERY-SOURCE-RECEIPT-02）

- **补强**：任务恢复中心不再仅按下载账本中的 `photoEvidenceId` 字符串计数。它会调用与图库写入相同的 `readGalleryDownloadEvidence()`，将锁内读取的当前图库快照与照片证据记录作为一个证据集；只在 receipt 对应当前 resultId/engineId 的图库卡片、任务代次、来源页与字节证据都匹配时，才把下载尝试计为“来源回执匹配”。读取失败与空证据库分开呈现；孤立/失配的 evidenceId 计为回执失配，声称 verified-original 但没有当前有效回执的记录计为原图认证缺凭据。
- **一致性细节**：恢复卡片使用同一锁内返回的 snapshot 参与回执匹配，避免先读 `chrome.storage.local.get(null)` 后再读证据库造成同代次图片更新时跨快照拼接。展示的磁盘存在性仍明确标注为上次确认值，不代表刷新瞬间的文件状态。
- **回归与 V8**：任务下载链测试覆盖同代次 receipt 命中、孤立 evidenceId、sourcePage 漂移、证据库未读取状态及跨代次隔离。工具侧 V8 对当前 `galleryDownloadChain` 执行 3/3 断言通过；相关 JS/CJS 语法解析 12/12 PASS。
- **精确 Blob**：`tasks.js` `e0bce4282a497a4c48a2f18a3d4c4a77ab941d3a`；`tasks.html` `a9fb126cfb66850df8e383c1f47b9eeacb9a1925`；测试 `fc808d064606f955f9877b5fa2b6c08ff309e84b`；Guard `639c96b563e0f817f5354b7e762029e72a608c12`。
- **边界**：工具侧 V8 与语法解析不等于原生 Node 完整测试、Python Guard 或 Windows/Chrome 实机验证；这些仍 NOT_RUN。


## 2026-12-20｜浏览器下载项与本地文件名/字节绑定（DISK-FILE-IDENTITY-PROOF-01）

- **发现**：原落盘核验虽重新查询指定 Chrome downloadId、要求 `state=complete`、`exists=true`，并比对接收字节数，但用户选择的本地文件只按大小/像素/SHA 核验；对于没有预期 SHA 的候选图，仍缺少所选文件与该下载项本身的文件名绑定。
- **生产修复**：`quality-core.js` 新增 `browserFileProof()`，要求下载 ID、complete 状态、exists=true、浏览器 `filename` basename 与用户选定 `File.name` 完全一致，且文件大小、浏览器 `bytesReceived`、账本基线字节数相等；已知 `totalBytes` 也必须一致。`quality-manager.js` 在读取本地文件前和最终写入核验回执前都执行该 proof；文件名、磁盘存在性或字节数不匹配时拒绝，不会写入 verified-pass。
- **回归与 V8**：`tests/quality-core-sha256.cjs` 覆盖文件名正确/错误、exists=false、文件字节不符、totalBytes 不符 5 类情形；工具侧 V8 精确生产 helper 5/5 PASS。相关 JS/CJS 语法解析 12/12 PASS。
- **精确 Blob**：`quality-core.js` `78f679bc8dd7f5f72e2e0c5b1b7d7d641276dcb7`；`quality-manager.js` `5eed95b0665a67307119277cc6d4bf1c91d2688c`；`tests/quality-core-sha256.cjs` `17443555c99a42a3cca6895319d4557b792444dc`；Guard `381aff9e54fa839e54ceef3851a4045e524df7cc`。
- **边界**：工具侧验证不等于 Chrome/Windows 文件系统实测；需要在真实扩展中确认下载路径 basename、浏览器存在状态、用户文件选择与实际 SHA 的完整链。原生 Node、Python Guard、有效 Actions Job 与实机仍 NOT_RUN。


## 2026-12-20｜本轮跨模块数据一致性链当前基线（DOWNLOAD-GALLERY-DISK-RECOVERY-CLOSURE）

- **闭环顺序**：图库任务代次与来源页 → 规范照片证据 receipt（SHA/字节/MIME/尺寸/候选与最终 URL）→ 下载准入身份（taskId/taskCreatedAt/resultId/sourceEngine/photoEvidenceId）→ IndexedDB 下载尝试与 Chrome DownloadsItem 终态 → 当前文件存在性、basename、实际接收字节与用户选定 File 的一致性 → SHA/像素核验回执 → 任务恢复中心按同一任务代次回连来源 receipt 和下载账本。
- **最终源码身份**：PR #102 当前 head `431d425fdd563f4c4021ad67eccb9dd30d3240d7`，状态 Open / Draft / 未合并。核心 blobs：background `fe2ccd22aba61403585471af6734e23b695066ff`；download-ledger `9cccc4e9b4149e064fb2cc2167ec0b58ce8b391f`；quality-core `78f679bc8dd7f5f72e2e0c5b1b7d7d641276dcb7`；quality-manager `5eed95b0665a67307119277cc6d4bf1c91d2688c`；gallery-quality `b0f12a7987d3aa073aab2547cdeb1874af530333`；gallery `20ecc5f3254ebe03ea4528dd59ef292f15c44833`；tasks `59a7b86ae25cefb03d15de097e086e434a066685`；Guard `381aff9e54fa839e54ceef3851a4045e524df7cc`。
- **最终回归 blobs**：跨模块下载 `724e0f91f22e2a08aab63113a6877d6680740d77`；下载核验原子事务/IDB v1→v2 migration `3dd60507a36cd42ed0b776f17c5b797342ea0d28`；本地文件 SHA/浏览器 basename `17443555c99a42a3cca6895319d4557b792444dc`；照片证据同步 `be9eba02e75b0b1efe1c55d247f158435e4ab3ab`；任务恢复下载链 `07d945803792334f1d6bd635569d792b95b5b53f`。
- **工具侧验证**：最终 12 个受影响 JS/CJS 文件语法解析 12/12 PASS；本轮分批 V8 定向行为探针累计 34 项通过，覆盖 migration 标记/旧库升级、reservation 去重、缓存不复活、终态乱序、磁盘存在性刷新、文件名与字节绑定、来源 receipt 匹配/漂移拒绝、重试入口、任务代次恢复汇总。
- **未完成的实机门槛**：没有执行原生 Node 完整 CJS 套件、Python Guard、有效 GitHub Actions Job、Windows Chrome 扩展安装升级、真实下载文件系统落盘/删除/重命名及真实字节 SHA 对照。因此当前只能确认源码与工具侧定向探针，不能标记实机或完整验收 PASS。


## 2026-12-20｜原图字节长度进入下载审计与质量历史闭环（DOWNLOAD-ORIGINAL-BYTE-LENGTH-CONTINUITY-01）

- **生产整改**：`background.js` 在确认当前原图候选及照片证据同步有效后，将 `originalByteEvidence.byteLength` 写入 `verifiedOriginalByteLength`；`download-ledger.js` 将该字段纳入持久尝试白名单，并将 `expectedOriginalBytes` 纳入核验回执白名单。`quality-core.js` 在本地文件核验时要求实际文件大小同时匹配浏览器下载字节基线与原图证据字节长度；质量历史分组、回执新鲜度校验、JSON/CSV 导出均保留该字段。`quality-manager.js` 的 IndexedDB 写入及旧存储回退路径均绑定 SHA-256、photoEvidenceId 和原图字节长度，避免回执与来源证据脱节。
- **失败闭合**：原图字节长度与下载文件长度不一致时返回 `verification-inconclusive / ORIGINAL_BYTE_LENGTH_MISMATCH`，不授予原图字节匹配结论；新字段缺失的旧记录仍按旧证据等级处理，不补造字节长度。
- **回归变更**：更新 `tests/quality-core-sha256.cjs`、`tests/cross-module-storage-download-regression.cjs`、`tests/main-v4-download-verification-atomic-joint.cjs`，覆盖字节长度从原图证据进入下载账本、进入质量导出、错误字节长度拒绝及原子回执拒绝。
- **工具侧行为探针**：当前生产 `quality-core.js` 的 SHA/字节匹配与字节不匹配行为 2 项通过；代次分组隔离 1 项通过；下载账本 attempt/check 字段清理 2 项通过；`putCheck` 内存 IndexedDB 模拟中正确回执写入、错误原图字节长度拒绝 2 项通过。以上均为工具侧 V8 / 模拟验证，不替代原生 Node 测试或真实浏览器事务。
- **精确源码提交**：`2c1ff98a90b7a2fe78b2f73fc7545fed5cfeefa4`；涉及 background、download-ledger、quality-core、quality-manager 及上述三份回归测试。
- **CI 与实机边界**：Actions Run `50610475820` 为 `push` 事件，结束为 failure，但 Jobs=0、Artifacts=0；当前提交没有可用的 `pull_request` 运行记录。故本轮原生 Node CJS、有效 Actions Job、Python Guard、Chrome IndexedDB/Downloads API、Windows 实际落盘与原图字节对照均不得标记 PASS，状态为 NOT_RUN / BLOCKED。PR #102 继续 OPEN / DRAFT / TEST-ONLY。


## 2026-12-20｜下载去重摘要必须与任务/结果元组及代次共同绑定（DOWNLOAD-DEDUPE-HASH-TUPLE-BOUNDARY-02）

- **发现与修复**：下载准入原先在持久账本中只要 `identityHash` 相等且代次相同就认定为同一下载身份；质量历史也以摘要与代次分组。若记录摘要损坏、被错误复用或与存储的 task/result 元组不一致，会造成跨任务误去重或历史误合并。现在 `background.js` 要求摘要命中同时匹配账本 140 字符边界内的 taskId/resultId 元组；无摘要的旧记录按有界元组保守处理；`quality-core.js` 的逻辑分组键同时包含摘要、taskId、resultId 和 taskCreatedAt。
- **代次规则保留**：同一 taskId/resultId/代次仍去重；明确不同的有效代次互不阻塞；缺少代次的旧记录仍按歧义身份保守阻塞。长 resultId 仍依靠完整摘要区分，存储元组按既有 140 字符上限匹配。
- **回归与工具侧验证**：更新跨模块下载回归与质量 SHA 测试，新增“摘要相同但 task/result 元组不同”隔离。当前生产源码 V8 探针：不同元组/相同摘要允许准入、同代次相同元组阻止重复、新代次允许准入、质量历史错误摘要复用分组隔离，均 PASS；受影响 7 个 JS/CJS 文件语法解析 7/7 PASS。
- **精确源码提交**：`d3e389c782485cb56e91420bb16d2dbfa528d1a2`，修改 background、quality-core 及两份回归测试。
- **验证边界**：这些是工具侧 V8 行为探针和语法解析，不等于原生 Node CJS、Python Guard、有效 Actions Job 或 Chrome/Windows 实机验收；相关门槛仍 NOT_RUN / BLOCKED。PR #102 保持 OPEN / DRAFT / TEST-ONLY。


## 2026-12-20｜下载账本、浏览器落盘、图库来源与任务恢复统一基线（DOWNLOAD-GALLERY-DISK-RECOVERY-CURRENT-BASELINE-20261220）

- **PR / 源码身份**：PR #102，base `c96974d8703c285e40ed97ff960b95d31dddfc03`，源码基线 HEAD `017069123f5a6bd3cfaa2613b800c04d5f103efa`，状态 OPEN / DRAFT / 未合并 / TEST-ONLY。此记录提交后只推进文档与 Guard 检查点，不改变产品版本或发布状态。
- **核心源码 Blob**：background `798bc0eb3c693da8b3b0a96d3329e924f16623d0`；download-ledger `90a123b7689a70b171b3051b7fd2d6d41e4ecbe3`；download-disk-evidence `fe9cdd789b62e7ffd4bb358665baa4f51afbe757`；quality-core `e9f68ce64378a571f40fceb532e7865d5de044b1`；quality-manager `71309b0ee8aad7c6ef584327bd133e6513155973`；gallery-quality `b0f12a7987d3aa073aab2547cdeb1874af530333`；gallery `4733283341da2998142a4e79f1876f61d5d19008`；tasks `55ce96c9ef87e3ef100b6e6fd4ddee3c1180d968`；tasks.html `84b4481c341722e57e44378e1ec22e7f72676e18`；gallery.html `153f93447e496b08c00102dff939f294f6ea5241`；workflow `e2c3509bd8440f5b519b4b98cf8c91ee5c870ec0`；focused PR CI `cc0410fa92966e3c7d55286882c906902c2ec1bc`；Guard `c4d92f0f6e66d4780b37f87586f7a15745334965`。
- **核心回归 Blob**：跨模块下载/Worker/alarm `4660a50510a30319d91884df8ce537fdec25ac28`；下载核验原子事务/账本字段 `a0b2ae2c0c94c1fc59458ddfe62538c632f1c318`；SHA/原图字节长度与质量历史 `8118fe0904f6fa21674f1e14bc1797f7123a0780`；任务恢复来源链 `3a5c8ccfb3b8d8b7d0978ef5557460b25b996319`；质量历史实时磁盘回读 `042eb94b4eec2976cdb86dae21ef9631415f542c`。
- **统一链约束**：原图 SHA-256 与 byteLength 同时进入下载 attempt、文件核验回执、质量分组与导出；去重摘要必须与 taskId/resultId 元组及 taskCreatedAt 共同匹配；Chrome DownloadsItem 当前状态、exists、basename、接收字节与用户选择的本地 File 逐层核对；任务恢复中心与质量历史共用 `download-disk-evidence.js`，对最近 50 条 completed 下载以并发上限 6 实时回读 Chrome DownloadsItem；仅在下载账本锁内复核 attempt 身份后写回当前磁盘状态，失败、非终态、竞争和窗口外记录均显示 unknown；质量历史保留历史 SHA/质量回执并以 currentDiskStatus 区分当前文件状态；MV3 重启后的下载状态由单一周期 alarm、启动恢复和公平轮转游标补偿。
- **本轮工具侧验证**：11 个受影响 JS/CJS 文件语法解析 11/11 PASS；下载恢复状态机 V8 探针 5/5 PASS；105 条 pending 的两轮公平扫描与 1 分钟周期 alarm PASS；任务恢复来源 receipt SHA/byteLength/尺寸/preview-only 判别 5/5 PASS；质量核验的正确 SHA/字节长度通过、字节长度不符与 SHA 不符拒绝 3/3 PASS。以上均为工具侧 V8，不等于原生 Node、真实 IndexedDB 或 Chrome 文件系统。
- **Guard 完整性**：Guard 的授权回归映射与 supplemental pin 已同步当前跨模块测试及磁盘回读测试 Blob；新增 focused PR CI 工作流也纳入精确 Blob pin。
- **CI 与宿主边界**：新增 focused PR CI 后，Run `50618223767` 首次取得真实 `pull_request` Runner（Node 20.20.2），首个原生 CJS 在测试装配阶段失败：VM 只加载 background.js 局部片段，遗漏生产脚本后段声明并由完整脚本提升的 `isGalleryRetryGeneration` / `galleryGenerationMatches`。已修正测试从同一生产源加载这两个函数，测试 Blob 更新为 `4660a50510a30319d91884df8ce537fdec25ac28`；修复后重跑结果待回执。原 main 集成准入 workflow 的 Push 零 Job 不计测试结果；原生 Node 完整 CJS、Python Guard、Chrome IndexedDB/Downloads API、Windows 扩展安装升级与真实文件落盘/删除/重命名/SHA 对照仍 NOT_RUN / BLOCKED。零 Job run 不算测试失败，也不算通过。
- **协作边界**：本环境无真实子代理 spawn 接口；未虚报并行 Agent 或独立审查。PR #102 保持 Draft，不合并、不打包、不发布。


## 2026-12-20｜下载去重必须允许中断后的同代次重试（DOWNLOAD-RETRY-INTERRUPTED-DEDUPE-03）

- **根因**：`background.js / reserveDownloadIdentity` 在摘要、任务/结果元组和代次匹配后提前返回 `sameIdentity && sameGeneration`，使后续原本用于区分 `queued / downloading / completed` 的状态白名单成为不可达代码；`interrupted` 记录因此永久阻止同代次重试。
- **生产修复**：去重条件收束为 `sameIdentity && sameGeneration && status ∈ {queued, downloading, completed}`。中断记录允许重新准入；活动/已完成记录仍阻止重复；不同有效代次仍相互隔离；摘要与有界 taskId/resultId 元组仍必须同时匹配。
- **回归加固**：跨模块 CJS 新增 queued、downloading、completed 三种状态均拒绝重复准入的明确断言；原有 interrupted 同代次重试断言继续保留。
- **Guard 同步**：background 精确 Blob pin 更新至 `798bc0eb3c693da8b3b0a96d3329e924f16623d0`；跨模块回归 pin 更新至 `79e3b47b3f6086b8a6aa1050e47e70c78538be6b`；quality-core generation 异常值隔离 pin 已由前序提交同步。
- **工具侧验证**：生产去重 V8 探针：queued/downloading/completed 阻止重复、interrupted 允许重试、新代次允许准入、不同任务元组允许准入，6/6 PASS；background、quality-core、download-ledger、quality-manager、tasks 和跨模块 CJS 均通过语法解析。原生 Node、Python Guard 与 Actions 有效 Job 尚未执行。
- **源码提交**：生产修复 `eaa3dd178c7d142ae252fc6005e84f9b7355a41c`；本次回归与 Guard 更新以 `eb4ee552f73541686f638145b0e5553da4365a5a` 为父提交。
- **验收边界**：工具侧 V8 不替代原生 Node CJS、Python Guard self-test、真实 Chrome Downloads/Alarms API 或 Windows 文件系统落盘核验。PR #102 保持 OPEN / DRAFT / TEST-ONLY。


## 2026-12-20｜质量核验回执必须证明其 SHA 与真实性声明（DOWNLOAD-VERIFY-RECEIPT-AUTHENTICITY-04）

- **发现**：持久化核验回执已绑定下载 attempt 的 SHA、原图证据 ID 和 byteLength，但此前 `putCheck` 仍可能接受字段互相矛盾的回执，例如 status=verified-pass 却携带不同的实际 SHA、未证明的 authenticity 或 pending 的 contentHashStatus；这会让质量历史存入与来源证据不一致的成功结论。
- **生产约束**：`download-ledger.js / putCheck` 现在拒绝未知核验状态；当 attempt 有原图 SHA 时，verified-pass 必须同时满足 actual sha256 = expected SHA、originalAuthenticity=sha256-match、contentHashStatus=matched；任何 sha256-match 声明也必须有相同来源基准；verified-pass 若存在原图字节基线，实际 bytes 必须等于 expectedOriginalBytes。拒绝时不写入 checks，且与 attempt 的原子事务保持一致。
- **回归**：`tests/main-v4-download-verification-atomic-joint.cjs` 覆盖 forged actual SHA、forged authenticity、forged content hash status、来源 SHA/照片证据 ID、byteLength 漂移和原子事务；当前 test Blob `a0b2ae2c0c94c1fc59458ddfe62538c632f1c318`。
- **Guard**：download-ledger Blob `90a123b7689a70b171b3051b7fd2d6d41e4ecbe3`、atomic regression Blob `a0b2ae2c0c94c1fc59458ddfe62538c632f1c318` 已由 Guard `50e20af609953a07ff2978e5c7c9bd10f4124a48` 精确 pin。
- **工具侧验证**：内存 IndexedDB 模拟中，匹配 SHA/真实性/字节长度的回执写入成功；伪造 actual SHA 和伪造 authenticity 均拒绝，checks 不被污染。此前去重状态 V8 6/6、原图字节核验与任务 receipt V8 也通过。上述均不等于原生 Node/真实 IndexedDB。
- **精确提交**：生产边界修复 `7345e9bf624ee4c74440ce584745edf9b9f59105`；测试补强 `55bb43de9d7d3e71a1c7c84811ec6b48e41f2f8f`；Guard pin 同步 `eb4ee552f73541686f638145b0e5553da4365a5a`。
- **CI/实机限制**：最近可查 Actions Run `50612799282` 为 push 事件，failure，但 Jobs=0、Artifacts=0；当前 PR head 没有新 pull_request Runner 证据。原生 Node 完整 CJS、Python Guard self-test、Chrome 原生 IndexedDB/Downloads API 和 Windows 实际文件 SHA 对照仍 NOT_RUN / BLOCKED。


## 2026-12-20｜磁盘证据 CAS 深层比较与跨页面同下载探针互斥（DOWNLOAD-DISK-EVIDENCE-CAS-AND-LEASE-05）

- **根因 A：深层证据误判**：`download-disk-evidence.js / sameAttempt` 原先用 `!==` 比较每个顶层字段；IndexedDB/Chrome Storage 回读会产生新的嵌套对象实例，来源证据对象即使字节内容完全相同也被误判为不同 attempt，导致合法磁盘探针被拒绝；若仅比较选定字段，又会漏掉后续新增的嵌套来源证据变化。
- **生产修复 A**：对 attempt 除 `diskProbeId` / `diskEvidenceFresh` 以外的全部可持久化字段做递归、键排序的结构化 canonical 比较；嵌套原图 SHA、候选 URL 和来源证明在读回对象身份变化时仍可正确匹配，任何深层证据变更仍使 CAS 失效。
- **根因 B：跨页面同记录重复探针**：任务中心和质量页各自拥有六槽全局探针预算，但此前只共享槽位上限，没有按 downloadId 互斥；两个页面可同时覆盖同一行 `diskProbeId`，重复调用 Chrome Downloads API，并让先发起的合法探针因 lease 被覆盖而无法提交。
- **生产修复 B**：新增 `jingsou-download-disk-attempt:<id>` Web Lock，按下载 ID 跨扩展页面互斥整个 reserve → browser search → CAS writeback 生命周期；另保留六槽全局查询预算。页面关闭后 Web Lock 自动释放，不依赖可能遗留的持久化 token 作为永久锁。
- **回归**：`tests/download-disk-evidence.cjs` 新增嵌套证据 JSON 回读相等、深层 SHA 变更拒绝、volatile lease 排除，以及两个页面并发刷新同一下载只触发一次 Chrome search、只有持锁页面发布 fresh evidence、成功后 lease 清除。
- **当前精确 Blob**：`download-disk-evidence.js` = `1dd918c01656c7e32fe05a4c89cad7a9f999eeaf`；`tests/download-disk-evidence.cjs` = `8a6b5207cd0940a6bee52d43c128067459e44d60`；`tools/main_integration_guard.py` = `28094b24e1115a9e2d058a5a3cf2b36771b04f55`。
- **工具侧即时验证**：模块与 CJS 语法解析 2/2 PASS；从生产模块导出的 `sameAttempt` V8 探针：嵌套对象克隆匹配 PASS、嵌套原图 SHA 变化拒绝 PASS、volatile probe 字段忽略 PASS；Guard 已精确包含当前生产模块与回归测试 Blob。以上不是原生 Node 完整 CJS 执行。
- **下一阶段实机准备**：先在完整 Git checkout 执行 `node tests/download-disk-evidence.cjs`、`node tests/cross-module-storage-download-regression.cjs`、`node tests/main-v4-download-verification-atomic-joint.cjs`、`node tests/main-v4-concurrent-engine-recovery.cjs`、`python tools/main_integration_guard.py HEAD`；随后在 Windows Chrome 实机覆盖同一下载双页面并发刷新、扩展页关闭后租约释放、文件存在/删除/改名、同名文件重试、下载中断恢复、原图 SHA/byteLength 对照、任务恢复与图库 source receipt 代次隔离。必须保存 Chrome DownloadsItem、账本快照、用户选中文件 SHA-256/字节数、图库来源证据和恢复状态的同一 downloadId/taskId/resultId/createdAt 证据组。
- **验收边界**：本环境本轮未取得有效 GitHub Actions Job（最新 Push run `50629149349` 为 Jobs=0），也未执行原生 Node、Python Guard 或 Windows Chrome 实机。不得将工具侧 V8 断言标成 CI/实机 PASS。PR #102 保持 OPEN / DRAFT / 未合并 / TEST-ONLY。

## 2026-12-20｜磁盘探针超时后仍保持同下载互斥直到 Chrome 请求结束（DOWNLOAD-DISK-PROBE-TIMEOUT-LEASE-06）

- **补充竞态**：调用方 10 秒超时先于 Chrome downloads.search() promise 结束时，若 per-download Web Lock 随调用方返回立即释放，第二个页面仍可在原查询挂起期间取得锁并发起同一 downloadId 的重复查询；仅保留六槽全局锁并不足以保证同记录互斥。
- **生产修复**：withAttemptSlot 将调用方结果与锁生命周期拆开：调用方超时后及时获得 unknown 结果，但 per-download Web Lock 继续持有到底层 Chrome 查询 promise 真正 settle；页面关闭仍由浏览器自动释放锁。全局六槽锁和 per-download 锁同时覆盖真实查询生命周期。
- **回归**：tests/download-disk-evidence.cjs 新增同一 downloadId 的挂起查询超时后，第二页面不得启动新查询；释放底层 promise 后锁才释放。
- **当前精确 Blob**：download-disk-evidence.js = 57cfb662fbb1058ab0b25c727cb5c8ea9a43c17d；tests/download-disk-evidence.cjs = 134199cc96278619717f62dbfd6db849838e7477；Guard = 496b622ee92cea2dc9102a7591b362fa516b6ddb。
- **Actions 验证**：Run `50632345646`（push）与 `50632348835`（pull_request）均在 commit `6536ca7c6b1e0bf86ae288f42e7249173b49aa47` 上取得 1 Job / SUCCESS；包括 timeout lease、同 downloadId 跨页互斥、六槽跨页上限、超时后不启动排队查询，以及完整 V4 source admission Guard。新 timeout lease CJS 已由 Node 20 Runner 执行通过。该专项仍不替代 Windows Chrome 实机验证。
- **测试准备**：在 Windows Chrome 实机验证：一个页面触发挂起查询并等待 UI 超时，另一个任务中心/质量页不得重复查询同一 downloadId；随后关闭首个扩展页，确认 Chrome promise settle 或上下文销毁后锁释放，后续查询可以正常取得新鲜 exists 状态。
- **验收边界**：Actions 最新提交是否取得有效 Runner 以 Jobs 数量为准；当前环境未执行 Windows Chrome 实机。PR #102 仍 OPEN / DRAFT / 未合并。

## 2026-12-20｜下载证据一致性专项 Runner 回归通过（DOWNLOAD-EVIDENCE-REGRESSION-RUN-07）

- **真实 CI Runner**：GitHub Actions `Download evidence consistency regression`，PR 事件 Run 50630979036，Job 156229524027，checkout head `41737feb7310fec462c782197e7e9ef071eb9ba5`，Node.js 20.20.2；Job conclusion = success。
- **通过步骤**：generation-scoped dedupe / Worker recovery；atomic download ledger / original-byte verification；original SHA-256 / quality evidence；shared current-disk evidence / cleanup-signature stability；task recovery / gallery-source evidence chain；task DB transaction completion / batch generation fences；download cleanup races / gallery recovery storage；Python Guard syntax / self-test。各步骤均为 Actions Job success。
- **关键输出**：quality SHA-256 suite 6 PASS；live quality disk evidence bounded 50 / concurrency ≤6 / failure-timeout unknown / generation fence / durable readback / stale-probe CAS / cross-page timeout fence PASS；task recovery shared durable disk evidence / latest-ledger reread / exact source receipt binding PASS；concurrent engine recovery 16 PASS；Guard self-test PASS。
- **本轮测试装配修复**：cross-module VM fixture 不再重复声明 DOWNLOAD_AUDIT_SEARCH_TIMEOUT_MS；gallery retry fixture 的 Web Locks mock 支持浏览器 callback 两种参数形式。上述修复随专项 Runner 已通过。
- **仍未覆盖**：此专项 CI 使用模拟 Chrome/Storage/Locks 环境，不证明 Windows Chrome 下载文件真实落盘、删除/改名后的 exists 变化、用户选中文件的真实 SHA-256 与 byteLength，也不等同完整 main-v4-initial-admission Guard。真实 Windows Chrome 主机验收仍待执行。
- **当前 PR**：#102 OPEN / DRAFT / 未合并；本专项 Runner 通过不代表可发布或合并。

## 2026-12-20｜分页原图候选与图库来源回归的 Runner 装配闭环（PAGE-GALLERY-PROVENANCE-RUNNER-FIX-08）

- **当前源码身份**：PR #102，记录更新前 HEAD `4118b584122f71b5e5b186b7d9058b2e91e6505d`，状态 OPEN / DRAFT / 未合并 / TEST-ONLY。此记录仅更新验收证据，不改变发布状态。
- **真实 Runner 发现**：下载一致性 PR Run `50636234024` 首次在 `tests/google-image-source-gallery-chain.cjs` 的 VM fixture 中因未加载生产 `isGalleryRetryGeneration` 而中断；后续补入生产 helper 后，又发现 `sanitizeGallerySourceProvenance` 依赖 `imageSourcePages`。跨引擎来源测试也需要在 VM 中加载同一生产代次校验函数。上述是测试装配缺陷，不是通过 stub 放宽生产身份规则。
- **跨引擎断言修正**：Runner 暴露测试仍检查旧局部名 `previous`，而当前生产回滚逻辑使用 `previousAlias`；测试断言已对齐真实变量和生产行为。对应 test Blob `ce7396311d2efa2afb50f9afed01ddb33fac8875` 已由 Guard 精确 pin。
- **生产候选池修复**：分页回归发现 `candidateUrls` 把展示缩略图 `url` 混入已有显式原图候选集合。生产 `search-continuation.js` 已调整为：存在显式原图候选元数据时只合并这些候选；仅在无显式候选时才使用旧记录的 `url` 作为兼容回退。Run `50636868348` 在该变更上执行分页策略回归，输出 `TOTAL 28 PASS 0 FAIL`，其中“fresh signed primary candidate refreshes”与签名 URL 去重均通过。
- **最新剩余测试装配问题**：同一 Run 随后在 `tests/main-v4-retry-final-write-fence.cjs` 的独立函数提取中失败：`galleryRetryGeneration` 引用了未一起提取的 `isGalleryRetryGeneration`。已将 fixture 改为从同一生产源提取完整 helper 区间，并将新 test Blob `a8c823a8492767d6cf9a8018d1c096d19fb6df21` 同步到 Guard；Guard 当前 Blob `aebee2a2e54a1fbca88cdc3c1f71208675b73b6f`。
- **复测状态**：上述 retry fixture 修复后的当前 HEAD 为 `4118b584122f71b5e5b186b7d9058b2e91e6505d`。Push Run `50636956420` 与 PR Run `50636959949` 当时仍在 pending，尚无该修复的 Runner 通过证据；不得把前一提交的 28/28 分页通过扩展为完整专项通过。
- **准入/宿主边界**：`.github/workflows/main-v4-initial-admission.yml` 当前分支定义仅配置 `pull_request` 触发；Push 事件产生零 Job 不构成测试失败或通过。main 基线该 workflow 的 job 条件仍只允许 `integration/v4-convergence`，本 PR 的主准入 PR Runner 尚未取得可用证据。Windows Chrome 安装/升级、真实 Downloads API 与文件 SHA 对照、真实 Google/Bing/Yandex/Baidu/Sogou/360 网页及七界面人工视觉验收仍 NOT_RUN。
- **发布边界**：不合并、不改 main、不生成正式安装包、不发布。当前环境仍无真实子代理 spawn 接口，未将并行工具调用冒充子代理。


## 2026-12-20｜图库重试、普通网页采集与 Guard 原生 Runner 闭环（GALLERY-RETRY-WEB-COLLECTION-GUARD-RUN-09）

- **精确测试基线**：PR #102，分支 `fix/v4-host-feedback-20261207`，Runner checkout HEAD `9ca1accacf2b8da79f597ed8cd3dbee834b04b02`，当时状态 OPEN / DRAFT / TEST-ONLY。后续分支继续推进；本条记录只对该精确 SHA 负责。
- **有效 PR Runner**：GitHub Actions `Download evidence consistency regression`，Run `50639069987`，Job `156255010434`，事件 `pull_request`，checkout SHA 与上述 HEAD 完全一致，Job conclusion SUCCESS。
- **本轮通过步骤**：generation-scoped deduplication / Worker recovery；atomic download ledger / original-byte verification；original SHA-256 / quality evidence；shared current-disk evidence / cleanup-signature stability；task recovery / gallery-source evidence chain；task DB transaction / batch generation fences；download cleanup races / gallery recovery storage；page extraction / detail relations / cross-session pagination；Python Guard syntax / self-test；Full V4 source admission Guard。所有步骤均为该 PR Job 的 SUCCESS，不是零 Job 事件。
- **关键回归输出**：页面抽取、详情页关联、跨引擎来源与分页专项 `TOTAL 29 PASS 0 FAIL`；图库重试最终写入与代次/租约/文档边界场景 `TOTAL 12/12 PASS`。日志明确通过跨会话分页检查点恢复、原有图片和来源证据保留、详情页候选与来源页关联、同引擎去重不丢发布者来源等断言。
- **本轮测试装配修复**：retry fixture 从同一生产源提取代次验证、检查点摘要、原图集合证据和重试函数；最终文档重新绑定故障注入调整到最终提交绑定调用，避免把中间检查点的只读绑定误当成最终提交边界。测试没有通过放宽生产身份规则来规避。
- **精确 Guard 同步**：`tests/main-v4-retry-final-write-fence.cjs` Blob `ce54bfe08d5196e83bd8a2a7dbe8f83ea5d3b422`；`tools/main_integration_guard.py` Blob `848c6dfba88c34b2046bf3d5ce24bc5df5fe4493`。Guard 的源清单、工作流清单与 supplemental pin 对该测试采用同一精确 Blob。
- **证据限制**：该 Runner 的测试使用模拟 Chrome tabs/storage/locks 和合成页面 fixture；它不证明 Windows Chrome 扩展安装/升级/回滚、真实 Downloads API 文件落盘/删除/改名、真实用户文件 SHA/byteLength、真实 Google/Bing/Yandex/Baidu/Sogou/360 页面采集或七界面人工视觉验收。Run 未生成 artifact；本记录仅引用 Job 日志和结论。
- **剩余准入状态**：本轮通过的是 focused PR regression workflow 与其中执行的完整 source admission Guard；`.github/workflows/main-v4-initial-admission.yml` 在 PR base workflow 条件下仍出现零 Job 记录，不把它算作 PASS 或业务测试失败。Windows 原生宿主与真实网页验收仍 NOT_RUN / BLOCKED。PR #102 继续 OPEN / DRAFT，不打包。


## 2026-12-20｜Yandex KZ 自动上传边界与 Chromium/Guard PR 回归闭环（RUN-07A6E-CHROMIUM-GUARD-PASS）

- **精确测试基线**：PR #102，分支 `fix/v4-host-feedback-20261207`，Runner checkout HEAD `7a6e7f4aa6effb2fdf8a3c9a05c743229aed816d`。本条仅对该 SHA 负责。
- **有效 Runner**：`Download evidence consistency regression` Run `50641507300` / Job `156262512035`，Job conclusion SUCCESS。全部 Node 跨模块回归通过；页面抽取/详情页/分页 `29 PASS 0 FAIL`；图库重试代次/租约/最终写入 `12/12 PASS`；引擎注册/能力/公平调度、视觉模型/授权 API/原图字节、书签/学习/图库跨模块均通过。
- **Chromium 证据**：Playwright Chromium 安装成功，`tests/ad-chromium-page-extraction.py` 的 `Real Chromium page extraction and gallery integration` 步骤 SUCCESS；本地隔离 fixture 覆盖 Shadow DOM、iframe、lazy/srcset/CSS 背景及图库落地。该证据不是在线 provider 页面或 Windows Chrome 实测。
- **Guard 证据**：`python -m py_compile tools/main_integration_guard.py`、`python tools/main_integration_guard.py --self-test`、`python tools/main_integration_guard.py HEAD` 全部 SUCCESS，Full V4 source admission Guard 在该 PR Job 中实际执行。
- **Yandex KZ 生产修复**：`background.js` Blob `cea15994f3d2997ed31eb28932d9b98a8c8546e8` 统一自动上传准入；仅 `JingSouEngineCapabilities` 明确分类为 browser reverse 且 preflight 通过的引擎允许自动注入。Yandex KZ 首页 manual、desktop-required 和未获明确能力的 custom engine fail-closed。首次调度、批量任务、重试与调度类型共用准入函数；`adapters/upload-runtime.js` 仍保留运行时手动入口保护。
- **对应回归与 Guard**：`tests/m148-learned-upload-rule-productization.cjs` Blob `5587a32e3b54ad997a2b2707de9832db353f687c` 对首页 manual / KZ Images reverse / custom / desktop-required 行为及各调用点做回归；当次 workflow Blob `2006068d39bcb5d0ab38b222ad46ba001e35d0ed`；Guard Blob `91a0aeaec5da71a01dda133a4280e391bbb92c18`。
- **未覆盖项**：该成功 Runner 运行在 Linux，并使用本地隔离 Chromium fixture；不代表 Windows Chrome 扩展安装/升级/回滚、真实 Native Messaging registry lifecycle 或真实 provider 网页采集已通过。PR #102 仍 OPEN / DRAFT / TEST-ONLY，不打包。


## 2026-12-20｜生产脚本组合解析、图库重试代次回归与下载证据链 Runner（PRODUCTION-SCRIPT-COMPOSITION-GALLERY-RETRY-RUN-10）

- **精确基线**：PR #102，分支 `fix/v4-host-feedback-20261207`。Linux 下载证据回归有效 checkout HEAD：`98d34ebe908b1f36578ea820692832e4844eeb46`；该 HEAD PR 状态 OPEN / DRAFT / 未合并。
- **真实 Runner**：`Download evidence consistency regression` Push Run `50647267355`，Job `156280627857`（`download-evidence-regression`）SUCCESS。Run 总体后来因 Windows 原生宿主 Job `156280878361` 被取消而标记 CANCELLED；Linux 回归 Job 本身成功，不把整个 Run 写成 SUCCESS，也不把取消写成宿主通过。
- **生产脚本拼接检查**：该 Job 日志通过 `production script composition`：后台 Worker 导入 42 个脚本并与入口组合解析；9 条 HTML 页面脚本链合计 115 个外部脚本；1 条 content-script 链合计 2 个脚本。检查逐个解析文件，并按实际装载顺序将同一执行环境中的脚本连接后再次解析，以捕获跨文件语法/词法声明冲突。随后扩展的测试源码还将 HTML 内联脚本纳入同一顺序链，执行前单独解析并参与组合解析；当次日志摘要未单列内联脚本数量。
- **图库重试回归**：同一 Job 的图库重试代次、任务/来源/关键词/覆盖配置变化、迟到响应/错误、旋转、集合回写和 Worker admission 用例输出 `TOTAL 41/41 PASS`；图库持久检查点、上传交接、关闭/取消与恢复专项也执行成功。日志中“close rejected”是预期故障注入，后续断言确认关闭等待 reservation 并释放 generation；不是未处理的测试失败。
- **跨模块结果**：分页/详情/来源链相关专项 `TOTAL 29 PASS 0 FAIL`；图库真实渲染入口 `TOTAL 31/31 PASS`；引擎能力/公平调度 `TOTAL 82 PASS`；下载证据、任务恢复、磁盘核验和完整 Source Admission Guard 均在该 Linux Job 中通过。Guard 输出 `admission: PASS`，但同时明确 `functional_acceptance: NOT_RUN`、`cleanup: BLOCKED`、`release: BLOCKED`。
- **最新测试可观测性调整**：后续提交 `8df5ab5010c1de9ed3be027df71372bd8d81986b` 只增强组合检查日志，显式报告 HTML 外部脚本与内联脚本数量；测试 Blob `e96c4f3f546b4bca640e7baa79bc2a518c1a1854`，Guard Blob `c8c85d1657b430d28a5d7eb2c95ec65536e6e51e`，两者精确 pin 一致。该 HEAD 的 Push/PR focused runs 被并发取消，未取得该精确 SHA 的 Runner 证据；不得把前一 SHA 的成功扩大到此提交。
- **准入与实机边界**：最新 HEAD 上 Main Initial Admission Push Run `50647497910` 为 0 Jobs，既非测试失败也非通过。Windows native host job 在前述有效 Linux 回归 Run 中被取消；Windows Chrome 安装/升级/回滚、真实 Downloads API 文件落盘核验、真实 provider 网页采集与七界面视觉验收继续 NOT_RUN / BLOCKED。PR #102 继续 OPEN / DRAFT，不合并、不打包、不发布。


## 2026-12-20｜脚本组合扩展与 Windows 原生宿主协议双 Job PR 通过（COMPOSITION-GUARD-WINDOWS-HOST-PR-PASS-11）

- **精确基线**：PR #102，已验证 Runner checkout HEAD `46d348bbb272a2e96e9f33e5f3c167c7d4a6b922`；PR event Run `50647732269` conclusion SUCCESS，PR 当前继续 OPEN / DRAFT / 未合并。追加本条时最新分支 HEAD 为 `6ff2d17b6eef46119340287089a086913bf3ddba`，该新 HEAD 本身尚未继承本条记录所引用 Runner 结论。
- **Linux 回归 Job**：Job `156282037029` SUCCESS。下载代次去重、原图字节与 SHA-256、质量证据、磁盘状态回读、任务恢复、图库来源链、任务事务、清理竞态、分页/详情关联、引擎能力与公平调度、视觉模型/授权 API、书签/学习/图库跨模块均完成。分页/详情/来源专项 `29 PASS 0 FAIL`；图库代次/迟到响应/最终写入专项 `41/41 PASS`；图库重试最终写入专项 `12/12 PASS`；真实 Chromium 本地 fixture 的图片提取与图库读回步骤 SUCCESS。
- **脚本组合结果**：生产组合审查输出 `worker imports 42`，后台入口组合解析通过；`9 HTML chains / 115 external + 0 inline scripts`；`1 content-script chain / 2 scripts`。每个脚本独立解析并按实际页面装载顺序组合解析；本轮未发现跨文件词法声明冲突或组合语法错误。0 inline 是对当前扫描 HTML 的实测计数，不代表运行时动态注入脚本被静态枚举。
- **Guard 修复闭环**：Run `50647611916` 在 Python Guard self-test 阶段发现 workflow test 与 supplemental pin 不一致，原因是 retry fixture 更新后 Guard 内三个历史/专项引用仍保留旧 Blob `01e4cecb106309831aa1dc43cdfccc4c530aeebb`。HEAD `46d348b` 中三个引用均已同步到 test Blob `e96c4f3f546b4bca640e7baa79bc2a518c1a1854`；Guard Blob `78db732bf28f7d060c0d8cc4ad3fd1114f002485`，旧 pin 计数为 0。Python Guard syntax/self-test 与 Full V4 source admission Guard 在本轮 PR Job 中 SUCCESS，Guard 输出 `admission: PASS`，仍保持 `functional_acceptance: NOT_RUN`、`cleanup: BLOCKED`、`release: BLOCKED`。
- **Windows CI 原生宿主 Job**：Job `156282389103` SUCCESS；Windows Runner 实际构建 self-contained win-x64 Native Host，运行 host `--self-test`，执行 framed protocol 测试 `30 assertions`，并解析 installer/uninstaller PowerShell。宿主源/可选权限契约 `84 assertions` PASS；自检覆盖 URL fence、字节/分块上限、TTL、文件名规范化及 task/tab/document/URL 绑定；协议覆盖身份、分块顺序/大小、SHA-256、TTL、清理和 fail-closed arm。
- **Windows 实机边界**：该 Windows Runner 是 CI 临时环境，不能等同用户电脑上的 Chrome Native Messaging 注册、真实 Windows UI Automation 文件选择器、Chrome 上传行为或安装/卸载/升级回滚验收。上述真实宿主交互继续 NOT_RUN；真实 provider 页面和七界面人工验收也未完成。
- **发布边界**：没有生成正式包、没有合并、没有发布；PR #102 保持 OPEN / DRAFT。Main Initial Admission 的 0-job 分支事件不作为产品测试 PASS/FAIL 证据。


## 2026-12-20｜重解析点卸载防护复测与 TEST-ONLY 精确源码包验证（NATIVE-HOST-REPARSE-PR-RUN-13）

- **最新精确 PR 基线**：PR #102 HEAD `ca3defaf71b91ca0112fd7855263bdd623366d93`，PR event Run `50649461367` SUCCESS；Linux Job `156287668652` SUCCESS，Windows Job `156287962322` SUCCESS。PR 继续 OPEN / DRAFT / 未合并。
- **生产脚本拼接回归**：Linux Job 复验 Worker 42 imports + Worker 入口组合；9 条 HTML 链共 115 个外部脚本、0 个内联脚本；1 条 content-script 链 2 个脚本。单文件解析和按实际装载顺序组合解析均通过；未发现组合语法错误/顶层词法声明冲突。真实 Chromium 本地 fixture、Python Guard self-test 与 Full V4 source admission Guard SUCCESS。
- **跨模块回归**：分页/详情/来源链 `29 PASS 0 FAIL`；图库重试最终写入 `12/12 PASS`；图库代次/迟到响应/Worker admission `41/41 PASS`；图库渲染 `31/31 PASS`；引擎能力/公平调度 `82 PASS`。下载字节、SHA-256、质量证据、磁盘回读、任务恢复、清理竞态和来源事务均完成。
- **Windows Native Host 复测**：Job `156287962322` SUCCESS；宿主源与可选权限契约 `92 assertions`；self-contained win-x64 构建、自检、分帧协议 `30 assertions`、installer/uninstaller 语法解析均通过；卸载安全 `25 assertions`，其中 temp/install reparse point 两个反例均验证在破坏性操作前 fail closed。生产 uninstall Blob `7acdc91a4f32a9352d124e2342316397da42ce3c`，安全测试 Blob `f2924bf5ae7ebee2e0b3cc60904e58b5c708f950`，Guard Blob `972c42eb243c59695fb190e89e2f564c51d3d4ec`，当前 Guard 精确 pin 对齐。
- **已交付 TEST-ONLY 包（上一精确源码 HEAD）**：PR Run `50649151651` 对 HEAD `0060e1bb04d85f7593e132ff08c33370089dd85e` 的 Linux、Windows、TEST-ONLY package 三个 Job 全 SUCCESS。包版本 `4.0.0.28`、runtime 文件 `206`、引用检查 `163`；内层 ZIP CRC 与逐字节回读 PASS，SHA-256 `20f1688152341b5bbf0ad00011b419de4198f0f094af07e961882964b0ec5ca0`；Artifact ID `17374244935`。已下载并再次核对外层 Artifact SHA、内层 ZIP SHA 与 CRC。包身份仍是 TEST-ONLY，`host_acceptance: NOT_RUN`、`independent_review: NOT_RUN`、`license_review: BLOCKED for public distribution`、`remote_sync: NOT_RUN`。
- **后续工作流状态**：HEAD `ca3defa` 的 workflow/Guard 更新移除了自动 package job；已生成的 Artifact 仍按 GitHub 14 天保留期存在。TEST-ONLY 包只对应 `0060e1bb...`，不能冒充 `ca3defa...` 或更后续源码的安装包。
- **实机边界**：Windows CI 不等同用户电脑上的 Chrome Native Messaging 注册、UI Automation 文件选择器和真实 Chrome 上传；真实安装/升级/回滚、Downloads API 文件落盘与真实 provider 页面、七界面人工验收仍 NOT_RUN。正式分发继续 BLOCKED。


## 2026-12-20｜Windows Native Host 卸载重解析点防护、跨模块回归与 TEST-ONLY 测评包（NATIVE-HOST-UNINSTALL-REPARSE-POINT-AND-TEST-ARCHIVE-12）

- **当前 PR 基线**：PR #102，分支 `fix/v4-host-feedback-20261207`，本条追加前 HEAD `f7f8e5c14f1a6e02d4083b65754d55fa4d74d7fd`，状态 OPEN / DRAFT / 未合并。HEAD 相对测试包源码提交 `0060e1bb04d85f7593e132ff08c33370089dd85e` 的差异仅为工作流与 Guard 文件（`.github/workflows/download-evidence-consistency.yml`、`tools/main_integration_guard.py`），没有扩展运行时源码差异；但包内 BUILD-IDENTITY 仍准确标记原始构建 SHA `0060e1bb...`，不冒充当前 HEAD。
- **Windows 卸载安全修复**：`tools/kz-native-host/uninstall.ps1` Blob `7acdc91a4f32a9352d124e2342316397da42ce3c` 在递归删除前检查安装根目录和临时目录的 `ReparsePoint` 属性；发现安装根 Junction 时返回 `UNINSTALL_PATH_REPARSE_POINT`，发现临时目录 Junction 时返回 `UNINSTALL_TEMP_REPARSE_POINT`，均在注册表、安装目录和外部目标发生任何删除之前 fail-closed。回归 `tests/kz-native-host-uninstall-safety.ps1` Blob `f2924bf5ae7ebee2e0b3cc60904e58b5c708f950` 覆盖合法自有安装清理、缺失/外部/错名/错路径 manifest、外部 temp junction 和 install-root junction。
- **当前 HEAD 的有效 PR Runner**：Run `50649461367`，事件 `pull_request`，checkout HEAD 与当前 PR HEAD 完全一致，Run conclusion SUCCESS。Linux Job `156287668652` 全步骤 SUCCESS：下载去重/Worker 恢复、原图 SHA/字节与质量证据、磁盘证据 CAS、任务恢复/事务、清理竞态、普通网页抽取/详情页/跨会话分页、引擎注册与公平调度、视觉/API、书签/学习/图库跨模块、Playwright Chromium fixture、Python Guard self-test 和 Full V4 source admission Guard。日志关键结果：页面/详情/来源/分页 `29 PASS 0 FAIL`；图库重试最终写入 `12/12 PASS`；图库渲染 `31/31 PASS`；图库代次/Worker admission `41/41 PASS`；引擎能力/调度 `82 PASS`；Chromium fixture 的 lazy/srcset/picture、CSS 背景、open Shadow DOM、same-origin iframe、OG/JSON-LD 低置信候选到 Storage 回读及精确图库页链路 PASS。Guard 输出 `admission: PASS`，同时保留 `functional_acceptance: NOT_RUN`、`cleanup: BLOCKED`、`release: BLOCKED`。
- **Windows CI Job**：同一 Run 的 Windows Job `156287962322` SUCCESS。Windows Runner 实际构建 self-contained win-x64 Native Host；Native Host source contract `92 assertions` PASS；host self-test PASS；framed protocol `30 assertions` PASS；PowerShell installer/uninstaller parser PASS；卸载安全 `25 assertions` PASS，明确覆盖 temp/install 两种 reparse-point fail-closed。此为 GitHub 临时 Windows Runner，不等于用户电脑上的 Chrome Native Messaging 注册、UI Automation 文件选择器、Yandex KZ 相机点击/上传或安装升级回滚实机验收。
- **TEST-ONLY 包构建与独立回读**：较早的同一分支 Run `50649151651` / PR Job `156286540299` / Windows Job `156286758589` 均 SUCCESS；其 package Job `156287129307` SUCCESS，构建源码固定为 `0060e1bb04d85f7593e132ff08c33370089dd85e`，tree `f70e8c98de2b8e9c1758ae4274ca9301fec5d14c`，baseline `c96974d8703c285e40ed97ff960b95d31dddfc03`。GitHub Actions Artifact ID `17374244935`，名称 `JingSou-V4.0.0.28-TEST-ONLY-0060e1bb04d85f7593e132ff08c33370089dd85e`，wrapper size 9,018,036 bytes，artifact digest `sha256:ad9cff310bea2ddee8b0ac8dfa26dfcf2ca87d9dafe7732b11e2d57554db88fe`，到期时间 2027-01-03。内部扩展 ZIP 9,026,982 bytes、206 个 runtime files，SHA-256 `20f1688152341b5bbf0ad00011b419de4198f0f094af07e961882964b0ec5ca0`；Builder 的 ZIP CRC / exact readback 与独立 `tests/build-archive-identity.py` 均 PASS。
- **下载后独立验证**：已实际下载 Actions Artifact 并检查外层 ZIP CRC；提取内部扩展 ZIP 后再次检查 CRC、206 项清单、manifest version `4.0.0.28`、`BUILD-IDENTITY.json` 的 source commit/tree/baseline，以及 sidecar SHA-256 与内部 ZIP 字节完全一致。该 artifact 是 TEST-ONLY 测评包，不是正式安装发布包；GitHub 仓库为 public，因此 Actions artifact 的访问可见性遵循公开仓库权限，不能称为访问控制意义上的“私有文件”。当前工作流后续提交已移除 package job；已生成的 Artifact 仍按 GitHub 保留期可取。
- **验收边界**：本轮没有执行用户 Windows 主机上的真实 Chrome 扩展安装/升级/回滚、Native Messaging 注册读回、Windows UIA 文件选择器、Yandex KZ 真实上传、Google/Bing/Yandex/Baidu/Sogou/360 在线页面采集、七界面人工视觉验收。离线 Chromium fixture 和 Windows CI 协议测试不替代上述实机验收。PR #102 继续 OPEN / DRAFT / TEST-ONLY；不合并、不发布。


## 2026-12-20｜Windows 宿主卸载安全、Chromium/Guard 回归与移除自动打包（NATIVE-UNINSTALL-PREFLIGHT-CHROMIUM-GUARD-NO-PACKAGE-12）

- **精确基线**：PR #102，分支 `fix/v4-host-feedback-20261207`，HEAD `ca3defaf71b91ca0112fd7855263bdd623366d93`；PR event Run `50649461367`，checkout SHA 与本条一致。PR 继续 OPEN / DRAFT / 未合并。
- **有效 Linux 回归 Job**：Job `156287668652` SUCCESS。下载代次去重、原图字节核验、SHA-256 与质量证据、磁盘状态回读、任务恢复、图库来源链、事务代次 fence、清理竞态、分页/详情关联、引擎能力与公平调度、视觉/API/书签/学习跨模块全部执行；页面抽取/详情/来源/分页专项 `TOTAL 29 PASS 0 FAIL`。Playwright Chromium 本地隔离 fixture 实际运行通过，覆盖 inline/lazy/srcset/picture、CSS 背景、open Shadow DOM、same-origin iframe、OG/JSON-LD 低置信度候选、Storage 回读和精确图库 tab。
- **完整 Guard**：Python Guard syntax/self-test 与 `python tools/main_integration_guard.py HEAD` 均 SUCCESS；Guard 日志 `admission: PASS`。该结果仅为源码/历史 pin 准入，不改变 I01–I12、七界面或真实宿主验收状态。
- **Windows 原生宿主 Job**：Job `156287962322` SUCCESS。Windows Runner 构建 self-contained win-x64 宿主成功；`tests/kz-native-host-contract.cjs` 为 `92 assertions`；宿主 `--self-test` PASS；framed protocol `30 assertions` PASS；安装/卸载 PowerShell 解析 PASS；新增卸载安全用例 `25 assertions` PASS。
- **卸载生产修复**：`tools/kz-native-host/uninstall.ps1` Blob `7acdc91a4f32a9352d124e2342316397da42ce3c`。先验证注册表精确 manifest 路径、安装根目录非 reparse point、manifest host name 与 exe 路径，再预检临时目录非 reparse point；全部目标完成预检后才允许任何注册表/目录删除，避免外部 junction、缺失/伪造 manifest 或后置路径失败造成越界删除和部分卸载。安全测试 Blob `f2924bf5ae7ebee2e0b3cc60904e58b5c708f950`，覆盖缺失/外部/错名 manifest、外部 exe、临时目录与安装目录 reparse point。
- **禁止提前打包的工作流整改**：发现该 workflow 旧版含 `build-test-only-package` Job，会在测试通过后自动构建并上传 TEST-ONLY ZIP；该自动行为与本批次“不打包”要求冲突。现已移除整个 Job，工作流 Blob `8282a2d92cb23a5bb5a055fc30be5941d1f9be74`；Guard Blob `972c42eb243c59695fb190e89e2f564c51d3d4ec` 对新 workflow 精确 pin。当前 Run `50649461367` 仅有 Linux regression 与 Windows native host 两个 Job，均 SUCCESS，没有 package/build artifact Job。
- **历史 CI 工件说明**：移除 Job 前的 Run `50649151651` 曾按旧 workflow 自动生成 TEST-ONLY artifact `17374244935`（约 9.0 MB，保留至 2027-01-03）；未向用户交付、未作为验收或发布成果。当前 GitHub 连接可读取工件但不提供删除该 artifact 的操作，因此此处不提供下载入口；新提交的 workflow 已阻止后续重复生成。
- **仍未完成/不可替代**：Windows Runner 构建和脚本测试不等于用户 Windows 机器的 Chrome Native Messaging 注册、真实 UI Automation 文件选择器、扩展安装/升级/卸载/回滚及真实上传。真实 Google/Bing/Yandex/Baidu/Sogou/360 provider 页面、七界面人工视觉验收、I01–I12 全量正式验收仍 NOT_RUN / BLOCKED；`functional_acceptance` 仍 NOT_RUN，`cleanup` 与 `release` 仍 BLOCKED。
- **发布边界**：不合并、不发布、不交付包；PR #102 保持 OPEN / DRAFT。后续专项 workflow 不再自动打包。

## 2026-12-21｜BATCH-1-CJS-CHROME-CLOSEOUT-22：修复新 HEAD 全量差分的三项真实失败及 Windows Chrome 启动失败

- **证据基线**：PR #102 HEAD `3bec3c2130f101b2f74ec94503b7002d71b68a5e`；主准入 Run `50730512557` 的 CJS artifact（merge checkout `c246a4c5a6072a6d4e9da5216aa9cd2997a459b2`）报告 389/392 PASS、3 FAIL。下载专项 Run `50730512602` 的七界面 Chromium 联测 PASS，Guard 因来源继承门禁 JSON 的精确 Blob pin 过期而失败。
- **CJS 失败 1 — 历史快照 Blob**：`tests/main-v4-admission-evidence.cjs` 对不可变 source snapshot commit `6d15b3cbe2380be3907d2c7b5ce02e106251548e` 的 Git tree 逐文件核验，`tests/main-v4-historical-gallery-byte-sort.cjs` 实际 Blob 为 `b02726e1f4a94642bfc6559364f537b96c78daf0`，JSON 记录却是 `b027a72b6e67bfbca88d9f7fb99d4ce3a84a9a0d`。已按该历史 commit 的真实 Git Blob 修正映射，没有更改历史 commit 或跳过身份核验。
- **CJS 失败 2 — 关闭/重开夹具缺失依赖**：`tests/main-v4-gallery-close-reopen.cjs` 抽取了引用 `livePublishQueue` 的生产片段，却没有在执行环境提供该队列变量。已补齐独立 Promise 队列夹具；保留 12 个关闭/重开竞态、写失败和删除失败断言。
- **CJS 失败 3 — 搜索内存上传断言与生产契约不一致**：当前生产逻辑明确采用内存上传路径，不再由旧 `trustedVisualUpload` 配置决定是否允许本次搜索内存上传。已将 58 组测试的期望改为按本地图片输入判断内存调用次数，磁盘写入和自动下载仍必须为 0；重试用例同时修正“原引擎本来没有旧结果时，失败必须保持无结果”的夹具预期，不放宽其他引擎结果、旧结果、tab/group 和代次隔离断言。
- **Guard 修复**：同步更新上述测试、来源继承门禁 JSON、Chrome 握手测试的精确 Blob pin；下载专项 Guard 之前因 JSON pin 过期产生的阻断一并修复。
- **Windows Chrome 失败根因**：Windows Runner 已成功安装 host 并完成注册，但启动 Chrome 的 `Start-Process` 调用因可执行路径/参数处理而把进程名解析为 `C`。已改为显式字符串路径、逐参数引用并设置隔离工作目录；下一轮 Windows Runner 必须重新证明真实 Chrome Native Messaging begin/chunk/finalize/ack 及卸载清理。
- **状态**：上述源码/夹具/Guard 修复已提交到 PR 分支，等待新 HEAD 的全量 CJS、下载专项、Windows Chrome 与主准入重新执行。七界面离线 DOM 联测 PASS 不等于七份视觉人工验收；Windows Runner PASS 也不等于用户设备实机安装验收。I01–I12 功能门禁仍按真实证据独立判定，PR 保持 Draft。

- **Windows 启动补强追加**：对上一条记录中的 Chrome 启动修复再做了一次稳健化：不再依赖 `Start-Process` 的参数拼接，改用 `.NET ProcessStartInfo.ArgumentList` 逐参数传递并设置隔离工作目录，避免可执行路径含空格时被拆成 `C`。Guard 中 Chrome 测试 Blob pin 已同步；该修复仍以新 Windows Runner 的真实握手结果为准。

## 2026-12-21｜BATCH-1-CJS-REPLAY-23：复跑后暴露的三项夹具/快照残余问题

- **复跑证据**：主准入 Run `50732789436` 的 CJS artifact `17408144601`，merge checkout `0a859437b2ee62fc7b82b35b5392369ee5f8e0fb`，仍为 389/392 PASS、3 FAIL；本次失败不是下载身份链回归，而是三个独立的测试/历史证据问题。
- **历史快照第二处 Blob 漂移**：`tests/m146-yandex-tr-and-visual-picker-contract.cjs` 在不可变 source snapshot commit `6d15b3cbe2380be3907d2c7b5ce02e106251548e` 的真实 Blob 为 `94107b39ea51455f8ccda9098b9955c6c8265e58`，历史 current-source-reconciliation 记录为 `71a067aa79b3ff03e690e0a38d9a4660e5e6f4f1`。已只修正 `latest_increment.current_source_reconciliation.current_tests` 中对应映射，其他历史 CI 证据和历史 commit 不改写。
- **图库关闭/重开夹具**：并发提交期间重复插入了 `livePublishQueue` 声明，导致 Identifier already declared。已收敛为单一夹具声明。
- **重试结果夹具诊断**：已修正先前错误引用未定义的 `oldResults`，恢复既有“失败保留 old、成功替换 new”断言，并把 local/trusted/failAt/groupChanged 与实际图片状态写入失败上下文；若再失败，将据此修生产逻辑，不会放宽旧结果保护。
- **Guard**：同步更新两个 CJS 测试与来源继承门禁 JSON 的精确 Blob pin。新 HEAD 的完整 CJS、Windows Chrome、下载专项和七界面仍需复跑。

- **Chrome 实际握手失败新证据**：Run `50732789436` 的 Windows Native Host job 已成功构建、安装并写入精确扩展 ID 注册，但 Chrome 启动后 45 秒内未触发 MV3 service worker 向本地回报端发送结果，最终 `CHROME_NATIVE_HOST_HANDSHAKE_TIMEOUT`。为隔离 service-worker 生命周期/唤醒不确定性，已将测试入口改为直接打开真实 Chrome 扩展页 `chrome-extension://<derived-extension-id>/test.html`，由扩展页执行 connectNative 的 begin/chunk/finalize/ack，再通过 localhost 回报；保留动态 RSA key 派生扩展 ID、真实 Chrome、安装/注册、字节 SHA-256、卸载与清理断言。新 HEAD Windows Runner 尚未复测，不能标记 PASS。

- **Chrome 回报通道诊断加固**：Run `50733969292` 中动态扩展 ID、安装和 Chrome 进程启动均完成，但本地回报监听器没有收到请求，45 秒超时。尚不能据此断言 Native Host 没有启动，也不能断言是 CORS 根因。已将扩展页回报从 JSON POST/fetch 改为简单 GET 导航，消除预检请求变量，并让监听器直接解析带编码 JSON 的查询参数；下一次 Windows 实跑将继续区分“扩展页未执行 / connectNative 失败 / 主机协议失败 / 回报失败”。

## 2026-12-21｜BATCH-1-CJS-REPLAY-24：第三轮全量差分精确修正

- **证据基线**：Run `50733969292` CJS artifact `17409971409`，merge checkout `7ed455cca667587e8ed68957338accc5b61785bd`，389/392 PASS、3 FAIL。
- **历史快照第三处 Blob 漂移**：`tests/main-v4-export-filename-contract.cjs` 在不可变 snapshot commit `6d15b3cbe2380be3907d2c7b5ce02e106251548e` 的真实 Blob 为 `c79b61cfe81f5a3d2bf67cdb7d42cb87acde34b3`，门禁 JSON 记录为 `06dd9e945b24d3ac59293955f520e82140919020`。已仅修正 current-source-reconciliation 对应映射。
- **图库关闭/重开测试抽错事件监听器**：之前从源码中抽取了 collector-tab 的 `onRemoved` 监听器（只取消重试组），而该测试实际要验证的 gallery-tab 持久化关闭处理器位于后续的第二个监听器。已改为抽取真正执行 `livePublishQueue → galleryWriteQueue → interruptedGallery → storage readback/rollback` 的处理器，保留 12 种关闭、重开、代次别名、旧任务和存储失败场景。
- **重试成功断言误把内部 resultId 当稳定外部 ID**：真实成功提交会把临时结果归一为 `google-lens:0`，但来源 URL 仍是预期的新结果。现改为成功时核验目标 engine + 新 source URL，失败时仍必须保留原 resultId；没有放宽跨引擎结果和旧结果保护。
- **状态**：上述修复已提交并同步 Guard Blob pins；需要新 HEAD 全量 CJS 再验证。下载专项、七界面 DOM 和 Native Host 构建/协议上一轮均 PASS；真实 Chrome Native Messaging 仍待新测试入口复验。


## 2026-12-22 PR #102 exact-head integration evidence (source HEAD e3c970c0294d244080c7493567ccfc095326cb3d)

This is an append-only evidence record. It does not promote any I01–I12 status, does not close the remaining Windows user-profile or live-provider gates, and does not authorize release.

- Main integration run: [Run 50930561518](https://github.com/hc1239154642-tech/-/actions/runs/50930561518). The complete CJS differential step and every implementation regression step 5–34 passed. The CJS artifact reports baseline 227 tests / 192 passed and current 392 / 392 passed, zero failures, zero missing tests, zero new failures, zero prior failures still open, and one recovered historical failure. The run also passed the Python DOM checks, Yandex exact-selector checks, B06 Resource Hub and both settings-page engine-manager checks, learner/toolbar flows, four-panel product flow, Chromium extraction, bookmark/history transactions, download verification and stale-snapshot fencing, and seven-page capture identity checks.
- Download evidence run: [Run 50930561106](https://github.com/hc1239154642-tech/-/actions/runs/50930561106). Download regression job 24/24 steps passed; seven-page UI/offline DOM job 22/22 passed; Windows Native Host build/protocol job 15/15 passed.
- Windows Native Host within the main run: job 157223664315 passed 18/18 steps, including self-contained x64 build, framed protocol, install/uninstall safety and Chrome for Testing Native Messaging handshake. This is Runner-host evidence, not installation acceptance in the user's Windows profile.
- Seven-page evidence artifact contains 14 screenshots (UI-01…UI-07 desktop 1440×900 and narrow 390×844) plus seven metadata records. Every record binds source HEAD e3c970c0294d244080c7493567ccfc095326cb3d and manifest 4.0.0.28; each explicitly says visualAcceptance=NOT_RUN. These are offline Chromium fixtures, not a human visual pass against the frozen reference.
- Main admission final step 35 failed only because the independent functional gate returned I01–I12 STATUS_NOT_PASS. No CJS, DOM, Chromium, Guard, or Windows Native Host step failed. Functional acceptance remains NOT_RUN; cleanup and release remain BLOCKED. Do not edit the I-statuses to manufacture admission.
- The full-tip branch/blob audit on this exact merge checkout reports 154 recorded refs, 3,376 unique text-source variants, 3,060 exported blobs and zero omitted text-source blobs. Semantic source review remains open: 35 REVIEWED_CURRENT, 106 STALE, 1,196 NEEDS_REVIEW; 224 recorded pairs, 56 matched and 168 unmatched; 1,302 remaining source-review items. This is source-diff inventory only, not semantic acceptance.
- R2-09/10/11/12/18 remain REGRESSION_FAIL pending the specifically requested real Chrome/provider BugChain or user-host reproduction; R2-17 remains PARTIAL pending six-region real-host confirmation. Current CI passing does not erase those live-site gaps.


## 2026-12-22｜GLOBAL-MANAGER-NEGATIVE-GENERATION-FENCE

- **精确起点**：PR #102 source HEAD `4a7cb29f582ba6f117885cf4c9d3d337c33d2c54`。统一调度器 `adaptive-search-scheduler.js` 的 `hasGeneration()` 接受任意安全整数（含负数）及规范负数字符串；而图库重搜队列、图库任务持久化/界面解析器均要求代次非负。生产入口 `background.js` 的图库重搜组以经图库代次核验的 `createdAt` 作为 manager generation，因此统一 manager 不能放宽该身份域。
- **源码修复**：`hasGeneration()` 对 number 和 canonical numeric string 一致增加非负约束；保留 0、正安全整数及规范数字字符串兼容。新增 manager enqueue/openTaskGroup 对 `-1` 与 `"-1"` 的拒绝反例；已有图库 retry validator 负值拒绝断言继续保留。
- **精确身份**：scheduler Blob `63a5f10a517fb59b9c434acc1bcdaec2064e4b8e`；`tests/global-search-task-manager.cjs` Blob `a076bd75d5719b3a643912f5fa1cac2e6af70f79`；Guard 已同步精确 pin（Blob `b8f855f09a3778776f7b37a3bd77210682df3221`）。
- **验证状态**：源码和测试已提交，等待新 HEAD 的 CJS/Guard/Chromium/Windows CI。提交动作不等于测试通过；I01–I12、用户 Windows 实机、真实 provider 和七界面人工视觉验收均不因此改变状态。


- **负代次跨模块复测补强**：在图库重搜队列直接增加 `-1` / `"-1"` 的拒绝断言；图库任务代次核验器的持久化值与显式请求值也增加 `"-1"` 反例。对应 Guard 精确测试 Blob 已更新：`tests/gallery-retry-queue.cjs` `04192868c6a86bd9f761cebca5a9c729ed0f978a`、`tests/main-v4-gallery-retry-generation.cjs` `47007708a6680d3211ad86bef2ac73b3124ea901`；Guard Blob `f108fe788101ec021ec360f847b445e87373f6d2`。新 HEAD CI 尚未完成，不能将源码整改记为验证通过。


## 2026-12-22｜GLOBAL-MANAGER-NEGATIVE-GENERATION-GUARD-SECOND-PIN-CORRECTION

- PR source HEAD `92f94322f4b7f181cc3ef96944403a673df47ad8` 的 Main Run `50965773100` / Job `157339772294` 在 Step 7 `Validate initial integration source and historical archive pins` 报失败。逐项比对 merge checkout `fdec8da478261ce4f599734f7a92c1dee4b9fb32` 的 Guard pins 后，发现统一管理器测试 Blob 已在 source-change map 更新为 `a076bd75d5719b3a643912f5fa1cac2e6af70f79`，但同一 Guard 的最终 `verify_pinned_files()` 清单仍残留旧 Blob `ec07c58d937c9191da977caa8a2ca45a640306b4`。这会让初始准入 Guard 拒绝正确的新测试文件；不是生产源码测试失败。
- 已把最终 pin 清单同步到 `a076bd75d5719b3a643912f5fa1cac2e6af70f79`，与 source-change map、当前候选树三者一致。Guard 新 Blob 为 `7aa96d43db893bc9306eeda68fee57845f1e0b4f`。
- **状态**：GUARD_PIN_PATCHED / LEDGER_PIN_PENDING / RETEST_REQUIRED。当前 92f 的 step 7 失败不能算最终失败结论；新 HEAD 必须重新跑 initial guard、full CJS、Chromium、Windows CI。I01–I12 和真实宿主状态不变。


## 2026-12-22｜SOURCE-REVIEW-PAIR-IDENTITY-CORRECTION

- Main Run `50965773100` 的 Step 8 `Enumerate full recorded and current branch heads without deleting refs` 暴露 source-review ledger 重复 pair：同一 `quality-core.js` legacy Blob（`7d122aaf...`、`c1e0a364...`）分别对应两个不同历史 target（`42c26971...` 与 `d0a719a9...`）。上一轮批量重锚时把旧 target 也覆盖成 d0a，造成两条 `(path, legacy, target)` 键重复；审计器正确拒绝重复，不允许把两个历史决策合并冒充一条。
- 已恢复这两条记录的原始 target、reviewed_commit、依赖和 basis；它们继续保持旧目标/STALE，不提升为 REVIEWED_CURRENT。其余六条以 d0a 为 target 的质量核心记录保留当前依赖重审。当前 source-comparison pair 去重自检：225 条记录、0 重复。
- Gate Blob `f9ee2a2abee1a9ecfe90dd857228c6520a6acf69`，Guard 已更新到 Gate 新 Blob；活动台账与 Guard 的最终 116 个补充 pins 仍需在新 merge tree 再次核对。
- **状态**：DUPLICATE_PAIR_FIXED / GUARD_GATE_PINNED / LEDGER_PIN_PENDING / AUDIT_RETEST_REQUIRED。不得把旧 quality-core 目标记录合并或提前核销。I01–I12 和真实宿主门禁不变。


## 2026-12-22｜ADMISSION-WORKFLOW-RESTORE-AND-SOURCE-OVERLAY-REPAIR

- Run `50965773100` exact-head `92f94322` logs confirm: Step 7 and M149 hardening both failed because the Guard's final `verify_pinned_files()` supplemental list still expected old `tests/global-search-task-manager.cjs` Blob `ec07c58d...` while current source/test map and candidate tree used `a076bd75...`. The final list has now been corrected; current merge-tree final supplemental pins were independently checked as 116/116 exact.
- The same run's Step 8 failed at `source_review_overlay` with `invalid source comparison record`. Root cause: six current `quality-core.js` records had a missing `gallery-quality.js` dependency SHA because the dependency map omitted that key. All six now bind the exact current Gallery Quality Blob `348e6741c4316ed71a64e73fd15fdd11c342b002`; two older quality-core target pairs remain preserved as distinct historical records/STALE. Source comparison records now total 225 with zero duplicate pair keys; full overlay validation is pending a new Runner.
- **重要流程回退已撤销**：commit `50f8d80e` had removed required initial source/archive Guard and full branch audit, removed final I01–I12 admission, and added TEST-only package build. This violates the no-bypass/no-premature-package contract. Restored the complete `.github/workflows/main-v4-initial-admission.yml` from parent `a9caa1ea` (exact restored workflow Blob `5d5edb96540284e532ff0426d403768958d54c64`); no package is authorized or delivered.
- Gate Blob is `9af64f72c859da891e096047bc23014b9b33d890`; Guard now pins this exact gate. Ledger/Guard pin synchronization and a full new HEAD run remain required.
- **状态**：FINAL-GUARD-PIN-FIXED / SOURCE-OVERLAY-REPAIRED / WORKFLOW-GATES-RESTORED / LEDGER-PIN-PENDING / FULL-HEAD-RETEST-REQUIRED. I01–I12 remain unchanged; PR remains Draft/Open/unmerged; no package or release.



## 2026-12-22｜TEST-PACKAGE-WORKFLOW-ADMISSION-GATE

- The previous `browser-test-package.yml` auto-ran on every PR/push and had no admission prerequisite. Two already-triggered runs on old HEAD `5efbd0f7` (`50967280410`, `50967287044`) both ended FAILURE and produced **zero artifacts**; no package was delivered.
- Replaced automatic `push` / `pull_request` triggers with explicit `workflow_dispatch` requiring an exact `source_commit`. Before checkout/build, it verifies source_commit is the current open PR #102 head and requires successful exact-head `Main V4 initial integration admission`, `Download evidence consistency regression`, and `Workflow syntax audit` runs, with every job completed SUCCESS. Because the main admission workflow retains the I01–I12 final gate, a TEST-ONLY package cannot be built while any required admission remains blocked.
- The original complete `main-v4-initial-admission.yml` was restored and is pinned in Guard; the new admission-gated package workflow is also added to Guard's supplemental pins. Package workflow Blob `a62ef131f8121c062182f53e8aee7fb81bcbd0af`; no automatic package run is authorized.
- **状态**：PACKAGE-AUTOTRIGGER-DISABLED / EXACT-HEAD-ADMISSION-GATE-ADDED / GUARD-PIN-PENDING / NO-ARTIFACT-DELIVERED.



### Correction｜2026-12-22 TEST-ONLY package workflow trigger semantics

- The final package workflow is **PR-triggered / manually dispatchable**, not push-triggered. It does not build on trigger alone: it polls up to 75 minutes for the latest exact-head `Main V4 initial integration admission`, `Download evidence consistency regression`, and `Workflow syntax audit` runs; all three runs and every job must be completed SUCCESS, and the source SHA must still equal the current open PR #102 head. Main admission includes I01–I12 final gate. Any failed/cancelled/missing gate blocks package creation.
- Package workflow current Blob `ebc85ec1904377d7c9cc21f8453cf73ef5e0ce72`; Guard supplemental pin updated. Old auto-trigger runs `50967280410` / `50967287044` remain failed with zero artifacts. No package is delivered.


### Correction｜2026-12-22 package-gate permissions

- The exact-head package gate's GitHub token now has explicit read-only `actions: read` and `pull-requests: read` permissions in addition to `contents: read`, so it can verify the PR head and all three workflow/job conclusions without write access.
- Manual `source_commit` input is required for `workflow_dispatch`; PR-triggered runs use the event's exact PR head. Current package workflow Blob `dc3d52a6e18232befa7cc0ce122accb9fddffe3e`, Guard supplemental pin updated. This remains admission-gated and cannot build while Main I01–I12 admission is blocked.


## 2026-12-22｜I06-BACKGROUND-SOURCE-REVIEW-ANCHOR-CORRECTION

- 92f exact-head Step 8 audit self-test/full overlay surfaced one remaining invalid historical anchor in the I06 `background.js` source comparison: target Blob `bf556e93701c3f27306c8744cec5f05270102384` and its dependencies (scheduler `23132ed8...`, collector `96e2311b...`, identity `9cf085e7...`, global manager test `7561258d...`) all coexist at commit `8f2fdf58a3c40367e7f4f23276e2cb55698fdfaf`, but the record incorrectly cited `3d3ec44d...` whose tree contains the legacy background/test blobs instead.
- Corrected only `reviewed_commit` to the exact historical tree `8f2fdf58...`. This makes the historical anchor verifiable; since current candidate background/test blobs differ, the record must remain STALE, not REVIEWED_CURRENT or PASS.
- Gate Blob `a47832686996d1a245dba8de1549504d6e55a9c0`; Guard pin updated. Full source overlay retest still pending.



## 2026-12-22｜DOWNLOAD-GUARD-RETRY-QUEUE-TEST-PIN-ALIGNMENT

- Download Run `50968545277` 的 Python Guard syntax/self-test 明确失败：`authorized test blob disagrees with supplemental pin: tests/gallery-retry-queue.cjs`。逐层检查发现同一测试有两处独立授权：source-change map 仍是旧 Blob `a5d807d6...`，最终 supplemental pin 已更新为当前测试 Blob `04192868...`。
- 已将 source-change map 也同步为 `04192868c6a86bd9f761cebca5a9c729ed0f978a`；不改测试、不放宽授权。Guard Blob `0e39e8d9afc18368a06b840d1bc24bc41ca16b33`。
- **状态**：GUARD-DUAL-PIN-ALIGNED / LEDGER-PIN-PENDING / DOWNLOAD-RETEST-REQUIRED。此前 generation 测试本身通过；失败仅为 Guard 内部两层授权 SHA 不一致。



### Correction｜2026-12-22 second active source-map test pin

- Full Guard pin audit on merge tree `9a5bd223` found one additional active `after/tests` mismatch: `gallery-quality.js` authorized `tests/main-v4-gallery-retry-generation.cjs` at old Blob `c1f09495...`, while the exact current CJS and supplemental pin are `47007708a6680d3211ad86bef2ac73b3124ea901`.
- Updated the active source-map test pin to the exact current test Blob. The prior 126 active source-map test checks had only this one remaining mismatch after the queue correction; final supplemental pins were 116/116 exact. New Guard Blob `801cff46ac228adf6e5330391375ccbd9f5eefe3`; full self-test retest pending.


## 2026-12-22｜PR102-HEAD-97A78-STRICT-ADMISSION-RUN

- **精确身份**：PR source HEAD `97a78cc1342dbf9bd2b598db740a29136c65fe22`；Main merge-checkout `497788611a13f6e837c516eb05609fc460f7a75f`. Main Run `50969032487`, Download Run `50969032481`, Workflow syntax Run `50969032514`.
- **全量 CJS**：Artifact `17510177327`，392/392 PASS、0 FAIL、0 missing；retained_pass=140、changed_test_pass=86、new_test_pass=165、recovered_same_test=1。
- **Python DOM**：20/20 PASS。
- **下载专项**：Download Run 3/3 Job SUCCESS；下载证据核心、Full V4 Guard、历史回放、Windows Native Host 均通过。
- **主准入其它步骤**：初始源码/归档 Guard、全量分支枚举与源码审计、CJS、R13/iframe/Shadow DOM/OG/JSON-LD、原图身份、图库与书签事务、学习/试用/正式执行 Chromium、七界面 DOM、Windows Native Host 均无失败。主准入 Job 38 步中仅最终 I01–I12 门禁失败。
- **源码审计最新结果**：recorded_refs=154、current_refs=163；tip_snapshots=154、unique_text_source_variants=3379、exported_blobs=3063、omitted=0、72,482,440 bytes。source review：`REVIEWED_CURRENT=17`、`STALE=124`、`NEEDS_REVIEW=1196`；225 source-comparison records、matched_pairs=59、unmatched_pairs=166、invalid_anchor_records=0、remaining_source_review=1320。该项仅源码差分审查，不是功能或宿主验收。
- **最终准入**：Main Run `50969032487` 只在最终 Step `Require semantic inheritance and real host evidence before merge admission` 被阻断，明确列出 I01–I12 全部 `STATUS_NOT_PASS`。活动状态未提升。
- **TEST-ONLY 包保护**：Package Run `50969032546` 检测到同一 HEAD 的 Main admission 失败，在 `Wait for exact-head full admission evidence` 失败；checkout/build/upload 全部 SKIPPED，0 artifacts。没有生成或交付包。
- **结论**：源码/Guard/完整 CJS/离线 Chromium/CI Windows/下载专项可记 PASS；I01–I12、真实用户 Windows、真实站点、独立审查仍未 PASS。PR 保持 OPEN / DRAFT / 未合并。



## 2026-12-22｜I06-GLOBAL-SCHEDULER-HISTORICAL-SOURCE-REVIEW

- Added four exact source-comparison records for historical `adaptive-search-scheduler.js` variants `135e5d09...`, `3b679d70...`, `9ae0109f...`, `bdc94efc...` against current Blob `63a5f10a...`, all anchored to source HEAD `6ccc9440...` and exact current dependencies (background, engine capabilities, gallery retry queue, manifest, engine-adaptive-v3, global manager, retry queue and resource-adaptive tests).
- Review covers conservative verified health evidence, browser/strategy cohort isolation, conflicting task deduplication, status classification, sanitized history, global and per-kind concurrency, fair priority aging, domain serialization, auto-refill/task groups, engine/task pause-resume-cancel, cooperative safe points, observable resource fallback, and strict nonnegative canonical generation. No CPU/heap values are fabricated when unavailable.
- These are `SOURCE_DIFF_SELF_REVIEW` only; behavior acceptance remains `NOT_INFERRED`, host acceptance `NOT_RUN`. The current 392/392 CJS report is recorded separately and does not promote I06.
- Gate Blob `a51df04566f1a1f3d3628811254602dad7e88af1`; Guard gate pin updated. New branch audit and exact candidate overlay retest pending.



## 2026-12-22｜BOOKMARK-HISTORY-CHROMIUM-REOPEN-WAIT-FIX

- Main Run `50971245279` / exact merge `6523a561...` 的 Chromium step `Native Chromium bookmark search and collection history persistence` failed after profile close/reopen: `BrowserContext.expect_event: Timeout 30ms exceeded while waiting for event "serviceworker"`. Root cause was the test helper `wait_worker(context, timeout=30)`; the initial launch path already used 30,000 ms. The next independent native IndexedDB history probe passed `NATIVE PASS 22/22`.
- Updated only the test harness: default wait is now 30,000 ms and the event predicate requires the extension `/background.js` service worker. This preserves the same-profile reopen, same persisted record and real extension worker assertions; no product behavior was weakened.
- Test Blob `60418231cf8615728da8e4de608b46c6e4826423`; all three Guard references (active source map, test_blob, final supplemental pin) updated. New Guard Blob `690747a314177e7b75923123f3c6af08af9a796e`.
- **状态**：CHROMIUM-FIXTURE-TIMEOUT-CORRECTED / GUARD-TEST-PINS-ALIGNED / LEDGER-PIN-PENDING / EXACT-HEAD-RETEST-REQUIRED. Main final I01–I12 gate remains blocked; no package.



## 2026-12-23｜RETRY-REUSE-ORIGINAL-COLLECTOR-GROUP

- 用户反馈：重新搜索应回到之前的群组，不应另建群组。沿 PR 当前 HEAD 的实际调用链核对图库 `retryEngine()` → `retryLiveEngine` → `recoverCollectorGroup()` → `createRetryCollectorTab()`。
- 根因：当任务缓存的 Chrome tabGroup 仍有效、但任务记录/运行时锚点中暂时没有可验证的活动标签页时，`recoverCollectorGroup()` 只把旧群组窗口作为提示，随后仍返回 `groupId:null`；`createRetryCollectorTab()` 因而新建兄弟群组。这会把重新搜索结果从原群组拆出去。
- 生产修复：仅在没有已验证群组成员且缓存的原群组仍可由 Chrome API 读取时，复用该精确 groupId；同时核对窗口一致性。若剩余标签页窗口与缓存群组不一致，明确拒绝并报告歧义，不擅自移动标签或新建群组。若原群组已关闭/不存在，重搜现在明确失败并保留旧图库，不再静默创建替代群组；群组在加入过程中消失也会移除本次新建的临时标签页并失败，不触碰旧标签。
- 回归测试：在 `tests/gallery-patch6-behavior.cjs` 增加“缓存原群组仍存在、没有可跟踪标签页”场景，断言重搜新标签加入原 groupId；保留原群组已关闭时才重建群组的控制用例。Guard 的 background/test source map、gallery source map 和 supplemental test pin 已同步。
- **状态**：SOURCE_PATCH_COMMITTED / NO-NEW-GROUP-FAIL-CLOSED / REGRESSION_CASES_ADDED / GUARD_PINS_UPDATED / CJS_EXECUTION_PENDING / EXACT-HEAD-CI-PENDING / REAL-WINDOWS-CHROME-VERIFY-PENDING。此处仅完成源码与测试夹具修改，不将其报告为运行通过；PR 仍保持 Draft，不打包、不合并。


## 2026-12-23｜PR102-BATCH-5-GALLERY-TASK-COMMAND-MENU-16

- **用户明确的交互语义**：结果页 `☷ 筛选` 右侧设置常驻“任务命令”入口；命令指已有“当前引擎完成后暂停 / 继续队列 / 取消重搜任务”，不是启动搜索引擎组合。保留“导出 Bug 链”按钮及其原位置、行为。
- **生产源码**：`gallery.html` 将原先位于结果摘要下方、会随队列状态隐藏的控制组移入顶栏命令弹层；按钮始终可发现。 `gallery.js` 根据同一 `JingSouGalleryRetryQueue.snapshot(taskId,generation)` 推导每条命令的可用状态，复用原队列 API 和全局任务管理器消息，不创建第二套队列/调度。 `gallery.css` 对禁用命令使用灰底，对可执行命令使用白底，并提供键盘焦点样式。
- **精确 Blob**：gallery.html `ff15006ba8f5ed173133d9ce928c7f601450b17b`；gallery.js `35aefeda3ae20dd1e3b7d3779f6be3fb2aaffd04`；gallery.css `702aef40e317a061e1a8ce127a9ff8f5858b8a9b`；tests/gallery-retry-queue.cjs `39a66ef2e01fdc0ba15aacf1b7a5c3c6c4a02677`。
- **测试边界**：已增加静态 DOM/状态契约断言；当前会话没有仓库本地 shell/浏览器执行环境，尚未在本地运行 CJS、Chromium 或真实 Windows Chrome。必须等待最新 HEAD 的 Guard / CI 结果；CI 通过也不替代 Windows 实机视觉与交互验收。
- **准入状态**：SOURCE_PATCHED / GUARD_PIN_UPDATED / TEST_ADDED / CI_PENDING / WINDOWS_CHROME_PENDING。PR #102 保持 Draft，不打包、不合并、不发布。
