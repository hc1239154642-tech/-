# M157｜PaulGo 与 Flickr 搜索结果卡二级证据探测

基线：`a9fa428183a10904776c006f4e1ef512e681a776`；PR #48；仅使用正式 `engines.js` 的查询模板生成目标，不重写入口。
目标：PaulGo `/search?q=landscape architecture`、Flickr `/search/?text=landscape architecture`。
原因：M153 八站只读探测对两站出现结构候选，但共享容器可能把 Logo、导航或页面外壳误认为结果卡；本轮只读检查候选卡内部的预览图、来源页链接、Flickr photo ID、父级链接关系与分页控件。
边界：精确 HTTPS 主机、同源 GET、禁止跳转到其他主机；不点击、不滚动、不登录、不上传、不提交、不下载、不保存 HTML。只记录脱敏 origin/path 和有限 DOM 字段。
验收：必须同一卡片同时绑定有效预览图与来源页。PaulGo 必须有非站内来源链接；Flickr 必须有 live.staticflickr.com 预览与 Flickr /photos/ 详情链接及 photo ID。Logo、favicon、搜索入口、社交链接、缺失任一关系均拒绝。
本轮不会把结构候选直接升级为 Parser、liveVerified、分页或 Windows Chrome 实机通过；探测结果以 Actions artifact 为准。

## M157 交叉审查修正

CI 首轮发现 Flickr 结果卡允许纯图片瓦片：原分类器把通用文字长度门槛错误地套用到 Flickr。现改为 Flickr 必须同时具备 live.staticflickr.com 非 Logo 图片、Flickr `/photos/` 详情链接及可提取的 photo ID；不要求可见文字。PaulGo 仍要求有足够文本、非 Logo 预览图和外部发布者链接。新增无文字 Flickr 正例及无详情页链接反例；所有结果仍为未验收候选，不提升正式 Parser。

## M157 二级反例复核

第二次 CI 发现测试把 Flickr 的有效 `/photos/user/123456789/` 链接写成负例。实际逻辑能够从详情路由提取 photo ID，这属于应保留的正例。现改为明确测试“无数字 photo ID 的 `/photos/user/` 页面”作为负例，并保留从详情路由提取 ID 的无文字正例。未放宽主机、图片类型或详情页关系。

## M157 真实结果复核（Run 47452216312 / Artifact 15902684626）

- PaulGo：HTTP 200；20 个普通网页结果节点，图片通过同站 `/image` 代理返回，样本自然尺寸约 225×225、300×168、228×126；同一卡片包含 ASLA、World Landscape Architect、BLS 等外部来源链接。它是普通网页搜索缩略图，不是已证实的图片分类结果，保留为 GENERAL_WEB_THUMBNAIL_CANDIDATES，不接入正式图片解析器。
- Flickr：HTTP 200；24 个 `.photo-list-photo-view` 照片瓦片，样本有 `live.staticflickr.com` 图片 URL，但当前采样未取得对应 `/photos/用户/照片ID` 详情链接或可验证 photo ID；页面出现 `More` 按钮。暂记 UNRESOLVED_PHOTO_TILES，不能生成来源页 URL，也不启用分页。
- 两站都保持 `liveVerified=false`、`siteAdapterAcceptance=false`、`paginationEvidenceVerified=false`。下一步 M158 只读核对分类入口、按钮容器、data-* 属性和照片链接关系。

## M157 状态分类回归修正

交叉审查发现测试仍将结构候选期望为旧状态 `RESULT_CARD_CANDIDATES`。现改为 `STRUCTURAL_CANDIDATES_UNVERIFIED`，并补充零候选时仍为 `NO_RESULT_CARD_EVIDENCE` 的反例。不会把普通网页缩略图或无来源照片瓦片升级为正式结果卡。


## M157 最新复测回执（Run 47454501004 / Artifact 15903073414）

- PaulGo：HTTP 200，但本次页面没有 `.result`、`.result-default`、`.category-general`、`.thumbnail_link` 等结果节点；title 长度 6、body 长度 3921、可见图片 1、链接 15。与此前 Run 47452216312 中 20 个结果节点、同站 `/image` 缩略图的结果不一致。按最新回执不升级适配器，标记为 NO_RESULT_CARD_EVIDENCE / 页面表现不稳定，等待 M158 对分类入口和表单做只读复核。
- Flickr：HTTP 200；24 个照片瓦片节点，抽样 12 个可见瓦片；12 个去重静态预览样本均缺少可归属的详情链接；出现一个 `More` 按钮。标记为 STRUCTURAL_CANDIDATES_UNVERIFIED，M158 继续检查瓦片自身的属性与链接归属。
- 两站仍未通过正式图片解析、原图来源或分页验收。
