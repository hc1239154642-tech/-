from pathlib import Path
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parents[1]; n=0
def ck(v,label):
 global n
 assert v,label
 n+=1; print('PASS',n,label,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']); page=b.new_page();page.set_default_timeout(4000)
 page.set_content('''<main><form role="search"><input type="search" name="q" value="PRIVATE_VALUE"><button type="submit">Search</button></form><article><a href="/private?token=SECRET">Detail</a><img style="width:80px;height:60px" alt="sample"></article><input type="file"><select><option>secret</option></select><button id="next">Next</button><div hidden><input type="search"></div><form><input type="password"><input type="search" id="bad"></form></main>''')
 page.add_script_tag(content=(root/'resource/collector.js').read_text());page.evaluate('''()=>{window.clicked=0;document.querySelector('main').addEventListener('click',()=>clicked++);window.submitted=0;document.forms[0].addEventListener('submit',e=>{e.preventDefault();submitted++});}''')
 def start(kind,token,timeout=2000):
  page.evaluate('([k,t,ms])=>{window.pending=ResourceCollector.markPageFeature(location.href,k,t,"pick",ms)}',[kind,token,timeout]);page.wait_for_selector('[data-jingsou-feature-picker]',state='attached')
 def click(sel):
  r=page.locator(sel).bounding_box();page.mouse.click(r['x']+r['width']/2,r['y']+r['height']/2)
 def result():return page.evaluate('pending')
 def verify(kind,token):return page.evaluate('([k,t])=>ResourceCollector.markPageFeature(location.href,k,t,"verify")',[kind,token])
 token=lambda i:f'01234567-0123-4123-8123-{i:012d}'
 for i,(kind,sel) in enumerate([('search','input[name=q]'),('results','article'),('image','img'),('detail','article a'),('upload','input[type=file]'),('filter','select'),('pagination','#next')],1):
  start(kind,token(i));click(sel);r=result();ck(r['status']=='selected' and page.evaluate('s=>document.querySelectorAll(s).length',r['selector'])==1 and verify(kind,token(i))=={'status':'current','selector':r['selector']},kind+' trusted click and recheck')
  ck('PRIVATE' not in json.dumps(r) and 'SECRET' not in json.dumps(r) and page.evaluate('clicked===0&&submitted===0') and page.locator('[data-jingsou-feature-picker]').count()==0,kind+' no activation, value exposure or overlay leak')
 ck(verify('search',token(99))['status']=='stale','wrong token cannot reuse evidence')
 page.evaluate('()=>{const e=document.querySelector("article");e.replaceWith(e.cloneNode(true))}');ck(verify('results',token(2))['status']=='stale' and verify('image',token(3))['status']=='stale','same URL same structure replacement invalidates node identity')
 start('results',token(8));click('article');ck(result()['status']=='selected','fresh marker after replacement')
 page.evaluate('()=>document.querySelector("article").append(document.createElement("span"))');ck(verify('results',token(8))['status']=='stale','same URL subtree structural change invalidates evidence')
 start('search',token(9),350);click('#bad');ck(result()['status']=='timeout','password form not markable')
 start('search',token(10));page.keyboard.press('Escape');ck(result()['status']=='cancelled' and page.locator('[data-jingsou-feature-picker]').count()==0,'Escape cleanup')
 start('search',token(11),300);page.evaluate('()=>document.querySelector("[data-jingsou-feature-picker]").dispatchEvent(new MouseEvent("click",{bubbles:true,clientX:25,clientY:25}))');ck(result()['status']=='timeout','synthetic clicks do not mark')
 start('search',token(12));page.evaluate('()=>document.querySelector("[data-jingsou-feature-picker]").remove()');ck(result()['status']=='context-changed','removed overlay invalidates operation')
 start('search',token(13));ck(page.evaluate('t=>ResourceCollector.markPageFeature(location.href,"filter",t)',token(14))['status']=='unavailable','concurrent marker rejected');page.keyboard.press('Escape');ck(result()['status']=='cancelled','original operation cancels cleanly')
 # Actual boundary scan: article with 255 descendants (256 total) accepted, one more rejected.
 for count in (255,256):
  page.evaluate('n=>{document.querySelector("article").innerHTML="<span></span>".repeat(n);document.querySelector("article").style.height="40px"}',count)
  start('results',token(20+count),350);click('article');ck(result()['status']==('selected' if count==255 else 'timeout'),f'bounded structure {count+1} nodes')
 # Bisection re-executes the actual picker for each candidate size.
 lo,hi,probes=0,513,0
 while hi-lo>1:
  mid=(lo+hi)//2
  page.evaluate('n=>{document.querySelector("article").innerHTML="<span></span>".repeat(n-1);document.querySelector("article").style.height="40px"}',mid)
  start('results',token(2000+probes),300);click('article');r=result();probes+=1
  if r['status']=='selected':lo=mid
  else:
   assert r['status']=='timeout',r
   hi=mid
 print('BISECTION',json.dumps({'lo':lo,'hi':hi,'probes':probes}),flush=True)
 ck(lo==256 and hi==257,'actual picker bisection boundary')
 b.close()
print('TOTAL',n,'PASS; offline Chromium trusted input, no live site or extension host',flush=True)
