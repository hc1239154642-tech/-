"""Offline actual DOM + File/DataTransfer; no live upload."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(os.environ.get('RUNTIME',Path(__file__).resolve().parents[1]))
sources=[(R/f).read_text() for f in ('adapters/upload-rules.js','adapters/upload-confirmation.js','adapters/visual-entry.js','adapters/upload-runtime.js')]
url='https://www.3d66.com/'
button='<button class="search_image_search">搜索相似图片</button>'
icon='<svg width="24" height="24"><use href="#tepeng-paizhao"/></svg>'
file='<input type=file id=newNavUploaderInput accept="image/*">'
results=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']); q=b.new_page(); q.route('**/*',lambda r:r.abort())
 def setup(body,loc=url,extra=''):
  q.set_content(body);q.evaluate('''([loc,sources,extra])=>{const u=new URL(loc);const d=new Proxy(document,{get(t,k){if(k==='location')return u;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v}});for(const s of sources)new Function('location','document',s)(u,d);window.clicks=0;window.changes=0;document.onclick=()=>clicks++;document.onchange=()=>changes++;new Function(extra)();}''',[loc,sources,extra])
 def test(name,fn):
  try:fn();results.append(True);print('PASS',name,flush=True)
  except Exception as e:results.append(False);print('FAIL',name,str(e)[:800],flush=True)
 def eq(a,b):assert a==b,(a,b)
 def scan(body,expected,loc=url):
  setup(body,loc);eq(q.evaluate("()=>JingSouVisualEntry.scan('3d66-image').status"),expected)
 for name,body,expected,loc in [('text',button,'button-ready',url),('SVG','<button>'+icon+'</button>','button-ready',url),('same action text + SVG',button.replace('</button>',icon+'</button>'),'button-ready',url),('duplicate',button+button,'ambiguous',url),('hidden','<div hidden>'+button+'</div>','not-found',url),('AI unrelated','<input type=file id=aiNavUploaderInput>'+button,'button-ready',url),('ready takes precedence',file+button,'input-ready',url),('duplicate file',file+file+button,'ambiguous',url),('disabled file',file.replace('type=file','type=file disabled')+button,'unsafe',url),('unsafe ancestor','<fieldset disabled>'+file+'</fieldset>'+button,'unsafe',url),('wrong host',button,'unsupported','https://example.test/'),('port',button,'unsupported','https://www.3d66.com:8443/'),('unknown path',button,'unsupported','https://www.3d66.com/accounting'),('login',button,'login','https://www.3d66.com/login'),('known result path','<div class=related-search-upload><input type=file accept="image/*"></div>','input-ready','https://www.3d66.com/sotu/search_result/index?file_img=a')]:
  test(name,lambda body=body,expected=expected,loc=loc:scan(body,expected,loc))
 def run(body,extra,expected):
  setup(body,url,extra);r=q.evaluate('''async url=>{const c=document.createElement('canvas');c.width=c.height=256;const ok=await JingSouUploadRuntime.start({engineId:'3d66-image',origin:new URL(url).origin,entryUrl:url,dataUrl:c.toDataURL()});const e=JingSouUploadRuntime.lastEvidence;return [ok,clicks,changes,!!e.handoffAttempted,e.errorCode,e.steps.some(x=>x.stage==='ENTRY_FOUND'),JingSouUploadConfirmation.noHandoffEvidence(e)];}''',url);eq(r,expected)
 test('ready file no camera click',lambda:run(file+button,'',[True,0,1,True,'',False,False]))
 test('camera to file single handoff',lambda:run(button,"document.querySelector('button').onclick=()=>document.body.insertAdjacentHTML('beforeend','<input type=file id=newNavUploaderInput accept=image/*>')",[True,1,1,True,'',True,False]))
 test('duplicate camera stops without click',lambda:run(button+button,'',[False,0,0,False,'UPLOAD_CONTROL_AMBIGUOUS',False,False]))
 test('click throws after side effect no replay',lambda:run(button,"const b=document.querySelector('button');b.click=()=>{clicks++;throw Error('after side effect')}",[False,1,0,False,'UPLOAD_ENTRY_CLICK_UNVERIFIED',True,False]))
 test('occupied input no overwrite',lambda:run(file+button,"const dt=new DataTransfer();dt.items.add(new File(['x'],'old.png',{type:'image/png'}));document.querySelector('input').files=dt.files",[False,0,0,False,'UPLOAD_IN_PROGRESS',False,False]))
 def bisect():
  low,high=1,128;trace=[]
  while low<high:
   m=(low+high)//2;setup(button+('<div hidden>'+button+'</div>')*(m-1));status=q.evaluate("()=>JingSouVisualEntry.scan('3d66-image').status");trace.append((m,status));assert status in ('button-ready','ambiguous'),status
   if status=='ambiguous':high=m
   else:low=m+1
  eq(low,65);print('BISECT',trace,flush=True)
 test('candidate limit bisection',bisect)
 b.close()
print('TOTAL',sum(results),'/',len(results),flush=True);assert all(results)
