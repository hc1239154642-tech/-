# Shared identity contract input-boundary repair

Parent: f2649071f83caf2b3da11e379814f614f83a1060

## Root cause

`resource/identity.js:text()` accepted leading/trailing whitespace and control characters in task, engine, result, preview and other identity components. These values become deterministic IDs and storage/receipt join keys; invisible characters could create visually identical but distinct identities or contaminate keys.

## Repair

The shared validator now rejects non-trimmed strings and ASCII control characters (U+0000–U+001F and U+007F) in every identity component while preserving valid Unicode content and existing maximum lengths. The M150 contract test covers leading/trailing spaces, newline, NUL, engine IDs, result IDs and preview URLs.

## Differential evidence

Exact old source accepted all four invalid task IDs; repaired source rejects all four. Updated test and module syntax compile. The new exact-head Actions run must confirm the complete test suite and guard. Existing stored records are not rewritten; malformed legacy identities remain unresolved rather than being silently normalized.
