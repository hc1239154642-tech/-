# P0 第五轮：真实结果页漏采与首次自动采集优化

## 用户提供的具体故障案例
- Bing：`https://www.bing.com/search?q=保利熙园&bcid=T8fk9TOFT54KAJS9B2OqatUKYqrwYjhrkzU&FORM=SBIIRP&hq=1`，有结果但图库未显示。
- Yandex：`https://ya.ru/images/search?rpt=imageview&url=...&cbir_id=...`，已进 CBIR 页面但图库没有正常增加。
- Lenso：`https://lenso.ai/zh/results/k0n8BITlXdVF98C0R6QYRsyPtJI3blGRzqI26aYDA9X4GIqBDiqGYt0RLkPxk2pS?scroll=true&w=1&h=1`，第一次不采集，点击引擎重新搜索后才采集。
- Google Lens：本轮之前的版本采集图片数量发生退化。

## 本轮代码级修复
1. **Lenso 明确的自匹配解析 bug**：`rule.itemSelector` 的 `[class*='image']` 会选择图片元素自身；旧代码固定调用 `item.querySelector('img')`，直接丢弃该结果。现在支持 item 本身是 img，以及 DOM 卡片中的后代 img，同时保留来源和原图候选。
2. **Lenso 首次采集过早判定**：此前 `waitForRecognizedResultRoute` 只检查是否进入结果 URL，且页面上出现任何图片/背景元素即可继续。现在增加 **真实结果解析器得到非空结果** 的条件，避免上传图片预览或首页组件触发提前采集。
3. **Bing/Yandex/Lenso 首屏漏图风险**：首次 `collectImagesFromTab` 仍先跳到页底部，可能使上方虚拟列表图片被移除。现在共享已应用于 Google Lens 的 **先采当前屏 → 分段滚动 → 每屏增量累积** 功能，Google Lens 保留最多 32 步，其他三个结果站最多 14 步。后续动态批次仍不重复全页预滚动。
4. **回归用例**：新增 `scripts/v1.19.30-real-route-regression-test.mjs` 测试 Lenso 直接 img 元素解析和用户提供的 Lenso、Yandex URL 识别；将旧的通用采集用例保留在搜狗分支，以区分两个采集器测试范围。

## 严格限制
- 页面真实结果是否可被全部采集，尚需 Windows Chrome/Edge 的同一张图片同一场景实机对比。
- 这轮不把 Bing 的普通 `SBIIRP` 文字搜索结果当成实际上传成功；它仍有独立的上传确认门槛。
- 链图云、搜狗的上传失败尚未在实际站点确认根因，不得宣称已修复。
- 只合入测试分支，不改稳定版 main。
