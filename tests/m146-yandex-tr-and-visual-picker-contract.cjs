'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const engines=fs.readFileSync('engines.js','utf8');
const upload=fs.readFileSync('adapters/upload-rules.js','utf8');
const results=fs.readFileSync('adapters/result-rules.js','utf8');
const background=fs.readFileSync('background.js','utf8');
const collector=fs.readFileSync('resource/collector.js','utf8');
A.ok(engines.includes('https://yandex.com.tr/gorsel/search?rpt=imageview&img_url={imageUrl}'),'Yandex TR URL template retained');
A.ok(engines.includes('id: "yandex-tr"'),'Yandex TR engine identity retained');
A.ok(upload.includes('"yandex-tr": { selectors: ["input.CbirCore-FileInput[type=file]", "input[type=file]#image-search.image-search__picker"], timeoutMs: 30000 }'),'Yandex TR recognizes both exact provider-owned input identities');
const visual=fs.readFileSync("adapters/visual-entry.js","utf8");
A.ok(visual.includes('id==="image-search"&&cls(n,"image-search__picker")'),"Yandex TR legacy image-search input is recognized");
A.ok(visual.includes("isNativeFilePickerLabel"),"native file-picker labels are excluded from automatic entry clicks");
A.ok(background.includes('return "input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker"'),"Yandex TR/KZ direct selector uses exact identity union");
A.ok(results.includes('"yandex-tr": { parser: "yandex", itemSelector: ".serp-item,[data-bem]" }'),'Yandex TR result parser retained');
for(const marker of ['inspectYandexTrLanding','readinessWithYandexTrRetry','YANDEX_TR_REUPLOAD_STARTED','YANDEX_TR_REUPLOAD_SUCCESS','YANDEX_TR_LATE_RESULT_RESUMED','lateRoute'])A.ok(background.includes(marker),'missing Yandex TR recovery evidence '+marker);
A.ok(background.includes('https://www.yandex.com.tr/gorsel/search?rpt=imageview'),'Yandex TR upload landing route retained on the canonical regional host');
const i=collector.indexOf('function markPageFeature('),j=collector.indexOf('// Serialized read-only preflight',i);
A.ok(i>=0&&j>i,'visual picker implementation exists');
const picker=collector.slice(i,j);
for(const marker of ['label[for],button,[role=button],a[role=button]','uploadTriggerFor','uploadTargetFor','triggerSelector','validMarkedElement','triggerElement'])A.ok(picker.includes(marker),'missing visual upload mapping '+marker);
A.ok(picker.includes('files.length!==1'),'ambiguous multi-file scope fails closed');
A.ok(picker.includes('input[type=text][name]')&&picker.includes('[role=searchbox]'),'common text search fields can be visually marked');
A.ok(picker.includes('uploadTriggerFor(r.element)===r.triggerElement'),'verification binds to the exact selected trigger node');
console.log('PASS M146 Yandex TR historical route, selector, result parser and guarded retry/late-result recovery');
console.log('PASS M146 visual picker maps visible upload trigger to unique hidden file input and revalidates trigger identity');


// Historical R3.8 region identity and upload-home contract, revalidated against current policy.
const gallerySource=fs.readFileSync(path.join(__dirname,'..','gallery.js'),'utf8');
const regionStart=gallerySource.indexOf('function galleryRegionIdentity(');
const regionEnd=gallerySource.indexOf('\nlet sourceConsoleEpoch',regionStart);
A.ok(regionStart>=0&&regionEnd>regionStart,'galleryRegionIdentity current production helper');
const galleryRegionIdentity=new Function('URL',gallerySource.slice(regionStart,regionEnd)+'\nreturn galleryRegionIdentity;')(URL);
const regionCases=[
 ['google-lens-hk','HK'],['google-lens-uk','GB'],['google-lens-jp','JP'],['google-lens','INT'],
 ['bing-visual','INT'],['bing-visual-uk','GB'],['yandex-kz','KZ'],['yandex-tr','TR'],
 ['pinterest-lens','IN'],['pinterest-lens-uk','UK'],['pinterest-lens-jp','JP'],
 ['yandex-kz-images','KZ'],['google-hk-images','HK'],['custom','']
];
for(const [id,expected] of regionCases)A.equal(galleryRegionIdentity({id,home:'https://example.test/'}).region,expected,'gallery region identity '+id);
const backgroundSource=fs.readFileSync(path.join(__dirname,'..','background.js'),'utf8');
const homeStart=backgroundSource.indexOf('function uploadHome(');
const homeEnd=backgroundSource.indexOf('\nfunction asLocalUploadEngine(',homeStart);
A.ok(homeStart>=0&&homeEnd>homeStart,'current uploadHome helper');
const GoogleRegionPolicy=require('../adapters/google-region-policy.js');
const uploadHome=new Function('JingSouGoogleRegionPolicy','URL',backgroundSource.slice(homeStart,homeEnd)+'\nreturn uploadHome;')(GoogleRegionPolicy,URL);
const homeCases=[
 [{id:'google-lens-hk',template:'https://lens.google.com/uploadbyurl?hl=zh-CN&gl=HK'},'https://www.google.com.hk/'],
 [{id:'google-lens-uk',template:'https://lens.google.com/uploadbyurl?hl=en-GB&gl=GB'},'https://www.google.co.uk/'],
 [{id:'google-lens-jp',template:'https://lens.google.com/uploadbyurl?hl=ja&gl=JP'},'https://www.google.co.jp/'],
 [{id:'google-lens',template:'https://lens.google.com/uploadbyurl'},'https://www.google.com/'],
 [{id:'yandex-kz',template:'https://yandex.kz/images/search',home:'https://yandex.kz/images/'},'https://yandex.kz/images/'],
 [{id:'yandex-tr',template:'https://yandex.com.tr/images/search'},'https://www.yandex.com.tr/gorsel/search?rpt=imageview']
];
for(const [engine,expected] of homeCases)A.ok(uploadHome(engine).startsWith(expected),'upload home policy '+engine.id);
console.log('PASS historical R3.8 region identity and upload-home contract: 14 engine regions plus 6 current regional routes; Google UK/JP use explicit locale hosts');
