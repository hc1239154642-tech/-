# 原始22项 BUG 最终本地证据复核与 G 支线交接

以原始《整改台账.md》及《验收核销台账-R15.md》为唯一编号依据；所有真实宿主门禁均 OPEN。历史回放脚本曾出现“退出码为0但内部缺少5项素材”的假成功；已修复测试脚本，使缺失输入显示 BLOCKED 并返回非零退出码。

| BUG | 范围 | 关联本地脚本 | 本地状态 | G 支线剩余验收 |
|---|---|---|---|---|
| 000A | 版本标记 | v4-version-identity.py（PASS） | PASS | 最新宿主显示、升级版本 |
| 000B | 旧版 Logo | engine-icon-coverage.cjs（PASS）、license_provenance.py（PASS）、host-scope-icon-dom.py（PASS） | PASS | 原始图案比对及公共分发许可，最终视觉 |
| 001 | 高清候选比较 | v4-abc-dom.py（PASS）、v4-abc.cjs（PASS）、v4-abcd-r12.cjs（PASS） | PASS | 真实图片读取、跨域和候选尺寸一致性 |
| 002 | 证据联动 | r15-resume-evidence.cjs（PASS）、v4-abcd-r12.cjs（PASS）、r15-s62-lab-formal-bridge.cjs（PASS）、r15-s62-gallery-api-evidence-dom.py（PASS） | PASS | 真实跨任务证据持久化；授权 API 审查组已在正式图库只读展示，未并入正式结果 |
| 003 | 布局留白 | v4-feedback-r14.cjs（PASS）、v4-feedback-r14-dom.py（PASS） | PASS | 长列表极端尺寸与实机性能 |
| 004 | 工具栏 | v4-feedback-r14-dom.py（PASS） | PASS | 窄窗口工具栏实机视觉 |
| 005 | 30 张续批 | v4-feedback-r14.cjs（PASS）、r15-s61-resume-link.cjs（PASS） | PASS | 真实30张续批、重开、跨页并发 |
| 006 | 全局任务/UI | recovery-r15-integration.cjs（PASS）、r15-s61-s63-persistence-fence.cjs（PASS） | PASS | 原生全局队列、接管和状态一致性 |
| 007 | 旋转 | v4-feedback-r14-dom.py（PASS）、legacy.cjs（5/5 原始输入已恢复；完整脚本待复跑） | PARTIAL | 旋转和 Enter 实机交互 |
| 008 | 搜索引擎 | r15-s61-upload-replay.cjs（PASS）、r15-s61-dynamic-replay.cjs（PASS）、r15-s62-specialized-handoff.py（PASS）、r15-s62-drag-handoff.py（PASS） | PASS | 真实逐站适配、失败日志实测；不确定会话保留暂停 |
| 009 | 查看已选 | v4-feedback-r14-dom.py（PASS） | PASS | 跨页选择、定位及恢复实机 |
| 010 | 学习器 | r15-s57-s63-learned-upload-dom.py（PASS）、r15-s62-rule-feedback-gate.cjs（PASS） | PASS | 真实网页学习、双文档和规则部署 |
| 011 | 资源工作台 | r15-s62-hub-bound.cjs（PASS）、resource-pagination-dom.py（PASS）、resource-alpha7-dual-dom.py（PASS） | PASS | 真实站点采集、滚动及证据闭环 |
| 012 | 搜索实验室 | r15-s62-lab-formal-bridge.cjs（PASS）、r15-s62-lab-formal-dom.py（PASS）、v4-p-live.cjs（PASS） | PASS | 103个网页入口已接入（含16个本地图片入口），链图云客户端专用；授权API及实验结果真实测试 |
| 013 | 统一引擎管理 | v4-builtin-management.cjs（PASS）、v4-feedback-r15-s43-engine-seeds.cjs（PASS）、r15-s62-lab-formal-bridge.cjs（PASS） | PASS | 104引擎逐站适配；研究候选不自动入库 |
| 014 | F4 默认开启 | v4-r13-extraction-dom.py（PASS）、legacy.cjs（PARTIAL_MISSING_5_HISTORY_FILES） | PARTIAL | F4 原生快捷键授权及默认首次安装 |
| 015 | 遗留采集入口 | r15-s62-legacy-page-unification.cjs（PASS）、r15-s62-hub-bound.cjs（PASS）、r15-s62-lab-formal-bridge.cjs（PASS） | PASS | 专用上传共用正式执行器；授权API保持权限边界且证据只读；原生运行验证 |
| 016 | 关于与帮助 | v4-version-identity.py（PASS）、host-scope-icon-dom.py（PASS）、host-bug-round2-dom.py（PASS） | PASS | 帮助说明与实际功能一致、最终视觉 |
| 017 | 无效选项 | r15-gather-settings.cjs（PASS）、v4-feedback-r14-dom.py（PASS） | PASS | 全部设置效果穷举及原生验证 |
| 018 | 命名 | v4-feedback-r14.cjs（PASS）、r15-s62-lab-formal-dom.py（PASS） | PASS | 实验室两处导出统一命名；真实下载器、全入口回读 |
| 019 | 导入备份 | v4-feedback-r14-dom.py（PASS）、resource-archive-dom.py（PASS）、v4-r12-bookmark-dom.py（PASS） | PASS | 原生导入/恢复和回退 |
| 020 | 默认分组 | v4-feedback-r14.cjs（PASS）、v4-builtin-management-dom.py（PASS） | PASS | 首次安装及升级不覆盖用户配置 |


## 2026-11-30 证据冲突复核

- 11 月 28 日的 `docs/BML-BUG22-LOCAL-REPLAY-20261128.md` 记录的是当时完整素材存在时的历史回归快照：1539/1539；该历史结果保留，不覆盖。
- 历史状态：缺失 5 项历史 JSON（2026-12-02 已恢复）。后续复核曾发现当前工作目录缺少 5 项历史 JSON，嵌套历史回放最新口径为 1534/1539。2026-12-02 已从个人 Library 恢复全部 5 项原始 JSON 至本地 /mnt/data/legacy-recovery/，逐项校验 JSON 结构和 SHA-256；当前缺失输入问题已解除，但完整 legacy.cjs 1539 项套件尚未重跑。`tests/legacy-alpha3/legacy.cjs` 原先会捕获每个用例异常、记录 FAIL，却仍以进程退出码 0 结束，造成“命令成功”与“内部证据不全”混淆。
- 本次修复脚本：缺少文件标记 `BLOCKED`，普通断言错误标记 `FAIL`；只要存在 FAIL 返回退出码 1，只要没有 FAIL 但存在 BLOCKED 返回退出码 2；全部 PASS 才返回 0。
- 因此 BUG-007（旋转）和 BUG-014（F4）仍按 PARTIAL 处理：原始输入已恢复，历史回放子集 5/5 文件通过当前诊断链重建，但完整 legacy.cjs 1539 项套件及真实宿主门禁仍未关闭；不能把 22/22 一律表述为当前完整通过。
- 最新分层状态：20 项本地证据 PASS，007/014 PARTIAL；22 项真实宿主门禁仍全部 OPEN。


## 2026-12-02 历史输入恢复补充

五份历史 JSON 已从个人 Library 恢复到当前临时工作目录。文件名、大小、SHA-256、链数量及本轮诊断链回放结果见 docs/BUG22-HISTORICAL-REPLAY-RECOVERY-2026-12-02.md。原始 JSON 不提交到公开 Git 仓库，避免暴露用户历史任务数据。当前只验证 5/5 文件可解析、可由当前 diagnostic-bugchain.js 重建相同链数量；完整 1539 项 legacy.cjs 套件仍标记 NOT_RUN，BUG-007/014 维持 PARTIAL，22 项真实宿主门禁全部 OPEN。


## 2026-12-02 CI 证据更新

GitHub Actions Run 46820511119 的 BUG-22 evidence ledger integrity 步骤 29 PASS，说明台账字段、历史输入恢复记录和宿主门禁 OPEN 状态一致。此项仅为台账完整性合同通过，不关闭 22 项真实宿主验收；BUG-007/014 仍 PARTIAL，完整 1539 项 legacy.cjs 套件仍 NOT_RUN。
