'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8'),ctx=vm.createContext({URL,console});
vm.runInContext(read('engines.js'),ctx,{filename:'engines.js'});
ctx.V4VisualCandidates=require('../research/v4-visual-lab/catalog.js');
ctx.V4Expansion=require('../research/v4-visual-lab/expansion.js');
ctx.V4CandidatesN=require('../visual-v4/candidates.js');
vm.runInContext(read('engine-registry.js'),ctx,{filename:'engine-registry.js'});
const R=ctx.JingSouEngineRegistry,all=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion);
let n=0;function t(name,fn){fn();console.log('PASS',++n,name);}
const pending=R.pendingCandidates;
t('exactly 40 source candidates remain review-only in the management registry',()=>{
 A.equal(pending.length,40);
 A.ok(pending.every(x=>x.registryClass==='candidate'&&x.registryStatus==='pending-review'&&x.enabled===false&&x.executable===false&&x.hostVerified===false&&x.collectionVerified===false&&x.verificationState==='NOT_VERIFIED'));
});
t('10 API, AI and mobile research-only records stay outside the 144-item executable manager',()=>{
 A.equal(R.excludedResearch.length,10);
 A.ok(R.excludedResearch.every(x=>x.registryClass==='research-only'&&x.registryStatus==='research-only'&&x.executable===false));
 for(const x of R.excludedResearch){
  A.equal(R.get(x.id),null,'research-only record entered the manager: '+x.id);
  A.equal(R.isExecutable(x.id),false,'research-only record became executable: '+x.id);
  A.equal(pending.some(y=>y.id===x.id),false,'research-only record entered pending candidates: '+x.id);
 }
});
t('all 40 candidate home and evidence URLs are safe HTTPS URLs',()=>{
 for(const x of pending)for(const field of ['home','source']){
  const u=new URL(x[field]);A.equal(u.protocol,'https:');A.equal(u.username,'');A.equal(u.password,'');A.equal(u.port,'');A.ok(u.hostname.includes('.'));
 }
});
t('all 40 candidates retain only declared evidence classes and review modes',()=>{
 A.ok(pending.every(x=>['provider-doc','mobile-doc','community-list'].includes(x.evidence)));
 A.ok(pending.every(x=>['manual','research','explicit-post','api-offline'].includes(x.mode)));
});
t('source evidence counts reconcile to the 40-candidate audit',()=>{
 const counts=pending.reduce((o,x)=>(o[x.evidence]=(o[x.evidence]||0)+1,o),{});
 A.deepEqual(counts,{'provider-doc':33,'mobile-doc':4,'community-list':3});
});
t('mobile-only evidence never upgrades to a desktop upload handoff',()=>{
 const rows=pending.filter(x=>x.evidence==='mobile-doc');
 A.equal(rows.length,4);
 A.ok(rows.every(x=>x.mode==='research'));
 A.ok(rows.every(x=>/App|iOS|Android|手机|移动端/.test(x.note)));
});
t('third-party aggregation evidence never upgrades to target-site native upload',()=>{
 const rows=pending.filter(x=>x.evidence==='community-list');
 A.equal(rows.length,3);
 A.ok(rows.every(x=>x.mode==='research'&&/第三方/.test(x.note)));
 A.ok(rows.every(x=>!Object.hasOwn(ctx.V4Expansion,'handoff')||!ctx.V4Expansion.instructions?.[x.id]));
});
t('explicit POST and offline API research candidates remain non-executable until separate authorization and live verification',()=>{
 for(const x of pending.filter(x=>['explicit-post','api-offline'].includes(x.mode))){A.equal(x.enabled,false);A.equal(x.executable,false);A.equal(R.isExecutable(x.id),false);}
});
t('every manual candidate has a manual-only, non-automating handoff',()=>{
 const rows=pending.filter(x=>x.mode==='manual');
 A.ok(rows.length>0);
 for(const x of rows){
  const h=ctx.V4Expansion.handoff(all,x.id);
  A.equal(h.id,x.id);A.equal(h.status,'MANUAL_ONLY');
  A.equal(h.automatedUpload,undefined);A.equal(h.automatedSubmit,undefined);A.equal(h.automatedCollection,undefined);
  A.ok(h.home===x.home&&h.source===x.source&&h.instruction.length>10);
 }
});
t('Copyseeker product, privacy, Terms and API evidence remain distinct and manual-only',()=>{
 const x=R.get('v4-copyseeker');A.equal(x.mode,'manual');
 A.equal(x.source,'https://copyseeker.net/reverse-image-search');
 A.equal(x.privacySource,'https://copyseeker.net/privacy-policy');
 A.equal(x.termsSource,'https://copyseeker.net/terms-of-service');
 A.equal(x.apiSource,'https://copyseeker.net/reverse-image-search-api');
 A.match(x.note,/JPEG\/PNG\/WebP\/GIF/);A.match(x.note,/24 小时内自动删除/);
 A.match(x.note,/个人或商业用途/);A.match(x.note,/未经授权的商业用途/);A.match(x.note,/20MB/);
 A.match(x.note,/图片 URL 或二进制上传/);A.match(x.note,/未提供 API Key/);
 A.equal(x.enabled,false);A.equal(x.executable,false);A.equal(R.isExecutable(x.id),false);
});
t('Getty Search Guide evidence is library-scoped and does not grant browser automation',()=>{
 const x=R.get('v4-getty');
 A.equal(x.mode,'manual');
 A.equal(x.source,'https://view.ceros.com/getty-images-services/search-guide-1-1/p/1');
 A.match(x.note,/拖放或上传照片/);A.match(x.note,/Getty 库内视觉相似/);
 A.match(x.note,/不是全网反搜/);A.match(x.note,/自动化许可/);
 A.equal(x.enabled,false);A.equal(x.executable,false);A.equal(R.isExecutable(x.id),false);
});
t('Pic Detective is not eligible for browser automation under its current Terms',()=>{
 const x=R.get('v4-picdetective');A.equal(x.mode,'research');A.match(x.note,/禁止脚本、机器人及自动化访问/);A.throws(()=>ctx.V4Expansion.handoff(all,'v4-picdetective'),/没有人工上传交接协议/);
});
t('Reverly privacy settings and iPhone-only boundary match current official page',()=>{
 const x=R.get('v4-reverly');A.equal(x.mode,'research');A.match(x.note,/仅提供 iPhone App/);A.match(x.note,/默认关闭/);A.match(x.note,/图片不写入服务器/);A.match(x.note,/用户删除/);
});
t('SearchByImage is classified as its own third-party product aggregator',()=>{
 const x=R.get('v4-searchbyimage');A.equal(x.mode,'research');A.match(x.note,/AliExpress、Alibaba、Amazon、eBay/);A.match(x.note,/不证明各商城原生接口开放/);A.match(x.note,/留存.*尚未核实/);
});
t('RIMG privacy record separates 45-day upload logs from image deletion timing',()=>{
 const x=R.get('v4-rimg'),h=ctx.V4Expansion.handoff(all,'v4-rimg');A.match(x.note,/日志.*45天/);A.match(x.note,/未给出精确时长/);A.match(h.instruction,/非保密测试图/);
});
t('WIPO automation prohibition remains explicit and manual-only',()=>{
 const x=R.get('v4-wipo-brand'),h=ctx.V4Expansion.handoff(all,'v4-wipo-brand');
 A.equal(x.mode,'manual');A.match(x.note,/禁止机器人自动查询/);A.match(h.instruction,/不得代为提交或采集/);
});
t('RIMG third-party forwarding and confidential-image warning remain explicit',()=>{
 const x=R.get('v4-rimg'),h=ctx.V4Expansion.handoff(all,'v4-rimg');
 A.equal(x.mode,'manual');A.match(x.note,/Google Lens/);A.match(h.instruction,/非保密测试图/);A.match(h.instruction,/日志.*45天/);A.match(h.instruction,/精确时长/);
});
t('candidate IDs are not installed as executable upload or result adapters',()=>{
 const upload=read('adapters/upload-rules.js'),results=read('adapters/result-rules.js');
 for(const x of pending){A.equal(upload.includes(x.id),false,'candidate entered upload adapter: '+x.id);A.equal(results.includes(x.id),false,'candidate entered result adapter: '+x.id);}
});
t('candidate IDs cannot enter the formal dispatcher',()=>{
 for(const x of pending)A.equal(R.isExecutable(x.id),false,x.id+' became executable');
});
t('27-record source catalog JSON stays in exact identity and evidence parity with its JS source',()=>{
 const json=JSON.parse(read('research/v4-visual-lab/catalog.json'));
 A.equal(json.length,ctx.V4VisualCandidates.length);
 const byId=new Map(json.map(x=>[x.id,x]));
 A.equal(byId.size,json.length,'JSON source catalog contains duplicate IDs');
 for(const source of ctx.V4VisualCandidates){
  const row=byId.get(source.id);
  A.ok(row,'JSON source catalog missing '+source.id);
  for(const key of ['name','region','kind','mode','evidence','home','source','privacySource','termsSource','apiSource','note'])
   A.equal(row[key],source[key],source.id+' JSON/JS drift: '+key);
  A.equal(row.enabled,false,source.id+' JSON candidate unexpectedly enabled');
  A.equal(row.hostVerified,false,source.id+' JSON candidate unexpectedly host verified');
  A.equal(row.collectionVerified,false,source.id+' JSON candidate unexpectedly collection verified');
 }
});
t('JSON source candidates have safe HTTPS source and home URLs',()=>{
 const json=JSON.parse(read('research/v4-visual-lab/catalog.json'));
 for(const row of json)for(const key of ['home','source']){
  const u=new URL(row[key]);A.equal(u.protocol,'https:',row.id+' '+key);
  A.equal(u.username,'',row.id+' '+key);A.equal(u.password,'',row.id+' '+key);
  A.equal(u.port,'',row.id+' '+key);
 }
});
t('Alamy official source record does not invent an upload byte limit',()=>{
 const x=JSON.parse(read('research/v4-visual-lab/catalog.json')).find(x=>x.id==='v4-alamy');
 A.ok(x);A.equal(/5MB|5000000/.test(x.note),false,'Alamy note must not invent a 5MB cap');
 const limits=ctx.V4Expansion.uploadLimits?.['v4-alamy']||{};
 A.equal(Object.hasOwn(limits,'maxBytes'),false);
});
t('Stocksy official Visual Search remains a design-library manual handoff, not global reverse search',()=>{
 const x=R.get('v4-stocksy'),h=ctx.V4Expansion.handoff(all,'v4-stocksy');
 A.ok(x);A.equal(x.kind,'stock');A.equal(x.category,'design');A.equal(x.mode,'manual');A.equal(x.evidence,'provider-doc');
 A.equal(x.home,'https://www.stocksy.com/');
 A.equal(x.source,'https://support.stocksy.com/hc/en-us/articles/38721202824340-Can-I-do-a-Visual-Search');
 A.match(x.note,/不是全网反搜/);A.match(h.instruction,/不是全网反搜/);
 A.equal(h.status,'MANUAL_ONLY');A.equal(x.enabled,false);A.equal(x.executable,false);A.equal(R.isExecutable(x.id),false);
});
t('Pond5 official Visual Search image/video search remains a design-library manual handoff',()=>{
 const x=R.get('v4-pond5'),h=ctx.V4Expansion.handoff(all,'v4-pond5');
 A.ok(x);A.equal(x.kind,'stock');A.equal(x.category,'design');A.equal(x.mode,'manual');A.equal(x.evidence,'provider-doc');
 A.equal(x.home,'https://www.pond5.com/');
 A.equal(x.source,'https://www.pond5.com/help/en/articles/10086049-searching-using-pond5-visually-similar-search');
 A.match(x.note,/图片\/视频/);A.match(x.note,/不是全网反搜/);A.match(h.instruction,/不是全网反搜/);
 A.equal(h.status,'MANUAL_ONLY');A.equal(x.enabled,false);A.equal(x.executable,false);A.equal(R.isExecutable(x.id),false);
});
t('Alibaba.com Upload Image is classified as product search and stays manual-only',()=>{
 const x=R.get('v4-alibaba'),h=ctx.V4Expansion.handoff(all,'v4-alibaba');
 A.ok(x);A.equal(x.kind,'product');A.equal(x.category,'keyword');A.equal(x.mode,'manual');A.equal(x.evidence,'provider-doc');
 A.equal(x.home,'https://www.alibaba.com/');
 A.equal(x.source,'https://seller.alibaba.com/businessblogs/a-current-guide-to-buying-alibabacom-products-that-are-ready-to-ship-px0se665');
 A.match(x.note,/Upload Image/);A.match(h.instruction,/站内商品检索/);
 A.equal(h.status,'MANUAL_ONLY');A.equal(x.enabled,false);A.equal(x.executable,false);A.equal(R.isExecutable(x.id),false);
});
console.log('TOTAL',n,'PASS; 40 candidates remain evidence-bounded and non-executable');
