"""Actual gallery sidecar DOM; no provider requests, writes or production results."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];html=(root/'gallery.html').read_text();pane=re.search(r'<details id="apiEvidencePanel" hidden>.*?</details>',html,re.S).group().replace(" hidden>",">",1)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();requests=[];errors=[];page.on('request',lambda r:requests.append(r.url));page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',lambda route:route.abort());page.set_content(pane+'<div id="grid">existing production result</div>')
 page.evaluate('''()=>{window.reads=0;window.writes=0;window.store={};window.chrome={storage:{local:{get:async()=>{reads++;return structuredClone(store)},set:async()=>{writes++;throw Error('read only')}}}}}''')
 for script in ['research/v4-visual-lab/catalog.js','research/v4-visual-lab/expansion.js','gallery-pixels-v3.js','visual-v4/candidates.js','visual-v4/contracts.js','visual-v4/groups.js','search-continuation.js','visual-v4/formal-bridge.js','visual-v4/gallery-review.js']:page.add_script_tag(content=(root/script).read_text())
 assert page.evaluate('reads')==0 and page.locator('#apiEvidenceGroup').is_disabled();print('PASS no automatic read or network')
 page.evaluate('''()=>{const g=V4GroupsN.api(V4CandidatesN.catalog(V4VisualCandidates,V4Expansion),V4Expansion,V4ContractsN);const a={provider:'v4-google-cloud-vision',imageUrl:'https://img.example.org/a.png',sourceUrl:'https://example.org/one',kind:'full',assetId:''};store[V4GroupsN.KEY]=g.append(g.empty(),{id:'v4g-12345678-1234-1234-1234-123456789abc',title:'API review',rev:0,now:1,items:[a,{...a,sourceUrl:'https://example.org/two',kind:'partial'},{...a,provider:'v4-copyseeker',imageUrl:'https://img.example.org/manual.png',kind:'manual'}]}).state;}''')
 page.locator('#apiEvidencePanel summary').click();page.click('#apiEvidenceRead');page.wait_for_function('document.querySelector("#apiEvidenceGroup").options.length===2');assert page.locator('#apiEvidenceRows p').count()==0;print('PASS explicit group selection required')
 page.select_option('#apiEvidenceGroup','v4g-12345678-1234-1234-1234-123456789abc');page.wait_for_function('document.querySelectorAll("#apiEvidenceRows p").length===1');text=page.locator('#apiEvidenceRows').inner_text();assert '未核验 / 许可未知' in text and 'https://example.org/one' in text and 'https://example.org/two' in text and 'manual.png' not in text;print('PASS provider filtered, exact provenance coalesced without proof upgrade')
 assert page.locator('#grid').inner_text()=='existing production result' and page.evaluate('writes')==0 and not requests;print('PASS no network, no writes, no production grid changes')
 page.evaluate("()=>{store[V4GroupsN.KEY].groups[0].items[0].verification='PASS'}");page.click('#apiEvidenceRead');page.wait_for_function('document.querySelector("#apiEvidenceStatus").textContent.includes("拒绝")');assert page.locator('#apiEvidenceRows p').count()==0 and page.locator('#apiEvidenceGroup').is_disabled();print('PASS tampered review record rejects entire read')
 assert not errors,errors;b.close()
print('TOTAL 5 PASS; offline actual DOM, mocked storage')
