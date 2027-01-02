# A5 图库与搜索任务链路整改动态报告

- report_id: A5-GALLERY-TASK-CHAIN-2026-12-31
- integration_branch: `integrate/resource-catalog-two-groups-a1-a6-final-20270102`
- source_commit: `d8ad0873e006a49deddea7de3636f45494fec7eb`
- source_of_truth_base: `0319c63a91b15dfe364bdec57c9e02cb894029f6`
- status: INTEGRATED_SOURCE / AUTOMATED_VALIDATION_PENDING
- Skill: Software Development Audit Skill V1.13.2
- NEW_ANTI_PATTERN: NONE

## 1. 本轮纳入源码

| 文件 | Blob |
|---|---|
| background.js | `df584e0f5edf765a90c909695d1cc6890e153db9` |
| gallery.js | `28a4ef622cc4e728871aa510994457af729e5f5b` |
| gallery.html | `408a326d5728881b2dc1d6bfa6e771691ec7580c` |
| gallery.css | `1b5551e6204fb3998852b89e65f719aa380090ac` |
| keyword-result-route-guard.js | `eb526be4cac8ad484c8cae484da5d6abbe746b16` |
| search-continuation.js | `ecdf59f7f9b558f200471203daac8964282fa0dd` |
| tests/a5-two-domain-task-chain.cjs | `579cadde23680c67b5ace56ee01fa5909760116c` |

## 2. 行为约束与实现范围

1. 旧任务/结果中的 `category=design` 只作为历史兼容值读取，归一到 `keyword`；新分类不再产生第三个 design 业务域。
2. 关键词与反向搜图执行链路保持独立；`designSurface()` 等视觉适配器语义不属于业务分类，不删除。
3. 任务续采按每个 engine ID 单独核算 eligible/skipped；候选或未知引擎不能被宽泛的 some() 判定误纳入重试。
4. pending-review 候选保持 review-only：不进入正式目录、enabled、普通派发、批量派发、retry、continue、结果采集或成功统计。
5. 图库候选审核区按设置中已保存的分组归属展示，已删除候选排除；仅在人工明确点击并通过 HTTPS 首页校验后打开官网。
6. 图库仍保留左侧/左下方搜索网站分组、搜索模式和既有正式引擎入口；候选审核区与正式引擎条目分离。
7. 图库页面依赖顺序确保候选注册表、共享分组排序 helper 在 gallery.js 前加载；图库排序仍从设置的统一来源读取，不建立独立顺序副本。
8. 原任务身份、图片身份、group、历史记录与续采上下文不因类别兼容或候选展示而重建。

## 3. 已有静态/动态源码探针（非本轮完整测试）

此前对 A5 源码执行过 JS 语法检查及定向 V8 行为探针，覆盖历史类别归一、续采 eligible/skipped、候选 retry/collection 拒绝、候选审核 UI 分组/删除过滤/HTTPS 约束、正式目录隔离及左侧入口存在。这些属于 focused source probes，不等于完整仓库 CJS、Chromium 或 Windows Chrome 实机通过。

## 4. 本轮自动化测试与验收边界

- `tests/a5-two-domain-task-chain.cjs` 已纳入最终集成分支，并加入 admission workflow；**须在该精确 HEAD 的 Actions 中实际运行后才可标记 PASS**。
- A3 迁移回归 `tests/a3-settings-group-migration.cjs` 同步纳入 admission workflow。
- 完整 CJS 差分、Chromium/DOM、Guard self-test、workflow syntax、故障注入与分页/恢复交叉回归：PENDING CI。
- Windows Chrome、真实外部站点上传/搜索、真实配置升级/重启、人工候选网站逐项测试：NOT_RUN。
- TEST-ONLY 安装包：NOT_BUILT。
- 合并 main、稳定发布：NOT_AUTHORIZED / NOT_DONE。

## 5. 后续关闭条件

必须在相同 Git commit 上完成 A1 审计矩阵、A2/A3 迁移、A4 弹窗、A5 图库任务链路、A6 Guard/台账/工作流的完整回归；保留所有首次失败与修复后复测结果。自动化 PASS 不能替代 Windows Chrome 和真实站点证据.