"""Production adapter on offline Chromium DOM. Accelerated polling, no external network."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(os.getenv('RUNTIME',Path(__file__).resolve().parents[1]))
sources=[(root/x).read_text() for x in ['adapters/upload-rules.js','adapters/upload-confirmation.js','adapters/visual-entry.js','adapters/upload-runtime.js']]
url='https://www.jjkjnet.com/Home/Index/sotu/cat_type/55.html'
results=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);q=b.new_page();q.route('**/*',lambda r:r.abort())
 def check(name,html,extra,expected):
  q.set_content(html);out=q.evaluate('''async ([sources,url,extra])=>{const loc=new URL(url),doc=new Proxy(document,{get(t,k){if(k==='location')return loc;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v}});let time=Date.now();const clock={now:()=>time+=500};for(const s of sources)new Function('location','document','Date','setTimeout',s)(loc,doc,clock,(f,m)=>setTimeout(f,0));let clicks=0,drops=0,enters=0;document.addEventListener('click',()=>clicks++);document.addEventListener('dragenter',()=>enters++);document.addEventListener('drop',()=>drops++);new Function('loc',extra)(loc);const canvas=document.createElement('canvas');canvas.width=canvas.height=256;let ok;try{ok=await JingSouUploadRuntime.start({engineId:'jjkjnet-visual',origin:loc.origin,entryUrl:url,dataUrl:canvas.toDataURL()})}catch{ok=false}return [ok,clicks,enters,drops,JingSouUploadRuntime.lastEvidence.handoffAttempted];}''',[sources,url,extra]);passed=out==expected;results.append(passed);print('PASS' if passed else 'FAIL',name,out,flush=True)
 entry='<button id=upload_sotu_btn>上传</button>';field='<textarea placeholder="拖拽图片"></textarea>'
 check('single drop target',entry+field,'',[True,1,1,1,True])
 check('duplicate upload entrance',entry+entry+field,'',[False,0,0,0,False])
 check('duplicate drop targets',entry+field+field,'',[False,1,0,0,False])
 check('ambiguous added files cannot fallback to drop',entry+field,"document.querySelector('button').onclick=()=>{document.body.insertAdjacentHTML('beforeend','<input type=file><input type=file>')}",[False,1,0,0,False])
 check('dragenter detaches target',entry+field,"document.querySelector('textarea').addEventListener('dragenter',e=>{e.target.replaceWith(e.target.cloneNode())})",[False,1,1,0,True])
 check('dragenter changes route',entry+field,"document.querySelector('textarea').addEventListener('dragenter',()=>{loc.pathname='/login'})",[False,1,1,0,True])
 b.close()
print('TOTAL',sum(results),'/',len(results));assert all(results)
