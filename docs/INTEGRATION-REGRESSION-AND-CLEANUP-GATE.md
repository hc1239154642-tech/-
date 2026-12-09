# 镜搜｜主线归集、功能继承和清理门禁（2026-12-04）

## 0. 唯一目标和当前差异
用户明确指定 JingSou_4.0.0.28_AD_TEST.zip 为当前最终测试版本。不得用较早 PR、版本号、日期或 ZIP 文件名替代其精确源码。
交付说明记载：第556次 CI 原始 CJS 243/244、Python DOM 17/17；使用用户原始 bundle 本地复验后同一源码合计261/261。原 CI 仍为 failure；远端旧 Git 对象尚未恢复。构建取第556次精确 Git archive、核对756文件 tree 与原始 commit/SHA256。在线网站、Windows Chrome 实机及第三方公开发行许可仍未验收。上述是交付说明记录，本轮未重新取得 ZIP/完整 SHA/原始 tree，不宣称独立复验。
本轮 Git API 实测：main manifest=1.19.31；PR #48 head fix/144-unified-registry-ui-batch @ 4caa467b93288803db1b67506f12418de071a7a7，manifest=4.0.0.25，Draft/OPEN/未合并；base dev/m-download-verification-fence @ 4c4eea04387953b037c2add4a928e849e973936a，ahead 744/behind 0，181 changed files。main 与两个开发分支无共同祖先。
因此 #48 仅为历史源码来源之一，不是最终集成目标。未找回4.0.0.28精确源码及核验之前禁止删除支线、覆盖 main、正式发布。本文是执行规范，不是代码合入或门禁已自动化证明。

## 1. 主线归集顺序
1. 冻结 main、4.0.0.28 精确源码、最后用户实测搜索表现最佳的旧版、仍含唯一成果的支线及 Bundle/Patch；记录 commit/tree/ZIP SHA256、测试证据，建立可恢复归档并验证。
2. 从旧 main 派生一次性 integration/v4-convergence，完整恢复4.0.0.28的源码与测试；逐文件及逐功能对照旧 main、历史成果与4.0.0.28。无共同祖先时采用审计过的迁移提交或双亲合并，禁止无差别 ours/theirs、force push 或覆盖目录。保留旧 main 历史和独有功能/文档。
3. 逐项闭合功能账本、接口契约、合并树回归。代码级门禁通过后经 PR 合入 main；实机未通过只可按明确授权标 TEST-ONLY，不绕过现有禁止合并条件。稳定发行另行验收。
4. 以后支线从唯一基线派生，公共接口唯一维护，阶段性合入；所有安装包仅从精确 main commit（或明确命名的未合并候选）构建，不手工混拼。

## 2. 功能继承账本
每个功能和历史 BUG 独立一行，必填：ID | 用户操作及预期 | 旧版本/文件/入口 | 新实现/入口 | KEEP/REPLACE/ADAPT/MERGE/RETIRE | 依赖/数据迁移 | 正反例测试 ID | 旧包对照 | 合并 commit | 实机证据 | 状态。
KEEP 保留；REPLACE 验证行为等效或改善后替代；ADAPT 旧入口通过兼容层转发；MERGE 共用服务；RETIRE 须明确授权且无调用、无数据丢失。未验证、未知、失败不得记 PASS。新旧实现迁移期间只能有一个正式执行入口，避免重复提交、采集、写库。旧版表现更好的站点适配器保留并纳入新执行器契约，不因版本旧而删除。

## 3. 接口与数据
目标逻辑链：popup/options/gallery/右键/快捷键 → SearchRequest → 统一执行器 → 站点适配器 → ResultBatch → 统一图库 → 下载/核验。
契约拟议字段：taskId/groupId/engineId/inputRef/mode/requestId，结果 pageId/sourceUrl/previewUrl/originalCandidate/provenance/status。落地前映射真实 schema，不直接更名。多图身份及持久化、消息版本、幂等、取消/重试/分页/断点、错误回执、MV3 worker 唤醒、权限、旧 storage/IndexedDB 迁移均有契约测试。学习器只交接可验证的版本化规则，由正式执行器消费。
删除旧接口前验证所有调用方迁移、旧数据可读取、无悬空引用、兼容层可回退；不得同时运行两套图库或执行器。

## 4. 集成回归清单
每项记录 case_id、前置条件、实际操作、预期与实际、环境、commit/tree、日志/截图/产物、PASS/FAIL/BLOCKED/NOT_RUN/N/A（N/A须说明）。针对最终合并树和最终 ZIP 重测，不用支线通过替代。
| ID | 必测 |
|---|---|
| I01 | 全文件树/Blob差异、删除/重命名审计、Manifest入口/权限/依赖、后台公共代码完整 |
| I02 | 全新安装、旧版升级/回退、配置/书签/历史/下载任务/数据库迁移 |
| I03 | 单图/多图选择与拖入、剪贴板、URL、截图→预览→图集；每张图身份和数量一致 |
| I04 | 四面板、统一管理器、原UI操作、144引擎目录/分组/候选默认禁用 |
| I05 | 单/多引擎、关键词、素材、旋转、图库图二搜、当前群组重搜替换 |
| I06 | Google Lens、Bing、Yandex各地区、Pinterest Lens、Lenso、TinEye等真实上传/结果/采集/重试；104正式引擎和40候选逐站能力矩阵 |
| I07 | Shift+右击续采、动态滚动/分页、来源/原图/预览区分、分辨率排序、多选/过滤 |
| I08 | 下载、原图核验、重试、持久化、批量/第三方下载器、本地文件可读/尺寸/格式 |
| I09 | R01—R16、学习器→规则→执行器→图库、取消/断点/worker重启/标签关闭/地区跳转/登录验证码 |
| I10 | 22历史BUG逐项证据及后续新增BUG，不能用脚本数量代替功能核销 |
| I11 | 竞态、故障注入、接口与跨模块集成；穷举→失败最小化/二分→独立复核 |
| I12 | 精确commit构建、解包回读、Manifest/BUILD-IDENTITY/ZIP SHA256、Windows Chrome实机、回退 |
五层测试：静态/单元、契约、跨模块集成、安装包、真实网站/宿主。Runner未启动=BLOCKED/NOT_RUN。失败两次无新证据则换方法。实机未测不称稳定。

## 5. 清理保护
待清理台账：路径/ref、来源SHA、用途、动态/静态依赖、对应功能及测试、目标main SHA、归档位置、删除理由。唯一成果、未知来源、未合并PR、未验证迁移、回退资产一律保护。祖先关系不是功能继承证明；非祖先迁移需逐功能核销。
先归档并验证可恢复性，再独立cleanup PR；检查Manifest/import/动态加载/消息/HTML/build引用，删除前后tree diff及全量回归；失败撤回。保留最终源码、测试/fixtures、构建脚本、依赖锁、必要文档、版本和验收账本、回退标签、已核验安装包；不重写历史、不误删唯一成果。清理前重新读取refs防并发遗漏。
交付收据：来源HEAD、合并commit、最终tree、功能账本、测试证据、环境、ZIP SHA256与下载链接、未关闭缺口。清理后重新从main构建并核验。

## 6. 2026-12-08 重复分支引用人工清理标记（用户授权）

状态 `MANUAL_DELETE_PENDING`：本次仅标记11个同 SHA 重复引用，不核销任何历史功能、不解除全局清理门禁、不删除唯一历史证据。实时读取157个分支及23个开放PR；下表两端 HEAD 完全相同，待删除端非保护分支且未被开放PR用作源或目标。仓库外部链接、构建/自动化按分支名称引用仍须人工确认；若存在依赖或任一 HEAD 改变则跳过。删除前再次核对，始终保留右列分支；删除后回读远端确认，才标 `DELETED`。当前实际删除0/11。

| 标记 | 待删除分支（DELETE） | 必须保留（KEEP） | 相同 HEAD SHA |
|---|---|---|---|
| [ ] D01 | `fix/ad-final-convergence-20261203` | `archive/v4.0.0.28-ad-run556` | `958b006b004d6ff05dde6dcc06ba3e6295ca626b` |
| [ ] D02 | `test-package/m01-source-a8d667fde6c0` | `feat/v1.21.0-alpha.2-m01-engine-adapters` | `a8d667fde6c04e76e0915a14bea20e9101a70880` |
| [ ] D03 | `test-package/m02-source-f56a997dce3a` | `feat/v1.21-m02-adaptive-scheduler` | `f56a997dce3a8bc778f3fe8758ac5e39b74ff0f1` |
| [ ] D04 | `test-package/m03-source-a70e37945c23` | `feat/v1.21-m03-original-image-quality` | `a70e37945c23b70c0b344df0f65d6ff72cac0aa7` |
| [ ] D05 | `test-package/m04-source-e0a545de85aa` | `feat/v1.21-m04-progressive-gallery` | `e0a545de85aa3bf4b61a9c92000284c110107fd1` |
| [ ] D06 | `test-package/m05-source-196073665e42` | `feat/v1.21-m05-cross-engine-aggregation` | `196073665e427c50c90091fe7334db9e5743e579` |
| [ ] D07 | `test-package/m06-source-d4d1934c0b2d` | `feat/v1.21-m06-second-search-loop` | `d4d1934c0b2dd3bfb307a6b0771241fbae5589ed` |
| [ ] D08 | `test-package/m07-source-8a376120313d` | `feat/v1.21-m07-engine-configuration` | `8a376120313d3f6fc8dac98e98a8cef1f4d208e7` |
| [ ] D09 | `test-package/m08-integration-r3-118f83c` | `dev/v1.21-m01-m08-r3-test-only` | `118f83ccf66aec8593a7fe555a523efabe763625` |
| [ ] D10 | `review/v1.19.27-base` | `fix/v1.19.27-explicit-download-recovery` | `9130e5294476bb310ae460e5c96dee7e00307fd7` |
| [ ] D11 | `test/m151-formal-get-dom-ci-round2` | `test/m151-formal-get-dom-ci` | `38fe2aea9afa1685dcb721d7416e1690d3069caa` |

其余分支全部保持原状，包括 main、当前PR #102、archive/*、所有开放PR源/目标及未核销历史支线。此处不等同于正式产品验收或源级清理完成。
