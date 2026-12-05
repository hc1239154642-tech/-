# Download ledger secret-redaction repair

Parent: b341b1585415276b529705d558704a2d56527491

## Root cause

The ledger comment promises no URLs, auth tokens or disk paths, but `redact()` only removed URLs and Windows paths. Free-text `errorCode` and other stored strings could still contain Authorization Bearer/Basic values, API keys, access/refresh tokens, client secrets, cookies, generic secret fields or common provider key formats.

## Repair

All free-text fields now redact Bearer/Basic credentials, credential key/value pairs (authorization, API keys, client secrets, access/refresh/id tokens, passwords, cookies, private keys, session/CSRF/XSRF tokens and generic secret fields), plus common `sk-`, GitHub token and AWS access-key patterns. Existing URL/path redaction, 140-character bound, numeric evidence and IDs remain unchanged.

## Regression evidence

Added seven adversarial secret cases plus URL and Windows path regression. Executed the exact updated ledger source in isolated V8: all seven secret values absent and `[SECRET_REDACTED]` present; URL/path values absent and their redaction markers present. CJS syntax compiled. The new exact-head Actions run must confirm full suite and integration guard; no local harness is claimed as CI.

No network, download, permission or database schema changes. The ledger continues to store only bounded evidence and never raw URLs or filesystem paths.
