const {test}=require('node:test');const assert=require('node:assert/strict');const A=require('../gallery-cross-engine.js');
const full='https://img.test/full.jpg',thumb='https://img.test/thumb.jpg';
const base={resultId:'a',engineId:'bing',url:thumb,originalCandidateUrl:full,originalVerified:true,verifiedOriginalUrl:full,originalWidth:4000,originalHeight:3000,width:300,height:200};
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
