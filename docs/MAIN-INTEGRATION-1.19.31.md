# 镜搜｜正式主线分版本合入记录（至 v1.19.31 RC1）

## 合入目标与验收界线

本次用户明确要求将历史整改源码从独立开发/测试分支**分版本合并到默认主线 `main`**，保留历史和回退点。已按**普通 GitHub merge commit** 分五个阶段执行；没有 force push，没有删除历史分支，没有覆盖单独维护的 GitHub Releases。

**合入主线 ≠ 稳定发行验收。** 当前 `manifest.json` 版本 `1.19.31`，其 GitHub 安装包为 `v1.19.31-rc.1` **Prerelease / TEST-ONLY**。Google Lens、Bing、Yandex、Lenso、Pinterest 等真实网页和 Chrome/Edge 安装、下载、AI 图片相关性尚需实机验收。此项未因主线合并而自动通过。

## 五阶段主线合并账本

| 阶段 | 源码节点 | 独立合入 PR | 主线合并提交 | 主要内容 |
|---|---|---|---|---|
| 1/5 | v1.19.9–v1.19.20 | [#28](https://github.com/hc1239154642-tech/-/pull/28) | [`cde4a968`](https://github.com/hc1239154642-tech/-/commit/cde4a968ab0f7026cb6f56b39507fdaa128b8a80) | 图片结果采集、Bing/Yandex、来源页追溯、原图核验 |
| 2/5 | v1.19.21–v1.19.27 | [#29](https://github.com/hc1239154642-tech/-/pull/29) | [`9eb4c401`](https://github.com/hc1239154642-tech/-/commit/9eb4c4018e1301a0deecbab01641c2d5b7186207) | 图库独立记录、原图/预览候选、下载质量和失败恢复 |
| 3/5 | v1.19.28 | [#30](https://github.com/hc1239154642-tech/-/pull/30) | [`91c3f2cf`](https://github.com/hc1239154642-tech/-/commit/91c3f2cf6d33ced339cf76988760ce8f0290af22) | 下载质量账本与持久审计 |
| 4/5 | v1.19.30 | [#32](https://github.com/hc1239154642-tech/-/pull/32) | [`b490c0ac`](https://github.com/hc1239154642-tech/-/commit/b490c0acaf4579d1fab2debb551eccfff2737f38) | 搜索分页续采、Pinterest Lens、HTML 书签分组和故障隔离 |
| 5/5 | v1.19.31 RC1 | [#33](https://github.com/hc1239154642-tech/-/pull/33) | [`dbdb476d`](https://github.com/hc1239154642-tech/-/commit/dbdb476d1ba19858fc55f2ccd7fea1df4bbf7ea5) | Google Search Guide 二次输入、AI 图片关键词、网页文字索引、本地视觉/文字双评分及发行工作流 |

## 冲突处理和保护

- 原始 `main` 在历史开发链之外另有四个提交（`4832ee60`、`6027866f`、`1d05dd8f`、`06a537ac`），维护了 README 和独立开发复盘文档。所有合并都以该真实主线为基础，不回退或重置主线。
- 前三个阶段无冲突。阶段四原 [#31](https://github.com/hc1239154642-tech/-/pull/31) 在 README 有冲突，改为**独立** `integration/v1.19.30-main`，仅撤回冲突性 README 修改后使用 [#32](https://github.com/hc1239154642-tech/-/pull/32) 合并，#31 关闭避免重复。
- 阶段五新建 `integration/v1.19.31-main`，保留主线 README 内容，使用 [#33](https://github.com/hc1239154642-tech/-/pull/33) 合入发行代码，然后在 `main` 单独更新 README 指向真实版本与验收限制。
- 原历史 PR、原 `v1.19.30` 标签、独立 `release/v1.19.31-rc1`、GitHub `v1.19.31-rc.1` 发行包以及两个临时整合分支未被删除。

## 实际核验要求

1. 从 `main` 打开 `manifest.json`，应为 `1.19.31`，Manifest V3。
2. 比对 `main` 与 `release/v1.19.31-rc1`，运行时功能文件应无意外差异；主线额外差异主要是保留的开发复盘/更新说明。
3. 通过 `.github/workflows/main-integration-regression.yml` 进行主线语法、依赖、静态审计、关键词/书签/视觉评分、续采与打包回归。GitHub Actions 的成功只表示代码级门槛通过。
4. 用 [v1.19.31 RC1 ZIP](https://github.com/hc1239154642-tech/-/releases/tag/v1.19.31-rc.1) 在独立 Chrome/Edge 配置文件完成真实网站/权限/下载/图库测试；验收报告须区分工具故障、算法能力边界和设计/业务结果。
5. 实机验收前不标为稳定商店发行，不把 TEST-ONLY 文字删除。

## 回退方式

尽量以新增 revert commit 反向撤销具体合并节点，不 reset、不 force push。**存在后续依赖时，应按 5 → 4 → 3 → 2 → 1 的反向顺序评估受影响源码及数据迁移**，具体 revert 主线 merge commit 应指定 mainline 1；回滚前保留原分支、发行包、备份及测试报告。

补充索引：[v1.19.31 RC1 发行说明](RELEASE-NOTES-1.19.31-RC1.md)、[v1.19.30 真实网站验收门槛](P0-P6-ACCEPTANCE-1.19.30.md)、[视觉评分第二轮复盘](VISUAL-ROBUSTNESS-ROUND2-1.19.30.md)。
