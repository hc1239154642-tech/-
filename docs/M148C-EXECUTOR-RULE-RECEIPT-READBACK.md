# M148C — 统一执行器规则接收回执与回读门禁

状态：源码与 Node 合同测试已提交到独立功能分支；尚未完成 CI 和 Windows Chrome 宿主验收。TEST-ONLY。

## 现有能力复核

- `jingsouMutateCustomEngines` 已在共享存储锁内执行变更、写入 `customEngines` 并立即回读比对；写入丢失或回读不一致会抛错。
- 规则登记、追加版本、撤销和回滚均通过该事务入口更新注册表。
- 执行器此前主要依赖任务创建时传入的 engine 对象快照检查 rule hash、revision、receipt 和 active 状态。若选择后、上传前规则被另一界面撤销/更新，旧快照需要再对当前存储做一次权威回读。

## M148C 修改

新增 `readCurrentLearnedUploadRule`，在真正交给上传执行器之前：

1. 从当前 `chrome.storage.local.customEngines` 重新读取引擎记录；
2. 验证当前规则的 SHA-256、网站 Origin 和真实 input selector；
3. 验证规则状态为 active、active revision、receipt 的 ruleId/revision/hash 及历史版本记录一致；
4. 比较任务快照中的接收回执与当前存储回执；不自动替换成更新版本；
5. 规则被撤销、删除、更新或回读不一致时，拒绝此次外部上传，要求重新选择/重新派发；
6. 将当前规则版本和接收回执随执行参数传递，保留执行侧审计身份。

## 自动化合同

新增 `tests/m148-executor-rule-receipt-readback.cjs`，覆盖当前有效版本、撤销、receipt revision/hash 不一致、active revision 不一致、历史缺项及旧任务快照六类情况。

## 验收边界

本地源码合同通过不等于 Windows Chrome 已实测。真实撤销竞态、跨窗口更新、浏览器重启后的版本回读、回滚后重新派发及外部上传前拒绝行为仍需宿主验证。


新增 stale configuration fence：执行器除核对规则 receipt 外，还比对当前 custom engine 的 category、home、uploadSelector 和 uploadFlow，并要求 entry 与当前 home 均为无 query/hash 的稳定 HTTPS URL，origin/path 完全一致。