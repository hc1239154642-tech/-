'use strict';
const A=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),policy=require('../adapters/google-region-policy.js');
const sandbox={};vm.runInNewContext(fs.readFileSync('engines.js','utf8')+'\n;globalThis.__ENGINE_CATALOG=ENGINE_CATALOG;',sandbox);
const rows=Array.from(sandbox.__ENGINE_CATALOG).filter(x=>x.id.startsWith('google-lens'));A.equal(rows.length,8);
const expected={'google-lens':['www.google.com',null,null],'google-lens-hk':['www.google.com.hk','zh-HK','HK'],'google-lens-jp':['www.google.co.jp','ja','JP'],'google-lens-uk':['www.google.co.uk','en-GB','GB'],'google-lens-de':['www.google.de','de','DE'],'google-lens-fr':['www.google.fr','fr','FR'],'google-lens-ca':['www.google.ca','en-CA','CA'],'google-lens-au':['www.google.com.au','en-AU','AU']};
for(const row of rows){const raw=policy.home(row);A.ok(raw,'region home missing: '+row.id);const u=new URL(raw),[host,hl,gl]=expected[row.id],template=new URL(row.template);A.equal(u.hostname,host,'wrong regional homepage: '+row.id);A.equal(u.searchParams.get('hl'),hl,'wrong hl: '+row.id);A.equal(u.searchParams.get('gl'),gl,'wrong gl: '+row.id);A.equal(u.searchParams.get('hl'),template.searchParams.get('hl'));A.equal(u.searchParams.get('gl'),template.searchParams.get('gl'));}
const uploadRulesContext={};vm.runInNewContext(fs.readFileSync('adapters/upload-rules.js','utf8'),uploadRulesContext);
for(const row of rows)A.equal(uploadRulesContext.JingSouUploadRules.canonicalEngineId(row.id),'google-lens','production upload alias canonicalizes every Google region: '+row.id);
A.equal(policy.home({id:'google-lens-it',template:'https://lens.google.com/uploadbyurl?hl=it&gl=IT'}),'');A.equal(policy.home({id:'google-lens-uk',template:'not a URL'}),'');

const background=fs.readFileSync('background.js','utf8');
const start=background.indexOf('function allowedRegionalEntry(engine,url){');
const end=background.indexOf('\nasync function resolveQueuedEntry',start);
A.ok(start>=0&&end>start,'production regional admission function found');
const context={URL,JingSouGoogleRegionPolicy:policy,uploadHome:policy.home,isYandexSearchHost:()=>false,isYandexTrUploadRoute:()=>false};
vm.runInNewContext(background.slice(start,end)+'\n;globalThis.__allowedRegionalEntry=allowedRegionalEntry;',context);
const allowed=context.__allowedRegionalEntry;
for(const row of rows){
 const canonical=policy.home(row);
 A.equal(allowed(row,canonical),true,'canonical host admitted: '+row.id);
 const shared=new URL(canonical);shared.hostname='www.google.com';
 A.equal(allowed(row,shared.href),true,'shared Google host with exact market admitted: '+row.id);
 if(row.id!=='google-lens'){
  const normalized=new URL(canonical);normalized.search='';
  A.equal(allowed(row,normalized.href),false,'regional ccTLD without the configured UI language is rejected: '+row.id);
  const partial=new URL(canonical);partial.searchParams.delete('gl');
  A.equal(allowed(row,partial.href),true,'canonical regional ccTLD may omit gl while retaining the configured hl: '+row.id);
  const wrongMarket=new URL(canonical);wrongMarket.searchParams.set('gl','US');
  A.equal(allowed(row,wrongMarket.href),false,'regional ccTLD rejects an explicit mismatched market: '+row.id);
  const alternateLanguage=new URL(canonical);
  alternateLanguage.searchParams.set('hl',expected[row.id][1]==='ja'?'fr':'ja');
  A.equal(allowed(row,alternateLanguage.href),false,'country-specific Google hosts retain their configured UI locale: '+row.id);
  const unsafeLanguage=new URL(canonical);unsafeLanguage.searchParams.set('hl','../evil');
  A.equal(allowed(row,unsafeLanguage.href),false,'Google UI language token remains bounded: '+row.id);
 }
 if(row.id==="google-lens"){
  A.equal(allowed(row,"https://www.google.com.hk/"),false,"default Google entry does not inherit .com.hk without explicit market");
 }else if(row.id!=="google-lens-hk"){
  const normalizedAlias=new URL("https://www.google.com.hk/");
  normalizedAlias.searchParams.set("hl","zh-HK");normalizedAlias.searchParams.set("gl",expected[row.id][2]);
  A.equal(allowed(row,normalizedAlias.href),true,"signed-in .com.hk host preserves the selected market: "+row.id);
  const initialAlias=new URL(normalizedAlias);initialAlias.searchParams.set("hl",expected[row.id][1]);
  A.equal(allowed(row,initialAlias.href),true,".com.hk alias accepts the configured locale with the selected market: "+row.id);
  const aliasWithoutMarket=new URL("https://www.google.com.hk/?hl=zh-HK");
  A.equal(allowed(row,aliasWithoutMarket.href),false,".com.hk alias without a matching gl market is rejected: "+row.id);
  const wrongAlias=new URL(normalizedAlias);wrongAlias.searchParams.set("gl","US");
  A.equal(allowed(row,wrongAlias.href),false,".com.hk alias cannot change selected market: "+row.id);
 }
}
A.equal(allowed(rows.find(x=>x.id==='google-lens-jp'),'https://www.google.com/?hl=ja&gl=JP'),true,'observed JP Google homepage accepted');
const jp=rows.find(x=>x.id==='google-lens-jp');
A.equal(allowed(jp,'https://www.google.com/?hl=fr&gl=JP'),false,'shared Google host must preserve the configured UI language');
A.equal(allowed(jp,'https://www.google.com/?hl=fr&gl=US'),false,'shared Google host still rejects a mismatched market');
for(const bad of [
 'https://www.google.com/?hl=../evil&gl=JP',
 'https://www.google.com/?hl=ja&gl=US',
 'https://www.google.com/?hl=ja&gl=JP&gl=JP',
 'https://www.google.com/?hl=ja&gl=JP&sourceid=chrome',
 'https://www.google.com/search?hl=ja&gl=JP',
 'https://www.google.com/?hl=ja&gl=JP#x',
 'https://google.com.evil.test/?hl=ja&gl=JP',
 'https://evilgoogle.com/?hl=ja&gl=JP',
 'https://lens.google.com/?hl=ja&gl=JP',
 'http://www.google.com/?hl=ja&gl=JP',
 'https://user@www.google.com/?hl=ja&gl=JP'
])A.equal(allowed(jp,bad),false,'unsafe or mismatched host/route/query rejected: '+bad);
A.equal(allowed(rows[0],'https://www.google.com/?hl=en&gl=US'),false,'default US route does not inherit a foreign market');
A.equal(allowed(jp,'https://www.google.com/'),false,'shared Google host without explicit region is rejected');
A.equal(allowed(jp,'https://www.google.com/?hl=ja'),false,'shared Google host missing gl is rejected');

const visualEntry=fs.readFileSync('adapters/visual-entry.js','utf8');
const uploadRuntime=fs.readFileSync('adapters/upload-runtime.js','utf8');
A.ok(visualEntry.includes("input[type='file'][jsname='pvR4Pb']"),'Google exact input census recognizes pvR4Pb');
A.ok(visualEntry.includes("input[type='file'][name='encoded_image']"),'Google probe recognizes the observed encoded_image file input');
A.ok(uploadRuntime.includes('input[type=file][name=encoded_image]'),'Google upload runtime accepts the observed encoded_image file input');
A.ok(visualEntry.includes('String(node?.getAttribute?.("jsname")||"")==="pvR4Pb"'),'Google exact identity verifies jsname');
A.ok(uploadRuntime.includes('input[type=file][jsname=pvR4Pb]'),'Google direct handoff accepts pvR4Pb');
const uploadStart=background.indexOf('async function uploadSearchImage(');
const uploadGateEnd=background.indexOf('const knownRedirect',uploadStart);
const uploadGate=background.slice(uploadStart,uploadGateEnd);
A.ok(uploadGate.includes('const googleRegional=engine.category==="reverse"'),'Google region upload gate is explicitly scoped to reverse-image engines');
A.ok(uploadGate.includes('googleRegional||')&&uploadGate.includes('allowedRegionalEntry(engine,current.href)'),'Google region policy is enforced before document binding, including fallback paths');
A.ok(background.includes('stage:"GOOGLE_UPLOAD_PIPELINE_FAILED"'),'Google pipeline failures receive a dedicated stage and classified error code');
A.ok(background.includes('stage:"COLLECTOR_PAGE_READY_TIMEOUT"'),'Google page-ready timeout is separately observable before document binding');
const directSelectorStart=background.indexOf('function directUploadSelector(engine,entryUrl){');
const directSelectorEnd=background.indexOf('\nasync function probeDirectUploadControl',directSelectorStart);
A.ok(directSelectorStart>=0&&directSelectorEnd>directSelectorStart,'Google direct upload selector resolver exists');
A.ok(background.slice(directSelectorStart,directSelectorEnd).includes('input[type=file][jsname=pvR4Pb]'),'background exact document probe uses pvR4Pb');
const gallery=fs.readFileSync('gallery.js','utf8');
const html=fs.readFileSync('gallery.html','utf8');
const galleryStart=gallery.indexOf('function asGalleryUploadEngine(engine, value) {');
const galleryEnd=gallery.indexOf('\nlet continuationPort',galleryStart);
A.ok(galleryStart>=0&&galleryEnd>galleryStart,'gallery upload-engine conversion exists');
A.ok(html.indexOf('adapters/google-region-policy.js')<html.indexOf('gallery.js'),'regional policy loads before gallery upload code');
const galleryContext={URL,JingSouGoogleRegionPolicy:policy};
vm.runInNewContext(gallery.slice(galleryStart,galleryEnd)+'\n;globalThis.__asGalleryUploadEngine=asGalleryUploadEngine;',galleryContext);
for(const row of rows){
 const local=galleryContext.__asGalleryUploadEngine(row,'data:image/png;base64,AA==');
 A.equal(local.mode,'assist','local upload uses provider homepage mode: '+row.id);
 A.equal(local.home,policy.home(row),'gallery must preserve the exact selected Google region: '+row.id);
 A.equal(local.id,row.id,'gallery must preserve selected engine identity: '+row.id);
}
const popup=fs.readFileSync('popup.js','utf8');
const popupHtml=fs.readFileSync('popup.html','utf8');
const popupStart=popup.indexOf('function localUploadEngine(engine) {');
let popupEnd=-1,depth=0;
for(let i=popup.indexOf('{',popupStart);i>=0&&i<popup.length;i++){
  if(popup[i]==='{')depth++;
  else if(popup[i]==='}'&&--depth===0){popupEnd=i+1;break;}
}
A.ok(popupStart>=0&&popupEnd>popupStart,'popup local-upload conversion exists');
A.ok(popupHtml.indexOf('adapters/google-region-policy.js')<popupHtml.indexOf('popup.js'),'popup loads regional policy before upload conversion');
const popupContext={URL,JingSouGoogleRegionPolicy:policy,state:{dataUrl:'data:image/png;base64,AA=='}};
vm.runInNewContext(popup.slice(popupStart,popupEnd)+';globalThis.__localUploadEngine=localUploadEngine;',popupContext);
for(const row of rows){
 const local=popupContext.__localUploadEngine(row);
 A.equal(local.mode,'assist','popup local upload uses provider homepage mode: '+row.id);
 A.equal(local.home,policy.home(row),'popup must preserve the exact selected Google region: '+row.id);
 A.equal(local.id,row.id,'popup must preserve selected engine identity: '+row.id);
}
console.log('PASS Google Lens regional upload-home routing: popup and gallery preserve all 8 region mappings; unknown IDs fail closed');
console.log('NOTE static URL routing only; no Google live upload/result verification implied');

const batch11GallerySource=fs.readFileSync('gallery.js','utf8');
const batch11GalleryStart=batch11GallerySource.indexOf('function galleryRegionIdentity(');
const batch11GalleryEnd=batch11GallerySource.indexOf('\n}',batch11GalleryStart)+2;
A.ok(batch11GalleryStart>=0&&batch11GalleryEnd>batch11GalleryStart,'gallery region identity source boundary');
const batch11RegionIdentity=new Function('URL',batch11GallerySource.slice(batch11GalleryStart,batch11GalleryEnd)+'\nreturn galleryRegionIdentity;')(URL);
const batch11LocalHosts={'google-lens':'www.google.com','google-lens-hk':'www.google.com.hk','google-lens-jp':'www.google.co.jp','google-lens-uk':'www.google.co.uk','google-lens-de':'www.google.de','google-lens-fr':'www.google.fr','google-lens-ca':'www.google.ca','google-lens-au':'www.google.com.au'};
for(const row of rows)A.equal(batch11RegionIdentity(row).localHost,batch11LocalHosts[row.id],'gallery local upload host identity: '+row.id);
