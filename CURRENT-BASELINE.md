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

## 2026-12-11｜Google Lens 六地区 host 修复与上下文诊断最新检查点

- PR #102 仍 Open / Draft / 未合并。运行时代码/测试检查点：`f6365afd3ee4983942351fc704f539184861af95`；Guard 与活动验收同步检查点：`fa9539fd4ccf8dcdebe04369e540a4ba8bbe8a41`。本次基线更新只改文档，不改运行时代码。
- 地区入口根因已由源码和 BugChain 闭环：`google-lens-jp` 规范首页为 `www.google.co.jp/?hl=ja&gl=JP`，而用户使用 `www.google.com/?hl=ja&gl=JP`；旧 `allowedRegionalEntry` 要求 host 与地区 ccTLD 完全相同，故日本链在 PAGE_LOADED 以 `UPLOAD_TARGET_HOST_MISMATCH` 退出，未进入 Document/控件/文件交接。修复只允许 Google 引擎使用精确地区参数的共享 `google.com` 根首页，并保留 HTTPS、根路径、精确 hl/gl、无额外/重复参数、无凭据/端口/hash、严格 host 和 lookalike 拒绝。
- 地区入口回归：`tests/google-region-policy.cjs` 覆盖地区 canonical ccTLD 与共享 google.com 正例，以及错误市场、重复/额外参数、错误路径、hash、凭据、非 HTTPS、仿冒 host 负例；`tests/main-v4-final-entry-rebind.cjs` 将 UK 正确市场共享域名从旧负例调整为正例。Run 727（`48713178889`）Step 5/10/11 PASS，证明 Guard、全量 CJS 与零失败门禁通过。
- KZ 测试 Guard 差分：Run 722/723 曾因 `tests/r15-s63-site-rule-continuation.cjs` 相对固定源 Blob 的 KZ label selector 断言变更未登记而 Step 5 FAIL；文件并未删除，已登记精确 before/after 与 DOM 回归。Run 724 Step 5 PASS。
- 结果上下文链：通用 `google-lens` 已回读 file handoff accepted、首批结果50、采集100，但终态 `partial / RESULT_CONTEXT_CHANGED`。新增只读 `contextProbe` 与脱敏阶段码，可区分 `DOCUMENT_REPLACED`、`URL_CHANGED`、`NAVIGATION_PENDING`、`PAGE_LOADING`、`TAB_REMOVED`、`DOCUMENT_UNREADABLE` 等；不自动重新绑定、不续采、不放宽 Task/Tab/Document 围栏。Run 726 Step 10/11 CJS PASS；Run 727 Step 10/11 CJS PASS，新增上下文阶段诊断回归通过。尚未用真实 Google 页面重新导出 BugChain，故实际失败阶段仍待实测。
- Run 727 其余离线检查：Step 13/16/21–30 全 PASS，包括 B05 KZ、四面板、离线 Chromium、图库身份、历史/书签/IndexedDB 事务、TEST archive 构建验证和七项离线视觉证据身份检查；Step 31 最终准入 FAIL。门禁数据：recorded_refs 154 / current_refs 161；unique_heads 152；source comparison 128 对（79 matched / 49 unmatched），remaining source review 1328；历史头 142/142 保留。
- I01–I12 仍 7 PARTIAL / 5 OPEN，状态未改写；R2-15/R2-16 状态不变。Step 31 原始输出 I01–I12 全部 `STATUS_NOT_PASS`；remote_sync、host_acceptance、independent_review 均 NOT_RUN；license_review BLOCKED for public distribution。Step 28 只是从准确 merge checkout 验证 TEST archive 构建，没有发布安装包。
- Windows Chrome 六地区真实站点上传、上传后 Document 续接、图库完整读回仍 NOT_RUN。无正式 ZIP/安装包交付；PR 不合并、不发布，最终准入仍 BLOCKED。

---

## 2026-12-11｜最终 HEAD / CI / 专项测试状态

- PR #102 最新源码与报告 HEAD：`adc293454031df8a1786b8210d7348c20af4021f`；此后本文件仅追加本条状态记录。PR 仍 Draft / TEST-ONLY。
- Run 719（`48705803847`）针对 HEAD `adc293454031df8a1786b8210d7348c20af4021f` 排队中；Run 716 测试前一 HEAD `781ef...`，Step 5 旧 Guard pin 失败（已修正），Step 11 全量 CJS 门禁失败（原因未证实），B05 Yandex entry Step 16 PASS。
- 隔离 V8 手势测试 18/18、图库联动测试 39/39 PASS；不得标记为 Node 原生全量回归。
- 真实 Windows Chrome / Yandex KZ 上传接受与结果页验收仍 NOT_RUN；没有 TEST ZIP、没有正式包；I01–I12、R2-15/R2-16 状态不变。

---
## 2026-12-11｜最新 Guard supplemental pin 状态

- 当前 PR HEAD `14a6ff9d3e854697d010275922df9eca4edab059`；Guard 已将 supplemental PINNED_FILES 中 gallery joint test Blob 更新到 `0da57afd2e54daa5a2f999f78eb022686cf1ba80`，与 AUTHORIZED after/test 引用一致。
- Run 716（`48705616408`）测试的是前一 HEAD `781ef0839cc0b6328aad40ff77bacf08d5a2fb42`，其 Step 5 因上述旧 supplemental pin 不一致失败；修复提交不在该 Run 测试范围。最新 HEAD 的 Guard/CI 回归待新 Run。

---
## 2026-12-11｜PR #102 CI 基线同步状态

- PR #102 已同步到本批源码/测试/报告提交链，仍 Open / Draft / TEST-ONLY；未合并、未发布、未打包。
- Run 712（`48705045397`）检查点是前一提交 `3e2b842118f1684ddd93984800d0f43741196aa9`，不是最终测试 harness 修正后的源码。Step 5 source pin 失败，job logs 返回 BlobNotFound；该 Run 不作为最终回归结果。
- 当前最终源码/测试检查点 `781ef0839cc0b6328aad40ff77bacf08d5a2fb42`、Guard 检查点 `fc836abc0930b22f6542efec4a711866fd5ff631` 已同步；最新 PR HEAD 的完整 CI 待新同步触发，不能记 PASS。
- Windows Chrome / 真实 Yandex KZ 文件窗口、上传接受及结果页确认 NOT_RUN；I01–I12、R2-15/R2-16、正式准入门禁不变。

---
## 2026-12-11｜当前基线补记：引擎交互与 Yandex KZ 文件入口

- PR #102 原基线 HEAD：002796a9095f27260d58be462b9a0aa888908274；本次隔离源码/测试检查点：ec695b594a05eb13d283bbdc4d48968a4583d892。
- 生产源码 Blob：gallery.js 7399e4fdd117b1e5f34ce48e9984c56ecc222125；gallery.html 04779b70c560e08326ce3a55f3da5e5dd29aac23；adapters/visual-entry.js 1d4b3603a5aa216910de2d05fba4b7f3e2c2e29b。
- 长期回归 Blob：tests/main-v4-gallery-14-action-joint.cjs 0da57afd2e54daa5a2f999f78eb022686cf1ba80；tests/main-v4-yandex-entry-ambiguity-dom.py 9249c2b6da643d6bdb9582b161b100200dc3400e；tools/main_integration_guard.py 7fe23d5cd9cadcc91907d1547c31985409a19278。
- 额外手势回归 Blob：tests/main-v4-engine-gestures.cjs c60e0f241443b924d1c86d72b3ec9588c35219d3。
- 交互语义：单击筛选、双击打开、右击重新搜索、Ctrl+右击采集当前页、Shift+左击续采；Shift+右击保留浏览器原生菜单，Shift+Ctrl 不触发插件动作；只有普通右击和 Ctrl+右击阻止图标范围内的原生菜单。
- Yandex KZ：以 input#image-search.image-search__picker 作为精确文件输入，并回读关联 label[for="image-search"]；相机 label 仅用于入口身份元数据，不是自动化点击目标；只有相机而无精确 input 时 fail-closed。人工相机点击保留 Windows 原生文件选择器，自动交接不点击相机。FILE_SET 不等于网站接受或结果确认。
- **验证状态：源码已更新、长期测试已更新；本轮 CI 尚未执行，不能标 PASS。Windows Chrome / 真实 Yandex KZ 站点与上传结果验收 NOT_RUN。** PR 不合并、不发布、不打包；I01–I12、R2-15/R2-16 状态不变。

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

## 最新验证（2026-12-10｜Run 48515632232）

- Step 5/6/11 PASS；CJS 373/373、失败0、缺失0；Python DOM 20/20；native history/transaction 22/22；真实 Chromium 上传字节身份 5/5，20 MiB 同字节重包装 265.3 ms；Step 15–30 已执行项 PASS。Step 31 因 I01–I12 未全部 STATUS_PASS 而 BLOCKED。
- Source overlay：53 REVIEWED_CURRENT / 16 STALE / 1,253 NEEDS_REVIEW；80 recorded / 67 matched / 13 unmatched；1,269 remaining，raw queue 1,322。25 对上传模块历史 Blob 已入账，29 条依赖重锚定中 20 条进入当前。
- GALLERY-QUALITY-MIME-MISMATCH 已由确定性函数级故障注入复现：PNG bytes + image/jpeg 响应头被接受并记录为 image/jpeg，待新增回归与修复。manifest/gallery/quality 下一批 53 对尚未计入 source_comparisons。
- 正式状态仍 7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 OPEN。27 项 RAW replay 和历史 refs 不改写、不删除；不合并、不发布、不交付内部 TEST ZIP。

---

## 最新验证与整改状态（2026-12-10｜Run 48513486535）

- **PR/源码身份**：PR #102 仍 Draft / OPEN / 未合并；本轮新证据更新以 61f2556e 为审查锚点，后续原子提交后的 CI 尚待执行。
- **最近完整CI**：历史回放 Job SUCCESS。主 Job Step 5 源码门禁 pin/授权记录失败；Step 6 12 条依赖锚点无法在 b032a8d tree 中解析新 runtime Blob；Step 11 因历史 current_tests 绑定的 CJS Blob 被改写而 drift（CJS 执行统计 failed=0、missing_test=0）；Step 14 真实 Chromium 字节身份测试 5/5 PASS，20 MiB 同字节重包装 231.2 ms；Step 15–27 已执行项 PASS；Step 28 TEST 构建 SKIPPED；Step 29 PASS；Step 31 正式准入 BLOCKED。
- **已写入的源审查记录**：source_comparisons 共 80 条；此前 29 条依赖重锚定、12 条 runtime 依赖锚点修正及 25 条历史上传模块映射均保留 SOURCE_DIFF_SELF_REVIEW，不推断行为或宿主验收。新 overlay 计数待下一轮 CI 实际输出。
- **上传完整性**：upload-runtime 已增加 File 字节一致性比较、input/change 后复核和 fail-closed；独立真实 Chromium 测试通过五种场景，20 MiB 同字节包装耗时 231.2 ms。新独立 CJS 测试与 guard/history pin 修正待下一轮 CI。
- **正式准入**：7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 真实宿主验收仍 OPEN。
- **历史与发布约束**：27 项原始 RAW replay 和历史 current_tests 文件身份保持；历史 refs/分支不删除；未合并、未发布，不把 TEST-only ZIP 当正式交付。

---

## 最新验证与待验证状态（2026-12-10｜Run 48512449536）

- **PR/源码身份**：PR #102 仍 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207`。本次新提交以 `b032a8d253aaa4694457cfb43abb6064ff53325a` 为父提交，提交后的 CI 尚待运行。
- **最近完整CI**：Run 48512449536 Step 5–29 全部 SUCCESS，历史回放 Job SUCCESS；Step 30 正式准入 FAIL（I01–I12 未达到 STATUS_PASS）。
- **源审查计数**：Run 485097 的最后一份已读取 overlay 为 55 条比较、8 REVIEWED_CURRENT / 36 STALE / 1,278 NEEDS_REVIEW，剩余 1,314 对；Run 485124 的 overlay 细项尚未重新读取，不把旧计数当作最新结果。当前已完成 29 条依赖快照重锚定；本次 runtime 更新再重锚定 12 条引用该模块的依赖快照；25 对上传模块历史 Blob 的 SHA 与语义审查已完成，gate 记录待修复回归验证后写入。
- **上传完整性修复**：upload-runtime 新版增加文件字节一致性比较，并在 input/change 事件后复核；CJS 和真实 Chromium 故障注入（含20 MiB性能场景）已加入待跑 CI，尚未宣称通过。
- **正式准入**：7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 真实宿主验收仍 OPEN。
- **历史与发布约束**：27 项原始 RAW replay 保持原样；历史 refs/分支不删除；未合并、未发布，不把 TEST-only ZIP 当正式交付。

---

## 最新已验证状态（2026-12-10｜最后完整CI Run 48509735598）

- **PR/源码身份**：PR #102 保持 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207`。本次依赖快照更新以 HEAD `c32f3767bbdf9ce21e3379f2cb21a25fb9ea766c` 为父提交；新提交后的完整 CI 尚待运行。
- **CI**：Run 48509735598 的 Step 5–29 PASS；CJS 372/372、零失败/零缺失；Python DOM 20/20；原生历史事务 22/22；历史回放 Job SUCCESS。Step 30 正式准入 FAIL（I01–I12 未达到 STATUS_PASS）。
- **源审查快照（重锚定前最后一次CI计数）**：55 条 source comparisons；REVIEWED_CURRENT=8、STALE=36、NEEDS_REVIEW=1,278；剩余 1,314 对（42 matched / 13 unmatched）；pending path queue 1,322。29 条依赖快照已在本次原子提交中重锚定，**新 CI overlay 计数尚未产生，暂不宣称队列下降**。
- **上传完整性风险**：当前 upload-runtime 对 input.files 仅比较 name/size/type。确定性同步事件故障注入证明同元数据不同字节替换仍返回成功；修复与真实 Chromium 回归待执行。
- **正式准入**：I01/I02/I03/I05/I08/I09/I11 = PARTIAL；I04/I06/I07/I10/I12 = OPEN，即 7 PARTIAL / 5 OPEN / 0 PASS。R2-15/R2-16 真实宿主验收仍 OPEN。
- **历史与发布约束**：27 项原始 RAW replay 结果保持原样；历史 refs/分支不删除；未合并、未发布，不把 TEST-only ZIP 当正式交付。

---

# JingSou 当前基线｜V4.0.0.28 TEST

## 最新已验证状态（2026-12-10｜Run 48505229009）

- **PR/源码身份**：PR #102 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207`，HEAD `98e619cebedeaccabd530bdaa87c80dfb1c2ecb2`；Run 48505229009 实际测试 merge checkout `deaadff64efd0c3c0483dc82b87cfb2fc4aeb9b4`。
- **CI**：Step 5 精确源码/历史归档 pin PASS；完整 CJS differential regression、零失败/零缺失、原始 17 项 Python DOM、八阶段 Chromium、四面板导航、录制图库身份、离线 Chromium 联动、网页提取事务、书签/历史持久化及下载事务、精确 checkout TEST 构建与报告归档均 PASS；Step 30 正式功能准入 FAIL（I01–I12 均未达 STATUS_PASS）。
- **网页提取**：Step 23 本地 Chromium 源 tab→service worker DOM 提取→chrome.storage 写入/读回→精确 gallery tab PASS；真实站点、Windows 文件选择器及用户宿主未验，R2-16 保持 OPEN。
- **BMP/AVIF/TIFF**：BMP DIB、AVIF primary item ispe 关联、classic TIFF IFD 有界解析及 malformed/truncated/oversized fail-closed 测试随当前 CJS 回归通过；不等于真实图片站点或宿主验收。
- **源审查**：51 条 source comparisons；REVIEWED_CURRENT=10、STALE=30、NEEDS_REVIEW=1,278，剩余 1,308 对（40 matched / 11 unmatched）。原始 path/blob 队列保留，按共享依赖批量审查。
- **共享模块当前 Blob**：background.js `a2cee120d8cb3772c10f97a594e90b572101f227`；gallery.js `2ae531da568705b8b028c1ae60008f1376fcfe11`；gallery-quality.js `5b54d6c912d9b2cd7485d3338805436655d6b9f6`；upload-runtime.js `6dda19e58cbfdc0fc20d6953d10da7c83e5e4914`；provider-readiness.js `522c1d9b0a370c88900f6ae9ee8fe2e9276fc803`；search-result-readiness.js `b1f3ce6ee96bb911bd2ed0461660aa248814e62b`；upload-rules.js `302f240a1aa04bacacad00d98c06ae453308a65c`；result-rules.js `ed3bd7f99469fdc533f314b0314655d072164892`。
- **正式准入**：I01/I02/I03/I05/I08/I09/I11 = PARTIAL；I04/I06/I07/I10/I12 = OPEN，即 7 PARTIAL / 5 OPEN / 0 PASS。R2-15/R2-16 真实宿主验收仍 OPEN；independent review NOT_RUN；public distribution license review BLOCKED；cleanup/删除 BLOCKED。
- **历史与发布约束**：27 项原始 RAW replay 结果保持原样；不删除历史 refs/分支；未合并、未发布，不把 TEST-only ZIP 当正式交付。


## 待集成批次（work/v4-maxurl-restore-20261210-r2）

- **BUG-005 历史功能恢复**：历史 gallery.js Blob `cd80f559`（4 个来源 HEAD）与 gallery.html Blob `fc05a80e`（30 个来源 HEAD）含 Image Max URL 外部深链入口；迁移版曾只保留本地大图候选，功能不等价。当前工作分支恢复独立“链接找大图”按钮，同时保留本地大图候选。
- **安全与身份约束**：显式点击后重新读取图库持久化证据并检查任务/选择上下文；只允许 HTTP(S) 图片候选；剪贴板失败不阻断打开；无直链时回退来源页。
- **本地验证**：gallery action binding 38/38；download/card context 19/19、single 8/8、card actions 20/20、navigation 11/11；20 个相关 CJS 文件 19 PASS、1 BLOCKED（需真实 Git 历史基线）、0 FAIL。完整 PR CI 尚未运行。
- **四条共享源比较**：gallery.js cd80f559、gallery.html fc05a80e、gallery-quality.js a586d1d3、background.js 7716df24 已加入 gate，source_comparisons=55；依赖 Blob 已逐项核对，尚未经过 source_review_summary overlay，不计入 Run 485052 的 10 条 REVIEWED_CURRENT。
- **审查结论边界**：gallery-quality.js 历史质量/原图核验能力在当前实现有对应实现，并增加字节证据、可信资源身份、测量尺寸及过期上下文约束；background.js 历史 Yandex 恢复、上传交接、弱特征合并和下载等待已按共享模块迁移。均为源码级审查，behavior_acceptance=NOT_INFERRED、host_acceptance=NOT_RUN。
- **准入边界**：I03 仍 PARTIAL；I01–I12 不改状态；R2-15/R2-16 保持 OPEN；真实 Windows/真实站点/真实宿主验收 NOT_RUN。待 fast-forward 到 PR #102 并触发完整 CI 前，不交付安装包、不发布、不删除历史 refs。

## 验收口径

1. 原始 27 项 RAW replay、旧 Blob→当前行为语义映射、源码比较、离线回归、真实宿主验收分别记账，不互相替代。
2. I01–I12 仅按原定关闭条件与证据更新；CJS/DOM/Chromium/历史回放通过不得自动升级为 PASS。
3. R2-15/R2-16 在真实 Pinterest/Windows 宿主收据完成前保持 OPEN。
4. 不删除历史分支、提交、文件或资料，直到路径/Blob 逐项核销、依赖回归、恢复验证与用户授权完成。
