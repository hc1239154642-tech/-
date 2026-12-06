# Integration guard test-pin repair

Parent: e526382180b17e2b3705f02405c116193aa28ec1

The exact-head CI run 47462329843 completed all 295/295 CJS regressions, but the historical-source guard rejected `tests/m150-identity-contract.cjs` because the test file itself had been extended for the shared identity whitespace/control-character boundary and was not separately listed in `AUTHORIZED`. The `resource/identity.js` pin already referenced that test blob, but the guard also requires every modified path to have its own exact SOURCE-before / current-after authorization. Added that self-test pin using the actual SOURCE blob `02c31ae5a13a31742bc50f1177661b5805cba7e2` and actual current test blob `943f97a3d0b849ad47a5e283d38633644c0beddf`. This is a guard configuration correction only; no product behavior or gate status is relaxed. Exact-head CI must re-run the guard.
