# Batch 1 concentrated input and batch admission closure

Parent cf28c8bd3f4fe35f21b65617e9761764ba746f91. User current gesture contract unchanged: no triple-click. Previous exact-head CI 47366888402 job 145158982493 actual logs: 282/282 CJS, no missing/changed/new failing tests; all automated source preservation, DOM, offline Chromium and TEST build steps successful, final semantic/native admission blocked I01–I12. Prior successful image-input regression ad-image-input-gallery-sync.cjs already exercises actual image batch persistence/readback, tab confirmation and named batch-item snapshot. Keep that implementation; do not duplicate.

Same shared tree:
- Screenshot capture reserves current input revision, disables search during preparation via loadingImage, uses existing local upload preparation, preserves captured original data separately, ignores old response/prepare failure, and leaves a prior valid preview on failure. Does not change screenshot selection feature or permission set.
- Local file loader checks existing input revision immediately after FileReader completes, before processing an obsolete file. Preserve ordered all-or-nothing multi-file preview and established 30-image cap.
- Keyword batch launch now matches the already-existing image-batch durable launch contract: read back exact task, creation generation, kind, running status, ordered rows and engines; no tab/history/dispatch after failed readback. Confirm tab ID; if open fails, pause the exact task, do not start processing. Preserve queue semantics and prior history behavior. Existing keyword batch does not persist a reference-image context per keyword; this change does not add that feature or claim it does.
- Popup submit takes a fingerprint of current tab, input revision, keyword reference/version, category, guide, visible engine definitions, URL/manual/AI/require-both input; rechecks after permission, remote/local prepare, clipboard and final settings read. Do not launch an earlier input into a changed UI; do not undo operations already issued. Ordinary same-input dispatch unchanged. No new engine permission.
- Actual extracted functions under V8, mocked browser/storage/clipboard/file/URL: input/batch 4/17 -> 17/17, popup submit 3/13 -> 13/13; combined 7/30 -> 30/30, 23 formerly failing cases. Whole two JS files syntax compilation PASS. New Node regression scripts with real standard URL retained; not run locally under native Node. Prior tests and source guard pins retained. No independent review, real Windows Chrome or real site test. Current full CI outstanding; do not mark first batch or 14 business workflows complete. No installer publication or merge.

Runtime and regression blobs:
- popup.js: f2839e7f326e1f18db53478f804dea4183b9ac67 -> 9ea34413261d1d5a2eafb266010860c70063e6a3
- background.js: 356d6eb40ec5798946e8ed613f434d10b7c35d12 -> e2d0df833ff2ea07dca8cbafb31dd10a8e0631d2
- tests/main-v4-input-batch-joint.cjs: 2af8a66fa80902ed09b5a49fe4dead4d7892d2e1
- tests/main-v4-popup-submit-snapshot.cjs: 56dc63a02f8ef30c1533e795441c944a127ede4a

Remaining work is not a count of bugs inferred from pending gates: full historical semantic reconciliation, real provider search/collection, complete learning/execution and gallery workflows, real old profile and host evidence. Continue using actual failing evidence and no obsolete requirement restoration.
