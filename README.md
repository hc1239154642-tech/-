# 🔎 镜搜 JingSou

**中文** · [English](README.en.md)

> 面向 Chrome / Edge 的 Manifest V3 图片搜索与网页图片采集扩展：多引擎以图搜图、关键词找图、分页采集、原图筛选和批量下载。

![Version](https://img.shields.io/badge/version-v1.19.31-blue) ![Manifest](https://img.shields.io/badge/manifest-v3-4285f4) ![Status](https://img.shields.io/badge/status-test--only-orange)

镜搜不接入自有服务器。图片、关键词和网页内容在本地处理，或按用户选择发送至对应的第三方服务。

| 入口 | 版本与状态 |
| --- | --- |
| 默认分支 [`main`](https://github.com/hc1239154642-tech/-/tree/main) | 已按 5 阶段合入 **v1.19.31 源码**；保留原有主线文档和历史提交。**TEST-ONLY：尚未完成全部真实网站与 Chrome/Edge 实机验收。** |
| 可安装发行包 | [**v1.19.31 RC1**](https://github.com/hc1239154642-tech/-/releases/tag/v1.19.31-rc.1) · 下载 ZIP、解压并通过浏览器开发者模式安装。主线源码合入不等于自动升级扩展或正式商店发布。 |
| 分版本合入日志 | [**v1.19.20 → v1.19.27 → v1.19.28 → v1.19.30 → v1.19.31 RC1**](docs/MAIN-INTEGRATION-1.19.31.md)，每一阶段均有独立合并 PR 和 SHA，可回退、审计。 |

[开发复盘](docs/DEVELOPMENT-RETROSPECTIVE.md) · [可复用开发工作流](docs/DEVELOPMENT-WORKFLOW.md)

## ✨ 主线已集成的主要能力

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

## 🧩 v1.19.31 新增功能（主线源码已合入）

- 关键词找图支持 HTML 书签导入的网站分组，搜索前按所选引擎能力启用适用选项。
- 整合 [Google Search Guide](https://github.com/hc1239154642-tech/google-search-guide) 搜索前二次输入工具面板；Google 专用语法不直接发送给不兼容搜索网站。
- 支持参考图本地 MobileNet AI 特征词与人工关键词独立编辑，保留无识别结果时的人工关键词检索。
- 图库可按搜索结果标题、描述和经用户授权读取的来源页可见正文进行关键词索引与筛选。
- 本地视觉评分采用 dHash、RGB 颜色分布和 4×4 空间位置特征，与标题/正文证据分开记录；缺少证据不冒充综合分。它**不是 CLIP 语义视觉模型**。
- 视觉评分异步换图/任务保护、图片尺寸比例保真等第二轮整改；综合权重可调。

**验收边界**：历史回归、自动打包和 GitHub Actions 成功只能证明对应自动化检查通过；第三方网页识图上传、图片真实下载、视觉排序准确率和 Chrome/Edge 真实安装仍需单独验收。

## 🚀 快速安装

1. 下载 [**v1.19.31 RC1 源码 ZIP**](https://github.com/hc1239154642-tech/-/releases/download/v1.19.31-rc.1/jingsou-1.19.31-test-source.zip) 并完整解压到固定目录。
2. 校验发行页面的 `SHA256SUMS.txt`，检查包内 `BUILD-IDENTITY.json` 来源 SHA、扩展清单版本 **1.19.31**。建议独立浏览器配置文件测试，避免覆盖已安装稳定版。
3. 打开 `chrome://extensions` 或 `edge://extensions`。
4. 开启“开发者模式”。
5. 点击“加载已解压的扩展程序”。
6. 选择直接包含 `manifest.json` 的文件夹。
7. 固定“镜搜”图标，打开弹窗进行测试。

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

## v1.19.30 测试版操作

- 在图集单击引擎可筛选本引擎结果，双击打开搜索网页，右击重新搜索。支持续采的引擎可用 **Shift + 左键** 续采已打开的结果页，也可以先选中引擎，再点「续采结果」。必要时点击「停止续采」，已保存内容会保留。
- 在设置中管理自定义关键词网站和自定义以图搜图入口。选择图集图片后可发起二次搜图。图卡的关联来源若已识别发布网页，可打开对应网页并查看标题。
- 浏览器下载使用浏览器通道。NeatDownloadManager、IDM 等下载器能否接管，取决于它们各自的浏览器扩展与客户端设置。FluxDown 的批量通道通过本地管理 API，需要配置本机端点和密钥；不要把密钥放进测试报告。
- 遇到下载探测失败时，同一地址可分别在 Chrome 和第三方客户端验证。下载器接单、文件保存和实际图片质量是不同状态。现有结果的发布者地址也可能缺失，例如站点只提供加水印的预览。
- 测试包的真实网站兼容性仍需验证。Pinterest 登录后首次上传和续采、Yandex 地区域名并发上传、设计素材站动态上传按钮，以及第三方批量下载都应按实际环境复测。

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

[完整版本历史](docs/CHANGELOG.md)逐版列出 v0.6.0 至 v1.19.30 的可核实变化，并链接对应的发行或审核记录。

- **v1.19.30**：Pinterest Lens 上传与图集续采、站点适配和下载流程更新。[预发行版](https://github.com/hc1239154642-tech/-/releases/tag/v1.19.30)
- **v1.19.8**：默认分支清单版本，修复 Google 文件注入与 Bing 结果页识别。[审核记录](docs/AUDIT-1.19.8.md)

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
