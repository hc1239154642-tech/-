const {test}=require("node:test");
const assert=require("node:assert/strict"),fs=require("node:fs");
const Q=require("../gallery-quality.js"),O=require("../reverse-engine-order.js"),S=require("../gallery-keyword-engine-selection.js"),G=require("../group-settings-transfer.js");
const item=i=>({id:"img-"+i,url:"https://example.test/preview-"+i+".jpg",originalCandidateUrl:"https://example.test/full-"+i+".jpg"}),id=x=>x.id;
test("192 batch selection cases 0..95: all pending IDs visited once and cap 30",()=>{
 for(let n=0;n<=95;n++)for(const explicit of [false,true]){
 const images=Array.from({length:n},(_,i)=>item(i)),selected=new Set(explicit?images.map(id):[]),seen=new Set();
 while(seen.size<n){
 const batch=Q.selectAuditBatch(images,selected,id);
 assert.equal(batch.targets.length,Math.min(30,n-seen.size));
 assert.equal(batch.remaining,Math.max(0,n-seen.size-30));
 for(const image of batch.targets){assert.equal(seen.has(image.id),false);seen.add(image.id);Object.assign(image,Q.verificationPatch(image,{status:"unverified",reason:"fixture"}));}
 }
 assert.equal(seen.size,n);if(!explicit||n===0)assert.equal(Q.selectAuditBatch(images,selected,id).targets.length,0);
 }
});
test("stale verified and incomplete dimensions become pending",()=>{
 const a={...item(0),originalVerified:true,verifiedOriginalUrl:"https://example.test/stale.jpg",originalWidth:4000,originalHeight:3000,originalVerificationStatus:"verified-large"};
 assert.equal(Q.verifiedOriginalMatches(a),false);assert.equal(Q.selectAuditBatch([a],[],id).targets.length,1);
 a.verifiedOriginalUrl=a.originalCandidateUrl;a.originalWidth=0;
 assert.equal(Q.verifiedOriginalMatches(a),false);assert.equal(Q.selectAuditBatch([a],[],id).targets.length,1);
});
test("failed unchanged candidate stays skipped; changed candidate becomes pending",()=>{
 const a=item(0);Object.assign(a,Q.verificationPatch(a,{status:"unverified",reason:"fixture"}));
 assert.equal(Q.selectAuditBatch([a],[],id).targets.length,0);
 a.originalCandidateUrl="https://example.test/changed.jpg";assert.equal(Q.selectAuditBatch([a],[],id).targets.length,1);
});
test("4MP boundary and candidate fallback",async()=>{
 for(const [w,h,expected] of [[1999,2000,"verified-below-threshold"],[2000,2000,"verified-large"],[0,2000,"unverified"]])assert.equal(Q.verifiedDecision(w,h).status,expected);
 let calls=0;const result=await Q.verifyCandidates({...item(0),originalCandidateUrls:["https://example.test/other.jpg"]},async()=>{if(++calls===1)throw Error("TIMEOUT");return {width:2000,height:2000};});
 assert.equal(result.status,"verified-large");assert.equal(calls,2);
});
test("35 HD jobs max 3 simultaneous, input order retained",async()=>{
 let active=0,peak=0;const jobs=Array.from({length:35},(_,i)=>i);
 const result=await Q.mapLimit(jobs,3,async i=>{peak=Math.max(peak,++active);await Promise.resolve();active--;return i;});
 assert.equal(peak,3);assert.deepEqual(result,jobs);
});
const builtin=[{id:"google-lens",category:"reverse"},{id:"bing-visual",category:"reverse"},{id:"google-images",category:"keyword"}],builtinIds=builtin.map(x=>x.id);
const reverse={id:"custom-rev",name:"Custom",category:"reverse",mode:"url",template:"https://example.test/?url={imageUrl}",groupPath:"视觉组"};
const config={keywordGroups:["视觉组"],keywordBuiltinGroups:{"google-lens":"视觉组"},customEngines:[reverse],enabled:{reverse:[reverse.id,"google-lens"]},reverseEngineOrder:[reverse.id,"google-lens"]};
test("v2 complete configuration roundtrip",()=>{
 const restored=G.mergeSettings({},G.normalize(JSON.parse(JSON.stringify(G.exportSettings(config,builtinIds))),builtinIds),{replace:true});
 assert.equal(restored.customEngines[0].groupPath,"视觉组");assert.equal(restored.keywordBuiltinGroups["google-lens"],"视觉组");
 assert.deepEqual(restored.reverseEngineOrder,config.reverseEngineOrder);assert.deepEqual(restored.enabled.reverse,config.enabled.reverse);
});
test("legacy replace preserves existing reverse groups",()=>{
 const v1={schema:G.LEGACY_SCHEMA,data:{keywordGroups:["新组"],keywordBuiltinGroups:{},customEngines:[],enabled:{}}};
 const restored=G.mergeSettings(config,G.normalize(v1,builtinIds),{replace:true,reverseBuiltinIds:["google-lens","bing-visual"]});
 assert.equal(restored.customEngines[0].groupPath,"视觉组");assert.equal(restored.keywordBuiltinGroups["google-lens"],"视觉组");
 assert.deepEqual(restored.keywordGroups,["新组","视觉组"]);assert.deepEqual(restored.enabled.reverse,config.enabled.reverse);
});
test("reject custom ID shadowing builtin",()=>{
 let rejected=false;try{G.exportSettings({...config,customEngines:[{...reverse,id:"google-lens"}]},builtinIds);}catch(error){rejected=String(error).includes("CUSTOM_ENGINE_ID_COLLIDES_WITH_BUILTIN");}
 assert.equal(rejected,true);
});
test("3072 selection masks and operations preserve all out-of-scope IDs",()=>{
 const ids=["a","b","c","d","e"];
 for(let p=0;p<32;p++)for(let m=0;m<32;m++)for(const mode of ["select","invert","clear"]){
 const before=new Set(ids.filter((_,i)=>p&(1<<i))),visible=ids.filter((_,i)=>m&(1<<i)),after=S.select(before,visible,mode);
 for(const k of ids)assert.equal(after.has(k),!visible.includes(k)?before.has(k):mode==="select"?true:mode==="clear"?false:!before.has(k));
 }
});
test("invalid or zero-size rectangle cannot select",()=>{
 const box={left:0,right:10,top:0,bottom:10},entries=[{id:"visible",rect:{left:2,right:7,top:2,bottom:7}},{id:"zero-width",rect:{left:5,right:5,top:0,bottom:10}},{id:"zero-height",rect:{left:0,right:10,top:5,bottom:5}},{id:"bad",rect:{left:NaN,right:10,top:0,bottom:10}}];
 assert.deepEqual(S.boxIds(entries,box),["visible"]);assert.deepEqual(S.boxIds(entries,{left:5,right:5,top:0,bottom:10}),[]);
});
test("36 reorder pairs preserve all five IDs and original catalog",()=>{
 const ids=["a","b","c","d","e"],catalog=ids.map(id=>({id,category:"reverse"}));
 for(const a of [...ids,"missing"])for(const b of [...ids,"missing"]){assert.deepEqual([...O.move(["removed","b","b"],catalog,a,b)].sort(),ids);assert.deepEqual(catalog.map(x=>x.id),ids);}
});
test("shared group manager actual functions: create, move, rename, remove reverse sites",async()=>{
 const src=fs.readFileSync("options.js","utf8"),a=src.indexOf("async function createKeywordGroup("),b=src.indexOf('$("#addKeywordGroup").addEventListener',a);
 assert.ok(a>=0&&b>a);let state={engines:[{...reverse,groupPath:""}],groups:[],builtinGroups:{}};
 const mutate=async fn=>{state={...state,...fn(state)};};
 const ops=new Function("mutateKeywordGroups","groupPathName","ENGINE_CATALOG",src.slice(a,b)+"\nreturn {createKeywordGroup,moveAnyKeywordSite,renameKeywordGroup,removeKeywordGroup};")(mutate,x=>x,builtin);
 await ops.createKeywordGroup("视觉组");await ops.moveAnyKeywordSite("google-lens","视觉组");await ops.moveAnyKeywordSite(reverse.id,"视觉组");
 assert.equal(state.builtinGroups["google-lens"],"视觉组");assert.equal(state.engines[0].groupPath,"视觉组");
 await ops.renameKeywordGroup("视觉组","图库组");assert.equal(state.builtinGroups["google-lens"],"图库组");assert.equal(state.engines[0].groupPath,"图库组");
 await ops.removeKeywordGroup("图库组");assert.equal(state.builtinGroups["google-lens"],undefined);assert.equal(state.engines[0].groupPath,"");assert.equal(state.engines[0].id,reverse.id);
 for(const p of ["options.html","group-management.html"])assert.ok(fs.readFileSync(p,"utf8").includes('<option value="reverse">以图搜图</option>'));
});
