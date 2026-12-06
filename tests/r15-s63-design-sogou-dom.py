#!/usr/bin/env python3
"""Synthetic site-shaped DOM only; exercise production collector, not live websites."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
bg=(ROOT/'background.js').read_text(); collector=bg[bg.index('async function collectImagesFromTab('):bg.index('// P1/P0 diagnostic snapshot',bg.index('async function collectImagesFromTab('))]
rules=(ROOT/'adapters/result-rules.js').read_text(); vis=(ROOT/'adapters/visual-entry.js').read_text()
image='<a href="/detail/1"><img width="200" height="160" src="https://cdn.example.test/preview.jpg" data-original="https://cdn.example.test/full.jpg"></a>'
decoy='<a href="/detail/2"><img width="200" height="160" src="https://cdn.example.test/decoy.jpg"></a>'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=browser.new_page();page.route('**/*',lambda route:route.abort()); results=[]
 def test(label,fn):
  try:fn();results.append(True);print('PASS',label)
  except Exception as e:results.append(False);print('FAIL',label,str(e))
 def collect(eid,url,markup,n,prime=False):
  page.set_content(f'<base href="{url}">{markup}')
  r=page.evaluate('''async ([registry,source,id,url,prime])=>{new Function(registry)();window.__scrollCalls=0;const originalScroll=window.scrollTo;window.scrollTo=()=>{window.__scrollCalls++};const loc=new URL(url),doc=new Proxy(document,{get(t,k){if(k==='location')return loc;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;}});const run=async(_tab,_context,spec)=>[{result:await spec.func(...spec.args)}];const factory=new Function('executePageScript','executeReadAfterNavigation','location','document',source+'\\nreturn collectImagesFromTab;');try{const images=await factory(run,async(_t,op)=>op(),loc,doc)(1,{id,name:id},{primeScroll:prime,expectedUrl:url});if(window.__scrollCalls!==0)throw Error("unexpected scroll");return images;}finally{window.scrollTo=originalScroll;}}''',[rules,collector,eid,url,prime]);assert len(r)==n,(n,r)
  if n:assert all('decoy' not in x['url'] for x in r) and r[0]['originalCandidateUrl']=='https://cdn.example.test/full.jpg',r
 for eid,host,route in [('znzmo-visual','su.znzmo.com','/image-search/results'),('jjkjnet-visual','www.jjkjnet.com','/Home/Index/sotu_result.html')]:
  u='https://'+host; grid='<div data-testid="image-search-results">'+image+'</div>'
  for label,url,body,n in [('structured result',u+route,grid+decoy,1),('SPA result',u+'/',grid+decoy,1),('route alone is not a result',u+route,decoy,0),('hidden grid',u+route,'<section hidden>'+grid+'</section>'+decoy,0),('login grid',u+'/login',grid,0),('foreign host','https://example.test'+route,grid,0),('non HTTPS','http://'+host+route,grid,0),('unexpected port',u+':8443'+route,grid,0),('credential URL','https://a@'+host+route,grid,0)]:
   test(eid+' '+label,lambda eid=eid,url=url,body=body,n=n:collect(eid,url,body,n))
 for host in ['pic.sogou.com','image.sogou.com']:
  u='https://'+host; grid='<div class="imgbox">'+image+'</div>'
  for label,url,body,n in [('result',u+'/ris?query=fixture',grid+decoy,1),('landing false card',u+'/',grid,0),('generic class decoy',u+'/ris?query=fixture','<div class="img-preview">'+decoy+'</div>',0),('hidden result',u+'/ris?query=fixture','<div hidden>'+grid+'</div>',0),('wrong host','https://example.test/ris?query=fixture',grid,0),('non HTTPS','http://'+host+'/ris?query=fixture',grid,0)]:
   test(host+' '+label,lambda url=url,body=body,n=n:collect('sogou-visual',url,body,n))
 test('sogou no automatic priming even when caller asks',lambda:collect('sogou-visual','https://pic.sogou.com/ris?query=fixture','<div class="imgbox">'+image+'</div>',1,True))
 test('sogou card image directly selected',lambda:collect('sogou-visual','https://pic.sogou.com/ris?query=fixture',image.replace('<img ','<img class="img-item" '),1))
 test('sogou hidden first image does not hide second valid result',lambda:collect('sogou-visual','https://pic.sogou.com/ris?query=fixture','<div class="imgbox"><div hidden>'+decoy+'</div>'+image+'</div>',1))
 browser.close();print('TOTAL',sum(results),'PASS',len(results)-sum(results),'FAIL');raise SystemExit(0 if all(results) else 1)
