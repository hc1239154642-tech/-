# S61—S63 | 外部搜索系统融合与范围保护（DEV）

基线 e17b43e9d43a15d2e5eeba86767bed46b54bd9cb；未增加正式大版本号。本批只借鉴公开接口、行为和数据契约，未复制第三方运行代码。

## 固定参考证据
- Google PSE：<https://developers.google.com/custom-search/docs/context>、<https://developers.google.com/custom-search/docs/annotations>。服务端闭源，官方配置/API级。FILTER/BOOST/ELIMINATE 不等价于普通站点搜索；任何 ELIMINATE 记录存在时仅预览全部 FILTER，暂不转换。无排除的转换亦为候选，非 PSE 等价排名。实际 PSE 配置导出、授权 API、结果范围验证 NOT_RUN。
- Search the current site 9.4：<https://github.com/zhaoolee/ChromeAppHeroes/tree/50e71a3d291337d3c9d8a9ccfd07a0be115f04e1/backup/079-search-the-current-site/jliolpcnkmolaaecncdfeofombdekjcp/9.4_0>；核心源文件 manifest.json、functions.js、popup.js、background.js、options.js、options_storage.js、punycodeconverter.js 已读，MV2；仓库 GPL-3.0 不证明第三方扩展自身许可。仅参考行为，未复制。域名与路径、搜索语法、入口与权限。历史版不是最新版。
- Search the current site 10.7：<https://chromewebstore.google.com/detail/search-the-current-site/jliolpcnkmolaaecncdfeofombdekjcp?hl=zh-CN>，2026-03-16，68.45 KiB；官方更新 CRX 下载 DNS failure (curl 6)，网页读取也失败；未取得二进制包，9.4→10.7 源码差异 NOT_RUN。
- ContextSearch web-ext：<https://github.com/ssborbis/ContextSearch-web-ext/tree/86319ae16673a9d52c80c1729946873ded7fc83e>；2026-11-26 主分支 1.48.5.6，src/chrome_manifest.json MV3（blob a4bc2f9031df7bb6befe50c1b2675fb3d7dca6c3）。读取 src/import_export.js、opensearch.js、searchEngineUtils.js、inject_addContextSearchEngine.js、searchEngineManager.js、update_useroptions.js、nodes.js。主分支源码不是发行包字节认证。只支持安全 UTF-8 GET 子集；POST、额外 params、脚本、bookmarklet、隐藏节点等跳过。真实用户导出样本尚未验收。
- Chromium：<https://github.com/chromium/chromium/tree/f28a3f3cf08e0590ad6fd5b1c75d0f2d2f44d349>。2026-11-27 主分支，读取 components/search_engines/template_url.cc (1cf7481c3b90da45b6b1be3dbf7e5ab7f1e2d5f3)、template_url_service.cc (6eff28d2585377cfc1f969406bd4d49113a2fbb0)、chrome/browser/ui/search_engines/search_engine_tab_helper.cc (7c61d9feb520f67ac50b747b720218398ce05846)、docs/site_search_explainer.md。原生模型、发现、激活、替换权限及 URL 往返验证。不是用户已装 Chrome 二进制版本，扩展没有公开原生 TemplateURLService 枚举接口；不读写浏览器内部数据库。

## 改动、风险、回归
- browserTree、资源工作台预览/选择性导入、路径/名称/URL 多重集合追加去重；原浏览器书签只读。不是基于稳定原始ID的双向/实时同步，改名/移动可能产生新的导入记录。
- %s、{searchTerms} 转 {query}；ContextSearch JSON GET 导入与正式搜索路由一致性。拒绝同域登录页、重复参数、跨域、异常端口及不安全路径关键词。GET 路由严格匹配，带额外合法跟踪参数/重定向的真实站点可能需后续专用规则。仅 URL 验证不代表内容证据或搜索真实成功。
- Google site: 图片候选：仅精确 hostname 与路径前缀，不推断父域；无 PSL 不生成注册域边界。Google site: 是索引检索范围提示，非访问控制。PSE FILTER 候选默认不勾选；ELIMINATE 存在时禁止降级，BOOST/DEMOTE 不能伪装成排名等价。
- 新增专项：Node 12/12，设置页 Chromium 19/19，工作台 Chromium 9/9；原始 Rainsee 22/22、旧书签 19/19；全量 Node 脚本 108/108、非 vendor JS 105/105。原始书签 13,860 链接/291 文件夹，旧 10,000/10,001 边界实际二分14探针。浏览器 API 和存储为离线 mock，原生 Chrome 书签、真实第三方站点、授权 API、104引擎、22 BUG 最终核销、独立审查均未关闭。
- 自审发现的最小反例：term 参数被通用 guard 拒绝；同域 /login?q=... 被错误接受；k12.ca.us 自动父域越界；PSE 单独 ELIMINATE 被丢弃。修改后专项验证。未完成第三方最新发行包全量对比、OpenSearch XML 导入、表单发现 UI、POST、自动书签变更事件同步、原生 MV3 host、发布许可。
- 用户原始私密书签/JSON/IMU 测试原件在外部资料库，不入本轮 Git 或公开归档；仅保留脱敏统计。无中间安装包。
