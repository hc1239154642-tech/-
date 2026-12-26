'use strict';
const fs=require('node:fs'),path=require('node:path');
async function exercise(ledgerSrc,managerSrc){
 const results=[],test=async(name,fn)=>{try{await fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:String(e.message||e)})}},ok=(x,m)=>{if(!x)throw Error(m||"assertion failed")},eq=(a,b)=>ok(JSON.stringify(a)===JSON.stringify(b),JSON.stringify([a,b])),reject=fn=>{let failed=false;try{fn()}catch{failed=true}ok(failed)};
 const root={};const L=new Function("globalThis",ledgerSrc+"\nreturn globalThis.JingSouDownloadLedger;")(root);
 for(const id of [null,undefined,"",false,true,[],[1]," 1","01","1e2",1.5,-1])await test("invalid download ID "+String(id)+" ("+typeof id+")",()=>reject(()=>L.clean({id,status:"completed"})));
 for(const id of [0,1,"0","23"])await test("valid download ID "+id+" ("+typeof id+")",()=>eq(L.clean({id,status:"completed"}).id,Number(id)));
 await test("redacts bearer/basic credentials and secret key-value fields",()=>{
  const cases=["Authorization: Bearer bearerSecret123","api_key=apiSecret123","access_token=oauthSecret123","clientSecret=clientSecret123","Cookie: session=cookieSecret123","secret=genericSecret123","sk-123456789012345678901234","eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTYifQ.abcdef0123456789ABCDEF","xoxb-1234567890-abcdefghijk","ya29.a0AfH6SMBfakeOAuthToken123456"];
  for(let i=0;i<cases.length;i++){const row=L.clean({id:100+i,status:"failed",errorCode:cases[i]});const value=JSON.stringify(row);ok(!value.includes(cases[i].split(/[ :=]/).at(-1)),"secret leaked: "+cases[i]);ok(value.includes("[SECRET_REDACTED]"),"secret marker missing: "+cases[i]);}
 });
 await test("redacts URL schemes and Windows, UNC and POSIX paths",()=>{const row=L.clean({id:199,status:"failed",errorCode:"https://cdn.example/path?token=urlSecret chrome-extension://abc/popup.html blob:https://cdn.example/id data:image/png;base64,secret file:///tmp/private.txt C:\\Users\\test\\secret.png \\\\server\\share\\secret.png /home/user/private.txt C:/Users/test/forward-slash-secret.png"});const value=JSON.stringify(row);for(const secret of ["urlSecret","chrome-extension://","blob:https://","data:image","file:///","C:\\Users","C:/Users","\\\\server","/home/user"])ok(!value.includes(secret),"location leaked: "+secret);ok((value.match(/\[URL_REDACTED\]/g)||[]).length>=4&&value.includes("[PATH_REDACTED]"));});
 await test("cleanup excludes malformed IDs",()=>eq(L.eligibleForCleanup([null,"",false,[],[1],1,"2"].map(id=>({id,status:"completed",updatedAt:1})),{days:1,now:86400002}),[1,2]));
 const row={id:1,status:"completed",updatedAt:1,bytesReceived:50},check={downloadId:1,status:"verified-pass",sha256:"a".repeat(64)};
 const cut=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x+1);ok(x>=0&&y>x,"anchor "+a);return s.slice(x,y)};
 const signatureFn=(a,b)=>new Function("JingSouDownloadLedger","durableAudit","checks",cut(managerSrc,"function cleanupSignature(","function invalidateBackup(")+"\nreturn cleanupSignature([1]);")(L,{1:a},b?{1:b}:{});
 for(const [name,a,b] of [["record content",{...row,bytesReceived:51},check],["check content",row,{...check,sha256:"b".repeat(64)}],["check removal",row,null],["record status",{...row,status:"interrupted"},check]])await test("backup invalidated by "+name,()=>ok(signatureFn(row,check)!==signatureFn(a,b)));
 await test("object key reordering does not invalidate backup",()=>eq(signatureFn(row,check),signatureFn(Object.fromEntries(Object.entries(row).reverse()),Object.fromEntries(Object.entries(check).reverse()))));
 await test("coalesced refresh reruns after an in-flight pass and cannot leave a stale snapshot",async()=>{const pending=[],root={JingSouDownloadLedger:{snapshot:()=>new Promise(r=>pending.push(r))}},api=root.JingSouDownloadLedger,env={globalThis:root,JingSouDownloadLedger:api,render:()=>{},cleanupSignature:()=>"",cleanupIds:()=>[],invalidateBackup:()=>{}};
 const run=new Function(...Object.keys(env),"let auditEpoch=0,durableReady=false,archiveReadySignature='',durableAudit={},audit={},checks={},durableRefreshPromise=null,durableRefreshAgain=false;\n"+cut(managerSrc,"function refreshDurableAudit(){","function cleanupIds(")+"\nreturn {refreshDurableAudit,read:()=>durableAudit};")(...Object.values(env));
 const first=run.refreshDurableAudit(),joined=run.refreshDurableAudit(),snapshot=rows=>({rows,checks:[]});
 eq(pending.length,1);
 pending[0](snapshot([{id:1}]));
 while(pending.length<2)await Promise.resolve();
 pending[1](snapshot([{id:1}]));
 while(pending.length<3)await Promise.resolve();
 pending[2](snapshot([{id:2}]));
 while(pending.length<4)await Promise.resolve();
 pending[3](snapshot([{id:2}]));
 await Promise.all([first,joined]);
 eq(Object.keys(run.read()),["2"]);});
 return results;
}
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
exercise(read('download-ledger.js'),read('quality-manager.js')).then(rows=>{for(const r of rows)console.log(r.pass?'PASS':'FAIL',r.name,r.error||'');if(rows.some(r=>!r.pass))process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1});
