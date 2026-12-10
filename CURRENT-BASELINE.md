# JingSou 当前基线｜V4.0.0.28 TEST

## 2026-12-10 最新状态（PR #102）

- PR HEAD `6d15b3cbe2380be3907d2c7b5ce02e106251548e`，分支 `fix/v4-host-feedback-20261207`，未合并。
- 最新CI [Run 48456473856](https://github.com/hc1239154642-tech/-/actions/runs/48456473856)：历史回放 Job 成功完成（原始回放仍1 RAW_PASS/26 RAW_NONZERO）；Python DOM 20/20；CJS 368/371，三项失败为两项测试代码缺陷及一项当前测试Blob映射漂移。
- 本轮已修正：M146测试补导入 `node:path`；R3.9导出测试按 `Bug.buildReport({events:[...]})` 和 `stage` 契约调用；验收脚本区分历史依赖与当前工作树依赖。
- **历史源码证据已恢复**：17条语义记录的128个依赖path→Blob均恢复到原始快照并绑定历史合并快照 `8d54450a1068f4c753534476d9793041ca18cf7a`，并用同 Tree 的可达提交 `f3b3a6463bb313b7c3c93397589d54c5878d2a35` 验证；不再把历史 `background.js` Blob `35468e5f7e3a6900272432075874923871dd7e94` 替换成当前 `94af4096cb2606a1a8f12d892f850d10ea5b3ac5`。当前源码复核与Run 484518/484564独立记录。新修复尚待下一轮CI。
- 当前源码：`background.js` `94af4096cb2606a1a8f12d892f850d10ea5b3ac5`；`gallery.js` `2ae531da568705b8b028c1ae60008f1376fcfe11`。Run 484564中的图库分组/筛选、指针框选、诊断及字节排序测试通过；Pinterest两项回归在Run 484518通过。
- 当前映射：43项已有CI证据、2项修复后待CI；上一轮全绿基线仍为Run 482509 CJS 369/369，不把Run 484564记为全通过。
- I01–I12：7 PARTIAL / 5 OPEN / 0 PASS；27项历史语义：13 SEMANTIC_VERIFIED_OFFLINE / 4 PARTIAL_EQUIVALENCE / 10未裁决；Host/独立审查/视觉/许可未通过。
- 不打包、不发布、不合并PR、不删除历史refs。按仓库当前 Software Development Audit Skill V1.11.8执行。

---

# JingSou 当前基线｜V4.0.0.28 TEST

> 本页记录当前产品代码基线与精确验收状态。PR HEAD、CI、Tree 和 Skill 版本每次会话均须实时回读；文档登记提交可能推进 PR HEAD，但不代表产品运行源码变化。

## Git 与精确 CI

- PR [#102](https://github.com/hc1239154642-tech/-/pull/102)：Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207` → `main`。
- 产品代码基线（运行时代码）：PR #102 运行时代码提交 `ee176b1c7fe1b1a4bbc6a76c1127fe0700dc0aaf`，Tree `2826639c2170a761cdc9a13766a7ae9d87589850`；文档提交可能推进 PR HEAD，当前 PR HEAD/分支/Tree 每次会话实时读取；main `c96974d8703c285e40ed97ff960b95d31dddfc03`。
- 最新精确代码 CI：[Run 48290568557](https://github.com/hc1239154642-tech/-/actions/runs/48290568557)，运行时代码 HEAD `ee176b1c7fe1b1a4bbc6a76c1127fe0700dc0aaf`。历史回放 Job success；CJS Step10/11 success；Python DOM Step14 success；Step15–25 success；Step22 离线 popup/worker/gallery smoke 通过；Step26 TEST 构建成功；Step27 七界面离线截图身份检查成功；Step29 I01–I12 正式准入失败。开发回归及 TEST 构建通过，但正式准入仍 BLOCKED。
- 前一代码 CI [Run 48289343993](https://github.com/hc1239154642-tech/-/actions/runs/48289343993) 对应 HEAD `a6105ff9d527dcdba275178c48da2131cf9800b7`：CJS Step11 失败。随后提交 `ee176b1c` 保留原始 change 回调表达式，仍保留早期事件绑定和 showPicker 回退；Run482905 的 CJS Step10/11 已通过。该源码回归修复不等于 Windows 文件窗口实机验收。
- 更早 Run [48253390654](https://github.com/hc1239154642-tech/-/actions/runs/48253390654) 对应旧运行时代码 HEAD `f9d3ec5bc08d2096c727db358e6d7a4d1679ad93`：CJS 369/369、Python DOM 20/20、IndexedDB 22/22；TEST-only 构建 201 个运行文件，ZIP SHA256 `3bfdbac6f8e720aba09155a46c1bfe628f154368416992f0de6d7e04fb1faafe`。该包只属于旧 HEAD，不得作为 ee176 当前版本的安装/验收包。
- CI 构建身份：Run482905 Step26 已从精确 ee176 merge checkout 构建 TEST archive；具体文件身份与哈希应从该 Run 工件读取，旧 Run482533 的 ZIP SHA 不得复用。remote sync、Windows Chrome/真实站点宿主验收仍 NOT_RUN。

## 历史功能继承与语义核销

- M148–M151：23/23 FUNCTION_INHERITANCE PASS；M03–M08：8/8 FUNCTION_INHERITANCE PASS；合计31条离线功能继承决策。此状态不等于宿主验收。
- 当前27项语义审查：**13 SEMANTIC_VERIFIED_OFFLINE、4 PARTIAL_EQUIVALENCE、10项尚未逐项裁决**；原始回放口径仍为1 RAW_PASS / 26 RAW_NONZERO。
- I01–I12：**7 PARTIAL、5 OPEN、0 PASS**；正式准入 BLOCKED。不得把功能继承PASS或历史快照27/27 PASS折算为当前语义通过。

## 源码审查与清理

- 功能源清点：27模块 / 1232个具名函数，属于静态清点，不构成语义证明。
- 源比较：45条已记录比较中32匹配、13不匹配；当前审查摘要 REVIEWED_CURRENT=0、STALE=34、NEEDS_REVIEW=1284，剩余1318项。
- 清理：BLOCKED；不删除历史 refs、唯一源码、测试或验收证据。

## 新增用户现场反馈（2026-12-09）

- **HOST-R2-15 / UI-02｜Pinterest 结果、群组与图库归档：OPEN。** 现场 Pinterest DE 结果未进入当前任务图库，download.json 中首次/重试 groupRef 不同。当前源码已分清三层：搜索网页 Chrome tab group、galleryTask 内部 taskId/engineId 结果归档、单独创建的 gallery 页面 tab。重试在原组仍有效时尝试复用；原组失效时才仅围绕重试页重建组。主搜索完成后折叠采集组并激活单独创建的图库页，该图库页没有加入采集组。不同 groupRef 不等于图片归档错误；三层分别验收。
- **HOST-R2-16 / UI-01/02｜图片输入与提取入口：OPEN。** 一个主编号下分三条独立子链：A Windows 本地文件选择窗口/预览点击；B 网页「提取图片」后打开图库（独立 extractedImages 存储，不等于 Pinterest 的 galleryTask）；C 框选截图及取消/失焦恢复。最新精确 CI 的 CJS、Python DOM 与 TEST 构建通过，但 Windows Chrome 实机及网页提取真实点击链均未验。
- 三条子链状态及关闭条件见活动验收台账 HOST-R2-16 原行；本轮仅更新动态台账、当前基线与 Skill 版本引用，未修改产品运行源码，未宣称修复或通过实机验收。
## 尚未关闭的正式门禁

- 七个界面已有离线桌面/窄屏截图，但视觉验收仍 NOT_RUN；不得将截图采集记为视觉PASS。
- Windows Chrome、Pinterest/其他真实站点、跨重启群组与运行态验收 NOT_RUN。
- 独立审查 NOT_RUN；公开分发许可审查 BLOCKED。
- 不制作正式安装包、不发布、不合并 PR、不删除历史 refs。

## 权威依据

- [仓库执行规则 AGENTS.md](AGENTS.md)
- [唯一动态缺陷与验收台账](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)
- [I01–I12 与27项历史核销门禁](docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json)
- [Software Development Audit Skill V1.11.8](https://github.com/hc1239154642-tech/-software-development-audit-skills/blob/main/SKILL.md)；main commit `21e1a64a0ec3f3a922126301ba7b7c632313d3a6`。

**本次更新边界：** 同步活动台账、当前基线与 Skill 版本引用，拆分 Pinterest 群组/图库归档层次及图片输入/网页提取子链；产品运行源码未修改。该文档提交会推进PR文档HEAD，后续会话仍须实时回读PR HEAD并核对产品文件Blob。


## 2026-12-09 BUG-002 / BUG-003 集中整改批次

- 本轮以 PR #102 当前分支为唯一基线，关联既有 HOST-R2-15（Pinterest 结果/图库归档/群组身份）与 HOST-R2-16（Windows 本地选图/框选），不重复创建主编号。
- BUG-002：重点核对任务级 189 总量、Pinterest DE 单引擎 count=0、图库 0 可见与筛选排除提示之间的口径；逐条验证 taskId/engineId/结果记录/质量过滤/默认筛选/刷新回读/重试群组。隐藏 input[type=password] 误判为验证的探针列为优先源码风险，真实 DOM 根因未证实。
- BUG-003：分别验收预览点击、选择按钮、网页框选；保护粘贴、截图、网页提取、提取后图库打开、拖放及多图。popup.js 已有选择器事件提前绑定和 showPicker 回退源码，Windows 实机仍 NOT_RUN；框选状态机及网页提取持久化链尚待核验。
- 当前阶段：批次已登记并进入源码审计/整改；本次仅更新执行范围和验收契约，尚未提交上述业务源码修复。HOST-R2-15/16 保持 OPEN，七界面视觉与 I01–I12 正式门禁不变；不打包、不发布、不合并、不清理历史 refs。
