'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('f4-control.js','utf8'),background=fs.readFileSync('background.js','utf8'),options=fs.readFileSync('options.js','utf8'),manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));
function harness({granted=true,registered=false,shortcutEnabled=true,failRegister=false}={}){
 const state={shortcutEnabled},events=[];let script=registered,scriptSpec=null;
 const chrome={storage:{local:{async get(k){events.push('storage.get');return {[k]:state[k]};},async set(v){Object.assign(state,v);events.push('storage.set');}}},
 permissions:{async contains(arg){A.deepEqual([...arg.origins],['http://*/*','https://*/*']);return granted;}},
 scripting:{async getRegisteredContentScripts(){return script?[{id:'jingsou-f4',js:['shortcut-listener.js'],matches:['http://*/*','https://*/*']}]:[];},
 async registerContentScripts(rows){if(failRegister)throw Error('register failed');script=true;scriptSpec=rows;},
 async unregisterContentScripts(){script=false;}},
 tabs:{async query(){return [{id:1,url:'https://example.org/'}];}},
 };
 const ctx=vm.createContext({chrome});vm.runInContext(source,ctx);
 return {api:ctx.JingSouF4,state,script:()=>script,scriptSpec:()=>scriptSpec,events};
}
async function main(){
 A.ok(manifest.host_permissions.includes('http://*/*')&&manifest.host_permissions.includes('https://*/*'),'all-sites access is granted at installation for default-on F4');
 A.ok(!manifest.optional_host_permissions?.includes('http://*/*')&&!manifest.optional_host_permissions?.includes('https://*/*'),'no post-install optional permission click is needed');
 A.ok(!manifest.permissions.includes('nativeMessaging'),'automatic KZ upload does not require Native Host');
 A.match(background,/if\(typeof defaults\.shortcutEnabled!=="boolean"\)initial\.shortcutEnabled=true;/);
 A.match(background,/JingSouF4\?\.activateIfPermitted\?\.\(\{injectExisting:true\}\)/);
 A.match(background,/if\(typeof f4Preference\.shortcutEnabled!=="boolean"\)await chrome\.storage\.local\.set\(\{shortcutEnabled:true\}\)/);
 A.match(options,/const desired=saved\.shortcutEnabled!==false/);
 const auto=harness();A.equal(await auto.api.activateIfPermitted(),true);A.equal(auto.state.shortcutEnabled,true);A.equal(auto.script(),true);A.equal(auto.scriptSpec()[0].runAt,'document_start');
 A.equal(await auto.api.enabled(),true);
 const denied=harness({granted:false});A.equal(await denied.api.activateIfPermitted(),false);A.equal(denied.script(),false);
 const off=harness({shortcutEnabled:false});A.equal(await off.api.activateIfPermitted(),false);A.equal(off.script(),false);
 A.equal(await auto.api.setEnabled(false),false);A.equal(auto.script(),false);A.equal(auto.state.shortcutEnabled,false);
 await A.rejects(()=>denied.api.setEnabled(true),/所有网站访问权限/);
 const failed=harness({failRegister:true});await A.rejects(()=>failed.api.activateIfPermitted(),/register failed/);A.equal(failed.script(),false);
 console.log('PASS F4 default-on registration and permission boundary; no extra authorize click');
}
main().catch(e=>{console.error(e);process.exitCode=1});
