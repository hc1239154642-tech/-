# JingSou 当前基线｜V4.0.0.28 TEST

## 最新已验证状态（2026-12-10｜Run 48491579889）

- PR #102 分支 fix/v4-host-feedback-20261207，Draft / OPEN / 未合并。源码 HEAD：eddbd97c7827a8733eab6472025e66e2cb4c6547；main：c96974d8703c285e40ed97ff960b95d31dddfc03；本轮测试 merge checkout：1f82ebebe79b3bfcf01b3d0ab4498a60aaf5af3d，tree：8faca468abb179fe35d86e93981a6c4a19865698。
- 最新完整 CI Run 48491579889：历史回放 Job SUCCESS；Step 5 源码/历史归档 pins PASS；Step 10/11 完整 CJS 差异回归与零失败/零缺失门禁 PASS；Step 12 Yandex TR 合成97卡身份验证 15/15（synthetic only）；Step 14–28 DOM、学习/试运行、导航、录制、离线 Chromium、原生 Chromium 持久化/事务、下载验证、TEST 构建及七界面双视口截图身份检查均 PASS。Step 29 PASS（仅 TEST 构建/报告保留，不发布）；Step 30 正式功能准入 FAIL。
- CJS：372/372，失败0、缺失0；差异基线 192/227。历史回放仍 1 RAW_PASS / 26 RAW_NONZERO，未改写任何原始结果。历史回放工件 ID 16373589374，ZIP SHA-256 ec1ecb5d8db018a1e6f5e28db0b9f2c300e68776fcaf319d42bd26afb51900f1（ZIP摘要，不是逐项报告摘要）。
- R2-16 网页提取事务新证据：background.js Blob a2cee120d8cb3772c10f97a594e90b572101f227；Node专项测试 tests/page-image-extraction.cjs Blob d2c216ae652e690eab0bd238a1209dd37e696f60；原生 Chromium 测试 tests/ad-chromium-page-extraction.py Blob 705628c945b750020a77437459be97aa741f5f13。Run 484915 Step 23 实际通过：真实 Chromium 扩展 service worker、源 tab、scripting DOM采集、chrome.storage写入/读回、精确 gallery tab身份；八个诊断阶段顺序PASS且不含源URL/标题/图片字节。测试只访问本地fixture，明确不是Windows文件选择器或真实站点验收；HOST-R2-16 继续 OPEN。
- R2-15 Pinterest：本轮未进行真实 Pinterest DE 上传/挑战/图库持久化/刷新及首次重试 groupRef 用户主机验收；HOST-R2-15 继续 OPEN。
- 正式准入：Step 30 明确报告 I01–I12 全部 STATUS_NOT_PASS；原账本状态保持 I01/I02/I03/I05/I08/I09/I11 为 PARTIAL，I04/I06/I07/I10/I12 为 OPEN，即 7 PARTIAL / 5 OPEN / 0 PASS。不得因 CJS、离线 Chromium 或历史语义核销通过而提升状态。
- TEST-only构建：JingSou-consolidated-local-test.zip，来源 merge checkout 1f82ebebe79b3bfcf01b3d0ab4498a60aaf5af3d，201 runtime files，8,943,386 bytes，SHA-256 9515e60b3664b8688c921963b076cf15585bdc872c809f1382d66195269347ec，ZIP CRC/精确读回 PASS，NOT_PUBLISHED。它不是正式安装包或宿主验收包。主证据工件 ID 16375597030，ZIP SHA-256 245c4a176ec513206477ed4fd183db6057fe317396501aceb9bdb9402766eb73。
- 未关闭的独立门禁：Windows/真实站点 host acceptance NOT_RUN；七界面仅采集离线fixture双视口图，visual acceptance NOT_RUN；independent review NOT_RUN；public distribution license review BLOCKED。源审查队列 1,318 path/blob pairs（REVIEWED_CURRENT=0、STALE=34、NEEDS_REVIEW=1,284）；cleanup/删除仍 BLOCKED，保留全部历史refs。
- 本轮无正式发布、无PR合并、无历史分支/文件删除。最新动态证据见活动验收台账与功能继承 Gate。

## 验收口径

1. 原始27项RAW replay、旧Blob→当前行为语义映射、离线回归、真实宿主验收分别记账，不互相替代。
2. I01–I12仅按原定关闭条件与证据更新；CJS/DOM/Chromium/历史回放通过不得自动升级为PASS。
3. R2-15/R2-16在真实Pinterest/Windows宿主收据完成前保持OPEN。
4. 不删除历史分支、提交、文件或资料，直到路径/Blob逐项核销与用户授权完成。

