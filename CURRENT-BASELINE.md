# JingSou 当前基线｜V4.0.0.28 TEST

## 最新已验证状态（2026-12-10｜Run 48498485400）

- PR #102 分支 fix/v4-host-feedback-20261207，Draft / OPEN / 未合并。PR HEAD：a51baa99d2faadd7b4d2d94721a910a926f3e1b1；本轮测试 merge checkout：8d373f12505a1b994caf9cb35e7cf65c52b57423，tree：5f34174534c8efee81e6015427047cb15fe4c393。
- 最新完整 CI [Run 48498485400](https://github.com/hc1239154642-tech/-/actions/runs/48498485400)：历史回放 Job SUCCESS；Step 5 源码/历史归档 pins PASS；Step 6–9 分支审计/源码证据导出/历史Alpha4回放/IMU fixture PASS；Step 10/11 CJS差异回归与零失败/零缺失门禁 PASS（192/227基线，本轮372/372）；Step 12 Yandex TR合成97卡身份验证15/15；Step 14 Python DOM 20/20；Step 15–28设置页、Resource Hub、学习/试运行、四面板导航、录制、离线Chromium、原生Chromium提取、书签/历史事务、下载验证、TEST构建和七界面截图身份检查均PASS。Step 29 PASS（仅保留TEST报告/构建，不发布）；Step 30正式功能准入FAIL。
- 历史27项原始回放仍为 **1 RAW_PASS / 26 RAW_NONZERO**，未改写任何原始结果。历史回放工件ID 16378971365，ZIP SHA-256 ff29066184dcea24a2912405793cbe9570f2b91d7b2c3cffe440f23e8dc3b498。历史源码证据工件ID 16379111323，ZIP SHA-256 2384befab978ea17abd8d5fce0e4c6fbeff6ea3c20fe04a57318a6204d5aff89。
- **R2-16网页提取事务**：Step 23再次通过。真实Chromium扩展service worker从源tab执行scripting DOM采集，经chrome.storage写入/读回后核验精确gallery tab；八个阶段诊断有序PASS且不包含源URL/标题/图片字节。仅本地fixture流量，无真实provider或Windows文件选择器验收。HOST-R2-16仍OPEN。
- **R2-15 Pinterest**：未执行真实Pinterest站点上传/挑战/图库持久化/刷新与首次重试groupRef用户主机验收。HOST-R2-15仍OPEN。
- **CJS/浏览器回归**：CJS 372/372、失败0、缺失0；Python DOM 20/20；Yandex TR合成验证15/15；Step 19–26浏览器/原生Chromium集成全部通过。所有PASS均按对应fixture/模拟边界解释，不提升I01–I12状态。
- **TEST-only构建**：JingSou-consolidated-local-test.zip，来源merge checkout 8d373f12505a1b994caf9cb35e7cf65c52b57423，tree 5f34174534c8efee81e6015427047cb15fe4c393，201 runtime files，8,943,388 bytes，SHA-256 d2a61372d6f8f8f54957dfe5c75bf9e71ba672b21650d9c8b4807ab4102cd7e9，CRC/逐文件读回PASS，NOT_PUBLISHED。主证据工件ID 16379551326，ZIP SHA-256 1be6b132e3de77fe3507bf0f890e1cbc5d65d76837051a97861da1639eec9b81。不是正式安装包或宿主验收包。
- **正式准入仍阻断**：Step 30逐项报告I01–I12全部STATUS_NOT_PASS。I01/I02/I03/I05/I08/I09/I11为PARTIAL；I04/I06/I07/I10/I12为OPEN，即7 PARTIAL / 5 OPEN / 0 PASS。不得因离线自动化测试、历史语义核销或TEST包构建提升状态。
- **源审查与宿主门禁**：Run 484984的审计快照为0 REVIEWED_CURRENT / 34 STALE / 1,284 NEEDS_REVIEW（1,318）。本次同步另将4条源比较记录重新锚定到当前树（I03 selected-image-preparer两条、I06 read-recovery两条），尚待下一轮CI验证source overlay，不能提前计入Run 484984结果。Windows/真实站点host acceptance NOT_RUN；七界面仅离线fixture截图身份检查，visual acceptance NOT_RUN；independent review NOT_RUN；public distribution license review BLOCKED；cleanup/删除BLOCKED，历史refs全部保留。
- 本轮无正式发布、无PR合并、无历史分支/文件删除。最新动态证据见活动验收台账与功能继承Gate。

## 验收口径

1. 原始27项RAW replay、旧Blob→当前行为语义映射、离线回归、真实宿主验收分别记账，不互相替代。
2. I01–I12仅按原定关闭条件与证据更新；CJS/DOM/Chromium/历史回放通过不得自动升级为PASS。
3. R2-15/R2-16在真实Pinterest/Windows宿主收据完成前保持OPEN。
4. 不删除历史分支、提交、文件或资料，直到路径/Blob逐项核销与用户授权完成。

