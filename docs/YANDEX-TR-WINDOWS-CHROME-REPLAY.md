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
