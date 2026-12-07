# M152｜104 引擎结果解析与分页证据缺口清单

日期：2026-12-03  
基线：`bfd18f343f3471d26d8c720bb109f4f520987c6a`  
分支：`fix/144-unified-registry-ui-batch`  
PR：#48（Draft，未合并）

## 本轮只做证据边界收紧，不猜测站点规则

当前正式目录为 104 个引擎。静态审计必须继续明确区分：

- 结果解析器已接线：只说明代码有 parser，不等于真实页面 DOM 已验收。
- 通用关键词回退：只说明 legacy generic parser 可兜底，不等于站点专用采集能力。
- 分页策略：共享 legacy guard 或显式链接策略不等于该站点分页已验证。
- 实站验收：必须有该站当前页面、结果卡片、下一页/滚动行为、原始 URL 和复测证据。

## 24 个关键词结果通用解析回退

以下 24 个关键词引擎仍没有站点专用结果 parser，继续标记为 generic fallback，不提升为适配完成：

- DuckDuckGo 图片（`duckduckgo-images`）
- Flickr（`flickr`）
- Mungfali（`mungfali`）
- 小红书（`xiaohongshu`）
- 花瓣（`huaban`）
- 微信搜一搜（`wechat-search`）
- Yahoo 网页（`yahoo-web`）
- Startpage（`startpage`）
- Dogpile（`dogpile`）
- Qwant（`qwant`）
- Oscobo（`oscobo`）
- Gibiru（`gibiru`）
- Swisscows（`swisscows`）
- Yahoo 台湾（`yahoo-tw`）
- Leptons SearXNG（`searxng-leptons`）
- PaulGo（`paulgo`）
- Naver（`naver`）
- Yahoo 香港（`yahoo-hk`）
- 3D溜溜（`3d66`）
- 集简设计（`jjkjnet`）
- 知末 3D（`znzmo-3d`）
- 知末 SU（`znzmo-su`）
- 知末 CAD（`znzmo-cad`）
- 知末图片（`znzmo-picture`）

注意：Yandex Georgia 手动入口、链图云等非关键词模式的 legacy generic 情况不混入这 24 个关键词 parser 缺口；其手动/不可执行边界仍单独保留。

## 12 个分页规则声明缺少站点来源证据

以下记录存在 continuation 配置，但没有可核验的 HTTPS 站点分页来源 URL：

- Google 图片：`google-images`、`google-hk-images`、`google-jp-images`、`google-uk-images`、`google-de-images`、`google-fr-images`、`google-ca-images`、`google-au-images`
- SauceNAO：`saucenao`
- 知末 SU 按图搜索：`znzmo-visual`
- 集简上传搜图：`jjkjnet-visual`
- 搜狗识图：`sogou-visual`

已查到的官方资料仅能支持部分产品功能说明，不能证明镜搜运行时可采用何种分页动作：
- Google 官方图片搜索帮助说明相关图片浏览与结果筛选，但没有提供可直接作为站点分页契约的说明。
- SauceNAO 官方 Options/Info 页面说明搜索选项和图片使用行为，没有提供分页契约。
- 搜狗官方图片搜索帮助说明图片搜索及图片浏览常见问题；普通网页搜索帮助中的页脚分页说明不能直接外推为搜狗识图分页规则。
- 知末、集简的现有公开页面资料未形成足以核验分页 DOM/下一页行为的站点专用来源。

因此，这 12 个条目继续保留“声明存在但来源证据缺失”，不得补造 URL、不得从通用帮助文档推断 DOM selector，也不得据此启用滚动或点击分页。

## 88 个分页行为未声明站点规则

继续保留 unknown / legacy-guarded 状态。没有站点级样本时，不把共享策略写成站点能力。

## 本轮代码门禁

`tests/104-engine-runtime-coverage.cjs` 新增 12 个缺少分页来源证据的精确 ID 清单断言。后续新增来源必须有可复核的站点官方 URL；新增 selector / continuation 动作仍须另有真实 DOM 样本与行为复测。

## 验收边界

本轮静态规则审计不是 104 个站点的真实验收。当前历史本地回归记录为 104/104 静态覆盖、0/104 liveVerified；第四批 8 个站点只读探测曾被环境拦截，不能据此判断站点不可用。GitHub Actions 最近运行在 steps 之前终止，Job 无 steps / 无日志，故记录为 ENVIRONMENT_BLOCKED / NOT_RUN，不把它写成测试通过。

后续只在取得新样本后推进对应站点 parser；没有样本的站点保持 fallback，不以数量达标核销。
