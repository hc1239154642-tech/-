# Yandex TR — Windows Chrome 实机恢复与 97 张历史结果对照

本文件是实机执行单，不代表已经完成实机测试。目标引擎固定为 `yandex-tr`，地区固定为 `https://yandex.com.tr/`。

## A. 先恢复原始历史对照包

原始诊断日志只包含 97 张保留结果的计数，不包含原图或卡片身份。必须先从原始历史图库/原始素材备份恢复：

1. 原始上传输入图：418,330 bytes，保留原始文件，不重新压缩。
2. 97 张原始结果图文件。
3. 每张结果卡片的稳定 cardKey（按历史图库真实身份计算，不使用数组序号替代）。
4. CSV 两列：`cardKey,imageFile`，必须恰好 97 行。

运行：

```powershell
python tools/prepare_yandex_tr_97case_manifest.py --input-image <images-root>\input-original.png --cards-csv <cards.csv> --images-root <images-root> --output <manifest.json>
```

随后运行 validator 时，它会重新读取原始字节并验证 SHA-256。若缺原图、任意结果图或 cardKey，状态是 BLOCKED；不要用重新搜索出来的图片补位。

## B. Windows Chrome 真实上传回放

固定同一 commit、扩展版本、Windows Chrome 浏览器版本，记录版本号和测试时间。

1. 从镜搜正式搜索面板明确选择 Yandex 土耳其 `yandex-tr`，不要用 Yandex 国际、俄罗斯或 `yandex-tr-images` 关键词引擎替代。
2. 使用一张测试输入图，观察实际文件控件是否为 `input.CbirCore-FileInput[type=file]`；记录真实文件控件接收事件和 taskId/tabId/documentId。
3. 首次上传只允许一个 handoff。若结果路由已经出现，即使图片尚未渲染完整，也应继续等待原任务，不再上传。
4. 只有在原 landing identity 稳定、没有结果路由且恢复策略确认可重试时，才允许一次受控恢复；总 handoff 不超过 2，controlledRecoveryCount 不超过 1。
5. 确认最终地址由 Yandex TR 运行时路由识别器确认，host 必须为 `yandex.com.tr`，不能仅凭 URL 文本手填为 confirmed。
6. 记录新任务 taskId、galleryTaskId，二者必须完全一致；导出 97 张结果卡的真实 cardKey 与原图 SHA-256。
7. 核对重复上传数为 0、重复卡片数与历史基线一致、保留结果数 97。保存脱敏诊断、运行轨迹和截图。

## C. 回执与核验

将 Windows Chrome 回执按 `tests/fixtures/yandex-tr-97-cases/replay.schema.json` 的 v2 结构组织，保存到单独的证据目录；不要写入 Cookie、令牌、完整个人路径或账号信息。回执必须包含 Windows/Chrome 类别、带时区 runAt、可信构建 commit/扩展版本/安装包 SHA-256、实际上传输入 SHA-256，以及至少两份相对路径证据文件及其 SHA-256。

```powershell
python tools/yandex_tr_97case_replay.py --manifest <manifest.json> --images-root <images-root> --receipt <replay.json> --archive <installed-candidate.zip> --expected-commit <trusted-build-commit> --expected-extension-version "<trusted-build-version>" --expected-archive-sha256 <trusted-build-archive-sha256> --output <validation.json> --browser-version "<Chrome version>"
```

结构校验 PASS 只表示字段、身份声明、原始素材、安装包摘要和证据文件字节一致；报告仍固定 `accepted=false` / `PENDING_MANUAL_REVIEW`，必须由人工核验真实 Windows Chrome 操作、证据真实性和现场身份后另行确认。结构校验不能证明素材来自那次历史搜索，也不能把合成夹具或新搜索结果当成原始 97 张历史语料。缺失素材/证据为 BLOCKED；证据冲突、重复上传或候选身份不匹配为 FAIL。

## D. 不可替代的实机证据

- CI Chromium DOM 测试不代表 Windows Chrome。
- 公开入口 HTTP 200 不代表文件上传被站点接收。
- file input 的 files.length 不代表服务器接收成功。
- 结果页出现不代表图库归属正确。
- 97 张数量相同不代表 97 张历史卡片身份和原图相同。

## E. 候选构建与实机验收解耦（2026-12-28 更新）

PR #102 已关闭（未合并）；HOST-R2-18 的异步 Document trace 修复由 PR #107 合并进入 main，随后 PR #109 在此基础上补齐 Tab/Group 诊断写入失败的 fail-closed 处理。原候选工作流仍硬编码“PR #102 OPEN”，因此已无法为已合并的修复构建 Windows 实机验证候选。现工作流改为接受 PR #109 的精确、不可变 source HEAD：

`.github/workflows/windows-host-validation-candidate.yml`

执行约束：

1. 仅允许 `workflow_dispatch`，必须显式输入 PR #109 的完整 40 位 source HEAD：PR #109 合并前的精确 40 位 source HEAD（从该 PR 页面复制，不在此处硬编码）。
2. 工作流重新读取 PR #109，要求 PR 已合并关闭、输入 SHA 与合并 PR 的 head.sha 完全相等。
3. 校验 PR source commit 与 GitHub merge commit 的 tree SHA 完全一致，并校验 merge commit 已包含在当前 main 历史中。
4. 对精确 source SHA 查询 GitHub Actions check-runs，要求 `initial-v4-admission`、`download-evidence-regression`、`Seven-page V4 UI and offline DOM regression`、`actionlint` 四项均为 completed/success；不再依赖曾返回 404 的 Actions jobs-list API。
5. 只 checkout PR #109 的精确 source SHA 构建；构建前确认其 merge commit 仍是当前 main 的祖先，且 merge 后至当前 main 的 runtime 文件无变化（允许仅 docs/tools/.github/tests 元数据差异）。
6. 构建 runtime-only 候选 ZIP，核对 BUILD-IDENTITY、manifest 版本、source commit、ZIP CRC 和排除目录。
7. 产物名称固定为 `WINDOWS-HOST-CANDIDATE`，身份报告明确 `distributable=false`、`release=false`、`real_host_acceptance=NOT_RUN`；Artifact 保留 1 天。
8. 此候选只用于 Windows Chrome 真实站点验收及回执生成，不是 TEST-ONLY 交付包，不得发布或对外分发。
9. 实机回执必须记录候选 ZIP 的真实 SHA-256 和精确源码 SHA。实机回执结构校验通过后仍为 `PENDING_MANUAL_REVIEW`，人工核验前不得宣称验收完成。

当前 GitHub 连接没有 workflow_dispatch 写操作；工作流更新并合并、CI 通过后，需在 Actions 页面手动启动该工作流并输入上述 SHA。手动候选构建本身仍不等于 Windows 实机验收。

PR #109 已于 2026-12-30 合并。最终精确 source HEAD 为 `9845743a2c1be52e37c47583f2f48f57b58d5984`，merge commit 为 `46c46e218586a09034c43e53efab82bda5741ce5`，source/merge tree 均为 `c73f4d12e874130aa32a8bb7bd831ed8a8814aae`。该 source HEAD 的 CJS 394/394、Main V4 38/38、Download Evidence 24/24、七页面离线 UI/DOM 22/22、actionlint 6/6 均通过。候选工作流已锁定 PR #109；手动启动时必须输入上述 40 位 source HEAD。候选生成仍是 workflow_dispatch-only，且不代表 Windows Chrome 实机验收。