# 镜搜 v1.19.29｜aria2 可选下载引擎：安全原型

> **TEST-ONLY / NOT INSTALLED / NOT CONNECTED**。本分支目前只提供下载 Provider 抽象、Native Messaging 桥接原型和自动化测试。尚未修改浏览器扩展的 `nativeMessaging` 权限，未注册 Windows Native Host，未实际连接 aria2，不能宣称已经加速。

## 已提交模块

- `providers/aria2-provider.js`：`enqueue/getStatus/pause/resume/cancel/capabilities`，可注入 transport；不直接访问公网/本机 RPC。
- `native/aria2_bridge_prototype.py`：Chrome Native Messaging 长度前缀格式、明确的扩展 Origin 校验、RPC 操作白名单、固定 127.0.0.1:6800、aria2 RPC secret、仅接受 HTTPS 的公网候选。
- `scripts/v1.19.29-aria2-provider-test.mjs`、`scripts/v1.19.29-bridge-test.py`：Mock 下载状态、消息协议、Origin、非法 GID、URL 与本地地址拒绝。
- `.github/workflows/v1.19.29-aria2.yml`：独立 CI。

## 尚未完成的强制安全与产品阻断

1. **Native Host 正式打包安装**：Windows Chrome/Edge 需要可执行文件、真实扩展 ID、Host manifest 的 `allowed_origins` 和注册表路径。不可手填任意 ID 或使用临时签名 CRX 覆盖现有扩展。
2. **真正连接**：目前 Chrome service worker 未启用 `nativeMessaging`，也未提供 `chrome.runtime.sendNativeMessage` 的可靠适配与用户授权流程。已提交原型不代表可在图库内选用 aria2。
3. **下载目录安全**：应专门配置隔离目录，阻止路径穿越、外部写入。当前桥接不允许传递任意输出路径，但依赖 aria2 自身安全配置。
4. **SSRF/重定向/DNS rebinding**：桥接做初始地址检查，不能阻止 aria2 随后重定向到内网或 DNS 变更。正式版本需要隔离网络策略或严格的下载域名/地址限制。未经审查不得让未知网页 URL 直接进入本机 RPC。
5. **身份/隐私**：不传递 Cookie、Authorization、登录信息到 aria2；仅按用户明示开启。带签名 URL 可能含敏感 Token，禁止日志与长期审计记录完整 URL。
6. **下载状态与质量**：Provider 返回 complete 不等于取得原图；必须与 v1.19.28 质量检查、下载 ID、失败任务历史整合。
7. **性能实测**：需在 Windows Chrome 与 Edge 上测 1 / 50 / 300 张、无 Range、403/404、断线重启、下载完成实际像素，比较原生下载和 aria2 的真实速度及成功率。
8. **稳定性优先**：保留 Chrome 原生为默认，外部下载失联时用户明确同意才切回；不能自动把高清原图降级预览或同时提交两个引擎。

## 初始调度参数（需要实测）

默认同时下载 4 张、单图 4 连接、网络故障可重试 2 次；小图片优先一个连接。不得把并发提升视为实际提速证据。

## 检查结果分级

- PASS_LOCAL：纯函数/Mock 测试通过；
- PASS_CI：GitHub Actions 通过；
- PASS_BROWSER：Windows Chrome/Edge Native Host 与真实 aria2 连接通过；
- PASS_QUALITY：下载后实际文件格式、像素、完整性核对；
- RELEASE_READY：上述阶段与授权、安装/卸载/回滚审查全部完成。

资料来源：aria2 官方文档 https://aria2.github.io/manual/en/html/aria2c.html；Chrome Native Messaging https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging 。
