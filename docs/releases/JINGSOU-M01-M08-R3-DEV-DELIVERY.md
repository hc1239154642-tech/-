# JingSou v1.21 M01—M08 R3｜开发版提交说明

**发布渠道：DEV / TEST-ONLY（源码开发候选，不是正式安装包）**

## 固定开发版
- 开发版 Git 分支：[dev/v1.21-m01-m08-r3-test-only](https://github.com/hc1239154642-tech/-/tree/dev/v1.21-m01-m08-r3-test-only)
- 完整源码 SHA：`118f83ccf66aec8593a7fe555a523efabe763625`
- 内容：累计 M01—M08 功能源码、R3 打包器资源闭包整改、49条回归指令及测试代码、Windows 严格备用构建入口。
- Git 快照是**开发源码**，不是已经完成构建的插件 ZIP；不得作为正式交付的精简运行包冒充安装包。

## 安装与测试交付差异
- 开发人员如能从 GitHub 拉取该固定提交，可按 Chrome/Edge 开发者模式尝试加载源目录（而非在浏览器内直接安装 Git 源码 ZIP）。此操作尚未在用户 Windows 实机通过验收。
- 正式的精简 DEV 安装包需在可执行的打包环境运行 `scripts/build-test-package.py --name jingsou-m08 --module M08 --output ...`，输出真实 ZIP 和 SHA256，核对缺失资源后再提供。不可手工删除文件伪装“精简”。
- 当 GitHub Actions 不可用，可在具备源码的 Windows 环境使用 `scripts/build-m-node-windows.ps1`；该脚本会强制回归通过后打包。不能将该脚本已存在说成已运行。

## 未通过的质量门禁
- 最近 GitHub CI 失败且无步骤记录，49条回归尚无完整 PASS 回执；
- 真实精简 ZIP、SHA256、Chrome/Edge 安装、引擎真站、独立审核尚未取得；
- GitHub Actions 具体平台阻断详见 [Issue #46](https://github.com/hc1239154642-tech/-/issues/46)；
- `main` 和 Stable 标签保持不变，PR #45 不自动合并。

## 下一动作
在能拉取固定源码的环境里执行全量回归和精简运行包打包，生成并验真实 ZIP 字节及 SHA256。只有完成该步，才给用户真正的开发版安装文件。
