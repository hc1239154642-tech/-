# JingSou R3.11 本地整改测试包审查记录

- 版本：1.21.0.11 / R3.11 TEST
- 回退基线：JingSou-v1.21-M01-M08-R3.10.zip，SHA256 `80bf6db2dcce1771d83270ce5f07b6e05f8510a6d1b55e5006a32c92623581eb`
- 来源：R3.10 完整包（Git 源提交 2067875936e3105f862a5a3ab00d55e060deac66），本地增量整改；不声明最终文件已与 R3.11 GitHub 分支完全一致。
- 原基线文件保留：108 / 108（包含重生成构建身份），100 个原文件内容未改，7 个运行或配置文件修改。
- 语法检查：59 个一方 JavaScript 文件通过。Manifest/HTML 脚本与样式引用检查通过。
- 回归：旧 2062 项断言、新 86 项断言通过；真实日志回放仅验证诊断汇总，不代表网站实机复测。

## 整改状态

| 项目 | 结果 |
|---|---|
| 公共队列合法入口重新绑定 | 首次、重搜、批量接入，模拟白名单与任务失效通过 |
| Pinterest FR/IN/US 等 | 入口互斥保留，合法 Lens 地域跳转及结果读取重新探测，实机待验 |
| KZ | 默认主页 https://yandex.kz/?source=tabbar；精确相机及文件控件；模拟通过，实机待验 |
| DE 部分结果回滚 | 只在真实标签页移除、当前任务、无旧结果且已验证批次的条件下保留；实际浏览器及事务专项回归待完成 |
| 标签页生命周期 | 区分明确标签移除与普通API异常，无法确定实际关闭者 |
| 百度 | 新增同源框架搜索，真实控件仍待实测 |
| Lenso | 结果读取期间检查标签页与URL，仍需真实结果 DOM 或网络证据 |
| Google/Bing | 保留既有渐进与部分结果机制；动态结果URL等价性问题尚未完全解决 |
| Bug链导出 | 关闭保存对话框参数，指定本地时间文件名、仅匹配本扩展自身下载的命名建议、实际文件名回读，模拟通过；第三方下载器仍可覆盖，实机未验证 |
| Yandex TR | 保留原 SVG 检测与单次重传核心，旧回归通过 |
| GitHub 同步 | R3.11 前期 KZ 改动已提交；本地其余增量未同步验证 |
| 发布 | TEST-ONLY；非生产验收，非全部缺陷已关闭 |

修改文件：
- `adapters/upload-confirmation.js`
- `adapters/upload-rules.js`
- `adapters/upload-runtime.js`
- `adapters/visual-entry.js`
- `background.js`
- `diagnostic-bugchain.js`
- `manifest.json`
