# JingSou V4.0.0.24 — BM-L 授权 API 请求/响应契约收紧

- 开发基线：`6e5e5c7b34bd4a04d240543cb1aedf4d9b9ef71a`
- 批次：BM-L 六支线融合开发；本轮重点 C｜搜索平台，并与 E｜质量审查、F｜归档收束交叉回归。
- 版本：保持 `4.0.0.24`；本次不是安装包或正式发布。
- 执行方式：单一源码工作树；共享请求契约串行修改；有限真实测试并发。未调用独立 Agent。

## 本轮实际修改

### C｜请求/响应契约

1. 将图像格式、文件大小、PNG/JPEG 文件头和像素尺寸预检抽成 `validateImage()`；Shutterstock / Cloud Vision 在需要 JSON 正文时调用 `base64()`，Adobe multipart 直接使用原始字节，避免创建随后丢弃的 base64 大字符串。
2. Adobe Stock、Google Cloud Vision、Shutterstock 的 API 请求固定为已登记的 HTTPS origin、path 和 method；拒绝未知路径、HTTP、凭据/片段、额外查询参数及不符合供应商契约的正文。
3. Adobe multipart 只允许 `search_parameters[similar_image]` 和 `similar_image` 两个字段，并核对图像 MIME/大小；查询参数逐项核对。
4. Cloud Vision 只允许一个 `WEB_DETECTION` 请求、一个图像内容字段和固定 `maxResults=50`；拒绝多余 JSON 字段、未知功能或非法 base64。
5. Shutterstock 只允许固定上传 POST 和固定相似图 GET；上传正文只允许 `base64_image`；GET 只允许经验证的 `upload_id`、`safe=true`、`per_page=100`。
6. 响应必须是 JSON MIME，状态对象有效；有 `Content-Length` 时先核对数值及 2 MiB 上限，流式读取仍执行 2 MiB 硬限制；最终响应 URL 必须与请求 origin/path/query 完全一致，阻断重定向/跨域/路径或参数变化。
7. 非预期响应会先取消响应 body 再拒绝；不自动重试；请求继续使用 `redirect:'error'`、`credentials:'omit'`、`cache:'no-store'`、`referrerPolicy:'no-referrer'`。
8. 凭据仅留在本次请求内存及授权 header；不写入资源库或审查组。返回行继续标记 `verification:'UNVERIFIED'`、`license:'UNKNOWN'`，仅能经用户明确操作写入独立审查组，不进入正式图库。

### 边界

- 这是三个已登记供应商的专用 API 契约，不代表任意 ContextSearch POST 可自动执行；通用导入的 POST 仍为只读预览。
- 本轮全部网络测试使用 mock fetch；没有真实 API key、真实图片上传、真实供应商请求、费用或结果排名认证。
- PSE FILTER/BOOST/DEMOTE/ELIMINATE 仍只保存源证据，不宣称复刻 Google 实际排序。

## 本轮验证

| 检查 | 结果 | 口径 |
|---|---:|---|
| 专用 API 请求/响应契约 | 38/38 | mock 网络；固定路由、参数、正文、MIME、大小、跳转及拒绝路径 |
| 顶层 Node CJS 全集 | 119/119 | 最多 5 路 |
| 非 vendor JS 语法 | 105/105 | `node --check` |
| 原始 BUG 台账 Python/Chromium 引用 | 17/17 | 最多 2 路；离线 Chromium + mock 扩展 API |
| 历史 Alpha3 行为回放 | 1539/1539 | 5 份原始 JSON |
| 原始 Rainsee HTML 导入 | 22/22 | 原始文件；10,000/10,001 容量边界二分 14 次探针 |
| Alpha3 网站模拟 | 144/144 | Pinterest/Yandex/Bing/Google 等本地样本模拟，不是实时网站 |
| Alpha3 UI 模拟 | 21/21 | popup/options/gallery 本地 DOM + mock API |
| `git diff --check` | PASS | 无空白/补丁格式错误 |

## 尚未关闭

- 三个 API 的真实授权、主机权限、CORS、实际响应兼容性及费用仍 NOT_RUN。
- 104 个引擎逐站真实适配仍 OPEN；R01—R16 源码参考覆盖不等于可部署规则。
- 22 项历史 BUG 的本地回归证据 22/22 PASS，但真实宿主/真实站点验收仍未自动关闭。
- Chrome 原生扩展宿主、MV3 Worker、浏览器重启/IndexedDB 事务仍受受管 Chromium 策略阻断。
- 独立 Agent 审查未执行；未推送远程 GitHub；不生成中间安装包或正式发布包。
