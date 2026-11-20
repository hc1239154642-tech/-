# 镜搜结果过滤：隐藏网站 Logo / favicon / 头像 / UI 图标

本轮修复针对**搜索结果**而不是插件引擎选择器。用户上传的相似图片不能与网站装饰图片混在一起。

## 已修改的调用链

- `background.js / collectImagesFromTab`：采集结果输出前过滤。
- `background.js / mergeImageIntoMap`：合并和二次采集结果时过滤。
- `gallery.js / render`：显示层复查，让旧任务中已有的装饰图隐藏；不删除原 IndexedDB 或用户源图。
- 复用等价的 `isSearchDecoration` 规则；`scripts/search-decoration-filter-test.mjs` 进行两处规则一致性、典型图像误报测试。

## 过滤规则

- 排除 `favicon.ico`、SVG 图标、明显的 `brand-logo`/`site-logo`/`profile-avatar`/`sprite` 等资源路径。
- 排除明确为 Logo/图标/头像路径的小图与宽或高 ≤64px 的 UI 图。
- 若图片 ALT 明确只写 `Logo`/`favicon`/`avatar` 等，且图片尺寸偏小，则排除。
- **不单凭自然语言描述含 logo/icon 词就排除大型作品**：正常的 Logo 设计案例、景观照片、素材图仍须保留。
- 未知尺寸照片默认不拦截，防止误伤真实结果。

## 质量边界

- 这属于规则级过滤，不能保证所有网站的变体 Logo、内联图标或大尺寸站点广告均被识别；仍需要真实网站的异常样本增量回归。
- 搜索本身是否上传了用户原图、是否进入结果页属于独立的上游验收；过滤图标**不代表**该站点以图搜图功能已经修好。
- 预发行 TEST-ONLY。正式分发前仍需真实 Chrome/Edge 验收及 GPL 来源图标合规复核。
