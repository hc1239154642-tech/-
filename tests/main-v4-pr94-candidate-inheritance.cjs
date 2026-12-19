'use strict';
const fs=require('node:fs');
async function exercise(files,URLImpl){
 const res=[],test=(n,f)=>{try{f();res.push({name:n,pass:true})}catch(e){res.push({name:n,pass:false,error:String(e.message||e)})}},ok=(v,m)=>{if(!v)throw Error(m||"assertion")},eq=(x,y)=>ok(JSON.stringify(x)===JSON.stringify(y),JSON.stringify([x,y]));const root={};const mod=p=>{const m={exports:{}};new Function("module","globalThis","URL",files[p])(m,root,URLImpl);return m.exports};
 root.V4VisualCandidates=mod("research/v4-visual-lab/catalog.js");root.V4Expansion=mod("research/v4-visual-lab/expansion.js");root.V4CandidatesN=mod("visual-v4/candidates.js");
 const formal=new Function(files["engines.js"]+"\nreturn ENGINE_CATALOG;")();
 new Function("globalThis","ENGINE_CATALOG","URL",files["engine-registry.js"])(root,formal,URLImpl);
 const R=root.JingSouEngineRegistry,H=mod("visual-v4/manual-handoff.js"),E=root.V4Expansion;
 const get=id=>R.get("v4-"+id);
 test("145 unique manager IDs / 105 formal / 40 disabled",()=>{eq(R.summary.total,145);eq(R.summary.formal,105);eq(R.summary.pending,40);eq(new Set(R.managementCatalog.map(x=>x.id)).size,145);ok(R.pendingCandidates.every(x=>!x.enabled&&!x.executable&&!x.hostVerified&&!x.collectionVerified))});
 test("27 JS and JSON exact all-field parity",()=>eq(root.V4VisualCandidates,JSON.parse(files["research/v4-visual-lab/catalog.json"])));
 test("Depositphotos direct official manual target",()=>{const x=get("depositphotos");eq(x.mode,"manual");eq(x.home,"https://depositphotos.com/search-by-image.html");eq(x.source,x.home);ok(x.note.includes("不是全网反搜"))});
 test("Depositphotos shared manual-v2 boundary and formats",()=>{const x=H.create(R,E,"v4-depositphotos");eq(x.executionMode,"MANUAL_ONLY");eq(x.targetUrl,"https://depositphotos.com/search-by-image.html");eq(x.limits.maxBytes,10000000);eq(x.limits.formats,["jpg","png","webp","bmp","tiff"]);ok(!x.formalExecutorEligible&&!x.automatedUpload&&!x.automatedSubmit&&!x.automatedCollection)});
 test("Copyseeker conservative commercial terms and privacy",()=>{const n=get("copyseeker").note;ok(n.includes("不能据此认定商业用途获准")&&n.includes("不上传保密")&&n.includes("不构成镜搜第三方自动化授权"))});
 test("Magnific plan scope",()=>ok(get("freepik").note.includes("全部 Magnific 计划")));
 test("Reversely automated access restriction",()=>{const x=get("reversely");eq(x.mode,"research");ok(x.note.includes("bots/scripts"))});
 test("DupliChecker 20MB cap, post-processing deletion and unresolved third-party flow",()=>{const x=get("duplichecker");eq(x.mode,"research");ok(x.note.includes("20MB")&&x.note.includes("上传图片处理后删除")&&x.note.includes("不向第三方分享")&&x.note.includes("第三方数据流仍需核实")&&x.note.includes("Face Search"))});
 test("Reverly web plus app, inconsistent format",()=>{const x=get("reverly");eq(x.mode,"research");ok(x.note.includes("官方网页提供 Reverse Image Search")&&x.note.includes("格式说明不一致"))});
 test("all manual candidates share non-automating handoff",()=>{const m=R.pendingCandidates.filter(x=>x.mode==="manual");eq(m.length,23);for(const x of m){const y=H.create(R,E,x.id);ok(!y.formalExecutorEligible&&!y.automatedUpload&&!y.automatedSubmit&&!y.automatedCollection)}});
 test("all mobile records stay research and cannot hand off",()=>{const m=R.pendingCandidates.filter(x=>x.evidence==="mobile-doc");eq(m.length,7);for(const x of m){eq(x.mode,"research");let err;try{H.create(R,E,x.id)}catch(e){err=e}ok(err)}});
 return res;
}
const paths=["research/v4-visual-lab/catalog.js","research/v4-visual-lab/catalog.json","research/v4-visual-lab/expansion.js","visual-v4/candidates.js","engines.js","engine-registry.js","visual-v4/manual-handoff.js"];
exercise(Object.fromEntries(paths.map(p=>[p,fs.readFileSync(p,'utf8')])),URL).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');if(rows.some(r=>!r.pass))process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1});
