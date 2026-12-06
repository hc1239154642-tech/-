'use strict';
const fs=require('node:fs'),path=require('node:path');
async function exercise(source,URLImpl){
 const results=[],test=async(name,fn)=>{try{await fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:String(e.message||e)})}},ok=(x,m)=>{if(!x)throw Error(m||"assertion")},eq=(a,b)=>ok(JSON.stringify(a)===JSON.stringify(b),JSON.stringify([a,b]));
 let now=1000000,seq=0;const module={exports:{}},clock={now:()=>now},crypto={randomUUID:()=>`00000000-0000-4000-8000-${String(++seq).padStart(12,"0")}`};new Function("module","globalThis","URL","Date","crypto",source)(module,{},URLImpl,clock,crypto);const H=module.exports;
 const clone=x=>JSON.parse(JSON.stringify(x));
 const mem=()=>{const data={};return {data,locks:{request:async(_n,fn)=>fn()},storage:{get:async k=>({[k]:data[k]===undefined?undefined:clone(data[k])}),set:async obj=>{Object.assign(data,clone(obj))}}}};
 const row=H.gallerySelection("T",1,{engineId:"E",resultId:"R",url:"https://cdn.example/a.jpg",sourcePage:"https://example.com/detail",width:100,height:100});
 const reject=async fn=>{let e;try{await fn()}catch(err){e=err}ok(e,"expected rejection")};
 for(const mode of ["normal","async-stale-before","async-stale-after","changed-same-token","lost-older","duplicate-token","full","expired-reclaimed"])await test("gallery receipt "+mode,async()=>{
  const m=mem();let current=true,n=0;const put=(r=row)=>H.storeGallerySelection(m.storage,m.locks,r,async()=>current);
  const old=await put();const key=Object.keys(m.data)[0],oldEntry=clone(m.data[key][0]);const baseSet=m.storage.set;
  if(mode==="full"||mode==="expired-reclaimed"){for(let i=0;i<7;i++)await put({...row,resultId:"R"+i,imageId:"R"+i});if(mode==="expired-reclaimed"){now+=H.TTL+1;await put();eq(m.data[key].length,1);return}await reject(()=>put());eq(m.data[key].length,8);return}
  if(mode==="duplicate-token"){m.data[key].push(clone(oldEntry));await reject(()=>H.readGallerySelection(m.storage,old));return}
  if(mode==="async-stale-before"){current=false;await reject(()=>put());eq(m.data[key].length,1);return}
  m.storage.set=async obj=>{await baseSet(obj);if(++n!==1)return;if(mode==="async-stale-after")current=false;if(mode==="changed-same-token")m.data[key].at(-1).row.width=101;if(mode==="lost-older")m.data[key].shift()};
  if(mode==="normal"){const token=await put();eq(await H.readGallerySelection(m.storage,token),row);eq(m.data[key].length,2)}
  else{await reject(()=>put());if(mode==="async-stale-after")eq(m.data[key],[oldEntry])}
 });
 const candidate=()=>H.make({sourceTabId:1,sourceDocumentId:"D",sourcePage:"https://example.com/detail",imageUrl:"https://cdn.example/a.jpg",width:100,height:100});
 await test("pending expiry while waiting for session lock",async()=>{const m=mem(),x=candidate();await reject(()=>H.put(m.storage,{request:async(_n,fn)=>{now+=H.TTL+1;return fn()}},x));ok(!m.data[H.SESSION_KEY]?.length)});
 await test("pending expiry during archive read",async()=>{const m=mem(),l=mem(),x=candidate();await H.put(m.storage,m.locks,x);const get=l.storage.get;l.storage.get=async k=>{now+=H.TTL+1;return get(k)};await reject(()=>H.accept(m.storage,l.storage,m.locks,x.token));ok(!l.data[H.STORE_KEY]?.length);eq(m.data[H.SESSION_KEY].length,1)});

 // A delayed storage lock/read cannot substitute the selection or nested
 // candidate evidence after the caller has initiated the operation.
 for(const boundary of ["lock","read"])for(const kind of ["gallery","candidate"])await test(kind+" snapshot during "+boundary,async()=>{
  const m=mem();let release,entered,first=true;
  const wait=new Promise(r=>release=r),reached=new Promise(r=>entered=r);
  if(boundary==="lock")m.locks.request=async(_n,fn)=>{entered();await wait;return fn()};
  else {const get=m.storage.get;m.storage.get=async k=>{if(first){first=false;entered();await wait}return get(k)}}
  const original=clone(row),x=kind==="gallery"?clone(row):H.make({sourceTabId:1,sourceDocumentId:"D",sourcePage:row.sourceUrl,imageUrl:row.imageUrl,width:100,height:100,provenance:original,cardStructure:{schema:"jingsou-image-card-structure-1",candidates:[{selector:"div.card",tag:"div",classes:["card"],matchCount:2,childCount:2,imageCount:1,linkCount:1}]}});
  const expected=clone(x);
  const pending=kind==="gallery"?H.storeGallerySelection(m.storage,m.locks,x,async()=>true):H.put(m.storage,m.locks,x);
  await reached;
  x.width=200;
  if(kind==="gallery"){x.resultId="other";x.imageId="other";}
  else{x.provenance.resultId="other";x.provenance.imageId="other";x.cardStructure.candidates[0].childCount=3;}
  release();
  const token=await pending;
  eq(kind==="gallery"?await H.readGallerySelection(m.storage,token):await H.receive(m.storage,token),expected);
 });
 await test("candidate creation copies gallery provenance",async()=>{
  const p=clone(row),expected=clone(p),x=H.make({sourceTabId:1,sourceDocumentId:"D",sourcePage:p.sourceUrl,imageUrl:p.imageUrl,width:100,height:100,provenance:p});
  p.resultId="different";p.imageId="different";eq(x.provenance,expected);
 });
 return results;
}
exercise(fs.readFileSync(path.join(__dirname,'..','visual-v4/image-candidate-handoff.js'),'utf8'),URL).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');if(rows.some(r=>!r.pass))process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1});
