# JingSou 当前唯一基线｜V4.0.0.28 TEST

## 2026-12-07｜HOST-TEST 实机反馈后集中整改

- main `c96974d8703c285e40ed97ff960b95d31dddfc03`，当前活动 [PR #102](https://github.com/hc1239154642-tech/-/pull/102)，开发分支 `fix/v4-host-feedback-20261207`，Draft。
- 上轮统一测试包：JingSou-V4.0.0.28-HOST-TEST-5949affc.zip；源码 `5949affcb91c4cb60da2be03b8a6c197cd7c7c39`，构建 `464108fbb9ace845f9a10aba8cdfa94de8961cbd`，Tree `92276aeacfab7b2f903ec592198bb01306d3a335`，SHA256 `e4ce9fcd130462a49ec4def82e548793c5224c88c0541322588cb61c0fb01aec`，[原CI产物](https://github.com/hc1239154642-tech/-/actions/runs/47775573267/artifacts/16040436459)。仅测试基线，不冒充新整改产物。
- 当前唯一开发清单：[活动验收台账第0节](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md#0-唯一动态-bug--开发任务状态表新会话先读)，HOST-R2-01–14（9 P0、5 P1）；旧22项清单已按用户要求退出活动执行队列，[历史冻结记录](https://github.com/hc1239154642-tech/-/blob/0fbb4d28aba1e85bcffaac97a0c3e1e31b1ef8ba/docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md)，不继承旧完成率。七UI/正式准入独立保留。
- 读取前文档HEAD `0fbb4d28aba1e85bcffaac97a0c3e1e31b1ef8ba` / Tree `6e939982a695388be71506d067e12c3066b38b55`，[Run47776461575](https://github.com/hc1239154642-tech/-/actions/runs/47776461575) Steps4–24 success、Step25 failure；R2首轮已局部修改聚合终态、明确无结果识别、书签及规则表布局/分页；并新增TR结果路由阶段自适应等待；新完整CI与实机尚未验收，未构建新包。每次继续先实时回读Git/CI，按当前14项原行更新；上一文档HEAD 7da730fe Run47781877108 Steps4–24 success、Step25 failure，不继承至新源码。
- Windows实机已收到失败反馈，最终视觉、独立审查及正式发布仍未通过。


- R2 内部源码检查点：`cfec24612a5cd577e14e8f346d0b49c4c2c74fac` 已修 TR 空采集文档锁与 Pinterest 无进展等待；本次进一步接通 TR 正式 live/retry 自适应等待。完整 CI、宿主与独立验收尚未核销，精确 HEAD 以 PR #102 实时回读为准。

- R2 当前批次继续：`e26d2b0aebaa3b8eb7e4384ec3b707ae9a4ac9dd` [Run47790269779](https://github.com/hc1239154642-tech/-/actions/runs/47790269779) CJS323/323、开发步骤通过，最终准入失败；后续 `2b71d2bae8fc46eb589922a805ea4f82c2994d54` [Run47791033133](https://github.com/hc1239154642-tech/-/actions/runs/47791033133) CJS322/323，唯一失败 ad-original-collector-runtime.cjs，明确新增诊断块被旧逐字比较拒绝；已限定新增授权块及保留全部旧运行断言，最新CI待复验。以实时PR HEAD为唯一源码身份，不发布中间包。

- R2 继续集中整改：`2b42763ae68e39ee66d488437ea8bbc1eb5143b7` [Run47795594055](https://github.com/hc1239154642-tech/-/actions/runs/47795594055) CJS323/323、开发步骤通过、最终准入失败；`0d85732d53c02d94a1fb8f40866f0ae36efcdd1d` [Run47796426793](https://github.com/hc1239154642-tech/-/actions/runs/47796426793) CJS322/323，唯一m148调用参数旧断言，其他开发步骤通过，最终准入失败。本次补精确回调断言、书签历史故障代码、规则多选与定向详情来源图二次核验，最新回归未完成；不打中间包、不核销实机。

- `c120a9c52f29b876f48318acad7172d67bd5db28` [Run47797544009](https://github.com/hc1239154642-tech/-/actions/runs/47797544009) CJS323/323，B06实际离线DOM82/82，开发步骤通过，最终准入未通过；本次进一步接通原任务只读回读及13896规模实际DOM回归，最新HEAD以PR为准。无新包。

- `718299dd3866565c9ff25f577a4a807fb486c5c6` [Run47799353085](https://github.com/hc1239154642-tech/-/actions/runs/47799353085) CJS323/323、B06 89/89，13896规模实际离线DOM单次初始render 55.9ms，最终实机/语义门禁失败；`e33117685593d4f046a4ce2bcb9fcafa34abcde2` [Run47800022550](https://github.com/hc1239154642-tech/-/actions/runs/47800022550) 新诊断CI待核；本次普通历史选择共用图库选择逻辑，最新HEAD以PR实时为准。

- `e33117685593d4f046a4ce2bcb9fcafa34abcde2` CI47800022550 CJS322/323，唯一失败 gallery-patch6-behavior.cjs 精确提取锚点失效；修正提取测试且保留原断言，实际关闭块两组V8通过。最新完整CI待核，不打中间包。
