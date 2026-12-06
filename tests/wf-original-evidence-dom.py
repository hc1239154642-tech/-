from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
src=(root/'gallery.js').read_text(); script=src[src.index('let highResolutionVerificationRunning=false'):src.index('function measureOriginalImage(')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']); page=b.new_page(); page.route('**/*',lambda r:r.abort());page.set_content('''<button id="verifyHighResolution"></button><p id="highResolutionStatus"></p><button id="stopHighResolution"></button><div id="highResolutionProgress"><progress id="highResolutionProgressBar"></progress><span id="highResolutionProgressTitle"></span><span id="highResolutionProgressCount"></span><span id="highResolutionProgressDetails"></span></div>''')
 for name in ['gallery-quality.js','gallery-hd-progress.js']:page.add_script_tag(content=(root/name).read_text())
 page.evaluate('''()=>{window.$=s=>document.querySelector(s);window.row={resultId:'r',engineId:'bing',url:'https://cdn.example/p.png',originalUrl:'https://cdn.example/o.png',sourcePage:'https://example.com/one'};window.resultSelectionId=x=>x.resultId;window.localHdBusy=false;window.render=()=>{};Object.defineProperty(navigator,'locks',{value:{request:(k,f)=>f()}});window.reset=()=>{window.state={taskId:'T',taskCreatedAt:1,running:false,selected:new Set(),visible:[structuredClone(row)],images:[structuredClone(row)]};window.data={'galleryTask:T':{taskId:'T',createdAt:1,images:[structuredClone(row)]}};window.writes=0;window.loads=0;window.finish=null;};reset();window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(data[k])}),set:async o=>{writes++;Object.assign(data,structuredClone(o));}}}};window.measureOriginalImage=async()=>{loads++;return new Promise(r=>finish=r)};}''')
 page.add_script_tag(content=script)
 def test(name,change,expected,phase):
  page.evaluate('reset()');page.evaluate('()=>{window.job=verifyHighResolutionSelection()}');page.wait_for_function('finish!==null');page.evaluate(change);page.evaluate('finish({width:2500,height:1600})');page.evaluate('job');assert page.evaluate('writes')==expected,name;assert page.locator('#highResolutionProgress').get_attribute('data-phase')==phase,name;print('PASS',name)
 test('exact current card commits', '()=>{}',1,'done')
 test('source changes during load block stale commit', "()=>data['galleryTask:T'].images[0].sourcePage='https://example.com/two'",0,'error')
 test('same task new generation cancels', '()=>state.taskCreatedAt=2',0,'cancelled')
 test('another window commits first, old probe cannot replace', "()=>Object.assign(data['galleryTask:T'].images[0],JingSouGalleryQuality.verificationPatch(row,{status:'verified-large',url:row.originalUrl,width:3200,height:2000}))",0,'error')
 assert page.evaluate("data['galleryTask:T'].images[0].originalWidth") == 3200
 b.close()
 print('TOTAL 4 PASS; actual batch function and progress DOM; mocked storage and image loader')
