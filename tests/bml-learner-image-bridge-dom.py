import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; n=0
version=json.loads((root/'manifest.json').read_text(encoding='utf-8'))['version']
assert version, 'manifest version must be present'

def ck(ok,name):
 global n
 assert ok,name
 n+=1;print('PASS',n,name,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(4000)
 page.set_content('<input id="learnerImageEvidenceFile" type="file"><p id="learnerImageEvidenceStatus"></p>')
 for f in ['resource/identity.js','gallery-quality.js','gallery-hd-rules.js','export-names.js']: page.add_script_tag(content=(root/f).read_text())
 page.evaluate('''()=>{window.$=s=>document.querySelector(s);window.pageUrl='https://design.example/p/123';window.ref={resultId:'one',engineId:'bing',url:'https://cdn.example/thumb.png',sourcePage:pageUrl};window.state={taskId:'task1',taskCreatedAt:100,selected:new Set(['one']),images:[ref],running:false};window.resultSelectionId=x=>x.resultId;window.getChosenMaxUrlImage=()=>state.images.find(x=>state.selected.has(x.resultId));window.imageOrigin=u=>new URL(u).origin+'/*';window.localHdBusy=false;window.pixelBusy=false;window.highResolutionVerificationRunning=false;window.highResolutionCardVerificationRunning=false;window.visualAnalysisInProgress=false;window.localHdCache=null;window.reads=[];window.asks=0;window.chrome={permissions:{request:async()=>{asks++;return true}}};window.localHdDescriptor=async u=>{reads.push(u);return u===ref.url?{width:600,height:400,features:{}}:{width:3000,height:2000,features:{}}};window.localHdDimensions=async()=>({width:3000,height:2000});Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(k,f)=>f()}});window.render=()=>{};window.saved={'galleryTask:task1':{taskId:'task1',createdAt:100,images:[ref]}};window.writes=0;window.drop=false;chrome.storage={local:{get:async k=>({[k]:structuredClone(saved[k])}),set:async o=>{writes++;if(!drop)Object.assign(saved,structuredClone(o));}}};window.JingSouVisualScore={similarity:()=>({visual:99,shape:99,color:99,spatial:99})};window.pack=JingSouGalleryQuality.learnerImageEvidence(pageUrl,{status:'image-observed',url:'https://cdn.example/full.png',width:3000,height:2000});}''')
 src=(root/'gallery.js').read_text();page.add_script_tag(content=src[src.index('let learnerImageImportGeneration='):src.index('function showLocalHdBatch(')])
 def send(pack='pack'):
  page.evaluate(f'''()=>document.querySelector('#learnerImageEvidenceFile').onchange({{target:{{value:'fixture',files:[{{size:1000,text:async()=>JSON.stringify({pack})}}]}}}})''')
 send();ck(page.locator('#localHdDialog').is_visible() and page.evaluate('asks===0&&reads.length===0'),'import creates existing comparison dialog without network')
 page.get_by_role('button',name='比较本图全部高清候选').click();page.wait_for_function('document.querySelector("#localHdDialog").textContent.includes("较大且近似（非原图认证）")');ck(page.evaluate('asks===1&&reads.length===2&&state.images.length===1&&!ref.originalVerified'),'explicit comparison reads reference and candidate without original promotion')
 ck(page.evaluate('writes===1&&saved["galleryTask:task1"].images[0].learnerComparisons.length===1&&!saved["galleryTask:task1"].images[0].originalVerified'),'comparison saved and read back');page.get_by_role('button',name='关闭',exact=True).click();page.locator('#localHdDialog').wait_for(state='detached');send();ck('历史比较回执' in page.locator('#localHdDialog').inner_text(),'reopened dialog shows persisted receipt');page.get_by_role('button',name='关闭',exact=True).click();page.locator('#localHdDialog').wait_for(state='detached');send('({...pack,sourcePage:"https://design.example/p/124"})');ck('未交接' in page.locator('#learnerImageEvidenceStatus').inner_text() and page.locator('#localHdDialog').count()==0,'other detail page refuses handoff')
 send('({...pack,originalVerified:true})');ck('未交接' in page.locator('#learnerImageEvidenceStatus').inner_text(),'forged proof rejected')
 page.evaluate('''()=>{window.finish=null;window.inflight=document.querySelector('#learnerImageEvidenceFile').onchange({target:{value:'x',files:[{size:1000,text:()=>new Promise(resolve=>finish=resolve)}]}});state.taskId='other';finish(JSON.stringify(pack));}''');page.evaluate('inflight');ck('已变化' in page.locator('#learnerImageEvidenceStatus').inner_text(),'task changed during file read')
 page.evaluate("state.taskId='task1'");send();page.evaluate("state.selected.clear()");page.get_by_role('button',name='比较本图全部高清候选').click();ck(page.evaluate('asks===1&&reads.length===2'),'changed selection before comparison blocks permission and reads');page.get_by_role('button',name='关闭',exact=True).click()
 # Actual learner export handler with real semantic filename function; no browser page navigation.
 page.set_content('<button id="exportMarkedImage">导出</button>');page.evaluate('document.documentElement.dataset.extensionVersion='+json.dumps(version));page.evaluate('''()=>{window.target={url:pageUrl};window.liveMarker=async()=>({x:{status:'image-observed',url:pack.url,width:3000,height:2000}});window.run=f=>f();window.confirm=()=>true;window.say=s=>window.message=s;window.$=id=>document.getElementById(id);window.chrome.runtime={getManifest:()=>({version:document.documentElement.dataset.extensionVersion})};window.savedName='';HTMLAnchorElement.prototype.click=function(){savedName=this.download};}''')
 src=(root/'resource/learner.js').read_text();page.add_script_tag(content=src[src.index("if($('exportMarkedImage'))"):src.index('\nfunction applyDraft(d)')]);page.click('#exportMarkedImage');page.wait_for_function('savedName.length>0');ck(page.evaluate('savedName.startsWith("镜搜-学习器图片观察证据-V'+version+'-")&&savedName.endsWith(".json")'),'actual learner handler exports semantic filename for manifest '+version)
 # Gallery click uses the saved task and opens the learner with an opaque reference.
 page.set_content('<button id="learnSelectedGalleryImage">学习</button><p id="galleryLearningStatus"></p>')
 page.add_script_tag(content=(root/'visual-v4/image-candidate-handoff.js').read_text())
 page.evaluate("""()=>{window.$=s=>document.querySelector(s);state.selected.add('one');
  if(!crypto.randomUUID)Object.defineProperty(crypto,'randomUUID',{value:()=> '01234567-0123-4123-8123-012345678901'});
  window.sessionRows={};chrome.storage.session={get:async k=>({[k]:structuredClone(sessionRows[k])}),set:async v=>Object.assign(sessionRows,structuredClone(v))};
  chrome.runtime.getURL=p=>'chrome-extension://test/'+p;
  window.opened=[];chrome.tabs={create:async({url})=>{opened.push(url);return {id:12}}};
 }""")
 src=(root/'gallery.js').read_text()
 page.add_script_tag(content=src[src.index('$("#learnSelectedGalleryImage").onclick='):src.index('// Imported evidence joins')])
 page.click('#learnSelectedGalleryImage')
 page.wait_for_function("!document.querySelector('#learnSelectedGalleryImage').disabled")
 assert page.evaluate('opened.length===1'),page.locator('#galleryLearningStatus').inner_text()
 ck(page.evaluate("""async()=>{const url=new URL(opened[0]),token=url.searchParams.get('gallerySelection');
  const row=await JingSouImageCandidateHandoff.readGallerySelection(chrome.storage.session,token);
  return url.pathname==='/resource/learner.html'&&url.searchParams.size===1&&row.taskId==='task1'&&row.resultId==='one'&&row.engineId==='bing';
 }"""),'gallery opens the learner with saved task, engine and result behind an opaque reference')
 page.evaluate("""()=>{saved['galleryTask:task1'].images[0].engineId='other'}""")
 page.click('#learnSelectedGalleryImage')
 page.wait_for_function("document.querySelector('#galleryLearningStatus').textContent.includes('变化')")
 ck(page.evaluate('opened.length===1'),'stale engine identity prevents another learner handoff')
 page.evaluate("""()=>{saved['galleryTask:task1'].images[0].engineId='bing';saved['galleryTask:task1'].images[0].sourcePage='https://design.example/p/999'}""")
 page.click('#learnSelectedGalleryImage')
 page.wait_for_function("document.querySelector('#galleryLearningStatus').textContent.length>0")
 ck(page.evaluate('opened.length===1'),'changed publisher source URL blocks gallery-to-learner handoff')
 page.evaluate("""()=>{saved['galleryTask:task1'].images[0].sourcePage=pageUrl;saved['galleryTask:task1'].images[0].url='https://cdn.example/changed.png'}""")
 page.click('#learnSelectedGalleryImage')
 page.wait_for_function("document.querySelector('#galleryLearningStatus').textContent.length>0")
 ck(page.evaluate('opened.length===1'),'changed preview image URL blocks gallery-to-learner handoff')
 page.evaluate("""()=>{saved['galleryTask:task1'].images[0].url=ref.url;saved['galleryTask:task1'].createdAt=101}""")
 page.click('#learnSelectedGalleryImage')
 page.wait_for_function("document.querySelector('#galleryLearningStatus').textContent.length>0")
 ck(page.evaluate('opened.length===1'),'changed task creation identity blocks gallery-to-learner handoff')
 b.close()
print('TOTAL',n,'PASS; actual offline DOM, mocked permission and pixel loader, no live website')
