# M158｜剩余 Provider-doc 候选证据复核 · Batch 03（2026-12-03）

## 1. 总体结论

M156 已复核 21 条 provider-doc，M157 已复核 7 条 mobile-doc，本批再复核剩余 12 条 provider-doc。

**40/40 待核验候选的官方来源/能力主张已完成来源级复核。** 这只表示候选证据记录已逐项审阅，不表示 40 个站点的上传、解析、分页、原图下载、自动化许可或 Windows Chrome 实机验收通过。

候选注册表仍保持 40 条待核验记录全部 disabled / non-executable；10 条 API、语义或移动端排除项继续不进入正式管理器。

## 2. 剩余 12 条 Provider-doc 复核

| 候选 | 官方来源 | 复核结果与限制 |
|---|---|---|
| Copyseeker | https://copyseeker.net/reverse-image-search | 官网说明支持上传/拖放及图片 URL，JPEG/PNG/WebP/GIF。法文 Terms 搜索摘要提到 20MB 和搜索后删除，但 Terms/Privacy 正文无法直接核对；不据此认定商业用途或第三方自动化获准。保留人工交接，不上传保密/敏感图片。 |
| Kagi | https://help.kagi.com/kagi/getting-started/setting-default.html | 官方帮助资料给出 /reverse/upload 及 file 字段 POST 方式。它不是公开 API 许可证明；账户、配额、结果页和自动化授权仍待实站验证，保持 explicit-post、disabled。 |
| Depositphotos | https://depositphotos.com/search-by-image.html | 官方 Reverse Image Search 页面明确支持本地文件或图片 URL，JPG/PNG/WebP/BMP/TIFF，最大 10MB；在 Depositphotos 授权素材库内返回相同/相似内容。已从 research 调整为 manual，并新增 10MB 限制和人工交接；不自动采集/下载。 |
| Dreamstime | https://www.dreamstime.com/photoeye | PhotoEye 是图像分类、对象检测、关键词建议、智能裁剪和版权检测工具；Live Demo 上传不等于反向图片搜索或相似素材搜索，保持 research，不建搜索 handoff。 |
| Pic Detective | https://picdetective.com/terms | 官方条款限制个人非商业使用、禁止脚本/机器人/自动化访问；临时上传链接可能被持有链接者访问，设置一天过期但删除受存储服务商调度。保持 research，不接入。 |
| RIMG | https://rimg.us/；隐私政策：https://rimg.us/docs/privacy.html | 官网支持上传/图片 URL，并将图片提交至 Google Lens、Bing Visual Search、Yandex、Lenso.ai；关联上传日志（重命名文件名、IP、时间戳）保留 45 天。仅人工交接、仅非保密测试图，不上传客户或个人敏感资料。 |
| Reversely.ai | https://www.reversely.ai/ | 官网支持上传图片搜索公开网页图像副本；另有独立 Face Search。官方 Terms 搜索摘要禁止 bots/scripts 等自动化使用，条款页无法直接读取；保持 research，不接入 Face Search。 |
| ImageReverse | https://imagereverse.net/ | 官网支持图片/URL，JPEG、PNG、WebP、GIF、BMP、TIFF、HEIC、AVIF，最大 12MB；索引无候选时可回退更广泛公开网页；上传与复用结果私有保存最多 30 天。Face Recognition 为独立工具，不由镜搜调用，保持 research。 |
| DupliChecker | https://www.duplichecker.com/reverse-image-search.php | 官网支持上传、图片 URL、关键词，当前页面显示最大 20MB；另有 Face Search。隐私政策称处理后删除，但工具页与隐私说明的第三方数据流仍需核实，保持 research。 |
| Reverly | https://www.reverly.ai/ | 官方网页本身提供 Reverse Image Search 上传照片/图片 URL，另有 iPhone App；营销区列 JPG/PNG/HEIC、20MB，FAQ 列 JPG/JPEG/PNG，规格不一致。搜索历史默认关闭时称图片不写入服务器，开启后保存至用户删除；Face Search FAQ 声称使用普通图像匹配、不识别个人。保持 research，不接入 Face Search。 |
| AiPrice | https://www.aiprice.com/resources/feature/doc/search_by_image.html | 官方文档确认本地上传/拖拽、右键、网页图片、截图等入口，跨平台查找商品/供应商。它是聚合工具，不证明各目标商城原生 API 开放，保持 research。 |
| SearchByImage.com | https://searchbyimage.com/?lang=en | 官网支持 PC/手机上传或图片 URL，查找 AliExpress、Alibaba、Amazon、eBay 商品；属于自身跨平台聚合服务，不代表商城原生接口开放。图片留存、第三方转发和自动化条款未核实，保持 research。 |

## 3. 源码整改

1. Depositphotos 的 source/home 更新到官方 Reverse Image Search 页面。
2. Depositphotos 从 research 调整为 manual，新增明确人工交接说明。
3. Depositphotos uploadLimits 固定为 10,000,000 bytes，格式 JPG/PNG/WebP/BMP/TIFF。
4. Copyseeker 删除未能从完整条款正文确认的商业用途结论，保留条款/隐私不确定性。
5. Reverly 修正“仅 iPhone App”的错误表述，记录官网网页上传与格式规格不一致。
6. Reversely 记录 Terms 对 bots/scripts 自动化使用的限制。
7. DupliChecker 更新官网当前 20MB 页面限制，并保留第三方数据流不确定性。
8. 扩展 candidate-evidence-boundaries.cjs，覆盖剩余 provider 的来源、模式、隐私/自动化边界和 Depositphotos 上传限制。
9. 继续保持 JavaScript catalog 与 JSON catalog 的关键证据字段同步。

## 4. 当前验收状态

- 官方来源级复核：40/40。
- 候选功能分类：已按站内素材、全网网页、商品聚合、知识产权检索、图像分析 API、移动 App 区分。
- 正式可执行引擎：本批新增为 0；所有候选仍 disabled / non-executable。
- Depositphotos：仅人工交接，不代表已完成实站验收。
- Node 全量回归：需等待 GitHub Actions Runner 正常分配；当前不能将 steps=[] 的 job 当作测试通过。
- Windows Chrome、真实上传、结果卡解析、分页、原图、Gallery 入库、104 引擎和 22 项历史 BUG 实机核销仍未完成。


## 6. M158 集成复审补充｜JS / JSON 全字段同步门禁

复核原有 `candidate-evidence-boundaries.cjs` 发现：原同步断言只比较 `id/name/mode/evidence/source/home/note` 七个字段。虽然当前 JS 与 JSON 两份目录实际一致，但 `privacySource`、`termsSource`、`retirementSource`、`retirementAt` 等关键字段未被该断言覆盖，未来可能出现隐私、条款或停服信息单边漂移而测试仍通过。

### 修复
- 将同步断言改为对每条记录的全部自有字段进行排序规范化后比较。
- 保留记录数检查；通过 ID 排序避免仅因记录顺序不同产生误报。
- 不修改任何候选的来源主张、模式、隐私说明、启用状态或执行权限。

### 当前源码核对
- JS 目录：27 条；JSON 目录：27 条；无重复 JSON ID。
- 在隔离 V8 中直接执行最新 `catalog.js`，解析最新 `catalog.json`，对所有记录全部自有字段做语义比较：27/27 完全一致。
- 当前扩展字段包括 `privacySource`、`termsSource`、`retirementSource`、`retirementAt`，均纳入新断言。
- Depositphotos 仍为 manual-only，10MB 限制来自独立 uploadLimits；候选仍 disabled / non-executable。
- 此为隔离 V8 源码核对，不是原生 Node CI。最新 Actions Job 仍未进入测试步骤，故本修复的 Node CI 状态为 NOT RUN / ENVIRONMENT_BLOCKED。

修改文件：`tests/candidate-evidence-boundaries.cjs`。  
提交：`1d603173a3dc6f5d65860452378b31a753dd79b4`。
