from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
src=(root/'gallery.js').read_text();script=src[src.index('function showLocalHdBatch('):src.index('function searchLocalHdSelected(')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.route('**/*',lambda r:r.abort());page.set_content('<body></body>')
 for f in ['gallery-quality.js','gallery-hd-rules.js']:page.add_script_tag(content=(root/f).read_text())
 page.evaluate('''()=>{window.localHdBusy=window.pixelBusy=window.highResolutionVerificationRunning=window.highResolutionCardVerificationRunning=window.visualAnalysisInProgress=false;window.imageOrigin=u=>new URL(u).origin+'/*';window.resultSelectionId=x=>x.resultId||x.url;window.JingSouVisualScore={similarity:()=>({visual:99,shape:99,color:99,spatial:99})};window.confirm=()=>true;window.localHdDescriptor=async u=>({width:u.includes('/full')?800:400,height:u.includes('/full')?600:300,features:{}});window.reset=()=>{document.querySelector('#localHdBatchDialog')?.remove();window.state={taskId:'T',taskCreatedAt:1,running:false,images:[1,2].map(i=>({resultId:'r'+i,engineId:'e',url:'https://cdn.example/p'+i+'.png',originalUrl:'https://cdn.example/full'+i+'.png',sourcePage:'https://site.example/item/'+i}))};window.sent=[];window.chrome={permissions:{request:async()=>true},runtime:{sendMessage:async x=>{sent.push(x);return {ok:true,queued:x.images.length}}}};};reset();}''')
 page.add_script_tag(content=script)
 def scan():
  page.evaluate('reset();showLocalHdBatch(state.images)');page.get_by_role('button',name='核验本页高清候选（最多20张）').click();page.wait_for_function('!localHdBusy && document.querySelector("#localHdBatchDialog [role=status]").textContent.includes("较大近似 2")')
 def check(name,change,expected,force=False):
  scan();page.evaluate(change);btn=page.get_by_role('button',name='提交本页已比对候选下载');btn.click();page.wait_for_function('!localHdBusy');assert page.evaluate('sent.flatMap(x=>x.images).length')==expected,name;assert page.evaluate('sent.flatMap(x=>x.images).every(x=>x.originalVerified===false&&x.originalLinkStatus==="candidate")'),name;print('PASS',name)
 check('ordinary observed links comparison and advisory download','()=>{}',2)
 check('source identity drift filters only affected row',"()=>state.images[0]={...state.images[0],sourcePage:'https://site.example/item/changed'}",1)
 check('same task new generation rejects all','()=>state.taskCreatedAt=2',0)
 check('duplicate result identity rejects affected row','()=>state.images.push({...state.images[0]})',1)
 check('candidate replaced rejects affected row',"()=>state.images[0]={...state.images[0],originalUrl:'https://cdn.example/new.png'}",1)
 b.close();print('TOTAL 5 PASS; actual batch dialog, mocked pixel loader and download bridge')
