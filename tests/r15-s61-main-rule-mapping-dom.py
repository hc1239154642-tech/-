#!/usr/bin/env python3
"""Offline DOM regression with actual production rule registry and collector."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import html,json
ROOT=Path(__file__).resolve().parents[1]
bg=(ROOT/'background.js').read_text()
collector=bg[bg.index('async function collectImagesFromTab('):bg.index('// P1/P0 diagnostic snapshot',bg.index('async function collectImagesFromTab('))]
rules=(ROOT/'adapters/result-rules.js').read_text()
meta=html.escape(json.dumps({'turl':'https://thumb.example.test/a.jpg','murl':'https://cdn.example.test/original.jpg','purl':'https://publisher.example.test/post','t':'Garden'}),quote=True)
bing=f'<a class="iusc" m="{meta}"><img src="https://thumb.example.test/a.jpg" width="200" height="160"></a>'
pin='<a href="https://www.pinterest.com/pin/1234/"><img width="200" height="160" src="https://i.pinimg.com/236x/a.jpg"></a><img width="400" height="300" src="https://example.test/decoy.jpg">'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 page=browser.new_page();page.route('**/*',lambda route: route.abort());n=0
 for base,codes,markup in [('bing-images',['','us','uk','de','fr','jp','ca','au','hk'],bing),('pinterest',['','us','uk','de','fr','jp'],pin)]:
  for code in codes:
   eid=base+('-'+code if code else '')
   url='https://www.bing.com/images/search?q=garden' if base=='bing-images' else 'https://'+('in' if not code else 'www' if code=='us' else code)+'.pinterest.com/search/pins/?q=garden'
   page.set_content(f'<base href="{url}">{markup}')
   result=page.evaluate('''async ([registry,source,id,url])=>{new Function(registry)();const loc=new URL(url),doc=new Proxy(document,{get(t,k){if(k==='location')return loc;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;}});const run=async(_tab,_context,spec)=>[{result:await spec.func(...spec.args)}];const factory=new Function('executePageScript','executeReadAfterNavigation','location','document',source+'\\nreturn collectImagesFromTab;');return factory(run,async(_t,op)=>op(),loc,doc)(1,{id,name:id},{primeScroll:false,expectedUrl:url});}''',[rules,collector,eid,url])
   assert len(result)==1,(eid,result)
   assert result[0]['engineId']==eid,(eid,result)
   if base=='bing-images':
    assert result[0]['sourcePage']=='https://publisher.example.test/post' and result[0]['originalCandidateUrl']=='https://cdn.example.test/original.jpg',(eid,result)
   else:
    assert '/pin/1234/' in result[0]['sourcePage'] and 'decoy' not in result[0]['url'],(eid,result)
   n+=1;print('PASS',eid)
 # A second image outside the structured card is not suppressed merely because
 # the first card's node is already accounted for; distinct original URLs stay distinct.
 url='https://www.bing.com/images/search?q=garden'
 other_meta=html.escape(json.dumps({'turl':'https://thumb.example.test/a.jpg','murl':'https://cdn.example.test/other.jpg','purl':'https://publisher.example.test/other','t':'Other'}),quote=True)
 page.set_content(f'<base href="{url}">{bing}<a class="iusc" m="{other_meta}"><img src="https://thumb.example.test/a.jpg" width="200" height="160"></a><img src="https://independent.example.test/unique.jpg" width="200" height="160">')
 result=page.evaluate('''async ([registry,source,url])=>{new Function(registry)();const loc=new URL(url),doc=new Proxy(document,{get(t,k){if(k==='location')return loc;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;}});const run=async(_tab,_context,spec)=>[{result:await spec.func(...spec.args)}];const factory=new Function('executePageScript','executeReadAfterNavigation','location','document',source+'\\nreturn collectImagesFromTab;');return factory(run,async(_t,op)=>op(),loc,doc)(1,{id:'bing-images',name:'Bing'},{primeScroll:false,expectedUrl:url});}''',[rules,collector,url])
 assert {x['originalUrl'] for x in result}=={'https://cdn.example.test/original.jpg','https://cdn.example.test/other.jpg','https://independent.example.test/unique.jpg'},result
 assert len(result)==3,result
 n+=1;print('PASS separate original evidence and independent image preserved')
 browser.close()
 print('TOTAL',n,'PASS')
