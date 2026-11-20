# 镜搜 1.14.0 引擎扩展复审

审核日期：2026-11-20

## 新增和去重

- 新增搜狗识图上传适配和微信搜一搜关键词引擎。
- 新增 Yahoo、Startpage、Dogpile、Qwant、Oscobo、Gibiru、Swisscows、Leptons SearXNG、PaulGo、Naver 及 Yahoo 地区站点。
- 新增 Yandex 白俄罗斯、乌兹别克斯坦、阿塞拜疆、格鲁吉亚、摩尔多瓦、亚美尼亚，以及 Google 图片港、日、英、德、法、加、澳地区入口。
- 不添加与现有图片引擎重复的 Bing、Yandex、DuckDuckGo 网页搜索入口。

## 审核

- 自动审核：8 页面、58 引擎、19 类消息处理均通过。
- 所有引擎主机均匹配 Manifest 主机权限。
- Yandex 新地区同时配置了上传规则、内容脚本匹配及结果解析规则。
