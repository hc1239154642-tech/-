# JingSou 当前唯一基线｜V4.0.0.28 TEST

- [活动 PR #102](https://github.com/hc1239154642-tech/-/pull/102) · 开发分支 `fix/v4-host-feedback-20261207` · Draft / OPEN / 未合并；本次启动已实时回读 PR HEAD、Tree、main、Actions、Manifest。上一完整CI验证源 HEAD `7612c0d4dc1827f411e68b85e94d141d0e6d87be` / Tree `80c5c04806c8911e4df7f5eb9f53347116c20353`，main `c96974d8703c285e40ed97ff960b95d31dddfc03`。
- 当前最新完整CI：[Run48098415583](https://github.com/hc1239154642-tech/-/actions/runs/48098415583)，精确 merge `f7746e99e255156468cdcdf5a77cfe0c02ffcdee` / Tree `80c5c04806c8911e4df7f5eb9f53347116c20353`。历史回放 Job success；CJS 365/366，唯一失败为图库关键词二搜会话测试4个子测试；Python DOM20/20，Steps12–24 success，Step25 TEST构建 SKIPPED，Step28正式准入 FAIL。新修正候选在本次提交中同步更新测试夹具、source guard、准入账本和活动台账，需以新HEAD CI重新验证。
- 原始27项：匹配历史源码快照的原测试基线27/27 PASS（Run48085138937）；当前候选树精确原样回放1/27 RAW_PASS、26/27 RAW_NONZERO（Run48098415583）。两者是不同验证口径，均不能推断历史语义核销。当前I01–I12为7 PARTIAL、5 OPEN、0 CLOSED。
- 历史177版本：102具当前适配回放证据，75仍缺（优先I09 11/I05 9/I06 11）；适配回放不等于语义核销。七界面截图采集不等于视觉验收；Windows Chrome、真实站点、独立审查、升级/回退和正式准入均未通过。
- D1 清理状态 BLOCKED：154记录分支、157当前分支、148唯一HEAD、11个同SHA重复引用候选全部被清理门禁文档跟踪，11/11未获删除授权；142/142历史唯一HEAD保留归档引用，但本轮没有独立恢复验证。不删除历史refs、唯一源码、测试或资料。
- 当前权威 Software Development Audit Skill V1.11.5，main commit `7b43d2c4be654f98cd5bdb55141a941803bb5a08`。

## 历史资料

[统一历史归档索引](docs/legacy/README.md) · [此前基线全过程（原文）](https://github.com/hc1239154642-tech/-/blob/ef8ec2fe2087c9e050036ecf1212a24dea19475a/CURRENT-BASELINE.md)。不复制历史状态、不得继承旧CI结论。
