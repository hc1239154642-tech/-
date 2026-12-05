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

function completeFixture(){
 const r=H.template(sha);r.host={browser:"fixture",version:"fixture",os:"fixture",networkRegion:"fixture"};
 for(const c of r.cases){c.status="PASS";c.evidenceRef="fixture-only";c.marketEvidence="OBSERVED";c.observedChecks=Object.fromEntries(c.checks.map(k=>[k,true]));}
 return r;
}
test("every matrix row rejects mismatched identity and missing check inventory",()=>{
 const r=completeFixture();
 for(const c of r.cases){
  for(const key of ["engineId","family","category","operation","regionCandidate","checks"]){
   const previous=c[key];c[key]=key==="checks"?[]:key==="regionCandidate"?!previous:"wrong";
   const v=H.validate(r,sha);
   assert.equal(v.status,"BLOCKED");
   assert.ok(v.issues.includes(key==="checks"?"CASE_CHECKS_MISMATCH:"+c.id:"CASE_IDENTITY_MISMATCH:"+c.id+":"+key));
   assert.equal(v.releaseApproved,false);c[key]=previous;
  }
 }
 assert.equal(H.validate(r,sha).status,"EVIDENCE_STRUCTURE_COMPLETE");
});
test("every matrix row accounts for an invalid status without treating it as passed",()=>{
 const r=completeFixture();
 for(const c of r.cases){
  c.status="UNKNOWN";const v=H.validate(r,sha);
  assert.equal(v.status,"BLOCKED");assert.equal(v.invalidStatusCount,1);
  assert.equal(Object.values(v.counts).reduce((a,b)=>a+b,0)+v.invalidStatusCount,v.total);
  assert.ok(v.issues.includes("INVALID_STATUS:"+c.id));c.status="PASS";
 }
});
test("check inventory order is irrelevant, but duplicates and foreign checks fail",()=>{
 const r=completeFixture(),c=r.cases[0],original=[...c.checks];
 c.checks.reverse();assert.equal(H.validate(r,sha).status,"EVIDENCE_STRUCTURE_COMPLETE");
 c.checks=[...original];c.checks[0]=c.checks[1];assert.equal(H.validate(r,sha).status,"BLOCKED");
 c.checks=[...original];c.checks[0]="foreign";assert.equal(H.validate(r,sha).status,"BLOCKED");
});
