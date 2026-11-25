# R3.10 TEST — DOM recovery increment

Baseline: JingSou-v1.21-M01-M08-R3.9 (manifest 1.21.0.9). New manifest 1.21.0.10.

## Source changes
- c004962847ca6083105f88a353626e9f01eebf04: Pinterest exact duplicate identity disambiguation only when a single eligible active overlay remains; Yandex TR button label evidence.
- cb7f35430c756593c93a5bf1425d6b9fb535ad3c: prioritize explicit Pinterest error recovery even if an input exists, wait for old recovery UI to disappear before injection.
- 97777b6dbfb72a789b584a740a47df50432376a0: manifest version bump.

## Limits
This is a partial development increment, not a release acceptance. No browser execution, full regression, packaging checksum or independent audit has been performed. Existing R3.9 retry and result/group code remains unchanged; no new claims about these paths. Yandex similar-image route, Baidu/Sogou evidence remain outstanding. Exact duplicate controls that are both active remain ambiguous. Recovery may time out if old error UI persists. Do not overwrite a working installation; test in a separate profile. Roll back to the original R3.9 branch.
