'''Actual offline Chromium DOM, local intercepted HTTPS fixtures, no external traffic.'''
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
R=Path(__file__).resolve().parents[1]; origin='https://localhost'; url=origin+'/results'; n=0
def ck(label,ok):
 global n
 assert ok,label
 n+=1;print('PASS',n,label,flush=True)
frame={'card':'section:nth-of-type(1) > article','title':':scope > h2:nth-of-type(1)','link':':scope > a:nth-of-type(1)','cover':'','scopedRoot':'body > iframe:nth-of-type(1)','scopedFrameUrl':origin+'/embed/results'}
def cards(a,b):return '<section>'+''.join(f'<article><h2>Item {i}</h2><a href="item{i}">details</a></article>' for i in range(a,b+1))+'</section>'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page()
 def serve(route):
  u=route.request.url
  body=cards(1,2) if u.endswith('/embed/results') else '<iframe src="/embed/results" style="width:600px;height:300px"></iframe>' if u==url else '<main></main>'
  route.fulfill(status=200,content_type='text/html; charset=utf-8',body='<!doctype html><meta charset=utf-8><body>'+body+'</body>')
 page.route('**/*',serve);page.goto(url)
 for f in ['resource/collector.js','bookmark-import.js','resource/engine-rule-seeds.js']:page.add_script_tag(content=(R/f).read_text())
 read=lambda:page.evaluate('([u,r])=>{try{return ResourceCollector.extract(u,r,{frameReceipt:true})}catch(e){return {error:e.message}}}',[url,frame])
 a=read();ck('same-origin actual iframe formal extraction + child-relative URL',len(a.get('items',[]))==2 and a['items'][0]['url']==origin+'/embed/item1' and bool(a.get('frameToken')));ck('same frame twice retains actual document receipt',read()==a)
 page.evaluate('()=>{const f=document.querySelector("iframe");f.contentWindow.location.reload()}');page.wait_for_timeout(300);z=read();ck('same-URL new child document has different receipt',len(z.get('items',[]))==2 and z['frameToken']!=a['frameToken'])
 page.evaluate('document.querySelector("iframe").setAttribute("sandbox","")');ck('sandbox scope rejected','error' in read());page.evaluate('document.querySelector("iframe").removeAttribute("sandbox");document.querySelector("iframe").srcdoc="<p>foreign</p>"');ck('srcdoc scope rejected','error' in read());page.evaluate('document.querySelector("iframe").removeAttribute("srcdoc");document.querySelector("iframe").src="https://other.test/embed/results"');ck('unapproved cross-origin frame fails closed','error' in read())
 valid='<form action="/find"><input type="search" name="q" value="PRIVATE"><select name="sort"><option value="recent">Recent</option></select><select name="lang"><option value="en">English</option></select></form>'
 def forms(body):
  page.evaluate('x=>document.body.innerHTML=x',body);return page.evaluate('u=>ResourceCollector.discoverSearchForms(u)',url)
 f=forms(valid);ck('multi-field real DOM form and no input payload',f['candidates'][0]['template']==origin+'/find?q={query}&sort=recent&lang=en' and 'PRIVATE' not in json.dumps(f));ck('formal handoff same template',page.evaluate('x=>JingSouBookmarks.formEntry(x,location.origin).template',f['candidates'][0]['template'])==f['candidates'][0]['template'])
 for label,x in [('private key',valid.replace('name="lang"','name="token"')),('hidden option field',valid.replace('<select name="lang">','<select hidden name="lang">')),('implicit option value',valid.replace(' value="en"','')),('disabled option',valid.replace('value="en"','value="en" disabled')),('inert form','<div inert>'+valid+'</div>')]:ck('form refuses '+label,not forms(x)['candidates'])
 page.evaluate('''()=>{document.body.innerHTML='<div id="host" style="display:block;height:3500px"></div>';const root=document.querySelector('#host').attachShadow({mode:'open'});root.innerHTML='<section><article><h2>One</h2><a href="/one">One</a></article><article><h2>Two</h2><a href="/two">Two</a></article></section>';window.addEventListener('scroll',()=>{if(scrollY>100&&!root.querySelector('[data-added]'))root.querySelector('section').insertAdjacentHTML('beforeend','<article data-added><h2>Three</h2><a href="/three">Three</a></article><article><h2>Four</h2><a href="/four">Four</a></article>')});}''')
 scroll={k:v for k,v in frame.items() if k!='scopedFrameUrl'};scroll.update(scopedRoot='body > div:nth-of-type(1)',scrollPlan={'steps':2,'delay':100})
 result=page.evaluate('''async ([u,r])=>{const chrome={tabs:{get:async()=>({id:7,url:u,status:'complete'})},permissions:{contains:async()=>true},scripting:{executeScript:async o=>[{frameId:0,documentId:'offline-top-document',result:await o.func(...(o.args||[]))}]}};return ResourceCollector.collectBoundScroll(chrome,7,u,r)}''',[url,scroll]);ck('actual scroll loads two new shadow rows through formal extractor',len(result['initial'])==2 and len(result['items'])==4 and result['lastGrowth']>=1);ck('original scroll position restored',page.evaluate('scrollY')==0)
 page.evaluate('''()=>{document.body.innerHTML='<img src="/image.png">';document.head.insertAdjacentHTML('beforeend','<link rel="canonical" href="/results"><link rel="image_src" href="/image.png"><script type="application/ld+json">{"@type":"ImageObject","contentUrl":"/image.png"}</script>')}''')
 claim=lambda image:page.evaluate('([u,i])=>{try{return ResourceCollector.inspectPublisherImageDeclaration(u,i)}catch(e){return {error:e.message}}}',[url,image]);a=claim(origin+'/image.png');ck('actual publisher metadata recognized, no authority claim',a.get('claims')==['image-src','imageobject-content-url'] and a['authorityVerified'] is False);ck('cross-origin publisher claim refused','error' in claim('https://other.test/image.png'));page.evaluate('document.querySelector("link[rel=canonical]").href="/other"');ck('canonical mismatch refused','error' in claim(origin+'/image.png'))
 page.evaluate('''()=>{document.body.innerHTML='<div inert><button class="entry">Upload image</button><input class="file" type="file" accept="image/*"></div><fieldset disabled><input class="file" type="file" accept="image/*"></fieldset><button class="entry" style="opacity:0">Upload image</button><button class="entry">Upload image</button><input class="file" type="file" accept="image/*">'}''')
 probe=page.evaluate('u=>JingSouEngineRuleSeeds.probe(u,null,[".file"],{id:"offline-engine",result:null,upload:[".file"],entry:".entry",popup:null,semantic:true,blocked:false,patterns:[]})',url)['observation'];ck('engine probe excludes hidden/inert entry and disabled or inert upload',probe['entry']['visible']==1 and probe['selectorChecks'][0]['eligible']==1 and probe['files']['blocked']==2 and probe['executionAllowed'] is False)
 b.close()
print('TOTAL',n,'PASS; actual offline Chromium; simulated extension API; no live sites')
