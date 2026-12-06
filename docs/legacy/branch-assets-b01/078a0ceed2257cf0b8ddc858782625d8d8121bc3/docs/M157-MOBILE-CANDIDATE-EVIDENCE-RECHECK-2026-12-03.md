# M157｜移动端候选证据复核 · 7/7（2026-12-03）

## 1. 结论

40 条待核验候选中，7 条 mobile-doc 证据已逐项复核。七条均只证明官方移动 App 具备图片搜索，不证明桌面网页有上传入口，也不证明第三方浏览器自动化获得许可。

因此七条全部保持：

- mode = research
- enabled = false
- executable = false
- 不生成 manual handoff
- 不进入正式 104 引擎执行器

## 2. 七条官方证据

| 候选 | 官方来源 | 已证实能力 | 明确未证实 |
|---|---|---|---|
| Wildberries | https://t.me/s/rwb_press_service | RWB 官方新闻渠道说明 Wildberries 手机应用支持以图搜商品，并支持涂画+文字生成图后继续检索。 | 桌面网页上传入口、浏览器自动化授权。 |
| Etsy | https://www.etsy.com/news/cant-describe-what-youre-looking-for-search-with-images-instead-dupe | Etsy 2022 官方公告：iOS App 用户可点搜索栏相机入口，上传或拍摄照片，返回 Etsy 市集内视觉相似商品。 | Android、桌面网页入口、地区可用性。 |
| eBay | https://pages.ebay.com/mobile-app/ | eBay 官方 App 页面明确 Search with pics：上传图片后用 Image Search 找匹配商品。 | 桌面网页上传、浏览器自动提交。 |
| AliExpress | https://play.google.com/store/apps/details?id=ru.aliexpress.buyer | 官方 Google Play 应用发布者为 ALIEXPRESS CIS HOLDING PTE. LTD.；说明支持 Visual search by photo，上传截图或商品照片找相似商品。 | 桌面网页入口、公开 API、浏览器自动化。 |
| Taobao | https://data.alibabagroup.com/ecms-files/886023430/c330302f-bfdd-4c79-a5ac-614446292e68.pdf#page=23 | Alibaba Group FY2022 官方年报说明 Taobao App 搜索可上传照片，也可扫描二维码/条码/图片。 | 桌面网页入口、第三方自动化许可。 |
| 1688 | https://play.google.com/store/apps/details?hl=zh_CN&id=com.alibaba.lite | 官方 Google Play 页面（1688.com 发布的 1688AI版）明确支持上传商品图片，查找同款/相似商品。 | 桌面网页上传、浏览器自动化。 |
| Amazon | https://www.aboutamazon.com/news/retail/how-to-use-amazon-lens | Amazon 官方说明 Amazon Lens 可从相册上传图片，查找 Amazon 商品的精确匹配或相似商品；入口是 Amazon Shopping App。 | 桌面网页上传、浏览器自动化。 |

## 3. 分类与安全边界

- 这些是商品平台/移动 App 的图片找商品，不是网页图片全网反搜。
- App Store / Google Play / 官方新闻 / 官方年报只能证明移动端能力，不得推断 PC 网页有同样入口。
- 不得把移动 App 的上传协议、接口或内部参数猜测成浏览器可调用 API。
- 不得因存在官方 App 功能而将候选启用或接入正式执行器。
- Wildberries 的绘图+文字生成图后检索属于 App 内部多模态商品搜索，不能等同于单纯的静态图片上传协议。

## 4. 源码与测试

更新 candidate-evidence-boundaries.cjs：

- 增加 Wildberries、Etsy、eBay、Amazon 四条官方来源与功能边界断言。
- 与既有 AliExpress、Taobao、1688 三条断言合并，覆盖全部 7 条 mobile-doc 记录。
- 增加七条 mobile-doc 均不得生成 desktop manual handoff 的断言。
- 保留既有 40 条候选状态、7 条 mobile-doc 数量及 research-only 边界检查。

## 5. 后续

M156 已复核 21 条 provider-doc；M157 完成 7 条 mobile-doc。当前 40 条候选中已完成外部官方来源复核 28/40，剩余 12 条 provider-doc 进入下一批。外部页面核验不等于站点实机上传、结果解析或自动化许可验收。
