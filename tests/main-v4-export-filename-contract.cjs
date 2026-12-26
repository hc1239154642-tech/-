'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Names=require('../export-names.js'),Bug=require('../diagnostic-bugchain.js');
function parts(d){const p=n=>String(n).padStart(2,'0');return {date:String(d.getFullYear())+p(d.getMonth()+1)+p(d.getDate()),time:p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())};}
function event(){let fn=null,adds=0,removes=0;return {addListener(f){fn=f;adds++;},removeListener(f){if(fn===f){fn=null;removes++;}},get listener(){return fn;},get adds(){return adds;},get removes(){return removes;}};}
test('central export names use local time and reject unsafe names',()=>{const d=new Date(2026,11,8,1,2,3),p=parts(d),base='镜搜-Bug链-V4.0.0.28-'+p.date+'-'+p.time;A.equal(Names.filename('Bug链','4.0.0.28',d),base+'.json');A.equal(Names.filename('学习经验','4.0.0.28',d,'json'),'镜搜-学习经验-V4.0.0.28-'+p.date+'-'+p.time+'.json');A.equal(Names.filename('诊断摘要','4.0.0.28',d,'txt'),'镜搜-诊断摘要-V4.0.0.28-'+p.date+'-'+p.time+'.txt');A.throws(()=>Names.filename('../unsafe','4.0.0.28',d),/INVALID_EXPORT_TYPE/);A.throws(()=>Names.filename('Bug链','4.0.0.28/unsafe',d),/INVALID_EXPORT_VERSION/);A.throws(()=>Names.filename('Bug链','4.0.0.28',d,'tar.gz'),/INVALID_EXPORT_TYPE/);A.equal(Bug.exportFilename(d),p.date.slice(0,4)+'-'+p.date.slice(4,6)+'-'+p.date.slice(6,8)+'-'+p.time.slice(0,2)+'-'+p.time.slice(2,4)+'.json');A.equal(Bug.matchesSavedName(base+'.json',base+'.json'),true);A.equal(Bug.matchesSavedName(base+'.json',base+' (1).json'),true);A.equal(Bug.matchesSavedName(base+'.json',base+' (0).json'),false);});
test('diagnostic export uses browser filename resolver, uniquify and saved-file readback',async()=>{const d=new Date(2026,11,8,1,2,3),p=parts(d),expected='镜搜-Bug链-V4.0.0.28-'+p.date+'-'+p.time+'.json',old=globalThis.chrome,det=event(),chg=event();let request=null,suggested=null,searches=0;globalThis.chrome={runtime:{id:'jingsou-fixture-extension'}};try{const downloads={onDeterminingFilename:det,onChanged:chg,async download(args){request=args;A.equal(typeof det.listener,'function');det.listener({byExtensionId:'jingsou-fixture-extension',url:args.url},x=>suggested=x);return 73;},async search({id}){searches++;A.equal(id,73);return [{id,state:'complete',filename:suggested.filename}];}};const receipt=await Bug.saveReport({version:'4.0.0.28',events:[]},{date:d,downloads});A.equal(request.filename,expected);A.equal(request.conflictAction,'uniquify');A.equal(request.saveAs,false);A.equal(suggested.filename,expected);A.equal(suggested.conflictAction,'uniquify');A.equal(receipt.id,73);A.equal(receipt.expected,expected);A.equal(receipt.actual,expected);A.equal(receipt.matched,true);A.equal(searches,1);A.equal(det.adds,1);A.equal(det.removes,1);A.equal(chg.adds,1);A.equal(chg.removes,1);}finally{if(old===undefined)delete globalThis.chrome;else globalThis.chrome=old;}});
test('export naming shared dependency loads before options, diagnostics and gallery consumers',()=>{const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8'),ordered=(html,names)=>{let last=-1;for(const n of names){const i=html.indexOf('<script src="'+n+'">');A.ok(i>last,n+' script order');last=i;}};ordered(read('options.html'),['export-names.js','options.js']);ordered(read('diagnostics.html'),['export-names.js','diagnostic-bugchain.js','diagnostics.js']);ordered(read('gallery.html'),['export-names.js','diagnostic-bugchain.js','gallery.js']);A.match(read('options.js'),/JingSouExportNames\.filename\(/);A.match(read('options.js'),/conflictAction:\s*["']uniquify["']/);A.match(read('diagnostics.js'),/conflictAction:\s*["']uniquify["']/);A.match(read('gallery.js'),/JingSouExportNames\.filename\(/);});


// Historical R3.9 diagnostic/recovery semantics retained across split current modules.
const historicalConfirm=require('../adapters/upload-confirmation.js');
const historicalReadiness=require('../adapters/provider-readiness.js');
const historicalRecovery=require('../adapters/read-recovery.js');
for(const code of ['PINTEREST_NAVIGATION_TIMEOUT','PINTEREST_LENS_RESULT_TIMEOUT','PINTEREST_UPLOAD_IN_PROGRESS','YANDEX_RESULT_MEDIA_TIMEOUT','RETRY_FAILED','UPLOAD_CONTROL_NOT_FOUND']){
 A.equal(Bug.code(code),code,'diagnostic code '+code);
 A.equal(historicalConfirm.classify(new Error(code)),code,'upload confirmation code '+code);
}
A.equal(historicalConfirm.classify({code:'PRE_HANDOFF_CONTROL_NOT_FOUND'}),'UPLOAD_CONTROL_NOT_FOUND');
A.equal(Bug.code('OK'),'OK');
A.equal(Bug.code('https://private.invalid/token?secret=1 search terms'),'ERROR_MESSAGE_REDACTED');
function historicalEvent(phase,status,errorCode,count,createdAt){
 return {taskId:'task-a',engineId:'pinterest-lens',createdAt,stage:phase,status,errorCode,count,metrics:{parsed:count}};
}
const historicalReport=Bug.buildReport({events:[
 historicalEvent('AUTO_RETRY_SKIPPED','failed','UNKNOWN',1,1),
 historicalEvent('PAGE_LOAD_TIMEOUT_CONTINUED','failed','PINTEREST_NAVIGATION_TIMEOUT',2,2),
 historicalEvent('CONTINUATION_DONE','done','',3,3)
],version:'4.0.0.28'});
A.equal(historicalReport.chains[0].errorCode,'PINTEREST_NAVIGATION_TIMEOUT');
A.equal(historicalReport.summary.failures,1);
A.equal(historicalReport.summary.finalFailures,0);
for(const mode of ['live','retry','batch']){
 const plan=historicalReadiness.plan({engine:{id:'pinterest-lens',category:'reverse'},capability:{family:'pinterest'},local:true,mode});
 A.equal(plan.timeoutMs,60000,'Pinterest timeout '+mode);
}
A.equal(historicalRecovery.decide({family:'yandex',category:'reverse',error:new Error('YANDEX_RESULT_MEDIA_TIMEOUT'),localUpload:true,handoffPossible:true,taskCurrent:true}).allowed,true);
A.equal(historicalRecovery.decide({family:'pinterest',category:'reverse',error:new Error('PINTEREST_UPLOAD_IN_PROGRESS'),localUpload:true,handoffPossible:true,taskCurrent:true}).allowed,false);
console.log('PASS historical R3.9 diagnostic codes, privacy redaction, final-failure aggregation, Pinterest timeout and provider recovery boundaries');
