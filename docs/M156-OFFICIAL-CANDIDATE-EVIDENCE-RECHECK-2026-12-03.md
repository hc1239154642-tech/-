# M156｜官方候选证据复核 · Batch 01（2026-12-03）

## 1. 范围与结论

本批复核镜搜 V4 候选库中的 21 个官方页面，重点检查：

- 是否真的存在图片上传/图片相似搜索能力；
- 搜索范围究竟是全网、站内素材库、商品库，还是知识产权登记库；
- 是否有明确文件格式、尺寸、大小或账户限制；
- 是否存在禁止机器人查询、服务停用、法律免责声明等边界。

本批不是 40 个候选的全部复核。当前候选注册表仍为 40 条待核验记录（provider-doc 33、mobile-doc 7），另有 10 条 research-only 排除项。所有 40 条仍保持 disabled / non-executable。

## 2. 已复核的 21 个官方来源

| 候选 | 官方证据 | 复核结论与能力边界 |
|---|---|---|
| Unsplash | https://help.unsplash.com/en/articles/4680447-visual-search | 支持拖放/上传图片或输入图片 URL，找 Unsplash 内相似图片、原始来源；不是全网反搜。官方说明不分享或出售上传照片。 |
| Adobe Stock | https://helpx.adobe.com/in/stock/web/search-for-assets/find-similar-assets.html | 相机入口上传自有图片，按内容、颜色、构图细化；素材检索与商业授权分开。 |
| Shutterstock | https://www.shutterstock.com/help/en/articles/10617507-does-shutterstock-offer-reverse-search | 官方反搜上传；5MB、每边不超过 4000px；只用于反搜分析和相似推荐，不自动购买或授权。 |
| PIXTA | https://www.pixtastock.com/c34 | Search by Image 支持拖放/选择图片；JPG/PNG、小于 8MB、低于 7000×7000；仅订阅计划可用。 |
| Alamy | https://www.alamy.com/help/picture-research/ | 官方 Reverse Image Search 支持上传或粘贴截图，返回精确/相似的授权素材；官方页面未给出上传大小限制，不得补造限制。 |
| Magnific | https://www.magnific.com/ai/docs/troubleshooting | 官方 Search by image 支持上传/拖入图片，适用于全部 Magnific 计划；覆盖站内照片、矢量、插画、图标、视频、模板等内容，不是全网反搜。 |
| 360识图 | https://st.so.com/ | 官网确认上传、拖图和 Chrome 截图；不超过 2MB，不支持文字输入。 |
| Getty Images | https://view.ceros.com/getty-images-services/dei-search-guide | Getty Images Services 的 Search Guide（由 Ceros 承载）确认可上传照片查找 Getty 库内视觉相似内容；指南未给出格式、大小或第三方自动化许可。 |
| iStock | https://www.istockphoto.com/tools/reverse-image-search | 官方 Reverse Image Search 支持上传照片或视频，返回 iStock 素材库相似内容；上传限制和自动化许可仍待实测。 |
| 123RF | https://www.123rf.com/reverse-search/ | 官方页面有相机入口、上传/拖放；官方博客明确搜索范围是 123RF 自有素材库，不是全网反搜。 |
| Stocksy | https://support.stocksy.com/hc/en-us/articles/38721202824340-Can-I-do-a-Visual-Search | 可将图库参考图或网页自有图片拖入 Visual Search，返回 Stocksy 库内相似素材；不等于全网反搜。 |
| Pond5 | https://www.pond5.com/help/en/articles/10086049-searching-using-pond5-visually-similar-search | 支持本地上传或拖放图片/视频，按视觉相似性查找 Pond5 素材；站内库搜索。 |
| Alibaba.com | https://seller.alibaba.com/businessblogs/a-current-guide-to-buying-alibabacom-products-that-are-ready-to-ship-px0se665 | 官方卖家指南的搜索栏包含 Upload Image；归类为站内商品检索，不冒充通用反向图片搜索。 |
| 视觉中国 VCG | https://explugins.vcg.com/ | 官方用图助手支持 JPG/PNG、小于 50MB，查找 VCG 上相同或相似版权图片；页面悬停入口需安装其扩展。 |
| Icons8 | https://icons.docs.icons8.com/ | 官方文档确认 Search by Image 上传参考图，查找相似图标、插画和照片；保留署名及 Logo/Characters 商业使用限制。 |
| IKEA Kreativ | https://www.ikea.com/us/en/customer-service/knowledge/articles/6bd5e3f8-c72a-4f6c-a66d-3e8085c58c53.html | JPEG/PNG/WebP/HEIC，最大 30MB，只支持房间/空间照片；用于室内布置和家具替换，不是通用反向图片搜索，保持 research。 |
| Graphic Image Park | https://www.graphic-image.inpit.go.jp/ | 官方支持形状、颜色、局部图像等意匠检索模式；帮助页说明 JPEG/PNG/GIF/TIFF、最大 5MB。INPIT 公告确认 2026-12-28 17:00（日本时间）停服，不能作为长期适配目标。 |
| Australian Design Search | https://search.ipaustralia.gov.au/designs/search/quick | 支持上传设计图片并按视觉相似度检索；官方明确结果不能单独作为新颖性/显著性的法律判断。 |
| IPONZ Trade Mark Check | https://www.iponz.govt.nz/get-ip/trade-marks/search/ | 支持上传 Logo/图像，AI 提取图像特征并检索新西兰商标，可按商品/服务类别筛选。 |
| WIPO Global Brand Database | https://www.wipo.int/en/web/global-brand-database/faqs_branddb | JPG/PNG/WebP Logo 图片检索；WIPO 声明分析后不保留上传图片。Terms/FAQ 明确禁止自动查询、网页抓取和批量下载，必须保持用户手动操作。 |
| TMview | https://www.tmdn.org/static/tmdsview/tmview/helpFiles/en/help.html | JPG/PNG/GIF/TIFF，图片大于 100×100、最大 2MB；可裁剪局部，并与商标名称/编号组合搜索。 |

## 3. 分类结论

### 站内素材库相似搜索

Unsplash、Adobe Stock、Shutterstock、PIXTA、Alamy、Magnific、Getty Images、iStock、123RF、Stocksy、Pond5、视觉中国、Icons8。

这些能力只证明相应平台内部的相似素材搜索，不能标成 Google Lens/TinEye 式全网反搜，也不证明可自动采集原图或绕过登录/许可限制。

### 商品搜索

Alibaba.com 的 Upload Image 属于站内商品检索。不能因入口使用图片，就把它归为全网反搜或素材库原图搜索。

### 专项知识产权图像检索

Graphic Image Park、Australian Design Search、IPONZ、WIPO Global Brand Database、TMview。它们服务于设计/商标/意匠登记检索，结果有各自法律范围和免责声明；其中 WIPO 明确禁止机器人自动查询、抓取和批量下载。

### 非反搜的图像上传功能

IKEA Kreativ 的房间照片用于空间布置和家具替换，继续保持 research-only，不提供图片搜索执行器入口。

## 4. 源码与测试门禁

- 更新 Magnific 的官方说明，明确 Search by image 对全部 Magnific 计划开放，并保留“站内素材搜索、不是全网反搜”的边界。
- 扩展 candidate-evidence-boundaries.cjs，对 16 个候选增加官方来源 URL、功能边界、文件限制和 disabled/non-executable 断言。
- 增加 JS catalog 与 JSON catalog 的证据字段同步断言。
- 既有门禁继续要求 40 个候选均为待核验、disabled、non-executable；10 个 research-only 记录不得进入正式管理器。

## 5. 未完成项

本批复核 21/40，剩余 19 条来源留在下一批：

- 其余 12 条 provider-doc；
- 7 条 mobile-doc，继续保持 research-only，不因移动端能力推定桌面网页上传入口。
- 逐项复核各站 Terms、隐私、登录限制、上传配额及实际结果页结构。
- 本批没有验证任何站点的自动上传、结果解析、分页、原图下载或 Gallery 入库。
