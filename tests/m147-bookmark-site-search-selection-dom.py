from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
source=(root/'resource/search-scope.js').read_text(encoding='utf-8')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page()
    page.set_content('''<!doctype html><html><body>
      <p id="status" role="status"></p><div id="results"></div>
    </body></html>''')
    page.add_script_tag(content=source)
    page.evaluate('''()=>{
      const plan=[
        {id:'0.0',title:'Hifini',url:'https://hifini.com/search?q=flower',status:'ready',path:['书签列','音乐']},
        {id:'0.1',title:'LoFi FM',url:'https://www.google.com/search?q=site%3Alofim.vercel.app%20flower',status:'fallback',path:['书签列','音乐']},
        {id:'0.2',title:'FreePD',url:'https://freepd.com/',status:'unconfigured',path:['书签列','音乐']}
      ];
      window.plan=plan;
      window.targets=ResourceSearchScope.selectAll(plan);
      const render=()=>ResourceSearchScope.renderPlan(document.querySelector('#results'),plan,targets,next=>{targets=next;document.querySelector('#status').textContent=String(ResourceSearchScope.selectedRows(plan,targets).length);});
      window.render=render;render();
    }''')
    def ck(ok,label):
        assert ok,label
        print('PASS',label,flush=True)
    ck(page.locator('#results .search-plan-row').count()==3,'all selected bookmark sites appear as separate task rows')
    ck(page.locator('#results input[type=checkbox]:checked').count()==2,'configured sites are checked by default')
    ck(page.locator('#results input[type=checkbox]:disabled').count()==1,'unsupported site cannot be opened')
    ck(page.locator('#results [data-status=fallback]').inner_text().includes('Google 定向搜索'),'unconfigured public bookmark is explicitly labelled as Google site fallback')
    page.locator('#results input[data-site-id="0.0"]').uncheck()
    ck(page.locator('#status').inner_text()=='1','individual uncheck updates the actual target ID set')
    ck(page.evaluate("ResourceSearchScope.selectedRows(plan,targets).map(x=>x.id)")==['0.1'],'open target set contains only the chosen bookmark site')
    page.locator('#results input[data-site-id="0.1"]').uncheck()
    ck(page.locator('#results input[type=checkbox]:checked').count()==0,'successive unchecks do not restore an earlier site selection')
    page.locator('#results input[data-site-id="0.0"]').check()
    ck(page.evaluate("ResourceSearchScope.selectedRows(plan,targets).map(x=>x.id)")==['0.0'],'a single site can be reselected after clearing the rest')
    page.evaluate("targets=ResourceSearchScope.invert(plan,targets);render()")
    ck(page.locator('#results input[type=checkbox]:checked').count()==1,'invert toggles configured sites only')
    ck(page.evaluate("ResourceSearchScope.selectedRows(plan,targets).map(x=>x.id)")==['0.1'],'inverted target is the other configured website')
    page.evaluate("targets=ResourceSearchScope.selectAll(plan);render()")
    ck(page.locator('#results input[type=checkbox]:checked').count()==2,'select all selects every configured website')
    page.evaluate("targets.clear();render()")
    ck(page.locator('#results input[type=checkbox]:checked').count()==0,'clear removes every search target')
    ck(page.locator('#results a').count()==3,'each bookmark row exposes its corresponding search/home link')
    ck(page.evaluate("ResourceSearchScope.validateSnapshot(plan,'flower','x','flower','x')"),'unchanged keyword and bookmark selection preserve plan')
    ck(not page.evaluate("ResourceSearchScope.validateSnapshot(plan,'garden','x','flower','x')"),'keyword change invalidates old plan')
    ck(not page.evaluate("ResourceSearchScope.validateSnapshot(plan,'flower','y','flower','x')"),'bookmark selection change invalidates old plan')
    browser.close()
print('TOTAL 16 PASS; Chromium task-level per-site selection DOM')
