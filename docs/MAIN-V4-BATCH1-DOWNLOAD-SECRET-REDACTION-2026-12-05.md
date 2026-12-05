# Download ledger redaction hardening follow-up

Parent: cf1bdcdd7f1f316e5d851741cb80fc6df0afbf87

Expanded the previous credential-redaction repair to cover JWT, Slack-style and Google OAuth token shapes; URI schemes beyond HTTP(S) (file, chrome-extension, blob, data, mailto and javascript); and UNC/POSIX paths in addition to Windows paths. The adversarial CJS test now covers those values as well as bearer/basic, API key, access token, client secret, cookie and generic secret fields. All values are redacted before the existing 140-character truncation. Exact source and test syntax compile; focused source execution is recorded in the next CI result, not inferred from compilation. No schema, permissions, network or download behavior changed.
