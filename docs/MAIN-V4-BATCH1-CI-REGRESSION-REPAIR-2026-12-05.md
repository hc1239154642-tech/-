# PR100 Batch 1 — actual CI regression repair

Parent: 3390bf533c0f1c208d0721003610d7074f7c1465

## Evidence read

- Uploaded handoff `集成回归不通过.txt` describes earlier PR48 work: official candidate evidence for Stocksy/Pond5/Alibaba, JS/JSON parity, candidate-registry assertions and manual-only defaults. Those functions are already present in the current PR100 tree and its registry tests; they were not reimplemented.
- Actual GitHub Actions run 47457633707 executed the merged PR tree `7a83e7048198d037e2fb2d16000faf63465bb117`. The original full CJS differential produced 292/295, zero missing tests, and exactly three changed-test failures. All original 17 Python DOM checks and the offline Chromium multi-image input/collector smoke subsequently passed. This does not constitute Windows Chrome or live provider acceptance.

## Three failures and direct corrections

1. `tests/engine-registry.cjs`: Reversely.ai's current official evidence says Terms prohibit bots/scripts automation. The stale test searched for the literal phrase `自动化权限`, which was absent despite the stronger prohibition being present. Assertion now checks the actual documented wording `禁止 bots/scripts 等自动化使用`; research-only and no automation remain enforced.
2. `tests/host-bug-001-011.cjs`: the reverse-search allowlist omitted the already documented Depositphotos manual-only provider. Add `v4-depositphotos` to the expected catalog; existing assertions still require provider-doc, manual, disabled and unverified status.
3. `tests/v4-visual-lab.cjs`: both the official desktop manual allowlist and rendered manual handoff list omitted Depositphotos; count was stale at 22 and 26 options. Add Depositphotos and update counts to 23 manual handoffs and 27 total manual+semantic choices. No runtime source behavior changed.

## Guard and test identity

- Update the existing exact before/after pin for `tests/engine-registry.cjs`.
- Add exact SOURCE-baseline and after pins for `tests/host-bug-001-011.cjs` and `tests/v4-visual-lab.cjs`, each bound to its own test blob.
- Syntax compile was performed on all three updated CJS files before commit. Full confirmation is delegated to the new exact-head Actions run, not claimed locally.

## Remaining gates

The 12-row semantic/host inheritance gate remains intentionally blocked: all rows still lack independent `review_evidence`, and several require Windows/native Chrome or live provider receipts. Do not mark mock results as host PASS and do not weaken the gate. The next batch continues source-level product reconciliation and closes each evidence requirement with actual artifacts. No merge, installer, release or cleanup is authorized by this correction.


## Follow-up CI 47459098700

The three previous stale assertions were corrected; the next actual merged-tree CJS differential reached 294/295 with no missing tests. One further stale assertion remained in the existing DupliChecker registry test: it expected the old wording and denied a 20MB limit, while the current official evidence record explicitly documents a 20MB upload cap and the privacy statement that uploaded images are deleted after processing and not shared with third parties. The corrected test now asserts the current record and keeps the provider research-only because third-party data flow remains unverified. The focused PR94 inheritance test also asserts deletion/privacy/Face Search boundaries. Exact-head CI is required to confirm the correction; no runtime behavior or permission changed.
