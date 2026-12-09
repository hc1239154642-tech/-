from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; n=0
def ck(ok,name):
 global n
 assert ok,name
 n+=1;print('PASS',n,name,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(5000)
 page.set_content('''<main><button type=button aria-haspopup=dialog id=open>Image search</button><button type=button aria-haspopup=dialog id=bad>Delete account</button><form><button type=button aria-haspopup=dialog id=formbutton>Open</button></form><button type=button id=plain>Other</button><input type=file accept=image/png><img style="width:80px;height:60px"></main><dialog id=popup><p>Upload image</p><input id=modalFile type=file accept=image/png></dialog>''')
 page.add_script_tag(content=(root/'resource/collector.js').read_text());page.evaluate('''()=>{window.clicks=0;window.changes=0;window.inputs=0;document.querySelector('#open').onclick=()=>{clicks++;document.querySelector('#popup').showModal()};document.querySelector('main input[type=file]').onchange=()=>changes++;document.querySelector('main input[type=file]').oninput=()=>inputs++;}''')
 token=lambda i:f'01234567-0123-4123-8123-{i:012d}'
 def mark(kind,sel,i,timeout=1000):
  page.evaluate('([k,t,ms])=>{window.pending=ResourceCollector.markPageFeature(location.href,k,t,"pick",ms)}',[kind,token(i),timeout]);page.wait_for_selector('[data-jingsou-feature-picker]',state='attached');r=page.locator(sel).bounding_box();page.mouse.click(r['x']+r['width']/2,r['y']+r['height']/2);return page.evaluate('pending')
 def action(kind,i,mode):return page.evaluate('([k,t,m])=>ResourceCollector.markPageFeature(location.href,k,t,m)',[kind,token(i),mode])
 ck(mark('trigger','#open',1)['status']=='selected' and page.evaluate('clicks===0'),'trusted pick does not activate button')
 ck(action('trigger',1,'click-trigger')['status']=='click-dispatched' and page.evaluate('clicks===1&&document.querySelector("dialog").open'),'actual click opens declared dialog')
 ck(action('trigger',1,'click-trigger')['status']=='stale' and page.evaluate('clicks===1'),'consumed marker cannot replay')
 # Native top-layer dialog is a real continuation of the marked click.
 png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII='
 modal=mark('upload','#modalFile',20);ck(modal['status']=='selected','upload picker continues inside native top-layer dialog')
 ck(page.evaluate('([s,data,t])=>ResourceCollector.customUploadInput(location.href,s,data,t)',[modal['selector'],png,token(20)])=='' and page.locator('#modalFile').evaluate('e=>e.files.length')==1,'marked modal file handed off through existing upload adapter')
 page.evaluate('document.querySelector("dialog").close()');ck(action('upload',20,'verify')['status']=='stale','closed dialog invalidates upload identity')
 ck(mark('trigger','#open',2)['status']=='selected','fresh marker')
 page.evaluate('document.querySelector("#open").replaceWith(document.querySelector("#open").cloneNode(true))');ck(action('trigger',2,'click-trigger')['status']=='stale','replacement node rejected')
 ck(mark('trigger','#bad',3)['status']=='selected' and action('trigger',3,'click-trigger')['status']=='blocked','negative account/delete action blocked')
 ck(mark('trigger','#formbutton',4)['status']=='selected' and action('trigger',4,'click-trigger')['status']=='blocked','form-associated button blocked')
 ck(mark('trigger','#plain',5,300)['status']=='timeout','arbitrary button not selectable as trigger')
 r=mark('upload','main input[type=file]',6);ck(r['status']=='selected','upload marker captured')
 # Same real browser node, synthetic tiny PNG for file handoff (no remote upload).
 png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII='
 def upload(r,i):return page.evaluate('([s,data,t])=>ResourceCollector.customUploadInput(location.href,s,data,t)',[r['selector'],png,token(i)])
 ck(upload(r,99)!='' and page.evaluate('inputs===0&&changes===0'),'wrong marker token cannot dispatch file')
 ck(upload(r,6)=='' and page.evaluate('inputs===1&&changes===1&&document.querySelector("main input[type=file]").files.length===1'),'same node file handoff invokes existing input/change events')
 page.evaluate('document.querySelector("main input[type=file]").value=""');r=mark('upload','main input[type=file]',7);page.evaluate('document.querySelector("main input[type=file]").replaceWith(document.querySelector("main input[type=file]").cloneNode(true))');ck(upload(r,7)!='' and page.evaluate('document.querySelector("main input[type=file]").files.length===0'),'same selector replacement fails before file mutation')
 # Read a loaded local data image, intentionally refused as non-HTTPS.
 page.evaluate('src=>{document.querySelector("img").src=src}',png);page.wait_for_function('document.querySelector("img").naturalWidth>0');ck(mark('image','img',8)['status']=='selected' and action('image',8,'image-read')['status']=='unavailable','local data URL never promoted to network image')
 # Managed browser blocks remote navigation; synthetic DOM properties test receipt only.
 page.evaluate('''()=>{const e=document.querySelector('img');Object.defineProperty(e,'currentSrc',{value:'https://cdn.example.com/image.png'});Object.defineProperty(e,'naturalWidth',{value:3000});Object.defineProperty(e,'naturalHeight',{value:2000})}''');r=action('image',8,'image-read');ck(r=={'status':'image-observed','url':'https://cdn.example.com/image.png','width':3000,'height':2000},'read-only HTTPS image receipt (synthetic dimensions, not live original)')
 page.add_script_tag(content=(root/'gallery-quality.js').read_text());ck(page.evaluate('r=>JingSouGalleryQuality.classify({url:r.url,width:r.width,height:r.height}).status',r)=='preview-large','shared gallery classification does not certify original')
 b.close()
print('TOTAL',n,'PASS; real offline DOM, no remote upload; image HTTPS receipt simulated')
