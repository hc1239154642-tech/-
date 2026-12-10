# JingSou 当前基线｜V4.0.0.28 TEST

## 2026-12-10 最新动态基线

- PR [#102](https://github.com/hc1239154642-tech/-/pull/102) 仍为 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207` → `main`。当前 PR HEAD `13a230e250aab1d5e4bd0194eb5b1ad3064111e8`。
- 最新完整 CI：Run [48481016951](https://github.com/hc1239154642-tech/-/actions/runs/48481016951)；测试 merge commit `39f72ea40b932b5539cfd101fde223c7c2aef91f`；tree `36b6445d23db91b0837a1a523c846944b125bbfd`。
- 运行时代码提交 `33e3a47262cbae318804dcea2095cc1853cb0fea`；`background.js` Blob `a2cee120d8cb3772c10f97a594e90b572101f227`；`tests/page-image-extraction.cjs` Blob `d2c216ae652e690eab0bd238a1209dd37e696f60`。R2-16事务复用图库共享锁，执行快照→写入→读回→必要回滚及复读；图库 tab 核验 ID 与扩展 URL；13类专项场景全部通过。
- CI：CJS **372/372**，0失败/0缺失，SHA256 `21da9dfac5b2043ab14a61b2156ed9796fe678cfd58a46036a0f9b9640a1feb0`；Python DOM **20/20**，SHA256 `2b7ef066a623460e2309cb4434ab78ec77c4b5167693fc0e4f1a1e54d2fbc553`；分支审计 SHA256 `0b8688a882a527dfc8a0a73daaf21e9fee52ecd08ce64e8d751eb88e3364dd5a`；native history SHA256 `7386765379df6f95f23f11fd8774e06d9d9d17f76a910661564b95ea7143a020`。Step 5、10–28通过；Step 29 因 I01–I12 未 PASS 而 BLOCKED。
- 历史27项 raw replay：1 `RAW_PASS` / 26 `RAW_NONZERO`；report SHA256 `80b506f5c69a45607f2561732bcdfcc1a823f35a90f2c2865ac8a8844d7d5b87`；ledger SHA256 `6623b81cacf0e382aba19a43a195e28a8c684afc6e6273feefe89da3647f079c`；raw artifact SHA256 `7e4acc9907c36a9b0ca0ddd2431158df48541d28581e0b4da2ca8375893fc692`。逐 Blob 日志 SHA 已按本轮 ZIP 重算写入 gate。
- 27/27精确 Blob 语义裁决：18 `SEMANTIC_VERIFIED_OFFLINE`、9 `PARTIAL_EQUIVALENCE`、0未裁决；不更改原始 RAW_NONZERO。
- 正式准入 BLOCKED：I01–I12 为7 PARTIAL / 5 OPEN / 0 PASS；R2-15/R2-16均OPEN。真实 Windows Chrome、本地文件、Pinterest/Yandex宿主验收 NOT_RUN；最终视觉接受 NOT_RUN；独立审查 NOT_RUN；公开分发许可 BLOCKED。
- 内部 TEST archive：`JingSou-consolidated-local-test.zip`，201 runtime 文件，8,943,388 bytes，SHA256 `1cdc468f75be2daab2cc4bbe3de9919fc57d2951438d3efe8810a3cf76c3c3f4`，CRC与精确读回 PASS，`NOT_PUBLISHED`。不是用户安装包，不交付/发布；evidence artifact ID `16370481544`，SHA256 `87591c82dce06b7b6d04d656001687155b79fb18fee637a83f8b26c512470cfc`。
- 本轮未合并 PR、未删除历史 refs。

## 验收口径与权威文件

- 27项历史 RAW replay、逐条旧 Blob 到当前行为语义映射、离线回归及真实宿主验收分开记录。
- I01–I12 只按各项原定关闭条件与对应证据更新；离线 CJS/DOM/Chromium 和历史回放不自动推断宿主通过。
- 唯一动态缺陷与验收台账：[docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)
- 功能继承及历史语义门禁：[docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json](docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json)
- 执行规则：[AGENTS.md](AGENTS.md)
