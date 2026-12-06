# M156｜知末 3D / SU / CAD 三条剩余关键词路由核验（2026-12-04）

## 目标

根据正式 `engines.js` 的模板，最后检查尚未进行结果面探测的三个 generic fallback：
- 知末 3D：`/3d.html?keyword=`
- 知末 SU：`/su.html?keyword=`
- 知末 CAD：`/cad.html?keyword=`

三条路由均来自当前正式目录，不自行拼接其他搜索路径。

## 探测限制

精确 HTTPS host/path/query allowlist；只允许 `www.znzmo.com` 同源 GET。只读初始可见 DOM，不点击、不滚动、不登录、不上传、不下载、不跟随跨域重定向。结果卡候选必须同一可见节点同时包含图片、链接及至少 40 字文本。所有验收标记默认 false。
