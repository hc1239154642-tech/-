# M159｜人工结果页授权接入学习器图片候选交接（2026-12-03）

## 目标

把 M154 的人工结果页确认与 M155 已有的学习器点选图片、关联详情链接、一次性候选账本接成一条可追溯的人工辅助链路；不新建第二套采集器或图库。

## 已修改源码

1. Research Lab 在结果页确认成功后，增加“打开学习器点选结果图片”入口，将已确认的 engineId、tabId、grantToken 交给扩展内的网页学习台。
2. 新增 `visual-v4/manual-result-learner-bridge.js`，统一解析学习器启动参数，并在绑定和交接前核验 grant、人工确认历史、HTTPS origin/path、tabId、documentId、有效期和单站 host permission。
3. Resource Learner 必须绑定 Research Lab 原先打开的同一标签页；网页导航、文档变化、凭证过期、权限撤销或历史记录变化时，阻止候选交接。
4. 图片仍由既有人工点选器选定；继续执行同一文档双次读取，比较图片 URL、自然尺寸和详情链接。
5. 候选账本新增可选 `manualContext`，只保存 engineId、handoffId 和 grantExpiresAt，不保存 grantToken；接受后仍为 UNVERIFIED / UNKNOWN，不写入正式 Gallery、ResourceCatalog 或执行器。
6. 视觉证据工作台显示人工交接来源，旧版无该字段的候选保持兼容。

## 回归

- 扩展 `tests/image-candidate-handoff.cjs`，核验人工来源上下文的严格字段、有效期、归档保留和导出。
- 新增 `tests/m159-manual-grant-learner-bridge.cjs`，覆盖启动参数、内部 URL、合法/已采集结构 grant、过期、伪造 engineId、documentId、tabId、path、凭证权限、历史和 UI 接线。
- 已接入 M153 Focused 与 M144 主集成 workflow，并将新模块加入语法门禁。

## 当前验收状态

- 源码变更提交到 PR #94 分支 `fix/m153-integration-dedup-audit`。
- 这次代码修改不代表 GitHub Actions 已执行；若 Runner 仍未启动，测试必须记为 NOT RUN / RUNNER STARTUP BLOCKED。
- 未完成 Windows Chrome 实机验收；未完成 Stocksy/Pond5/Alibaba 等真实站点逐站 parser、原图字节与版权核验。
- 本批仍不合并、不发布、不生成正式安装包。
