"""Run real page-side entry/upload adapters against offline synthetic DOM."""
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1]; sources=[(R/f).read_text() for f in ('adapters/upload-rules.js','adapters/upload-confirmation.js','adapters/visual-entry.js','adapters/upload-runtime.js')]
icon='<button class="iconCamera"><svg width="24" height="24"><use href="#icon-a-26-tusou"/></svg></button>'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);q=b.new_page();q.route('**/*',lambda route:route.abort());results=[]
 def check(name,fn):
  try:fn();results.append(True);print('PASS',name,flush=True)
  except Exception as e:results.append(False);print('FAIL',name,str(e)[:500],flush=True)
 def setup(body,url):
  q.set_content(body);q.evaluate('''([url,sources])=>{const loc=new URL(url);const doc=new Proxy(document,{get(t,k){if(k==='location')return loc;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v}});for(const s of sources)new Function('location','document',s)(loc,doc);window.clicks=0;window.changes=0;document.querySelectorAll('button').forEach(x=>x.addEventListener('click',()=>clicks++));}''',[url,sources])
 def scan(body,url,id,expected):
  setup(body,url);actual=q.evaluate('id=>JingSouVisualEntry.scan(id).status',id);assert actual==expected,(actual,expected)
 for label,body,url,expected in [('exact icon',icon,'https://su.znzmo.com/','button-ready'),('duplicate',icon+icon,'https://su.znzmo.com/','ambiguous'),('hidden','<div hidden>'+icon+'</div>','https://su.znzmo.com/','not-found'),('foreign',icon,'https://other.test/','unsupported'),('login',icon,'https://su.znzmo.com/login','login'),('generic file','<input type=file accept="image/*">','https://su.znzmo.com/','not-found'),('semantic file','<input type=file aria-label="以图搜图" accept="image/*">','https://su.znzmo.com/','input-ready'),('avatar file','<input type=file aria-label="以图搜图" id=avatar accept="image/*">','https://su.znzmo.com/','not-found')]:
  check('znzmo '+label,lambda body=body,url=url,expected=expected:scan(body,url,'znzmo-visual',expected))
 for label,body,url,expected in [('exact','<button id=upload_sotu_btn>上传搜图</button>','https://www.jjkjnet.com/Home/Index/sotu/cat_type/55.html','button-ready'),('wrong route','<button id=upload_sotu_btn>上传搜图</button>','https://www.jjkjnet.com/','unsupported'),('hidden','<div hidden><button id=upload_sotu_btn>上传搜图</button></div>','https://www.jjkjnet.com/Home/Index/sotu/cat_type/55.html','not-found'),('duplicate','<button id=upload_sotu_btn>A</button><button id=upload_sotu_btn>B</button>','https://www.jjkjnet.com/Home/Index/sotu/cat_type/55.html','ambiguous')]:
  check('jjkjnet '+label,lambda body=body,url=url,expected=expected:scan(body,url,'jjkjnet-visual',expected))
 for label,url,expected in [('exact','https://pic.sogou.com/','input-ready'),('redirect host','https://image.sogou.com/','input-ready'),('wrong host','https://other.test/','unsupported'),('port','https://pic.sogou.com:8443/','unsupported'),('login','https://pic.sogou.com/login','login')]:
  check('sogou '+label,lambda url=url,expected=expected:scan('<input type=file name=pic accept="image/*">',url,'sogou-visual',expected))
 def bisect_entry_limit():
  lo,hi=1,128; trace=[]
  while lo<hi:
   m=(lo+hi)//2;setup(icon+('<div hidden>'+icon+'</div>')*(m-1),'https://su.znzmo.com/');status=q.evaluate("()=>JingSouVisualEntry.scan('znzmo-visual').status");trace.append((m,status));assert status in ('button-ready','ambiguous'),status
   if status=='ambiguous':hi=m
   else:lo=m+1
  assert lo==65,(lo,trace);print('BISECT first ambiguous candidate count',lo,trace,flush=True)
 check('bounded camera candidate count, actual DOM bisection',bisect_entry_limit)
 def upload():
  url='https://su.znzmo.com/';setup(icon+'<input type=file id=unrelated accept="image/*">',url)
  q.evaluate('''()=>document.querySelector('button').addEventListener('click',()=>{document.body.insertAdjacentHTML('beforeend','<input type=file id=searchfile aria-label="以图搜图" accept="image/*">');document.querySelector('#searchfile').addEventListener('change',()=>changes++)})''')
  r=q.evaluate('''async url=>{const c=document.createElement('canvas');c.width=c.height=256;const ok=await JingSouUploadRuntime.start({engineId:'znzmo-visual',origin:new URL(url).origin,entryUrl:url,dataUrl:c.toDataURL()});return [ok,clicks,changes,document.querySelector('#unrelated').files.length,document.querySelector('#searchfile').files.length,JingSouUploadRuntime.lastEvidence.confirmed]}''',url);assert r==[True,1,1,0,1,False],r
 check('znzmo exact camera then semantic file, one handoff only',upload)
 b.close();print('TOTAL',sum(results),'PASS',len(results)-sum(results),'FAIL');assert all(results)
