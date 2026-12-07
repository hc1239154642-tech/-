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
| community-list | 0 | 已无仅依赖第三方聚合列表的候选 |
| 合计 | 40 | 全部仍待真实宿主验证 |

## 需要特别保留的边界

### 官方移动端证据（4）

- Etsy：官方 2022 产品公告确认 iOS App 上传/拍摄图片进行 Etsy 市集内视觉相似搜索；该公告不证明当前 Android 或桌面网页入口。
- eBay：官方 App 页面确认 Search with pics；只按移动端能力登记，不推断桌面网页上传。
- Amazon：官方 Amazon Lens 资料确认 Amazon Shopping App 可从相册上传图片查找 Amazon 商品；不推断桌面网页入口。
- Wildberries：RWB 官方新闻渠道确认移动应用图片搜商品；不推断桌面浏览器能力。

### 第三方聚合证据（3）

- AliExpress、淘宝、1688 当前引用 AiPrice 的跨平台图片搜索说明。
- AiPrice 官方资料证明的是 AiPrice 扩展可以跨平台检索，不是三个商城各自官方开放图片上传接口。
- 三项继续标记 community-list / research，不允许因此启用站点专用自动上传适配器。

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
- 新增回归断言锁定 AliExpress、淘宝、1688 的第三方聚合证据边界，避免误升为目标商城官方能力。

## 验收状态

- 来源身份/能力边界：已完成静态分级与来源链接核对；不是 40 个站点的实机验证。
- 候选执行权限：全部保持关闭。
- 真实站点登录、地区、上传控件、提交、结果解析、分页和原图验证：未执行。
- Node 20 / Playwright CI：因 GitHub Actions Job 未生成任何 step，当前为 ENVIRONMENT_BLOCKED / NOT_RUN。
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


## 2026-12-02｜Copyseeker 与 Getty 来源阻断复核

本次重新查找此前因 403/抓取失败而未能直接核验的两项官方资料。结论只更新来源证据，不提升浏览器适配或自动化状态。

| 候选 | 新取得的可核验资料 | 当前结论与边界 |
|---|---|---|
| Copyseeker | 官方法文 Terms： https://copyseeker.net/fr/terms-of-service ，页面显示更新日期 2026-09-12；明确网页反向图片搜索、搜索完成后自动删除上传图片、最大 20MB，并允许个人或商业用途但须遵守条款。官方产品页索引摘要显示 JPEG/PNG/WebP/GIF 上传/拖放/图片 URL，搜索数据 24 小时内删除。 | 产品英文页与 Privacy Policy 本轮仍无法直接读取；不把索引摘要当作隐私政策正文。20MB 仅作为人工资料记录，不写入自动上传限制。Terms 中个人/商业用途不等于授权第三方浏览器自动化；继续 manual、disabled、non-executable。 |
| Getty Images | Getty Images Services 的 Search Guide： https://view.ceros.com/getty-images-services/dei-search-guide ，由 Ceros 承载；正文明确“Use Search by Image to upload a photo and find visually similar content”，并说明可查看类似图像/视频。 | 已确认 Getty 素材库内视觉相似搜索能力；指南未说明上传格式、文件大小或镜搜自动化许可。来源 URL 改为可读取的指南；继续 manual、disabled、non-executable，不自动上传、采集或购买。 |

**核验范围修订：** 此前“Copyseeker、Getty 官方正文均无法核验”的阻断不再适用于上述功能/条款资料：Getty 的 Search Guide 正文已可读取；Copyseeker 的法文 Terms 正文已可读取，但 Privacy Policy 与英文产品页仍受限。该结论不是 40 个候选实站验证，也不代表 40 个候选均获得自动化许可。


## 2026-12-02｜40 个候选官方来源分级复核收束（非实站验收）

本轮把此前 3 个 community-list 候选改为可追溯的官方移动端证据，并补齐候选条目的功能边界、使用限制和服务退役信息。

### 最新来源分级

| 来源类型 | 数量 | 最新结论 |
|---|---:|---|
| provider-doc | 33 | 官方产品页、帮助中心、条款、隐私政策、官方企业年报等 |
| mobile-doc | 7 | 官方 App 商店页面/官方移动产品公告/官方移动应用说明；不推定桌面网页能力 |
| community-list | 0 | 40 个候选不再有仅依赖第三方聚合说明的条目 |
| 合计 | 40 | 40/40 来源分级完成；0/40 实站自动化验收 |

### 三个原 community-list 候选的来源升级

- **AliExpress**：改用 Google Play 官方应用列表；发布者为 ALIEXPRESS CIS HOLDING PTE. LTD.，说明支持 Visual search by photo。仅移动 App 证据，桌面网页和公开 API 仍未确认。
- **淘宝**：改用 Alibaba Group FY2022 官方年报；说明 Taobao App 搜索支持上传照片及二维码/条码扫描。仅移动 App 证据，不推定桌面网页上传。
- **1688**：改用 Google Play 官方 1688AI版应用列表；发布者为 1688.com，说明可上传商品图片查找同款/相似商品。仅移动 App 证据，不推定桌面网页或浏览器自动化。

### 本轮其他证据修订

- **Copyseeker**：官方法文 Terms 搜索结果摘要标注更新时间 2026-10-17，显示搜索完成后自动删除上传图片、最大 20MB；本轮直接打开正文仍受限，故按“官方搜索摘要”记录，不称正文已人工通读。官方隐私政策正文仍未能读取；日文产品索引摘要中的 24 小时删除信息单独标注，不混作 Terms 正文。继续 manual。
- **Icons8**：官方文档明确 Search by Image 可用上传图片查找相似图标/插画/照片；免费类别署名及 Logos/Characters 商标权利人许可提醒写入记录。升级为 manual handoff，不进入自动执行器。
- **PIXTA**：官方页面确认 JPG/PNG、小于 8MB、分辨率小于 7000×7000，且 Search by Image 仅订阅计划可用。
- **RIMG**：增加直接 Privacy Policy 来源链接；明确上传图片处理后短期删除（未公布精确时长），上传日志中的重命名文件名、IP、时间戳最多保留 45 天，并发往第三方搜索引擎。
- **Graphic Image Park**：新增官方退役公告来源与固定退役时间 2026-12-28 17:00（日本时间）；仅短期人工交接，退役后应从可用入口中移除。

### 权限与验收边界

- 40 个候选全部仍为 `pending-review`、`enabled=false`、`executable=false`、`hostVerified=false`、`collectionVerified=false`。
- 7 个 mobile-doc 候选全部保持 `research`，不提供桌面上传适配。
- Icons8 虽升级为 manual handoff，也只允许用户打开官方图库自行操作；不自动上传、提交、采集或下载。
- Kagi explicit POST 端点继续只作来源记录，未完成账户授权、真实请求/响应和第三方许可核验前不可执行。
- 40/40 来源分级完成不等于 40/40 网站可用或实机通过；真实登录、地区、上传、提交、结果解析、分页、原图和权限仍待逐站验证。
