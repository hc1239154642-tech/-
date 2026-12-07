'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ui=fs.readFileSync('visual-v4/ui.js','utf8'),lab=fs.readFileSync('research/v4-visual-lab/lab.js','utf8');
const H=require('../visual-v4/manual-handoff'),B=require('../visual-v4/formal-bridge'),ex=require('../research/v4-visual-lab/expansion'),base=require('../research/v4-visual-lab/catalog'),C=require('../visual-v4/candidates');
const rc=vm.createContext({URL,console});for(const file of ['engines.js','research/v4-visual-lab/catalog.js','research/v4-visual-lab/expansion.js','visual-v4/candidates.js','engine-registry.js'])vm.runInContext(fs.readFileSync(file,'utf8'),rc);const registry=rc.JingSouEngineRegistry;
const id='v4-copyseeker',other='v4-rimg',uuid='12345678-1234-4234-8234-123456789abc';
const receipt=(engineId,tabId,overrides={})=>({ok:true,status:'OFFICIAL_PAGE_OPENED',engineId,tabId,handoffId:uuid,auditSaved:true,automatedUpload:false,automatedSubmit:false,automatedCollection:false,handoff:H.create(registry,ex,engineId),...overrides});
const el=()=>({value:'',disabled:true,textContent:'',children:[],handlers:{},addEventListener(k,fn){this.handlers[k]=fn},replaceChildren(){this.children=[]},append(x){this.children.push(x)}});
function harness(source,kind){
 const nodes=new Map(),$=k=>{if(!nodes.has(k))nodes.set(k,el());return nodes.get(k)},pending=[],requests=[];
 $('handoff').value=id;
 const ctx=vm.createContext({URL,Date,console,$,catalog:kind==='lab'?C.catalog(base,ex):()=>{},status:s=>$('status').textContent=s,add:(p,t,s)=>{const e=el();e.textContent=s;p.append(e);return e},document:{createElement:el},JingSouManualHandoff:H,JingSouEngineRegistry:registry,JingSouLabBridge:B,V4Expansion:ex,chrome:{runtime:{sendMessage:m=>new Promise(resolve=>{requests.push(m);pending.push(resolve)})},permissions:{request:async()=>true}}});
 if(kind==='lab')vm.runInContext(source.slice(source.indexOf('const ex=globalThis.V4Expansion;'),source.indexOf("$('makePrompt').addEventListener('click'")),ctx);
 else vm.runInContext(source.slice(source.indexOf('const manualOpenedTabs='),source.indexOf('function catalog(){')),ctx);
 return {ctx,$,requests,pending,open:()=>kind==='lab'?$('handoffLink').handlers.click({preventDefault(){}}):ctx.openManualCandidate(id),select:x=>{$('handoff').value=x;$('handoff').handlers.change()},read:expr=>vm.runInContext(expr,ctx)};
}
async function main(){
 for(const kind of ['lab','visual']){
  const h=harness(kind==='lab'?lab:ui,kind);
  const p=h.open();A.equal(h.requests.length,1);
  if(kind==='lab')h.select(other);else {const q=h.open();h.pending[1](receipt(id,8));await q;}
  h.pending[0](receipt(id,7));await p;
  if(kind==='lab'){A.equal(h.$('confirmHandoff').disabled,true);A.equal(h.read('openedManualHandoff'),null);h.select(id);}
  else A.equal(h.read("manualOpenedTabs.get('"+id+"').tabId"),8);
  for(const bad of [{engineId:other},{automatedUpload:true},{tabId:null},{handoffId:'bad'}]){
   const q=h.open();h.pending.at(-1)(receipt(id,9,bad));await q;
   if(kind==='lab')A.equal(h.$('confirmHandoff').disabled,true);else A.equal(h.read("manualOpenedTabs.has('"+id+"')"),false);
  }
  const q=h.open();h.pending.at(-1)(receipt(id,10));await q;
  if(kind==='lab')A.equal(h.$('confirmHandoff').disabled,false);else A.equal(h.read("manualOpenedTabs.get('"+id+"').tabId"),10);
  console.log('PASS',kind,'late receipt, 4 forged receipt variants, valid current receipt');
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
