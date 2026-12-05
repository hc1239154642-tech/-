# M148D — 2026-12-01 47-record public entry probe evidence

Artifact: `jingsou-104-entry-surface-d244d845.zip`  
Artifact SHA-256: `76fe4f97ff1f4ebc586afebd22c4437fb21aea86ca4d9bad6ce478ee5e7aca6e`  
Probe commit: `d244d845f5690ca275c650f0fdd5b0aa872e089e`  
Generated: `2026-12-01T10:34:44.986327+00:00`

## Scope and result

This was a read-only public landing/entry URL GET probe only: 43 priority regional records plus 4 specialist reverse-search records. It performed no image upload, button click, submit, result collection, pagination, or authentication. It used an ephemeral browser context and did not alter `liveVerified`.

- 47 records inspected; 47 returned `ENTRY_REACHABLE` with HTTP 200.
- Family split: Google 8, Bing 9, Yandex 20, Pinterest 6, specialist 4.
- Acceptance flags: `liveVerifiedChanged=false`, `siteAdapterAcceptance=false`, `windowsChromeAcceptance=false`.

## Yandex TR observations

Two catalog records were reached:
- `yandex-tr`: `https://yandex.com.tr/gorsel/search?rpt=imageview`, HTTP 200, one `input[type=file]`, zero visible file inputs, no auth/challenge signal.
- `yandex-tr-images`: `https://yandex.com.tr/gorsel/search`, HTTP 200, one `input[type=file]`, zero visible file inputs, no auth/challenge signal.

This proves only that the public entry pages were reachable and the DOM exposed a hidden file input. It does **not** prove that Windows Chrome can set the file, that Yandex accepted the image, that the CBIR result route was reached, or that the result gallery was attributed to the correct task.

## 104-engine stage matrix

`docs/M148D-104-ENGINE-EXECUTION-MATRIX.csv` records all 104 formal engine identities. The 47 probe targets are labelled `ENTRY_REACHABLE`; the other 57 are `NOT_PROBED`. All 104 rows retain `hostAcceptance=OPEN`. Every upload, trigger/input association, server acceptance, result route, parser, pagination, original-image, gallery ownership, duplicate, counterexample and recovery gate remains `NOT_RUN`.

The separate 22-BUG ledger is maintained in `docs/M148D-104-ENGINE-AND-BUG22-HOST-ACCEPTANCE.csv`. No entry-probe status is promoted to a site-adapter or Windows Chrome pass.


## 2026-12-02 复测补充

复测仍为 46/47 入口可达。znzmo-visual 单站从默认 20 秒延长至 45 秒后仍然 TimeoutError，未获得 HTTP 状态码。其余 46 个入口均达到 DOMContentLoaded。全程没有执行上传、点击、搜索提交、采集或分页；因此该结果仅是入口 GET 可达性，不是搜索或采集验收。


## 2026-12-05 最新入口复测更正

Run 47450966124 / Artifact 15902762060：47 个目标中 46 个 HTTP 200，1 个 HTTP 502（jjkjnet-visual）。此前 2026-12-01 的 47/47 记录仅为历史探测，不应覆盖最新回执。该 502 只表示本次探测请求未获得成功入口响应，不推断站点永久不可用；不跟随跨站跳转、不自动重试、不升级或关闭 host gate。其余 57 个引擎未包含在本次入口目标中，仍为 NOT_PROBED。
