# A4 插件弹窗两分类与候选隔离动态报告

- report_id: A4-POPUP-TWO-DOMAINS-2026-12-31
- workstream: A4
- status: PATCH_READY / INTEGRATION_BLOCKED
- source_branch: `fix/popup-two-groups-a4-20261231-r4`
- integration_base: `fix/resource-catalog-two-groups-20261231-clean`
- integration_base_head_at_branch_creation: `0319c63a91b15dfe364bdec57c9e02cb894029f6`
- latest_source_commit: `bdf66240f5f8c84417f1cd10a9fedb0b4a21542d`
- Software Development Audit Skill: V1.13.2, main commit `3fabb95023430edaa2803cde402f1ed9df1ea0b3`
- ownership: `popup.html`, `popup.js`, `popup.css` only

## 1. 本轮源代码

本轮基于最新 clean 集成分支新建 A4 r4 支线，未 reset、force push 或覆盖其他工作。相对分支基线只修改三个 A4 所有权文件：

| 文件 | Blob |
|---|---|
| `popup.html` | `e65151d97ce92129f2cfb5e89f6b464e4f634acc` |
| `popup.js` | `6b65a48679220159bd74fa9ba8952dbdad0f42a1` |
| `popup.css` | `e042e77ef4246044229eaa6fb473bab2f3e62cb9` |

## 2. 已实现

1. **两类正式资源**：弹窗正式目录按 canonical category 过滤为 `reverse` / `keyword`；不再读取 `state.enabled.design`，也不再把 design 当作正式资源筛选条件。
2. **旧配置迁移**：初始化 hydrate、Storage `enabled` / `customEngines` 变更、勾选保存路径统一调用 `JingSouResourceCategoryMigration.normalizeSettings`；按规范化后的自定义引擎身份拆分旧 `enabled.design`，把 assist 搜图正确放回 reverse、关键词模板归 keyword，并把迁移差异持久化。迁移异常 fail closed，不静默猜测或覆盖。
3. **唯一分组/排序读取**：弹窗只读 `JingSouKeywordGroupOrder.normalize/categoryOf` 与现有品牌/引擎排序状态；不创建独立排序写入源，不写回 `keywordGroups`。
4. **40 个候选独立展示**：从 registry 的 `pendingCandidates` 实际读取，按当前 reverse/keyword 类别和设置中的分组归属展示；以“｜待审核候选”分隔正式资源。候选行必须满足 `pending-review`、`enabled=false`、`executable=false`，不会生成正式勾选框、不会进入全选/本组搜索/批量派发或成功统计。
5. **人工核验入口**：按钮只打开经 HTTPS 校验的候选官网；不会自动上传、提交、采集、加入 `customEngines` 或更改 enabled 状态。页面状态明确提示候选仍未启用、仍待审核。
6. **兼容与旧功能保留**：旧 `?tab=design` 深链映射到 keyword；设计资源关键词快捷词和关键词策略保留，未误删 `designSurface()` 等非业务分类语义。

## 3. 动态验证证据

以下验证在本轮 V8 工具运行环境中执行；合成 DOM 不等于真实浏览器：

| 检查 | 结果 |
|---|---|
| `popup.js` V8 语法编译 | PASS |
| CSS 花括号平衡 | PASS |
| HTML 脚本顺序（engines → registry → popup） | PASS |
| 无 `state.enabled.design` UI 读取 / 无第三业务分类筛选 | PASS |
| 旧 design 深链与设计关键词快捷词保留 | PASS |
| 初始化与 Storage change 两条迁移调用链存在 | PASS |
| A2/A3 实际源码 V8 装载：管理目录 145、正式 105、候选 40 | PASS |
| 候选分类：28 reverse / 12 keyword；全部 pending、disabled、non-executable | PASS |
| 旧 assist / 关键词自定义项迁移、启用状态分桶、幂等、输入不变 | PASS |
| 弹窗分类 helper 与 A2 canonical migration helper 结果一致 | PASS |
| 合成 DOM：reverse 28 行 / keyword 12 行，均只有官网核验按钮、0 个候选 checkbox | PASS |
| 候选按钮正向动作：打开 HTTPS 官网并显示待审核提示 | PASS |
| Storage 删除 `enabled` / `customEngines` 后回退默认值/空目录，再执行分类迁移 | PASS |
| 勾选保存正反例：正式 keyword 可启用/禁用，伪造 scope 中的 pending candidate ID 不会写入 enabled | PASS |
| GitHub Actions / 完整仓库 CJS / Chromium | NOT_RUN |
| Windows Chrome / 真实站点 / 真实旧配置升级 | NOT_RUN |

A2/A3 动态依赖测试使用分支 `work/a3-settings-groups-20261231-v3` 的以下实际源码 Blob：
- `engines.js`: `9e28602b2084dc538666b816b8623f3aa87cce71`
- `engine-registry.js`: `7c82c144f767d6b9af2a91816a83400178f67176`
- `keyword-group-order.js`: `e12a6768304bd13c8e7519c7f347ec7d00a92df2`

## 4. 集成阻断与交接

当前 clean 集成基线 `0319c63a91b15dfe364bdec57c9e02cb894029f6` 尚未包含 A2 的 `JingSouResourceCategoryMigration.normalizeSettings` 和 A3 的 `JingSouKeywordGroupOrder.categoryOf` 最新实现。A4 已按 A2/A3 已提交的契约接入，但在 A2/A3 对应源码进入 clean 集成分支前，不得把本支线标为 INTEGRATED，也不能宣称完整弹窗运行时验收通过。

A2/A3 合入后需在同一集成 HEAD 重跑：
- popup 首次启动旧 `enabled.design` + 自定义 assist / keyword 的迁移和 Storage 回读；
- 设置页外部更改 enabled/customEngines/group assignment 后弹窗即时同步；
- reverse 品牌/地域引擎顺序、keyword 分组顺序与设置页一致；
- 候选按 28/12 分类及设置分组显示，候选不进入全选、本组搜索、批量任务和成功计数；
- 正式引擎勾选、反向/关键词搜索、历史深链、设计关键词快捷词正反向回归。

本报告是 A4 支线证据，不替代 A6 唯一活动验收台账。未制作安装包、未合并、未发布。
