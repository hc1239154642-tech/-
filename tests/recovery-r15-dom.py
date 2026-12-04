from pathlib import Path
from playwright.sync_api import sync_playwright
import re
root=Path(__file__).resolve().parents[1]; n=0

def ck(ok,label):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)

with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(5000);page.route('**/*',lambda r:r.abort());page.on('dialog',lambda d:d.accept());errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 html=(root/'resource/learner.html').read_text();page.set_content(re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',html,flags=re.S))
 page.evaluate('''()=>{window.target='https://www.bing.com/images/search?q=private';window.doc='doc1';window.db={};window.writes=0;window.reads=0;window.allowed=true;window.freshRule={card:'.result',title:'h2',link:'a',cover:'img'};window.rows=[{title:'Secret title A',url:'https://www.bing.com/detail/a',cover:'https://www.bing.com/a.png'},{title:'Secret title B',url:'https://www.bing.com/detail/b',cover:null}];Object.defineProperty(navigator,'locks',{value:{request:async(k,fn)=>fn()},configurable:true});window.chrome={tabs:{query:async()=>[{id:7,url:target,status:'complete'}],get:async()=>({id:7,url:target,status:'complete'})},permissions:{request:async()=>allowed,contains:async()=>allowed},scripting:{executeScript:async o=>{if(o.target.documentIds&&o.target.documentIds[0]!==doc)throw Error('old document');let result=target;if(o.func.name==='discover')result=[{rule:freshRule,count:2,samples:rows.slice(0,2)}];if(o.func.name==='extract'){reads++;result=rows}if(o.func.name==='probe')result={itemCount:2,upload:[],liveVerified:false};return [{frameId:0,documentId:doc,result}]}},storage:{local:{get:async k=>({[k]:structuredClone(db[k])}),set:async o=>{writes++;Object.assign(db,structuredClone(o));}}},runtime:{getManifest:()=>({version:'4.0.0.23'})}}}''')
 for name in re.findall(r'<script src="([^"]+)"',html):page.add_script_tag(content=(root/'resource'/name).read_text())
 page.wait_for_function("!document.querySelector('#bind').disabled && document.querySelector('#tabChoice').options.length===1")
 page.click('#bind');page.wait_for_function("!document.querySelector('#discover').disabled && document.querySelector('#engineSeedLibrary select[aria-label=\"选择规则样本\"]')")
 ck(page.evaluate('writes===0 && reads===0'),'binding and source panel initialization do not read page or write history')
 page.get_by_label('选择规则样本').select_option('bing-visual');page.get_by_label('规则分类').select_option('visual-entry');ck('#sb_sbiv' in page.locator('#engineSeedLibrary pre').filter(has_text='bing-visual ·').inner_text(),'production source panel shows actual Bing visual entry')
 page.get_by_text('只读检查当前页选择器',exact=True).click();page.wait_for_function("document.querySelector('#engineSeedLibrary [role=status]').textContent.includes('只读观察')")
 page.click('#discover');page.wait_for_function("!document.querySelector('#pick').disabled");page.click('#pick');page.wait_for_function("!document.querySelector('#saveExperience').disabled")
 ck(page.evaluate("document.querySelector('#samples').textContent.includes('独立链接 2')"),'learner sample displays aggregate counts')
 page.click('#saveExperience');page.wait_for_function('writes===1');ck(page.evaluate("db.resourceAdaptiveV1.entries[0].observation.unique===2 && !JSON.stringify(db).includes('Secret title') && !JSON.stringify(db).includes('private')"),'stored observation excludes sampled URLs and query')
 page.fill('#title','h3');ck(page.locator('#saveExperience').is_disabled(),'edited selectors revoke previous sample')
 page.click('#sample');page.wait_for_function("!document.querySelector('#saveExperience').disabled");page.select_option('#experienceDecision','corrected');page.select_option('#experienceReason','wrong-field');page.click('#saveExperience');page.wait_for_function('writes===2');ck(page.evaluate("db.resourceAdaptiveV1.entries[1].candidate.title==='h2' && db.resourceAdaptiveV1.entries[1].rule.title==='h3'"),'manual correction preserves original and edited rule')
 page.evaluate('rows=[]');page.click('#sample');page.wait_for_function("!document.querySelector('#saveExperience').disabled");page.select_option('#experienceDecision','rejected');page.select_option('#experienceReason','missing-results');page.click('#saveExperience');page.wait_for_function('writes===3');ck(page.evaluate('db.resourceAdaptiveV1.entries[2].observation.rows===0'),'zero-result negative example retained')
 page.evaluate("doc='doc2'");page.click('#saveExperience');page.wait_for_function("document.querySelector('#status').textContent.includes('未完成')");ck(page.evaluate('writes===3'),'same URL reload rejects stale document without storage write')
 ck(not errors,'no uncaught learner page errors')
 page.set_content('<input type="file" id="search-upload" accept="image/png">');src=(root/'resource/collector.js').read_text();func=src+'\nwindow.customUploadInput=window.ResourceCollector.customUploadInput;';page.add_script_tag(content=func)
 png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=='
 page.evaluate("window.received=[];document.querySelector('input').addEventListener('input',()=>received.push('input'));document.querySelector('input').addEventListener('change',()=>received.push('change'))")
 ck(page.evaluate("async png=>await customUploadInput(location.href,'#search-upload',png)==='' && received.join(',')==='input,change' && document.querySelector('input').files.length===1",png),'actual DOM file handoff to selected compatible input')
 ck('已有文件' in page.evaluate("png=>customUploadInput(location.href,'#search-upload',png)",png),'existing file protected')
 page.set_content('<input type="file" id="avatar-upload" accept="image/*"><input type="file" id="camera" capture accept="image/*"><input type="file" id="jpg" accept="image/jpeg">');page.add_script_tag(content=func)
 for sel in ['#avatar-upload','#camera','#jpg']:
  ck(page.evaluate("async ([sel,png])=>{const out=await customUploadInput(location.href,sel,png);return !!out&&!document.querySelector(sel).files.length}",[sel,png]),'unsafe or incompatible upload refused '+sel)
 page.set_content('<input type="file" id="search" accept="image/*">');page.add_script_tag(content=func);page.evaluate("window.changes=0;const i=document.querySelector('input');i.addEventListener('input',()=>i.remove());i.addEventListener('change',()=>changes++)")
 ck(page.evaluate("async png=>{const out=await customUploadInput(location.href,'#search',png);return out.includes('可能已交接')&&changes===0}",png),'removed control after handoff does not get second event')
 for change in ["i.parentElement.id='avatar'", "document.body.append(Object.assign(document.createElement('input'),{type:'password'}))", "i.accept='video/*'"]:
  page.set_content('<div><input type="file" id="search" accept="image/*"></div>');page.add_script_tag(content=func);page.evaluate("window.changes=0;const i=document.querySelector('input');i.addEventListener('input',()=>{"+change+"});i.addEventListener('change',()=>changes++)")
  ck(page.evaluate("async png=>{const out=await customUploadInput(location.href,'#search',png);return out.includes('可能已交接')&&changes===0}",png),'changed upload safety after input event refuses change '+change)
 b.close()
print('TOTAL',n,'PASS; actual offline DOM, simulated Chrome extension APIs')
