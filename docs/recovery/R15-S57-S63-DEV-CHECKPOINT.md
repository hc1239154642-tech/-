# JingSou V4.0.0.23 Recovery — R15-S57—S63 集中开发检查点（DEV）

基线：实际恢复版 `471a3e6d30f8c5a474a56740f3adc7b8b998563a`。原始 S56 `17205a9` 未恢复，不宣称与历史原件完全一致。版本和 Manifest 权限不变。无中间安装包，未推送远程。

## 六项清单

1. 旧功能保护：复用现有注册表、图库、批量任务数据库、公共采集器；保留专用上传适配器、旧入口调用协议、内置104项参考目录、47项结果/35项上传元数据，避免将参考规则冒充实机认证。
2. 新增：公共上传交接及回执绑定；学习器稳定 HTTPS 入口、双独立文档观察后人工登记；共享 FIFO 失效所有者锁恢复；分页完成标记。
3. 优化：后台上传重试收敛至一个公共函数；旧多引擎汇总改为同一公共解析器、具名图库发布；统一分页终止分类，未知和需要验证不标记完成；任务 generation/attempt 守卫和批量部分结果展示。
4. 修复：Yandex 历史域名登记冲突；注册表并发写入及回读；重试时同 URL 新文档拒绝；旧汇总避免覆盖当前活动图库；恢复历史分支、取回缺失第三方测试原件。第三方原件不纳入交付。
5. 遗留：精确逐请求/逐页恢复和无人值守持久派发未实现；学习器观察不证明真实网站接收；专用解析器未全部改成通用数据规则；所有真实站点、原生事务及历史安装升级、独立 Agent 审查、实机22项门禁均未验收。旧历史 DOM 和原生 worker 启动探针在未修改基线也失败，不能作为通过。
6. 回归：78/78 Node 顶层脚本；11个选定 Python 检查9个通过，历史桥DOM、原生worker两项失败，基线对照同样失败。新增统一接口17项、上传专项6组（首组60种组合）、新增学习器 DOM 7项；为上述脚本子集，不重复累计。未运行全部 Python 测试。三阶段本地自审：①接口和权限/源码差异；②枚举、故障注入和历史二分；③全量 Node、定向 DOM、基线对照。不是独立 Agent 三轮审查，不能标为发布验收。

## 恢复与复测

- 以完整 Git bundle clone 后 checkout 本批提交；`git fsck --full`、`git status --short`、`git rev-parse HEAD^{tree}` 验证。
- 如需复测旧历史二分，保留 `archive/alpha4-pre-pagination` 分支；如需复测 IMU 相关脚本，使用用户文件库原始 `Image Max URL.js`，SHA256 `b520b9e4304c6f126419800233cf47dcd1e23e565bd01f23bc80d0ab104ebf2c`，按测试所需配置路径。源码交付不包含该第三方原件。
- 在工作树根目录运行 `node tests/r15-s57-s63-upload-bound.cjs`、`node tests/r15-s57-s63-unified.cjs`、`python tests/r15-s57-s63-learned-upload-dom.py`。后者需 Chromium/Playwright，并模拟扩展API/站点；真实网站另验。

结论：S57—S63 DEV 集中源码检查点，非 S63 完成、非运行安装包、非 Stable。保留所有阻断并继续下一轮 S61/S63，未进入 S64。

## 后续增量｜S61 stale-attempt ownership guard

- 缺陷：旧执行者进入异常分支时，原逻辑可能清除当前行中属于另一执行者的 attempt，并将其状态改回 pending/paused，造成新执行者租约被旧执行者覆盖。
- 修复：异常回写必须先验证 task generation 和精确 attempt 所有权；attempt 不匹配时整次回写拒绝，不得清理、暂停或修改新执行者状态。
- 回归：`tests/recovery-r15-integration.cjs` 新增旧执行者迟到异常注入，确认新 attempt 保留且任务仍由新执行者持有。
- 本轮重新执行：全部 79 个顶层 CJS 脚本通过；11 项选定 Python 检查 9 通过、2 失败（`history-bridge-dom.py`、`recovery-r15-native.py`）。两项继续保留阻断，未认定通过。

当前检查点仍属 DEV，不是 S63 最终验收。原始 S56 SHA 未恢复；真实站点、原生 MV3、独立审查及最终发布门禁仍未关闭。

## V1.4.4 源码恢复制度实测｜S61 续作检查点

- 新增 S61 修复提交：`b252c857abc5dd2abd5b405f55be45c8f087a957`。
- Tree SHA：`daf2a02bd370270449f694267b6bf59ee5cc7acc`。
- 修复内容：过期执行者的迟到异常不得清除、重置或暂停由新执行者持有的输入；必须精确匹配 generation 与 attempt。
- 新增回归：`tests/recovery-r15-integration.cjs` 注入旧执行者失败、新执行者已接管场景；18 项集成专项全部通过。
- 完整恢复验证：Bundle 含目标提交及历史 refs；在全新目录 clone 并 checkout 后，HEAD/tree SHA 一致，工作树干净；恢复目录 79/79 顶层 CJS 测试通过。
- 定向 Python：9/11 通过；`history-bridge-dom.py` 的旧链接断言失败、`recovery-r15-native.py` 的 Service Worker 启动超时失败。两项在未修改的恢复基线复测也同样失败，保留为既有环境/历史门禁，不计通过。
- 结论：当前 Bundle 经 clean-room 恢复及 CJS 核心回归，标记 `RECOVERABLE`。仍不是 S63 最终验收；真实网站、原生 MV3 以及独立审查未关闭。
