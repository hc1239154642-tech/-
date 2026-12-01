# M-148 — 学习器上传规则产品化、Yandex TR 恢复与执行器交接

状态：源码集中整改已提交至独立分支；等待完整 CI 与 Windows Chrome 实机验收。TEST-ONLY，不是发布版本。

## 基线与不可冒充的验收边界

- 基线：集成 PR #48 的 3f81c3a326a0fc527c9d89308f4897c5adb2dfcf。
- M-148 不覆盖 Yandex 内置专用适配器，不扩展站点权限，不自动执行学习器上传。
- 当前 104 引擎矩阵共 104 条，liveVerified=true 为 0；本地规则覆盖不代表逐站真实网站通过。
- 原始 22 项宿主验收全部 OPEN。当前本地证据口径为 20 PASS、BUG-007/014 PARTIAL；缺少 5 份历史 JSON，不能补造。
- 当前仓库树和历史测试文件中没有找到用户所述 97 张 Yandex TR 历史图片案例原始素材或可核对清单。因此本批次不伪造 97 条测试数据，也不宣称已完成 97 张对照。需要在 Windows Chrome 实机批次导入原始案例及其身份清单。

## A. 学习器规则产品化

### 之前的缺口

- 视觉点选器已经能将可见上传按钮/标签关联到真实 input[type=file]。
- 但提升到自定义搜图列表时，原规则只保存 uploadSelector 和可选 uploadFlow；triggerSelector 未进入正式规则版本。
- 双文档观察保存在当前学习器内存中，正式引擎没有不可变规则哈希、版本接收回执或撤销状态。

### M-148 修改

1. 在 engines.js 增加版本化上传规则 schema v1：ruleId、revision、site、triggerSelector、inputSelector、relation、双独立样本摘要、负例套件、创建时间及 SHA-256。
2. 两个样本必须来自不同文档摘要、不同 sample ID，且每个样本至少观察到 2 条新增结果；不接受同一文档重复观察伪装成双样本。
3. 负例套件固定覆盖：多 input 歧义、头像/个人资料、已有文件、capture、禁用 input、触发器替换、跨文档变化。
4. 学习器把触发器选择器纳入 trial key；两份独立样本必须引用相同触发器和真实 input 选择器。旧版自定义引擎保持 legacy-unversioned 兼容标记，不伪造版本回执；新学习器登记必须提供版本化规则。
5. 登记时构建不可变规则哈希；写入自定义引擎后执行 storage readback，并记录 uploadRuleReceipt（ruleId/revision/hash/acceptedAt）。
6. 正式执行器在上传前重算 SHA-256，检查接收回执、历史版本、活动版本及状态；撤销状态或版本不一致时拒绝执行。历史未版本化引擎保留旧执行路径，但不计入新规则产品化验收，需后续显式迁移。
7. 增加追加修订、撤销、指定历史版本回滚。回滚不删除历史，重新激活指定版本并产生新的回执。
8. resource/collector.js 的真实文件交接过程再次解析可见触发器，要求唯一、可见、未替换，并解析到唯一且匹配已学习选择器的真实文件 input。异步文件读取前后均复核同一触发器 DOM 节点身份。

### 关键实现文件

- engines.js：规则 schema、哈希、注册、追加修订、撤销、回滚。
- resource/learner.js：触发器进入样本指纹与双文档提升门禁。
- resource/collector.js：执行时再次验证触发器—input 关系及 DOM 身份。
- background.js：执行器接收回执、版本和撤销状态检查后才交接文件。

## B. Yandex TR 恢复与图库归属

保留并纳入本轮回归的专用行为：

- 地区入口：https://yandex.com.tr/gorsel/search?rpt=imageview&img_url={imageUrl}。
- 上传 input 优先级：input.CbirCore-FileInput[type=file]，再回退到通用 file input。
- 结果解析器：.serp-item,[data-bem]。
- 只在识别到稳定的 TR 上传落地页、当前任务仍有效且尚未出现结果路由时，允许一次受保护的重新上传。
- 重新上传前再次检查晚到结果；如结果已跳转则恢复原 session，不再重复上传。
- 替换上传创建的结果 session 继续绑定原 taskId、tabId、engineId；页面采集要求结果路由、documentId、任务有效性及唯一图片身份匹配。
- 重复上传 session 与重复 handoff 均由状态机拒绝。

### 97 张历史案例的证据状态

目前未检索到 97 张原始图片、逐张 ID/哈希清单、预期结果或历史日志。M-148 已补齐可重复的代码级合同测试，但不能替代这 97 张真实历史样本。实机记录必须逐张保留：caseId、原图 SHA-256、地区入口、上传次数、实际结果路由、页面 documentId、结果数、图库 taskId/engineId、重复项数及失败原因。没有原始文件及历史预期值时标记 BLOCKED，不用合成图片冒充。

## C. 统一执行器交接

学习规则的生命周期现在明确区分：

候选 → 双样本/负例核验 → 版本化登记 → 接收回执 → storage 回读 → 主动启用 → 执行时重验 → 撤销/回滚

- 规则候选不是正式规则。
- 注册表 readback 不是网站接受上传的服务器回执。
- 文件 input handoff 不是网站接受回执。
- 网站结果页及图片采集证据不是原图真实性或许可认证。
- 规则撤销保留历史；回滚是将活动指针恢复到指定历史版本，不删除新版本记录。

## D. 新增回归

- tests/m148-learned-upload-rule-productization.cjs：双独立样本、哈希篡改、负例缺失、登记回执、readback、追加修订、撤销、回滚及执行器版本门禁。
- tests/m148-upload-trigger-input-dom.py：真实 Chromium DOM 中的可见按钮、label-for、直接 input、缺失触发器、多 input 歧义、触发器节点替换。
- tests/m148-yandex-tr-recovery-gallery-contract.cjs：Yandex TR 稳定落地页、晚到结果优先、最多一次补传、重复 handoff 拒绝、任务/引擎/tab/document 归属及图片去重。
- 三项测试已加入 .github/workflows/jingsou-m144-regression.yml。

## E. 仍需 Windows Chrome 实机关闭的门禁

1. Yandex TR 登录/未登录两种状态的真实本地图片上传、真实服务器接受及结果跳转。
2. 原始 97 张历史案例逐张对照。
3. 真实图库 taskId/engineId/resultId 归属、重复上传/重复采集检查。
4. 自定义学习规则在真实站点两个独立文档完成双样本；执行、撤销、回滚后验证真实行为。
5. 104 引擎逐站真实验收及 22 项历史 BUG 宿主核销。
6. 三轮独立审查与原生 Chrome 重启/升级验证。

未完成以上实机证据前，M-148 仍为 TEST-ONLY；不发布正式安装包，不把本地模拟提升为实机 PASS。
