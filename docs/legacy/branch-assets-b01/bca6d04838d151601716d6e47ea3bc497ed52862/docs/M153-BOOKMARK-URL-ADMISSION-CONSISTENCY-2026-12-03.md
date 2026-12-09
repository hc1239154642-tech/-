# M153 Bookmark URL Admission Consistency

Date: 2026-12-03  
PR: #94

## Finding

The bookmark dispatch planner and persisted search-history normalizer are separate admission boundaries. The dispatcher's URL validator was strengthened to reject IPv6 literal hosts and local-only hostname suffixes, so the history normalizer must enforce the same boundary rather than accepting a URL that the execution plan later rejects.

## Change

Both runtime boundaries now reject:
- IPv4 literal hosts;
- IPv6 literal hosts;
- localhost and subdomains of `.localhost`;
- `.local`, `.lan`, `.home.arpa`, `.internal`, `.test`, and `.invalid` host suffixes;
- non-HTTP(S) URLs and URLs containing credentials.

A dedicated regression test covers loopback/private address classes, local host suffixes, credential-bearing URLs, unsafe protocols, valid public HTTPS, forged target-run IDs, and duplicate targets. The test is registered in both the focused M153 workflow and the full M144 regression workflow.

## Verification boundary

Source, tests, and workflow registration are committed. The GitHub Actions API has not yet reported a run for the newest HEAD. Therefore the regression is queued/not observed, not PASS. Windows Chrome acceptance remains OPEN.
