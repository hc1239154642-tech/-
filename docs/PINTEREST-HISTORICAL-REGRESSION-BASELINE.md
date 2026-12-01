# Pinterest Lens 历史成功基线与 4.0.0.25 回归对照

日期：2026-12-01
分支：`fix/144-unified-registry-ui-batch`

## 1. 历史实测不是待补材料

已从用户此前提交的文件与 Git 历史恢复以下证据：

### 历史运行记录

来源：Library 文件 `2026-11-25-17-15.json`，版本 `1.21.0.11`，任务 `5fb7273d-9d4d-4278-9525-48db91a3d290`。

- `pinterest-lens`：最终 `success`，保留 74 张；解析 105 张，合并 74 张，访问 2 页。
- `pinterest-lens-uk`：最终 `success`，保留 53 张。
- 同一记录中 `pinterest-lens-de` 的成功结果由既有回归摘要明确记录为 76 张；该链须在原 JSON 的后续分页/完整链记录中复核后再作为精确数字写入自动测试，不以摘要替代完整原始事件。

Pinterest 主入口重试阶段有明确上传回执：
- `fileInputs=1`
- `eligibleInputs=1`
- `rankedInputs=1`
- `handoffAttempted=1`
- `fileInputAccepted=1`
- `pinterestEntryClicks=1`
- `pinterestRedClicks=1`
- `pinterestCameraClicks=0`

该回执说明当时使用的是红色“搜索新图片”入口直接打开上传控件，而不是再点相机入口；这条互斥状态机是必须保留的历史行为契约。

### 历史代码提交

- `e315f1901e3de1043fa6f4124638a2fcd84bf4eb` — `fix(pinterest): prefer user-confirmed Lens file input, exclude generic Pin creation uploaders`
  - 上传选择器包含 `#lens-file-upload[data-test-id='lens-file-upload'][type='file']`
  - `input[data-test-id='lens-file-upload'][type='file']`
  - 当时还保留 `input[type='file'][accept*='image']` 兼容候选，但需 Lens 专属语义约束，不能无条件选择普通 Pin 创建上传控件。
  - `needsLensOpen:false`：在正确 Lens 页面上，不要求重复打开入口。
- `00f879f3dd13a5dd3293e895f18ea9c51ef929cf` — `fix(pinterest): dedicated Pin result-card adapter for Lens instead of missing parser`
  - 结果卡片选择器：`[data-test-id="pin"],[data-test-id="pinWrapper"],[data-test-id="pin-card"],a[href*="/pin/"]`
  - 使用独立 `pinterest` parser，不回退成通用图片页面解析。

### 历史结果规则文件

此前已提交的 `JingSou-R15-S43-首批内置引擎规则样本.json` 还记录：
- 德国入口：`https://de.pinterest.com/lens-search/`
- 德国站结果卡片：`[data-test-id="pin"],[data-test-id="pinWrapper"],[data-test-id="pin-card"],a[href*="/pin/"]`
- 德国站上传控件：`#lens-file-upload` / `input[data-test-id='lens-file-upload'][type='file']`
- `timeoutMs:45000`，`needsLensOpen:false`

## 2. 当前 4.0.0.25 的回归证据

来源：`镜搜-Bug链-V4.0.0.25-20261201-115949.json`，引擎 `pinterest-lens-de`。

当前链路：
- `COLLECTOR_TAB_BOUND`
- `UPLOAD_QUEUE_ENTERED`
- `UPLOAD_FAILED`，错误 `UPLOAD_CONTROL_NOT_FOUND`
- 指标：`fileInputs=0`、`eligibleInputs=0`、`rankedInputs=0`、`entryControls=0`、`handoffAttempted=0`、`fileInputAccepted=0`
- 随后 `RETRY_STARTED` → `RETRY_ROLLED_BACK`，最终 `RETRY_FAILED`

这不是“没有网页依据”的未知问题。历史代码和历史运行均已提供可复用依据；本轮失败发生在进入上传交接之前，尚未走到 Pinterest 结果解析阶段。

## 3. 正确整改方向

1. **先做历史代码回归，不重造选择器。** 将 `e315f190` 的 Lens 专属文件输入识别、地区 host 映射、`needsLensOpen:false` 行为，与当前 `visual-entry.js`、`upload-rules.js`、`background.js` 对照。
2. **恢复红色按钮优先的互斥入口状态机。** 历史实测 `pinterestRedClicks=1`、`pinterestCameraClicks=0`。红色“搜索新图片”按钮打开上传窗口后直接上传；不要再次点相机，不允许点普通关键词框，不允许触发 Create Pin。
3. **保留 Lens 专属输入身份。** 优先历史确认的 `lens-file-upload` ID / `data-test-id`；兼容输入必须同时满足 Lens 页面与搜索语义约束，禁止把普通 Pin 创建输入作为 fallback。
4. **恢复独立结果解析器。** 使用 `00f879f3` 引入的 Pinterest Pin 卡片规则；不能只依赖通用 `img` 解析。
5. **拆开入口失败和结果上下文失败。** 当前 DE 失败为上传前 `UPLOAD_CONTROL_NOT_FOUND`，历史 IN/DE/JP 另有上传后 `RESULT_CONTEXT_CHANGED`、`SEARCH_TAB_REMOVED` 失败；不得混成同一根因。
6. **建立历史样本回放门禁。** 对旧版 DE 76、主 Pinterest 74、UK 53 的记录做报告回放；回归至少检查入口点击次数、input 身份、提交状态、Pin 卡片解析、去重、分页与部分结果保留。
7. **不要求用户重新提交已经存在的 DOM。** 先用已提交的历史规则、源码提交和成功运行记录完成差异分析。只有历史证据与当前实际页面矛盾时，才针对该差异追加只读采样。

## 4. 验收边界

- 历史成功记录证明旧实现曾成功，不自动证明当前代码已修复。
- 纯单元测试通过不等于 Chrome 实机回归通过。
- DE、UK、默认 Pinterest 分别记结果，不因一个地区通过而代表全部地区通过。
- 不合并 PR、不打中间包、不发布；本文件是历史回归基线与修复任务书。
