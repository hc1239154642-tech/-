# JingSou 当前唯一基线｜V4.0.0.28 TEST

**核验日期：** 2026-12-06  
**用途：** 新会话启动入口。每次对话必须先读取本文件、开发规则和本 HEAD 对应的收口报告，并执行本次相关的未完成事项；不是只读不做。

## 1. 当前 Git 身份

- 仓库：`hc1239154642-tech/-`
- 当前 PR：[#100](https://github.com/hc1239154642-tech/-/pull/100)，标题为 V4.0.0.28 TEST-ONLY 主分支集成。
- 状态：Open / Draft，未合并。
- 开发分支：`integration/v4-convergence`
- 本次代码/测试证据快照 HEAD：`c8fff22a687699f0360ae1540d641f6366b7afa2`（Run 47533739022 的测试对象）。随后报告文档提交：`3fe4081ead5e0aac7e111281840389eb57c38167`，只改文档、不改运行时代码。**当前 PR HEAD 不静态写死；每次对话必须实时查询。**
- main：`225398c7beb6cdc11db7d733ac74ed1204566f1d`
- PR base：`main`，base SHA 与 main 当前 HEAD 一致。
- 代码/测试快照 c8fff 时 PR 比 main ahead 1,280 / behind 0；1,097 个变更文件（894 added、159 removed、40 modified、4 renamed）。后续文档提交会改变 ahead/commit 数，当前值每次实时查询。
- 代码/测试快照 Tree：`fbcafac85e09b508e24ee65fa31c831a12e7aa2a`
- Manifest：MV3，版本 `4.0.0.28`；204 个运行文件。
- PR 描述记录：原 V4 源码 756/756 个原始 blob 与 mode 已保全；旧 main-only CI/dist 历史通过归档引用保留，未获准清理。语义继承、宿主、许可门禁仍未关闭。

## 2. 最新精确 Actions 证据

- Workflow：Main V4 initial integration admission
- Run：[#47533739022](https://github.com/hc1239154642-tech/-/actions/runs/47533739022)
- 测试 HEAD：`c8fff22a687699f0360ae1540d641f6366b7afa2`
- 实际 PR merge checkout：`049100d3eda8eea8bbbc4b7dd0b53225bf815068`
- Merge checkout Tree：`fbcafac85e09b508e24ee65fa31c831a12e7aa2a`
- 工作流结论：**FAILURE**。前置源码/历史保护、分支审计、CJS、DOM、离线 Chromium 和 TEST 构建步骤成功；最终 I01–I12 准入步骤失败。

### 已从原始 Actions artifact 下载并核对

- CJS：316/316 PASS；缺失测试 0；新失败 0。
- Python DOM：17/17 PASS。
- 分支审计：154 个记录 refs、156 个当前 refs、146 个唯一 head；62 ancestor、82 diverged、1 unrelated、1 archive-retention-only。
- 记录的历史 head 保留：142/142；清理状态仍为 BLOCKED。
- 分支审计发现 4 个 moved/new/missing refs；不得据此删除或清理分支。
- TEST ZIP：204 个运行文件，8,847,958 bytes；CRC 与精确回读 PASS。
- TEST ZIP SHA-256：`fa2531c8d71ddd57590736873bb87411d06d74159ec42f5f16ebb5039473d8fd`。
- 构建来源：`049100d3eda8eea8bbbc4b7dd0b53225bf815068`；`publish=NOT_PUBLISHED`。
- 合并证据 artifact：ID `15938970493`，9,434,734 bytes，SHA-256 `fcb1f8616495696ed7844d482ae904db1df4a59c629e1944e5fd2ddd9447eb81`。
- TEST ZIP 在 Actions 证据 artifact 内，不是公开 Release，也没有 Windows Chrome 实机验收。

## 3. 当前最终准入阻断

`docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json` 有 12 个准入组：I01–I12 均为 PARTIAL 或 OPEN，review_evidence 均为 0。最终门禁要求真实证据文件及 SHA-256，并要求指定的 source/host/rollback/independent/license/archive review 类型。不能用合成文件、虚构人工审查或修改门禁来获得 PASS。

- I01–I12：没有任何一项达到 PASS。
- Windows Chrome 原生宿主验收：未完成。
- 真实网站上传、提交、结果采集、分页与恢复：未完成。
- 独立审查：未完成；PR #100 当前没有 Review 记录。
- 许可审查：公共发行仍 BLOCKED。
- Release：最新正式 Release 仍为 v1.19.31；没有 V4.0.0.28 正式 Release。
- 不合并、不发布、不清理历史 refs。

## 4. 当前工作范围

六项重点任务与逐项证据要求以 [V4.0.0.28 六项重点收口报告](docs/MAIN-V4-SIX-PRIORITIES-CLOSEOUT-2026-12-05.md) 为准：

1. 网页标记器与学习台分离、统一交互。
2. Bing / Google Lens 上下文恢复与结果收束。
3. Yandex TR 真实上传及结果采集。
4. Pinterest 多页采集耗时与续采。
5. 图片尺寸证据、高清下载与原始字节核验。
6. 40 个候选网站逐站能力、条款和桌面/移动边界审核。

104 个正式引擎的实站上传、结果、分页和宿主验收仍需真实证据；40 个候选继续保持 disabled / non-executable，不能只为数量达标而升级。

I10 是历史宿主准入分组，不等于恢复旧 22 项 BUG 为当前活动缺陷队列；不得重新登记已作废的 22 项清单。

## 5. 每次对话强制执行

1. 读取 `docs/DEVELOPMENT-WORKFLOW.md` 和本文件。
2. 实时核对 main、当前开发分支、PR、Release、Commit SHA、Manifest、Tree 和最新 Actions。
3. 读取与最新 HEAD 对应的六项收口报告、准入账本及最新失败日志/证据包。
4. 不是只总结：执行本次目标对应的未完成工作；环境阻断时继续其他可执行事项。
5. BUG 反馈未结束前不修改业务源码；收到集中整改指令后在同一大型批次内修复、补反例、回归。
6. 实际修改必须 Commit → Push → 更新 PR，并核对远端 HEAD；不提前合并、不发布半成品。
