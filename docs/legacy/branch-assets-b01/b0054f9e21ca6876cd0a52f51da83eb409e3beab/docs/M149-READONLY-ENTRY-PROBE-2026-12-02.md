# JingSou 104 引擎只读入口探测记录（2026-12-02）

## 执行身份

- GitHub Actions Run：46822859251
- 测试步骤：Read-only live entry-surface probe (43 regional + 4 specialist records)
- 探测器输出：47 条记录；全部 HTTP 200，最终状态均为 ENTRY_REACHABLE。
- Artifact：jingsou-104-entry-surface-054c80a8f1c2d0a961f2b8abb34f15cf460ed66f（Run artifact，保留 14 天）
- 本探测只执行只读入口可达性检查；没有上传图片、提交搜索、采集结果或执行副作用操作。

## 结果汇总

| 家族 | 记录数 | HTTP 200 / 可达 | HTML file input 计数 | 结论 |
|---|---:|---:|---:|---|
| Google Lens | 8 | 8 | 0 | 页面可达；静态响应未发现 file input，需浏览器 DOM/动态入口探测 |
| Bing Visual | 9 | 9 | 9（每站 1） | 页面可达且静态响应可见 file input；不等于上传成功 |
| Yandex | 20 | 20 | 18（18 站各 1；Georgia 两站为 0） | 页面可达；Georgia 需专项入口/地区路由调查 |
| Pinterest Lens | 6 | 6 | 0 | 页面可达；静态响应未发现 file input，需登录态/动态 DOM 专项探测 |
| 专业站点 | 4 | 4 | 4（Lianty、3D66 各 2；ZNZMO、JJKJNET 各 0） | 页面可达；存在不同入口形态，需逐站人工/DOM 证据 |

## 逐站明细

### Google Lens（8/8）
- google-lens
- google-lens-hk
- google-lens-jp
- google-lens-uk
- google-lens-de
- google-lens-fr
- google-lens-ca
- google-lens-au

均返回 HTTP 200，最终 host 为 www.google.com，fileInputs=0。

### Bing Visual（9/9）
- bing-visual
- bing-visual-us
- bing-visual-uk
- bing-visual-de
- bing-visual-fr
- bing-visual-jp
- bing-visual-ca
- bing-visual-au
- bing-visual-hk

均返回 HTTP 200，最终 host 为 www.bing.com，fileInputs=1。

### Yandex（20/20）
- yandex、yandex-ru、yandex-tr、yandex-kz、yandex-by、yandex-uz、yandex-az、yandex-ge、yandex-md、yandex-am
- yandex-images、yandex-ru-images、yandex-tr-images、yandex-kz-images、yandex-by-images、yandex-uz-images、yandex-az-images、yandex-ge-images、yandex-md-images、yandex-am-images

均返回 HTTP 200。除 yandex-ge 和 yandex-ge-images 外，其余 18 条 fileInputs=1；Georgia 两条 fileInputs=0。

### Pinterest Lens（6/6）
- pinterest-lens
- pinterest-lens-us
- pinterest-lens-uk
- pinterest-lens-de
- pinterest-lens-fr
- pinterest-lens-jp

均返回 HTTP 200，fileInputs=0。

### 专业站点（4/4）
- lianty：HTTP 200，fileInputs=2
- 3d66-image：HTTP 200，fileInputs=2
- znzmo-visual：HTTP 200，fileInputs=0
- jjkjnet-visual：HTTP 200，fileInputs=0

## 解释与边界

1. ENTRY_REACHABLE 仅表示探测请求获得可达页面，不代表入口按钮可见、文件选择器可操作、登录态可用、上传成功或搜索成功。
2. fileInputs=0 只表示当前只读探测所取得的静态响应未发现 input[type=file]；可能是动态渲染、登录态、客户端脚本或不同文档加载后才创建，不能直接判定网站不支持上传。
3. fileInputs=1/2 也不能证明该 input 是正确上传入口，更不能证明能通过浏览器扩展设置文件或得到服务器接受回执。
4. 本探测不改变 104-engine host acceptance ledger；104 个引擎的真实宿主验收仍保持 OPEN。

## 下一轮 P2 优先级

- P0 动态入口补探：Google Lens、Pinterest Lens（当前 14 条静态 fileInputs=0）。
- P1 地区专项：Yandex Georgia / Georgia Images 两条入口无静态 file input。
- P1 专业站点：ZNZMO、JJKJNET 的入口需人工确认；Lianty、3D66 两个 input 需判定实际用途。
- P2 上传/提交/回执：只在用户明确授权的实机样本上执行；逐站记录真实文件选择、字节身份、服务器接受和结果页证据。
- 所有 47 条 ENTRY_REACHABLE 保持“只读可达”状态，不得升格为 UPLOAD_VERIFIED 或 LIVE_ACCEPTED。
