# 搜图时不再弹出搜索引擎窗口（2026-11-20）

## 根因
旧 `createCollectorTab(url, isolate=true)` 使用 `chrome.windows.create({ type: "popup", state:"minimized", focused:false })` 创建独立浏览器窗口。Chrome 仍可能显示新窗口或任务栏入口，表现为“结果图库打开的同时又弹出 Google/Bing/Yandex 等网页”。

## 具体修复
- `createCollectorTab` 统一采用 `chrome.tabs.create({ url, active:false })`，不再调用 `chrome.windows.create` 新开窗口。
- 结果图库本身仍以 `active:true` 打开；采集完成（包括捕获异常）时，若用户未选择“同时打开全部搜索网站”，`finally` 删除后台工作标签页。
- `releaseCollectorTab` 改为兼容空操作，避免影响当前采集链路。
- `scripts/background-search-tabs-test.mjs` 模拟有/无 isolate 标志下均非活动标签页，并检查结果页激活、清理与用户显式保留设置。

## 验收与限制
- 测试确保不会再创建额外**浏览器窗口**，但动态网站的采集仍依赖网页 DOM，故会短暂创建**非活动标签页**。Chrome 不提供将这类网页 DOM 直接载入隐形完整浏览器上下文的通用扩展 API，不能承诺完全没有后台标签。
- 如果用户启用了“同时打开全部搜索网站”（`openAllEngines=true`），会按明确设置保留搜索站点标签页。若只要镜搜图库，须保持关闭。
- 源码/Node 测试与自动打包均不是实机 UI 验收；独立 Chrome/Edge 的任务栏、窗口焦点、站点标签数量仍需实测。
