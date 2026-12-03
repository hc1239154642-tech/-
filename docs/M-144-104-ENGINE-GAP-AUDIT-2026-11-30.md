# M-144｜104 个正式引擎适配缺口审计（2026-11-30）

## 当前事实

读取当前 Git 中的 `docs/EF-G-104-engine-rule-matrix.csv`，按 CSV 正确处理引号和字段后复核：

- 矩阵共 104 行，104 个唯一 ID。
- 分类：reverse 44、keyword 54、design 6。
- `liveVerified=true`：0/104。当前没有任何正式引擎可以记为真实网站逐站验收通过。
- `engine-id`、`adapter-family`、`shared-policy` 仅表示身份、适配家族或共享策略归属，不代表该站点真实入口、上传、提交、解析或分页已通过。

## 关键未知字段

| 字段 | unknown 数量 | 主要风险 |
|---|---:|---|
| popup | 70/104 | 真实弹窗/二级入口尚未确认 |
| visual-entry | 65/104 | 相机、上传、网页图片入口尚未逐站确认 |
| upload | 62/104 | 文件选择器、拖放、上传限制未确认 |
| limits | 62/104 | 文件格式、大小、像素限制未确认 |
| method | 61/104 | GET/POST/表单提交方式未确认 |
| semantics | 60/104 | 结果是否属于反搜/图库内相似/关键词等语义边界 |
| structure | 60/104 | 结果 DOM/嵌套结构未确认 |
| result-route | 60/104 | 提交与结果页/异步结果之间的路由关系未确认 |
| negative | 60/104 | 空结果、验证码、登录墙、错误页等反例未充分记录 |
| errors | 60/104 | 错误状态和可观测信号未充分记录 |
| recovery | 60/104 | 失败后的安全恢复机制未逐站确认 |
| evidence | 60/104 | 可复核的实站证据链未建立 |
| result | 47/104 | 结果提取规则未知 |
| pagination | 47/104 | 数字分页/滚动/续批机制未知 |
| keyword | 44/104 | 关键词字段及语义尚未逐站核验 |

## 适配家族分批顺序

以下是基于现有矩阵的实施优先级，不是已完成的适配结果：

1. **第一组：主流反向搜索入口**：Google Lens 8 个地域记录、Bing Visual 9 个地域记录、Yandex 20 个地域记录。先确认基础入口，再逐地区验证域名、上传控件、限制、结果结构和异常差异；不得用一个地区通过替代其它地区。
2. **第二组：Pinterest**：Pinterest Lens 6 个地域记录与 Pinterest 23 个关键词/设计入口记录分开验收，重点防止 Lens、关键词搜索、网页相机入口互相误触发。
3. **第三组：专业图像/设计检索**：TinEye、Lenso、百度、SauceNAO、Ascii2D、IQDB、商用素材图库和设计专用站点，按能力类型建立独立契约，不强行套用通用上传流程。
4. **第四组：关键词与区域搜索**：Google/Bing/Yandex 地域站、Yahoo、Naver、SearXNG 及中文设计素材站，分别验证查询参数、跳转、分页和结果提取。

## 本批新增的自动门禁

新增 `tests/104-engine-matrix-integrity.cjs` 并接入 M-144 workflow，校验：

- 矩阵字段结构和 CSV 列数。
- 104 行、唯一 ID、分类总数。
- 每个矩阵维度必须有明确状态。
- 只有该类别适用的行为维度都具有具体站点证据值时，才允许 `liveVerified=true`；身份字段 `entry` 不作为验收证据，`keyword` 仅对 keyword 类强制；`unknown`、`engine-id`、`adapter-family`、`shared-policy` 不能冒充实站验证。

当前矩阵仍全部为 `liveVerified=false`，新增测试不会把共享策略误报为逐站通过。

## 未关闭门禁

- 104 个站点真实浏览器逐站验收：0/104。
- GitHub Actions Node 20/Playwright：当前 Job 没有生成任何 steps，仍为 ENVIRONMENT_BLOCKED / NOT_RUN。
- Windows Chrome MV3：未实机验收。
- 22 项历史 BUG：本地证据回放不等于真实宿主门禁关闭。


### 门禁适用字段修订

`liveVerified` 采用按类别适用字段检查：reverse/design 要求视觉入口、上传、方法、限制等字段；keyword 要求关键词入口与文本检索链路字段。`entry` 仅为引擎身份字段，不作为行为验收证据；避免用不适用字段阻断本可完成的逐站验收。


## 下一批次｜正式引擎目录与 104 矩阵双向一致性门禁

- 新增独立测试 `tests/104-engine-catalog-parity.cjs`，直接读取生产 `engines.js` 的 `ENGINE_CATALOG`，与 `docs/EF-G-104-engine-rule-matrix.csv` 比较 104 个 ID、名称、分类及数量。
- 增加 Google Lens 8 项、Bing Visual 9 项、Yandex 20 项、Pinterest Lens 6 项的地域记录数量和 URL 模板隔离检查，防止矩阵与正式目录漂移，或把一个地区的配置误当成所有地区相同。
- 这只是生产目录/证据矩阵一致性检查，不会把 `liveVerified` 改为 true，也不替代逐地区实站验收。


## Google Lens 区域入口整改（本轮）

- 旧 `uploadHome()` 将 Google Lens 英国、日本地区也指向 `google.com.hk`，未遵循各自 `hl/gl` 区域模板。
- 新增 `adapters/google-region-policy.js`，将 8 个区域 ID 映射到对应 Google 搜索域名：国际 `.com`、香港 `.com.hk`、日本 `.co.jp`、英国 `.co.uk`、德国 `.de`、法国 `.fr`、加拿大 `.ca`、澳大利亚 `.com.au`；同时从该引擎自身模板复制 `hl/gl`。
- 后台本地图片上传入口改为调用统一策略，未知地区 ID 或无效模板 fail-closed。新增 Node 测试验证 8 个 ID 的 host、hl/gl 和未知 ID 拒绝。
- 这是入口 URL 路由配置修正，不是 Google Lens 实站上传/结果采集验收；`liveVerified` 保持 false，仍需逐地区在 Windows Chrome 中验证实际重定向、上传控件和结果链。


## 2026-12-01｜43 个优先区域入口只读探测（GitHub Actions Run #303）

新增 `tests/104-engine-entry-probe.py`，通过临时 Playwright Chromium 对第一组区域目录进行只读 GET 页面探测，不上传文件、不点击、不提交、不采集结果、不登录，不写入 `liveVerified`。范围为 Google Lens 8、Bing Visual 9、Yandex reverse/keyword 20、Pinterest Lens 6，共 43 条正式目录记录。报告作为 Actions artifact 保存 14 天。

- 入口 HTTP 可达：41/43。
- 导航/DNS 阻断：2/43，均为 `yandex.ge`，分别对应 `yandex-ge` 与 `yandex-ge-images`。
- Google Lens 8 条首页来源均跳转至 `www.google.com/?olud`；这只说明通用入口根域会按地区/会话重定向，不能证明 Lens 上传路径或地区结果差异。
- Bing 9 条首页入口均返回 HTTP 200；8 条区域首页可见至少一个文件输入控件，基础 bing-visual 首页根入口未见文件输入控件。控件存在不等于上传成功。
- Yandex 的国际、RU、TR、KZ、BY、UZ、AZ、MD、AM 入口均返回 HTTP 200；GE 的旧 `yandex.ge` 两条均 DNS 不可解析。
- Pinterest Lens 6 个地域入口均返回 HTTP 200；本探测打开的是主页/入口，不证明 Lens 上传面板存在。

### Yandex Georgia 路由更正

官方 Georgia 首页 `https://yandex.com.ge/` 可访问，页面的 Images 服务链接指向全球 `https://yandex.com/images/`，没有证据支持原目录中的 `yandex.ge/images/search`。因此：

- `yandex-ge` 和 `yandex-ge-images` 保留原 ID，但改为 `mode=assist`、手动打开 `https://yandex.com.ge/`；不再伪装为地区专用自动上传/关键词路由。
- 删除失效 `yandex.ge` 的上传主机、文件控件和结果解析映射；移除其内容脚本注入与旧主机权限，增加官方 `.com.ge` 首页权限声明。
- 能力目录不再把 Georgia 手动入口归入受信任的 Yandex 自动上传家族。
- 104 矩阵对应两行仍保持 `liveVerified=false`，并明确标注手动入口及全球图片服务跳转边界。

来源：Yandex Georgia 官方首页及其 Images 链接；Yandex 官方浏览器帮助说明图片搜索是 Yandex Images 能力。该修正仅是安全入口降级，不是 GE 图片搜索/上传/结果解析验收。

## 2026-12-01｜实际模板入口路径只读复测（GitHub Actions Run #315）

第二版探测已从单纯首页/根域改为读取生产目录中的正式模板路径，并移除 URL 图片参数、查询文字等搜索负载；保留安全地区参数（例如 hl/gl、market、rpt）。对每条记录只执行页面导航和 DOM 只读观察，不上传、不点击、不提交、不登录、不采集结果。

- Google Lens：8/8 页面导航可达；7/8 页面检测到 file input；8/8 检测到“Search by image”相关可见控件标签。所有地区模板在当前无图片参数时最终均跳转到 Google 通用主页 www.google.com/?olud，因此地区上传/结果差异仍未验证。
- Bing Visual：9/9 页面导航可达；9/9 检测到 file input；7/9 有可见图片搜索相关控件标签。德国、日本页面在 14 秒超时版本曾失败，改为并发 3 路、20 秒导航超时后均返回。
- Yandex：20/20 页面导航可达；18/20 检测到 file input。国际、RU、TR、KZ、BY、UZ、AZ、MD、AM 各自模板页面均可导航；GE 两项现在是官方 .com.ge 手动入口，没有上传控件，未再使用失效 .ge 主机。
- Pinterest Lens：6/6 首页导航可达，但全部重定向到各自 Pinterest 根主页；0/6 检测到 file input 或可见图片上传控件。不能据此宣称 Lens 上传入口已通过。
- 总计：43/43 导航可达；34/43 检测到 file input；17/43 检测到可见图片搜索相关控件标签。

**解释边界：** file input 只证明当前只读 DOM 中存在文件控件，不代表该控件可见、可交互、可接受文件或成功上传；可见按钮文字也不等于上传成功。Google/Pinterest 重定向、Yandex 不同地区的控件差异和 Bing 个别地区 DOM 均须在 Windows Chrome 中继续核验。矩阵所有 104 行 liveVerified 仍为 false；本次 43 条探测只提供入口页面证据，不改变任何站点验收状态。

Artifact：jingsou-104-entry-surface-18d5f22615190643d483d77dd4eef822eefc1e78（GitHub Actions 保存 14 天）。

## 2026-12-01｜Yandex 文件控件结构证据与适配器收敛（Run #319）

在只读模板入口路径探测中，Yandex 20 条 reverse/keyword 记录全部 HTTP 可达，其中 18 条页面存在文件输入控件。18 条控件均观察到 className 为 CbirCore-FileInput、accept 为 image/*；国际页和部分关键词页可见“Image search / Upload image”文字，其余页面为隐藏文件输入，需用户操作入口和上传链路实测。Georgia 两条 manual-assist 首页没有文件输入。

**发现并修正：** 原 yandex-kz 上传规则只使用 input[type=file]#image-search.image-search__picker，与当前 KZ 页观察到的 CbirCore-FileInput 不匹配；其余 Yandex 地区原来使用过宽的 input[type=file]。现对 9 个可自动上传的 Yandex reverse 地区统一将 input.CbirCore-FileInput[type=file] 设为首选 selector，并保留旧通用/哈萨克选择器作为兼容 fallback。没有新增自动点击或提交，也没有把 keyword 页面自动纳入反搜上传执行器。新增独立契约测试，核对 9 个地区规则及 KZ fallback。

**限制：** 文件控件是隐藏的，DOM 观察不等于扩展可安全写入文件，也不证明服务器收到图片、业务搜索成功或结果解析正确。该整改只改善 selector 优先级；Yandex 9 个地区的实际上传、成功回执、结果、分页仍需逐站实机验收。所有 104 个矩阵 liveVerified 继续 false。

## 2026-12-01｜Yandex 适配器 selector 整改回归回执

- 检查点：7b11519b419a9d77b4d757cc5bd75c1bf2da9586
- Run #321（46556257387）与 Run #322（46556264252）：两次均 52/52 步骤成功。
- 新增 Yandex selector 契约检查通过：9 个自动反搜地区优先使用只读探测观察到的 input.CbirCore-FileInput[type=file]；KZ 保留旧 selector 作为 fallback；Georgia 不进入自动上传能力组。
- 43 条入口探测仍为只读观察，不进行文件选择、点击或提交；所有 104 行 liveVerified 保持 false。
- 新增 selector 是基于 GitHub Runner 公共页面的 DOM 快照，尚未在用户 Windows Chrome、登录态、不同语言/AB 实验和真实上传链中验证；若实机出现不同 class 或 shadow root，应记录失败样本后再调整。


## 2026-12-01｜扩展至 47 条的区域与专业引擎入口只读探测（Run 46568004363）

在原 43 条 Google Lens、Bing Visual、Yandex、Pinterest 区域记录之外，新增 4 个专业反搜入口：链图云（lianty）、3D溜溜（3d66-image）、知末（znzmo-visual）、集简（jjkjnet-visual）。探测仍只执行公开入口 GET 与只读 DOM 观察，不登录、不点击、不选择文件、不提交、不采集结果、不翻页；不会修改 `liveVerified`。

- 总计 47/47 条入口均收到 HTTP 200。
- 43 条区域记录仍为 Google 8、Bing 9、Yandex 20、Pinterest 6。
- 4 条专业记录均可访问，但不能据此认定搜索流程已通过：
  - **链图云**：最终地址为 `https://www.lianty.com/#/`；观察到 2 个可见 file input，同时页面文本命中登录/注册类词语。尚未确认其是否要求官方客户端、文件控件是否可用于当前网页工作流、提交和结果回执。
  - **3D溜溜**：首页 HTTP 200；观察到 2 个隐藏 file input、0 个可见 file input，页面文本命中登录/注册类词语。隐藏控件不作为自动上传依据，需先核实官方交互入口和登录要求。
  - **知末**：入口 HTTP 200；未发现 file input，唯一相关可见控件是“图片或文字生成 3D 模型”类入口，不是已证实的搜图上传控件。不得误把 3D 模型生成当作以图搜图。
  - **集简**：入口 HTTP 200，但重定向到 `/Home/User/login`；未发现 file input 或可见图片上传控件。登录后入口及权限仍未知。
- 全部 47 条记录中，34 条页面存在 file input，但仅 1 条记录存在可见 file input；18 条页面出现与图片搜索相关的可见控件标签。控件数量/标签均不是上传成功或业务结果证据。

**适配决策：** 不根据这次只读探测盲目新增选择器或提交动作。链图云和 3D溜溜继续保持现有 assist/人工辅助边界；知末与集简继续等待人工确认的真实搜索入口和双样本 DOM 证据；缺少稳定结果结构的引擎不补猜测型 parser。下一步需要在 Windows Chrome 中由用户登录并人工打开真实搜图入口，分别记录入口、文件控件、提交后结果页、首批结果卡及分页证据，再决定是否升级正式适配。

Artifact：`jingsou-104-entry-surface-6747690f2950680a98b6bf23e537dadf3b1bcd6d`（GitHub Actions 保存 14 天）。

**边界：** 该探测证明 47 个公开入口页面在本次 GitHub Runner 会话中可达；不证明桌面端权限、登录态、文件上传、服务端接收、结果解析、分页或 Windows Chrome 实机验收。104 个正式引擎的 `liveVerified` 仍为 0/104。


## 2026-12-02｜五站关键词结果页观察后的首批专用解析器

来源为 CI 只读 GET/初始 DOM artifact：`jingsou-104-keyword-result-surface-dbf227d63f05470c763c119017b6012483fd2409`，SHA-256 `7f228e7ef828c1c9ae567096ebe7c1ebbdc51e4c379d889975db90943b91ba1c`。不含页面 HTML、用户图片、查询历史或登录凭据。

| engineId | 观察到的结构 | 本轮决定 |
|---|---|---|
| baidu-images | `.cos-masonry-container-item` 32 个，30 个同时含图片与链接 | 新增百度图片专用 rule，运行时限定 image.baidu.com/search/index，要求图片预览和通过 publisherPageUrl 验证的来源页 |
| sogou-images | `.img-layout` 46 个，46 个含图片与链接 | 新增搜狗图片独立 parser，限定 pic.sogou.com/pics；不复用旧 sogou-visual 的不同 selector |
| so-images | `.cell` 30 个，30 个含图片与链接 | 新增 360 图片独立 parser，限定 image.so.com/i |
| duckduckgo-images | 页面可达，但没有图片结果卡片候选 | 不加 parser，保持 fallback/blocked |
| flickr | `.photo-list-photo-view` 25 个图片容器，但容器内来源链接为 0 | 不加 parser，等待图片与来源页关系证据 |

新增 parser 均要求真实预览图与经来源 URL 校验的页面链接同时存在，避免把孤立图片、图标、上传预览或搜索页装饰误收为结果。当前观察没有任何分页候选，三项新增规则不声明分页能力。

**验收边界：** 本轮只是基于观察结构补充专用解析器及合同测试；没有重新执行网站查询、点击、滚动、上传、翻页或采集。CI 的只读 artifact 不包含真实完整 DOM 树；动态 CSS 类可能变化。新增规则的 parser contract 通过不等于网站实测通过。104 引擎矩阵 liveVerified 仍为 0/104；百度/搜狗/360 的真实结果卡采集与 Windows Chrome 仍待验收，DuckDuckGo/Flickr 保持阻断。


## 2026-12-03｜12 条分页声明缺少来源的官方资料复核

本轮改用官方帮助/开发者文档复核，不重复运行已被本地网络策略阻断的八站浏览器探测。范围仍为静态来源审查，不代表实站 DOM 或分页交互验收。

| 范围 | 本轮找到的官方资料 | 能证明什么 | 不能证明什么 |
|---|---|---|---|
| Google Images（8 地区） | Google Search Central 的 Image SEO 与 Images Search Operators 文档：`https://developers.google.com/search/docs/appearance/google-images`、`https://developers.google.com/search/docs/monitor-debug/search-operators/image-search` | Google Images 的图片索引、`src:`/`imagesize:` 搜索操作符及图像筛选范围 | 没有说明 Google Images 网页端 8 个地区的下一页链接、滚动续批或结果游标 |
| Google Custom Search Image API（仅作边界对照） | `https://developers.google.com/custom-search/v1/reference/rest/v1/Search` | 独立 Custom Search JSON API 响应包含 `queries.nextPage`，并支持 `searchType=image` | 这是授权 API，不是 Google Images 网页端；不得把 API 的 nextPage 元数据移植为网页分页规则 |
| SauceNAO | 官方 Options & Info：`https://saucenao.com/options.php` | 官方说明图片编辑、结果图交互等功能 | 页面没有公布结果分页/下一页契约 |
| Sogou | 官方搜索结果页帮助：`https://help.sogou.com/h5/pages/help/result`；个性设置：`https://help.sogou.com/personal.html?v=1` | 通用网页搜索结果页有底部更多结果/翻页导航，并可设置每页条数 | 不能据此证明 Sogou 以图搜图/识图专用页面使用相同分页 DOM 或请求机制 |
| 知末 SU、集简识图 | 本轮未找到可复核的官方分页说明 | 无新增来源证据 | 不推测下一页参数、按钮或滚动机制 |

**处理结论：**
- 12 个 `paginationRuleEvidenceMissing` ID 全部保持原状态，不新增伪造的 `continuationEvidence` URL。
- Google Images 网页端、SauceNAO、知末 SU、集简、Sogou 识图的分页行为仍为未知；现有受限/legacy-guarded 策略继续保守执行。
- `tests/104-engine-runtime-coverage.cjs` 继续锁定 12 条无来源声明、100 条无站点级分页来源、4 条有来源参考的统计边界。
- 本轮没有提升任何 `liveVerified`、`paginationEvidenceVerified` 或 Windows Chrome host acceptance 状态。
