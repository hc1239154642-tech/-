# M149 动态入口 DOM 补探（2026-12-02）

## 执行身份与边界

- GitHub Actions Run：46825688393
- PR merge commit（artifact 内）：`33de2146b67709dcba213d257b3bf8de229ff18e`
- Artifact：`jingsou-104-dynamic-entry-33de2146b67709dcba213d257b3bf8de229ff18e`
- Artifact ID：15577852607
- 范围：20 个优先入口；700ms 与 3200ms 两个观察时点；主文档及有信号的子 frame。
- 只执行公开入口 GET 和只读 DOM 检查；不点击、不上传、不提交、不采集、不登录、不保存 Cookie，不改 `liveVerified` 或 host acceptance ledger。

## 结果汇总

| 站点组 | 记录 | 页面可达 | 动态观察结果 |
|---|---:|---:|---|
| Google Lens | 8 | 8 | 8/8 在 3200ms 快照均出现 `input[name=encoded_image]`；6/8 在 700ms 尚未出现，2/8 已出现 |
| Pinterest Lens | 6 | 6 | 6/6 在两个时点均未观察到 file input 或上传触发器；页面最多出现 5 个 frame |
| Yandex Georgia | 2 | 2 | 2/2 重定向到 `yandex.com.ge/`；两个时点均未观察到 file input |
| Lianty | 1 | 1 | 观察到 2 个可见 `input[type=file]`，均为 `name=file`、`accept=image/*`；用途尚未区分 |
| 3D66 | 1 | 1 | 观察到 2 个隐藏 file input，标签分别为“以图搜意”和“上传图片” |
| ZNZMO | 1 | 0 | 导航 20 秒超时，归类 NETWORK_OR_NAVIGATION_BLOCKED |
| 集简 JJKJNET | 1 | 1 | HTTP 200，但最终路由为 `/Home/User/login`；未观察到 file input |

总体：19/20 ENTRY_REACHABLE，1/20 NETWORK_OR_NAVIGATION_BLOCKED。可达不等于上传或搜索通过。

## 逐项观察与后续整改

### Google Lens — 8/8

- 真实动态选择器：`input[name="encoded_image"]`。
- 接受格式：AVIF、BMP、HEIC、HEIF、JPEG、PNG、TIFF、WebP。
- 相关触发文案：`Search by image`、`upload a file`。
- 该 input 在观察时为隐藏状态；不能用“可见 input”作为唯一入口判据。
- 六个地区在 700ms 时还没有 input，3200ms 时才出现；香港、日本、英国、德国、法国等区域的发现存在明显延迟。加拿大、澳大利亚在首个观察点已出现。
- 整改方向：Google Lens 入口发现需要等待动态渲染并重新查询 `input[name=encoded_image]`，同时将触发器与真实 input 的关联作为独立证据。此结果没有执行文件选择或服务器提交。

### Pinterest Lens — 6/6

- 页面均可达，但最终路由回到地区首页；匿名上下文没有观察到 file input 或上传触发器。
- 部分页面包含多个 frame，但本次 frame 中也未发现上传信号。
- 不能据此判定登录状态下不支持 Lens 上传；下一步必须使用用户授权的 Windows Chrome 登录态做只读 DOM 观察，再按实际触发器确认文件 input。不得猜测选择器或自动点击。

### Yandex Georgia — 2/2

- `yandex-ge` 与 `yandex-ge-images` 最终都落到 `https://yandex.com.ge/`。
- 两个观察时点均无 file input。
- 继续单独检查 Georgia 地区入口路由；当前只证明重定向和无静态 DOM 上传入口，不代表 Yandex Georgia 搜图不可用。

### Lianty

- 观察到两个可见 `input[type=file]`，都为 `name=file`、`accept=image/*`。
- 不能简单选择第一个；需要在用户授权的实机页面中确认每个 input 的父级、label、触发器和提交用途。

### 3D66

- `#aiNavUploaderInput`：接受 JPG/JPEG/PNG/WebP，label 为“以图搜意”。
- `#newNavUploaderInput`：接受 JPG/JPEG/PNG，label 为“上传图片”。
- 两者都隐藏，且用途不同。以图搜意必须优先验证 `aiNavUploaderInput` 与对应触发器的关联，不得误用通用上传 input。
- 本次只确认 DOM 属性，不证明文件可设置或服务器接受。

### ZNZMO 与 JJKJNET

- ZNZMO：导航超时，需区分网站自身阻断、网络环境和探测器超时；不能记为网站功能失败。
- JJKJNET：最终跳转到登录页；需要登录态才能继续观察，不能把登录页可达当成视觉搜索入口可用。

## 验收状态

- Google Lens：动态入口候选已观察；UPLOAD_VERIFIED = false。
- Pinterest Lens：登录态入口未验证。
- Yandex Georgia：地区入口仍 OPEN。
- Lianty / 3D66：input 已观察，具体用途与触发器关联仍 OPEN。
- ZNZMO：环境/导航阻断。
- JJKJNET：登录态阻断。
- 104 引擎逐站 host acceptance 仍 OPEN；22 项 BUG host acceptance 仍 OPEN。

本报告只作为下一轮真实浏览器适配的入口证据，不得将 19 个可达站点升格为上传成功、搜索成功或正式验收通过。
