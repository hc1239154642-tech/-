# M155｜五个剩余关键词引擎的只读结果面探测（2026-12-04）

## 目标来源

直接读取当前正式目录 `engines.js` 的查询模板，不手工猜 URL：
- Mungfali（`mungfali`）
- 花瓣（`huaban`）
- 小红书（`xiaohongshu`）
- 微信搜一搜（`wechat-search`，当前目录指向 Sogou 微信搜索）
- Yahoo 网页（`yahoo-web`）

## 探测方法

每站只提交目录构造出的一个公开关键词 GET 页面请求；只允许精确目标 host 的 HTTPS GET。只读取初始可见 DOM、重复 class 候选、同一节点图片/链接/文本关系、阻断/登录信号及分页控件候选。
不点击、不滚动、不上传、不提交表单、不下载、不保存 HTML；不提升 parser、分页或宿主验收状态。结果卡候选须同一可见节点同时包含图片、链接及至少 40 字文本，排除 Logo/导航/页脚误报。


## M155 实际探测结果回读（CI Run 47339781362；Artifact 15843970936）

| 引擎 | HTTP / 最终路径 | 页面实测 | 判定 |
|---|---|---|---|
| Mungfali | 403 / `https://mungfali.com/explore.php` | 无可见图片或链接 | HTTP_ERROR |
| 花瓣 | 405 / `https://huaban.com/search` | 3 张可见图片、1 个链接，但没有稳定同节点结果卡 | HTTP_ERROR |
| 小红书 | 200 / 最终跳转为 `http://www.xiaohongshu.com/search_result/` | HTTPS 降级到 HTTP，被重定向门禁拒绝 | UNEXPECTED_REDIRECT |
| 微信搜一搜 | 200 / `https://weixin.sogou.com/weixin` | 标题与正文长度均为 0，无可见结果 DOM | HOME_OR_SHELL_ONLY |
| Yahoo 网页 | 500 / `https://search.yahoo.com/search` | 无结果 DOM | HTTP_ERROR |

五站均未取得可接受的结果卡证据；不新增 Parser、不调整正式目录和 liveVerified 状态。小红书的 HTTP 降级重定向没有被跟随。
