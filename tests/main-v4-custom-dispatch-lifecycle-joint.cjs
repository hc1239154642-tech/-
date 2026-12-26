'use strict';
const fs=require('node:fs'),path=require('node:path');
async function exercise(src){
 const rows=[],test=async(name,fn)=>{try{await fn();rows.push({name,pass:true})}catch(e){rows.push({name,pass:false,error:String(e.message||e)})}},ok=(x,m)=>{if(!x)throw Error(m||"assertion")},eq=(a,b)=>ok(JSON.stringify(a)===JSON.stringify(b),JSON.stringify([a,b]));
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);ok(i>=0&&j>i);return s.slice(i,j)};
 const chunk=cut(src,"async function openCustomReverseSearches(","// Legacy custom upload");
 for(const mode of ["normal","cancel-before","cancel-permission","cancel-ready","cancel-upload","group-replaced","group-missing","rule-drift","gallery-group"])await test("custom lifecycle "+mode,async()=>{
  const engine={id:"custom-test",mode:"assist",name:"test",home:"https://example.com/search",uploadSelector:"#file"};let alive=mode!=="cancel-before",group={taskId:"T",createdAt:1},reads=0,opens=0,writes=0,callbacks=0,saves=0,tabCallbacks=0,createdGroupKey="",ruleCurrent=true;const groupKey=["group-replaced","group-missing","gallery-group"].includes(mode)?"T":"";
  const env={galleryTabs:new Map(),globalSearchManager:require('../adaptive-search-scheduler').createGlobalManager({maxConcurrency:4,kindMaxConcurrency:{keyword:3,upload:1}}),globalManagerSettingsReady:Promise.resolve(),requireFeature:async()=>{},assertDispatchSnapshot:async()=>{if(!ruleCurrent)throw Error("RULE_CHANGED")},customReverseDefinition:()=>({mode:"assist",home:engine.home}),buildEngineUrl:()=>engine.home,URL:class{constructor(s){this.origin="https://example.com";this.href=s}},chrome:{permissions:{contains:async()=>{if(mode==="cancel-permission")alive=false;if(mode==="rule-drift")ruleCurrent=false;return true}},tabs:{create:async()=>{opens++;return {id:7}},get:async()=>({id:7,url:engine.home,status:"complete"})},storage:{local:{set:async()=>{saves++}}}},readGalleryTask:async()=>{reads++;return mode==="group-missing"?null:group},createCollectorTab:async(_url,key)=>{opens++;createdGroupKey=key||"";return {tab:{id:7,groupId:2,windowId:1}}},traceCollectorTab:async()=>true,waitForTabReady:async()=>{if(mode==="cancel-ready")alive=false;if(mode==="group-replaced")group={taskId:"T",createdAt:2}},runGuardedUpload:async(_id,_e,u,action,current)=>{if(!await current())throw Error("TASK_CHANGED");return action(u)},bindSearchPage:async(_tab,url,expected)=>expected||"fixture-document",fillCustomReverseUpload:async()=>{writes++;if(mode==="cancel-upload")alive=false;return {status:"input-dispatched"}},collectLearnedUploadCards:async()=>[]};
  const run=new Function(...Object.keys(env),chunk+"\nreturn openCustomReverseSearches;")(...Object.values(env));
  const out=await run([],"data:image/png;base64,AA==",groupKey,"test","",{snapshot:[engine],isCurrent:async()=>alive,onResult:async()=>{callbacks++;},onTabCreated:async()=>{tabCallbacks++;},gallerySenderTabId:mode==="gallery-group"?42:undefined});
  eq(opens,["cancel-before","cancel-permission","group-missing","rule-drift"].includes(mode)?0:1);
  eq(writes,["normal","cancel-upload","gallery-group"].includes(mode)?1:0);
  eq(callbacks,["normal","rule-drift","gallery-group"].includes(mode)?1:0);
  eq(saves,["normal","gallery-group"].includes(mode)?1:0);
  if(mode==="normal")eq(out.results[0].status,"input-set");
  if(mode==="gallery-group"){eq(createdGroupKey,"T");eq(tabCallbacks,1);}
 });
 await test("gallery custom task-aware group dispatch",async()=>{
  const handler=cut(src,'if (message.type === "openCustomReverseSearches") {','if (message.type === "openSearches" || message.type === "sequentialCollectSearches")');
  ok(handler.includes('message.taskId')&&handler.includes('message.createdAt')&&handler.includes('gallerySender'),'sender is bound to exact gallery task generation');
  ok(handler.includes('resolveRetryGalleryWindow')&&handler.includes('recoverCollectorGroup'),'custom page uses verified task window and group');
  ok(handler.includes('onTabCreated')&&handler.includes('engineTabs')&&handler.includes('gallerySenderTabId'),'custom tab persistence is scoped to a verified gallery sender');
 });
 await test("Sogou explicit rejection before readiness acceptance",async()=>{
  let now=0,reads=0;const url="https://pic.sogou.com/ris?query=1",tab={id:1,url,status:"complete"},session={current:async()=>url,capture:async()=>({url,documentId:"d"}),accept:async x=>x,assertPublish:async()=>{}};
  const helper=cut(src,"async function readBoundReadinessImages(","async function waitForVisualSearchResults("),visual=cut(src,"async function waitForVisualSearchResults(","\nasync function ");
  const env={Date:{now:()=>now},setTimeout:f=>{now+=1200;f()},requireCollectorTab:async()=>tab,JingSouResultReadiness:{resultRoute:()=>true},executePageScript:async()=>[{result:{sogouSiteError:true}}],collectImagesFromTab:async()=>{reads++;return [{url:"https://example.com/image.jpg"}]},JingSouResultConfirmation:{validImage:()=>true,check:()=>({confirmed:true,count:1})},inspectVisualSearchResults:()=>{}};
  const run=new Function(...Object.keys(env),helper+visual+"\nreturn waitForVisualSearchResults;")(...Object.values(env));let err;try{await run(1,{id:"sogou-visual",name:"Sogou"},2400,"https://pic.sogou.com/",session)}catch(e){err=e}ok(/SOGOU_SITE_REJECTED_UPLOAD/.test(String(err)));eq(reads,0);
 });
 return rows;
}
exercise(fs.readFileSync(path.join(__dirname,'..','background.js'),'utf8')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');if(rows.some(r=>!r.pass))process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1});
