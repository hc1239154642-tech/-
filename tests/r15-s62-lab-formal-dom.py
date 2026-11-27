"""Offline DOM: actual lab HTML and scripts; mock extension API, no network."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; source=root/'visual-v4/index.html'; html=source.read_text()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']); page=b.new_page();page.route('**/*',lambda route:route.abort()); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content(re.sub(r'<script\b[^>]*>.*?</script>|<meta[^>]*http-equiv="Content-Security-Policy"[^>]*>','',html,flags=re.S))
 page.evaluate('''()=>{window.calls=[];window.chrome={storage:{local:{get:async()=>({hiddenEngineKeys:['deleted:google-images']})}},runtime:{sendMessage:async m=>{calls.push(m);return {ok:true,taskId:'formal'}}}};window.confirm=()=>true;}''')
 for script in re.findall(r'<script[^>]*src="([^"]+)"',html):page.add_script_tag(content=(source.parent/script).read_text())
 page.wait_for_function("document.querySelector('#formalEngine').options.length===103")
 assert page.locator('#formalEngine option[value=google-images]').count()==0
 print('PASS hidden/deleted engine excluded')
 page.select_option('#formalEngine','google-hk-images');assert page.locator('#formalFacets p').count()==16
 assert 'R02' in page.locator('#formalFacets').inner_text();assert page.locator('#formalRun').is_disabled()
 print('PASS same 16 rule facets and no automatic launch')
 page.fill('#formalValue','庭院');page.check('#formalConsent');page.fill('#formalValue','庭院 植物');assert page.locator('#formalRun').is_disabled()
 print('PASS changed input revokes consent')
 page.check('#formalConsent');page.click('#formalRun');page.wait_for_function("calls.length===1&&document.querySelector('#formalStatus').textContent.includes('正式图库已打开')")
 assert page.evaluate('calls[0]')=={'type':'labRunFormalSearch','engineId':'google-hk-images','mode':'keyword','value':'庭院 植物','consent':True}
 assert page.locator('#formalRun').is_disabled()
 print('PASS explicit formal launch, no duplicate submit')
 page.select_option('#formalEngine','lenso');assert page.locator('#formalFileLabel').is_visible();page.check('#formalConsent');assert page.locator('#formalRun').is_disabled()
 # selecting a new file revokes consent, local file uses same formal endpoint
 from base64 import b64decode
 png=b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aB9sAAAAASUVORK5CYII=')
 page.locator('#formalFile').set_input_files({'name':'a.png','mimeType':'image/png','buffer':png});assert page.locator('#formalRun').is_disabled();page.check('#formalConsent');page.click('#formalRun');page.wait_for_function('calls.length===2&&document.querySelector("#formalRun").disabled')
 assert page.evaluate('calls[1].mode')=='file' and page.evaluate('calls[1].engineId')=='lenso' and page.evaluate('calls[1].value.startsWith("data:image/png;base64,")')
 page.select_option('#formalEngine','lianty');assert page.locator('#formalFileLabel').is_hidden();page.check('#formalConsent');assert page.locator('#formalRun').is_disabled();assert page.evaluate('calls.length')==2
 print('PASS local file launch and desktop-only engine blocked')
 page.evaluate("""()=>{const id='v4g-12345678-1234-1234-1234-123456789abc';const rows=groups.parse('manual','v4-copyseeker',[{imageUrl:'https://img.example.org/a.png',sourceUrl:'https://source.example.org/a'},{imageUrl:'https://img.example.org/a.png',sourceUrl:'https://source.example.org/b'}]);history=groups.append(groups.empty(),{id,title:'test',rev:0,now:1,items:rows}).state;known=true;populate();document.querySelector('#group').value=id;chrome.runtime.getManifest=()=>({version:'4.0.0.24'});URL.createObjectURL=blob=>{window.exported=blob;return 'blob:test'};URL.revokeObjectURL=()=>{};HTMLAnchorElement.prototype.click=function(){window.exportName=this.download};}""")
 page.click('#export');data=page.evaluate('async()=>JSON.parse(await exported.text())');assert data['productionImport'] is False and len(data['group']['items'])==2 and len(data['evidence'])==1
 assert len(data['evidence'][0]['sourcePages'])==2 and data['evidence'][0]['verification']=='UNVERIFIED';assert re.match(r'镜搜-实验室审查组-V4\.0\.0\.24-\d{8}-\d{6}\.json',page.evaluate('exportName'))
 print('PASS actual export keeps raw rows, shared source evidence and versioned filename')
 assert not errors,errors
 b.close()
print('TOTAL 6 PASS; offline real DOM, mock runtime')
