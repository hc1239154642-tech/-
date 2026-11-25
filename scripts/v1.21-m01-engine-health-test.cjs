const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const H=require("../engine-health.js");
const now=1700000000000;
const entry=(status,count=0,diagnosis="",extra={})=>({status,count,diagnosis,durationMs:300,...extra});
const row=(id,engineId,e,createdAt=now)=>({id,engineId,createdAt,healthObservation:H.observation(e)});
test("success requires actual new images; empty/partial never count as full hit",()=>{
 for(const [s,n,code,expected] of [["success",3,"OK","success"],["success",0,"OK","empty"],["partial",2,"PAGE_COLLECTION_FAILED","partial"],["partial",0,"PAGE_COLLECTION_FAILED","failed"],["no-results",0,"DEDUP_ALL","empty"],["failed",20,"RETRY_FAILED","failed"]])
 assert.equal(H.observation(entry(s,n,code)).outcome,expected);
 assert.equal(H.observation(entry("failed",20)).count,0);
 assert.equal(H.observation(entry("searching")),null);
});
test("failure phases preserve actionable provider-specific codes",()=>{
 for(const [code,group] of [["PINTEREST_NAVIGATION_TIMEOUT","navigation"],["PINTEREST_LENS_RESULT_TIMEOUT","result"],["YANDEX_TR_VISUAL_ENTRY_NOT_READY","upload"],["PRE_HANDOFF_CONTROL_NOT_FOUND","upload"],["RESULT_ROUTE_UNCONFIRMED","result"],["RESULT_PARSE_EMPTY","collection"],["SEARCH_TASK_CHANGED","cancelled"],["SITE_REQUIRES_VERIFICATION","blocked"]]){
 const actual=H.observation(entry("failed",0,"UPLOAD_FAILED",{error:code+": details"}));
 assert.equal(actual.code,code);assert.equal(actual.failure,group);
 }
});
test("explicit cancellation, verification and unreachable statuses preserve classification",()=>{
 assert.equal(H.observation(entry("cancelled")).failure,"cancelled");
 assert.equal(H.observation(entry("verification-required")).failure,"blocked");
 assert.equal(H.observation(entry("site-unreachable")).failure,"navigation");
 assert.equal(H.observation(entry("failed",0,"",{error:"请先登录"})).outcome,"blocked");
});
test("no user text, URLs, tokens or arbitrary error codes in new observations",()=>{
 const e=H.observation(entry("failed",1,"",{error:"https://example.test/LOGIN_REQUIRED?secret=abcd private query"}));
 assert.equal(e.code,"UNKNOWN");assert.ok(!JSON.stringify(e).includes("private"));
 assert.equal(H.failureCode({error:"data:image/png;base64,UPLOAD_FAILED"}),"UNKNOWN");
});
test("first result timing needs positive first batch and actual hits",()=>{
 for(const status of ["failed","success","partial","no-results"]){
  const a=H.observation(entry(status,3,"",{metrics:{firstResultMs:25,firstBatchAdded:2}}));
  assert.equal(a.firstResultMs,["success","partial"].includes(status)?25:0);
 }
 assert.equal(H.observation(entry("success",3,"",{metrics:{firstResultMs:25}})).firstResultMs,0);
 assert.equal(H.observation(entry("success",3,"",{durationMs:Infinity})).durationMs,0);
});
test("14 day window, future and legacy exclusion, duplicate IDs, bounded sample counts",()=>{
 const rows=Array.from({length:30},(_,i)=>row("a"+i,"google-lens",entry("success",1),now-i));
 rows.push(row("a0","google-lens",entry("failed",0),now-100));
 rows.push(row("old","other",entry("success",1),now-H.WINDOW_MS-1),row("future","other",entry("success",1),now+1),{id:"legacy",engineId:"other",createdAt:now,status:"success",count:100});
 const r=H.summarize(rows,{now});
 assert.equal(r.length,1);assert.equal(r[0].attempts,20);assert.equal(r[0].counts.success,20);
 assert.equal(r[0].state,"healthy-observed");
 assert.equal(H.summarize([row("same","b",entry("success",1)),row("same","b",entry("failed"))],{now})[0].attempts,1);
});
test("all six outcomes stay in denominator; no fabricated sample or first latency",()=>{
 const list=[entry("success",1),entry("partial",1,"PAGE_COLLECTION_FAILED"),entry("no-results"),entry("failed"),entry("failed",0,"LOGIN_REQUIRED"),entry("cancelled")];
 const r=H.summarize(list.map((e,i)=>row("n"+i,"bing-visual",e)),{now})[0];
 assert.equal(r.attempts,6);assert.deepEqual(Object.values(r.counts),[1,1,1,1,1,1]);
 assert.equal(r.fullHitRate,1/6);assert.equal(r.avgFirstResultMs,null);assert.equal(r.state,"mixed-observed");
 assert.equal(H.summarize([row("x","a",entry("success",1))],{now})[0].state,"insufficient");
});
test("bounded classifications across status/count/code combinations",()=>{
 for(const status of ["success","partial","no-results","failed","cancelled","verification-required","site-unreachable"])
 for(const count of [0,1,5])
 for(const code of ["","OK","UPLOAD_FAILED","TASK_CHANGED","LOGIN_REQUIRED","PAGE_COLLECTION_FAILED"]){
  const o=H.observation(entry(status,count,code));assert.ok(o);
  if(o.outcome==="success")assert.ok(count>0&&status==="success");
  if(!["success","partial"].includes(o.outcome))assert.equal(o.count,0);
 }
});
test("source integration preserves old counters, attaches evidence, and loads both UI and worker module",()=>{
 const bg=fs.readFileSync("background.js","utf8"),html=fs.readFileSync("diagnostics.html","utf8"),ui=fs.readFileSync("diagnostics.js","utf8");
 assert.ok(bg.includes('"engine-health.js"'));
 assert.ok(bg.includes("safe.healthObservation=JingSouEngineHealth.observation"));
 assert.ok(bg.includes('old.hitPolicyVersion="actual-added-v1"'));
 assert.ok(bg.includes("healthDiagnosis:statuses[engine.id].status"));
 assert.ok(bg.includes("healthDiagnosis:outcome.stoppedReason"));
 assert.ok(html.indexOf('src="engine-health.js"')<html.indexOf('src="diagnostics.js"'));
 assert.ok(html.includes('id="recentHealthGrid"')&&html.includes('id="healthGrid"'));
 assert.ok(ui.includes("renderHealth();renderRecentHealth();renderPerformance();"));
 assert.ok(ui.includes("recentHealth:JingSouEngineHealth.summarize(logs)"));
});
test("actual diagnostic renderer creates cards from new data and empty state",()=>{
 const ui=fs.readFileSync("diagnostics.js","utf8"),a=ui.indexOf("function renderRecentHealth()"),b=ui.indexOf("function renderPerformance()",a);
 const make=()=>({children:[],textContent:"",append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x}});
 const host=make(),document={createElement:make},empty=t=>({textContent:t});
 const render=new Function("$","document","JingSouEngineHealth","logs","health","empty",ui.slice(a,b)+"\nreturn renderRecentHealth;")(()=>host,document,{summarize:logs=>H.summarize(logs,{now})},[row("x","bing-visual",entry("success",2))],{},empty);
 render();assert.equal(host.children.length,1);assert.ok(host.children[0].children[1].textContent.includes("样本不足"));
 const noData=new Function("$","document","JingSouEngineHealth","logs","health","empty",ui.slice(a,b)+"\nreturn renderRecentHealth;")(()=>host,document,H,[],{},empty);
 noData();assert.ok(host.children[0].textContent.includes("暂无新口径"));
});

test("latest valid observations survive unordered, expired, legacy and duplicate prefixes",()=>{
 const recent=row("recent","bing-visual",entry("success",1));
 const expired=Array.from({length:500},(_,i)=>row("old"+i,"old",entry("success",1),now-H.WINDOW_MS-1));
 const legacy=Array.from({length:500},(_,i)=>({id:"legacy"+i,engineId:"old",createdAt:now}));
 const duplicates=Array.from({length:501},()=>row("dup","other",entry("success",1),now-1));
 for(const prefix of [expired,legacy,duplicates]){
  const rows=[...prefix,recent], snapshot=JSON.stringify(rows);
  assert.ok(H.summarize(rows,{now}).some(x=>x.engineId==="bing-visual"));
  assert.equal(JSON.stringify(rows),snapshot);
 }
});
test("global cap counts unique valid observations in descending time order",()=>{
 const rows=Array.from({length:501},(_,i)=>row("id"+i,"engine"+i,entry("success",1),now-500+i));
 const result=H.summarize(rows,{now});
 assert.equal(result.length,500);
 assert.ok(result.some(x=>x.engineId==="engine500"));
 assert.ok(!result.some(x=>x.engineId==="engine0"));
});

test("recovery terminal codes retain partial images but never become full hits",()=>{
 for(const [code,group,zeroOutcome] of [["AUTO_RECOVERY_EMPTY","result","failed"],["ACCESS_BLOCKED","blocked","blocked"],["USER_STOPPED","cancelled","cancelled"]]){
  const partial=H.observation(entry("partial",3,code,{metrics:{firstBatchAdded:3,firstResultMs:20}}));
  assert.equal(partial.outcome,"partial");assert.equal(partial.count,3);assert.equal(partial.failure,group);assert.equal(partial.code,code);assert.equal(partial.firstResultMs,20);
  const zero=H.observation(entry("failed",0,code));assert.equal(zero.outcome,zeroOutcome);assert.equal(zero.failure,group);assert.equal(zero.count,0);
  const summary=H.summarize([row("partial","bing-visual",entry("partial",3,code)),row("zero","bing-visual",entry("failed",0,code))],{now})[0];
  assert.equal(summary.fullHitRate,0);assert.equal(summary.failures[group],2);
 }
});
