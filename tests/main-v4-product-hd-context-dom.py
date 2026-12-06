"""Actual HD batch DOM navigation and drill-down, mocked image/network transport."""
from pathlib import Path
import base64, hashlib, os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
src=Path(os.environ.get('GALLERY_SOURCE',root/'gallery.js')).read_text();script=src[src.index('function showLocalHdBatch('):src.index('function searchLocalHdSelected(')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(4000);page.route('**/*',lambda r:r.abort());page.set_content('<body></body>')
 for f in ['resource/identity.js','gallery-quality.js','gallery-hd-rules.js']:page.add_script_tag(content=(root/f).read_text())
 page.evaluate('''()=>{window.localHdBusy=window.pixelBusy=window.highResolutionVerificationRunning=window.highResolutionCardVerificationRunning=window.visualAnalysisInProgress=false;window.imageOrigin=u=>new URL(u).origin+'/*';window.opened=[];window.showLocalHdRules=image=>{opened.push(structuredClone(image));};window.reset=()=>{document.querySelector('#localHdBatchDialog')?.remove();opened=[];window.state={taskId:'T',taskCreatedAt:1,running:false,images:Array.from({length:21},(_,i)=>({resultId:'r'+i,engineId:'e',url:'https://cdn.example/p'+i+'.png',originalUrl:'https://cdn.example/full'+i+'.png',sourcePage:'https://site.example/item/'+i}))};};reset();}''')
 page.add_script_tag(content=script)
 def init():page.evaluate('reset();showLocalHdBatch(state.images)')
 def open_card():page.locator('#localHdBatchDialog article button').first.click()
 init();open_card();assert page.evaluate("opened.length===1&&opened[0].resultId==='r0'")
 print('PASS exact current card opens existing single-image comparison',flush=True)
 init();page.evaluate("state.taskCreatedAt++");open_card();assert page.evaluate('opened.length===0')
 page.get_by_role('button',name='下一页').click();assert page.locator('#localHdBatchDialog article').count()==20
 print('PASS same task ID changed generation blocks drill-down and pagination',flush=True)
 init();page.evaluate("state.images=[{...state.images[0],url:'https://cdn.example/replaced.png'},...state.images.slice(1)]");open_card();assert page.evaluate('opened.length===0')
 print('PASS changed card does not open a new dialog with stale identity',flush=True)
 init();page.evaluate("state.images=[{...state.images[0],sourceText:'metadata only'},...state.images.slice(1)]");open_card();assert page.evaluate("opened.length===1&&opened[0].sourceText==='metadata only'")
 print('PASS metadata-only replacement uses fresh card object',flush=True)
 # Exercise the real quick-filter state functions with browser DOM controls.
 page.set_content('<div id="quickFilters"><button data-filter="all">全部</button><button data-filter="large">高清大图</button></div>')
 quick=src[src.index('function syncGalleryQuickFilterButtons()'):src.index('function render() {')]
 page.evaluate("window.state={selectedOnly:true,quickFilter:'large'};window.renderCount=0;window.render=()=>{renderCount++;};void 0")
 page.add_script_tag(content=quick)
 page.evaluate('syncGalleryQuickFilterButtons()')
 assert page.evaluate('renderCount===0'), 'render stub must not run during fixture setup'
 assert not page.locator('[data-filter="large"]').evaluate("e=>e.classList.contains('active')")
 page.evaluate("applyGalleryQuickFilter('large')")
 assert page.locator('[data-filter="large"]').evaluate("e=>e.classList.contains('active')")
 assert page.evaluate('!state.selectedOnly && renderCount===1')
 print('PASS selected view suspends quick-filter highlight and selecting a filter exits selected view',flush=True)
 # The real stylesheet must preserve the HTML hidden contract even though
 # .empty-state declares display:grid for the visible state.
 page.set_content('<div id="emptyState" class="empty-state" hidden><b>Empty</b><span>Filtered</span></div>')
 page.add_style_tag(content=(root/'gallery.css').read_text())
 assert page.locator('#emptyState').evaluate("e=>e.hidden && getComputedStyle(e).display==='none'"), 'hidden empty-state must compute to display:none'
 page.locator('#emptyState').evaluate("e=>e.hidden=false")
 assert page.locator('#emptyState').evaluate("e=>!e.hidden && getComputedStyle(e).display==='grid'"), 'visible empty-state must retain its grid layout'
 print('PASS actual gallery stylesheet honors hidden=true and visible grid state',flush=True)
 # Real Chromium image load and error events with known local image payloads.
 page.set_content('<main id="fixture"></main>')
 images=page.evaluate("""() => {
   const preview=new OffscreenCanvas(32,32),original=new OffscreenCanvas(2400,1800);
   const encode=async canvas=>{
     canvas.getContext('2d').fillRect(0,0,canvas.width,canvas.height);
     const bytes=new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
     return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
   };
   return Promise.all([encode(preview),encode(original)]);
 }""")
 preview_url='https://fixture.example/preview.png'
 original_url='https://fixture.example/original.png'
 preview_bytes,original_bytes=map(base64.b64decode,images)
 page.route(preview_url,lambda route: route.fulfill(content_type='image/png',body=preview_bytes))
 page.route(original_url,lambda route: route.fulfill(content_type='image/png',body=original_bytes))
 failed_original_url='https://fixture.example/unavailable.png'
 sources=src[src.index('function galleryCardImageSources('):src.index('function makeCard(')]
 start=src.index('  const imageSources=galleryCardImageSources(image);',src.index('function makeCard('))
 end=src.index('  img.addEventListener("click",',start)
 policy=src[src.index('function previewFetchPolicy('):src.index('\ninit();')]
 page.add_script_tag(content=policy+sources+'''
 window.mountSizeFixture=(raw,quickFilter)=>{
   const fixture=document.querySelector('#fixture'),img=document.createElement('img');
   const size=document.createElement('span'),badge=document.createElement('span'),card=fixture;
   size.id='observed-size';fixture.replaceChildren(img,size,badge);
   window.state={taskId:'fixture',taskCreatedAt:1,images:[raw],quickFilter};
   const image={...raw},cardTaskId=state.taskId,cardCreatedAt=1,fetchIndex=0;
   const virtualEnabled=true,reportFirstVisibleImageReady=()=>{},resolutionLevel=()=>'';
   const resultSelectionId=row=>row.resultId,render=()=>{};
   let dimensionsRenderTimer;
 '''+src[start:end]+'''
 };
 ''')
 row=dict(resultId='one',url=preview_url,width=1,height=1,originalUrl=original_url,
          verifiedOriginalUrl=original_url,originalVerified=True,originalWidth=2400,originalHeight=1800,
          originalByteEvidence=dict(byteLength=len(original_bytes),finalUrl=original_url,mimeType='image/png',
                                    method='fetched-bytes-sha256-v1',sha256=hashlib.sha256(original_bytes).hexdigest()))
 for mode,fallback,expected in [('all',False,32),('large',False,2400),('large',True,32)]:
  fixture=dict(row)
  if fallback:
   fixture.update(originalUrl=failed_original_url,verifiedOriginalUrl=failed_original_url,
                  originalByteEvidence=dict(row['originalByteEvidence'],finalUrl=failed_original_url))
  page.evaluate("([row,mode])=>mountSizeFixture(row,mode)",[fixture,mode])
  page.wait_for_function("width=>document.querySelector('#fixture img').naturalWidth===width",arg=expected)
  measured=page.evaluate("()=>({preview:state.images[0].width,original:state.images[0].originalWidth})")
  assert measured==dict(preview=1 if expected==2400 else 32,original=2400),measured
  if expected==2400: assert page.locator('#observed-size').inner_text()=='2400 × 1800 · 原图'
  if fallback: assert page.locator('#observed-size').inner_text()=='32 × 32 · 预览（原图加载失败）'
 print('PASS 005 real Chromium 32px preview / 2400px original / failed original fallback',flush=True)

 batch=src[src.index('function galleryActionImages('):src.index('async function init()')]
 page.add_script_tag(content=batch)
 page.evaluate("""() => {
   document.querySelector('#fixture').innerHTML='<button id="test-scope">操作</button>';
   window.$=selector=>document.querySelector(selector);
   window.resultSelectionId=row=>row.resultId;
   window.state={images:[{resultId:'shown'},{resultId:'hidden-selected'},{resultId:'other'}],
      visible:[{resultId:'shown'}],selected:new Set(['shown','hidden-selected'])};
   window.scopes=[];
   bindGalleryScope('test-scope',(scope,rows)=>scopes.push([scope,rows.map(row=>row.resultId)]));
 }""")
 page.locator('#test-scope').click()
 page.locator('#test-scope').click(button='right')
 assert page.evaluate('scopes')==[['selected',['shown','hidden-selected']],['all',['shown','hidden-selected','other']]]
 print('PASS 005 actual batch click handlers include hidden selected cards and keep all scope separate',flush=True)

 # Use the actual preparation message branch with an injected offline trace sink.
 for name in ['selected-image-preparer.js','diagnostic-bugchain.js']:
  page.add_script_tag(content=(root/name).read_text())
 worker=(root/'background.js').read_text()
 start=worker.index('  if (message.type === "prepareSelectedImageForUpload")')
 end=worker.index('  if(message?.type==="openManualVisualHandoff"',start)
 page.add_script_tag(content='''
 window.runPreparation=(dataUrl)=>new Promise(resolve=>{
  const message={type:'prepareSelectedImageForUpload',dataUrl,taskId:'offline-image-preparer-008',engineId:'gallery-selected'};
  const events=[];
  const recordBugTraceBatch=rows=>events.push(...rows.map(row=>JingSouBugChain.normalizeEvent(row)));
  const sendResponse=reply=>resolve({reply,events});
  const blobToDataUrl=blob=>new Promise((ok,error)=>{
   const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=error;reader.readAsDataURL(blob);
  });
 '''+worker[start:end]+'});')
 good=page.evaluate("data=>runPreparation('data:image/png;base64,'+data)",images[0])
 assert good['reply']['ok'] and good['reply']['dimensionsVerified'] is True
 assert good['events'][-1]['stage']=='SELECTED_IMAGE_PREPARED_INLINE'
 metrics=good['events'][-1]['metrics']
 assert [metrics[k] for k in ('sourceWidth','sourceHeight','uploadWidth','uploadHeight','dimensionsVerified')]==[32,32,32,32,1]
 corrupt=base64.b64encode(preview_bytes[:33]).decode()
 failed=page.evaluate("data=>runPreparation('data:image/png;base64,'+data)",corrupt)
 assert not failed['reply']['ok'] and failed['reply']['errorCode']=='SELECTED_IMAGE_DECODE_FAILED',failed
 assert failed['events'][-1]['stage']=='SELECTED_IMAGE_PREPARE_FAILED'
 assert 'dimensionsVerified' not in failed['events'][-1]['metrics']
 print('PASS 008 native image decode accepts valid PNG, rejects header-only PNG and emits matching diagnostics',flush=True)
 b.close()
print('TOTAL 9 browser interaction groups PASS; native Chromium, offline image fixtures and trace sink')
