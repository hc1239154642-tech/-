# JingSou 历史搜索引擎控件与成功源码回收审计

审计日期：2026-12-01  
目标分支：`fix/144-unified-registry-ui-batch`  
恢复基线：用户指定的 `e514911`；不得以 `af98cb0` 替代。  
本报告只记录历史来源、代码差异与回归证据，不代表实机验收或发布通过。

## 1. 本次找回的历史资料

### 1.1 源码与 Git 检查点

- `JingSou-v1.21-M01-M08-R3.13.zip`：已找回完整源码快照，含 111 个源码文件，可对照 `adapters/upload-rules.js`、`adapters/result-rules.js`、`adapters/visual-entry.js`、`adapters/upload-runtime.js`、`background.js`。
- Git 冻结检查点 `fab42695`：记录了 R3.13 本地源码包的身份信息。注意：该包的 `BUILD-IDENTITY.json` 明确写明 `source_commit=null`、`Git sync NOT_RUN`、`real_site NOT_RUN`。因此它是可回查的历史源码快照，不能仅凭包名认定它就是某次 1.21.0.10/1.21.0.11 成功运行的逐字节源码。
- `e514911`：按用户指定作为后续可恢复源码对照点。当前分支与它比较后，确认多数上传运行与结果文档绑定代码已经存在于该基线中；不得回退到 `af98cb0`。

### 1.2 规则样本与测试记录

文件：`JingSou-R15-S43-首批内置引擎规则样本.json`

- 104 个精确引擎 ID：44 个以图搜图、54 个关键词、6 个设计类。
- 28 个 URL 模式、16 个辅助上传模式、60 个关键词模式。
- 47 条结果解析元数据、35 条上传控件选择器、30 条同时具备上传与结果元数据、52 条两者均无。
- 样本统一标记 `liveVerified=false`、`resourceRule=null`、`state=source-reference`。它是可追溯的源码规则目录，不是 104 个站点均已实机成功的证明。
- 该文件只有 104 个 ID，不等于当前所称的 144 个引擎完整目录；剩余引擎必须另从历史源码与日志恢复，不能用这份样本冒充全量。

文件：`JingSou-R15-S43-测试记录.txt`

- S43 的 63 项通过记录明确标注为离线 DOM、无站点请求。
- 另有真实离线 Chromium DOM、PNG 解码、模拟 tabs/permissions/downloads 的测试，但不是对外部网站的真实上传测试。
- 因此，63/63 PASS 只能证明本地夹具与解析契约，不证明线上站点控件当前仍相同。

### 1.3 已找回的用户页面材料

目前可直接重新打开的用户资料中，存在以下不同等级的证据：

**原始 DOM / 控件文本证据**
- Yandex TR：`input.CbirCore-FileInput[type=file]`、`button.CbirPanel-FileControlsButton`、`CbirPanel-FileControlsBackground`，可见上传文案 `Dosya seç`。
- Pinterest UK / IN：`#lens-file-upload`、`data-test-id="lens-file-upload"`，上传控件的 `aria-label` 为“上传文件”。

**用户上传的网页截图（可证明页面形态，不等同于 DOM）**
- Bing Visual：`image(20261125-043240).png`，显示视觉搜索入口。
- Sogou Visual：`image(20261125-040855).png`，显示图片上传后站点报“上传失败，请检查网络后重试”。
- Lenso：`image(20261125-091109).png`，显示拖放、粘贴或上传图片的入口。
- Google：`image(20261125-043216).png`，显示 Google 搜索框的 Lens 相机入口。
- Yandex TR：`image(20261125-040001).png`、`image(20261125-061356).png`、`image(20261125-063713).png`。
- Pinterest：`image(20261125-061607).png`、`image(20261125-064152).png`。

另有 `3 - Google 搜索 (1)..html`，检查后是普通 Google 搜索页，不是 Google Lens 上传页，不能把它当作 Lens 的文件控件 DOM。

## 2. 历史控件与解析规则矩阵

以下选择器来自历史源码 / R15-S43 规则样本。它们是恢复与比对依据；除单独列出的成功运行记录外，不代表当前页面仍保持相同结构。

| 引擎 | 历史上传控件 | 历史结果规则 | 历史运行结论 |
|---|---|---|---|
| Google Lens | `input[type=file][name=encoded_image]` | `a[href],img`，Lens parser | 上传回执成功；保留 93 张，但最后合并阶段只记录 39 张并以 `RESULT_CONTEXT_CHANGED` 结束，属于部分完成 |
| Bing Visual | `#sb_fileinput[type=file]`、`#sbi_file[type=file]` | `a.iusc`，Bing parser | 历史 56 张部分完成；当前 87 张但仍因上下文变化标记 partial |
| Yandex 主站 / RU / TR / BY / UZ / AZ / GE / MD / AM | 旧规则为 `input[type='file']` | `.serp-item,[data-bem]` | Yandex TR 历史 176 张成功；其它地区不能据此推定都成功 |
| Yandex KZ | 旧规则 `input[type=file]#image-search.image-search__picker`；后续观察到 `input.CbirCore-FileInput[type=file]` | `.serp-item,[data-bem]` | 历史 KZ 有上传 / 结果等待失败记录；当前已保留 CbirCore 与旧选择器兼容，但需分地区验证 |
| Pinterest Lens（默认 / US / UK / DE / FR / JP） | `#lens-file-upload[data-test-id='lens-file-upload'][type='file']`、`input[data-test-id='lens-file-upload'][type='file']` | `[data-test-id="pin"],[data-test-id="pinWrapper"],[data-test-id="pin-card"],a[href*="/pin/"]` | 默认 74、UK 53/54、DE 76 有历史成功记录；当前 DE 失败发生在文件输入识别之前 |
| 3D66 | `#newNavUploaderInput[type=file]` | 历史专用结果采集路径 | 历史 100 张成功、5 页；当前在上传前 / 页面上下文阶段失败 |
| Lenso | `input.upload-input[type=file]` | `[class*='result'],[class*='image'],article` | 历史已确认文件交接，但结果路由 / 媒体确认超时；不能标记成功 |
| Baidu | `input[type='file']` | `[data-objurl],[data-imgurl],.graph-image-card,.imgitem` | 历史未找到有效上传控件；当前日志在页面上下文阶段失败 |
| TinEye | `input[type='file']` | `.match,.match-row,[class*='result']`（后续收窄过） | 找到规则记录，未找到本次可确认的成功运行记录 |
| Sogou Visual | `input[type='file']` | `.imgbox,.img-item,[class*='img']` | 用户截图显示站点上传失败；当前文件交接回执成功，但结果路由未确认 |
| SauceNAO / Ascii2D / IQDB | 各自历史规则为通用 `input[type='file']` | S43 样本无独立结果卡片解析规则 | 仅有规则引用，未找到可确认的成功运行证据 |
| Lianty | 旧样本虽有通用输入记录 | 无结果规则 | `blocked-web`，需官方客户端；不是应当强行恢复的网页自动上传站点 |

## 3. 历史真实运行记录

### 1.21.0.10（2026-11-25）

- Yandex TR：176 张，`UPLOAD_FILE_INPUT_SET` 中 `fileInputs=1`、`eligibleInputs=1`、`fileInputAccepted=1`，最终 `MERGED success`。
- 3D66：100 张，`fileInputs=2`、`eligibleInputs=1`、`fileInputAccepted=1`，最终 `MERGED success`，访问 5 页。
- Bing Visual：56 张，上传已接受，结果合并因 `RESULT_CONTEXT_CHANGED` 记为 partial。
- Google Lens：93 张保留记录；最后一次合并记录为 39 张，因 `RESULT_CONTEXT_CHANGED` 记为 partial。
- Lenso：文件输入已接受，但 `RESULT_ROUTE_OR_MEDIA_TIMEOUT`。
- Baidu：`UPLOAD_CONTROL_NOT_FOUND`。

### 1.21.0.11（2026-11-25）

- Pinterest 默认：74 张成功。
- Pinterest UK：53 张成功。
- Pinterest DE：76 张完成，2 页。
- 该记录还包含其它地区失败样本；不能把三个成功地区外推为所有 Pinterest 地区均通过。

### 1.21.0.10 的另一轮记录

- Yandex TR：176 张成功。
- Pinterest UK：54 张完成。
- 其它 Yandex 地区有大量 `UPLOAD_TARGET_CHANGED`，说明历史版本本身也不是全地区全部成功。

## 4. 历史源码与当前源码差异

以 `e514911` 对照当前 `fix/144-unified-registry-ui-batch`：

1. `adapters/upload-rules.js`
   - 当前对活跃 Yandex 地区增加了 `input.CbirCore-FileInput[type=file]`，并保留旧控件兼容。
   - `yandex-ge` 从自动上传 host / engine 规则中移除。

2. `adapters/result-rules.js` 与 `search-engine-capabilities.js`
   - 当前同步移除了 `yandex-ge` 自动结果解析 / 自动上传家族映射。
   - `engines.js` 仍保留 Yandex Georgia，但改为 `https://yandex.com.ge/` 的手动入口（`mode=assist`）。这是自动能力降级，不能不经验证就恢复旧自动 URL 模式。

3. `adapters/visual-entry.js`
   - 当前 Yandex KZ 使用 CbirCore 控件识别，并保留旧 `#image-search` 兼容选择器。
   - 这是安全收窄，不应再退回“任意 file input 即可上传”。

4. `adapters/upload-runtime.js` 与 `adapters/upload-result-session.js`
   - 这两个文件在 `e514911` 与当前分支的内容相同。
   - 但相对 R3.13 快照，后续代码增加了严格的入口 URL / 主文档身份绑定，以及结果页 document receipt。
   - 相关 Git 变更：`ab790a19`（2026-11-29，正式上传文档边界）、`82b2367d`（2026-11-29，结果回执绑定精确文档）。这些变更的测试记录主要是本地 / 模拟浏览器，不是站点实机上传证明；`ab790a19` 的审查说明也明确指出，严格 URL 锁可能暂停合法的网站页面转换，需实机验证。

## 5. 当前 V4.0.0.25 对照

来源：`镜搜-Bug链-V4.0.0.25-20261201-115949.json`

- 11 条引擎链，11 条失败事件，10 条最终失败，1 条 partial。
- Pinterest DE：`UPLOAD_CONTROL_NOT_FOUND`，`fileInputs=0`、`entryControls=0`、`handoffAttempted=0`。
- Google Lens：文件输入已接受，随后 `RESULT_CONTEXT_CHANGED`。
- Yandex TR：`PAGE_LOAD_TIMEOUT_CONTINUED` 后出现 `RESULT_CONTEXT_CHANGED`，没有形成上传回执。
- 3D66、Baidu、Lenso：页面上下文阶段失败，未形成结果。
- Bing：已采集 87 张，但在合并阶段 `RESULT_CONTEXT_CHANGED`，记为 partial。
- Sogou：文件交接已接受，但 `RESULT_ROUTE_UNCONFIRMED`。
- Lianty：预检阶段失败；其 `blocked-web` 限制仍应保留。

当前诊断没有记录站点 URL / DOM，所以本报告不把 `RESULT_CONTEXT_CHANGED` 直接定性为某一个站点选择器错误。跨 Google、Yandex、3D66、Baidu、Lenso 多站同时出现上下文失败，优先排查共享的页面加载、文档绑定、上传入口重绑定和结果回执链；Pinterest DE 的零控件则单独核对历史 Lens 控件及实际页面路由。

## 6. 后续整改门禁

1. **历史源码保全**：保留 R3.13、e514911、1.21.0.10 / 1.21.0.11 的源码与运行日志；不整包回退，不覆盖当前统一执行器。
2. **站点分层恢复**：先恢复有真实成功回执的 Yandex TR、3D66、Pinterest 默认 / UK / DE；再处理 Bing / Google Lens 的部分结果与文档变化；Lenso / Sogou / Baidu 单独处理结果路由或上传限制。
3. **控件证据优先级**：原始用户 DOM > 历史成功上传回执 > 历史源码规则 > 用户截图 > 新的只读现场探测。没有 DOM 时不猜选择器。
4. **诊断补全**：后续失败日志至少保留安全化后的 hostname/path、主文档 ID 与导航变化、页面加载状态、file input 数量、每个候选的 id/class/data-testid/accept/disabled/visible、入口控件数量、实际命中的 selector、结果路由与卡片计数。不得记录 Cookie、认证信息、上传图片内容或完整页面正文。
5. **回归分层**：历史日志重放、离线 DOM 夹具、真实 Chrome 站点验收分别记账；任何一层不能代替另一层。
6. **发布状态**：本报告是历史源码与证据恢复，不是实机验收；当前仍不得合并发布或生成正式包。

