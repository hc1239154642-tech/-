'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.env.REVIEW_SOURCE||path.join(__dirname,'..'),bg=fs.readFileSync(path.join(root,'background.js'),'utf8'),R=require(path.join(root,'search-result-readiness.js'));
const P=require('../adapters/google-region-policy.js');
const start=bg.indexOf('function allowedRegionalEntry('),end=bg.indexOf('async function probeDirectUploadControl(',start);A.ok(start>=0&&end>start);
const g={id:'google-lens',category:'reverse',template:'https://lens.google.com/uploadbyurl?url={imageUrl}'},uk={...g,id:'google-lens-uk',template:'https://lens.google.com/uploadbyurl?hl=en-GB&gl=GB&url={imageUrl}'},b={id:'bing-visual',category:'reverse'},bus={...b,id:'bing-visual-us',home:'https://www.bing.com/images?mkt=en-US&setlang=en'};
let tab,current=true,assertions=0,fail=[];
const ctx=vm.createContext({URL,JingSouGoogleRegionPolicy:P,chrome:{tabs:{async get(id){return tab&&tab.id===id?tab:null;}}},uploadHome:e=>e.id.startsWith('google-lens')?P.home(e):e.home||'https://www.bing.com/images',isYandexSearchHost:()=>false,requireCollectorTab:async()=>tab,setTimeout:f=>{f();return 1;}});
vm.runInContext(bg.slice(start,end),ctx);
const rulesCtx=vm.createContext({URL});vm.runInContext(fs.readFileSync(path.join(root,'adapters/upload-rules.js'),'utf8'),rulesCtx);const rules=rulesCtx.JingSouUploadRules;
const visualSource=fs.readFileSync(path.join(root,'adapters/visual-entry.js'),'utf8');
async function check(name,fn){try{await fn();console.log('PASS',name)}catch(e){fail.push(name);console.log('FAIL',name,e.message)}}
(async()=>{
 for(const [e,original,next] of [[b,'https://www.bing.com/images','https://bing.com/images'],[bus,bus.home,'https://bing.com/images/?setlang=en&mkt=en-US'],[g,'https://www.google.com/','https://google.com/'],[uk,P.home(uk),'https://google.co.uk/?gl=GB&hl=en-GB']])await check('legitimate alias '+e.id,async()=>{tab={id:7,url:next,status:'complete'};A.equal(await ctx.resolveQueuedEntry(7,e,original,()=>current),next)});
 await check('legitimate shared Google regional home google-lens-uk',async()=>{tab={id:7,url:'https://google.com/?hl=en-GB&gl=GB',status:'complete'};A.equal(await ctx.resolveQueuedEntry(7,uk,P.home(uk),()=>current),tab.url)});
 for(const [e,url] of [[b,'https://bing.com.evil.test/images'],[b,'https://bing.com/images/search?q=x'],[b,'https://bing.com/images?imgurl=x'],[b,'https://bing.com/images#x'],[b,'https://bing.com:8443/images'],[b,'https://user@bing.com/images'],[b,'http://bing.com/images'],[bus,'https://bing.com/images?mkt=en-US&mkt=en-US&setlang=en'],[bus,'https://bing.com/images?mkt=en-GB&setlang=en'],[g,'https://google.com/search?q=x'],[g,'https://accounts.google.com/'],[uk,'https://google.co.uk/?hl=en-GB&gl=US']])await check('reject '+url,async()=>{tab={id:7,url,status:'complete'};await A.rejects(()=>ctx.resolveQueuedEntry(7,e,ctx.uploadHome(e),()=>current))});
 await check('same-url wrong provider entry rejected',async()=>{tab={id:7,url:'https://bing.com/images/search?q=x',status:'complete'};await A.rejects(()=>ctx.resolveQueuedEntry(7,b,tab.url,()=>current))});
 await check('pending navigation rejected',async()=>{tab={id:7,url:'https://bing.com/images',pendingUrl:'https://bing.com/search?q=x',status:'loading'};await A.rejects(()=>ctx.resolveQueuedEntry(7,b,ctx.uploadHome(b),()=>current))});
 await check('cancelled task rejected',async()=>{current=false;tab={id:7,url:'https://bing.com/images',status:'complete'};await A.rejects(()=>ctx.resolveQueuedEntry(7,b,ctx.uploadHome(b),()=>current));current=true});
 for(const id of ['bing-visual','bing-visual-us','bing-visual-uk','bing-visual-de','bing-visual-fr','bing-visual-jp','bing-visual-ca','bing-visual-au','bing-visual-hk'])await check('result route both aliases '+id,()=>{for(const host of ['bing.com','www.bing.com']){A.equal(R.resultRoute(id,`https://${host}/images/searchbyimage?cbir=sbi`),true);A.equal(R.resultRoute(id,`https://${host}/search?bcid=abcd1234&FORM=SBIIRP`),true);A.equal(R.resultRoute(id,`https://${host}/images/search?q=tree`),false);A.equal(R.resultRoute(id,`https://${host}/images/search?cbir=sbi&cbir=sbi`),false)}A.equal(R.resultRoute(id,'https://evil.bing.com/images/searchbyimage?cbir=sbi'),false)});
 await check('Pinterest regional host map and Japanese camera labels',()=>{A.equal(rules.hosts['jp.pinterest.com'],'pinterest-lens-jp');A.equal(rules.hosts['uk.pinterest.com'],'pinterest-lens-uk');A.equal(rules.canonicalEngineId('pinterest-lens-jp'),'pinterest-lens');A.equal(rules.canonicalEngineId('pinterest-lens-uk'),'pinterest-lens');A.equal(rules.canonicalEngineId('bing-visual-uk'),'bing-visual');A.equal(rules.canonicalEngineId('bing-visual-au'),'bing-visual');A.ok(visualSource.includes('画像で検索')&&visualSource.includes('画像から検索'));});
 const regionSpecs=[
  {id:'pinterest-lens-jp',home:'https://jp.pinterest.com/lens-search/',selector:"#lens-file-upload[data-test-id='lens-file-upload'][type='file']"},
  {id:'pinterest-lens-uk',home:'https://uk.pinterest.com/lens-search/',selector:"#lens-file-upload[data-test-id='lens-file-upload'][type='file']"},
  {id:'bing-visual-uk',home:'https://www.bing.com/images?mkt=en-GB&setlang=en-gb',selector:'#sb_fileinput[type=file],#sbi_file[type=file]'},
  {id:'bing-visual-au',home:'https://www.bing.com/images?mkt=en-AU&setlang=en',selector:'#sb_fileinput[type=file],#sbi_file[type=file]'}
 ];
 for(const spec of regionSpecs)await check('exact regional upload route '+spec.id,async()=>{const engine={id:spec.id,category:'reverse',home:spec.home};tab={id:7,url:spec.home,status:'complete'};A.equal(await ctx.resolveQueuedEntry(7,engine,spec.home,()=>current),spec.home);A.equal(ctx.directUploadSelector(engine,spec.home),spec.selector);});
 await check('cross-market Pinterest and Bing upload rebinding rejected',async()=>{const jp={id:'pinterest-lens-jp',category:'reverse',home:'https://jp.pinterest.com/lens-search/'},ukPin='https://uk.pinterest.com/lens-search/';tab={id:7,url:ukPin,status:'complete'};await A.rejects(()=>ctx.resolveQueuedEntry(7,jp,jp.home,()=>current),/UPLOAD_TARGET_HOST_MISMATCH/);A.equal(ctx.directUploadSelector(jp,ukPin),null);const ukBing={id:'bing-visual-uk',category:'reverse',home:'https://www.bing.com/images?mkt=en-GB&setlang=en-gb'},auBing='https://www.bing.com/images?mkt=en-AU&setlang=en';tab={id:7,url:auBing,status:'complete'};await A.rejects(()=>ctx.resolveQueuedEntry(7,ukBing,ukBing.home,()=>current),/UPLOAD_TARGET_HOST_MISMATCH/);A.equal(ctx.directUploadSelector(ukBing,auBing),null);});
 await check('exact apex host permission',()=>A.ok(JSON.parse(fs.readFileSync(path.join(root,'manifest.json'))).host_permissions.includes('https://bing.com/*')));
 console.log('TOTAL',36-fail.length,'/36; failures',fail.length);if(fail.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});


async function searchClipboardContracts(){
 const a=bg.indexOf('function searchClipboardOrigins('),b=bg.indexOf('let searchClipboardQueue=',a);
 const api=new Function('URL',bg.slice(a,b)+'\nreturn {searchClipboardOrigins,applySearchClipboardRules};')(URL);
 const catalog=[{id:'a',category:'reverse',home:'https://a.example/images'},{id:'alias',category:'reverse',home:'https://a.example/search'},{id:'b',category:'reverse',home:'https://b.example/'},{id:'custom',category:'reverse',home:'https://unlisted.example/'},{id:'k',category:'keyword',home:'https://k.example/'}];
 const settings={enabled:{reverse:['a','alias','b','custom','k']},hiddenEngineKeys:['b']};
 const manifest={host_permissions:['https://a.example/*','https://b.example/*','https://k.example/*']};
 A.deepEqual(api.searchClipboardOrigins(settings,catalog,manifest,e=>e.home,(e,hidden)=>hidden.includes(e.id)),['https://a.example']);
 A.deepEqual(api.searchClipboardOrigins({...settings,searchByImageEnabled:false},catalog,manifest,e=>e.home,()=>false),[]);
 const writes=[],map=new Map([['https://a.example/','ask'],['https://b.example/','block'],['https://c.example/','allow']]);
 const browser={clear:async v=>writes.push(['clear',v]),get:async({primaryUrl})=>({setting:map.get(primaryUrl)}),set:async v=>{writes.push(['set',v]);map.set('https://a.example/','allow')}};
 const result=await api.applySearchClipboardRules(browser,['https://a.example','https://b.example','https://c.example'],async()=>true);
 A.deepEqual(result,{applied:1,already:1,blocked:1});A.equal(writes.length,2);A.equal(writes[1][1].primaryPattern,'https://a.example:443/*');
 let calls=0;await A.rejects(api.applySearchClipboardRules(browser,['https://a.example'],async()=>++calls<2));A.equal(writes.at(-1)[0],'clear');
 A.ok(JSON.parse(fs.readFileSync(path.join(root,'manifest.json'))).optional_permissions.includes('contentSettings'));
 console.log('PASS clipboard origin selection, deny preservation, exact pattern and revoke on stale input (mock API only)');
}
searchClipboardContracts().catch(e=>{console.error(e);process.exitCode=1});


async function searchClipboardRevocationContracts(){
 const a=bg.indexOf('function searchClipboardOrigins('),b=bg.indexOf('chrome.runtime.onStartup.addListener(async () => {',a);
 const state={searchClipboardOptIn:false,enabled:{reverse:['a']},hiddenEngineKeys:[],searchByImageEnabled:true};let granted=true,sets=0,clears=0,removed,added;
 const chrome={storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,state[k]])),set:async patch=>Object.assign(state,patch)},onChanged:{addListener(){}}},
 permissions:{contains:async()=>granted,onRemoved:{addListener:fn=>removed=fn},onAdded:{addListener:fn=>added=fn}},
 contentSettings:{clipboard:{clear:async()=>{clears++;sets=0},get:async()=>({setting:sets?'allow':'ask'}),set:async()=>{sets++;}}},
 runtime:{getManifest:()=>({host_permissions:['https://a.example/*']})}};
 const api=new Function('URL','chrome','DEFAULT_ENABLED','ENGINE_CATALOG','uploadHome','jingsouEngineHidden',bg.slice(a,b)+'\nreturn {syncSearchClipboardRules};')(URL,chrome,state.enabled,[{id:'a',category:'reverse',home:'https://a.example/images'}],e=>e.home,()=>false);
 A.equal((await api.syncSearchClipboardRules(true)).applied,1);A.equal(state.searchClipboardOptIn,true);A.equal(sets,1);
 granted=false;removed({permissions:['contentSettings']});const missing=await api.syncSearchClipboardRules();A.equal(state.searchClipboardOptIn,false);A.equal(missing.cleared,false);
 granted=true;added({permissions:['contentSettings']});await api.syncSearchClipboardRules();A.equal(state.searchClipboardOptIn,false);A.equal(sets,0);
 A.equal((await api.syncSearchClipboardRules(true)).applied,1);A.equal(sets,1);
 A.equal((await api.syncSearchClipboardRules(false)).cleared,true);A.equal(sets,0);A.equal(state.searchClipboardOptIn,false);
 state.searchClipboardOptIn=true;granted=false;await api.syncSearchClipboardRules();A.equal(state.searchClipboardOptIn,false);A.ok(clears>=3);
 console.log('PASS clipboard permission removal/re-addition, explicit re-consent and missing-permission reset');
}
searchClipboardRevocationContracts().catch(e=>{console.error(e);process.exitCode=1});
