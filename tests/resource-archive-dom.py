from playwright.sync_api import sync_playwright
from pathlib import Path
import re,json
root=Path(__file__).resolve().parents[1]/'resource'
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',(root/'hub.html').read_text())
old={'tree':[{'id':'0','title':'Old','url':'https://old.example/','disabled':False}],'rules':{},'collectRules':{},'collection':None}
new={'tree':[{'id':'0','title':'New','url':'https://new.example/','disabled':False}],'rules':{'0':'https://new.example/?q={query}'},'collectRules':{},'collection':None}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content(html)
 page.evaluate('''s=>{window.fixture={resourceHubAlphaV1:s};window.deny=false;window.approve=true;window.confirm=()=>approve;Object.defineProperty(navigator,'locks',{value:{request:async(k,fn)=>fn()}});window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(fixture[k])}),set:async o=>{if(deny)throw Error('disk full');Object.assign(fixture,structuredClone(o));}}}};window.exported=null;URL.createObjectURL=b=>{b.text().then(t=>window.exported=JSON.parse(t));return 'blob:mock'};URL.revokeObjectURL=()=>{};HTMLAnchorElement.prototype.click=function(){window.exportFilename=this.download};}''',old)
 page.evaluate('v=>{chrome.runtime=chrome.runtime||{};chrome.runtime.getManifest=()=>({version:v})}',__import__('json').loads((root/'../manifest.json').read_text())['version'])
 for f in ['core.js','collector.js','catalog.js','../research/history-store.js','history-outbox.js','../export-names.js','hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_selector('#tree input');page.click('#exportArchive');page.wait_for_function('exported!==null');assert page.evaluate('exported.data')==old;assert re.fullmatch(r'镜搜-资源库-V[0-9.]+-\d{8}-\d{6}\.json',page.evaluate('exportFilename'))
 def upload(data,expected):
  page.locator('#importArchive').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':json.dumps(data).encode()});page.wait_for_function('(t)=>document.querySelector("#status").textContent.includes(t)',arg=expected)
 env={'format':'jingsou-resource-hub','version':1,'data':new}
 page.evaluate('approve=false');page.locator('#importArchive').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':json.dumps(env).encode()});page.wait_for_function("document.querySelector('#importArchive').value==='' && !busy");assert page.evaluate('fixture.resourceHubAlphaV1')==old
 page.evaluate('approve=true;deny=true');upload(env,'disk full');assert page.evaluate('fixture.resourceHubAlphaV1')==old
 page.evaluate('deny=false');upload({**env,'version':2},'不支持');assert page.evaluate('fixture.resourceHubAlphaV1')==old
 upload(env,'备份已导入');assert page.evaluate('fixture.resourceHubAlphaV1')==new;assert page.evaluate('fixture.resourceHubAlphaV1Backup')==old;assert page.locator('#tree').inner_text()=='New'
 page.click('#all');page.fill('#keyword','PPT');page.click('#plan');assert page.locator('#results a').get_attribute('href')=='https://new.example/?q=PPT'
 print('8 archive DOM checks PASS (mock extension storage; download interception)');b.close()
