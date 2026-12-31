# A3 设置页面与分组管理动态整改报告

- report_id: A3-SETTINGS-GROUPS-2026-12-31
- updated_at: 2026-12-31
- workstream: A3
- status: PATCH_READY
- source_branch: `work/a3-settings-groups-20261231-v3`
- source_parent_before_patch: `6c4877d5712e2423dd3e59bfe03261b06a673c87`
- latest_verified_source_head_before_report_identity_refresh: `29d22d11001bc61f527d182e82b32059d525caf7`
- A3 original implementation head: `7169a726cf23813052beae9b4417f4f0bb687383`
- A2 integrated head: `87b883cbb56b971bcc1a2c94e9d7ac03980fe97d`
- A2 source merge commit retained in A3 history: `6c4877d5712e2423dd3e59bfe03261b06a673c87`
- latest patched source blob (`engines.js`): `9e28602b2084dc538666b816b8623f3aa87cce71`
- latest settings page blob (`options.js`): `b45da22625c23dad74d7c1e2b4d688cbcc6a281c`
- latest regression test blob (`tests/a3-settings-group-migration.cjs`): `c70b6390ed9c249f9891f494aacf4baf4f2ebfaa`
- Software Development Audit Skill: V1.13.2, main commit `3fabb95023430edaa2803cde402f1ed9df1ea0b3`
- NEW_ANTI_PATTERN: NONE

## 1. 本批收口范围

A3 设置页面与分组管理源码在原有 7 个 A3 提交基础上，保留提交历史并合并 A2 最新分支。合并基线后补齐一个由上游 helper 版本差异暴露的配置迁移问题。没有 reset、force push、重建分支或覆盖其他支线。

A3 已实现的界面与数据约束继续保留：
- 业务类别仅 `reverse` / `keyword`；`design` 仅作历史兼容值，不再作为当前可见/可写业务类别。
- 自定义关键词网站、书签导入归入 `keyword`。
- 历史自定义 `design + mode=assist + HTTPS home` 归入 `reverse`；历史关键词模板归入 `keyword`。
- 旧设置导入/导出、合并、替换、恢复保留反向搜图品牌/引擎顺序。
- 正式资源与待测试候选在分组管理中分隔；候选仍是 review-only，不因分组移动而启用或执行。

## 2. 新发现并已修复的迁移缺陷

A2 最新 helper 已能把旧的纯人工 assist 自定义网站从 `design` 归类为 `reverse`，但旧 `enabled.design` 的 ID 列表原先被整体合并进 `enabled.keyword`。这造成“资源记录类别正确、勾选启用类别错误”的状态分裂：旧 assist 网站会在反向搜图页中丢失启用状态。

修复位于 `engines.js` 的统一迁移 helper：
- 先按已规范化的自定义网站 ID 建立 canonical 类别映射。
- 再用正式目录/注册表的 ID 与类别补齐内置引擎映射。
- 旧 `enabled.design` 按实际 ID 身份分流：assist reverse → `enabled.reverse`；关键词模板/未知旧设计项 → `enabled.keyword`。
- 修正此前部分迁移导致的 assist ID 已落入 `enabled.keyword` 的情况。
- 反向搜图品牌/引擎排序保存路径同时归一化 `customEngines` 与 `enabled`，并按 canonical reverse 类别构建 live 列表，避免旧 assist 入口在保存排序时被漏掉或写回错误类别。
- 原始存储快照导入也经同一 canonical normalizer；已验证纯人工 assist 在 raw snapshot 中保留 reverse 类别与 reverse enabled 状态。
- 去重并剔除 pending candidate ID；保留原有 reverse 顺序；删除旧 `enabled.design` 键；不修改输入对象。
- 缺少身份信息时仅对旧 design 未知 ID 采用兼容 keyword 默认，不把候选注册表中的待审核项启用。

## 3. 自动化回归覆盖

新增 `tests/a3-settings-group-migration.cjs`，覆盖：
1. 纯人工 assist（无 uploadSelector/uploadFlow/uploadRule）与关键词模板的历史 design 迁移；并覆盖已落入错误 enabled 数组的 ID 重新分桶。
2. 旧 assist ID 已被错误写入 keyword 列表时，按 canonical identity 纠正到 reverse。
3. 内置 reverse ID 的类别恢复、重复 ID 去重、pending candidate 从 enabled 剔除。
4. 迁移幂等与输入数据不可变。
5. 配置 export → normalize/import → merge 后，assist 的 reverse 类别、reverse enabled 状态与品牌/引擎顺序保持。
6. 本地配置写入、读回、回滚快照；注入部分写入失败后回滚；外部写入冲突不覆盖第三方数据。
7. 反向排序保存路径的源码契约：必须把存储中的 customEngines 与 enabled 一起送入迁移 helper，排序列表使用 canonical reverse 类别。
8. 原始存储快照导入将旧 assist + enabled.design 迁移到 reverse，并保留反向品牌/引擎顺序。
7. 非 HTTPS assist 入口 fail closed。

## 4. 本轮验证证据与边界

- A2/A3 关键脚本语法编译：`engines.js`、目录源文件、`engine-registry.js`、`group-settings-transfer.js`、`keyword-group-order.js` 通过。
- 实际加载 A2 最新目录/注册表 + A3 当前配置迁移模块的 V8 runtime harness：纯 assist / keyword 双类型分流、导出导入、merge、storage readback、partial-write rollback、external-writer conflict、幂等、输入不可变、非法 URL fail-closed 全部通过。
- 注册表实际管理目录 145 条，其中 40 条 pending 候选保持 `enabled=false`、`executable=false`、`verificationState=NOT_VERIFIED`。
- 该 harness 是 V8 运行时探针，非完整 Node 仓库测试、非 Chromium 浏览器、非 Windows Chrome 实机。
- 新增 CJS 回归文件已提交；需要总集成/A6 将其加入统一 Main V4 测试入口并更新精确 Guard pin 后，才能计入正式 CI 证据。

## 5. 未完成的总集成门禁

- A4 当前 HEAD `eabdccce4bf598480966ef243bb732ca7862a636`、A5 当前 HEAD `6b19d5ec125b1f844c449928dd49055ff758fa0b` 的 `keyword-group-order.js` 仍为旧 Blob `a76dd6a4d5d8018d433b6ed6304b7e381e0cdb93`，无 `categoryOf`、无 A2 migration API；总集成须统一替换为 A3 两分类 helper Blob `e12a6768304bd13c8e7519c7f347ec7d00a92df2`。
- 设置修改后弹窗/图库的实时排序同步仍需在总集成分支执行 storage-change 与 Chromium DOM 联测。
- GitHub Actions / 完整仓库 CJS / Chromium：本轮未运行。
- Windows Chrome / 真实站点 / 真实用户旧配置升级：本轮未运行。
- 不打中间包、不发布、不合并到 main。

## 6. 交付判定

A3 设置/分组功能源码与历史配置迁移修复已提交，A3 子任务可标记 `PATCH_READY`；跨 A4/A5 公共 helper 收敛、A6 Guard/CI 和真实宿主验收仍由总集成批次完成后才能标记 `INTEGRATED` / `VERIFIED`。
