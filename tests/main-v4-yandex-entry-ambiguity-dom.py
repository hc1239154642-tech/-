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
 browser.close()
assert not failed,failed
print('TOTAL 7 PASS; offline DOM only, no actual site upload')
