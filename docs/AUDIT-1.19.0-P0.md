# 镜搜 V1.19.0 · P0 基线审查（2026-11-20）

## 范围及证据
- 仓库：`hc1239154642-tech/-`；基线 `main`；清单 `manifest.json` 为 `1.19.0`。
- 只读检查：`README.md`、`dist/LATEST.md`、`ROLLBACK.md`、`engines.js`、`adapters/upload-runtime.js`、`THIRD_PARTY_NOTICES.md`、历史审核记录。
- 构建别名：`dist/jingsou-latest.crx` Git blob SHA 与 `dist/jingsou-1.19.0.crx` 同为 `9af5eb3a9a187c396285512a187da82ccf78e0f5`；源码 ZIP 别名与 V1.19.0 ZIP 均为 `4f42494283035c87755e11fa8f3a91d5f702d302`。**仅核对 Git 对象标识，尚未核验 ZIP 内部及实际运行。**

## 已处理（第一轮文档 + 第二轮权限配置）
- P0-001：README 中版本徽章从 1.14.0 修正为 1.19.0；保留 TEST-ONLY。
- P0-002：`dist/LATEST.md` 修正为 1.19.0 并明确固定包、别名关系及验证局限。
- P0-003：`ROLLBACK.md` 从旧版卸载回滚流程改为数据保护优先的演练规程。
- P0-004（代码整改待实测）：`manifest.json` 必需主机权限从 55 项降至 53 项，移除 `http://*/*` 和 `https://*/*` 两项全站**必需**权限；继续保留同名可选主机权限和既有 53 项特定站点权限。未修改 F4、分页、上传的运行代码。

## 未关闭的阻断项
| ID | 级别 | 现象/风险 | 完成判据 |
|---|---|---|---|
| P0-004 | 高 | 已移除全站必需主机权限，仍需验证 F4 开关、用户拒绝权限、分页按需授权及升级保留授权状态 | 梳理每个 API 调用链；按实际需求最小授权；拒绝授权和关闭 F4 后回归 |
| P0-005 | 高 | 已定位 `setTrustedFileInput` 使用 `chrome.debugger.attach` + CDP `DOM.setFileInputFiles`；为 Lens/Yandex 真实文件上传服务，权限仍为高敏且可能失败 | 证明调用路径及用户触发必要性，或安全移除并回归 |
| P0-006 | 高 | 已核对两 NooBox 上游 GPL-3.0 LICENSE，9 个引擎 PNG 与上游 Git blob SHA 完全一致；原 MIT 声明错误已纠正，但最终授权决策未完成 | 确认具体源 commit、对应 LICENSE、资产名单及 SPDX，不将不同 fork 许可证混用 |
| P0-007 | 高 | 目前只有历史静态审核报告，不等于 V1.19.0 真实站点通过 | Chrome/Edge 实机逐引擎验证上传、搜索结果、原图、分页、下载及拒绝授权 |
| P0-008 | 中 | 当前回滚步骤尚未进行浏览器真实数据迁移演练 | 备份与恢复设置、规则、IndexedDB 任务和下载结果均可验证 |

## 对照 NooBox 的借鉴边界
- 可借鉴：拖拽/粘贴/右键输入的产品交互、多引擎适配思路、分阶段失败恢复和状态可视化。
- 应保留镜搜现有实现：引擎目录、任务中心、分页采集、下载队列、本地 MobileNet 分类；避免重复替换。
- 不能直接照搬：未经许可核对的具体代码/素材；依赖旧版浏览器接口的上传逻辑；第三方网站非公开 API、绕过验证码或登录墙的机制。
- 本轮尚未取得“图镜”明确版本源码，不能声称完成其逐文件融合审计。

## 下一轮任务
1. 对 `background.js`、`manifest.json`、F4 注册以及网络请求调用做权限图谱和拒权测试设计。
2. 对 NooBox 上游版本与 `THIRD_PARTY_NOTICES.md` 做文件级来源映射。
3. 输出引擎矩阵：配置存在 → 可打开 → 可上传 → 有结果 → 能抓原图 → 能下载，逐级独立验证。

## 状态声明
本 PR 包含**文档修复与 manifest 权限配置整改**。第二轮执行了配置 JSON 解析与必要条件断言（MV3、版本、53 个特定站点权限保留、全站可选权限保留、debugger 保留、内容脚本保留）；尚未执行 Chrome/Edge 实机测试或第三方站点完整回归。权限变更仍是**待验证改动**，不得写为“P0 全部通过”或生产稳定版。


## 第二轮详细证据（P0-004 / P0-005）

- `popup.js` 的 `configureQuickF4` 与 `options.js` 的 `configureF4Shortcut`：开启 F4 时请求 `http://*/*`、`https://*/*`，注册 `jingsou-f4` content script；关闭时注销脚本并尝试撤销对应权限。原本双重声明全站权限可能使“撤销”不符合产品预期。
- `popup.js` 的分页抓取：动态请求当前网址的 origin；`options.js` 订阅规则：动态请求 HTTPS 订阅网址对应 origin，符合按需授权思路；这两项必须在拒绝权限时安全失败。
- `background.js` 的 `setTrustedFileInput(tabId, filePath)`：调用 `chrome.debugger.attach`、`Runtime.evaluate`、`DOM.requestNode`、`DOM.setFileInputFiles`、`detach`；上层只在 `trustedUploadFile` 存在且引擎 ID 匹配 Google Lens/Yandex 时调用。目前**保留** `debugger`，不得未经实测移除。
- 静态验证通过：JSON 可解析、Manifest V3、版本 1.19.0、特定站点权限数量 53、全站可选权限仍存在、debugger 及 content_scripts 未删除。
- 风险：已授权旧版本在升级后会如何处理剩余站点授权、F4 关闭后的权限状态、CDP 调试器占用与真实上传失败场景，均需 Chrome/Edge 用户配置隔离实测。
- 改动不更新 `dist/` CRX/ZIP。**这些旧包仍是原 V1.19.0，而非本分支新权限配置的安装包**，不得以它们冒充本轮测试结果。

### 最小回归矩阵（尚未实测）
| 用例 | 操作 | 期望 |
|---|---|---|
| F4-OFF | 全新安装，保持 F4 关闭 | 不取得全站授权，普通搜索可用 |
| F4-ON | 用户点击开启 F4 并同意权限 | 注册脚本，F4 采集当前网页 |
| F4-DENY | 用户拒绝授权 | F4 不开启，不注入脚本 |
| F4-REVOKE | 开启后关闭 F4 | 脚本注销，移除仅为 F4 授予的权限；防止破坏其他功能依赖授权 |
| PAGE-DENY | 普通网址拒绝分页授权 | 明确报错，不采集其它网站 |
| SUBSCRIPTION-DENY | 拒绝规则订阅地址权限 | 无规则导入或意外请求 |
| SEARCH-KNOWN | Lens、Bing 等已有固定权限引擎 | 搜索和解析不退化 |
| DEBUGGER-BUSY | DevTools/其它调试器已占用 | 失败可诊断，不遗留临时文件或调试会话 |
| UPGRADE | 旧版用户配置升级到新权限清单 | 检查脚本、权限、任务与设置是否一致 |


## 第三轮 P0-006 许可证与资产来源审计（2026-11-20）

- 两份上游 LICENSE：`AInoob/NooBox` default `bello` 为 GPL-3.0（Git blob `e5cf467a74f1aa7f2c5ec0edabe37c7268b05d36`）；`RageCoke1466/NooBox` default `master` 为 GPL-3.0（Git blob `18c6e1b70256f5bbf60730c8f325df74a819ddf1`）。
- 树级 SHA 一致的 9 项图标：`ascii2d`、`baidu`、`bing`、`google`、`iqdb`、`saucenao`、`sogou`、`tineye`、`yandex`。逐文件映射见 `docs/THIRD-PARTY-PROVENANCE-1.19.0.md`。
- 已修正 `THIRD_PARTY_NOTICES.md` 和 README 中错误 MIT 措辞；添加上游 GPL-3.0 原版许可文本至 `LICENSES/GPL-3.0.txt`；保留镜搜第一方代码许可证未决定的状态。
- **仍阻断发布**：不能仅靠更新声明认定 GPL 资产重用合规，需针对资产授权、可能的源码派生性、商标及既有安装包做进一步复核。未替换图标、未改运行代码、未重新制作 CRX/ZIP。
- 检查范围与限制：此次使用 GitHub 目录树的 Git blob ID 和许可证文本完成静态审查；没有审查所有历史提交、全部一方源码相似度，也没有独立核验 TF 模型权重的授权。

## 第四轮 P0-007 静态回归建设（2026-11-20）

### 已完成

- 新增 `scripts/p0-permissions-test.mjs`，可在仓库根目录使用 `node scripts/p0-permissions-test.mjs` 执行；校验 MV3 版本、全站权限可选化、F4 两个入口授权与注册/撤销逻辑存在性、debugger + CDP 上传和 detach 路径、引擎显式主机权限。
- 远程源码独立抽样检查：`engines.js` 包含 72 条 URL/home 声明、52 个不同主机，`manifest.json` 的 53 条必需主机模式覆盖这 52 个主机。以上是字符串和静态权限覆盖核对，并非网站连通性。
- 修复检查策略：不再允许因为存在 `https://*/*` **可选**权限就误判内置引擎的**必需**权限完整。
- 未修改 `background.js` 上传逻辑，避免没有 Chrome/Edge 实机证据的高风险重构。

### 新发现 / 未关闭项

| ID | 风险 | 证据与处理 |
|---|---|---|
| P0-007A | F4 权限状态可能与复选框及已注册脚本失同步 | `popup.js` 和 `options.js` 各自实现开启/关闭逻辑，仅根据本地 `shortcutEnabled` 初始化界面；需增加授权状态核查、失败回滚与双入口一致性测试 |
| P0-007B | 临时上传文件可能因异常未清理 | `background.js` 在 `liveCollectSearches` 正常结束处调用 `removeTrustedUploadFile`，未见覆盖整个任务的外层 `finally`；应在下一次最小修复中加入异常清理 |
| P0-007C | CDP 调试器可能被其他工具占用 | `setTrustedFileInput` 使用 `chrome.debugger.attach`，需实测 attach 失败、DOM 节点失效、超时和 detach 场景 |
| P0-007D | 第三方搜索网站支持状态未知 | 静态路径覆盖不等于上传成功、真实图片结果、高清原图可下载 |
| P0-007E | 审计测试未在 GitHub Actions 或本机 Node 环境执行 | 新增测试脚本已提交，仅对其关键合同进行了远程源码等价核对，不能声称 Node 测试实际通过 |

### 浏览器实机验收矩阵

1. 新用户配置中安装 **由审查分支源码生成的测试包**，记录浏览器版本、扩展 ID、授权状态、包内 `manifest.json`。不能用旧 `dist/jingsou-latest-*` 冒充新包。
2. F4 关闭 → 检查不具有全站授权；启用并允许 → 可采集；拒绝 → 不注册；再关闭 → 注销脚本及授权状态正确。
3. Chrome/Edge 分别测正常、拒绝和临时断网下的分页抓取与规则订阅。
4. Google Lens / Yandex：分别测试网页 URL 搜图与本地图片上传；检查 CDP 附着、释放和临时文件是否清理。
5. 固定图片样本分别测试 1、50、300 张下载，验证文件名、格式、尺寸、字节完整性、任务暂停/恢复及重复下载处理。
6. 新版升级与旧版回退使用独立用户配置，逐项核对 IndexedDB 批量任务及设置/规则，禁止在实际用户配置中直接卸载试错。

### 验收判断

`P0-007` **未通过实机验收**；本轮成果是可重复的静态检查脚本与风险定位，当前状态依旧 `TEST-ONLY`。

## 第五轮：直接修复 V1.19.0 运行时（2026-11-20）

### 代码变更
- `background.js`: `liveCollectSearches` 将临时文件清理移至外层 `finally`，覆盖搜索、结果写入及界面操作的异常路径；`createTrustedUploadFile` 对下载完成前的失败增加 cancel、removeFile/erase 尝试。**浏览器进程被强制终止时 finally 不保证执行**，此类孤儿文件仍需额外恢复策略。
- `background.js`: F4 消息处理在执行网页提取前再次读取 `shortcutEnabled`，关闭后的残留脚本消息被拒绝。
- 新增 `f4-control.js`：F4 申请权限、脚本注册/注销、配置持久化统一管理；`popup.js`、`options.js` 改为调用共享控制器并在本地设置变化时同步显示。
- `popup.html` / `options.html` 加载共享控制器；`options.html` 修正残留的“MIT NooBox”声明。
- `scripts/p0-permissions-test.mjs` 更新静态合同，检查共享控制器、后台 F4 状态门禁、异常清理结构。
- 新增 `scripts/f4-runtime-test.mjs`，覆盖启停、拒绝授权、预授权、脚本注册失败四种 mock 场景。

### 执行证据与未测范围
- 远程源码进行语法编译验证：`background.js`、`popup.js`、`options.js`、`f4-control.js`、`shortcut-listener.js` 均通过 V8 函数语法检查。
- 以独立模拟 Chrome API 执行 F4 控制器四个场景，均达到预期状态（正常授权→注册→注销→撤权；拒权安全失败；预授权关闭保留权限；注册失败回滚）。
- 仓库内的 Node 脚本已提交，但**尚未在 Node CLI 或 Chrome/Edge 真机执行**，不得将模拟结果视为浏览器实测。
- `dist/` CRX/ZIP 未重新构建；目前这些安装包仍是旧 V1.19.0 内容。分支中的修改不能直接靠旧 ZIP 验收。
- 新增风险待验证：Chrome 真实用户手势下 `permissions.request` 的时序、F4 两处页面切换、浏览器升级迁移及异常下载清理、Google Lens/Yandex CDP 上传。
- 许可证 P0-006 仍存在 9 个 GPL 上游资源的发布风险；不得视为发布阻断已关闭。

### 下一验收节点
1. 本机 `node scripts/audit.mjs`、`node scripts/p0-permissions-test.mjs`、`node scripts/f4-runtime-test.mjs` 运行记录。
2. Chrome/Edge 独立浏览器配置执行 F4 允许/拒绝、两窗口同步、禁用后残余键盘消息阻断。
3. Lens/Yandex 本地上传成功/失败与临时文件清理、500/超时/调试器占用测试。
4. 完成第三方图标来源合规处理和重打包后方可考虑发布。

## 第六轮：本地图片单引擎重试与下载竞态修复（2026-11-20）

### 实际代码修改
- `background.js / retryLiveEngine`：若目标为 Google Lens / Yandex 且输入为 `data:image/`，改用 `createTrustedUploadFile` → `setTrustedFileInput` 路径；在 `finally` 中关闭重试标签页并清理临时文件。非 CDP 引擎继续保留已有内容脚本模拟上传回退，并在任务结束时清理待上传标记。
- `background.js / waitForDownload`：先注册 `downloads.onChanged` 监听器再查询当前下载状态，封闭“查询正在下载 → 恰好完成 → 监听器尚未注册”的完成事件丢失窗口；通过 settled 门闩统一定时器与监听器清理，区分 complete / interrupted / missing / timeout。
- `scripts/p0-permissions-test.mjs`：增加静态合同，覆盖 CDP 重试调用链、重试 finally 清理，以及下载监听器注册时序。
- 已在远程 V8 解释器进行 `background.js`、`f4-control.js`、`popup.js`、`options.js` 的 JS 语法编译检查，均通过。

### 尚未关闭的风险及后续整改
- 浏览器崩溃或浏览器 Service Worker 被终止时不会保证执行 `finally`。必须增加严格限定在镜搜临时目录、带时间阈值的孤儿文件巡检，并防止清理用户自有文件。
- Lens/Yandex 页面可能更新文件输入控件，CDP attach、DOM.setFileInputFiles、结果采集仍需要 Chrome/Edge 实机验收。
- `waitForDownload` 竞态修复已作源码结构核对，尚未在 Chrome 下载事件的真实时序下注入故障测试。
- 第三方资产 GPL/商标问题和历史 `dist/` 安装包一致性仍是发布阻断项；任何现有安装包均不包括第六轮改动。
- 本轮属分支修复，**未运行真实用户浏览器、未重新打包、未合并 main**。
