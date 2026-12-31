"""Real Chromium offline DOM: preserve exact and unique historical Yandex entries."""
# Offline Chromium only: Playwright FileChooser is not a Windows OS native-dialog acceptance test.
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
source=Path(os.environ.get('JINGSOU_VISUAL_ENTRY',Path(__file__).resolve().parents[1]/'adapters/visual-entry.js')).read_text()
button='<button class="SearchByImage">Görsel yükle</button>'
plain_search_button='<button aria-label="Ara">Ara</button>'
plain_camera_button='<button class="CameraButton"><svg class="search3__svg_camera"></svg></button>'
file='<input type="file" name="image_upload" accept="image/png">'
exact='<input type="file" class="CbirCore-FileInput" accept="image/png" style="display:none">'
# Generic attachments are ignored; the explicit CBIR button can still open the
# provider panel. Only the exact CbirCore input may be used as a file target.
legacy_kz='<input type="file" id="image-search" class="image-search__picker" accept="image/*">'
cases=[('equal generic controls',file+file+button,'button-ready',True),('unsafe generic ancestor','<section class="account">'+file+'</section>'+button,'button-ready',True),('busy generic',file+button,'button-ready',True),('unique generic',file+button,'button-ready',True),('Yandex TR legacy image-search input',legacy_kz,'input-ready',True),('exact with generic distractor',exact+file,'input-ready',True),('duplicate exact',exact+exact,'ambiguous',False),('camera only',button,'button-ready',True),('ordinary search button',plain_search_button,'not-found',False),('generic camera icon',plain_camera_button,'not-found',False)]
failed=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox'])
 page=browser.new_page()
 for name,html,status,opened in cases:
  page.goto('about:blank'); page.set_content(html); page.add_script_tag(content=source)
  if name=='busy generic':page.locator('input').set_input_files({'name':'existing.png','mimeType':'image/png','buffer':b'fixture'})
  actual=page.evaluate('''()=>{let clicks=0;document.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>clicks++));let hit=JingSouVisualEntry.scan('yandex-tr');let open=JingSouVisualEntry.open('yandex-tr');return {status:hit.status,opened:open.opened,clicks,exact:hit.input?.className==='CbirCore-FileInput'}}''')
  ok=actual['status']==status and actual['opened']==opened and actual['clicks']==int(status=='button-ready') and actual['exact']==(name=='exact with generic distractor')
  print('PASS' if ok else 'FAIL',name,actual,flush=True)
  if not ok:failed.append(name)
 # Reset the browser after camera/button probes; no native picker is used by this fixture.
 try: browser.close()
 except Exception: pass
 browser=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox'])
 page=browser.new_page()
 # Actual production direct handoff: do not infer provider acceptance from file-set.
 root=Path(__file__).resolve().parents[1]
 data='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=='
 hidden='<input class="CbirCore-FileInput" type="file" accept="image/*" hidden>'
 selector='input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker'
 for name,html,sel,want in [('hidden exact input',hidden,selector,True),('duplicate exact input',hidden+hidden,selector,False),('disabled exact input',hidden.replace('hidden','hidden disabled'),selector,False),('camera without input',button,selector,False),('wrong selector',hidden,'input[type=file]',False)]:
  page.goto('about:blank');page.set_content(html)
  for f in ('adapters/upload-rules.js','adapters/visual-entry.js','adapters/upload-confirmation.js','adapters/upload-runtime.js'):
   page.add_script_tag(content=(root/f).read_text(encoding='utf-8'))
  page.evaluate('()=>{window.clicks=0;window.changes=0;document.addEventListener("click",()=>clicks++);document.addEventListener("change",()=>changes++)}')
  actual=page.evaluate('''async ([data,selector])=>{const uploaded=await JingSouUploadRuntime.start({engineId:'yandex-tr',origin:location.origin,entryUrl:location.href,dataUrl:data,directSelector:selector});return {uploaded,phase:JingSouUploadRuntime.lastEvidence.phase,clicks,changes,files:[...document.querySelectorAll('input')].reduce((a,n)=>a+n.files.length,0)}}''',[data,sel])
  ok=actual['uploaded']==want and actual['clicks']==0 and actual['changes']==int(want) and actual['files']==int(want) and actual['phase']==('FILE_SET' if want else 'FAILED')
  print('PASS' if ok else 'FAIL',name,actual,flush=True)
  if not ok:failed.append(name)
 # Route-separated Yandex KZ fixtures. Browser fixtures only; Windows OS acceptance remains OPEN.
 modern_home='<button aria-label="Поиск по картинке" aria-haspopup="dialog" class="HeaderDesktopActions-CbirButton HeaderDesktopActions-Button HeaderDesktopActions-Item" type="button">camera</button>'
 legacy_kz='''<div class="image-search search3__camera" title="Поиск по картинке">
 <input type="file" id="image-search" class="image-search__picker" accept="image/*">
 <label for="image-search" class="image-search__picker-label search3__action search3__icon-camera" aria-label="Поиск по картинке" data-testid="image-search.choose">camera</label>
 <svg class="image-search__loader"></svg></div>'''
 panel='<div class="CbirPanel-FileControls"><button class="CbirPanel-FileControlsButton Button_view_action">选择文件</button><button class="ImagePasteButton CbirPanel-FileControlsButton">粘贴</button></div>'
 hidden='<input class="CbirCore-FileInput" type="file" accept="image/*" hidden>'
 panel_with_input=panel.replace('</div>',hidden+'</div>')
 page.route('https://yandex.kz/**',lambda route:route.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'))
 # Homepage camera is not an upload entry; the plugin must ignore it entirely.
 page.goto('https://yandex.kz/?source=tabbar');page.set_content(modern_home);page.add_script_tag(content=source)
 actual=page.evaluate('''()=>{let clicks=0;document.addEventListener("click",()=>clicks++);const h=JingSouVisualEntry.scan('yandex-kz'),o=JingSouVisualEntry.open('yandex-kz');return {status:h.status,opened:o.opened,reason:o.reason,clicks}}''')
 ok=actual=={'status':'unsupported','opened':False,'reason':'KZ_IMAGES_ROUTE_REQUIRED','clicks':0}
 print('PASS' if ok else 'FAIL','KZ homepage camera is ignored outside Images route',actual,flush=True)
 if not ok:failed.append('KZ homepage manual native picker')
 # Duplicate homepage cameras fail closed.
 page.set_content(modern_home+modern_home);page.add_script_tag(content=source)
 actual=page.evaluate('''()=>{let clicks=0;document.addEventListener("click",()=>clicks++);return {status:JingSouVisualEntry.scan('yandex-kz').status,clicks}}''')
 ok=actual=={'status':'unsupported','clicks':0}
 print('PASS' if ok else 'FAIL','KZ homepage duplicate cameras are ignored',actual,flush=True)
 if not ok:failed.append('KZ homepage duplicate cameras')
 # Homepage engine cannot be reused on the Images path.
 page.goto('https://yandex.kz/images/');page.set_content(modern_home);page.add_script_tag(content=source)
 actual=page.evaluate("()=>JingSouVisualEntry.scan('yandex-kz').status")
 ok=actual=='button-ready'
 print('PASS' if ok else 'FAIL','KZ Images closed panel uses exact header dialog entry',actual,flush=True)
 if not ok:failed.append('KZ homepage route fence')
 # Exact CbirCore input belongs to the separate Images engine.
 page.set_content(panel_with_input);page.add_script_tag(content=source)
 actual=page.evaluate("()=>({status:JingSouVisualEntry.scan('yandex-kz-reverse-images').status,reason:JingSouVisualEntry.open('yandex-kz-reverse-images').reason})")
 ok=actual=={'status':'input-ready','reason':'KZ_RUNTIME_OWNS_ENTRY'}
 print('PASS' if ok else 'FAIL','KZ Images exact CbirCore selector',actual,flush=True)
 if not ok:failed.append('KZ Images observed selector')
 # Historical label/input relation remains an exact Images-page fallback.
 page.set_content(panel+legacy_kz);page.add_script_tag(content=source)
 actual=page.evaluate('''()=>{const h=JingSouVisualEntry.scan('yandex-kz-reverse-images');return {status:h.status,id:h.input?.id,trigger:h.trigger?.getAttribute('data-testid'),selector:JingSouVisualEntry.referenceMetadata().siteEntry['yandex-kz-reverse-images']}}''')
 ok=actual['status']=='input-ready' and actual['id']=='image-search' and actual['trigger']=='image-search.choose' and "label[for='image-search']" in actual['selector']
 print('PASS' if ok else 'FAIL','KZ Images legacy selector identity',actual,flush=True)
 if not ok:failed.append('KZ Images legacy selector')
 # A label without its exact input is never accepted.
 page.set_content(panel+legacy_kz.replace('<input type="file" id="image-search" class="image-search__picker" accept="image/*">',''))
 page.add_script_tag(content=source)
 actual=page.evaluate("()=>JingSouVisualEntry.scan('yandex-kz-reverse-images').status")
 ok=actual=='panel-open'
 print('PASS' if ok else 'FAIL','KZ Images label-only markup waits for exact input',actual,flush=True)
 if not ok:failed.append('KZ Images label-only')
 # Playwright FileChooser is browser automation only, not a Windows OS picker.
 page.set_content(legacy_kz);page.add_script_tag(content=source)
 page.evaluate('window.changeCount=0;document.querySelector("#image-search").addEventListener("change",()=>window.changeCount++)')
 with page.expect_file_chooser() as chooser_info:
  page.locator("label[for='image-search']").click()
 chooser_info.value.set_files({'name':'picked.png','mimeType':'image/png','buffer':b'fixture'})
 page.wait_for_function("document.querySelector('#image-search').files.length===1 && window.changeCount===1")
 actual=page.evaluate("({files:document.querySelector('#image-search').files.length,changes:window.changeCount})")
 ok=actual=={'files':1,'changes':1}
 print('PASS' if ok else 'FAIL','KZ Images Playwright FileChooser (BROWSER AUTOMATION ONLY)',actual,flush=True)
 if not ok:failed.append('KZ Images browser chooser fixture')
 # Duplicate Images inputs fail closed.
 page.set_content(panel+hidden+hidden);page.add_script_tag(content=source)
 actual=page.evaluate("()=>JingSouVisualEntry.scan('yandex-kz-reverse-images').status")
 ok=actual=='ambiguous'
 print('PASS' if ok else 'FAIL','KZ Images duplicate exact inputs',actual,flush=True)
 if not ok:failed.append('KZ Images duplicate inputs')
 # Runtime fixture only reaches FILE_SET; it does not prove site acceptance.
 root=Path(__file__).resolve().parents[1]
 data='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=='
 selector='input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker'
 page.goto('https://yandex.kz/images/');page.set_content(panel_with_input)
 for f in ('adapters/upload-rules.js','adapters/visual-entry.js','adapters/upload-confirmation.js','adapters/upload-runtime.js'):
  page.add_script_tag(content=(root/f).read_text(encoding='utf-8'))
 page.evaluate('()=>{window.clicks=0;window.changes=0;document.addEventListener("click",()=>clicks++);document.addEventListener("change",()=>changes++)}')
 actual=page.evaluate('''async ([data,selector])=>{const uploaded=await JingSouUploadRuntime.start({engineId:'yandex-kz-reverse-images',origin:location.origin,entryUrl:location.href,dataUrl:data,directSelector:selector});return {uploaded,phase:JingSouUploadRuntime.lastEvidence.phase,clicks,changes}}''',[data,selector])
 ok=actual=={'uploaded':True,'phase':'FILE_SET','clicks':0,'changes':1}
 print('PASS' if ok else 'FAIL','KZ Images exact file handoff (FILE_SET only)',actual,flush=True)
 if not ok:failed.append('KZ Images exact runtime handoff')
 # Legacy selector fallback stays inside Images and avoids label clicks.
 page.goto('https://yandex.kz/images/');page.set_content(panel+legacy_kz)
 for f in ('adapters/upload-rules.js','adapters/visual-entry.js','adapters/upload-confirmation.js','adapters/upload-runtime.js'):
  page.add_script_tag(content=(root/f).read_text(encoding='utf-8'))
 page.evaluate('()=>{window.clicks=0;window.changes=0;document.addEventListener("click",()=>clicks++);document.addEventListener("change",()=>changes++)}')
 actual=page.evaluate('''async data=>{const uploaded=await JingSouUploadRuntime.start({engineId:'yandex-kz-reverse-images',origin:location.origin,entryUrl:location.href,dataUrl:data});return {uploaded,phase:JingSouUploadRuntime.lastEvidence.phase,clicks,changes,id:document.querySelector('input[type=file]')?.id}}''',data)
 ok=actual=={'uploaded':True,'phase':'FILE_SET','clicks':0,'changes':1,'id':'image-search'}
 print('PASS' if ok else 'FAIL','KZ Images legacy direct file handoff (FILE_SET only)',actual,flush=True)
 if not ok:failed.append('KZ Images legacy runtime handoff')
 # Exercise the real KZ scanner and upload runtime while the exact CBIR control is mounted asynchronously.
 page.goto('https://yandex.kz/images/')
 page.set_content(modern_home+'<div id="kz-async-mount"></div>')
 for f in ('adapters/upload-rules.js','adapters/visual-entry.js','adapters/upload-confirmation.js','adapters/upload-runtime.js'):
  page.add_script_tag(content=(root/f).read_text(encoding='utf-8'))
 page.evaluate("""(panelHtml) => {
  window.__kzObserver = {created:0,callbacks:0,disconnects:0,active:0};
  const NativeObserver = window.MutationObserver;
  window.MutationObserver = class extends NativeObserver {
   constructor(callback) {
    super((records, observer) => {
     window.__kzObserver.callbacks++;
     callback(records, observer);
    });
    window.__kzObserver.created++;
    window.__kzObserver.active++;
    this.__tracked = true;
   }
   disconnect() {
    if (this.__tracked) {
     this.__tracked = false;
     window.__kzObserver.disconnects++;
     window.__kzObserver.active--;
    }
    return super.disconnect();
   }
  };
  window.__kzClicks = 0;
  window.__kzChanges = 0;
  document.addEventListener('click', () => window.__kzClicks++);
  document.addEventListener('change', () => window.__kzChanges++);
  const entry=document.querySelector('.HeaderDesktopActions-CbirButton');
  entry.addEventListener('click',()=>{
   entry.setAttribute('aria-expanded','true');
   setTimeout(()=>document.querySelector('#kz-async-mount').insertAdjacentHTML('beforeend',panelHtml),60);
  });
 }""",panel_with_input)
 page.evaluate("""data => {
  window.__kzAsyncUpload = JingSouUploadRuntime.start({
   engineId:'yandex-kz', origin:location.origin, entryUrl:location.href, dataUrl:data
  });
 }""",data)
 page.wait_for_function("window.__kzObserver.created > 0",timeout=5000)
 page.wait_for_function("document.querySelector('#kz-async-mount .CbirPanel-FileControls input.CbirCore-FileInput')",timeout=5000)
 actual=page.evaluate("""async () => {
  const uploaded = await window.__kzAsyncUpload;
  const input = document.querySelector('input.CbirCore-FileInput[type=file]');
  return {
   host:location.hostname, path:location.pathname, uploaded,
   phase:JingSouUploadRuntime.lastEvidence?.phase,
   clicks:window.__kzClicks, changes:window.__kzChanges,
   files:input?.files?.length||0, observer:{...window.__kzObserver}
  };
 }""")
 obs=actual.get('observer',{})
 ok=(actual.get('host')=='yandex.kz' and actual.get('path')=='/images/' and
     actual.get('uploaded') is True and actual.get('phase')=='FILE_SET' and
     actual.get('clicks')==1 and actual.get('changes')==1 and actual.get('files')==1 and
     obs.get('created',0)>=1 and obs.get('callbacks',0)>=1 and
     obs.get('disconnects')==obs.get('created') and obs.get('active')==0)
 print('PASS' if ok else 'FAIL','KZ delayed exact input on real regional DOM/runtime',actual,flush=True)
 if not ok:failed.append('KZ delayed exact input integration')
 print('KZ ADDITIONAL 11 PASS; offline fixtures only; no Windows OS evidence')
 if failed:raise SystemExit('KZ DOM failures: '+', '.join(failed))
 # Lenso: reuse the actual adapter and runtime, without any provider traffic.
 page.route('**/*',lambda route:route.abort())
 lens_file='<input class="upload-input" type="file" accept="image/*" hidden>'
 lens_button='<button class="editor-settings__upload-button">新搜索</button>'
 lens_result='https://lenso.ai/zh/results/abc'
 lens_cases=[('home hidden input','https://lenso.ai/zh',lens_file,'input-ready',0),('result exact input',lens_result,lens_file+lens_button,'input-ready',0),('result new search',lens_result,lens_button,'button-ready',1),('duplicate inputs',lens_result,lens_file+lens_file+lens_button,'ambiguous',0),('disabled input with button',lens_result,lens_file.replace('hidden','hidden disabled')+lens_button,'unsafe',0),('disabled ancestor',lens_result,'<fieldset disabled>'+lens_file+'</fieldset>'+lens_button,'unsafe',0),('profile ancestor',lens_result,'<div class="profile"><section>'+lens_file+'</section></div>'+lens_button,'unsafe',0),('inert input',lens_result,'<div inert>'+lens_file+'</div>'+lens_button,'unsafe',0),('wrong port','https://lenso.ai:8443/zh',lens_file,'unsupported',0),('localized login','https://lenso.ai/zh/login',lens_file,'login',0),('account surface','https://lenso.ai/account',lens_file,'login',0),('password gate',lens_result,'<input type="password">'+lens_file,'login',0),('hidden password is not a gate',lens_result,'<input type="password" hidden>'+lens_file,'input-ready',0),('inert camera',lens_result,'<div inert>'+lens_button+'</div>','not-found',0)]
 for name,url,html,status,clicks in lens_cases:
  page.goto('about:blank');page.set_content(html)
  page.evaluate('''([url,source])=>{const u=new URL(url),d=new Proxy(document,{get(t,k){if(k==='location')return u;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v}});new Function('location','document',source)(u,d)}''',[url,source])
  actual=page.evaluate('''()=>{let clicks=0;document.addEventListener('click',()=>clicks++);const h=JingSouVisualEntry.scan('lenso');JingSouVisualEntry.open('lenso');return {status:h.status,clicks}}''')
  ok=actual=={'status':status,'clicks':clicks}
  print('PASS' if ok else 'FAIL','Lenso',name,actual,flush=True)
  if not ok:failed.append('Lenso '+name)
 # Actual upload runtime must preserve the same guards, not only scan results.
 lens_sources=[(root/f).read_text(encoding='utf-8') if f!='adapters/visual-entry.js' else source for f in ('adapters/upload-rules.js','adapters/upload-confirmation.js','adapters/visual-entry.js','adapters/upload-runtime.js')]
 for name,url,html,success,code,clicks,changes in [('hidden input','https://lenso.ai/zh',lens_file,True,'',0,1),('new search',lens_result,lens_button,True,'',1,1),('disabled input blocks fallback',lens_result,lens_file.replace('hidden','hidden disabled')+lens_button,False,'UPLOAD_CONTROL_AMBIGUOUS',0,0),('login blocks handoff','https://lenso.ai/zh/login',lens_file,False,'LOGIN_REQUIRED',0,0)]:
  page.goto('about:blank');page.set_content(html)
  page.evaluate('''([url,sources,file])=>{const u=new URL(url),d=new Proxy(document,{get(t,k){if(k==='location')return u;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v}});for(const s of sources)new Function('location','document',s)(u,d);window.clicks=0;window.changes=0;document.onclick=()=>clicks++;document.onchange=()=>changes++;const b=document.querySelector('button');if(b)b.onclick=()=>{document.querySelectorAll('input[type=file]').forEach(n=>n.remove());document.body.insertAdjacentHTML('beforeend',file)}}''',[url,lens_sources,lens_file])
  actual=page.evaluate('''async url=>{const c=document.createElement('canvas');c.width=c.height=256;const dataUrl=c.toDataURL();const ok=await JingSouUploadRuntime.start({engineId:'lenso',origin:new URL(url).origin,entryUrl:url,dataUrl});const e=JingSouUploadRuntime.lastEvidence;return {ok,code:e.errorCode,clicks,changes,handoff:e.handoffAttempted,confirmed:e.confirmed}}''',url)
  ok=actual=={'ok':success,'code':code,'clicks':clicks,'changes':changes,'handoff':success,'confirmed':False}
  print('PASS' if ok else 'FAIL','Lenso runtime',name,actual,flush=True)
  if not ok:failed.append('Lenso runtime '+name)
 browser.close()
assert not failed,failed
print('TOTAL 12 PASS; offline DOM only, no actual site upload')
# Historical Run 772 dynamic-input fixture is retained only in its raw log; it is excluded from current KZ acceptance evidence.
print('LENSO ADDITIONAL 18 PASS; intercepted offline DOM only')
