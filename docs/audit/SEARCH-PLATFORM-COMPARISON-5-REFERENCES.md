# 镜搜搜索平台融合研究｜五项参考对象源码与框架对比

日期：2026-11-27  
镜搜基线：`74e96d0`  
本轮开发：当前网站/多标签页 Google 定向候选（基于 Search the current site 10.7 行为独立实现）

## 一、研究对象与证据等级

| 对象 | 研究材料 | 证据等级 | 不能声称的内容 |
|---|---|---|---|
| Google Programmable Search Engine（PSE） | Google 官方配置说明；`annotations.xml`、`context.xml` 数据结构及 FILTER/BOOST/DEMOTE/ELIMINATE 语义 | 官方配置/接口级 | Google 搜索服务端源代码并未公开；XML 不等于 PSE 后端源码 |
| Chrome 原生自定义站点搜索 | Chrome 官方搜索引擎帮助；Chromium `TemplateURL`、`TemplateURLService`、搜索表单发现相关源码 | 浏览器源码级 | Chrome Web Store 产品本身不等于所有 Chrome 搜索配置均可由扩展 API 读取 |
| ContextSearch web-ext | GitHub 上游源码，固定研究提交 `86319ae16673a9d52c80c1729946873ded7fc83e`；目录树、导入导出、OpenSearch、模板与表单发现代码 | 扩展核心源码级；上游声明 MPL-2.0 | 不把上游源码直接复制进镜搜；不同分支/版本的功能需以对应提交为准 |
| Search the current site 9.4 | ChromeAppHeroes 历史归档 `9.4_0`，固定仓库提交 `50e71a3d291337d3c9d8a9ccfd07a0be115f04e1`；仓库根许可 GPL-3.0，扩展目录无独立许可文件 | 历史核心源码级 | 不是当前商店版本；不能代表 10.7 |
| Search the current site 10.7 | 用户提供的官方 CRX3；已提取 Manifest、全部 JS/HTML、locale 与资源；CRX 内无 LICENSE/COPYING/NOTICE | 实际发行包源码级；CRX3 三个签名均通过，开发者 ID 与扩展 ID 匹配，ECDSA 证明匹配 Chromium 固定的 Chrome Web Store publisher key | 未完成真实用户 Chrome 安装验收；不可假定 10.7 源码可自由复用 |

## 二、五项能力对比

| 能力 | Google PSE | Chrome 原生站点搜索 | ContextSearch | Search current site 9.4 | Search current site 10.7 |
|---|---|---|---|---|---|
| 核心目标 | 配置一个 Google 专题搜索引擎 | 把网站搜索模板注册为浏览器搜索快捷方式 | 管理和调用大量搜索引擎 | 对当前网站执行 `site:` 搜索 | 对当前网站执行 `site:` 搜索 |
| 搜索范围 | 网站注释、标签、过滤和权重 | URL 模板决定 | 引擎定义及目录组织 | 当前域名/路径/选中标签 | 当前域名/路径/选中标签 |
| 多站集合 | 支持配置范围/标签 | 取决于模板 | 多引擎/文件夹 | 可合并高亮标签 | 可合并高亮标签 |
| 搜索模板 | XML/服务配置 | OpenSearch/TemplateURL | GET/POST、OpenSearch 等 | 固定 Google/Yahoo/Bing/Yandex URL | 固定 Google/Yahoo/Bing/Yandex URL |
| 表单发现 | 不属于本地扩展功能 | Chromium 可发现网页搜索表单 | 有网页表单发现入口 | 无 | 无 |
| 外部配置导入 | annotations/context XML | OpenSearch/浏览器设置流 | JSON/目录树/引擎配置 | 无通用导入 | 无通用导入 |
| 浏览器书签 | 无 | 无原生站点搜索导入承诺 | 不以书签导入为主 | 无 bookmarks 权限 | 无 bookmarks 权限 |
| 以图搜图/图像采集 | 非核心 | 非核心 | 通用搜索工具，不是专业图像采集库 | 无 | 无 |
| 结果解析/分页 | Google 服务端结果 | 由目标搜索服务处理 | 依搜索引擎配置 | 只打开搜索结果页 | 只打开搜索结果页 |

### 结论

四个产品各自解决不同层级的问题：

- PSE：**搜索范围与排序策略怎么配置**。
- Chrome 原生站点搜索：**网站搜索模板怎么被发现、注册和调用**。
- ContextSearch：**大量搜索引擎如何导入、分组、配置和快速调用**。
- Search the current site：**用户当前浏览的网站如何快速转换成一个站点限定查询**。

镜搜应作为视觉搜索与资源采集平台，把以上能力作为输入/配置/搜索范围层融合，而不是复制成四套并行后台。

## 三、Search the current site 9.4 → 10.7

| 模块 | 9.4 | 10.7 | 判断 |
|---|---|---|---|
| Manifest | V2 | V3 | 完成 MV3 迁移 |
| 后台 | background scripts | `service_worker.js` | 适配 MV3 生命周期 |
| Toolbar | `chrome.browserAction` | `chrome.action` | API 迁移 |
| 页面脚本 | `chrome.tabs.executeScript` | `chrome.scripting.executeScript` | API 迁移 |
| 选中文字 | runtime message + injected script | scripting promise 直接返回 | 简化数据回传 |
| Context menu | 创建项内联 `onclick` | `contextMenus.onClicked` | 事件 API 迁移 |
| 多标签 | `tabs.query`/旧式接口组合 | `tabs.query` + `highlighted` | 继续支持多选标签 |
| 标签 URL | 使用 `tab.url` | 增加 `pendingUrl` 回退 | 改善导航中状态 |
| 配置存储 | `storage.sync`，含 localStorage 迁移 | `storage.sync` | 继续同步设置；迁移代码不再位于当前版本 |
| 范围算法 | 域名后缀 + 路径前缀 | 基本保留 | 旧算法缺陷未随 MV3 迁移解决 |
| 选中文字回退 | 100ms 空查询回退 | 仍为 100ms | 异步竞态仍存在 |
| 搜索引擎 | Google/Yahoo/Bing/Yandex | 相同四个 | 没有升级为自定义引擎平台 |

### 10.7 源码审计结论

10.7 是成熟、轻量的站点搜索启动器，架构清楚，权限也采用 `activeTab` 加可选 `tabs` 的方式。但它不负责书签、引擎配置导入、图像采集、结果解析或资源归档。

静态/逻辑审计复现以下风险：

1. `www.example.co.uk` 会生成 `site:co.uk`，可能把范围扩大到公共后缀。
2. `decodeURI(path)` 遇到畸形百分号编码会抛 `URIError`。
3. 多标签域名去重只比较字符串后缀，没有 DNS 标签边界判断。
4. MV3 manifest 使用 `action`，后台却仍调用自 Chrome 97 起弃用的 `ShowPageAction`；官方推荐 `ShowAction`。这是兼容风险，需真实宿主验证其表现。
5. 选中文字读取与 100ms 空查询回退存在竞态。
6. 没有 `bookmarks` 权限，也没有 OpenSearch、ContextSearch JSON 或自定义引擎注册表。

## 四、镜搜融合方案

### 统一输入层

- 浏览器书签：通过用户明确授权的 `chrome.bookmarks.getTree()` 只读读取，保留文件夹路径。
- HTML 书签：解析 Netscape Bookmark 格式，保留层级。
- Chrome/OpenSearch 模板：规范化 `%s`、`{searchTerms}` 等占位符。
- ContextSearch JSON：目前安全导入 GET 模板；POST 保留待做，不能伪装为 GET。
- Google PSE XML：仅把可验证的 FILTER 正向范围转为候选；BOOST/DEMOTE/ELIMINATE 不降格成普通 `site:`。存在 ELIMINATE 时禁止转换，避免扩大搜索范围。
- 当前网页/已打开网页：只读取明确选择/确认后的 HTTPS 标签页 URL 与标题，不读取页面内容。

### 统一候选结构

候选进入同一预览和注册表，记录来源、目录路径、模板、范围和来源类型。所有 Google 定向候选默认不勾选；保存时复核模板、去重并保留来源元数据。

### 当前网站范围策略

Search the current site 10.7 的路径层级选择值得吸收，但不能复制它的父域名推导。镜搜不带公共后缀数据库时只生成：

- 当前 URL 的精确主机；
- 从当前 URL 实际观察到的目录前缀；
- 不推断 `co.uk`、`com.au` 等父后缀；
- 不把 query/hash/token 写进来源 URL；
- 同一模板去重；
- 候选由用户勾选后才保存。

## 五、本轮代码融合

基于 JingSou `74e96d0` 增加：

1. `JingSouBookmarks.collectGoogleSiteScopes()`：将已打开 HTTPS 标签页转为主机/目录级 Google 定向候选，限制 30 个标签页、500 个候选。
2. 设置页增加“最近访问的网站”和“已打开网站批量生成”两个入口。
3. 候选追加到当前预览，不覆盖已导入书签/PSE 候选；按模板去重。
4. 当前标签页来源写入 `discovery.originSource=current-tabs`，保存仍需人工勾选。
5. 来源 URL 移除 query/hash，防止将会话令牌等参数写入资源配置。
6. 测试覆盖 `co.uk` 不生成、`notexample.com` 与 `example.com` 不混淆、HTTP/内部/凭据/非标准端口拒绝、目录范围、重复和数量上限。

## 六、回归结果与限制

| 验收 | 结果 |
|---|---:|
| 镜搜全量 Node 脚本与 JS 语法 | 214/214 |
| 镜搜 Python 回归脚本 | 16/16 进程通过 |
| 书签/当前站点/ContextSearch/PSE 离线 Chromium DOM | 25/25 |
| 当前网站范围单元测试 | 11/11 |
| Search the current site 10.7 静态/逻辑审计 | 19/19 |
| 10.7 核心 JS 语法 | 6/6 |

限制：离线 Chromium 测试对 Chrome API 使用模拟对象；没有把第三方扩展安装进用户 Chrome，没有对 Google/Yahoo/Bing/Yandex 的实时搜索结果作通过声明。`license_provenance.py` 的公共分发许可证门禁仍为 BLOCKED；ContextSearch 上游声明 MPL-2.0，9.4 归档位于 GPL-3.0 仓库，10.7 CRX 没有附带许可文件。本轮只独立实现行为，不复制第三方代码。CRX3 验证遵循 Chromium `crx3.proto` 的签名输入格式，并将 ECDSA 公钥 SHA-256 与 Chromium 固定的 `ecdsa_2017_public` publisher key hash 比对。

## 七、参考链接

- Google Programmable Search Engine: https://developers.google.com/custom-search/docs/overview
- Chrome 管理搜索引擎: https://support.google.com/chrome/answer/95426
- Chromium TemplateURL: https://github.com/chromium/chromium/tree/f28a3f3cf08e0590ad6fd5b1c75d0f2d2f44d349/components/search_engines
- Chromium 搜索表单发现: https://github.com/chromium/chromium/tree/f28a3f3cf08e0590ad6fd5b1c75d0f2d2f44d349/chrome/browser/ui/search_engines
- ContextSearch web-ext: https://github.com/ssborbis/ContextSearch-web-ext
- Search the current site 10.7 Chrome Web Store: https://chromewebstore.google.com/detail/search-the-current-site/jliolpcnkmolaaecncdfeofombdekjcp
- Search the current site 9.4 archived source: https://github.com/zhaoolee/ChromeAppHeroes/tree/50e71a3d291337d3c9d8a9ccfd07a0be115f04e1/backup/079-search-the-current-site/jliolpcnkmolaaecncdfeofombdekjcp/9.4_0
- Chrome Extension permission guidance: https://developer.chrome.com/docs/extensions/develop/security-privacy/user-privacy
- ContextSearch license/repository: https://github.com/ssborbis/ContextSearch-web-ext
- Chrome declarativeContent API: https://developer.chrome.com/docs/extensions/reference/api/declarativeContent
- Chromium CRX3 schema: https://chromium.googlesource.com/chromium/src/+/HEAD/components/crx_file/crx3.proto
- Chromium CRX publisher verifier: https://chromium.googlesource.com/chromium/src/+/refs/heads/main/components/crx_file/crx_verifier.cc
