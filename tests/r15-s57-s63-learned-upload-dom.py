from pathlib import Path
from playwright.sync_api import sync_playwright
import re,base64
root=Path(__file__).resolve().parents[1]; n=0

def ck(ok,label):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)

with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(5000);page.route('**/*',lambda r:r.fulfill(status=200,content_type='text/html',body='<!doctype html><html><body></body></html>'));page.goto('https://example.test/learner');page.on('dialog',lambda d:d.accept());errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 html=(root/'resource/learner.html').read_text();page.set_content(re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',html,flags=re.S))
 page.evaluate('''()=>{window.target='https://example.test/upload';window.doc='doc1';window.db={};window.uploads=0;window.uuidSeq=0;window.associationVersion=1;window.allowed=true;window.freshRule={card:'.result',title:'h2',link:'a',cover:'img'};window.baseline=()=>[{title:'A',url:'https://example.test/a',cover:null},{title:'B',url:'https://example.test/b',cover:null}];window.rows=baseline();Object.defineProperty(navigator,'locks',{value:{request:async(k,o,fn)=>{if(typeof o==='function')fn=o;return fn({name:k})}},configurable:true});if(!crypto.randomUUID)Object.defineProperty(crypto,'randomUUID',{value:()=>`01234567-0123-4123-8123-${(++window.uuidSeq).toString().padStart(12,"0")}`});window.chrome={tabs:{query:async()=>[{id:7,url:target,status:'complete'}],get:async()=>({id:7,url:target,status:'complete'}),update:async()=>({id:7,url:target,status:'complete'})},permissions:{request:async()=>allowed,contains:async()=>allowed},scripting:{executeScript:async o=>{if(o.target.documentIds&&o.target.documentIds[0]!==doc)throw Error('old document');let result=target;if(o.func.name==='discover')result=[{rule:freshRule,count:2,samples:rows.slice(0,2)}];if(o.func.name==='extract')result=rows;if(o.func.name==='markPageFeature'&&o.args[1]==='upload'){const associationEvidence={relation:'visible-trigger-to-file-input-v1',method:'label-for',triggerSelector:'#uploadButton',inputSelector:'#search',triggerStructure:'label:1:'+window.associationVersion,inputStructure:'input:0'};result=o.args[3]==='verify'?{status:'current',selector:'#search',triggerSelector:'#uploadButton',associationEvidence}:{status:'selected',selector:'#search',triggerSelector:'#uploadButton',associationEvidence};}if(o.func.name==='customUploadInput'){uploads++;rows=[...rows,{title:'C',url:'https://example.test/c',cover:null},{title:'D',url:'https://example.test/d',cover:null}];result='';}return [{frameId:0,documentId:doc,result}]}},storage:{local:{get:async k=>({[k]:structuredClone(db[k])}),set:async o=>Object.assign(db,structuredClone(o))}},runtime:{getManifest:()=>({version:'4.0.0.23'})}}}''')
 for name in re.findall(r'<script src="([^"]+)"',html):page.add_script_tag(content=(root/'resource'/name).read_text())
 page.wait_for_function("!document.querySelector('#bind').disabled && document.querySelector('#tabChoice').options.length===1")
 png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==')
 def trial():
  page.click('#bind')
  try: page.wait_for_function("!document.querySelector('#discover').disabled")
  except Exception:
   print('BIND_DEBUG',page.evaluate("()=>({bindDisabled:document.querySelector('#bind')?.disabled,discoverDisabled:document.querySelector('#discover')?.disabled,target:document.querySelector('#target')?.textContent,status:document.querySelector('#status')?.textContent,tabValue:document.querySelector('#tabChoice')?.value,tabOptions:[...document.querySelector('#tabChoice')?.options||[]].map(x=>({value:x.value,text:x.textContent}))})"),'PAGE_ERRORS',errors,flush=True)
   raise
  page.click('#discover');page.wait_for_function("!document.querySelector('#pick').disabled");page.click('#pick');page.wait_for_function("!document.querySelector('#saveExperience').disabled")
  page.locator('.learner-quicknav a[href="#webMarkerWorkbench"]').click()
  page.wait_for_function("document.querySelector('#learnerMarkerPanel').open")
  page.locator('#learnerMarkerPanel').evaluate("e=>{e.open=true}")
  page.locator('#markerKind').evaluate("e=>{const d=e.closest('details');if(d)d.open=true}")
  page.select_option('#markerKind','upload');page.click('#markFeature');page.wait_for_function("document.querySelector('#markerEvidence').textContent.includes('upload')")
  page.click('#useMarkedUpload');page.wait_for_function("document.querySelector('#uploadSelector').value==='#search'")
  page.locator('#uploadSelector').evaluate("e=>{for(let p=e.parentElement;p;p=p.parentElement){if(p.tagName==='DETAILS')p.open=true;}}")
  page.locator('#uploadFile').set_input_files({'name':'fixture.png','mimeType':'image/png','buffer':png})
  page.click('#testUpload')
  try: page.wait_for_function("!document.querySelector('#checkUpload').disabled")
  except Exception:
   print('UPLOAD_TRIAL_DEBUG',page.evaluate("()=>Object.fromEntries(['status','uploadStatus','markerEvidence','uploadSelector','testUpload','checkUpload','registerUpload'].map(id=>{const e=document.querySelector('#'+id);return [id,e?{text:e.textContent,value:e.value,disabled:e.disabled,files:e.files?.length}:null]}))"),flush=True)
   raise
  page.click('#checkUpload');page.wait_for_function("document.querySelector('#uploadStatus').textContent.includes('新增不同资源 2') && !document.querySelector('#bind').disabled")
 trial();ck(page.locator('#registerUpload').is_disabled(),'one document does not authorize promotion')
 page.locator('#uploadFile').set_input_files({'name':'fixture.png','mimeType':'image/png','buffer':png});page.click('#testUpload');page.wait_for_function("document.querySelector('#status').textContent.includes('未核对上传') && !document.querySelector('#bind').disabled");ck(page.evaluate('uploads===1&&db[ResourceCollector.LEARN_UPLOAD_KEY].length===1'),'unresolved intent blocks repeat upload');page.click('#ackUploadIntent');page.wait_for_function("db[ResourceCollector.LEARN_UPLOAD_KEY].length===0 && !document.querySelector('#bind').disabled")
 page.evaluate('rows=baseline()');trial();ck(page.locator('#registerUpload').is_disabled(),'repeated trial on same document still insufficient');page.click('#ackUploadIntent');page.wait_for_function("db[ResourceCollector.LEARN_UPLOAD_KEY].length===0 && !document.querySelector('#bind').disabled")
 page.evaluate("doc='doc2';rows=baseline()");trial();ck(not page.locator('#registerUpload').is_disabled(),'second distinct document enables explicit registration');page.click('#ackUploadIntent');page.wait_for_function("db[ResourceCollector.LEARN_UPLOAD_KEY].length===0 && !document.querySelector('#bind').disabled")
 page.evaluate("associationVersion=2");page.select_option('#markerKind','upload');page.click('#markFeature');page.wait_for_function("document.querySelector('#markerEvidence').textContent.includes('upload')");page.click('#useMarkedUpload');page.wait_for_function("document.querySelector('#uploadSelector').value==='#search'");ck(page.locator('#registerUpload').is_disabled(),'changed trigger structure invalidates the current document sample');page.evaluate('rows=baseline()')
 trial();ck(not page.locator('#registerUpload').is_disabled(),'re-observing the second document with its new trigger structure restores promotion readiness')
 page.fill('#uploadEngineName','Fixture Search');page.click('#registerUpload');page.wait_for_function("db.customEngines?.length===1 && !document.querySelector('#bind').disabled")
 ck(page.evaluate("db.customEngines[0].home===target && db.customEngines[0].uploadSelector==='#search' && db.customEngines[0].category==='reverse' && uploads===4 && !Object.keys(db).some(k=>k.includes('Enabled'))"),'registration writes actual existing registry without additional handoff or enabling')
 page.click('#registerUpload');page.wait_for_function("document.querySelector('#status').textContent.includes('未完成') && !document.querySelector('#bind').disabled")
 ck(page.evaluate('db.customEngines.length===1 && uploads===4'),'duplicate registration refused')
 page.evaluate("doc='doc3'");page.click('#registerUpload');page.wait_for_function("!document.querySelector('#bind').disabled");ck(page.evaluate('db.customEngines.length===1 && uploads===4'),'stale document cannot add a second record')
 ck(not errors,'no uncaught page error')
 b.close()
print('TOTAL',n,'PASS; actual offline learner DOM, mocked Chrome APIs and site responses')
