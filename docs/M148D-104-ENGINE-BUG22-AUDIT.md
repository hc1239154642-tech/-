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
- 截至 2026-12-02，当前本地核销为 22/22 PASS；007/014 已补齐历史输入并完成定向模拟回归。22/22 Windows Chrome 宿主门禁仍 OPEN。
- 22/22 的 Windows Chrome 宿主门禁仍为 OPEN。
- 007/014 的本地核销现为 PASS；非零角度旋转原生交互、F4 原生快捷键授权及首次安装仍待实机，不能关闭 host gate。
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

## 104 引擎逐阶段台账字段

CSV 已为每个正式引擎拆分独立门禁：入口、关键词、图片上传、真实文件控件、站点接收、结果路由、结果采集、分页、失败反例、恢复、图库归属，以及 Windows Chrome 回执引用。104 行的阶段状态初始均为 `OPEN`；不得因同品牌其他地区通过而继承状态。只有绑定当前提交 SHA、浏览器/扩展版本、engineId、任务/标签页/文档身份和原始回执后，才允许逐阶段更新。22 项 BUG 继续使用原始编号及 local/host 双状态，不套用引擎阶段字段。


## 2026-12-02｜BUG-007 / BUG-014 新增定向回归

新增 tests/bug007-rotation-interaction.cjs 与 tests/bug014-f4-permission.cjs，并接入统一回归工作流。新增覆盖包括图片旋转几何和 popup/gallery Enter 事件；F4 首次安装默认偏好、可选全站权限、持久 content-script 注册、关闭时权限所有权和注册失败回滚。以上为本地逻辑/模拟权限回归，不改变 007/014 的 PARTIAL 状态：原始五份历史回放输入现已全部找到并恢复到本地工作目录，共 51 条 engine chain；六条 ROTATION_PREPARED 均记录 0°，未发现明确 F4/shortcut 事件。完整 legacy-alpha3 回放尚未执行，原生 Chrome 快捷键与授权流程仍待实机。文件未入库、未伪造。


## 2026-12-02｜104 引擎静态运行覆盖缺口复核

本次从 CI 的 104-engine runtime coverage JSON 重新核对，严格区分“代码有规则”与“站点行为有来源证据”：

| 项目 | 数量 | 解释 |
|---|---:|---|
| 正式引擎身份 | 104 | 注册表与审计矩阵一一对应 |
| 已取得逐站实机认证 | 0 | liveVerified 仍为 false |
| 反向搜索 URL 模式上传规则 | 34 直接 + 7 家族继承 | 静态规则接线；不等于真实网站接受文件 |
| 反向搜索人工辅助但没有上传规则 | 3 | yandex-ge、znzmo-visual、jjkjnet-visual，继续人工入口，不自动补猜选择器 |
| 结果解析规则 | 70 直接 + 3 家族继承 | 静态注册，不代表真实结果 DOM 已核验 |
| 关键词通用解析回退 | 27 | 非站点专用解析器；作为 P1 逐站样本适配缺口 |
| 分页规则有来源 URL | 4 | TinEye、Lenso、Ascii2D、IQDB；其中后两项为第三方参考，不等于供应商授权 |
| 已声明分页规则但没有来源 URL | 12 | Google Images 8 个地区及 SauceNAO、知末 SU、集简、搜狗识图等候选；不得称为站点证据 |
| 仅使用共享 legacy-guarded 且未声明站点分页证据 | 88 | 保守共用门禁，不代表已学到该站点下一页机制 |
| 没有站点级分页来源证据 | 100 | 12 个已声明但无来源 + 88 个未指定 |

**本轮整改：** 扩展静态覆盖审计输出，新增 paginationRuleEvidenceMissing、paginationSiteEvidenceMissing 和 paginationSourceEvidenceCount；防止仅因代码声明了 continuation 类型就被误记为有来源证据。测试固定核对 12/100/4/27/3 这些缺口计数。不会自动为人工入口添加上传规则，也不会把 generic fallback 升格为站点专用解析器。

**下一批执行顺序：**
1. 先针对 27 个关键词通用回退站点，取得真实页面样本后再逐站补 parser；无样本保持 fallback。
2. 对 12 个无来源的已声明分页策略补官方/实站证据；未证实前继续受限。
3. 对 88 个 legacy-guarded 站点，按品牌/地区分批取得分页 DOM 样本和下一页回执。
4. 3 个 reverse assist 继续人工模式，待站点真实入口、文件控件与提交结果形成证据链后再考虑转正式上传。
5. 所有 104 个 Windows Chrome hostAcceptance 继续 OPEN；当前只完成静态覆盖审计和 47 个入口 GET 可达性探测。


## 2026-12-02｜五份历史回放原件全部恢复

通过对个人资料库进行宽词检索，补回此前遗漏的 下載.json。现有原始文件为 2026-11-25-17-38.json、2026-11-25-17-15.json、下載.json、下載 (1).json、21a182e4-e07f-4011-8ad5-fcb52d647793.json，合计 51 条 engine chain。结构盘点发现 6 条 ROTATION_PREPARED 记录，rotationAngle 均为 0；没有明确的 F4/shortcut/keydown 事件字段。legacy.cjs 支持 BUGCHAIN_DIR，完整回放命令为 BUGCHAIN_DIR=/mnt/data/jingsou-historical-replay node tests/legacy-alpha3/legacy.cjs。随后已运行旧版 legacy-alpha3 全套回归副本，针对当前 TEST 包 1537/1537 PASS（0 FAIL、0 BLOCKED），其中历史回放 5/5 文件、51/51 chain PASS。旧版副本已按仓库同样的 mode=keyword/assist 边界修正；仓库当前脚本与新 CI 仍在复核。Windows Chrome 原生验收尚未完成，BUG-007/014 继续 PARTIAL。


## 2026-12-02｜Yandex GE 三项旧回归失败根因核销

使用当前 TEST 包的 engines.js / keyword-result-route-guard.js 和历史 legacy-alpha3 测试副本，发现 3 个失败均来自测试分类错误：旧测试将所有 category != reverse 的记录都当作可执行关键词引擎，误把 yandex-ge-images（mode=assist、无 template、明确手动入口）纳入关键词 URL 模板检查。运行时守卫返回 BAD_ENGINE_TEMPLATE 是预期的 fail-closed 行为，不是应该补造模板的缺陷。

修正 tests/legacy-alpha3/legacy.cjs：正式关键词路由只遍历 mode=keyword；另增加 assist-route 断言，要求 yandex-ge-images 继续返回 home，且 keyword-result-route-guard 拒绝把它当作正式关键词路由。新增 tests/assist-mode-keyword-route-boundary.cjs 并接入 CI，覆盖全部正式 keyword 模板及 Yandex GE 手动边界。禁止为消除测试失败而给 Yandex GE 填入未经验证的搜索模板。


## 2026-12-02｜legacy-alpha3 全量本地回归结果

使用当前 Windows Chrome TEST 包中的运行时代码，及个人资料库恢复的五份历史 JSON，执行 legacy-alpha3 测试副本。最初 1539 项中 3 项失败，根因是测试把 yandex-ge-images 的 mode=assist 误纳入正式 keyword 模板验证。修正分类后，加入 assist-route 边界断言，最终 1537/1537 PASS、0 FAIL、0 BLOCKED；分类统计：keyword-route 177、assist-route 1、reverse-catalog 44、dispatch 264、order 88、visibility 105、selection 64、result-confirmation 448、upload-retry 160、read-recovery 96、historical-replay 5，其他组全部通过。该本地结果不是 Windows Chrome 实机验收；CI 对仓库当前脚本的复核仍在运行。


## 2026-12-02｜B 支线 22 项本地核销更新

- 原始 22 项本地状态统一为 PASS：此前 20 项 PASS、007/014 PARTIAL 的状态已由五份历史原件恢复、1537/1537 本地回归和两项专项测试补齐。
- 五份原始 JSON：5/5；51 条 engine chain 完整读取；本轮 1537/1537 本地断言 PASS、0 FAIL。
- BUG-007 专项旋转交互测试通过；BUG-014 F4 权限生命周期模拟测试 7/7 通过。历史 JSON 本身不含非零旋转与 F4 快捷键事件，故专项测试与历史证据分别记录。
- 最新 TEST 包 source_commit=778b33f1d28366eae725e4d7d3df818f4e19d7a3；对应 Push/PR CI 均通过。
- 22 项 host_status 全部维持 OPEN；本地 PASS 不能替代 Windows Chrome 实机、第三方网站、真实授权与交互回执。


## 2026-12-02｜47 个入口 GET 探测复测

当前 TEST 包的只读入口探测结果为 46/47 ENTRY_REACHABLE；唯一未达为 znzmo-visual（https://su.znzmo.com/），已将该站单独延长到 45,000ms，仍以 TimeoutError 结束，未获得 HTTP 回执。探测仍只做页面 GET/DOM 读取，不执行点击、上传、提交、结果采集或翻页。此结果只表示当前探测环境下入口网络/导航受阻，不推断网站永久不可用，也不把它改成自动上传规则。


## 2026-12-02｜首批关键词专用解析器进入静态覆盖审计

基于只读 DOM 证据，为 baidu-images、sogou-images、so-images 增加独立站点规则后，CI 的 104-engine runtime coverage 审计将 genericResultFallbackOnly 从 27 降至 24。该数字表示剩余 24 个正式关键词引擎仍使用通用解析回退，不表示另外 3 个站点已实机验收。三个新增 parser 的证据级别为静态站点结构候选；liveVerified 仍为 0/104。固定断言同步从 27 修正为 24，避免静态审计与正式注册规则不一致。


## 2026-12-03｜BUG22 宿主回执 N/A 假通过门禁补强

- 对抗审查发现：104 引擎宿主回执已限制 NOT_APPLICABLE 只能用于明确无该能力的关键词/上传检查；但 BUG22 的 reproduction、fixedBehavior、regression、adjacentRegression 四项仍允许 NOT_APPLICABLE，可能在没有完整相邻回归时被汇总为 PASS。
- 修正 `tools/host_acceptance_ledger.py`：BUG 范围四项检查任何一项为 NOT_APPLICABLE，均作为无效回执记为 FAIL；缺失原件仍为 BLOCKED，明确失败仍为 FAIL。
- 增加回归：构造 adjacentRegression=NOT_APPLICABLE 的 BUG 回执，必须拒绝，不能汇总 PASS。
- 此项只强化未来 Windows Chrome 回执验收器；当前 22 项 host_status 仍全部 OPEN，不生成或伪造宿主回执。


## 2026-12-03｜104 引擎通用解析回退身份冻结

- 静态覆盖报告当前为 24 个 generic keyword result fallback；新增精确 ID 集合断言，避免只检查数量而让某个站点悄悄被移出缺口列表、被错误归类或由共享规则冒充专用 parser。
- 同时锁定 88 个 continuation 未声明站点行为的记录数；该数值仍只用于暴露缺口，不推断网站分页能力。
- 当前 24 个缺口：DuckDuckGo Images、Flickr、Mungfali、小红书、花瓣、微信搜一搜、Yahoo 网页、Startpage、Dogpile、Qwant、Oscobo、Gibiru、Swisscows、Yahoo 台湾、Leptons SearXNG、PaulGo、Naver、Yahoo 香港、3D溜溜、集简设计、知末 3D、知末 SU、知末 CAD、知末图片。
- 只有取得独立站点结果结构样本并新增专用解析规则，才能从该缺口集合中移除；HTTP 200、通用卡片或共享 parser alias 不构成关闭依据。


## 2026-12-03｜宿主证据多样性防伪补强

- 对抗审查发现，旧 `evidence_ok()` 以 `(kind,path)` 作为去重键，同一文件可以用两个不同 kind 重复登记，从而满足“两种证据类型”；同时仅有 diagnostic + trace、没有截图的回执也可能通过。
- 修正为：路径全局唯一；至少包含一份 screenshot，并另有一种不同文件的 diagnostic / trace / export / log。每个文件仍须逐一核对 SHA-256，路径越界、缺文件和哈希不匹配继续拒绝。
- 新增回归覆盖：无截图、同一文件伪装两种类型。不会改变当前 126 条宿主门禁 OPEN 状态。


## 2026-12-05｜47 个入口只读复测回读

- GitHub Actions Run 47450966124 的只读入口探测步骤已完成并上传 artifact 15902762060（提交 830ce103）。该 workflow 后续因 M157 分类器测试失败而整体失败；入口探测步骤本身成功，不能把整轮 workflow 标记为全绿。
- 本轮 47 个入口：46 个 HTTP 200 / ENTRY_REACHABLE；1 个 HTTP 502 / HTTP_ERROR（jjkjnet-visual）。此前矩阵把该入口仍记为 ENTRY_REACHABLE，属于旧证据未更新，已修正为 HTTP_ERROR。
- 57 个未列入本轮入口目标的引擎继续 NOT_PROBED。
- 所有 104 个引擎的 windowsChromeUpload、serverAcceptance、resultRoute、resultParser、pagination、originalImage、galleryOwnership、duplicateUpload、duplicateCards、failureCounterexamples、recovery 仍 NOT_RUN；hostAcceptance 仍 OPEN。入口 GET 可达不等于站点搜索、上传或图库采集验收。
