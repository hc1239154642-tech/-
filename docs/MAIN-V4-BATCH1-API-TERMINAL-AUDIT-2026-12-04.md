# Batch 1 cross-review: API terminal audit

Parent 8d6d351882fd68308b7598e4a32c2c869a4dfda7. Ordinary HTTP errors outside the original enumerated set (e.g. 402, 405, 418, 422) formerly created an invalid audit event, so the audit write could fail and mask the provider response. Preserve specific existing codes; add HTTP_4XX and HTTP_OTHER while retaining exact HTTP status. Pre-cancelled execution logs one terminal event, no request; UI permission denial/cancellation does not duplicate terminal audit. Failed denial audit is explicitly reported. No change to allowed providers, permissions, requests, results, or external behavior.

Same-source isolated V8 mocks: 9/23 -> 23/23; previous API review/formal UI regression 29/29. JS syntax compilation passed. Initial harness omitted the injected fetch symbol; corrected both sides before comparison, not a product defect. No full current CI or real provider evidence. This is a focused joint regression, not independent-agent review. No package or release.

- PASS HTTP audit 301
- PASS HTTP audit 304
- PASS HTTP audit 400
- PASS HTTP audit 401
- PASS HTTP audit 402
- PASS HTTP audit 403
- PASS HTTP audit 404
- PASS HTTP audit 405
- PASS HTTP audit 408
- PASS HTTP audit 409
- PASS HTTP audit 413
- PASS HTTP audit 415
- PASS HTTP audit 418
- PASS HTTP audit 422
- PASS HTTP audit 429
- PASS HTTP audit 451
- PASS HTTP audit 500
- PASS HTTP audit 503
- PASS HTTP audit 599
- PASS pre-cancel logs one terminal event and never sends
- PASS UI terminal audit denied
- PASS UI terminal audit denied-audit-failure
- PASS UI terminal audit cancelled
