from playwright.sync_api import sync_playwright
from pathlib import Path
import re,json,os
R=Path(os.environ.get('RUNTIME',str(Path(__file__).resolve().parents[2])));results=[]
def t(group,name,f):
 try:f();results.append({'group':group,'name':name,'status':'PASS'})
 except Exception as e:results.append({'group':group,'name':name,'status':'FAIL','detail':str(e)[:600]})
def eq(a,b):assert a==b,(a,b)
mock='''(seed)=>{if (!crypto.randomUUID) Object.defineProperty(crypto,"randomUUID",{value:()=>{const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=Array.from(b,x=>x.toString(16).padStart(2,"0")).join("");return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20)}});window.fixture=structuredClone(seed);window.messages=[];window.opened=[];window.events=[];window.confirm=()=>true;window.alert=(m)=>events.push(m);window.prompt=()=>"测试新组";window.onerror=(m)=>events.push(String(m));window.addEventListener("unhandledrejection",e=>events.push(String(e.reason)));Object.defineProperty(navigator,'locks',{value:{request:async(k,fn)=>fn()},configurable:true});let ls=[];let dl=[];let registered=[];window.chrome={storage:{local:{get:async k=>Object.fromEntries((Array.isArray(k)?k:typeof k==='string'?[k]:Object.keys(fixture)).map(n=>[n,structuredClone(fixture[n])])),set:async o=>{let ch={};for(let k in o){ch[k]={oldValue:fixture[k],newValue:structuredClone(o[k])};fixture[k]=structuredClone(o[k])}ls.forEach(f=>f(ch,'local'))},remove:async k=>{for(let n of [k].flat())delete fixture[n]}},onChanged:{addListener:f=>ls.push(f),removeListener:f=>ls=ls.filter(x=>x!==f)}},runtime:{getManifest:()=>({version:'2.0.0.3',version_name:'Alpha3'}),getURL:x=>'https://extension.example/'+x,openOptionsPage:async()=>opened.push('options'),sendMessage:async m=>{messages.push(structuredClone(m));return {ok:true,opened:true,taskId:'new-task',galleryTabId:123,count:1,engines:1}},connect:()=>({postMessage(){}})},permissions:{contains:async()=>false,request:async()=>true,remove:async()=>true},scripting:{getRegisteredContentScripts:async()=>registered,registerContentScripts:async v=>{registered=v},unregisterContentScripts:async()=>{registered=[]}},tabs:{create:async o=>{opened.push(o);return {id:1}},query:async()=>[{id:1,url:'https://example.org/'}]},downloads:{download:async o=>{messages.push({type:'download',...o});return 1},search:async()=>[{id:1,state:'complete',filename:'镜搜配置.json'}],onChanged:{addListener:f=>dl.push(f),removeListener:f=>dl=dl.filter(x=>x!==f)}},action:{openPopup:async()=>true}}}'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 def setup(name,seed,only=None):
  page=b.new_page();page.set_default_timeout(3000);page.route('**/*',lambda r:r.abort());src=(R/name).read_text();files=re.findall(r'<script\s+src="([^"]+)"[^>]*></script>',src);src=re.sub(r'<script\s+src="[^"]+"[^>]*></script>','',src);src=re.sub(r'<link[^>]*rel="stylesheet"[^>]*>','',src);page.set_content(src);page.evaluate(mock,seed)
  for f in files:
   if f.startswith('vendor/') or (only is not None and f not in only):continue
   page.add_script_tag(content=(R/f).read_text())
  page.evaluate("document.dispatchEvent(new Event('DOMContentLoaded'))");page.wait_for_timeout(100);return page
 def click(page,selector):page.evaluate('s=>document.querySelector(s).click()',selector)
 def change(page,selector,value):page.evaluate('([s,v])=>{let e=document.querySelector(s);e.value=v;e.dispatchEvent(new Event("change",{bubbles:true}))}',[selector,value])
 seed={'enabled':{'reverse':['google-lens','google-lens-jp','yandex-kz'],'keyword':['google-images','google-jp-images'],'design':['3d66']},'keywordGroups':['设计','空组'],'keywordBuiltinGroups':{'google-images':'设计'},'hiddenEngineKeys':['site:google:jp'],'searchHistory':[{'id':'old-history','taskId':'old-history','createdAt':1795599000000,'value':'old','engines':['google-lens'],'type':'reverse'}]}
 page=setup('popup.html',seed)
 t('popup','initialized without runtime errors',lambda:eq(page.evaluate('events'),[]))
 t('popup','reverse hidden JP and retained other region',lambda:eq(page.evaluate("[!!document.querySelector('#engineList input[value=google-lens-jp]'),!!document.querySelector('#engineList input[value=google-lens]')]"),[False,True]))
 def kw():
  click(page,'[data-tab=keyword]');eq(page.evaluate("!!document.querySelector('#engineList input[value=google-jp-images]')"),False);eq(page.evaluate("!!document.querySelector('#engineList input[value=google-images]')"),True)
 t('popup','keyword tab hidden state linked',kw)
 def selection():
  click(page,'#engineList input[value=google-images]');page.wait_for_timeout(50);eq(page.evaluate("fixture.enabled.keyword.includes('google-images')"),False);eq(page.evaluate("fixture.enabled.reverse.includes('google-lens')"),True);eq(page.evaluate("fixture.enabled.design.includes('3d66')"),True);eq(page.evaluate("fixture.enabled.keyword.includes('google-jp-images')"),True)
 t('popup','selection persistence across modes and hidden engines',selection)
 def search():
  page.evaluate("document.querySelector('#keyword').value='景观 PPT'");page.evaluate("state.enabled.keyword=['google-images'];state.enabled.design=[];renderEngines()");click(page,'#searchButton');page.wait_for_function("messages.some(m=>m.type==='liveCollectSearches')");eq(page.evaluate("messages.find(m=>m.type==='liveCollectSearches').value"),'景观 PPT')
 t('popup','keyword search dispatch message',search)
 t('popup','history rendered',lambda:eq(page.locator('.history-card').count(),1))
 def history():click(page,'.history-pick');click(page,'#deleteSelectedHistory');page.wait_for_timeout(100);eq(page.evaluate('fixture.searchHistory.length'),0)
 def resource_history():
  click(page,'[data-tab=resource]');click(page,'#resourcePanel [data-frame=resourceHistoryFrame]');page.wait_for_timeout(50);eq(page.locator('#resourceHistoryFrame').evaluate('f=>[f.hidden,f.dataset.src,f.hasAttribute("src")]'),[False,'research/history.html?embed=history',True]);eq(page.locator('#resourcePanel [data-frame=resourceHistoryFrame]').get_attribute('aria-pressed'),'true')
 t('popup','resource workspace history subnav loads dedicated history iframe',resource_history)
 page.evaluate("fixture.resourceHubAlphaV1={collection:{query:'independent resource fixture'}}")
 t('popup','delete selected history',history)
 t('popup','old history deletion preserves resource store',lambda:eq(page.evaluate('fixture.resourceHubAlphaV1.collection.query'),'independent resource fixture'));page.close()
 page=setup('options.html',seed)
 t('options','initialized no runtime errors',lambda:eq(page.evaluate('events'),[]))
 t('options','all reverse sites including hidden',lambda:eq(page.locator('#reverseOrderList .reverse-order-item').count(),44))
 def hide():
  click(page,'#reverseOrderList [data-engine-id=google-lens] .engine-visibility-toggle');page.wait_for_timeout(100);eq(page.evaluate("fixture.hiddenEngineKeys.includes('site:google:default')"),True);eq(page.evaluate("fixture.enabled.reverse.includes('google-lens')"),True);click(page,'#showAllManagedEngines');page.wait_for_timeout(100);eq(page.evaluate('fixture.hiddenEngineKeys'),[])
 t('options','individual hide and restore all without selection loss',hide)
 def order():
  before=page.evaluate("Array.from(document.querySelectorAll('#reverseOrderList .reverse-order-item'),x=>x.dataset.engineId)");click(page,'#reverseOrderList .reverse-order-item:first-child [data-sort-action=single-down]');page.wait_for_timeout(100);eq(page.evaluate('fixture.reverseEngineOrder.slice(0,2)'),[before[1],before[0]]);click(page,'#resetReverseOrder');page.wait_for_timeout(100);eq(page.evaluate("Array.from(document.querySelectorAll('#reverseOrderList .reverse-order-item'),x=>x.dataset.engineId)"),before)
 t('options','row reorder persist and reset',order)
 def groups():
  page.evaluate("createKeywordGroup('测试组')");eq(page.evaluate("fixture.keywordGroups.includes('测试组')"),True);page.evaluate("moveBuiltinKeywordEngine('google-images','测试组')");eq(page.evaluate("fixture.keywordBuiltinGroups['google-images']"),'测试组');page.evaluate("renameKeywordGroup('测试组','改名组')");eq(page.evaluate("fixture.keywordBuiltinGroups['google-images']"),'改名组');page.evaluate("removeKeywordGroup('改名组')");eq(page.evaluate("Object.hasOwn(fixture.keywordBuiltinGroups,'google-images')"),False);eq(page.evaluate("fixture.enabled.keyword.includes('google-images')"),True)
 t('options','new group move rename delete without deleting engine',groups);page.close()
 # Load real gallery with mock background state; links and media are not sent to network.
 imgs=[{'resultId':'small','url':'https://cdn.example.org/small.jpg','width':400,'height':300,'engineId':'google-lens','sourceEngine':'Google','alt':'小庭院','bytes':123},{'resultId':'large','url':'https://cdn.example.org/large.jpg','width':2400,'height':1800,'engineId':'bing-visual','sourceEngine':'Bing','alt':'大庭院','bytes':456},{'resultId':'medium','url':'https://cdn.example.org/medium.jpg','width':800,'height':600,'engineId':'google-lens','sourceEngine':'Google','alt':'中庭院','bytes':234}]
 seed2={**seed,'extractedImages':{'taskId':'same-task','images':imgs,'sourceImage':'','searchValue':'庭院','engineCategory':'reverse','engineStatuses':{},'running':False,'createdAt':1795599000000},'downloadAudit':{}}
 page=setup('gallery.html',seed2)
 t('gallery','initial render three cards',lambda:eq(page.locator('#grid').evaluate('x=>x.children.length'),3))
 def sort():
  change(page,'#resultSort','resolution-desc');eq(page.evaluate('state.visible.map(x=>x.resultId)'),['large','medium','small']);eq(page.evaluate("document.querySelector('#grid').classList.contains('sorted-order')"),True);change(page,'#resultSort','resolution-asc');eq(page.evaluate('state.visible.map(x=>x.resultId)'),['small','medium','large']);change(page,'#resultSort','bytes-desc');eq(page.evaluate('state.visible.map(x=>x.resultId)'),['large','medium','small'])
 t('gallery','numeric resolution and bytes sorting',sort)
 def select():click(page,'#selectVisible');eq(page.evaluate('state.selected.size'),3);click(page,'#invertVisible');eq(page.evaluate('state.selected.size'),0);click(page,'#selectVisible');click(page,'#clearSelection');eq(page.evaluate('state.selected.size'),0)
 t('gallery','select all invert clear',select)
 def second():
  page.evaluate("window.sourcePixels=(()=>{const c=document.createElement('canvas');c.width=c.height=32;c.getContext('2d').fillRect(0,0,32,32);return c.toDataURL()})()");page.evaluate("JingSouGalleryKeywordSecond.open({alt:'选中结果',url:sourcePixels},{readImage:async u=>u,previewUrl:sourcePixels,engines:ENGINE_CATALOG})");page.wait_for_function("document.querySelector('#galleryKeywordStatus').textContent.includes('参考图已加载')");eq(page.evaluate("document.querySelector('#galleryKeywordImage').getAttribute('src')===sourcePixels"),True);eq(page.evaluate("!!document.querySelector('#galleryKeywordEngines input[value=google-jp-images]')"),False);click(page,'#galleryKeywordSubmit');page.wait_for_function("messages.some(m=>m.type==='liveCollectSearches')");eq(page.evaluate("messages.find(m=>m.type==='liveCollectSearches').sourceImage===sourcePixels"),True)
 t('gallery','keyword second search selected image and hidden filter',second)
 def pure():
  page.evaluate("JingSouGalleryKeywordSecond.open({alt:'纯文字',url:sourcePixels},{readImage:async()=>{throw Error('fixture error')},engines:ENGINE_CATALOG})");page.wait_for_function("document.querySelector('#galleryKeywordStatus').textContent.includes('载入失败')");eq(page.evaluate("document.querySelector('#galleryKeywordSubmit').disabled"),True);click(page,'#galleryKeywordRemoveImage');click(page,'#galleryKeywordSubmit');page.wait_for_timeout(80);eq(page.evaluate("messages.filter(m=>m.type==='liveCollectSearches').at(-1).sourceImage"),'')
 t('gallery','failed reference blocks submit until explicit removal',pure)
 def retry():
  page.evaluate("state.sourceImage=sourcePixels;state.searchValue=sourcePixels;state.taskId='same-task';state.engineCategory='reverse'");page.evaluate("retryEngine(ENGINE_CATALOG.find(e=>e.id==='yandex-kz'))");page.wait_for_function("messages.some(m=>m.type==='retryLiveEngine')");eq(page.evaluate("messages.find(m=>m.type==='retryLiveEngine').taskId"),'same-task');eq(page.evaluate("messages.find(m=>m.type==='retryLiveEngine').engine.home"),'https://yandex.kz/?source=tabbar')
 t('gallery','single-engine retry retains same task and KZ entry',retry)
 t('gallery','no unhandled UI runtime errors',lambda:eq(page.evaluate('events'),[]));page.close();b.close()
print(json.dumps(results,ensure_ascii=False,indent=2));print('TOTAL',len(results),'PASS',sum(x['status']=='PASS' for x in results),'FAIL',sum(x['status']=='FAIL' for x in results));(Path(__file__).parent/'ui-results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
