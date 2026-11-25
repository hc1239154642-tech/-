# JingSou R3｜Codespaces 在线生成精简运行 ZIP

**状态：云端构建脚本已提交 GitHub，尚未确认在 Codespaces 实际运行成功或产生可下载 ZIP。**

## 不需要安装 Git / Python / Node 到用户 Windows 本机

1. 登录拥有 `hc1239154642-tech/-` 私有仓库权限的 GitHub 账号。
2. 点击 [创建 Codespace（选择本开发分支）](https://github.com/codespaces/new?repo=1463885002&ref=feat%2Fv1.21-m08-landscape-materials)。若 GitHub 未自动选择分支，在创建界面选 `feat/v1.21-m08-landscape-materials`。
3. 在 Codespaces 终端粘贴：

```bash
bash scripts/online-build-r3.sh
```

默认命令只做固定源码提取、运行文件资源检查、ZIP CRC 和 SHA256；**不宣称 49 项回归已经通过**，标记 `local_regression: NOT_RUN`。输出在 Codespaces 根目录下的 `r3-runtime-out/`。

4. 在 Codespaces 左侧文件浏览器找到并右键 **Download**：
   - `r3-runtime-out/JingSou-v1.21-M01-M08-R3-TEST-ONLY.zip`
   - `r3-runtime-out/SHA256SUMS.txt`
   - `r3-runtime-out/BUILD-REPORT-R3.json`
5. 解压 ZIP 至独立目录，在 Chrome/Edge 开发者模式使用“加载已解压的扩展程序”，选择包含 `manifest.json` 的根目录。

## 严格回归和 GitHub Releases Pre-release（可选）

完整 49 项回归、来源隔离单测、包检查、输出 ZIP：

```bash
bash scripts/online-build-r3.sh --run-regression
```

如果回归全部通过，且 Codespaces 的 `gh auth status` 正常，才可主动发布预发行 ZIP：

```bash
bash scripts/online-build-r3.sh --run-regression --publish
```

- Release：`v1.21-m01-m08-r3-dev`，**Pre-release**，如同名 tag 已存在则阻断，不覆盖已有发布。
- 本脚本只生成**可解压测试运行 ZIP**，**不生成或伪装 CRX**，不上传签名 PEM。
- 包严格来自 Git Commit `118f83ccf66aec8593a7fe555a523efabe763625`；发布脚本提交位于开发分支，不修改冻结的产品源码。
- 浏览器实际读取的 manifest 数字版本仍是 **1.20.4**；`v1.21 M01—M08 R3` 为研发阶段名，不能冒称扩展 manifest 已升级。
- GitHub Actions 先前 Runner 无步骤失败，与此云端独立工作流分开。
- `--run-regression` 结果若失败必须阻断 `--publish`，不能发布为已通过。真正的 Windows Chrome/Edge 真站交互仍需实机验收。

## 如果在线打包失败

在 Codespaces 终端复制最后 30 行错误信息。失败应保留根因，不要将旧 R2 ZIP 改名成 R3；检查 `source SHA`、文件数、模型权重、ZIP SHA256、`BUILD-REPORT-R3.json` 四项证据。
