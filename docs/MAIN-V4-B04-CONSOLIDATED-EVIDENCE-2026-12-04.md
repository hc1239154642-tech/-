# B04 integration evidence — desktop download handoff, historical search source comparison

## B03 CI
Run 47268850900 on head 01752b5e09b87fd7fa9a0873194fe74738ac9973. Actual job 144826180097: guard, full branch inventory, original Alpha4 replay, IMU fixture, all CJS and named B02/B03 regressions (>=247), 17 Python DOM and Chromium offline smoke steps succeeded. Final semantic/native-host gate failed as intended; no release approval. Artifact content not independently read in B04.

## B04 production repair, locally executed
Original code before modification was checked by Git blob SHA. Three files changed: background.js fdf90dec1aa02e2dce398a020fa34da8ce60963f -> 1890c48614e436a8fac0884a5a1e9a510be8376a, gallery.js cb7ac386f06c784f64c24c606bf5c7eeb70e4a21 -> 3c2fade82f0ecb3806f11b7f1899b48b8ad6ee49, gallery-quality.js B02 blob 8d779f2d8ea4ed8bde03bf2b2f0748f927ec8868 -> 4ac724a6677c6c38207723a48499baf308c8a287.
* Common external-download URL lexical gate for FluxDown single and batch: HTTP(S) public host names, no userinfo, literal IPs, local/test/invalid host names or nondefault ports, strip fragment for dedup, retain signed queries; only origin referrer may be sent. This deliberately narrows desktop transfer; browser download remains unchanged. Not DNS resolution or protection against redirects/DNS rebinding inside desktop application.
* Check permissions and same endpoint/token before each submission, stop remaining entries on change; reject CR/LF token; return invalid and duplicate skip counts. HTTP acknowledgement is not desktop task acceptance or completed bytes. No automatic retry on uncertain final side effect.
* New tests/main-v4-fluxdown-handoff-fence.cjs blob 79a436af263a3217930eee00fa153e259e9aa893. Node 22.16.0: original 3/12 PASS, 9/12 FAIL; changed 12/12 PASS. Eight related test scripts also passed: cross-module-storage-download-regression, download-ledger-cleanup-race, m148-photo-evidence-sync (20), main-v4-photo-legacy-fence (10), engine-registry (73), 104-engine-runtime-coverage, 104-engine-catalog-parity, yandex-upload-selector-evidence. Mock transport only, no actual FluxDown process, Windows registry or live downloads tested. No blanket production permission changes.
* Historical aria2 provider recovered at 21ca0aa056b032b2f172fc0c128de470eb47da44, providers/aria2-provider.js 883b5e7f2b53bc6c9d4bae8cfee7c86cc2291312 and native/aria2_bridge_prototype.py 0ca32d77266f12dbfb3aa412bac09381b2edc5ff. Prototype requires explicitly approved native messaging transport; no installer/Windows registration, redirect/DNS hardening incomplete. Preserve via archive, do not activate or advertise as supported production feature. Old bookmark-filter.js at a20d372dd64e6c2f9aa6b01644984ae3b0531eb5 is a separate source-filter prototype; no integration claim.

## Historical engine source audit — no live claim
Exact user-named e51491155abe3a6e84b6d900ae1a2aa93c00ca00 (tree d73791222824eb4cb77169ac5cdfd28507ef26b5), R3.13 checkpoint fab426951c65114f642a1bd1debf28f1cc00192b (tree 2adad3451fe73f097d5db13ba2b76c5bd1c2341e), immutable 4.0.0.28 958b006b004d6ff05dde6dcc06ba3e6295ca626b (tree fb9fd429b0741f30b46ac2d788926b8f94995b52). All trees complete. Direct comparison:
| path | e514911 | R3.13 | 4.0.0.28 |
|---|---|---|---|
| adapters/upload-rules.js | 7f8dbde5a218f7f32c28da7adfe952a5463180b1 | 49da06a35a68fbc9059b7e45b246ae2647e5fa7f | 302f240a1aa04bacacad00d98c06ae453308a65c |
| adapters/result-rules.js | a40e674383d62de6ca5a4a48a2795ecafdc803b9 | b6a1c36cebf1052a0d73423dc76a9cdc2d70ba43 | ed3bd7f99469fdc533f314b0314655d072164892 |
| adapters/visual-entry.js | 87bda4da9768605b53d39628c0a7a5bf13ca296e | aecee7329ee81ea39daa8ddbcc732c5ff45486ea | 7903f9751ecd65fca17b285848c22738d415b490 |
| adapters/upload-runtime.js | dfcc89460f2a0b1b1227bfebe54581561ad17acd | 92006ac43b35d2cec8edf3918fcf415958615098 | dfcc89460f2a0b1b1227bfebe54581561ad17acd |
| adapters/upload-result-session.js | 5b1ea94a66b1387e7c753e1195a9044adae78f7e | 625114418a4758c36e4c8ab680a39f29c8936f48 | 5b1ea94a66b1387e7c753e1195a9044adae78f7e |
| adapters/result-confirmation.js | b79572c0f037db1235db759aec8d03cf4b76cb42 | b79572c0f037db1235db759aec8d03cf4b76cb42 | b79572c0f037db1235db759aec8d03cf4b76cb42 |
| background.js | 587e4587a763f92b702683b7d43c982cb2170cac | 3011e78b7b2c17188ea6c1c01e519649088462bc | fdf90dec1aa02e2dce398a020fa34da8ce60963f |
| search-result-readiness.js | 1bb0e741c79c5edda18323060c9e987e19c6f719 | 0c335872baf670618de4bb2fca02a3c75e1f7c39 | 1bb0e741c79c5edda18323060c9e987e19c6f719 |
| search-continuation.js | 1fbfbe5ea45a983e2c37b540a8f5a95db0d9e28e | e996a4092323b4984be9e7ff70b5b6925fbdd1fb | 1fbfbe5ea45a983e2c37b540a8f5a95db0d9e28e |
| engines.js | 9110c0a3ba3381accd42efed1b7193c490907b73 | c5f7bfbcde29205d6be102ee57fcdb978cb18796 | 56240d9f67c95fb7489d97397e20e543454e4e45 |
| search-engine-capabilities.js | f72e09fb1e3a51f766c52d0eda62b5ccaeea4ee9 | 6f5bc2bfd830a1df022e29bd49ca0addf2561ba5 | f173c77010b85f6b13c91737bd6f6229132c6e9a |

Five exact e514911 matches, six different. Prior historical recovery document ENGINE-HISTORICAL-BASELINE-RECOVERY.md records Yandex TR 176 images, 3D66 100/5 pages, Pinterest default/UK/DE successes; Bing and Lens partial. It explicitly disclaims exact success-version identity for R3.13. Current static catalog 104 entries, regional isolation and Yandex selector evidence pass offline. Do not infer online acceptance or blindly roll back. No adapter code changed in B04. Still need semantic diff, real site proof, complete gallery bridge and legacy migration. B04 full CI >=248 plus 17 Python DOM pending; no final installer, main merge, or cleanup. Existing history protection stays pinned.
