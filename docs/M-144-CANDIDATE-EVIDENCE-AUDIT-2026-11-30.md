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
| mobile-doc | 4 | 官方来源只证明移动 App 能力，不能推定桌面网页上传 |
| community-list | 3 | 第三方聚合工具说明，不证明目标商城原生支持 |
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
