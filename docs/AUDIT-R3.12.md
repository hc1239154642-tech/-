# JingSou R3.12 TEST — 本地整改与构建审查

- 版本：1.21.0.12；回退基线：JingSou-v1.21-M01-M08-R3.11.zip，SHA256 `d0c0ee2dda67b4d7293b2ccc4221040080e369b6b72c40e8c104c5e121a330ab`。
- 原基线文件保留：109/109；原资源 models/vendor/icons/LICENSES 字节完全一致。
- 60 个一方 JS 语法检查、Manifest/HTML 引用检查通过。2189 项 Node 断言通过；真实 Chromium 离线模拟 DOM 46 例、Canvas 旋转像素 8 例通过。
- 真实网站导航：测试环境拒绝外部页面访问。完整扩展实机加载：服务工作线程等待超时，未通过验收（不能据此判断本机 Chrome/Brave 是否正常）。
- GitHub：本地增量尚未与远端 R3.11 分支同步核验，不声明 Git 源码哈希一致。

## 实施清单
| 项目 | 状态 |
|---|---|
| KZ 新主页 | 修复 popup/gallery 提前转换 assist 导致旧 home 覆盖问题；后台与最终 URL 生成统一强制本地文件入口 https://yandex.kz/?source=tabbar；保留关键词及直接远程图片网址模式。旧配置 assist 路径测试通过，网站最终重定向仍待实测 |
| Pinterest | 精确红按钮候选脱离通用 220 个按钮上限，记录候选/拒绝数；合法区域导航有限等待；JP 空旧结果检测增强；六地区 42 个离线 DOM 样例通过；站点完整搜索未验收 |
| 首搜与重搜调度 | 共用 resolveQueuedEntry，重搜在锁定前聚焦，未完全合并两条调用链；结果上下文及部分结果事务尚待专项实测 |
| Lenso | 结果页精确新搜索按钮，专用文件控件、禁止交接后重复上传；首页旧控件保留，结果返回故障仍待真实验证 |
| 图片旋转 | 左右90°、自定义、还原、实际像素扩展不裁切、批量单张编辑；主面板与图集接入，按已有上传大小限制生成副本。单站重搜成功后提交独立参考图；旧图集全局视觉评分保持原任务参考图。原始文件未修改；动态GIF非零角度旋转为静态帧 |
| 旋转记录 | 诊断记录仅数值角度与尺寸，原始图片不写入 Bug 链；任务与批量独立记录 |
| Bug 链 | 继续使用 R3.11 文件名保存与回读；用户最新日志文件名已符合命名规范。历史日志回放通过不代表网站实测 |
| 图标 | 统一原本九类本地图标映射；官网资源下载 DNS 失败，未新增未核验图标；Pinterest/Lenso/链图云/3D溜溜/知末/集简等仍待正式资源 |
| Yandex TR | 原单次 SVG 重传逻辑保留，旧回归通过；实机不退化仍待验 |
| 百度、Google/Bing | 继承 R3.11，未取得本轮独立修复完成证据 |
| 发布 | TEST-ONLY；不将测试通过等同于所有缺陷关闭；Git 清理暂停 |

## 文件变动
- `adapters/upload-confirmation.js`
- `adapters/upload-runtime.js`
- `adapters/visual-entry.js`
- `background.js`
- `diagnostic-bugchain.js`
- `engines.js`
- `gallery.css`
- `gallery.html`
- `gallery.js`
- `manifest.json`
- `options.js`
- `popup.css`
- `popup.html`
- `popup.js`
- `image-rotation.js`（新增）
