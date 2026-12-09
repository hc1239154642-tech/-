"""Actual DOM and production upload runtime; no remote requests."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(os.environ.get('RUNTIME',Path(__file__).resolve().parents[1]))
sources=[(R/f).read_text() for f in ('adapters/upload-rules.js','adapters/upload-confirmation.js','adapters/visual-entry.js','adapters/upload-runtime.js')]
results=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']); page=b.new_page();page.route('**/*',lambda route:route.abort())
 def setup(body,url,extra=''):
  page.set_content(body);page.evaluate('''([url,sources,extra])=>{const loc=new URL(url);const doc=new Proxy(document,{get(t,k){if(k==='location')return loc;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v}});for(const s of sources)new Function('location','document',s)(loc,doc);new Function(extra)();}''',[url,sources,extra])
 def check(name,fn):
  try: fn();results.append(True);print('PASS',name,flush=True)
  except AssertionError as e: results.append(False);print('FAIL',name,str(e)[:800],flush=True)
 def eq(a,b): assert a==b,(a,b)
 def upload(name,attrs,expected,extra='',wrapper='',provider='google-lens',url='https://lens.google.com/'):
  setup(wrapper.format('<input type=file '+attrs+'>') if wrapper else '<input type=file '+attrs+'>',url,extra)
  result=page.evaluate('''async ([id,url])=>{const c=document.createElement('canvas');c.width=c.height=256;let changes=0;const n=document.querySelector('input');n.addEventListener('change',()=>changes++);const ok=await JingSouUploadRuntime.start({engineId:id,origin:new URL(url).origin,entryUrl:url,dataUrl:c.toDataURL()});return [ok,Array.from(n.files,x=>x.name),changes,JingSouUploadRuntime.lastEvidence.handoffAttempted]}''',[provider,url])
  check(name,lambda:eq(result,expected))
 def scan(name,body,id='google-lens',url='https://lens.google.com/',expected='ambiguous'):
  setup(body,url);check(name,lambda:eq(page.evaluate('id=>JingSouVisualEntry.scan(id).status',id),expected))
 ok=[True,['jingsou-image.png'],1,True];no=[False,[],0,False]
 upload('exact Google valid','name=encoded_image accept="image/*"',ok)
 upload('exact Google occupied','name=encoded_image accept="image/*"',[False,['old.png'],0,False],"const dt=new DataTransfer();dt.items.add(new File(['old'],'old.png',{type:'image/png'}));document.querySelector('input').files=dt.files")
 upload('exact Bing incompatible MIME','id=sb_fileinput accept="image/jpeg"',no,provider='bing-visual',url='https://www.bing.com/images/')
 upload('exact Google fieldset disabled','name=encoded_image',no,wrapper='<fieldset disabled>{}</fieldset>')
 upload('exact Google ancestor profile','name=encoded_image',no,wrapper='<form id=profile><div>{}</div></form>')
 upload('exact Google input event replaces file','name=encoded_image',[False,['other.png'],0,True],"document.querySelector('input').addEventListener('input',e=>{const dt=new DataTransfer();dt.items.add(new File(['other'],'other.png',{type:'image/png'}));e.target.files=dt.files})")
 upload('exact Google input event disables control','name=encoded_image',[False,['jingsou-image.png'],0,True],"document.querySelector('input').addEventListener('input',e=>e.target.disabled=true)")
 scan('Google duplicate camera','<button aria-label="Search by image">a</button><button aria-label="Search by image">b</button>')
 scan('Google one camera','<button aria-label="Search by image">a</button>',expected='button-ready')
 scan('Yandex tied controls','<button class=CbirButton>camera</button><button class=CbirButton>camera</button>','yandex','https://yandex.com/images/',expected='not-found')
 b.close()
print('TOTAL',sum(results),'/',len(results));assert all(results)
