from pathlib import Path
from playwright.sync_api import sync_playwright
import re,base64
root=Path(__file__).resolve().parents[1]; n=0

def ck(ok,label):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)

with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(5000)
 # Keep the learner fixture on its declared HTTPS origin. about:blank is not a
 # secure context in every Chromium build, so crypto.subtle may be unavailable;
 # the production trial hashes the real document identity before recording it.
 # Fulfill all requests locally: this is still an offline DOM test.
 page.route('**/*',lambda r:r.fulfill(status=200,content_type='text/html',body='<!doctype html><html><body></body></html>'))
 page.goto('https://example.test/upload');page.on('dialog',lambda d:d.accept());errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 html=(root/'resource/learner.html').read_text();page.set_content(re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',html,flags=re.S))
 page.evaluate('''()=>{window.target='https://example.test/upload';window.doc='doc1';window.db={};window.uploads=0;window.uuidSeq=0;window.allowed=true;window.freshRule={card:'.result',title:'h2',link:'a',cover:'img'};window.baseline=()=>[{title:'A',url:'https://example.test/a',cover:null},{title:'B',url:'https://example.test/b',cover:null}];window.rows=baseline();Object.defineProperty(navigator,'locks',{value:{request:async(k,o,fn)=>{if(typeof o==='function')fn=o;return fn({name:k})}},configurable:true});if(!crypto.randomUUID)Object.defineProperty(crypto,'randomUUID',{value:()=>`01234567-0123-4123-8123-${(++window.uuidSeq).toString().padStart(12,"0")}`});window.chrome={tabs:{query:async()=>[{id:7,url:target,status:'complete'}],get:async()=>({id:7,url:target,status:'complete'}),update:async(id,props)=>({id:7,url:target,status:'complete'})},permissions:{request:async()=>allowed,contains:async()=>allowed},scripting:{executeScript:async o=>{if(o.target.documentIds&&o.target.documentIds[0]!==doc)throw Error('old document');let result=target;if(o.func.name==='discover')result=[{rule:freshRule,count:2,samples:rows.slice(0,2)}];if(o.func.name==='extract')result=rows;if(o.func.name==='customUploadInput'){uploads++;rows=[...rows,{title:'C',url:'https://example.test/c',cover:null},{title:'D',url:'https://example.test/d',cover:null}];result='';}if(o.func.name==='markPageFeature'){const mode=o.args?.[3]||'pick',associationEvidence={relation:'visible-trigger-to-file-input-v1',method:'label-for',triggerSelector:'#upload',inputSelector:'#search',triggerStructure:'[\\"label\\",\\"upload-trigger\\"]',inputStructure:'[\\"input\\",\\"file\\"]'};result={status:mode==='verify'?'current':'selected',selector:'#search',triggerSelector:'#upload',associationEvidence};}return [{frameId:0,documentId:doc,result}]}},storage:{local:{get:async k=>({[k]:structuredClone(db[k])}),set:async o=>Object.assign(db,structuredClone(o))}},runtime:{getManifest:()=>({version:'4.0.0.23'})}}}''')
 for name in re.findall(r'<script src="([^"]+)"',html):page.add_script_tag(content=(root/'resource'/name).read_text())
 page.wait_for_function("!document.querySelector('#bind').disabled && document.querySelector('#tabChoice').options.length===1")
 png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==')
 def trial():
  page.click('#bind');page.wait_for_function("!document.querySelector('#discover').disabled")
  page.select_option('#markerKind','upload');page.click('#markFeature')
  try: page.wait_for_function("document.querySelector('#markerEvidence').textContent.includes('upload')")
  except Exception as error: raise AssertionError('upload marker missing; status='+page.locator('#status').text_content()+'; evidence='+page.locator('#markerEvidence').text_content()) from error
  page.click('#useMarkedUpload');page.wait_for_function("document.querySelector('#uploadSelector').value==='#search'")
  page.click('#discover');page.wait_for_function("!document.querySelector('#pick').disabled");page.click('#pick');page.wait_for_function("!document.querySelector('#saveExperience').disabled")
  page.evaluate("document.querySelector('#uploadSelector').closest('details').open=true")
  page.locator('#uploadFile').set_input_files({'name':'fixture.png','mimeType':'image/png','buffer':png})
  page.click('#testUpload');page.wait_for_function("!document.querySelector('#checkUpload').disabled")
  page.click('#checkUpload')
  try: page.wait_for_function("document.querySelector('#uploadStatus').textContent.includes('新增不同资源 2') && !document.querySelector('#bind').disabled")
  except Exception as error: raise AssertionError('upload result check did not complete; status='+page.locator('#status').text_content()+'; uploadStatus='+page.locator('#uploadStatus').text_content()+'; pageErrors='+repr(errors)) from error
 trial();ck(page.locator('#registerUpload').is_disabled(),'one document does not authorize promotion')
 page.locator('#uploadFile').set_input_files({'name':'fixture.png','mimeType':'image/png','buffer':png});page.click('#testUpload');page.wait_for_function("document.querySelector('#status').textContent.includes('未核对上传') && !document.querySelector('#bind').disabled");ck(page.evaluate('uploads===1&&db[ResourceCollector.LEARN_UPLOAD_KEY].length===1'),'unresolved intent blocks repeat upload');page.click('#ackUploadIntent');page.wait_for_function("db[ResourceCollector.LEARN_UPLOAD_KEY].length===0 && !document.querySelector('#bind').disabled")
 page.evaluate('rows=baseline()');trial();ck(page.locator('#registerUpload').is_disabled(),'repeated trial on same document still insufficient');page.click('#ackUploadIntent');page.wait_for_function("db[ResourceCollector.LEARN_UPLOAD_KEY].length===0 && !document.querySelector('#bind').disabled")
 page.evaluate("doc='doc2';rows=baseline()");trial();ck(not page.locator('#registerUpload').is_disabled(),'second distinct document enables explicit registration')
 page.fill('#uploadEngineName','Fixture Search');page.click('#registerUpload');page.wait_for_function("db.customEngines?.length===1 && !document.querySelector('#bind').disabled")
 ck(page.evaluate("db.customEngines[0].home===target && db.customEngines[0].uploadSelector==='#search' && db.customEngines[0].category==='reverse' && uploads===3 && !Object.keys(db).some(k=>k.includes('Enabled'))"),'registration writes actual existing registry without additional handoff or enabling')
 page.click('#registerUpload');page.wait_for_function("document.querySelector('#status').textContent.includes('未完成') && !document.querySelector('#bind').disabled")
 ck(page.evaluate('db.customEngines.length===1 && uploads===3'),'duplicate registration refused')
 page.evaluate("doc='doc3'");page.click('#registerUpload');page.wait_for_function("!document.querySelector('#bind').disabled");ck(page.evaluate('db.customEngines.length===1 && uploads===3'),'stale document cannot add a second record')
 ck(not errors,'no uncaught page error')
 b.close()
print('TOTAL',n,'PASS; actual offline learner DOM, mocked Chrome APIs and site responses')
