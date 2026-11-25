# JingSou｜M01—M08 每个大节点精简运行包交付契约

更新：2026-11-25。继承原始主线和本轮测试分支，不覆盖历史工件。

## 交付规则
1. 每个 M 节点单独固定**完整40位Git提交SHA**，按该提交构建，交付精简 ZIP（Chromium MV3 运行目录可直接解压加载），不用整个 Git 仓库作为插件包。
2. 运行包必须保留 manifest、后台/图库/弹窗/设置/下载所需全部 JS/CSS/HTML/图标、AI 模型 JSON 与其全部权重 shard、合法分发需携带的版权/许可证告知文档。对应资源不存在或模型不完整则构建失败。
3. 不得包含 `.git`、`.github`、`scripts/`、`docs/`、历史 ZIP/CRX/发行候选、测试报告源文件、开发缓存和 node_modules。
4. ZIP 内强制写入 `BUILD-IDENTITY.json`：来源 SHA、tree SHA、原始 manifest 版本、测试通道、TEST-ONLY 标志。ZIP 外独立给出 `BUILD-REPORT.json` 与 SHA256。
5. Mxx 测试发行以独立 `test-package/mxx-<source-sha>` 不可混淆 Git 来源归档；M(x+1) 开发分支保持独立。测试包不变更主线/稳定发行标签，也不代表实机验收。
6. 无原站点实机证据、Chrome/Edge 真实扩展运行、完整回归与独立复审通过，不得将包标为 FINAL/STABLE。大节点可提供 **最新可安装 TEST-ONLY 精简包**，但发布状态必须真实。
7. 每个 M 节点须提交六项清单：旧功能保护、新增、优化、缺陷修复、待验证风险、回归；失败定位→整改→重测，保留固定源码回退。尽可能连续转入下个 M，但失败的正式放行门禁不自动豁免。

## 当前实际自动化
现有 `scripts/build-test-package.py` 已通过 Git cat-file 从固定提交提取运行源码、生成身份与 SHA256 校验报告。新增许可证保留、TensorFlow 模型 shards 缺失阻断及其可复现打包测试。

## 真实进度（本次会话）
- 分支源码已提交 GitHub；构建器、来源测试已更新。
- 最新 CI 尚无 PASS 证据，之前集成 PR commit 的五个工作流为 failure；获取失败日志返回 404 BlobNotFound，step API 为空，因此未获得可归因的具体失败行。
- 尚未成功取得实际 GitHub 构建产出的 ZIP 及其真实 SHA256，也未在 Windows Chrome/Edge 实机安装。因此**没有可被准确称为“已交付最终插件”的 ZIP**。不可把 Git 提交/完整仓库文件/固定快照分支伪称为已验证的精简插件包。

下一阶段：CI 失败归因→构建成功并下载精简 ZIP→校验真实 SHA256→分别锁定 M01…M08 测试包→逐节点实机验收；允许源码开发阶段继续推进但不更改发布门禁。
