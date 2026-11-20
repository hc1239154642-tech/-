# JingSou 1.19.0 — third-party asset provenance audit

Audit date: 2026-11-20. Evidence source: GitHub API tree and file reads. No assets are modified or removed by this audit.

## Upstream licenses

- `AInoob/NooBox`, default branch `bello`, `LICENSE` git blob `e5cf467a74f1aa7f2c5ec0edabe37c7268b05d36`: GNU GPL version 3.
- `RageCoke1466/NooBox`, default branch `master`, `LICENSE` git blob `18c6e1b70256f5bbf60730c8f325df74a819ddf1`: GNU GPL version 3.
- Both currently inspected branches contradict the prior MIT statement in `THIRD_PARTY_NOTICES.md`. A historical separately licensed version, if any, would need an identifiable tag/commit and verifiable grant; none was established in this review.

## Exact blob matches

The nine JingSou resources below match **both** NooBox trees by Git blob SHA. Git blob identity demonstrates identical content for the compared entries, not necessarily authorship or independent trademark rights.

| JingSou path | AInoob upstream path | RageCoke upstream path | Identical Git blob SHA |
|---|---|---|---|
| `icons/engines/ascii2d.png` | `src/images/engineLogos/ascii2d.png` | `src/assets/engineLogos/ascii2d.png` | `65eb9d37c8e5093aedad82a352e4ab925ac16870` |
| `icons/engines/baidu.png` | `src/images/engineLogos/baidu.png` | `src/assets/engineLogos/baidu.png` | `03861fdd68e14e7762d528e45b9f21e7745b2142` |
| `icons/engines/bing.png` | `src/images/engineLogos/bing.png` | `src/assets/engineLogos/bing.png` | `6847611ad1f27060c71d8c888ed900cbbfc64957` |
| `icons/engines/google.png` | `src/images/engineLogos/google.png` | `src/assets/engineLogos/google.png` | `5134c06769055b9a4a73521b0ddddf638e022939` |
| `icons/engines/iqdb.png` | `src/images/engineLogos/iqdb.png` | `src/assets/engineLogos/iqdb.png` | `7d67316080a6ccef18613f4e8a2f50ced16401d0` |
| `icons/engines/saucenao.png` | `src/images/engineLogos/saucenao.png` | `src/assets/engineLogos/saucenao.png` | `cf6a5e3c7bc8863eec6cc13076af6f7f5e0c8266` |
| `icons/engines/sogou.png` | `src/images/engineLogos/sogou.png` | `src/assets/engineLogos/sogou.png` | `e89822a0282b9b6399d9930e76655ea3c5499f39` |
| `icons/engines/tineye.png` | `src/images/engineLogos/tineye.png` | `src/assets/engineLogos/tineye.png` | `659b573b78a0d7b9ba1cb848c6d995aa0269ab27` |
| `icons/engines/yandex.png` | `src/images/engineLogos/yandex.png` | `src/assets/engineLogos/yandex.png` | `340514d75b77e431290e1cf0472200afe7d64b7e` |

## Other assets

- `icons/icon16.png`, `icons/icon32.png`, `icons/icon128.png`: Git blob SHAs differ from the identified NooBox main icon; this **does not prove** independent authorship, only non-identity for those compared files.
- `vendor/tf.min.js`, `vendor/mobilenet.min.js`, `models/mobilenet/*`: `THIRD_PARTY_NOTICES.md` identifies TensorFlow.js, MobileNet and Apache-2.0. This review has **not** independently verified the model publisher, weights license or upstream byte-for-byte checksum.
- Google, Bing, Baidu and other logos may additionally involve trademarks or brand usage policies irrespective of GPL. Preserve attribution; do not assume trademark rights are granted by copyright licenses.

## Distribution recommendation and release gate

1. **P0 blocking**: do not label the nine identical files as MIT sourced. Before distributing, obtain a documented legal/license decision regarding GPL reuse and whether these files should be replaced with properly sourced alternatives.
2. Prefer separately licensed official brand resources under applicable usage terms, or independently created neutral search-engine identifiers, keeping identical user-facing functionality. Do not treat a redraw of a protected logo as automatically clear of rights.
3. Review first-party code similarity to NooBox separately; this audit checked file-level identity for the listed assets, not a full semantic/structural derivation analysis.
4. Retain source commit identifiers and license evidence and update the notices whenever assets change.
5. Never claim the V1.19.0 CRX/ZIP is remediated until rebuilt from the corrected branch and verified. Existing `dist/` packages are unchanged and can still contain the same nine assets.

## Status

Source license identification: **verified**. Nine identical logos: **verified**. Complete asset/legal clearance, upstream historical license history, full-code derivation scan, browser acceptance testing: **not verified**. This is provenance analysis, not legal advice.
