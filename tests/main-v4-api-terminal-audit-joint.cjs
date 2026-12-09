'use strict';
const fs=require('node:fs'),path=require('node:path');
async function exercise(reviewSource,liveSource,uiSource){
 const results=[],test=async(name,fn)=>{try{await fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:String(e.message||e)})}},ok=(x,msg)=>{if(!x)throw Error(msg||"assertion failed")},eq=(a,b)=>ok(a===b,JSON.stringify([a,b])),cut=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x+1);ok(x>=0&&y>x,"source anchor missing "+a);return s.slice(x,y)};
 let i=0;const crypto={randomUUID:()=>`00000000-0000-4000-8000-${String(++i).padStart(12,"0")}`},module={exports:{}};new Function("module","crypto",reviewSource)(module,crypto);const R=module.exports;
 function harness(signal={aborted:false}){
  const events=[],p=R.providers.vision,u={href:p.origin+"/v1/images:annotate",origin:p.origin,pathname:"/v1/images:annotate"},taskId=crypto.randomUUID(),env={get:()=>p,request:()=>({method:"POST",url:u.href}),assertRequestRoute:()=>u,readResponse:async r=>{if(!r.ok)throw Error("供应商 HTTP "+r.status);return {}},MAX_RESPONSE_BYTES:2097152,E:{parseVision:()=>[]},C:{}};
  const run=new Function(...Object.keys(env),cut(liveSource,"async function run(","const api={providers,get,request,")+"\nreturn run;")(...Object.values(env));let calls=0;
  return {events,get calls(){return calls},run:async status=>{try{await run({kind:"vision",signal,onAudit:async x=>{const event={eventId:crypto.randomUUID(),taskId,at:10,sequence:events.length+1,admission:"none",resultCount:null,method:null,origin:null,path:null,httpStatus:null,contentType:"",responseBytes:null,errorCode:null,...x};R.auditEvent(event);events.push(event)}},async()=>{calls++;return {ok:false,status,headers:{get:()=>null}}})}catch(e){return e}throw Error("unexpected success")}};
 }
 for(const status of [301,304,400,401,402,403,404,405,408,409,413,415,418,422,429,451,500,503,599])await test("HTTP audit "+status,async()=>{const h=harness(),e=await h.run(status);eq(e.message,"供应商 HTTP "+status);eq(h.calls,1);eq(h.events.map(x=>x.stage).join(","),"REQUEST_STARTED,RESPONSE_RECEIVED,REQUEST_FAILED");const last=h.events[2];eq(last.httpStatus,status);eq(last.errorCode,[400,401,403,404,413,429].includes(status)?"HTTP_"+status:status>=500?"HTTP_5XX":status>=400?"HTTP_4XX":"HTTP_OTHER")});
 await test("pre-cancel logs one terminal event and never sends",async()=>{const h=harness({aborted:true});await h.run(400);eq(h.calls,0);eq(h.events.map(x=>x.stage).join(","),"CANCELLED")});
 for(const mode of ["denied","denied-audit-failure","cancelled"])await test("UI terminal audit "+mode,async()=>{
  const events=[],messages=[],nodes={},node=()=>({value:"",checked:false,files:[]}),$=k=>nodes[k]??(nodes[k]=node());$("kind").value="vision";$("file").files=[{type:"image/png",size:24,arrayBuffer:async()=>new ArrayBuffer(24)}];$("credential").value="testtoken123";$("consent").checked=true;
  const env={$,api:{get:()=>R.providers.vision,run:async opts=>{await opts.onAudit({stage:"CANCELLED",errorCode:"ABORTED"});throw Error("已取消")}},V4ContractsN:{MAX:1000},confirm:()=>true,crypto,fetch:()=>{throw Error("unexpected network")},AbortController:class{signal={aborted:false};abort(){this.signal.aborted=true}},setTimeout:()=>1,clearTimeout:()=>{},chrome:{permissions:{request:async()=>mode==="cancelled"},storage:{local:{}}},navigator:{locks:{}},JingSouNetworkAdmission:{run:async(_s,_l,_k,fn)=>fn()},recordAudit:async(_k,_t,_s,stage,fields={})=>{events.push({stage,...fields});if(mode==="denied-audit-failure"&&stage==="REQUEST_FAILED")throw Error("write failed")},say:s=>messages.push(s),controls:()=>{},render:()=>{},refreshAudit:async()=>{}};
  const run=new Function(...Object.keys(env),"let active=null,saving=false,epoch=0,rows=[];function invalidate(){epoch++;rows=[];}\n"+cut(uiSource,"$('send').onclick=async()=>","$('cancel').onclick=")+"\nreturn $('send').onclick;")(...Object.values(env));
  await run();const terminal=events.filter(x=>["REQUEST_FAILED","CANCELLED"].includes(x.stage));eq(terminal.length,1);eq(terminal[0].stage,mode==="cancelled"?"CANCELLED":"REQUEST_FAILED");if(mode==="denied-audit-failure")ok(messages.some(x=>x.includes("审计写入失败")));
 });
 for(const [search,expected] of [["?embed=api&kind=cloudinary","cloudinary"],["?kind=vision","vision"],["?kind=shutterstock","shutterstock"],["?kind=adobe","adobe"],["?kind=unknown","adobe"],["?kind=constructor","adobe"],["?kind=vision&kind=cloudinary","adobe"],["","adobe"]])await test("initial review deep link "+search,async()=>{
  const select=new Function("review",cut(uiSource,"function initialReviewProvider(","$('reviewProvider').value=$('kind').value;")+"\nreturn initialReviewProvider;")(R);
  eq(select(search,"adobe"),expected);
 });
 await test("review link changes only review provider",async()=>{
  const nodes={kind:{value:"adobe"},reviewProvider:{value:""}},$=key=>nodes[key];
  const boot=uiSource.slice(uiSource.lastIndexOf("$('reviewProvider').value=$('kind').value;"),uiSource.lastIndexOf("controls();refresh();void refreshReview();"));
  new Function("$","location","initialReviewProvider",boot)($,{search:"?kind=cloudinary"},(search,fallback)=>"cloudinary");
  eq(nodes.kind.value,"adobe");eq(nodes.reviewProvider.value,"cloudinary");
 });
 return results;
}
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
exercise(read('visual-v4/api-review.js'),read('visual-v4/live-api.js'),read('visual-v4/live-ui.js')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');if(rows.some(r=>!r.pass))process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1});
