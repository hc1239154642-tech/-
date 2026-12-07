# Batch 1 upload readiness and initial card handoff

Parent 2809ea0e715329fd63c16975350ec147d45035e4. Current provider readiness dropped initial visual/Pinterest/route parser results except Yandex. Preserve first valid actual cards for live/retry/batch via the existing first-images handoff, no second parser. Session-bound visual and route readiness requires actual parser output on a stable recognized result document; no early success based solely on language or image-count hints. Existing no-session behavior retained, no new site routes, upload permissions or retries. Pinterest session returns actual first cards. Native website performance improvement is a hypothesis, not a measured live success rate.

Actual extracted source mock tests 3/14 -> 14/14. Syntax compiled; full Node/Chrome/online acceptance outstanding.

- PASS first cards preserved bing-visual
- PASS first cards preserved google-lens
- PASS first cards preserved pinterest-lens
- PASS first cards preserved lenso
- PASS first cards preserved yandex
- PASS legacy hint alone does not become first image batch
- PASS bound visual readiness normal
- PASS bound visual readiness empty
- PASS bound visual readiness old-baseline
- PASS bound visual readiness foreign
- PASS bound visual readiness cancelled
- PASS bound visual readiness changed-document
- PASS bound visual readiness loading
- PASS bound visual readiness not-result-route
