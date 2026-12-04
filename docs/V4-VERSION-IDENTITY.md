# V4.0.0.21 — version identity correction (private HOST-TEST)
Baseline b5f5069 (V4.0.0.20 ABCD R13). User reports Chrome still displays `4.0.0.18 HOST-TEST`. Verified V4.0.0.20 has numeric version 4.0.0.20 but inherited version_name 4.0.0.18 HOST-TEST; popup help also prioritizes that override.
- Remove manifest version_name; bump numeric version to 4.0.0.21; popup help reads numeric version only. Name, permissions, icons, IDs, settings, storage and search behavior retained.
- Build gate rejects any version_name field for V4+, including empty, stale, matching or nonnumeric overrides; legacy pre-V4 build behavior retained. Test status stays in package name and generated BUILD-IDENTITY, not misleading UI label.
- No public release, independent review, remote sync, or user-host acceptance claim. Local regression and package audit results in separate evidence.
