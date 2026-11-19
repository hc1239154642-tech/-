# 镜搜 1.9.0 适配器拆分复审

审核日期：2026-11-19

## 结构变更

| 文件 | 职责 |
|---|---|
| `adapters/upload-rules.js` | 域名、引擎、上传控件选择器和等待时间规则 |
| `adapters/upload-runtime.js` | Shadow DOM 查找、文件填充、状态提示和超时处理 |
| `adapters/result-rules.js` | Bing、Yandex、Google Lens、百度、TinEye、Lenso 的解析元数据 |
| `upload-adapter.js` | 稳定的 Manifest 启动入口 |

主后台不再持有站点匹配表；它加载结果规则并将规则传入通用采集器。新站点或站点改版可以最小范围修改。

## 审核结果

- `manifest.json` 内容脚本和 Service Worker 路径均存在。
- 递归子目录 JavaScript 语法检查通过。
- 自动审核通过：8 个页面、31 个引擎、18 类消息。
- 未发现内联事件、`eval`、`new Function` 或 `javascript:` 风险用法。

## 结论

适配器拆分通过本地审核。各站点的真实登录、验证码和 DOM 变化仍需继续以真实搜索任务验收；版本状态保持 TEST-ONLY。
