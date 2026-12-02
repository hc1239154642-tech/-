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



## 第四批探测排期（本轮 CI）

在第三批 Startpage、Dogpile、Qwant、Oscobo、Gibiru 探测结果尚未完成回执前，按当前静态缺口目录继续排队下一组五个仍使用通用解析回退的正式关键词站点：

- Swisscows（`swisscows`）
- Yahoo 台湾（`yahoo-tw`）
- Leptons SearXNG（`searxng-leptons`）
- PaulGo（`paulgo`）
- Naver（`naver`）

第四批与第三批串行执行，均只做公开 GET + 初始 DOM 读取；目标生成器必须确认这些 ID 仍属于正式 keyword 类且当前没有站点专用 parser。探测失败按 BLOCKED/INCOMPLETE 保留，不增加 parser，不修改 liveVerified 或分页验收状态。



## 第三批探测回执（CI Run #1186 / 2026-12-02）

| 站点 | HTTP/状态 | DOM 观察 | 结论 |
|---|---|---|---|
| Startpage | 200 / RESULT_SURFACE_REACHED | 最终跳转至 `cdn.startpage.com/sp/cdn/error-pages/blocked.html`；无结果卡 | 页面可达但被站点拦截，不适配 |
| Dogpile | 200 / RESULT_SURFACE_REACHED | 3 张可见图、14 个链接；多个通用布局 class 同时包含图片和链接，无法唯一确定结果卡 | 仅候选结构，不生成 parser |
| Qwant | 200 / RESULT_SURFACE_REACHED | 2 张可见图、28 个链接；多个混合内容 class 候选，页面初始结构无法证明图片结果与来源一一对应 | 不生成 parser |
| Oscobo | 200 / RESULT_SURFACE_REACHED | 正文极短、无可见图片、无结果卡 | 空壳页面，不构成结果证据 |
| Gibiru | 200 / RESULT_SURFACE_REACHED | 1 张可见图、4 个链接；无图片+来源链接重复卡候选 | 不生成 parser |

**本批结果：** 5/5 HTTP 200，但 0/5 取得可唯一归属的结果卡证据；Dogpile、Qwant 的混合容器不能仅凭后代图片/链接数量升级为解析器。未新增 parser、未修改分页规则、liveVerified 仍为 0/104。

