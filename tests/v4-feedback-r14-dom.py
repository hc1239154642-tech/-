from pathlib import Path
from playwright.sync_api import sync_playwright
import os,re
root=Path(__file__).resolve().parents[1]
n=0
def ck(ok,name):
 global n
 assert ok,name
 n+=1;print('PASS',n,name,flush=True)
def load(page,name):
 html=(root/name).read_text();page.set_content(re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',html,flags=re.S|re.I))
 for css in re.findall(r'<link[^>]*href="([^"?]+\.css)"',html):page.add_style_tag(content=(root/css).read_text())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);g=b.new_page(viewport={'width':1657,'height':900});g.route('**/*',lambda r:r.abort());load(g,'gallery.html')
 for name in ['layout','thumbSize','galleryLoadingMode']:ck(g.locator('#'+name).is_visible(),name+' visible')
 ys=[g.locator('#'+name).bounding_box()['y'] for name in ['layout','thumbSize','galleryLoadingMode']];ck(max(ys)-min(ys)<3,'three display controls in same row')
 for name in ['budgetMode','virtualMode','masonryVirtualMode']:ck(not g.locator('#'+name).is_visible(),name+' no duplicate visible checkbox')
 ck(g.locator('#showSelectedOnly').count()==1,'selected-only entry present')
 g.evaluate('document.querySelector("#galleryRotation").hidden=false');ck(abs(g.locator('#galleryLeft').bounding_box()['y']-g.locator('#galleryReset').bounding_box()['y'])<3,'gallery rotation same row')
 ck(g.locator('#galleryApply').count()==0,'gallery obsolete apply removed')
 g.add_script_tag(content=Path(os.environ.get('JINGSOU_POPOVER_SOURCE',root/'gallery-evidence-popover.js')).read_text());g.evaluate('''()=>{const t=document.createElement('button');t.className='evidence-popover-trigger';t.dataset.evidenceId='p';t.dataset.evidenceTask='T';t.dataset.evidenceGeneration='100';t.jingsouEvidence={visual:'未核验',originalQuality:'未核验'};document.body.append(t);JingSouEvidencePopover.show(t,t.jingsouEvidence);const next=t.cloneNode();next.jingsouEvidence={visual:'95分',originalQuality:'已核验 2200×2200'};t.replaceWith(next);JingSouEvidencePopover.refresh();}''');ck('95分' in g.locator('#jingsouEvidencePopover').inner_text() and '2200×2200' in g.locator('#jingsouEvidencePopover').inner_text(),'live evidence refresh after card replacement')
 g.evaluate("""()=>{const t=document.querySelector('.evidence-popover-trigger');const next=t.cloneNode();next.dataset.evidenceGeneration='200';next.jingsouEvidence={visual:'other-generation',originalQuality:'other-generation'};t.replaceWith(next);JingSouEvidencePopover.refresh();}""");ck(g.locator('#jingsouEvidencePopover').is_hidden(),'same task and result ID in a new gallery generation closes old evidence')
 g.evaluate("""()=>{const t=document.querySelector('.evidence-popover-trigger');JingSouEvidencePopover.show(t,t.jingsouEvidence);const next=t.cloneNode();t.replaceWith(next);JingSouEvidencePopover.refresh();}""");ck(g.locator('#jingsouEvidencePopover').is_hidden(),'missing evidence on matching replacement closes rather than keeping stale evidence')
 g.evaluate("""()=>{const t=document.querySelector('.evidence-popover-trigger');t.jingsouEvidence={visual:'current'};JingSouEvidencePopover.show(t,t.jingsouEvidence);const duplicate=t.cloneNode();duplicate.jingsouEvidence=t.jingsouEvidence;document.body.append(duplicate);JingSouEvidencePopover.refresh();duplicate.remove();}""");ck(g.locator('#jingsouEvidencePopover').is_hidden(),'ambiguous same-generation evidence identity closes')
 # Exercise the actual production card binding, not just the popup mock.
 src=Path(os.environ.get('JINGSOU_GALLERY_SOURCE',root/'gallery.js')).read_text();a=src.index('    const trigger=document.createElement("button");\n    const evidenceCurrent=');end=src.index('    info.append(trigger);',a)+len('    info.append(trigger);')
 g.evaluate("""code=>{const state={taskId:'task-x',taskCreatedAt:100},image={resultId:'r'},cardTaskId='task-x',cardCreatedAt=100,evidence={combined:'100',canCheckSource:true},sourceUrl='https://example.com/source',info=document.createElement('div');document.body.append(info);let calls=0;const resultSelectionId=i=>i.resultId,indexPublisherPages=()=>{calls++;};const trigger=new Function('state','image','cardTaskId','cardCreatedAt','evidence','sourceUrl','info','resultSelectionId','indexPublisherPages',code+'\\nreturn trigger;')(state,image,cardTaskId,cardCreatedAt,evidence,sourceUrl,info,resultSelectionId,indexPublisherPages);window.bindingFixture={trigger,state,calls:()=>calls};}""",src[a:end]);ck(g.evaluate("bindingFixture.trigger.dataset.evidenceGeneration==='100'"),'production card carries exact generation');g.evaluate("bindingFixture.trigger.jingsouInspect()");ck(g.evaluate("bindingFixture.calls()===1"),'current card source inspection works');g.evaluate("bindingFixture.state.taskCreatedAt=200;bindingFixture.trigger.jingsouInspect();bindingFixture.trigger.click()");ck(g.evaluate("bindingFixture.calls()===1") and g.locator('#jingsouEvidencePopover').is_hidden(),'late old card inspection and click rejected')
 q=b.new_page(viewport={'width':360,'height':700});q.route('**/*',lambda r:r.abort());load(q,'popup.html');q.evaluate('''()=>{document.querySelectorAll('.view').forEach(x=>x.classList.remove('active'));document.querySelector('#helpView').classList.add('active')}''');ck(q.locator('.help-core li').count()==8,'8 help entries');ls=q.locator('.help-core li').all();ck(abs(ls[0].bounding_box()['y']-ls[1].bounding_box()['y'])<3,'help two columns')
 ck(q.locator('#popupApply').count()==0,'popup obsolete apply removed');ck(q.locator('#recognizeImage').evaluate('(x)=>x.parentElement===document.querySelector("#sendUploadToKeyword").parentElement'),'AI and second search share row')
 for name in ['options.html','group-management.html']:
  load(q,name);ck(q.locator('#trustedVisualUpload').count()==0,name+' obsolete inert control removed');ck('自动备份' not in q.locator('#replaceGroupSettings').text_content(),name+' no forced backup label')
 b.close()
print('TOTAL',n,'PASS; local Chromium DOM/CSS, no live website or native extension validation')
