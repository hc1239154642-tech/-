'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.env.JINGSOU_BEFORE||path.join(__dirname,'..');
const Q=require(path.join(root,'gallery-quality.js'));
const source=fs.readFileSync(path.join(root,'background.js'),'utf8'),gallery=fs.readFileSync(path.join(root,'gallery.js'),'utf8');
const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);A.ok(i>=0&&j>i);return s.slice(i,j);};
function fixture({after=()=>{},status=200}={}){
 let calls=[],clicks=[],summary={textContent:''},state={fluxDownToken:'fixture-token',fluxDownPort:17800,allowed:true};
 const chrome={storage:{local:{get:async()=>({...state})}},permissions:{contains:async()=>state.allowed}};
 const ctx=vm.createContext({chrome,URL,AbortSignal,JingSouGalleryQuality:Q,$:()=>summary,document:{createElement:()=>({href:'',click(){clicks.push(this.href);}})},isImageHttpUrl:u=>/^https?:/.test(u),fetch:async(url,options)=>{calls.push({url,body:JSON.parse(options.body),headers:options.headers,redirect:options.redirect,credentials:options.credentials});after(state,calls.length);return {ok:status>=200&&status<300,status};}});
 vm.runInContext(slice(source,'let fluxDownBatchActive','async function ensureOffscreenDocument'),ctx);
 vm.runInContext(slice(gallery,'function sendToFluxDown(','async function downloadSelected('),ctx);
 return {ctx,calls,clicks,summary,state,send:values=>ctx.sendFluxDownBatch(values)};
}
const publicA='https://cdn.example.com/a.png?signature=abc',publicB='http://cdn.example.com/b.png';
const unsafe=['http://127.1/a','https://[::1]/a','http://192.168.1.2/a','https://machine.local./a','https://site.internal/a','https://site.test/a','https://user:pass@cdn.example.com/a','https://cdn.example.com:8443/a','https://localhost/a','https://cdn.example.com/a\n'];
const cases={
 'batch rejects private and unsupported links before desktop submission':async()=>{const f=fixture(),r=await f.send([publicA,...unsafe]);A.equal(f.calls.length,1);A.equal(r.skippedInvalid,unsafe.length);A.equal(r.requested,11);},
 'single handoff rejects the same links':async()=>{const f=fixture();for(const url of unsafe)f.ctx.sendToFluxDown([{url}]);A.equal(f.clicks.length,0);},
 'fragment-only duplicate is not sent again':async()=>{const f=fixture(),r=await f.send([publicA,publicA+'#fragment',publicA]);A.equal(f.calls.length,1);A.equal(r.skippedDuplicates,2);A.equal(r.queued,1);},
 'private source referrer is not forwarded':async()=>{const f=fixture();await f.send([{url:publicA,sourcePage:'http://127.0.0.1/admin'}]);A.equal(Object.hasOwn(f.calls[0].body,'referrer'),false);},
 'permission revocation stops second request':async()=>{const f=fixture({after:s=>s.allowed=false}),r=await f.send([publicA,publicB]);A.equal(f.calls.length,1);A.equal(r.queued,1);A.match(r.stopped,/授权/);},
 'token change stops second request':async()=>{const f=fixture({after:s=>s.fluxDownToken='different'}),r=await f.send([publicA,publicB]);A.equal(f.calls.length,1);A.match(r.stopped,/配置/);},
 'port change stops second request':async()=>{const f=fixture({after:s=>s.fluxDownPort=17801}),r=await f.send([publicA,publicB]);A.equal(f.calls.length,1);A.match(r.stopped,/配置/);},
 'invalid token rejected before request':async()=>{const f=fixture();f.state.fluxDownToken='bad\r\nheader';await A.rejects(()=>f.send([publicA]));A.equal(f.calls.length,0);},
 'all-invalid batch sends nothing':async()=>{const f=fixture();await A.rejects(()=>f.send(unsafe));A.equal(f.calls.length,0);},
 'valid HTTP and HTTPS retain signed query and send only origin referrer':async()=>{const f=fixture(),r=await f.send([{url:publicA,sourcePage:'https://site.example.com/page?secret=x'},publicB]);A.equal(r.queued,2);A.equal(f.calls[0].body.url,publicA);A.equal(f.calls[0].body.referrer,'https://site.example.com/');A.equal(f.calls[1].body.url,publicB);A.equal(f.calls[0].redirect,'error');A.equal(f.calls[0].credentials,'omit');},
 'failed HTTP stops without falsely incrementing success':async()=>{const f=fixture({status:401}),r=await f.send([publicA,publicB]);A.equal(f.calls.length,1);A.equal(r.queued,0);A.match(r.stopped,/401/);},
 'valid single handoff still opens the desktop scheme':async()=>{const f=fixture();f.ctx.sendToFluxDown([{url:publicA}]);A.equal(f.clicks.length,1);A.equal(new URL(f.clicks[0]).searchParams.get('url'),publicA);}
};
(async()=>{let failed=[];for(const [name,test] of Object.entries(cases)){try{await test();console.log('PASS',name);}catch(e){failed.push(name);console.error('FAIL',name,e.message);}}A.equal(failed.length,0,failed.join('; '));console.log('PASS 12 FluxDown handoff fence cases (mock transport only)');})().catch(e=>{console.error(e);process.exitCode=1;});
