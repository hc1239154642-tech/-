from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html='''<!doctype html><html><head><title>Fixture</title></head><body><header><nav><a href="#x">navigation</a></nav></header><main><article><h2>Private title must not be returned</h2><p>Private result text must not be returned</p></article></main></body></html>'''
checks=[]
def ck(value,label):
 assert value,label
 checks.append(label)
 print('PASS',len(checks),label,flush=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=browser.new_page()
 page.set_content(html)
 # about:blank is used because this managed browser blocks HTTPS navigation;
 # inject a deterministic digest shim only for this offline structural test.
 page.evaluate('''()=>{Object.defineProperty(globalThis,'crypto',{configurable:true,value:{subtle:{digest:async(_alg,data)=>{const a=new Uint8Array(data),out=new Uint8Array(32);let h=2166136261;for(const x of a)h=Math.imul(h^x,16777619)>>>0;for(let i=0;i<32;i++){h=Math.imul(h^(a[i%Math.max(1,a.length)]||i),16777619)>>>0;out[i]=(h>>>((i%4)*8))&255;}return out.buffer;}}}})}''')
 page.add_script_tag(content=(root/'resource/collector.js').read_text(encoding='utf-8'))
 first=page.evaluate('url=>ResourceCollector.observePageRevision(url,ResourceCollector.PAGE_FEATURE_GROUPS)',page.url)
 ck(len(first['revisionHash'])==64 and first['nodes']>0,'revision snapshot returns bounded digest and node count')
 ck('Private' not in str(first) and page.url not in str(first),'snapshot omits page URL and text')
 page.evaluate("document.querySelector('article h2').textContent='A different private title'")
 text_only=page.evaluate('url=>ResourceCollector.observePageRevision(url,ResourceCollector.PAGE_FEATURE_GROUPS)',page.url)
 ck(first['revisionHash']==text_only['revisionHash'],'text-only mutation is deliberately outside structural digest')
 page.evaluate("document.querySelector('article').append(document.createElement('img'))")
 structural=page.evaluate('url=>ResourceCollector.observePageRevision(url,ResourceCollector.PAGE_FEATURE_GROUPS)',page.url)
 ck(structural['revisionHash']!=text_only['revisionHash'],'same-URL SPA DOM structure mutation changes revision digest')
 ck(structural['nodes']<=1500 and isinstance(structural['truncated'],bool),'DOM walk respects 1500-node bound and explicit truncation flag')
 page.evaluate("const box=document.querySelector('main');for(let i=0;i<5000;i++)box.append(document.createElement('span'))")
 large=page.evaluate('url=>ResourceCollector.observePageRevision(url,ResourceCollector.PAGE_FEATURE_GROUPS)',page.url)
 ck(large['nodes']<=1500 and large['truncated'],'hostile large SPA tree is bounded by node and queue limits')
 browser.close()
print('TOTAL',len(checks),'PASS; offline Chromium structural observation')
