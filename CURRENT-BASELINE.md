# JingSou 当前基线｜V4.0.0.28 TEST

## 2026-12-10 最新动态基线（Run 48482850099）

- PR [#102](https://github.com/hc1239154642-tech/-/pull/102) 仍为 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207`。当前 PR HEAD：`07b8064333ea4fad8aaf60e40535e2720918cae1`（本次 HEAD 是台账/功能继承门禁/guard 同步提交，不改运行时代码）。
- 最新完整 CI：Run [48482850099](https://github.com/hc1239154642-tech/-/actions/runs/48482850099)，测试 PR 合并检出 commit `db2cd78e42a5f0548f53d24a1559b364cddd9158`，tree `6da71ba9413c9f74b38332c6c2fe226b90fa4f4f`。历史回放 Job 成功；主 Job Step 5–28 全部通过；Step 29 最终功能准入失败，原因仅是 I01–I12 全部仍非 PASS。
- 本轮运行时代码提交仍为 `33e3a47262cbae318804dcea2095cc1853cb0fea`；`background.js` Blob `a2cee120d8cb3772c10f97a594e90b572101f227`；`tests/page-image-extraction.cjs` Blob `d2c216ae652e690eab0bd238a1209dd37e696f60`。网页提取事务继续复用图库共享存储锁，执行快照→写入→规范化读回→必要回滚与复读；创建图库 tab 后验证有效 tabId 和精确扩展 URL。13个专项成功/故障/边界场景在 Run 484810 中通过，Run 484828 全量 CJS 再次通过。
- 最新 Run 484828 CJS：**372/372**，无失败、无缺失；日志显示 `BASELINE 192 / 227 CURRENT 372 / 372`。Python DOM：**20/20**。此外 Yandex TR 历史97项回执校验15个合成夹具全部通过；图库、Resource Hub、学习录制、四面板导航、书签/历史持久化、IndexedDB、离线 Chromium 检查均通过。以上不等价于真实站点或宿主验收。
- 最新 Run 484828 原始历史回放 Job 成功，仍为 **1 RAW_PASS / 26 RAW_NONZERO**；该 Run raw artifact ID `16371441842`，ZIP SHA256 `aa20e4b707952f931bc390e67f83fcbd69c41ffa195c0e6eed0a21999b638822`。现行逐Blob日志与27项语义裁决的权威明细仍见 `docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json`；其规范报告/账本 SHA256 为 Run 484810 的 `80b506f5c69a45607f2561732bcdfcc1a823f35a90f2c2865ac8a8844d7d5b87` / `6623b81cacf0e382aba19a43a195e28a8c684afc6e6273feefe89da3647f079c`，不把两轮工件混作同一个 SHA。
- 27/27 精确 Blob 语义裁决：**18 SEMANTIC_VERIFIED_OFFLINE、9 PARTIAL_EQUIVALENCE、0未裁决**。原始 RAW_NONZERO 退出状态不因离线语义核销而改写。
- 正式准入仍 BLOCKED。当前状态：I01 PARTIAL、I02 PARTIAL、I03 PARTIAL、I04 OPEN、I05 PARTIAL、I06 OPEN、I07 OPEN、I08 PARTIAL、I09 PARTIAL、I10 OPEN、I11 PARTIAL、I12 OPEN（7 PARTIAL / 5 OPEN / 0 PASS）。R2-15/R2-16 均 OPEN。
- 真实 Windows Chrome/本地文件选择与导入、Pinterest/Yandex 真实站点上传与归档、远端同步、最终视觉接受、独立审查均 NOT_RUN；公开分发许可审查 BLOCKED。
- Run 484828 内部 TEST archive：`JingSou-consolidated-local-test.zip`，201个 runtime 文件，8,943,387 bytes，SHA256 `64a698e064db2a3b213545bd551dfeada1217ad98de805b27308e830314aaba6`，来源 commit/tree 如上，CRC 与精确读回 PASS，`NOT_PUBLISHED`。主证据工件 ID `16371313206`，ZIP SHA256 `75dba96401497b0860feafb8b349b367da475037901c9cd619a5e0efd0e6a13a`；历史源码工件 ID `16371635938`，SHA256 `6737218d7f370dc05fc5ec193c76190fe6e3843dc097c1d76c156604e9dc3406`。TEST archive 不是正式安装包，不交付/发布。
- 未合并 PR、未删除历史 refs。不得把 Step 29 的准入 BLOCKED 改写为全 CI PASS。

## 验收口径与权威文件

- 27项历史 RAW replay、逐条旧 Blob 到当前行为语义映射、离线回归及真实宿主验收分开统计。
- I01–I12 只按原定关闭条件和相应证据更新；离线 CJS/DOM/Chromium、历史回放或 TEST 构建都不能自动推断真实宿主通过。
- 唯一动态缺陷与验收台账：[docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)
- 功能继承及历史语义门禁：[docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json](docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json)
- 执行规则：[AGENTS.md](AGENTS.md)

