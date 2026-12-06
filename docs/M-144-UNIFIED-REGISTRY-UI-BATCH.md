# M 批次｜144 项统一注册与四面板界面收束

## 本批次范围
以 `4c4eea04387953b037c2add4a928e849e973936a` 为只读基线，在独立分支集中推进，不覆盖原分支，不生成中间安装包。

## 统一数量口径
- 104 个正式引擎继续留在 `ENGINE_CATALOG`，正式执行器仍只接受这些正式定义。
- 50 个视觉研究目录记录按产品口径筛选为 40 个普通候选。
- 4 个授权 API、5 个 AI 语义服务、1 个移动端研究项，共 10 项，继续独立研究，不混入普通搜索引擎。
- 统一管理目录为 144 条记录：104 正式 + 40 待核验。
- 候选默认禁用、不可执行、未完成宿主和采集验证；进入管理器不等于启用或验收。

## 本批次源码调整
1. 新增 `engine-registry.js`：建立共享、只读的 144 项管理注册表，执行 ID 唯一性、数量、排除清单和分类映射校验。
2. `engines.js`：统一删除/恢复校验允许使用共享管理注册表，但不改变正式执行目录。
3. `options.js` / `options.html`：统一管理器展示 144 条记录，区分正式、待核验、已删除状态；候选行提供官网与来源证据直达入口，但不能通过该管理器被启用；删除的候选同步从 popup 接入候选中隐藏，恢复后重新出现。
4. MV3 worker、popup、资源工作台和视觉实验室加载同一注册表来源。
5. 资源工作台与视觉搜索实验室名称分离，均显示相同注册表摘要及管理入口。
6. popup 四个产品面板改为四列同层级导航，增加统一目录摘要与管理入口直达；资源工作台标题统一；Kagi 上传页明确归为图片提交子实验，避免与全球视觉搜索实验室重名。
7. 新增注册表契约测试、四面板静态集成测试，并升级管理器 DOM 回归测试至 144 项。

## 安全边界
- `ENGINE_CATALOG` 仍为 104 个正式可执行引擎。
- 40 个候选仅进入 `JingSouEngineRegistry.managementCatalog`，其 `registryStatus=pending-review`、`executable=false`、`enabled=false`。
- API / AI / 移动端 10 项留在研究目录，不混计 144。
- 任何候选若要进入正式执行器，必须另行通过真实网站、上传、结果解析、分页、许可及独立审查，不允许仅靠目录状态自动激活。

## 回归范围
- `tests/engine-registry.cjs`：数量、唯一 ID、分类映射、10 项排除、候选禁用、正式调度隔离、删除恢复。
- `tests/v4-builtin-management-dom.py`：实际 options 管理器 DOM、144 项显示、候选状态、官网/证据入口、候选删除同步、删除恢复、批量操作、取消及存储失败保护。
- `tests/v4-workspace-integration.cjs`：四面板同级导航、四列布局、工作台身份、注册表加载顺序。
- `tests/v4-n-ui.cjs` 继续验证 50 项独立研究目录，不把 50 项研究记录误计为 50 个正式搜索引擎。

## 本批次尚不能宣称的事项
- 未执行 Windows 原生 Chrome MV3 实机验收。
- 未完成 104 个真实网站逐站验证。
- 未核销 22 项历史 BUG。
- 未完成授权 API 真实请求及许可审查。
- 未完成完整三轮独立审查。
- 本分支不生成正式安装包；待源码与测试运行证据齐全后再进入下一轮集成验收。


## 第二轮源码审查记录（2026-11-30）

审查基线：`756e8d7b1b49279c85f881f53e1cf34fd6b2b1b5`

### 已完成的独立检查

- 统一目录运行时契约：104 正式、40 待核验、10 研究专用项；管理总数 144；唯一 ID；分类合计 53 / 65 / 26：通过。
- 候选安全边界：40 个候选均为 pending-review、disabled、non-executable；正式执行器仍只接受正式目录：通过。
- 删除与恢复：候选删除标记、隐藏状态、恢复后重新可见：通过。
- 管理器逻辑隔离模拟：渲染 144 行；正式 104 / 待核验 40 筛选；候选删除与恢复写入模拟存储：通过。
- JavaScript 语法解析：options.js、popup.js、background.js、engine-registry.js、workspace-registry-status.js 及两份新增 CJS 测试：7 项通过。
- 跨界面静态检查：四面板、四列布局、popup / options / MV3 worker / 资源工作台 / 视觉实验室脚本依赖顺序、Kagi 子实验命名、管理器深链、tabs 权限及候选删除联动：11 项通过。
- 合计：18 项语法与静态集成检查通过；另有统一注册表运行时契约与管理器隔离模拟通过。

### CI 环境阻断

GitHub Actions 第 1—9 次运行均在约 2—4 秒内失败。第 9 次运行对应检查点 `756e8d7b1b49279c85f881f53e1cf34fd6b2b1b5`，Job 的 `runner_id=0`、`steps=[]`，没有进入任何测试步骤。当前不能据此判断测试失败，也不能标记 CI 通过。需要在 GitHub Actions 可分配 runner 的环境中重新运行。

### 尚未关闭的验收

- Playwright DOM 脚本尚未在真实浏览器执行；本轮管理器仅完成隔离模拟。
- Windows Chrome MV3 加载、popup 四面板真实尺寸、Options 深链滚动、跨页面删除/恢复联动尚未实机验证。
- 104 个正式引擎真实站点适配、40 个候选逐站核验、22 项历史 BUG、授权 API 许可与真实调用、完整三轮独立审查仍未关闭。
- 不生成正式安装包，不把静态检查或隔离模拟冒充实机验收。


## 第三轮集中推进记录（2026-11-30）

审查基线：`9dd9c45356aef8cb5fc488ab18e042ca93ae6182`

### 本轮源码与测试增强

1. 统一管理器每行增加明确分类、地区、登记状态的 DOM 元数据；用户无需仅凭图标判断条目属于以图搜图、关键词/商品搜索或图库/设计素材。
2. 正式引擎行显示分类与地区；待核验候选额外显示证据类型和核验说明。
3. DOM 回归增加正式/候选行的分类与生命周期断言。
4. 四面板回归扩展：检查四个面板 ID 一一对应、资源工作台和视觉实验室各自三个子视图、iframe 懒加载、Kagi 图片提交子实验身份、切换白名单、完整工作台深链保留子视图。
5. 工作流增加 `workflow_dispatch`，允许维护者从 GitHub Actions 页面手动重跑，不依赖继续制造源码提交触发。
6. 注册表回归新增冻结、分类合计、未知候选类型、数量异常等 fail-closed 测试。

### 本轮可复核执行结果

- 统一注册表运行时契约与失败注入：14 项通过。
- 管理器隔离逻辑模拟：144 行渲染、104 正式/40 候选筛选、行分类与状态、候选删除/恢复、取消操作和存储写入失败保护：通过。
- 四面板新增交互结构断言：8 项通过。
- 关键 JavaScript 文件与测试文件语法解析：8 项通过。
- 候选目录 40 项的官网及来源地址格式检查：40/40 均为 HTTPS 地址；这只验证地址格式，不代表网站当前可用或许可已取得。

以上均为当前工具环境下的源码解析、运行时契约及隔离模拟，不等同于 GitHub Runner、Playwright 真浏览器或 Windows Chrome 实机验收。

### CI 状态更新

- 第 14 次自动运行对应提交 `c53f8865d43862365d92e98d4f8f2c5b6d13465b`，仍为失败。
- Job 的 `runner_id=0`、`steps=[]`，约 2 秒结束；重跑第 10 次运行后仍出现相同情况。
- 现有证据表明工作流没有进入 runner 执行阶段。根因尚未从 GitHub 账户/仓库 Actions 配额、执行权限或 GitHub 服务侧日志中确认，不能归咎于测试脚本，也不能标记 CI 通过。
- 已加入手动触发入口；需在 GitHub Actions 页面确认仓库 Actions 可用并执行手动运行。

### 发布与实机边界

本轮不生成安装包、不合并到主线。Windows Chrome MV3、popup/iframe 真实显示与导航、104 个正式站点逐站适配、40 个候选实站验证、22 项历史 BUG、授权 API 真实调用与许可、三轮独立审查仍为未关闭门禁。


CI 追加复核：本轮后续提交触发第 15—18 次运行，四次均在约 2 秒内结束，Job 均为 `runner_id=0` 且 `steps=[]`。最新第 18 次运行 ID：`46379532824`。因此问题持续存在于 runner 分配/启动之前；本轮已验证的源码和隔离模拟不能替代 CI 与实机验收。


## 第四轮集中推进补充（2026-11-30）

审查基线：`a56e3a91078ba791b9b1e6220febaaae776c5ebc`

### 管理器可读性与四面板交互门禁

- 144 项管理器现逐行显示类别、地区和生命周期元数据；候选附加证据来源及核验说明。正式项与候选项可通过 `data-category`、`data-registry-status` 直接进行 DOM 断言。
- DOM 测试已增加正式/候选行类别与状态检查。
- 四面板测试已增加面板 ID、三个资源子视图、三个实验室子视图、iframe 懒加载、tab 切换白名单和完整工作台深链检查。
- CI 的 PR 触发目标已从不存在的 `dev` 修正为本分支实际集成基线 `dev/m-download-verification-fence`；同时保留手动触发。
- 新增最小 Runner Smoke Test，仅执行 echo、Node 版本和 Python 版本，用来区分 runner 分配故障与项目测试故障。

### Runner 隔离结果

- M-144 回归最新第 23 次运行：`46379938024`，`runner_id=0`、`steps=[]`。
- 最小 Runner Smoke Test 第 1 次运行：`46379758709`，同样 `runner_id=0`、`steps=[]`。
- 最小工作流也未执行第一条 echo，说明故障不依赖本项目的 Playwright、Node 测试、Python 测试或第三方 Action 步骤。
- 目前只能确认 GitHub Actions Job 未获得 Runner，不能从现有只读 API 回执判断具体账户配额、仓库策略或 GitHub 服务端原因。需在 GitHub 仓库 Settings → Actions 及账户 Billing/Actions 页面检查可用性与配额，之后从 Actions 页面手动重跑。

本轮仍不生成安装包、不合并分支。CI Runner 未恢复前，所有自动化执行状态继续标记为环境阻断；源码静态与隔离模拟结果单独保留。


### 本轮测试脚本回放补充

- `tests/engine-registry.cjs` 的 20 个断言在当前 V8 隔离环境中逐项回放：20/20 通过。Node `fs/vm/assert` 接口由内存测试夹具模拟，因此该结果不是 GitHub Runner 上的原生 Node 运行记录。
- `tests/v4-workspace-integration.cjs` 的实际测试脚本在内存夹具中执行：27/27 通过。
- 这两项补充验证了测试文件自身的断言逻辑与当前源码相符；不能替代 CI 原生运行，也不能替代真实 Chromium DOM / Windows Chrome MV3 验收。


## 第一批真实网站官方资料核验（2026-11-30）

本轮对 40 个待核验候选中的首批 10 项进行了官网/官方帮助资料核对，并把证据和限制写回候选源数据。它们仍然全部保持 `pending-review`、禁用、不可执行；官方文档存在不代表镜搜适配已完成。

| 候选 | 官方资料确认 | 仍待验证 |
|---|---|---|
| Copyseeker | 上传/URL 反搜；支持 JPEG、PNG、WebP、GIF | Terms 与 Privacy 对图片删除时间的表述不同；额度、结果采集和自动化授权 |
| Kagi | `/reverse/upload`，图片通过 `file` POST 参数提交 | 账户/配额、浏览器提交、结果页和正式适配 |
| Unsplash | 图片上传或 URL 视觉搜索；官方称不分享或出售上传照片 | 真实站点入口、结果采集和逐图许可 |
| Adobe Stock | 自有图片上传；可按内容、颜色、构图筛选 | 实站流程、采集边界与许可核验 |
| Shutterstock | 官方反搜上传；5MB、单边 4000px；官方说明上传内容只用于分析和相似推荐 | 实站流程、限制复核和采集许可；禁止自动购买 |
| PIXTA | 官方 Search by Image；JPG/PNG 小于 8MB、分辨率小于 7000×7000 | 订阅权限、实站入口、采集与许可 |
| Alamy | 官方上传反搜，提供精确或相似的可授权素材结果 | 实站上传、结果结构和逐图授权 |
| Freepik / Magnific | 当前 Freepik 域名下的帮助资料显示 Magnific 品牌支持上传找相似图 | 产品品牌/入口归属、套餐限制和实站适配 |
| 360识图 | 官网支持上传、拖拽、Chrome 截图，2MB 上限 | 登录状态、结果结构、持续可用性 |
| iStock | 官方 Search by Image 上传并查找视觉相似素材 | 上传限制、隐私、结果结构和自动适配 |

### 本轮证据回归

- 更新候选官方来源与限制说明；360 与 iStock 的专用规则也同步使用新证据。
- `tests/engine-registry.cjs` 扩展至 26 项断言，当前 V8 内存夹具回放 26/26 通过。
- 仍不把官方资料核对记为站点实测、上传成功、结果解析通过或授权 API 许可通过。


## 第二批真实网站官方资料核验（2026-11-30）

新增核对并写回 5 个候选记录：

- Stocksy：官方 FAQ 确认自有网页图片可拖入 Visual Search 查找相似素材。
- Pond5：官方帮助确认可上传本地图片/视频或拖放网页素材，按构图或颜色寻找相似视频。
- Icons8：官方文档确认 Search by Image 可查找相似图标、插画和照片；下载格式、免费额度及署名/商标条件仍需核验。
- Depositphotos：官方 MCP 资料支持公开图片 URL/参考素材相似检索，但这是 MCP/对话式路径，不得误记为网页端通用图片上传。
- Wildberries：RWB 官方新闻渠道确认手机应用以图搜商品及涂画+文字新流程；仅移动端证据，桌面入口未确认。

本次累计完成 15/40 个候选的官方资料核验（13 个网页视觉/反搜路径、1 个 MCP 路径、1 个移动端路径）。其余 25 个候选仍需逐一检查，不能因其在注册表中就视为真实搜索引擎。

### 测试回归更新

`tests/engine-registry.cjs` 增至 31 项断言，当前 V8 内存夹具回放 31/31 通过。144 总数、104 正式、40 待核验、10 研究专用项保持不变；所有 40 个候选仍禁用、不可执行、未通过宿主及采集实测。


## 当前分支收束记录（2026-11-30）

当前源码检查点：`f54909db561307bcdc63e0fc62eeb311d556393b`（后续仅文档记录与 PR 跟踪提交不改变上述功能代码）。

- 最新 M-144 自动运行第 47 次：`46382644908`；Job 仍为 `runner_id=0`、`steps=[]`。
- 第 46 次同样为 runner 未分配；最小 Runner Smoke 已独立复现该环境阻断。
- 当前分支 PR #48 保持 Draft / TEST-ONLY，目标分支 `dev/m-download-verification-fence`；禁止合并和发布。
- 最新源码回放：注册表测试 31/31、四面板集成测试 27/27；管理器隔离模拟通过。
- 真实网站资料核验 15/40；所有候选仍为待核验、禁用、不可执行。

本轮结论：统一管理与四面板产品缺口已有可追溯源码和较完整的隔离测试，但由于 GitHub Runner、Chromium DOM 和 Windows Chrome MV3 实机均未形成真实执行回执，不能宣称最终验收通过，也不能生成正式安装包。


## 第三批真实网站官方资料核验（2026-11-30）

本批次新增核验 9 项，并将官网来源、准确能力边界和人工交接规则写回候选源目录。官方资料核验累计由 15/40 提升至 24/40；40 个候选的注册表状态不变，仍全部为 pending-review、禁用、不可执行。

| 候选 | 官方证据与产品边界 | 执行限制 |
|---|---|---|
| Getty Images | 官方 Search by Image 指南确认上传照片查找视觉相似素材 | 仅人工交接；不得自动加购/购买 |
| 123RF | 官方 Reverse Image Search 支持相机入口、上传和拖放 | 只搜索 123RF 素材库，不冒充全网反搜 |
| 视觉中国 VCG | 官方用图助手支持 JPG/PNG 上传，小于 50MB，查找相同/相似版权图 | 网页悬停功能依赖官方扩展；暂只人工交接 |
| IKEA | 官方隐私说明记录 IKEA Place 家具视觉搜索，处理后 4 小时内删除上传照片 | 历史移动应用能力；当前地区/版本未确认；IKEA Kreativ 房间上传不是通用反搜 |
| Graphic Image Park | 日本特许厅/INPIT 官方图像意匠检索支持形状、颜色和局部图像搜索 | 官方已公告 2026-12-28 17:00 停止服务；只保留短期人工入口，不开发长期适配 |
| Australian Design Search | IP Australia 官方上传设计图并按视觉相似度检索 | 结果不能单独作为新颖性/显著性法律判断 |
| IPONZ Trade Mark Check | 官方上传 Logo/图像，AI 提取特征后检索商标，可按类别筛选 | 只作人工检索，不替代法律意见 |
| WIPO Global Brand Database | 官方支持 JPG/PNG/WebP Logo 检索，并说明分析后不保留图片 | Terms 禁止机器人自动查询、网页抓取及批量下载；明确禁止镜搜代为自动提交或采集 |
| TMview | 官方图像检索支持 JPG/PNG/GIF/TIFF，大于 100×100，最大 2MB，可裁剪局部 | 只保留人工上传/人工浏览 |

### 人工交接与上传约束整改

- 将 Getty、123RF、VCG、Graphic Image Park、Australian Design Search、IPONZ、WIPO、TMview 加入 V4Expansion.handoff 人工交接白名单。
- 每条交接均返回 MANUAL_ONLY，不触发上传、不提交请求、不抓取结果。
- 修正旧交接函数将所有未知站点错误默认成 8MB 的问题：未有官方限制证据时 maxBytes=null，不再猜测。
- 明确记录可核验的限制：Shutterstock 5MB/4000px；PIXTA 小于 8MB/7000×7000；360 识图 2MB；VCG 小于 50MB、JPG/PNG；TMview 2MB、JPG/PNG/GIF/TIFF 且边长大于 100px。
- WIPO 自动查询/抓取禁令写入人工交接说明；Graphic Image Park 的停服日期写入人工交接说明，避免投入长期适配。
- IKEA 保持 research 模式，不加入桌面人工上传适配白名单，以免把移动端历史视觉搜索和房间设计上传混为一谈。

### 本批回归

- tests/engine-registry.cjs 新增 10 项官方证据、人工交接和上传限制断言，扩展至 41 项；当前 V8 内存夹具回放 41/41 通过。
- 核对 104 个正式执行引擎、40 个候选、10 个研究专用项和 144 管理总数未变化；40 个候选全部保持禁用/不可执行。
- 以上是官方资料核验与本地源码/内存测试，不代表已完成站点实机上传、结果采集或授权审核。


## 第四批产品界面统一整改（2026-11-30）

本轮在逐项核对候选目录时发现一个实际产品缺口：Options 统一管理器已经显示 144 项，资源工作台使用完整 50 项候选目录，但独立「全球视觉搜索实验室」仍只读取 `V4Expansion.catalog` 的 30 项子集，且没有加载完整候选注册脚本。导致部分已登记候选在实验室目录和人工交接下拉框中不可见。

### 已完成整改

1. 实验室页面新增加载 `visual-v4/candidates.js`，顺序为目录 → 扩展规则 → 统一候选目录 → 实验室控制器。
2. `lab.js` 改为使用 `V4CandidatesN.catalog(V4VisualCandidates,V4Expansion)`，与资源工作台/注册表共用完整 50 项候选目录。
3. 人工交接改为向 `V4Expansion.handoff` 传入完整候选目录，避免 RIMG 等来自补充目录的候选无法找到交接规则。
4. 语义检索提示词资格改为从完整候选注册表校验，补齐 Claude；非语义候选仍拒绝生成语义检索提示。
5. iStock 官方 Search by Image 证据同步回基础目录，避免实验室与管理注册表一个标为 research、另一个标为 manual 的身份不一致。
6. 人工交接现覆盖 20 个 manual 候选和 4 个 semantic 候选；所有 manual 项均返回 MANUAL_ONLY，不自动上传、不自动提交、不自动采集。
7. 新增实验室模拟 DOM 回归：检查完整 50 项显示、20 个手动入口、4 个语义入口；逐一切换所有手动候选验证说明和官网链接，并逐一生成四个语义入口的提示词。

### 当前验证结果

- `tests/engine-registry.cjs`：46/46 项在 V8 内存夹具回放通过。
- 实验室控制器模拟 DOM：50/50 条目显示；20/20 手动交接均能生成说明及官网链接；4/4 语义候选均可生成提示词；无失败项。
- `catalog.js` 与 `catalog.json` 已同步，保留独立数据镜像回归。
- 候选注册表仍为 40 个 pending-review + 10 个 research-only；104 个正式执行引擎不变；总管理目录仍为 144。
- 所有 40 个待核验候选仍保持禁用、不可执行；官方资料核验累计 24/40。

以上模拟只验证当前代码逻辑和 UI 绑定，不等同于 Playwright 原生浏览器或 Windows Chrome MV3 实机验收。GitHub Runner 仍处于分配前阻断状态；本轮没有将其标记为 CI 通过。


CI 追加状态（当前检查点 `1158316890ce8c2c6b576c353f4086b2ea2f49ca`）：第 80、81 次自动运行仍在 runner 分配前失败，两个 Job 均为 `runner_id=0`、`steps=[]`。最新第 81 次运行 ID：`46386831941`。本轮新增的实验室完整目录和模拟 DOM 测试尚未在 GitHub Actions 原生 Node/Chromium 环境执行。


CI 最终复核（当前功能检查点 `3c9880dfa81b4ad9e31d193112295e381392c38e`）：第 82—85 次运行仍未分配 Runner；最新第 85 次运行 ID `46387301143`，Job 为 `runner_id=0`、`steps=[]`。本地 46 项注册表测试与 50 项实验室模拟已通过，但 Actions 原生测试状态仍是环境阻断。


## 本轮继续推进记录（2026-11-30）

### 官方资料边界复核

1. IKEA 条目已纠正：当前 IKEA Kreativ 官方支持 App/网页上传房间照片（JPEG/PNG/WebP/HEIC，最大 30MB），但用途是房间设计和家具替换，不是通用反向图片搜索。旧 IKEA Place 的家具视觉搜索及 4 小时删除政策不再冒充当前 Kreativ 能力。
2. Etsy 不在当前 40 项候选目录中；官方历史公告/工程资料仅确认 iOS App 图片搜索，不应因此增加桌面引擎或声称当前全平台可用。
3. WIPO Brand Database 保持人工使用，官方禁止机器人自动查询、抓取和批量下载；镜搜不得代为提交或采集。
4. TMview 的格式、最小尺寸和 2MB 限制保留为结构化上传约束；Australian Design Search 的结果必须附带法律判断边界。

### 测试与门禁

- `tests/engine-registry.cjs` 在 V8 隔离环境夹具中回放：49/49 通过。
- 本次新增/更新测试覆盖 IKEA 当前能力范围、WIPO 禁止自动化边界、TMview 上传约束。
- GitHub Actions 第 90—93 次运行仍失败；需继续核实 Job 是否分配 Runner。此结果不计为测试代码失败或 CI 通过。
- 官方资料核验累计数量仍按既有记录 24/40 计算，本轮是纠正和强化证据边界，不虚增核验数量。


## 下一阶段集中推进记录｜平台身份、官方证据与上传边界（2026-11-30）

### 本批整改

1. **AiPrice 品牌统一**：AliPrice 已于 2026-02-05 正式升级品牌为 AiPrice。候选条目改名为“ AiPrice（原 AliPrice）”，官网及图片搜索文档迁移至 aiprice.com；保留原稳定 ID，避免历史记录断链。官方资料确认支持本地上传、粘贴、拖拽、网页图片入口、右键和截图搜索。
2. **Amazon Lens**：改用 Amazon 官方说明。确认相册上传和视觉相似商品检索入口属于 Amazon Shopping App（iOS/Android）；不再把手机 App 能力推断为桌面网页上传接口。
3. **eBay Image Search**：改用 eBay 官方 App 产品页，确认手机 App 有 Search with pics 上传找匹配商品；当前标记为 mobile-doc，不启用桌面网页自动适配。
4. **Pic Detective**：改用官方 Terms。其服务条款为个人非商业使用；将其集成到第三方应用/付费服务须事先取得书面授权。隐私政策还说明临时上传链接可能被持有者访问。镜搜不自动提交、不集成其搜索服务。
5. **Dreamstime**：改用官方 PhotoEye 资料，但严格区分图片分析（自动分类、对象检测、关键词建议、版权检测）与反向图片搜索。保留 research 状态，不纳入图片搜索执行器入口。
6. **1688、淘宝、AliExpress**：将 AiPrice 明确标为第三方聚合证据，不把 AiPrice 的能力冒充为各商城自有网页/API 的官方能力。
7. **360 识图**：复核并修正其目录来源归属，恢复正确的 st.so.com 来源及 2MB、手动交接边界。
8. **数据镜像**：将上述基础目录修订同步至 `catalog.json`，保留 JS/JSON 等价回归。

### 回归证据

- `tests/engine-registry.cjs`：57/57 断言通过，包含 AiPrice 品牌身份、Amazon/eBay 移动端范围、Pic Detective 商业授权限制、Dreamstime 功能边界、第三方聚合边界、360 来源归属及 JS/JSON 数据一致性。
- `tests/v4-workspace-integration.cjs`：29/29 静态产品界面契约通过。
- 104 个正式引擎、40 个待核验候选、10 个独立研究项及 144 项管理总数不变；40 个候选仍全部禁用、不可执行、未通过宿主/采集实测。
- 官方资料证据记录从 24/40 增至 28/40：新增 AiPrice、Amazon Lens、eBay Image Search、Pic Detective 四项。Dreamstime PhotoEye 虽有官方资料，但它不是反向图片搜索，不计入反搜证据进度；1688/淘宝/AliExpress 仍是第三方聚合证据，不重复计数。

### CI 与发布边界

- 当前检查点：`dc06eebc13281bc5940e527673a65477552c762c`。
- GitHub Actions 第 104—107 次运行仍失败；最新第 107 次运行 ID：`46391839504`，Job 的 `runner_id=0`、`steps=[]`，仍未进入任何测试步骤。
- 因此 57/57、29/29 是 V8 内存夹具回放与静态产品契约结果，不是 GitHub Runner 原生测试或 Chromium/Windows Chrome 实机验收。
- PR #48 继续保持 Draft / TEST-ONLY，禁止合并、打包和发布。实机、104 站点逐站、40 候选宿主与采集、22 项历史 BUG、授权 API 和三轮独立审查门禁仍未关闭。


## 下一阶段持续推进记录（2026-11-30）

### 官网证据补充与分类纠偏

- Stocksy：官方帮助确认可拖入自有网页图片或图库参考图进行图库内视觉相似搜索；明确不是全网反搜，目录状态改为人工交接。
- Pond5：采用当前官方 Visual Search 页面作为主证据，确认支持本地图片/视频上传、网页素材拖放、移动端拍摄，以及按构图/颜色查找相似视频；明确这是 Pond5 库内相似视频检索，不是全网反搜。
- Alibaba.com：官方卖家指南确认搜索栏支持 Upload Image 查找商品；改为人工交接，不推定桌面端自动化、地区可用性或接口授权。
- 已同步 `research/v4-visual-lab/catalog.js`、`visual-v4/candidates.js` 与规范 JSON `research/v4-visual-lab/catalog.json`，防止 JS/JSON 两套目录漂移。
- 当前 50 个候选源条目中，40 个进入统一管理目录，10 个研究项继续隔离；官方资料逐项核验进度从既有 24/40 推进至 27/40。该数字只代表资料核验，不代表实站自动适配。

### 测试修订

- 新增 Stocksy、Pond5、Alibaba 能力边界断言。
- 发现研究隔离项（Depositphotos、Wildberries）不属于正式/待核验管理注册表，原测试错误地用 `R.get()` 读取；已改为从候选源目录读取，避免把“隔离正确”误判为缺失。
- 本轮 8 个关键 JS/测试文件语法解析通过。注册表测试回放已执行到新增证据断言区；仍有一项既有隔离证据断言在当前模拟环境未能完整通过，尚未关闭，不能宣称整套测试通过。
- GitHub Actions 最新仍为 Runner 分配前失败（`runner_id=0`、`steps=[]`），环境阻断持续存在。

本轮没有改变候选默认禁用、不可执行的安全边界；没有启用任何自动上传、自动采集或授权 API；不合并、不打包、不发布。


## 第五轮版本身份与构建产物防回退门禁（2026-11-30）

### 本轮整改

1. 将本批统一注册表与四面板测试候选的 Chrome Manifest 版本由 `4.0.0.24` 更新为 `4.0.0.25`，使安装界面读取的 `chrome.runtime.getManifest().version` 与本轮源码迭代相对应。
2. 更新 `tests/v4-version-identity.py`：将 `4.0.0.25` 纳入合法版本断言，并要求 Manifest 版本与 popup 显示来源一致。
3. 新增 `tests/build-archive-identity.py`：解压检查临时 ZIP，核对 ZIP CRC、`BUILD-IDENTITY.json` 的源 Commit、Manifest 版本、关键运行文件及四面板/统一管理器入口。
4. 更新 M-144 Actions：所有既有回归步骤之后，使用 `GITHUB_SHA` 调用 `tools/build_alpha.py` 生成临时 TEST ZIP，再由新测试脚本验证版本和源 Commit 一致，最后删除临时 ZIP 与校验文件。
5. 临时 ZIP 不上传、不作为安装包交付、不替代 Windows Chrome 实机验收；该步骤仅用于证明“指定 Commit → 构建输入 → ZIP 内容”没有错用旧目录或旧构建产物。

### Git 检查点

- Manifest 版本更新：`84486f9de68bda91fb39714ae2968e650893c4fb`
- 版本回归断言：`368c2ca6166245d4b36af2e71ec9da0afee3349a`
- ZIP 同源校验脚本：`5c85b91dd30ff378ba94406b7e38cae0080bc911`
- Actions 临时构建门禁：`3b2dfea2de30505dfad2ee67a4f18730767c5b47`

### 当前结果与限制

- PR #48 最新源码 Commit：`3b2dfea2de30505dfad2ee67a4f18730767c5b47`。
- Actions 第 127 次运行（`46398758097`）仍在 Runner 分配前失败；Job 没有可用 steps，不能声称版本测试、构建脚本或 ZIP 校验已在 GitHub Runner 实际执行。
- 本轮完成的是源码和门禁接入；临时构建、ZIP 反向核验、Windows Chrome 加载与四面板实机显示均待真实执行。
- PR 继续保持 Draft / TEST-ONLY；不合并、不发布，不向用户交付安装包。


## 2026-11-30 再回归｜Stocksy / Alibaba 人工交接闭环修复

### 发现与根因

对 PR #48 的实际脚本进行隔离执行时发现，完整候选目录为 50 项，其中 **20 个 manual + 4 个 semantic**。历史测试仍写死 18 个 manual / 22 个交接选项，且 V4Expansion.handoff 的 instructions 字典没有 Stocksy、Alibaba 两项。结果是候选列表可以显示，但用户选择这两个入口时，实验室会抛出“没有人工上传交接协议”。

这属于实际功能缺口，不是 CI Runner 故障。RIMG 原有交接说明存在，保留非保密测试图片和保留期限未核实警告；它不属于本次缺失项。

### 整改

1. 为 Stocksy 增加 MANUAL_ONLY 交接说明，明确只代表 Stocksy 素材库内视觉相似搜索，不是全网反搜；不自动采集或下载。
2. 为 Alibaba.com 增加 MANUAL_ONLY 交接说明，明确是站内商品图片检索；地区、登录和账户可用性由用户人工确认；不自动上传、提交、采集或下单。
3. tests/engine-registry.cjs 将完整目录 manual 计数更新为 20，并增加 Stocksy / Alibaba 两项独立交接断言。
4. tests/v4-visual-lab.cjs 将 manual 计数更新为 20、交接下拉选项更新为 24（20 manual + 4 semantic）。
5. 同步修正文档中历史 18/18 的手动交接数字。

### 当前隔离执行证据

- 实际加载 engines.js、候选 JS、扩展规则和 engine-registry.js：25 项独立断言通过。
- 统一目录：144 条唯一记录；104 正式、40 待核验、10 研究隔离；40 个候选仍禁用且不可执行。
- JS / JSON 候选镜像逐项相同。
- 完整 50 项实验室目录；20/20 manual handoff 返回 MANUAL_ONLY；4/4 semantic prompt 正常。
- 对 lab.js 使用隔离 DOM 回放：50/50 条目显示、24 个交接选项、20/20 manual 逐项切换可显示说明和官网链接、4/4 semantic prompt 正常。
- 对 Options 管理器实际函数区段使用模拟 DOM / Chrome storage / locks 回放：18/18 断言通过，覆盖 144 行渲染、正式/候选状态、官网入口、筛选、删除/恢复、分类全选/反选、取消、存储失败保护、批量删除及恢复全部。
- 四面板、iframe 懒加载、脚本顺序、统一管理器入口和 MV3 Worker 注册表接线：29/29 静态产品界面契约通过。
- 104 个正式引擎逐个删除/隐藏/恢复回放通过；候选重复 ID、正式/候选 ID 冲突、未知候选类型和缺失研究排除项均按预期 fail closed。

**证据等级：** 以上是本轮在隔离 JavaScript/DOM harness 中执行的源码回放，不是 GitHub Actions 原生 Node/Playwright 执行，也不是 Windows Chrome MV3 实机验收。不能升级标记为 HOST_VERIFIED。

### 当前 CI 状态

Run #129（46398920036）失败；读取 Job 得到 steps 为空、日志不可取、无 artifact。对失败 Job 执行一次受控重跑后仍未取得测试步骤。随后以仅注释改动触发独立 Runner Smoke 诊断，同时触发 M-144 workflow；Run #131（46404834980）同样 Job steps 为空、无日志。现有证据指向 Job/Runner 启动阶段，但具体 GitHub 账户策略、配额或服务端原因仍未证实。

PR 继续 Draft / TEST-ONLY；不合并、不生成交付安装包、不发布。Windows Chrome、用户当前安装包身份对照、104 个正式引擎逐站实测、40 个候选逐站核验、22 项历史 BUG、授权 API 许可与真实调用、三轮独立审查仍未关闭。


## 2026-11-30｜V4.0.0.24 旧测试包与 M-144 当前源码身份对照

### 已找到的历史测试包记录

Library 中保存有测试包记录：
- 文件名：JingSou-4.0.0.24-M-4c4eea0-RECTIFIED-TEST.zip
- 记录 SHA-256：b899d96bf4b16a8549925aa878626633431aa5dbd80726298509d8f9067ef515
- 文件名中的源码检查点：4c4eea0；该提交也是当前 M-144 PR #48 的 base commit。

注意：当前运行环境无法取得该 Library ZIP 的原始字节（materialize 返回无授权 raw-byte 路径），所以本节没有重新计算 ZIP SHA，也没有声称已检查 ZIP 内部文件。以上 SHA 是已存 checksum 记录，不是本轮重新验算。

### PR base 与当前 PR head 的源码对照

| 项目 | PR base 4c4eea0（V4.0.0.24） | 当前 PR head |
|---|---|---|
| Manifest | 4.0.0.24 | 4.0.0.25 |
| popup 四个面板标签 | 已存在 | 已存在 |
| engine-registry.js | 文件不存在 | 文件存在 |
| popup 加载 registry/status | 未加载 | 加载 engine-registry.js 与 workspace-registry-status.js |
| Options 管理器标题 | 内置搜索引擎管理（删除 / 恢复） | 统一搜索引擎管理（104 正式 + 40 待核验） |
| Options 加载 registry | 未加载 | 已加载 |
| MV3 background 加载 registry | 未加载 | 已加载 |

源码回读结果：
- base 4c4eea0 的 popup.html 已有 reverse / keyword / resource / lab 四个面板标签。因此不能把“旧包没有四面板标签”作为已证实结论。
- 但 base 4c4eea0 没有 engine-registry.js；popup、Options、background 都没有接入统一注册表状态。
- base 的 Options 管理器仍是旧的“内置搜索引擎管理（删除 / 恢复）”入口。
- 当前 PR head 647dd0d… 新增了 engine-registry.js，并把统一注册表加载接入 popup、Options 和 MV3 background；Options 标题及说明已明确 104 正式 + 40 待核验。

### 根因判断

**源码级根因已定位：** 以 4c4eea0 为来源的 V4.0.0.24 测试包早于 M-144 PR #48 的统一注册表集成。即使该包已有四个面板标签，也不可能包含后来新增的 engine-registry.js 和完整 144 项统一管理器接线。用户反馈“仍是旧版管理界面、没有 144 项整合”与该源码身份一致。

**仍未完成的字节级核验：** 由于历史 ZIP 原始字节无法在当前运行环境读取，尚不能重新计算该 ZIP 内 Manifest、popup/options/engine-registry 文件哈希，也不能证明用户此刻浏览器实际加载的文件字节与该 Library 记录完全相同。要完成这一步，需要重新提供用户当前实际安装的 ZIP，或从 Chrome/Brave 当前扩展目录导出的完整扩展文件夹压缩包。

本轮没有生成新安装包；PR #48 仍保持 Draft / TEST-ONLY。


## 本轮集中整改补充｜统一人工交接计数与测试门禁

### 已定位并修正

- 当前 50 项候选目录的实际模式计数为 manual 22、semantic 4、research 21、explicit-post 1、api-offline 2；其中 21 个 manual 项对应 21 个 MANUAL_ONLY 交接协议，4 个 semantic 项对应 4 个提示词入口。
- `tests/engine-registry.cjs` 曾将完整 manual 数量写死为 20，导致候选目录增加 Pond5 等人工入口后，测试会在逐项 handoff 校验前直接失败。
- 已将该过期断言修正为 21，保留逐条验证，不放宽协议检查。

### 本轮状态

- 源码修改已准备进入 PR #48；Node 20 全量测试仍需 GitHub Actions Runner 实际运行。
- 最近 M-144 Run #214 的 Job `141925760842` 返回 `steps=[]`，没有执行任何测试步骤；该项继续标记 `ENVIRONMENT_BLOCKED / NOT_RUN`，不归因于本次断言，也不标记 CI PASS。
- 本轮未执行合并、正式打包或发布。Windows Chrome MV3 实机、104 个正式引擎逐站、40 个候选逐项核验、22 项历史 BUG 和三轮独立审查仍为未关闭门禁。


## 本轮追加整改｜Magnific 与 Pond5 证据断言

- 修正 Magnific 测试：由旧图标搜索博客/60MB 断言，改为当前官方帮助文档、上传/拖放、平台内视觉相似搜索及“不是全网反搜”边界。
- 修正 Pond5 测试：由旧来源和 research 状态，改为当前官方 Visual Similar Search 帮助中心、manual 状态、库内相似素材边界，并验证 `MANUAL_ONLY` 交接。
- 与前一提交的 manual=21 计数修正合并看，本轮从测试源码中定位并整改三处陈旧断言；没有删减逐项交接检查。
- GitHub Actions 仍需真实 Runner 执行这些断言；静态修正不等于测试通过。


## 本轮追加整改｜Magnific 交接规则一致性

- 将 `V4Expansion.handoff('v4-freepik')` 的旧图标搜索专用说明，更新为当前官方资料支持的图片上传/拖放及平台内视觉相似素材筛选。
- 保留明确边界：不是全网反搜、不自动采集或下载、商用许可逐项核验。
- 增加独立断言，检查候选目录与人工交接说明保持同一能力口径。


## 本轮追加整改｜40 个候选来源证据分级

- 新增 `docs/M-144-CANDIDATE-EVIDENCE-AUDIT-2026-11-30.md`，记录 40 项来源证据分级、移动端限制、第三方聚合限制和未关闭实站门禁。
- Etsy 改用官方 canonical 产品公告，明确 iOS App 能力与桌面未知边界。
- 测试新增 Etsy、eBay、Amazon、Wildberries 的 mobile-only 断言；AliExpress、淘宝、1688 的 community-list 断言；不因第三方工具支持而自动激活目标站点适配。


## 本轮追加整改｜104 引擎矩阵门禁

- 新增 `tests/104-engine-matrix-integrity.cjs`，检查矩阵字段、104 唯一 ID、分类总数、状态枚举及 liveVerified 证据要求。
- 将该测试接入 `.github/workflows/jingsou-m144-regression.yml`，放在统一注册表测试之后。
- 新增 `docs/M-144-104-ENGINE-GAP-AUDIT-2026-11-30.md`，记录未知字段分布和分批适配顺序。此审计是缺口定位，不是逐站适配通过。


## 本轮追加整改｜22 项历史 BUG 证据口径与假成功退出码

- 修复 `tests/legacy-alpha3/legacy.cjs`：缺失历史 JSON 归类 BLOCKED，普通断言错误归类 FAIL；只要不是全部 PASS，进程均返回非零退出码。
- 对齐原始台账、历史回归快照和 G 支线交接文档：11 月 28 日 22/22 PASS 是历史快照；当前最新材料状态为 20 PASS、BUG-007/014 PARTIAL；22 项真实宿主门禁仍全部 OPEN。
- 不删除历史记录，不将缺失素材归因于产品代码缺陷，也不把进程退出码 0 单独当作证据通过。


## 下一批次｜独立 Node 回归烟测

- 已将统一注册表、104 引擎证据矩阵、四面板集成和视觉实验室协议四组 Node 测试加入独立 Runner Smoke workflow。
- Smoke workflow 先单独确认 Hosted Runner 分配，再执行 checkout、Node 20 与四组测试；与完整 M-144 workflow 分离，以便区分 Runner 分配失败和测试断言失败。
- 该流程只生成测试日志，不构建、不发布安装包。


## 本轮追加整改｜统一人工交接契约（2026-12-01）

- 新增 `visual-v4/manual-handoff.js`，统一定义候选人工交接 envelope：候选 ID、官网/证据 URL、人工操作说明、限制、用户确认状态和禁止自动上传/提交/采集标记。
- MV3 后台新增 `openManualVisualHandoff` 消息，只接收候选 ID，不接受 UI 传入任意 URL；后台重新从 144 条统一注册表解析待核验候选，核对人工模式、官网和证据 URL 后才打开官网。
- 来源页面仅允许设置页、视觉搜索实验室及独立图片提交实验页；正式执行器仍只接受 104 个正式引擎 ID，人工候选不会进入 `liveCollectSearches` 或上传运行时。
- 统一管理器、视觉实验室目录和独立研究实验页改为调用同一后台交接接口。成功回执只表示 `OFFICIAL_PAGE_OPENED`，不代表上传、提交或采集成功；后台仅记录候选 ID、时间、标签页 ID 与打开状态，不记录图片或搜索词。
- 新增 `tests/manual-handoff-contract.cjs`，覆盖候选身份、HTTPS URL、用户手势、无自动副作用和调用页面白名单；加入完整 M-144 回归工作流。

- 独立图片提交实验页已补齐 `engines.js`、`engine-registry.js` 与共享交接模块的加载顺序；其人工上传链接拦截默认导航并向 MV3 worker 发送候选 ID，正式上传仍由用户在外站自行操作。

- 补充统一注册表回归：遍历全部 `mode=manual` 的待核验候选，逐一验证都能生成同一 `USER_ACTION_REQUIRED / MANUAL_ONLY` 交接 envelope，且自动上传、提交、采集标志始终为 false。


## 注册表实跑失败整改｜语义 prompt 模块边界

- 真实 Node 20 Runner 在注册表回归中定位到 `V4Expansion.prompt()` 隐式依赖浏览器 `globalThis.V4CandidatesN`；Node VM 测试上下文与 CommonJS 模块全局隔离，导致 `v4-claude` 未被识别。
- 将候选目录改为显式参数 `prompt(id, goal, candidateRows)`；视觉搜索实验室与独立研究实验页均传入已构建的规范候选列表；测试也传入相同目录，不再依赖浏览器全局。
- 这不是删除断言或把 Claude 加入正式执行器；只是将语义候选读取依赖显式化。Claude 仍属于研究/语义候选，不进入 104 个正式执行引擎。

- 第二次真实 Runner 回归：语义 prompt 显式传入候选目录后，注册表测试通过至第 70 项；随后发现 Pond5 的旧断言仍要求 `/visual-search` 路径，与当前已核实的官方帮助中心 canonical URL 不一致。已将断言改为精确官方 URL，并核对图库内相似搜索语义，不降低证据要求。

- 第三次真实 Runner 回归：注册表 70+ 项及统一人工交接契约、104 引擎矩阵和此前 M-144 回归均通过；四面板集成测试中的旧字符串断言仍按旧 `prompt(id,goal)` 接口检查。已同步为显式 `candidateRows` 参数，保留实际功能断言。

- 第四次真实 Runner 回归：注册表、人工交接、104 矩阵及四面板测试均已通过；随后在真实视觉 UI 初始化测试中发现模拟 DOM 缺少 `addEventListener()`。已补齐事件监听模拟，并新增按钮点击后仅发送候选 ID 到共享 MV3 交接接口的行为测试。

- 第五次真实 Runner 回归：新增人工交接按钮的 UI 初始化与点击路径已执行；随后发现测试把 VM 跨 realm 消息对象直接 `deepStrictEqual`，原型不同导致结构相同仍报错。已改为逐字段、字段数量核验，继续保留“只传候选 ID、不传 URL”的安全断言。


## 2026-12-01｜真实 Runner 与完整 M-144 最终回归状态（覆盖此前 Runner 阻断记录）

- **最新完整回归：PASS**。GitHub Actions Run #253，ID `46543810982`，对应源码检查点 `0a2fce367aee41ad292b53649ddb98245840456b`。Job 已实际分配 Hosted Runner，Node 20.20.2、Python、Playwright 和 Chromium 均完成执行。
- 全量步骤通过：统一注册表（含 144 条目录和全部人工候选交接断言）、人工交接协议单测、104 引擎矩阵完整性、最终写入证据门禁、S57—S63 上传/FIFO、批次检查点、BM-L 规则与八步链、学习器恢复、上传文档身份、分页续采、四面板集成、内置管理 DOM、视觉研究 UI、视觉实验室协议、版本身份、学习器 DOM、上传表单安全 DOM、文件交接 DOM、站点结果解析 DOM、统一管理器 DOM，以及精确提交测试 ZIP 的临时构建/校验。全部为 PASS。
- 这次通过的测试 ZIP 仅在 CI Runner 中临时构建并校验，**没有发布、没有作为安装包交付**。
- 之前新增的 branch-only `jingsou-runner-smoke.yml` 在该 PR 分支上反复未生成任何 Job；它不属于基线仓库工作流，已在 `50f830af49d1d15fad640e3987b4116b4e7596ec` 删除，后续以仓库既有 M-144 主工作流作为唯一完整 CI 门禁。
- 这次 PASS 证明的是当前提交的自动化源码回归、DOM 模拟和 CI 临时 ZIP 校验；**不证明 104 个网站逐站真实运行**。矩阵 `liveVerified` 仍为 0/104；22 项历史 BUG 的真实宿主门禁仍全部 OPEN；BUG-007/014 历史资料仍 PARTIAL；Windows Chrome MV3 实机验收未完成。
- 因此 PR #48 继续保持 Draft / TEST-ONLY，不合并、不发布正式安装包。下一步转入真实站点适配与 Windows Chrome 实机验证，而不是重复修已通过的注册表测试。


## 下一批次进展｜候选官方证据复核补充

- 对 18 个候选来源重新检索/打开官方页面，覆盖图库视觉搜索、反向图片上传、移动端图片搜索、商标/外观设计图像检索。
- 修正 Alamy 的一个无依据限制：官方帮助页确认 JPG/PNG 上传和相机入口，但未记载 5MB 上限；删除手工交接协议中的 5MB 限制，并将测试改为断言不得虚构大小限制。
- 其余候选仍按官方证据、移动端证据、第三方聚合证据分类；所有候选仍关闭执行权限。逐项完整审计尚未完成，未把本次 18 项复核写成 40/40。


## 2026-12-01｜下一批次最新回归与代码检查点

- 最新完整 M-144 Run #263：`46545863890`，源码检查点 `c27f0b5b93ad9db51ab98e6da7884cafa79b828c`，GitHub Hosted Runner 真实执行，Node 20、Python、Playwright、Chromium、全部 Node/DOM 回归和 CI 临时 TEST ZIP 身份校验均 PASS。
- 新增 104 正式目录与证据矩阵双向一致性检查，确认生产 `ENGINE_CATALOG` 与 CSV 的 104 个 ID、名称、分类匹配；Google Lens 8、Bing Visual 9、Yandex 20、Pinterest Lens 6 条地域记录的配置分离检查通过。
- Google Lens 本地上传入口域名纠偏已进入本次 PASS：英国 `.co.uk`、日本 `.co.jp` 不再误指向香港 `.com.hk`；8 个地区的入口域名与 `hl/gl` 参数均有自动测试。
- 候选官方来源复核 18 项；Alamy 未公布的 5MB 限制已删除并通过回归。40 项完整逐条证据审查仍未完成。
- 仍未关闭：104 个正式引擎真实网站逐站验证 `0/104`；22 项历史 BUG 真实宿主门禁仍 OPEN；Windows Chrome MV3 实机验收未完成；候选仍全部禁用。
- PR #48 继续 Draft / TEST-ONLY，不合并、不发布正式安装包。Run #263 的 TEST ZIP 只在 Runner 临时生成、核验并删除，不构成用户可安装交付。


## 2026-12-01｜40 候选证据边界整改与完整回归 Run #291

- **完整 M-144 回归 PASS**：Run #291 / `46549253409`，源码检查点 `047356246beba53f0585c70cd91d776d66a7c179`。Node 20、全部 registry/手动交接/104 矩阵/104 目录一致性/40 候选证据边界/Google Lens 区域策略/学习器/上传/分页/四面板/DOM 回归及 CI 临时 TEST ZIP 身份校验均通过。
- 新增 `tests/candidate-evidence-boundaries.cjs`，逐项检查 40 个 pending 候选：来源类别、HTTPS URL、禁用/不可执行状态、移动端与第三方聚合证据不升级、21 个 manual handoff、WIPO 禁止自动查询、RIMG 隐私边界、正式上传/结果规则隔离。
- 候选官方来源盘点补充：18 项此前已复核，新增 19 项页面/条款核对；3 个 marketplace 候选继续以 community-list 证据标记。来源类别总数保持 provider-doc 33、mobile-doc 4、community-list 3。Copyseeker 和 Getty 正文抓取受限，已明确保留待人工核对，不冒充正文验证完成。
- 修正 RIMG 隐私记录：上传图处理后短期删除但未公布精确时长；关联上传日志（文件名、IP、时间戳）保留 45 天。Reverly 的当前政策为 iPhone App、JPG/JPEG/PNG，搜索历史默认关闭时图片不写入服务器，开启后保留至用户删除；不再沿用旧的一周留存说法。Reversely 与 Reverly 分开登记。
- 修正 ImageReverse 和 DupliChecker 未获官方支持的文件大小/第三方搜索断言；移除未经核实的 12MB、20MB 和 Google/Bing/Yandex 结果来源说法。Getty 的官方 Search Guide 无法抓取，改为仅由用户本人打开页面核验的人工入口。
- 修正 Etsy 官方公告 canonical URL。Getty 的 JS 与 JSON 候选目录同步；自动化回归曾捕获 JS/JSON 不一致，已修正并通过目录一致性断言。
- 本次通过仅证明源码静态契约、Node/Playwright/Chromium DOM 模拟和 CI 临时包身份校验。40 个候选仍全部禁用/不可执行；104 个正式引擎 `liveVerified=0/104`；22 项历史 BUG 真实宿主门禁仍 OPEN；Windows Chrome MV3 实机验收未完成。
- PR #48 继续 Draft / TEST-ONLY，不合并、不发布。CI 临时 TEST ZIP 已验证后删除，不是用户安装包。


## 第五轮集中推进补充（2026-12-01）

### 统一人工交接运行链

新增 `tests/manual-handoff-runtime.cjs` 并纳入 M-144 workflow，覆盖管理器按钮到 MV3 后台的实际源码函数隔离执行：

- 允许的扩展页面身份与扩展 ID 才能调用人工交接；popup 等未列入白名单的页面拒绝。
- 后台必须从统一注册表读取待核验候选，并通过共享 `JingSouManualHandoff.create` 校验官网、证据 URL 与候选记录一致。
- 只打开已登记 HTTPS 官网标签页，不调用上传、提交、采集流程；返回值明确三个自动化动作均为 false。
- 缺少标签页 ID 时 fail-closed；审计存储失败时明确返回 `auditSaved=false`，不把审计写入失败伪装为成功留痕。
- 人工交接历史限制为最近 100 条，验证旧记录裁剪边界。
- Options 管理器仅对 pending + manual 候选显示人工交接按钮，并调用同一后台消息。

本次隔离运行新增 6 组检查通过。它是 Node/V8 对后台函数及管理器调用的隔离测试，不等于 Chrome 原生消息通道、真实标签页与用户手势的 Windows 实机验收。

### 最新 CI 回执

- 检查点：`61e30464b49db00daa6a712aef0d01add7ff8479`
- GitHub Actions Run #297（`46550336411`）：47 个步骤完成，全部成功。
- GitHub Actions Run #298（`46550344004`）：同一精确提交再次执行，全部成功。
- 两次均包含统一注册表、候选安全边界、人工交接契约与后台运行桥接、104 矩阵与目录一致性、R15 上传/FIFO、学习器行为链、四面板、Playwright DOM 与精确提交 TEST ZIP 构建检查。
- 前一提交 Run #295/#296 的人工交接新测试曾因跨 VM realm 对象原型不同导致断言失败；已修正为对消息对象做 JSON 结构归一化，并由 #297/#298 重新验证通过。旧失败保留为失败反例，不删除。

### 104 正式引擎矩阵现状（按当前 CSV 统计）

- 104 行、104 个唯一 ID；分类 reverse 44、keyword 54、design 6。
- `liveVerified=true`：0/104；真实网站逐站验收仍未开始形成通过记录。
- R09 上传限制状态：documented-executable 3；no-numeric-limit-in-official-help 27；pin-based-flow-no-local-file-limit-published 6；desktop-workflow-not-web-upload 1；no-public-web-file-limit-found 2；official-web-formats-only 1；official-image-query-help-no-numeric-limit 1；community-claim-unverified 1；unknown 2；not-applicable 60。
- R11 结果解析来源：source-reference 57、unknown 47。
- R12 分页来源：source-reference 57、unknown 47。
- 上述 source-reference、适配家族与共享策略只表示有参考依据，不是实际 DOM 解析或分页通过。下一批应优先从 Google Lens/Bing/Yandex 主流地域入口开始逐站验证，每个地域独立记录入口、上传、结果、错误和分页证据。

### 原始 22 项 BUG 状态复核

- 当前可复现的本地证据口径：20 项 PASS，BUG-007 与 BUG-014 为 PARTIAL（历史回放缺少 5 份 JSON 输入）。
- 22 项真实宿主门禁仍全部 OPEN；尤其真实 Chrome 快捷键/首次安装、真实旋转交互、原生队列/重启、104 逐站适配、授权 API 与公共图标分发许可。
- 原始 1539/1539 是 2026-11-28 历史快照；当前可复核回放为 1534/1539。已修复历史脚本退出码，缺失输入现在 BLOCKED 并返回非零状态。不得补造 5 份历史 JSON，也不得把历史快照当作当前完整通过。

### 本批次结论

统一管理器到人工交接的后台链已增加独立运行级回归；正式执行目录仍保持 104 项，40 个候选仍全部禁用且不可执行。候选来源目录完成 40 项分类盘点，但 Copyseeker、Getty 等来源正文抓取受限，且所有候选都未完成宿主逐站上传/提交/结果验证。下一阶段继续 104 个正式引擎逐站实测与 22 项历史缺口核销；不合并、不发布正式安装包，不把 CI 通过等同于 Windows Chrome 实机通过。



## 第六轮集中推进补充（2026-12-01）

### 43 条优先区域入口只读探测

新增 Playwright 只读入口探测和 14 天 Actions artifact，覆盖 Google Lens 8、Bing Visual 9、Yandex reverse/keyword 20、Pinterest Lens 6。Run #303 对精确源码提交完成：43 条入口 HTTP 可达 41 条、导航/DNS 阻断 2 条；2 条均为旧 Yandex Georgia 域名 `yandex.ge`。探测不上传、不点击、不提交、不采集，故不提升任何 `liveVerified`。

### Yandex Georgia 路由整改

核对 Yandex 官方 `https://yandex.com.ge/` 首页，其 Images 链接跳转全球 `https://yandex.com/images/`。旧 `yandex.ge` 无 DNS，目录中两条 GE 引擎改为 `mode=assist` 并打开官方 `.com.ge` 首页；删除失效主机的上传/结果解析适配映射和内容脚本注入，取消自动上传家族信任。保留原引擎 ID 与 104 行矩阵，矩阵明确标记手动入口和全球图片服务边界，`liveVerified=false`。

### 边界

43/43 探测只是公开入口页面的 HTTP/DOM 可达性快照；不能替代真实 Lens/Visual Search 上传、提交、成功回执、结果解析、分页、下载原图、Windows Chrome MV3 或用户登录态验证。后续应优先把入口探测从首页升级为经官方文档确认的实际入口页只读检查，再逐站人工/实机执行完整八步行为链。

## 2026-12-01｜实际模板入口路径只读复测（GitHub Actions Run #315）

第二版探测已从单纯首页/根域改为读取生产目录中的正式模板路径，并移除 URL 图片参数、查询文字等搜索负载；保留安全地区参数（例如 hl/gl、market、rpt）。对每条记录只执行页面导航和 DOM 只读观察，不上传、不点击、不提交、不登录、不采集结果。

- Google Lens：8/8 页面导航可达；7/8 页面检测到 file input；8/8 检测到“Search by image”相关可见控件标签。所有地区模板在当前无图片参数时最终均跳转到 Google 通用主页 www.google.com/?olud，因此地区上传/结果差异仍未验证。
- Bing Visual：9/9 页面导航可达；9/9 检测到 file input；7/9 有可见图片搜索相关控件标签。德国、日本页面在 14 秒超时版本曾失败，改为并发 3 路、20 秒导航超时后均返回。
- Yandex：20/20 页面导航可达；18/20 检测到 file input。国际、RU、TR、KZ、BY、UZ、AZ、MD、AM 各自模板页面均可导航；GE 两项现在是官方 .com.ge 手动入口，没有上传控件，未再使用失效 .ge 主机。
- Pinterest Lens：6/6 首页导航可达，但全部重定向到各自 Pinterest 根主页；0/6 检测到 file input 或可见图片上传控件。不能据此宣称 Lens 上传入口已通过。
- 总计：43/43 导航可达；34/43 检测到 file input；17/43 检测到可见图片搜索相关控件标签。

**解释边界：** file input 只证明当前只读 DOM 中存在文件控件，不代表该控件可见、可交互、可接受文件或成功上传；可见按钮文字也不等于上传成功。Google/Pinterest 重定向、Yandex 不同地区的控件差异和 Bing 个别地区 DOM 均须在 Windows Chrome 中继续核验。矩阵所有 104 行 liveVerified 仍为 false；本次 43 条探测只提供入口页面证据，不改变任何站点验收状态。

Artifact：jingsou-104-entry-surface-18d5f22615190643d483d77dd4eef822eefc1e78（GitHub Actions 保存 14 天）。

## 2026-12-01｜Yandex 文件控件结构证据与适配器收敛（Run #319）

在只读模板入口路径探测中，Yandex 20 条 reverse/keyword 记录全部 HTTP 可达，其中 18 条页面存在文件输入控件。18 条控件均观察到 className 为 CbirCore-FileInput、accept 为 image/*；国际页和部分关键词页可见“Image search / Upload image”文字，其余页面为隐藏文件输入，需用户操作入口和上传链路实测。Georgia 两条 manual-assist 首页没有文件输入。

**发现并修正：** 原 yandex-kz 上传规则只使用 input[type=file]#image-search.image-search__picker，与当前 KZ 页观察到的 CbirCore-FileInput 不匹配；其余 Yandex 地区原来使用过宽的 input[type=file]。现对 9 个可自动上传的 Yandex reverse 地区统一将 input.CbirCore-FileInput[type=file] 设为首选 selector，并保留旧通用/哈萨克选择器作为兼容 fallback。没有新增自动点击或提交，也没有把 keyword 页面自动纳入反搜上传执行器。新增独立契约测试，核对 9 个地区规则及 KZ fallback。

**限制：** 文件控件是隐藏的，DOM 观察不等于扩展可安全写入文件，也不证明服务器收到图片、业务搜索成功或结果解析正确。该整改只改善 selector 优先级；Yandex 9 个地区的实际上传、成功回执、结果、分页仍需逐站实机验收。所有 104 个矩阵 liveVerified 继续 false。

## 2026-12-01｜Yandex 适配器 selector 整改回归回执

- 检查点：7b11519b419a9d77b4d757cc5bd75c1bf2da9586
- Run #321（46556257387）与 Run #322（46556264252）：两次均 52/52 步骤成功。
- 新增 Yandex selector 契约检查通过：9 个自动反搜地区优先使用只读探测观察到的 input.CbirCore-FileInput[type=file]；KZ 保留旧 selector 作为 fallback；Georgia 不进入自动上传能力组。
- 43 条入口探测仍为只读观察，不进行文件选择、点击或提交；所有 104 行 liveVerified 保持 false。
- 新增 selector 是基于 GitHub Runner 公共页面的 DOM 快照，尚未在用户 Windows Chrome、登录态、不同语言/AB 实验和真实上传链中验证；若实机出现不同 class 或 shadow root，应记录失败样本后再调整。


## 第七轮集中推进｜Yandex KZ 实际运行入口选择器对齐（2026-12-01）

### 根因

第六轮只读入口探测的 43 条记录全部返回 HTTP 200。Yandex KZ 的实际模板入口为 `https://yandex.kz/images/search?rpt=imageview`，页面 DOM 中存在隐藏文件控件：`class=CbirCore-FileInput`、`accept=image/*`。此前已把 9 个 Yandex 上传规则的首选 selector 更新为 `input.CbirCore-FileInput[type=file]`，但代码复核发现 KZ 在 `JingSouVisualEntry.scan()` 中走专用 `kzSurface()` 分支；该分支仍只识别旧的 `#image-search.image-search__picker`，因此上传规则文件的更新并未实际进入 KZ 运行时。

### 源码修复

- `kzSurface()` 现在优先识别只读 DOM 观察到的 `input.CbirCore-FileInput[type=file]`。
- 保留旧 `input[type=file]#image-search.image-search__picker` 作为兼容 fallback，不删除历史站点版本支持。
- 只接受唯一且通过 `safeFileInput` 检查的控件；普通无关 file input 不会被误选。
- 重复控件返回 ambiguous；disabled、capture、非图片 accept 返回 unsafe；已存在文件的控件返回 busy，不再误判为 unsafe 或重复写入。
- 保持 KZ 专用路由与站点身份校验；不增加自动点击、自动提交或上传重试。

### 新增回归

新增 `tests/yandex-kz-visual-entry.cjs` 并接入完整 M-144 工作流，7 项通过：

1. 当前观察到的 CbirCore 控件可被选中；并验证生产 `scan('yandex-kz')` 路由确实调用该分支。
2. 旧 KZ selector 仍可作为 fallback。
3. 观察到的 selector 与旧 selector 同时存在时拒绝歧义。
4. 不会选择普通无关文件输入。
5. disabled、capture、非图片控件均 fail closed。
6. 已有文件的控件被识别为 busy，不会重复交接。
7. 错误域名/路由不接受控件。

### 精确提交回归回执

- 源码检查点：`8775e292c48fc5053e3011a5bed98469c3e672ad`
- GitHub Actions Run #333 / `46560587732`：53 个步骤全部成功。
- 新增 KZ 运行时契约：7/7 PASS；此前 Yandex 9 地区 selector 规则契约仍通过。
- 同次 43 条入口只读探测：Google 8、Bing 9、Yandex 20、Pinterest 6，全部 43/43 页面导航可达。
- Artifact：`jingsou-104-entry-surface-8775e292c48fc5053e3011a5bed98469c3e672ad`，SHA-256 `745e78cb18723f266771837c79884e91dbdb4ac2ec4a3d0177b9a58028535819`，保留至 2026-12-15。

### 仍未通过的边界

- 只读探测在 Yandex KZ 页面发现隐藏 `CbirCore-FileInput`，不是本地文件写入、服务器接收或结果确认；本轮测试使用 DOM 结构夹具，不是用户 Windows Chrome 实际上传。
- 43/43 仅表示入口页面导航可达。Google Lens 无搜索负载时跳转 Google 通用主页；Pinterest Lens 六个入口均跳转各自主页；这些事实不能标记上传通过。
- 104 个正式引擎矩阵 `liveVerified` 仍为 0/104；22 项真实宿主门禁仍 OPEN；Windows Chrome 实机、结果解析、分页、原图及下载验收未关闭。
- PR #48 继续 Draft / TEST-ONLY，不合并、不发布正式安装包。


## 第八轮集中推进｜站点入口控件只读证据增强（2026-12-01）

### 本轮目的

第六轮入口探测仅记录文件控件和按钮文字，无法完整回答“当前页面上实际出现了哪个视觉搜索入口、它的 DOM 身份是什么”。本轮扩展只读探测记录，不执行点击、上传、提交、登录或采集。

### 探测增强

`tests/104-engine-entry-probe.py` 新增 `visualEntryCandidates`：对可见按钮、role=button、按钮链接记录 tag、aria-label、title、data-test-id/data-testid、id、class 和少量 SVG path 特征；只保存有限条目，不保存页面正文、图片、Cookie、截图或用户输入。同步扩展探测契约测试。

### Run #337 实际结果

- 检查点：`f6e39dca07a0f25baf1b1e9659f52bd240cf303d`
- Run #337 / `46561150764`：53 个步骤全部成功，包含新增探测契约、此前 Yandex KZ 运行时修复、43 条 Playwright 只读探测、全量 Node/DOM 回归和精确提交 TEST ZIP 临时构建核验。
- 43 条入口全部可达（Google 8、Bing 9、Yandex 20、Pinterest 6）。
- Google 8 个区域入口在不带图片搜索负载时最终均转到 `www.google.com/?olud`；页面可见 `Search by image` 入口（主要 DOM 身份为 `id=ow16`），但此探测没有点击入口。
- Bing 9 个区域入口均有文件输入；美国、英国、日本、加拿大、澳大利亚等可观察到 `id=sb_sbi` 的“Search using an image”入口，法语页观察到法语标签；德国/香港的可见入口标签在本次采样中未提取到，不能据此判定入口不存在。
- Pinterest 6 个地区入口均重定向至地区主页；本次匿名只读 DOM 观察没有发现 Lens 文件控件或可见 Lens 搜索入口。登录态/账户差异未测试，不能直接把匿名页面结果当作用户 Chrome 实机失败。
- Yandex KZ 的模板页仍观察到隐藏 `CbirCore-FileInput`，并已由上一轮生产专用分支接入。

### Artifact

- 名称：`jingsou-104-entry-surface-f6e39dca07a0f25baf1b1e9659f52bd240cf303d`
- SHA-256：`64aad7027cedcff464677626b2c1531d7ec972e553a45976b5ae500a9b40e689`
- 保留至：2026-12-15。

### 当前结论与下一步

本轮只增加入口控件的可观测证据，不改变任何 `liveVerified`。Google/Bing 的入口控件还需在用户 Chrome 登录态验证点击后文件输入、文件交接和服务端结果；Pinterest 需单独检查登录态与 Lens 入口是否可用。Yandex 各地区仍需上传、业务回执、结果解析、分页及原图闭环。104 个正式引擎 `liveVerified` 仍为 0/104；22 项真实宿主门禁仍 OPEN；PR #48 保持 Draft / TEST-ONLY，不合并、不发布。


## 第九轮集中推进｜Copyseeker 官方证据校正与双目录一致性（2026-12-01）

### 本轮复核

从官方域名索引摘要获得 Copyseeker Reverse Image Search、Privacy Policy、Terms 三页的内容摘录；尝试直接打开三页均返回 HTTP 403。因此本轮能确认的是官方域名索引摘要内容，不能声称已人工打开并核对页面正文。

- Reverse Image Search 索引摘要：支持本地上传、拖放及图片 URL；JPEG、PNG、WebP、GIF。
- Privacy Policy 索引摘要，标注 2026-10-28 更新：上传图片在 24 小时内自动删除。
- Terms 索引摘要，标注 2026-11-21 更新：搜索完成后删除上传图片，并列出最大 20MB 服务限制；未给出比 Privacy Policy 更精确的删除时限。
- 两种表述不是直接冲突：Terms 的“搜索完成后”没有明确时限，Privacy Policy 给出 24 小时上限。20MB 目前只作为 Terms 摘要中的服务限制记录，不加入自动上传拦截器，待页面正文及实站复核。
- 镜搜第三方自动化/集成授权、登录态、提交回执、结果采集与分页仍未验证；候选保持 manual、禁用、不可执行。

### 源码与回归

- 同步 `research/v4-visual-lab/catalog.js` 与 `catalog.json`：主来源改为反向搜索产品页，分别增加 `privacySource` 与 `termsSource`，备注明确索引摘要与 403 正文访问限制。
- 新增候选证据边界断言，防止把索引摘要冒充正文访问成功。
- 更新注册表中陈旧的“留存表述冲突”断言；保留 JavaScript/JSON 双目录一致性门禁。
- 完整回归 Run #345（`46562301511`）与 Run #346（`46562308009`）对精确提交 `d4c8ff32c52e2973ea8fc8602d14c10d5e1bef14` 双通过；每次 53 步全部成功。注册表 73/73 PASS，40 候选边界 17/17 PASS。

### 仍未关闭

Copyseeker 页面正文仍需人工核验；Getty Search Guide 也仍受直接抓取限制。不得将来源索引摘要提升为官方正文核验完成，更不得把候选资料核对提升为浏览器上传/结果验收。

## 2026-12-01｜图库→学习台交接回归接入与 M-144 CI 实跑（Run #46597439976）

### 源码整改

- tests/bml-learner-image-bridge-dom.py 改用 Playwright 管理的 Chromium，不再硬编码 /usr/bin/chromium。
- 测试导出文件名读取当前 manifest.json 的版本，并将该版本注入页面 chrome.runtime.getManifest() 测试桩；避免断言永久锁定 4.0.0.24/4.0.0.25。
- 将该图库→学习台来源身份、候选证据及反例 DOM 回归正式接入 .github/workflows/jingsou-m144-regression.yml。此前测试文件存在但未进入完整 workflow。

### Git 检查点

- 测试环境修复：bb902c26154c4ebfa35ad01f2b14789d4f1142a2
- Manifest 版本动态读取：22360f65b7f811a3ce4ff892d6765020ef09536d
- Workflow 接线：2b4c025951691b96696382e9dbb8189670e7ce35（PR #48 当前 HEAD）

### 原生 Actions 结果

- Run：46597439976，Job 142469986597，结论 success。
- Job 创建成功，Node 20、Python 3.11、Playwright 和 Chromium 安装成功；全工作流步骤全部成功。
- 40 候选边界、104 矩阵/目录、统一注册表、八步行为链、学习器恢复、API 审计、写入时效证据、四面板、历史 BUG 台账等 Node 回归均通过。
- Playwright：学习器上传/交接 8 项通过；图库→学习台来源交接 11 项通过；自定义上传表单 52/52；执行上传规则 17/17；站点结果解析 16/16；统一管理器 26 项通过。
- 47 个入口只读导航全部可达（Google 8、Bing 9、Yandex 20、Pinterest 6、专用入口 4）。这只证明当前 Runner 的 GET/DOM 可达性，不是上传/提交/采集通过。

### 精确构建回执（TEST-ONLY）

- Actions PR merge ref：90f62a66643365990bf4b6d1da47eb8813396a18，父提交为当前 PR HEAD 2b4c025951691b96696382e9dbb8189670e7ce35 与基线 4c4eea04387953b037c2add4a928e849e973936a。
- Manifest：4.0.0.25；运行文件 195；ZIP 内文件 CRC 和精确回读通过。
- ZIP SHA-256：de63d0024777c4da794e2c2149e82496b4b73a80f774e3f051f68e02d816fdc7；Actions 上传 artifact SHA-256：4e86efb71335c0b95097450f9ee51d7e196fc35859249fd029aad843d9cc4410。
- Artifact：jingsou-m144-windows-chrome-test-90f62a66643365990bf4b6d1da47eb8813396a18，仅用于 Windows Chrome 实机测试，不是正式发布包。

### 未关闭门禁

- 104 个正式引擎的 47 项只读入口可达，不等于 104 逐站八步行为链验收；矩阵 liveVerified 仍不得批量升级。
- 40 候选来源盘点已形成证据分级，但 Getty/Copyseeker 页面正文抓取受限，部分候选仍需人工正文复核；全部候选保持禁用/不可执行。
- 学习器双样本规则提炼、反例验证、正式采集器版本化接收/撤销/回滚尚未完成。
- 三家 API 的真实账号许可、真实请求/响应及结果归属未完成。
- 22 项历史 BUG 真实宿主门禁、Windows Chrome 实机核销和三轮独立审查未完成。
- CI 成功、临时 TEST ZIP 成功不代表实机验收、正式发布许可或 PR 可合并。
## M-145｜三支线并发整改与阶段合并（2026-12-01）

本轮从 M-144 最新 PR HEAD 94dd59ac5f0e10422d0406f7f5ca109da64de7fa 派生三条独立支线，分别开发、运行完整 M-144 Actions 回归，再顺序合并回 fix/144-unified-registry-ui-batch。三条支线 PR 均已合并到该集成分支；PR #48 仍未合并到 dev。

### A｜104 引擎结果解析与证据审计

- Google Images 8 个区域目录登记 google-images 解析器映射；Yandex Images 国际及 8 个区域目录复用现有 Yandex 结果解析器。
- Yandex Georgia 图片入口保持 manual-only，不继承可执行解析器。
- 104 运行时覆盖审计区分站点解析器、keyword legacy generic fallback 和真正缺失的可执行解析规则；另独立输出缺少站点分页证据的引擎 ID。
- 进一步修正上传缺口分类：只有 reverse + mode=url + 无上传规则才计为可执行上传缺口；reverse + mode=assist 单独列为人工辅助边界，避免把有意禁用的手动入口当成程序缺陷。
- 支线 PR #51；合并检查点 80b2fb4683926dd913bfc27a3605686be127f60d；解析器审计增强提交 27f314b62586f0b6933ee88626d98cd41144453b；后续分类修订 08b702ec50ccd8a0c687321022ac6ab741eed7b2。

### B｜图库→学习台来源身份交接

- 新增来源详情页 URL 变化、预览图片 URL 变化、图库任务 createdAt 变化三个失败反例。
- 旧引擎身份反例继续保留；上述情况均不得再次打开学习器。
- 支线 PR #52；合并检查点 6ed9f50c6bdcea574771672f66b2749cc5426ff1。

### C｜统一管理器研究专用项隔离

- 新增 10 个 API、AI 与移动端研究专用记录隔离测试。
- 断言研究专用记录不进入 144 项管理器、不进入 40 个待核验候选、不进入正式执行器。
- 支线 PR #53；合并检查点 819511fbb856129e999095c41f31c48f5f305d。

### 支线 Actions 回归结果

- A：Run 46599853476，Job 142478040161，62/62 步骤成功；运行时审计、Playwright DOM 和精确 TEST ZIP 构建步骤均通过。
- B：Run 46599614937，Job 142477232671，62/62 步骤成功；图库→学习台来源交接 DOM 回归 14/14，通过模拟存储/权限，不代表 Windows Chrome 实机。
- C：Run 46599619350，Job 142477246720，62/62 步骤成功；40 候选证据边界测试 24/24，10 项研究专用隔离断言通过。
- 三个支线均使用完整 M-144 工作流；支线 Actions 成功不替代三支线合并后的最终集成回归。

### 当前仍未关闭的门禁

- 104 个正式引擎 liveVerified 仍为 0/104。47 个入口只读导航可达仅证明 GET/DOM 可达，不代表图片上传、关键词提交、结果采集或分页通过。
- 27 个 keyword/design 引擎仍依赖 legacy generic result fallback；它不是逐站解析器证据，需继续按站点补齐真实结果契约。
- 47 个正式引擎缺少明确站点分页证据；legacy-guarded 是保守策略，不是分页已验收。
- 3 个 reverse/assist 入口无自动上传规则是人工辅助边界，不应强行自动化。
- 40 个候选仍为 pending-review、disabled、non-executable；Copyseeker/Getty 等页面正文受限的证据仍需人工复核。
- BUG-22 台账仍是 20 项本地 PASS、007/014 PARTIAL，所有真实宿主门禁 OPEN。
- Windows Chrome MV3 实机、三家 API 真实账号/许可/请求响应、原图权威认证及三轮独立审查仍未完成。
- 后续提交 08b702ec 对 reverse/assist 与 reverse/url 上传缺口进行进一步分类，尚未在支线 62 步完整 Actions 中获得独立回执；须纳入下一次集成回归。

### 发布状态

三条支线仅合并到 M-144 集成分支；PR #48 仍保持 Open，未合并至 dev。没有生成正式发布包，不得将临时 TEST ZIP、静态审计或模拟 DOM 测试称为 Windows Chrome 实机验收。
### D｜反搜结果页路由负向门禁（第二轮新增）

- 在生产 collectImagesFromTab 离线 DOM 回归中增加 Google Lens、Yandex Images、Pinterest Lens、Lenso 四类首页反例；首页 Logo、推广图或普通站点图片不得被误识别为搜索结果。
- 支线 PR #54；合并检查点 3a7fb99cbe8729cbcd79ab10f63ba5ccd4e51cca。
- Actions Run 46600743251，Job 142481040792，62/62 步骤成功；结果解析 DOM 回归 10/10，新增四个负向路由断言全部通过。
- 构建回执仍为 TEST-ONLY：Manifest 4.0.0.25，195 个运行文件，ZIP SHA-256 fb7791e1b05cf66d69ce430444b9cdd9aea2b6d7afd705fe709a4f0fb1bfb0bf；未发布。

- D 支线只证明离线 DOM 反例门禁有效，不证明四家网站的实时上传、登录态、提交、结果采集或分页已通过。
### E｜104 引擎审计缺口语义校准（第二轮新增）

- 将 reverse + mode=url 的真实可执行上传缺口，与 reverse + mode=assist 的人工辅助入口分开统计。
- 新增断言：URL-mode reverse 缺少上传规则必须为 0；三个 assist 入口 yandex-ge、znzmo-visual、jjkjnet-visual 单独列示，不误报为自动上传缺陷。
- 结果解析缺口区分直接/家族规则、legacy generic fallback 与真正缺失；分页安全回退与站点分页证据缺失分开统计。
- 审计实跑：reverseUploadRuleMissing=0；reverseAssistWithoutUploadRule=3；executableResultRuleMissing=0；genericResultFallbackOnly=27；paginationEvidenceMissing=47；liveVerified 仍为 0/104。
- 27 个 generic fallback 不是站点专用解析器，也不算逐站通过；47 个分页证据缺失仍需按站点核验。保守 legacy-guarded 策略不等于分页验收。
- 支线 PR #55；合并检查点 a863e0981c5d00d158b2a8607132601b429187bc。
- Actions Run 46601185459，Job 142482497908，62/62 步骤成功。审计断言通过；结果页负向 DOM 回归 10/10；构建 4.0.0.25 TEST-ONLY 包通过精确回读。
- 本次 TEST ZIP SHA-256：b44174c2e8f892483d710e50df4b34d094c69a3f7ee46ef0f0c300f20394ffc3；source commit c5ca7b9dce47f7366cbd2b1ca4695ddc66bfff1d；未发布。

## 本批次内追加收束｜统一人工交接回执 v2（2026-12-03）

### 源码改动
- 统一协议升级为 `jingsou-manual-handoff-2`，由 MV3 worker 从唯一注册表创建并回传完整的人工交接 envelope；管理器、全球视觉搜索实验室和 Kagi 独立实验页不再只依赖各自本地说明判断交接成功。
- 三个界面统一调用 `JingSouManualHandoff.readReceipt()` 验证 worker 回执：候选 ID、交接状态、已打开标签页 ID、审计写入状态、HTTPS 官网/证据地址，以及 MANUAL_ONLY、用户手势、正式执行器不可执行和自动上传/提交/采集全部为 false。
- 统一将可核验的格式、文件大小和像素限制显示在交接结果中；未有官方数值依据时明确显示“官方资料未给出可核验的数值上传限制”，不自行填入默认上限。
- `normalizeLimits()` 对允许字段、正整数、格式列表、重复格式及未知字段 fail closed；交接候选必须是 pendingCandidates 中唯一且与注册表 get() 同一对象的 manual 候选，防止目录外同 ID 对象替换。
- MV3 worker 回执现在同时返回只读 handoff envelope；仍只打开已登记官网，不上传、不提交、不采集。审计失败通过 auditSaved=false 单独回报，不伪装成交接留痕成功。

### 新增/加强回归
- `tests/manual-handoff-contract.cjs`：增加 v2 schema、候选身份对象一致性、上传限制规范化、非法字段/格式/数值及限制展示断言。
- `tests/manual-handoff-runtime.cjs`：增加 worker 回传 envelope、候选身份篡改、自动动作标志篡改和管理器消费回执断言。
- `tests/v4-workspace-integration.cjs`：要求设置管理器、视觉实验室及 Kagi 独立实验页统一消费同一版本回执与限制格式化器。
- 本地隔离执行：`manual-handoff-contract.cjs` 通过；`manual-handoff-runtime.cjs` 的 6 组后台/管理器检查通过；共享协议文件、抽取的后台交接函数及管理器交接函数语法检查通过。该回放不等于完整仓库 CI 或 Windows Chrome 原生消息通道验收。

### 仍未关闭
- 最新完整 M-144 Push/PR workflow 仍在 Job steps 之前失败；GitHub job 的 `runner_id=0`、`steps=[]`，本次源码未在 Hosted Runner 执行，标记 `ENVIRONMENT_BLOCKED / NOT_RUN`。
- 本地回放未覆盖 Chrome 原生 MV3 消息、真实标签页打开、扩展安装后权限和用户手势；这些仍需 Windows Chrome 实机。
- 本轮不改变 40 个候选的禁用状态，不将 manual 候选放入正式 104 引擎 dispatcher，不合并、不打包、不发布。

### 注册表模式数量纠错
- 当前 50 条候选源目录按模式计数：manual 22、semantic 4、research 21、explicit-post 1、api-offline 2；合计 50。早期记录的 manual 21 / research 23 合计误差已在本记录上方更正。

## 2026-12-06｜整改闭环执行补充

本节仅补充此前未明确的执行要求，不重复本报告已有的批次、验收和发布门禁：

- **发现问题即整改：** 直接定位根因、修改对应源码，补充最小失败反例；修复后立即重跑相关测试，并继续跨模块回归。不得只新增缺陷编号、台账或整改计划来代替修复。
- **连续推进：** 继续在 PR #48 当前集成分支和同一大型批次内推进；一个模块失败时隔离其阻断，其他可执行支线继续，不把源码整改、交叉审查和回归拆成逐项确认节点。
- **验收边界：** 自动化结果只说明对应自动化用例的执行结果。真实网站的上传、提交、结果采集、分页及恢复，和 Windows Chrome 实机操作，必须分别取得实际证据；不得把自动化 PASS 写成真实网站或实机 PASS。
- **报告用途：** 缺陷记录用于追踪根因、修复和证据，不作为整改完成的替代品。已修复项保留原记录及回归证据，不重复建项；失败项记录阻断原因后继续推进可执行工作。

## 2026-12-06｜问题编号与报告去重补充

仅补充前文尚未明确的编号与失败项归档口径；其他执行要求沿用本报告及会话执行规则，不重复抄写：

- **编号按根因唯一：** 同一根因造成的多个表现或重复反馈，合并到一个正式问题编号；其他表现作为该编号下的复现条件/关联记录，不另建编号。
- **历史关联优先：** 新反馈先关联既有问题及历史证据。同根因沿用原编号，不重复整改；表现相似但根因不同，分别保留独立编号。
- **失败项可继续追踪：** 未解决或受阻项目保留原编号，并明确记录已确认的失败原因、具体阻断条件和下一步处理方法；证据不足或未完成对应验收的项目不得标记 PASS。

## 2026-12-06｜大型批次并行审查与统一收束补充

本节只补充现有报告尚未明确的批次组织与收束门禁；发现问题直接修复、局部故障隔离等既有要求沿用前文，不重复抄写。

- **多支线并行：** 同一大型批次内，多条源码支线同时开展排查、实现与整改；共享接口和测试契约，阶段性协调，避免长期分叉。
- **审查与回归同批完成：** 交叉审查、穷举测试、二分定位、故障注入及跨模块回归，均属于当前大型批次的内部工作，不拆成多个开发批次或逐项确认节点。
- **统一收束后再进入下一批次：** 修复本批次发现且可处理的问题，复核所有整改项，完成最终跨模块回归并记录失败反例与验收证据；只有本批次收束完成后，才启动下一大型批次。仍受外部环境阻断的项目必须保留阻断证据和后续处理条件，不得虚报通过或以登记代替整改。

