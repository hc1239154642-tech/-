"""Offline real Chromium controls; never sends remote requests."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(os.environ.get('RUNTIME',Path(__file__).resolve().parents[1]))
bg=(R/'background.js').read_text(); src=bg[bg.index('async function advanceSearchResultContent('):bg.index('async function requireCollectorTab(')]
visual=(R/'adapters/visual-entry.js').read_text();results=[]
def ck(label,fn):
 try: fn(); results.append(True);print('PASS',label,flush=True)
 except Exception as e: results.append(False);print('FAIL',label,str(e)[:500],flush=True)
def eq(a,b): assert a==b,(a,b)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.route('**/*',lambda route:route.abort())
 def dynamic(total,lens,last_match,expected=None,at_end=True):
  page.set_content('<main style="height:50000px"><img src="data:image/png;base64,AA=="><div data-result-id="a"></div>'+''.join('<button>'+('show more results' if i==0 or last_match and i==total-1 else 'other')+'</button>' for i in range(total))+'</main>');page.evaluate('window.scrollTo(0,document.documentElement.scrollHeight)' if at_end else 'window.scrollTo(0,0)')
  return page.evaluate('''async ([src,lens,expected])=>{const loc=new URL(lens?'https://lens.google.com/search?vsrid=proof':'https://www.bing.com/images/search?q=wood');let clicks=0;const initialScroll=window.scrollY;document.querySelectorAll('button').forEach(n=>n.onclick=()=>{clicks++;const node=document.createElement('div');node.dataset.resultId='b';document.body.append(node)});const f=new Function('location','requireCollectorTab','executePageScript','JingSouResultReadiness','setTimeout',src+';return advanceSearchResultContent;')(loc,async()=>({url:loc.href}),async(_t,_c,s)=>[{result:await s.func(...s.args)}],{resultRoute:()=>true},fn=>fn());const result=await f(1,{id:lens?'google-lens':'bing-images',category:lens?'reverse':'keyword',template:loc.href},{url:loc.href,expectedDynamicMode:expected});if(expected&&result.reason==='DYNAMIC_REPLAY_MODE_CHANGED'&&window.scrollY!==initialScroll)throw Error('unexpected replay scroll');return {clicks,reason:result.reason||null,mode:result.mode||null};}''',[src,lens,expected])
 for lens,limit in [(False,400),(True,1200)]:
  ck(f'{limit} duplicate visible controls refused',lambda:eq(dynamic(2,lens,True),{'clicks':0,'reason':'AMBIGUOUS_DYNAMIC_CONTROL','mode':None}))
  ck(f'{limit} controls valid unique',lambda:eq(dynamic(limit,lens,False),{'clicks':1,'reason':None,'mode':'load-more'}));ck(f'{limit+1} controls hidden ambiguity refused',lambda:eq(dynamic(limit+1,lens,True),{'clicks':0,'reason':'DYNAMIC_PROBE_TRUNCATED','mode':None}));ck(f'{limit+1} controls unique not certified',lambda:eq(dynamic(limit+1,lens,False),{'clicks':0,'reason':'DYNAMIC_PROBE_TRUNCATED','mode':None}))
 ck("replay scroll proof blocks unexpected load-more click",lambda:eq(dynamic(1,False,False,"infinite-scroll"),{"clicks":0,"reason":"DYNAMIC_REPLAY_MODE_CHANGED","mode":None}));
 ck("replay load-more proof blocks unexpected scroll",lambda:eq(dynamic(0,False,False,"load-more",False),{"clicks":0,"reason":"DYNAMIC_REPLAY_MODE_CHANGED","mode":None}));
 def surface(id,url,html):
  page.set_content(html);return page.evaluate('''([src,id,url])=>{const loc=new URL(url);const doc=new Proxy(document,{get(t,k){if(k==='location')return loc;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v}});new Function('location','document',src)(loc,doc);const V=JingSouVisualEntry,meta=V.referenceMetadata(),h=V.scan(id,doc);const selector=meta.siteEntry?.[id]||meta.pinterest?.cameraSelector;return {status:h.status,matched:selector?document.querySelectorAll(selector).length:0};}''',[visual,id,url])
 ck('Lenso actual button and source selector',lambda:eq(surface('lenso','https://lenso.ai/en/results/abc','<button class="editor-settings__upload-button">Upload</button>'),{'status':'button-ready','matched':1}));ck('KZ camera and source selector',lambda:eq(surface('yandex-kz','https://yandex.kz/','<button><svg class="search3__svg_camera" width="24" height="24"></svg></button>'),{'status':'button-ready','matched':1}));ck('Pinterest camera and source selector',lambda:eq(surface('pinterest-lens','https://in.pinterest.com/lens-search/','<button><svg viewBox="0 0 24 24" width="24" height="24"><path d="M2 19c0 1.1.9 2 2 2h11v2H4"/></svg></button>'),{'status':'button-ready','matched':1}));ck('Pinterest panel not clicked again',lambda:eq(surface('pinterest-lens','https://in.pinterest.com/lens-search/','<button aria-expanded="true"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M2 19c0 1.1.9 2 2 2h11v2H4"/></svg></button>'),{'status':'panel-open','matched':1}))
 b.close()
print('TOTAL',sum(results),'/',len(results),flush=True);assert all(results)
