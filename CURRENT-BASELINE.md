# JingSou 当前基线｜V4.0.0.28 TEST

## 最新已验证状态（2026-12-10｜Run 48501097884）

- **已验证源码身份**：PR #102 分支 fix/v4-host-feedback-20261207；Run 485010 实际测试 merge checkout 3f5f43677ffee0b5b2fa1e718353303d95d9a8ef，tree eab051c1129c4d3a5bc74cd720b4bcfb5e6530df。Run 485010 验证的是 BUG-004 修复前源码；其后代码提交 011a435 已加入 BMP/AVIF/TIFF parser 修复，等待下一轮 CI。
- **CI 完整结果**：历史回放 Job SUCCESS；Step 5–29 PASS；CJS 372/372（基线 192/227）、Step 11 零失败/零缺失 PASS；Yandex TR 15/15；Python DOM 20/20；B05/B06、设置页、学习器、导航、录制、离线 Chromium、网页提取、书签/历史事务、构建及截图身份检查均 PASS。Step 30 正式功能准入 FAIL；主 Job 失败仅由最终准入门禁导致，不是 CJS 回归失败。
- **27 项原始历史回放**：RAW_PASS=1、RAW_NONZERO=26，原始分类未修改。历史回放工件 ID 16380812721，ZIP SHA-256 86a1bda4bbefe15f305093339fe780d7f6f638118c03534f7e251fa5871209ab；report.json SHA-256 22f5499a20b3411b158f5f65b39d0161ab936a7ea55055da03c97c74266b6dfa。
- **源比较审查正式回执**：Run 485010 source_review_summary 为 REVIEWED_CURRENT=7、STALE=30、NEEDS_REVIEW=1,281，剩余 1,311；记录对 48、匹配 37、未匹配 11。新增的 background.js / gallery.js / gallery-quality.js 三条首轮比较已正式确认；行为语义仍 NOT_INFERRED，真实宿主仍 NOT_RUN。
- **下一轮源比较**：已追加三条高影响历史 Blob 比较（background.js 067342bb、gallery.js 9d31400a、gallery-quality.js 05fa44c），source_comparisons 总数 51，锚定代码提交 011a435；尚待下一轮 source_review_summary overlay，不计入 Run 485010 的 7 条。
- **共享依赖优先队列**：原始 1,318 path/blob pairs 完整保留；background.js 32 对、gallery.js 25 对、gallery-quality.js 12 对。继续按共享调用链、存储锁、身份和调用方依赖归并，不按历史分支重复开发。
- **BUG-004 原图格式解析退化**：已在代码提交 011a435 增加 BMP、AVIF/AVIS primary-item ispe、classic TIFF IFD 有界尺寸解析；本地 parser 60/60、原图字节核验 17/17、16/16 个相关 CJS 测试文件通过。Run 485010 不包含此修复；完整 CI 待下一轮验证。
- **TEST-only 构建**：Run 485010 产物 JingSou-consolidated-local-test.zip，201 runtime files，8,943,388 bytes，SHA-256 7172762b2e3ccaa22b6f2d2d99c17c98a9c6d4db1e0b65a3bcd3d9f1a0cbd8c1。该包是修复前源码，不是 BUG-004 修复包，不交付安装验收。
- **正式准入仍阻断**：I01/I02/I03/I05/I08/I09/I11 为 PARTIAL；I04/I06/I07/I10/I12 为 OPEN，即 7 PARTIAL / 5 OPEN / 0 PASS。不得因离线测试、源码审查或 TEST 构建提升状态。
- **独立验收与处置**：真实 Windows/站点 host acceptance NOT_RUN；R2-15 Pinterest 与 R2-16 Windows 文件选择器/真实站点验收仍 OPEN；七界面截图仅离线 fixture 身份检查，visual acceptance NOT_RUN；independent review NOT_RUN；public distribution license review BLOCKED；cleanup/删除 BLOCKED。未合并 PR、未发布、不删除任何历史 refs、分支或证据。


## 验收口径

1. 原始 27 项 RAW replay、旧 Blob→当前行为语义映射、源码比较、离线回归、真实宿主验收分别记账，不互相替代。
2. I01–I12 仅按原定关闭条件与证据更新；CJS/DOM/Chromium/历史回放通过不得自动升级为 PASS。
3. R2-15/R2-16 在真实 Pinterest/Windows 宿主收据完成前保持 OPEN。
4. 不删除历史分支、提交、文件或资料，直到路径/Blob 逐项核销、依赖回归、恢复验证与用户授权完成。
