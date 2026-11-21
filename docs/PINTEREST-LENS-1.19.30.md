# Pinterest Lens 以图搜图｜专项修复与验收

## 用户反馈
在 `https://in.pinterest.com/` 未上传图片进行搜索，也未自动采集到镜搜图库。

## 已确认的实际缺陷
- 原 `engines.js` 只有 `pinterest` **关键词搜索**（`/search/pins/?q=...`），没有独立的 **Pinterest Lens 上传图片搜索**引擎。
- `manifest.json` 虽已有 Pinterest 主机访问权限，却没有为 Pinterest 注入上传内容脚本。
- 上传规则没有注册 `www.pinterest.com`、`in.pinterest.com`。
- 已安装用户的 `enabled.reverse` 不会自动从新版本默认列表增加一个新搜索引擎。

## 测试分支修复
1. 添加 `pinterest-lens`（reverse / assist）并保留原有 `pinterest`（keyword）。
2. 注册对应上传站点和文件控件选择器，内容脚本注入。只主动打开 Pinterest 搜索栏 Lens/visual-search 控件，**不点击“创建 Pin”的上传按钮**；没有明确 Lens 入口时输出诊断并停止。
3. 文件被选择后仅记录 `input-set`，不能把选择文件表述为服务器上传或搜索成功。通过 `pinterestLensAttemptAt` 关联本次输入，避免过早完成事件被漏掉或旧状态误用。
4. 只有确认本轮 Lens 接收图片、搜索结果页 URL 发生变化且真实图片内容出现后，才允许开始图库采集。未达到条件报 `PINTEREST_LENS_RESULT_TIMEOUT` 等状态，拒绝将首页推荐图片当成识图结果。
5. 接入实时搜索、单引擎重试、批量搜索三个入口。旧设置迁移到 schema 5，不覆盖其他引擎选择。
6. 添加独立 `scripts/v1.19.30-pinterest-lens-test.mjs` 并在 CI 中执行。

## 重要限制与实机验收
Pinterest 官方帮助说明，登录账号后可通过搜索栏 Lens 图标上传图片：<https://help.pinterest.com/en/article/pinterest-lens>。入口、账号、地区和网页版本可能影响实际显示。**目前没有取得用户 Windows Chrome/Edge 下 Pinterest Lens 登录态、上传结果页 URL 或实际图库照片的可验证证据。**

请在已登录 Pinterest 的独立测试浏览器中核对：
- P-01：镜搜“以图搜图”引擎列表存在 Pinterest Lens；“关键词找图”仍有 Pinterest。
- P-02：上传一张本地图片，Pinterest 页面自动展开 Lens 控件，并在官方 Lens 搜索区域接收文件（不是创建 Pin）。
- P-03：上传成功后实际发生视觉搜索，页面进入新结果视图。若不存在入口或服务器拒绝，必须显示失败而不是采集首页图片。
- P-04：搜索结果加入图库并保留来源信息，后续页/批次才考虑续采；图片不得被误标成已验证原图。
- P-05：未登录 Pinterest 或账号不提供 Lens 功能，给出明确诊断，不自动绕过验证。
- P-06：其他引擎与下载质量测试不回归。

结论：本轮为代码级上传链路修复和 TEST-ONLY 候选，不得声称已通过 Pinterest 网站实机验收。
