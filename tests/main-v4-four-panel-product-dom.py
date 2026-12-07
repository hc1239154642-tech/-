"""Real HTML/CSS/navigation, offline Chromium with mocked extension transport."""
from pathlib import Path
import re,os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=Path(os.environ.get('JINGSOU_PANEL_HTML',root/'popup.html')).read_text()
js=Path(os.environ.get('JINGSOU_PANEL_JS',root/'popup.js')).read_text()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('JINGSOU_CHROMIUM') or None,args=['--no-sandbox'])
 g=b.new_page(viewport={'width':360,'height':700});g.route('**/*',lambda r:r.abort());g.set_content(re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',html,flags=re.S|re.I))
 for css in ['popup.css','popup-classic.css','popup-keyword-reference.css','popup-workspaces.css']:g.add_style_tag(content=(root/css).read_text())
 assert g.locator('#searchControls #candidatePicker').count()==0 and g.locator('#labCandidateFrame #candidatePicker').count()==1
 assert g.locator('#workView>.tabs>.tab').count()==4
 print('PASS daily search no research registration clutter; exactly four primary panels')
 g.add_script_tag(content='''const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],state={tab:'reverse',view:'work'};let candidateEpoch=0,candidateReady=null,opened=[],rendered=0;window.chrome={runtime:{getURL:p=>'chrome-extension://abcdefghijklmnopabcdefghijklmnop/'+p},tabs:{create:async o=>opened.push(o)}};function closeSearchGuide(){}function renderEngines(){}function syncKeywordSiteCategoryControls(){}function renderCandidatePicker(){rendered++}'''+js[js.index('function switchTab(tab)'):js.index('function syncKeywordSiteCategoryControls()')]+js[js.index('function showWorkspaceFrame(button)'):js.index('let candidateEpoch=')]+js[js.index('  $$(".workspace-subnav [data-frame]")'):js.index('  const full=new URLSearchParams')]+'''$$('.tab').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));''')
 def tab(id):g.locator('.tab[data-tab="'+id+'"]').click()
 def sub(id):g.locator('.workspace-subnav [data-frame="'+id+'"]').click()
 def visible(id):return g.locator('#'+id).is_visible()
 def count_frames():return g.locator('iframe[src]').count()
 assert visible('reversePanel') and visible('searchControls') and not visible('labCandidateFrame')
 assert g.evaluate("[...document.querySelectorAll('#workView>.tabs>.tab')].every(e=>e.getBoundingClientRect().right<=360)")
 tab('keyword');assert visible('keywordPanel') and visible('searchControls') and not visible('labCandidateFrame')
 assert g.locator('.tab[data-tab=keyword]').get_attribute('aria-pressed')=='true'
 print('PASS reverse/keyword search surface and compact navigation preserved')
 g.set_viewport_size({'width':760,'height':700});tab('resource');assert visible('resourcePanel') and not visible('searchControls') and visible('resourceHubFrame') and count_frames()==1
 sub('resourceHistoryFrame');assert count_frames()==2 and visible('resourceHistoryFrame') and not visible('resourceHubFrame')
 sub('resourceLearnerFrame');assert g.evaluate('opened.length===1&&opened[0].url.endsWith("resource/learner.html")') and count_frames()==2 and visible('resourceHistoryFrame')
 g.evaluate("document.body.classList.add('workspace-full')");sub('resourceLearnerFrame');assert count_frames()==3 and visible('resourceLearnerFrame') and g.evaluate('opened.length===1')
 print('PASS learner opens stable tab from popup; full workbench retains embedded learner')
 tab('lab');assert visible('labCatalogFrame') and count_frames()==4 and not visible('searchControls')
 sub('labCandidateFrame');assert visible('labCandidateFrame') and count_frames()==4 and not visible('labCatalogFrame') and g.evaluate('rendered===1')
 assert g.locator('#candidateMode').is_visible()
 g.locator('#candidateMode').select_option('reverse');g.evaluate('candidateReady={id:"test"}')
 sub('labApiFrame');assert not visible('labCandidateFrame') and visible('labApiFrame') and g.evaluate('candidateReady===null')
 sub('labCandidateFrame');tab('reverse');assert visible('searchControls') and not visible('labCandidateFrame') and g.evaluate('candidateReady===null')
 tab('lab');assert visible('labCandidateFrame') and g.locator('#candidateMode').input_value()=='reverse'
 print('PASS research subview is lazy; returning preserves mode; leaving invalidates pending registration')
 if os.environ.get('JINGSOU_PANEL_SCREENSHOT'):g.screenshot(path=os.environ['JINGSOU_PANEL_SCREENSHOT'])
 # Exercise the popup's production history selection handlers independently.
 hist=b.new_page(viewport={'width':760,'height':700});hist.route('**/*',lambda r:r.abort());hist.set_content(re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>','',html,flags=re.S|re.I))
 for css in ['popup.css','popup-classic.css','popup-keyword-reference.css','popup-workspaces.css']:hist.add_style_tag(content=(root/css).read_text())
 hist.add_script_tag(content=(root/'gallery-selection.js').read_text())
 hist.add_script_tag(content='''const $=s=>document.querySelector(s),state={history:[{id:'a',value:'tree',type:'keyword',createdAt:1},{id:'b',value:'tree',type:'keyword',createdAt:2},{id:'c',value:'water',type:'keyword',createdAt:3},{id:'d',value:'tree',type:'keyword',createdAt:4}]},historySelection=new Set();let historyRangeAnchor=null;const ENGINE_CATALOG=[];function engineIcon(){return '';}'''+js[js.index('function historyRecordId('):js.index('async function configureQuickF4(')]+'''document.querySelector('#historyView').classList.add('active');document.querySelector('#historyView').style.display='block';document.querySelector('#workView').style.display='none';document.querySelector('#historyInvert').onclick=()=>applyHistorySelectionAction('invert');document.querySelector('#historyClearSelection').onclick=()=>applyHistorySelectionAction('clear');document.querySelector('#historySearch').oninput=renderHistory;renderHistory();''')
 hist.locator('input.history-pick[data-history-id=a]').click()
 hist.locator('input.history-pick[data-history-id=c]').click(modifiers=['Shift'])
 assert hist.evaluate("JSON.stringify([...historySelection])")== '["a","b","c"]'
 hist.locator('#historySearch').fill('tree')
 hist.locator('#historyInvert').click()
 assert hist.evaluate("JSON.stringify([...historySelection].sort())")== '["c","d"]'
 hist.locator('#historyClearSelection').click()
 assert hist.evaluate('historySelection.size===0') and hist.locator('#historyClearSelection').is_disabled()
 hist.close()
 print('PASS ordinary history actual DOM: Shift range, filtered invert, hidden selection preserved, clear selection')
 b.close()
print('TOTAL 5 actual UI interaction groups PASS; mocked transport, no host acceptance')
