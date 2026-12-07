# M151 malformed-record isolation repair — evidence update

The committed source fix at `3f1635cf5301d52a5539ffa4e876c1d8fc11e50e` requires no further source change. This follow-up extends its regression to assert that a missing, oversized or non-serializable legacy row is isolated, while SHA-256 provider unavailability remains an environment-level failure that aborts the plan. The migration commit remains intentionally all-or-nothing whenever unresolved/conflicting/ambiguous rows remain; this repair does not introduce partial commits.
