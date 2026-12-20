## 2026-12-20｜图库恢复索引阶段提示与隐私脱敏（GALLERY-RECOVERY-INDEX-STAGE-01）

- **根因**：Service Worker 启动恢复会将图库任务改为 interrupted 并保留原 engineStatuses，但持久化任务索引的 `lastError` 只有统一的 `GALLERY_INTERRUPTED`，无法区分中断发生在上传交接、结果就绪、页内采集或下一页导航；索引不应复制完整 URL、查询词或 document 细节。
- **源码整改**：`persistent-task-queue.js` 的 `galleryInput` 只从 taskId、taskCreatedAt 与当前图库快照完全一致、engineId 非空、`requiresUserAction=true` 且 `replaySafe=false` 的 checkpoint 中选取最新、白名单 phase，并将其压缩为 `GALLERY_INTERRUPTED:<PHASE>` 写入安全的短文本 `lastError`。跨 task/generation 的旧 checkpoint 和未知 phase 一律归为 `UNKNOWN`。未知 phase 归为 `UNKNOWN`；不写入 pageUrl、nextUrl、搜索词、图片字节或 token；不改变 interrupted 状态和人工恢复门禁，不触发自动重放。
- **测试**：扩展已在 workflow 中的 `tests/main-v4-retry-final-write-fence.cjs`，覆盖阶段白名单、上传阶段提示、未知 phase 拒绝、URL/query 脱敏和终态 done 不显示恢复提示。测试已加入但本轮未执行。
- **精确 Blob**：`persistent-task-queue.js` `d033f9b6391d0caba33762b9a4603085df796933`（baseline `958b006...` 对应 Blob `3d68fede047a0c64abb247af3dc50dc92fa0beb6`）；`tests/main-v4-retry-final-write-fence.cjs` `75d2dbdf66636f50dff7db9f3ad85128c5e6fc41`；`tools/main_integration_guard.py` `3612e038016c50f5ba16d942e8a353a5eb89412f`。Guard 新增 persistent-task-queue.js before/after 与测试映射，并同步 background/test pins。
- **验收边界**：该改动只改善持久化恢复索引中的阶段可见性，不等于 UI 已提供一键恢复，也不改变 MV3 重启后禁止自动重放的安全策略。原生 Node、Actions Runner、浏览器、Windows Host 与用户操作验收均 NOT_RUN。


## 2026-12-20｜恢复索引 task/generation 围栏 V8 定向验证（GALLERY-RECOVERY-INDEX-GENERATION-02）

- **源码身份**：Commit `736599bbb13898f4057a5c8dce23badae9283d24` / Tree `810ac1117a55c02fb4a22cefcc15eabf23ff60e1`；父提交 `ebb663479cd51075f89187fa7feaac98dd97bb5d`。源码 Blob：`persistent-task-queue.js` `a233709fd70ebb5b6b10edd9b3fe5e31255d1734`；测试 `tests/main-v4-retry-final-write-fence.cjs` `eb5e6f27bbceaf40b6b57d0703f8ba6774eba216`；Guard `tools/main_integration_guard.py` `e3251eed54b28f163b33f207e0d52c7b4d59f8be`。
- **额外硬化**：阶段提示现在必须同时匹配图库 taskId、taskCreatedAt、非空 engineId、白名单 phase、requiresUserAction 与 replaySafe=false；跨任务或跨 generation 的陈旧 checkpoint 不得泄漏到当前恢复索引。
- **工具侧 V8 运行**：加载 GitHub 精确 `persistent-task-queue.js` Blob，5/5 定向断言通过：匹配阶段输出、未知 phase 降级 UNKNOWN、错 taskId 拒绝、错 generation 拒绝、终态任务不显示中断提示；并完成 Queue schema validate/readback 1/1。完整 `background.js` 与 CJS 测试源语法编译 2/2 `V8_PARSE_PASS`。这是工具侧 V8 运行/语法证据，不是 Node 原生测试或完整 CJS 测试执行。
- **CI**：Push Run `50567890345` completed/failure，但 Jobs=[]、Artifacts=[]，分类 `CI_NOT_EXECUTED / JOBS_EMPTY / NOT_RUN`；不得归因为产品测试失败或通过。原生 Node、真实 Chromium、真实网站、Windows Host、七界面和独立 Agent 审查仍 NOT_RUN。
- **边界**：该索引只显示阶段代号，不包含 pageUrl、nextUrl、搜索词、图片或 token；不产生自动重放权。PR #102 继续 OPEN / Draft / TEST-ONLY，不合并、不打包、不发布。
