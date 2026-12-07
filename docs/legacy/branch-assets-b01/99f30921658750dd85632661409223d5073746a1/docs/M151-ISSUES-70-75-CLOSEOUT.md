# M151 — Issues #70–#75 集中整改批次

状态：开发批次启动；基于 M148 集成第一轮 `e3f8aca87ba21f3a1f7e11b9d713f875d7d97860`；TEST-ONLY。本文是本轮基线与门禁记录，不代表六项已完成。

## 基线核验

- 上游集成 PR：[#82 M148 集成第一轮](https://github.com/hc1239154642-tech/-/pull/82)，Draft / TEST-ONLY。
- PR #82 已集成：书签目标选择派发模块、照片实际字节 SHA-256 与照片证据账本、跨模块身份基础、动作 sessionId/eventId、相关合同测试。
- PR #82 明确未关闭：书签派发尚未接入后台正式 `liveCollectSearches` / 图库 / 历史；跨视图证据一致性和 30+ 压力；动作录制 UI 与生命周期实机；完整八步纠错/编译/接收回执；历史身份迁移；批量恢复。
- 本次 Actions Run `46794841427`：步骤 1–66 成功；步骤 67「M148 trigger association evidence DOM regression」失败；步骤 68–77 因前置失败而跳过。故不得标记 PR #82 全量 CI PASS。
- 失败断言：`tests/m148-trigger-association-evidence-dom.py` 中 label-for 触发器与真实 file input 的 `associationEvidence.method === 'label-for'` 未满足。其余同文件后续断言未执行。需先增加失败回执细节并定位真实 DOM 根因，不能改弱断言规避问题。

## #70 — 书签定向搜索正式任务闭环

保留 M147 现有书签读取、树选择、任务级逐站选择、选择签名和过期计划保护；保留 M150 `resource/search-dispatch.js` 的只派发已选目标规则。下一步将 dispatch 结果接入后台正式任务流水线，统一 taskId、engineRunId、并发互斥、结果分组、图库写入和搜索历史。Google `site:` 仍须标记为搜索引擎定向结果，不得伪装成原生站内搜索。单站失败隔离；只打开标签页不算成功，须以结果路由/站点业务回执/图库归属回读为准。

验收：A/C 选中而 B 未选中时 B 派发数为 0；覆盖跨文件夹、零选项、重复目标、10 站上限、权限拒绝、过期计划、标签复用、单站失败、页面刷新恢复；真实网站逐站回执单独记录。

## #71 — 图集、照片详情、资源工作台与证据库统一读写

沿用 `gallery-quality.js` 的实际字节读取、图片格式/尺寸/字节数/SHA-256 与 `jingsouPhotoEvidenceV1` 账本，不再建立第二份证据表。重点核对 Gallery 卡片、照片详情、Resource Hub 和视觉证据库是否均读取同一权威记录；修复多图集引用同一 assetId 时的证据关联、验证历史追加、并发条件写入和失败补偿。验证结果与证据同步结果分别展示，二者均回读成功才显示全链路通过。

验收：30+ 图压力；同内容不同 URL、同 URL 不同字节、重复验证、多个图集引用、并发写入、后台休眠、存储失败、回读不一致和迁移回滚。

## #72 — 动作录制跨页面与恢复

复用 `ResourceAdaptive.createActionChain`、现有动作事件身份和统一学习台入口。补齐 SPA 路由变化、完整文档导航接续、跨标签/iframe 边界、权限撤销、标签关闭、Service Worker 重启、检查点恢复、导出/删除/回读状态。恢复仅恢复候选证据，不恢复操作权限；不得自动重放上传、提交或其他副作用。

验收：单文档/多文档、SPA/硬导航、同源/跨源、权限撤销、重复/乱序事件、旧 documentId、过期 token、检查点冲突与浏览器重启。

## #73 — 八步人工纠错、双样本与规则编译

以现有八步草稿、人工判定、页面观察和版本化规则回执为基础，统一每步的人工确认、机器观察、推断候选、证据缺失四种状态。原始观察只追加不覆盖；纠错生成新修订。双样本必须是不同文档、不同会话的独立样本；编译器必须拒绝 uncertain/unexpected/缺失证据、无业务回执、无原图字节证明或无恢复证据的自动动作。规则接收后核验 hash/revision/readback，撤销与回滚保留历史。

验收：八步正例、负例、人工误判、证据过期、节点替换、跨站拼接、同文档伪双样本、服务端无回执、分页重复、原图字节不一致及回滚。

## #74 — 跨模块身份迁移

保留实体分离：searchTaskId、engineRunId、galleryId、galleryItemId、assetId、evidenceId、sourceId、verificationId、sessionId、eventId。所有模块只复用 `resource/identity.js`，不得用 URL、文件名或卡片序号充当资产 ID。建立旧数据只读映射、双读对照、引用完整性检查、幂等迁移、迁移审计和失败回退；不得静默覆盖旧历史。

验收：跨任务/引擎/图集同资产、内容变更版本、来源变化、并发迁移、乱序消息、损坏旧数据和回退后再次迁移。

## #75 — 批量任务中断与历史追溯

复用现有 FIFO 调度、任务互斥和检查点，不另建 scheduler。为每个资产分别保存状态、来源版本、验证凭据引用、失败分类、重试次数和最后确认时间。恢复前核对 taskId、assetId、source/version、checkpoint revision；身份变化即隔离。有副作用的上传/提交必须停在人工确认，不盲目重试。任务完成不能替代资产验证和证据同步成功。

验收：30+ 资产混合成功/失败/超时/重复/同步失败；第 N 项中断、Worker 休眠、Service Worker 重启、Chrome 重启、网络断开、权限撤销、存储失败；不得重复已完成项或遗漏未完成项。

## 执行顺序与合并门禁

依赖顺序：#74 身份契约与迁移基础 → #71 证据账本一致性 → #70 正式搜索任务接入 → #72 统一动作录制 → #73 八步编译交接 → #75 批量恢复；#70/#71 可在身份接口冻结后并行，#72/#73 共享会话与证据 schema。

每个节点保留单元测试、DOM/Chromium 测试、故障注入、失败最小案例和回归结果。CI PASS、模拟存储 PASS、真实网站回执、Windows Chrome 原生存储验收分开记录。未完成六项及既有 104 引擎、22 项历史 BUG 等发布门禁前，不合并 dev/main、不生成正式安装包、不发布。


## Round 2 — 串行支线实施记录（2026-12-02）

### 已落源码的工作

- **#70 书签定向搜索**：大书签树压力合同覆盖 13,878 条记录、291 个文件夹、10 站上限、重复 ID、未配置站点、过期选择签名和查询变化。正式规则回执与“仅打开网页”分开计数；Google `site:` 不计作搜索成功。图库完成后回写同一 taskId 的历史状态。
- **#71 图集与证据**：图库卡片携带共享身份；原图实际字节核验后以 SHA-256 建立 assetId。相同字节跨不同图库保持相同 assetId，但 galleryId、galleryItemId、evidenceId、verificationId 独立。增加跨图库并发提交与双读测试。
- **#72 动作录制**：复用现有统一 session/event 身份和生命周期实现；保留 SPA/跨文档边界、权限撤销、检查点及只恢复证据不恢复权限的规则。重复 CI 步骤已合并为单次执行。
- **#73 八步学习**：保留人工纠错、双样本、编译预检与正式执行回执门禁；普通网页打开、DOM 结构匹配和正式结果回执分开统计。
- **#74 身份迁移**：新书签图库图片增加完整身份 envelope；照片证据记录向后兼容旧格式。图集与证据账本双读会检查父图库身份、跨模块引用和源指纹。新增身份迁移预览、独立追加索引、源数据二次核验、回读及失败回滚；并发外部写入冲突时不覆盖。旧记录缺少身份时计入 unmapped，不伪造字段。
- **#75 批量恢复**：批量状态映射到 started/completed/partial/failed/interrupted 历史回执；浏览器/Service Worker 恢复将不确定输入退回 pending、已确认结果保留、等待人工继续，不自动重放。新增 IndexedDB 跨 reload/多标签持久化测试及恢复历史测试。

### 最新回归状态与限制

- 上一次 Actions Run `46809866677` 对应旧提交 `1c76dcd3789e48a96c2bff7510b0626f14e0a9d7`，因身份测试中的重复 `locks` 变量声明而失败。
- 该语法问题已在后续提交修复；随后又增加多图库并发、迁移索引回读和 UI 门禁测试。
- 当前分支最新提交为 `2b28e196b61e36f7ca495764787e9165ee887eee`。GitHub Actions 尚未为此最新提交提供新的回归回执，因此本轮新增代码不能标记 CI PASS。
- Windows Chrome 原生扩展实机、真实书签逐站结果、浏览器完整退出后重启和跨模块历史真实数据迁移仍未验收。
- 本轮不生成安装包、不合并到 dev/main。下一轮先取得最新提交的完整 CI 结果，按失败最小化逐项修复，再进入真实站点与 Windows Chrome 验收。


## Round 3 — 人工上传交接与正式执行器统一（2026-12-02）

状态：源码接口已接通；本轮 GitHub Actions Run 46820511119 的对应合同与运行时步骤 20–23 全部 PASS；Windows Chrome 实机仍 NOT_RUN。

- 新增共享 schema：jingsou-upload-handoff-v1。人工候选与正式执行器都输出同一结构的 handoff contract / receipt。
- MANUAL_ONLY：只允许打开已登记官方页面；automatedUpload / automatedSubmit / automatedCollection 全部 false。回执不保存 targetUrl/evidenceUrl，审计历史只保存脱敏 handoffReceipt。
- FORMAL_EXECUTOR：只描述正式上传执行器已授权的本地图片交接；automatedUpload=true，但 submit/collection 仍分别为 false，不能把“文件已设置”冒充网站已接受或结果已采集。
- adapters/upload-confirmation.js 在每个状态快照中附加相同 schema 的 handoffContract；手动交接也由相同契约生成状态回执。
- 新增 shared contract、manual runtime receipt、formal state receipt 测试；CI 已覆盖 MANUAL_ONLY 不得升级为自动上传、正式执行器不得伪造提交/采集回执、站点接受必须有明确证据。
- 下一步继续检查正式执行器的真实上传链路和结果回执；本次通过只证明合同/运行时模拟测试，不证明 104 个站点已获自动化授权或真实网站上传通过。


## M149 只读入口探测结果（2026-12-02）

GitHub Actions Run 46822859251 完成 47 条区域/专业入口只读探测，47/47 HTTP 200、状态 ENTRY_REACHABLE。Google Lens 8 条与 Pinterest Lens 6 条静态 HTML 均未发现 file input；Bing 9/9 各发现 1 个；Yandex 20 条中 18 条各发现 1 个，Georgia 两条为 0；专业站点 4 条中 Lianty/3D66 各 2 个，ZNZMO/JJKJNET 为 0。

这只是 HTTP 可达与静态响应观察，不等于浏览器动态 DOM、上传、提交或结果采集通过。104 个引擎真实宿主验收仍 OPEN。详见 docs/M149-READONLY-ENTRY-PROBE-2026-12-02.md。


## Formal GET / 图库证据回归整改（2026-12-02）

- DOM 测试夹具补齐 hub.html 实际依赖：search-scope、identity、identity-migration、history-bridge、search-dispatch 等；测试通过可见书签 checkbox 选择 → 生成新计划 → 正式派发，不再直接篡改闭包选择状态。
- 正式采集状态曾出现真实 ReferenceError：bookmarkReceipt 在 if 块内声明、块外使用。已将回执变量提升到采集状态函数作用域；回执缺失时不得报告全部闭环。
- 高清来源声明采用双读：每个详情页先独立读取两次，再在写入前重新核验。两条样本详情成功部署需要 8 次 descriptor 读取；两关键词试验各核验两个详情页，同样需要 8 次。测试按实际证据链修正计数，不减少双读或写前复核。
- 正式 GET DOM 首次回归暴露旧断言仍按 4 次 descriptor / receipt 读取计数；实际回执为 `disclosures=2, imageReads=8, receiptReads=8`。已按双读+写前复核的真实执行次数修正断言为 8/8，并保留失败回执与原断言历史；不是放宽核验。
- 第二次正式 GET DOM 回归测得完整采集包含两个详情页时 `disclosures=3, imageReads=8, items=3`；已修正为 8。第三次回归测得失败检查点恢复后同样 `imageReads=8, items=3`，旧断言仍误写为 4；已同步修正恢复断言为 8。新搜索、完整采集、失败恢复三条路径均保留双读和写入前再次核验，不因重试减少证据强度。
- 本轮当前最新提交 862f19786e1d12f28a535c9ff0e26d6e5bafdb61 已重新触发完整 CI；最终结果待该运行完成。此前失败均保留为首次失败证据。



## Round 4 — 统一上传依赖、构建身份与完整 CI 收束（2026-12-02）

### 本轮源码整改

- **正式上传依赖注入**：修复目标网页 ISOLATED world 缺少共享 handoff contract 的问题。background.js 的目标页 files 顺序固定为 `visual-v4/upload-handoff-contract.js → adapters/upload-rules.js → adapters/visual-entry.js → adapters/upload-confirmation.js → adapters/upload-runtime.js`。Service Worker importScripts 不再被误认为会自动共享到目标页面。
- **学习器 DOM 夹具**：离线 Chromium 夹具改用本地拦截的 HTTPS origin，保留 secure context，避免 about:blank 无法提供 Web Crypto 时误判生产代码。
- **真实用户操作回归**：正式 GET DOM 测试使用可见书签 checkbox 选择站点，再重新生成签名计划后派发；不再直接篡改闭包 Set/Map。
- **构建身份**：工作流显示名称、TEST ZIP 名称和 Artifact 名称统一为 M151；增加 build → identity verify → upload → SHA-256 sidecar 路径一致性静态测试。曾出现构建输出已改名、身份校验仍引用旧 M144 文件的失败，已修复并建立门禁。

### 最新完整回归

- GitHub Actions Run：`46843696937`。
- PR 分支提交：`e5971c13f9b7e8c57f5c7f3571c4830a2c9f5476`。
- Actions 实际构建的 PR merge commit：`c5c3fb694cc79098ea368e4d34b9000e82190696`。
- 结果：**110/110 PASS**，包括 104 引擎注册表、M151 #70–#75、八步学习、上传与回执、书签逐站选择 DOM、GET/POST/分页、图库证据、统一管理器、TEST ZIP 身份校验与 Artifact 上传。
- TEST 包内 BUILD-IDENTITY.json 的 source_commit 与 Actions 实际 checkout merge commit 一致；ZIP CRC 和逐文件回读通过。
- TEST ZIP：`jingsou-m151-test.zip`；Manifest 版本 `4.0.0.25`；SHA-256：`eec55ce6504fa6f636d6233c23c6a34d1e2c3ae5087db505c90c7475a5680e0a`。
- Artifact 外层 ZIP SHA-256：`e8454b7cdd10632bdb24b734ee760346b52a33a5a3c608da3f591530dfd3a696`。
- Build identity 明确标记 TEST-ONLY、host_acceptance=NOT_RUN、independent_review=NOT_RUN；不得视为正式发布包。

### 104 引擎证据边界

- 静态运行时覆盖审计包含 104 条记录，但 `liveVerified=0`，`siteAdaptationVerified=false`，`windowsChromeAcceptance=false`。这是目录/规则完整性审计，不是 104 站逐站适配通过。
- 47 条区域/专业入口静态探测：47/47 HTTP 200、ENTRY_REACHABLE。
- 20 条优先站点延迟 DOM/iframe 探测：20/20 ENTRY_REACHABLE，但仍不等于上传成功。
- 关键观察：Google Lens 8 个区域动态页面均观察到隐藏 file input；Pinterest Lens 6 个区域动态探测均未观察到 file input；Yandex Georgia 未观察到 file input；Lianty 观察到 2 个可见 file input；3D66 观察到 2 个隐藏 file input；ZNZMO 有 1 个隐藏 file input；JJKJNET 路由到登录页且未观察到 file input。
- 上述数据只证明入口可达和当时 DOM 状态；未执行图片上传、提交、结果采集、分页和原图字节核验。不得将 ENTRY_REACHABLE 升级为 LIVE_VERIFIED。

### 尚未关闭的最终门禁

1. Windows Chrome 实机安装、原生 storage/IndexedDB、浏览器完全退出重启、跨窗口恢复与真实用户操作回执。
2. 104 个正式引擎逐站完成上传/关键词提交/成功判定/采集/分页/原图证据的真实网站验收；现有 20 个动态入口探测不替代该工作。
3. 22 项历史 BUG 的逐项实机核销与独立审查。
4. 六条 M151 支线的 Windows Chrome 端到端实机交叉验收。
5. 正式发布前的独立审查、许可证与第三方资产审查。

当前 PR #83 仍为 Draft / TEST-ONLY，不合并 dev/main，不发布正式版本。CI 全绿只关闭自动化回归门禁；Windows Chrome 实机和真实网站业务回执仍由下一轮继续关闭。


## Round 5 — 宿主回执证据防伪与 BUG22 完整本地回放（2026-12-02）

### 宿主验收账本校验器

- 在 `tools/host_acceptance_ledger.py` 发现并修复三类证据完整性缺陷：同一解析文件路径可用不同 kind 重复登记；同一字节内容可复制到不同路径伪装独立证据；没有时区的本地时间可冒充明确观测时刻。
- 修复后以 resolved path 与 SHA-256 双重去重；`observedAt` 必须是带 UTC/offset 的 ISO 时间。
- 新增四项对抗断言：UTC 与 +08:00 合法、naive 时间拒绝、重复路径拒绝、相同字节副本拒绝。
- GitHub Actions Run `46848300491`，提交 `bc623979c45288147e9338e5095356764b33e4fb`：**110/110 PASS**。宿主账本校验步骤 10 PASS；模拟的 126 份完整回执通过，缺失回执仍 BLOCKED，篡改 SHA 仍 FAIL。
- 这仅证明校验器和模拟回执合同正确；没有生成或接受任何真实 Windows Chrome 宿主回执。

### BUG22 历史套件

- 恢复的五份原始历史 JSON SHA-256 全部匹配原始记录；不提交原始数据。
- 使用 4.0.0.25 TEST 包中的 202 个运行时文件执行完整历史套件：**1539 PASS / 0 FAIL / 0 BLOCKED（PASS_LOCAL）**。
- 首次失败的 3 项是 Yandex Georgia `yandex-ge-images` 手动入口被旧测试错误当成关键词模板；已在 `tests/legacy-alpha3/legacy.cjs` 中按 `mode=assist` 单独验证，不更改生产引擎行为。
- 测试修正提交：`b1de47b52f21ea7e2031247db31f7e79c2422f6e`。首次 1536/3 失败保留，复测 1539/0 通过，不覆盖历史。
- 本轮完整本地回放不替代 GitHub CI、Windows Chrome 或真实网站验收。

### 仍未关闭

- BUG-007 旋转与 BUG-014 F4：完整本地套件现已通过，但 Windows Chrome 原生交互仍未验收，保持 PARTIAL。
- 104 个正式引擎：逐站真实上传、关键词提交、站点接受、采集、分页、原图字节证据仍 NOT_RUN。
- 22 项 BUG：真实宿主门禁仍 22/22 OPEN。
- Windows Chrome 原生 storage/IndexedDB、完全退出重启、跨窗口恢复：NOT_RUN。
- 独立审查与第三方资产/许可证审查仍 OPEN；当前包仅为私有 TEST，不得公开发布。
