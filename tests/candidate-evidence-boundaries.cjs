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
 A.deepEqual(counts,{'provider-doc':33,'mobile-doc':7});
});
t('mobile-only evidence never upgrades to a desktop upload handoff',()=>{
 const rows=pending.filter(x=>x.evidence==='mobile-doc');
 A.equal(rows.length,7);
 A.ok(rows.every(x=>x.mode==='research'));
 A.ok(rows.every(x=>/App|iOS|Android|手机|移动端/.test(x.note)));
 for(const x of rows)A.throws(()=>ctx.V4Expansion.handoff(all,x.id),/没有人工上传交接协议/);
});
t('no candidate remains supported only by third-party community aggregation evidence',()=>{
 A.equal(pending.filter(x=>x.evidence==='community-list').length,0);
});
t('AliExpress, Taobao and 1688 now have official mobile evidence but remain research-only',()=>{
 const expected={
  'v4-aliexpress':'https://play.google.com/store/apps/details?id=ru.aliexpress.buyer',
  'v4-taobao':'https://data.alibabagroup.com/ecms-files/886023430/c330302f-bfdd-4c79-a5ac-614446292e68.pdf#page=23',
  'v4-1688':'https://play.google.com/store/apps/details?hl=zh_CN&id=com.alibaba.lite'
 };
 for(const [id,source] of Object.entries(expected)){const x=R.get(id);A.equal(x.evidence,'mobile-doc');A.equal(x.mode,'research');A.equal(x.source,source);A.equal(x.enabled,false);A.equal(x.executable,false);A.match(x.note,/官方.*App|官方年报/);}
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
t('Copyseeker official product, privacy and searchable localized Terms summaries remain distinct and manual-only',()=>{
 const x=R.get('v4-copyseeker');A.equal(x.mode,'manual');
 A.equal(x.source,'https://copyseeker.net/reverse-image-search');
 A.equal(x.privacySource,'https://copyseeker.net/privacy-policy');
 A.equal(x.termsSource,'https://copyseeker.net/fr/terms-of-service');
 A.match(x.note,/JPEG\/PNG\/WebP\/GIF/);A.match(x.note,/搜索完成后自动删除/);
 A.match(x.note,/最大 20MB/);A.match(x.note,/Terms 搜索结果摘要.*2026-10-17/);A.match(x.note,/隐私政策正文.*无法读取/);
 A.match(x.note,/不构成镜搜第三方自动化授权/);
 A.equal(x.enabled,false);A.equal(x.executable,false);
});
t('Getty official Search by Image guide is source-verified but stays manual-only and library-scoped',()=>{
 const x=R.get('v4-getty'),h=ctx.V4Expansion.handoff(all,'v4-getty');
 A.equal(x.source,'https://view.ceros.com/getty-images-services/dei-search-guide');
 A.match(x.note,/Getty Images Services/);A.match(x.note,/Ceros 承载/);
 A.match(x.note,/上传照片查找视觉相似内容/);A.match(x.note,/未给出上传格式/);
 A.equal(h.home,x.home);A.equal(h.status,'MANUAL_ONLY');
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
 const x=R.get('v4-rimg'),h=ctx.V4Expansion.handoff(all,'v4-rimg');A.equal(x.privacySource,'https://rimg.us/docs/privacy.html');A.match(x.note,/Google Lens/);A.match(x.note,/日志.*45天/);A.match(x.note,/未给出精确时长/);A.match(h.instruction,/非保密测试图/);
});
t('Icons8 official Search by Image is now a library-scoped manual handoff',()=>{
 const x=R.get('v4-icons8'),h=ctx.V4Expansion.handoff(all,'v4-icons8');A.equal(x.mode,'manual');A.equal(x.evidence,'provider-doc');A.match(x.note,/上传参考图/);A.match(x.note,/署名/);A.match(x.note,/商标权利人/);A.equal(h.status,'MANUAL_ONLY');A.equal(x.enabled,false);A.equal(x.executable,false);
});
t('PIXTA official Search by Image limits include subscription-only access',()=>{
 const x=R.get('v4-pixta');A.equal(x.mode,'manual');A.match(x.note,/小于 8MB/);A.match(x.note,/7000×7000/);A.match(x.note,/仅订阅计划可用/);
});
t('Graphic Image Park is a time-limited manual source with official retirement evidence',()=>{
 const x=R.get('v4-graphic-image-park'),h=ctx.V4Expansion.handoff(all,'v4-graphic-image-park');A.equal(x.retirementAt,'2026-12-28T17:00:00+09:00');A.equal(x.retirementSource,'https://www.inpit.go.jp/info/graphic-image/others/20260713.html');A.equal(x.mode,'manual');A.match(x.note,/2026-12-28 17:00/);A.equal(h.status,'MANUAL_ONLY');A.equal(x.enabled,false);A.equal(x.executable,false);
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
  for(const key of ['name','region','kind','mode','evidence','home','source','note','retirementSource','retirementAt'])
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
t('official provider evidence recheck batch 01 preserves source URLs and capability boundaries',()=>{
 const expected={
  'v4-unsplash':{source:'https://help.unsplash.com/en/articles/4680447-visual-search',parts:['上传或图片 URL','不分享或出售']},
  'v4-adobe-stock':{source:'https://helpx.adobe.com/in/stock/web/search-for-assets/find-similar-assets.html',parts:['自有图片上传','颜色','构图']},
  'v4-shutterstock':{source:'https://www.shutterstock.com/help/en/articles/10617507-does-shutterstock-offer-reverse-search',parts:['5MB','4000px','相似推荐']},
  'v4-pixta':{source:'https://www.pixtastock.com/c34',parts:['小于 8MB','7000×7000','仅订阅计划可用']},
  'v4-alamy':{source:'https://www.alamy.com/help/picture-research/',parts:['精确/相似授权素材']},
  'v4-freepik':{source:'https://www.magnific.com/ai/docs/troubleshooting',parts:['全部 Magnific 计划','视觉相似资源','不是全网反搜']},
  'v4-360-visual':{source:'https://st.so.com/',parts:['2MB','Chrome 截图','不支持文字输入']},
  'v4-istock':{source:'https://www.istockphoto.com/tools/reverse-image-search',parts:['照片或视频','相似图库素材']},
  'v4-123rf':{source:'https://www.123rf.com/reverse-search/',parts:['相机入口','上传和拖放图片','不等于全网反搜']},
  'v4-vcg':{source:'https://explugins.vcg.com/',parts:['JPG/PNG','小于 50MB','人工交接']},
  'v4-icons8':{source:'https://icons.docs.icons8.com/',parts:['Search by Image','署名','不是全网反搜']},
  'v4-au-design':{source:'https://search.ipaustralia.gov.au/designs/search/quick',parts:['视觉相似度','新颖性/显著性法律判断']},
  'v4-nz-trademark':{source:'https://www.iponz.govt.nz/get-ip/trade-marks/search/',parts:['AI 提取特征','新西兰商标']},
  'v4-wipo-brand':{source:'https://www.wipo.int/en/web/global-brand-database/faqs_branddb',parts:['JPG/PNG/WebP','不保留上传图片','禁止机器人自动查询']},
  'v4-tmview':{source:'https://www.tmdn.org/static/tmdsview/tmview/helpFiles/en/help.html',parts:['JPG/PNG/GIF/TIFF','100×100','2MB']},
  'v4-graphic-image-park':{source:'https://www.graphic-image.inpit.go.jp/',parts:['形状、颜色和局部图像搜索','2026-12-28 17:00']}
 };
 for(const [id,spec] of Object.entries(expected)){
  const x=R.get(id);A.ok(x,'missing '+id);A.equal(x.source,spec.source,id+' official source URL');
  for(const part of spec.parts)A.ok(x.note.includes(part),id+' evidence boundary missing: '+part);
  A.equal(x.enabled,false,id+' must stay disabled');A.equal(x.executable,false,id+' must stay non-executable');
 }
});
t('Wildberries, Etsy, eBay and Amazon mobile-only image search evidence never upgrades to desktop execution',()=>{
 const expected={
  'v4-wildberries':{source:'https://t.me/s/rwb_press_service',parts:['手机应用','以图搜商品','移动端证据','桌面入口与浏览器自动化未确认']},
  'v4-etsy':{source:'https://www.etsy.com/news/cant-describe-what-youre-looking-for-search-with-images-instead-dupe',parts:['iOS App','桌面网页入口','保持 research']},
  'v4-ebay':{source:'https://pages.ebay.com/mobile-app/',parts:['Search with pics','手机 App','桌面网页可上传']},
  'v4-amazon':{source:'https://www.aboutamazon.com/news/retail/how-to-use-amazon-lens',parts:['Amazon Lens','Amazon Shopping App','iOS/Android']}
 };
 for(const [id,spec] of Object.entries(expected)){
  const x=R.get(id);A.ok(x,'missing '+id);A.equal(x.evidence,'mobile-doc');A.equal(x.mode,'research');
  A.equal(x.source,spec.source);for(const part of spec.parts)A.ok(x.note.includes(part),id+' missing '+part);
  A.equal(x.enabled,false);A.equal(x.executable,false);A.throws(()=>ctx.V4Expansion.handoff(all,id),/没有人工上传交接协议/);
 }
});
t('IKEA room-photo upload remains research-only and cannot become a reverse-image handoff',()=>{
 const x=R.get('v4-ikea');A.ok(x);A.equal(x.mode,'research');A.ok(x.note.includes('JPEG/PNG/WebP/HEIC'));
 A.match(x.note,/最大 30MB/);A.match(x.note,/不是通用反向图片搜索/);
 A.equal(x.enabled,false);A.equal(x.executable,false);A.throws(()=>ctx.V4Expansion.handoff(all,'v4-ikea'),/没有人工上传交接协议/);
});
t('Depositphotos is promoted only to bounded manual stock-library handoff after official upload proof',()=>{
 const x=R.get('v4-depositphotos');A.ok(x);A.equal(x.mode,'manual');
 A.equal(x.source,'https://depositphotos.com/search-by-image.html');
 A.equal(x.home,'https://depositphotos.com/search-by-image.html');
 A.match(x.note,/JPG\/PNG\/WebP\/BMP\/TIFF/);A.match(x.note,/最大 10MB/);A.match(x.note,/站内素材检索/);
 A.equal(x.enabled,false);A.equal(x.executable,false);
 const h=ctx.V4Expansion.handoff(all,'v4-depositphotos');
 A.equal(h.status,'MANUAL_ONLY');A.equal(h.maxBytes,10000000);
 A.deepEqual(Array.from(h.limits.formats),['jpg','png','webp','bmp','tiff']);
});
t('remaining provider evidence batch 02 preserves uncertainty, privacy and no-automation boundaries',()=>{
 const rows={
  'v4-copyseeker':{mode:'manual',parts:['完整条款与隐私政策正文当前无法读取','不能据此认定商业用途','不上传保密/敏感图片']},
  'v4-kagi':{mode:'explicit-post',parts:['/reverse/upload','file 字段 POST','仍待实站验证']},
  'v4-dreamstime':{mode:'research',parts:['自动分类','对象检测','不是反向图片搜索']},
  'v4-picdetective':{mode:'research',parts:['个人非商业使用','禁止脚本、机器人及自动化访问','一天过期']},
  'v4-rimg':{mode:'manual',parts:['Google Lens','Yandex','保留45天','非保密图片']},
  'v4-reversely':{mode:'research',parts:['Reverse Image Search','bots/scripts','保持 research']},
  'v4-imagereverse':{mode:'research',parts:['最多保留30天','Face Recognition','不得上传未经授权或敏感图片']},
  'v4-duplichecker':{mode:'research',parts:['最大文件 20MB','第三方数据流仍需核实','Face Search']},
  'v4-reverly':{mode:'research',parts:['官方网页提供 Reverse Image Search','最大 20MB','FAQ 列 JPG/JPEG/PNG','不识别个人']},
  'v4-aliprice':{mode:'research',parts:['本地图片上传','跨平台聚合工具','不代表各目标商城原生接口开放']},
  'v4-searchbyimage':{mode:'research',parts:['PC/手机上传','跨平台聚合服务','留存、第三方转发和自动化使用条款尚未核实']}
 };
 for(const [id,spec] of Object.entries(rows)){
  const x=R.get(id);A.ok(x,'missing '+id);A.equal(x.mode,spec.mode,id+' mode');
  for(const part of spec.parts)A.ok(x.note.includes(part),id+' missing '+part);
  A.equal(x.enabled,false,id+' must remain disabled');A.equal(x.executable,false,id+' must remain non-executable');
  if(spec.mode!=='manual')A.throws(()=>ctx.V4Expansion.handoff(all,id),/没有人工上传交接协议/);
 }
});
t('JavaScript and JSON visual candidate catalogs remain byte-semantic mirrors across every field',()=>{
 const json=JSON.parse(read('research/v4-visual-lab/catalog.json'));
 const normalize=rows=>Array.from(rows,row=>Object.fromEntries(Object.keys(row).sort().map(key=>[key,row[key]])))
  .sort((a,b)=>a.id.localeCompare(b.id));
 A.equal(json.length,ctx.V4VisualCandidates.length);
 A.deepEqual(normalize(json),normalize(ctx.V4VisualCandidates));
});
console.log('TOTAL',n,'PASS; 40 candidates remain evidence-bounded and non-executable');
