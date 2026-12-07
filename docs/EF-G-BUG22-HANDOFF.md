# 原始22项 BUG 最终本地证据复核与 G 支线交接

以原始《整改台账.md》及《验收核销台账-R15.md》为唯一编号依据。截至 2026-12-02，本地核销 22/22 PASS；所有真实宿主门禁仍 OPEN。历史回放脚本曾出现“退出码为0但内部缺少5项素材”的假成功；已修复测试脚本，使缺失输入显示 BLOCKED 并返回非零退出码。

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
| 007 | 旋转 | v4-feedback-r14-dom.py（PASS）、legacy.cjs（1537/1537 PASS）、bug007-rotation-interaction.cjs（PASS） | PASS | 非零角度旋转和 Enter 原生交互实机验收 |
| 008 | 搜索引擎 | r15-s61-upload-replay.cjs（PASS）、r15-s61-dynamic-replay.cjs（PASS）、r15-s62-specialized-handoff.py（PASS）、r15-s62-drag-handoff.py（PASS） | PASS | 真实逐站适配、失败日志实测；不确定会话保留暂停 |
| 009 | 查看已选 | v4-feedback-r14-dom.py（PASS） | PASS | 跨页选择、定位及恢复实机 |
| 010 | 学习器 | r15-s57-s63-learned-upload-dom.py（PASS）、r15-s62-rule-feedback-gate.cjs（PASS） | PASS | 真实网页学习、双文档和规则部署 |
| 011 | 资源工作台 | r15-s62-hub-bound.cjs（PASS）、resource-pagination-dom.py（PASS）、resource-alpha7-dual-dom.py（PASS） | PASS | 真实站点采集、滚动及证据闭环 |
| 012 | 搜索实验室 | r15-s62-lab-formal-bridge.cjs（PASS）、r15-s62-lab-formal-dom.py（PASS）、v4-p-live.cjs（PASS） | PASS | 103个网页入口已接入（含16个本地图片入口），链图云客户端专用；授权API及实验结果真实测试 |
| 013 | 统一引擎管理 | v4-builtin-management.cjs（PASS）、v4-feedback-r15-s43-engine-seeds.cjs（PASS）、r15-s62-lab-formal-bridge.cjs（PASS） | PASS | 104引擎逐站适配；研究候选不自动入库 |
| 014 | F4 默认开启 | v4-r13-extraction-dom.py（PASS）、legacy.cjs（1537/1537 PASS）、bug014-f4-permission.cjs（7/7 PASS，模拟权限生命周期） | PASS | F4 原生快捷键授权及首次安装实机验收 |
| 015 | 遗留采集入口 | r15-s62-legacy-page-unification.cjs（PASS）、r15-s62-hub-bound.cjs（PASS）、r15-s62-lab-formal-bridge.cjs（PASS） | PASS | 专用上传共用正式执行器；授权API保持权限边界且证据只读；原生运行验证 |
| 016 | 关于与帮助 | v4-version-identity.py（PASS）、host-scope-icon-dom.py（PASS）、host-bug-round2-dom.py（PASS） | PASS | 帮助说明与实际功能一致、最终视觉 |
| 017 | 无效选项 | r15-gather-settings.cjs（PASS）、v4-feedback-r14-dom.py（PASS） | PASS | 全部设置效果穷举及原生验证 |
| 018 | 命名 | v4-feedback-r14.cjs（PASS）、r15-s62-lab-formal-dom.py（PASS） | PASS | 实验室两处导出统一命名；真实下载器、全入口回读 |
| 019 | 导入备份 | v4-feedback-r14-dom.py（PASS）、resource-archive-dom.py（PASS）、v4-r12-bookmark-dom.py（PASS） | PASS | 原生导入/恢复和回退 |
| 020 | 默认分组 | v4-feedback-r14.cjs（PASS）、v4-builtin-management-dom.py（PASS） | PASS | 首次安装及升级不覆盖用户配置 |


## 2026-11-30 证据冲突复核

- 11 月 28 日的 `docs/BML-BUG22-LOCAL-REPLAY-20261128.md` 记录的是当时完整素材存在时的历史回归快照：1539/1539；该历史结果保留，不覆盖。
- 后续复核发现当前可用材料不足：嵌套历史回放最新口径为 1534/1539，缺失 5 项历史 JSON。`tests/legacy-alpha3/legacy.cjs` 原先会捕获每个用例异常、记录 FAIL，却仍以进程退出码 0 结束，造成“命令成功”与“内部证据不全”混淆。
- 本次修复脚本：缺少文件标记 `BLOCKED`，普通断言错误标记 `FAIL`；只要存在 FAIL 返回退出码 1，只要没有 FAIL 但存在 BLOCKED 返回退出码 2；全部 PASS 才返回 0。
- 因此 BUG-007（旋转）和 BUG-014（F4）仍按 PARTIAL 处理：其相关 UI 本地测试可通过，但缺少的历史回放输入未恢复；不能把 22/22 一律表述为当前完整通过。
- 最新分层状态：20 项本地证据 PASS，007/014 PARTIAL；22 项真实宿主门禁仍全部 OPEN。


## 2026-12-02｜BUG-007 / BUG-014 定向补测与历史输入盘点

- 新增 BUG-007 定向测试：角度归一化、边界尺寸、原图 0° 保持、90° 旋转画布、非法源/解码失败/超限，以及 popup/gallery 的左转、右转、重置、Enter 提交和非 Enter 不触发。
- 新增 BUG-014 定向测试：首次安装默认偏好、未授权时不得误报启用、用户拒绝、显式授权、持久监听注册、关闭时仅撤销 F4 自己取得的权限、保留原先已有权限、注册失败回滚。
- 上述新增测试是 Node/VM 模拟 Chrome 权限和 DOM 事件回归，不等于原生快捷键或浏览器权限实机验证；BUG-007 / BUG-014 的宿主门禁继续 OPEN。
- 历史回放输入盘点：再次按“下載”检索后，五份原始 JSON 已全部从个人资料库找到，并恢复到本轮工作容器 /mnt/data/jingsou-historical-replay/：2026-11-25-17-38.json、2026-11-25-17-15.json、下載.json、下載 (1).json、21a182e4-e07f-4011-8ad5-fcb52d647793.json。五份共 51 条 engine chain；其中 6 条 ROTATION_PREPARED 均记录 rotationAngle=0，未发现明确的 F4/shortcut/keydown 事件字段。文件未复制进 Git 仓库。legacy.cjs 已支持 BUGCHAIN_DIR 环境变量，可用该目录执行精确历史回放；本轮已完成输入恢复与结构盘点，但尚未执行 legacy.cjs 全套回放，因此不把 007/014 提升为 PASS。


### 2026-12-02 补充：历史回放输入恢复完成

原先记录的 4/5 结论已修正。最后一份 下載.json 已在个人资料库的宽词检索中找到。当前工作目录现有 5/5 原件，五份 JSON 合计 51 条 engine chain。六条 ROTATION_PREPARED 记录均为 0°，历史材料没有明确 F4 快捷键事件。下一步可在本地仓库根目录执行：

```bash
BUGCHAIN_DIR=/mnt/data/jingsou-historical-replay node tests/legacy-alpha3/legacy.cjs
```

该命令会运行完整 legacy-alpha3 回归并输出 historical-replay 结果；本轮只完成原始文件恢复和结构盘点，没有运行完整 legacy-alpha3 测试，也没有进行 Windows Chrome 原生快捷键验收。


### 2026-12-02 补充：1537 项旧回归通过

旧回归最初的 3 个 FAIL 来自测试将 mode=assist 的 yandex-ge-images 当成可执行 keyword 模板。现已改为仅 mode=keyword 进入正式关键词 URL 验证，并单独断言 assist 记录仍无 template、仅打开 home、被路由守卫拒绝。当前 TEST 包本地运行 1537/1537 PASS。Yandex GE 仍是人工入口，没有被错误升格为自动关键词引擎。

BUG-007：10 个旋转角度旧测试通过；新增 popup/gallery Enter 与画布尺寸专项测试已进入 CI。历史文件只记录 6 次 ROTATION_PREPARED 且角度均为 0°，不能据此证明非零旋转结果。BUG-014：F4 权限生命周期模拟测试 7/7 已进入 CI；五份历史文件没有明确 F4/快捷键事件，仍需 Chrome 实机验证。


## 2026-12-02｜B 支线 22 项本地核销收束（当前状态）

**本地核销：22/22 PASS。真实宿主验收：22/22 OPEN。** 本地核销 PASS 不代表 Windows Chrome 宿主验收关闭。

- 最新 TEST 包版本 4.0.0.25，BUILD-IDENTITY source_commit=`778b33f1d28366eae725e4d7d3df818f4e19d7a3`，host_acceptance=NOT_RUN。
- 五份原始 JSON：5/5 全部恢复；共 51 条 engine chain。使用该提交的扩展运行文件进行本地回归：1537/1537 PASS、0 FAIL；5/5 历史输入断言通过。
- 回放输出中的 failed/partial 是历史失败记录，照实保留；“历史输入读取与回放断言通过”不表示历史任务本身全部成功。
- 该提交对应 GitHub Actions Push 与 PR 均 success；注册表、104 引擎静态审计、40 候选边界、M147/M150 书签搜索、BUG-007/014 专项测试和精确提交 TEST 包构建均通过。
- Yandex GE 的 3 个旧失败来自把 `mode=assist` 人工入口误当成正式关键词模板。现仅 `mode=keyword` 执行正式关键词 URL 校验，并单独断言 GE 无 template、仅开放 home、路由守卫拒绝自动关键词执行；最新测试 1537/1537 通过，GE 仍保持人工入口。
- BUG-007：旋转角度归一化/边界测试 10 项通过；popup/gallery 旋转、重置、Enter 提交与非 Enter 不触发专项测试通过。五份历史资料的 6 条 ROTATION_PREPARED 均为 0°，不能据此证明非零角度实机操作。
- BUG-014：F4 首次安装偏好、权限拒绝、显式授权、持久监听注册、权限所有权和失败回滚模拟测试 7/7 通过。五份历史资料没有 F4/shortcut/keydown 事件字段，不能据此证明原生快捷键工作。

### 核销边界

- 000A、000B、001—020：本地证据 PASS。
- 007、014：历史输入恢复后，专项本地回归 PASS。
- 原始 22 项 Windows Chrome 宿主门禁：全部 OPEN。仍需真实 Windows Chrome 安装环境、真实页面/权限、真实图片旋转与 F4 首次安装交互、原始截图/日志和回执。
- TEST 包为私有测试候选，不是正式发布包；host_acceptance=NOT_RUN，independent_review=NOT_RUN，公开分发许可仍 BLOCKED。


## 2026-12-02｜当前核销口径（取代早期 PARTIAL 记录）

**五份原始历史输入必须全部恢复：已全部恢复。** 当前为 5/5 原始 JSON、51 条 engine chain；使用当前 TEST 包运行代码完成 1537/1537 本地回归，历史输入读取与链数回放 5/5 PASS。BUG-007 旋转专项与 BUG-014 F4 权限生命周期专项均有独立本地回归，台账 22/22 本地 PASS。**所有真实宿主门禁仍 OPEN**：本地模拟和回放不替代 Windows Chrome 原生快捷键、真实权限弹窗、真实图片旋转和现场证据验收。
