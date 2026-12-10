# JingSou 当前基线｜V4.0.0.28 TEST

## 最新已验证状态（2026-12-10｜Run 48483910749）

- PR [#102](https://github.com/hc1239154642-tech/-/pull/102) 分支 `fix/v4-host-feedback-20261207`，Draft / OPEN / 未合并。当前 PR HEAD：`b0a9b560edd325dcd0253b802632a9da9bdd363e`。
- 最新完整 CI：Run [48483910749](https://github.com/hc1239154642-tech/-/actions/runs/48483910749)，测试 merge checkout `d97475a14f8f229fc3028cb065fbe659b29568bc`，tree `1cc1a30e30bd01709ea3b94d0b306f5641bc1909`。Step 5 source/history pins PASS；Step 10/11 CJS differential and zero-missing/zero-failure gate PASS；Step 14 Python DOM PASS；Step 15–28 product/Chromium/native persistence/test build checks PASS。
- CJS：**372/372**，失败0、缺失0；对照基线 192/227。Python DOM：**20/20**。Yandex TR synthetic identity validator：**15/15**（synthetic fixtures only）；native history persistence：**22/22**。
- 历史27项原始回放：Job SUCCESS，但原始结果维持 **1 RAW_PASS / 26 RAW_NONZERO**。Raw artifact ID `16371339126`，ZIP SHA-256 `78f2fc3f0a02387d5eae5c6c3ab3a5312e0c272eec25215e3b2b68477b88a661`。这是上传ZIP摘要，不代表逐项报告摘要。逐Blob语义裁决为 **18 SEMANTIC_VERIFIED_OFFLINE / 9 PARTIAL_EQUIVALENCE / 0未裁决**；不得将RAW_NONZERO回写成PASS。
- R2-16网页提取：运行时代码提交 `33e3a47262cbae318804dcea2095cc1853cb0fea`；`background.js` Blob `a2cee120d8cb3772c10f97a594e90b572101f227`；专项测试 `tests/page-image-extraction.cjs` Blob `d2c216ae652e690eab0bd238a1209dd37e696f60`，13类成功/故障/边界场景已通过专项与全量CJS回归。实现复用共享图库锁、快照→写入→完整读回→必要回滚复读、gallery tabId/精确扩展URL复核。真实Windows Chrome/真实站点/最终宿主验收未完成，R2-16 OPEN。
- R2-15 Pinterest DE Lens真实上传、挑战状态、结果身份/归档刷新和重试groupRef仍缺真实主机证据，OPEN；Chrome tab group、图库 task/engine归档和gallery独立tab分层记录。
- I01–I12 正式功能准入仍 BLOCKED：I01/I02/I03/I05/I08/I09/I11为PARTIAL；I04/I06/I07/I10/I12为OPEN；合计 **7 PARTIAL / 5 OPEN / 0 PASS**。Step 29因十二项均非PASS而阻断。历史语义核销不替代正式功能准入。
- CI TEST-only归档：`JingSou-consolidated-local-test.zip`，来源merge commit `d97475a14f8f229fc3028cb065fbe659b29568bc` / tree `1cc1a30e30bd01709ea3b94d0b306f5641bc1909`，201 runtime files，8,943,387 bytes，SHA-256 `50beb1ca56c24f64b569b3791a77de199c709fdd84da3ce434c898ee03dc545e`，ZIP CRC/精确读回PASS，`NOT_PUBLISHED`。它不是正式安装包，不交付为宿主验收包。
- 未完成门禁：Windows/真实站点 host acceptance NOT_RUN；七界面视觉采集14张但 visual acceptance NOT_RUN；independent review NOT_RUN；public license review BLOCKED。Branch/source audit仍有1,318 path/blob pairs待复核（0 REVIEWED_CURRENT / 34 STALE / 1,284 NEEDS_REVIEW）；cleanup/删除仍BLOCKED，保留所有历史refs。
- 本轮不发布、不合并、不删除历史资料。权威详细证据见 [活动验收台账](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md) 与 [功能继承 Gate](docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json)。

## 验收口径

1. 原始27项RAW replay、旧Blob→当前行为语义映射、离线回归、真实宿主验收分别记账，不互相替代。
2. I01–I12仅按原定关闭条件与证据更新；CJS/DOM/Chromium/历史回放通过不得自动升级为PASS。
3. R2-15/R2-16在真实Pinterest/Windows宿主收据完成前保持OPEN。
4. 不删除历史分支、提交、文件或资料，直到路径/Blob逐项核销与用户授权完成。

