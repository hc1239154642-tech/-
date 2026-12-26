# JingSou KZ Native Messaging Host（Windows）

这是 Yandex KZ 首页相机的本机桥接宿主。安装器仅写入当前 Windows 用户 HKCU，不修改机器级注册表，不使用 `debugger` / CDP 权限。

## 安装

1. 在 Chrome 打开 `chrome://extensions`，找到当前实际加载的镜搜扩展，复制页面显示的 32 位扩展 ID。
2. 在 Windows PowerShell 中进入本目录，执行 `powershell -ExecutionPolicy Bypass -File .\install.ps1`。
3. 按提示粘贴扩展 ID 并再次确认。安装器会从本机 .NET 8 SDK 构建 self-contained win-x64 程序，生成包含唯一 `allowed_origins` 的 Native Messaging manifest，并回读验证 HKCU 注册。
4. 若 unpacked 扩展目录/密钥变化导致 ID 改变，必须重新运行安装器；绝不使用通配符。
5. 安装器先在同级随机 staging 目录完成 publish、manifest 读回和现有注册/安装归属预检，再以 backup 目录替换旧版本；构建失败或注册表写回失败会回滚并恢复旧安装。已有外部目录、错路径注册、Junction/reparse point 均 fail-closed，不覆盖非镜搜宿主。

卸载：执行 `powershell -ExecutionPolicy Bypass -File .\uninstall.ps1`。

## 协议和安全边界

- Chrome Native Messaging 使用 4 字节 little-endian 长度前缀 JSON；单条消息不超过 1 MiB。
- `begin → chunk* → finalize → arm → select → ack`；分块原始数据最大 192 KiB，单图最大 40 MiB。
- 每个会话都逐条核对 taskId、tabId、documentId、精确首页 URL；块序号必须连续。
- 主机独立计算 SHA-256；不一致即删除临时文件并拒绝选择。
- 临时文件默认保留 2 分钟；进程异常退出后，下次启动也会按同一 2 分钟 TTL 清理孤儿文件；成功回读后由扩展发送 ack 删除。
- 扩展在完整传输并 finalize 后、点击首页相机前发送 `arm`，宿主必须成功识别 Chrome 父进程并刷新现存 HWND 基线；无法枚举父进程/窗口时 arm 明确失败，Select 还会独立要求 `DialogArmed=true`，不得把空快照视为有效授权。UI Automation 只接受 arm 之后新出现、父进程为 Chrome 的唯一原生文件对话框；Arm 快照时已存在的窗口、未知标题、多窗口、控件歧义、父进程不匹配或超时均失败关闭。Begin 不再执行重复的过早窗口扫描，Arm 是相机点击前唯一权威 HWND 基线。
- `select` 回执只表示 UIA 已向唯一对话框发出选择动作，不代表网页 file-change、字节读回或 Yandex 服务端接受。它们必须由扩展在原 document 中分别验证。

## 验证边界

CI Windows Runner 的 Node 子进程协议测试会验证非 Chrome 父进程下 Arm 失败关闭和 Select 拒绝；只有真实 Chrome Native Messaging 父进程才能取得成功 Arm。CI 仍只能证明宿主可编译和协议自检，不证明真实 Chrome 相机点击会弹出 Windows 文件窗口。真实 Windows Chrome + Yandex KZ 测试仍是独立门禁。
