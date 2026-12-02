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

## 6. 新确认的 P0 集成缺口：书签搜索回执没有进入持久资源采集

从 PR #48 当前 `resource/hub.js` 生产代码逐段回读确认：

1. `openSearches()` 调用 `runFormalSearch()`，后者返回 `sample`（含采集到的 items、document-bound 样本及可选业务回执证明）。
2. `openSearches()` 将派发结果用于计算 verified/opened/failed，并通过 background 更新 `searchHistory`；每站历史只保存身份、URL、模式、状态和错误码。
3. 该路径没有调用 `ResourceCatalog.restore`、`executeTask` 或 `commit`，也没有将 `sample.items` 写入资源工作台的 `collection.batches`。
4. 资源持久采集走另一条 `collectResources()/collectionPlan()/executeTask()` 路径；单站正式搜索并采集走 `collectFormalSearch()`。两者与多站 `openSearches()` 不是同一个提交事务。
5. `bookmarkContextForCollection()` 能从历史中找已完成的目标，但目前依赖当前树选择与历史已完成目标集合一致；搜索计划中的二次筛选 `searchTargets` 并没有自动成为后续 collectionPlan 的选择集。

因此，当前 `verified` 只证明该站的正式关键词流程取得了满足规则的结果样本，不代表样本已持久化到 Resource Hub 资源库，更不代表进入镜搜统一图片图库。该差异必须在 UI 和验收口径中明确，不能把 verified 计作 gallery collected。

### 后续集成要求（不重写现有执行器）

- 为一次书签搜索建立唯一的 searchTaskId / targetRunId 贯穿派发、结果样本、采集任务、历史和资源批次。
- 让多站派发结果交接给现有 ResourceCatalog 持久采集流程；只允许把同一次搜索、同一 documentId、同一规则 revision 的样本交接，不重新提交 POST，也不从不相关的旧标签页读取结果。
- 搜索目标必须沿用最终二次筛选后的 selected target IDs；不得回退到左侧树的更大选择集。
- 每站分别记录 `opened`、`verified`、`collected`、`failed` 的不同事实，但不要把它们压成一个成功字段；如已有统一状态枚举，先对齐现有接口，不另造重复账本。
- ResourceCatalog 写入必须复用现有 pending checkpoint、公共 Network Admission、Storage Lock、写后回读和失败恢复；写入成功后才能标记 collected。
- 图片图库与 Photo Evidence Ledger 的同步属于后续单独门禁；不得将 ResourceCatalog 条目冒充原图字节验证或 Gallery 资产证据。

## 6.1 第二轮：书签样本身份与禁止重复提交

继续逐行审查 PR #94 新增的搜索→资源工作台交接代码，发现需要再加一道 P0 身份门禁：不能只验证 sample 有 documentId/items，还必须证明 sample 本身属于当前 searchTaskId、targetRunId 和当前书签目标。

已在现有 `ResourceCatalog` 增加纯校验接口 `assertBookmarkSample(row, sample)`，没有创建第二个采集模块。它在正式采集前检查：
- row 的 targetRunId 必须由同一 searchTaskId + siteId 确定；
- sample.searchTaskId / sample.targetRunId 必须与 row 完全一致；
- sample 必须有有效 tabId、documentId；
- sample URL 必须与当前采集来源同源；
- sample 必须包含 2–200 条结果，不能把空结果或单条结果伪装为已验证样本。

`openSearches()` 的 verifiedResults 过滤也加强为双层身份核对：执行器回执和 sample 自身都必须匹配当前 searchTaskId / targetRunId；不满足的样本不会进入 activeBookmarkSearch。

新增负例覆盖：跨任务、伪造 targetRunId、空 documentId、无效 tabId、跨域 sample、少于两条结果、伪造 batch searchTaskId / targetRunId，以及任务恢复时的身份不一致。还检查书签结果交接路径不再次调用 `runFormalSearch()`，避免重复提交搜索表单。

Focused workflow 已增加第三个测试步骤 `tests/m153-bookmark-collection-identity.cjs`。此处仍须以真实 Actions 执行回执为准。

## 7. 尚未验证与禁止宣称通过

- PR #94 精确 head `7f1758d7545b1ad4d8db1606b6035339a31d30e8` 的 Run `46977575745` 与一次 rerun 均未创建可执行 steps（`steps=null`、`logs_url=null`）；已记录 `ENVIRONMENT_BLOCKED / NOT_RUN`，不是代码测试失败。\n- 最新已核对 head `b54900f3c710e420bcacb4545bc6b0c1c22e9281` 对应主集成 Run `46980003711` 与 Focused Run `46980003691`，两个 job 仍返回 `steps=null`、`logs_url=null`。新增的样本身份门禁和第三项测试尚未取得精确新 head 的可执行 CI 回执；测试状态仍为 NOT VERIFIED。
- 本地执行尚未完成；不得将文件已提交等同测试通过。
- Windows Chrome 实机、Service Worker 休眠/重启、原生存储、真实网站搜索、104 引擎逐站、22 项 BUG 宿主核销仍未关闭。
- 40 个候选仍是来源证据审计，不代表实站验收。
- 任何测试 ZIP 只可作为 TEST artifact，不是正式交付包。

## 8. 下一步

1. 对本分支最新精确提交执行完整 Actions，先看新增测试真实结果。
2. 若失败，最小化失败案例并修复；不绕过断言、不降级门禁。
3. 对 Flickr 做一次更窄单卡 DOM 关系核验；其余站点不重复探测。
4. 继续对照 M150 照片证据和学习器事件接口，只补主线缺少的调用方/回归，不复制生产模块。
5. 只有精确 CI 回执、源码复核和独立审查均完成，才提交后续集成建议；本轮不合并、不发布。
