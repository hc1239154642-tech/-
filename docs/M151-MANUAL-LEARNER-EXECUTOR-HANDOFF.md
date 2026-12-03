# M151｜人工候选 → 学习器 → 正式执行器交接整改

日期：2026-12-03  
基线：`ad2ed7a1638b30d04b5922f4bc3a727999cef9c8`  
目标：补齐人工候选交接与网页学习器之间的身份链，不重复实现已有学习规则和正式执行器。

## 已有能力（复用，不重写）

- 统一管理注册表：104 个正式引擎 + 40 个待核验候选；候选默认禁用、不可执行。
- 人工交接契约：`jingsou-manual-handoff-2`，只允许打开登记的 HTTPS 官网，返回 `MANUAL_ONLY`。
- 学习器：人工页面观察、多页面行为链、双独立文档上传样本、触发器与真实 file input 关联证据、失败反例。
- 学习规则：SHA-256、版本、回执、撤销、回滚。
- 正式执行器：重新读取当前规则和回执，拒绝已撤销、过期快照和版本不匹配。

## 本轮新增交接

1. 人工交接打开官网后，在后台打开一个预选官网标签的学习器。
2. 通过 session storage 一次性令牌传递候选 ID、官网 URL、官方证据 URL、目标 tab ID 和人工说明。
3. 学习器重新核对目标标签、HTTPS origin、候选身份和令牌有效期后，才绑定目标并消费令牌。
4. 用户仍须亲自选择图片、上传和操作；学习器不读取文件内容、表单值，不自动提交。
5. 对 manual-only 候选，双样本学习结果只允许导出为 `productionImport=false` 的待核验规则候选；禁止直接登记到正式执行器。
6. 正式执行器现有版本化规则流程保持不变。只有经过独立授权审查的非 manual-only 流程，才可进入既有登记与执行链。

## 关键安全边界

- 手动交接不等于自动化许可。
- 候选保持 `pending-review`、禁用、不可执行。
- 人工候选学习产物不会被当作正式规则，不会自动启用。
- 一次性令牌 5 分钟过期、绑定唯一官网 tab、成功后消费并回读。
- 官网跨 origin 跳转、标签身份变化、令牌过期、队列损坏均 fail closed。
- 学习器和正式执行器不共享未经验证的页面状态；执行器仍重新读取当前规则回执。

## 回归

新增：
- `tests/manual-learning-bridge.cjs`
- `tests/manual-learning-handoff-ui.cjs`
- `tests/manual-learning-handoff-runtime.cjs`

接入 `.github/workflows/jingsou-m144-regression.yml`。

## 验收边界

源码提交后仍须等待 GitHub Actions Runner 实际执行。若 Job 的 `runner_id=0`、`steps=[]`、无日志/无 artifact，记为环境阻断，不记测试通过。Windows Chrome 真实标签绑定、手动上传、学习记录和正式执行器实机回执仍须实测。
