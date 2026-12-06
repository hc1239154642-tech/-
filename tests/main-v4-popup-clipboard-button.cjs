'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(process.env.PASTE_SOURCE||path.join(root,'popup.js'),'utf8'),manifest=JSON.parse(fs.readFileSync(process.env.PASTE_MANIFEST||path.join(root,'manifest.json'),'utf8'));
const code=source.slice(source.indexOf('function handlePaste('),source.indexOf('async function captureVisible('));
function fixture({allow=true,items,fail=false,unsupported=false,permissionFail=false,readHook,getHook}={}){
 const state={imageInputRevision:1,loadingImage:false,rotating:false},button={disabled:false},search={disabled:false},calls=[],loaded=[],status=[];
 const blob=new Blob(['fixture'],{type:'image/png'});
 const image={types:['text/plain','image/png'],getType:async type=>{calls.push('get:'+type);getHook?.(state);return blob}};
 const ctx=vm.createContext({state,File,$:id=>id==='#pasteImage'?button:search,setStatus:v=>status.push(v),loadFile:async f=>{loaded.push(f);state.imageInputRevision++},chrome:{permissions:{request:async x=>{calls.push('request:'+x.permissions.join(','));if(permissionFail)throw Error('denied');return allow}}},navigator:unsupported?{}:{clipboard:{read:async()=>{calls.push('read');readHook?.(state);if(fail)throw Error('read failed');return items??[image]}}}});
 vm.runInContext(code,ctx);return {ctx,state,button,search,calls,loaded,status,blob,run:()=>ctx.pasteFromClipboard()};
}
const cases={
 'read permission is optional only':async()=>{A.ok(manifest.optional_permissions.includes('clipboardRead'));A.ok(!manifest.permissions.includes('clipboardRead'));},
 'explicit click requests permission and loads same file path':async()=>{const f=fixture();await f.run();A.deepEqual(f.calls,['request:clipboardRead','read','get:image/png']);A.equal(f.loaded.length,1);A.equal(f.loaded[0].type,'image/png');A.equal(f.button.disabled,false);},
 'denied permission never reads':async()=>{const f=fixture({allow:false});await f.run();A.deepEqual(f.calls,['request:clipboardRead']);A.equal(f.loaded.length,0);A.match(f.status.at(-1),/未授权/);},
 'permission error retains Ctrl+V fallback':async()=>{const f=fixture({permissionFail:true});await f.run();A.equal(f.loaded.length,0);A.match(f.status.at(-1),/Ctrl\+V/);A.equal(f.button.disabled,false);},
 'clipboard read failure retains preview':async()=>{const f=fixture({fail:true});await f.run();A.equal(f.loaded.length,0);A.equal(f.state.imageInputRevision,1);A.match(f.status.at(-1),/Ctrl\+V/);},
 'empty or text-only clipboard not imported':async()=>{const f=fixture({items:[{types:['text/plain'],getType:async()=>{throw Error('must not read text')}}]});await f.run();A.equal(f.loaded.length,0);A.match(f.status.at(-1),/没有图片/);},
 'unsupported browser fallback':async()=>{const f=fixture({unsupported:true});await f.run();A.equal(f.calls.length,0);A.match(f.status.at(-1),/Ctrl\+V/);},
 'new image during clipboard read is not overwritten':async()=>{const f=fixture({readHook:s=>s.imageInputRevision++});await f.run();A.equal(f.loaded.length,0);A.equal(f.calls.includes('get:image/png'),false);},
 'new image during blob read is not overwritten':async()=>{const f=fixture({getHook:s=>s.imageInputRevision++});await f.run();A.equal(f.loaded.length,0);},
 'search or preprocessing blocks new clipboard read':async()=>{const f=fixture();f.search.disabled=true;await f.run();f.search.disabled=false;f.state.loadingImage=true;await f.run();A.equal(f.calls.length,0);},
 'double-click shares one read':async()=>{const f=fixture();await Promise.all([f.run(),f.run()]);A.equal(f.calls.filter(x=>x==='read').length,1);A.equal(f.loaded.length,1);},
 'Ctrl+V existing path does not request permission':async()=>{const f=fixture({allow:false});const file=new File([f.blob],'paste.png',{type:'image/png'});f.ctx.handlePaste({clipboardData:{items:[{type:'image/png',getAsFile:()=>file}]}});A.equal(f.loaded[0],file);A.equal(f.calls.length,0);}
};
(async()=>{let failed=0;for(const [name,run] of Object.entries(cases)){try{await run();console.log('PASS',name)}catch(e){failed++;console.log('FAIL',name,e.message)}}console.log('TOTAL',Object.keys(cases).length-failed,'/',Object.keys(cases).length);if(failed)process.exitCode=1;})();
