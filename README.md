# 🔎 镜搜 JingSou

**中文** · [English](README.en.md)

> 面向 Chrome / Edge 的 Manifest V3 图片搜索与网页图片采集扩展：多引擎以图搜图、关键词找图、分页采集、原图筛选和批量下载。

![Version](https://img.shields.io/badge/version-v1.19.31--rc1-blue) ![Manifest](https://img.shields.io/badge/manifest-v3-4285f4) ![Status](https://img.shields.io/badge/status-test--only-orange)

镜搜不接入自有服务器。图片、关键词和网页内容只在本地处理，或按用户选择发送至对应第三方搜索网站。历史版本已有静态检查和审核记录；当前 v1.19.31 RC1 尚未完成全部搜索引擎的真实网站兼容验收，因此标记为 **TEST-ONLY**。

> **v1.19.30 · TEST-ONLY 验收限制**：CI 通过、ZIP 打包成功并不等于 Bing、Yandex 多地区、Google Lens、Lenso、TinEye、搜狗、链图云、MaxURL 或真实分页已通过实机测试。当前不提供 v1.19.30 正式 Git tag / 已签名 CRX。每份测试包须核验扩展版本显示的源码短 SHA 与 `BUILD-IDENTITY.json`，参见 `docs/P0-P6-ACCEPTANCE-1.19.30.md`。遇到人机验证需人工完成；站点不可达不能伪称为上传或解析成功。

## 📦 v1.19.31 RC1 测试发行包

本次功能整合发行版下载地址：[GitHub Releases · v1.19.31-rc.1](https://github.com/hc1239154642-tech/-/releases/tag/v1.19.31-rc.1)。

下载 `jingsou-1.19.31-test-source.zip`，核对 SHA-256、解压后在 Chrome/Edge「扩展程序 → 开发者模式 → 加载已解压的扩展程序」中选择含 `manifest.json` 的目录。**暂不宣称已通过全部真实网站或浏览器实机验收，请使用独立测试配置文件。**

本轮增加：HTML 书签分组与关键词网站管理、Google Search Guide 搜索前二次输入、参考图本地 AI 关键词与人工词联合约束、来源网页标题/正文索引、视觉像素相似度与文字独立评分（缺证据不得合成分数）。详见 [完整发行说明](docs/RELEASE-NOTES-1.19.31-RC1.md)。

## ✨ 主要能力

| 模块 | 功能 |
|---|---|
| 以图搜图 | Google 图片搜索、Bing、百度、Yandex 多地区、TinEye、SauceNAO、Ascii2D、IQDB、Lenso、链图云、3D溜溜 |
| 关键词找图 | Google、Bing、百度、Pinterest、Mungfali、小红书、花瓣 |
| 设计素材 | 3D溜溜、集简设计、知末 3D / SU / CAD / 图片 |
| 图片输入 | 图片网址、选择文件、拖拽、剪贴板粘贴、可见页面截图、框选截图 |
| 网页采集 | 提取图片、解析懒加载与 `srcset`、识别分页、汇总多个搜索结果页 |
| 预览选择 | 网格/瀑布流/紧凑布局，分辨率、像素、方向筛选，多选、全选、反选、框选 |
| 下载 | 原图优先，批量下载，PNG / JPG / WebP 转换，支持 Base64 图片 |
| 本地 AI | 离线 MobileNet 识别，生成可编辑的中英文关键词 |
| 扩展能力 | F4 快捷键、自定义搜索网站、本地/云端站点规则、规则导入导出 |

## 🚀 快速安装

1. 在仓库 `dist/` 下载最新源码 ZIP 并解压。
2. 打开 `chrome://extensions` 或 `edge://extensions`。
3. 开启“开发者模式”。
4. 点击“加载已解压的扩展程序”。
5. 选择包含 `manifest.json` 的 `jingsou` 文件夹。
6. 固定“镜搜”图标，打开弹窗进行测试。

部分 Chrome 版本不允许直接安装非商店 CRX，此时请使用解压加载方式。完整步骤见 [安装说明](docs/INSTALL.md)。

## 🧭 基本使用

```text
提供图片 / 图片网址 / 关键词
            ↓
选择一个或多个搜索网站
            ↓
打开各网站搜索结果
            ↓
汇总搜索结果或提取网页图片
            ↓
按分辨率筛选、预览和选择
            ↓
打开原图 / 来源页 / 批量下载
```

上传、拖入、粘贴或截取图片，勾选搜索引擎后点击“开始搜索”。在网页中点击“提取图片”或“抓取全部分页”，结果会进入预览面板。更多示例见 [使用指南](docs/USAGE.md)。

## 🌐 内置网站

- 以图搜图：Google 图片搜索、Bing 视觉搜索、百度识图、Yandex 国际/俄罗斯/土耳其/哈萨克斯坦、TinEye、Lenso、链图云、SauceNAO、Ascii2D、IQDB、3D溜溜。
- 关键词找图：Google 图片、Bing 图片、百度图片、Pinterest、Mungfali、小红书、花瓣。
- 设计素材：3D溜溜、集简设计、知末 3D、SU、CAD、图片。

第三方网站可能修改地址、DOM 或登录策略。入口存在只代表代码已配置，不代表第三方网站永久兼容。

## 🔐 权限与隐私

| 权限 | 用途 |
|---|---|
| `activeTab` / `scripting` | 在用户主动操作的当前网页提取图片或进行框选 |
| `tabs` / `tabGroups` | 打开并整理多个搜索结果，汇总仍打开的结果页 |
| `downloads` | 下载用户选中的图片 |
| `storage` / `unlimitedStorage` | 保存设置、规则、搜索历史、预览数据和本地截图 |
| `clipboardWrite` | 将本地图片复制到剪贴板，辅助第三方网站上传 |
| `offscreen` | 解析分页 HTML、转换图片格式 |
| 可选全站权限 | 仅在开启 F4 或授权分页/规则订阅时申请；关闭 F4 会撤销全站权限 |

镜搜没有默认云服务器和使用统计。搜索词和图片会发送给用户选择的第三方网站；分页采集可能携带当前站点登录状态，但遇到跨域重定向会停止。详见 [隐私与权限说明](docs/PRIVACY.md)。

## 🛠️ 开发与调试

项目无需构建即可加载：HTML、CSS、JavaScript、模型和图标均在仓库内。

```bash
python -m json.tool manifest.json >/dev/null
for file in *.js; do node --check "$file"; done
node scripts/audit.mjs
node scripts/p0-permissions-test.mjs
node scripts/f4-runtime-test.mjs
```

修改后在扩展管理页点击“重新加载”，并刷新目标网页。发布前至少验证：全新安装、版本升级、权限拒绝、截图、搜索、分页、格式转换、1/50/300 张下载和回滚。

## 📁 项目结构

```text
├── manifest.json                 # MV3 清单
├── background.js                # 搜索、截图、采集、下载与迁移
├── popup.*                      # 弹窗与快捷设置
├── gallery.*                    # 预览、筛选、选择与下载
├── options.*                    # 完整设置、自定义引擎与规则
├── offscreen.*                  # 分页解析与格式转换
├── upload-adapter.js            # 第三方上传适配器
├── models/ + vendor/            # 本地 MobileNet 与 TensorFlow.js
├── docs/                        # 安装、使用、隐私文档
├── dist/                        # 测试安装包和审核报告
├── THIRD_PARTY_NOTICES.md
├── SHA256SUMS
└── ROLLBACK.md
```

## ✅ 证据与状态

| 状态 | 当前证据 |
|---|---|
| `PASS_LOCAL` | Manifest 可解析；一方 JavaScript 语法检查通过；搜索模板和安全整改完成 |
| `NOT_TESTED` | 全部真实网站、所有 Chrome/Edge 版本、300 张真实下载压力测试 |
| `TEST-ONLY` | 当前可用于测试，不宣称 Chrome 商店或生产验收完成 |

历史审核记录包括 `dist/jingsou-0.6.2-audit-report.md` 和 `docs/AUDIT-1.14.0.md`；V1.19.0 基线风险详见 `docs/AUDIT-1.19.0-P0.md`。哈希见 `SHA256SUMS`，回滚见 `ROLLBACK.md`。

## 🚨 常见问题

**为什么 CRX 不能直接安装？** Chrome 可能阻止非商店 CRX。请下载源码 ZIP，解压后通过开发者模式加载。

**为什么某些网站不能自动上传？** 网站可能使用登录墙、验证码、Canvas、封闭 Shadow DOM 或修改文件控件。失败时需要手动粘贴或选择文件。

**为什么提取到的是缩略图？** 插件会尝试 `srcset`、懒加载属性和图片外链，但网站未暴露原图地址时无法保证获取原图。

**F4 为什么需要全部网站权限？** 快捷键内容脚本必须提前注册到网页。该功能默认关闭，关闭后会撤销全站可选权限。

**本地 AI 会上传图片吗？** 不会。MobileNet 模型随扩展提供，在浏览器本地运行；它是分类模型，不等同于通用视觉描述模型。

## 📌 版本变化

- `1.19.5`：后台采集从最小化窗口改为独立隐藏工作窗口，避免 Chromium 节流导致整批无结果；Google/Yandex/Bing 已进入结果页但规则选择器改版时允许受限兜底解析；移除扩展页不允许加载的 `chrome://favicon2` 图标请求，改用内置图标与文字徽标。

- `1.19.4`：Google 以图搜图统一显示为“Google 图片搜索”；本地图片的 Google、Yandex、Bing 使用浏览器真实文件控件上传；关闭“同时打开全部搜索网站”时，隐藏采集窗口创建失败会明确失败而不会退回为可见标签页；核心引擎只接受结构化结果卡，禁止将上传首页图片误报为结果。真实网站兼容性仍待逐站验收。

- `1.19.0`：当前 `manifest.json` 版本；完成 P0 基线文档核对，真实浏览器验收仍待完成。该条不表示搜索功能已通过验证。

- `1.14.0`：新增 Yahoo、Startpage、Dogpile、Qwant、Oscobo、Gibiru、Swisscows、Leptons SearXNG、PaulGo、Naver、微信搜一搜及 Yahoo 地区站点关键词引擎；新增搜狗识图；新增 Yandex 6 个地区和 Google 图片 7 个地区入口，并去除重复的 Bing、Yandex、DuckDuckGo 网页引擎。
- `1.13.0`：修正 Bing 图片 URL 搜索的失效 `/upload` 路径；新增搜狗识图上传适配器及结果解析规则；新增微信搜一搜关键词搜索。
- `1.12.0`：批量任务结果增加多选、全选、反选、框选和下载所选；普通结果页与批量任务共用原始、PNG、JPG、WebP 下载格式设置。
- `1.11.0`：引擎图标单击筛选、双击打开对应站点；关闭“同时打开全部搜索网站”时，临时采集页转入最小化后台窗口；轮播支持鼠标滚轮；关键词支持换行、分号和竖线分隔批量任务。
- `1.10.0`：搜索结果预览页加入可见版本标识、实时同步状态与刷新时间，用于明确区分旧标签页和新版安装包。
- `1.9.0`：拆分站点适配器层；上传规则、上传运行时和结果解析规则独立管理，并将递归子目录 JavaScript 纳入审核。
- `1.8.0`：搜索结果改为有上限的多轮稳定采集，改善动态瀑布流和懒加载页面的结果到达率；无图结果明确标记为可重试失败，并统一实时、重试、批量搜索的采集策略。
- `1.7.0`：增加本地诊断日志和引擎健康统计；记录搜索耗时、结果数量及失败阶段；支持复制摘要、导出脱敏 JSON 和清空诊断数据。
- `1.6.1`：软件开发审核修订；修复 IndexedDB 提交竞态、运行中任务删除回写和搜索标签设置未生效问题；增加自动审核脚本与功能矩阵报告。
- `1.6.0`：增加浏览器原生本地 OCR、亮度与构图分析，并生成精确主体、风格扩展、设计素材三套中英文关键词策略。
- `1.5.0`：增加任务管理中心、空间占用估算、任务重新打开、单个删除和按时间清理；启动时自动清理30天前已结束任务。
- `1.4.0`：HTML 报告可内嵌最多 500 张缩略图供断网浏览；增加下载目录和文件名模板设置。
- `1.3.0`：增强跨引擎重复图片合并与原图候选评分；记录同图来源引擎；下载改为可配置并发队列并自动重试。
- `1.2.0`：增强 Google Lens、Bing、Yandex、百度、TinEye、Lenso 结果解析；过滤界面图片；失败引擎支持点击重试。
- `1.1.0`：批量任务迁移至 IndexedDB；支持暂停、继续、取消、单图重试及浏览器重启后自动恢复。
- `1.0.0`：支持最多 30 张图片的批量顺序搜索、任务进度页和本地 HTML 报告；增加搜狗、360、DuckDuckGo、Flickr 图片搜索。
- `0.9.1`：搜索改为后台分组并发；网址型最多 4 个、上传型最多 3 个同时搜索，先返回先显示。
- `0.9.0`：上传后立即打开统一结果页；后台逐引擎自动上传、采集，结果与引擎状态实时刷新。
- `0.8.1`：移除本地 AI 依赖中的动态代码执行，兼容 Manifest V3 Content Security Policy。
- `0.8.0`：结果页重构为左侧搜索栏 + 右侧瀑布流；增加快速分类、抽屉筛选和底部批量操作栏。
- `0.7.1`：历史记录双向滚动、多排引擎图标、未知尺寸图片默认显示、下载成功/失败反馈。
- `0.7.0`：经典树形设置页、经典以图搜图结果布局、顶部引擎按需跳转；默认只打开首选引擎，避免标签页过多。
- `0.6.2`：权限、功能开关、HTTPS 模板、跨域分页、升级迁移及许可证整改。
- `0.6.1`：Yandex 多地区、小红书、花瓣。
- `0.6.0`：经典四页签界面、搜索历史和快捷设置。

## 📦 V1.19.0 P0 测试安装包构建

此处是**审查分支的测试版**构建流程，不是正式发布。测试源码 ZIP 包含插件运行文件和本地模型文件；历史 `dist/` 不会被替换。

```bash
node scripts/audit.mjs
node scripts/p0-permissions-test.mjs
node scripts/f4-runtime-test.mjs
python3 scripts/build-test-package.py --output build
```

输出文件：`build/jingsou-1.19.0-p0-test-source.zip` 和 `build/BUILD-REPORT.json`。仓库还配置了 `.github/workflows/p0-test-package.yml`，在 `audit/p0-baseline-1.19.0` 分支推送时尝试生成同版 **CRX** 并作为 GitHub Actions Artifact 保存。CRX 使用临时签名密钥，**不保证扩展 ID 与既有安装一致，严禁用它直接覆盖正在使用的扩展**。在 Chrome / Edge 上建议优先通过“加载已解压的扩展程序”测试源码 ZIP。

若 GitHub Actions 未执行、运行失败或无构建产物，不能宣称新版 CRX/ZIP 已打包成功。即使构建成功，NooBox 来源图标的授权审核和真实浏览器兼容测试仍是正式发布阻断项。

## 📄 许可与来源

当前代码被描述为独立重构，产品思路和部分资源参考 NooBox。**经复核，以下两个上游仓库当前检视分支的 LICENSE 均为 GPL-3.0，并非此前声明的 MIT；镜搜已有 9 个引擎图标与上游对应文件具有相同 Git blob SHA。相关授权及发布风险仍待关闭：**

- https://github.com/RageCoke1466/NooBox
- https://github.com/AInoob

第三方来源、文件级证据及许可证见 `THIRD_PARTY_NOTICES.md`、`docs/THIRD-PARTY-PROVENANCE-1.19.0.md` 与 `LICENSES/`。当前仓库未声明镜搜自有代码的开源许可证；仓库所有者选择许可证前，不得推定采用 MIT 或其他许可证。

---

**先测试，再下载；先确认权限，再采集；未完成真实网站验证，不宣称生产通过。**
