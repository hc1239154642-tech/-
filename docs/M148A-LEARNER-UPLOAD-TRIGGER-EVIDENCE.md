# M148A — 学习器上传触发器与真实文件控件关联证据

状态：源码与测试已提交到独立功能分支；尚未完成 CI、Windows Chrome 双样本实机和正式执行器验收。TEST-ONLY。

## 本轮发现的产品缺口

M146 已能让用户点选可见上传按钮/标签，并临时解析到唯一的真实 `input[type=file]`。但旧的 M148 版本化规则只保存顶层 triggerSelector/inputSelector，两个样本只保存 sampleId、documentHash 和新增结果数。它没有把每个独立样本当时的关联方法和结构证据纳入规则哈希；学习器登记流程也没有把点选回执传入版本化规则构建器。

## M148A 修改

1. 点选上传控件时，记录关联方法：`self`、`label-for`、`unique-ancestor` 或 `unique-document`。
2. 同时记录可见触发器和真实文件控件的结构摘要、两个唯一选择器及关联类型。
3. 验证时重新核对原触发器节点身份、触发器结构、真实 input 节点、input 结构和当前文档；替换触发器即使 selector 相同也失效。
4. 学习器的每次双读试验都必须引用当前文档的点选关联回执；对 documentId 做 SHA-256，不把原始文档 ID 写进规则。
5. 每个独立样本写入自己的关联证据：trigger/input selector、关联方法、trigger/input 结构 SHA-256、document hash、新增结果数量。
6. 规则构建器校验两个 sampleId 和 documentHash 均不同，且每个样本关联字段必须与规则顶层网站、触发器、input 选择器一致。
7. 登记流程真正调用 `jingsouBuildLearnedUploadRule` 并把生成的版本化规则交给 `jingsouRegisterLearnedUpload`；不再仅登记旧的未版本化 selector。
8. 正式执行器继续验证 rule hash、当前 revision、接收回执和状态；M148C 另行补充存储回读防陈旧快照。
9. 正式文件交接时，运行时重新识别 `self`、`label-for`、`unique-ancestor` 或 `unique-document` 关联方法，并要求该方法至少出现在当前版本的两个独立样本之一；不在样本证据中的关联方式直接拒绝。异步读取图片前后、文件赋值后均再次检查同一触发器节点和真实 input。 学习器还会把当前文档点选证据的结构摘要重新计算 SHA-256，并与当前文档的试验样本对照；重新点选后结构发生变化，必须在该文档重新观察后才能登记，不能沿用旧试验结果。

## 反例验证

保留并纳入现有负例套件：多个文件 input、头像/个人资料上传、已填充 input、capture input、禁用 input、触发器节点替换、跨文档身份变化。新增规则测试拒绝缺失关联证据、错误关联 selector、未知关联方法和无效结构哈希。

Chromium DOM 测试覆盖 label-for、唯一祖先、直接 input、自身文档唯一 input、多个 input 歧义、触发器替换，以及“当前关联方法未被双样本学习”时拒绝文件交接、重新点选后结构变化使当前文档样本失效。测试临时 fixture 仅用于自动化，不代表任何真实站点通过。

## 仍未关闭

- 两个真实网站页面、两个独立真实图片的 Windows Chrome 实机样本；
- 每个样本的真实上传接收和结果归属；
- 失败反例在目标网站上的实机验证；
- 规则正式批准、版本回读、撤销和回滚的宿主验收。

未关闭门禁不得提升为正式规则已产品化。
