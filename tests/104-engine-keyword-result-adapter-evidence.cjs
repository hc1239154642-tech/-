'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const evidence=require('./fixtures/104-keyword-result-surface.json');
const source=fs.readFileSync('adapters/result-rules.js','utf8'),background=fs.readFileSync('background.js','utf8');
const context={globalThis:{},Object};vm.runInNewContext(source,context);
const rules=context.globalThis.JingSouResultRules;
A.equal(evidence.adapters.length,5);
A.equal(evidence.source.method,'public GET + read-only initial DOM inspection');
A.equal(evidence.source.artifactSha256,'7f228e7ef828c1c9ae567096ebe7c1ebbdc51e4c379d889975db90943b91ba1c');
for(const id of ['baidu-images','sogou-images','so-images']){
 const observed=evidence.adapters.find(x=>x.id===id),rule=rules[id];
 A.ok(observed&&rule,'missing observed candidate '+id);
 A.equal(observed.status,'RESULT_SURFACE_REACHED');
 A.equal(rule.parser,observed.parser);
 A.ok(rule.itemSelector.includes(observed.selector));
 A.ok(observed.images>0&&observed.links>0,'observed card candidates must contain image and link descendants');
}
A.equal(rules['baidu-images'].parser,'baidu');
A.equal(rules['sogou-images'].parser,'sogou-images');
A.equal(rules['so-images'].parser,'so-images');
A.equal(evidence.adapters.find(x=>x.id==='duckduckgo-images').selector,null);
A.equal(evidence.adapters.find(x=>x.id==='flickr').links,0);
A.equal(rules['duckduckgo-images'],undefined);
A.equal(rules.flickr,undefined);
A.equal(evidence.adapters.every(x=>x.pagination==='NOT_OBSERVED'),true);
A.equal(evidence.gate.liveVerified,false);A.equal(evidence.gate.siteAdapterAcceptance,false);
A.equal(evidence.gate.paginationEvidenceVerified,false);A.equal(evidence.gate.windowsChromeAcceptance,false);
for(const [id,host,path,parser] of [
 ['baidu-images','image.baidu.com','/search/index','baidu'],
 ['sogou-images','pic.sogou.com','/pics','sogou-images'],
 ['so-images','image.so.com','/i','so-images']
]){
 const at=background.indexOf('rule.parser === "'+parser+'"');
 A.ok(at>=0,'runtime parser branch missing '+id);
 const tail=background.slice(at,at+1500);
 A.ok(tail.includes('location.hostname === "'+host+'"'),'host fence missing '+id);
 const escapedPath=path.replaceAll('/','\\/');A.ok(tail.includes(escapedPath),'path fence missing '+id);
 A.ok(tail.includes('publisherPageUrl'),'source-page validation missing '+id);
 A.ok(tail.includes('if(!preview||!source)continue'),'incomplete cards must be rejected '+id);
}
A.match(background,/rule\.parser === "baidu" && location\.hostname === "image\.baidu\.com"/);
A.match(background,/rule\.parser === "sogou-images" && location\.hostname === "pic\.sogou\.com"/);
A.match(background,/rule\.parser === "so-images" && location\.hostname === "image\.so\.com"/);

const baiduKeywordParser=background.indexOf('if (engineId === "baidu-images" && rule.parser === "baidu"');
const baiduLegacyParser=background.indexOf('if (engineId === "baidu" && rule.parser === "baidu")');
A.ok(baiduKeywordParser>=0,'Baidu keyword parser must be scoped to baidu-images');
A.ok(baiduLegacyParser>baiduKeywordParser,'Baidu reverse-assist parser must be a separate later branch');
const baiduLegacyBlock=background.slice(baiduLegacyParser,baiduLegacyParser+1200);
A.match(baiduLegacyBlock,/const source=publisherPageUrl\(link\?\.href\|\|""\)/,'legacy Baidu results must validate publisher page URLs');
A.match(baiduLegacyBlock,/if\(!preview\|\|!source\)return;/,'legacy Baidu results must reject incomplete cards');
A.doesNotMatch(baiduLegacyBlock,/add\(preview\|\|original,original,item\.closest/,'legacy Baidu parser must not emit unvalidated source links');

console.log('PASS 3 evidence-backed + isolated Baidu reverse/keyword keyword parser registrations; DuckDuckGo/Flickr stay blocked; no pagination or host acceptance promotion');
