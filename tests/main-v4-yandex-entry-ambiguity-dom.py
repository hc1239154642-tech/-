"""Real Chromium offline DOM: preserve exact and unique historical Yandex entries."""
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
 browser.close()
assert not failed,failed
print('TOTAL 12 PASS; offline DOM only, no actual site upload')
