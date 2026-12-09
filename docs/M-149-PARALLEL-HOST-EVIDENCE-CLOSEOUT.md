# M-149 — 多支线集中收束与 Windows Chrome 宿主证据核验

状态：源码整改与证据工具已提交隔离分支；Windows Chrome 实机验收仍需用户本机执行。TEST-ONLY。

## 1. 学习器上传规则产品化

以 M148A 现有版本化规则为基线，不重复建设旧 selector 登记流程：

- 上传可见触发器与真实 `input[type=file]` 的关系进入规则证据；记录 self / label-for / unique-ancestor / unique-document 方法、两端结构哈希和文档身份哈希。
- 两个样本必须来自不同文档、不同 sampleId；每个样本的 trigger/input 关联字段必须与规则顶层一致。
- 双样本只证明结构可重复观察，不代表网站接受了上传；仍需站点接收与结果归属的真实证据。
- 本轮修复 DOM 选择器点选器的底层命中解析：命中检测临时关闭覆盖层的 pointer-events 后读取真实底层 `elementFromPoint`，恢复覆盖层后再解析 label/button 与真实 file input；同时不在 pointerdown/mousedown 阶段提前 preventDefault，避免标签默认文件选择行为导致后续可信 click 丢失。这个改动针对 M148 CI 中 label-for 测试返回 timeout 的实际失败。
- 新增嵌套 label 文本样本，防止只在标签空白区域可用。

## 2. 统一执行器规则交接

沿用 M148C 已有契约：规则 revision/hash、接收回执、注册表回读、执行前当前存储回读、撤销与回滚。任务快照与当前版本不一致必须拒绝执行，不能自动替换为新规则。

实机验收要覆盖：跨窗口修改、任务派发后撤销、浏览器重启后回读、回滚后重新派发。CI 合同测试不能替代这些宿主操作。

## 3. Yandex TR 97 结果历史对照

原始 2026-11-26 记录只证明：单张 418,330-byte 输入图、97 张保留结果、4 次 file-input accepted 事件。它没有原图字节、97 个历史卡片身份/图片 SHA-256、精确结果 URL 或图库 task ownership。

- 保持原始日志基线不可变；不得把 4 次历史接收事件改写成一次成功。
- 97 代表 97 张历史结果卡，不代表 97 张上传输入图。
- 新增 `tools/prepare_yandex_tr_97case_manifest.py`，只从原始输入图、97 张原始结果图和原始 cardKey CSV 计算 manifest；它不下载或合成素材。Windows Chrome 的具体操作步骤、回执字段和失败边界见 `docs/YANDEX-TR-WINDOWS-CHROME-REPLAY.md`。现有 `tools/yandex_tr_97case_replay.py` 再核验原图、97 张原始结果图、卡片身份、图片哈希、准确 TR 结果路由和 Windows Chrome 回执；缺任何原始资料均为 BLOCKED，不得用新搜图或合成测试图替代。
- 新实机回放最多一次初始上传 + 一次受控恢复；零重复上传、97/97 卡片身份与图片哈希对照、图库 taskId 归属一致才可 PASS。

## 4. 104 引擎与 BUG22 宿主核销

最新 47 条公开入口探测仅证明 47/47 的 HTTP 200 入口可达（43 个区域记录 + 4 个专用反搜记录）；另外 57 个正式引擎未探测。该探测没有上传、点击、提交、采集、分页或认证，104 行的 Windows Chrome hostAcceptance 仍全部 OPEN，不能将入口可达当作站点适配通过。

新增 `tools/host_acceptance_ledger.py` 与 `tests/m149-host-acceptance-ledger-validator.py`：

- 核验 104 个正式 engineId 与原始 22 个 bugId，不重新编号。
- 每份回执绑定 commit SHA、Windows、Chrome 版本、扩展版本、观察时间、任务身份和至少两份证据文件。
- 证据文件必须位于回执目录内，至少包含两种不同证据类型，并逐个校验 SHA-256；拒绝绝对路径、路径穿越、重复引用和哈希不符。
- 引擎逐项记录入口、关键词、上传、站点接收、结果路由、采集、分页、失败反例、恢复和图库归属。引擎必须声明 imageUpload / keywordSearch 能力；仅当明确声明不支持时，才允许对应检查为 NOT_APPLICABLE。逐站还必须核验 duplicateUpload=PASS 与 galleryTaskId=taskId。
- BUG 回执必须保留原始复现输入、预期行为、实际观察、修复后行为、回归与相邻回归证据。
- 缺少回执为 BLOCKED；错误/篡改证据为 FAIL；工具只输出报告，不自动修改源 CSV，不会把 CI 结果升级为实机 PASS。

## 5. 本轮验收边界

自动化合同与 DOM 回归由 CI 继续执行。当前没有可访问的用户 Windows Chrome 运行实例，因此没有执行 Yandex TR 上传、104 站逐站验证或 BUG22 宿主交互。007 旋转与 014 F4 默认开启继续保持 PARTIAL；其余本地 PASS 不等于宿主 PASS。

本轮不打正式安装包、不合并到 dev、不发布。待 CI 全绿后仍须在 Windows Chrome 提交真实回执，再逐项关闭宿主门禁。
