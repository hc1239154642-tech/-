'''Actual offline Chromium DOM extraction from two separate fixture pages; no native extension claim.'''
import json, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1];site='https://design.example';template=site+'/search?q={query}';rule={'card':'article','title':'h2','link':'a','cover':''}
source=subprocess.check_output(['node','-e','process.stdout.write(require("./resource/collector").extract.toString())'],cwd=R,text=True)
def learn(a,b):
 return json.loads(subprocess.check_output(['node','-e','const C=require("./resource/collector"),B=require("./bookmark-import"),v=JSON.parse(process.argv[1]);try{console.log(JSON.stringify(C.learnNumericPagination(v.template,v.a,v.b,v.rule,B.normalizeSearchTemplate)))}catch(e){console.log(JSON.stringify({error:e.message}))}',json.dumps(dict(template=template,a=a,b=b,rule=rule))],cwd=R,text=True))
n=0
def ck(name,ok):
 global n
 n+=1;print('PASS' if ok else 'FAIL',n,name,flush=True);assert ok
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);pages=[]
 for i,ids in [(1,[1,2,3]),(2,[3,4,5])]:
  page=b.new_page();url=site+'/search?q=stone&page='+str(i);page.set_content('<main>'+''.join(f'<article><h2>Item {j}</h2><a href="/item/{j}">Details</a></article>' for j in ids)+'</main>');page.evaluate('''({url,source})=>window.fixtureExtract=new Function('location','return ('+source+')')(new URL(url))''',{'url':url,'source':source});read=lambda:page.evaluate('([url,rule])=>fixtureExtract(url,rule)',[url,rule]);data=dict(url=url,documentId=f'fixture-doc-{i}',rows=read(),confirmation=read());pages.append((page,data))
 ck('actual first and second DOM pages yield separate stable result sets',all(x[1]['rows']==x[1]['confirmation'] and len(x[1]['rows'])==3 for x in pages));a,c=pages[0][1],pages[1][1];result=learn(a,c);ck('production inference consumes actual DOM samples',result.get('evidence',{}).get('added')==2 and result['rule']['pagination']=={'param':'page','pages':2});ck('generated template omits actual user keyword',result['template']==template+'&page=1' and 'stone' not in json.dumps(result));pages[1][0].evaluate('document.querySelector("article a").setAttribute("href","/changed")');c['confirmation']=pages[1][0].evaluate('([url,rule])=>fixtureExtract(url,rule)',[c['url'],rule]);ck('mutated second sample rejected by production inference','error' in learn(a,c));b.close()
print('TOTAL',n,'PASS')
