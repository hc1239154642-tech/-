# M-144｜40 个候选引擎来源证据分级审计（2026-11-30）

## 审计口径

本清单只评估候选记录所引用来源的身份与其能支持的能力范围，不把“官网有页面”视为“浏览器适配通过”，不把第三方聚合工具支持某个平台视为该平台原生开放接口。

所有 40 个待核验候选继续保持：
- registryStatus = pending-review
- enabled = false
- executable = false
- hostVerified = false
- collectionVerified = false

## 来源分级

| 来源类型 | 数量 | 含义 |
|---|---:|---|
| provider-doc | 33 | 候选服务/产品自身的官方文档、帮助中心或官方页面 |
| mobile-doc | 7 | 官方来源只证明移动 App 能力，不能推定桌面网页上传 |
| community-list | 0 | 已无仅依赖第三方聚合列表的普通候选 |
| 合计 | 40 | 全部仍待真实宿主验证 |

## 需要特别保留的边界

### 官方移动端证据（7）

- Etsy：官方 2022 产品公告确认 iOS App 上传/拍摄图片进行 Etsy 市集内视觉相似搜索；该公告不证明当前 Android 或桌面网页入口。
- eBay：官方 App 页面确认 Search with pics；只按移动端能力登记，不推断桌面网页上传。
- AliExpress：官方 Google Play 应用列表明确列出 Visual search by photo；仅证明移动 App 能力。
- 淘宝：Alibaba Group 官方年报说明 Taobao App 搜索支持上传照片及扫描二维码/条码；仅证明移动 App 能力。
- 1688：官方 Google Play 应用列表明确列出图片搜索；仅证明移动 App 能力。
- Amazon：官方 Amazon Lens 资料确认 Amazon Shopping App 可从相册上传图片查找 Amazon 商品；不推断桌面网页入口。
- Wildberries：RWB 官方新闻渠道确认移动应用图片搜商品；不推断桌面浏览器能力。

### 第三方聚合工具（独立候选，不作为目标商城证据）

- AiPrice 与 SearchByImage.com 各自作为独立第三方聚合服务登记；其跨平台检索能力不证明 AliExpress、淘宝、1688 等目标商城开放原生桌面网页接口。
- AliExpress、淘宝、1688 的证据分类现为各自官方移动 App 资料（mobile-doc），仍保持 research、disabled、non-executable；不得据此启用桌面网页自动上传。

### 官方资料存在但不构成通用反搜（示例）

- Depositphotos：MCP/对话式素材检索，不等于网页通用图片上传入口。
- Dreamstime：PhotoEye 页面展示分类、对象检测、关键词建议等，不等于反向图片搜索。
- IKEA：Kreativ 房间照片用于室内布置/家具替换，不等于通用反向图片搜索。
- Icons8：Search by Image 有官方资料，但下载格式、额度及署名/商标许可仍需核验。
- Magnific：平台内视觉相似素材搜索，不得描述为全网反搜。
- Stocksy、Pond5、123RF、Getty、iStock 等图库内搜索均须明确“仅该图库内相似素材”，不得混称全网反搜。

## 本批已执行的来源修订

- Etsy 来源 URL 从非规范化的地区路径修正为 Etsy 官方英文产品公告 canonical URL。
- Etsy 备注明确 iOS App 已有官方公告；Android、桌面网页和地区可用性仍未知。
- 新增回归断言锁定 Etsy、eBay、Amazon、Wildberries 的移动端证据边界。
- AliExpress、淘宝、1688 的三项来源从旧的 community-list 误分类修正为各自官方移动 App 证据（mobile-doc）；三项仍是 research-only，不推断桌面网页或浏览器自动化能力。
- Stocksy、Pond5、Alibaba.com 补充官方能力证据：Stocksy 与 Pond5 均为素材库内视觉相似搜索，分类为 design/stock；Alibaba Upload Image 属站内商品检索，分类为 keyword/product。三项都保持 manual-only、disabled、non-executable，不混称全网反搜。
- 新增回归断言锁定上述来源身份、能力范围及非自动化边界；40 个候选仍不得自动执行。


### 2026-12-02｜Stocksy、Pond5、Alibaba 官方能力补充

| 候选 | 官方资料支持的能力 | 正式分类 | 不可推断的能力 |
|---|---|---|---|
| Stocksy | [官方 Visual Search 帮助](https://support.stocksy.com/hc/en-us/articles/38721202824340-Can-I-do-a-Visual-Search)允许将 Stocksy 素材或网页自有参考图拖入搜索栏，返回相似结果 | stock / design / manual / provider-doc | 不代表全网反搜、第三方自动化许可或自动采集授权 |
| Pond5 | [官方 Visual Search 帮助](https://www.pond5.com/help/en/articles/10086049-searching-using-pond5-visually-similar-search)允许上传/拖放本地图片或视频，查找 Pond5 库内相似素材 | stock / design / manual / provider-doc | 不代表全网反搜、账户无条件可用或自动化许可 |
| Alibaba.com | [官方卖家指南](https://seller.alibaba.com/businessblogs/a-current-guide-to-buying-alibabacom-products-that-are-ready-to-ship-px0se665)确认商品搜索栏可用 Upload Image 从本地图片找产品 | product / keyword / manual / provider-doc | 不代表全网反搜、所有地区/账户均可用或第三方自动化许可 |

三项均保持 `enabled=false`、`executable=false`、`hostVerified=false`、`collectionVerified=false`。这些资料只支持产品能力分类和人工交接，不构成真实浏览器适配、上传回执、结果采集或自动化授权验收。

## 验收状态

- 来源身份/能力边界：已完成静态分级与来源链接核对；不是 40 个站点的实机验证。
- 候选执行权限：全部保持关闭。
- 真实站点登录、地区、上传控件、提交、结果解析、分页和原图验证：未执行。
- Node 20 / Playwright CI：2026-12-02 Run `46834923090` 已实际执行 109 个步骤，其中 97 项通过；40 候选证据边界、104 引擎矩阵/目录、BUG-22 台账、47 条入口只读探测均通过。唯一失败为 `Learned upload learner DOM regression`：测试夹具遗漏 `chrome.tabs.update` mock，生产 `markFeature` 正常调用该 Chrome API 后测试等待超时；已在测试夹具补齐 mock 并增加失败诊断，Run `46836480269` 正在排队重跑。该失败不是候选能力或生产上传已验收的证据。
- Windows Chrome MV3 实机：未验收。

不得将本报告的静态来源分级写成 40/40 实站通过。


## 2026-12-01｜官方来源复核补充（非实站验收）

本次重新打开并核对下列官方页面，结论仅表示来源内容可支持相应能力，不代表镜搜浏览器适配或自动采集已通过：

| 候选 | 复核结论 | 边界 |
|---|---|---|
| Unsplash | 官方 Visual Search 明确支持上传/拖放及图片 URL，返回 Unsplash 库内相似图片 | 不代表全网反搜；官方说明不出售/分享上传图片 |
| Adobe Stock | 官方 Find Similar 文档确认相机上传自有图片，并可按内容、颜色、构图筛选 | 仅 Adobe Stock 素材库；许可另核 |
| Shutterstock | 官方帮助确认反向图片搜索，最大 5MB、每边最大 4000px | 仅图库相似结果；上传内容用途受官方说明限定 |
| Kagi | 官方文档给出 `https://kagi.com/reverse/upload`，必须以 `file` POST 字段提交 | 仅记录官方端点说明；尚未实测请求/响应与账户限制 |
| Alamy | 官方帮助确认 JPG/PNG 图片上传、相机入口、精确/相似图库结果 | 官方该页未公布上传文件大小上限；已删除旧记录中无来源支持的 5MB 限制 |
| Magnific | 官方帮助确认可上传/拖放图片搜索平台内视觉相似素材，所有计划可用 | 不是全网反搜；素材下载许可另核 |
| iStock | 官方 Reverse Image Search 确认上传图片/视频并返回 iStock 相似素材 | 仅平台内素材；未验证自动化许可 |
| Pond5 | 官方帮助确认上传/拖放本地图片/视频检索 Pond5 视觉相似素材 | 仅 Pond5 库内；未验证账户及自动化许可 |
| Stocksy | 官方帮助确认将自有/网页参考图片拖入 Visual Search | 仅 Stocksy 库内相似结果 |
| PIXTA | 官方页面确认 JPG/PNG、小于 8MB、分辨率小于 7000×7000 | 订阅权限及浏览器自动化未验 |
| 123RF | 官方 Reverse Image Search 页面显示上传/拖放入口 | 实际提交、限制与结果回读未验 |
| VCG 用图助手 | 官方入口确认 JPG/PNG 且小于 50MB，可找相同/相似版权图 | 网页悬停需官方扩展；镜搜未验 |
| Australian Design Search | 官方页面确认按设计图片视觉相似检索 | 官方免责声明：结果不能单独用于新颖性/显著性判断 |
| IPONZ Trade Mark Check | 官方页面确认可上传 Logo/图片并做图像识别检索 | 仅新西兰商标登记范围；法律判断另行完成 |
| WIPO Global Brand Database | 官方 FAQ 确认 JPG/PNG/WebP 图像检索、分析后不保存上传图 | 明确禁止自动查询、自动下载和机器人搜索，必须人工使用 |
| TMview | 官方帮助确认 JPEG/PNG/GIF/TIFF，大于 100×100，最大 2MB，可裁剪/组合文字 | 仅人工检索；未验证浏览器自动化 |
| Amazon Lens | 官方说明确认相册上传属于 Amazon Shopping App | 不推断桌面网页入口 |
| eBay Search with pics | 官方 App 页面确认图片上传匹配商品 | 仅移动 App 证据，不推断桌面网页入口 |

**复核发现并整改：** Alamy 原交接协议曾写入 5MB 上限，但当前官方帮助页只说明 JPG/PNG 上传方式，并未公布该搜索功能的文件大小上限。现已删除 `maxBytes=5000000`，保留格式说明和 `maxBytes=null`，新增测试防止未来再次把未记载限制写成事实。

**仍未关闭：** 40 个候选逐项完整来源复核尚未完成；上述复核不能替代 40 个候选全部证据逐条审查、登录态/地区/上传/提交/结果采集实测。所有候选仍保持 disabled、non-executable、pending-review。


## 2026-12-01｜剩余候选来源逐项复核补充（部分完成，非实站验收）

| 候选 | 本轮官方来源复核 | 修订/结论 |
|---|---|---|
| 360识图 | 官方入口实际展示图片上传、拖放、Chrome 截图及 2MB 上限 | 保持人工交接；不是文字搜索 |
| Copyseeker | 搜索索引可见官方隐私政策称上传图片 24 小时内自动删除，官方 Terms 仅允许个人非商业使用，商业第三方集成须书面授权；两个官方页面当前返回 403 | 来源摘要可作线索，但正文不可访问；隐私/Terms 留存表述冲突尚未复核，保持人工/非商业边界 |
| Getty Images | 已有官方 Search Guide 来源，但当前抓取工具无法打开该页 | 上传类型、限制及入口状态未复核；只保留用户本人打开官方指南核对的页面，不自动操作 |
| Depositphotos | 官方 MCP 文章确认可用公开图片 URL 或已有素材作为视觉参考，查找相似图库素材 | 仅 MCP/对话式路径，不推定网页本地图片上传 |
| Dreamstime | 官方 PhotoEye 页面确认上传 Live Demo 用于图像分类、对象检测、关键词建议和版权检测 | 不是反向图片搜索，不进入搜索执行器 |
| Icons8 | 官方文档确认 Search by Image 可用上传图寻找相似图标、插画和照片 | 保留 research；下载格式、额度、署名及商标许可仍待核 |
| IKEA Kreativ | 官方说明网页和 App 均可上传房间照片，JPEG/PNG/WebP/HEIC，最大 30MB；仅房间照片，不支持平面图/绘图 | 保持 research；属于室内布置与家具替换，不是通用反搜 |
| Wildberries | RWB 官方新闻渠道确认手机 App 图片搜商品，并支持涂画与文字辅助检索 | 只认移动端证据，不推定桌面网页入口 |
| Graphic Image Park | INPIT 官方公告确认 2026-12-28 17:00 停止服务；J-PlatPat 设计检索继续可用 | 设为短期人工入口，不建设长期自动化 |
| Pic Detective | 官方条款允许个人非商业使用，但禁止脚本/机器人/自动化访问；商业第三方集成需书面授权。隐私政策提到临时链接访问风险和约一天过期设置 | 保持 research，不提供浏览器自动化或正式交接 |
| RIMG | 官方隐私政策确认上传图发往第三方搜索引擎；关联上传日志含文件名、IP、时间戳，保留 45 天；图片处理后短期删除但未给精确时长 | 修正原“留存期限未核实”的过宽表述，区分图片本身与日志留存 |
| Reversely.ai | 当前官网页面确认网页端 Reverse Image Search 与独立 Face Search 入口 | 不再沿用未经当前页面支持的“一周留存”或机器人禁用说法；自动化授权与留存仍未核，保持 research |
| ImageReverse | 官方隐私政策确认图片搜索文件私有存储最多 30 天，外部来源引用也最多 30 天；外部搜索提供方另受其政策约束 | 保持 research，不把平台结果等同来源方授权 |
| DupliChecker | 官方隐私政策称上传图片处理后从系统删除，并称不向第三方分享上传内容 | 不将其网页中的 Face Search 入口混入镜搜功能；文件大小和搜索第三方链仍待确认 |
| Reverly | 官方页面确认仅 iPhone App，支持 JPG/JPEG/PNG；搜索历史默认关闭时图片不写入服务器，开启后保留至用户删除 | 修正旧留存说明；桌面网页入口未确认，保持 research |
| Alibaba.com | 官方卖家指南明确搜索栏可用 Upload Image 从本地图片找产品 | 保持用户本人手动交接，不推定自动化授权 |
| Etsy | 官方 2022 公告确认 iOS App 上传/拍摄图片进行 Etsy 市集内相似商品搜索 | 改用可检索到的 canonical 公告 URL；Android/桌面入口仍未知 |
| AiPrice | 官方文档确认本地上传、粘贴、拖放、右键、截图搜索，并列出多个跨平台商城 | 明确是独立第三方工具，不是目标商城原生接口 |
| SearchByImage.com | 官方页面确认 PC/手机上传或图片 URL 搜索 AliExpress、Alibaba、Amazon、eBay 商品 | 保持 research；其隐私留存及自动化许可未核 |

**本轮纠错：** RIMG 原记录将“上传图片留存期限”与“上传日志留存期限”混为未核实。现按官方政策拆分：图片处理后短期删除（未公布精确时长），关联上传日志保留 45 天。Reverly 原有“计划到期后最多保留一周”说法已删除，改为官网当前公开的历史开关说明。

**覆盖口径：** 本次对 19 个剩余候选进行了官方页面/条款复核，其中若干网页抓取受限，仍须人工核对；本轮将剩余候选来源盘点补至 40 项；其中 Copyseeker、Getty 页面正文受 403/抓取限制，仍需人工核对。来源盘点完成不等于 40/40 全部官方正文可访问，更不等于 40 个候选实站通过。全部候选继续禁用、不可执行。


## 2026-12-01｜Copyseeker 官方索引摘要补充（正文仍受限）

- 官方域名索引摘要显示 Reverse Image Search 支持上传/拖放/图片 URL，JPEG/PNG/WebP/GIF。
- Privacy Policy 摘要标注 2026-10-28 更新，上传图 24 小时内删除；Terms 摘要标注 2026-11-21 更新，称搜索完成后删除并列出最大 20MB。Terms 未给精确时限，两种描述不构成直接冲突。
- 本轮直接打开产品页、Privacy Policy、Terms 均返回 403；只记录索引摘要，不宣称已人工核验正文。20MB 不写入自动上传限制，等待正文/实站复核。
- 镜搜自动化授权和真实上传、提交、结果解析、分页均未验证；继续保持 manual、disabled、non-executable。


## 2026-12-02｜Copyseeker 与 Getty 官方来源再核验（非实站验收）

| 候选 | 官方来源及本次可核验内容 | 限制与执行边界 |
|---|---|---|
| Copyseeker | Privacy Policy（2026-10-28 更新）称上传图用于反搜的临时处理，并在 24 小时内自动删除；How-to 官方指南（2026-11-09 更新）列出 JPG/PNG/WebP/GIF/BMP/TIFF、单图最大 20MB；Terms（2026-11-21 更新）也列出 20MB 上限，并说明可用于个人或商业目的，但禁止未经授权的商业滥用。 | 修正旧记录中“仅个人非商业使用”的过时结论；隐私政策与 Terms 的删除表述粒度不同，采用隐私政策的明确 24 小时上限作为保守口径。Terms 未明确授权机器人/浏览器扩展自动化，故仍保持 research / manual-only，不进入正式自动执行器。 |
| Getty Images | Getty Images Services Search Guide 明确说明 Search by Image 可上传照片并查找 Getty 库内视觉相似内容；当前官方搜索索引可读到该段落，已补足此前抓取失败的来源证据。 | 仅证明 Getty 库内视觉相似搜索；未证明全网反搜。该 Search Guide 未给出文件大小/格式、自动化许可或 API 规则，仍保持 research / manual-only。Getty AI Generator 的 reference-image 上传能力是另一功能，不得混作 Search by Image 的限制或授权。 |

**本次证据边界：** Copyseeker 官方来源：Privacy Policy、Terms of Service、How-to Guides；Getty 官方来源：Getty Images Services Search Guide。来源正文可由官方域名搜索索引读取，不等于浏览器实站流程已验证。候选仍全部禁用，不生成自动上传规则、不推断自动化授权。



## 2026-12-02 CI 合同门禁

GitHub Actions Run 46820511119 的 40-candidate evidence boundaries and manual-only safety 步骤 28 PASS，73 条候选证据边界断言通过。该结果只证明候选分类、来源边界和人工/自动化安全约束；不代表 40 个候选均完成实站验证。Copyseeker 与 Getty 来源补充见上文 2026-12-02 小节。


### Copyseeker API 补充（2026-12-02）

官方 Developers 页面给出 Reverse Image Search API：GET /reverse-image-search?imageUrl=...，通过 X-API-Key 鉴权，返回结构化 Pages 结果。该接口以可访问的 imageUrl 为输入，不是本地文件 multipart 上传接口。Terms 覆盖网站、Chrome 扩展、API 等服务形态，并允许合法的一般反向图片搜索；同时禁止未授权商业用途、隐私侵犯、系统干扰等行为。Privacy Policy 对上传图的明确删除时限为 24 小时。

- API 可作为未来独立适配方向，但必须有用户授权的 API Key、正式套餐/额度、可访问图片 URL 和数据处理许可。
- 当前未提供 API Key；不得将本地文件擅自上传到第三方临时图床来伪造 imageUrl。
- Terms 的 20MB 是服务层限制；How-to Monitor 指南列出的 JPG/PNG/WebP/GIF/BMP/TIFF 是 Monitor 功能的上传格式，不得未经验证推广到普通 Reverse Image Search 表单。
- 因此候选仍为 MANUAL_ONLY；若未来接入，只能按官方 API 合同开发，不得把 DOM 自动化视为 API 授权。



### Copyseeker 反搜功能页的文件格式证据校正

2026-12-02 进一步直接核对 Copyseeker 官方 Reverse Image Search 产品页：普通反向图片搜索明确支持 JPEG、PNG、WebP、GIF，并声明上传图片在 24 小时内删除。Terms 对服务上传图设置 20MB 上限。此前将 Monitor 指南的 BMP/TIFF 格式列表扩展到普通反搜的风险已消除：普通反搜仅记录上述四种格式；BMP/TIFF 仅记录为 Monitor 指南所列格式，不推广到反搜表单。

官方 Developers/API 页面显示 GET /reverse-image-search，以 imageUrl 参数和 X-API-Key 传入图片地址，返回 Pages 结果。该 API 是 URL 输入，不证明存在本地二进制上传的反搜 API。当前无用户 API Key，因此仍不接入 API，不上传本地图片到第三方图床。



## 2026-12-02｜Copyseeker / Getty 证据目录二次纠偏

本轮按最新可检索的官方页面内容，纠正候选 JS/JSON 目录与早期审计文字之间的证据漂移。早期“403 / 仅个人非商业 / Getty Search Guide 无正文”作为当时的历史记录保留，不再作为当前结论。

### Copyseeker

- 官方产品页：`https://copyseeker.net/reverse-image-search`，支持从设备上传、拖放或图片 URL；普通 Reverse Image Search 页面明确列出 JPEG、PNG、WebP、GIF，并称上传图 24 小时内删除。
- 官方 Privacy Policy（2026-10-28）：上传图片在 24 小时内自动删除。
- 官方 Terms（2026-11-21）：允许个人或商业用途，但禁止未经授权的商业用途；服务图片大小上限 20MB。
- 官方 Reverse Image Search API 产品页：当前可检索页面摘要称可通过图片 URL 或二进制上传走 REST API。此前“API 只支持 imageUrl、不是本地二进制上传”的结论不再可靠，已从候选目录移除。由于 API 页面完整请求方法、multipart 字段、认证和套餐尚未获得可重复的完整合同，仍不得推断镜搜已获自动化授权。
- 当前没有用户提供的 API Key 或套餐授权；保持 `mode=manual`、`enabled=false`、`executable=false`。不把官方产品能力等同于镜搜集成许可。

### Getty Images

- 将旧的通用 Search Guide 链接替换为 Getty Images Services Search Guide 当前可检索的页面：`https://view.ceros.com/getty-images-services/search-guide-1-1/p/1`。
- 指南说明可拖放或上传照片查找 Getty 库内视觉相似图片/视频。它只证明 Getty 自有素材库内搜索，不是全网反搜。
- 未找到可支持的文件格式、大小限制、浏览器自动化许可或 API 合同；继续保持人工交接、disabled、non-executable。

### 同步与回归

- 已同步 `research/v4-visual-lab/catalog.js` 与 `catalog.json`。
- 已更新 `tests/candidate-evidence-boundaries.cjs`：校验 Copyseeker 产品/隐私/Terms/API 来源分离、20MB 与 24 小时边界、API 尚未获授权；校验 Getty 仅限图库内视觉相似检索且不授予自动化权限；JSON/JS parity 纳入新增来源字段。
- 本次只修正来源证据和目录合同，不改变 40 个候选的数量、分类或执行权限。所有候选仍 disabled、non-executable、pending-review。
- 以上官方页面内容来自本轮可检索页面正文/摘要；部分官方页面的直接打开仍受抓取限制。来源复核不是网站登录、上传、提交、结果解析或 Windows Chrome 实机验收。
