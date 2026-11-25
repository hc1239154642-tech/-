# JingSou M01—M08 R3｜CRX 开发测试候选（Pre-release）

**当前状态：构建/发布通道源码已提交；CRX 二进制、GitHub Release 附件与本机实测尚未生成/核实。不得标记“已发布/可下载”。**

## 来源不变量
- 固定原始代码：`118f83ccf66aec8593a7fe555a523efabe763625`，分支 `dev/v1.21-m01-m08-r3-test-only`。发布脚本位于后续开发分支 `feat/v1.21-m08-landscape-materials`，**构建时从原始 SHA 拉取产品运行文件**，不以发布脚本分支的 Git SHA 冒充产品源码。
- 原始 `manifest.json` 内 `version` 仍是 `1.20.4`，此前所谓“v1.21”表示研发计划阶段名称，不能冒充已经升级的 Chrome 扩展四段数字版号。构建时 `version_name` 附带 R3 测试身份。
- 未取得曾经使用的 CRX 签名 PEM。首次生成新 PEM 只能作为**新扩展 ID 的独立测试候选**；旧配置/升级路径不能声称已兼容。

## 推荐的发布内容
- `JingSou-v1.21-M01-M08-R3-DEV-TEST-ONLY.crx` — 需本地 Chrome/Edge 实际完成 CRX3 签名，并通过 CRX3 header 自检；
- `JingSou-v1.21-M01-M08-R3-DEV-TEST-ONLY.zip` — 源码 SHA 锁定、资源校验的精简可解压运行包；
- `SHA256SUMS.txt` — 两份二进制真正的 SHA256；
- `BUILD-REPORT-CRX.json` — 版本归属、签名来源、测试范围与仍未完成的门禁。

注意：上传 CRX 到 GitHub 仅表示存储/分发；Chrome Windows 对第三方 CRX 直接安装可能有限制，开发者模式加载解压 ZIP 仍是基本可验收路线。

## 本机最短构建 + 上传（安全输入）

需 Windows PowerShell、Git、Python、Node、Chrome/Edge 和 GitHub CLI（https://cli.github.com/）；`gh auth login` 已完成且有仓库写权限。通过本文件链接下载位于 `scripts/publish-r3-crx-prerelease.ps1` 的发布脚本，保留在任意独立工作目录。

如果有**原扩展私钥**并希望保持同一个扩展 ID：

```powershell
powershell -ExecutionPolicy Bypass -File .\publish-r3-crx-prerelease.ps1 -PrivateKeyPath 'D:\Private\jingsou.pem' -Publish
```

如果**没有原 PEM**，只用于隔离测试、接受新扩展 ID：

```powershell
powershell -ExecutionPolicy Bypass -File .\publish-r3-crx-prerelease.ps1 -AllowNewKey -Publish
```

脚本默认强制运行统一 49 条自动回归和打包来源测试；回归失败应当阻断候选签名发布。仅在明确做**未验收诊断构建**时，调用者可以显式 `-SkipRegression`；此时报告必须标为 `NOT_RUN`，不允许把结果标通过。

私钥不会上传 GitHub。新建 PEM 将保存于 Windows `$HOME\.jingsou-private\`，使用者务必离线备份并控制访问。**不可将 PEM 提交 Git、上传 Release 或附到对话。**

## 发布状态与必过项
- 源码及脚本：已提交 GitHub。
- Actions：最近原始构建 Runs 无 steps、无 Artifact，属于 `NOT_RUN/BLOCKED`，不是软件回归通过。
- 49 条回归：本轮没有新的执行证据；正式预发布应提交真实回归回执。
- 精简 ZIP + CRX：未取得真实字节、SHA、下载 URL。
- Chrome/Edge 生产实机、真站、旧配置与签名升级：`NOT_TESTED`。
- Stable：**禁止宣称**。

## 验证发布成功

只有在 `gh release create` 返回 Release URL，且可在 [Releases 页面](https://github.com/hc1239154642-tech/-/releases) 看到 CRX、ZIP、SHA、报告四件附件并完成 SHA/安装核查时，才可标记“R3 CRX Pre-release 已发布”。仓库管理员权限已确认，但 GitHub connector 当前没有公开的 Release 创建/二进制上传动作，不能凭源码提交假称已产生 Release。
