from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
s=Path(os.environ.get('GALLERY_SOURCE',root/'gallery.js')).read_text()
code=s[s.index('async function localHdDimensions(') if 'async function localHdDimensions(' in s else s.index('function localHdDimensions('):s.index('// Imported evidence joins')]+s[s.index('function showLocalHdRules('):s.index('function showLocalHdBatch(')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(3000);page.route('**/*',lambda r:r.abort());page.set_content('<body></body>')
 for f in ['gallery-quality.js','gallery-hd-rules.js']:page.add_script_tag(content=(root/f).read_text())
 page.evaluate('''()=>{window.localHdBusy=window.pixelBusy=window.highResolutionVerificationRunning=window.highResolutionCardVerificationRunning=window.visualAnalysisInProgress=false;window.imageOrigin=u=>new URL(u).origin+'/*';window.getMaxUrlCandidates=()=>[];window.getImageSourcePage=x=>x.sourcePage;window.JingSouVisualScore={similarity:()=>({visual:99,shape:99,color:99,spatial:99})};window.reset=()=>{document.querySelector('#localHdDialog')?.remove();window.state={taskId:'T',taskCreatedAt:1,running:false,images:[{resultId:'r',engineId:'e',url:'https://cdn.example/p.png',originalUrl:'https://cdn.example/full.png',sourcePage:'https://site.example/a'}]};window.asks=0;window.reads=0;window.grant=true;window.localHdCache=null;window.onRead=null;window.chrome={permissions:{request:async()=>{asks++;return grant}}};window.localHdDescriptor=async u=>{reads++;if(onRead)onRead();return {width:u.includes('/full')?800:400,height:u.includes('/full')?600:300,features:{}}};window.pixelDescriptor=async(u,fn)=>{reads++;return fn({width:800,height:600})};};reset()}''')
 page.add_script_tag(content=code)
 def begin():page.evaluate('reset();showLocalHdRules(state.images[0])')
 def click(name):page.get_by_role('button',name=name,exact=True).first.click();page.wait_for_function('!localHdBusy')
 compare='比较本图全部高清候选';probe='读取实际尺寸';n=0
 def check(name,condition):
  global n
  assert page.evaluate(condition),name
  n+=1;print('PASS',name,flush=True)
 begin();click(compare);check('current snapshot compares normally','asks===1&&reads===2')
 for change in ['state.taskCreatedAt=2','state.images[0].sourcePage="https://site.example/b"','state.images[0].originalUrl="https://cdn.example/other.png"','state.images.push({...state.images[0]})']:
  begin();page.evaluate(change);click(compare);check('stale comparison rejected '+change,'asks===0&&reads===0')
 begin();page.evaluate('()=>{onRead=()=>state.taskCreatedAt=2}');click(compare);check('mid-read generation change stops candidate reads','asks===1&&reads===1')
 begin();click(probe);click(probe);check('cached dimensions reauthorize without reread','asks===2&&reads===1');page.evaluate('grant=false');click(probe);check('revoked permission blocks cache hit','asks===3&&reads===1&&!document.querySelector("#localHdDialog").textContent.includes("内容待比对，缓存")')
 begin();page.evaluate('state.taskCreatedAt=2');click(probe);check('stale size probe rejected','asks===0&&reads===0')
 b.close();print('TOTAL',n,'PASS; actual offline dialog; simulated permissions and loader')
