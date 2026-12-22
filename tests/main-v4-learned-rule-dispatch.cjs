'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
async function exercise(bg,eng,URL,A){
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<=i)throw Error('missing source anchor '+a);return s.slice(i,j)};
 const definitions=cut(eng,'function jingsouNormalizeUploadFlow(raw)','// Shared registry mutation').replace('globalThis.jingsouNormalizeUploadFlow=jingsouNormalizeUploadFlow;','')+'\n'+cut(eng,'const LEARNED_UPLOAD_RULE_SCHEMA=','async function jingsouBuildLearnedUploadRule');
 const source=cut(bg,'async function openCustomReverseSearches(','async function openSearches(');
 const uploadHelpers=cut(bg,'async function readCurrentLearnedUploadRule(','\n\nasync function openSearches(');
 const home='https://example.test/search',site='https://example.test',selector='#file',trigger='#upload',relation='visible-trigger-to-file-input-v1';
 const rule={schemaVersion:1,ruleId:'upload-rule-11111111-1111-4111-8111-111111111111',revision:2,site,triggerSelector:trigger,inputSelector:selector,relation,samples:[1,2].map(n=>({sampleId:'sample-'+String(n).repeat(8)+'-1111-4111-8111-111111111111',documentHash:String(n).repeat(64),added:2,association:{relation,method:'label-for',triggerSelector:trigger,inputSelector:selector,triggerStructureHash:'c'.repeat(64),inputStructureHash:'d'.repeat(64)}})),negativeEvidence:{suite:'upload-input-negative-v1',cases:['ambiguous-inputs','avatar-profile','already-populated','capture-input','disabled-input','replaced-trigger','cross-document']},createdAt:100,sha256:'a'.repeat(64)};
 const receipt={ruleId:rule.ruleId,revision:2,sha256:rule.sha256,acceptedAt:1000};
 const engine={id:'custom-11111111-1111-4111-8111-111111111111',category:'reverse',mode:'assist',name:'learned',home,uploadSelector:selector,uploadRule:rule,uploadRuleStatus:'active',activeUploadRuleRevision:2,uploadRuleReceipt:receipt,uploadRuleHistory:[rule]};
 const flow={version:1,steps:[],submitSelector:'#submit',resultRule:{card:'.card',title:'h2',link:'a',cover:'img'}};
 const cases=[
 ['active learned rule reaches actual bound upload',{},{},'input-set',1],
 ['active learned rule with complex flow reaches result handoff',{uploadFlow:flow},{},'new-results-observed',1],
 ['revoked stored rule blocks upload',{},{uploadRuleStatus:'revoked'},'manual',0,'REVOKED'],
 ['stale stored revision blocks upload',{},{activeUploadRuleRevision:3},'manual',0,'RECEIPT_MISMATCH'],
 ['stale menu receipt blocks upload',{uploadRuleReceipt:{...receipt,revision:1}},{uploadRuleReceipt:receipt},'manual',0,'STALE_SNAPSHOT'],
 ['missing receipt blocks upload',{},{uploadRuleReceipt:undefined},'manual',0,'REVOKED_OR_MISSING'],
 ['hash rejection blocks upload',{},{},'manual',0,'HASH_MISMATCH',true],
 ['legacy upload without learned rule',{uploadRule:undefined},{},'input-set',1],
 ['legacy complex flow without learned rule',{uploadRule:undefined,uploadFlow:flow},{},'new-results-observed',1],
 ['permission denial blocks upload',{},{},'failed',0,undefined,false,false]
 ];
 const results=[];
 for(const [name,patch,storedPatch,want,count,code,badHash,permission=true] of cases){
  const selected={...engine,...patch},stored={...selected,...storedPatch};
  let writes=0,verified=0,report;
  const verify=async r=>{verified++;if(badHash)throw Error('HASH_MISMATCH');return {...r}};
  const upload=async(_chrome,_tab,_url,_selector,_data,options)=>{
   writes++;if(selected.uploadRule){A.equal(options.uploadRule.ruleId,rule.ruleId);A.equal(options.uploadRuleReceipt.sha256,receipt.sha256);A.equal(options.uploadRuleReceipt.revision,2)}
   return {status:'input-dispatched',documentId:'doc'};
  };
  const deps={URL,globalSearchManager:require('../adaptive-search-scheduler').createGlobalManager({maxConcurrency:4,kindMaxConcurrency:{keyword:3,upload:1}}),globalManagerSettingsReady:Promise.resolve(),requireFeature:async()=>{},assertDispatchSnapshot:async()=>{},buildEngineUrl:e=>e.home,chrome:{permissions:{contains:async()=>permission},tabs:{create:async()=>({id:7}),get:async()=>({id:7,url:home,status:'complete'})},storage:{local:{get:async()=>({customEngines:[stored]}),set:async()=>{}}}},waitForTabReady:async()=>{},bindSearchPage:async(_tab,url,expected)=>expected||'doc',runGuardedUpload:async(t,e,url,action)=>action(url),jingsouVerifyLearnedUploadRule:verify,navigator:{locks:{}},ResourceCollector:{executeUploadBound:upload,withLearnerUploadIntent:async(_s,_l,_o,fn)=>fn(),executeUploadFlow:async(c,t,u,s,d,f,o)=>{await upload(c,t,u,s,d,o);return {status:'new-results-observed',documentId:'doc'}}},collectLearnedUploadCards:async()=>[{url:'https://example.test/image.jpg'}]};
  try{
   const run=new Function(...Object.keys(deps),definitions+'\n'+uploadHelpers+'\n'+source+'\nreturn openCustomReverseSearches;')(...Object.values(deps));
   const out=await run([], 'data:image/png;base64,AA==','','test','',{snapshot:[selected],onResult:async(_e,_t,r)=>{report=r}});
   A.equal(out.results[0].status,want);A.equal(writes,count);if(code)A.ok(out.results[0].error.includes(code),out.results[0].error);
   if(want==='new-results-observed')A.equal(report.cards.length,1);
   if(want==='input-set'&&selected.uploadRule)A.equal(verified,1);
   results.push({name,pass:true});
  }catch(error){results.push({name,pass:false,error:String(error.message||error)});}
 }
 return results;
}
exercise(fs.readFileSync(process.env.BACKGROUND_SOURCE||'background.js','utf8'),fs.readFileSync('engines.js','utf8'),URL,A).then(rows=>{for(const row of rows)console.log(row.pass?'PASS':'FAIL',row.name,row.error||'');console.log('TOTAL',rows.filter(x=>x.pass).length+'/'+rows.length,'PASS');if(rows.some(x=>!x.pass))process.exitCode=1;},error=>{console.error(error);process.exitCode=1;});


async function exerciseRuleFreshness(source,URL){
 const a=source.indexOf('async function readCurrentLearnedUploadRule('),b=source.indexOf('\n\nasync function openSearches(',a);
 if(a<0||b<a)throw Error('production learned-rule functions missing');
 const entry='https://example.test/search',id='custom-11111111-1111-4111-8111-111111111111',rule={ruleId:'rule-1',revision:2,sha256:'a'.repeat(64)},receipt={...rule,acceptedAt:100};
 const engine={id,category:'reverse',home:entry,uploadSelector:'#file',uploadRule:rule,uploadRuleStatus:'active',activeUploadRuleRevision:2,uploadRuleReceipt:receipt,uploadRuleHistory:[rule]};
 const results=[];
 for(const mode of ['stable','duplicate-before','revoked-during-hash','duplicate-during-hash','changed-during-hash','removed-in-upload-queue','revoked-in-upload-queue','duplicate-in-upload-queue','unrelated-row-change']){
  let rows=JSON.parse(JSON.stringify([engine])),writes=0;
  const change=()=>{if(mode.includes('duplicate'))rows.push(JSON.parse(JSON.stringify(rows[0])));else if(mode.includes('revoked'))rows[0].uploadRuleStatus='revoked';else if(mode==='changed-during-hash')rows[0].uploadSelector='#other';else if(mode==='removed-in-upload-queue')rows=[];else if(mode==='unrelated-row-change')rows.push({id:'other'});};
  if(mode==='duplicate-before')change();
  const deps={URL,chrome:{storage:{local:{get:async()=>({customEngines:JSON.parse(JSON.stringify(rows))})}},tabs:{get:async()=>({url:entry})}},waitForTabReady:async()=>{},jingsouVerifyLearnedUploadRule:async()=>{if(mode.includes('during-hash')||mode==='unrelated-row-change')change();return rule;},ResourceCollector:{executeUploadBound:async(_c,_t,_e,_s,_d,o)=>{if(mode.includes('in-upload-queue'))change();if(!await (o.isCurrent||(()=>true))())throw Error('TASK_CHANGED');writes++;return {status:'input-dispatched'}}}};
  const f=new Function(...Object.keys(deps),source.slice(a,b)+';return fillCustomReverseUpload')(...Object.values(deps));
  let succeeded=false;try{await f(7,engine,'data:image/png;base64,AA==',entry,{isCurrent:()=>true});succeeded=true}catch{}
  const want=['stable','unrelated-row-change'].includes(mode);results.push({mode,pass:succeeded===want&&writes===(want?1:0)});
 }
 return results;
}
exerciseRuleFreshness(fs.readFileSync(process.env.BACKGROUND_SOURCE||'background.js','utf8'),URL).then(rows=>{for(const row of rows)console.log(row.pass?'PASS':'FAIL',row.mode);if(rows.some(row=>!row.pass))process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1});
