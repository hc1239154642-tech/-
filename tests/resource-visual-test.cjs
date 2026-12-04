const a=require('node:assert/strict'),v=require('../resource/visual');
(async()=>{let n=0;const t=async fn=>{await fn();n++};const item=(key,cover,url='https://a.test/item')=>({key,cover,sources:[{url}]});
await t(()=>a.equal(v.candidates([item('a','https://a.test/cover'),item('b','https://b.test/cover'),item('c','http://a.test/cover'),item('d','javascript:alert(1)')]).length,1));
await t(()=>a.equal(v.candidates(Array.from({length:31},(_,i)=>item(i,'https://a.test/cover'))).length,30));
await t(()=>a.deepEqual(v.rank([{key:'a'},{key:'b'},{key:'c'},{key:'d'}],new Map([['c',90],['b',0]])).map(x=>x.key),['c','b','a','d']));
await t(async()=>{let options;const blob=await v.fetchCover('https://a.test/cover',async(url,o)=>{options=o;return new Response(new Uint8Array([1,2]),{headers:{'content-type':'image/png'}})});a.equal(blob.size,2);a.equal(options.credentials,'omit');a.equal(options.redirect,'error');a.equal(options.referrerPolicy,'no-referrer');});
for(const [url,type,size] of [['http://a.test/cover','image/png',1],['https://a.test/cover','text/html',1],['https://a.test/cover','image/png',6*1024*1024]])await t(()=>a.rejects(v.fetchCover(url,async()=>new Response(new Uint8Array(size),{headers:{'content-type':type}}))));
await t(()=>a.rejects(v.features(new Blob(['x'],{type:'image/svg+xml'}))));console.log(n+' visual checks PASS');})().catch(e=>{console.error(e);process.exitCode=1});
