# JingSou 当前唯一基线｜V4.0.0.28 TEST

- [活动 PR #102](https://github.com/hc1239154642-tech/-/pull/102) · 开发分支 `fix/v4-host-feedback-20261207` · Draft，未合并；每次启动必须实时回读 PR HEAD、Tree、main、Actions、Manifest，不将此文件视为实时状态缓存。
- 当前开发依据：[AGENTS.md](AGENTS.md) · [动态整改台账（唯一活动任务表）](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md#0-唯一动态-bug--开发任务状态表新会话先读) · [I01–I12 准入账本](docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json)。旧22项仅作历史，七界面及实机门禁独立保留。
- 最新源码修复：`94c0648f73331d1fe8b8e9fb815fd2397506d66f`（书签同一引擎重试安全追加；原有结果身份、顺序与高清证据保持，替换/删除仍拒绝）；配套长期测试 `582def63bba96c3bd9d7c2283b16b99dbca08949`。M144 workflow 单触发契约恢复，提交 `1680cccf4a194ba3ab40b806283d18aeb0ea7982`，新测试接入当前准入流程。最新证据账本提交 `62f38f1ead973a578f7f904d3c88e9361566a2b7`。书签相关定向本地Node测试通过；[Run48079753931](https://github.com/hc1239154642-tech/-/actions/runs/48079753931)仍待CI执行，不能记为远端通过。
- 最近完整源码CI仍对应 `8d555b1252ece696476fd188c33b46b912e64b5b` · [Run48033508525](https://github.com/hc1239154642-tech/-/actions/runs/48033508525)：CJS360/360、Python/DOM20/20；历史回放Job27/27 RAW_NONZERO，准入Step27 FAIL。原始27项在各自精确历史源码快照的Node 22.16.0基线复跑27/27 PASS，仅证明历史测试自身可运行，不代表当前源码等价或准入关闭。I01–I12仍7 PARTIAL、5 OPEN、0 CLOSED。详见准入账本 `historical_test_replay_workset.current_27_historical_baseline_replay` 与活动验收台账。
- 最近完成开发回归：`7f92c3840a1cd1c9d06f0e953f5f8112641b4f38` · [Run48025125886](https://github.com/hc1239154642-tech/-/actions/runs/48025125886) · Step10旧VM夹具失败，Step24跳过、Step27准入FAIL；收束检查点修复夹具和批量恢复时间戳，21临时版本转长期、6新增回放（150/177，27仍缺，优先16）；本地332/360，28环境阻断；新CI及语义、宿主验收未关闭。
- 已有实机反馈来源包 JingSou-V4.0.0.28-HOST-TEST-5949affc.zip，源码 `5949affcb91c4cb60da2be03b8a6c197cd7c7c39`，实际构建 `464108fbb9ace845f9a10aba8cdfa94de8961cbd`，Tree `92276aeacfab7b2f903ec592198bb01306d3a335`，SHA256 `e4ce9fcd130462a49ec4def82e548793c5224c88c0541322588cb61c0fb01aec`，原工件 [Run47775573267](https://github.com/hc1239154642-tech/-/actions/runs/47775573267/artifacts/16040436459)。不是当前整改候选包。
- Windows Chrome、实际站点、最终视觉、独立审查、公开发行许可与正式准入仍未通过；不提前发布，不另打中间安装包。

## 历史资料

[统一历史归档索引](docs/legacy/README.md) · [此前基线全过程（原文）](https://github.com/hc1239154642-tech/-/blob/ef8ec2fe2087c9e050036ecf1212a24dea19475a/CURRENT-BASELINE.md)。不复制历史状态、不得继承旧CI结论。
