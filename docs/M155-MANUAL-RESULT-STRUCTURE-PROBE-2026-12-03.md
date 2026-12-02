# M155｜人工结果页只读结构证据（2026-12-03）

## 1. 基线与范围

- 主集成：PR #48，基线分支 \`fix/144-unified-registry-ui-batch\`
- 集中整改：PR #94，分支 \`fix/m153-integration-dedup-audit\`
- M154 交接确认基线：\`8bbfa196fce42f39df1b5113dd2a1070b93dfff7\`
- 本批目标：将 M154 的短时只读身份授权，推进为一次明确点击触发、受限、可回读的页面结构证据采样。
- 不新增第二套执行器、图库、ResourceCatalog 或历史数据库；不合并、不发布、不生成安装包。

## 2. 本批源码实现

### 2.1 新增统一只读读取器

新增 \`visual-v4/manual-result-reader.js\`，由 MV3 Service Worker 在 \`formal-bridge.js\` 之后加载。

读取前必须同时满足：

1. 消息来自扩展内 allowlist 的 Research Lab 页面。
2. 请求只有固定字段：type、mode、action、engineId、tabId、grantToken、consent；拒绝附加页面内容、图片 URL 或执行参数。
3. 候选仍是注册表中 \`pending-review + manual + disabled + non-executable\` 的人工候选。
4. grant 尚未超过 5 分钟有效期，并绑定 engineId、handoffId、tabId、documentId、origin、page path。
5. \`manualHandoffHistory\` 仍保留同一结果页确认回执。
6. 当前标签页加载完成，HTTPS origin 与 path 均未改变。
7. Chrome 对该单一 origin 的 optional host permission 在读取前后均有效。

读取只针对顶层 frame，使用 isolated world。结构读取后再执行一次 document identity probe，复核 documentId、origin、path 和 readyState；身份变化即拒绝保存。

### 2.2 采样内容边界

只采集以下结构统计：

- 图片总数、已加载图片数、有布局尺寸的图片数及本次图片扫描数。
- 链接、视频、source、picture、article、figure、li、button、file input 数量。
- 最多 2,500 个候选容器节点中的重复 tag/class 签名，最多保留 20 种签名；每种最多 2 个结构样本。
- 节点扫描或图片扫描超限时明确标记 truncated。

明确不读取、不保存：

- 页面正文、标题、可见文字、表单值。
- 图片 src/currentSrc、链接 href、原图 URL、data URL。
- URL 查询参数、fragment、登录态、Cookie、账户资料。
- iframe 内部页面。

结构签名仅包含 tag、有限 class token、重复数量、子节点数、图片后代数和链接后代数。它是未核验的研究证据，不是图片结果卡，不是来源关系，不是原图证明。

### 2.3 授权和持久化

- 使用 M154 已建立的 \`manualResultPageGrants\`，不创建第二种权限凭证。
- 每个 grant 只允许成功保存一份结构样本；完全相同的重放返回原样本，不再次读取 DOM。
- 成功后 grant 状态变为 \`READ_ONLY_STRUCTURE_CAPTURED\`。
- 样本写入 \`manualResultPageSnapshots\`，最多保留 30 份；写入后必须完整回读核验。
- 任何身份变化、权限撤销、grant 过期、storage 回读不一致均 fail closed。

### 2.4 Research Lab 交互

- 先由用户打开官方页面并本人完成上传、提交。
- 用户明确点击“我已完成上传，确认结果页”。
- 只有确认成功后，“只读检查结果页结构”按钮才启用。
- 用户再次明确点击读取；页面只显示计数和重复结构签名。
- 成功后按钮关闭，grant 不重复读取。
- UI 明确提示：未生成 parser、未采集图片、未下载、未写入正式图库。

## 3. 回归覆盖

新增 \`tests/manual-result-reader.cjs\`，覆盖：

- 请求字段、consent、grant token、tabId、候选状态。
- 结构数据规范化、跨域/错误路径、计数越界、非法 class。
- DOM probe 对重复结构的有界扫描，且不返回页面文字或 URL。
- 合法 grant 的顶层读取、documentId 二次核验、写后回读。
- 过期 grant、权限缺失、读取期间权限撤销。
- 跨域导航、同源路径变化、documentId 变化。
- 旧交接回执、未授权扩展 sender、storage 回读不一致。
- 同一 grant 的重放幂等，不重复读取。

测试已接入 M153 focused workflow 和 M144 主集成 workflow；主集成语法门禁增加新读取器。

## 4. 当前验收边界

本批是本地源码和自动化契约实现，不代表以下事项已经通过：

- GitHub Actions 实际执行（需以本批精确 commit 的 run/job/steps 为准）。
- Windows Chrome 真实页面及 MV3 Service Worker 休眠/唤醒实机验收。
- Stocksy、Pond5、Alibaba 等各站的结果卡识别、图片—详情链接一对一关系。
- 逐站 parser、分页规则、原图获取规则、下载质量与 Gallery 入库。
- 104 个正式引擎逐站验收及 22 项历史 BUG 宿主核销。

不得将结构样本数量或页面中存在图片，宣称为 parser、搜索结果或采集通过。

## 5. 下一批处理方向

1. 先取得本批精确 CI 回执；Runner 未启动时单独记录基础设施阻断，不伪报测试 PASS。
2. 在用户提供的真实结果页中，选定一个具体站点和一张具体结果卡，人工确认缩略图、详情链接和来源关系。
3. 仅在证据能证明一对一关系时，建立该站点的专用 parser profile；不从通用 class 签名自动生成规则。
4. parser 输出仍标记 \`UNVERIFIED\`，经双读、来源核验、反例和人工复核后，才讨论正式执行器交接。


## 6. M155-A 安全复核补充：已消费凭证的幂等回放

在复核原有重放路径时发现：原逻辑会验证已保存结构样本的完整性，但在返回 duplicate 回执前，没有重新确认当前标签页仍是原 documentId。这样虽然不会再次读取 DOM，却可能把旧页面样本返回给已经导航到新文档的调用方，造成“旧证据被误认为当前页面证据”。

本次修正：
- 已消费 grant 的 duplicate 回放，先重新核对 engineId、tabId、handoffId、documentId 及人工确认历史。
- 重新核对当前标签页 HTTPS origin、精确 pathname 和 complete 状态。
- 重新核对单站 host permission；在 document identity probe 前后各检查一次。
- 仅执行顶层 isolated-world identity probe，不重新扫描 DOM，不创建第二份结构样本。
- documentId、路径、权限或历史记录任一变化，均拒绝回放旧样本；不写入、不延长授权、不自动重试。

新增回归：
- 已消费 grant 的 documentId 改变时拒绝回放。
- 同源但 pathname 改变时拒绝回放。
- 合法幂等回放只执行 identity probe，不再次执行结构扫描，且写入次数保持一次。
- 保留原有 tampered grant、损坏快照、权限撤销等反例。

代码检查点：`dcd522e8a3f9b46634a98b7516dbba6862786347`。
测试检查点：`ea49ffbac3988ad834a69b37c689ca063b300afa`。

### 精确 CI 回执
- M144 Run `46995728351`；Focused Run `46995728374`。
- 两个 job 均 job-level failure，重跑请求已接受，但重跑后仍返回 `steps=null`、`logs_url=null`。
- 测试没有进入 Checkout / Node 步骤；本次新增回归仍为 `NOT RUN / RUNNER STARTUP BLOCKED`，不能标记 PASS 或断言失败。

### 尚未关闭的 M155 范围
本次只修复结构证据回放的身份边界，不等同于图片结果卡解析。缩略图、详情链接、原图候选 URL、自然尺寸及来源关系仍须从真实站点的实际结果页取得样本后逐站建立 profile。不得从通用 tag/class 统计自动推断 parser，也不得将 URL 或图片数量当作搜索成功证明。


## 7. M155-E/F/G 候选账本合约回归补齐

复核现有 `visual-v4/image-candidate-handoff.js` 后，确认它已经提供独立的非生产候选账本及一次性交接接口，但此前没有专门测试文件接入 focused workflow。本轮不新建第二套图库，也不把该账本误报为已接通真实网页采集。

新增：
- `tests/image-candidate-handoff.cjs`：覆盖来源参数清理、HTTPS 限制、自然尺寸门槛、一次性交接、重复候选幂等、过期令牌、未知字段拒绝、禁止候选自行升级状态、`productionImport=false`。
- `.github/workflows/m153-focused-regression.yml`：新增独立 Node 20 测试步骤。

### 代码与 CI 回执
- 测试文件提交：`2026415b7ed76fb13eb0d1bdb21903ec21c25f82`
- Workflow 接入提交：`de61383a961b6057570f1f47d027884b85df44be`
- Push Run M144：`46997568593`
- Push Run Focused：`46997568591`
- 两个 job 均 job-level failure，`steps=null`、`logs_url=null`；本次新增 Node 测试没有执行。状态：`NOT RUN / RUNNER STARTUP BLOCKED`。

### 尚未完成的真实产品链路
- `manual-result-reader.js` 目前只读有限结构计数及 class 签名；没有读取图片 URL、详情页 href 或卡片关系。
- `image-candidate-handoff.js` 目前是候选账本接口，不等于结果页读取器已经调用它。
- Research Lab 当前只有结构检查按钮，未提供独立的“只读提取图片候选”用户确认动作。
- 因此 M155-B/C/D/G 仍未完成真实页面闭环。下一步必须新增独立用户手势授权的候选读取动作，绑定原 grant 的 engineId / tabId / documentId / origin / pathname，并将读取结果先写入候选账本；禁止自动进入 ResourceCatalog。
- 没有真实结果页样本时，不创建 Stocksy/Pond5/Alibaba 的站点 parser，不从 class 签名推断图片卡片，不把 `img.src` 直接认定为原图。原图关系必须以实际详情页与图片内容双读证据确认。


### 回归脚本自审修正
同步将输入校验的同步异常断言改为 `assert.throws`，异步存储/锁行为继续使用 `assert.rejects`，避免测试框架将同步异常误判为异步拒绝。该修正已提交 `40275b67c283c7282130b034ef67492017ef2440`，等待下一次 Runner 实际执行确认。
