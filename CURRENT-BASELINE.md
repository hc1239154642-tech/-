# JingSou 当前基线｜V4.0.0.28 TEST

## 2026-12-10 最新动态基线

- PR [#102](https://github.com/hc1239154642-tech/-/pull/102) 仍为 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207` → `main`。
- 本轮运行时代码最终提交：`33e3a47262cbae318804dcea2095cc1853cb0fea`，Tree：`603489bf084cc5d9c7ac94a6834368329c7ed59e`，父提交：`bed6407ef9feaeea7d9f824cb11737434983e59c`。文档更新为该源码提交的后继提交，不再改变运行时代码。
- 本轮文件身份：`background.js` Blob `a2cee120d8cb3772c10f97a594e90b572101f227`；新增 `tests/page-image-extraction.cjs` Blob `d2c216ae652e690eab0bd238a1209dd37e696f60`；`tools/main_integration_guard.py` Blob `bcdbb7ec7c833a161f00dc76d4cfea22d4664e26`。guard 已把生产源 Blob 和专项测试 Blob 精确登记。
- R2-16 网页提取新实现：复用原网页图片采集器；使用图库现有共享存储锁；写入前快照，写入后完整规范化读回；写入/读回异常尝试恢复原值并再次确认；图库 tab 创建后核对 tabId 与扩展 URL。阶段诊断最多20条，不写页面URL、标题、图片URL/内容或认证信息。专项 CJS 设计13个成功/失败/边界场景，但本轮新代码尚未由 CI 执行，状态 CI_PENDING。
- 最新的上一份完整 CI 是父提交 `39f738d0` 对应 Run [48465216682](https://github.com/hc1239154642-tech/-/actions/runs/48465216682)：source pin Step 5 PASS，CJS 371/371，Python DOM 20/20，历史回放 Job 成功；原始回放仍1 RAW_PASS / 26 RAW_NONZERO；最终 I01–I12 准入 BLOCKED。它不是本轮 `33e3a472` 的 CI 结果。
- 历史27项口径：原始当前树回放1 RAW_PASS / 26 RAW_NONZERO；语义核销13 SEMANTIC_VERIFIED_OFFLINE、4 PARTIAL_EQUIVALENCE、10未裁决。原始回放退出状态不推断语义等价。
- 正式准入：I01–I12 为7 PARTIAL / 5 OPEN / 0 PASS。R2-15、R2-16 均 OPEN。没有因为离线回归或新代码修改而更改任一I状态或历史原始记录。
- 其他门禁：Windows Chrome/真实站点宿主验收 NOT_RUN；七界面最终视觉验收 NOT_RUN；独立审查 NOT_RUN；公开分发许可审查 BLOCKED。不得把 GitHub TEST archive 作为正式安装包。
- 不打包、不发布、不合并PR、不删除历史 refs。按 Software Development Audit Skill V1.11.8。

## 验收口径与权威文件

- 27项历史 RAW replay、逐条旧 Blob 到当前行为语义映射、离线功能继承及真实宿主验收分开记录。
- I01–I12 状态只能根据各行真实关闭条件和证据更新；不得从CJS、DOM、离线 Chromium 或历史快照回放自动推断。
- 唯一动态缺陷与验收台账：[docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)
- 功能继承及历史语义门禁：[docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json](docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json)
- 执行规则：[AGENTS.md](AGENTS.md)

