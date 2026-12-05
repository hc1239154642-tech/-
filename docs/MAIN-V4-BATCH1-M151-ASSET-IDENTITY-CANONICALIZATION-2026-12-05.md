# M151 asset identity canonicalization repair

Parent: 5ccc3c0c3acb22f346e905e924ea3ea8a3eee781

## Root cause

The shared identity contract `resource/identity.js:assetId()` always lowercases SHA-256 asset identifiers. The M151 migration validator accepted uppercase hex because its regex was case-insensitive, but returned the original case. That allowed the same digest to have two serialized identity values and could make a previously migrated uppercase reference compare unequal to a current canonical reference.

## Repair

`resource/identity-migration.js:validateRefs()` now lowercases the validated `asset:sha256:` reference. This aligns migration read/plan/commit with the shared identity contract. Other opaque IDs and legacy source records are not modified.

## Differential evidence

Exact old source returned uppercase asset IDs unchanged; repaired source returns the canonical lowercase ID. Added the uppercase SHA-256 regression to the M151 compatibility test. Source and test syntax compile. Exact-head Actions must confirm the complete suite and guard.
