"""Offline real Chromium tests for the documented Lenso expand-then-scroll policy."""
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1]
bg=(R/'background.js').read_text()
src=bg[bg.index('async function advanceSearchResultContent('):bg.index('async function requireCollectorTab(')]
results=[]
def ck(label,fn):
 try: fn();results.append(True);print('PASS',label,flush=True)
 except Exception as e: results.append(False);print('FAIL',label,str(e)[:500],flush=True)
def run(html):
 page.set_content(html)
 return page.evaluate('''async src=>{
  const loc=new URL('https://lenso.ai/zh/results/abc');
  const factory=new Function('location','requireCollectorTab','executePageScript','JingSouResultReadiness','setTimeout',src+';return advanceSearchResultContent;');
  const f=factory(loc,async()=>({url:loc.href}),async(_t,_c,s)=>[{result:await s.func(...s.args)}],{resultRoute:()=>true},fn=>fn());
  let clicks=0;for(const b of document.querySelectorAll('button'))b.addEventListener('click',()=>{clicks++;const card=document.createElement('article');card.className='result-card';card.innerHTML='<img src="https://img.example/new.jpg">';document.querySelector('main').append(card);});
  const result=await f(1,{id:'lenso',category:'reverse',home:'https://lenso.ai/zh'},{url:loc.href,continuationPolicy:'expand-only'});
  return {result,clicks};
 }''',src)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page();page.route('**/*',lambda route:route.abort())
 base='<main style="height:240px;overflow:auto"><article class="result-card"><img src="https://img.example/a.jpg"></article>{buttons}</main>'
 x=run(base.format(buttons='<button>Show more</button>'))
 ck('Lenso unique Show more expands exactly once',lambda:(x['result'].get('mode')=='load-more' and x['result'].get('advanced') is True and x['clicks']==1) or (_ for _ in ()).throw(AssertionError(x)))
 x=run(base.format(buttons='<button>Show more</button><button>Show more</button>'))
 ck('Lenso multiple category expanders are refused without click',lambda:(x['result'].get('reason')=='AMBIGUOUS_SITE_EXPANSION' and x['clicks']==0) or (_ for _ in ()).throw(AssertionError(x)))
 x=run(base.format(buttons='<button>Show more results</button>'))
 ck('Lenso unrelated generic load-more label is refused; result-panel continuation remains manual',lambda:(x['clicks']==0 and x['result'].get('reason')=='SITE_PANEL_CONTINUATION_MANUAL') or (_ for _ in ()).throw(AssertionError(x)))
 b.close()
print('TOTAL',sum(results),'/',len(results),flush=True);assert all(results)
