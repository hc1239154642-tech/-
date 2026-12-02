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



## 第四批探测实施记录

第四批目标生成器、只读 DOM 探测器及安全契约已接入统一 CI，执行顺序位于 Dogpile/Qwant 二级结构核验之后。目标为 Swisscows、Yahoo 台湾、Leptons SearXNG、PaulGo、Naver。随后 CI Run #1259 已取得逐站回执，详见下方第四至第六批结果。



## 第五、六批探测排期（已接入 CI）

在第四批之后继续覆盖剩余 generic fallback 目录，仍只对正式 keyword 模式且没有站点专用 parser 的条目执行只读探测：

**第五批（5 个）**：DuckDuckGo Images（`duckduckgo-images`）、Flickr（`flickr`）、Yahoo 香港（`yahoo-hk`）、3D66（`3d66`）、集简（`jjkjnet`）。

**第六批（4 个）**：知末 3D（`znzmo-3d`）、知末 SU（`znzmo-su`）、知末 CAD（`znzmo-cad`）、知末图片（`znzmo-picture`）。

第五、六批已增加独立目标生成器、探测脚本、安全契约和 artifact 上传步骤。目标若已被上游登记为站点专用 parser，生成器会 fail-closed，阻止重复探测。任何批次都不自动写入 parser 或 liveVerified。



## 跨批次完整性门禁

新增 `tests/104-engine-keyword-probe-batch-integrity.cjs`，把 24 个 generic fallback ID 按批次合并校验：总数 24、无重复、与静态覆盖缺口精确一致，并确认每个目标仍为 `mode=keyword` 且解析规则仍缺失。

测试首轮发现 `3d66` 的 catalog category 是 `design`，但执行 mode 是 `keyword`。静态运行覆盖的 generic fallback 按执行模式分类，因此不能把 category 强制限制为 `keyword`。现已修正目标生成器和完整性测试：以 `mode=keyword` 为行为依据，保留 ID、HTTPS 和无 parser 门禁。Run #1252 的失败保留记录，Run #1259 负责复验。

同时增强分页审计：精确核对 88 个未声明站点级 continuation 的记录，以及 12 个虽声明 continuation 但没有来源 URL 的具体引擎 ID。

## 第四至第六批探测回执（CI Run #1259）\n\n### 第四批：Swisscows、Yahoo 台湾、Leptons SearXNG、PaulGo、Naver\n\n- Swisscows：HTTP 200；仅 1 个粗粒度容器候选，需二级核验。
- Yahoo 台湾：HTTP 500；阻断。
- Leptons SearXNG：HTTP 502；阻断。
- PaulGo：HTTP 200；发现 4 类重复候选容器，进入二级核验。
- Naver：HTTP 200；发现 7 类重复候选容器，进入二级核验。

### 第五批：DuckDuckGo Images、Flickr、Yahoo 香港、3D66、集简

- DuckDuckGo Images：HTTP 200，但最终跳转至 418 错误页；不是结果页。
- Flickr：HTTP 200；发现 3 类候选容器，进入二级核验。
- Yahoo 香港：HTTP 500；阻断。
- 3D66：HTTP 200，但无可见图片及结果卡；不适配。
- 集简：HTTP 404；阻断。

### 第六批：知末 3D、知末 SU、知末 CAD、知末图片

- 四个入口均 HTTP 403；本次环境下均阻断，不推断永久不可用，也不补造登录/上传规则。

**本轮判断：** 14 个站点均完成只读探测。Swisscows、PaulGo、Naver、Flickr 的粗粒度结果有进一步核验价值；其它站点暂不新增 parser。所有探测仍保持 `liveVerified=false`、`siteAdapterAcceptance=false`、`paginationEvidenceVerified=false`。

### 下一步二级结构核验

新增有界节点采样，针对 Swisscows、PaulGo、Naver、Flickr 的粗粒度候选选择器，逐节点记录图片/链接数量及脱敏来源路径；只公开 GET + 初始 DOM 读取，不点击、不滚动、不下载。只有节点样本能证明一条独立结果记录对应图片与来源链接，才评估建立 parser。



## Dogpile / Qwant 二级核验回执（CI Run #1259）

- Dogpile：HTTP 200；对 `.flex`、`.w-full`、`.flex-col`、`.relative` 的有限可见样本检查后，状态为 `NO_RESULT_CARD_EVIDENCE`。节点内图片/链接分布仍不能证明每个节点是一条独立搜索结果。
- Qwant：HTTP 200；候选类名 `.-w5ei`、`._6wOas` 等在当前样本中表现为 `HOME_OR_SHELL_ONLY`，没有稳定结果卡证据。

两站均不新增 parser，不更新结果规则，不改变 liveVerified / siteAdapterAcceptance / paginationEvidenceVerified。
