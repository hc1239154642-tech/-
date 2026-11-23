# 镜搜 v1.19.28｜下载账本与质量报告（第三轮开发核查）

## 设计目标
将下载记录从 `chrome.storage.local.downloadAudit` 的短期快照迁移为 `IndexedDB(jingsou-download-ledger)` 的持久化账本，关联 taskId/resultId/downloadId/attemptId，以及搜索引擎、原图候选状态、浏览器下载终态、重试数和本地质量核验结果。

## 数据源权威顺序
1. `download-ledger.js` 中 IndexedDB `attempts` 是完整尝试历史的权威账本，`checks` 存储用户显式关联下载 ID 后的本地文件核验结果。
2. `chrome.storage.local.downloadAudit` 是兼容旧版图库的短期快照：最近 200 条终态记录，以及所有仍在排队/下载的记录。**不得根据此快照推断完整历史总量**。
3. 旧版快照迁移采用“不覆盖已有账本条目”的原则；新下载事件先写 IndexedDB，成功后再更新兼容快照。IndexedDB 持久化失败应报告失败，不可声称已记录。
4. 用户保存的本地文件不被上传；文件质量核验是明确选择文件、核对 downloadId 后产生的独立证据。像素阈值达标不证明其一定是源站最高质量原图。

## 报告
`quality-core.js` 依据完整账本生成脱敏 JSON/CSV，包含版本、导出时间、taskId、resultId、attemptId、downloadId、搜索引擎、原图链接状态、下载状态、失败原因、重试统计、声明尺寸、实际核验尺寸与结论。报告不存储完整图片 URL、签名 token、Cookie、文件绝对路径。

## 当前自动化测试
- `scripts/v1.19.28-ledger-test.mjs`：字段白名单、URL/路径清除、非法 ID 拒绝。
- `scripts/v1.19.28-admission-test.mjs`：500+ 条记录的持久账本 Mock、有限快照、下载终态不可回退、同图并发准入与失败重试。
- `scripts/v1.19.28-quality-test.mjs`：同图尝试归并、像素核验、JSON/CSV 导出及公式注入保护。
- `scripts/v1.19.27-recovery-test.mjs`：上一版本的恢复流程兼容。

## 尚未验收（阻断稳定发布）
- `IndexedDB` 真正浏览器事务、从旧版安装迁移、跨浏览器重启数据回读尚未进行 Windows Chrome/Edge 实测。
- 尚无用户授权的数据按时间批量删除、账本容量上限及导出后归档；数据库可能持续增长，不得当作最终长期存储策略。
- 尚未对缓存更新/账本写入崩溃、QuotaExceededError、相同 download ID 并发变更做全面故障注入。
- 下载速度和第三方 aria2 接入位于独立 v1.19.29 开发分支，不在本轮提前混入生产环境。

**状态：TEST-ONLY。构建/Mock 测试成功不等于真实浏览器功能验收。**
