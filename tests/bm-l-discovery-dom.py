from pathlib import Path
from playwright.sync_api import sync_playwright
import json,re
root=Path(__file__).resolve().parents[1]; n=0
def ck(v,label):
 global n
 assert v,label
 n+=1;print('PASS',n,label,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page()
 page.route('**/*',lambda r:r.abort());page.set_content('<!doctype html><meta charset=utf-8><base href="https://example.com/library">')
 page.add_script_tag(content=(root/'bookmark-import.js').read_text());page.add_script_tag(content=(root/'resource/collector.js').read_text());page.evaluate("window.probe=()=>new Function('location','return ('+ResourceCollector.discoverSearchForms.toString()+')(location.href)')({href:'https://example.com/library?private=secret'})")
 wrap=lambda x:'<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/" xmlns:p="http://a9.com/-/spec/opensearch/extensions/parameters/1.0/"><ShortName>Search</ShortName>'+x+'</OpenSearchDescription>'
 def parse(x):return page.evaluate('x=>JingSouBookmarks.openSearchEntries(x)',wrap(x))
 simple='<Url type="text/html" template="https://example.com/search?term={searchTerms}"/>'
 a=parse(simple);ck(len(a['entries'])==1 and a['entries'][0]['template']=='https://example.com/search?term={query}' and not a['entries'][0]['selected'],'OpenSearch simple HTML GET template is opt-in')
 a=parse('<Url type="text/html" template="https://example.com/search"><p:Param name="q" value="{searchTerms}"/><p:Param name="lang" value="zh"/></Url>');ck(a['entries'][0]['template']=='https://example.com/search?q={query}&lang=zh','declared GET extension parameters preserved')
 a=parse(simple+'<Url method="POST" type="text/html" template="https://example.com/post"/><Url type="application/json" template="https://example.com/s?q={searchTerms}"/>');ck(a['post']==1 and a['skipped']==2 and len(a['entries'])==1,'POST and non-HTML are not executed or converted')
 for raw in ['http://example.com/s?q={searchTerms}','https://u:p@example.com/s?q={searchTerms}','https://example.com/s?q={searchTerms}&amp;q=x','https://example.com/s?q={searchTerms}&amp;token=abc','https://example.com/s?q={searchTerms}&amp;x={language?}','https://example.com/s?q={searchTerms}#fragment','https://{searchTerms}.example.com/s','https://example.com/s?q={searchTerms}&amp;x={searchTerms}']:
  ck(not parse(f'<Url type="text/html" template="{raw}"/>')['entries'],'reject '+raw)
 for xml in ['<!DOCTYPE x [<!ENTITY t "x">]>'+wrap(simple),'<wrong/>',wrap('<InputEncoding>GBK</InputEncoding>'+simple)]:
  ck(page.evaluate('x=>{try{JingSouBookmarks.openSearchEntries(x);return false}catch{return true}}',xml),'malformed/DTD/non-UTF8 rejected')
 def forms(body):
  page.evaluate('x=>{document.body.innerHTML=x}',body)
  return page.evaluate('probe()')
 valid='<form action="/find" role="search"><input name="term" type="search" value="PRIVATE_INPUT"><button>Go</button></form>'
 a=forms(valid);ck(a['candidates']==[{'template':'https://example.com/find?term={query}','field':'input[name="term"]','method':'GET'}] and 'PRIVATE_INPUT' not in json.dumps(a),'real DOM reads only declarative form metadata, not entered value')
 for raw in ['<form action="/find" method="post"><input type="search" name="q"></form>','<form action="https://evil.example.com/find"><input type="search" name="q"></form>','<form action="/login"><input type="search" name="q"></form>','<form action="/find"><input type="search" name="q"><input type="hidden" name="csrf" value="PRIVATE"></form>','<form action="/find"><input type="search" name="q"><input type="password" name="password"></form>','<form action="/find"><input type="search" name="q"><button formaction="/delete">Go</button></form>','<div hidden>'+valid+'</div>','<form action="/find"><input name="q" type="text"></form>','<form action="/find"><input name="authToken" type="search"></form>','<form action="/find" method="weird"><input name="q" type="search"></form>']:
  a=forms(raw);ck(not a['candidates'] and 'PRIVATE' not in json.dumps(a),'unsafe or complex form rejected')
 a=forms(valid+'<form action="/other" method="POST"><input type="search" name="q"></form>');ck(a['post']==1 and len(a['candidates'])==1,'POST counted independently')
 # Real boundary search uses repeated browser DOM scans, not a list partition.
 boundary=page.evaluate('''()=>{let lo=0,hi=256,probes=0;while(hi-lo>1){let m=(hi+lo)>>1;document.body.innerHTML='<form action="/find"><input type="search" name="q"></form>'.repeat(m);let r=probe();probes++;if(r.candidates.length)lo=m;else hi=m;}return {lo,hi,probes};}''');print('BISECTION',boundary);ck(boundary['lo']==128 and boundary['hi']==129,'form inventory limit is fail-closed at 129')
 b.close()
print('TOTAL',n,'PASS; offline Chromium DOM, simulated page URL, no external network',flush=True)
