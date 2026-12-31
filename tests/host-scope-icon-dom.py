from pathlib import Path
import re, json, hashlib, zipfile
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];s=(root/'gallery.js').read_text();n=0

def ck(ok,label):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)
def extract(a,b):return s[s.index(a):s.index(b,s.index(a))]
markup=re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',(root/'gallery.html').read_text(),flags=re.S|re.I)
ids=['localHdRules','checkPixelDuplicates','resetPixelEvidence','calculateVisual','verifyHighResolution','indexPublisherPages']
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);g=browser.new_page();g.route('**/*',lambda r:r.abort());g.set_content(markup);errors=[];g.on('pageerror',lambda e:errors.append(str(e)))
 g.add_script_tag(content='''const $=s=>document.querySelector(s);const state={taskId:'T',running:false,images:[{resultId:'a',url:'https://a.example/1',engineId:'google-lens'},{resultId:'b',url:'https://b.example/2',engineId:'bing-visual'},{resultId:'c',url:'https://c.example/3',engineId:'yandex-tr'}],selected:new Set(['a','c']),visible:[{resultId:'a'}],engineStatuses:{'google-lens':{status:'done'},'bing-visual':{status:'failed'},'yandex-tr':{status:'partial'},'google-lens-jp':{status:'pending'},'pinterest-lens':{status:'idle'}},activeEngineId:'bing-visual'};const resultSelectionId=x=>x.resultId;window.calls=[];const pixelRecords=new Map([['a',{}],['b',{}],['c',{}]]);let pixelEpoch=0;function render(){}function showLocalHdBatch(x){calls.push(['hd',x.map(i=>i.resultId)])}function checkPixelDuplicates(x){calls.push(['pixel',x.map(i=>i.resultId)])}function calculateVisualSimilarity(x){calls.push(['visual',x.map(i=>i.resultId)])}function verifyHighResolutionSelection(x,scope){calls.push(['res',x.map(i=>i.resultId),scope])}function indexPublisherPages(_u,x){calls.push(['index',x.map(i=>i.resultId)])}'''+extract('function galleryActionImages(','async function init()')+extract('function invalidatePixelEvidence(','async function checkPixelDuplicates('))
 # Five core actions plus three search actions form exactly eight visible primary controls; detailed evidence actions stay in maintenance.
 ck(g.locator('.source-actions > button').count()==5,'exactly five core gallery actions')
 ck(g.locator('.source-search-actions > button').count()==3 and g.locator('.source-actions > button,.source-search-actions > button').count()==8,'exactly eight primary gallery actions across both groups')
 ck(g.locator('#searchMaxUrl').count()==0,'redundant toolbar link-to-MaxURL action is removed')
 ck(g.locator('#galleryEvidenceMaintenance #resetPixelEvidence').count()==1 and g.locator('.source-actions #resetPixelEvidence').count()==0,'evidence clearing is outside primary toolbar')
 ck(g.locator('#galleryEvidenceMaintenance #indexPublisherPages').count()==1 and g.locator('#galleryEvidenceMaintenance #checkPixelDuplicates').count()==1,'source and pixel evidence remain under verification records')
 ck(g.locator('#verifySavedFileAction').count()==1 and g.locator('#verifySavedFile').get_attribute('type')=='file','integrity action is backed by local-file verification input')
 # Actual registered click and contextmenu handlers from init, no custom replacement handlers.
 ck(g.locator('#galleryEvidenceMaintenance').evaluate("(el) => !el.open"),'evidence panel starts closed')
 g.evaluate("window.filePickerClicks=0;document.querySelector('#verifySavedFile').addEventListener('click',()=>filePickerClicks++)")
 g.add_script_tag(content='\n'.join(line.strip() for line in s.splitlines() if 'openGalleryEvidenceMaintenance' in line or 'verifySavedFileAction' in line))
 g.locator('#openGalleryEvidenceMaintenance').click();ck(g.locator('#galleryEvidenceMaintenance').evaluate("(el) => el.open"),'verification records action opens evidence panel')
 g.locator('#verifySavedFileAction').click();ck(g.evaluate('filePickerClicks===1&&document.querySelector("#downloadDetails").open'),'integrity action opens the local-file verifier without upload')
 g.add_script_tag(content='\n'.join(line.strip() for line in s.splitlines() if any(f'bindGalleryScope("{i}"' in line for i in ids)))
 for id in ids:
  if id=='resetPixelEvidence':continue
  g.locator('#'+id).click();ck(g.evaluate("calls.at(-1)[1].join(',')==='a,c'"),id+' left selected including offscreen')
  g.locator('#'+id).click(button='right');ck(g.evaluate("calls.at(-1)[1].join(',')==='a,b,c'"),id+' right all ignores filter and page')
 g.locator('#galleryEvidenceMaintenance').evaluate("(el) => { el.open = true; }")
 g.locator('#resetPixelEvidence').click();ck(g.evaluate("[...pixelRecords.keys()].join(',')==='b'"),'clear left retains unselected pixel evidence')
 g.locator('#resetPixelEvidence').click(button='right');ck(g.evaluate('pixelRecords.size===0'),'clear right clears entire gallery evidence')
 g.locator('#galleryEvidenceMaintenance').evaluate("(el) => { el.open = true; }")
 g.evaluate('state.selected.clear();window.previous=calls.length;');
 for id in ids:g.locator('#'+id).click()
 ck(g.evaluate('calls.length===previous'),'zero selection no implicit all operation')
 g.evaluate("document.querySelector('#calculateVisual').disabled=true;window.previous=calls.length;document.querySelector('#calculateVisual').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));")
 ck(g.evaluate('calls.length===previous'),'disabled right action blocked')
 g.add_script_tag(content=extract('function normalizeGalleryTaskCategory(','function inferEngineCategory('))
 g.add_script_tag(content=(root/'engines.js').read_text());g.add_script_tag(content='''window.chrome={runtime:{connect(){const handlers={message:[],disconnect:[]};const port={onMessage:{addListener(f){handlers.message.push(f)}},onDisconnect:{addListener(f){handlers.disconnect.push(f)}},postMessage(m){if(m.type==='start'){calls.push(['continue',m.engineId,m.taskId]);if(window.pausePort){window.portRelease=()=>handlers.message.forEach(f=>f({ok:true,count:1,added:1,pages:1}));}else queueMicrotask(()=>handlers.message.forEach(f=>f({ok:true,count:1,added:1,pages:1})));}if(m.type==='stop'){calls.push(['stop']);queueMicrotask(()=>handlers.message.forEach(f=>f({ok:true,count:0,added:0,pages:0,stopped:true})));}},disconnect(){handlers.disconnect.forEach(f=>f())}};return port;}}};'''+extract('let continuationPort = null;','// Retry uses the original group'))
 g.add_script_tag(content='\n'.join(line.strip() for line in s.splitlines() if '$("#continueEngineResults").addEventListener' in line))
 g.evaluate('calls.length=0');g.locator('#continueEngineResults').click();g.wait_for_function("calls.length===1&&continuationPort===null");ck(g.evaluate("JSON.stringify(calls)==='[[\"continue\",\"bing-visual\",\"T\"]]'"),'left only active engine')
 g.evaluate('calls.length=0');g.locator('#continueEngineResults').click(button='right');g.wait_for_function('continuationBatch===null&&calls.length===3');ck(g.evaluate("calls.map(x=>x[1]).join(',')==='google-lens,bing-visual,yandex-tr'"),'right all actual task engines including failed, excludes pending/idle/installed')
 g.evaluate('calls.length=0;window.pausePort=true');g.locator('#continueEngineResults').click(button='right');g.wait_for_function('continuationPort!==null');g.locator('#continueEngineResults').click();g.wait_for_function('continuationBatch===null');ck(g.evaluate("calls.length===2&&calls[0][0]==='continue'&&calls[1][0]==='stop'"),'stop cancels whole batch, no next engine')
 g.evaluate('calls.length=0;window.pausePort=false;state.running=true');g.locator('#continueEngineResults').click(button='right');ck(g.evaluate('calls.length===0'),'running search prevents overlapping bulk continuation')
 g.evaluate("state.running=false;state.activeEngineId='';calls.length=0");g.locator('#continueEngineResults').click();ck(g.evaluate('calls.length===0'),'no selected engine no accidental continuation')
 ck(not errors,'no browser errors');g.close()
 # Actual HD batch dialog with real local rules, mocked explicit probe API.
 g=browser.new_page();g.route('**/*',lambda r:r.abort());g.set_content(markup);errors=[];g.on('pageerror',lambda e:errors.append(str(e)))
 for f in ['resource/identity.js','gallery-quality.js','gallery-hd-rules.js']:g.add_script_tag(content=(root/f).read_text())
 g.add_script_tag(content='''const $=s=>document.querySelector(s);let localHdBusy=false,localHdCache=null,pixelBusy=false,highResolutionVerificationRunning=false,highResolutionCardVerificationRunning=false,visualAnalysisInProgress=false;const state={taskId:'T',running:false,images:[],selected:new Set()};const resultSelectionId=x=>x.resultId;const getImageSourcePage=x=>x.sourcePage||"";let requests=0;window.chrome={permissions:{request:async()=>{requests++;return true}}};const imageOrigin=()=>"https://i.pinimg.com/*";const pixelDescriptor=async(u,f)=>f({width:3000,height:2000});'''+extract('function isImageHttpUrl(','let feedbackDraft=null;')+extract('function galleryActionImages(','async function init()')+next(l for l in s.splitlines() if 'bindGalleryScope("localHdRules"' in l))
 g.evaluate("state.images=Array.from({length:25},(_,i)=>({resultId:String(i),title:'image '+i,url:i%2?'https://example.org/x'+i+'.jpg':'https://i.pinimg.com/236x/ab/cd/ef/abcdefabcdefabcdefabcdefabcdefab.jpg'}));state.selected=new Set(['0','24']);")
 g.locator('#localHdRules').click();ck('2 张' in g.locator('#localHdBatchDialog h3').inner_text(),'HD left multiple selected')
 g.locator('#localHdBatchDialog button').filter(has_text=re.compile('^关闭$')).click();g.locator('#localHdRules').click(button='right');ck('25 张' in g.locator('#localHdBatchDialog h3').inner_text() and '10/20' in g.locator('#localHdBatchDialog').inner_text() and '全图库 25 张' in g.locator('#localHdBatchDialog').inner_text(),'HD right local rule generation across all 25')
 g.get_by_role('button',name='下一页',exact=True).click();ck('2/2' in g.locator('#localHdBatchDialog').inner_text() and g.locator('#localHdBatchDialog .hd-cards article button').filter(has_text=re.compile(r'^查看')).count()==5,'HD bounded page displays last five')
 g.get_by_role('button',name='查看 4 个候选',exact=True).first.click()
 candidate_links=g.locator('#localHdDialog a').count();permission_requests=g.evaluate('requests');dialog_count=g.locator('#localHdDialog').count();dialog_text=g.locator('#localHdDialog').inner_text() if dialog_count else ''
 print('HD_DETAILS_DIAGNOSTIC',candidate_links,permission_requests,dialog_count,errors,dialog_text[:500],flush=True)
 ck(not errors,'HD detail dialog has no browser errors: '+repr(errors))
 ck(dialog_count==1 and candidate_links==4 and permission_requests==0,f'HD details no silent network (dialog={dialog_count}, links={candidate_links}, permission_requests={permission_requests})')
 g.get_by_role('button',name='关闭',exact=True).click();g.wait_for_function("document.querySelector('#localHdBatchDialog')?.open");ck('2/2' in g.locator('#localHdBatchDialog').inner_text(),'HD close detail restores batch page')
 browser.close()
print('TOTAL',n,'PASS; real Chromium events and local rules; mock extension APIs; not provider/native test')
