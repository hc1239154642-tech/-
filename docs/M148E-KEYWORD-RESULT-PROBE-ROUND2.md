# M148 Round 3 — 第二批关键词结果页只读探测

## 目标

基于 2026-12-02 的 104 引擎静态运行覆盖报告，24 个正式关键词引擎仍使用通用结果解析回退。本批次选取下一组五个站点：

- Mungfali（`mungfali`）
- 小红书（`xiaohongshu`）
- 花瓣（`huaban`）
- 微信搜一搜（`wechat-search`）
- Yahoo 网页（`yahoo-web`）

## 探测边界

- 每站只发起一次公开 HTTPS GET 搜索页导航。
- 只读取初始 DOM 的可见图片、链接、重复 class 候选、结果卡候选及分页控件候选。
- 不点击、不滚动、不登录、不上传、不提交、不采集结果详情、不下载图片。
- 记录页面状态、HTTP 状态、挑战/登录信号；失败时不保存查询串或页面 HTML。
- 本批产物只作为站点规则研究样本，不自动生成 parser，不修改 `liveVerified`、`siteAdapterAcceptance` 或分页验收状态。

## 验收门槛

1. 目标 ID 与正式引擎目录一一匹配，模式为 keyword，URL 为 HTTPS。
2. CI 只读探测产出逐站结构证据；BLOCKED/超时必须保留为阻断，不得猜测选择器。
3. 只有取得稳定的图片与来源链接共同结构，并通过独立样本核对，才可进入下一批 parser 适配。
4. 分页候选只记观察，不自动推定真实下一页机制。
5. 所有 104 个 Windows Chrome 宿主验收状态继续 OPEN。

本批次不代表五站适配通过，也不代表 24 个通用回退缺口已经关闭。


## 第二批探测回执（CI Run #1176 / 2026-12-02）

只读 GET/DOM 探测结果：

| 站点 | HTTP/状态 | 可见 DOM 观察 | 结论 |
|---|---|---|---|
| Mungfali | 403 / HTTP_ERROR | 无可见图片、链接或结果卡 | 环境/站点阻断；不猜测适配器 |
| 小红书 | 200 / RESULT_SURFACE_REACHED | 2 张可见图片、7 个链接；没有满足图片+来源链接的重复结果卡候选 | 只到达页面壳层，未取得可用解析证据 |
| 花瓣 | 405 / HTTP_ERROR | 3 张图片、1 个链接，但 HTTP 方法被拒绝 | 阻断，不改用未证实接口 |
| 微信搜一搜 | 200 / RESULT_SURFACE_REACHED | 页面正文、图片、链接均为 0 | 空页面，不构成结果页证据 |
| Yahoo 网页 | 500 / HTTP_ERROR | 无有效 DOM 结果 | 服务端错误，保持阻断 |

**本批结果：** 2/5 只读导航返回 200，0/5 取得可接入的结果卡结构；未新增 parser、未改变任何 liveVerified / siteAdapterAcceptance / paginationEvidenceVerified 状态。

## 第三批探测排期

下一批五个通用关键词回退站点：Startpage、Dogpile、Qwant、Oscobo、Gibiru。继续采用公开 GET + 初始 DOM 只读检查，不做登录、点击、上传、提交、滚动或下载。


## CI Run #1176 最终回执

- Workflow Run：`46872630644`，93/93 steps PASS。
- 40 候选证据边界、144 注册表、104 矩阵、书签筛选/派发、学习器、图片证据、22 项 BUG 本地台账、全部 DOM 回归及归档身份构建均通过。
- 47 个入口只读探测步骤完成并上传 artifact；此步骤完成只表示探测流程完成，逐站 HTTP 状态仍须读 artifact。
- 第二批五站只读探测步骤完成并上传 artifact；逐站结果为 2 个 HTTP 200、3 个 HTTP 错误，0 个站点取得可接入结果卡。
- exact-commit TEST ZIP 构建及 archive identity 检查通过；该 ZIP 是 CI TEST artifact，不是 Windows Chrome 实机验收，也不是正式发布包。


## 第三批探测回执（CI Run #1186 / 2026-12-02）

| 站点 | HTTP/状态 | DOM 观察 | 结论 |
|---|---|---|---|
| Startpage | 200 / RESULT_SURFACE_REACHED | 最终路径落在 `cdn.startpage.com/.../blocked.html` | 200 是阻断页，不是搜索结果 |
| Dogpile | 200 / RESULT_SURFACE_REACHED | `.flex`、`.w-full`、`.flex-col`、`.relative` 等候选节点同时包含图片和链接 | 可能含结果卡，但 utility class 过宽，必须逐节点核验 |
| Qwant | 200 / RESULT_SURFACE_REACHED | `.-w5ei`、`._6wOas` 等候选节点同时包含图片和链接 | 可能含结果卡，但 class 哈希化且候选混杂，必须逐节点核验 |
| Oscobo | 200 / RESULT_SURFACE_REACHED | 0 张可见图片、6 个链接 | 无图片结果卡证据 |
| Gibiru | 200 / RESULT_SURFACE_REACHED | 1 张可见图片、4 个链接 | 不足以证明重复结果卡结构 |

**本批结果：** 5/5 返回 HTTP 200，但 0/5 可直接接入 parser。Startpage 是明确阻断页；Dogpile/Qwant 只进入二级结构核验，不因“候选 class 同时有图片和链接”直接认定为结果卡。无站点被标记 liveVerified 或 siteAdapterAcceptance。

## Dogpile / Qwant 二级结构核验

新增 `tests/104-engine-keyword-card-detail-targets.cjs`、`tests/104-engine-keyword-card-detail-probe.py` 与安全契约测试。对上一轮观察到的候选 class 进行有限可见节点采样，记录节点层级、图片/链接数量及脱敏后的来源路径；允许 1.2 秒静态等待 SPA hydration，不执行任何点击或滚动。只有二级样本能证明每个独立节点对应一条完整图片+来源记录，才进入 parser 实现。

## 第四批候选

下一批优先：Swisscows、Yahoo 台湾、Leptons SearXNG、PaulGo、Naver。仍按只读 GET/DOM 探测推进。


## 第四批探测｜Swisscows、Yahoo 台湾、Leptons SearXNG、PaulGo、Naver（2026-12-03）

### 本轮源码工作
- 新增 `tests/104-engine-keyword-result-probe-next-targets.cjs`：从正式 `ENGINE_CATALOG` 生成五个准确目标，校验 ID、keyword 分类、HTTPS、无凭据及无 fragment。
- 新增只读 Playwright 探测 `tests/104-engine-keyword-result-probe-next.py`：每站单次公开 GET，最多并发 2 个，只读取初始可见 DOM、重复 class 候选、图片/链接计数及分页候选；不点击、不滚动、不登录、不上传、不提交、不下载、不保存 HTML，不提升任何站点验收状态。
- 新增 Node 探测安全契约与 Python 分类边界测试，并接入 M-144 workflow。
- 最终地址只保留 HTTP(S) origin + path，剥离查询、fragment；拒绝非 HTTP(S) 和 URL 内嵌凭据。
- 新增可选 `PLAYWRIGHT_CHROMIUM_EXECUTABLE`，只用于明确指定本地 Chromium；CI 默认仍使用 Playwright 管理的 Chromium。
- 新增导航错误分类：区分 `ENVIRONMENT_BLOCKED`、`NAVIGATION_TIMEOUT`、`NAVIGATION_ERROR`，避免把本地策略阻断误报成站点 HTTP 错误。

### 本地真实浏览器执行回执
- 使用 Playwright + 系统 Chromium 对五个目标实际发起导航。
- 五站全部返回浏览器错误码 `ERR_BLOCKED_BY_ADMINISTRATOR`，统一记录为 `ENVIRONMENT_BLOCKED`（5/5）；没有取得任何站点 HTTP 回执或 DOM。
- 这只证明当前本地执行环境禁止浏览器网络访问，**不证明五个网站自身不可达**，也不构成站点适配失败或通过。
- 本地隔离测试：目标生成器/安全契约通过；Python 分类边界通过；两个 Python 文件 `py_compile` 通过。目标生成器的本地运行使用从当前正式目录核对的五条记录 fixture，不冒充完整仓库 CI。
- 机器可读回执：`docs/evidence/M148-R3-FOURTH-KEYWORD-PROBE-LOCAL-2026-12-03.json`。

### CI 环境状态
- Push Run `47060809278`、PR Run `47060813176` 均在 Job 创建/步骤阶段之前失败；`steps=[]`、`logs_url=null`，本轮新增测试没有在 Actions 中执行。
- 当前状态：新增源码已提交；本地隔离测试通过；真实站点 DOM 探测被本地浏览器网络策略阻断；Actions 为 `ENVIRONMENT_BLOCKED / NOT_RUN`。
- 不新增 parser、不改变 `liveVerified`、`siteAdapterAcceptance` 或分页验收状态。必须在允许网络的 Runner/Windows Chrome 环境重新执行后，才可决定是否进入 parser 适配。


### 第四批第二轮对抗审查｜请求目标注入与 URL 安全（2026-12-03）

- 交叉审查发现：只检查五个目标 ID，不足以阻止被篡改的 targets JSON 将请求重定向到非预期站点。
- 已在 Playwright 导航前新增五个正式引擎的精确 host/path allowlist；必须 HTTPS、精确 origin/path、无凭据、无端口、无 fragment、保留查询参数；未知 ID、重复 ID、错误数量、非对象/非数组、任一字段漂移均 fail closed。
- 增加反例：HTTP 降级、恶意 host、userinfo 凭据、fragment、path/origin 篡改、重复 ID、错误 payload 形状。
- 本地目标/安全契约、分类边界和 Python 编译复测通过；本地真实浏览器仍为 5/5 ENVIRONMENT_BLOCKED，错误码均为 ERR_BLOCKED_BY_ADMINISTRATOR。
- 最新精确 HEAD 的 Actions 仍在 Job steps 前失败；没有把本地通过冒充 CI PASS。报告文件已更新为第二轮复测回执。


### 第四批第三轮审查｜中性查询与目标参数防篡改（2026-12-03）

- 再次审查发现仅锁定 host/path 仍允许篡改查询词；已新增每站精确查询参数 allowlist，统一只允许中性查询词 landscape architecture，并校验参数名称、值和数量。
- Naver 额外锁定 where=nexearch；Swisscows/Yahoo Taiwan/Leptons/PaulGo 分别锁定 query/p/q/q 参数。
- 新增私密查询词注入、额外参数注入反例；本地 Node 目标/安全契约、Python 分类与目标 payload 穷举测试通过，Python 编译通过。
- 使用通过 allowlist 的最终 payload 再次运行本地 Playwright；5/5 仍被当前执行环境 ERR_BLOCKED_BY_ADMINISTRATOR 拦截，未到达站点，未取得 HTTP/DOM，不作站点可达性判断。
- 本轮证据 JSON 已更新至最终复测时间；CI 仍未创建 job steps。


### 第四批第四轮审查｜重定向目标与探测载荷封闭（2026-12-03）

- 第三轮已锁定初始 HTTPS host/path/query，但仍需防止供应商响应将浏览器重定向至未审查的第三方域名后继续读取其 DOM。
- 新增最终导航 host 校验：只允许回到该引擎对应的精确 HTTPS host；跨 host、降级 HTTP、userinfo 凭据均标记 UNEXPECTED_REDIRECT，立即跳过 DOM 读取。
- targets JSON 现在必须是五条精确字段对象（id/name/url/origin/path），不允许附加未审查字段、重复 ID 或字段形状漂移。
- 增加 host 允许/拒绝边界测试和“重定向拒绝必须早于 DOM 读取”的顺序断言；不改变任何站点可达性或 liveVerified 状态。


## 关键词通用回退剩余站点并入同一轮综合探测（2026-12-03）

将第四批五站与剩余三个通用关键词站合并为一次 8 站只读探测，不另立 M 子批次：
- Swisscows、Yahoo 台湾、Leptons SearXNG、PaulGo、Naver
- DuckDuckGo Images、Flickr、Yahoo 香港

目标仍从正式 `ENGINE_CATALOG` 生成；每站固定中性查询，严格校验 host/path/query；最终重定向必须留在该站点精确 HTTPS host，离站立即跳过 DOM。探测仍不点击、不滚动、不登录、不上传、不提交、不下载，不提升 parser 或分页验收状态。


### 综合八站本地导航回执（2026-12-03）

- 本地使用 Playwright + 系统 Chromium 对合并后的 8 个正式引擎模板发起导航：Swisscows、Yahoo 台湾、Leptons SearXNG、PaulGo、Naver、DuckDuckGo Images、Flickr、Yahoo 香港。
- 8/8 均在浏览器导航层返回 `ERR_BLOCKED_BY_ADMINISTRATOR`，分类为 `ENVIRONMENT_BLOCKED`；没有取得 HTTP 状态、最终 URL 或 DOM。
- 这是当前本地浏览器执行环境阻断，不是 8 个网站不可达的结论。不得新增 parser，不得将 8 个状态改为 PASS。
- 本地目标生成/分类测试使用从当前生产目录逐条核对的 8 条正式引擎模板 fixture；目标生成器/静态契约、Python 分类边界及 py_compile 均通过。完整仓库 CI 仍因 GitHub Hosted Runner 未分配而 NOT_RUN。
- 机器可读记录：`docs/evidence/M148-R3-FOURTH-KEYWORD-PROBE-LOCAL-2026-12-03.json`。所有 liveVerified、siteAdapterAcceptance、paginationEvidenceVerified 均为 false。


## 2026-12-03｜百度图片关键词解析与反搜旧分支隔离

- 复核发现 `baidu-images` 的新关键词结果解析分支之后，旧 `rule.parser === "baidu"` 分支仍会对同一页面再次执行，可能重复写入结果，并绕过新分支要求的来源页面 URL 校验。
- 新关键词分支现在同时要求 `engineId === "baidu-images"`、精确主机 `image.baidu.com` 以及 `/search/index` 路径。
- 旧分支现在只允许 `engineId === "baidu"`（百度识图人工辅助入口），并要求真实预览图与通过 `publisherPageUrl` 校验的来源页面同时存在；图片直链、缺来源卡片不再进入图库。
- 扩展 `tests/104-engine-keyword-result-adapter-evidence.cjs`，锁定两条解析分支的 ID 隔离及旧分支来源门禁。
- 本修复只解决解析分支重叠与来源完整性，不代表百度关键词/反搜真实网站采集通过；`liveVerified` 和 Windows Chrome 宿主验收状态保持不变。


## M153｜第四批候选的二级结构核验（2026-12-04）

从 CI Run 47318403908 的真实 artifact 回读八站结果：
- Swisscows：HTTP 200，`.container`、`.content` 有重复图片/链接候选。
- Naver：HTTP 200，`.sds-comps-vertical-layout`、`.sds-comps-image`、`.item` 候选较多，但混合布局。
- Flickr：HTTP 200 但出现 authSignal，本轮不继续解析。
- PaulGo：HTTP 200，无结果卡候选。
- DuckDuckGo Images：HTTP 200，但最终落入 `/static-pages/home-error/418.html`。
- Yahoo 台湾、Yahoo 香港：HTTP 500；Leptons SearXNG：HTTP 502。
- 8/8 的 liveVerified、siteAdapterAcceptance、paginationEvidenceVerified 均为 false。

本轮新增 Swisscows / Naver 二级只读 DOM 采样器，使用初轮真实观察到的 selector，不新增猜测 selector。每站只访问正式目录生成的精确 HTTPS 查询地址，只允许该站同源 GET，拒绝跨主机、非 GET、凭据、端口和重定向离站；最多采样每 selector 8 个可见节点，只保留结构计数、短属性和脱敏路径，不保存 HTML，不交互。
新增目标契约、host/path/query/selector allowlist、请求方法与重定向负向测试，并接入 M-144 workflow。Flickr 因初轮 authSignal 不纳入本轮二级探测。
本轮不实现 parser、不修改分页策略、不提升任何 live/host acceptance。只有二级样本能证明一张图与唯一来源页面在同一稳定卡片内一一对应，并经独立样本复核，才进入站点 parser 适配。
