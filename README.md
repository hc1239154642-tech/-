# 镜搜 JingSou

Chrome / Brave / Edge Manifest V3 图片搜索、采集及设计素材辅助扩展。

**当前整理基线：R3.10（1.21.0.10）** — 源码提交 `2067875936e3105f862a5a3ab00d55e060deac66`。测试包为 `JingSou-v1.21-M01-M08-R3.10.zip`。真实站点验收尚未关闭。默认 main 仍为旧版；本分支只整理开发资产，不改变运行源码。

## 使用
解压完整测试 ZIP；打开浏览器扩展管理页，开启开发者模式，加载直接含 manifest.json 的目录。优先在独立浏览器配置中测试，原安装和配置须先备份。

主要模块：多引擎图片/关键词搜索、截图与图片输入、图集及来源证据、分组管理、高清核验、单站重搜、渐进采集、批量下载、本地 MobileNet、配置导入导出。第三方站点是否实际兼容需实机测试，不能由配置存在推断。

## 维护入口
- [开发规范](docs/DEVELOPMENT.md)
- [回归与放行](docs/REGRESSION.md)
- [永久命名规则](docs/NAMING-CONTRACT.md)
- [历史开发资产索引](docs/LEGACY-ASSETS.md)
- [历史说明与使用指南](docs/legacy/m08/README.md)（旧版本描述，只作历史参考）
- [历史实施台账](docs/legacy/m08/docs/reports/v1.21-M01-M08-implementation-ledger.md)
- [第三方许可](THIRD_PARTY_NOTICES.md)（不推定自有代码许可）

## 发布边界
只使用真实独立 ZIP；构建身份记录提交 SHA。自动化通过不等于真实站点通过。不得将旧源码改名交付。历史资料不得直接进入安装包。
