# JingSou V4.0.0.24 — BM-L B/D 联合增量

- 集成基线：`06e98f1`，Tree `e4c60d4a58ba6aeac5af08592f1a28634b11430c`
- 范围：B｜多页面学习证据导出；D｜旧版历史候选来源域隔离
- 版本：保持 `4.0.0.24`；本次仅源码阶段提交，不生成安装包。
- 执行：单一工作树；B、D 独立模块交替修改；共享 UI 串行修改；测试最多 5 路 Node、2 路离线 Chromium。

## B｜多页面行为链证据导出

新增 `ResourceCollector.pageChainEvidence()` 和学习器「导出行为链证据（非可执行规则）」入口。

导出包为 `jingsou-page-chain-evidence` v1，仅包含：
- 网站 Origin；
- 页面节点 UUID、前序节点 UUID、时间；
- 页面角色、人工功能标签；
- DOM 结构修订摘要、节点计数、截断标记；
- 关系类型、是否为同 URL SPA 结构变化、节点证据版本。

明确不导出原始 URL、URL 哈希、tabId、documentId、DOM 文本、选择器、表单值、HTML、上传凭证或执行权限。导出结果只供人工审查，不是可执行规则，不自动部署、不自动点击、不自动导航。

## D｜历史资源来源对齐

此前无来源身份的旧历史批次仅按位置 `siteId` 计为候选；即使其结果 URL 明显来自其他域，也可能被展示在当前书签下。

现在对旧批次逐条检查结果 URL：
- 所有结果均为有效 HTTP(S)，且只有一个 Origin：按 `siteId + Origin` 分类；
- 同 `siteId`、同 Origin：仍只显示「旧编号同源候选（未确认身份）」，不升级为已确认身份；
- 同 `siteId`、不同 Origin：显示为「同编号异源历史（不关联）」；
- 缺少 URL、非法 URL 或多个 Origin：显示为「来源缺失/混杂历史（不关联）」；
- 带新 `sourceIdentity` 的历史仍走原有 profile namespace + native bookmark ID + Origin 严格校验。

本次不写入、不迁移、不覆盖历史数据库；不改变原有历史快照和校验格式。

## 回归证据

- `bm-l-browser-namespace.cjs`：22/22
- `bm-l-page-chain.cjs`：18/18
- `bm-l-page-chain-evidence.cjs`：7/7
- `bm-l-cross-branch-integration.cjs`：6/6
- `bm-l-session-dom.py`：22/22（mock Chrome API）
- `bookmark-browser-hub-dom.py`：18/18（mock Chrome bookmarks/permissions/storage）
- `bm-l-page-chain-dom.py`：6/6（离线 Chromium）
- 全部 Node CJS：122/122
- 非 vendor JS 语法：105/105
- 额外 B/D 交叉 Python/Chromium：13/14；`bm-l-source-history-idb.py` 因托管策略禁止访问 127.0.0.1（`ERR_BLOCKED_BY_ADMINISTRATOR`）未能执行断言，记为环境阻断，不计通过。

## 边界与未关闭项

- 浏览器管理策略仍阻断真实 IndexedDB 域名回读测试；未调整安全策略。
- 多页面链仍存于 `chrome.storage.session`，浏览器重启后不保证自动恢复；本次只增加主动导出证据。
- 证据导出不等于自动学习或正式规则认证。
- 旧历史同源候选仍无 profile/native bookmark ID，必须人工核验；没有自动绑定。
- 104 引擎真实网站、22 项真实宿主 BUG、独立审查、原生 Windows Chrome 验收仍未关闭。
- 未调用独立 Agent；实际为单 Agent 多支线交替推进。
