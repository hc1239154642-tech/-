# M151 / M-144｜2026-12-03 本地回归复核记录

基线提交：`8ca105bb4ad457dd9c495d1a26bcda6cbf03ef3a`  
分支：`fix/144-unified-registry-ui-batch`  
PR：#48（Draft，未合并）

## 本轮源码收束

- 人工候选官网交接 → 后台学习器标签绑定 → 一次性令牌消费，候选身份、官网 origin、目标 tab ID 和过期时间均有契约。
- manual-only 候选保持 `pending-review`、`enabled=false`、`executable=false`、`formalExecutorEligible=false`。
- 学习器隐藏试上传/结果采集/规则登记面板；关键上传、结果提取、分页/关键词结果学习、多范围采集和规则交接处理器增加二次权限检查，不能只依赖按钮 disabled。
- 人工动作记录和非执行观察导出保留；导出附带候选身份、`productionImport=false`、`status=pending-review`。
- 修正 `manual-learning-bridge.cjs` 中同步 `H.create()` 负例误用 `assert.rejects` 的问题，改为 `assert.throws`。
- UI 回归扩展为 66 项：逐个锁定 38 个关键自动化/规则处理器必须调用 manual-only 权限检查；交接令牌存在时先进入 pending 锁定，完成 tab 绑定并消费令牌后再转为正式 manual-only 状态；交接失败继续 fail closed。外部工作流导入、修订保存/加载、跨站归档合并均 fail closed。人工候选导出文件名也明确标记。

## 本地隔离回归结果

以下是本轮在隔离 V8 执行环境中的本地复核。为执行仓库 Node 测试脚本，使用了最小化的 `assert/fs/vm` 兼容桩和 URL 解析替身；**不是 Node 20 原生运行、不是 GitHub Actions 运行、不是 Windows Chrome 实机验收**。

| 测试 | 结果 | 说明 |
|---|---:|---|
| `tests/engine-registry.cjs` | 73/73 PASS | 104 正式目录、144 管理目录、40 候选及能力边界 |
| `tests/candidate-evidence-boundaries.cjs` | 29/29 PASS | 候选来源等级、移动端/图库范围、manual-only 门禁 |
| `tests/manual-learning-bridge.cjs` | 10/10 PASS | 一次性令牌、tab 绑定、过期、消费、撤销、危险 URL 拒绝 |
| `tests/manual-handoff-contract.cjs` | PASS | 候选身份、HTTPS、发送方 allowlist、无自动上传/提交/采集 |
| `tests/manual-learning-handoff-ui.cjs` | 66/66 PASS | UI 隐藏、38 个关键自动化/规则处理器二次门禁、绑定期间 fail-closed、观察导出身份 |
| `tests/104-engine-runtime-coverage.cjs` | PASS | 104 条静态接线覆盖审计，见下表 |
| `resource/learner.js` / `options.js` | PARSE_OK | V8 语法解析 |

### 104 引擎静态覆盖审计

| 项目 | 数量 | 解释 |
|---|---:|---|
| 正式目录 | 104 | 唯一 ID 全覆盖 |
| `liveVerified` | 0/104 | 没有实站逐站验收通过 |
| 上传规则 | 34 直接 + 7 家族继承 | 仅静态接线 |
| 结果规则 | 73 直接 + 3 家族继承 | 不等于真实 DOM 已验收 |
| 通用关键词结果回退 | 24 | 必须逐站取得样本后再补专用 parser |
| 已声明分页但无来源证据 | 12 | 不能称为站点分页能力已核验 |
| 无站点分页来源证据 | 100 | 其中 88 条没有站点级分页声明，另 12 条声明缺来源 |

## 环境阻断与未完成项

- GitHub Actions 最新关联 Run：`47100525673`。Job `144232758820` 结束为 failure，但 `steps=0`，没有可取得的 job 日志。该结果记为 **ENVIRONMENT_BLOCKED / NOT_RUN**，不能记为源码测试失败，也不能记为 CI 通过。
- 第四批 8 个关键词站点（Swisscows、Yahoo 台湾、Leptons SearXNG、PaulGo、Naver、DuckDuckGo Images、Flickr、Yahoo 香港）只读探测均返回 `ERR_BLOCKED_BY_ADMINISTRATOR`。这是探测环境阻断，不是 8 个站点本身不可用；没有新增猜测型 parser。
- `tests/manual-learning-handoff-runtime.cjs` 尚未获得 Node 20 / Chrome 执行环境下的独立回执，本地 V8 URL 替身不能替代该测试。
- Windows Chrome MV3 的真实官网 tab 绑定、人工上传观察、一次性令牌消费和导出回读仍待实机。
- 40 个候选的来源能力边界静态测试通过，但 Copyseeker / Getty 的官方正文仍存在抓取受限或需人工核对情况；不宣称 40/40 官方正文均可直接访问。
- 原始 22 项 BUG 的本地回归与宿主门禁分开记录；真实 Windows Chrome 宿主门禁仍全部 OPEN。

## 下一步顺序

1. 先完成 M151 在 Node 20 / GitHub Actions 的真实执行回执；Runner 无步骤时继续隔离环境阻断，不重试成“通过”。
2. 继续 24 个通用关键词 parser 缺口：探测被管理员阻断的站点不补猜测型选择器；已有可靠结构证据才进入站点专用 parser。
3. 补 12 条分页声明的来源证据，并为 88 条 legacy-guarded 站点保留未知状态；不能用共享策略冒充站点实测。
4. 继续 BUG22 / 104 引擎宿主证据门禁；无原始截图、诊断、日志和回执不关闭宿主状态。

**验收结论：本地隔离回归有明确通过项；CI、真实网站适配、Windows Chrome 宿主验收仍未通过或未运行。**
