# M161｜第四批关键词结果页只读探测（2026-12-03）

## 1. 目标与冻结边界

基于 M148D 静态覆盖审计中仍使用 generic keyword parser fallback 的 24 个正式关键词引擎，继续第四批五站只读结构探测：

| engineId | 站点 | 当前正式模板 |
|---|---|---|
| `swisscows` | Swisscows | `https://swisscows.com/en/web?query={query}` |
| `yahoo-tw` | Yahoo 台湾 | `https://tw.search.yahoo.com/search?p={query}` |
| `searxng-leptons` | Leptons SearXNG | `https://search.leptons.xyz/searxng/search?q={query}` |
| `paulgo` | PaulGo | `https://paulgo.io/search?q={query}` |
| `naver` | Naver | `https://search.naver.com/search.naver?where=nexearch&query={query}` |

以上仅是当前目录中已登记的关键词 URL 模板，不代表本轮确认模板有效，也不代表任何站点图片结果解析已通过。

## 2. 来源级背景与不确定性

- Swisscows 官方网站说明其为自有索引的网页搜索服务；官方帮助页介绍网页搜索运算符。公开资料没有证明当前网页默认结果页必然包含稳定的图片+来源卡片结构。
  - https://swisscows.com/en
  - https://support.swisscows.com/swisscows-search/
- Yahoo 台湾官方帮助说明搜索结果可通过网页、图片、影片、新闻等筛选类别缩小范围。当前注册模板是默认网页搜索，不代表已经进入图片筛选结果页。
  - https://tw.help.yahoo.com/kb/SLN2206.html
- Leptons 是公开 SearXNG 实例入口，不将其解释为 SearXNG 官方托管服务或稳定 SLA。SearXNG 官方文档说明 `/search` 可接受 GET 查询参数；JSON/CSV/RSS 格式是否开放由实例配置决定，不得推断该实例允许 API/JSON 输出。
  - https://search.leptons.xyz/
  - https://docs.searxng.org/dev/search_api
- PaulGo 当前页面自我标识为 SearXNG 实例；不能把其运行时结果、可用性或配置推定为所有 SearXNG 实例通用。
  - https://paulgo.io/
- Naver 官方搜索指南说明其整合搜索包含博客、咖啡馆、图片、视频等结果区域；当前模板的默认整合搜索页不等于图片结果页已确认。
  - https://help.naver.com/service/5626/contents/19010?osType=COMMONOS
  - https://www.navercorp.com/service/search

## 3. 探测方式

复用现有 `tests/104-engine-keyword-result-probe.py`，新增可配置的 `JING_SOU_KEYWORD_PROBE_EXPECTED_IDS`，不复制第二套探测器。

- 每站一次公开 HTTPS GET，统一中性关键词 `landscape architecture`。
- 只读取初始页面可见图片、可见链接、重复 class、候选结果卡及分页控件。
- 只记录去除 query/hash 的 origin+path，不保存页面 HTML、Cookie、Storage 或完整查询 URL。
- 不点击、不滚动、不登录、不上传、不提交、不下载。
- `HTTP 200` 不等于结果页；挑战页、首页壳、无图片卡、无来源链接分别分类。
- 候选节点只作为结构线索。必须证明独立卡片节点稳定包含图片与来源链接，并经二级样本核验，才允许进入 parser 适配。
- 本轮不改 `liveVerified`、`siteAdapterAcceptance`、分页证据或 Windows Chrome host acceptance。

## 4. 新增源码与 CI 接线

- `tests/104-engine-keyword-result-probe-round4-targets.cjs`：锁定五个 engineId、keyword mode/category、HTTPS、无凭据/端口/fragment。
- `tests/104-engine-keyword-result-probe-round4-contract.cjs`：检查目标 ID、URL 和探测器只读边界。
- `tests/104-engine-keyword-result-probe.py`：保持第三批默认目标不变；允许 CI 通过环境变量传入第四批五个 ID。
- `.github/workflows/jingsou-m144-regression.yml`：新增 M161 独立探测步骤、独立摘要与 artifact；探测失败标记 BLOCKED/INCOMPLETE，不阻断后续主回归，也不升级适配状态。

## 5. 退出条件

1. CI 必须实际运行并产生五站逐站 artifact；job 未启动或 artifact 缺失记 `NOT_RUN / ENVIRONMENT_BLOCKED`。
2. 对每站记录 HTTP、最终 origin/path、可见图片/链接、挑战/登录信号和候选卡片结构。
3. 只有结构证据达到“每条结果的图片与外部来源链接可唯一关联”，才建立二级样本探测。
4. 只有二级样本证明卡片身份、图片 URL、来源链接和去重规则稳定后，才编写专用 parser。
5. 分页必须另有下一页控件及翻页后新结果回执；初始页面分页按钮不构成通过。

## 6. 当前发布边界

- 104/104 正式引擎 `liveVerified=false`。
- 104/104 Windows Chrome `hostAcceptance=OPEN`。
- 104 引擎执行矩阵中 47/104 仅有只读公开入口 GET 可达证据；57/104 尚未探测。
- 104/104 Windows Chrome 上传、站点接收、结果解析和分页仍为 `NOT_RUN`。
- 本批只扩充只读探测，不新增正式 parser，不把公开入口或 HTTP 200 认定为适配完成。

本文件为 M161 探测计划与代码接线记录。最终逐站结论必须以对应精确 commit 的 CI artifact 为准。


## 7. 精确提交与 CI 回执（2026-12-03）

- 探测脚本、目标生成器、契约测试和 workflow 接线已提交到集成分支，当前记录提交：`c47aa6f264948a1c37fda6f3dddccbb4db827ea1`。
- Push M153 Focused Run：`47032138747`。
- Push M-144 Registry/UI Run：`47032138763`。
- 两个 Job 均 job-level failure，GitHub 返回 `steps=null`、`logs_url=null`；没有进入 Checkout、Node、Playwright 或本批探测步骤。
- 因此本批目标生成器契约、只读 DOM 探测和完整回归均为 `NOT_RUN / ENVIRONMENT_BLOCKED`。没有五站 artifact，不能报告 HTTP 或 DOM 探测结果。
- 没有执行盲目重复重试；之前同类 job startup failure 多次没有步骤和日志，继续转向源码核对和独立支线。

当前结论：M161 已完成源码与 CI 接线，未完成运行时探测；没有新增 parser、没有改变任何引擎 live/host 状态。


### 2026-12-03 补充｜精确目标 allowlist 与最新回执

- 第四批目标生成器进一步锁定每个 engineId 的精确 hostname、pathname 和 query 参数名，防止注册模板变更后探测请求静默转向其他 HTTPS 域名或路径。
- 新增 M159 只读人工授权边界反例：target origin 不一致、标签仍在 loading、grant pageUrl 带查询串、history documentId / expiry 不匹配、授权时间在未来及错误 expiry 均必须 fail closed。
- 最新精确源码提交：`b521b3c8a50e82f77bd2e8385ec2db390a04b6fc`。
- 最新 Push runs：M153 `47032436758`、M-144 `47032436931`；两个 Job 再次 job-level failure，`steps=null`、`logs_url=null`。本批 Node/Playwright 探测仍为 `NOT_RUN / ENVIRONMENT_BLOCKED`，没有 artifact。
