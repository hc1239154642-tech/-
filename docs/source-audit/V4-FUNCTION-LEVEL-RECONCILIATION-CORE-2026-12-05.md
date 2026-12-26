# V4 function-level source reconciliation — core product surface

Historical best-evidence commit: `225398c7beb6cdc11db7d733ac74ed1204566f1d`
Product source baseline: `958b006b004d6ff05dde6dcc06ba3e6295ca626b`
Current integrated source inspected: `8334758664e40ed421b14485befe16fb2dc88481`

This is a named-function inventory across six high-impact legacy/core modules, not a whole-repository claim. It records exact old/source/current file blob IDs, named function declarations and block-bodied named arrow functions, body line counts, FNV-1a 32-bit fingerprints, UI entrypoints, downstream identity and relevant regression test files. The FNV value is only a comparison aid, not a cryptographic integrity proof. Anonymous callbacks, class/object methods, inline HTML handlers and the newer Resource Hub/Learner modules are outside this first core ledger and remain in the next expansion. Function hash change alone is not proof of semantic correctness.

## Counts

| Module | Historical | Product source | Current | Source → current added | removed | modified |
|---|---:|---:|---:|---:|---:|---:|
| popup.js | 65 | 89 | 91 | 2 | 0 | 11 |
| background.js | 124 | 216 | 220 | 6 | 0 | 36 |
| gallery.js | 80 | 136 | 151 | 17 | 0 | 35 |
| options.js | 17 | 81 | 81 | 0 | 0 | 9 |
| engines.js | 4 | 29 | 29 | 0 | 0 | 0 |
| search-engine-capabilities.js | 1 | 3 | 3 | 0 | 0 | 0 |

The full function inventories and per-function fingerprints are in the two JSON ledgers above. The current integrated code retains every named function present in the product-source baseline for these six modules; the current-source comparison found no removed named functions in these modules.

## Historical functions intentionally retired before the product-source baseline

- `background.js:collectYandexAfterInitialFailure` — superseded by explicit result-route/readiness flow (`readinessWithYandexTrRetry`, `waitForProviderReadiness`, `inspectYandexTrLanding` and the shared bounded collector). This avoids the old blind collect loop. Evidence pointers: `tests/main-v4-yandex-entry-ambiguity-dom.py`, `tests/main-v4-product-upload-ready.cjs`, `tests/main-v4-final-entry-rebind.cjs`. Real Yandex website upload and Windows Chrome remain unverified.
- `background.js:removeTrustedUploadFile` — removed with the deprecated disk-backed upload path. Current `createTrustedUploadFile` deliberately fails with `AUTO_DOWNLOAD_DISABLED`; the normal search path no longer creates a temporary download for the reference image. This is an intentional safety/product behavior change, not an omitted cleanup handler.
- `gallery.js:searchImageMaxUrl` / `searchImageMaxUrlFor` — replaced by the current card-level `openCardHd` → `showLocalHdRules` / `searchLocalHdSelected` workflow, which checks current image/task identity and local original candidates instead of delegating to the old external MaxURL page. Evidence pointers: `tests/main-v4-product-hd-context-dom.py`, `tests/main-v4-product-download-context.cjs`, `tests/main-v4-product-visual-batches.cjs`, `tests/main-v4-product-pixel-retention.cjs`. Actual provider bytes and Windows Chrome remain unverified.

## Acceptance boundary

The referenced tests cover local contracts, DOM and offline Chromium flows. They do not prove live-site upload, server acceptance, 104-engine result quality, Windows native permissions or real downloader installation. The separate I01–I12 functional gate remains authoritative; this ledger does not promote any gate to PASS.


## 2026-12-07 runtime cleanup delta (base `0a77dd0d`)

Explicit user-authorized source cleanup, not a change to historical inventory counts. Retire unused `popup.js:escapeHtml`, `options.js:siteIconPath`, `gallery.js:galleryEngineIcon`, `background.js:collectorDelay` and its only caller-dependent `isTrustedUploadEngine` wrapper. Current icon rendering uses `jingsouEngineIcon`; popup uses DOM textContent; existing provider readiness/adaptive wait and capability contracts are retained. No feature, permission or historical ref removed. Gallery extraction test end anchor migrated to next live declaration, all existing assertions retained. Historical inventory is a dated comparison; these five names are explicitly retired, not missing functionality. Source syntax compiled via V8; new full CJS/DOM/host gates pending. Historical disk/CDP handoff and old gallery merge compatibility test dependencies intentionally retained pending semantic regression migration; no broad deletion.


## 2026-12-07 concentrated cleanup continuation (base `fbc965ad19035f0da3fbe9c0285ec309e5fbde54`)

Retire the unreachable disk/CDP upload chain (`handoffTrustedUpload`, `waitForDownload`, `openVisualUploadPicker`, `setTrustedFileInput`) from the production worker; the current in-memory, document-bound `uploadSearchImage` / `injectUploadAdapter` remains unchanged. The explicit fail-closed disk creation stub remains. Remove the now-obsolete required `debugger` permission. Replay the original three historical CDP assertions from the immutable ancestor, retain current shared receipt assertions, fix the two queue extraction anchors and the failing learned live-search extraction anchor with strict bounds. Prior Run47826757531 had exactly one CJS failure caused by the obsolete test anchor; no claim of new CI success. Current cleanup regression checks all tracked product JS/HTML for retired names/CDP use and verifies permission removal, archive ancestry and exact report blobs. Eight redundant process reports are recoverable from Git history via the archive index; the duplicate PR48 evidence copy resolves to the original identical current file. No deletion of refs, runtime files, test suites, licenses or product assets. Remaining compatibility/merge helpers require further dependency evidence. SELF_REVIEW only; new CI, host and independent review pending.


## Cleanup continuation after `fb5dd9cfeac0a1c1b1d983c0c32f0d3643aa7cdd`

Retire `normalizedImageUrl`, `imageFeatureKey`, `imageQualityScore`, `mergeImageIntoMap`, `searchLocalHdSelected`, `updateSummary`, `resourcePdfDownloadCandidate` from production. Keep current per-engine card identity, provenance, HD and multi-source file download paths. Original assertions remain, with extraction anchors migrated to live functions; the PDF tests now exercise the actual multi-source candidate selector. Fix prior CI exact permission and shared-receipt pin failures, no admission relaxation. Explicit fail-closed disk-upload stub retained. Self-review and static JS syntax only; new full CI and host/independent review pending.
