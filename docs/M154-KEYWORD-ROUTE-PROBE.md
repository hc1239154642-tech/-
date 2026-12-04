# M154｜Naver 图片入口与设计资源站关键词路由复核（2026-12-04）

## 为什么开这一轮

M153 的原始二级 DOM 报告已经回读：
- Swisscows 的 `.container` / `.content` 命中 Logo、导航和页脚；此前页面中可见指向 `/en/images` 的站内导航，但尚未核验该入口的查询结果。
- Naver 使用 `where=nexearch` 时进入综合网页搜索；`.sds-comps-image` 样本只有图片节点，`.item` 样本主要只有链接节点，不能直接作为稳定图片结果卡。
- 因此本轮只核验正确入口候选，不将旧样本提升为 Parser。

## 本轮五个目标

1. Naver：以正式目录中的 Naver 查询地址为基础，将 `where` 切换为 `image`，单独探测图片搜索结果页。Naver 官方图片搜索帮助说明图片搜索结果、来源页面及关联图片探索：https://help.naver.com/service/5626/contents/13087?osType=COMMONOS&ostype=commonos
2. Swisscows：探测 M153 实际页面可见的 `/en/images` 站内导航目标，并附加当前查询词；这是实测导航路径候选，不宣称已证实其支持可采集图片结果。
3. 3D溜溜：使用正式目录的 `search.html?keyword=`。
4. 集简设计：使用正式目录的 `/search/index/keyword/{query}.html`。
5. 知末图片：使用正式目录的 `picture.html?keyword=`。

## 探测限制

- 精确 HTTPS host/path/query allowlist。
- 只允许目标站同源 GET；跨域图片 CDN 和来源网站不主动访问。
- 只读取初始可见 DOM；不点击、不滚动、不上传、不提交表单、不下载。
- 记录重复 class 候选、同一节点图片/链接数量、脱敏后的来源路径、页面阻断信号及可见分页控件候选。
- 结构候选只作为下一步人工/独立样本核对的线索，不自动生成或启用 Parser。
- `liveVerified`、`siteAdapterAcceptance`、`paginationEvidenceVerified` 全部保持 false。

## 下一步判定

- Naver：只有 `where=image` 真实结果页出现稳定图片卡及唯一来源页关系，才考虑更新正式目录 URL 和站点 Parser。
- Swisscows：若 `/en/images` 不是可查询的结果页，标记为入口不成立，不再沿用猜测。
- 设计资源站：先比较候选卡片的图片/来源链接同节点关系；没有结构证据则保留 generic fallback。
- 本轮不修改上传规则、不修改分页动作、不改 104 引擎验收状态。
