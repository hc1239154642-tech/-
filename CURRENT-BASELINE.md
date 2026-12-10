## 最新验证（2026-12-10｜Run 48515632232）

- Step 5/6/11 PASS；CJS 373/373、失败0、缺失0；Python DOM 20/20；native history/transaction 22/22；真实 Chromium 上传字节身份 5/5，20 MiB 同字节重包装 265.3 ms；Step 15–30 已执行项 PASS。Step 31 因 I01–I12 未全部 STATUS_PASS 而 BLOCKED。
- Source overlay：53 REVIEWED_CURRENT / 16 STALE / 1,253 NEEDS_REVIEW；80 recorded / 67 matched / 13 unmatched；1,269 remaining，raw queue 1,322。25 对上传模块历史 Blob 已入账，29 条依赖重锚定中 20 条进入当前。
- GALLERY-QUALITY-MIME-MISMATCH 已由确定性函数级故障注入复现：PNG bytes + image/jpeg 响应头被接受并记录为 image/jpeg，待新增回归与修复。manifest/gallery/quality 下一批 53 对尚未计入 source_comparisons。
- 正式状态仍 7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 OPEN。27 项 RAW replay 和历史 refs 不改写、不删除；不合并、不发布、不交付内部 TEST ZIP。

---

## 最新验证与整改状态（2026-12-10｜Run 48513486535）

- **PR/源码身份**：PR #102 仍 Draft / OPEN / 未合并；本轮新证据更新以 61f2556e 为审查锚点，后续原子提交后的 CI 尚待执行。
- **最近完整CI**：历史回放 Job SUCCESS。主 Job Step 5 源码门禁 pin/授权记录失败；Step 6 12 条依赖锚点无法在 b032a8d tree 中解析新 runtime Blob；Step 11 因历史 current_tests 绑定的 CJS Blob 被改写而 drift（CJS 执行统计 failed=0、missing_test=0）；Step 14 真实 Chromium 字节身份测试 5/5 PASS，20 MiB 同字节重包装 231.2 ms；Step 15–27 已执行项 PASS；Step 28 TEST 构建 SKIPPED；Step 29 PASS；Step 31 正式准入 BLOCKED。
- **已写入的源审查记录**：source_comparisons 共 80 条；此前 29 条依赖重锚定、12 条 runtime 依赖锚点修正及 25 条历史上传模块映射均保留 SOURCE_DIFF_SELF_REVIEW，不推断行为或宿主验收。新 overlay 计数待下一轮 CI 实际输出。
- **上传完整性**：upload-runtime 已增加 File 字节一致性比较、input/change 后复核和 fail-closed；独立真实 Chromium 测试通过五种场景，20 MiB 同字节包装耗时 231.2 ms。新独立 CJS 测试与 guard/history pin 修正待下一轮 CI。
- **正式准入**：7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 真实宿主验收仍 OPEN。
- **历史与发布约束**：27 项原始 RAW replay 和历史 current_tests 文件身份保持；历史 refs/分支不删除；未合并、未发布，不把 TEST-only ZIP 当正式交付。

---

## 最新验证与待验证状态（2026-12-10｜Run 48512449536）

- **PR/源码身份**：PR #102 仍 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207`。本次新提交以 `b032a8d253aaa4694457cfb43abb6064ff53325a` 为父提交，提交后的 CI 尚待运行。
- **最近完整CI**：Run 48512449536 Step 5–29 全部 SUCCESS，历史回放 Job SUCCESS；Step 30 正式准入 FAIL（I01–I12 未达到 STATUS_PASS）。
- **源审查计数**：Run 485097 的最后一份已读取 overlay 为 55 条比较、8 REVIEWED_CURRENT / 36 STALE / 1,278 NEEDS_REVIEW，剩余 1,314 对；Run 485124 的 overlay 细项尚未重新读取，不把旧计数当作最新结果。当前已完成 29 条依赖快照重锚定；本次 runtime 更新再重锚定 12 条引用该模块的依赖快照；25 对上传模块历史 Blob 的 SHA 与语义审查已完成，gate 记录待修复回归验证后写入。
- **上传完整性修复**：upload-runtime 新版增加文件字节一致性比较，并在 input/change 事件后复核；CJS 和真实 Chromium 故障注入（含20 MiB性能场景）已加入待跑 CI，尚未宣称通过。
- **正式准入**：7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16 真实宿主验收仍 OPEN。
- **历史与发布约束**：27 项原始 RAW replay 保持原样；历史 refs/分支不删除；未合并、未发布，不把 TEST-only ZIP 当正式交付。

---

## 最新已验证状态（2026-12-10｜最后完整CI Run 48509735598）

- **PR/源码身份**：PR #102 保持 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207`。本次依赖快照更新以 HEAD `c32f3767bbdf9ce21e3379f2cb21a25fb9ea766c` 为父提交；新提交后的完整 CI 尚待运行。
- **CI**：Run 48509735598 的 Step 5–29 PASS；CJS 372/372、零失败/零缺失；Python DOM 20/20；原生历史事务 22/22；历史回放 Job SUCCESS。Step 30 正式准入 FAIL（I01–I12 未达到 STATUS_PASS）。
- **源审查快照（重锚定前最后一次CI计数）**：55 条 source comparisons；REVIEWED_CURRENT=8、STALE=36、NEEDS_REVIEW=1,278；剩余 1,314 对（42 matched / 13 unmatched）；pending path queue 1,322。29 条依赖快照已在本次原子提交中重锚定，**新 CI overlay 计数尚未产生，暂不宣称队列下降**。
- **上传完整性风险**：当前 upload-runtime 对 input.files 仅比较 name/size/type。确定性同步事件故障注入证明同元数据不同字节替换仍返回成功；修复与真实 Chromium 回归待执行。
- **正式准入**：I01/I02/I03/I05/I08/I09/I11 = PARTIAL；I04/I06/I07/I10/I12 = OPEN，即 7 PARTIAL / 5 OPEN / 0 PASS。R2-15/R2-16 真实宿主验收仍 OPEN。
- **历史与发布约束**：27 项原始 RAW replay 结果保持原样；历史 refs/分支不删除；未合并、未发布，不把 TEST-only ZIP 当正式交付。

---

# JingSou 当前基线｜V4.0.0.28 TEST

## 最新已验证状态（2026-12-10｜Run 48505229009）

- **PR/源码身份**：PR #102 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207`，HEAD `98e619cebedeaccabd530bdaa87c80dfb1c2ecb2`；Run 48505229009 实际测试 merge checkout `deaadff64efd0c3c0483dc82b87cfb2fc4aeb9b4`。
- **CI**：Step 5 精确源码/历史归档 pin PASS；完整 CJS differential regression、零失败/零缺失、原始 17 项 Python DOM、八阶段 Chromium、四面板导航、录制图库身份、离线 Chromium 联动、网页提取事务、书签/历史持久化及下载事务、精确 checkout TEST 构建与报告归档均 PASS；Step 30 正式功能准入 FAIL（I01–I12 均未达 STATUS_PASS）。
- **网页提取**：Step 23 本地 Chromium 源 tab→service worker DOM 提取→chrome.storage 写入/读回→精确 gallery tab PASS；真实站点、Windows 文件选择器及用户宿主未验，R2-16 保持 OPEN。
- **BMP/AVIF/TIFF**：BMP DIB、AVIF primary item ispe 关联、classic TIFF IFD 有界解析及 malformed/truncated/oversized fail-closed 测试随当前 CJS 回归通过；不等于真实图片站点或宿主验收。
- **源审查**：51 条 source comparisons；REVIEWED_CURRENT=10、STALE=30、NEEDS_REVIEW=1,278，剩余 1,308 对（40 matched / 11 unmatched）。原始 path/blob 队列保留，按共享依赖批量审查。
- **共享模块当前 Blob**：background.js `a2cee120d8cb3772c10f97a594e90b572101f227`；gallery.js `2ae531da568705b8b028c1ae60008f1376fcfe11`；gallery-quality.js `5b54d6c912d9b2cd7485d3338805436655d6b9f6`；upload-runtime.js `6dda19e58cbfdc0fc20d6953d10da7c83e5e4914`；provider-readiness.js `522c1d9b0a370c88900f6ae9ee8fe2e9276fc803`；search-result-readiness.js `b1f3ce6ee96bb911bd2ed0461660aa248814e62b`；upload-rules.js `302f240a1aa04bacacad00d98c06ae453308a65c`；result-rules.js `ed3bd7f99469fdc533f314b0314655d072164892`。
- **正式准入**：I01/I02/I03/I05/I08/I09/I11 = PARTIAL；I04/I06/I07/I10/I12 = OPEN，即 7 PARTIAL / 5 OPEN / 0 PASS。R2-15/R2-16 真实宿主验收仍 OPEN；independent review NOT_RUN；public distribution license review BLOCKED；cleanup/删除 BLOCKED。
- **历史与发布约束**：27 项原始 RAW replay 结果保持原样；不删除历史 refs/分支；未合并、未发布，不把 TEST-only ZIP 当正式交付。


## 待集成批次（work/v4-maxurl-restore-20261210-r2）

- **BUG-005 历史功能恢复**：历史 gallery.js Blob `cd80f559`（4 个来源 HEAD）与 gallery.html Blob `fc05a80e`（30 个来源 HEAD）含 Image Max URL 外部深链入口；迁移版曾只保留本地大图候选，功能不等价。当前工作分支恢复独立“链接找大图”按钮，同时保留本地大图候选。
- **安全与身份约束**：显式点击后重新读取图库持久化证据并检查任务/选择上下文；只允许 HTTP(S) 图片候选；剪贴板失败不阻断打开；无直链时回退来源页。
- **本地验证**：gallery action binding 38/38；download/card context 19/19、single 8/8、card actions 20/20、navigation 11/11；20 个相关 CJS 文件 19 PASS、1 BLOCKED（需真实 Git 历史基线）、0 FAIL。完整 PR CI 尚未运行。
- **四条共享源比较**：gallery.js cd80f559、gallery.html fc05a80e、gallery-quality.js a586d1d3、background.js 7716df24 已加入 gate，source_comparisons=55；依赖 Blob 已逐项核对，尚未经过 source_review_summary overlay，不计入 Run 485052 的 10 条 REVIEWED_CURRENT。
- **审查结论边界**：gallery-quality.js 历史质量/原图核验能力在当前实现有对应实现，并增加字节证据、可信资源身份、测量尺寸及过期上下文约束；background.js 历史 Yandex 恢复、上传交接、弱特征合并和下载等待已按共享模块迁移。均为源码级审查，behavior_acceptance=NOT_INFERRED、host_acceptance=NOT_RUN。
- **准入边界**：I03 仍 PARTIAL；I01–I12 不改状态；R2-15/R2-16 保持 OPEN；真实 Windows/真实站点/真实宿主验收 NOT_RUN。待 fast-forward 到 PR #102 并触发完整 CI 前，不交付安装包、不发布、不删除历史 refs。

## 验收口径

1. 原始 27 项 RAW replay、旧 Blob→当前行为语义映射、源码比较、离线回归、真实宿主验收分别记账，不互相替代。
2. I01–I12 仅按原定关闭条件与证据更新；CJS/DOM/Chromium/历史回放通过不得自动升级为 PASS。
3. R2-15/R2-16 在真实 Pinterest/Windows 宿主收据完成前保持 OPEN。
4. 不删除历史分支、提交、文件或资料，直到路径/Blob 逐项核销、依赖回归、恢复验证与用户授权完成。
