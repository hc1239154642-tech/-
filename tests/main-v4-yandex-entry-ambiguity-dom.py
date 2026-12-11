"""Real Chromium offline DOM: preserve exact and unique historical Yandex entries."""
# Offline Chromium only: Playwright FileChooser is not a Windows OS native-dialog acceptance test.
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
source=Path(os.environ.get('JINGSOU_VISUAL_ENTRY',Path(__file__).resolve().parents[1]/'adapters/visual-entry.js')).read_text()
button='<button class="SearchByImage">Görsel yükle</button>'
file='<input type="file" name="image_upload" accept="image/png">'
exact='<input type="file" class="CbirCore-FileInput" accept="image/png" style="display:none">'
cases=[('equal generic controls',file+file+button,'ambiguous',False),('unsafe generic ancestor','<section class="account">'+file+'</section>'+button,'unsafe',False),('busy generic',file+button,'busy',False),('unique generic',file+button,'input-ready',True),('exact with generic distractor',exact+file,'input-ready',True),('duplicate exact',exact+exact,'ambiguous',False),('camera only',button,'button-ready',True)]
failed=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox'])
 page=browser.new_page()
 for name,html,status,opened in cases:
  page.goto('about:blank'); page.set_content(html); page.add_script_tag(content=source)
  if name=='busy generic':page.locator('input').set_input_files({'name':'existing.png','mimeType':'image/png','buffer':b'fixture'})
  actual=page.evaluate('''()=>{let clicks=0;document.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>clicks++));let hit=JingSouVisualEntry.scan('yandex-tr');let open=JingSouVisualEntry.open('yandex-tr');return {status:hit.status,opened:open.opened,clicks,exact:hit.input?.className==='CbirCore-FileInput'}}''')
  ok=actual['status']==status and actual['opened']==opened and actual['clicks']==int(name=='camera only') and (name!='exact with generic distractor' or actual['exact'])
  print('PASS' if ok else 'FAIL',name,actual,flush=True)
  if not ok:failed.append(name)
 # Actual production direct handoff: do not infer provider acceptance from file-set.
 root=Path(__file__).resolve().parents[1]
 data='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=='
 hidden='<input class="CbirCore-FileInput" type="file" accept="image/*" hidden>'
 selector='input.CbirCore-FileInput[type=file]'
 for name,html,sel,want in [('hidden exact input',hidden,selector,True),('duplicate exact input',hidden+hidden,selector,False),('disabled exact input',hidden.replace('hidden','hidden disabled'),selector,False),('camera without input',button,selector,False),('wrong selector',hidden,'input[type=file]',False)]:
  page.goto('about:blank');page.set_content(html)
  for f in ('adapters/upload-rules.js','adapters/visual-entry.js','adapters/upload-confirmation.js','adapters/upload-runtime.js'):
   page.add_script_tag(content=(root/f).read_text(encoding='utf-8'))
  page.evaluate('()=>{window.clicks=0;window.changes=0;document.addEventListener("click",()=>clicks++);document.addEventListener("change",()=>changes++)}')
  actual=page.evaluate('''async ([data,selector])=>{const uploaded=await JingSouUploadRuntime.start({engineId:'yandex-tr',origin:location.origin,entryUrl:location.href,dataUrl:data,directSelector:selector});return {uploaded,phase:JingSouUploadRuntime.lastEvidence.phase,clicks,changes,files:[...document.querySelectorAll('input')].reduce((a,n)=>a+n.files.length,0)}}''',[data,sel])
  ok=actual['uploaded']==want and actual['clicks']==0 and actual['changes']==int(want) and actual['files']==int(want) and actual['phase']==('FILE_SET' if want else 'FAILED')
  print('PASS' if ok else 'FAIL',name,actual,flush=True)
  if not ok:failed.append(name)
 # New KZ real-layout fixture on an intercepted local response. No network
 # request or real clipboard is involved; original 12 TR cases stay intact.
 modern='<button aria-label="Поиск по картинке" aria-haspopup="dialog" class="HeaderDesktopActions-CbirButton HeaderDesktopActions-Button HeaderDesktopActions-Item" type="button">camera</button>'
 legacy='<button type="button"><svg class="search3__svg_camera" width="32" height="32"></svg></button>'
 panel='<div class="CbirPanel-FileControls"><button class="CbirPanel-FileControlsButton Button_view_action">Выбрать файл</button><button class="ImagePasteButton CbirPanel-FileControlsButton">Вставить из буфера</button></div>'
 cases_kz=[('modern camera recognized; runtime owns click',modern,'button-ready'),('legacy camera recognized; runtime owns click',legacy,'button-ready'),('dual camera without file input',modern+legacy,'ambiguous'),('existing panel takes precedence over camera',modern+panel,'panel-open'),('panel with file',modern+panel+hidden,'input-ready'),('duplicate inputs',modern+hidden+hidden,'ambiguous'),('paste only',panel,'panel-open')]
 page.route('https://yandex.kz/images/',lambda route:route.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'))
 for name,html,status in cases_kz:
  page.goto('https://yandex.kz/images/');page.set_content(html);page.add_script_tag(content=source)
  actual=page.evaluate('''()=>{const s=JingSouVisualEntry.kzSurface(),opened=JingSouVisualEntry.open('yandex-kz');return {status:s.status,opened:opened.opened,reason:opened.reason}}''')
  ok=actual['status']==status and actual['opened'] is False and actual['reason']=='KZ_RUNTIME_OWNS_ENTRY'
  print('PASS' if ok else 'FAIL','KZ',name,actual,flush=True)
  if not ok:failed.append(name)
 # User-observed Yandex KZ DOM: the camera is a label bound to the native file input.
 legacy_kz='''<div class="image-search search3__camera" title="Поиск по картинке">
 <input type="file" id="image-search" class="image-search__picker" accept="image/*">
 <label for="image-search" class="image-search__picker-label search3__action search3__icon-camera" aria-label="Поиск по картинке" data-testid="image-search.choose">camera</label>
 <svg class="image-search__loader"></svg></div>'''
 page.goto('https://yandex.kz/images/');page.set_content(legacy_kz);page.add_script_tag(content=source)
 actual=page.evaluate('''()=>{const hit=JingSouVisualEntry.kzSurface(),opened=JingSouVisualEntry.open('yandex-kz');return {status:hit.status,id:hit.input?.id,trigger:hit.trigger?.getAttribute('data-testid'),opened:opened.opened,reason:opened.reason,selector:JingSouVisualEntry.referenceMetadata().siteEntry['yandex-kz']}}''')
 ok=actual['status']=='input-ready' and actual['id']=='image-search' and actual['trigger']=='image-search.choose' and actual['opened'] is False and actual['reason']=='KZ_RUNTIME_OWNS_ENTRY' and "label[for='image-search']" in actual['selector']
 print('PASS' if ok else 'FAIL','KZ legacy camera label + exact input contract',actual,flush=True)
 if not ok:failed.append('KZ legacy camera label + exact input')
 # Offline homepage fixture; all Yandex navigation is intercepted and no live DOM is claimed.
 page.route('https://yandex.kz/**',lambda route:route.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'))
 modern_home='<button aria-label="Поиск по картинке" class="HeaderDesktopActions-CbirButton"><svg class="search3__svg_camera"></svg></button>'
 page.goto('https://yandex.kz/?source=tabbar');page.set_content(modern_home);page.add_script_tag(content=source)
 modern_scan=page.evaluate('''()=>{const h=JingSouVisualEntry.kzSurface();return {status:h.status,entry:h.entry,tag:h.button?.tagName}}''')
 ok=modern_scan=={'status':'button-ready','entry':'camera','tag':'BUTTON'}
 print('PASS' if ok else 'FAIL','KZ modern homepage camera detection',modern_scan,flush=True)
 if not ok:failed.append('KZ modern homepage camera detection')
 # Synthetic DOM-only dynamic-input path; no Windows OS dialog or user file selection occurs.
 page.goto('https://yandex.kz/?source=tabbar');page.set_content(modern_home)
 page.evaluate('''()=>{document.querySelector('button').addEventListener('click',()=>document.body.insertAdjacentHTML('beforeend','<input id="image-search" class="image-search__picker" type="file" accept="image/*">'))}''')
 for f in ('adapters/upload-rules.js','adapters/visual-entry.js','adapters/upload-confirmation.js','adapters/upload-runtime.js'):page.add_script_tag(content=(root/f).read_text(encoding='utf-8'))
 page.evaluate('()=>{window.clicks=0;window.changes=0;document.addEventListener("click",()=>clicks++);document.addEventListener("change",()=>changes++)}')
 actual=page.evaluate('''async data=>{const ok=await JingSouUploadRuntime.start({engineId:'yandex-kz',origin:location.origin,entryUrl:location.href,dataUrl:data});const e=JingSouUploadRuntime.lastEvidence;return {ok,phase:e.phase,clicks,changes,files:document.querySelector('#image-search')?.files.length||0}}''',data)
 ok=actual=={'ok':True,'phase':'FILE_SET','clicks':1,'changes':1,'files':1}
 print('PASS' if ok else 'FAIL','KZ synthetic dynamic-input + runtime FILE_SET fixture (SIMULATION ONLY)',actual,flush=True)
 if not ok:failed.append('KZ synthetic dynamic-input fixture')
 page.set_content(modern_home+modern_home);page.add_script_tag(content=source)
 actual=page.evaluate('''()=>{let clicks=0;document.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>clicks++));return {status:JingSouVisualEntry.kzSurface().status,clicks}}''')
 ok=actual=={'status':'ambiguous','clicks':0}
 print('PASS' if ok else 'FAIL','KZ duplicate cameras fail closed',actual,flush=True)
 if not ok:failed.append('KZ duplicate cameras fail closed')
 # A label without its associated exact input is not a safe automation target.
 page.set_content(legacy_kz.replace('<input type="file" id="image-search" class="image-search__picker" accept="image/*">',''))
 page.add_script_tag(content=source)
 page.evaluate('window.tileClicks=0;document.addEventListener("click",()=>window.tileClicks++)')
 no_input=page.evaluate('''()=>{const hit=JingSouVisualEntry.kzSurface(),opened=JingSouVisualEntry.open('yandex-kz');return {status:hit.status,opened:opened.opened,reason:opened.reason,clicks:window.tileClicks}}''')
 ok=no_input=={'status':'not-found','opened':False,'reason':'KZ_RUNTIME_OWNS_ENTRY','clicks':0}
 print('PASS' if ok else 'FAIL','KZ label-only fails closed without opening native picker',no_input,flush=True)
 if not ok:failed.append('KZ label-only fail-closed')
 page.set_content(legacy_kz);page.add_script_tag(content=source)
 # Playwright browser-level FileChooser API only; set_files supplies fixture bytes. This does NOT open a Windows OS native picker.
 page.evaluate('window.changeCount=0;document.querySelector("#image-search").addEventListener("change",()=>window.changeCount++)')
 with page.expect_file_chooser() as chooser_info:
  page.locator("label[for='image-search']").click()
 chooser_info.value.set_files({'name':'picked.png','mimeType':'image/png','buffer':b'fixture'})
 page.wait_for_function("document.querySelector('#image-search').files.length===1 && window.changeCount===1")
 browser_chooser=page.evaluate("({files:document.querySelector('#image-search').files.length,changes:window.changeCount})")
 ok=browser_chooser=={'files':1,'changes':1}
 print('PASS' if ok else 'FAIL','KZ Playwright FileChooser API fixture (NOT Windows OS native picker)',browser_chooser,flush=True)
 if not ok:failed.append('KZ Playwright browser chooser fixture')
 # Use the actual KZ upload runtime; the direct control must never click
 # the camera, file picker or clipboard button.
 page.goto('https://yandex.kz/images/');page.set_content(modern+panel+hidden)
 for f in ('adapters/upload-rules.js','adapters/visual-entry.js','adapters/upload-confirmation.js','adapters/upload-runtime.js'):
  page.add_script_tag(content=(root/f).read_text(encoding='utf-8'))
 page.evaluate('()=>{window.clicks=0;window.changes=0;document.addEventListener("click",()=>clicks++);document.addEventListener("change",()=>changes++)}')
 actual=page.evaluate('''async ([data,selector])=>{const uploaded=await JingSouUploadRuntime.start({engineId:'yandex-kz',origin:location.origin,entryUrl:location.href,dataUrl:data,directSelector:selector});return {uploaded,phase:JingSouUploadRuntime.lastEvidence.phase,clicks,changes}}''',[data,selector])
 ok=actual=={'uploaded':True,'phase':'FILE_SET','clicks':0,'changes':1}
 print('PASS' if ok else 'FAIL','KZ exact file handoff without clipboard',actual,flush=True)
 if not ok:failed.append('KZ exact file handoff')
 # Exact legacy KZ input from the observed home-page markup: direct handoff
 # targets input#image-search and never clicks the camera label/native picker.
 page.goto('https://yandex.kz/images/');page.set_content(legacy_kz)
 for f in ('adapters/upload-rules.js','adapters/visual-entry.js','adapters/upload-confirmation.js','adapters/upload-runtime.js'):
  page.add_script_tag(content=(root/f).read_text(encoding='utf-8'))
 page.evaluate('()=>{window.clicks=0;window.changes=0;document.addEventListener("click",()=>clicks++);document.addEventListener("change",()=>changes++)}')
 actual=page.evaluate('''async data=>{const uploaded=await JingSouUploadRuntime.start({engineId:'yandex-kz',origin:location.origin,entryUrl:location.href,dataUrl:data});const e=JingSouUploadRuntime.lastEvidence;return {uploaded,phase:e.phase,accepted:e.siteAccepted,clicks,changes,id:document.querySelector('input[type=file]')?.id}}''',data)
 ok=actual=={'uploaded':True,'phase':'FILE_SET','accepted':False,'clicks':0,'changes':1,'id':'image-search'}
 print('PASS' if ok else 'FAIL','KZ legacy input#image-search direct file handoff',actual,flush=True)
 if not ok:failed.append('KZ legacy direct file handoff')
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
print('KZ ADDITIONAL 8 PASS; offline fixtures only; dynamic input and Playwright FileChooser are not Windows OS evidence')
print('LENSO ADDITIONAL 18 PASS; intercepted offline DOM only')
