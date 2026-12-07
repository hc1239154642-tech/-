# JingSou 当前唯一基线｜V4.0.0.28 TEST

- [活动 PR #102](https://github.com/hc1239154642-tech/-/pull/102) · 开发分支 `fix/v4-host-feedback-20261207` · Draft，未合并；每次启动必须实时回读 PR HEAD、Tree、main、Actions、Manifest，不将此文件视为实时状态缓存。
- 当前开发依据：[AGENTS.md](AGENTS.md) · [动态整改台账（唯一活动任务表）](docs/ACTIVE-ACCEPTANCE-001-012-2026-12-06.md#0-唯一动态-bug--开发任务状态表新会话先读) · [I01–I12 准入账本](docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json)。旧22项仅作历史，七界面及实机门禁独立保留。
- 最近完整开发回归通过的检查点 `0a77dd0d726a14094a286581a3fdf64678d5c9f6`：[Run47825334137](https://github.com/hc1239154642-tech/-/actions/runs/47825334137) Steps4–25 PASS，最终准入 FAIL。随后清理提交 `fbc965ad19035f0da3fbe9c0285ec309e5fbde54` 的 [Run47826757531](https://github.com/hc1239154642-tech/-/actions/runs/47826757531) 在 CJS 阶段仅有 wf-learned-upload-gallery.cjs 旧截取锚点失败，构建跳过；本次集中修改修复该锚点，最新 CI 以 PR HEAD 实时查询，不提前宣称通过。
- 已有实机反馈来源包 JingSou-V4.0.0.28-HOST-TEST-5949affc.zip，源码 `5949affcb91c4cb60da2be03b8a6c197cd7c7c39`，实际构建 `464108fbb9ace845f9a10aba8cdfa94de8961cbd`，Tree `92276aeacfab7b2f903ec592198bb01306d3a335`，SHA256 `e4ce9fcd130462a49ec4def82e548793c5224c88c0541322588cb61c0fb01aec`，原工件 [Run47775573267](https://github.com/hc1239154642-tech/-/actions/runs/47775573267/artifacts/16040436459)。不是当前整改候选包。
- Windows Chrome、实际站点、最终视觉、独立审查、公开发行许可与正式准入仍未通过；不提前发布，不另打中间安装包。

## 历史资料

[历史过程资料索引](docs/legacy/README.md)；[旧基线完整过程记录（原始字节）](https://github.com/hc1239154642-tech/-/blob/fbc965ad19035f0da3fbe9c0285ec309e5fbde54/CURRENT-BASELINE.md)。历史过程不作为现行执行队列。

- 清理检查点 `fb5dd9cfeac0a1c1b1d983c0c32f0d3643aa7cdd`：[Run47828391535](https://github.com/hc1239154642-tech/-/actions/runs/47828391535) CJS 323/324，无缺失；旧权限断言及共享回执 pin 已在后续提交修正。新 CI 必须实时读取，不能继承旧结果。

- 清理后完整开发回归通过：`b6fc7fb0ddb4a3087e2eb9a77a53f4cad2a208ef`，[Run47829597201](https://github.com/hc1239154642-tech/-/actions/runs/47829597201)，合并检查树 `f620ade911a049052022efa04b6b82c5c7e95a1e`，324/324 CJS，Steps4–25 PASS、Step26正式准入失败；临时TEST构建206文件，SHA256 `ecc4e1bcc36f3d387ca295d3dfd294da860a6382cdf9bc1dfe5f28ac8e6b6d65`，未发布。后续仅历史资料归档与对应测试/保护更新，以实时CI确认当前提交。

- `26d617c48259d4020496318cfb6c3e10960552e1` [Run47834346197](https://github.com/hc1239154642-tech/-/actions/runs/47834346197)：CJS324/324，Steps4–25 PASS，Step26正式准入FAIL，精确merge checkout daac3bf10c3ac54788c0f99316887d83810ff64d，TEST构建206文件 SHA256 5370578a6754b8e8693b4a3128ed1b079d74037f968da25590144e0d635a6562。后续新增早期资料和旧上传入口归档，新CI以PR实时HEAD为准。
