# M-146 — Visual Learning Picker + Yandex TR Recovery

Status: source changes committed on an isolated feature branch; automated CI and Windows Chrome acceptance pending. TEST-ONLY. No release, no merge to `dev`.

## Baseline

- Integration baseline: PR #48 head `c84176522e553b5a42d0f7b2d5510ce5d509c5cb`.
- Historical learner already has a bounded two-minute action trace, multi-page action chain, structural marker picker, open Shadow DOM observation, and manual workflow draft.
- Historical Yandex TR configuration already exists in `engines.js`, `adapters/upload-rules.js`, `adapters/result-rules.js`, and `background.js`. The source history includes landing detection, one guarded re-upload, and late-result continuation. This batch does not claim those mechanisms were newly implemented or that a live Turkish upload passed.

## Round 1 — Visual upload control association

- Extended the existing visual marker's upload target to accept a visible label/button/role-button as the user's click target.
- Resolve the visible trigger to one actual `input[type=file]`, preferring label.control / label[for], then a nearest ancestor scope containing exactly one file input; a single document-level file input is the final bounded fallback.
- Refuse ambiguous multi-file scopes; never guess between multiple file inputs.
- The recorded selector targets the real file input. The visible trigger selector and exact trigger DOM node are separately retained in the temporary marker record.
- Revalidation requires the original trigger node identity as well as the file-input selector and bounded structure snapshot. Replacing the trigger invalidates the marker.
- Preserve hidden-input support without weakening hidden/aria-hidden/inert/iframe/contenteditable/password-form fences for ordinary markers and ancestor scopes.
- Learner UI reports the trigger-to-input relationship and explicitly says that the action is read-only and does not upload or submit.

## Round 2 — Regression and Yandex historical evidence

- Added `tests/m146-yandex-tr-and-visual-picker-contract.cjs` for engine identity, exact Turkish route template, observed upload selector priority, result parser, guarded retry and late-result continuation markers.
- Added `tests/m146-visual-upload-picker-dom.py` using Chromium and trusted pointer coordinates to test:
  1. Turkish visible upload trigger → hidden `CbirCore-FileInput`;
  2. returned selector targets the real file input;
  3. trigger selector is retained;
  4. exact trigger identity is revalidated;
  5. replacement trigger becomes stale;
  6. ambiguous multi-file scopes fail closed;
  7. Escape cancellation removes the overlay.
- Hooked both tests into the M-144 regression workflow and added `resource/collector.js` to the syntax-check list.

## Round 3 — Scope and safety review

- Existing action trace remains manual and read-only; no automatic click, form submission, upload, or retry was added to the learner.
- Existing Yandex TR retry remains limited to the guarded stable landing path; late result evidence is preserved to avoid unnecessary second upload.
- Selector candidates remain evidence, not deployable rules. Existing dual-document, result receipt, review, versioning and formal collector handoff gates remain in force.
- No manifest permissions or host permissions were broadened.
- No engine count, formal registry status, or release version was changed.

## Acceptance status

- Source parsing: checked for collector, learner, background, engine catalogue, upload rules and result rules in the integration environment.
- Source-level M-146 assertions: checked against current files in the integration environment.
- Chromium DOM test: added to CI, not yet executed here.
- Full GitHub Actions workflow: pending after integration branch update.
- Yandex TR live upload / server result / gallery attribution: NOT RUN; Windows Chrome manual acceptance remains required.
- Two independent sites / two independent image samples / negative-rule review / versioned collector receipt: NOT COMPLETE.
- Windows Chrome four-panel acceptance and BUG-22 host verification: NOT COMPLETE.

## Next concentrated work

1. Run the complete PR #48 regression workflow, including the new M-146 Chromium DOM case.
2. Fix every failing regression before advancing the integration head.
3. Verify Yandex TR in Windows Chrome with the same non-sensitive test image: local upload, exact CBIR route, upload receipt, result page, image collection, task/engine/card provenance, no duplicate upload after late results.
4. Continue the learner's end-to-end two-independent-sample rule lifecycle and preserve trigger/input association in the versioned rule contract before formal collector admission.
5. Keep all unverified results TEST-ONLY; do not merge PR #48 to `dev` or publish a release package.

### Round 4 — Search field visual discovery

- Expanded the existing search marker to accept `input[type=search]`, `role=searchbox`, common named/placeholder/ARIA-labelled text inputs, same-page search forms and disclosure summaries.
- Added Chromium DOM assertions for selecting and revalidating a generic text search field. This remains user-directed point-and-mark, not blind auto-detection or form submission.

## Latest CI evidence — 2026-12-01

- Commit under test: `616d2e3db36c1ad17c78b0063e927f6d9d0a585b`.
- GitHub Actions Run `46609213550`: **64/64 workflow steps completed; job success; no failed steps**.
- M146 Node source-contract test: PASS.
- M146 Chromium visual picker DOM test: **9/9 PASS**, including generic search input marking, hidden Yandex file input mapping, exact trigger-node identity revalidation, replacement invalidation, ambiguous multi-file rejection, and overlay cancellation cleanup.
- Exact-commit TEST ZIP build and archive identity verification completed; artifact is retained by Actions as TEST-ONLY, not a public release.
- These are source/DOM regression results only. No live Yandex TR upload, server acceptance receipt, real result collection, gallery provenance or Windows Chrome host test was performed. Those gates remain OPEN.
