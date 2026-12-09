# JingSou 当前基线｜V4.0.0.28 TEST

> 本页记录当前产品代码基线与精确验收状态。PR HEAD、CI、Tree 和 Skill 版本每次会话均须实时回读；文档登记提交可能推进 PR HEAD，但不代表产品运行源码变化。

## Git 与精确 CI

- PR [#102](https://github.com/hc1239154642-tech/-/pull/102)：Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207` → `main`。
- 产品代码基线（本轮截图反馈核验时）：PR HEAD `f9d3ec5bc08d2096c727db358e6d7a4d1679ad93`，Tree `dfdcd460eda15c7e9b66c62ffff83bd613dad0b5`；main `c96974d8703c285e40ed97ff960b95d31dddfc03`。
- 最新精确 PR 工作流：[Run 48253390654](https://github.com/hc1239154642-tech/-/actions/runs/48253390654)，对应 PR HEAD `f9d3ec5bc08d2096c727db358e6d7a4d1679ad93`，测试合并提交 `5b442838d225165edf418e210af8ef393a05e371` / Tree `dfdcd460eda15c7e9b66c62ffff83bd613dad0b5`。
  - CJS：**369/369 PASS**。
  - Python DOM：**20/20 PASS**。
  - 原生 IndexedDB：**22/22 PASS**。
  - 27项当前树原始回放：**1 RAW_PASS / 26 RAW_NONZERO**；历史快照27/27 PASS只是原始历史基线，不是当前语义核销。
  - 历史回放 Job 成功；正式准入 Job 因 I01–I12 均未达到 STATUS_PASS 而失败，这是当前准入门禁阻断，不是 CJS 回归失败。
- CI TEST-only 构建：JingSou 4.0.0.28，201个运行文件，8,937,946 bytes，ZIP SHA256 `3bfdbac6f8e720aba09155a46c1bfe628f154368416992f0de6d7e04fb1faafe`，CRC/逐文件读回 PASS；`NOT_PUBLISHED`，不是正式安装包。
- CI 构建身份：source commit `5b442838d225165edf418e210af8ef393a05e371`，source tree `dfdcd460eda15c7e9b66c62ffff83bd613dad0b5`；remote sync、Windows Chrome/真实站点宿主验收均 NOT_RUN。

## 历史功能继承与语义核销

- M148–M151：23/23 FUNCTION_INHERITANCE PASS；M03–M08：8/8 FUNCTION_INHERITANCE PASS；合计31条离线功能继承决策。此状态不等于宿主验收。
- 当前27项语义审查：**13 SEMANTIC_VERIFIED_OFFLINE、4 PARTIAL_EQUIVALENCE、10项尚未逐项裁决**；原始回放口径仍为1 RAW_PASS / 26 RAW_NONZERO。
- I01–I12：**7 PARTIAL、5 OPEN、0 PASS**；正式准入 BLOCKED。不得把功能继承PASS或历史快照27/27 PASS折算为当前语义通过。

## 源码审查与清理

- 功能源清点：27模块 / 1232个具名函数，属于静态清点，不构成语义证明。
- 源比较：45条已记录比较中32匹配、13不匹配；当前审查摘要 REVIEWED_CURRENT=0、STALE=34、NEEDS_REVIEW=1284，剩余1318项。
- 清理：BLOCKED；不删除历史 refs、唯一源码、测试或验收证据。

## 新增用户现场反馈（2026-12-09）

- HOST-R2-15 / UI-02：Pinterest DE 当前引擎筛选下0张可见，任务总计189张；上传回执随后以 SITE_REQUIRES_VERIFICATION 失败，需确认真实 Lens 路由、误报验证控件、结果入库和群组归属。
- HOST-R2-16 / UI-01：参考图点击/选择文件入口与框选体验失效；本地文件选择器与内部图库管理器的目标尚需区分，屏幕截图框选与网页图片点选不可混为一项。
- 两项均已登记为 OPEN；本轮只读核验与台账维护，尚未修改业务源码或宣称修复。

## 尚未关闭的正式门禁

- 七个界面已有离线桌面/窄屏截图，但视觉验收仍 NOT_RUN；不得将截图采集记为视觉PASS。
- Windows Chrome、Pinterest/其他真实站点、跨重启群组与运行态验收 NOT_RUN。
- 独立审查 NOT_RUN；公开分发许可审查 BLOCKED。
- 不制作正式安装包、不发布、不合并 PR、不删除历史 refs。

## 权威依据

- [仓库执行规则 AGENTS.md](AGENTS.md)
- [唯一动态缺陷与验收台账](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)
- [I01–I12 与27项历史核销门禁](docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json)
- [Software Development Audit Skill V1.11.6](https://github.com/hc1239154642-tech/-software-development-audit-skills/blob/main/SKILL.md)；main commit `508306b385982ba54a404ed3aacfcc556fe75360`。

**本次更新边界：** 只刷新当前基线和活动台账并登记两项现场反馈；产品运行源码未修改。该文档提交会推进PR文档HEAD，后续会话仍须实时回读PR HEAD并核对产品文件Blob。


## 2026-12-09 BUG-002 / BUG-003 集中整改批次

- 本轮以 PR #102 当前分支为唯一基线，关联既有 HOST-R2-15（Pinterest 结果/图库归档/群组身份）与 HOST-R2-16（Windows 本地选图/框选），不重复创建主编号。
- BUG-002：重点核对任务级 189 总量、Pinterest DE 单引擎 count=0、图库 0 可见与筛选排除提示之间的口径；逐条验证 taskId/engineId/结果记录/质量过滤/默认筛选/刷新回读/重试群组。隐藏 input[type=password] 误判为验证的探针列为优先源码风险，真实 DOM 根因未证实。
- BUG-003：分别验收预览点击、选择按钮、网页框选；保护粘贴、截图、网页提取、提取后图库打开、拖放及多图。popup.js 已有选择器事件提前绑定和 showPicker 回退源码，Windows 实机仍 NOT_RUN；框选状态机及网页提取持久化链尚待核验。
- 当前阶段：批次已登记并进入源码审计/整改；本次仅更新执行范围和验收契约，尚未提交上述业务源码修复。HOST-R2-15/16 保持 OPEN，七界面视觉与 I01–I12 正式门禁不变；不打包、不发布、不合并、不清理历史 refs。
