# JingSou 当前基线｜V4.0.0.28 TEST

## 最新已验证状态（2026-12-10｜Run 48504031418）

- **PR 源码身份**：PR #102 分支 `fix/v4-host-feedback-20261207` 的已验证 HEAD 为 `d8791c45b561523c59b9125dcd8b6a6856964a0c`；Run 485040 实际测试 merge checkout `0d86adb2785ca4cc596d6d38b5b7308c46ff7f15`，tree `42abd3062b56bb1f3a46b7c18466eb04b7c50f62`。PR 仍 Draft、未合并。
- **CI 结果**：历史回放 Job SUCCESS；Step 5–9 PASS；CJS 372/372；Python DOM 20/20；Step 30 正式功能准入 FAIL。I01–I12 仍为 7 PARTIAL / 5 OPEN / 0 PASS，未达到产品准入。
- **Step 5 精确授权修正**：Run 485034 的 Step 5 曾因新增 `gallery-pixels-v3.js` 未进入 `AUTHORIZED` 精确变更表而失败；C3 增加该文件 before/after/test Blob 授权，未放宽门禁。Run 485040 Step 5–9 PASS。
- **source_review_summary**：REVIEWED_CURRENT=10、STALE=30、NEEDS_REVIEW=1,278，remaining_source_review=1,308；source_comparisons=51、matched=40、unmatched=11。新增三条 background.js / gallery.js / gallery-quality.js 源比较已被 overlay 确认；仍仅源级自审，不等同于行为或宿主 PASS。
- **27 项历史回放**：RAW_PASS=1、RAW_NONZERO=26，原始记录未改写。回放工件 ID 16382650851，ZIP SHA-256 `900fbc88a1c90e8686c659ab0e25ca2befd735465be693cdd43cfe1bf5f857dc`；report.json SHA-256 `4b87bb32c6b9470ee338a8041a32c6567cad3e3bde9d2491d6edebad95859f3a`。
- **证据工件**：源码证据工件 ID 16381566478，ZIP SHA-256 `a4696b8f1bae935a2ca460827698b24347e2caacb6c8b6460a17e30961f862c4`；主准入证据工件 ID 16383730052，ZIP SHA-256 `e8cddd011d46a1f691f3c31e64825f10a12c9a638aee1f463fca6872c4db29b1`。
- **BUG-004**：BMP/AVIF/AVIS/classic TIFF 字节头与尺寸解析修复已进入 Run 485040；完整 CJS 372/372、Python DOM 20/20、Step 5–9 PASS。状态为源码与 CI 回归通过，真实图片站点/宿主验收 NOT_RUN；I03 仍 PARTIAL。
- **历史队列**：1,318 path/blob pairs 原样保留；共享依赖优先 background.js 32 对、gallery.js 25 对、gallery-quality.js 12 对。不得将这些历史差异数等同于功能缺陷数，也不得按历史分支拆成重复开发任务。

## 待集成批次（work/v4-maxurl-restore-20261210）

- **BUG-005**：历史 gallery.js Blob `cd80f559`（4 个来源 HEAD）和 gallery.html Blob `fc05a80e`（30 个来源 HEAD）保留 Image Max URL 外部深链交接；当前迁移版曾只保留本地大图候选，功能不等价。工作分支已恢复独立“链接找大图”按钮，同时保留本地大图候选。
- **安全边界**：点击后重新读取图库证据并校验任务/选择上下文；仅发送 HTTP(S) 图片候选；剪贴板失败不阻断打开；没有直链时回退来源页，不伪造 URL。
- **本地验证**：gallery action binding 38/38；download/card context 19/19、single 8/8、card actions 20/20、navigation 11/11；20 个相关 CJS 文件 19 PASS、1 BLOCKED（需真实 Git 历史基线），0 FAIL。此结果不替代完整 CI。
- **四条新源比较**：gallery.js cd80f559、gallery.html fc05a80e、gallery-quality.js a586d1d3、background.js 7716df24 已追加，source_comparisons 总数 55；尚未经过 PR CI source_review_summary overlay，不计入已验证成果。Run 485040 的 10 条 REVIEWED_CURRENT 不包含这四条。
- **当前边界**：工作分支待 fast-forward 至 PR #102 并触发完整 CI；I03 仍 PARTIAL，I01–I12 不改状态；R2-15 Pinterest、R2-16 Windows 文件选择器/图库提取仍 OPEN；真实 Windows/真实站点/真实宿主验收 NOT_RUN。未交付安装包、未发布、未合并。

## 验收口径

1. 原始 27 项 RAW replay、旧 Blob→当前行为语义映射、源码比较、离线回归、真实宿主验收分别记账，不互相替代。
2. I01–I12 仅按原定关闭条件与证据更新；CJS/DOM/Chromium/历史回放通过不得自动升级为 PASS。
3. R2-15/R2-16 在真实 Pinterest/Windows 宿主收据完成前保持 OPEN。
4. 不删除历史分支、提交、文件或资料，直到路径/Blob 逐项核销、依赖回归、恢复验证与用户授权完成。
