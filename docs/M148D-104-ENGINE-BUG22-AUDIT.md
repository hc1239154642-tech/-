# M148D — 104 引擎与 22 项历史 BUG 宿主验收门禁

状态：审计台账已生成；Windows Chrome 实机核销未执行。不得将静态源码覆盖率或 CI 模拟结果写成真实网站 PASS。

## 104 个正式引擎

- 源矩阵 `docs/EF-G-104-engine-rule-matrix.csv` 有且仅有 104 个正式引擎身份。
- 当前矩阵的 `liveVerified` 字段为 false：104/104 均未取得逐站实机认证。
- 新增 `docs/M148D-104-ENGINE-AND-BUG22-HOST-ACCEPTANCE.csv`，逐项列出每个正式引擎的 hostStatus=OPEN。
- 每个引擎需要分别记录入口、关键词/上传、实际文件控件、站点接收、结果路由、结果采集、分页、失败反例、恢复和图库归属证据；不能仅以页面可打开作为通过。
- 区域站点按独立 engineId 核销，不以同一品牌一个地区的结果替代其他地区。

## 原始 22 项 BUG

- 原编号沿用 `docs/EF-G-BUG22-HANDOFF.md`，不重新编号。
- 当前本地记录为 20 项 PASS、007/014 两项 PARTIAL。
- 22/22 的 Windows Chrome 宿主门禁仍为 OPEN。
- 007 旋转、014 F4 默认开启仍缺失完整历史回放材料/实机交互证据，不能提升为 PASS。
- 新增 CSV 对 22 项逐项保留 local status 与 host status 两个独立字段。

## CI 回归调度整改

- 原工作流整体超时 20 分钟，读-only 入口探测被取消后导致后续 DOM 回归与测试包构建全部跳过。
- 将整体验收 job 上限提高到 60 分钟；只读入口探测单独限制 8 分钟并保留 continue-on-error，避免一个长探测阻断后续源码/DOM 回归。
- 记录 probe outcome 到 GitHub Step Summary。非 success 明确标记 BLOCKED/INCOMPLETE，不冒充 104 引擎通过。
- 关闭同一 ref 的 push 运行互相取消，避免连续提交时把前一轮回归直接取消。

## 通过条件

1. 104 个引擎均有逐站、逐地区的实机证据，且失败反例通过。
2. 22 个历史 BUG 均有原始编号、复现输入、修复证据、回归记录和 Windows Chrome 结果。
3. 007/014 缺失的原始历史输入必须补齐；不得合成替代。
4. 每条 PASS 都必须绑定确切提交 SHA、浏览器版本、扩展版本、engineId/bugId 和回执。
5. CI 环境阻断、用户素材缺失、网站登录/验证码限制均记 BLOCKED，不得记 PASS。

本文件仅建立审计和执行门禁；没有执行任何 Windows Chrome 网站上传或宿主操作。


## 2026-12-02 宿主回执校验器 R2 加固

- 回执账本 104 个 engineId 必须与 `docs/EF-G-104-engine-rule-matrix.csv` 完全同集；22 个 bugId 必须与原始 `docs/EF-G-BUG22-HANDOFF.md` 完全同集。仅数量正确不再足够。
- 每份回执必须绑定同一份目标构建身份。校验命令必须显式提供：
  `--expected-commit <Windows Chrome 实际安装包对应的40位源码提交SHA>`
  `--expected-extension-version <实际安装的 manifest version>`
  混入其他提交或版本的回执判 FAIL，不能拼接成一个通过批次。
- 证据文件要求解析后路径唯一、SHA-256 唯一，且至少两种证据类型；时间必须是带 UTC/offset 的 ISO 时间。
- 对抗测试覆盖错误引擎 ID、错误 BUG ID、混合 commit、混合扩展版本、重复证据路径/字节、无时区时间、缺失回执和篡改 SHA。
- 上述校验器只判断证据格式和一致性，不替代 104 个网站的真实操作，也不自动把 OPEN 台账改成 PASS。
