# JingSou 4.0.0.25 集成回归故障分诊（2026-12-01）

## 输入证据

- 用户上传运行记录：`镜搜-Bug链-V4.0.0.25-20261201-115949.json`
- schema：`jingsou-bugchain-v1`
- task：`d89a0198-a09a-4d02-9bf7-b5ff0585799a`
- 统计：1 个任务、11 条引擎链、11 条失败记录、10 条最终失败、1 条部分成功、113 个阶段事件、24 条诊断日志。
- 该日志遵循 allowlist-only 隐私策略，不含页面 URL、搜索词、图片或认证信息。因此不能从这份日志反推具体站点 DOM、路由或登录状态。

## 逐引擎事实与整改方向

| 引擎 | 最终状态 | 证据中的最终阶段/错误 | 可确认事实 | 后续整改方向 |
|---|---|---|---|---|
| pinterest-lens-de | failed | RETRY_ROLLED_BACK / RETRY_FAILED；早期 UPLOAD_CONTROL_NOT_FOUND；后续 SEARCH_TAB_REMOVED | 上传阶段记录 0 个 file input、0 个 entry control；后续续接标签页不存在 | 需要德国站点当前页面样本；复核入口路径、按钮状态、弹窗和文件控件；确保续接使用仍有效的 tab/document receipt |
| google-lens | failed | RETRY_ROLLED_BACK / RETRY_FAILED；COLLECTING / RESULT_CONTEXT_CHANGED | UPLOAD_FILE_INPUT_SET 已记录；随后 AUTO_READ_RECOVERY_FAILED / CONTEXT_LOST | 拆分文件交接、站点接收、结果路由、采集四个阶段；核对 Google Lens 导航后的 origin、URL、documentId 绑定 |
| yandex-tr | failed | RETRY_ROLLED_BACK / RETRY_FAILED；PAGE_LOAD_TIMEOUT_CONTINUED / RESULT_CONTEXT_CHANGED | 等待页面期间上下文变化；未采到结果 | 核对 TR 入口、地区跳转、专用 CBIR 路由与结果页身份；超时不能被记成页面加载成功 |
| sogou-visual | failed | WAIT_RESULT_ROUTE / RESULT_ROUTE_UNCONFIRMED | 未能确认结果路由 | 独立核对搜狗提交后 URL/DOM 业务回执；未确认前不进入通用采集 |
| jjkjnet-visual | failed | PAGE_LOAD_TIMEOUT_CONTINUED / UPLOAD_TARGET_CHANGED | 上传目标页面发生变化 | 核对集简专用入口跳转与上传后的合法结果路由；禁止用旧 entryUrl 继续执行 |
| znzmo-visual | failed | PAGE_LOAD_TIMEOUT_CONTINUED / UPLOAD_TARGET_CHANGED | 上传目标页面发生变化 | 核对站点实际导航、登录态及专用结果页契约 |
| bing-visual | partial | MERGED / RESULT_CONTEXT_CHANGED | 解析并合并 87 张；firstBatchParsed=65、firstBatchAdded=65；之后上下文变化 | 保留已发布 87 张；恢复必须从已确认页/文档检查点继续，不能重做外部上传 |
| 3d66-image | failed | PAGE_LOAD_TIMEOUT_CONTINUED / RESULT_CONTEXT_CHANGED | 未采到结果，结果上下文变化 | 检查专用结果路由、上传后导航及 document receipt |
| baidu | failed | PAGE_LOAD_TIMEOUT_CONTINUED / RESULT_CONTEXT_CHANGED | 未采到结果，结果上下文变化 | 检查百度识图上传后的路由变化和页面绑定 |
| lenso | failed | PAGE_LOAD_TIMEOUT_CONTINUED / RESULT_CONTEXT_CHANGED | 未采到结果，结果上下文变化 | 检查 Lenso SPA 路由、结果页 documentId 及读取时限 |
| lianty | failed | INIT / TASK_FAILED | 约 201ms 即在初始化阶段失败；当前日志没有具体底层异常 | 增加初始化分阶段错误码和有限安全上下文；不得猜测根因 |

## 跨引擎共同问题

1. **把页面 URL 相等当作唯一上下文身份过于脆弱。** SPA、重定向和站点正常提交可能改变 URL；但不能因此放松安全边界。应采用站点专用结果路由契约 + tabId + documentId + 任务身份 + 提交前后回执共同确认。
2. **上传文件已设置不等于网站已接收。** 必须分别记录 INPUT_SET、SITE_ACCEPTED、RESULT_ROUTE、RESULT_IMAGES；任何阶段失败都不得向后冒充成功。
3. **部分结果与完整结果必须分开。** Bing 的 87 张属于已保留的部分成果；后续续采只能在同一任务、有效文档和已确认结果页上进行。
4. **重试不能重复外部副作用。** 上传提交之后，恢复只能做有限只读观察；不得因结果页超时而再次上传。
5. **日志证据不足时不得编造站点根因。** Pinterest、TR、集简、znzmo、Lianty 需要真实页面/DOM/导航样本才能完成针对性修复。

## 本批次执行顺序

- P0-A：为上传后上下文变化建立统一的站点专用结果路由与文档身份诊断，先覆盖 Google、Yandex、Bing、百度、Lenso、3D66。
- P0-B：修复并验证 Pinterest Lens 德国站入口与弹窗链；需要真实页面观察证据，不以猜测放宽选择器。
- P0-C：修复搜狗、集简、znzmo 的站点专用结果页回执。
- P0-D：补充 Lianty 初始化分阶段诊断。
- P0-E：增加 11 引擎日志回放、失败注入、部分结果保留、任务取消、标签页移除、SPA URL 变化和文档替换测试。
- P1：40 个候选官方来源/许可审查、104 个正式引擎逐站验证、22 项历史 BUG 核销。
- P2：GitHub Actions Runner、Windows Chrome MV3、四面板及 144 项管理器实机验收。

## 验收边界

- 本文只完成运行日志事实归纳和根因分诊，不代表代码已修复。
- 当前 11 条引擎链均不能标记为通过；Bing 仅为部分成功。
- 本地测试、隔离模拟、CI、Windows Chrome 实机必须分栏记录。
- GitHub Actions Runner 未生成测试步骤时，标记 ENVIRONMENT_BLOCKED / NOT_RUN，不得标记 PASS。
- 不合并、不生成正式安装包、不发布，直至源码、原生测试、三轮审查和实机门禁全部关闭。
