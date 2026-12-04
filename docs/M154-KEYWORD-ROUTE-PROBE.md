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


## M154 实际探测结果回读（CI Run 47338533824；Artifact 15842486047）

| 目标 | HTTP | 页面/DOM 实测 | 判定 |
|---|---:|---|---|
| Naver `where=image` | 200 | 正文长度 251；可见图片 0；图片卡候选 0 | NO_RESULT_STRUCTURE |
| Swisscows `/en/images` | 200 | 正文长度 767；可见图片 4，但均为 Logo/应用按钮；`.container`、`.content` 命中导航/页脚 | NO_RESULT_STRUCTURE（修正原始宽松候选误报） |
| 3D溜溜 | 200 | 正文长度 192；可见图片 0、链接 0 | NO_RESULT_STRUCTURE |
| 集简设计 | 404 | 当前目录模板地址未返回搜索结果页 | HTTP_ERROR |
| 知末图片 | 403 | 当前请求被拒绝，未返回结果 DOM | HTTP_ERROR |

### M154 复核纠错

初始 M154 分类把 Swisscows 的 Logo + 导航容器误报为 `STRUCTURAL_CANDIDATES_UNVERIFIED`。回读样本发现这些节点虽同时包含图片与链接，但文本长度只有 0–31，且图片为 Logo/应用按钮，不是结果卡。
已收紧候选判定：必须在同一可见节点内同时具备图片、来源链接及至少 40 字的卡片文本；增加 Swisscows shell-only 反例，防止再次把导航/页脚当作结果卡。
此门槛只用于排除明显站点外壳，不构成站点 Parser 验收。Naver 本次 HTTP 200 但无可见图片 DOM，仍需另行排查静态资源/脚本依赖或地区响应；不将其直接定性为站点不支持图片搜索。

本轮五站均未获得可用于正式 Parser 的结果卡证据。所有 live/host/pagination 验收标记继续保持 false。
