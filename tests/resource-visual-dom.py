from pathlib import Path
from playwright.sync_api import sync_playwright
import re, base64
from io import BytesIO
from PIL import Image
root=Path(__file__).resolve().parents[1]
html=re.sub(r'<script[^>]*></script>|<link[^>]*>','',(root/'resource/hub.html').read_text())
def png(color):
 b=BytesIO();Image.new('RGB',(32,32),color).save(b,format='PNG');return b.getvalue()
red,blue=png('red'),png('blue')
saved={'tree':[{'title':'Site','url':'https://example.org/'}],'rules':{},'collection':{'query':'book','requested':1,'createdAt':'2026-11-25T00:00:00Z','errors':[],'batches':[{'siteId':'0','site':'Site','items':[{'title':'Blue','url':'https://example.org/blue','cover':'https://example.org/blue.png'},{'title':'Red','url':'https://example.org/red','cover':'https://example.org/red.png'},{'title':'No cover','url':'https://example.org/none'}]}]}}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_content(html)
 page.evaluate('''([s,red,blue])=>{window.fixture=s;window.requests=[];window.allow=true;window.chrome={storage:{local:{get:async k=>({[k]:k==='resourceHubAlphaV1'?structuredClone(fixture):undefined})}},permissions:{request:async()=>allow}};window.fetch=async(url,opts)=>{requests.push({url,credentials:opts.credentials});return new Response(Uint8Array.from(atob(url.endsWith('red.png')?red:blue),c=>c.charCodeAt(0)),{headers:{'content-type':'image/png'}})};}''',[saved,base64.b64encode(red).decode(),base64.b64encode(blue).decode()])
 for f in ['resource/core.js','resource/collector.js','resource/catalog.js','visual-score.js','resource/visual.js','research/history-store.js','resource/history-outbox.js','resource/hub.js']:page.add_script_tag(content=(root/f).read_text())
 page.wait_for_selector('#resources article');assert page.locator('#resources article strong').all_text_contents()==['Blue','Red','No cover'];assert page.evaluate('requests.length')==0
 page.locator('#referenceImage').set_input_files({'name':'red.png','mimeType':'image/png','buffer':red});page.evaluate('allow=false');page.click('#compareImages');page.wait_for_function("document.querySelector('#status').textContent.includes('未授权')");assert page.evaluate('requests.length')==0
 page.evaluate('allow=true');page.click('#compareImages');page.wait_for_function("document.querySelector('#status').textContent.includes('像素比较 2/2')");assert page.locator('#resources article strong').all_text_contents()==['Red','Blue','No cover'];assert '100%' in page.locator('#resources article').first.inner_text();assert '像素相似度' not in page.locator('#resources article').last.inner_text();assert page.evaluate('requests.every(r=>r.credentials===\'omit\')');assert page.evaluate('requests.length')==2
 page.click('#resetVisual');assert page.locator('#resources article strong').all_text_contents()==['Blue','Red','No cover'];assert '像素相似度' not in page.locator('#resources').inner_text()
 page.locator('#resources article').first.get_by_role('button',name='加载封面').click();page.wait_for_function("document.querySelector('#resources article img')?.naturalWidth===32");assert page.evaluate('requests.length')==3
 assert page.evaluate('requests[2].credentials')=='omit'
 print('12 visual DOM checks PASS (real local bitmap pixels, mocked network and extension APIs)');b.close()
