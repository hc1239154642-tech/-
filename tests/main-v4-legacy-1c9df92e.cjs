const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const options=fs.readFileSync("options.js","utf8");
const popup=fs.readFileSync("popup.js","utf8");
function backupWaitFixture(){
 const from=options.indexOf("async function waitForGroupBackupCompletion(");
 const until=options.indexOf("function bindGroupSettingsTransfer(",from);
 assert.ok(from>=0&&until>from);
 return options.slice(from,until);
}
async function simulateDownload(state){
 let callback=null;
 const chrome={downloads:{
  onChanged:{
   addListener(cb){callback=cb},
   removeListener(cb){if(callback===cb)callback=null}
  },
  search:async()=>[{id:19,state:"in_progress"}]
 }};
 const wait=new Function("chrome","setTimeout","clearTimeout",
   backupWaitFixture()+"\nreturn waitForGroupBackupCompletion;")(chrome,setTimeout,clearTimeout);
 const pending=wait(19,1000).then(()=>({ok:true})).catch(error=>({ok:false,error:error.message}));
 await Promise.resolve();await Promise.resolve();
 assert.equal(typeof callback,"function");
 callback({id:19,state:{current:state}});
 const result=await pending;
 assert.equal(callback,null,"download listener must be cleaned");
 return result;
}
test("backup complete confirms the download before import",async()=>{
 assert.deepEqual(await simulateDownload("complete"),{ok:true});
});
test("interrupted backup is rejected; import must be cancelled",async()=>{
 const result=await simulateDownload("interrupted");
 assert.equal(result.ok,false);
 assert.match(result.error,/导入已取消/);
});
test("backup must be confirmed before config write; local snapshot replaces forced download",()=>{
 assert.match(options,/if\(requireComplete\)await waitForGroupBackupCompletion\(downloadId\)/);
 assert.match(options,/await JingSouGroupTransfer\.commitLocalImport\(chrome\.storage\.local,current,next,\(\)=>pendingGroupSettings===approvedImport\)/);
 const transfer=fs.readFileSync("group-settings-transfer.js","utf8");
 const a=transfer.indexOf("await storage.set({[backupKey]:backup})"),b=transfer.indexOf("GROUP_IMPORT_BACKUP_NOT_CONFIRMED",a),c=transfer.indexOf("await storage.set(changes)",b),d=transfer.indexOf("GROUP_IMPORT_READBACK_NOT_CONFIRMED",c);
 assert.ok(a>=0&&a<b&&b<c&&c<d);
});
test("local snapshot and config commit share configuration lock; stale approvals fail closed",()=>{
 const lock=options.indexOf('await navigator.locks.request("jingsou-custom-engines"'),read=options.indexOf("const current=await chrome.storage.local.get(keys)",lock),verify=options.indexOf("pendingGroupSettings!==approvedImport",read),save=options.indexOf("await JingSouGroupTransfer.commitLocalImport",verify);
 assert.ok(lock>=0&&lock<read&&read<verify&&verify<save);
});
test("external group import refreshes open popup selections and preserves categories",()=>{
  assert.match(popup,/if\(area==="local"&&\(changes.enabled\|\|changes.customEngines\)\)/);
 assert.match(popup,/state.enabled=next&&typeof next==="object"\?next:structuredClone\(DEFAULT_ENABLED\)/);
 assert.match(popup,/renderEngines\(\)/);
 assert.match(popup,/const next=structuredClone\(saved\.enabled\|\|DEFAULT_ENABLED\)/);
});
