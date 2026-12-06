"""Actual HD batch DOM navigation and drill-down, mocked image/network transport."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
src=Path(os.environ.get('GALLERY_SOURCE',root/'gallery.js')).read_text();script=src[src.index('function showLocalHdBatch('):src.index('function searchLocalHdSelected(')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox']);page=b.new_page();page.set_default_timeout(4000);page.route('**/*',lambda r:r.abort());page.set_content('<body></body>')
 for f in ['resource/identity.js','gallery-quality.js','gallery-hd-rules.js']:page.add_script_tag(content=(root/f).read_text())
 page.evaluate('''()=>{window.localHdBusy=window.pixelBusy=window.highResolutionVerificationRunning=window.highResolutionCardVerificationRunning=window.visualAnalysisInProgress=false;window.imageOrigin=u=>new URL(u).origin+'/*';window.opened=[];window.showLocalHdRules=image=>{opened.push(structuredClone(image));};window.reset=()=>{document.querySelector('#localHdBatchDialog')?.remove();opened=[];window.state={taskId:'T',taskCreatedAt:1,running:false,images:Array.from({length:21},(_,i)=>({resultId:'r'+i,engineId:'e',url:'https://cdn.example/p'+i+'.png',originalUrl:'https://cdn.example/full'+i+'.png',sourcePage:'https://site.example/item/'+i}))};};reset();}''')
 page.add_script_tag(content=script)
 def init():page.evaluate('reset();showLocalHdBatch(state.images)')
 def open_card():page.locator('#localHdBatchDialog article button').first.click()
 init();open_card();assert page.evaluate("opened.length===1&&opened[0].resultId==='r0'")
 print('PASS exact current card opens existing single-image comparison',flush=True)
 init();page.evaluate("state.taskCreatedAt++");open_card();assert page.evaluate('opened.length===0')
 page.get_by_role('button',name='下一页').click();assert page.locator('#localHdBatchDialog article').count()==20
 print('PASS same task ID changed generation blocks drill-down and pagination',flush=True)
 init();page.evaluate("state.images=[{...state.images[0],url:'https://cdn.example/replaced.png'},...state.images.slice(1)]");open_card();assert page.evaluate('opened.length===0')
 print('PASS changed card does not open a new dialog with stale identity',flush=True)
 init();page.evaluate("state.images=[{...state.images[0],sourceText:'metadata only'},...state.images.slice(1)]");open_card();assert page.evaluate("opened.length===1&&opened[0].sourceText==='metadata only'")
 print('PASS metadata-only replacement uses fresh card object',flush=True)
 # Exercise the real quick-filter state functions with browser DOM controls.
 page.set_content('<div id="quickFilters"><button data-filter="all">全部</button><button data-filter="large">高清大图</button></div>')
 quick=src[src.index('function syncGalleryQuickFilterButtons()'):src.index('function render() {')]
 page.evaluate("window.state={selectedOnly:true,quickFilter:'large'};window.renderCount=0;window.render=()=>{renderCount++;};void 0")
 page.add_script_tag(content=quick)
 page.evaluate('syncGalleryQuickFilterButtons()')
 assert page.evaluate('renderCount===0'), 'render stub must not run during fixture setup'
 assert not page.locator('[data-filter="large"]').evaluate("e=>e.classList.contains('active')")
 page.evaluate("applyGalleryQuickFilter('large')")
 assert page.locator('[data-filter="large"]').evaluate("e=>e.classList.contains('active')")
 assert page.evaluate('!state.selectedOnly && renderCount===1')
 print('PASS selected view suspends quick-filter highlight and selecting a filter exits selected view',flush=True)
 # The real stylesheet must preserve the HTML hidden contract even though
 # .empty-state declares display:grid for the visible state.
 page.set_content('<div id="emptyState" class="empty-state" hidden><b>Empty</b><span>Filtered</span></div>')
 page.add_style_tag(content=(root/'gallery.css').read_text())
 assert page.locator('#emptyState').evaluate("e=>e.hidden && getComputedStyle(e).display==='none'"), 'hidden empty-state must compute to display:none'
 page.locator('#emptyState').evaluate("e=>e.hidden=false")
 assert page.locator('#emptyState').evaluate("e=>!e.hidden && getComputedStyle(e).display==='grid'"), 'visible empty-state must retain its grid layout'
 print('PASS actual gallery stylesheet honors hidden=true and visible grid state',flush=True)
 b.close()
print('TOTAL 6 browser interaction groups PASS; offline mock transport')
