# JingSou 当前基线｜V4.0.0.28 TEST

## 最新已验证状态（2026-12-10｜Run 48499398062）

- **源码身份**：PR #102 分支 fix/v4-host-feedback-20261207，本轮 PR HEAD 5aa3047002c47ded4ddf412dc4d997960adafc82；Run 48499398062 实际测试 merge checkout 3e778261505af2c603c3f0ee31dfeb2d924abc10，Tree bdcb4842e5bf222ab346ae6a29cdfce1e843cacb。当前仍按 TEST-ONLY 候选管理。
- **CI 完整结果**：历史回放 Job SUCCESS；Step 5–9 源码/历史归档 pins、分支审计与历史夹具 PASS；Step 10 CJS 差异回归 372/372（基线 192/227），Step 11 零失败/零缺失门禁 PASS；Step 12 Yandex TR 合成身份验证 15/15；Step 14 Python DOM 20/20；Step 15–28（B05、B06、设置页、学习器、导航、录制、离线 Chromium、网页提取、书签/历史事务、IndexedDB、构建和截图身份）全部 PASS；Step 29 TEST 报告/构建保留 PASS、未发布；Step 30 正式准入 FAIL。两个 Job：主 Job FAILURE（仅最终准入 Step 30 失败），历史回放 Job SUCCESS。
- **27 项原始历史回放**：RAW_PASS=1、RAW_NONZERO=26，原始分类未修改。历史回放工件 ID 16380746000，ZIP SHA-256 a709586f78d2704e21c69b394dc89d70bdbcc75bb59a4def4b6dddbabcbf2dc9；逐项 report.json SHA-256 8497515396e4fc13f87a2d752525646ff9ef2dded1376531d285455734685f00。
- **源比较审查正式回执**：source_review_summary 为 REVIEWED_CURRENT=4、STALE=30、NEEDS_REVIEW=1,284，剩余源级审查 1,314；记录对 45、匹配 34、未匹配 11。四条重新锚定记录已由本轮 overlay 正式确认：I03 selected-image-preparer.js 的两个历史 Blob 38f349c9 / fb28c454 → 当前 Blob 2aace2c1；I06 adapters/read-recovery.js 的两个历史 Blob 77801128 / 9da6dbdd → 当前 Blob 17beac1d。四条仅记 SOURCE_DIFF_SELF_REVIEW / REVIEWED_CURRENT；行为语义仍 NOT_INFERRED，真实宿主仍 NOT_RUN，不得提升 I01–I12。
- **下一轮共享核心审查**：已基于精确当前 Blob 新增 background.js、gallery.js、gallery-quality.js 三条源级自审记录，分别对应 9、10、26 个来源 HEAD 的高频历史 Blob；source overlay 尚待下一轮 CI 确认，当前已验证摘要仍为 4 REVIEWED_CURRENT / 30 STALE / 1,284 NEEDS_REVIEW，不提前计入这三条。
- **共享依赖优先队列**：本轮 1,318 path/blob pairs 原始队列仍完整保留；当前待审计中 background.js 32 对、gallery.js 25 对、gallery-quality.js 12 对、engines.js 7 对，均为 NEEDS_REVIEW。这些是源码差异对数量，不是缺陷数量。后续按共享调用链、存储锁、身份和调用方依赖归并，不按历史分支重复开发。
- **TEST-only 构建**：JingSou-consolidated-local-test.zip，201 个运行文件，8,943,385 bytes，来源精确 merge checkout 3e778261505af2c603c3f0ee31dfeb2d924abc10 / Tree bdcb4842e5bf222ab346ae6a29cdfce1e843cacb；ZIP CRC/逐项读取 PASS，SHA-256 b2a994f54f6bfe1a6fc66396b6a5128a3e15c28b3d007cd5903fa4d8fe3793ac，NOT_PUBLISHED。BUILD-IDENTITY 明确 host acceptance NOT_RUN、independent review NOT_RUN、public distribution license BLOCKED。主证据工件 ID 16380226515，artifact ZIP SHA-256 293b600cb96e6922765131c98e61096817bb262cdab24fd7f8295238570e0e60。
- **正式准入仍阻断**：I01/I02/I03/I05/I08/I09/I11 为 PARTIAL；I04/I06/I07/I10/I12 为 OPEN，即 7 PARTIAL / 5 OPEN / 0 PASS。Step 30 未通过不归类为 CJS 回归失败；不得将离线测试、源码审查通过或 TEST 构建提升为功能准入 PASS。
- **独立验收与处置**：真实 Windows/站点 host acceptance NOT_RUN；R2-15 Pinterest 与 R2-16 Windows 文件选择器/真实站点验收仍 OPEN；七界面截图仅完成离线 fixture 身份检查，visual acceptance NOT_RUN；independent review NOT_RUN；public distribution license review BLOCKED；cleanup/删除 BLOCKED。未合并 PR、未发布、不删除任何历史 refs、分支或证据。

## 验收口径

1. 原始 27 项 RAW replay、旧 Blob→当前行为语义映射、源码比较、离线回归、真实宿主验收分别记账，不互相替代。
2. I01–I12 仅按原定关闭条件与证据更新；CJS/DOM/Chromium/历史回放通过不得自动升级为 PASS。
3. R2-15/R2-16 在真实 Pinterest/Windows 宿主收据完成前保持 OPEN。
4. 不删除历史分支、提交、文件或资料，直到路径/Blob 逐项核销、依赖回归、恢复验证与用户授权完成。
