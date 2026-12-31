# A1 资源分类与数据迁移审计

- 审计类型：只读源码审计；未修改业务源码。
- 基线：64997177b5685fe3af473f94c54eabbcea3ce8be；Tree 7763f2e8da33017ff55ad495b03409d4d1004b0f。
- 目标分支：fix/resource-catalog-two-groups-20261231-clean。
- Skill：Software Development Audit Skill V1.13.2，commit 3fabb95023430edaa2803cde402f1ed9df1ea0b3。
- 机器可读逐项矩阵：[A1-RESOURCE-CATALOG-MIGRATION-MATRIX.json](A1-RESOURCE-CATALOG-MIGRATION-MATRIX.json)

## 1. 数量核对

| 项目 | 数量 | 说明 |
|---|---:|---|
| 正式资源 | 105 | 45 reverse / 60 keyword；原 design 6 项迁入 keyword |
| 待审核候选 | 40 | 原 reverse 9 / keyword 11 / design 20 |
| 候选迁移建议 | 28 reverse / 12 keyword | Dreamstime 单列关键词辅助候选，不是反向图片搜索 |
| 研究专用排除项 | 10 | 不进入 145 条管理目录 |
| 地区试验记录 | 26 | 已包含于 105 条正式资源，不重复计数 |
| 管理目录总数 | 145 | 105 + 40 = 145 |

## 2. 六个正式 design 资源

| ID | 名称 | 新分类 | 依据 |
|---|---|---|---|
| 3d66 | 3D溜溜 | keyword | mode=keyword；https://www.3d66.com/search.html?keyword={query} |
| jjkjnet | 集简设计 | keyword | mode=keyword；https://www.jjkjnet.com/search/index/keyword/{query}.html |
| znzmo-3d | 知末 3D | keyword | mode=keyword；https://www.znzmo.com/3d.html?keyword={query} |
| znzmo-su | 知末 SU | keyword | mode=keyword；https://www.znzmo.com/su.html?keyword={query} |
| znzmo-cad | 知末 CAD | keyword | mode=keyword；https://www.znzmo.com/cad.html?keyword={query} |
| znzmo-picture | 知末 图片 | keyword | mode=keyword；https://www.znzmo.com/picture.html?keyword={query} |

六个资源均由正式执行目录声明 mode=keyword，模板使用 {query}；保留 ID、名称、URL、执行模式和结果解析路径。对应的独立搜图 ID（例如 3d66-image、znzmo-visual、jjkjnet-visual）仍属于 reverse，不得合并。

initial-site-config.js 当前将这六个 ID 全部保存在 enabled.design；迁移必须将其启用状态并入 enabled.keyword，不能因为 keyword 数组已经存在就忽略旧 design 启用状态。迁移后应验证用户手动禁用某项后，旧字段不会在重启或 Storage 更新时重新启用它。

## 3. 20 个旧 design 候选

- **Unsplash** (v4-unsplash) → **reverse**；mode=manual；证据：https://help.unsplash.com/en/articles/4680447-visual-search。
- **Adobe Stock** (v4-adobe-stock) → **reverse**；mode=manual；证据：https://helpx.adobe.com/in/stock/web/search-for-assets/find-similar-assets.html。
- **Shutterstock** (v4-shutterstock) → **reverse**；mode=manual；证据：https://www.shutterstock.com/help/en/articles/10617507-does-shutterstock-offer-reverse-search。
- **PIXTA** (v4-pixta) → **reverse**；mode=manual；证据：https://www.pixtastock.com/c34。
- **Alamy** (v4-alamy) → **reverse**；mode=manual；证据：https://www.alamy.com/help/picture-research/。
- **Magnific（原 Freepik）** (v4-freepik) → **reverse**；mode=manual；证据：https://www.magnific.com/ai/docs/troubleshooting。
- **Getty Images** (v4-getty) → **reverse**；mode=manual；证据：https://view.ceros.com/getty-images-services/dei-search-guide。
- **iStock** (v4-istock) → **reverse**；mode=manual；证据：https://www.istockphoto.com/tools/reverse-image-search。
- **Depositphotos** (v4-depositphotos) → **reverse**；mode=manual；证据：https://depositphotos.com/search-by-image.html。
- **Dreamstime** (v4-dreamstime) → **keyword**；mode=research；证据：https://www.dreamstime.com/photoeye。例外：图片上传用于自动分类、对象检测、关键词建议和版权检测；目录明确不是反向图片搜索或相似素材检索，故归 keyword 辅助候选。
- **123RF** (v4-123rf) → **reverse**；mode=manual；证据：https://www.123rf.com/reverse-search/。
- **Stocksy** (v4-stocksy) → **reverse**；mode=manual；证据：https://support.stocksy.com/hc/en-us/articles/38721202824340-Can-I-do-a-Visual-Search。
- **Pond5** (v4-pond5) → **reverse**；mode=manual；证据：https://www.pond5.com/help/en/articles/10086049-searching-using-pond5-visually-similar-search。
- **视觉中国** (v4-vcg) → **reverse**；mode=manual；证据：https://explugins.vcg.com/。
- **Icons8** (v4-icons8) → **reverse**；mode=manual；证据：https://icons.docs.icons8.com/。
- **Graphic Image Park** (v4-graphic-image-park) → **reverse**；mode=manual；证据：https://www.graphic-image.inpit.go.jp/。
- **Australian Design Search** (v4-au-design) → **reverse**；mode=manual；证据：https://search.ipaustralia.gov.au/designs/search/quick。
- **IPONZ Trade Mark Check** (v4-nz-trademark) → **reverse**；mode=manual；证据：https://www.iponz.govt.nz/get-ip/trade-marks/search/。
- **WIPO Global Brand Database** (v4-wipo-brand) → **reverse**；mode=manual；证据：https://www.wipo.int/en/web/global-brand-database/faqs_branddb。
- **TMview** (v4-tmview) → **reverse**；mode=manual；证据：https://www.tmdn.org/static/tmdsview/tmview/helpFiles/en/help.html。

严格分类得到旧 design 候选 19 reverse + 1 keyword = 20。预期 29/11 等价于把 20 个旧 design 全部放入 reverse；但 Dreamstime 的目录证据明确反对这种做法。若后续业务定义希望将 Dreamstime 放在 reverse 分组展示，必须标注为图片分析辅助，仍不得作为反向搜索执行器。

## 4. 候选隔离与特殊能力

- 40 条候选均保持 pending-review、enabled=false、executable=false、NOT_VERIFIED；人工交接模式不等于人工测试通过。
- mode=research 候选不因分组归类变成可执行项；mode=manual 只表示人工交接能力声明。
- 素材库检索（Unsplash、Adobe Stock、Shutterstock、PIXTA、Alamy、Magnific、Getty、iStock、Depositphotos、123RF、Stocksy、Pond5、视觉中国、Icons8）是各自素材库内检索，不是全网反搜。
- 商品图检索（IKEA、Wildberries、Alibaba、Etsy、eBay、AliExpress、淘宝、1688、Amazon、AiPrice、SearchByImage）归 keyword/product-search；移动端证据不得推断桌面网页可用。
- 商标/外观设计检索（Australian Design Search、IPONZ、WIPO、TMview）归 reverse 视觉检索展示组，保留法律免责声明与手动操作边界。Graphic Image Park 已于 2026-12-28 停服，保留历史记录，不做长期适配。
- WIPO 明确禁止机器人自动查询、抓取和批量下载；不得让候选分类迁移绕过该限制。
- RIMG 有第三方转发与日志保留风险；不得上传保密或个人敏感图片。

## 5. 10 个研究专用排除项

- v4-google-cloud-vision — Google Cloud Vision（api/research）
- v4-naver-smartlens — NAVER SmartLens（reverse/research）
- v4-chatgpt — ChatGPT（semantic/semantic）
- v4-gemini — Gemini（semantic/semantic）
- v4-perplexity — Perplexity（semantic/semantic）
- v4-cloudinary — Cloudinary Visual Search（api/research）
- v4-claude — Claude（semantic/semantic）
- v4-copilot — Microsoft Copilot（semantic/research）
- v4-adobe-stock-api — Adobe Stock API（api/research）
- v4-shutterstock-api — Shutterstock API（api/api-offline）

以上 10 项保持 research-only，不进入 145 条管理目录；不得与 40 个 pending 候选混淆。

## 6. 26 个地区试验记录

- 26 条均为正式目录中的 regionCandidate=true 子集，不是新增资源。
- 详见 JSON 的 regionTrials，保留原 ID、市场参数、分类和地区名称。
- 迁移时不得清除地区标记、市场参数或 URL。

## 7. 运行时影响与 A2–A6 交接

1. engine-registry.js 当前 CATEGORY_MAP 将 stock/design 映射到 design；A2 应改为两分类映射，同时不让研究/人工候选获得正式执行资格。
2. initial-site-config.js 的 enabled.design 包含上述 6 个正式 ID；迁移到 enabled.keyword 时必须与已有关键词启用状态去重，并保留用户显式禁用/自定义配置。
3. options.js、popup.js、background.js、gallery.js 均存在 design 分类或历史任务读取路径。新写入规范化与旧数据只读兼容必须分开处理。
4. visual-v4/manual-handoff.js 人工候选协议要求 MANUAL_ONLY、formalExecutorEligible=false、automatedUpload=false、automatedSubmit=false、automatedCollection=false。候选测试必须走独立人工入口。
5. adapters/visual-entry.js 中 designSurface() 是适配器/视觉入口语义，不是第三种资源业务分类；不得因清理 category=design 而删除。
6. 正式搜图 ID 与关键词 ID 必须独立保留；同一品牌不意味着同一执行模式或同一适配器。

## 8. 证据与未执行项

| 项目 | 状态 |
|---|---|
| 源码结构/分类/ID/URL/候选状态审计 | PASS（静态源码身份核对） |
| 145 条逐项矩阵 | PASS（见 JSON） |
| 外部网站人工测试 | NOT_RUN |
| Windows Chrome 实机测试 | NOT_RUN |
| A2 迁移代码 | NOT_RUN（A2 负责） |
| A3–A5 界面/任务回归 | NOT_RUN（各负责人负责） |
| A6 完整 CI / Guard / 动态台账准入 | NOT_RUN（A6 负责） |

回退原则：本 A1 提交仅增加审计产物，不触碰业务数据。若分类建议被后续证据推翻，保留原矩阵并新增审计版本；业务迁移回滚由 A2 使用原始配置快照与稳定 ID 完成。

## 9. 源码身份

- engines.js: 869b90d2d4dbe0201630de74563cb1c614723c96
- engine-registry.js: 3f18cec8759d0120eac8ccd0591630369d7075d3
- research/v4-visual-lab/catalog.js: 5c57bbf7a8541d5b29cfe87246e247a191ddb945
- research/v4-visual-lab/expansion.js: 575748bd8852d84ae0ea24a357b84e482fdeadc2
- visual-v4/candidates.js: 47320565e1ced4b8144bd7a00dc09bcd3fdacaec
- initial-site-config.js: 086c56a67f62addef6e56b285e3c92907c474f1b

本文件不更新 A6 所有的唯一动态验收台账；请 A6 将 A1 交付映射回现有活动任务行，避免产生第二份任务队列。
