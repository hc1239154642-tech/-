# BM09—BM16 × L01—L11 联合集中开发（DEV，未关闭）

冻结基线 e07511a55d7e9cf1417813ea0f8d8cb21972aaf0 / tree 2010421963b72250b47a3fe4cc902316a75b4606。原 Bundle/ZIP SHA256 验证，470 个文件逐字节一致；未退回 914209c。原引用已恢复/另存至 refs/archive/input-e07511a/*。无新宿主权限，不生成中间安装版本。

| 节点 | 真实变更 | 证据 / 尚未关闭 |
|---|---|---|
| BM09 / L01 | background.js 右键学习入口，绑定指定 tab；拒绝 pending/loading 标签候选 | 源码、语法；右键真实宿主未验证 |
| BM10 | bookmark-import.js OpenSearch 1.1 本地 XML，UTF-8 HTML GET、明确参数；未知扩展、DTD、POST 拒绝自动执行 | bm-l-discovery-dom.py 真实离线 DOM 27项（亦涵盖 L04）；完整规范及真实站点未验 |
| BM11 / L04 / L06 | collector.js 同源只读 GET 表单发现；不读值、不提交、拒绝复杂表单；复用 executeBound | bm-l-discovery-dom.py，128/129 实际二分；页面 URL 模拟 |
| BM12 | ContextSearch GET 参数数组；合法 POST 仅显示参数名的禁止保存候选 | bm-l-contracts.cjs；POST 执行尚未接入 |
| BM13 / L09 | group-settings-transfer.js 保留 guard 来源和范围；同 ID 禁止降级；学习器一次性交接设置页，人工勾选、共享注册表，不自动启用 | bm-l-contracts.cjs、bm-l-handoff-dom.py；正式规则独立认证未关闭 |
| BM14 | browserId 来源标记；手动增量导入中 ID 变化冲突提示，不覆盖既有树/规则 | 旧库兼容、重复、冲突测试；不同浏览器配置的 ID 可能冲突，保守拒绝；事件订阅/冲突处置 UI 未完成 |
| BM15 | PSE 只读原始注释、固定 scope、禁止直接编辑及绕过排除规则；备份保留标签、分数 | 仅保护和元数据，不等价于 PSE 排名/索引/排除执行；授权 API 未验 |
| L02/L03/L05/L07/L08/L10 | 复用原标签选择和 documentId、原经验库；搜索候选在 session 内 5 分钟一次性交接 | 新增文档刷新/拒权测试；多样本、完整三层标记、SPA、MV3 休眠持久任务仍未完成 |
| BM16/L11 | Node 全量、离线专项及恢复演练 | 三轮按本地架构、边界、集成自审分类记录；独立 Agent、真实宿主、104实站、22 BUG 最终核销、许可均 NOT_RUN/未关闭 |

六项清单：旧功能保护（旧书签、导入、上传学习、内置管理、R15 正式桥接、历史回放；见原始日志）；新增（OpenSearch、只读表单、交接、参数化 GET、POST 预览、来源 ID）；优化（稳定标签、PSE 固定范围、备份契约）；缺陷（旧备份丢 discovery、未知标签仍可用于候选、书签改名移动无法识别来源）；风险（真实站点和 POST 行为、PSE 真实语义、跨配置 ID、原有授权边界）；验收（全量 Node、语法、离线 DOM，宿主未通过）。没有替换用户数据，没有复制第三方运行代码。

下一实际开发入口：在本提交上补 L03 持久化学习任务/休眠恢复、L05 三层标记和 L07 SPA 修订，随后实现 BM12 正式 POST 专用契约（需明确安全交接及真实验证），BM14 变更事件和冲突预览，BM15 授权接口/实际结果域核验，再 BM16/L11 总收束。继续同一批次，不发布小补丁。
