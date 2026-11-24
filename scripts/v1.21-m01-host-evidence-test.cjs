const {test}=require("node:test"),assert=require("node:assert/strict");
const H=require("./m01-host-evidence.cjs");
const sha="a".repeat(40);
test("66 four-family entries and 225 cases cover local, URL, keyword, retry and continuation",()=>{
 const cases=H.matrix(),ids=new Set(cases.map(c=>c.engineId));
 assert.equal(ids.size,66);assert.equal(cases.length,225);assert.equal(new Set(cases.map(c=>c.id)).size,225);
 assert.equal(new Set(cases.filter(c=>c.regionCandidate).map(c=>c.engineId)).size,26);
 assert.equal(cases.filter(c=>c.operation==="url-initial").length,27);
 assert.equal(cases.filter(c=>c.operation==="continue").length,66);
});
test("empty host evidence is NOT_RUN and fail-closed",()=>{
 const r=H.validate(H.template(sha),sha);
 assert.equal(r.status,"BLOCKED");assert.equal(r.counts.NOT_RUN,225);assert.equal(r.releaseApproved,false);
});
test("malformed, missing, duplicated, wrong-commit and claimed-without-proof rows fail",()=>{
 const r=H.template(sha);r.cases.pop();r.cases[0].status="PASS";r.cases.push(r.cases[0]);r.sourceCommit="b".repeat(40);
 const result=H.validate(r,sha);
 for(const k of ["SOURCE_OR_SCHEMA_MISMATCH","DUPLICATE_CASE:","MISSING_CASE:","EVIDENCE_INCOMPLETE:"])assert.ok(result.issues.some(x=>x.startsWith(k)));
 assert.equal(result.status,"BLOCKED");
});
test("synthetic schema fixture cannot claim release approval, unobserved region fails",()=>{
 const r=H.template(sha);r.host={browser:"fixture",version:"fixture",os:"fixture",networkRegion:"fixture"};
 for(const c of r.cases){c.status="PASS";c.evidenceRef="fixture-only";c.marketEvidence="OBSERVED";c.observedChecks=Object.fromEntries(c.checks.map(k=>[k,true]));}
 let v=H.validate(r,sha);assert.equal(v.status,"EVIDENCE_STRUCTURE_COMPLETE");assert.equal(v.releaseApproved,false);
 r.cases.find(c=>c.regionCandidate).marketEvidence="UNKNOWN";
 v=H.validate(r,sha);assert.equal(v.status,"BLOCKED");assert.ok(v.issues.some(x=>x.startsWith("REGIONAL_EFFECT_UNVERIFIED:")));
});
