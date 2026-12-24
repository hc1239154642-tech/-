'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('f4-control.js','utf8'),background=fs.readFileSync('background.js','utf8'),options=fs.readFileSync('options.js','utf8');
function harness({granted=false,registered=false,shortcutEnabled=false,owns=false,grantOnRequest=true,failRegister=false,removeAllowed=true}={}){
 const state={shortcutEnabled,f4OwnsGlobalPermission:owns},events=[];let permission=granted,script=registered,scriptSpec=null;
 const chrome={storage:{local:{
  async get(keys){events.push('storage.get');const list=Array.isArray(keys)?keys:[keys];return Object.fromEntries(list.map(k=>[k,state[k]]));},
  async set(patch){events.push('storage.set');Object.assign(state,patch);}
 }},permissions:{
  async contains(arg){events.push('permissions.contains');A.deepEqual(JSON.parse(JSON.stringify(arg.origins)),['http://*/*','https://*/*']);return permission;},
  async request(arg){events.push('permissions.request');A.deepEqual(JSON.parse(JSON.stringify(arg.origins)),['http://*/*','https://*/*']);if(grantOnRequest)permission=true;return grantOnRequest;},
  async remove(arg){events.push('permissions.remove');A.deepEqual(JSON.parse(JSON.stringify(arg.origins)),['http://*/*','https://*/*']);if(removeAllowed)permission=false;return removeAllowed;}
 },scripting:{
  async getRegisteredContentScripts(arg){events.push('scripting.read');return script&&arg.ids.includes('jingsou-f4')?[{id:'jingsou-f4'}]:[];},
  async registerContentScripts(rows){events.push('scripting.register');if(failRegister)throw Error('register failed');script=true;scriptSpec=JSON.parse(JSON.stringify(rows));},
  async unregisterContentScripts(arg){events.push('scripting.unregister');if(arg.ids.includes('jingsou-f4'))script=false;}
 }};
 const ctx=vm.createContext({chrome});vm.runInContext(source,ctx,{filename:'f4-control.js'});
 return {api:ctx.JingSouF4,state,events,permission:()=>permission,script:()=>script,scriptSpec:()=>scriptSpec};
}
async function main(){
 A.match(background,/if\(typeof defaults\.shortcutEnabled!=="boolean"\)initial\.shortcutEnabled=true;/);
 A.match(options,/const desired=saved\.shortcutEnabled!==false/);A.match(options,/F4 默认勾选，但尚未获得必要网页权限/);
 A.match(background,/if \(shortcutEnabled !== true\) throw new Error\("F4 快捷键未启用"\)/);console.log('PASS 1 first install defaults the preference on, while UI and runtime distinguish actual browser authorization');
 const inactive=harness({shortcutEnabled:true});A.equal(await inactive.api.enabled(),false);console.log('PASS 2 default preference alone does not claim F4 is active without host permission and registered listener');
 const denied=harness({shortcutEnabled:false,grantOnRequest:false});await A.rejects(()=>denied.api.setEnabled(true),/未授予网页权限/);A.equal(denied.state.shortcutEnabled,false);A.equal(denied.script(),false);A.equal(denied.permission(),false);console.log('PASS 3 denied optional permission fails closed and does not register listener');
 const enabled=harness({shortcutEnabled:false,grantOnRequest:true});const pending=enabled.api.setEnabled(true);A.ok(enabled.events.indexOf('permissions.request')>=0&&enabled.events.indexOf('permissions.request')<enabled.events.indexOf('storage.get'));A.equal(await pending,true);A.equal(enabled.state.shortcutEnabled,true);A.equal(enabled.state.f4OwnsGlobalPermission,true);A.equal(enabled.script(),true);
 const spec=enabled.scriptSpec()[0];A.equal(spec.id,'jingsou-f4');A.deepEqual(spec.matches,['http://*/*','https://*/*']);A.equal(spec.runAt,'document_start');A.equal(spec.persistAcrossSessions,true);console.log('PASS 4 explicit activation requests permission synchronously, registers persistent listener and verifies readback');
 A.equal(await enabled.api.setEnabled(false),false);A.equal(enabled.state.shortcutEnabled,false);A.equal(enabled.state.f4OwnsGlobalPermission,false);A.equal(enabled.permission(),false);A.equal(enabled.script(),false);A.ok(enabled.events.indexOf('scripting.unregister')<enabled.events.lastIndexOf('permissions.remove'));console.log('PASS 5 disabling F4 unregisters listener and removes only the permission it owns');
 const preGranted=harness({granted:true,shortcutEnabled:false,owns:false,grantOnRequest:true});A.equal(await preGranted.api.setEnabled(true),true);A.equal(preGranted.state.f4OwnsGlobalPermission,false);A.equal(await preGranted.api.setEnabled(false),false);A.equal(preGranted.permission(),true);console.log('PASS 6 pre-existing broad permission survives F4 disable');
 const rollback=harness({shortcutEnabled:false,grantOnRequest:true,failRegister:true});await A.rejects(()=>rollback.api.setEnabled(true),/register failed/);A.equal(rollback.permission(),false);A.equal(rollback.script(),false);A.equal(rollback.state.shortcutEnabled,false);A.equal(rollback.state.f4OwnsGlobalPermission,false);console.log('PASS 7 registration failure rolls back newly granted permission and stored preference');
 console.log('TOTAL 7 PASS; mocked Chrome permission/scripting lifecycle, no native browser authorization');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
