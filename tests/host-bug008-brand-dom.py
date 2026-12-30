from pathlib import Path
import re,base64,os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];n=0

def ck(ok,label):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)

s=Path(os.environ.get('JINGSOU_GALLERY_SOURCE',root/'gallery.js')).read_text();html=(root/'gallery.html').read_text();markup=re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',html,flags=re.S|re.I)
code=s[s.index('function galleryRegionIdentity('):s.index('// Explicit opt-in: index')]+s[s.index('function uploadEvidenceLabel('):s.index('function handleViewerWheel(')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);g=b.new_page(viewport={'width':1440,'height':1000});g.route('**/*',lambda r:r.abort());errors=[];g.on('pageerror',lambda e:errors.append(str(e)))
 g.set_content(markup)
 for f in re.findall(r'<link[^>]*href="([^"?]+\.css)"',html):g.add_style_tag(content=(root/f).read_text())
 for f in ['engines.js','reverse-engine-order.js','reverse-brand-order.js','gallery-keyword-engine-selection.js']:g.add_script_tag(content=(root/f).read_text())
 g.add_script_tag(content='''const $=s=>document.querySelector(s);let engineClickTimer=null;const state={images:[],selected:new Set(),taskCreatedAt:100,sourceImage:'data:image/png;base64,AA==',searchValue:'fixture',running:false,engineCategory:'reverse',engineStatuses:{'google-lens':{status:'done'},'google-lens-jp':{status:'searching'},'bing-visual':{status:'failed'},'yandex-tr':{status:'pending'},'pinterest-lens':{status:'done'}},activeEngineId:'',taskId:'one'};window.actions=[];const settings={keywordGroups:['综合搜索','设计素材','AI视觉搜索','原图溯源'],keywordBuiltinGroups:{},hiddenEngineKeys:[]};for(const e of ENGINE_CATALOG){const brand=jingsouEngineBrand(e);if(['Google','Bing','Yandex'].includes(brand))settings.keywordBuiltinGroups[e.id]='综合搜索';if(brand==='Pinterest')settings.keywordBuiltinGroups[e.id]='设计素材';if(e.id==='lenso')settings.keywordBuiltinGroups[e.id]='AI视觉搜索';if(e.id==='tineye')settings.keywordBuiltinGroups[e.id]='原图溯源';}window.batchMessages=[];window.chrome={storage:{local:{get:async()=>structuredClone(settings)}},runtime:{sendMessage:async m=>{batchMessages.push(m);if(m.type==='focusGalleryEnginePage')return {ok:true,focused:false,busy:false};if(m.type==='openSearches')return {ok:true,count:m.engines.length};return {ok:true};}}};window.galleryEngineValue=async()=>state.sourceImage;window.asGalleryUploadEngine=(engine,value)=>({...engine,value});window.isCustomReverseEngine=()=>false;function renderReferencePreview(){}function render(){actions.push('render')}function openEnginePage(e){actions.push('open:'+e.id)}function retryEngine(e){actions.push('retry:'+e.id)}function collectExistingEngineFromGallery(e){actions.push('continue:'+e.id)}'''+code)
 # Load exact bundled assets as data URLs in this offline fixture only. Production keeps local extension paths.
 assets={str(f.relative_to(root)):'data:image/png;base64,'+base64.b64encode(f.read_bytes()).decode() for f in (root/'icons/engines').glob('*.png')}
 g.evaluate('(assets)=>{const original=jingsouEngineIcon;jingsouEngineIcon=e=>assets[original(e)]||"";}',assets)
 g.add_script_tag(content='''$("#engineStripMode").addEventListener("change",()=>void renderSourceConsole());$("#engineStripSearch").addEventListener("input",()=>void renderSourceConsole());$("#showAllEngines").addEventListener("click",()=>{state.activeEngineId="";updateEngineFilter();render()});$("#selectAllEngineGroups").addEventListener("click",()=>changeEngineGroupSelection("all"));$("#invertEngineGroups").addEventListener("click",()=>changeEngineGroupSelection("invert"));$("#clearEngineGroups").addEventListener("click",()=>changeEngineGroupSelection("clear"));$("#batchSearchEngineGroups").addEventListener("click",()=>void openSelectedEngineGroups());''')
 g.evaluate('renderSourceConsole()')
 g.wait_for_function("document.querySelectorAll('#engineStrip [data-engine-id]').length===ENGINE_CATALOG.filter(e=>e.category==='reverse'&&!e.legacyAliasOf).length")
 group_checks=g.locator('#engineStrip .engine-folder-row > button[data-engine-group-select][role=checkbox]')
 group_total=group_checks.count()
 ck(g.locator('#engineGroupBatchControls').is_visible() and group_total>0 and group_checks.first.is_visible() and g.locator('#engineStrip details.engine-folder:not([open])').count()>0,'collapsed site groups expose visible batch checkboxes without expanding')
 g.locator('#selectAllEngineGroups').click();ck(g.locator('#engineStrip [data-engine-group-select][aria-checked="true"]').count()==group_total,'select all targets every currently visible site group')
 g.locator('#clearEngineGroups').click();ck(g.locator('#engineStrip [data-engine-group-select][aria-checked="true"]').count()==0 and g.locator('#batchSearchEngineGroups').is_disabled(),'clear removes all selected groups and disables batch search')
 g.locator('#invertEngineGroups').click();ck(g.locator('#engineStrip [data-engine-group-select][aria-checked="true"]').count()==group_total,'invert selects all when the current visible selection is empty')
 g.locator('#clearEngineGroups').click();open_before=g.locator('#engineStrip details.engine-folder[open]').count();group_checks.nth(0).click();group_checks.nth(1).click()
 expected_engines=g.evaluate('Array.from(sourceConsoleGroupRows.entries()).filter(([key])=>sourceConsoleSelectedGroups.has(key)).reduce((n,[,items])=>n+items.length,0)')
 ck(g.locator('#batchSearchEngineGroups').is_enabled() and g.locator('#engineStrip details.engine-folder[open]').count()==open_before,'selecting groups does not expand their folders')
 g.locator('#batchSearchEngineGroups').click();g.wait_for_timeout(250)
 batch_debug=g.evaluate("({summary:document.querySelector('#summary')?.textContent,messageTypes:batchMessages.map(m=>m.type),taskId:state.taskId,createdAt:state.taskCreatedAt,running:state.running,sourceImage:!!state.sourceImage,searchValue:state.searchValue,selectedGroups:sourceConsoleSelectedGroups.size,groupRows:sourceConsoleGroupRows.size,selectedEngines:Array.from(sourceConsoleGroupRows.entries()).filter(([key])=>sourceConsoleSelectedGroups.has(key)).reduce((n,[,items])=>n+items.length,0),galleryEngineValue:typeof galleryEngineValue,asGalleryUploadEngine:typeof asGalleryUploadEngine,isCustomReverseEngine:typeof isCustomReverseEngine})")
 print("GALLERY_BATCH_DEBUG",batch_debug)
 g.wait_for_function("batchMessages.some(m=>m.type==='openSearches') && document.querySelector('#summary').textContent.includes('已打开或聚焦')",timeout=5000)
 batch_result=g.evaluate("(()=>{const ms=batchMessages.filter(m=>m.type==='openSearches');const ids=ms.flatMap(m=>m.engines.map(e=>e.id));return {messages:ms.length,engineCount:ids.length,unique: new Set(ids).size,taskIds:[...new Set(ms.map(m=>m.taskId))],groupTitles:[...new Set(ms.map(m=>m.groupTitle))]}})()")
 ck(batch_result['messages']>=1 and batch_result['engineCount']==expected_engines and batch_result['unique']==expected_engines and len(batch_result['taskIds'])==1 and len(batch_result['groupTitles'])==1,'selected groups dispatch one task with mode-bucketed messages and no duplicate engine IDs')
 g.locator('#clearEngineGroups').click()
 ck(g.locator('#engineStripMode').input_value()=='all' and g.locator('#engineStrip [data-engine-id]').count()==g.evaluate("ENGINE_CATALOG.filter(e=>e.category==='reverse'&&!e.legacyAliasOf).length"),'default mode exposes all visible reverse-search engines, excluding hidden legacy aliases')
 ck(g.locator('.engine-brand-card').count()>4,'default all mode includes engines outside the first search')
 g.locator('#engineStripMode').select_option('task');g.evaluate('renderSourceConsole()')
 g.wait_for_function("document.querySelectorAll('.engine-brand-card').length===4")
 section=g.locator('.engine-section');google=g.locator('.engine-brand-card').filter(has=g.locator('.engine-brand-name',has_text=re.compile('^Google$')))
 ck(google.locator('.engine-brand-count').inner_text()=='2 个入口' and google.locator('.engine-brand-status').inner_text()=='进行中 1 · 完成 1','live count and aggregate status')
 ck(g.locator('.engine-brand-panel:visible').count()==0,'default collapsed regional tiles')
 google.click();jp=g.locator('[data-engine-id="google-lens-jp"]');ck(jp.is_visible() and google.get_attribute('aria-expanded')=='true','brand card expands regional entries')
 jp.click();g.wait_for_function("state.activeEngineId==='google-lens-jp'");ck(google.evaluate("e=>e.classList.contains('selected-brand')") and jp.get_attribute('aria-pressed')=='true','actual region click filters, parent selected')
 jp.dblclick();g.wait_for_timeout(300);ck(g.evaluate("actions.includes('open:google-lens-jp')&&state.activeEngineId==='google-lens-jp'"),'double click opens without changing filter')
 jp.click(button='right');jp.click(modifiers=['Shift']);ck(g.evaluate("actions.includes('retry:google-lens-jp')&&actions.includes('continue:google-lens-jp')"),'right click retries; Shift click continues')
 google.click();g.evaluate('state.engineStatuses["google-lens-jp"]={status:"done"};renderSourceConsole()');ck(google.get_attribute('aria-expanded')=='false' and '完成 2' in google.inner_text() and google.evaluate("e=>e.classList.contains('selected-brand')"),'collapsed brand and selected status survive refresh')
 g.locator('#showAllEngines').click();ck(not google.evaluate("e=>e.classList.contains('selected-brand')"),'show all resets brand selection')
 g.locator('#engineStripMode').select_option('all');g.wait_for_function("document.querySelectorAll('#engineStrip [data-engine-id]').length===ENGINE_CATALOG.filter(e=>e.category==='reverse'&&!e.legacyAliasOf).length");ck(g.locator('.engine-brand-card').count()<g.locator('#engineStrip [data-engine-id]').count(),'all mode groups all visible reverse engines, excluding hidden legacy aliases')
 ck(google.locator('.engine-brand-count').inner_text()=='8 个入口','all mode Google eight regions')
 # Capture actual rendered sidebar, not conceptual mockup. Example groups are injected test settings.
 section.screenshot(path=os.environ.get('SCREENSHOT','/tmp/jingsou-brand-dom.png'))
 g.locator('#engineStripSearch').fill('日本');g.wait_for_function("document.querySelectorAll('#engineStrip [data-engine-id]').length===ENGINE_CATALOG.filter(e=>e.category==='reverse'&&e.name.includes('日本')).length");ck(g.locator('.engine-brand-panel:visible').count()>0 and jp.is_visible(),'search matches region and opens results')
 g.locator('#engineStripSearch').fill('不存在xyz');g.wait_for_function("!!document.querySelector('.engine-empty')");ck(g.locator('.engine-empty').is_visible(),'no match explicit empty state')
 g.locator('#engineStripSearch').fill('');g.wait_for_function("!!document.querySelector('.engine-brand-card')");ck(google.get_attribute('aria-expanded')=='false','clear search restores normal collapse state')
 g.evaluate("settings.keywordBuiltinGroups['google-jp-images']='设计素材';settings.keywordBuiltinGroups['google-lens-jp']='设计素材';renderSourceConsole()");ck(g.locator('details[data-folder="group:设计素材"] [data-engine-id="google-lens-jp"]').count()==1,'settings group assignment follows paired region')
 g.evaluate("settings.hiddenEngineKeys=[jingsouEngineVisibilityKey('google-lens-jp')];renderSourceConsole()");ck(jp.count()==0,'hidden engine remains hidden')
 g.locator('#engineStripMode').select_option('flat');g.wait_for_function("!document.querySelector('.engine-brand-card')");ck(g.locator('#engineStrip [data-engine-id]').count()==g.evaluate("ENGINE_CATALOG.filter(e=>e.category==='reverse'&&!e.legacyAliasOf&&!jingsouEngineHidden(e,settings.hiddenEngineKeys)).length"),'legacy flat mode retains visible entries')
 g.locator('#engineStripMode').select_option('brand');g.wait_for_function("!!document.querySelector('.engine-brand-card')");ck(g.locator('#engineStrip details').count()==0,'brand-only mode no group wrappers')
 g.evaluate("state.engineCategory='keyword';renderSourceConsole()");ck(g.locator('[data-engine-id="google-images"]').count()==1 and g.locator('[data-engine-id="google-lens"]').count()==0,'text task uses keyword/design catalog not reverse')
 g.evaluate("""()=>{state.taskId='bookmark-task';state.taskCreatedAt=100;state.activeEngineId='';state.images=[{engineId:'bookmark:a',engineName:'Saved A'},{engineId:'bookmark:b',engineName:'Saved B'}];state.engineStatuses={'bookmark:a':{name:'Saved A',status:'saved-results',count:1},'bookmark:b':{name:'Saved B',status:'saved-results',count:1},'bookmark:c':{name:'Failed C',status:'failed',count:0}};actions.length=0;}""");g.locator('#engineStripMode').select_option('task');g.evaluate('renderSourceConsole()')
 ck(g.locator('.saved-source-tile').count()==3 and g.locator('.saved-source-panel').is_visible(),'historical saved sources include zero-result site outside registry')
 saved=g.locator('[data-engine-id="bookmark:a"]');saved.click();ck(g.evaluate("state.activeEngineId==='bookmark:a'&&state.images.filter(i=>gallerySourceMatches(i,state)).length===1&&state.images.filter(i=>gallerySourceMatches(i,state))[0].engineId==='bookmark:a'"),'saved source click applies exact current image filter')
 saved.click(button='right');saved.dblclick();saved.click(modifiers=['Shift']);ck(g.evaluate("!actions.some(x=>/^(open|retry|continue):/.test(x))&&!state.engineCatalog.some(e=>e.id.startsWith('bookmark:'))"),'saved source cannot execute search or enter formal registry')
 g.evaluate("""()=>{state.activeEngineId='';const old=document.querySelector('[data-engine-id="bookmark:a"]');state.taskCreatedAt=200;old.click();}""");ck(g.evaluate("state.activeEngineId===''"),'old saved source button is fenced by task generation')
 g.evaluate('renderSourceConsole()');g.locator('[data-engine-id="bookmark:c"]').click();ck(g.evaluate("state.images.filter(i=>gallerySourceMatches(i,state)).length===0"),'failed source filter reports zero current images')
 g.locator('#engineStripSearch').fill('Saved B');ck(g.locator('.saved-source-tile').count()==1 and g.locator('[data-engine-id="bookmark:b"]').is_visible(),'saved source search matches visible site name');g.locator('#engineStripSearch').fill('')
 g.set_viewport_size({'width':820,'height':900});ck(g.locator('.engine-section').evaluate('e=>e.scrollWidth<=e.clientWidth+1'),'narrow sidebar no horizontal overflow')
 ck(not errors,'no page errors');b.close();print('TOTAL',n,'PASS; actual gallery DOM/CSS + production handlers, mocked extension storage/actions, no native extension or providers')
