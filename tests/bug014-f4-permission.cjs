'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('f4-control.js','utf8'),background=fs.readFileSync('background.js','utf8'),options=fs.readFileSync('options.js','utf8'),html=fs.readFileSync('options.html','utf8'),groupHtml=fs.readFileSync('group-management.html','utf8'),manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));
function harness({granted=true,registered=false,shortcutEnabled=true,shortcutEnabledUserSet=false,shortcutMigrationVersion=1,failRegister=false}={}){
 const state={shortcutEnabled,shortcutEnabledUserSet,shortcutMigrationVersion},events=[];let permission=granted,script=registered;
 const chrome={storage:{local:{async get(keys){events.push('storage.get');const list=Array.isArray(keys)?keys:[keys];return Object.fromEntries(list.map(k=>[k,state[k]]));},async set(v){events.push('storage.set');Object.assign(state,v);}}},permissions:{async contains(){events.push('permissions.contains');return permission;}},scripting:{async getRegisteredContentScripts(){events.push('scripting.read');return script?[{id:'jingsou-f4'}]:[];},async registerContentScripts(){events.push('scripting.register');if(failRegister)throw Error('register failed');script=true;},async unregisterContentScripts(){events.push('scripting.unregister');script=false;}}};
 const ctx=vm.createContext({chrome});vm.runInContext(source,ctx,{filename:'f4-control.js'});return {api:ctx.JingSouF4,state,events,permission:()=>permission,script:()=>script};
}
async function main(){
 A.ok(manifest.host_permissions.includes('http://*/*')&&manifest.host_permissions.includes('https://*/*'),'all-sites access is requested at install, not as an optional post-install grant');
 A.equal(manifest.optional_host_permissions,undefined,'wildcard hosts are not left optional');
 A.match(background,/importScripts\("f4-control\.js"/,'service worker loads the shared F4 controller');
 A.match(background,/JingSouF4\.activateIfPermitted\(\)/g,'install and startup attempt automatic F4 registration');
 A.match(background,/JingSouF4\.ensureDefaultEnabled\(\)/g,'install and startup migrate untouched legacy F4 defaults');
 A.match(options,/F4 默认启用/,'settings explain automatic activation and browser permission dependency');
 A.ok(!html.includes('首次使用需单独点击“授权启用 F4”')&&!groupHtml.includes('首次使用需单独点击“授权启用 F4”'),'both settings pages avoid instructing every user to manually enable F4');
 A.match(html,/id="shortcutEnabled" type="checkbox" checked/,'options page defaults the F4 control to checked');
 A.match(groupHtml,/id="shortcutEnabled" type="checkbox" checked/,'group management page defaults the F4 control to checked');
 const legacy=harness({shortcutEnabled:false,shortcutEnabledUserSet:false,shortcutMigrationVersion:0});
 A.equal(await legacy.api.ensureDefaultEnabled(),true);A.equal(legacy.state.shortcutEnabled,true);A.equal(legacy.state.shortcutMigrationVersion,1);
 A.equal(await legacy.api.activateIfPermitted(),true);A.equal(legacy.script(),true);
 console.log('PASS 1 old untouched false factory value migrates to enabled and registers automatically');
 const first=harness();A.equal(await first.api.ensureDefaultEnabled(),true);A.equal(await first.api.activateIfPermitted(),true);A.equal(first.script(),true);A.ok(first.events.includes('scripting.register'));
 console.log('PASS 2 install/startup auto-registers F4 without a second permission click when install-time host permission exists');
 const disabled=harness({shortcutEnabled:false,shortcutEnabledUserSet:true,shortcutMigrationVersion:1});
 A.equal(await disabled.api.ensureDefaultEnabled(),false);A.equal(await disabled.api.activateIfPermitted(),false);A.equal(disabled.script(),false);
 console.log('PASS 3 explicit user opt-out remains respected');
 const restricted=harness({granted:false});A.equal(await restricted.api.activateIfPermitted(),false);A.equal(restricted.script(),false);
 await A.rejects(()=>restricted.api.setEnabled(true),/浏览器未授予所有网站访问权/);
 console.log('PASS 4 browser-restricted site access fails closed and asks the user to change Chrome site access');
 const recovery=harness({granted:true,registered:false,shortcutEnabled:false,shortcutEnabledUserSet:true,shortcutMigrationVersion:1});
 A.equal(await recovery.api.setEnabled(true),true);A.equal(recovery.script(),true);A.ok(!recovery.events.includes('permissions.request'));
 console.log('PASS 5 after browser permission is restored, F4 can be re-enabled without requesting a required permission');
 const off=harness({granted:true,registered:true});A.equal(await off.api.setEnabled(false),false);A.equal(off.script(),false);A.equal(off.permission(),true);A.equal(off.state.shortcutEnabled,false);A.equal(off.state.shortcutEnabledUserSet,true);
 console.log('PASS 6 disabling F4 unregisters listener without revoking required host access');
 const failed=harness({granted:true,failRegister:true});await A.rejects(()=>failed.api.activateIfPermitted(),/register failed/);A.equal(failed.script(),false);
 console.log('PASS 7 registration failure does not claim F4 active');
 console.log('TOTAL 7 PASS; mocked Chrome permission/scripting lifecycle; real install prompt and Windows Chrome remain separate host acceptance');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
