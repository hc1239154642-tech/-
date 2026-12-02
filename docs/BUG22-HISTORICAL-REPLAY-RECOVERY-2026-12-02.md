# BUG-22 历史回放输入恢复记录（2026-12-02）

## 范围与边界

2026-11-30 复核时，tests/legacy-alpha3/legacy.cjs 的五个历史 JSON 输入在当前工作目录缺失，导致历史回放 1534/1539。2026-12-02 从用户个人 Library 恢复五份原始文件到临时目录 /mnt/data/legacy-recovery/。

原始 JSON 包含用户历史任务/站点运行记录；为避免公开暴露，不提交原始 JSON 到 Git 仓库。本文件仅记录文件名、大小、SHA-256 和可重复验证结果。

## 原始输入清单

| 文件 | 字节数 | SHA-256 | 原始 chain 数 |
|---|---:|---|---:|
| 2026-11-25-17-15.json | 77,805 | 43f785954ddb4ef43ca88e9d1bf00ca3848c2f39d4bc6265e81b4e687cc842b1 | 6 |
| 2026-11-25-17-38.json | 72,855 | fd3d2d8051633adf325ced571c6dedb54f503f049d70b36fb1326df670906847 | 7 |
| 下載.json | 67,673 | e33b0d0bcd105b65114d3a4404f2640af801b55b72bd1130af33ae1eff29d6a5 | 8 |
| 下載 (1).json | 100,005 | 82b78890c7a63c2a41401c475872ca36edf5703c030324b41fe7a012ff8e9655 | 21 |
| 21a182e4-e07f-4011-8ad5-fcb52d647793.json | 65,801 | fb8923671e4b582b9f375d98dacc93a82e55c1d2014f0d846da69deb3b87b7bb | 9 |

## 本轮实际复跑

- 复跑模块：当前 GitHub 检查点中的 diagnostic-bugchain.js。
- 方法：逐份读取 JSON，拆分 stage/diagnostic 事件，调用 buildReport，断言重建的 chain 数与原始 chains.length 一致。
- 结果：5/5 文件 PASS；51 条 chain；634 条 stage event；62 条 diagnostic event。
- 每个文件的重建链数与原始链数完全一致。

| 文件 | 重建 chain | stage events | diagnostics | 结果 |
|---|---:|---:|---:|---|
| 2026-11-25-17-38.json | 7 | 123 | 8 | PASS |
| 2026-11-25-17-15.json | 6 | 142 | 8 | PASS |
| 下載.json | 8 | 115 | 9 | PASS |
| 下載 (1).json | 21 | 149 | 22 | PASS |
| 21a182e4-e07f-4011-8ad5-fcb52d647793.json | 9 | 105 | 15 | PASS |

## 未声称完成的部分

- 这不是 tests/legacy-alpha3/legacy.cjs 的完整 1539 项复跑；完整套件仍为 NOT_RUN。
- 这不关闭 BUG-007/014；两项继续标记 PARTIAL，直至完整脚本通过并完成 Windows Chrome 实机验收。
- 22 项真实宿主门禁仍全部 OPEN。
- 11 月 28 日历史 1539/1539 结果和 11 月 30 日 1534/1539 缺失输入结果均保留，不覆盖历史证据。


## 完整历史回归复跑（2026-12-02，追加记录）

- 运行层级：`PASS_LOCAL`；未冒充 GitHub Actions 或 Windows Chrome 宿主验收。
- 运行环境：Linux 容器，Node.js v22.16.0；运行时取自已校验的 M151 TEST ZIP。
- 运行时身份：JingSou `4.0.0.25`，source commit `c5c3fb694cc79098ea368e4d34b9000e82190696`，source tree `88003714892629536ea383ba1b1eba9d712574fb`，202 个运行时文件。
- 输入：以上五份个人 Library 原始 JSON；五份 SHA-256 均与本文件上方清单一致，原始 JSON 未上传 Git。
- 完整历史套件：**1539 PASS / 0 FAIL / 0 BLOCKED**。包括目录、关键词路由、上传派发、排序、显示隐藏、设置导入、Shift 多选、旋转、结果路由、提交回执、重试、恢复、分页、高清证据及五份历史回放。
- 首次复跑保留的失败：1536 PASS / 3 FAIL / 0 BLOCKED。三项全部来自 `yandex-ge-images`：该条目实际 `mode=assist`，是格鲁吉亚手动入口，没有关键词模板；旧测试却把所有非反向引擎都当作可自动关键词模板，错误要求 `guard.check(...).valid=true`。
- 根因分类：**测试假设过时，不是生产引擎路由缺陷**。依据：当前正式目录将该引擎明确登记为 `mode=assist`、仅有 `home=https://yandex.com.ge/`，不声明 `template`；这与格鲁吉亚手动入口边界一致。
- 修正：`tests/legacy-alpha3/legacy.cjs` 对 `mode=assist` 单独验证：无自动关键词模板、URL 等于登记主页、HTTPS 安全、关键词路由守卫拒绝自动派发；普通 `mode=keyword` 仍执行原有三组关键词断言。没有放宽普通关键词引擎断言，也没有把手动入口伪装成自动搜索。
- 修正后重新运行：**1539 PASS / 0 FAIL / 0 BLOCKED**。保留首次失败结果，不覆盖。
- 回归测试修正 Git commit：`b1de47b52f21ea7e2031247db31f7e79c2422f6e`。
- 本地完整套件通过不关闭 BUG-007 旋转及 BUG-014 F4 的 Windows Chrome 原生交互门禁；两项仍为 `PARTIAL`，22 项宿主门禁仍 `OPEN`。
