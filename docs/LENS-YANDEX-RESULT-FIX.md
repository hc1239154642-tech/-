# 镜搜 V1.19.1 候选修复 · Google Lens / Yandex 无结果故障

## 已核对的程序缺陷
1. 本地图片原入口打开 `https://lens.google.com/`，并不能保证进入网页上传对话框。已调整为 Google 图片主页 `https://www.google.com/imghp`；Yandex 使用图片主页而非缺少参数的搜索路径。
2. 旧 CDP 上传用 `DOM.requestNode` 转换 objectId 为 nodeId；若无法取得有效 nodeId，导致文件始终未放入输入框。新实现直接使用 `DOM.setFileInputFiles({files,objectId})`，并在目标对象上检查 files、派发 input/change 事件。
3. 原逻辑等待固定时间后抓取所有网页图片，无法证明搜索提交成功。新实现验证 Lens / Yandex 结果页特征，再执行原图采集；超时给出当前页面地址和图片元素数量。
4. 原批量路径没有使用 CDP 真实上传，而是模拟 DataTransfer。已统一 CDP 上传逻辑并避免同一图片在批量路径重复提交。
5. 上传控件隐藏时，新增打开带明确“以图搜图 / 上传文件”标识的网页控件操作，仍由官网执行搜索，不要求用户登录，也不尝试绕过验证。

## 验证等级
- JavaScript V8 语法编译检查：通过。
- `scripts/lens-yandex-runtime-test.mjs`：模拟 CDP 成功、拒绝、attach 失败和异步结果加载四种情况。
- GitHub Actions 编译/模拟/打包：待最新提交的运行状态确定。
- 独立 Chromium 实际尝试打开 Google Images 与 Yandex Images：当前测试容器均返回 `net::ERR_BLOCKED_BY_ADMINISTRATOR`，说明本环境无法测试真实站点，**不等于搜索站点拒绝插件**。
- 真正的 Chrome/Edge 手动上传对照、官网页面 DOM、真实结果数量、原图下载、登录状态：**尚未验收**。

## 实机验收必须记录
- 使用独立浏览器用户配置安装本分支的测试 ZIP，加载 1 张本地 JPEG/PNG。
- 分别选中单个 Google Lens、单个 Yandex，确认官网实际上传和跳转结果。
- 检查诊断中的 URL、文件输入对象定位、结果页面数量、原图可用性，至少 5 张真实返回结果后才可标记为“搜索成功”。
- 批量 3 张图片分别在 Google Lens / Yandex 下成功返回结果，不能把空图或上传预览计入结果。
- 与官网手动操作比较；无法上传则记录页面 DOM / 控件变化，不以登录问题敷衍。
- **未经真实网站验证不得合并为正式稳定版。**

## 部署
此次源码保持 Manifest 1.19.0，作为 1.19.1 修复候选分支构建的 P0 TEST-ONLY 包；包名仍以 manifest 版本为准。正式版本号与升级发布应在实机验收后统一调整。
