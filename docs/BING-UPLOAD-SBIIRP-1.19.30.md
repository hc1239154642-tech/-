# Bing 视觉搜索：正式上传与结果确认｜P0 测试说明

## 实机故障证据
用户反馈 Bing 打开了带 `q`、`bcid` 和 `FORM=SBIIRP` 的页面，但未完成正式图片上传和视觉搜索。代表例：
`https://www.bing.com/search?q=保利熙园&bcid=T8fk9TOFT54KAJS9B2OqatUKYqrwYjhrkzU&FORM=SBIIRP&hq=1`

`bcid` 是搜索上下文线索，不能仅凭其存在认定本机图片确实由 Bing 接收。官方介绍的上传方式是 Bing 相机/Visual Search 上传入口：<https://support.microsoft.com/en-us/bing/using-bing-visual-search>。

## 主要修复
- `openVisualUploadPicker` 对 Bing 使用明确的 Visual Search/相机控件选择器。页面脚本延迟时有限重试，找不到入口即报告 `BING_VISUAL_SEARCH_TRIGGER_NOT_FOUND`，不把普通图片搜索页当上传成功。
- `setTrustedFileInput` 的 CDP 上传改为根据文件控件的 `accept`、名称、ID、上传面板字段筛选；Bing 优先 `newNavUploaderInput` 等视觉上传控件，拒绝头像/账号/音视频等输入。文件没有被目标控件接受时必须失败。
- `inspectVisualSearchResults` 对 `/search?...bcid...FORM=SBIIRP` 要求视觉匹配内容证据。即使普通关键词页有 30 张图片，也不应误报识图成功。
- 上述逻辑在实时搜索、单引擎重试、批量图片搜索间共用。

## 自动化验证
- `scripts/v1.19.30-bing-upload-test.mjs`：用户给定的实际 SBIIRP URL，普通文字搜索图不应判为完成视觉上传；具有视觉匹配区域的页面方可判定准备完成。
- `scripts/v1.19.30-bing-cdp-test.mjs`：模拟“个人头像上传 + Bing 专用图片上传”同时存在，实际执行选择表达式，必须选择后者；若只存在无关输入，必须拒绝。
- CI 同时继续执行 Google Lens、Pinterest、五批续采、原图来源以及质量管理回归。

## 实机门槛
只有在用户的 Windows Chrome/Edge 实际确认镜搜图片触发 Bing 相机上传、Bing 进入视觉匹配结果页、并成功追加图库结果之后，才能认定此故障验收通过。

**CI 成功 != 网站实机成功；本 PR 必须保持 Draft / TEST-ONLY。**
