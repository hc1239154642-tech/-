"""Real DOM and File/DataTransfer, synthetic provider pages, no remote uploads."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(os.environ.get('RUNTIME',Path(__file__).resolve().parents[1])); results=[]
background=(R/'background.js').read_text()
assert 'files:["visual-v4/upload-handoff-contract.js","adapters/upload-rules.js","adapters/visual-entry.js","adapters/upload-confirmation.js","adapters/upload-runtime.js"]' in background, 'target-page injection must load the shared handoff contract before confirmation/runtime'
sources=[(R/f).read_text() for f in ['visual-v4/upload-handoff-contract.js','adapters/upload-rules.js','adapters/upload-confirmation.js','adapters/visual-entry.js','adapters/upload-runtime.js']]
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox']); page=b.new_page();page.route('**/*',lambda route:route.abort())
 def test(name,body,expected,id='tineye',url='https://tineye.com/',size=256,decode='normal',setup='',file_states=None):
  page.set_content(body);page.evaluate('''([url,sources,decode,setup])=>{const loc=new URL(url);const doc=new Proxy(document,{get(t,k){if(k==='location')return loc;const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v}});for(const s of sources)new Function('location','document','createImageBitmap',s)(loc,doc,decode==='fail'?async()=>{throw Error('broken bitmap')}:decode==='close-fail'?async()=>({width:size,height:size,close(){throw Error('cleanup failed')}}):window.createImageBitmap.bind(window));new Function(setup)();}''',[url,sources,decode,setup]);
  result=page.evaluate('''async ([id,url,size])=>{const c=document.createElement('canvas');c.width=size;c.height=size;c.getContext('2d').fillRect(0,0,size,size);const ok=await JingSouUploadRuntime.start({engineId:id,origin:new URL(url).origin,entryUrl:url,dataUrl:c.toDataURL()});return {ok,files:[...document.querySelectorAll('input[type=file]')].reduce((s,n)=>s+n.files.length,0),shadow:document.querySelector('#shadow')?.shadowRoot?.querySelector('input')?.files.length||0,states:[...document.querySelectorAll('input[type=file]')].map(n=>[...n.files].map(f=>f.name)),evidence:JingSouUploadRuntime.lastEvidence}}''',[id,url,size]);
  try:
   assert [result['ok'],result['files']+result['shadow']]==expected,result
   if file_states is not None: assert result['states']==file_states,result
   results.append((name,True));print('PASS',name,flush=True)
  except AssertionError as e:
   results.append((name,False));print('FAIL',name,str(e)[:500],flush=True)
  page.reload()
 def inp(attrs=''): return '<input type=file '+attrs+'>'
 test('unique explicit',inp('accept="image/*"'),[True,1]);test('duplicate generic',inp()*2,[False,0]);test('avatar negative',inp('id="avatar"'),[False,0]);test('Chinese avatar label','<label>头像'+inp()+'</label>',[False,0]);test('PDF only',inp('accept="application/pdf"'),[False,0]);test('capture',inp('capture'),[False,0]);test('disabled',inp('disabled'),[False,0]);test('already populated',inp(),[False,1],setup="const dt=new DataTransfer();dt.items.add(new File(['old'],'old.png',{type:'image/png'}));document.querySelector('input').files=dt.files",file_states=[['old.png']]);test('unique after negative filter',inp('id="avatar"')+inp('id="search-upload"'),[True,1],file_states=[[],['jingsou-image.png']]);test('open shadow root','<div id="shadow"></div>',[True,1],setup="document.querySelector('#shadow').attachShadow({mode:'open'}).innerHTML='<input type=file>'");test('shadow ambiguity',inp()+'<div id="shadow"></div>',[False,0],setup="document.querySelector('#shadow').attachShadow({mode:'open'}).innerHTML='<input type=file>'");test('unlisted generic needs semantic',inp('accept="image/*"'),[False,0],id='fixture-unknown');test('unlisted semantic control',inp('aria-label="Search by image" accept="image/*"'),[True,1],id='fixture-unknown');test('Lenso below web product minimum',inp('class="upload-input" accept="image/*"'),[False,0],id='lenso',url='https://lenso.ai/zh',size=199);test('Lenso invalid decoder',inp('class="upload-input" accept="image/*"'),[False,0],id='lenso',url='https://lenso.ai/zh',decode='fail');test('Lenso web product boundary',inp('class="upload-input" accept="image/*"'),[True,1],id='lenso',url='https://lenso.ai/zh',size=200);test('IQDB cleanup failure fails closed',inp('accept="image/*"'),[False,0],id='iqdb',url='https://iqdb.org/',decode='close-fail')
 b.close()
print('TOTAL',sum(ok for _,ok in results),'/',len(results),flush=True)
assert all(ok for _,ok in results)
