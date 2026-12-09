"""Offline real Chromium DOM; no remote navigation or image submission."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(os.environ.get('RUNTIME',Path(__file__).resolve().parents[1]))
results=[]
def ck(label,fn):
 try: fn(); results.append(True); print('PASS',label,flush=True)
 except Exception as e: results.append(False); print('FAIL',label,str(e)[:500],flush=True)
def eq(a,b): assert a==b,(a,b)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']); page=b.new_page();page.route('**/*',lambda route:route.abort())
 def links(n,explicit=1):
  page.set_content('<base href="https://example.org/search">'+('<a href="?q=wood&page=2" rel="next">Next</a>'*explicit)+('<a href="?other=1">other</a>'*(n-explicit)))
  page.add_script_tag(content=(R/'search-continuation.js').read_text());return page.evaluate('''()=>{try{return {ok:true,count:JingSouSearchContinuation.inspectLinks().length}}catch(e){return {ok:false,error:e.message}}}''')
 ck('4000 DOM anchors',lambda:eq(links(4000),{'ok':True,'count':1}));ck('4001 DOM anchors fail closed',lambda:eq(links(4001),{'ok':False,'error':'PAGINATION_PROBE_INVALID'}));ck('80 next candidates',lambda:eq(links(80,80),{'ok':True,'count':80}));ck('81 next candidates fail closed',lambda:eq(links(81,81),{'ok':False,'error':'PAGINATION_PROBE_INVALID'}))
 sources=[(R/f).read_text() for f in ['adapters/upload-rules.js','adapters/upload-confirmation.js','adapters/visual-entry.js','adapters/upload-runtime.js']]
 for suffix in ['hk','jp','uk','de','fr','ca','au']:
  def alias(suffix=suffix):
   page.set_content('<input type="file" name="encoded_image" accept="image/*"><input type="file" id="avatar">')
   out=page.evaluate('''async ([src,id])=>{const loc=new URL('https://lens.google.com/');const doc=new Proxy(document,{get(t,k){if(k==='location')return loc;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v}});for(const s of src)new Function('location','document',s)(loc,doc);const canvas=document.createElement('canvas');canvas.width=canvas.height=300;const ok=await JingSouUploadRuntime.start({engineId:id,origin:loc.origin,entryUrl:loc.href,dataUrl:canvas.toDataURL()});return [ok,...Array.from(document.querySelectorAll('input'),n=>n.files.length)];}''',[sources,'google-lens-'+suffix]);eq(out,[True,1,0])
  ck('Google regional actual handoff '+suffix,alias)
 b.close()
print('TOTAL',sum(results),'/',len(results),flush=True);assert all(results)
