# M153｜去重与统一集成第一轮审计（2026-12-03）

## 1. 唯一工作基线

- 主集成 PR：#48
- 主集成分支：`fix/144-unified-registry-ui-batch`
- 本轮审计分支：`fix/m153-integration-dedup-audit`
- 分支创建基线：`f6f9e4141c9f61ba4f5c94b32784ab649b14f50e`
- PR #48：658 commits、161 changed files；Draft / TEST-ONLY；未合并。
- 不在本轮创建第二套生产实现，不合并任何旧分叉，不打正式包、不发布。

## 2. 最新 CI 回执（精确提交）

| 来源 | Run ID | 原生步骤 | 结论 | 解释边界 |
|---|---:|---:|---|---|
| PR #48，提交 `f6f9e414` | 46878786379 | 99/99 | Success | 集成分支自动化通过；不等于实机验收 |
| PR #93，提交 `e0dc5005` | 46879645299 | 119/119 | Success | 含第四至第六批只读探测及二级 DOM 探测；不等于站点 parser 通过 |

PR #48 Run 46878786379 的完整 job steps 均成功。PR #93 Run 46879645299 的完整 job steps 均成功，并生成可回读的探测 artifact。

## 3. 分支关系与重复实现风险

比较对象均以 PR #48 当前基线分支 `fix/144-unified-registry-ui-batch` 为 base：

| 支线 | ahead | behind | compare 状态 | 决定 |
|---|---:|---:|---|---|
| PR #80 `feat/m150-concentrated-p0` | 24 | 215 | diverged | 不合并；只抽取尚缺的测试价值 |
| PR #81 `feat/m148-total-p0-02-identity-byte-evidence` | 23 | 215 | diverged | 不合并；身份实现已有不同契约 |
| PR #82 `feat/m148-integrated-round1` | 59 | 215 | diverged | 不合并；禁止直接拼接 |
| PR #93 `feat/m148e-keyword-result-probe-batch4` | 36 | 16 | diverged | 保留只读研究成果；不合并其工作流覆盖变更 |

### 3.1 PR #48 已经具备的生产实现

已从 PR #48 当前分支逐文件回读：

- `resource/bookmark-dispatch.js`：唯一正式书签派发器，提供 build / matches / dispatch。
- `resource/search-scope.js`：书签逐站筛选、选择、反选、计划快照校验。
- `resource/identity.js`：正式任务、引擎运行、图库条目、照片证据、来源、书签目标和动作事件身份。
- `resource/adaptive.js`：单一动作记录模型；同源多文档使用相同事件结构，持久化文档身份采用会话内别名。
- `gallery-quality.js`：真实图片字节、格式、SHA-256、来源和照片证据账本校验。
- `resource/hub.js`：使用 ResourceBookmarkDispatch、JingSouNetworkAdmission 和 background 历史消息。
- `background.js`：接收受限来源的书签历史开始/更新消息。

### 3.2 明确拒绝的重复实现

1. PR #80 / #82 的 `resource/search-dispatch.js` 是第二套书签派发模型；当前主线使用 `resource/bookmark-dispatch.js`。不得双挂载或并行派发。
2. PR #80 的 `m150-resource-search-dispatch.cjs` 以第二套模块为测试对象，不能作为主线验收测试直接接入。
3. PR #81 / #82 的 `resource/identity.js` 引入 `createId/createIdentitySet` 等不同 API；当前主线已经有自己的身份接口。不得覆盖主线文件或让调用方混用两套身份定义。
4. PR #80 照片证据测试中的 asset ID 样例使用 `sha256:<digest>`，而主线账本契约使用 `asset:sha256:<digest>`。该测试不能原样移植。
5. PR #82 曾将 `results-read` 引入回执语义；主线派发器只接受 `verified` 与 `opened`。打开网页、读到候选结构、结果已采样、图片已入库是不同证据，不允许增加含混的成功状态。

## 4. PR #93 Run #1280 二级 DOM artifact 回读

Artifact：`jingsou-keyword-card-detail-batch4-...`，文件 `jingsou-keyword-card-detail-batch4.json`，4 个目标，均为 `RESULT_SURFACE_REACHED`，全局 `liveVerified=false`、`siteAdapterAcceptance=false`、`paginationEvidenceVerified=false`。

| 站点 | 页面与 DOM 观察 | 结论 |
|---|---|---|
| Swisscows | 最终为 `/en/web`；唯一 .container 样本包含应用商店图和社交链接 | 首页/外壳，不是图片结果卡 |
| PaulGo | `/search`；.result 共 20 个；样本每卡 3 个代理图片、4 个链接，图片地址为站内 /image，链接指向同一出版来源 | 有候选，但图片—来源一对一关系未证实 |
| Naver | `/search.naver`；大量通用布局类；图片代理路径与 ASLA、YouTube 等链接混杂 | 结构过宽，不可据此建立 parser |
| Flickr | `/search/`；`.photo-list-view` 有 26 个图片节点、108 个链接；单图容器候选存在 | 唯一值得做更窄单卡核验的候选；当前 artifact 未证明每张图与来源详情链接严格一一对应 |

处理决定：
- 不因 HTTP 200 或存在图片而新增 parser。
- 下一次只对 Flickr 的单个 `.photo-list-photo-view` 容器做有界只读采样，核对 image、photo detail href、重复链接、广告排除及跨卡身份。
- PaulGo / Naver 先保留候选，不扩大探测；Swisscows 不进入 parser 开发。
- 不在本轮重跑已完成的前三至第六批站点探测。

## 5. M153 本轮已落地的回归补强

### 5.1 唯一派发器与回执契约

新增 `tests/m153-dispatcher-uniqueness.cjs`：
- 检查正式 Resource Hub 只接入 `ResourceBookmarkDispatch`。
- 检查不存在第二套 `resource/search-dispatch.js`。
- 检查共享 Network Admission、正式表单执行、background 历史开始/更新接线。
- 检查 identity.js 由 Resource Hub 在 bookmark-dispatch.js 前加载。
- 通过真实派发模型测试 verified / opened 的区分。
- 对 results-read、completed、collected、缺失回执执行失败关闭反例。
- 检查计划过期时停止后续派发。

### 5.2 统一动作会话测试补齐

从 PR #80 只抽取与主线相容的测试价值，新增 `tests/m150-unified-action-session.cjs`，直接测试主线现有 `resource/adaptive.js`：
- 单文档事件模型。
- 同源多文档复用同一事件 schema。
- 隐私字段拒绝。
- tab/frame/document/token/重复序号边界。
- 检查点 revision/readback。
- 恢复结果不恢复执行权限。
- 旧 revision 冲突拒绝。

这只是对现有生产模型补测试，不复制 PR #80 的生产实现。

### 5.3 CI 接线

在 `.github/workflows/jingsou-m144-regression.yml`：
- 新增 M153 唯一派发器与回执契约步骤。
- 新增 M150 单/多文档动作会话测试步骤。
- 将 M153 审计分支加入 push 触发范围。
- 保留现有主线所有步骤，不删减历史门禁。

## 6. 书签搜索 → ResourceCatalog 的安全交接（本轮已接线，待 CI/实机验收）

M153 已在现有模块之间补上显式两阶段交接，不新增第二套采集器：

1. `openSearches()` 只有在 background 历史开始与更新均取得回执后，才从真实 `verified` 结果建立上下文；每条样本必须匹配本次 `searchTaskId`、`targetRunId`、tabId、documentId 和至少两个结果项。
2. `resourceBookmarkSearchContext` 只持久化任务及目标身份；完整 DOM 样本只保留在当前 Resource Hub 页面内存，不把 Chrome documentId 或可执行回调写入持久存储。
3. 点击现有资源采集操作时，使用本次已验证目标与当前书签选择的交集作为采集范围，并要求用户确认；不再回退到更大的左侧树选择集。
4. 如果工作台刷新/重启后只剩身份记录而没有原始文档样本，明确停止接续并要求重新搜索；不从旧标签页猜测恢复。
5. `collectionPlan()` 将 searchTaskId / targetRunId 写入版本 2 任务；`newTask()`、`ResourceCatalog.task()`、待恢复 checkpoint 和最终 `ResourceCatalog.restore()` 保持同一身份。
6. `collectSite()` 通过 `ResourceCatalog.assertBookmarkSample()` 与 `captureRuleSample()` 复核同一 tabId、documentId、精确结果 URL 和样本内容；不重新提交 POST。
7. 多站采集继续复用公共 Network Admission、Collection Lock、pending checkpoint、Storage Lock、规则 revision 检查、写后回读；同时复核 searchReceiptProof、分页证据及已配置的 publisher image。
8. ResourceCatalog batch 本身保存 searchTaskId / targetRunId；任务恢复只允许在原文档样本仍在当前会话时继续，重启后不盲目复用旧文档。

### 当前仍然未完成的边界

- 这是“书签搜索样本 → ResourceCatalog 资源批次”的显式两阶段流程；用户仍需确认并点击采集，不是在打开搜索页时自动提交资源库。
- background `searchHistory` 目前记录搜索状态；尚未把 ResourceCatalog 的持久采集结果回写为独立的 collected 事实。后续必须通过同一 searchTaskId 关联，不能把 verified 改名冒充 collected。
- ResourceCatalog 是资源工作台的 URL/元数据资源库，不等于镜搜统一图片 Gallery，也不等于 Photo Evidence Ledger 的原图字节核验。图库资产和照片证据账本同步仍是单独门禁。
- 刷新后丢失内存样本时会安全停止；跨 Service Worker/页面重启的文档级恢复尚未实现，不能宣称支持。

### 6.1 第二轮身份门禁

- `ResourceCatalog.assertBookmarkSample(row, sample)` 校验 row 的 targetRunId 必须由同一 searchTaskId + siteId 确定；sample 的 searchTaskId / targetRunId 必须完全一致。
- sample 必须包含有效 tabId、documentId；sample URL 必须与 row.url 完全一致（不是仅同源）；结果项数量必须为 2–200。
- `openSearches()` 的 verifiedResults 同时核对执行器回执与 sample 自身的 task/target 身份，不匹配的样本不进入当前会话上下文。
- 回归负例覆盖跨任务、伪造 targetRunId、空 documentId、无效 tabId、跨域和同源异 URL 样本、少于两条结果、伪造 batch 身份，以及任务恢复时的身份不一致。
- 该门禁仍需精确 Commit 的 GitHub Actions 和 Windows Chrome 真实页面验收；源码接线不等于通过。

## 7. 尚未验证与禁止宣称通过

- 最新 PR #94 head `ce88580e884641c4509b347a3c980267dae3991c` 对应 push Focused Run `46983928941`。job-level failure，GitHub 返回 `steps=null`、`logs_url=null`，没有进入 Checkout / Node / 测试步骤；本轮新增的 collected-history 回归仍未执行。该精确 head 尚未取得主集成工作流回执。
- 多次重新触发后仍无执行步骤和日志；当前判定 `NOT VERIFIED / RUNNER STARTUP BLOCKED`。这不是代码测试失败，也绝不能记作 PASS。
- 本地执行尚未完成；不得将文件已提交等同测试通过。
- Windows Chrome 实机、Service Worker 休眠/重启、原生存储、真实网站搜索、104 引擎逐站、22 项 BUG 宿主核销仍未关闭。
- 40 个候选仍是来源证据审计，不代表实站验收。
- 任何测试 ZIP 只可作为 TEST artifact，不是正式交付包。

## 10. P1｜ResourceCatalog 持久采集结果回写搜索历史（本轮新增，待执行验证）

### 已确认的原始断点
- `updateBookmarkSearchHistory()` 只记录书签搜索的 `verified/opened/failed` 派发状态。
- Resource Hub 的 `executeTaskAdmitted()` 在 ResourceCatalog 最终提交成功后，没有把每站真实采集结果回写到同一 searchTaskId 的搜索历史。
- 不能将搜索 `completed` 改写为 `collected`，否则会混淆“搜索样本已验证”和“资源已持久采集”。

### 本轮源码改动
1. background 新增 `updateBookmarkCollectionHistory(taskId, rows)` 与消息 `bookmarkSearchCollectionUpdate`，仍复用既有 `searchHistory` 队列与本地存储，不新增历史数据库。
2. 仅接受来自 `resource/hub.html` 的消息；每条 target 必须以同一 searchTaskId 重新计算并匹配 targetRunId。
3. 每个书签目标独立保存 `collectionStatus / collectedCount / collectionUpdatedAt`；搜索原有 `status`、`count`、`openedCount` 不被覆盖。
4. 总体采集状态区分 `not-started / partial / failed / empty / collected`；未覆盖全部搜索目标时保持 `partial`，不会因为部分成功而宣称全部采集完成。
5. Resource Hub 只在 ResourceCatalog 的最终持久提交成功后发送 collection facts；全失败任务也会回写失败状态。回写失败不回滚已提交资源，而在工作台状态栏明确提示“资源已保存，但搜索历史的 collected 状态回写未确认”。
6. 新增 `tests/m153-bookmark-collection-history.cjs`，覆盖身份伪造、重复目标、零结果冒充 collected、部分目标、未知任务及搜索状态/采集状态隔离；同时检查 Resource Hub 提交顺序和后台发送者限制。
7. 主集成与 focused workflow 均已接入该测试。

### 重要边界
- 该回写只证明 ResourceCatalog 对应站点批次已持久提交，不证明图片已同步到统一 Gallery，也不证明 Photo Evidence Ledger 的原图字节核验。
- 该测试已提交但尚未取得可执行 Actions 步骤；不能记为 PASS。
- 若 historyEnabled=false 或原搜索历史记录不存在，后台返回 updated=false，资源库已提交事实仍保留，UI 会提示历史回写未确认；不伪造搜索历史记录。

### 10.1 第二轮发现：拒绝格式正确但不属于任务的目标 ID

- 复核 `updateBookmarkCollectionHistory()` 发现原逻辑只验证 targetRunId 可由传入的 taskId + row.id 计算，却没有验证 row.id / targetRunId 是否确实存在于该任务原始 `bookmarkTargets`。
- 因此格式正确的未知站点可能被忽略映射，但后台仍返回 `updated=true`，形成假成功回执。
- 已修复：在任何存储写入前，要求每条回写记录都能精确匹配该历史任务已有的 `bookmarkId + targetRunId`；任一未知目标即整批拒绝。
- 已增加回归：合法格式但未登记的 ghost target 拒绝；混合合法目标与 ghost target 时整批拒绝，且不得部分写入历史。
- 修改文件：`background.js`、`tests/m153-bookmark-collection-history.cjs`。
- 该修复仍未取得实际 Node 执行回执，不能标记 PASS。

### 10.2 最新精确 CI 回执

- 最新精确 PR head：`b76129dbee376fe89f113aff0b86510ce62461a7`。
- Focused Run：`46984141259`；主集成 Run：`46984141210`。
- 两个 job 均 job-level failure，`steps=null`、`logs_url=null`；没有进入 Checkout / Node 测试。
- 状态：`NOT RUN / RUNNER STARTUP BLOCKED`。不是测试失败，也不是测试通过。


### 10.3 第三轮：采集回执幂等、冲突拒绝与写后回读

- 已将每个书签目标在同一 searchTaskId 下的首次持久采集事实设为不可变终态：`collected / empty / failed`。
- 完全相同的重复回执返回成功但不重复写入；状态或数量不同的旧/冲突回执整批拒绝，避免 last-write-wins 覆盖。
- 多目标回写仍允许补齐尚未有采集事实的目标；已终态目标必须与既有回执完全一致。
- 搜索历史写入后新增 `chrome.storage.local.get('searchHistory')` 写后回读，只有与预期完整数组一致才返回 `updated=true`；回读不一致返回 false，UI 必须提示未确认。
- 测试夹具改为 Promise 队列，新增完全重复回执、冲突旧回执、并发冲突回执单赢家、写后回读不一致等反例。
- 该终态不可变策略限定在同一 searchTaskId；如需重新采集或纠正结果，应创建新的搜索任务身份，不复用旧任务覆盖事实。
- 修改文件：`background.js`、`tests/m153-bookmark-collection-history.cjs`。
- 测试已接入既有 M153 focused workflow；本轮尚未获得可执行 Runner 的测试步骤，不能标记 PASS。



### 10.4 精确 CI 回执

- 最新精确 PR head：`0abbc383b1fe6c331396dc7a7c960e1d86ed0f43`。
- Push Focused Run：`46985093806`；Push 主集成 Run：`46985093804`。
- PR Focused Run：`46985109405`；PR 主集成 Run：`46985109419`。
- 四个 job 均为 job-level failure，GitHub 返回 `steps=null`、`logs_url=null`；没有执行 Checkout / Setup Node / 测试步骤。
- 本轮幂等、冲突拒绝、并发单赢家、写后回读测试均为 `NOT RUN / RUNNER STARTUP BLOCKED`。不得将 job failure 误判为代码断言失败，也不得标记 PASS。


### 10.5 同步加固搜索派发历史回执

- 对照 Resource Hub 的真实调用发现，`updateBookmarkSearchHistory()` 同样是同一 searchTaskId 的一次性终态回执；原实现忽略未知目标和重复目标，并允许后续消息覆盖已结束的派发结果。
- 已改为要求回执目标数量与原始任务完全一致，逐条校验 bookmarkId / targetRunId，拒绝未知、重复、缺失目标及 status/errorCode 不匹配。
- 同一任务的完全相同重复回执幂等成功但不重复写入；任何不同的后续回执拒绝，防止旧消息降级 completed / opened 状态。
- 搜索历史写入后增加完整数组写后回读；未核实则返回 false。
- 新增 `tests/m153-bookmark-search-history.cjs`，覆盖目标身份、未知/重复/缺失目标、错误码、幂等重放、冲突回执、并发单赢家和回读失败。
- 新测试已接入 M153 focused workflow 与 M144 完整集成 workflow。
- 修改文件：`background.js`、新测试文件、两份 workflow。
- 该测试仍需 GitHub Actions 实际执行，不能以接入 workflow 代替 PASS。



### 10.6 本轮最新 CI

- 精确 PR head：`0bd51a25372be8406585163114efc3f83a2202df`。
- M153 Focused Run：`46985656194`；M144 主集成 Run：`46985656271`。
- 两个 job 均 job-level failure，GitHub 返回 `steps=null`、`logs_url=null`，未进入 Checkout / Node / 测试步骤。
- 本轮所有新增测试均为 `NOT RUN / RUNNER STARTUP BLOCKED`。未把基础设施启动失败归因于测试断言，也未降低门禁。



### 11. M154｜人工结果页确认与只读身份授权

#### 11.1 本批目标

将 M153 的“打开官方页”推进到明确的第二阶段：用户自行上传和提交后，回到扩展管理界面主动点击“我已完成上传，确认结果页”。确认动作不是搜索成功证明，也不代表采集成功。

#### 11.2 已完成源码

- `visual-v4/formal-bridge.js` 新增 `manualConfirmationRequest()`，严格限定消息字段、候选身份、tabId 与用户同意；禁止附带图片、关键词、documentId 等可伪造字段。
- `background.js` 的官方页面打开审计新增 `handoffId` 与登记的 `targetOrigin`，并增加 `confirmManualVisualResultsPage()`。
- 确认阶段必须同时满足：
  1. 调用方属于 allowlist 内的 options / Visual Lab / Research Lab 扩展页面；
  2. tabId 必须对应此前由同一 engineId 打开的人工交接记录；
  3. 标签页必须加载完成，当前地址必须为 HTTPS、无凭据，且 origin 与已登记官网 origin 完全一致；
  4. 扩展必须已取得该单一 origin 的 optional host permission；
  5. 仅对顶层 frame 注入只读探针，核对 URL、origin、readyState 与 Chrome 返回的 documentId；
  6. 写入 `manualHandoffHistory` 和 `manualResultPageGrants` 后必须回读核验。
- 身份授权记录绑定 `engineId + handoffId + tabId + documentId + origin`，有效期 5 分钟；保存页面路径但不保存查询参数。Chrome optional host permission 本身不会随 grant 自动到期，会一直保留到用户在扩展权限管理中撤销；三个 UI 已明确提示这一点，不能把 5 分钟 grant 误称为 5 分钟浏览器权限。
- 三个入口已增加第二阶段交互：Visual Lab、统一引擎管理器、Research Lab。用户必须在明确点击时同意单站读取权限；拒绝授权、跨域跳转、身份缺失均 fail closed。
- 当前只完成页面身份确认与短时只读授权，不读取图片列表、不下载图片、不写入正式图库，也不触发自动上传或提交。

#### 11.3 新增回归

- `tests/manual-handoff-contract.cjs`：严格消息字段、consent、tabId、候选状态验证。
- `tests/manual-handoff-runtime.cjs`：新增同源结果页成功、跨域拒绝、权限未授予、documentId 缺失、未登记 tab、非 allowlist sender 等运行时反例，并检查三个 UI 均暴露显式确认入口。
- 以上测试继续由 M153 Focused 与 M144 完整集成 workflow 执行。

#### 11.3A 权限生命周期修正
- 复核 Chrome 权限模型后明确区分两件事：`manualResultPageGrants` 的身份凭证 5 分钟到期；Chrome `optional host permission` 不会自动到期。
- Visual Lab、统一引擎管理器和 Research Lab 的成功状态已改为明确提示用户：浏览器单站权限会保留，需在扩展管理中主动撤销。
- 后续只读采集必须校验短时 grant 和当前 host permission 两者；grant 过期后即使 host permission 仍存在，也不得采集。

#### 11.3B 精确 CI 回执
- 精确 head：`7d285feb7bc93863f2c50d610d1f85f013c52855`。
- M144 主集成 Run：`46987750811`；M153 Focused Run：`46987750786`。
- 两个 job 均 job-level failure，GitHub 返回 `steps=null`、`logs_url=null`；重跑请求已被接受，但最新可读回执仍没有测试步骤和日志。
- 因此本轮 M154 contract/runtime 与完整集成仍为 `NOT RUN / RUNNER STARTUP BLOCKED`，不是 PASS，也不是断言失败。

#### 11.4 当前边界与后续

- 当前第一批只接受与候选官方入口完全同源的结果页；合法跨子域/区域域名跳转暂不自动放行，须逐站提供明确 allowlist 和证据。
- 5 分钟 grant 只是身份授权，不是采集授权。后续只读采集必须在每次执行前、执行后重新核对 tabId / documentId / origin，并再次检查 grant 未过期。
- 尚未接入任何通用 DOM 图片提取器；下一阶段按逐站已验证的解析规则输出未核验候选，人工复核后才允许进入 ResourceCatalog。
- 本批没有把“页面身份确认”标记为“搜索成功”或“采集完成”。


## 8. 下一步

1. 对本分支最新精确提交执行完整 Actions，先看新增测试真实结果。
2. 若失败，最小化失败案例并修复；不绕过断言、不降级门禁。
3. 对 Flickr 做一次更窄单卡 DOM 关系核验；其余站点不重复探测。
4. 继续对照 M150 照片证据和学习器事件接口，只补主线缺少的调用方/回归，不复制生产模块。
5. 只有精确 CI 回执、源码复核和独立审查均完成，才提交后续集成建议；本轮不合并、不发布。

### 9.1 本轮续作：交接审计写入结果必须向 UI 透明

复核 `openManualVisualHandoff()` 后确认：官方页成功打开与本地 `manualHandoffHistory` 写入是两个独立结果。Worker 已返回 `auditSaved`，但 options 管理器、Visual Lab、Research Lab 原先均忽略该字段，存储写入失败时仍只显示“已打开”，容易让用户误以为审计记录也已保存。

已修复：
- `options.js`：管理器显示“交接记录已保存”或“交接审计记录未能保存”。
- `visual-v4/ui.js`：视觉实验室按 `auditSaved` 显示准确状态。
- `research/v4-visual-lab/lab.js`：研究实验室按 `auditSaved` 显示准确状态。
- `tests/manual-handoff-runtime.cjs`：新增三处 UI 对成功/失败审计回执的静态回归断言；原运行时 mock 已覆盖 storage 写入失败返回 `auditSaved=false`，并确认不会冒充上传/采集。

该修复不改变人工交接的授权边界，不触发上传、提交或采集。

### 9.2 最新精确 CI 回执

- 最新精确 PR head：`8b1a62ae17b630f4787c8f666e0ed4135ff58a43`。
- Push Focused Run：`46983785376`；Push 主集成 Run：`46983785463`。
- 两个 job 均 job-level failure，GitHub 返回 `steps=null`、`logs_url=null`；未进入 Checkout、Node 或任何测试步骤。
- 本轮新增的 UI 审计状态断言与运行时测试修正均为 `NOT RUN / RUNNER STARTUP BLOCKED`，不得标记 PASS。Windows Chrome 实机仍未执行。

### 9.3 运行时回归脚本自检修正

- 检查新增 UI 审计状态断言时发现 `tests/manual-handoff-runtime.cjs` 在声明 `visual` / `research` 常量前就引用它们，存在测试脚本自身的暂时性死区错误。
- 已将文件读取声明前移，再执行 UI 回执断言；不改生产代码、不删除断言。
- 修正已提交于精确 head `8b1a62ae17b630f4787c8f666e0ed4135ff58a43`，但由于该 head 的 Actions job 未启动，尚不能宣称脚本已执行通过。

## 9. P1｜人工交接与正式执行器统一入口（本轮新增）

### 现状审计
- 原有 `JingSouManualHandoff` 已负责核验候选身份、官方 HTTPS 主页、来源证据、人工说明，并明确禁止自动上传/提交/采集。
- 原有 `JingSouLabBridge.request()` 只处理正式目录中的 file / URL / keyword 请求；manual 候选无法通过同一入口。
- unified manager、visual lab、research lab 分别直接发送 `openManualVisualHandoff`，正式执行器则使用 `labRunFormalSearch`，存在两个消息入口。
- `image-candidate-handoff.js` 是独立的非生产候选台账，不得与正式搜索上传授权混同；本轮不将其导入正式执行器。

### 本轮源码整改
- 在 `visual-v4/formal-bridge.js` 新增 `manualRequest()`，将人工候选转换为统一的 `labRunFormalSearch` 消息信封。
- 信封只允许 `type / mode / action / engineId / consent` 五个字段；拒绝 data URL、图片、关键词、上传参数或其它附加字段。
- 后台 `runLabFormalSearch()` 增加 manual-only 分支：再次核验注册表与人工协议后，只调用 `openManualVisualHandoff()` 打开官方页面，不进入 `liveCollectSearches()`，不调用正式上传、提交、结果采集。
- unified manager、visual lab、research lab 三处 UI 已改用同一 `JingSouLabBridge.manualRequest()` 与同一 worker 消息入口。
- options 与 research lab 页面补载 shared formal bridge；旧 `openManualVisualHandoff` 消息处理保留为兼容入口，不改变原行为。
- 新增负例：未勾选同意、候选已启用/非 manual、错误 mode、附带图片 payload 均拒绝；增加 worker dispatch 回归，要求 manual 路径不触发正式搜索执行器。

### 本轮变更文件
`visual-v4/formal-bridge.js`, `background.js`, `visual-v4/ui.js`, `options.js`, `options.html`, `research/v4-visual-lab/lab.js`, `research/v4-visual-lab/index.html`, `tests/manual-handoff-contract.cjs`, `tests/manual-handoff-runtime.cjs`, 两份 GitHub Actions workflow。

### 验收状态
- 源码已提交到 PR #94 分支；未合并。
- 已加入既有 M-144 和 M153 workflows 的测试步骤与语法检查。
- PR #48 基线 CI 曾完整通过；本轮 PR #94 最新 head `67786497ef1589195495c11295d38d4686b7aa52` 的 push / pull_request 主集成与 Focused runs（`46982073332`, `46982073383`, `46982083205`, `46982083287`）均为 job-level failure，`steps=null`、`logs_url=null`，仍是 Runner startup 阻断，新增测试没有被执行。
- 因此本轮只记为源码整改已提交、CI NOT VERIFIED；不是测试 PASS，也不是 Windows Chrome 实机验收。

### 下一批次
1. 先恢复 GitHub Actions 可执行 Runner，精确 head 重跑 manual handoff contract/runtime、M153 contract 与完整 M-144 回归。
2. 若测试执行后失败，最小化失败案例修复；不跳过、不弱化任何手动授权或禁止自动上传断言。
3. 继续将人工完成上传后的“结果页人工确认→只读采集授权→ResourceCatalog”做成显式二阶段交接；必须要求用户主动确认当前结果页，绑定 tab/documentId/origin/engineId，并保持候选默认不可执行。
4. 再开展 104 个正式引擎逐站适配和 22 项历史 BUG 宿主核销；静态矩阵与 CI 合同不能替代 Windows Chrome 实测。
