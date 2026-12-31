# A2 统一资源目录与底层数据迁移实施报告

- 工作分支：`work/a2-resource-catalog-migration-20261231`
- 共同基线：`64997177b5685fe3af473f94c54eabbcea3ce8be`
- A1 输入矩阵：`docs/source-audit/A1-RESOURCE-CATALOG-MIGRATION-MATRIX.json`
- A1 审计：`docs/source-audit/A1-RESOURCE-CATALOG-MIGRATION-AUDIT.md`
- A2 本轮第二轮审计起点 HEAD：`86502ab10d32094509d56360ffb3455df0b916fe`
- A2 源码提交链：
  - `a9acc00e48958599a293f74a0d11b5c66cc2c08b` — 正式六个 design 资源归入 keyword，增加公共迁移 API
  - `853deaac30a0e0f2c42764d271f751c3bf08b40b` — 按 A1 的 40 个稳定 ID 映射候选两分类
  - `5ea7a44771ac9cc0881b9939fef758f3564ea704` — 兼容旧自定义 assist-mode 搜图入口（含无上传规则的纯人工 HTTPS 入口）
  - `d867485540e8c65a9f82c682e3056715a8327c5a` — 添加 A2 动态实施报告
  - `86502ab10d32094509d56360ffb3455df0b916fe` — 修正报告中 enabled 状态字段口径

## 1. 修改文件

- `engines.js`
- `engine-registry.js`
- `initial-site-config.js`

未修改 `visual-v4/candidates.js`：其中 `kind=stock/product/reverse` 保留为来源/证据类型，不再被直接当作业务分类。最终业务分类由 registry 按 A1 稳定 ID 映射确定。

## 2. 实施内容

1. 六个正式设计类资源（`3d66`、`jjkjnet`、`znzmo-3d`、`znzmo-su`、`znzmo-cad`、`znzmo-picture`）统一为 `keyword`；保留原 ID、名称、URL、mode、查询模板。
2. `DEFAULT_ENABLED.keyword` 和初始配置中的关键词启用列表包含上述六项；不再生成 `enabled.design`。
3. registry 内新增完整的 40 项 `PENDING_CATEGORY_BY_ID`，以 A1 的稳定 ID 映射为唯一依据，不再使用 `stock -> design` 这种来源类型推导业务分类。
4. 候选映射严格为 28 reverse / 12 keyword。Dreamstime（`v4-dreamstime`）为 keyword，保留 `mode=research`，仍不可执行。
5. registry 对候选继续强制 `pending-review`、`enabled=false`、`executable=false`；对未知候选 ID 失败关闭。
6. registry 只输出 reverse / keyword 两类；管理目录分类数量固定核验为 reverse 73 / keyword 72（含 105 正式 + 40 候选）。
7. 公共迁移接口：
   - `JingSouResourceCategoryMigration.canonicalCategory(category)`
   - `JingSouResourceCategoryMigration.normalizeSettings(settings, options)`
   - `JingSouInitialSites.migrateResourceCategories(current)`
8. 旧 `enabled.design` 与已有 `enabled.keyword` 合并、去重；从正式启用列表中剔除候选 ID；保留其他配置字段。迁移不修改输入对象，重复执行幂等。
9. 自定义旧 design 网站按真实执行协议迁移：keyword 模板归 keyword；URL 模板归 reverse；assist + HTTPS home 归 reverse（包括纯人工入口和带上传规则的入口）。无法判断的旧自定义类型拒绝静默猜测。
10. 历史任务分类兼容：`design` 可通过 canonicalCategory 读取为 keyword。适配器内部 `designSurface()` 等视觉入口语义不属于业务分类，不应删除。

## 3. 动态验证

在本轮 V8 执行环境中，直接加载并执行分支上的实际源码：

- `research/v4-visual-lab/catalog.js`
- `research/v4-visual-lab/expansion.js`
- `visual-v4/candidates.js`
- `engines.js`
- `engine-registry.js`

结果：

| 检查 | 结果 |
|---|---|
| 正式资源 105 | PASS |
| 待审核候选 40 | PASS |
| 研究排除项 10 | PASS |
| 管理目录 145 | PASS |
| reverse 73 / keyword 72 | PASS |
| 正式/候选均无 design 业务分类 | PASS |
| 40 个候选 ID 与 A1 矩阵完全匹配 | PASS |
| 40 个候选 mode/home/source/note 与 A1 记录一致 | PASS |
| 候选均 enabled=false、executable=false、pending-review | PASS |
| Dreamstime 为 keyword 且仍为 research | PASS |
| 六个正式设计资源 ID 与查询模板保留 | PASS |
| enabled.keyword + enabled.design 合并去重 | PASS |
| 候选 ID 不会被迁移为正式启用项 | PASS |
| 自定义 keyword/url/assist 入口分类迁移 | PASS |
| 自定义网站 URL、模板、其他设置字段保留 | PASS |
| 输入对象不变、重复迁移幂等 | PASS |
| 初始配置迁移函数返回正确差异补丁 | PASS |
| 未知/模糊自定义旧分类失败关闭 | PASS |

以上是动态源码执行与数据契约验证，不代表完整 CJS、CI、Chromium 或真实网站测试。

## 4. 交接契约

A3/A4/A5 在读取或持久化旧设置前，应调用 `JingSouResourceCategoryMigration.normalizeSettings` 或 `JingSouInitialSites.migrateResourceCategories`，并持久化返回的差异补丁。

- `engine-registry.js` 必须先完成初始化，保证候选 ID 集合可用；若旧设置存在 `enabled.design` 而候选注册表缺失，迁移会失败关闭。
- 历史任务 `engineCategory=design` 通过 `canonicalCategory` 迁移为 keyword。
- 自定义网站必须用 `normalizeSettings`，不可只对 category 字段机械执行 design -> keyword；旧 assist 搜图需要按 reverse 保留。
- 候选只能进入各自待测试分组与独立人工交接入口，不能进入正式 dispatcher。
- 不得删除适配器的视觉入口/设计表面语义。

## 5. 尚未执行 / 阻断项

- 当前 `tests/engine-registry.cjs` 仍含旧分类断言（旧 summary 54/65/26、候选 9/20/11）；需要 A6 更新为 73/72 与 28/12，并将“未知 kind 失败”测试改为“未知候选 ID 失败”。
- 完整 CJS 测试：NOT_RUN（等待 A6 更新测试断言并统一执行）。
- CI / main integration guard / 动态验收台账准入：NOT_RUN（A6 所有）。
- Chromium 离线集成回归：NOT_RUN。
- 真实 Windows Chrome 与外部站点人工测试：NOT_RUN。
- TEST-ONLY 安装包：未制作。

## 6. 第二轮：跨支线调用链与升级迁移审计（2026-12-31）

### 6.1 A2 最新源码动态反例

以 A2 审计起点 HEAD `86502ab10d32094509d56360ffb3455df0b916fe` 的实际 `engines.js`、`engine-registry.js`、`initial-site-config.js` 执行 V8 定向运行：

| 反例 / 不变量 | 结果 |
|---|---|
| 40 个候选 ID 从当前 registry 映射提取 | PASS（40） |
| 旧 design + HTTPS home + 无 uploadSelector/uploadFlow/uploadRule 的纯人工 assist | PASS → reverse |
| assist + 文件控件 selector | PASS → reverse |
| 旧 design keyword {query} 模板 | PASS → keyword |
| 旧 design URL {imageUrl} 模板 | PASS → reverse |
| enabled.keyword/design 合并去重、候选 ID 剔除、design 键移除 | PASS |
| 输入对象不可变、重复迁移幂等 | PASS |
| 初始配置迁移返回差异 patch，而非直接写 Storage | PASS |
| 第二次初始配置迁移返回空 patch | PASS |
| reverseEngineOrder、keywordGroups 等无关字段保留 | PASS |

说明：本轮分类分支测试对 `customReverseDefinition` 使用隔离 stub，仅验证分类分派与迁移不变量；实际 HTTPS/模板/上传规则校验仍由原有 `customReverseDefinition` 执行。本项不是完整 CJS 或宿主验收。

### 6.2 当前支线精确身份与交叉审计

| 支线 | PR / HEAD | 当前基线 | A2 交叉结论 |
|---|---|---|---|
| A3 | PR #122 / `7169a726cf23813052beae9b4417f4f0bb687383` | A2 旧 base `853deaac30a0e0f2c42764d271f751c3bf08b40b`；compare A2 最新分支 ahead 7 / behind 6，merge-base `a9acc00e48958599a293f74a0d11b5c66cc2c08b` | 已调用公共 helper，但基线早于 A2 的候选矩阵与纯人工 assist 修复；不得按当前最新契约准入。已在 PR 留评，要求保留 A3 提交并更新基线、补纯人工 assist 回归。 |
| A4 | PR #120 / `eabdccce4bf598480966ef243bb732ca7862a636` | clean 旧 base `385c9dc83ae57d6b19640ae90a898bd22295240d`；compare 当前 clean ahead 3 / behind 41，merge-base `3960055cfff99c86d7dd825a5129f1be39458a9f` | 弹窗仍直接读取 `enabled.design`，并保留旧 design 关键词判断；尚未消费 A2 helper。已在 PR 留评，要求规范化 Storage hydrate/change，并保留提交更新到最新 clean。 |
| A5 | PR #121 / `6b19d5ec125b1f844c449928dd49055ff758fa0b` | clean 旧 base `946faf669bde258ac792c4e39952ff95f33fc82e`；compare 当前 clean ahead 10 / behind 26，merge-base `adec89501a37eec511eb574fc7912561080c8988` | background importScripts 顺序已先加载初始配置、engines 与 registry，但 onInstalled install/update 未调用 `migrateResourceCategories`；升级迁移尚未闭环。已在 PR 留评，要求合并迁移 patch，并保留提交更新到最新 clean。 |

以上三个 PR 均为 OPEN/DRAFT；A2 未合并任何支线，也未修改 A3/A4/A5 所有权文件。PR 评论已提交：#122 comments `8250756614` / `8250827443`、#120 comments `8250755989` / `8250828104`、#121 comments `8250755329` / `8250828722`。

### 6.3 A2 交接契约的更新

1. `normalizeSettings` 是完整设置边界迁移入口；不能仅把 `enabled.design` 数组追加到 keyword，因为旧自定义 assist 搜图需归 reverse，且 40 个候选 ID 必须从正式 enabled 列表剔除。
2. `migrateResourceCategories` 只生成 patch，不自行写 Storage。安装/更新持久化由 A5 background 负责；设置页导入/导出由 A3 负责；弹窗 Storage hydrate/change 由 A4 负责。
3. 调用前必须加载 registry。registry 缺失且旧 enabled.design 非空时失败关闭，原始 Storage 备份不得被覆盖。
4. A3 应以保留提交的正常 rebase/merge 更新到 A2 最新 HEAD；禁止 reset、重建分支或丢弃既有提交。
5. 历史任务快照可保留 design → keyword 的只读兼容，但新设置、正式目录与新任务业务分类仅 reverse/keyword。

### 6.4 本轮状态与未执行项

- A2 独立草稿 PR：#123（`https://github.com/hc1239154642-tech/-/pull/123`），目标 `main`，base `64997177b5685fe3af473f94c54eabbcea3ce8be`；PR 保持 OPEN/DRAFT，不自动合并。
- A2 源码：`PATCH_READY`；本轮未发现需要在 A2 所有权文件内追加业务代码的缺陷，跨模块修复已按文件所有权交给 A3/A4/A5。
- A2 动态 helper / 初始配置 patch 反例：PASS（见 6.1）。
- A3/A4/A5 独立分支修复复核：等待各支线提交新 HEAD 后再做。
- 完整 CJS、CI、Guard、Chromium、Windows Chrome、真实站点、TEST-ONLY 包：NOT_RUN / 由 A6 与用户宿主验收负责。
- 本轮未合并 PR、未更改 main、未制作安装包。

### 6.5 分支差异与准入边界

- A2 相对 main：ahead 6 / behind 0；本轮新报告提交为独立文档提交。
- A2 相对总集成支线 `fix/resource-catalog-two-groups-20261231-clean`：ahead 6 / behind 52，merge-base 为共同基线 `64997177b5685fe3af473f94c54eabbcea3ce8be`。这是历史分叉，不可直接把 A2 分支当作 clean 的快进分支。
- clean 相对 main 修改 18 个文件；A2 相对 main 修改的 4 个文件与这 18 个文件路径无重叠。无路径重叠仅表示文件级冲突检查未发现同路径写集，不等于跨模块行为集成通过。
- A2 第二轮报告首个提交为 `7ab192ffc69e319a520d3d5129d77b8da2eb50fd`；随后分支准入边界补充提交并更新 PR #123，最终 HEAD 以实时 PR / Git ref 为准。
- 本轮 commit `7ab192ffc69e319a520d3d5129d77b8da2eb50fd` 未报告任何 GitHub Actions workflow run 或 combined status；CI 状态为 NOT_RUN，不可记作通过。

## 7. 回退

本批仅新增/调整分类映射与迁移函数，没有删除候选源记录、研究证据、地区试验记录或正式执行适配器。代码回退应按 A2 的三个业务源码提交逆序撤销；报告提交仅影响审计文档。不得重置共同基线或覆盖其他分支成果。
