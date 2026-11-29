from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; n=0

def ck(ok,name):
 global n
 assert ok,name
 n+=1;print('PASS',n,name,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(4000)
 page.set_content('<input id="learnerImageEvidenceFile" type="file"><p id="learnerImageEvidenceStatus"></p>')
 for f in ['gallery-quality.js','gallery-hd-rules.js','export-names.js']: page.add_script_tag(content=(root/f).read_text())
 page.evaluate('''()=>{window.$=s=>document.querySelector(s);window.pageUrl='https://design.example/p/123';window.ref={resultId:'one',url:'https://cdn.example/thumb.png',sourcePage:pageUrl};window.state={taskId:'task1',selected:new Set(['one']),images:[ref],running:false};window.resultSelectionId=x=>x.resultId;window.getChosenMaxUrlImage=()=>state.images.find(x=>state.selected.has(x.resultId));window.imageOrigin=u=>new URL(u).origin+'/*';window.localHdBusy=false;window.pixelBusy=false;window.highResolutionVerificationRunning=false;window.highResolutionCardVerificationRunning=false;window.visualAnalysisInProgress=false;window.localHdCache=null;window.reads=[];window.asks=0;window.chrome={permissions:{request:async()=>{asks++;return true}}};window.localHdDescriptor=async u=>{reads.push(u);return u===ref.url?{width:600,height:400,features:{}}:{width:3000,height:2000,features:{}}};window.localHdDimensions=async()=>({width:3000,height:2000});window.JingSouVisualScore={similarity:()=>({visual:99,shape:99,color:99,spatial:99})};window.pack=JingSouGalleryQuality.learnerImageEvidence(pageUrl,{status:'image-observed',url:'https://cdn.example/full.png',width:3000,height:2000});}''')
 src=(root/'gallery.js').read_text();page.add_script_tag(content=src[src.index('let learnerImageImportGeneration='):src.index('function showLocalHdBatch(')])
 def send(pack='pack'):
  page.evaluate(f'''()=>document.querySelector('#learnerImageEvidenceFile').onchange({{target:{{value:'fixture',files:[{{size:1000,text:async()=>JSON.stringify({pack})}}]}}}})''')
 send();ck(page.locator('#localHdDialog').is_visible() and page.evaluate('asks===0&&reads.length===0'),'import creates existing comparison dialog without network')
 page.get_by_role('button',name='比较本图全部高清候选').click();page.wait_for_function('document.querySelector("#localHdDialog").textContent.includes("较大且近似（非原图认证）")');ck(page.evaluate('asks===1&&reads.length===2&&state.images.length===1&&!ref.originalVerified'),'explicit comparison reads reference and candidate, no task mutation')
 page.get_by_role('button',name='关闭',exact=True).click();send('({...pack,sourcePage:"https://design.example/p/124"})');ck('未交接' in page.locator('#learnerImageEvidenceStatus').inner_text() and page.locator('#localHdDialog').count()==0,'other detail page refuses handoff')
 send('({...pack,originalVerified:true})');ck('未交接' in page.locator('#learnerImageEvidenceStatus').inner_text(),'forged proof rejected')
 page.evaluate('''()=>{window.finish=null;window.inflight=document.querySelector('#learnerImageEvidenceFile').onchange({target:{value:'x',files:[{size:1000,text:()=>new Promise(resolve=>finish=resolve)}]}});state.taskId='other';finish(JSON.stringify(pack));}''');page.evaluate('inflight');ck('已变化' in page.locator('#learnerImageEvidenceStatus').inner_text(),'task changed during file read')
 page.evaluate("state.taskId='task1'");send();page.evaluate("state.selected.clear()");page.get_by_role('button',name='比较本图全部高清候选').click();ck(page.evaluate('asks===1&&reads.length===2'),'changed selection before comparison blocks permission and reads');page.get_by_role('button',name='关闭',exact=True).click()
 # Actual learner export handler with real semantic filename function; no browser page navigation.
 page.set_content('<button id="exportMarkedImage">导出</button>');page.evaluate('''()=>{window.target={url:pageUrl};window.liveMarker=async()=>({x:{status:'image-observed',url:pack.url,width:3000,height:2000}});window.run=f=>f();window.confirm=()=>true;window.say=s=>window.message=s;window.$=id=>document.getElementById(id);window.chrome.runtime={getManifest:()=>({version:'4.0.0.24'})};window.savedName='';HTMLAnchorElement.prototype.click=function(){savedName=this.download};}''')
 src=(root/'resource/learner.js').read_text();page.add_script_tag(content=src[src.index("if($('exportMarkedImage'))"):src.index('\nfunction applyDraft(d)')]);page.click('#exportMarkedImage');page.wait_for_function('savedName.length>0');ck(page.evaluate('savedName.startsWith("镜搜-学习器图片观察证据-V4.0.0.24-")&&savedName.endsWith(".json")'),'actual learner handler exports semantic filename')
 b.close()
print('TOTAL',n,'PASS; actual offline DOM, mocked permission and pixel loader, no live website')
