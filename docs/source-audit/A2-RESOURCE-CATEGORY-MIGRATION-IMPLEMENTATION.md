# A2 统一资源目录与底层数据迁移实施报告

- 工作分支：`work/a2-resource-catalog-migration-20261231`
- 共同基线：`64997177b5685fe3af473f94c54eabbcea3ce8be`
- A1 输入矩阵：`docs/source-audit/A1-RESOURCE-CATALOG-MIGRATION-MATRIX.json`
- A1 审计：`docs/source-audit/A1-RESOURCE-CATALOG-MIGRATION-AUDIT.md`
- A2 当前源码 HEAD（本报告提交前）：`5ea7a44771ac9cc0881b9939fef758f3564ea704`
- A2 源码提交链：
  - `a9acc00e48958599a293f74a0d11b5c66cc2c08b` — 正式六个 design 资源归入 keyword，增加公共迁移 API
  - `853deaac30a0e0f2c42764d271f751c3bf08b40b` — 按 A1 的 40 个稳定 ID 映射候选两分类
  - `5ea7a44771ac9cc0881b9939fef758f3564ea704` — 兼容旧自定义 assist-mode 搜图入口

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
| 候选均 disabled=false、executable=false、pending-review | PASS |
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

## 6. 回退

本批仅新增/调整分类映射与迁移函数，没有删除候选源记录、研究证据、地区试验记录或正式执行适配器。回退可按提交顺序撤销本分支三个 A2 提交；不得重置共同基线或覆盖其他分支成果。
