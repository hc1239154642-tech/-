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
