# JingSou 当前基线｜V4.0.0.28 TEST

## 2026-12-10 最新动态基线

- PR [#102](https://github.com/hc1239154642-tech/-/pull/102) 仍为 Draft / OPEN / 未合并；分支 `fix/v4-host-feedback-20261207` → `main`。当前 PR HEAD：`fc3e4322391a3a324f45f10961ef22d3ab521929`。
- 最新完整 CI：Run [48478710799](https://github.com/hc1239154642-tech/-/actions/runs/48478710799)；PR HEAD `fc3e4322391a3a324f45f10961ef22d3ab521929`；测试 merge commit `7cb15147530b4bfd5b1eff39893f2128713bf666`；测试 tree `b8f4771a0e0e22dbf353ea67fc9635ecfe0cec83`。
- 运行时代码身份仍为提交 `33e3a47262cbae318804dcea2095cc1853cb0fea`；`background.js` Blob `a2cee120d8cb3772c10f97a594e90b572101f227`；`tests/page-image-extraction.cjs` Blob `d2c216ae652e690eab0bd238a1209dd37e696f60`；准入证据测试 Blob `396d0b9a3bd3eaf8eb505e6f2e6c56afe024996c`。
- R2-16 网页提取事务：沿用原网页采集器，在图库共享存储锁内执行快照→写入→完整规范化读回→必要回滚及二次读回；新图库 tab 必须核对 tabId 与精确扩展 URL；诊断不记录网页/图片内容或认证信息。专项13场景测试在 Run 484787 中 13/13 PASS，测试文件 SHA256 `a71356de18e034b802a4fc221ed15cce64c0c43fec039e096a1f5cfcfb76ef1e`。
- CI 回归：CJS **372/372**，失败0/缺失0，报告 SHA256 `0ebf88f04d348db71ffaca1d79b948159468acf7b77d2225afca0051f00d5a2e`；Python DOM **20/20**，报告 SHA256 `a4d2432e8cc26d13650bd3ab951cdd3ed08cf5d5a7427b2d8e8dbde48250be25`；分支审计报告 SHA256 `9bd99be60c813273d9aeee2b75bcd7b8c7105b58a37eed7be6d05624cb4c4d89`。Step 5、10–28 通过，包括Chromium/原生持久化检查和精确 merge checkout TEST 构建。
- 历史27项：RAW回放仍1 `RAW_PASS` / 26 `RAW_NONZERO`；report SHA256 `b58cb21f02af80be77981fcb432e3b463aa95cf9fbfda8bb10fc4daf84d4f519`；ledger SHA256 `f00534be0266a6dc87e2f79d65bcc965a57542c53a0639d51222a110b48b4b7f`；raw archive SHA256 `43ee0dea4d57c1d5f11fc19697b37eefeaf0a013c2e21d3dfbfd7fbe2c917be6`。27/27已逐Blob裁决：18 `SEMANTIC_VERIFIED_OFFLINE`、9 `PARTIAL_EQUIVALENCE`、0未裁决。语义等价不改写原始退出状态。
- 正式准入仍 BLOCKED：Step 29 中 I01–I12 全部 `STATUS_NOT_PASS`；台账仍7 PARTIAL / 5 OPEN / 0 PASS。R2-15/R2-16均OPEN。Windows Chrome/真实Pinterest/Yandex宿主验收NOT_RUN；最终视觉接受NOT_RUN；独立审查NOT_RUN；公开分发许可BLOCKED。
- 精确 merge checkout 内部 TEST archive：`JingSou-consolidated-local-test.zip`，201 runtime files，8,943,391 bytes，SHA256 `77af355856bdfba59d66dd285646713f5c2441856194d05e38b433294011eaa4`，来源 commit/tree如上，`NOT_PUBLISHED`。它不是用户安装包，不发布/交付。包含报告与截图的 evidence artifact ID `16370210503`，SHA256 `52e894caa0f4e4e5f8a005edb1dd31de0ff526218e6f0606ab412316ebaaa525`。
- 原始历史回放 Job/artifact、CJS报告artifact、Python DOM报告、branch-audit和native history log SHA均已由下载 artifact 实际计算/检查；本轮仍不合并PR、不删除历史 refs。按 Software Development Audit Skill V1.11.8。

## 验收口径与权威文件

- 27项历史 RAW replay、逐条旧 Blob 到当前行为语义映射、离线回归及真实宿主验收分开记录。
- I01–I12 只根据各项原定关闭条件与对应证据更新；离线 CJS/DOM/Chromium 和历史回放均不能自动推断宿主通过。
- 唯一动态缺陷与验收台账：[docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)
- 功能继承及历史语义门禁：[docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json](docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json)
- 执行规则：[AGENTS.md](AGENTS.md)
