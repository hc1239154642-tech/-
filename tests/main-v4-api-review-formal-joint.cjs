'use strict';
const fs=require('node:fs'),path=require('node:path');
async function exercise(src,ui,formal){
 const results=[],test=async(name,fn)=>{try{await fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:String(e.message||e)})}},ok=x=>{if(!x)throw Error("assertion failed")},eq=(a,b)=>ok(a===b),clone=x=>JSON.parse(JSON.stringify(x)),reject=async fn=>{let fail=false;try{await fn()}catch{fail=true}ok(fail)};
 let i=0;const crypto={randomUUID:()=>`00000000-0000-4000-8000-${String(++i).padStart(12,"0")}`},module={exports:{}};
 new Function("module","crypto",src)(module,crypto);const R=module.exports,locks={request:async(_key,fn)=>fn()};
 const disk=(key,seed=[],transform=x=>x)=>{let rows=clone(seed),writes=0;return {get:async()=>({[key]:clone(rows)}),set:async x=>{writes++;rows=transform(clone(x[key]))},get writes(){return writes}}};
 const event=(sequence=1,taskId=crypto.randomUUID())=>({eventId:crypto.randomUUID(),taskId,provider:R.providers.vision.id,at:100,sequence,stage:"REQUEST_STARTED",method:"POST",origin:R.providers.vision.origin,path:"/v1/images:annotate",httpStatus:null,contentType:"",responseBytes:null,resultCount:null,errorCode:null,admission:"none"});
 await test("review revision append",async()=>{const d=disk(R.REVIEW_KEY);await R.saveReview(d,locks,R.emptyReview("vision"),10);const x=await R.saveReview(d,locks,R.emptyReview("vision"),20);eq(x.revision,2);eq((await R.listReviews(d)).length,2)});
 await test("audit ordinary append",async()=>{const x=event(),d=disk(R.AUDIT_KEY,[x]);await R.appendAudit(d,locks,event(2,x.taskId));eq((await R.listAudit(d)).length,2)});
 for(const kind of ["review","audit"])for(const mode of ["content","older-content","older-loss","reorder","duplicate-id","duplicate-order","keys-only"])await test(kind+" "+mode,async()=>{
  const rev=kind==="review",key=rev?R.REVIEW_KEY:R.AUDIT_KEY,idKey=rev?"reviewId":"eventId",orderKey=rev?"revision":"sequence",field=rev?"notes":"at",old=rev?R.emptyReview("vision",1):event(),next=rev?R.emptyReview("vision"):event(2,old.taskId);
  const d=disk(key,[old],rows=>{if(mode==="content")rows[1][field]=rev?"damaged":101;if(mode==="older-content")rows[0][field]=rev?"damaged":101;if(mode==="older-loss")rows.shift();if(mode==="reorder")rows.reverse();if(mode==="duplicate-id")rows[0][idKey]=rows[1][idKey];if(mode==="duplicate-order")rows[0][orderKey]=rows[1][orderKey];if(mode==="keys-only")return rows.map(x=>Object.fromEntries(Object.entries(x).reverse()));return rows;});
  const call=()=>rev?R.saveReview(d,locks,next,10):R.appendAudit(d,locks,next);if(mode==="keys-only")await call();else await reject(call);
 });
 for(const kind of ["review","audit"])await test(kind+" corrupt store rejected before write",async()=>{const rev=kind==="review",key=rev?R.REVIEW_KEY:R.AUDIT_KEY,old=rev?R.emptyReview("vision",1):event(),d=disk(key,[old,old]);await reject(()=>rev?R.saveReview(d,locks,R.emptyReview("vision"),10):R.appendAudit(d,locks,event()));eq(d.writes,0)});
 for(const mode of ["id","sequence"])await test("audit duplicate "+mode+" rejected before write",async()=>{const x=event(),d=disk(R.AUDIT_KEY,[x]),y=mode==="id"?{...event(2,x.taskId),eventId:x.eventId}:event(1,x.taskId);await reject(()=>R.appendAudit(d,locks,y));eq(d.writes,0)});
 await test("audit same sequence different task accepted",async()=>{const d=disk(R.AUDIT_KEY,[event()]);await R.appendAudit(d,locks,event());eq((await R.listAudit(d)).length,2)});
 const cut=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x+1);ok(x>=0&&y>x);return s.slice(x,y)};
 for(const mode of ["old-success","old-failure"])await test("provider refresh "+mode,async()=>{
  const nodes={},node=()=>({value:"",childElementCount:0,append(){this.childElementCount++},replaceChildren(){this.childElementCount=0}}),$=k=>nodes[k]??(nodes[k]=node()),pending=[],forms=[],status=[];
  const review={...R,listReviews:()=>new Promise((resolve,reject)=>pending.push({resolve,reject}))};const env={$,review,chrome:{storage:{local:{}}},document:{createElement:node},renderDocs:()=>{},controls:()=>{},reviewSay:s=>status.push(s),setReviewForm:r=>forms.push(r.provider),refreshAudit:async()=>{}};
  const run=new Function(...Object.keys(env),"let reviewEpoch=0,reviewReady=false,reviewRevision=null;\n"+cut(ui,"async function refreshReview(){","$('reviewProvider').onchange=")+"\nreturn refreshReview;")(...Object.values(env));
  $("reviewProvider").value="adobe";const a=run();$("reviewProvider").value="vision";const b=run();pending[1].resolve([]);await b;mode==="old-success"?pending[0].resolve([]):pending[0].reject(Error("stale"));await a;eq(forms.join(","),"vision");ok(!status.some(x=>x.includes("stale")));
 });
 await test("audit newer read wins",async()=>{const nodes={},node=()=>({value:"",textContent:"",append(){},replaceChildren(){}}),$=k=>nodes[k]??(nodes[k]=node()),pending=[],review={...R,listAudit:()=>new Promise(resolve=>pending.push(resolve))},env={$,review,chrome:{storage:{local:{}}},document:{createElement:node}};const run=new Function(...Object.keys(env),"let auditEpoch=0;\n"+cut(ui,"async function refreshAudit(){","$('reviewProvider').value=$('kind').value;")+"\nreturn refreshAudit;")(...Object.values(env));const a=run(),b=run();pending[1]([event(),event()]);await b;pending[0]([]);await a;ok($("apiAuditStatus").textContent.includes("2 条"))});
 for(const reply of [{ok:true},{ok:true,opened:true,taskId:"T"},{ok:true,opened:true,taskId:"",galleryTabId:1},{ok:true,opened:true,taskId:"T",galleryTabId:-1},{ok:true,opened:true,taskId:"T",galleryTabId:1}])await test("formal receipt "+JSON.stringify(reply),async()=>{const run={disabled:false},engine={id:"x"},select={},value={value:"garden"},file={files:[]},consent={checked:true},status={},env={run,select,value,file,consent,status,engine,JingSouLabBridge:{kind:()=>"keyword",request:()=>{}},confirm:()=>true,update:()=>{},chrome:{runtime:{sendMessage:async()=>reply}}};const fn=new Function(...Object.keys(env),"let busy=false;\n"+cut(formal,"run.onclick=async()=>","void init();")+"\nreturn run.onclick;")(...Object.values(env));await fn();eq(status.textContent.startsWith("正式图库已打开"),reply.taskId==="T"&&reply.galleryTabId===1);eq(consent.checked,false)});

 await test("legacy API governance evidence remains review-only and read-only",async()=>{
  const row={schema:1,engineId:R.providers.vision.id,officialUrl:"https://example.org/product",docsUrl:"https://example.org/docs",termsUrl:"https://example.org/terms",authType:"api-key",capability:"reverse-image",originalPermission:"yes",downloadPermission:"limited",commercialPermission:"no",quota:"old quota",rateLimit:"old limit",dataRetention:"old retention",evidenceDate:10,reviewer:"old reviewer",reviewNotes:"old evidence",status:"verified",updatedAt:20,liveVerified:false,adapterVerified:false,executable:false};
  const raw={schema:1,records:[row]},before=JSON.stringify(raw),storage={get:async key=>({[key]:raw}),set:async()=>{throw Error("unexpected write")}};
  const draft=await R.readLegacyDraft(storage,"vision");eq(draft.decision,"pending");eq(draft.reviewer,"");ok(Object.values(draft.checks).every(x=>x===false));eq(draft.privacyUrl,"");eq(draft.termsUrl,row.termsUrl);eq(draft.evidenceUrls.length,3);ok(draft.notes.includes("old evidence")&&draft.notes.includes("verified")&&draft.notes.includes("old reviewer"));eq(draft.retention,"old retention");eq(draft.pricingQuota,"old quota");eq(draft.rateLimit,"old limit");ok(draft.licenseDownload.includes("limited"));eq(JSON.stringify(raw),before);eq(R.legacyDraft(raw,"adobe"),null);eq(R.legacyDraft(undefined,"vision"),null);
  for(const change of [{engineId:"unknown"},{executable:true},{quota:"api_key=secretvalue"},{officialUrl:"https://example.org/docs?token=secret"},{reviewNotes:"x".repeat(4000)},{dataRetention:"x".repeat(2001)},{authType:"invalid"},{schema:2},{evidenceDate:-1},{extra:"unknown"}])await reject(()=>Promise.resolve(R.legacyDraft({schema:1,records:[{...row,...change}]},"vision")));
  await reject(()=>Promise.resolve(R.legacyDraft({schema:1,records:[row,row]},"vision")));
 });
 await test("stale displayed review cannot append under another review revision",async()=>{
  const d=disk(R.REVIEW_KEY);const first=await R.saveReview(d,locks,R.emptyReview("vision"),10,null);await R.saveReview(d,locks,R.emptyReview("vision"),20,first.reviewId);await reject(()=>R.saveReview(d,locks,R.emptyReview("vision"),30,first.reviewId));await reject(()=>R.saveReview(d,locks,R.emptyReview("vision"),30,null));eq(d.writes,2);eq((await R.listReviews(d)).length,2);
  await R.saveReview(d,locks,R.emptyReview("adobe"),30,null);eq(d.writes,3);
 });
 for(const mode of ["ok","empty","changed","cancel","invalid"])await test("legacy UI draft "+mode,async()=>{
  const nodes={reviewProvider:{value:"vision"},reviewLegacyLoad:{}},$=k=>nodes[k],messages=[],forms=[];let calls=0;
  const review={readLegacyDraft:async()=>{calls++;if(mode==="changed")nodes.reviewProvider.value="adobe";if(mode==="invalid")throw Error("secret");return mode==="empty"?null:{provider:"vision",decision:"pending"}}};
  const env={$,review,chrome:{storage:{local:{}}},confirm:()=>mode!=="cancel",controls:()=>{},setReviewForm:r=>forms.push(r),reviewSay:s=>messages.push(s)};
  const run=new Function(...Object.keys(env),"let reviewSaving=false,reviewReady=true,reviewEpoch=0;\n"+cut(ui,"$('reviewLegacyLoad').onclick=async()=>","$('reviewExport').onclick=async()=>")+"\nreturn $('reviewLegacyLoad').onclick;")(...Object.values(env));
  await run();eq(calls,mode==="cancel"?0:1);eq(forms.length,mode==="ok"?1:0);ok(!messages.some(s=>s.includes("secret")));
 });
 return results;
}
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
exercise(read('visual-v4/api-review.js'),read('visual-v4/live-ui.js'),read('visual-v4/formal-ui.js')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');if(rows.some(r=>!r.pass))process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1});
