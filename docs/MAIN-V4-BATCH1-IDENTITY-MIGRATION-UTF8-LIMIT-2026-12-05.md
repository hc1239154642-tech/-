# M151 identity migration UTF-8 size-boundary repair

Parent: 7445cdd1741659640ccba847790dd899bd437262

## Root cause

`resource/identity-migration.js:fingerprint` declared `MAX_RECORD_BYTES = 2 MiB` but compared `text.length`, which counts UTF-16 code units, not encoded UTF-8 bytes. A record dominated by Chinese or other multibyte text could therefore exceed the intended storage cap while passing the check. The SHA-256 digest already used UTF-8 encoding, so the admission check and hashed bytes were measuring different sizes.

## Repair

Encode the canonical record once, compare `TextEncoder().encode(text).byteLength` against the byte limit, and pass that exact byte array to SHA-256. Added an M151 regression using a multibyte payload larger than 2 MiB in UTF-8 plus a normal valid record.

## Differential evidence

Exact old source accepted the over-limit multibyte record; repaired source rejects it with `MIGRATION_RECORD_TOO_LARGE`. The repaired source's normal small record hashes successfully in the isolated V8 harness. Test source syntax compiled. The new exact-head GitHub Actions run must confirm the complete Node suite and guard; no local harness is represented as CI.

No existing gallery, evidence ledger or identity mapping is rewritten. No new permission, API or network request. M151 migration remains append-only and real old-profile migration remains a separate host gate.
