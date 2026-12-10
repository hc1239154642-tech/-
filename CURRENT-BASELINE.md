# JingSou 当前基线｜V4.0.0.28 TEST

## 2026-12-10 最新动态基线

- PR [#102](https://github.com/hc1239154642-tech/-/pull/102) 仍为 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207` → `main`。
- 最新完整 CI：Run [48476191254](https://github.com/hc1239154642-tech/-/actions/runs/48476191254)，PR HEAD `ea6d42cae813e38fbb86cfe7da03821d29c5f505`，测试 merge SHA `33893857d93144769ebbccca30a1e85406547df5`，测试 tree `4120156c456f599e16bd1bbbf969e7210245d2c3`。
- 运行时代码提交 `33e3a47262cbae318804dcea2095cc1853cb0fea`；`background.js` Blob `a2cee120d8cb3772c10f97a594e90b572101f227`；新增 `tests/page-image-extraction.cjs` Blob `d2c216ae652e690eab0bd238a1209dd37e696f60`；准入证据测试 `tests/main-v4-admission-evidence.cjs` Blob `396d0b9a3bd3eaf8eb505e6f2e6c56afe024996c`。
- R2-16-B 网页提取：保留原网页采集器；复用图库共享存储锁；快照→写入→完整规范化读回→必要时回滚并再次读回；图库 tab 创建后核对 tabId 与精确扩展 URL。阶段诊断最多20条，且不记录页面URL/标题、图片URL/字节或认证信息。专项13场景测试输出 SHA256 `a71356de18e034b802a4fc221ed15cce64c0c43fec039e096a1f5cfcfb76ef1e`。
- CI：source/archive pin、CJS差异回归及无缺失/失败门禁通过；CJS 372/372，报告 SHA256 `5f95c5a029673c409a8187721ef28f18e1ce2cbe6d4bf7e430c60351a38ac9a8`；Python DOM 20/20，报告 SHA256 `bd5a1875f6db237b6481a7e51c6aa5c27ecb38cdcd776c651f05d6c420c2fd8d`；Step14–27 的 DOM/Chromium/持久化/TEST构建检查通过。
- 历史27项原始回放：1 `RAW_PASS` / 26 `RAW_NONZERO`。raw report SHA256 `9c6adf6418ecaf01ecfbf45493036276ba39094bbd6592310dba2bbfe0d6da98`；ledger SHA256 `fef441ccd9f9a08d0e30971059c25f04b22b6f866591dc9b2ee9589b147607e6`；archive SHA256 `7feedb57393bb9c62dff22e523399ec14ca501c1c64abaa272541244b210061d`。历史测试未改写为 PASS。
- 逐 Blob 历史语义复核：27/27 有独立裁决；18 `SEMANTIC_VERIFIED_OFFLINE`、9 `PARTIAL_EQUIVALENCE`、0 未裁决。9条部分等价保留契约收紧、旧 fixture 非支持 host、未覆盖旧等待分支、旧 Chrome 配置迁移或锁竞态等证据差异。该分类与原始 RAW 回放和真实宿主验收分离。
- 正式准入仍 BLOCKED：Step29 列出 I01–I12 全部 `STATUS_NOT_PASS`；台账仍7 PARTIAL / 5 OPEN / 0 PASS。R2-15 和 R2-16 均 OPEN。Windows Chrome/真实 Pinterest/Yandex 站点验收 NOT_RUN；最终视觉接受 NOT_RUN；独立审查 NOT_RUN；公开分发许可 BLOCKED。
- 精确 merge checkout 构建的内部 TEST archive：`JingSou-consolidated-local-test.zip`，201 runtime files，8,943,388 bytes，SHA256 `4272849485dd99da3c42ce29345dd70c52e87310c7e24945b7c39c220203e6a9`，source merge SHA/tree 如上，状态 `NOT_PUBLISHED`。这不是面向用户的安装包，不发布、不交付安装包、不合并 PR。
- 本轮依据 Software Development Audit Skill V1.11.8；不删除历史 refs。

## 验收口径与权威文件

- 27项历史 RAW replay、逐条旧 Blob 到当前行为语义映射、离线回归及真实宿主验收分开记录。
- I01–I12 只根据各项原定关闭条件与对应证据更新；离线 CJS/DOM/Chromium 和历史回放均不能自动推断宿主通过。
- 唯一动态缺陷与验收台账：[docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)
- 功能继承及历史语义门禁：[docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json](docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json)
- 执行规则：[AGENTS.md](AGENTS.md)
