# JingSou 当前活动验收台账｜动态 BUG 与 001–012

## 0. 唯一动态 BUG / 开发任务状态表（新会话先读）

**当前批次：** HOST-20261207，PR [#102](https://github.com/hc1239154642-tech/-/pull/102)，`fix/v4-host-feedback-20261207` → main，实机反馈起点 `c96974d8`。本区是当前唯一可执行任务状态表；后面的 001–012 及历次追加记录是验收关联和历史证据，不是另一套待办。每次会话实时查 PR HEAD / CI / Tree，不能沿用这里记录的旧 SHA 代替实时查询。

### 状态使用规则

- 开发状态：`READY` 待实现、`RUNNING` 处理中、`PATCH_READY` 已改源码未完成回归、`INTEGRATED` 已进入当前 PR、`REGRESSION_FAIL` 有具体失败证据、`VERIFIED` 所需开发回归通过、`BLOCKED` 有明确环境/权限/依赖阻断、`DEFERRED` 经授权暂缓、`CLOSED` 全部适用验收通过；各项另列自动化/CI/实机证据，不混用。
- 每个子项稳定 ID，根因相同合并，历史编号只关联不重建。新增反馈当场入表；复现后分解必要子项，修复后**直接更新原行**，不要只在文末追加“已修复”。修改源码、回归、状态及证据尽可能同一原子提交。PR HEAD/CI 的事后回读在下一次可写检查点更新原行。
- 已完成的子项从下一步执行队列排除，保留 Commit/Blob/测试/原验收证据；有新回归失败证据才能重新打开，记录 REOPEN 原因。不得把待实机当待开发，也不得把局部通过当父项关闭。
- 进度汇总按实际子项状态计算，禁止人工编造百分比；父项只在全部适用子项关闭后 CLOSED。每次新会话从 READY、REGRESSION_FAIL 或已有证据明确的剩余缺口继续；PATCH_READY/INTEGRATED 先跑回归，BLOCKED 仅在恢复条件满足时处理。无需用户重复确认。
- 反馈阶段仅记录，收到集中整改授权后连续执行。局部阻断隔离，不因此停止其他支线。不恢复旧 22 BUG；I01–I12 仍为独立最终准入。

### 当前问题与任务（2026-12-07）

| ID / 关联 | 优先级 | 整改目标 | 开发状态 | 已有实现/证据 | 下一步 / 关闭条件 |
|---|---|---|---|---|---|
| HOST-001-A / 004 | P0 | 独立上传准备与三条直接通道、同 tab 排他 | VERIFIED | 6bb3a245：Run 47747038810 CJS 323/323、B05 12/12，保留实际直接/焦点调度标签专项 | 新 HEAD 回归、真实不同引擎并发回执 |
| HOST-001-B / 004 | P0 | 焦点依赖上传隔离、队列超时/取消/恢复及诊断真实状态 | INTEGRATED | 原3直传槽+1焦点槽+同tab排他保留。新增排队90秒超时（仅尚未执行的任务）、实际执行锁不得因超时提前释放、取消/目标校验前置到焦点切换前、TR重试使用相同取消门禁；诊断独立 UPLOAD_QUEUE_TIMEOUT 不重传。V8 原生产队列6项确定性检查通过；追加既有 CJS 测试；a200e600 Run 47756249898 Step4–24 success、Step25 failure | 真实多站长队列、宿主焦点恢复；不把排队超时当网站无结果 |
| HOST-001-C / 004 | P1 | 搜索站剪贴板权限弹窗与公共无剪贴板上传优先 | INTEGRATED | Chrome121+ contentSettings.clipboard；新增可选contentSettings而非强制/clipboardRead。设置页明确授权一次后，仅当前已勾选、可见、内置HTTPS识图入口且在manifest固定域名单内设置；精确主机443、不含通配子域，保留底层block/allow，配置变化自动清理并同步，撤销按钮清除此扩展设置的clipboard规则。直接文件上传优先不变。实际策略函数替身Chrome核验allow/ask/block/精确pattern/失效清理通过；新增浏览器权限移除/新增事件重置本地opt-in、串行授权/撤销及epoch失效围栏；重新授予API权限不自动恢复旧网站规则，设置页区分可确认清除与权限缺失无法回读。实际队列替身测试14项断言通过。 | 真实Chrome权限请求、规则scope/pattern回读、切换/撤销/浏览器重启及KZ弹窗实机；不覆盖自定义站点或关键词站，未完全满足所有搜索默认允许的原反馈，不提前关闭 |
| HOST-002-A / 006/010 | P0 | TR 隐藏 input、慢加载及文档绑定 | VERIFIED | 6bb3a245：B05 12/12、CJS 323/323；精确 input 与文档双读保留 | TR 上传→CBIR→图库；KZ/其他地区真实站点 |
| HOST-002-B / 006/007 | P0 | TR 后续结果采集、重试标签生命周期、Google 首次目标异常 | INTEGRATED | 现场提供首页 button#image-search、专用页 HeaderDesktopActions-CbirButton 与 CbirLandingPage-Button、CbirPanel-FileControls、已初始化 CbirCore 隐藏 input、结果 rpt/imageview+url+cbir_id、相似图 href img_url 与 CSS background、来源标题及 Thumb-Mark。保留原直传；修复 TR 上传市场边界、专用入口不采集、相似卡解析/参考图排除、同 cbir_id 同参考图校验；来源仅在唯一同项容器中关联（容器假设待实机核验），不按顺序配对。V8 整文件语法通过；新增原生产回调定向测试（本环境缺 URL API，Node CI 已执行并通过）；Blob 193b549694c5 | 8ad1c254 Run 47754071441 Steps 4–24 success、仅最终准入失败；真实 TR 上传与分页/来源配对/任务归属、Google 首次与标签恢复仍待验证；不将 img_url 或 Thumb-Mark 当作已核验原图，不关闭父项 |
| HOST-002-C / 006/010 | P0 | KZ 新版图片页相机、共用 CBIR 上传面板与直传 | INTEGRATED | 现场 /images/ HeaderDesktopActions-CbirButton[aria-haspopup=dialog]、俄语 CbirPanel-FileControls/选择文件/粘贴按钮/Ctrl+V 提示；旧 search3 SVG 保留；新增两入口去重、歧义拒绝、已打开面板不二次点击、KZ exact input 直接通道及 legacy 冲突门禁。新增离线 Chromium 8 项，ae673e1 Run 47755003627 Step13 success，JS 整文件语法通过 | Run 47755003627 Step4–24 success、Step25 failure；实机 KZ 新旧入口、实际 input 和结果页 URL、文件接收、图库归属及权限弹窗是否消除；未将旧探针当此次现场结果 |
| HOST-003-A / 011 | P0 | 搜索即打开独立聚合页、站点状态和结果卡片 | VERIFIED | 6bb3a245：B06 51/51；原聚合、来源、类型、两槽执行通过；本次100卡/页 | 新 HEAD 大规模 DOM 及冻结图、真实渐进显示 |
| HOST-003-B / 011 | P0 | Google 定向链接预览与原生正式采集交接 | VERIFIED | 6bb3a245：B06 51/51、CJS 323/323；定向源身份绑定和持久化回执契约通过 | 新 HEAD CI；真实网站，不混同正式采集 |
| HOST-003-C / 011 | P0 | 多站并发、超过10站有界分批、失败隔离 | VERIFIED | b5d85861 Run 47750181591 CJS 323/323、B06 55/55；30站/每10站一波/共享两槽，取消终态、原身份与100卡分页；原13项定向与本次完整 CJS/DOM 已通过 | 真实多站及宿主验收；额外分页和30站安全界限保留 |
| HOST-003-D / 011 | P0 | 定向结果持久化、原任务历史回读及同群组重搜 | INTEGRATED | 原历史归档和分页保留；修复原群组恢复漏掉未写入 engineTabs 的保留重搜页：从当前 worker 归属表补齐同任务活页，保留同引擎多锚点，拒绝跨任务/跨群组及仅缓存编号认领；打开引擎页增加 owner/文档回执、任务和当前URL复核。V8 实际群组函数5项通过，原CJS 6项扩充至10项；追加焦点归属6项、V8实际函数6项通过，当前owner跨任务直接拒绝 | 新精确HEAD CI、实机重搜与保留页、重启后的文档回执；历史重搜计划已接入 HOST-004-D，定向历史管理剩余 |
| HOST-003-E / 011 | P1 | 参考图搜索及真正可下载资源 | INTEGRATED | 资源搜索与聚合页本地参考图接入原 popup 正式 reverse/keyword 页：随机令牌、session 单次交接、过期/回读检查；仅用户提交才实际搜图。聚合/收藏同源 HTTPS 图片能力入口读取并验证图片后将冻结字节交现有下载审计链，标注非原图；内联下载扩展名按 MIME；V8 16/16定向覆盖单次交接/拒绝/下载候选；新增直接HTTPS PDF（8 MiB以内、20秒读取、无凭据、禁止重定向、MIME及PDF头校验），独立文件通道复用下载账本，不走图像转换；实际生产路径6项替身API验证通过；文件未在宿主落盘核验；扩展原PDF共用下载通道至PPTX/MP4直链，严格HTTP200、MIME、有限容器证据，拒绝截断/宏路径/缺关键部件；实际生产容器函数8项合成样本通过；修复资源台漏载gallery-pixels-v3.js，聚合/历史结果及已保存采集接入来源声明图片下载，实际读取摘要、尺寸、来源地址与旧双读证据一致才允许提交，仍标记原图身份未确认；实际生产函数14项替身断言通过；本轮新增多来源直链逐项判定、URL去重、精确选中来源提交；聚合/收藏/已保存采集复用现有PDF/PPTX/MP4下载入口；封面仅归第一来源，后续独立图片直链不被无效封面阻断；下载前复核当前卡片/冻结快照及权限。实际生产函数 V8 14项定向断言通过（确定性URL及Chrome替身），hub.js/CJS完整语法检查通过；新增原CJS回归，待精确新HEAD CI及真实宿主。；本轮源码核查发现收藏归档丢弃已核验来源图片凭据、下载只读内存收藏副本；复用原catalog来源证据验证器，收藏保存/移动/回读保留完整凭据，显式更新证据不改分类与收藏日期，旧记录兼容，跨来源和伪原图证据拒绝；收藏卡复用既有来源图下载且提交前回读真实存储，仍不认定原图。V8实际生产函数19项定向断言通过（确定性URL和存储替身），catalog/hub/CJS完整语法通过；首轮未提交补丁语法检查失败（额外闭合符），修正后通过。新增原CJS反例；精确新HEAD CI/实机未验。 | 新完整 CJS/DOM、真实图片搜索与下载回执/质量验收；旧PPT、长视频、登录下载、真实资源落盘及原图资格未完成，不能把封面称原图 |
| HOST-004-A / 011 | P1 | 独立收藏、分类移动、搜索及移除 | VERIFIED | `1fba3dfa`；Run 47743119570 B06 39/39 含独立收藏保存/重开、新任务隔离；既有 schema 5/5 | 不重做基础收藏；新 HEAD 回归，Windows 实机 |
| HOST-004-B / 011 | P1 | 资源库卡片/列表、左分类、资源类型、批量管理 | INTEGRATED | daa1330b：B06 45/45、CJS 323/323；资源库已有左分类、类型、卡片/列表、批量管理及保护；本轮源码核查发现收藏归档丢弃已核验来源图片凭据、下载只读内存收藏副本；复用原catalog来源证据验证器，收藏保存/移动/回读保留完整凭据，显式更新证据不改分类与收藏日期，旧记录兼容，跨来源和伪原图证据拒绝；收藏卡复用既有来源图下载且提交前回读真实存储，仍不认定原图。V8实际生产函数19项定向断言通过（确定性URL和存储替身），catalog/hub/CJS完整语法通过；首轮未提交补丁语法检查失败（额外闭合符），修正后通过。新增原CJS反例；精确新HEAD CI/实机未验。；本轮七界面专项源码检查：通用.resource-content label优先级覆盖收藏移动端分类控件，桌面分类栏与下拉重复、搜索和勾选标签纵向；窄屏历史样式直接隐藏缩略图；固定230/210/220px网格最小值可令190px容器溢出。真实本地Chromium缩小复现夹具（实际旧/新CSS相关规则摘录，非完整扩展页面）复现上述差异，修复后桌面唯一分类入口、移动端保留分类选择与历史缩略图、标签横排及三网格无溢出；hub.js语法通过。旧历史无站点计划时增加可见禁用理由，不放宽重搜门禁。完整B06实际页面新增断言待新HEAD CI；保留既有聚合桌面方案，未获得冻结图及Windows实机验收。 | 既有基础资源库回归保留；新来源图证据接线完整CI及Windows实机 |
| HOST-004-C / 011 | P1 | 历史资源任务列表、关键词/日期筛选、打开已归档快照 | VERIFIED | `695b1975`；V8 10/10；Run 47743119570 B06 39/39 含审计历史任务列表、搜索、原快照只读重开、旧库隔离 | 不重做快照读取；新 HEAD 回归及真实宿主；重搜/删除见 HOST-004-D |
| HOST-004-D / 011 | P1 | 历史任务类型/勾选/缩略图/原任务重搜及批量删除 | INTEGRATED | 原历史事务、缩略图、批量删除已通过。新增正式/定向历史按已保存站点与原关键词恢复搜索计划，混合历史身份校验；重新读取源记录与当前规则，拒绝已变更/缺失入口或歧义修订，使用现有搜索执行器显式新任务；不覆写旧快照、不自动请求网页。V8生产计划函数13项断言通过；交叉自审发现CJS断言入口缺失并补齐；新增持久化pending再读保护；本轮七界面专项源码检查：通用.resource-content label优先级覆盖收藏移动端分类控件，桌面分类栏与下拉重复、搜索和勾选标签纵向；窄屏历史样式直接隐藏缩略图；固定230/210/220px网格最小值可令190px容器溢出。真实本地Chromium缩小复现夹具（实际旧/新CSS相关规则摘录，非完整扩展页面）复现上述差异，修复后桌面唯一分类入口、移动端保留分类选择与历史缩略图、标签横排及三网格无溢出；hub.js语法通过。旧历史无站点计划时增加可见禁用理由，不放宽重搜门禁。完整B06实际页面新增断言待新HEAD CI；保留既有聚合桌面方案，未获得冻结图及Windows实机验收。 | 新CI和真实DOM/宿主操作；定向历史新增独立勾选/日期/全部删除，worker原搜索历史队列内严格快照比较、只删除预览字段、保留同任务原生记录并防迟到回执恢复；V8实际计划函数12项通过，待全量CI及真实操作；历史重搜不把旧任务ID用作新网络执行ID |
| HOST-004-E / 011 | P1 | 网站规则列表、能力状态、详情/修订、试运行/回退 | INTEGRATED | 保留配置列表及原编辑工具；增加本站只读能力与修订详情、关键词/图片行为链版本、复用正式部署验证器与回退核验包资格判断；试运行/回退工具定位到现有单站执行入口，不自动执行。V8 11项生产详情函数断言通过（替身存储/适配器）；不将已配置/历史修订等同于实站可用；规则表操作分组、列头语义明确封面非原图；窄屏表在自身区域横向滚动，不改变规则验证/部署/回退；新增实际页面B06断言待CI。仍缺原图独立能力与站点实证，不提前关闭。；来源图核验配置与封面列独立展示，复用现有publisherImageLimit 1–3约束；配置不等于执行核验或原图认证，不放宽部署资格。新增实际B06列头断言待CI。；网站规则每站新增学习本站，诊断当前异常站点新增学习此站；复用现有学习器，不新增执行器。打开前核对当前行/任务身份、当前书签来源及持久化基线，只打开扩展学习台并传准确origin；学习台限定已加载同源网页，零候选说明、单候选预选、多候选人工选择；确认时再次校验实际网页，不自动访问网站、绑定、授予权限或执行；与原人工/图库授权交接冲突拒绝。15项V8确定性URL/参数夹具断言及完整JS语法通过，首轮补丁定位锚重复未提交，改为精确函数范围后通过；新增实际B06交接回归，待新CI/宿主。；本站交接回归出现两处夹具问题，见 HOST-QA-03；本次仅修正测试上下文，保持业务门禁，等待新CI。 | 全量 CI、真实 DOM、站点双样本验证、真实回退；规则来源匹配与正式部署权限不放宽 |
| HOST-004-F / 011 | P1 | 高级采集与诊断任务看板、失败链、重检/补采 | INTEGRATED | 6bb3a245 B06 51/51 原看板保留；72828eef 源码核查：旧诊断恢复按钮可从历史/不相关任务触发当前 pending 或失败采集。改为当前活任务 ID、关键词、原文档样本门禁，保留原恢复器；V8 提取实际生产函数11/11（固定内存样本）；完整 Node/DOM 待精确 HEAD CI；源码 Blob 1cb6cd585818；诊断恢复显示与点击统一复用实际任务身份及busy/starting/loaded/原入口disabled检查；显式可见禁用原因，历史快照标只读，保持原恢复器授权。V8实际函数固定夹具反例通过，新增B06断言待CI；失败链完整细节与导出仍待补齐。；复用当前aggregateRun及updateAggregate身份围栏，记录每站最多24条实际阶段变化、超限计数，去除重复状态/计数；历史快照无伪造阶段链；诊断详情及显式本地JSON导出只含任务/站点身份、阶段时间与数量，排除关键词、站点标题、URL、资源、错误原文，不上传、不改历史库；导出只表示请求保存且traceComplete=false。V8生产函数19项固定夹具断言通过，hub/CJS语法通过；实际B06导出拦截验证待CI，真实落盘及跨引擎完整失败链未验。；网站规则每站新增学习本站，诊断当前异常站点新增学习此站；复用现有学习器，不新增执行器。打开前核对当前行/任务身份、当前书签来源及持久化基线，只打开扩展学习台并传准确origin；学习台限定已加载同源网页，零候选说明、单候选预选、多候选人工选择；确认时再次校验实际网页，不自动访问网站、绑定、授予权限或执行；与原人工/图库授权交接冲突拒绝。15项V8确定性URL/参数夹具断言及完整JS语法通过，首轮补丁定位锚重复未提交，改为精确函数范围后通过；新增实际B06交接回归，待新CI/宿主。；本站交接回归出现两处夹具问题，见 HOST-QA-03；本次仅修正测试上下文，保持业务门禁，等待新CI。 | 新 CI；真实失败链、跨引擎诊断及补采闭环仍未完成，不关闭父项 |
| HOST-004-G / 001–003 | P1 | 学习台五阶段、八步行为链与工具分离 | INTEGRATED | 现有五阶段、录制/标记/采集、附件及正式执行器保留；新增八步左链右当前节点，独立判定理由、旧修订说明回读；切换站点/编辑JSON/目标失效清除旧判定控件，应用前绑定准确站点及已校验草稿；V8图片上传规则引用不因编辑判定降为V7。V8函数5项通过，追加CJS及响应式DOM检查；本轮修正登记V8时把{site,mode,token}包装对象传给saveWorkflowRevision以及保存后丢失scope的错误，统一抽取准确token，绑定站点/文档/试验/草稿，登记前后复核当前持久化头；实际身份函数10项通过；八步导航人工判定原来把unreviewed/uncertain/rejected等显示成已人工判定；现按真实六态及证据不足单独显示，与状态区共用标签；不改规则部署资格。窄屏审查输入、附件宽度、导航遮挡及标题换行样式修正；V8实际函数固定夹具通过；完整学习台DOM/真实宿主待验。；网站规则每站新增学习本站，诊断当前异常站点新增学习此站；复用现有学习器，不新增执行器。打开前核对当前行/任务身份、当前书签来源及持久化基线，只打开扩展学习台并传准确origin；学习台限定已加载同源网页，零候选说明、单候选预选、多候选人工选择；确认时再次校验实际网页，不自动访问网站、绑定、授予权限或执行；与原人工/图库授权交接冲突拒绝。15项V8确定性URL/参数夹具断言及完整JS语法通过，首轮补丁定位锚重复未提交，改为精确函数范围后通过；新增实际B06交接回归，待新CI/宿主。；5ccf1f37 Run47773032960 Job146473683783 实际Steps4–16、18–22、24 success；Step17 failure、Step23 skipped、Step25 failure。读取实际Job日志：tests/bml-workflow-v4-formal-dom.py:306 全页面搜索‘原图身份未确认’要求唯一，网站规则新增同名状态后命中隐藏页；局部修复限定#resources article，保持唯一性及其余原图来源/摘要/尺寸/回读断言，不弱化业务资格。新HEAD实际回归待验。；本站交接回归出现两处夹具问题，见 HOST-QA-03；本次仅修正测试上下文，保持业务门禁，等待新CI。 | 精确HEAD全量CI、真实跨页学习/双样本/执行器与冻结概念图对照，尚未验收完成 |
| HOST-004-H / 011 | P1 | 搜索与聚合两页最终布局、单主入口、封面/来源/下载 | INTEGRATED | b5d85861 B06 55/55；搜索/聚合顶部增加原正式搜图与图文入口；卡片同源可用图片下载、真实缩略图；不把下载提交当作文件完成；新增直接HTTPS PDF（8 MiB以内、20秒读取、无凭据、禁止重定向、MIME及PDF头校验），独立文件通道复用下载账本，不走图像转换；实际生产路径6项替身API验证通过；文件未在宿主落盘核验；扩展原PDF共用下载通道至PPTX/MP4直链，严格HTTP200、MIME、有限容器证据，拒绝截断/宏路径/缺关键部件；实际生产容器函数8项合成样本通过；修复资源台漏载gallery-pixels-v3.js，聚合/历史结果及已保存采集接入来源声明图片下载，实际读取摘要、尺寸、来源地址与旧双读证据一致才允许提交，仍标记原图身份未确认；实际生产函数14项替身断言通过；本轮新增多来源直链逐项判定、URL去重、精确选中来源提交；聚合/收藏/已保存采集复用现有PDF/PPTX/MP4下载入口；封面仅归第一来源，后续独立图片直链不被无效封面阻断；下载前复核当前卡片/冻结快照及权限。实际生产函数 V8 14项定向断言通过（确定性URL及Chrome替身），hub.js/CJS完整语法检查通过；新增原CJS回归，待精确新HEAD CI及真实宿主。；本轮源码核查发现收藏归档丢弃已核验来源图片凭据、下载只读内存收藏副本；复用原catalog来源证据验证器，收藏保存/移动/回读保留完整凭据，显式更新证据不改分类与收藏日期，旧记录兼容，跨来源和伪原图证据拒绝；收藏卡复用既有来源图下载且提交前回读真实存储，仍不认定原图。V8实际生产函数19项定向断言通过（确定性URL和存储替身），catalog/hub/CJS完整语法通过；首轮未提交补丁语法检查失败（额外闭合符），修正后通过。新增原CJS反例；精确新HEAD CI/实机未验。；本轮七界面专项源码检查：通用.resource-content label优先级覆盖收藏移动端分类控件，桌面分类栏与下拉重复、搜索和勾选标签纵向；窄屏历史样式直接隐藏缩略图；固定230/210/220px网格最小值可令190px容器溢出。真实本地Chromium缩小复现夹具（实际旧/新CSS相关规则摘录，非完整扩展页面）复现上述差异，修复后桌面唯一分类入口、移动端保留分类选择与历史缩略图、标签横排及三网格无溢出；hub.js语法通过。旧历史无站点计划时增加可见禁用理由，不放宽重搜门禁。完整B06实际页面新增断言待新HEAD CI；保留既有聚合桌面方案，未获得冻结图及Windows实机验收。 | 新 CI/实机，原图及大型/登录PPT、视频下载资格、七界面冻结图对照 |
| HOST-QA-01 / I11 | P0 | 完整 CI 覆盖当前开发分支 | VERIFIED | `695b1975` 修复 workflow 分支过滤；Run 47743119570 实际运行（0 skip 变为完整执行），源码保护通过，CJS 320/323，B05/B06/其他 DOM 均通过；最终失败仍存在 | 仅 CI 触发修复完成；三条回归转 HOST-QA-03；仍保留全部门禁 |
| HOST-QA-02 / I01–I12 | P0 | 七界面、真实网站、Windows Chrome、独立审查/回退/发布门禁 | BLOCKED | 本地/离线/替身证据不等于实站；当前无完整实机和独立证据 | 宿主及独立验证条件具备后统一验收；不可提前关闭 |
| HOST-QA-03 / I11 | P0 | 全量回归纠错 | INTEGRATED | 5c2066ec Run47761960443 Steps4–24 全通过、仅Step25失败。2c2c6387 Run47762533303 Step9 322/323、Step12 v4-version-identity.py、Step25失败；实际日志定位两处旧manifest精确权限集合缺少新可选contentSettings。更新明确许可契约，仍强制其他权限及manifest字段完全一致，新增不得成为强制权限和唯一性断言；bc5bec43 Run47763263319 Steps4–24 全通过，仅Step25实机准入失败。；4d326830 Run47764896988 实际 Steps4–24 success（含原生历史事务、下载回读及TEST构建），Step25 failure；旧原生历史fixture超时不是当前阻断。；ebd4ceec Run47766596713 Job146453082159 实际 Steps4–24 success，含新增多来源下载回归、TEST构建，Step25 failure；新HEAD待回归。；b11e75d7 Run47768123953 Steps4–24 success、Step25 failure；52206022 Run47770609674 Job146465915915 Steps4–24 success、Step25 failure；本轮新增布局专项回归待新HEAD。；721cf781 Run47771356268 Job146468338208 Steps4–24 success（含新增UI-01–04实际B06回归）、Step25 failure；0df2b74b Run47771447245 尚运行。新源码V8 23项定向断言及JS语法通过；完整CI待新HEAD。；0df2b74b Run47771447245 Job146470159698 Steps4–24 success、Step25 failure；f9dc43bf Run47772170066 Job146471546765 实际Steps4–16 success（含B06网站规则/诊断布局），其余仍运行；新源码V8 19项定向断言通过及JS语法通过，完整CI未验。；f9dc43bf Run47772170066 Steps4–24 success、Step25 failure；5ccf1f37 Run47773032960 Job146473683783 实际Steps4–16、18–22、24 success；Step17 failure、Step23 skipped、Step25 failure。读取实际Job日志：tests/bml-workflow-v4-formal-dom.py:306 全页面搜索‘原图身份未确认’要求唯一，网站规则新增同名状态后命中隐藏页；局部修复限定#resources article，保持唯一性及其余原图来源/摘要/尺寸/回读断言，不弱化业务资格。新HEAD实际回归待验。 既有回归保留；本轮修复已接线但未复验，不能继承VERIFIED。；f1e1967c Run47773951712 Job146476645363 Steps4–8、10–13、15–22、24 success，Step9 CJS failure（manual-candidate-binding-boundary.cjs:25，ReferenceError resourceSiteScope），Step14 B06 failure（bookmark-browser-hub-dom.py:170 等待siteLearningTabs超时），Step23 skipped，Step25 failure。上轮Step17已恢复通过。CJS独立bind夹具补新增上下文null，新增异源、无效范围拒绝，V8实际bind前缀复现旧ReferenceError及4个修正后拒绝断言通过（共5项）。B06前半有未持久化规则/资源内存注入，后半恢复真实持久化基线并用原library校验器初始化，新增过期持久化拒绝与正常交接、错误状态输出；原超时日志未包含状态，旧夹具基线不一致为待复验根因，不能预称已通过。业务源码及授权围栏不改，新完整CI待执行。 | 精确HEAD完整CI复验；真实Chrome授权与独立实机准入仍阻断 |

### 七界面独立整改与视觉验收视图（当前活动，不能隐藏在功能进度中）

以下 UI-01—07 是同一动态台账内对既有 HOST 子项的**视觉/交互验收子条件**，不是另建源码任务或复活旧 BUG。每个界面独立记录视觉状态、偏差及实机证据，原 HOST 行仍承担源码实现与功能回归。统计分别显示开发任务 22 项与七界面验收 7 项，禁止混合计数；没有冻结参考图和精确安装包实际截图及交互核验，不得标记视觉 PASS。当前 7/7 均未取得最终视觉验收证据，非断言七页均有已复现的布局缺陷。

| 界面验收 ID / 关联原任务 | 界面 | 独立整改检查项（以冻结契约为准） | 当前视觉状态 | 现有证据及下一步 |
|---|---|---|---|---|
| UI-01 / HOST-004-H、003-A | 资源搜索 | 左书签树与筛选/勾选；右关键词/以图搜图、站点原生/定向状态；单一主搜索入口；普通模式不暴露调试/研发交接控件；搜索后立即进入聚合 | PARTIAL | hub.html 已有搜索面板与相关控件；Run 47768123953 Step14 通过；逐项核对实际显示、尺寸间距与桌面/窄屏截图；搜索入口列表网格最小宽度修复，缩小Chromium夹具通过，实际搜索页布局待验。 |
| UI-02 / HOST-003-A–E、004-H | 聚合结果（已确认，禁止重新设计） | 顶部搜索及参考图、七类筛选、来源/排序/卡片列表、卡片封面标题来源及操作、各站实时状态、同群组重搜及历史交接；最终布局必须与已确认参考一致 | PARTIAL | hub.html 已有聚合面板及分类/来源/排序/分页/卡片控件，Step14 通过；保留既定设计，核对实际卡片、渐进状态与下载能力，不用新概念示意替代；仅修复窄容器卡片网格溢出，保留原已确认桌面布局；冻结原图、整页截图及操作仍未验。 |
| UI-03 / HOST-004-A/B、003-E | 资源库 | 左个人分类含未分类，右检索/类型、卡片列表、来源日期，分类移动、批量选择/移除；与新搜索隔离 | PARTIAL | 原收藏、列表、选择及移动回归通过；本 HEAD 新来源凭据 CJS/DOM 已通过；待实际视觉与跨窗口操作；桌面分类入口重复及检索/选择控件纵排根因已修，缩小Chromium夹具前后对照通过；完整B06/实际宿主待验。 |
| UI-04 / HOST-004-C/D | 历史资源 | 搜索、日期、类型、勾选，缩略图/关键词或图片/站点/计数，原任务打开、重搜、详情，已选/7/15/30天/全部删除；防止新旧任务混淆 | PARTIAL | 现有历史控件与 Step21 原生事务通过；逐项实际截图与操作确认；窄屏保留缩略图或资源占位，操作区独立换行；旧记录无站点计划显示禁用理由，缩小Chromium夹具验证缩略图不再隐藏；完整B06/实际宿主待验。 |
| UI-05 / HOST-004-E | 网站规则 | 站点搜索与状态筛选，规则列表、详情/修订、试运行、学习台、版本回退；搜索/采集/分页/原图独立能力状态；禁用理由 | PARTIAL | hub.html 有规则列表与状态控件；现有回归非完整视觉验收；核对状态、实际布局和交接；规则操作分组、封面与原图区分、窄屏表滚动已修改源码；新增B06断言尚未执行，仍NOT_RUN（新布局），保留原配置列表回归。；f9dc43bf实际B06 Step14通过，上一轮新布局取得局部证据；来源图核验配置与封面列独立展示，复用现有publisherImageLimit 1–3约束；配置不等于执行核验或原图认证，不放宽部署资格。新增实际B06列头断言待CI。；网站规则每站新增学习本站，诊断当前异常站点新增学习此站；复用现有学习器，不新增执行器。打开前核对当前行/任务身份、当前书签来源及持久化基线，只打开扩展学习台并传准确origin；学习台限定已加载同源网页，零候选说明、单候选预选、多候选人工选择；确认时再次校验实际网页，不自动访问网站、绑定、授予权限或执行；与原人工/图库授权交接冲突拒绝。15项V8确定性URL/参数夹具断言及完整JS语法通过，首轮补丁定位锚重复未提交，改为精确函数范围后通过；新增实际B06交接回归，待新CI/宿主。；本站交接B06新断言未通过，修正基线夹具后待复验；原局部证据保留，不升为PASS。 |
| UI-06 / HOST-004-F | 高级采集与诊断 | 运行/成功/异常统计、任务进度、失败链细节、重检/补采/学习/导出；高级工具集中，普通模式不混杂 | PARTIAL | hub.html 有诊断任务区与恢复控件；旧回归保留；实际失败链、数据状态及布局未验；恢复入口状态与可见理由已修改，历史只读语义明确；V8实际函数反例通过，局部交互状态PARTIAL；完整页面、失败链和导出及真实宿主待验。；复用当前aggregateRun及updateAggregate身份围栏，记录每站最多24条实际阶段变化、超限计数，去除重复状态/计数；历史快照无伪造阶段链；诊断详情及显式本地JSON导出只含任务/站点身份、阶段时间与数量，排除关键词、站点标题、URL、资源、错误原文，不上传、不改历史库；导出只表示请求保存且traceComplete=false。V8生产函数19项固定夹具断言通过，hub/CJS语法通过；实际B06导出拦截验证待CI，真实落盘及跨引擎完整失败链未验。；5ccf1f37 B06 Step14通过，有限诊断导出局部回归已验；网站规则每站新增学习本站，诊断当前异常站点新增学习此站；复用现有学习器，不新增执行器。打开前核对当前行/任务身份、当前书签来源及持久化基线，只打开扩展学习台并传准确origin；学习台限定已加载同源网页，零候选说明、单候选预选、多候选人工选择；确认时再次校验实际网页，不自动访问网站、绑定、授予权限或执行；与原人工/图库授权交接冲突拒绝。15项V8确定性URL/参数夹具断言及完整JS语法通过，首轮补丁定位锚重复未提交，改为精确函数范围后通过；新增实际B06交接回归，待新CI/宿主。；本站交接B06新断言未通过，修正基线夹具后待复验；原局部证据保留，不升为PASS。 |
| UI-07 / HOST-004-G、001–003 | 学习台、录制器、标记笔 | 五阶段流程，左八步行为链、右当前节点，录制器/标记笔/采集器/附件；草稿、试运行、审核部署；原 BUG-001 十项及 002/003 跨页交接见下方 | PARTIAL | learner.html 已有八步列表、录制/标记及附件控件，Step16/17 通过；不以控件存在核销视觉；逐项截图/操作复核；八步人工判定状态纠正并统一状态区；V8实际函数反例通过，局部交互状态PARTIAL；窄屏导航/控件布局已改，新增DOM断言尚未执行，原十项及002/003不核销。；网站规则每站新增学习本站，诊断当前异常站点新增学习此站；复用现有学习器，不新增执行器。打开前核对当前行/任务身份、当前书签来源及持久化基线，只打开扩展学习台并传准确origin；学习台限定已加载同源网页，零候选说明、单候选预选、多候选人工选择；确认时再次校验实际网页，不自动访问网站、绑定、授予权限或执行；与原人工/图库授权交接冲突拒绝。15项V8确定性URL/参数夹具断言及完整JS语法通过，首轮补丁定位锚重复未提交，改为精确函数范围后通过；新增实际B06交接回归，待新CI/宿主。；本站交接B06新断言未通过，修正基线夹具后待复验；原局部证据保留，不升为PASS。 |

**UI-07 原 BUG-001 十项独立验收条件（关联原编号，不恢复旧执行队列）：** 001-01 空白与异常纵向色块；001-02 人工标记/修正重复；001-03 重复说明；001-04 按钮零散与主次；001-05 布局与操作顺序；001-06 录制/标记/采样/人工经验/规则管理混杂；001-07 禁用理由；001-08 文字、输入、按钮尺寸间距；001-09 调试功能暴露；001-10 用户附件。另核对 BUG-002/003 工具栏遮挡、录制与标记分离、只读与人工操作边界、成果交接。现有五阶段、折叠、附件等源码和回归证据继承，不重复实现；每项尚待最终截图与交互对照，不整体标记已验收。

**其他 UI 关联：** 主面板及图库不属于冻结七页，仍须保留历史 005 空状态、尺寸语义、筛选和批量操作验收，以及 I03/I04/I07 主面板/图库/统一引擎界面门禁；不得因七页统计而遗忘。未找到当前 Git 树中的已确认概念图原始文件（图像资产仅见图标等），故冻结图像级对照证据缺失，文字契约仍有效；不新画替代图，不声称截图对照通过。能取得原图与实际宿主时补原图引用及逐页截图；在此之前继续源码与离线布局检查，不因最终宿主阻断而停止可执行任务。

**反模式根因及防复发证据：** 原界面契约保留在历史段落，功能任务统计未对独立验收全集做集合差分，导致看板漏项。通用 Skill V1.9.5 K2.2 / ANTI-START-18（[提交 817db2ef](https://github.com/hc1239154642-tech/-software-development-audit-skills/commit/817db2ef168281d6188b9a69409a986d551be0a3)；权威 main 最新 `df6c912e457ec11fd55c335fe40d9c6684a1af9f`）。实际提取本项目 `b7e2e689f2f4a8a5646fe28dcd4c6745dcbd4a8a` 冻结七界面文字契约与第0节 UI 行，V8 运行该 Skill 新增的真实检查函数：7/7 ID 映射齐全、7 NOT_RUN，基于台账生成的展示数据结构通过；删去全部七界面展示行的故障注入精确报出 UI-01—07 七项 missing dashboard。此为文字契约及数据结构检查，不是实际界面截图/宿主验收，也未检查全部项目其他验收维度；本轮不改运行源码。开工与进度生成时按 K2.2 对全部适用维度核对，不重复统计。

**看板要求：** 每次展示进度，必须独立显示 UI-01—07，逐页标明源码功能状态（引用 HOST）、视觉/交互状态和已确认参考一致性。验收状态 NOT_RUN / FAIL / PARTIAL / PASS / BLOCKED 按实际证据更新；只有实际发现偏差才登记为相应 HOST 的新整改子项并保留根因，避免重复开发。七页最终 PASS 仍须满足 HOST-QA-02 / I01–I12 对应门禁，不能仅凭 DOM 通过。

**本轮最新精确回读：** `f1e1967c141ff735e35715d3584acb91a42085c9` Tree `aec3576072274e93c3511a6fb2c799de57278354`，[Run47773951712](https://github.com/hc1239154642-tech/-/actions/runs/47773951712)。f1e1967c Run47773951712 Job146476645363 Steps4–8、10–13、15–22、24 success，Step9 CJS failure（manual-candidate-binding-boundary.cjs:25，ReferenceError resourceSiteScope），Step14 B06 failure（bookmark-browser-hub-dom.py:170 等待siteLearningTabs超时），Step23 skipped，Step25 failure。上轮Step17已恢复通过。CJS独立bind夹具补新增上下文null，新增异源、无效范围拒绝，V8实际bind前缀复现旧ReferenceError及4个修正后拒绝断言通过（共5项）。B06前半有未持久化规则/资源内存注入，后半恢复真实持久化基线并用原library校验器初始化，新增过期持久化拒绝与正常交接、错误状态输出；原超时日志未包含状态，旧夹具基线不一致为待复验根因，不能预称已通过。业务源码及授权围栏不改，新完整CI待执行。 Skill V1.9.5 K2.1/K2.2、ANTI-START-07/11/17/18、ANTI-FAIL-10/13/15、ANTI-DELIVERY-01/13，SELF_REVIEW；无业务源码变化，无中间安装包。

**进入下一轮集中实机测试的收束条件（关联 HOST-QA-02/03，不另建开发任务）：** 用户询问还有几轮可测试。当前先消除上述真实回归，目标再完成一次精确HEAD全量CJS/DOM/离线宿主及TEST构建，审阅所有未完成项、确认没有新增可复现P0/P1阻断后冻结测试源码。若完整CI Steps4–24通过、构建与Commit/Tree/Manifest/逐文件哈希一致、测试风险与恢复/回退说明清楚，则可进行统一的下一轮私有HOST-TEST（须实际可安装ZIP及七界面/原BUG-001十项和002/003、上传并发/Google/Yandex TR/KZ、聚合/历史重搜/下载、学习器八步与原规则回退的测试清单；不把现场待验证项当已通过）。目标1–2个剩余开发收束/测试准备轮次为估计，不是已完成承诺；如有新真实失败，按证据处理，不无限扩展非阻断功能。Step25 I01–I12、原确认参考图/真实Chrome/独立审查及分发许可仍是正式发布独立门禁，不能要求先获得尚需安装包才能取得的Windows证据才允许私有测试。现有HOST-TEST旧包不是当前源码产物，不发布新包、不合并。

**上一轮精确回读：** `f9dc43bf8b9e627e8772fcdaa8a1e868801234fe` [Run47772170066](https://github.com/hc1239154642-tech/-/actions/runs/47772170066) Steps4–24 success、Step25 failure。当前读取 HEAD `5ccf1f37abc1fa6c3a0afc8dcfc5bf283922cca8` Tree `af22597c5c8cb69599a49a26694cdd7b22868aad`；5ccf1f37 Run47773032960 Job146473683783 实际Steps4–16、18–22、24 success；Step17 failure、Step23 skipped、Step25 failure。读取实际Job日志：tests/bml-workflow-v4-formal-dom.py:306 全页面搜索‘原图身份未确认’要求唯一，网站规则新增同名状态后命中隐藏页；局部修复限定#resources article，保持唯一性及其余原图来源/摘要/尺寸/回读断言，不弱化业务资格。新HEAD实际回归待验。 本轮先修复实际失败范围，再补齐UI-05–07本站学习交接，15项V8固定夹具断言、JS语法通过，新增DOM未执行；HOST-QA-03因新回归待验由VERIFIED回到INTEGRATED。Skill V1.9.5 K2.1/K2.2，ANTI-START-07/11/17/18、ANTI-FAIL-10/13/15、ANTI-DELIVERY-01/13；SELF_REVIEW；七界面原图/Windows/独立验收未关闭，不生成中间包。

**上一轮精确回读：** `0df2b74b0b4ac24bee27430e14eb43b5d6345386` Tree `7e61b7e0d3594f3858c2f3b47218b623f6db59b3`，[Run47771447245](https://github.com/hc1239154642-tech/-/actions/runs/47771447245) Job146470159698 Steps4–24 success、Step25 failure。当前读取 HEAD `f9dc43bf8b9e627e8772fcdaa8a1e868801234fe` Tree `3bc31253ad3036048315752a1aa5d3f893c4a0ec`，[Run47772170066](https://github.com/hc1239154642-tech/-/actions/runs/47772170066) Job146471546765 实际Steps4–16 success，其余仍运行。UI-05前次B06已通过，七界面均有局部证据；本轮补齐独立来源图配置显示及资源任务有限阶段记录/只读导出。V8 19项固定夹具断言及JS语法通过，新增DOM尚未执行；Skill V1.9.5 K2.1/K2.2、ANTI-START-07/11/17/18、ANTI-FAIL-10/13/15、ANTI-DELIVERY-01/13，SELF_REVIEW，保留22 HOST及7 UI条件，不生成中间包，不核销Windows/真实站点/独立审查/冻结图。

**上一轮精确回读：** `721cf7816655d9f570ce9f8be78ba793a30aa9d0` Tree `f322340858b4b3d7d6bf149b89214f95026afa3b`，[Run 47771356268](https://github.com/hc1239154642-tech/-/actions/runs/47771356268) Job146468338208 Steps4–24 success、Step25 failure；当前读取 HEAD `0df2b74b0b4ac24bee27430e14eb43b5d6345386` Tree `7e61b7e0d3594f3858c2f3b47218b623f6db59b3`，Run47771447245仍运行，未预写通过。当前集中批次UI-05–07源码局部整改，实际生产函数V8固定夹具23项断言通过，hub/learner/CJS语法通过；新增Python DOM未在本轮执行。Skill V1.9.5 K2.1/K2.2，ANTI-START-07/11/17/18、ANTI-FAIL-10/13/15、ANTI-DELIVERY-01/13；SELF_REVIEW，独立/Windows/冻结图未验。保留全部七页与22 HOST任务，未新增安装包。

**上一轮精确回读：** `52206022e7427e0ab8ca0957ffc4daaa8cb00504`，Tree `25d1265c55393eabe16f03a4dcc78ba99f16d786`，[Run 47770609674](https://github.com/hc1239154642-tech/-/actions/runs/47770609674) Job146465915915 Steps4–24 success、Step25 failure。Skill V1.9.5 K2.1/K2.2，ANTI-START-07/11/17/18、ANTI-FAIL-10/13/15、ANTI-DELIVERY-01/13；本轮七页契约原ID保留，UI-01–04局部样式证据，UI-05–07最终视觉仍NOT_RUN；各UI非正式PASS。原22个HOST开发项不重复计数。第一轮源码根因及第二轮缩小Chromium前后差分完成局部证据，SELF_REVIEW；完整实际页面及第三轮独立/宿主未验，不打中间包。

**上一轮精确回读：** `b11e75d7ba919c7875b54ea5175ed9a41a81a14e`，Tree `165fea9dad945b3cd030868005caf2fbafd5342e`，[Run 47768123953](https://github.com/hc1239154642-tech/-/actions/runs/47768123953) Job146457946476，Steps4–24 success、Step25 failure；本轮仅纠正台账和看板遗漏，未改运行源码；新增七界面独立验收视图，不与22项源码任务重复计数。视觉及宿主未验；无中间包。

**上一轮精确回读：** `ebd4ceec83305aafc3c352c7414334300df82f40`，Tree `873f513824c25a7c7381401c5b8a5405255ab075`，[Run 47766596713](https://github.com/hc1239154642-tech/-/actions/runs/47766596713) Job146453082159，Steps4–24 success（含完整CJS/DOM、原生事务、TEST构建），Step25 failure。旧多来源补丁CI通过，不重做；本轮处理收藏证据丢失与跨窗口过期收藏，保留原分类/日期；Skill V1.9.4 K2.1，ANTI-START-07/11/17、ANTI-FAIL-10/13、ANTI-DELIVERY-13。原HOST-004-B新增接线后回到INTEGRATED，非否定基础收藏已验证结果。SELF_REVIEW；Windows、真实站点、独立审查 NOT_RUN；无中间安装包。

**上一轮精确回读：** `4d3268305843ce0ccd7b2fd11f3f3fb3e5464a05`，Tree `9d2213c061e518317fe8f7fec029b08f93ab6b46`，Run [47764896988](https://github.com/hc1239154642-tech/-/actions/runs/47764896988)，Job 146449024247 已实际执行，Steps4–24 success、Step25 failure。原生历史与TEST构建已经通过；真实宿主与语义准入仍阻断。下方旧Run为历史证据。当前源码改动以新提交实际HEAD/CI为准。Skill V1.9.4 `d73d75cd48c5a71240231b995fb39a29d26039e6`，ANTI-START-01/05/07/11/15/17、ANTI-FAIL-10/13、ANTI-DELIVERY-01/13；原行更新 HOST-003-E/004-H/QA-03，NEW_ANTI_PATTERN=NONE。无中间安装包；SELF_REVIEW，独立审查及Windows/真实网站 NOT_RUN。

**历史核验口径：** 上一精确 HEAD `b5d85861bd1af761b581ebe305ae26683d620510`，Run [47750181591](https://github.com/hc1239154642-tech/-/actions/runs/47750181591)，merge checkout `2759ff2132b1674824fea6b0c447e36d2b1e169d`，Job 146400987263，Artifact 16029882878，SHA256 7c28424e9eee3f3baa1fa3f0e523416b9dad1aaa30b5f23b6959345de1657e16。实际 CJS 323/323、B05 12/12、B06 55/55；Step21 原生历史测试入口等待 NATIVE 标记超时120秒，源码核查发现 fixture HTML 未加载 catalog 必需的 identity.js，补齐脚本及初始化诊断并等待新 CI 实证；Step22通过、Step23 TEST构建跳过、Step25 I01–I12 STATUS_NOT_PASS。不是完整通过。本次接通原正式搜图/图文搜索参考图单次会话交接、同源 HTTPS 图片冻结字节经原下载链、数据 URL 文件扩展名按 MIME、历史缩略图，新增实际生产函数定向 V8 16/16（固定 URL 与 API 替身，不是完整 Node 或浏览器验收），新增原有 CJS/DOM 反例；语法检查通过。参考图交接上限5 MiB、有效期120秒、使用后清除；实际搜索仍需用户在正式搜图页选择引擎提交，不是资源站内原生图文搜索；下载封面/图片不冒称原图，不把浏览器接受当成功落盘。未完成真实外站、Windows、独立审查、七界面最终一致性及非图片下载。无中间安装包。

**补充实证：** `72828eefd25762f19cd891a3b95ec9d94b0cd081` Run [47751559360](https://github.com/hc1239154642-tech/-/actions/runs/47751559360)，Job 146405318186，Steps 4–24 全部 success，Step25 failure；原生历史夹具已通过，不能继续以旧超时为阻断。`58a79297` 的诊断身份修复已进入 PR，Run 47752123194 尚未确认。用户新增 TR 双入口反馈已合入 HOST-002-B 原行；静态代码支持专用上传页和普通入口候选，不能凭 URL 或截图断言首页上传成功。Skill 预检命中 ANTI-START-05/07/11/14/17：不逐节点确认、复用原恢复器、同批源码/测试/pin/台账原子提交；NEW_ANTI_PATTERN=NONE。

**新增现场整改证据：** 前一 Run 47752123194 已结束，仅 Step25 最终准入失败。TR 本轮原生产回调测试在 V8 工具环境因 URL API 缺失不能执行，改由现有 Node CI 运行；两份整文件语法通过。容器 DNS 无法拉取 Git，使用 Git 原子 Tree/Commit 接口并回读。原选择器与同文档上传锁不重做。反模式预检 V1.9.3 ANTI-START-05/07/11/14/17；NEW_ANTI_PATTERN=NONE。

**KZ 现场收口检查点：** 8ad1c254 Run 47754071441 已完成，Step4–24 success、Step25 failure。新增 KZ 8 项离线测试，精确源码与测试 pin 原子更新；当前未执行本地 Chromium，等待该提交对应 CI。保留历史首页默认入口，不将未验证的 /images/ 强制替换全部路径。权限单列 HOST-001-C，不提前扩大 manifest 权限。

**上传队列收口检查点：** ae673e1 Run 47755003627 Step4–24 success、Step25 failure。本轮队列V8 6项通过；完整CJS/DOM和真实焦点待验。90秒是本轮保守排队阈值，不是文件传输或网站结果超时；不提前释放已执行动作的锁。Skill V1.9.3 ANTI-START-01/05/07/11/14/17；NEW_ANTI_PATTERN=NONE。

**原群组检查点：** 定位到失败后保留的反向搜索页面可能未进入 engineTabs，旧恢复器忽略此类有效锚点；复用现有归属表而非新建群组管理器。群组不存在时才允许重建，存在身份歧义则拒绝。V8 5项，CJS 10项待 CI；未测试真实 Chrome 群组。Skill ANTI-START-05/07/11/14/17。

**历史重搜检查点：** 正式与定向历史均新增按历史生成重搜计划，不复制旧执行器、不自动重放POST或旧任务ID。历史来源匹配当前原生搜索URL或定向来源，旧快照保持不变。V8实际函数13项通过；DOM/宿主待验。

**交叉自审检查点：** 原队列 a200e600 对应全量 CI 47756249898 Steps4–24 success、Step25 failure。原群组和历史新功能仍待对应 CI；本轮补 CJS 断言导入、焦点实际生产函数6项、跨任务owner和历史待恢复记录重读。内部源码/测试/pin/台账更新，无需用户确认，无安装包。

**全量回归纠错：** 47756700743 Step9 失败（gallery-patch6-behavior、main-v4-engine-open-publisher-joint：旧 VM 未注入新增 owner/回执依赖）；47756946890 新增 m147-bookmark-site-search-selection 旧共享计划入口契约失配、B06 历史按钮 locator 严格模式二义性、历史断言导入缺失（后者7258a129已补）。本轮恢复共享 makePlanForSelection 入口契约、完善真实生产函数 VM 依赖、将旧 DOM 操作绑定“打开结果”语义而非任意按钮。未降低验收门禁；精确HEAD全量CI待复验。

**本轮交叉整改检查点：** 5ff601e0 CJS已清零；B06日志明确历史按钮互相覆盖（非locator误判），修布局并加几何断言。网站规则只读证据11项定向函数通过；沿用正式执行、双页面核验和回退包规则，不重新实现。Skill V1.9.3 ANTI-START-07/11/17。新完整CI未运行完毕，不宣称实机通过。

**学习台检查点：** 复用原正式校验器与五阶段控件，修复草稿切换时旧八步判定残留、判定理由与说明混用及V8版本降级；八步节点视图仅切换展示，不执行网站。5项身份断言通过；新增离线桌面/窄屏布局测试待CI；未验证实机或独立审查。

**定向历史检查点：** 独立批量删除使用既有 worker 搜索历史队列，保留普通历史、正式资源归档、收藏；精确比较原快照，删除后记录不含链接的 tombstone，迟到回执不得恢复。12项V8生产计划断言通过；完整CI、真实浏览器操作待验。8a59072c上一回归Steps4–24成功，仅实机准入失败。

**回归纠错检查点：** 47759900096/47760296897 已完成，Step9代码回归失败与Step25准入失败分离；旧 VM 缺 dataset、addEventListener、querySelectorAll，历史源码切片边界被新顶层事件绑定/函数位置影响。修正夹具、恢复边界并实际执行八节点生产渲染（替身DOM），未执行完整Node测试；容器实测 git ls-remote DNS 无法解析 github.com，使用GitHub连接器和CI。ANTI-FAIL-06/13/15、ANTI-START-17。

**PDF下载检查点：** 只支持首个可见来源的直接HTTPS .pdf，不把封面或文章页伪装成文件；8 MiB/20秒为本轮保守限制，不支持登录、重定向或大文件。MIME+文件头核验不是完整PDF结构验证，Chrome接受ID不等于落盘；审计未确认单独呈现。复用现有IDB下载账本。6项实际生产路径替身API检查通过，Node/实机未验；PPT、视频、原图继续保留未完成。

**回归定位检查点：** 705723fd Run47761160391 CJS仅剩 bml-site-workflow-ui.cjs，另3文件通过。原夹具document.createElement为所有元素重写click，破坏新增节点导航事件；改为仅导出a覆盖click，其他元素保持真实事件模拟。定向2项通过；全量报告失败时输出最后4000字符，保留原CI门禁；未声称CJS清零。当前容器实际 git ls-remote 失败 Could not resolve host: github.com，完整Node仍依赖CI。

**剪贴板权限检查点：** 官方接口 https://developer.chrome.com/docs/extensions/reference/api/contentSettings 与 /reference/api/permissions；高级剪贴板为整站权限非仅图片。可选权限由用户主动开启，已选内置反搜域名同步且阻止策略保留。实际策略函数替身测试通过，Node/真实浏览器未验。默认无全局规则；旧直传链不变。当前候选、自定义、普通关键词站不自动授权。

**权限回归检查点：** 47761960443 Step4–24已通过；47762533303完整日志指出v4-n01-n06.cjs与v4-version-identity.py精确可选权限列表与新增contentSettings冲突。仅更新这项已登记的可选权限契约，保留原全部字段对比，增加强制权限拒绝和唯一性。未降低安全门禁。实际容器 git ls-remote 已返回 Could not resolve host: github.com，Node完整回归走CI。ANTI-FAIL-06/13/15。

**V8登记交接检查点：** 实际源码发现历史修订编辑器保存以{site,mode,token}为基准，而V8登记路径直接将包装对象传入只接受token的saveWorkflowRevision，并将workflowBase错误覆写为裸token。统一提取并保存scope；保存时verify、登记时现有执行围栏复读头、现场文档及试验/JSON变更拒绝；若保存后未登记，保留草稿，不报告引擎生效。10项生产身份函数检查通过，完整Node与真实跨页上传未验；不关闭HOST-004-G。新增测试首次语法检查发现变量重名，改独立块后通过，未提交失败版本。

**多资源下载检查点：** 复用现有PDF字节路径，不增独立下载账本。新增PPTX中央目录/关键部件和MP4有限顶层box检查（不解压、不执行、不宣称完整有效），拒绝HTTP206、类型错配、重定向，继续8MiB/20秒限制。8项实际函数合成结构样本通过，Node完整测试、实机打开/落盘未验；旧PPT、视频清单、DRM/登录、长视频不支持，不冒充最终完成。

**撤销交接检查点：** 根据Chrome官方contentSettings与permissions文档，增加授权增减事件失效epoch及串行opt-in复位，重新授权API不自动恢复旧网站规则；权限缺失不能声称网站规则已经回读清除。实际生产队列使用替身API的14项断言通过；真实Chrome和最新CI待验。若Chrome新增权限事件晚于用户确认，保守复位并需重新明确开启；不可把一次模拟当作宿主验收。bc5bec43 Run47763263319 Steps4–24通过，仅实机门禁失败。

**来源图检查点：** 资源台原HTML漏载HD descriptor所依赖的gallery-pixels-v3.js；补齐真实脚本顺序。复用既有HD解码及摘要验证，下载路径只接受已保存双读来源证据，精确HTTP200/URL/摘要/实际尺寸/权限与当前卡片范围；将冻结blob交原图片下载器（可能按用户设置转换格式，不声明落盘字节或原图身份）。14项生产函数替身验证通过，真实站/文件/DOM/CI待验；未改变收藏格式或已有图库证据规则。

**下一执行入口：** 实时读取新 HEAD/CI，优先确认原生历史 fixture 及新参考图/下载 CJS/DOM。HOST-003-C 已完成开发回归，不重复；继续 HOST-003-D/004-D 原群组重搜/历史管理、003-E 原图及非图片能力、004-E/F/G/H 规则与诊断/学习台、001-B/002-B 真实上传取消/恢复/结果生命周期；保留冻结界面和所有最终准入。内部节点仅在台账留证，不要求用户确认，不逐节点交付。大型批次未收口；不能因单个支线完成而暂停其他可执行工作。

**Skill 预检与复盘：** V1.9.3 / `a9d41c393dec6c6c30688ec06d218a9cb524eb0d`；START-01/07/11/15/17、FAIL-06/07/13/15、DELIVERY-01/13。已定位原生测试入口而非盲改产品，复用原正式图片执行器、预处理、下载审计链与历史库；定向回归16项；新 CI/宿主未验，不虚构。NEW_ANTI_PATTERN=NONE（原有 FAIL-15 已覆盖）。


## 历史验收记录（2026-12-06 起；仅作证据，不替代上方动态任务表）

**核验日期：** 2026-12-06  
**产品基线：** JingSou V4.0.0.28 TEST / Chrome MV3  
**仓库：** `hc1239154642-tech/-`  
**历史 PR：** [#100](https://github.com/hc1239154642-tech/-/pull/100)，Draft / TEST-ONLY，未合并  
**历史开发分支：** `integration/v4-convergence`  
**历史验收组用途：** 001–012 产品验收条件与证据；上方动态 BUG 表为当前任务执行入口。每次新会话先实时核对 Git HEAD，再按本台账继续；不得以旧聊天、旧报告、旧安装包或已作废的 BUG 清单替代。

## 1. 状态口径

- 本表 001–012 是当前验收组，不是旧 22 项 BUG 的重新编号。
- 旧 22 项 BUG 清单已作废，不恢复、不迁移、不作为活动缺陷队列。
- 只记录源码、自动化、CI、真实网站、Windows Chrome 实机各自能够证明的范围。
- Mock、静态检查、DOM、离线 Chromium、合成回执不等于真实网站通过；CI 通过也不等于 Windows Chrome 实机通过。
- “已有代码/本地测试通过”不能核销真实网站或宿主验收。
- 发现源码问题后，先遵守当前开发规则中的反馈收集边界；未收到“BUG 反馈完毕”或明确集中整改启动指令前，不擅自改业务运行时代码。允许继续 Git 核验、只读审查、测试夹具修复、证据整理和报告维护。

## 2. 当前 001–012 验收清单

| 验收组 | 当前源码/离线证据 | 尚未关闭的验收条件 | 当前状态 |
|---|---|---|---|
| 001 学习台 | 五阶段独立面板、辅助工具折叠、禁用提示、草稿管理与本机附件库已有源码及 CJS/DOM 回归；附件关联接口接入工作流修订历史，关联元数据可持久化与导出 | 使用真实 ResourceAdaptive 修订库的端到端关联回读、Windows Chrome 跨页面交接和现场验收 | 部分完成 |
| 002 录制器 | 单页/同站多页统一录制入口；暂停、继续、停止及跨文档暂停状态有 CJS/离线 Chromium 检查 | 原生扩展、多标签/跨文档真实网站录制、暂停恢复与检查点实机验证 | 部分完成 |
| 003 标记器 | 独立标记工作区、录制中标记、停止后补标、八步候选、人工判定与证据节点控件已存在；离线交互及归档测试存在 | 五阶段中的人工修正、规则审核和正式执行器交接仍需端到端核对；真实站点双样本和 Windows Chrome 验证 | 部分完成 |
| 004 多引擎执行 | 有上传就绪、上下文恢复、重试和任务身份相关代码及本地专项测试 | 按原始记录核对具体表现；真实上传、结果恢复、任务/图库归属和失败恢复仍需实站回执 | 待核销 |
| 005 高清筛选与图库 | 原图与预览尺寸来源隔离；原图/预览同 URL 边界修复；CJS 321/321 与实际图片加载回调反例通过 | 真实素材分辨率、原图失效/回退、图库批量操作及 Windows Chrome 实机验收 | 部分完成 |
| 006 Yandex TR/KZ | 有上传就绪、上下文恢复、地区入口及重试相关实现 | TR、KZ 分地区真实上传、网站接收、结果采集、任务归属和不重复上传回执 | 待实机 |
| 007 Bing/Google Lens | 有结果上下文恢复、任务身份和重试相关代码；存在离线专项测试 | 真实上传、跨文档导航/刷新/标签切换后的恢复，结果归属和重复采集核验 | 待实机 |
| 008 图片准备 | 已修复仅凭文件头标记尺寸已核验的缺口；损坏图片拒绝和解码缺失反例有本地测试 | 真实 Chrome 解码、真实上传及诊断数据回读 | 本地专项通过，实机待验 |
| 009 Pinterest 采集耗时 | 有续页增量扫描、等待时间相关实现及本地性能契约测试 | 真实 Pinterest 首批耗时、三页总耗时、结果数量、懒加载/续采完整性 | 本地专项通过，实机待验 |
| 010 Yandex TR 入口 | 有地区入口、上传就绪及恢复相关代码 | 与 006 的真实 TR 上传/结果链路合并核验；不得把入口可打开或文件控件存在当作上传成功 | 部分完成 |
| 011 全球视觉资源工作台 | 默认三步搜索；资源库/历史/网站规则/高级采集独立标签；书签目录与图库交接；144 项统一管理和 DOM 回归 | 真实站点搜索/采集、书签/收藏与正式执行器、规则/经验交接的端到端验收 | 部分完成 |
| 012 搜索引擎覆盖 | 144 行能力映射；104 formal +40 candidate；70 归一化站点组、6 正式双能力组、1 候选混合双能力组；地区试验状态可区分 | 104 正式站点仍 liveVerified=false；逐站上传/结果/分页/原图/地区实测；40 候选保持禁用 | 部分完成 |

## 3. 012 数量口径

- 正式引擎：104 条。
- 待核验候选：40 条。
- 正式反向搜图入口：44 条。
- 正式关键词/设计素材入口：60 条，其中关键词 54、设计素材 6。
- 两个正式入口数量合计 104；这只说明当前配置计数能够对上，不证明 104 个唯一真实网站都已经实测可用。
- 40 个候选不是正式引擎，不计入 44/60，不自动启用。
- 必须建立逐站关系：站点身份 → 地区 → 反向搜图能力 → 关键词能力 → 适配器 → 真实可用性 → 重复关系。
- 同一品牌、不同地区、不同入口、不同适配器不能仅凭名称判定为重复或双能力。

## 4. 与主集成准入组的关系

本台账 001–012 与主集成门禁 I01–I12 不是一一对应关系。仅作为交叉引用：

- 001–003 主要关联 I09，并涉及 I01、I11。
- 004、006、007、010 主要关联 I03、I05、I06、I07、I09。
- 005 主要关联 I07、I08。
- 008 主要关联 I03、I08。
- 009 主要关联 I06、I07。
- 011 主要关联 I04、I05。
- 012 主要关联 I06。
- I02（升级/回退/旧数据迁移）与 I12（安装包、实机、回退、许可）是跨项目准入条件。
- I10 是历史宿主证据准入分组，不得解释为恢复旧 22 项 BUG 清单。
- I11 是穷举、二分、跨模块故障注入和独立审查准入，不是产品功能编号。

I01–I12 的状态必须按 `docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json` 当前内容和实际证据核验；不得通过改状态、补合成回执或放宽门禁获得 PASS。

## 5. 本轮最新已知失败与整改记录

### 高清图库筛选测试夹具误判

- 原始失败：Run [47595571677](https://github.com/hc1239154642-tech/-/actions/runs/47595571677)，HEAD `c7ac0bc12f21eb35688522402ef322632d7eca9`。
- 失败位置：`tests/main-v4-product-hd-context-dom.py`，quick-filter 交互断言。
- 根因：Playwright `page.evaluate()` 的表达式最后返回了 `window.render` 箭头函数；Playwright 将返回函数作为待执行表达式调用，导致测试夹具在真实筛选动作前已把 `renderCount` 增加 1。图库运行时代码 `applyGalleryQuickFilter()` 已按预期退出 selectedOnly、更新 quickFilter 并调用一次 render；该失败不是运行时逻辑缺陷。
- 测试修复：将夹具改为 `window.render=()=>{renderCount++;};void 0`，并增加“夹具初始化不得执行 render stub”的断言。
- 本地隔离 Chromium 最小复现：修复前初始化计数为 1，筛选后为 2；修复后初始化计数为 0，筛选后为 1，selectedOnly=false，高清筛选按钮 active。
- 测试文件新 Blob：`b894d50cbe6574b7f2ed69a1af1c3befc5799022`。
- 同步更新 `tools/main_integration_guard.py` 对该测试文件的精确 Blob pin，避免测试文件修复后被历史身份门禁误报。
- 测试修复提交：`2c96ae6bd7a6305b9f4320ef90b2ea8c22cedcf2`。
- 精确身份 pin 更新提交：`bbef46effb50ff1e83b97a4a9db6ccc0509d9318`。
- 最新 HEAD 的 Actions 状态必须实时查询；排队/运行中/失败均不得写成通过。

### 不可消除的最终准入阻断

I01–I12 当前均未达到最终 PASS，review_evidence 为空。真实网站、Windows Chrome 实机、独立审查、回退、许可和归档审查仍需按各组要求提供真实证据。不得把本轮测试夹具修复写成产品功能验收通过。

## 6. 后续执行顺序

1. 先核对最新 HEAD、PR、最新 Actions、失败日志及 artifact；旧 Run 只作历史记录。
2. 完成 001–003 的五阶段 UI/跨页面交接只读核对；已通过的导航、录制器离线测试不重复开发。
3. 完成 005 的预览/原图尺寸语义、空状态、筛选和批量操作只读核对；区分测试夹具问题与运行时问题。
4. 完成 011/012 的逐站身份、双能力、候选生命周期、管理器与正式入口映射审计。
5. 继续 004/006/007/009/010 的真实网站验收准备；需要 Windows Chrome 或用户现场网站会话的项目保留 BLOCKED/NOT_RUN，不伪造回执。
6. 008 的真实浏览器解码、上传及诊断回读进入统一实机清单。
7. 在用户明确启动集中整改后，同一大型批次内修复所有可修复的业务源码问题，补失败反例、跨模块回归和三轮审查。
8. 最终统一 Windows Chrome 实机、真实网站验收、安装包身份、SHA-256、回退和许可审查；未通过前不合并、不发布、不清理历史 refs。

## 7. 当前基线入口

- 唯一产品基线入口：`CURRENT-BASELINE.md`。
- 当前活动验收清单：本文件。
- 开发规则：`docs/DEVELOPMENT-WORKFLOW.md`。
- 主集成准入账本：`docs/source-audit/V4-FUNCTION-INHERITANCE-GATE.json`。
- 六项旧收口报告及更早报告：仅作为对应历史 Commit 的证据，不得覆盖本文件与实时 Git HEAD。


## 8. 2026-12-06 追加只读审计发现

### 001–003 学习台结构

- 当前快捷导航的五个锚点是 `#target`、`#pageChainList`、`#workflowJson`、`#webMarkerWorkbench`、`#scopedLearningStatus`；它们是内容定位点，不是五个完整、连续的产品阶段面板。
- `main-v4-learner-navigation.cjs`、录制暂停/继续、工具栏和标记归档离线检查通过；这证明导航和交互部件有实现，不证明五阶段流程已完整呈现，也不证明原生扩展跨站实机通过。

### 005 图库空状态与预览

- `gallery.js` 在有结果时设置 `emptyState.hidden=true`。
- `gallery.css` 的 `.empty-state{display:grid}` 覆盖 Chromium 的 `hidden` 默认显示规则；独立 Chromium 复现得到 `hidden=true` 但 `getComputedStyle(...).display === "grid"`。其他图库 CSS 中未找到 `#emptyState[hidden]` 或通用 `[hidden]` 覆盖修正。
- 这是已复现的运行时 CSS 缺陷；本轮未修改业务 CSS，待集中整改时加入回归测试并修复。
- 卡片 `img.src` 当前优先使用 `image.url`，只有它为空时才回退 `image.originalUrl`；原图尺寸另由核验字段展示。因此 32×32 现象需要结合真实图片 URL、naturalWidth/naturalHeight 和原图候选复现，不能仅凭卡片尺寸推断原图也是 32×32。

### 012 104 项注册目录与实际能力差距

数据来源：`engines.js`、`engine-registry.js`、`docs/EF-G-104-engine-rule-matrix.csv`、显式 upload/result/provider adapter 映射。

- 104 条正式目录记录：reverse 44、keyword 54、design 6。
- 104 行能力矩阵的 `liveVerified` 全部为 `false`（104/104）。因此“正式 104”只表示进入正式配置目录，不表示已实站验证可用。
- reverse 44：visual-entry 字段为 adapter-family 33、engine-id 5、manual-home-only 1、unknown 5；upload 为 engine-id 21、adapter-family 20、not-applicable 1、unknown 2；result 为 engine-id 13、adapter-family 28、unknown 3；pagination 为 shared-policy 33、engine-id 8、unknown 3。
- keyword 54：result 为 adapter-family 13、engine-id 2、unknown 39；pagination 为 shared-policy 15、unknown 39。visual-entry/upload 对关键词项多数为 unknown 或 not-applicable，不能把这类字段缺省误判成以图搜图缺陷。
- design 6：visual-entry、popup、upload、method、result、pagination 等字段当前全部为 unknown；仍需逐站补齐入口、结果和分页证据。
- 26 条正式目录记录带 `regionCandidate=true`：Bing 地区试验 16 条、Pinterest 地区试验 10 条。它们目前仍被 `engine-registry.js` 的正式目录映射标记为 `registryStatus=formal`、`executable=true`。这不自动证明它们不可用，但正式/试验/实测三种状态必须在管理器和统计口径中区分，不能把地区试验配置写成实测通过。
- 按 `template/home` 的主机名进行初步归并：104 个 ID 对应 58 个不同 hostname；22 个 hostname 组包含多个 ID，其中 20 组跨 reverse/keyword/design 分类。主要是 Google Lens 同主机地区项、Bing reverse/keyword 地区项、Yandex 同地区双能力项、Pinterest 地区项，以及 3D溜溜/集简/搜狗/知末等同站多入口。hostname 归并不是最终 canonical site 去重，地区子域、路径和查询参数仍需核验。
- 对已检查的显式 upload-rules、result-rules、visual-entry、provider-readiness 和 search-engine-capabilities 映射，未发现指向 104 正式目录之外的孤立 adapter ID。当前更明确的问题是：适配器多为 family 继承，keyword 39 项与 design 6 项的 result 分类仍为 unknown，不能据此宣称逐站适配完成。
- 40 个 review-only 候选仍独立于 104 正式目录；不得把 26 条 regionCandidate、40 条 review-only candidate 和 104 条 formal registration 混为同一种状态。

以上均为源码/矩阵静态审计，不是实站验收；所有 104 项仍保持 `liveVerified=false`，直到有真实浏览器和网站回执。


## 9. 2026-12-06｜001–003、005、011/012 当前源码只读复核

**审计代码树快照：** PR #100 开发分支 HEAD 56cdd839a4f0ec4f5948940146188db039d870fe。本节只记录实际读取到的源码、测试和矩阵，不代表 Windows Chrome 或真实网站验收；本轮未修改业务运行时代码。

### 001–003｜学习台、录制器、标记器

- 当前 resource/learner.html 的快捷导航仍指向五个内容锚点：#target、#pageChainList、#workflowJson、#webMarkerWorkbench、#scopedLearningStatus。页面主要分区标题仍是“1.目标网页、2.人工修正及只读采样、3.人工经验、4.内置逆向规则资料”等；这些锚点不是五个完整连续的产品阶段面板。
- resource/learner.js 中另有八步网站行为链：搜索入口、弹窗/展开、提交搜索、搜索成功、结果采集、分页、来源图片/原图、错误恢复。八步行为链与产品要求的五阶段交付流程不是同一概念，不能用八步候选或五个快捷锚点宣称五阶段闭环已完成。
- tests/main-v4-four-panel-product-dom.py 验证的是弹窗四个一级面板、学习台稳定标签打开、研究子视图延迟加载等交互；tests/main-v4-learner-navigation.cjs 验证嵌套 details 展开、隐藏区阻止跳转和人工标记锚点；这些测试不覆盖五阶段跨页面真实站点闭环。
- tests/main-v4-learner-toolbar-dom.py 与 tests/main-v4-product-recording-pause-dom.py 验证关闭 Shadow DOM 工具栏、只读点选、录制暂停/继续/结束等离线交互，但运行时传输由 mock 替代，不等于原生扩展实机验收。
- tests/main-v4-product-marker-integrity-dom.py 验证标记工作区与录制区分离、标记控件只保留一套；该测试通过仍不能证明人工修正、规则审核和正式执行器交接已在真实站点端到端闭环。
- 本轮只读结论：现有四面板、录制器和标记器组件及离线测试均有实际实现；五阶段产品流程呈现和真实站点/Windows Chrome 交接证据仍未关闭，不重复开发已通过的离线组件。

### 005｜图库空状态与筛选

- gallery.html 中 #emptyState 节点带 HTML hidden 属性；gallery.js 通过 $("#emptyState").hidden = state.visible.length !== 0 控制显隐。
- 当前实际加载的 gallery.css 仍含 .empty-state{display:grid}。本次逐一核对 gallery.html 引入的 gallery-refresh.css、gallery-viewer.css、gallery-fixes.css、gallery-sidebar-layout.css、gallery-keyword-second-search.css，未发现针对 #emptyState[hidden] 或通用 hidden 状态的覆盖修正。
- tests/main-v4-product-hd-context-dom.py 当前覆盖卡片身份、任务 generation、高清筛选退出 selected view 等 5 组交互，但未断言 #emptyState 的 computed display；因此不能用该测试核销空状态 CSS 缺陷。
- 本轮没有修改 CSS。此前独立 Chromium 记录的 hidden=true 仍计算为 grid 的复现问题保持 OPEN，集中整改时需补最小失败反例和实际 computed-style 回归。

### 011/012｜统一引擎目录与逐站能力

- 当前 engine-registry.js 的目录契约仍为 104 formal + 40 pending review；源候选 50 条，其中 10 条 research-only，不进入正式或待审计候选。
- engine-registry.js 将正式目录统一映射为 registryStatus=formal、executable=true；候选目录映射为 pending-review、executable=false、enabled=false。
- engines.js 中有 26 条 regionCandidate=true 地区试验记录（现有台账分类为 Bing 16、Pinterest 10）；由于正式目录映射不区分该字段，这 26 条仍进入 formal/executable 统计。该状态不证明其真实站点不可用，但必须在管理器、适配映射和实测状态中明确区分地区试验与已验证正式能力。
- docs/EF-G-104-engine-rule-matrix.csv 仍为 104 行，类别为 reverse 44、keyword 54、design 6；liveVerified=false 为 104/104。当前 104 项目录登记不等于 104 个网站已实测可用。
- tests/104-engine-catalog-parity.cjs 校验 104 ID、分类数量、正式目录与矩阵一致性以及候选不计入正式可用数量；tests/104-engine-matrix-integrity.cjs 校验 104 行矩阵完整性，并只在 liveVerified=true 时要求相应能力字段不再是 unknown。当前 liveVerified 全 false，因此这些测试通过不构成实站能力验收。
- 本轮只读结论：144 项目录结构数量与隔离规则有自动化覆盖；正式目录逐站能力、地区试验状态、keyword/design 结果适配缺口及实站可用性仍需继续审计，不能以数量对齐或矩阵完整代替逐站验收。

### 本节读取到的精确源码/测试 Blob

- resource/learner.html：6d557158b105822e9ffb6ef9ca6e3f3aca503201；resource/learner.js：1a4304a8e90cf7073de449a9ba9b5743dd97764d；resource/scoped-learning.js：1dcfa00fa611ff62961a039a26529331216cbe02。
- gallery.html：35251edaac31f448b8e64e92bff69646f34ca8e9；gallery.css：2209ebc47d13707142dc6711de901517bd6563e1；gallery.js：3041f20aa7ee09b0f54ade06111d6ebc63018fbf。
- engine-registry.js：7edb282174a26b806fc050aede00932e0be9856c；engines.js：56240d9f67c95fb7489d97397e20e543454e4e45；docs/EF-G-104-engine-rule-matrix.csv：a54de030de1b2d7121ff586fc10c134af0c05ec4。
- tests/main-v4-four-panel-product-dom.py：f6c59ec292e3262fa575201cb9fc456e836dfed9；tests/main-v4-learner-navigation.cjs：c460aed0d03621398e92a1f12a9bc3cba43c92dc；tests/main-v4-learner-toolbar-dom.py：b451228eee942367cea95e05ad00c02911525457；tests/main-v4-product-marker-integrity-dom.py：fc0b6e4083323a3b5144f17966cabda5a6ce5d76；tests/main-v4-product-hd-context-dom.py：b894d50cbe6574b7f2ed69a1af1c3befc5799022。


## 10. 2026-12-06｜012 统一引擎管理器的地区试验状态显示缺口

- options.html 与 group-management.html 的说明均将目录概括为 104 正式 + 40 待核验，候选不自动启用、不进入正式执行器；这对 40 条 pending-review 候选的隔离规则有明确说明。
- 但 options.js 的 builtinManageRows() 仅以 registryStatus === "pending-review" 区分候选；正式筛选条件是未删除且非 pending。regionCandidate=true 不参与状态筛选。
- options.js 的 renderBuiltinManager() 状态标签仅区分“已删除 / 待核验 / 已隐藏 / 正式”，没有 regionCandidate 分支。因此 26 条仍属于 formal 的地区试验记录会显示“正式”状态，虽然部分名称自身带有“试验”字样，造成状态口径不一致。
- engine-registry.js 当前把所有 formalCatalog 记录统一映射为 registryStatus=formal、executable=true；该行为本身不证明这些地区入口无效，但不能把地区试验标记、正式目录登记和真实网站验证混为一类。
- tests/main-v4-group-registry-product-dom.py 验证 144 个唯一 ID、104 formal / 40 pending-review、40 候选不可执行及分组/备份行为；没有断言 26 条 regionCandidate 的状态标签、筛选归类或 liveVerified 语义，因此现有 144 项 DOM 通过不能发现上述 UI 状态歧义。
- 整改方向（待集中整改启动后实施）：保留 104/40 目录边界和既有执行权限，不凭 regionCandidate 自动禁用；在管理器中显式区分“正式目录 / 地区试验 / 待核验候选 / 实测状态”，并补齐 26 条地区记录的筛选、标签和状态回归。
- 精确 Blob：options.html 48ddd6f9c78bad0debeccdbfc369bdc87ae6bf76；options.js 65b9524499019c172e57e2f0bed008d689adffa9；group-management.html 09b7b4e61a622c8d5c3a3503e8403111e18bf77d；tests/main-v4-group-registry-product-dom.py e62c8be3acd98f78f779109975e055c93a7f2a7c。
- 本项为源码只读审计结论；本轮没有修改运行时代码，也没有将 26 条地区试验记录擅自改成 disabled 或 pending-review。


## 11. 2026-12-06｜004/006/007/009/010 真实网站验收准备复核

### 104 项站点验收矩阵的真实状态

- docs/M148D-104-ENGINE-EXECUTION-MATRIX.csv 共 104 条正式引擎记录：47 条只读公开入口探测为 ENTRY_REACHABLE / HTTP 200，57 条为 NOT_PROBED。
- 104 条记录的 Windows Chrome 上传、上传控件触发、服务器接收、结果路由、结果解析、分页、原图、图库归属、重复上传、重复卡片、失败反例和恢复字段全部为 NOT_RUN；104 条 hostAcceptance 全部 OPEN。
- 因此 47 个 HTTP 200 只证明公开入口可达，不证明上传、提交、结果采集、原图获取、分页、图库归属或恢复成功。不能将 47/104 写成 47 个已适配站点。
- tests/m148d-104-engine-stage-matrix.cjs 对上述边界设有断言：所有 104 条 host gate 必须保持 OPEN，Windows Chrome 上传及后续站点阶段不得从 GET 探测提升为通过。

### Yandex TR / KZ

- Yandex TR 的公开入口可达，但实际 Windows Chrome 上传、服务器接收、结果路由、结果解析、分页、原图、图库归属及恢复仍为 NOT_RUN。
- docs/YANDEX-TR-WINDOWS-CHROME-REPLAY.md 是待执行实机单，不是已完成回执。执行前必须恢复原始 418,330-byte 输入图、97 张历史结果图、97 个真实稳定 cardKey 和恰好 97 行 cardKey/imageFile 清单；缺少任何一项均为 BLOCKED，不允许用重新搜索结果补位。
- 实机目标固定 yandex-tr / yandex.com.tr；文件控件需核验 input.CbirCore-FileInput[type=file]；最多一个初始 handoff 加一次受控恢复；最终结果路由必须由运行时识别器确认；taskId 必须等于 galleryTaskId；还需核对零重复上传、97 个 cardKey 和原图 SHA-256。
- tests/m148-yandex-tr-recovery-gallery-contract.cjs 的 25 PASS 验证的是受控重试、晚到结果保留、task/tab/engine/document 绑定和图库归属契约；tests/yandex-tr-97case-replay-validator.py 的 15 PASS 使用合成 97 张 fixture。它们都不等于原始 97 张历史素材回放或 Windows Chrome 实机验收。
- Yandex KZ 当前同样没有 Windows Chrome 上传及结果回执；不得以 TR 的共享 parser/selector 或入口 HTTP 200 代替 KZ 的独立验收。

### Google Lens / Bing / Pinterest 与结果分页

- M148D 矩阵中 Google Lens 8 条、Bing Visual 9 条、Pinterest Lens 6 条均只有公开入口探测；其上传和后续站点阶段仍 NOT_RUN。
- tests/104-engine-runtime-coverage.cjs 明确声明 scope 是静态运行时接线审计，不进行供应商页面导航、上传、提交、结果采集或 Windows 宿主验收。
- 当前静态审计仍显示：24 个关键词引擎只有 generic result fallback；88 个引擎的分页行为未声明站点规则；12 条已有 continuation 声明但缺少站点来源 URL；100 条缺少站点级分页来源；仅 4 条 continuation 有来源 URL。共享 parser 或 legacy guard 不等于站点分页能力已验证。
- M152 旧报告列出的 24 个 generic keyword fallback、12 个缺少来源的分页声明及 88 个未声明分页行为，作为当前静态审计缺口继续参考；其中 PR #48 / 旧基线信息只作历史记录，不作为当前 HEAD 或当前 PR 状态。

### 本轮结论与下一步

- 004/006/007/009/010 的源码与验收准备已完成只读核对；当前缺口主要是逐站 Windows Chrome、真实网站上传/提交/结果、分页、原图、图库归属和恢复回执，而不是缺少一份通用 CI 测试。
- 下一步按站点矩阵逐项准备实机证据；原始素材缺失、浏览器权限/环境不可用或需要用户现场操作的条目明确 BLOCKED/NOT_RUN，其他可审计事项继续推进。不得用合成 fixture、GET 200、共享 parser 或入口数量核销实站门禁。

### 本节精确证据 Blob

- docs/M148D-104-ENGINE-EXECUTION-MATRIX.csv：f30d98660efc4d86e4800c4c1ca3c79caac22cf1。
- docs/YANDEX-TR-WINDOWS-CHROME-REPLAY.md：f89b9c27d6ead21e55d34036f08bae2d332bea84。
- docs/M152-104-ENGINE-RESULT-PAGINATION-GAPS.md：07f3788ebc81367786c3b5fdef244b27349d5e88。
- tests/m148d-104-engine-stage-matrix.cjs：3e317f931b3e10e85590f3f92fee30d7492c5b28。
- tests/m148-yandex-tr-recovery-gallery-contract.cjs：d613ba314f9be46289649583f546e72af4bb636c。
- tests/yandex-tr-97case-replay-validator.py：40a6ea2001ebc2c1c43eeac2c3d3779d94a8db54。
- tests/104-engine-runtime-coverage.cjs：4d285affaef32de8ae6092827a118e0da74d57ba。


## 12. 2026-12-06｜008 图片准备与图库交接只读复核

### 图片准备器当前实现

- selected-image-preparer.js 先核验响应 MIME 与文件头魔数，支持 PNG/JPEG/WebP/GIF/BMP/AVIF；远程图片读取要求用户已授权来源站点权限。
- 文件大小门槛：5 MiB 以内允许 inline 原字节路径；远程源文件最大 40 MiB；实际解码像素上限 70,000,000；上传副本最长边限制 2048。超过 inline 阈值时可生成 JPEG 上传副本，同时保留 sourceWidth/sourceHeight、uploadWidth/uploadHeight、sourceBytes/uploadBytes 等原图与上传副本证据。
- 图片尺寸不能只信文件头：代码还要求浏览器 createImageBitmap 返回有效宽高；缺少解码器、解码失败、尺寸异常或超过像素上限均 fail closed，不伪造尺寸。原图与上传副本分开记录，不将上传压缩副本冒充原图下载来源。

### 已有自动化证据边界

- tests/main-v4-selected-image-preparer-dimensions.cjs 有 8 项回归：小图保留原尺寸、大图上传副本缩放、远程预览、JPEG 尺寸、解码像素上限、缺少 decoder 拒绝、损坏 payload 拒绝、诊断字段 allowlist 保留尺寸证据。
- tests/ad-image-input-gallery-sync.cjs 检查 MIME 归一化、统一图片准备入口、输入 revision 防旧文件覆盖、图库引用写入回读、所选重搜和批次启动故障注入。
- tests/main-v4-input-batch-joint.cjs 检查关键词批次持久化回读、图像输入状态、旧响应/旧文件读取隔离和批量任务身份。
- tests/ad-chromium-original-search.py 使用实际 Chromium 扩展加载、真实本地文件选择、实际 runtime message、真实标签创建和扩展存储/图库回读；覆盖两张不同图片的多文件选择、DOM DataTransfer 拖放、批次任务、图库快照和选择状态刷新。
- 上述 Chromium 测试使用离线 provider fixture、拦截外网请求和 mock provider 页面；DOM DataTransfer 不是 Windows OS 文件管理器拖放，也不代表真实供应商上传或结果提取准确率。脚本文件头明确排除 live provider upload / extraction acceptance。

### 本轮结论

- 单图/多图准备、解码尺寸核验、原图/上传副本区分、图库交接与持久化有明确实现和自动化覆盖；本轮没有发现需要重复开发的既有离线输入链路。
- 尚未完成 Windows Chrome 原生宿主、操作系统级拖放、真实网站上传接收、供应商提交与结果采集、原图下载字节核验及现场诊断数据回读。必须保留为 NOT_RUN/BLOCKED，不能用离线 Chromium 或 mock 回归核销。
- 本轮只读审计未修改业务运行时代码。

### 本节精确 Blob

- selected-image-preparer.js：5279f7985ae2023a01203f41731b498dcede9ab6。
- tests/main-v4-selected-image-preparer-dimensions.cjs：aeb03168f860c71fef555a343812d1361cfa4b6d。
- tests/main-v4-product-upload-ready.cjs：bf874385fb44b46f10099e43ff6e97cb05edd662。
- tests/main-v4-input-batch-joint.cjs：2af8a66fa80902ed09b5a49fe4dead4d7892d2e1。
- tests/ad-image-input-gallery-sync.cjs：84f2084e9cb1715ed85fe41567b1f2fd80d00589。
- tests/ad-chromium-original-search.py：b98382b6f2bd8c35ff0861095ef762a3dc4fd8e1。


## 13. 2026-12-06｜集中整改：图库空状态、学习台五阶段与回归身份修复

### 已完成的源码与结构调整

- 图库空状态：gallery.css 增加 `.empty-state[hidden]{display:none!important}`，修复组件 `display:grid` 覆盖 HTML `hidden` 的问题；tests/main-v4-product-hd-context-dom.py 增加实际计算样式断言，分别验证 hidden 状态为 none、解除 hidden 后恢复 grid。
- 地区试验入口：Bing 16 条、Pinterest 10 条，共 26 条地区试验入口；管理器独立显示「地区试验／未实测」并提供筛选，仍保留 104 正式目录 + 40 待核验候选的目录口径，不将地区试验显示为实站验收通过，也不改变其执行权限。
- 学习台：resource/learner.html 与 learner.css 已重组为五个主流程阶段：目标网站、操作录制、人工标记、页面与结果采集、规则与历史。第 4、5 阶段现在是独立同级面板；旧人工采样、经验与内置规则资料单独归入辅助工具区。全部 193 个 DOM id 唯一。
- 学习台导航测试：main-v4-learner-navigation.cjs 检查五阶段目标、面板边界、阶段 4/5 独立性和辅助工具分区；集成身份校验同步使用当前测试 Blob。
- 测试夹具整改：CJS 导航测试的源码截取终点调整为 `const learnerQuicknav=`，不再截断声明；学习上传 DOM 测试先通过五阶段导航展开第 3 阶段，再操作嵌套标记器；标记器完整性 DOM 测试先展开第 3 阶段，再展开内部标记面板。
- 精确身份门禁：main_integration_guard.py 的图库、标记器和学习台导航测试 Blob 已按当前文件同步；不得用放宽身份校验代替更新精确 Blob。

### 104 项引擎真实验收状态（本次矩阵复核）

- 执行矩阵为 104 行：47 条只读公开入口探测返回 HTTP 200；57 条尚未探测。
- 104/104 的 liveVerified=false。
- Windows Chrome 上传、上传触发器/input、服务端接收、结果路由、结果解析、分页、原图、图库归属、重复上传、重复卡片、失败反例与恢复等字段均为 NOT_RUN。
- 因此 47 条 HTTP 200 只证明只读入口可达，不证明上传、搜索、采集、分页或原图功能可用；不得将 104 条目录记录写成 104 个已验收网站。

### 自动化验收状态与边界

- 历史 Run 47607362454 在旧测试版本上报告 CJS 320/321、Python DOM 16/17；失败项已定位为导航测试源码切片截断、折叠面板测试未展开外层阶段，以及对应的测试身份 Blob 未同步。已按实际用户操作路径修正测试夹具。
- Run 47608586243 的首轮准入因图库 DOM 测试 Blob pin 仍指向旧值而阻断；后续已将 pin 更新为当前 `0fee7e921926500b27f0ee93c54e5e2448b234b1`。
- Run 47608702625 是在上述 pin 更新前触发的旧 HEAD 运行；不能作为当前 HEAD 的通过证据。当前 PR #100 仍为 Draft，最新 HEAD 和 Actions 状态须在下一次会话实时复核。
- 本节没有将离线 Chromium、mock provider 或 HTTP 200 冒充 Windows Chrome 实机和真实网站验收。真实站点、Windows Chrome、原始素材及服务端回执缺失的项目继续保持 NOT_RUN/BLOCKED。

### 旧文件永久退役

- 工作区 `/mnt/data` 中没有《集成回归不通过.txt》副本；GitHub main 与当前集成分支的根目录、docs 目录均无该文件。
- 该文件永久退役，禁止再次检索、读取、恢复、重建、复制或下载。所有有效任务已迁移至本会话规则和本活动验收台账。

### 本节精确 Blob

- gallery.css：107594e37a4fc2fc84f7881b1358a78b16365d7b。
- tests/main-v4-product-hd-context-dom.py：0fee7e921926500b27f0ee93c54e5e2448b234b1。
- resource/learner.html：d3f186f2c53e57098550444fcad80628c050cfd0。
- resource/learner.css：2936e10b2ec49c36a91de5dcdcff66f0dbc26859。
- tests/main-v4-learner-navigation.cjs：8c7d130004184e6dc9979fc210387b732fb13e7f。
- tests/main-v4-product-marker-integrity-dom.py：4a7d0a1f9eff47570ad8e2017afaea682822f64e。
- tests/r15-s57-s63-learned-upload-dom.py：4e364fae3ca6c86892aa746e091794788511a141。
- engine-registry.js：7edb282174a26b806fc050aede00932e0be9856c。
- options.html：d9ed862c0616760cffbdef3b92c85f90f487107c。
- options.js：2cb47b8dc609dde70bb73a4bfd3a67365aa7f7a5。
- tools/main_integration_guard.py：65ab26a72e9d79f16c2f8ef97caf98f5f86eee57。


## 14. 2026-12-06｜集中整改：学习台五阶段、图库空状态、地区试验管理

**审查源码树：** PR #100 的代码审查快照 `2228d70617fcb7c7126aa2bff50d002c69d8f2e3`。以下记录是当前分支可见的实际代码与测试，不代表 Windows Chrome 或真实网站验收。

### 001–003｜学习台五阶段产品结构

- `resource/learner.html` 已形成五个独立主阶段：目标网站、操作录制、人工标记、页面与结果采集、规则与历史；对应容器为 `learnerTargetPanel`、`learnerRecordingPanel`、`learnerMarkerPanel`、`learnerCollectionPanel`、`learnerRuleHistoryPanel`。
- 录制与标记分别收纳在独立折叠面板；页面链、采集和规则/历史分离；旧工具与补充功能归入 supplemental 区域，不再与五阶段主流程混排。
- `resource/learner.js` 的导航处理会逐层展开目标所在的 details，并标记当前步骤；禁用控件按 busy、未绑定目标、人工只读会话和其他前置条件生成 title / aria-description 提示。
- `resource/learner.css` 增加五阶段导航和折叠面板样式：宽屏五列、窄屏两列；录制和标记面板默认收起。
- 当前静态核验：HTML 标签闭合、无重复 ID；五个导航 href 均指向现有目标；五个阶段容器均存在。`tests/main-v4-learner-navigation.cjs` 覆盖五阶段结构、嵌套 details 展开和禁用提示；`tests/main-v4-learner-stage-layout-dom.py` 覆盖响应式布局和折叠状态，并已加入 `tests/ad-original-python-dom.py` 的离线 DOM 清单。
- `tests/main-v4-product-marker-integrity-dom.py` 与 `tests/r15-s57-s63-learned-upload-dom.py` 已适配外层阶段面板：测试先展开对应阶段及所有必要祖先 details，再验证标记/学习交接；不再把折叠容器误判为功能失效。
- 仍需真实扩展页面验收：跨页面导航后录制接续、真实站点标记、人工修正交接、规则审核与正式执行器接收；离线 DOM 通过不能核销这些项。

### 005｜图库空状态

- `gallery.css` 增加 `.empty-state[hidden]{display:none!important}`，防止 `.empty-state{display:grid}` 覆盖 HTML hidden 属性。
- 保留固定身份的 `tests/main-v4-product-hd-context-dom.py` 回归对象（Blob `0fee7e921926500b27f0ee93c54e5e2448b234b1`）；其中新增真实 gallery.css 的 computed-style 断言：hidden 时 display:none，显示时恢复 grid。未另建重复的图库空状态测试文件。
- 此项尚待最新完整 Actions 结果复核；不得仅凭 CSS 字符串存在标记 PASS。

### 011/012｜地区试验入口状态

- `options.js` 新增地区试验筛选和 `地区试验 · 未实测` 状态标签；正式目录总数仍为 104，候选仍为 40，不把地区试验自动改为 disabled 或 pending-review。
- `options.html` 与 `group-management.html` 均增加地区试验入口选项和状态解释。
- `engines.js` 中 `regionCandidate=true` 共 26 条（Bing 16、Pinterest 10）；`docs/EF-G-104-engine-rule-matrix.csv` 仍为 104 行，`liveVerified=false` 为 104/104。地区标签仅区分试验身份，不代表站点已通过上传/结果采集实测。
- `tests/main-v4-group-registry-product-dom.py` 增加 26 条筛选、状态标签和 144 项总数断言；既有 104 正式目录与 40 候选隔离契约保持不变。

### 历史保护与当前验收边界

- `tools/main_integration_guard.py` 已更新本批新增/修改文件的 before/after Blob 与对应回归测试 Blob；保留原始 HD 测试固定身份，不通过删除历史校验来绕过门禁。
- 代码审查快照为 `2228d70617fcb7c7126aa2bff50d002c69d8f2e3`；本节文档归档前 PR #100 HEAD 为 `d7153dae945c379e10b783b770dc0579764e271d`，对应 Actions Run `47609202603` 为 pending 且尚无分配的 job，不能记为通过。本次文档更新会产生新 HEAD，后续以实时 Git/Actions 核验为准。
- 本轮没有 Windows Chrome 宿主回执、真实供应商上传/结果采集证据、真实分页/原图核验，也没有发布正式安装包。I01–I12 的最终准入和实机验收继续保持未通过，等待最新自动化与后续真实宿主证据。

### 本节精确 Blob

- `gallery.css`：`107594e37a4fc2fc84f7881b1358a78b16365d7b`；`resource/learner.html`：`d3f186f2c53e57098550444fcad80628c050cfd0`；`resource/learner.js`：`23479d8ecc7dbdfd25b9074b7e1931e97ef6ee9d`；`resource/learner.css`：`2936e10b2ec49c36a91de5dcdcff66f0dbc26859`。
- `options.js`：`2cb47b8dc609dde70bb73a4bfd3a67365aa7f7a5`；`options.html`：`d9ed862c0616760cffbdef3b92c85f90f487107c`；`group-management.html`：`f36ed9c0defbc5c5dceec9e73fc8dd7dac791b43`。
- `tests/main-v4-group-registry-product-dom.py`：`174fcbfad84eae3e9d06b9dde2f0fb78a13c7e24`；`tests/main-v4-learner-navigation.cjs`：`8c7d130004184e6dc9979fc210387b732fb13e7f`；`tests/main-v4-learner-stage-layout-dom.py`：`93b63f64a837d238950aab8cecfa1750fbae59f1`。
- `tests/main-v4-product-marker-integrity-dom.py`：`4a7d0a1f9eff47570ad8e2017afaea682822f64e`；`tests/r15-s57-s63-learned-upload-dom.py`：`4e364fae3ca6c86892aa746e091794788511a141`；`tests/ad-original-python-dom.py`：`2a8f465e44cd2131ff627fa17959acb422b17440`。


## 14. 2026-12-06｜同一大型批次：12 项集中核查、图库原图显示修复与 144 项站点能力映射

**执行边界：** 本节不读取或恢复任何已退役历史文件；仅基于当前集成分支源码、现存测试、正式目录和活动验收台账。原 001–012 编号继续作为唯一 BUG 验收编号，不拆成新的 BUG 批次。

### 001–003｜学习台、录制器、标记器

- 当前学习台主导航为五阶段：目标网站、操作录制、人工标记、页面与结果采集、规则与历史；五个主面板分别为 learnerTargetPanel、learnerRecordingPanel、learnerMarkerPanel、learnerCollectionPanel、learnerRuleHistoryPanel。
- 页面链和修订历史另有独立子面板；辅助工具与资料归入默认收起的 learnerAdvancedTools，其标题为“辅助工具与资料（非五阶段主流程）”；原“人工修正及只读采样”重命名为“结果卡片字段映射与只读采样”，主流程中“人工标记与修正”只保留一个入口。
- resource/learner.js 导航处理逐层展开目标所在的 details，并更新当前步骤；禁用控件按忙碌、目标绑定和人工只读会话等前置条件给出 title / aria-description。
- tests/main-v4-learner-navigation.cjs 覆盖五阶段导航、目标展开和禁用提示；tests/main-v4-learner-stage-layout-dom.py 覆盖宽屏五列、移动端两列及主/子面板默认折叠。
- 当前仍未核销跨文档导航后录制接续、真实网站人工标记与修订交接、正式执行器接收，以及 Windows Chrome 扩展页面实机行为。

### 004、006、007、010｜多引擎上传、上下文、结果恢复与 Yandex

- 当前统一上传/结果会话仍由 adapters/upload-result-session.js、adapters/upload-runtime.js、adapters/upload-confirmation.js 和后台结果读取链协作；结果回读要求任务、标签页、URL、documentId 和最终发布状态一致。
- Bing / Google Lens 专项 CJS 契约覆盖唯一上传结果身份、同 URL 文档替换、缺少最终发布校验时 fail-closed；Yandex TR 合成回执校验覆盖 97 张卡片的身份与 SHA-256 比较及缺失/篡改反例。
- 这些是本地合成与离线回归证据，不是 Google/Bing 实际结果页恢复，也不是 Yandex TR/KZ 实际上传回执。Yandex 不同地区、Bing 本地图片识图、Google Lens 结果采集和任务归属仍需 Windows Chrome 实站核验；004 的原始表现仍按现有活动记录逐项核对，不推测未记录的症状。

### 005｜高清筛选与图库

- 新发现并修复一个真实源码逻辑缺口：高清筛选使用“字节证据核验过的原图”作筛选依据，但卡片此前仍优先加载站点低清预览图，导致通过高清筛选却仍显示 32×32 预览图。
- gallery.js 新增 galleryCardImageSources：仅在高清筛选且 verifiedOriginalMatches 成立时优先显示 verifiedOriginalUrl；普通视图继续使用轻量预览；原图加载失败时自动回退预览，不改变核验凭证。
- tests/gallery-patch6-behavior.cjs 增加 5 项源代码契约：核验原图优先、普通视图预览、未核验候选拒绝、URL 去重和实际卡片失败回退。当前隔离 V8 检查 5/5 通过；仍待最新 Actions 和实际图库浏览器显示验收。
- 已有 selected-only 视图、批量选择和空状态 hidden 修复继续保留。用户反馈的完整批量操作范围、空图库提示语义、32×32 实际图源分布仍须用真实结果数据复现，不能只凭 CSS/合成样本核销。

### 008｜图片准备

- 文件头与尺寸核验边界、损坏图片反例及解码清理已有专项 CJS 契约；之前完整 CJS 回归通过。
- Chrome 原生解码、真实图片拖入/选择、上传前诊断和诊断回读仍未实机验收。

### 009｜Pinterest 采集耗时

- 现有性能契约确认 Pinterest 首屏执行完整扫描，续页只读增量视口；合成测试验证动态等待上限约 1.8 秒且不改变 Bing 的等待策略。
- 这不是 Pinterest 实站耗时证据。首批结果数、三页累计结果数、总耗时、漏图/重复图仍需在真实 Pinterest 页面复测。

### 011｜全球视觉资源工作台

- 现有 Resource Hub 书签图库交接 DOM、四主面板导航、研究子视图延迟加载，以及视觉候选登记/人工交接已有离线交互测试；之前完整集成 Run 中 B06、四面板和 IMU 候选登记步骤通过。
- 这些证据只证明离线页面结构与模拟交接，不证明用户原始截图中的所有模块、排序、附件、操作路径及真实浏览器布局均已复现。011 保持开放，需对照原始界面逐项验收。

### 012｜144 项资源与两个搜索入口的映射

**本次按生产目录、候选目录、上传规则和结果规则生成站点级能力核查。144 是目录记录数，不是 144 个已验证的唯一网站。**

- 104 条正式记录：以图搜图 44、关键词搜索 54、图库/设计 6；40 条待核验候选：反向搜索类 9、商品类 11、素材类 15、设计类 5。候选来源 50 条中另有 10 条 API/语义/移动端研究专用项被排除，不进入 144 项正式管理集合。
- 按地区品牌别名及主机域名归并，144 条记录归为 70 个站点组。此归并用于发现跨入口映射，属于规范化分组，不等同于法律实体或独立网站数量。
- 完整 144 行明细已落地到 docs/ENGINE-144-CAPABILITY-MAP-2026-12-06.csv，逐条记录站点组、入口类别、地区、主机、入口 URL、上传/结果规则、实测状态及正式/候选双能力归属；tests/engine-registry.cjs 对 144 行逐字段与当前目录、规则和 104 行实测矩阵做一致性校验。
- **正式目录同时具有以图搜图与关键词记录的 6 个站点组：**

| 站点组 | 正式记录 | 以图搜图 | 关键词搜索 |
|---|---:|---:|---:|
| Google | 16 | 8 | 8 |
| Bing | 18 | 9 | 9 |
| Yandex（含 ya.ru 入口） | 20 | 10 | 10 |
| Baidu | 2 | 1 | 1 |
| Pinterest | 12 | 6 | 6 |
| Sogou | 3 | 1 | 2 |

- 另有一个混合目录组 so.com：正式目录只有 360 图片关键词入口 1 条，另有 360 识图候选 1 条。候选仍为人工/待核验、非正式执行器，不能把它算作正式双能力站点。因此目录层面是 7 个混合能力组，正式可执行目录层面仍只有上表 6 个。
- 正式目录 41 条具备明确上传规则：34 条有精确 engine ID 规则，7 条通过规范化区域别名共享规则；其余 3 个反向搜索记录没有上传规则：yandex-ge、znzmo-visual、jjkjnet-visual，均为手动/辅助入口，不应为增加覆盖率而猜测自动上传选择器。
- 正式目录 76 条可解析到明确或共享结果规则：73 条精确规则、3 条共享别名。反向搜索中没有显式结果规则的 3 项为 yandex-ge、lianty、3d66-image；它们分别受手动入口、官方客户端或专用辅助流程边界约束，不能仅凭“缺规则”就补通用解析器。
- 54 条正式关键词记录中，53 条有 {query} 模板；唯一例外为手动入口 yandex-ge-images。不把手动入口伪装为可自动关键词提交。
- 在当前 adapters/upload-rules.js 的 engines 和 adapters/result-rules.js 两张显式规则表中，精确规则键落在 144 项目录之外的数量为 0；上传 host 映射目标落在目录之外的数量也为 0。该结果只覆盖这两张显式规则表，不宣称已经穷举所有后台专用分支或历史适配代码。
- 40 条候选当前均无显式上传/结果规则，且全部 enabled=false、executable=false、hostVerified=false、collectionVerified=false；候选只作为资源线索，不计入正式接入数量。
- 正式矩阵 docs/EF-G-104-engine-rule-matrix.csv 仍为 104 行，liveVerified=true 仍为 0/104。目录映射、适配器存在和模板完整都不能代替逐站真实上传、结果、分页及实机验证。

### 当前回归与最终准入边界

- 前一完整集成 Run 47609724521：全量 CJS 321/321 通过，原 17 项 Python DOM、B05 Yandex 入口、B06 Resource Hub 交接、统一引擎管理、录制/标记、四面板、离线 Chromium 和 IndexedDB 下载校验步骤通过。
- 该 Run 最终准入仍因 I01–I12 全部缺少 PASS 级功能验收状态而 BLOCKED；Yandex 97 图回执步骤明确为 synthetic fixtures only，不包含原始 97 张结果图回放或 Windows Chrome 实测。
- 本节源码审查 HEAD 为 8c9bfce2f3c7618e9aa2c1f328adde436e249552；对应 Actions Run 47612081456 当时为 pending，尚无 Job。前一轮 47611475167 的 320/321 CJS 失败定位为新增站点映射测试将 VM realm 数组直接传给 strictDeepEqual；已改为 host Array 后重新触发回归，待最新 Run 确认。不能把上一轮结果冒充当前 HEAD 结果。
- 本批没有 Windows Chrome 宿主回执，没有真实 Pinterest 三页性能证据，没有 Google/Bing/Yandex 真实上传与结果采集证据，没有 104 个正式引擎逐站通过证据，也没有发布正式安装包。001–012 全部保持开放，按原编号继续收口。

### 本节关键 Blob

- resource/learner.html：2823226fe4ae3da4128f47c5d52436568595c74b；resource/learner.js：9fd0596f062fee0f81189e177cd73727fe586c9e；resource/learner.css：8bdd53ffa1f8652745c322e131da2fe1ef2b706c。
- tests/main-v4-learner-navigation.cjs：697dcffbab0c87aca0ebcca33a019e4bfa530944；tests/main-v4-learner-stage-layout-dom.py：d1c46865eaf577a44f512c179fcf82793495b9d7。
- gallery.js：2087c22356937f98c2257284add34a4cda82367a；tests/gallery-patch6-behavior.cjs：047e66056530aadc66bfb81653c8f0e5da68b2da。
- tests/engine-registry.cjs：9cf4f82334601bca9729f5a031f0c3985fd0fd60；docs/ENGINE-144-CAPABILITY-MAP-2026-12-06.csv：06f852f7aa15e7471dea5b016f08a2d2e7103f67；tools/main_integration_guard.py：8c9bfce2f3c7618e9aa2c1f328adde436e249552。
- options.js：2cb47b8dc609dde70bb73a4bfd3a67365aa7f7a5；options.html：d9ed862c0616760cffbdef3b92c85f90f487107c；group-management.html：f36ed9c0defbc5c5dceec9e73fc8dd7dac791b43。


## 15. 2026-12-06｜学习台界面收束、图库回归恢复与下一轮准入

### 本轮新增源码调整

- 学习台五阶段保持独立：目标网站、操作录制、人工标记、页面与结果采集、规则与历史。
- 第 4 阶段将本标签草稿和跨浏览器重启暂停草稿的保存、恢复、删除操作收进「草稿与暂停状态管理」折叠区；主流程保留 4 个可见主要操作。
- 第 5 阶段的多范围授权录制和规则修订历史分别收进独立折叠区；规则历史导航会展开所有祖先 details。
- 辅助工具与资料整体默认折叠；人工标记区与「结果卡片字段映射与只读采样」使用不同名称，避免被误认为重复模块。
- 第 3 阶段点击「引用已点选上传控件」后，会自动展开辅助工具和上传规则试运行面板；仍要求用户选择测试图片、确认上传并人工核对，不自动重试。
- 当前静态结构核查：196 个唯一 DOM ID、details 标签全部闭合；第 4 阶段 4 个主操作可见，草稿区默认折叠；第 5 阶段多范围录制和修订历史默认折叠；辅助工具默认折叠。
- 图库空状态隐藏修复仍保留：`.empty-state[hidden]{display:none!important}`，并由实际计算样式断言覆盖。

### 回归证据

- Run 47610963729：**CJS 321/321 PASS，Python DOM 18/18 PASS**；覆盖学习台导航、标记器交互、阶段布局、图库空状态和图库预览像素路径。
- 此 Run 的最终语义继承与真实宿主验收门禁仍为 BLOCKED；I01–I12 所需 Windows Chrome、真实网站上传/服务端接收/结果分页/原图/图库归属等证据未齐。离线测试通过不替代实机验收。
- Run 47610596623 的唯一 CJS 失败已定位为 `main-v4-gallery-generation-joint.cjs` 使用旧图片加载代码截取边界；已改为当前 `img.addEventListener("load")` 与 `imageSources[0]` 入口，Run 476109 中该测试通过。
- Run 476103 的准入身份问题为 `gallery-patch6-behavior.cjs` 自身 test_blob 与 gallery.js 所引用的 test_blob 不一致；已统一为当前真实 Blob。当前 guard 的重复 test_blob 冲突核查为 0。
- 当前 HEAD 已继续增加第 4 阶段草稿折叠与对应测试；最新 Run 47611532941 仍为 pending，不能提前计为通过。Run 476109 的 TEST zip 不包含这项最新 UI 改动，不作为当前 HEAD 的交付包。

### 仍未关闭的产品缺口

- BUG-001-10「用户附件」仍未实现。当前学习台仅有 JSON 工作流导入和受限测试图片上传，不存在通用用户附件管理。为遵守现有手工学习边界，不擅自读取、解析或外传附件；后续如实现，必须先建立本机存储、用户主动选择、大小/类型限制、保留期限、单项删除/全部清除、导出和不自动上传的完整契约。
- 104 正式引擎仍为 104/104 `liveVerified=false`；47 条只读入口 HTTP 200、57 条未探测。HTTP 200 不代表上传、搜索、结果解析、分页或原图通过。
- EF-G 104 引擎规则矩阵：result-route unknown 61、result parser unknown 48、pagination unknown 48、upload unknown 61、method unknown 60、structure unknown 61、limits unknown 62、visual-entry unknown 64、popup unknown 71。
- M152 既有差距报告记录 24 个关键词入口仍使用通用结果解析回退、12 条分页声明缺少站点来源证据、88 条分页行为尚未声明。既有站点探测结果按原证据保留，不重复探测或把 HTTP 可达写成解析通过。
- 八步站点行为链已有记录、审查、GET/POST 受控试运行、数字分页和正式回执等能力；任意弹窗/点击、任意图片上传、原图权威认证和站点专属恢复仍受部署门禁限制，完整八步草稿不得冒充可部署规则。
- Windows Chrome、真实网站、原始素材和独立复审仍未验收；PR #100 保持 Draft，不合并、不发布。

### 当前继续顺序

1. 完成当前 HEAD 的 Run 476115 回归；runner 不可用则记录 pending/blocked，不虚构通过。
2. 收束 BUG-001-10 的本机附件契约，再决定实现；不绕过 manual-only 和隐私边界。
3. 按 104 引擎矩阵逐站补真实证据；区分专用解析器、通用回退和未知状态，不按目录数量核销。
4. 最后统一 Windows Chrome、真实网站、I01–I12、三轮独立审查、回退与发布许可验收。

### 当前最新源码 Blob

- resource/learner.html：98811be6de31afe1809de17ce2c20a3def7c3195。
- resource/learner.css：8bdd53ffa1f8652745c322e131da2fe1ef2b706c。
- resource/learner.js：9fd0596f062fee0f81189e177cd73727fe586c9e。
- tests/main-v4-learner-navigation.cjs：c2d053407a2725916ae3ff555cb74a9ec3262f5a。
- tests/main-v4-learner-stage-layout-dom.py：cd536b0e9bc7f4e91a4bdbb4c48f91f2e109fad9。
- tools/main_integration_guard.py：895330b1a9bb11b91c6f23e3c288d22945402f71。


## 16. 2026-12-06｜第二轮集中批次：工作台产品化、144 项映射与本机附件

### 本轮真实 Git / CI 身份

- 代码验收分支：integration/v4-convergence；本节自动化回归对应 PR #100 HEAD 555f2f8c93db324a08f306d2daa9d9e52a27aad4，PR 仍为 Draft / TEST-ONLY，目标 main，未合并。
- main 基线 SHA：225398c7beb6cdc11db7d733ac74ed1204566f1d；main 的 manifest.json 仍为 v1.19.31，开发分支为 V4.0.0.28。
- 最新完整自动化 Run：47630598036。全量 CJS 321/321 PASS；Python DOM 19/19 PASS；Resource Hub 简化/高级工作台 DOM、图库交接、四面板/IMU 导入、Yandex 地区专项、离线 Chromium 和 IndexedDB 下载核验均通过。
- 该 Run 的唯一最终失败是 I01–I12 语义/真实宿主准入门禁：7 项 PARTIAL、5 项 OPEN、0 项 PASS，review evidence 为空。不能把 CI 的代码测试和构建通过改写为真实网站或 Windows Chrome 验收通过。
- 同一 Run 构建的 JingSou-consolidated-local-test.zip 来自 PR merge checkout 48a1539a7b58705481798c4b1e042d51044c57f4，tree 9b9cbd59a562df4b08ad41640614fb6ab34efd1e；V4.0.0.28，共 206 个运行文件，8,857,181 bytes，SHA-256 54165561b98fabc91a1db0bc5db49b46faaa08d17fb5e905c2960860d9b273a8。BUILD-IDENTITY 标记 channel=TEST-ONLY、remote_sync=NOT_RUN、host_acceptance=NOT_RUN、independent_review=NOT_RUN、license_review=BLOCKED for public distribution；仅限私有开发测试，不得对外公开发布。Windows Chrome 实机验收尚未执行。

### 001–003｜学习台与标记/录制流程

- 五阶段现在是独立面板：目标网站、操作录制、人工标记、页面与结果采集、规则与历史；第 4/5 阶段的草稿、暂停状态、修订历史和多范围录制继续折叠管理。
- 辅助工具与资料默认折叠；禁用控件保留前置条件提示；阶段布局、导航、标记器和录制器已有 CJS/DOM 回归。
- BUG-001-10 已实现第一版「用户附件」本机库：独立 IndexedDB 数据库；必须由用户主动选择文件；支持 PDF/TXT/MD/JSON/CSV/PNG/JPG/WEBP；最多 20 个、单文件不超过 10 MiB、总量不超过 100 MiB；不预览、不解析、不上传；无自动过期，直到用户单项删除或清空；每项可下载原文件，另可导出只含元数据的 JSON 清单。
- learner-attachments-dom.py 已验证类型拒绝、页面重载持久化、原始字节下载、元数据清单导出、单项删除、10 MiB 限制、20 项限制、全部清除和零外部请求，8 项断言通过。
- 附件第一版目前是独立本机资料库，尚未绑定到某一条学习任务、行为链或规则记录；清单 JSON 不包含文件内容，也不支持从清单恢复。该边界已在界面说明，不宣称完整附件工作流已完成。

### 005｜图库空状态

- .empty-state[hidden]{display:none!important} 已在实际图库 CSS 中修复，回归直接断言 hidden 时计算样式为 none，显示时恢复 grid。
- 32×32 缩略图与原图的尺寸语义、真实图片 URL/naturalWidth/naturalHeight、批量操作范围和真实素材分辨率仍需实测；空状态 CSS 修复不能核销高清原图验收。

### 011｜全球视觉资源工作台

- Resource Hub 已重构为独立工作区：默认只呈现「输入关键词 → 选择网站 → 开始搜索」；资源搜索、资源库、历史资源分开；网站规则、采集器、图片证据和诊断默认收起，通过「显示高级工具」进入。
- 书签目录保留在搜索入口侧栏；资源库、历史、规则和采集不再混成一条长页面。学习台另有独立入口。
- Resource Hub 工作台 DOM 27 项通过；图库交接与 IMU 导入测试已改为先通过真实标签导航打开对应面板，再操作控件。
- 真实网站搜索成功率、结果采集、书签/收藏与正式执行器、规则/经验交接仍未实测，不能按界面出现核销闭环。

### 012｜144 项目录映射

- 144 行明细已落地到 docs/ENGINE-144-CAPABILITY-MAP-2026-12-06.csv，逐条记录站点组、地区、入口类别、主机、URL、上传/结果规则、实测状态和正式/候选双能力归属。
- 正式 104：reverse 44、keyword 54、design 6。候选 40：reverse 9、keyword 11、design 20；候选仍全部 disabled / non-executable，且没有上传/结果 adapter 规则。
- 144 行按规范化品牌/主机归为 70 个站点组，其中 6 个正式双能力组、1 个候选混合双能力组。原始 hostname 统计 58 与规范化组 70 是不同层级，不可混用为唯一网站数。
- 26 条 regionCandidate=true（Bing 16、Pinterest 10）已在两处管理页面显示「地区试验 · 未实测」并可筛选；仍保持正式目录注册与原有执行权限，不自动改成 disabled。
- 104/104 正式目录的 liveVerified=false。目录数量、规则映射和离线回归不等于 104 个真实网站可用。

### 本批次仍然开放的工作

- 004/006/007/010：Yandex TR/KZ、Bing、Google Lens 的真实上传、服务端接收、结果恢复、重复上传防护、任务/图库归属。
- 008：真实 Chrome 解码、真实供应商上传和诊断回读。
- 009：Pinterest 首批、三页总耗时、懒加载和续采完整性。
- 005：真实原图尺寸与批量操作范围。
- 001–003：Windows Chrome 跨标签、跨文档、真实站点的完整交接。
- I01–I12 仍为 7 PARTIAL / 5 OPEN / 0 PASS；PR #100 不合并、不发布。需要 Windows Chrome 或原始素材的项目继续标记 NOT_RUN/BLOCKED，不合成回执。

### 本轮复盘：下一次避免的低效做法

- 测试文件与 main_integration_guard.py 的精确 Blob pin 必须同一原子提交；拆成两次提交会触发中间 HEAD 的暂时性身份失败和重复 CI。
- UI DOM 测试必须加载页面实际 script 依赖顺序，并按用户可见的 Tab/Details 操作打开面板；不得用旧的手写脚本子集，也不得直接点击隐藏控件。
- 自动化测试、构建成功和真实宿主验收分开记账；最终准入门禁没有真实证据时必须保持 BLOCKED。

### 当前关键 Blob

- resource/learner.html：1a5ba69a18432d280e2fb19d48be0260eb15990b。
- resource/learner.css：1558c0d0170093a00d48637f5df67a5a81656159。
- resource/learner-attachments.js：02dafc7e75b93da2ef76bb8f85d6f456fd7da1b2。
- docs/ENGINE-144-CAPABILITY-MAP-2026-12-06.csv：06f852f7aa15e7471dea5b016f08a2d2e7103f67。
- tools/main_integration_guard.py：df62ccc17635b9b0648f0c7a31ce3ef44054543f。

- Run 47630598036 是 555f2f8c 之后的完整复核，CJS 321/321、Python DOM 19/19，所有源码/离线测试/构建步骤通过，仍只在 I01–I12 最终语义与真实宿主门禁处 BLOCKED。
- 本次台账/基线更新本身只改文档；运行时代码仍是上述 206 文件 TEST 构建。后续仅因文档提交触发的 CI 不视为新的运行时代码改动。


## 17. 2026-12-06｜PR #100 独立审查与 005 尺寸来源整改

### 审查身份与证据边界

- 审查起点：PR #100 HEAD `7e7f18901927a436093b6d3c5f77525edc45b3ec`，base `225398c7beb6cdc11db7d733ac74ed1204566f1d`。与前一代码测试 HEAD `555f2f8c` 相比，只有 2 个文档文件变化。
- Run 47630598036：CJS 321/321、Python DOM 19/19、离线 Chromium及 TEST 构建通过；I01–I12 最终准入失败。
- Run 47631051765：对应文档 HEAD，重复相同自动化与构建步骤，仍只在 I01–I12 最终准入失败。不得计作新增运行时代码功能回归。
- 两次安装包均有 206 个运行文件，逐文件比较仅 BUILD-IDENTITY.json 不同；Run 476310 的包为 8,857,180 bytes，SHA-256 `5c759450edd924568bdb83abb84bb31bd027dfa9654669502aef34da99efca4d`。该包仍是 TEST-ONLY，不是 Windows Chrome 实机验收包。
- I01–I12 为 7 PARTIAL / 5 OPEN / 0 PASS，所有 review_evidence 为空；PR review submissions 0、inline threads 0。本次代码审查不能替代所需的外部独立审批、宿主回执和许可审查。

### 005｜已定位的源码缺陷

- 高清筛选会优先加载 byte-verified 原图，普通视图仍加载 provider preview。
- 原图和预览共享同一 `img.onload` 回调；旧逻辑不区分当前实际加载源，把 `img.naturalWidth/naturalHeight` 一律写入 `image.width/image.height`，并回写所属原始记录。
- `gallery-quality.js` 的 `classify()` 将 `width/height` 当作预览像素；原图加载因此可能污染预览尺寸字段。原图核验状态后续失效或候选更新时，可能把原图尺寸误当成预览尺寸参与筛选。
- 修复：回调按实际加载 URL 与 `verifiedOriginalUrl`、`verifiedOriginalMatches()` 判断来源。原图加载只显示独立的原图核验尺寸，不覆盖预览 `width/height`；只有实际加载 provider preview（包括原图失败后的预览回退）才更新预览尺寸。
- 新增实际源码回调 VM 反例：原图加载不覆盖 32×32 预览尺寸；高清原图失败后回退仍记录预览自然尺寸；普通视图即使存在已核验原图也只记录预览自然尺寸。
- 修复后的 CI 需在本节对应审查提交上重新查询；CI 未通过前不得把 005 标记为自动化通过。即使自动化通过，真实素材、原图像素、批量操作和 Windows Chrome 图库验收仍未完成，005 保持 PARTIAL。

### 001–003、004–012 的核销结论

- 001–003：五阶段面板、录制/标记独立工作区、附件本机库有源码及离线测试；附件目前不绑定具体学习记录/行为链/规则，跨文档真实站点交接和 Windows Chrome 实机仍未完成。
- 004/006/007/010：Yandex TR/KZ、Bing、Google Lens 的真实上传、服务端接收、导航/刷新/切换标签恢复及结果归属仍 NOT_RUN。
- 005：本次修复预览尺寸污染；真实素材尺寸、原图/预览显示语义和批量操作仍待实测。
- 008：Chrome 原生解码、真实上传和诊断回读仍 NOT_RUN。
- 009：Pinterest 首批耗时、三页总耗时、漏图/重复图和续采完整性仍没有实站证据。
- 011：Resource Hub、书签与 144 项管理已有离线 UI/DOM 证据；真实站点搜索、采集及规则交接仍未验收。
- 012：144 条目录映射为 104 formal + 40 candidate；40 候选继续禁用。104 formal 的 liveVerified 为 0/104；执行矩阵 47 条只读入口 HTTP 200、57 条未探测，所有真实上传/接收/结果/分页/原图/图库归属仍 NOT_RUN。
- I01–I12 的状态不因本次静态审查或本机反例测试而升级。合并、发布、旧 refs 清理继续保持禁止，直至相应真实证据和审查门禁全部满足。

## 18. 2026-12-06｜学习台附件与图库回归收束

- 001：已有附件可显式关联到历史中选中的已保存工作流修订。关联包含站点、修订号和保存时间，写入前重新读取修订历史，支持解除及元数据清单导出。原文件继续保存在本机 IndexedDB。多标签写入的数量和总容量检查在同一写事务内完成。
- 005：Run [47635024097](https://github.com/hc1239154642-tech/-/actions/runs/47635024097) 查明唯一 CJS 失败为 `main-v4-gallery-generation-joint.cjs`。夹具执行实际图片加载回调时缺少当前图片源与索引，由后续提交 `6ceb34e9` 补齐。本轮保留该修复并复测。
- 仓库根目录 `AGENTS.md` 指向统一的会话启动规则，构建排除该开发文档。
- 001、005 仍待真实素材与 Windows Chrome 实机核销。其余各组的实站证据和 I01–I12 最终准入状态按当前台账执行。

## 9. 2026-12-06｜Run 47635670548 与 005 同源 URL 边界修复

- PR #100 审查 HEAD：`aa9cb2b03b705c2beae763b7832fa7c531982388`。
- Run [47635670548](https://github.com/hc1239154642-tech/-/actions/runs/47635670548)：CJS 321/321（175 retained pass、94 new pass、0 failure、0 missing）；Python DOM 19/19；Yandex 入口离线 DOM 7/7；Resource Hub DOM 27/27；设置页 2/2；录制/标记、四面板、暂停恢复和图库交互离线检查通过；离线 Chromium 扩展 smoke 与 IndexedDB/下载校验通过。
- TEST 构建：4.0.0.28，206 个运行文件，SHA-256 `1f810d450105a8a8db4bff1aba62b565c7985f7106f9ab24f57ecf98dd069377`；source_commit `108f2979e8bfa622f5ee665dfe91e5b17afcbffa`；`publish=NOT_PUBLISHED`。
- 最终准入仍 FAILURE：I01–I12 全部 STATUS_NOT_PASS；不得把自动化全绿记成产品验收通过。
- 独立复现 005 第二个边界：当 `verifiedOriginalUrl` 与预览 `url/originalUrl` 完全相同时，旧修复仍将同一图片误当成“原图专用源”提前返回，导致 `width/height` 留在旧 32×32；原图核验后来失效时，预览分类继续错误。
- 修复：只有加载源是已核验原图、且与预览源不同，才走原图专用早退；同 URL 的原图/预览作为同一资源处理，写入真实 naturalWidth/naturalHeight。新增实际 onload 回调反例，并验证核验失效后仍保留真实预览尺寸。
- 本次源码与测试提交之后必须重新执行 CI；本节中的 Run 476356 是修复前证据，不能替代修复后验证。

## 2026-12-06｜005 与 008 离线 Chromium 验证

- 验证起点为 PR #100 的 `d055fe46`，浏览器为 Linux Chromium 156.0.8078.79。
- 005：用本地生成的 32×32 预览和 2400×1800 原图触发真实图片加载事件，确认原图与预览尺寸分别保留。复现高清原图加载失败后已显示预览，但主尺寸仍标作原图的问题。回退现在显示实测预览尺寸及加载失败原因，原图核验记录独立保留。实际批量点击处理覆盖隐藏的已选图片及全部图集两个范围。
- 008：实际图片准备消息分支在 Chromium 中调用原生解码器。有效 PNG 返回可核验的 32×32 尺寸，保留 PNG 文件头的截断图返回 `SELECTED_IMAGE_DECODE_FAILED`。离线回读真实诊断序列化器输出，确认成功时保留源图及上传副本尺寸，失败时无尺寸核验标记。
- 扩展后的 Chromium 用例 9/9、图库行为 40/40、图库代际 41/41、图片准备 CJS 8/8。本轮图片响应和诊断写入使用离线夹具，真实供应商上传、真实素材及 Windows Chrome 仍待验收。

## 10. 2026-12-06｜Run 47636317802 最新修复后回归与准入核销

- PR #100 当前审查 HEAD：`d055fe465c1b965821f75f9c4b34c09c3001a7d0`；分支 `integration/v4-convergence`；Draft / TEST-ONLY；未合并。
- Run [47636317802](https://github.com/hc1239154642-tech/-/actions/runs/47636317802)：CJS 321/321（175 retained pass、94 new pass、0 new failure、0 missing）；Python DOM 19/19；Yandex 入口离线 DOM 7/7；Resource Hub DOM 27/27；两个设置管理页 2/2；录制、标记、导航、暂停恢复、图库交互和离线 Chromium 扩展 smoke 均通过；IndexedDB/下载与归档 CRC/精确回读通过。
- TEST 构建：4.0.0.28，206 个运行文件；SHA-256 `b35c88f96cb92c7e45519c40aacdf7e9d438bd4594a826104689e8eaf626ee03`；source_commit `e8844226c9eb34a02bc18ff06831eaaead3e7667`；`publish=NOT_PUBLISHED`。
- 最终结果仍为 FAILURE：I01–I12 全部 STATUS_NOT_PASS；当前台账 7 PARTIAL / 5 OPEN / 0 PASS；每组 `review_evidence=[]`。PR review submissions 与 inline review threads 仍为 0。不得将 CI 全绿解释为产品准入通过。
- 005：已覆盖“原图 URL 与预览 URL 不同”及“同一 URL 同时作为原图/预览”两条实际 onload 路径；第二条已验证在原图核验失效后，预览尺寸仍保留自然像素。该回归包含在本 Run 的 321/321 CJS 中。真实素材、原图失效回退和批量图库仍待实机。
- 001：附件可在附件库中关联到所选工作流修订，记录 site/rev/at，支持解除、元数据清单导出及 IndexedDB 回读。当前 DOM 测试对 `ResourceAdaptive.workflowHistory` 使用 mock，故“真实修订库→选择→关联→回读”的端到端整合仍需补验；Windows Chrome 跨文档交接仍未完成。
- 012：144 条目录仍为 104 formal + 40 candidate，70 个归一化站点组；104 formal 的 `liveVerified=false` 仍为 104/104。执行矩阵 47 个只读入口 HTTP 200、57 个未探测；104/104 的 Windows Chrome 上传、服务端接收、结果路由/解析、分页、原图与图库归属仍 NOT_RUN。40 个候选继续 disabled/non-executable。
- 上传适配器统计口径：41 条 formal 记录在显式 upload rule 表中有 direct/shared 规则；`znzmo-visual` 与 `jjkjnet-visual` 由 `upload-runtime.js` 的专用逻辑处理，不应误算成无运行时适配；`yandex-ge` 保持手动入口。该口径只说明源码接入结构，不代表站点上传已验证。
- 真实网站上传、Windows Chrome、旧用户配置升级/回退、三轮独立审查和公开发行许可仍是阻断项。不得合并、发布或清理历史 refs。

## 2026-12-06｜重搜、学习台、Pinterest 与资源工作台集中验证

- 验证起点为 `7b940b61`。重搜行为回归执行实际后台分支，Chrome 标签 API 使用夹具。成功提交时验证同组旧 A 关闭、失效原组场景旧 A 保留及 B 不变。失败场景有旧结果时仍绑定旧 A；零旧结果且新页面通过归属校验时可绑定新 A 供人工恢复。重搜行为 44/44，原群组恢复 6/6，图库代际 41/41。
- 学习台附件回归在离线 Chromium 中使用真实修订保存、历史刷新和选中逻辑，由本地适配器代替扩展存储；关联及附件字节由实际 IndexedDB 读写。页面重载后正确读取关联。五阶段布局、录制暂停恢复和标记归档等现有专项通过。
- Pinterest 三页控件使用离线夹具，运行真实续采控制器。首批先发布，三批合计四张唯一图，重复项保留新增来源；停止后保留已确认前缀，精确重放只发布新增图片，不匹配的前缀被拒绝。分页 DOM 14/14。
- 资源工作台在离线 Chromium 验证书签到命名图库交接、任务归属、历史恢复和资源库导入。书签 DOM 27/27、采集图库集成 31/31。旧的独立正式规则 DOM 夹具未通过当前 Hub 初始化，正式规则交接仍待独立端到端验证。
- Run [47636792383](https://github.com/hc1239154642-tech/-/actions/runs/47636792383) 的离线原生扩展 smoke 与构建步骤通过，证明首搜和图库启动。完整重搜标签生命周期仍待 Windows Chrome；真实站点、Pinterest 实际耗时及 I01–I12 正式准入未核销。

## 2026-12-06｜八步工作流集中批次

以 PR #100 的 `1b45720a` 为检查点。目标是经人工辅助记录入口、展开、提交、成功、采集、分页、原图与恢复，保存为可回读、可修订且经核验后可部署的规则。现有修订库、试运行、双样本部署和正式执行器继续共用。

| 审查轮次 | 根因、处理和证据 |
|---|---|
| 一 · 缺陷复现 | 以旧版编译器重放新增反例，入口标为“不适用”仍可生成 GET 执行投影。入口、提交、成功与采集是必需步骤，原逻辑将它们与可选步骤按相同条件处理。 |
| 二 · 整改与故障注入 | V6 编译与界面共用同一份阶段证据候选。核心四步，以及规则已配置的展开、分页或滚动、来源原图，必须绑定证据并人工确认。草稿继续可保存、回读和修订。专项 41/41，覆盖 GET/POST、可选步骤和历史正式标记引用精确修订的拒绝路径。 |
| 三 · 交叉回归 | 在同一工作树由两个实际 Agent 分别补反例和只读复核，公共编译接口由主线串行修改。修订库 17/17、多阶段观察 40/40、归档修订 14/14、工作流发布边界 64/64、书签执行交接 30/30、重搜行为 44/44，Pinterest 续采及学习台导航专项通过。容量、图片数和选择器长度完成边界二分。 |

当前正式执行能力仍以现有可核验的关键词 GET/POST 路径为限。人工上传、复杂交互、风险恢复及真实站点的端到端通用能力仍需验证。上述 Agent 复核和离线测试不替代外部独立审查或 Windows Chrome 实机。当前可用技能目录及工作区未找到 Software Development Audit Skill 数据飞轮，本批通过实际源码差异、边界测试与回执维护审计。此批未生成中间安装包。


## 2026-12-06｜八步统一执行计划：来源图片核验映射修复

- 实时 PR #100 HEAD 从 `334e1ad` 前进至 `48346c2416ef44f2e3215a53abee46c9f2ec7952`，先对比并继承并发的八步统一执行契约，不覆盖其他开发者成果。
- 根因：`workflowDraft` 已将经过规则和表单证据核验的原图阶段写为 `verify-publisher-image` / `existing-verifier`，但 `workflowExecutionPlan` 错读未放进 review 对象的 `publisherImageCandidate`，导致该合法候选被误标为 manual-review。实际抽取最新源码函数复现，整改前为 manual-review；整改后为 publisher-image-verifier。仅在 keyword 模式、有投影、阶段动作和 existing-verifier 同时成立时映射，不提升未通过或人工阶段权限。
- 使用实际源码函数进行四项独立条件的 16 组合穷举，16/16 通过（隔离函数运行，非完整浏览器/CI）。既有 V6 编译反例中追加真实规则正向与未核验否定断言；全量 CJS/CI 尚未执行完成。精确运行时/测试 Blob pin 同一提交更新。
- 001–003/011/I09：此修复仅限执行计划分类，不代表正式执行器或 Windows Chrome/真实网站已验收。旧 Hub 正式规则 DOM 初始化及现行派发路径的端到端整合仍开放；未修改历史完整测试断言，未打包、未合并、未发布。
- 通用 Skill V1.9.2 `8dc14277fe980e21993fac912910c1eb06644370`：ANTI-START-01/03/07/11/15，ANTI-FAIL-01/03；实时 HEAD、先失败反例后修、共享 guard 原子更新；NEW_ANTI_PATTERN=NONE。


## 2026-12-06｜八步执行契约与实际执行器对齐

- 基线 `658193d21033f45e0b338a7737dbe070d8897b8e`。逐段对照 `workflowFormAction`、Hub `runFormalSearch`、后台 `fillCustomReverseUpload` 与 `ResourceCollector.executeUploadFlow`。V4/V6 原生 GET 表单曾被执行计划错误归为模板直达；V8 上传执行器只核验稳定新增结果及封面 URL，却被计划错误归为原图核验。两处用真实抽取的执行计划函数复现。
- 业务源码整改：区分历史模板 GET、原生 GET、原生 POST；图片模式原图阶段保持人工核验（稳定封面不证明原图字节），分页/滚动只为可执行关键词投影分类。无自动追加上传/分页、无权限放宽、无版本迁移。保留现有真实上传/采集行为和原图独立核验门禁。
- 精确抽取函数，穷举 mode × form × projection × imageCandidate × pagination 共 96 组合，96/96 通过；现有 V4/V5/V6/V8 真实编译及 image fence CJS 增加对应断言，精确 Blob pins 同提交更新。新全量 CI 尚待对应 HEAD 回执。隔离函数不是原生宿主或真实站点验收。
- 001–003/011/I09：正式规则端到端 DOM 夹具仍开放；104 正式引擎实站验证、Windows Chrome、独立审查仍 NOT_RUN。网络 DNS 无法拉取完整 Git 仓库，未运行本地完整 CJS 或 DOM，不打包、不合并、不发布。
- Skill V1.9.2：复用 ANTI-START-01/03/07/11/15、ANTI-FAIL-01/03、ANTI-DELIVERY 证据分层；NEW_ANTI_PATTERN=NONE。


## 2026-12-06｜统一八步行为链正式接入门禁

- 产品目标：人工示范入口→展开→关键词提交/图片上传→成功判断→结果采集→分页→原图→失败恢复；保存可修订规则，通过独立样本核验再交正式执行器。不是简单操作回放，不把草稿、候选、页面可达或稳定封面当作完整执行能力。
- 实时基线 `673980bdf47e930845ad716d981bc52df4ab0d25`，继承其他开发者已提交的背景图片执行计划门禁与工作台规则预审。上一批 Run 47664030085、47664374354 已完成，唯一失败均为最终 I01–I12 准入。
- 修复共享契约检查：此前关键词投影只查阶段顺序及禁止重放，不核对实际适配器、站点、版本、人工/自动分类、错误暂停策略。新增 requireWorkflowExecutionPlan，试运行/部署投影、原生表单编译、已部署关键词规则回读、图片修订 fence 统一执行同一门禁；保留原始规则、已保存历史、动作执行方式和权限边界，不扩张未支持的图片分页与原图认证能力。
- 使用实际源码函数抽取运行 6 个正常计划及 96 个变异反例，6/6 正常、96/96 拒绝；现有真实规则编译 CJS 增加 V1/V4/V5/V6/V8 和被篡改计划的回归断言。完整 CJS/CI 未完成前不核销。旧 Hub 正式规则 DOM 初始化及现行派发端到端仍待补验，真实网站与 Windows Chrome 仍 NOT_RUN；不打包、不合并、不发布。
- 开工反模式预检：通用 Skill V1.9.2 `fd8ef1d60a4b77ed21ef13c451f2ae5d0618c016`；ANTI-START-01/03/07/11/15、ANTI-FAIL-06/13、ANTI-DELIVERY-01/13。执行真实入口对照、隔离函数反例、精确 pin 原子提交、远端回读。新增经验已归并 ANTI-START-07 及候选索引 FLY-JS-002；不另写复盘，NEW_ANTI_PATTERN=CANDIDATE。


## 2026-12-06｜最新执行器准入与全量回归（Run 47665554225）

- PR #100 当前 HEAD：`2b3a8cc8d920fedcd23ea39d3579e827e9745470`，Draft / TEST-ONLY，base `225398c7beb6cdc11db7d733ac74ed1204566f1d`，未合并。
- 本批在同一工作树中形成共享八步执行计划及强制准入函数 `requireWorkflowExecutionPlan`。统一核对站点、模式、八阶段顺序、各阶段实际适配器、人工/自动分类、错误暂停策略、禁止副作用重放和修订 fence。已接入关键词投影、原生 GET/POST 编译、正式关键词规则回读、图片行为链修订 fence；Hub 展示计划执行器。后台复用同一共享 fence，不保留第二套重复的执行计划准入逻辑。
- 图片原图仍保持人工核验，图片分页/滚动不被误标为已支持；恢复阶段固定暂停并人工处理。稳定封面 URL 不等于原图字节核验。未扩大权限、未把候选或录制动作提升为可执行命令。
- 定向验证：6 个正常计划通过、96 个变异计划拒绝；本地隔离函数测试不是实机证据。对应全量 Run [47665554225](https://github.com/hc1239154642-tech/-/actions/runs/47665554225)：CJS 321/321、Python DOM 19/19；Yandex 历史回执、B05/B06、两处引擎管理页、录制/标记、四面板、离线 Chromium、IndexedDB/下载校验及 TEST 构建步骤均 PASS。
- Run 的实际 merge checkout/source commit：`a8be2d6a4823104ba8febfd47776caa70c0d1b2e`；Tree `80a445af7bd6de936efad3751423213fe95227f2`。TEST ZIP：206 个运行文件，8,863,174 bytes，SHA-256 `b6c236f21d4ae9d866bc0eacda49c9201feb7863330271cba5c203a66f535f06`。仅作 CI 身份和回归证据，不作为中间安装包交付。
- 最终准入仍 FAILURE：I01–I12 全部未达到 PASS。Windows Chrome、真实网站完整行为链、真实上传/服务端接收/分页/原图、外部独立审查及公开发行许可仍未通过；PR 保持 Draft，不合并、不发布、不清理历史 refs。
- 通用 Skill 实时核验：V1.9.2，main `fd8ef1d60a4b77ed21ef13c451f2ae5d0618c016`。开工预检复用 ANTI-START-01/03/07/11/15、ANTI-FAIL-06/13、ANTI-DELIVERY-01/13；复用现有候选 FLY-JS-002，不复制规则、不重复写复盘。


## 2026-12-06｜最新八步学习台 Chromium 初始化阻断诊断

- 实时 HEAD `c0f55696935896b2096fd831248a3c9258e546ca`，PR #100 Draft / TEST-ONLY。最新 Run [47666661500](https://github.com/hc1239154642-tech/-/actions/runs/47666661500)：CJS、Python DOM 早期分组、图片准备、离线 Chromium 图片输入/图库和下载证据步骤通过；八步学习/试运行/正式执行 DOM 集成在 `loaded&&!busy` 初始化等待超时，未进入实际试运行断言。最终 I01–I12 仍全部 STATUS_NOT_PASS。
- 分类：当前证据仅能确认测试夹具初始化超时，尚不能归因于产品源码。禁止猜测性改业务代码或重复跑全量 CI。对 `tests/bml-workflow-trial-dom.py` 增加 pageerror、console error、初始化 status/busy/loaded 采集，下一次运行直接打印首个真实初始化异常；该诊断修改被 guard 精确 pin。收到新错误证据后再按具体初始化链修复，并重跑该 DOM 用例及相关 CJS/DOM 回归。
- 初步误判更正：`requireWorkflowExecutionPlan` 函数定义无递归；此前只看筛选输出相邻行造成误判，已回查完整定义确认。不得将此记作已发现产品 BUG。
- 反模式预检：Skill V1.9.2 `fd8ef1d60a4b77ed21ef13c451f2ae5d0618c016`；复用 ANTI-START-01/03/07/11/15、ANTI-FAIL-06/13、ANTI-DELIVERY-01/13。先读 Job/Step 与日志，区分夹具初始化、产品源码及最终准入；NEW_ANTI_PATTERN=NONE。
- 不打包、不合并、不发布、不清理 refs。

## 2026-12-06｜八步学习台 DOM 初始化夹具根因与修复

- Run 47668490964 的诊断日志已确认不是正式工作台源码递归或初始化故障，而是新增 Chromium 夹具漏加载真实页面依赖：`resource/identity.js` 未加载，导致 `JingSouIdentity unavailable`；后续 `resource/catalog.js` 无法注册 `ResourceCatalog`，资源库初始化拒绝，`loaded=false`。此前只检查等待超时不足以定位，已增加 pageerror/console/status 诊断。
- 修复 `tests/bml-workflow-trial-dom.py` 的脚本装载顺序，补齐并按 `hub.html` 依赖顺序加载 `search-scope.js`、`identity.js`、`identity-migration.js`、`bookmark-dispatch.js`、`history-bridge.js` 等真实依赖；不是修改产品运行代码或放宽初始化门禁。保留初始化失败时的诊断输出。更新 main_integration_guard 精确 Blob pin。
- Run 47668715480 暴露 guard pin 的另一项基线错误：该 DOM 测试在原 V4 source 中已存在，正确 before Blob 为 `f1a43854edc7a8c0144d0b9a3fa264a455d52381`，不能按新增文件写 before=None；已在后续提交纠正。不得把上一 Run 的 guard failure 当成业务源码回归。
- 本修复等待新的精确 HEAD CI 验证；若 DOM 通过，再检查试运行/正式部署断言和最终 I01–I12 准入。真实网站与 Windows Chrome仍 NOT_RUN，I01–I12 review_evidence 仍为空；不合并、不发布、不清理历史 refs。
- Skill V1.9.2 `fd8ef1d60a4b77ed21ef13c451f2ae5d0618c016`；复用 ANTI-FAIL-06/13、ANTI-START-07/11、ANTI-DELIVERY-13。根因分类为测试夹具依赖遗漏 + guard baseline pin 错误，未改业务运行逻辑；NEW_ANTI_PATTERN=NONE。


## 2026-12-06｜八步试运行 DOM 第二轮故障定位

- Run 47669230537：源码保护/历史 pin、CJS 全量差分、17 项原始 DOM、B05/B06、设置页和录制器回归均 PASS；八步试运行 DOM 已通过初始化、两关键词三页样本核验、admission 队列清空、复用已开标签、取消不沿用旧成功状态四项。
- 新失败发生在滚动试验复选框点击：Playwright 明确报告元素不可见。原因是控件位于默认隐藏的高级工作区；测试只展开了内部 details，没有按产品 UI 先点击“显示高级工具”并进入“高级采集与诊断”页。产品工作区的默认隐藏行为正确，属于测试操作路径遗漏。
- 修复测试：按真实 UI 点击 #toggleAdvancedMode，再点击 [data-workspace-tab=advanced]，随后展开内部 details 并勾选滚动。加载真实 workspace-mode.js，不直接移除 hidden 属性、不绕过用户交互。更新精确 Blob pin。
- 此修改等待下一精确 HEAD CI；后续断点、修订保存、双样本部署、GET/POST 两种正式交接继续按原测试顺序执行。I01–I12 仍全部 STATUS_NOT_PASS；实站与 Windows Chrome NOT_RUN。
- Skill V1.9.2；复用 ANTI-FAIL-06/13、ANTI-START-03/07、ANTI-DELIVERY-13；NEW_ANTI_PATTERN=NONE。


## 2026-12-07｜正式执行器 POST + 分页组合回归初始化诊断

- 精确 Run [47669721569](https://github.com/hc1239154642-tech/-/actions/runs/47669721569)，PR HEAD `9487aaa413ad80affd97633db5391c1451466819`。预检 10/10、试运行 15/15、默认正式 GET/采集/恢复及分页前置相关测试通过；唯一八步集成测试失败出现在 `WF_POST=1 WF_PAGE=1 python tests/bml-workflow-v4-formal-dom.py` 第二次启动的 `loaded&&!busy` 等待。前一次默认 `python tests/bml-workflow-v4-formal-dom.py` 已完成其 15/15 断言。失败发生在 POST+分页场景任何业务断言之前，不能归因 POST/分页功能，也不能归因产品运行源码。
- 上轮新增诊断曾加在 trial DOM 文件，未覆盖真正失败的 formal DOM；本轮更正为对 `tests/bml-workflow-v4-formal-dom.py` 增加 pageerror、console error、初始化状态、关键模块可用性、状态栏和注入脚本清单采集，失败时输出 `WORKFLOW_FORMAL_INIT_DIAGNOSTICS`。该文件原本与 V4 源文件相同（before Blob `be53dd84d2c51acd9635b7c64968bc2b56afa0d8`），新改动按精确 before/after/test Blob 加入 `main_integration_guard.py`，不放宽准入。
- 下一步按新日志区分：页面异常/缺少依赖→修正测试夹具装载；无异常但加载慢→核对真实初始化阶段与耗时后才调整等待条件；资源库校验失败→保留完整状态错误并修复对应输入/夹具。禁止直接把 7 秒改大掩盖错误。
- I01–I12 `review_evidence` 仍全部为空；本次仅修复测试诊断可观测性，不改变业务源码，不宣称八步端到端已通过。Windows Chrome、真实网站上传/结果采集及独立审查仍 NOT_RUN；PR 保持 Draft / TEST-ONLY，不合并、不发布、不清理历史 refs。
- Skill V1.9.2 预检继续复用 ANTI-FAIL-06/13、ANTI-START-03/07/11、ANTI-DELIVERY-13；NEW_ANTI_PATTERN=NONE。


## 2026-12-07｜正式执行 DOM 诊断夹具自身错误更正

- 精确 Run [47671084434](https://github.com/hc1239154642-tech/-/actions/runs/47671084434)：预检 10/10、试运行 15/15、默认正式流程 15/15 通过；`WF_POST=1 WF_PAGE=1` 第二次正式 DOM 初始化仍在 7 秒等待超时。上一提交的诊断没有实际安装 pageerror/console 监听器：原因是测试把 `page.set_content(html)` 写在一行内，补丁锚点误含行首空格，替换未命中；诊断 except 随后因 `page_errors` 未定义报 NameError。该错误属于诊断夹具本身，不是产品源码。
- 本次已按真实单行语句重新插入监听器，并保持超时诊断输出；同步更新 formal DOM 测试的精确 Blob pin。before 仍是原 V4 baseline `be53dd84d2c51acd9635b7c64968bc2b56afa0d8`，不伪造新增文件身份。
- 下一次精确 HEAD CI 将给出 `WORKFLOW_FORMAL_INIT_DIAGNOSTICS`。在拿到它之前，不改产品初始化、不加长 timeout、不把失败归因于 POST/分页。其余独立支线继续按当前证据推进。


## 2026-12-07｜正式执行 DOM 缺失依赖根因确认与修复

- 纠正前两条 2026-12-07 记录中的测试归属：Run 47669721569 / 47671084434 的 `TOTAL 15/15 PASS` 属于前置 `bml-workflow-trial-dom.py`，不是 `bml-workflow-v4-formal-dom.py`。正式 DOM 第一次执行即在初始化阶段失败；`WF_POST=1 WF_PAGE=1` 后续场景没有执行。此前将 15/15 误记为默认正式流程通过、将失败误归于第二次 POST+分页启动，均以本条更正为准。
- Run [47671736306](https://github.com/hc1239154642-tech/-/actions/runs/47671736306) 的有效诊断：`pageErrors=[JingSouIdentity unavailable, JingSouIdentity unavailable, ResourceCatalog is not defined]`；`ResourceCatalog`、`ResourceAdaptive`、`JingSouIdentity`、`ResourceHistoryBridge` 缺失；Hub 状态 `读取失败：已保存资源库或规则损坏，已禁止写入；可导入有效备份：ResourceCatalog is not defined`，`loaded=false`。根因是 `tests/bml-workflow-v4-formal-dom.py` 手写依赖列表漏载 `resource/search-scope.js`、`resource/identity.js`、`resource/identity-migration.js`、`resource/bookmark-dispatch.js`、`resource/history-bridge.js`、视觉依赖等，导致 `resource/catalog.js` 无法注册 ResourceCatalog，随后 adaptive 无法初始化。不是产品运行代码缺陷，不是 POST/分页行为失败。
- 修复：formal DOM 测试按已通过的 trial DOM 真实依赖顺序加载同一组 19 个模块；在初始化前增加关键依赖全量存在断言，若缺模块立即输出 `WORKFLOW_FORMAL_DEPENDENCY_DIAGNOSTICS` 并失败，不再等待 7 秒后模糊超时。正式 DOM 原始 before Blob 保持 `be53dd84d2c51acd9635b7c64968bc2b56afa0d8`，更新 after/test Blob 精确 pin。
- 本次仍只改测试夹具、guard 和报告，不改产品运行时代码、不放宽功能门禁。下一精确 HEAD CI 必须确认正式 GET、POST、分页及故障注入分支实际执行，再看其业务断言；此前这些分支均不能记作 PASS。


## 2026-12-07｜正式搜索回执测试与当前实现对齐

- Run [47672411050](https://github.com/hc1239154642-tech/-/actions/runs/47672411050)：正式 DOM 已成功加载 19 项生产依赖，完成未跟踪规则拒绝、双关键词部署及两次真实 handler 表单提交（mock Chrome transport）断言；下一步失败位于 `run('glass')` 的状态断言。根因是旧测试仍期待 `打开 1/1` / `打开 0/1`，但当前 `resource/hub.js` 的统一书签派发状态已改为 `已验证 N，仅打开 N，失败 N / 总数`，不是执行器提交失败。
- 修复测试断言，不改产品文案：新增 `expect_search()`，分别核验 completed/opened/failed 三个计数；将正常执行、重复 URL、关键词编码拒绝、修订变化、权限撤销、不确定提交、POST pending、稳定回读及故障注入分支映射到精确回执计数。保留原有 `submits`、`created`、`scans`、checkpoint 和资源库快照断言，避免只按文案通过。
- 当前修复仍待精确 HEAD CI。后续默认 GET 正式链与 `WF_POST=1 WF_PAGE=1` POST+分页链必须都实际跑完；任何断言失败继续按状态/副作用/标签/持久化证据定位，不放宽门禁。


## 2026-12-07｜正式搜索 DOM 测试补齐真实“生成计划→打开”操作

- Run [47673181664](https://github.com/hc1239154642-tech/-/actions/runs/47673181664)：初始化依赖修复后，预检 10/10、试运行 15/15 通过；正式规则部署两次实际 handler 表单提交和持久化标记通过。正式搜索断言拿到空状态字符串，回查发现不是回执文案错误：`resource/hub.js` 的 `render()` 会清空旧 searchPlan 并禁用 `#open`；产品要求先点击 `#plan` 生成与当前关键词/书签选择绑定的新计划，再打开。旧测试只设置 bookmark `selected` 后直接点击禁用的 `#open`，没有执行用户真实操作顺序，故 click 无效，`#status` 保持空字符串。
- 修复 `run(q)`：设置书签选择和关键词→断言打开按钮仍禁用→点击“生成搜索计划”→断言 `searchPlan.length===1`、`searchTargets.size===1`、打开按钮启用及生成回执→点击打开→等待实际 handler 完成。保留 `expect_search()` 对 completed/opened/failed 三个回执计数的精确核对。仅修正测试操作路径，不改产品代码、不启用旧计划、不绕过禁用门禁。
- 同一轮 012/104 静态交叉复核：144 行能力图 = 104 formal + 40 candidate；正式 104 ID 与执行矩阵 104 ID 精确一一对应，无重复、无缺失，分类 44 reverse / 54 keyword / 6 design；归一化站点组 70。六个正式 reverse+keyword 双能力组为 Google、Bing、Yandex、Baidu、Pinterest、Sogou；`so-images` 正式关键词项与 `v4-360-visual` 候选反向项组成唯一 candidate-mixed `so` 组，候选仍禁用；3d66、znzmo、jjkjnet 为正式 design+reverse 混合组，不误算成 keyword 双能力。
- 逐条能力边界复核：`yandex-ge`、`lianty`、`3d66-image` 当前 result_rule 为 none，分别保持 assisted/manual、需官方客户端或结果自动采集未接入的限制；`znzmo-visual` 与 `jjkjnet-visual` 虽 upload_rule 字段为 none，但有专用 upload-runtime 代码，不按字段空值误判为无上传实现。此为源码映射审计，不是实站 PASS。
- 104 站点执行矩阵：47/104 仅公开 GET 入口 HTTP 200，57/104 未探测；104/104 Windows Chrome 上传、服务端接收、结果路由/解析、分页、原图、图库归属、重复上传/卡片和恢复仍 NOT_RUN，hostAcceptance 104 OPEN。不得将目录对齐、HTTP 200 或适配器代码存在写成站点验收。


## 2026-12-07｜正式搜索任务历史准入夹具补齐与前项纠正

- 纠正 Run [47673181664](https://github.com/hc1239154642-tech/-/actions/runs/47673181664) 的前一轮根因描述：`expect_search` 收到的空字符串不是单纯的旧状态文案；补齐“生成计划→打开”后，真实回执进一步显示 `搜索任务历史未能建立（身份冲突或存储失败）`。回查 `startBookmarkSearchHistory()`，正式搜索在打开任何网站前必须获得后台历史准入回执；当前 formal DOM 的 `chrome.runtime` mock 仅提供 `getManifest`，没有 `sendMessage`，导致调用抛错并按 fail-closed 规则拒绝派发。此前“旧状态文案是根因”表述不准确，以本条为准。
- 修复测试夹具：显式设置 `historyEnabled=false`，并为 `bookmarkSearchHistoryStart` 提供与真实后台关闭历史路径一致的 `{ok:true,recorded:false,historyDisabled:true}` 回执；其他未预期历史消息 fail closed。这样只隔离历史持久化子系统，继续测试正式执行器真实 handler、任务/标签/文档身份、表单提交和结果采集；不伪造历史已保存，也不绕过历史准入。
- 保留 `run(q)` 的真实操作顺序（选书签→输入关键词→生成计划→检查选中目标/按钮启用→打开），保留 completed/opened/failed 计数与 submits/created/scans/checkpoint 断言。历史开启/关闭本身由现有 bookmark history 专项回归覆盖，不在本用例重复模拟后台数据库。
- 下一精确 HEAD CI 必须先通过默认正式 GET，再通过 `WF_POST=1 WF_PAGE=1` POST+三页分页、去重、变更/替换文档、错误链接、冲突滚动和试运行回归；未跑到的分支一律 NOT_RUN。


## 2026-12-07｜正式搜索重复执行用例模拟真实输入事件

- Run [47674414441](https://github.com/hc1239154642-tech/-/actions/runs/47674414441)：预检 10/10、试运行 15/15、正式规则部署及首个正式关键词搜索均通过；首个正常搜索已核验 `已验证 1 / 仅打开 0 / 失败 0`，真实 handler 表单提交与 tab 创建计数正确。随后第二次测试失败发生在测试夹具自身的前置断言：它只用 `input.value=q` 改值，没有派发浏览器 `input` 事件，导致产品的 `keyword.oninput` 未运行，旧搜索计划和 `#open` 启用态未失效。
- 修复 `run(q)`：设置关键词后派发真实 `input` 事件，立即断言旧 `searchPlan` 清空、`searchTargets` 清空、打开按钮禁用，再点击“生成搜索计划”并核验新计划/选中目标/按钮状态，最后执行打开。该断言验证产品的计划失效保护，不绕过保护。
- 当前为测试交互时序修正，未修改业务源码。下一轮继续检查重复 URL 不重复提交、编码不兼容拒绝、规则修订失效、权限撤销、不确定提交不重试、POST pending 和分页边界；必须以精确 CI 输出为准。


## 2026-12-07｜来源图片核验测试补齐资源库工作区导航

- Run [47674947498](https://github.com/hc1239154642-tech/-/actions/runs/47674947498)：正式 GET 路径已通过部署、实际表单提交、重复提交拦截、修订变化、权限撤销、不确定提交、采集、双读、文档替换拦截、断点恢复和滚动增长检查；下一处失败在来源图片核验按钮的 Playwright click。
- 根因：`resource/hub.html` 的 `#workspaceLibraryPanel` 是独立标签面板，初始默认 `search`，带 `hidden`；测试虽然调用 `renderCatalog()`，却没有执行用户真实的“资源搜索→资源库”导航，故按钮位于隐藏面板，Playwright 等待可见性超时。源码中的 `renderCatalog()` 会在 `JingSouScopedLearning` 和 `JingSouHDBackground` 可用时生成“核验来源图片”按钮，不是按钮缺失或业务 handler 未接线。
- 修复测试：点击 `[data-workspace-tab="library"]`，断言 `#workspaceLibraryPanel` 可见、资源卡片存在、来源图片核验按钮存在，再点击按钮执行原有核验、来源声明变化、持久化绑定和恢复断言。只补齐真实导航，不改产品 UI。
- 默认 GET 链此前已完成到来源图片核验入口；新测试需确认该段完整通过，再继续 POST+分页独立分支。Windows Chrome 和真实站点仍未执行。


## 2026-12-07｜来源图片核验副作用计数诊断

- Run [47675880638](https://github.com/hc1239154642-tech/-/actions/runs/47675880638)：资源库标签导航、面板可见性、资源卡片及“核验来源图片”按钮定位均通过；正式 GET 路径前序断言通过。点击来源图片核验后，来源声明图片链接和“原图身份未确认”文案断言通过；下一条 `imageReads===2 && submits===before` 副作用计数断言失败。
- 当前证据只能确认来源图片 UI handler 已运行并生成声明图片链接，不能确认两次字节读取次数或提交计数是否符合预期。未将其归因于产品缺陷或测试错误。本次增加精确诊断：按钮所属卡片文本/链接、imageReads、submits、click 前计数、创建标签及最终状态；将比较写成独立数值断言，下一轮据真实值区分来源 URL、图片 descriptor 读取次数、意外表单提交或测试计数问题。
- 仅更新测试与 guard，不修改 `resource/hub.js`、`resource/scoped-learning.js`、`gallery-hd-background.js` 等业务源码；不降低两次独立字节读取和无表单提交的原验收要求。


## 2026-12-07｜来源图片核验四次读取边界确认

- Run [47676884920](https://github.com/hc1239154642-tech/-/actions/runs/47676884920) 的诊断值：`imageReads=4`、`submits=23` 与 click 前 `before=23` 完全一致、`created=24`，新增 tab URL 精确为被点击卡片的 `https://example.org/item/23/0`；来源声明链接和“原图身份未确认”状态已通过，原记录成功回读。
- 四次 descriptor 读取是当前设计要求，不是过量调用：`verifyPublisherImage()` 初次独立字节核验读取两次；`commit(...,beforeWrite=recheck)` 在持锁写入前调用 `recheckPublisherImage()`，重新完整核验两次，防止初次核验与持久化之间来源图片被替换。源码 `resource/hub.js:1049-1053` 与 `resource/scoped-learning.js:recheckPublisherImage` 明确形成该调用链。
- 修正测试：期待 `imageReads===4`；分别断言 `submits` 未增加、只创建一个来源详情 tab 且 URL 与当前卡片来源链接完全一致；保留记录绑定、SHA-256、尺寸、未认证状态及损坏凭据拒绝断言。没有降低读取次数，也没有修改产品源码。
- 本轮正式 GET 主链已推进到来源图片核验与持久化回读；剩余同文件的来源声明变化、预提交变化、POST+分页分支仍须继续通过 CI。其他自动化 DOM、四面板、录制器、图库及下载步骤在该 Run 中均通过；TEST archive 因 step 17 失败而跳过，I01–I12 准入仍失败。


## 2026-12-07｜来源图片四次读取断言的测试缩进修正

- Run [47677584376](https://github.com/hc1239154642-tech/-/actions/runs/47677584376)：CJS 回归通过，正式 DOM 在执行来源图片断言前出现 Python `IndentationError`。原因是插入 `before_created` 计数时命中了文件中更早的同名 `before` 变量位置，且新断言多缩进一级；不是产品代码或图片核验失败。
- 已将 `before_created` 移至来源图片按钮点击前，统一该测试块缩进；保留四次读取、零额外表单提交、只开一个准确来源详情 tab 的断言。同步更新精确 guard Blob pin，重新跑完整 CI。


## 2026-12-07｜两张来源图片的正式部署核验计数修正

- Run [47678107541](https://github.com/hc1239154642-tech/-/actions/runs/47678107541)：CJS、17 个原 Python DOM、B05/B06、两页引擎管理、学习器/录制器、四面板、录制暂停、离线 Chromium 和 IndexedDB 下载检查均通过。八步 formal DOM 已通过来源图片核验、4 次读取（单张图片首次双读+提交前双读）、无额外表单提交、单详情页身份、证据回读、声明变化保留旧证据、预提交声明变化阻止部署等检查。
- 唯一下一处失败：`publisherImageLimit=2` 的正式规则成功部署后，测试仍期待 `imageReads===4`。回查 `resource/hub.js`：正式流程选择两个不同关键词结果详情页；每张图执行 `verifyPublisherImage` 两次独立字节读取，并在 `writePending(...,beforeWrite)` 中对每张图执行 `recheckPublisherImage` 再读两次。因此两张图总计 2 × (2+2) = 8 次，不是 4 次。
- 修复测试为 `imageReads===8`，并增加保存结果断言：恰好两张不同 URL 的图片有 publisherImage 证据、sourcePage 与 item.url 一致、SHA-256 匹配。保留声明变化、权限、提交与回读门禁；未修改业务源码。


## 2026-12-07｜统一修正所有双图片路径的读取计数契约

- 代码交叉核对 `verifyDeclaredWorkflowSamples()` 与 `deployWorkflowRules()`：两张不同详情页各自执行初次 `verifyPublisherImage` 双读，部署/试运行提交前再对每张图执行 `recheckPublisherImage` 双读，因此双图片正式部署及普通试运行都应 `imageReads=8`。正式采集的 `executeTask` 同样在 `writePending(...,beforeWrite)` 前重读两张图，正常提交也是 8。
- 已将剩余三处旧 `4` 计数改为 `8`：正式采集 `collect('formal-image')`、保存工作流普通试运行、含 searchReceipt 的正式部署；searchReceipt 自身仍为 4 次独立回执读取，不与 imageReads 混淆。
- 保留两个不同阶段的 4 次预期：`failCommit` 在写入前重核验前注入故障，故仅有两张图片初次双读共 4 次；从已持久化 staging batch 恢复时复用既有证据，不重复读图，仍为 4 次。不得把这两种故障/恢复场景改成 8。
- 本次只对齐测试断言与实际双读+预提交重核验实现，不改运行时代码；新增注释解释每条计数来源。最终需在精确 HEAD CI 验证整条默认 GET 与 POST+分页分支。


## 2026-12-07｜纠正规则部署与图库证据的持久化边界

- Run [47679345068](https://github.com/hc1239154642-tech/-/actions/runs/47679345068)：默认正式 GET 主流程已通过规则部署、重复/编码/权限/来源修订防护、表单执行、双读、采集、断点恢复、来源图片核验与持久化回读。新增的图库证据断言失败：规则部署完成后，`resourceHubAlphaV1.collection` 并不应该新增 publisherImage 条目。
- 回查 `deployWorkflowRules()`：两张来源图片证据保存在本次 `verifiedTabs[].images` 的临时核验上下文中，部署前重新核验；最终只提交 `collectRules` 中的新规则/修订，**不会改写图库 collection**。这与后续正式 `collectFormalSearch` 才把 `publisherImage` 写入具体资源条目的职责分离一致。原先“部署后图库中必须出现两条 publisherImage”的测试断言是错误的。
- 修复测试：部署前对 `collection` 做完整 JSON 快照，部署后断言图库结构不变；同时断言 `resourceHubAlphaV1.collectRules['0'].publisherImageLimit===2`，确认规则确实持久化。后续真实正式采集仍要求两条图片证据写入且 sourcePage/URL/SHA 绑定正确。
- 这次修复明确区分“部署阶段临时核验证据”与“正式采集阶段图库证据”，不修改产品源码，不把临时证据伪装成已入库图片。


## 2026-12-07｜业务回执与正式采集预提交复核计数补齐

- Run [47680091167](https://github.com/hc1239154642-tech/-/actions/runs/47680091167)：正式 GET 端到端已通过图片规则部署（8 次读取）、规则部署不改图库、正式采集写入两条图片证据、普通试运行双图复核、故障/恢复复用 staging 等检查；下一处断言在含 `searchReceipt` 的部署。
- `verifySearchReceipt()` 首次调用 `verifyBusinessReceipt()`：每个业务回执执行两次独立 fetch；部署写入前 `proof.recheck()` 调用 `recheckBusinessReceipt()`，再次完整执行两次 fetch。两个关键词的两个回执总计 2 × (2+2) = 8 次 `receiptReads`，不是旧测试的 4。已修正部署断言为 8。
- 同一保存规则后的正式采集 `collect('entry-full')` 有两个来源图片，每张图首次双读并在 `writePending` 前再次双读，总计 8 次 `imageReads`，已将旧的 4 修正为 8。
- 保留失败/恢复的 4 次：`failCommit`/内容故障在预提交重核验前中断，已完成两张图的首次双读共 4 次；恢复复用已暂存图片证据，不再次读取，仍为 4。`receipt-drift` 在首次业务回执双读后、提交前复核时检测操作标识变化，因此只增加 2 次回执 fetch，保留该断言。


## 2026-12-07｜集中核对暂存前后恢复边界与并列回归执行

- 真实 Run [47680745420](https://github.com/hc1239154642-tech/-/actions/runs/47680745420)，HEAD `b001e6fa8bc5b1485aa346773667f3c19ea5da5a`：GET 已通过保存规则的展开、提交、结果验证、滚动、两图采集与保存，失败位于 `entry-recover` 后的旧 `imageReads===4` 断言。原故障注入发生在第二次结果读取而非暂存后；`recoverFormalCollection` 复用原文档、重新核验业务回执与采集，并对两图执行首次双读和暂存前双读。已修正为验证失败时零图片读取、无持久化批次；恢复时 8 次图像读取、4 次回执读取、原搜索提交/展开计数不变、三项结果与两条来源证据精确绑定。此前 fully-staged `resumeTask` 零重新读取断言保留，不混淆两类恢复。
- 将八阶段 CI 的 preflight、trial、formal GET、formal POST+pagination 分别运行并输出 BML_RESULT/exit，所有失败仍使该 Step 失败；不再因 GET 先失败而跳过 POST。原有 CJS、17 组 DOM、离线 Chromium、构建、语义及真实宿主门禁保持。同步更新正式测试和 workflow 的精确 guard pins，不修改产品运行源码。
- 本地容器有 Chromium/Playwright，但 GitHub DNS 不可达，无法通过 git clone 取得完整源码运行；此次由远端 CI 执行，未冒充本地或实机验收。防重复低效：复用 Skill V1.9.3 ANTI-START-11/17、ANTI-FAIL-13/15/16；同类断言一批核对，独立失败不阻塞另一路测试。I01–I12 的实际审查证据仍为空，不放行合并。


## 2026-12-07｜图片学习规则修订门禁贯通正式采集及图库交接

- 精确基线 `355475b6d1a64bd11803af80a02daa50082737c7`，CI [47723522982](https://github.com/hc1239154642-tech/-/actions/runs/47723522982) 已结束：预检 10/10，试运行 15/15，正式 GET 43/43 全通过；POST+数字分页独立执行，失败位于 save(pack)，现行 V5 明确禁止 POST 与数字分页组合，非 GET 回归失败。不得仅删除限制。最终语义和实机仍未通过。
- 预检 Skill V1.9.3 `a9d41c393dec6c6c30688ec06d218a9cb524eb0d`，ANTI-START-07/11/17、ANTI-FAIL-13/15/16。发现 `openCustomReverseSearches` 上传结束后，`collectLearnedUploadCards` 及 `runLiveSearch` 仅查任务/引擎快照，未继续检查工作流 journal 修订。旧源码提取故障注入：第二次读取期间修订失效仍交接两张预览。
- 修改 background.js：复用 `readCurrentLearnedUploadRule`（包含 V8 imageWorkflowExecutionFence），当前身份门禁贯穿两次读取及图库交接，接收端在绑定文档/权限复核前后拒绝修订变化；回调只在当前内存中使用，不持久化，不扩大权限，不重新上传，保留旧规则及非原图标记。
- 实际抽取的生产函数/接收代码执行 11/11 正反路径（模拟 Chrome API，固定 HTTPS URL 替身，仅测修订身份链非 URL 校验）。原有全量 CJS `wf-learned-upload-gallery.cjs` 增加 4 项真实运行入口断言，更新精确 guard。完整 CJS/CI/真实宿主未运行；图片自动分页/原图/复杂恢复仍未完成，不核销 I07/I09/I10。NEW_ANTI_PATTERN=NONE（复用 ANTI-START-07）。


## 2026-12-07｜同一集中批次：POST 首次提交与结果页数字分页分离

- 基线 `d9713fe65d07c2a1837b81602a4c79edc8756716`，Run [47724359385](https://github.com/hc1239154642-tech/-/actions/runs/47724359385)：上一轮 CJS/原 DOM 与 GET 43/43 通过，POST+分页失败于编译器原限制；I01–I12 未通过。不是拆分新的开发批次。
- 真实缺口：POST 的结果 URL 可由服务器 303 返回固定数字页码，而原编译器把结果页参数和表单提交字段混同，拒绝 POST+分页；原 native form guard 也只允许 GET 带 pageParam。修改 adaptive.js 与 collector.js：POST 仅提交公开同源单关键词字段，pageParam 只验证结果 URL；必须已有人工分页观察、显式下一页链接、公开固定数字参数、唯一关键词和页码。仍拒绝敏感参数、额外表单字段、跨源、未知跳转；后续页复用现有 next-link 检查及只读采集，绝不重复 POST。GET 隐藏页码字段约束保持。
- 实际源码提取旧拒绝复现；新 admission 条件与 native guard 共 35/35 个固定组合通过（固定测试替身，非浏览器）。新增 CJS 编译器正反例、现有 POST DOM/FormData 11 个反例及 4 个正例、原有本地 HTTPS native fixture POST→303→GET→下一页 GET 3 项；将两种 POST 测试实际加入独立 CI 执行；原正式 GET 和 POST+分页用例保留。精确源码/测试/工作流 guard 同步更新，完整 CI 未完成，真实网站未验证。不核销 I07/I09/I10。未实现图片分页、图片原图或跨重启恢复。反模式预检复用 Skill V1.9.3 ANTI-START-07/11/17、ANTI-FAIL-13/15/16；本轮未增加同类重复规则。


## 2026-12-07｜同一集中批次：图片上传成功后的只读采集恢复

- 基线 `2aa0f92b31ac75f8fd24df783d7c924397cc5243`。已确认现有 collectExistingEngineResultsLocked 仅允许内置 reverse/keyword，不能把自定义学习引擎直接交给通用猜测解析。此轮只修复一次性上传已获稳定凭证后、正式双读遇到执行异常的当前任务恢复，不声称跨重启/任意新标签恢复。
- 实际源码旧版故障注入复现：第一次结果读取异常直接放弃。新 background.js 在只读执行中断时、同一任务/修订/授权仍有效且明确排除文档/任务变化错误后，额外独立绑定原 documentId 与 URL，丢弃半套读取结果，从头双读一次；最多一次恢复、不再上传、不重开网页、不绕过稳定覆盖证据。不符合权限、修订、来源文档或结果回执的情况保持失败/人工核对。恢复成功的图库状态记录 readRecovery=same-document-double-read，仍为预览、非原图。
- 提取实际生产函数 12/12 模拟边界通过，首次/二次读取中断、持续中断、上下文变化、损坏回执、权限/修订变化、恢复时文档/URL变化及内容漂移；全量现有 CJS 追加 6 个实际 live handler 故障用例，断言只上传一次、只开一个标签、无错误图库写入。精确 Blob pins 更新。完整 CI 及真实站点仍待验收，图片分页与原图链、跨重启恢复仍 OPEN。


## 2026-12-07｜同一集中批次：原生 HTTPS 回归夹具加载链

- 精确起点 `94a4ea36c6d251c8bbd1dec606a0cc591c29a949`，Run [47725819746](https://github.com/hc1239154642-tech/-/actions/runs/47725819746)，Job 146323835912。源码保护、完整 CJS、原 DOM、离线 Chromium 与下载检查通过；八阶段 preflight 10/10、trial 15/15、formal GET 43/43、formal POST+分页 8 组、POST 边界 102/102 通过。唯一八阶段子任务失败 post-native-https：`tests/bml-workflow-v5-post-dom.py:146`，`ReferenceError: JingSouGalleryQuality is not defined`。最终 I01–I12 仍失败，TEST build 跳过。
- 根因：`gallery-quality.js` 强制依赖 `JingSouIdentity`，正式 background.js 在其前加载 `resource/identity.js`，原生 HTTPS 测试的结果文档与详情文档两处脚本清单均漏载 identity。修复两处夹具并对齐相关生产脚本加载顺序，保留原有网络、双读、字节变化、POST 次数和来源证据断言；不改产品运行时代码，不降低任何门禁。同步两个精确 guard pin。
- 预检 Skill V1.9.3，复用 ANTI-START-07/11/17、ANTI-FAIL-13/15；本次仅对照实际 CI 日志与生产加载链，容器 GitHub DNS 不可达，未运行完整原生 HTTPS；修复后须以新 HEAD CI 验证。图片分页、原图链、跨文档/重启恢复、真实站点、Windows Chrome、三轮审查和最终准入均未核销。NEW_ANTI_PATTERN=NONE。


## 2026-12-07｜同一集中批次：图片学习读取恢复的身份错误反例补齐

- 精确基线 `0e3d9a5c37719a4cabc47f2d99dd1458b11bcfee`，Tree `c373f496630b834e4d3796b2d10c7a81844dd0c7`。已继承并发原生 HTTPS 夹具修复，不重复修改。对照实际 collectLearnedUploadCards 与 ResourceCollector.executeBound：已有恢复器区分只读传输中断与任务/文档身份失效，原有 live handler 回归未逐条覆盖九种明确拒绝错误。
- 从精确 HEAD 抽取实际生产函数，在隔离 JavaScript 环境用固定 HTTPS URL、权限、采集 API 替身注入 10 组：9 种明确身份错误各 1 次读取、0 次重绑定、0 结果；普通传输中断 3 次读取、1 次重绑定、2 条结果、1 次恢复回执。10/10 符合契约。固定替身不验证真实 URL 解析或 Chrome 行为。
- 在现有 wf-learned-upload-gallery.cjs 的真实 live handler 夹具追加 9 项拒绝错误，断言上传和开页均仅一次、读取一次、零重绑定、零图库发布、无恢复标记；原正反例保留，精确 guard 的 after/test_blob 原子更新。无运行时代码变化，不宣称新功能完成；新增 CJS 完整运行待对应 HEAD CI。
- Skill V1.9.3 `a9d41c393dec6c6c30688ec06d218a9cb524eb0d`，预检 ANTI-START-01/07/11/15/17、ANTI-FAIL-06/07/13/15、ANTI-DELIVERY-01/13：回读实时 PR/Tree、区分夹具与业务、故障注入、同步 pin；本地 git ls-remote DNS 不可达，Windows Chrome 和真实站点 NOT_RUN。NEW_ANTI_PATTERN=NONE。保持 Draft/TEST-ONLY，不打包、不合并、不发布。


## 2026-12-07｜同一集中批次：图片学习读取授权异常与文档身份拒绝恢复

- 精确基线 `9431224398703b6bf92c5e3718884f9c6a5488f0`，Tree `9deb0e5b33b1ced151db0af914f2e29879ec6d36`。回读 PR #100，Manifest 4.0.0.28，Run 47726966749 在本轮核验时 in_progress；原始台账与 Skill V1.9.3（main a9d41c393dec6c6c30688ec06d218a9cb524eb0d）已复核。本地 git ls-remote DNS 失败，不声称完整本地回归。
- 实际根因：ResourceCollector.executeBound 的 beforeAction 权限/规则查询抛错可穿透到 collectLearnedUploadCards 的通用传输中断捕获；旧逻辑将临时授权查询异常、Chrome host permission 异常、实际 extract 页面/框架身份异常误归为可恢复读取。使用原始 executeBound、extract、collectLearnedUploadCards 生产函数及固定 URL/API 替身复现四类错误在旧版错误恢复并返回两张预览。
- 最小修复 background.js：授权查询异常显式分类为 LEARNED_READ_AUTHORIZATION_UNCERTAIN 并禁止恢复；增加 Chrome 访问权限及现有采集器页面/框架身份错误拒绝边界。普通只读传输故障仍最多恢复一次，独立重绑定同一文档并重读两次；不再次上传、导航或发布错误图库证据。未修改共享 executeBound，不新建恢复器，不放宽其他门禁。
- 定向差分实际运行 10/10（V8，真实函数、固定 URL/API 替身，非 Chrome）：正常双读、传输恢复、动作前/读取后/恢复期间权限查询抛错、动作前/恢复期间撤权、host permission、页面及框架身份变化；旧版四类误恢复，新版全部符合预期。现有 wf-learned-upload-gallery.cjs 增加实际 executeBound 调用的十组反例/正例、live handler 权限查询异常及八类明确权限/页面/框架错误拒绝场景，保留原上传次数、标签次数、图库发布断言；完整新增 CJS 待精确 HEAD CI，整文件语法检查通过。原子更新 guard 的 background.js after 与测试 after/test_blob。
- 新源码 Blob `5148f70a3183808a83adb554e77b8a0420637542`；新测试 Blob `89c20fe3bfd107b91275fcecdb4cec5afe3f27da`。预检 ANTI-START-01/07/11/15/17、ANTI-FAIL-06/07/13/15、ANTI-DELIVERY-01/13：复用现有恢复器、真实故障差分、原子 pin、不把固定替身或历史 CI 作为实机证据。NEW_ANTI_PATTERN=NONE。图片分页、来源原图独立核验、跨重启持久化恢复仍 OPEN；真实站点、Windows Chrome、三轮审查、I01–I12 未核销。不打包、不合并、不发布。

## 2026-12-07｜同一集中批次：学习上传结果交接的末次文档核验

- 起点 `6fa3881`。Git 可读取远端分支与 PR HEAD。Run [47727794557](https://github.com/hc1239154642-tech/-/actions/runs/47727794557) 已结束，自动化与 TEST 构建通过，最终 I01–I12 准入失败。
- 最小反例在首次文档绑定后、规则与权限复核过程中替换同一 URL 的文档。旧生产处理器错误发布两张预览。将故障注入从初次采集缩小到图库交接后，复用精确文档绑定接口，在全部异步复核结束后重新核对原 documentId。失败走既有人工核对路径，不重新导航或上传。
- 本地 V8 夹具验证一次上传、一次开页、两次绑定检查、零错误图库发布。学习上传图库 64/64、上传规则产品化 50/50、八步工作流 48/48、图库代际 41/41，Pinterest 续采和书签执行专项同时通过。测试与生产 Blob 同步纳入源码保护。
- Software Development Audit Skill V1.9.3 `a9d41c393dec6c6c30688ec06d218a9cb524eb0d`。复用 ANTI-START-07/11/17、ANTI-FAIL-13/15、ANTI-DELIVERY-01/13。NEW_ANTI_PATTERN=NONE。图片自动分页、来源原图独立字节核验、跨浏览器重启恢复仍 OPEN。现场宿主、外部独立审查和最终准入仍未核销，本轮无新增安装包。
- 2026-12-07 集中批次继续整改：学习器上传结果现在显式拒绝携带未验证分页证据的回执，避免把首屏结果冒充完整连续采集；仅允许后续具备版本化 `paginationContract.version=1` 且有独立验证证据的流程进入分页实现。新增 `tests/wf-learned-upload-gallery.cjs` 回归，65/65 通过。该门禁不等于分页功能已完成；真实站点连续采集、原图独立字节核验、Windows Chrome 和 I01–I12 仍未验收。

## 2026-12-07｜本轮收束检查点

### 最新回读补记

- PR #100 已由用户授权合并，merge Commit `aa79f025ba479f08e0c2b7b7e000c3f79a777311`；运行源码检查点 `c73b93f8`。分页按已观察链接执行，同源文档绑定，逐页发布检查点；异常保留此前图库结果，停止导航重试。原图候选交接增加双读哈希、字节长度、MIME、最终 URL、解码尺寸观察证据；候选仍需独立审核，不自动授权规则或下载许可。
- 回归执行器 `003e925f54abeb1cc8c785a5209aeffc45e02701`：`IMU_SOURCE=/tmp/jingsou-imu-exact.js python3 tools/with_alpha4_replay.py python3 tests/ad-full-original-regression.py`，323/323 PASS，0 missing。夹具 SHA-256 `b520b9e4304c6f126419800233cf47dcd1e23e565bd01f23bc80d0ab104ebf2c`；运行前校验，仅迁移读取路径，不修改断言。
- 学习附件真实离线 Chromium DOM 已补跑通过；工作流 DOM 15/15。此结果替代下方历史环境阻断，不能作为 Windows 或真实网站验收。
- CI Run 47733228748 已结束 FAILURE，失败步骤为最终语义继承和真实宿主证据准入。完整 CI 不是全绿，I01–I12、独立审查和 Windows 实机仍待验收。

- 源码级集中回归：学习上传 65/65、规则产品化 50/50、八阶段工作流 48/48、工作流 DOM 15/15、资源工作台 DOM 27/27；集成保护检查 PASS。
- 学习附件 DOM 因执行环境缺少 Playwright Chromium 未执行；该环境阻断不计为通过。
- 本轮结论：源码与模拟门禁收束完成，但产品验收轮未完成。学习器图片分页连续采集、真实原图独立字节回读、真实 Chrome/MV3 重启、104 个正式引擎实站验证、I01–I12、三轮独立审查和 Windows 实机仍 OPEN。保持 Draft/TEST-ONLY，不生成正式安装包。


## 2026-12-07｜统一实机验收后集中整改（新现场编号 HOST-001—004）

- 权威起点 main `c96974d8703c285e40ed97ff960b95d31dddfc03` / Tree `cd228fe759b6c8c98d25486a9fd09f681782e1d6`，PR #101 已合并；V4.0.0.28 HOST-TEST ZIP 206 个运行文件，SHA256 `c12b11ab25ab142111f59898d9a60db3c97db9e891570dfe0b4f9c1bf8b5cf71` 已在容器实测重算，background.js 与 resource/hub.js 的 Blob 和 Git 一致。开发分支 `fix/v4-host-feedback-20261207`，同一大型整改批次，保留 main，禁止未授权合并/发行。现场编号与旧 001–012 活动台账区分，不恢复退役 BUG 表。
- 现场证据（脱敏）：同一任务 3 引擎，Pinterest DE 63 张，Google Lens 首次 UPLOAD_TARGET_HOST_MISMATCH 后重试 92 张，Yandex TR 首次 UPLOAD_PAGE_NOT_READY、第二次 SEARCH_TAB_REMOVED、第三次导出时未终止；队列等待 10.923 秒。原 JSON 和私人书签名称不写入 Git。
- HOST-001：原全局上传队列包含准备与实际写入。准备迁至锁外；精确输入通过同 URL/同 documentId 双读及动作前复验，三条有界直接通道可并行，焦点依赖路径仍串行，同一 tab 跨任务互斥。适用 Google/Bing/Pinterest 已确认入口及 TR 精确入口；未获直接证据的引擎保持保守旧路径。原策略日志仍有 upload-serial 标签，待统一诊断契约回归。不是所有引擎均已证明实际并发成功。
- HOST-002：TR 现场 `input.CbirCore-FileInput[type=file]`，accept=image/*、hidden；原 selector 已存在，真正阻断为 tab.complete 及后续通用文档绑定。仅严格 /gorsel/search?rpt=imageview 同域无歧义路由，在 loading + 已解析文档 + 唯一可用精确 input + 文档双读时允许 direct-only 交接。运行时再次以实际 VisualEntry.scan 与 safeFileInput 验证同一元素，不点击、不泛化选择器、不重放不明写入。其他采集与上传身份门禁不放宽。Google 首次跳转异常和 TR 站点接收/CBIR 结果/图库仍待现场。
- HOST-003：原 openSearches 仅打开 Google 定向页，单站正式搜索采集按钮与多选预期不符，状态输出藏于资源库。新增直接发起聚合按钮及独立 results panel，按当前 dispatch task ID 实时逐站显示成功/异常/定向链接预览；Google 只读同一文档双读，严格 q 与源站 origin 匹配，排除外源/广告/重复/过期任务，未获得稳定链接仍显式仅打开。复用已核验原生样本及已有 collectResources/历史身份，不把 Google 预览写成 native sample。正式采集保存后的原生条目刷新；Google 预览目前会话内可查看/收藏，尚未形成历史归档、恢复、原图和自动分页闭环；现有 1–10 站与公共 FIFO 约束未解除。
- HOST-004：资源库新增独立有界收藏数据、分类移动、搜索和明确移除操作；写入使用独立锁及回读，原采集快照不覆盖。结果页提供关键词、分类、站点筛选、排序、卡片/列表、来源及收藏，封面按原同源权限读取。旧兼容入口保留，尚未最终重排；下载、参考图搜索、批量收藏管理、历史快照/任务回读、全部管理模块最终布局待完成。

### 冻结的七界面验收契约（用户明确要求最终产品与概念示意一致）

| 页面 | 必须保留的布局及真实操作 |
|---|---|
| 资源搜索 | 左书签树、站点筛选/勾选；右关键词/以图搜图切换、选中网站原生/定向状态、单一主搜索按钮，开始即进入结果；普通模式不显示研发交接控件 |
| 聚合结果（已确认，不重新设计） | 顶部搜索框/参考图入口；全部、图片、文章、书籍、视频、PDF、PPT 分类栏；来源、相关度、卡片/列表；卡片封面/标题/来源、打开/收藏/按能力下载；各站实时状态、同群组重搜及历史交接 |
| 资源库 | 左个人分类及未分类，右检索/类型栏、卡片/列表、来源日期；收藏、分类、移动、批量操作，独立于新搜索 |
| 历史资源 | 搜索/日期/类型/勾选；任务列表含缩略图、关键词/图片、站点与计数；原任务打开、重搜、详情；按已选/7/15/30天/全部删除 |
| 网站规则 | 站点搜索及状态筛选、规则列表、详情/修订、试运行、学习台、版本回退；搜索/采集/分页/原图等独立能力状态 |
| 高级采集与诊断 | 运行中/成功/异常统计、任务进度列表、失败链细节、重检/补采/学习/导出，集中高级工具 |
| 学习台 | 目标网站、五阶段导航；左八步行为链、右当前节点/录制器/标记笔/采集器/附件；草稿、试运行、审核部署。八步为入口→展开→提交→成功→结果→分页→原图→恢复 |

最终以同一精确安装包运行截图和真实操作核对，桌面与窄屏布局、可见/禁用理由、状态与真实数据一致，禁止仅以控件存在或模拟卡片核销。上述源码检查点仅为本大型批次内部，七界面尚未全部达标。

### 本检查点实际测试与限制
- V8 生产函数提取、固定 URL/API 替身：上传调度 6/6（不同标签重叠、同标签互斥、缺控件、pending navigation、取消、同址换文档及正常 fallback组合）；定向预览 8/8（稳定/变化/外源/换文档/撤权/关键词错/导航/取消）；收藏 schema 5/5。收藏初次夹具误读 CommonJS 导出导致失败，纠正夹具后通过，不修改产品门禁。
- 容器离线真实 Chromium：重构 upload-runtime.js 后以 git hash-object 核实与本提交 Blob `5d01ec42d9cfae65240bc0ca0e13bbb9c8ce2374` 一致，hidden/重复/disabled/仅 camera/错 selector 5/5，成功仅一次 change、其他零文件写入且全部零点击。真实外站 URL 导航被环境策略 ERR_BLOCKED_BY_ADMINISTRATOR，改用 about:blank 离线 DOM 验证，未声称真实 Yandex 通过。
- 现有 CJS 和 DOM 测试文件扩充：实际调度、定向预览拒绝边界、收藏 schema、实际聚合界面与类别/来源/布局、收藏写入/重开、新任务隔离、Google DOM、实际 direct-only 上传。全量 CI 和新增完整 DOM 执行需以本提交 Run 为准；独立审查、Windows Chrome、I01–I12 不核销，不打中间安装包。
- Skill V1.9.3 `a9d41c393dec6c6c30688ec06d218a9cb524eb0d`，ANTI-START-01/07/11/15/17、ANTI-FAIL-06/07/13/15、ANTI-DELIVERY-01/13：先回读基线/已有 selector，修正全局锁与绑定根因，保留原权威存储，实际反例与精确 pin 同提交；环境、夹具、产品失败分离。NEW_ANTI_PATTERN=NONE。
