# A1 资源分类与数据迁移审计

- 审计类型：只读源码审计；本工具不会修改业务源码。
- 当前生成基线：64997177b5685fe3af473f94c54eabbcea3ce8be；Tree 7763f2e8da33017ff55ad495b03409d4d1004b0f。
- 目标分支：fix/resource-catalog-two-groups-20261231-clean。
- Skill：Software Development Audit Skill V1.13.2，commit 3fabb95023430edaa2803cde402f1ed9df1ea0b3。
- 机器可读逐项矩阵：[A1-RESOURCE-CATALOG-MIGRATION-MATRIX.json](A1-RESOURCE-CATALOG-MIGRATION-MATRIX.json)

## 数量核对

| 项目 | 数量 | 说明 |
|---|---:|---|
| 正式资源 | 105 | 45 reverse / 60 keyword；原 design 6 项迁入 keyword |
| 待审核候选 | 40 | 原 reverse 9 / keyword 11 / design 20 |
| 候选迁移建议 | 28 reverse / 12 keyword | Dreamstime 是关键词分析辅助候选，不是反向图片搜索 |
| 研究专用排除项 | 10 | 不进入 145 条管理目录 |
| 地区试验记录 | 26 | 已包含于 105 条正式资源，不重复计数 |
| 管理目录总数 | 145 | 105 + 40 |

## 六个正式 design 资源

| ID | 名称 | 新分类 | 依据 |
|---|---|---|---|
| 3d66 | 3D溜溜 | keyword | mode=keyword; https://www.3d66.com/search.html?keyword={query} |
| jjkjnet | 集简设计 | keyword | mode=keyword; https://www.jjkjnet.com/search/index/keyword/{query}.html |
| znzmo-3d | 知末 3D | keyword | mode=keyword; https://www.znzmo.com/3d.html?keyword={query} |
| znzmo-su | 知末 SU | keyword | mode=keyword; https://www.znzmo.com/su.html?keyword={query} |
| znzmo-cad | 知末 CAD | keyword | mode=keyword; https://www.znzmo.com/cad.html?keyword={query} |
| znzmo-picture | 知末 图片 | keyword | mode=keyword; https://www.znzmo.com/picture.html?keyword={query} |

六个资源均由正式执行目录声明 mode=keyword，URL 模板使用 {query}；稳定 ID、名称、URL、执行模式和解析链必须保留。对应的独立搜图 ID 不得合并。
initial-site-config.js 当前将这六个 ID 全部保存在 enabled.design；迁移必须将其启用状态并入 enabled.keyword，不能因 keyword 数组已存在而丢失。

## 二十个旧 design 候选

- Unsplash (v4-unsplash) → reverse; mode=manual; source=https://help.unsplash.com/en/articles/4680447-visual-search
- Adobe Stock (v4-adobe-stock) → reverse; mode=manual; source=https://helpx.adobe.com/in/stock/web/search-for-assets/find-similar-assets.html
- Shutterstock (v4-shutterstock) → reverse; mode=manual; source=https://www.shutterstock.com/help/en/articles/10617507-does-shutterstock-offer-reverse-search
- PIXTA (v4-pixta) → reverse; mode=manual; source=https://www.pixtastock.com/c34
- Alamy (v4-alamy) → reverse; mode=manual; source=https://www.alamy.com/help/picture-research/
- Magnific（原 Freepik） (v4-freepik) → reverse; mode=manual; source=https://www.magnific.com/ai/docs/troubleshooting
- Getty Images (v4-getty) → reverse; mode=manual; source=https://view.ceros.com/getty-images-services/dei-search-guide
- iStock (v4-istock) → reverse; mode=manual; source=https://www.istockphoto.com/tools/reverse-image-search
- Depositphotos (v4-depositphotos) → reverse; mode=manual; source=https://depositphotos.com/search-by-image.html
- Dreamstime (v4-dreamstime) → keyword; mode=research; source=https://www.dreamstime.com/photoeye; 图片分析/对象检测/关键词建议，不是反向图片或相似素材检索。
- 123RF (v4-123rf) → reverse; mode=manual; source=https://www.123rf.com/reverse-search/
- Stocksy (v4-stocksy) → reverse; mode=manual; source=https://support.stocksy.com/hc/en-us/articles/38721202824340-Can-I-do-a-Visual-Search
- Pond5 (v4-pond5) → reverse; mode=manual; source=https://www.pond5.com/help/en/articles/10086049-searching-using-pond5-visually-similar-search
- 视觉中国 (v4-vcg) → reverse; mode=manual; source=https://explugins.vcg.com/
- Icons8 (v4-icons8) → reverse; mode=manual; source=https://icons.docs.icons8.com/
- Graphic Image Park (v4-graphic-image-park) → reverse; mode=manual; source=https://www.graphic-image.inpit.go.jp/
- Australian Design Search (v4-au-design) → reverse; mode=manual; source=https://search.ipaustralia.gov.au/designs/search/quick
- IPONZ Trade Mark Check (v4-nz-trademark) → reverse; mode=manual; source=https://www.iponz.govt.nz/get-ip/trade-marks/search/
- WIPO Global Brand Database (v4-wipo-brand) → reverse; mode=manual; source=https://www.wipo.int/en/web/global-brand-database/faqs_branddb
- TMview (v4-tmview) → reverse; mode=manual; source=https://www.tmdn.org/static/tmdsview/tmview/helpFiles/en/help.html

严格分类为旧 design 候选 19 reverse + 1 keyword。29/11 的目标数只有将 Dreamstime 也放入 reverse 时才成立，但其目录证据明确反对这种归类。若展示上仍放在搜图区域，必须标注图片分析辅助，且不得进入反向搜索执行器。

## 候选隔离与特殊能力

- 40 条候选必须保持 pending-review、disabled、non-executable、NOT_VERIFIED；人工交接模式不等于人工测试通过。
- mode=research 不因分组归类变成可执行项；mode=manual 仅表示人工交接能力声明。
- 素材库视觉相似搜索只代表各自素材库，不代表全网反搜；商品图检索归 keyword/product-search。
- 移动端证据不得推断桌面网页可用；商标/外观设计检索保留法律免责声明和手动操作限制。
- Graphic Image Park 已停止服务，保留历史记录，不建设长期自动适配。
- WIPO 自动查询/抓取/批量下载限制、RIMG 第三方转发与日志保留风险必须继续保留。

## 研究专用排除项

- v4-google-cloud-vision — Google Cloud Vision (api/api-offline)
- v4-naver-smartlens — NAVER SmartLens (reverse/research)
- v4-chatgpt — ChatGPT (semantic/semantic)
- v4-gemini — Gemini (semantic/semantic)
- v4-perplexity — Perplexity (semantic/semantic)
- v4-cloudinary — Cloudinary Visual Search (api/research)
- v4-claude — Claude (semantic/semantic)
- v4-copilot — Microsoft Copilot (semantic/research)
- v4-adobe-stock-api — Adobe Stock API (api/research)
- v4-shutterstock-api — Shutterstock API (api/api-offline)

## 地区试验记录

- 26 条是正式目录中的 regionCandidate=true 子集；保留 ID、市场参数、地区标记和 URL。
- 逐项详情见 JSON 的 regionTrials。

## A2–A6 交接约束

1. engine-registry.js 原 CATEGORY_MAP 将 stock/design 映射到 design；A2 改为两分类映射时不得改变候选非执行状态。
2. initial-site-config.js 的 enabled.design 六个 ID 应幂等迁入 enabled.keyword；不能永久 union 两份数组而导致用户禁用后被旧值重新启用。
3. options.js、popup.js、background.js、gallery.js 的旧 design 读取应兼容映射到 keyword；新写入只允许 reverse/keyword。
4. visual-v4/manual-handoff.js 的 MANUAL_ONLY 和所有自动执行 false 边界必须保留。
5. adapters/visual-entry.js 的 designSurface() 是适配器语义，不是第三类业务分类，不得删除。

## 未执行项

| 项目 | 状态 |
|---|---|
| 源码结构/分类/ID/URL/候选状态审计 | PASS（源码静态身份核对） |
| 外部网站人工测试 | NOT_RUN |
| Windows Chrome 实机测试 | NOT_RUN |
| A2–A5 业务迁移与回归 | NOT_RUN / 由各负责人推进 |
| A6 完整 CI / Guard / 动态台账准入 | NOT_RUN / 由 A6 推进 |

## 源码 Blob 身份

- engines.js: 869b90d2d4dbe0201630de74563cb1c614723c96
- engine-registry.js: 3f18cec8759d0120eac8ccd0591630369d7075d3
- research/v4-visual-lab/catalog.js: 5c57bbf7a8541d5b29cfe87246e247a191ddb945
- research/v4-visual-lab/expansion.js: 575748bd8852d84ae0ea24a357b84e482fdeadc2
- visual-v4/candidates.js: 47320565e1ced4b8144bd7a00dc09bcd3fdacaec
- initial-site-config.js: 086c56a67f62addef6e56b285e3c92907c474f1b

本报告由 tools/a1-resource-catalog-audit.cjs 生成。A6 应将其状态映射回现有唯一动态验收台账，不另建第二份任务队列。
