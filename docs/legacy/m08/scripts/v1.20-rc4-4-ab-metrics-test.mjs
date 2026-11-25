import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const q=require("../metrics/ab-comparison.js");
const cases=[];
for(let k=1;k<=6;k++){
 for(const provider of ["jingsou","imgscope"]){
   cases.push({provider,caseId:"landscape"+k,engineId:"yandex-kz",
     environment:"win_chrome_same-network",trial:"r1",
     firstVisibleMs:provider==="jingsou"?1100+k*10:1250+k*10,
     actualImages:provider==="jingsou"?5:4,inspectedOriginals:4,
     verified4mp:provider==="jingsou"?3:2,
     downloadCompleted:3,diskVerified:2});
 }
}
const result=q.compare(cases);
assert.equal(result.groups[0].pairs,6);
assert.equal(result.groups[0].status,"paired-observations-only");
assert.equal(result.groups[0].jingSou.hitRate,1);
assert.equal(result.groups[0].imgScope.hitRate,1);
assert.equal(result.groups[0].jingSou.original4mpRate,0.75);
assert.equal(result.groups[0].imgScope.original4mpRate,0.5);
assert.equal(result.groups[0].firstVisibleDeltaMs,-150);
assert.equal(result.sourceCodeComparison,false);
assert.equal(result.liveWebsiteVerified,false);
const missing=q.compare(cases.slice(0,8));
assert.equal(missing.groups[0].status,"insufficient-paired-observations");
const incompatible=q.compare(cases.map((r,i)=>({
 ...r,environment:r.provider==="imgscope"?"other_network":"win_chrome_same-network"
})));
assert.equal(incompatible.matchedGroups,0);
const poisoned=q.compare([...cases,{...cases[0],provider:"imgscope",
 caseId:"https://secret.test/query?token=abc"}]);
assert.equal(poisoned.invalidOrDuplicate,1);
assert.ok(!JSON.stringify(poisoned).includes("secret.test"));
const noTime=q.compare(cases.map(r=>({...r,firstVisibleMs:null})));
assert.equal(noTime.groups[0].status,"paired-observations-only");
assert.equal(noTime.groups[0].jingSou.firstVisibleMedianMs,null);
assert.equal(q.observation({...cases[0],verified4mp:5}),null);
console.log("PASS RC4.4: paired 6-case metrics, medians, real 4MP inspection denominator and downloaded-file verification rates");
console.log("PASS RC4.4: no fabricated ImgScope source/speed, mismatched environments rejected and private URLs excluded");
