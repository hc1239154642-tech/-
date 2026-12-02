from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
src=(ROOT/'resource/collector.js').read_text(encoding='utf-8')
start=src.index('function markPageFeature(')
end=src.index('// Serialized read-only preflight.',start)
fn=src[start:end]
fn=fn.replace('function block(ev){','function block(ev){(window.__pickEvents ||= []).push(ev.type+":"+ev.isTrusted+":"+ev.defaultPrevented);')
 fn=fn.replace('if(nodes[0]!==overlay){changed();return null;}','if(nodes[0]!==overlay){(window.__pickHits ||= []).push("not-overlay:"+(nodes[0]?.tagName||"none"));changed();return null;}')
 fn=fn.replace('const e=top?.closest(types[kind]);return e&&(kind===\'upload\'?visible(e)&&!!uploadTargetFor(e):visible(e))?e:null;','const e=top?.closest(types[kind]);(window.__pickHits ||= []).push("hit:"+(top?.tagName||"none")+":"+(e?.tagName||"none")+":"+(e?visible(e):false)+":"+(e?!!uploadTargetFor(e):false));return e&&(kind===\'upload\'?visible(e)&&!!uploadTargetFor(e):visible(e))?e:null;')
 fn=fn.replace('const picked=hit(ev);if(!picked)return;','const picked=hit(ev);(window.__pickHits ||= []).push("picked:"+(picked?.tagName||"none"));if(!picked)return;')
def check(ok,label):
 assert ok,label
 print('PASS',label,flush=True)
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--no-sandbox'])
 page=browser.new_page()
 page.route('https://example.test/**',lambda r:r.fulfill(status=200,content_type='text/html',body='<!doctype html><html><body></body></html>'))
 page.goto('https://example.test/search')
 page.add_script_tag(content=fn)
 def pick(html,selector):
  page.set_content(html)
  page.add_script_tag(content=fn)
  token='11111111-1111-4111-8111-111111111111'
  page.evaluate("(token)=>{window.pickPromise=markPageFeature(location.href,'upload',token,'pick',3000)}",token)
  box=page.locator(selector).bounding_box()
  probe=page.evaluate("""({x,y})=>{
    const overlay=document.querySelector('[data-jingsou-feature-picker]');
    const top=document.elementFromPoint(x,y);
    const rect=overlay?.getBoundingClientRect();
    return {overlay:!!overlay,fullViewport:!!rect&&rect.width>=innerWidth&&rect.height>=innerHeight,
      topIsOverlay:top===overlay||top?.getRootNode()?.host===overlay,topTag:top?.tagName||''};
  }""",{'x':box['x']+box['width']/2,'y':box['y']+box['height']/2})
  check(probe['overlay'] and probe['fullViewport'] and probe['topIsOverlay'],'picker overlay covers the visible target as a full-viewport hit surface: '+str(probe))
  page.mouse.click(box['x']+box['width']/2,box['y']+box['height']/2)
  return page.evaluate("async(token)=>await window.pickPromise",token)
 result=pick('<label id="trigger" for="file">Upload image</label><input id="file" type="file" hidden>','#trigger')
 print('DEBUG label-for result:',result,flush=True)
 print('DEBUG picker events:',page.evaluate("()=>window.__pickEvents||[]"),flush=True)
 print('DEBUG picker hits:',page.evaluate("()=>window.__pickHits||[]"),flush=True)
 check(result.get('status')=='selected' and result.get('associationEvidence',{}).get('method')=='label-for','label-for trigger maps to actual file input with method evidence')
 check(result.get('associationEvidence',{}).get('triggerSelector') and result.get('associationEvidence',{}).get('inputSelector'),'both selectors are included in association evidence')
 token='11111111-1111-4111-8111-111111111111'
 verify=page.evaluate("(token)=>markPageFeature(location.href,'upload',token,'verify')",token)
 check(verify.get('status')=='current' and verify.get('associationEvidence',{}).get('method')=='label-for','verification returns the same trigger/input evidence')
 result=pick('<label id="trigger" for="file"><span>Upload image</span></label><input id="file" type="file" hidden>','#trigger span')
 check(result.get('status')=='selected' and result.get('associationEvidence',{}).get('method')=='label-for','nested label text resolves through the same real file input')
 result=pick('<div><button id="trigger" type="button">Upload image</button><input id="file" type="file" hidden></div>','#trigger')
 check(result['associationEvidence']['method']=='unique-ancestor','unique ancestor scope is explicitly recorded')
 result=pick('<input id="file" type="file">','#file')
 check(result['associationEvidence']['method']=='self','direct file input is recorded as self association')
 result=pick('<div><button id="trigger" type="button">Upload image</button></div><div><input id="file" type="file" hidden></div>','#trigger')
 check(result['associationEvidence']['method']=='unique-document','single document-level input fallback is explicitly recorded')
 page.set_content('<div><button id="trigger" type="button">Upload image</button><input id="one" type="file"><input id="two" type="file"></div>')
 page.add_script_tag(content=fn)
 page.evaluate("()=>{window.pickPromise=markPageFeature(location.href,'upload','11111111-1111-4111-8111-111111111111','pick',3000)}")
 page.locator('#trigger').click()
 check(not page.evaluate("()=>window.__jingsouFeatureMarkersV1?.records?.has('upload')"),'ambiguous multiple inputs do not create a marker')
 page.keyboard.press('Escape')
 page.set_content('<label id="trigger" for="file">Upload image</label><input id="file" type="file" hidden>')
 page.add_script_tag(content=fn)
 page.evaluate("()=>{window.pickPromise=markPageFeature(location.href,'upload','11111111-1111-4111-8111-111111111111','pick',3000)}")
 page.locator('#trigger').click()
 page.evaluate("()=>document.querySelector('#trigger').replaceWith(document.querySelector('#trigger').cloneNode(true))")
 stale=page.evaluate("()=>markPageFeature(location.href,'upload','11111111-1111-4111-8111-111111111111','verify')")
 check(stale['status']=='stale','replaced visible trigger invalidates association evidence')
 browser.close()
print('TOTAL 9 PASS; live DOM trigger-to-input association evidence')
