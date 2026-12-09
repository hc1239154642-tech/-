from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
source=(root/'resource/collector.js').read_text(encoding='utf-8')
start=source.index('function markPageFeature(')
end=source.index('// Serialized read-only preflight',start)
picker=source[start:end]
checks=0

def ck(ok,label):
    global checks
    assert ok,label
    checks+=1
    print('PASS',checks,label,flush=True)

with sync_playwright() as p:
    browser=p.chromium.launch(args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1000,'height':700})
    page.set_content('''<!doctype html><html><body>
      <input id="searchBox" type="text" name="q" placeholder="Search images">
    </body></html>''')
    page.add_script_tag(content=picker+';window.__pick=markPageFeature;')
    search_token='21234567-1234-4123-8123-012345678901'
    page.evaluate('(x)=>{window.__searchPending=window.__pick(location.href,"search",x,"pick",10000)}',search_token)
    box=page.locator('#searchBox').bounding_box()
    page.mouse.click(box['x']+box['width']/2,box['y']+box['height']/2)
    search_result=page.evaluate('window.__searchPending')
    ck(search_result['status']=='selected' and 'input' in search_result['selector'],'generic text search field can be visually marked')
    search_verified=page.evaluate('(x)=>window.__pick(location.href,"search",x,"verify",10000)',search_token)
    ck(search_verified['status']=='current','search field marker can be structurally revalidated')

    page.set_content('''<!doctype html><html><body>
      <section id="uploadArea">
        <button id="uploadBtn" type="button">Görsel yükle</button>
        <input id="yandexFile" class="CbirCore-FileInput" type="file" style="display:none">
      </section>
    </body></html>''')
    page.add_script_tag(content=picker+';window.__pick=markPageFeature;')
    url=page.url
    token='01234567-0123-4123-8123-012345678901'
    page.evaluate('(x)=>{window.__pending=window.__pick(location.href,"upload",x,"pick",10000)}',token)
    box=page.locator('#uploadBtn').bounding_box()
    page.mouse.click(box['x']+box['width']/2,box['y']+box['height']/2)
    result=page.evaluate('window.__pending')
    ck(result['status']=='selected','visible Turkish upload trigger selects hidden Yandex file input')
    ck(result['selector'].find('input')>=0 and result['control']=='input[type=file]','returned selector targets the real file input, not the visible button')
    ck(bool(result.get('triggerSelector')),'visible trigger selector is retained as separate evidence')
    verified=page.evaluate('(x)=>window.__pick(location.href,"upload",x,"verify",10000)',token)
    ck(verified['status']=='current','same hidden input and exact trigger pass structural verification')
    page.evaluate("document.querySelector('#uploadBtn').replaceWith(Object.assign(document.createElement('button'),{id:'uploadBtn',type:'button',textContent:'Görsel yükle'}))")
    stale=page.evaluate('(x)=>window.__pick(location.href,"upload",x,"verify",10000)',token)
    ck(stale['status']=='stale','replaced trigger node invalidates the prior marker')

    page.set_content('''<!doctype html><html><body><section id="ambiguous">
      <button id="ambiguousBtn" type="button">Görsel yükle</button>
      <input type="file" style="display:none"><input type="file" style="display:none">
    </section></body></html>''')
    page.add_script_tag(content=picker+';window.__pick=markPageFeature;')
    token2='11234567-1234-4123-8123-012345678901'
    page.evaluate('(x)=>{window.__pending=window.__pick(location.href,"upload",x,"pick",5000)}',token2)
    box=page.locator('#ambiguousBtn').bounding_box()
    page.mouse.click(box['x']+box['width']/2,box['y']+box['height']/2)
    # Ambiguous selection is swallowed; Escape exits without recording a rule.
    page.keyboard.press('Escape')
    cancelled=page.evaluate('window.__pending')
    ck(cancelled['status']=='cancelled','ambiguous multi-file page cannot silently choose a file input')
    ck(page.locator('[data-jingsou-feature-picker]').count()==0,'picker overlay is removed on cancellation')
    browser.close()

print('TOTAL',checks,'PASS; real Chromium DOM and trusted pointer events; no network')
