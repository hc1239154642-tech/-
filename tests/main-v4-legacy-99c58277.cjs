const {test}=require('node:test');const assert=require('node:assert/strict');const A=require('../gallery-cross-engine.js');
const full='https://img.test/full.jpg',thumb='https://img.test/thumb.jpg';
const base={resultId:'a',engineId:'bing',url:thumb,originalCandidateUrl:full,originalVerified:true,verifiedOriginalUrl:full,originalByteEvidence:{byteLength:12345,mimeType:"image/jpeg",method:"fetched-bytes-sha256-v1",sha256:"a".repeat(64),finalUrl:full},originalWidth:4000,originalHeight:3000,width:300,height:200};
test('strict measured original proof is independent of grouping normalization',()=>{
 assert.equal(A.verified(base),true);
 for(const url of [full+'?utm_source=other',full+'#other',full+'?crop=other',thumb])assert.equal(A.verified({...base,verifiedOriginalUrl:url}),false);
 for(const width of [0,-1,NaN,Infinity,1.5,Number.MAX_SAFE_INTEGER,'4000',true])assert.equal(A.verified({...base,originalWidth:width}),false);
 assert.equal(A.verified({...base,originalCandidateUrl:thumb,verifiedOriginalUrl:thumb}),false);
 for(const url of ['http://img.test/full.jpg','https://localhost/full.jpg','https://192.168.1.1/full.jpg'])assert.equal(A.verified({...base,originalCandidateUrl:url,verifiedOriginalUrl:url}),false);
});
test('unknown or mixed query bytes are preserved; only tracking-only queries collapse',()=>{
 for(const suffix of ['?q=a%20b&s=one','?q=a+b&s=one','?width=800&utm_source=bing','?token=abc&utm_source=bing','?width=800&crop=left','?x=%7E&x=%20','?x=1&x=2'])assert.equal(A.safeUrl(full+suffix),full+suffix);
 assert.equal(A.safeUrl(full+'?utm_source=bing&utm_medium=web#preview'),full);
 assert.notEqual(A.safeUrl(full+'?q=a%20b'),A.safeUrl(full+'?q=a+b'));
});
test('invalid distinct original candidates never collapse on shared thumbnail',()=>{
 for(const bad of ['data:image/png;base64,AA','javascript:alert(1)','https://name:pass@site.test/x.jpg','invalid://image']){
 const x={...base,originalCandidateUrl:bad,originalVerified:false};assert.equal(A.group([x,{...x,resultId:'b'}]).unique,2);
 }
 assert.equal(A.group([base,{...base,resultId:'b',engineId:'yandex'}]).unique,1);
});
test('valid source cards and selected IDs remain independent; invalid size cannot win',()=>{
 const records=[{...base,originalVerified:false,width:800,height:600},{...base,resultId:'b',engineId:'yandex',originalVerified:false,width:Infinity,height:1000},{...base,resultId:'c',engineId:'google',originalWidth:Infinity}];
 const copy=JSON.stringify(records);const view=A.view(records);assert.equal(view.unique,1);assert.equal(view.images[0].resultId,'a');assert.deepEqual(view.images[0]._sameSourceResultIds,['a','b','c']);assert.equal(JSON.stringify(records),copy);
 const selected=new Set(['b']);assert.ok(selected.has('b'));assert.ok(!selected.has(view.images[0].resultId));
});
test('large non-destructive group view keeps every source member',()=>{
 for(const n of [0,1,10,100,1000])for(const unique of [1,5,41]){
 const records=Array.from({length:n},(_,i)=>({resultId:'r'+i,engineId:'e'+(i%3),url:'https://images.test/'+(i%unique)+'.jpg',width:300,height:200}));
 const view=A.view(records);assert.equal(view.raw,n);assert.equal(view.unique,Math.min(n,unique));assert.equal(view.groups.flatMap(g=>g.items).length,n);assert.equal(new Set(view.images.flatMap(x=>x._sameSourceResultIds)).size,n);
 }
});

test('M05 metadata-only duplicates reach progressive consumer and do not increment new-image count',async()=>{
 const C=require('../search-continuation.js'),events=[];
 const original='https://img.test/full.jpg';
 const first={url:'https://img.test/a.jpg',originalUrl:original,sourcePage:'https://publisher.test/a'};
 const second={url:'https://img.test/b.jpg',originalUrl:original,sourcePage:'https://publisher.test/b'};
 const third={url:'https://img.test/c.jpg',originalUrl:original,sourcePage:'https://publisher.test/c'};
 const result=await C.collect(1,{id:'bing'},{
  currentUrl:async()=> 'https://engine.test/images',
  collect:async(_t,_e,{onIntermediate})=>{await onIntermediate([first]);await onIntermediate([second]);await onIntermediate([second]);return [first,second,third];},
  pagination:async()=>[]
 },{maxPages:1,onPage:async info=>events.push(info)});
 assert.equal(events.length,3);assert.deepEqual(events.map(e=>e.added),[1,0,0]);
 assert.deepEqual(events.map(e=>e.updatedImages.length),[0,1,1]);
 assert.equal(result.images.length,1);assert.deepEqual(result.images[0].sourcePages,[first.sourcePage,second.sourcePage,third.sourcePage]);
});
test('M05 actual background merges only same-engine provenance without replacing ID or audit',()=>{
 const C=require('../search-continuation.js'),bg=require('node:fs').readFileSync('background.js','utf8');
 const a=bg.indexOf('function applyContinuationProvenance('),z=bg.indexOf('// Persistent, privacy-minimized download state.',a);
 assert.ok(a>=0&&z>a);
 const apply=new Function('JingSouSearchContinuation','imageSourcePages',bg.slice(a,z)+';return applyContinuationProvenance;')(C,x=>[...new Set([x.sourcePage,...(x.sourcePages||[])].filter(Boolean))]);
 const original='https://img.test/full.jpg',first={resultId:'bing:0',engineId:'bing',url:'https://img.test/a.jpg',originalUrl:original,sourcePage:'https://publisher.test/a',originalVerified:true,verifiedOriginalUrl:original,originalWidth:4000,originalHeight:3000};
 const other={...first,resultId:'yandex:0',engineId:'yandex'};
 const map=new Map([[first.resultId,first],[other.resultId,other]]);
 const second={url:'https://img.test/b.jpg',originalUrl:original,sourcePage:'https://publisher.test/b'};
 assert.equal(apply(map,[second],'bing'),1);
 assert.equal(map.size,2);assert.equal(map.get(other.resultId),other);
 const merged=map.get(first.resultId);
 assert.equal(merged.resultId,first.resultId);assert.equal(merged.originalVerified,true);assert.equal(merged.originalWidth,4000);
 assert.deepEqual(merged.sourcePages,[first.sourcePage,second.sourcePage]);
 assert.equal(apply(map,[second],'bing'),0);
 assert.equal(apply(map,[{...second,originalUrl:'https://img.test/other.jpg'}],'bing'),0);
 assert.equal((bg.match(/applyContinuationProvenance\(/g)||[]).length,6);
});

test('M05 selected underlying cards remain independent when representative changes',()=>{
 const visible=[{resultId:'new',_sameSourceResultIds:['old','new','third']},{resultId:'other'}];
 const selected=new Set(['old','other','outside']);
 const info=A.selectionSummary(visible,selected);
 assert.deepEqual(info,{total:3,visible:1,folded:1,otherHidden:1});
 assert.deepEqual([...selected],['old','other','outside']);
 const restored=A.selectionSummary([{resultId:'old'},{resultId:'new'},{resultId:'other'}],selected);
 assert.deepEqual(restored,{total:3,visible:2,folded:0,otherHidden:1});
 const bg=require('node:fs').readFileSync('gallery.js','utf8');
 const a=bg.indexOf('function updateSelectionBar()'),z=bg.indexOf('function resolutionLevel',a);
 const elements={};
 const update=new Function('state','$','JingSouCrossEngine',bg.slice(a,z)+';return updateSelectionBar;')({visible,selected},key=>elements[key]??(elements[key]={setAttribute(){}}),A);
 update();assert.match(elements['#selectedCount'].textContent,/隐藏 2/);assert.match(elements['#selectionHint'].textContent,/归并隐藏已选 1 张/);
});

test('selection masks conserve visible, folded and externally hidden selected IDs',()=>{
 const ids=['a','b','c','d','e','f'];
 const views=[[{resultId:'b',_sameSourceResultIds:['a','b','c']},{resultId:'d'}],[{resultId:'a',_sameSourceResultIds:['a','b','c']},{resultId:'d',_sameSourceResultIds:['d','e']}],ids.map(resultId=>({resultId}))];
 for(const view of views)for(let mask=0;mask<64;mask++){
 const selected=new Set(ids.filter((_,i)=>mask&(1<<i))),before=[...selected];const info=A.selectionSummary(view,selected);
 const visible=new Set(view.map(x=>x.resultId)),members=new Set(view.flatMap(x=>x._sameSourceResultIds||[]));
 assert.equal(info.total,before.length);assert.equal(info.visible,before.filter(x=>visible.has(x)).length);assert.equal(info.folded,before.filter(x=>!visible.has(x)&&members.has(x)).length);assert.equal(info.visible+info.folded+info.otherHidden,info.total);assert.deepEqual([...selected],before);
 }
});
