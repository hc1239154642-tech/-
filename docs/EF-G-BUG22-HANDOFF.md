# 原始22项 BUG 最终本地证据复核与 G 支线交接

以原始《整改台账.md》及《验收核销台账-R15.md》为唯一编号依据；所有真实宿主门禁均 OPEN。历史回放脚本退出码为0但内部5项缺素材，故不计通过。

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
| 007 | 旋转 | v4-feedback-r14-dom.py（PASS）、legacy.cjs（PARTIAL_MISSING_5_HISTORY_FILES） | PARTIAL | 旋转和 Enter 实机交互 |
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
