"""Offline real DOM: valid cancel preservation, detached and ambiguous receipts, unified controls."""
from pathlib import Path
import os,re,subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
source=Path(os.environ.get('JINGSOU_COLLECTOR_SOURCE',root/'resource/collector.js'))
html=Path(os.environ.get('JINGSOU_LEARNER_HTML',root/'resource/learner.html')).read_text()
fn=subprocess.check_output(['node','-e',"console.log(require(process.argv[1]).markPageFeature.toString())",str(source)],text=True).strip()
old='11111111-1111-4111-8111-111111111111';new='22222222-2222-4222-8222-222222222222';passed=0;failed=0
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox'])
 page=b.new_page();page.set_default_timeout(5000)
 def pick(token):
  page.evaluate('(token)=>{window.pickPromise=markPageFeature(location.href,"upload",token,"pick",4000)}',token)
 def setup():
  page.set_content('<div><button id="upload" type="button">Upload image</button><input id="file" type="file" hidden></div>')
  page.add_script_tag(content=fn);pick(old);box=page.locator('#upload').bounding_box();page.mouse.click(box['x']+5,box['y']+5);assert page.evaluate('()=>pickPromise')['status']=='selected'
 def verify(token):return page.evaluate('token=>markPageFeature(location.href,"upload",token,"verify")',token)['status']
 def check(name,run):
  global passed,failed
  try:run();passed+=1;print('PASS',name,flush=True)
  except Exception as e:failed+=1;print('FAIL',name,str(e),flush=True)
 def valid_cancel():
  setup();pick(new);page.keyboard.press('Escape');assert page.evaluate('()=>pickPromise')['status']=='cancelled';assert verify(old)=='current'
 def detached_prior():
  setup();page.evaluate("document.querySelector('#file').replaceWith(document.querySelector('#file').cloneNode(true))");pick(new);assert not page.evaluate("__jingsouFeatureMarkersV1.records.has('upload')");page.keyboard.press('Escape')
 def changed_association_during_pick():
  setup();pick(new);page.evaluate("document.querySelector('#file').parentElement.append(Object.assign(document.createElement('input'),{type:'file'}))");page.keyboard.press('Escape');assert page.evaluate('()=>pickPromise')['status']=='cancelled';assert not page.evaluate("__jingsouFeatureMarkersV1.records.has('upload')")
 def unified_ui():
  page.set_content(re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',html,flags=re.S|re.I))
  recording=page.locator('#learnerPrimaryRecording');marker=page.locator('#webMarkerWorkbench')
  assert recording.count()==1 and marker.count()==1
  assert recording.locator('#primaryManualMarker').count()==0
  assert marker.locator('#primaryManualMarker').count()==1
  assert recording.evaluate("(el)=>Boolean(el.compareDocumentPosition(document.querySelector('#webMarkerWorkbench')) & Node.DOCUMENT_POSITION_FOLLOWING)")
  stage=page.locator('#learnerMarkerPanel')
  assert not stage.evaluate('e=>e.open'), 'marker stage starts collapsed'
  stage.evaluate('e=>e.open=true')
  page.locator('#learnerMarkerPanel').evaluate("e=>{e.open=true}")
  host=marker.locator('#primaryManualMarker');host.locator('summary').click()
  for key in ['markerKind','markFeature','verifyMarkers','trialWorkflowTrigger','useMarkedUpload','inspectMarkedImage','exportMarkedImage','handoffMarkedImage','workflowImageStatus']:
   assert page.locator('#'+key).count()==1,key
   if key!='workflowImageStatus':assert host.locator('#'+key).is_visible(),key
 check('cancel preserves valid prior receipt',valid_cancel)
 check('detached prior receipt removed before replacement',detached_prior)
 check('ambiguous association during cancelled replacement removes prior receipt',changed_association_during_pick)
 check('marker workbench is separate from recording and keeps one unified control set',unified_ui)
 b.close()
print('TOTAL',passed,'PASS',failed,'FAIL');assert failed==0
