# M158｜PaulGo 图片分类与 Flickr 照片身份二级检查

基线：`9484942aa908dfe69623d0c804b2ba74f3351669`；使用 M157 的正式 `engines.js` 精确入口目标。
PaulGo：检查当前普通网页搜索结果是否存在真实 Images/Photos 分类链接、按钮或 GET 表单字段；不得猜测 `categories=images` 等参数。分类控件仅作为候选，不能证明图片分类已运行。
Flickr：检查 24 个照片瓦片的 data-* 属性、图片节点属性、父级链、同页详情链接、内联脚本中的 photo ID/owner ID 提示，以及 More 按钮所属容器和 aria-controls。
边界：同一精确 HTTPS 主机 GET；不加载第三方域名；不点击、不滚动、不提交、不上传、不登录、不下载、不读取 cookie/storage、不导出 HTML/outerHTML。
判定：PaulGo 只有同站实际给出的图片分类链接/按钮才记为分类候选；Flickr 必须在同一照片瓦片自身或其祖先/后代关系中找到详情路由，页面其他位置存在 `/photos/` 链接不能冒充瓦片来源。不凭静态图 URL 拼接来源页，不凭按钮文字认定分页已验证。所有结果保持非生产、未验收。
