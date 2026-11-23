# P0｜所有搜索引擎均无法自动续采：公共链路整改

用户在 v1.19.30 TEST-ONLY 实机反馈：**所有搜索引擎均未实现自动翻页或续采**。此前 CI 通过只能说明孤立续采模块运行，不能说明每一种入口实际调用了续采。

## 已核实的代码级原因
1. `liveCollectSearches` 和 `retryLiveEngine` 虽已接入 `JingSouSearchContinuation.collect`，但 `sequentialCollectSearches` 和 `collectBatchImage` **仍旧只调用一次** `collectImagesWithStability`，因此顺序搜索和批量搜索无续采机制。
2. `advanceSearchResultContent` 把动态滚动入口限制为 Bing、Google、Yandex、搜狗等少数引擎。普通关键词找图、设计类搜索、Lenso 等虽加载结果页，亦会返回 `ENGINE_NOT_SUPPORTED`。
3. `sequentialCollectSearches` 曾有未声明的 `snapshot`、`stage` 赋值，执行环境严格模式下可能在实际采集前抛错。
4. 图库界面只显示“完成”，不明确告诉用户仅采一批且没有可用续采入口。

## 本轮整改
- 所有四种采集入口（实时、重试、顺序、批量）统一调用单个最多五页/批次的续采器。
- 对已配置的 reverse、keyword、design 引擎开放同域结果页的受限“下一页、加载更多、滚动”探测；不能自动操作入口页或任意第三方网页。
- 扩展明确的翻页控件名称识别，但不伪造搜索页页码，也不绕过人机验证。
- 修复顺序采集未声明变量。
- 图库显示实际已采批次以及 `DYNAMIC_NO_CHANGE`、`NO_NEXT_PAGE` 等停止原因，避免单页采集被误标为多页完成。
- 新增 `scripts/v1.19.30-unified-pagination-test.mjs`：核验四种入口均接入续采；模拟 Bing/Yandex/Flickr/Pinterest/Lenso 的已配置结果页；验证上传首页被拒绝自动操作。

## 仍必须实测
- 四类路径在浏览器中真正成功采集第 2～5 页，尤其是搜索站点无明确“下一页”按钮而用 JS 虚拟列表的情况。
- 已知 Bing SBIIRP、Yandex CBIR、Lenso 结果页能够自动读取图片；链图云和搜狗服务器上传是否成功仍有独立阻断项。
- 谨防各网站跳转或反爬；不能把 CI 通过当作实际网站采集成功。

**状态：P0 修复测试分支；尚不是正式稳定版。**

## P0 第二轮：确认“滚动了但是未检测到新结果”的根因

动态滚动代码此前只在目标 DOM 卡片数量增加或整个滚动容器高度增加时认定“加载成功”。对于 Pinterest、Bing、Yandex、Lenso 等虚拟列表或原位替换图片的页面，列表长度与卡片数**可能始终不变**，尽管滚动后出现新结果。因此所有搜索引擎均可能只采到第一批。

现改为：对允许的搜索结果页，若滚动位置**确实前进**或点击了明确的“加载更多”，即使 DOM 数量/高度未改变，也允许**再采样一次**；最终使用原图候选 URL 身份判定是否新增，若无新增立即以 `DYNAMIC_NO_NEW_RESULTS` 停止，不无限续采。已经位于滚动末尾或页面不可滚动时，不伪造续采成功。

新增 `scripts/v1.19.30-constant-grid-test.mjs`：测试 DOM/卡片数量、容器高度不变时的下一次抽样触发，以及位于滚动末尾正确停止。模拟测试通过不代表真实网站已成功加载。
