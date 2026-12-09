# JingSou 当前基线｜V4.0.0.28 TEST

## Git 与精确 CI

- PR [#102](https://github.com/hc1239154642-tech/-/pull/102) · 分支 `fix/v4-host-feedback-20261207` · Draft / OPEN / 未合并。
- 本次复核时 main：`c96974d8703c285e40ed97ff960b95d31dddfc03`；PR HEAD请以Git实时状态为准。
- Run 482089验证的产品代码合并候选：`af7c0806d5b03ad8264d53e5c93cc6816da2f6a4` / Tree `af7c0806d5b03ad8264d53e5c93cc6816da2f6a4`。
- 最新完整 CI：[Run 48208937705](https://github.com/hc1239154642-tech/-/actions/runs/48208937705)。
  - CJS：**369/369 PASS**。
  - Python DOM：**20/20 PASS**。
  - 27项现行树原始回放：**1 RAW_PASS / 26 RAW_NONZERO**。
  - 七组界面桌面/窄屏截图已采集；这不是视觉验收通过。
  - `JingSou-consolidated-local-test.zip` SHA256：`e4d83f0f1bdf2c58fdffbb9752d92050df7c82d2520919bb31987b61c089be4c`，TEST-ONLY，不是发布安装包。

## 已有历史功能继承成果

- M148–M151：23/23 FUNCTION_INHERITANCE PASS，4条历史分支、19个历史测试文件、24个当前回归测试；历史原始回放为3 PASS/20 NONZERO。
- M03–M08：8/8 FUNCTION_INHERITANCE PASS，1条历史分支、8个历史测试Blob、9个当前回归测试；当前回归计数已按Run 48208937705纠正为252 PASS；原始直接回放为4套件PASS/4套件NONZERO。
- 两组合计31条功能继承决策，5条历史分支、27个历史测试文件。功能继承PASS属于离线功能层，不等于宿主验收。
- 27项当前历史工作集与M148–M151有5个精确(path,Blob)交集；另4个同路径不同Blob版本不能继承；18项无M148同路径决策；M03–M08无精确交集。
- 27项语义审查账本仍为3 SEMANTIC_VERIFIED_OFFLINE、3 PARTIAL_EQUIVALENCE、21项尚未逐项裁决；24项仍开放或待证。原始回放结果不因功能继承记录而改写。

## 仍然阻断正式准入的事项

- I01–I12：7 PARTIAL、5 OPEN、0 PASS；正式准入 **BLOCKED**。
- 27项原始历史回放：26项RAW_NONZERO仍需逐条语义裁决；不按路径或文件名继承。
- 功能源清点：27模块/1232个具名函数为静态清点；4个历史函数名有后继映射。与当前合并树对照，8个模块Blob一致、13个已变化、6个未记录当前Blob；13个变化模块仍需复核。
- 源审查：45条已记录比较中32匹配、13不匹配；当前审查摘要 REVIEWED_CURRENT=0、STALE=34、NEEDS_REVIEW=1284，剩余1318项。
- 其他历史功能族：7族、22项现行回归证据通过；这不是历史Blob级语义核销。
- Windows Chrome/真实站点宿主验收：NOT_RUN；独立审查：NOT_RUN；视觉验收：NOT_RUN；许可/公开分发审查未完成；清理与正式发布BLOCKED。
- 不制作最终安装包，不删除历史refs、唯一源码或证据。

## 权威依据

- [活动验收台账](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)
- [I01–I12与27项历史核销门禁](docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json)
- [M148–M151功能继承决策](docs/source-audit/M148-M151-FUNCTION-INHERITANCE-DECISIONS.json)
- [M03–M08功能继承决策](docs/source-audit/M03-M08-FUNCTION-INHERITANCE-DECISIONS.json)
- Software Development Audit Skill V1.11.5（以Git实时HEAD为准）。

**基线说明：** 上述精确CI验证的是本次文档/核销刷新前的产品代码合并候选 `af7c0806d5b03ad8264d53e5c93cc6816da2f6a4`。后续提交55a6及本次修正仅刷新核销记录、当前基线和源码保护Blob pin，不改产品运行代码；Run 482089验证的是文档刷新前的产品代码树。当前PR HEAD须从Git实时读取，文档刷新后的新HEAD仍需重新执行精确CI，才能作为最新完整候选。
