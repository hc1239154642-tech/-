"""Production DOM runtime; simulated route changes, no network/file uploads."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(os.environ.get('RUNTIME',Path(__file__).resolve().parents[1]))
sources=[(R/f).read_text() for f in ('adapters/upload-rules.js','adapters/upload-confirmation.js','adapters/visual-entry.js','adapters/upload-runtime.js')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']); q=b.new_page(); q.route('**/*',lambda r:r.abort())
 cases=[('normal','tineye','https://tineye.com/','<input type=file accept=image/*>','none',[True,0,1,1,True,'']),('fetch drift','tineye','https://tineye.com/','<input type=file accept=image/*>','fetch',[False,0,0,0,False,'UPLOAD_TARGET_CHANGED']),('decode drift','tineye','https://tineye.com/','<input type=file accept=image/*>','decode',[False,0,0,0,False,'UPLOAD_TARGET_CHANGED']),('input event drift','tineye','https://tineye.com/','<input type=file accept=image/*>','input',[False,0,0,1,True,'']),('camera drift','3d66-image','https://www.3d66.com/','<button class=search_image_search>搜索相似图片</button>','click',[False,1,0,0,False,'UPLOAD_TARGET_CHANGED']),('entry required','tineye','https://tineye.com/','<input type=file accept=image/*>','missing',[False,0,0,0,False,'UPLOAD_TARGET_CHANGED'])]
 failures=[]
 for name,id,url,html,fault,expected in cases:
  q.set_content(html)
  got=q.evaluate('''async ([src,id,url,fault])=>{const loc=new URL(url),doc=new Proxy(document,{get(t,k){if(k==='location')return loc;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v}});let clicks=0,changes=0;const drift=()=>loc.pathname='/different';const realFetch=window.fetch.bind(window);const f=async(...args)=>{const res=await realFetch(...args);if(fault==='fetch')drift();return res;};const decode=async blob=>{const bmp=await window.createImageBitmap(blob);if(fault==='decode')drift();return bmp;};for(const s of src)new Function('location','document','fetch','createImageBitmap',s)(loc,doc,f,decode);document.onclick=()=>{clicks++;if(fault==='click'){drift();document.body.insertAdjacentHTML('beforeend','<input type=file id=newNavUploaderInput>');}};document.onchange=()=>changes++;document.oninput=()=>{if(fault==='input')drift();};const c=document.createElement('canvas');c.width=c.height=300;let ok,error='';try{ok=await JingSouUploadRuntime.start({engineId:id,origin:loc.origin,entryUrl:fault==='missing'?'':url,dataUrl:c.toDataURL()});}catch(e){ok=false;error=e.message;}const ev=JingSouUploadRuntime.lastEvidence||{};return [ok,clicks,changes,[...document.querySelectorAll('input[type=file]')].reduce((n,e)=>n+e.files.length,0),!!ev.handoffAttempted,error||ev.errorCode||''];}''',[sources,id,url,fault])
  print('PASS' if got==expected else 'FAIL',name,got,flush=True)
  if got!=expected: failures.append(name)
 b.close()
print('TOTAL',len(cases)-len(failures),'/',len(cases));assert not failures,failures
