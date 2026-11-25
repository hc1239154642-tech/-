/* Data-only resource extraction. No arbitrary code or auto-download. */
(function(root){'use strict';
const selectorFields=['card','title','link','cover','identifier'];
function rule(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('缺少采集规则');
 const r={};for(const k of selectorFields){const v=raw[k],optional=['cover','identifier'].includes(k);if(!(optional&&(v===undefined||v===''))&&(typeof v!=='string'||!v.trim()||v.length>512))throw Error('无效选择器: '+k);if(v||k!=='identifier')r[k]=v||'';}
 if(raw.type!==undefined&&raw.type!==''){if(!['book','film','music','ppt','paper','model','software','image','other'].includes(raw.type))throw Error('无效资源类型');r.type=raw.type;}
 if(raw.pagination!==undefined){const p=raw.pagination;if(!p||typeof p!=='object'||Array.isArray(p)||typeof p.param!=='string'||!/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(p.param)||!Number.isInteger(p.pages)||p.pages<2||p.pages>3)throw Error('无效分页配置：2至3页及明确参数名');r.pagination={param:p.param,pages:p.pages};}
 return r;
}
function validateSelectors(r,doc){for(const k of selectorFields){if(r[k])doc.createDocumentFragment().querySelector(r[k]);}return r;}
// Explicit numeric query pagination only. Never infer or click an arbitrary next link.
function pageUrls(rawUrl,raw,template){
 const r=rule(raw),u=new URL(rawUrl);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('无效分页来源');
 if(!r.pagination)return [u.href];
 const {param,pages}=r.pagination;if(typeof template!=='string'||template.split('{query}').length!==2)throw Error('缺少搜索模板');
 const marker='JINGSOU_PAGE_VALIDATION_TOKEN';if(template.includes(marker))throw Error('分页标记冲突');const t=new URL(template.replace('{query}',marker));
 const values=u.searchParams.getAll(param),tv=t.searchParams.getAll(param);
 if(t.origin!==u.origin||values.length!==1||tv.length!==1||tv[0]!==values[0]||!/^(0|[1-9]\d{0,5})$/.test(values[0]))throw Error('分页参数必须为搜索模板中固定的唯一数字，不能是关键词');
 const start=Number(values[0]);if(start+pages-1>999999)throw Error('分页范围超限');
 // Replace only the explicit page value; URLSearchParams.set() would re-encode unrelated fields.
 const segments=u.search.slice(1).split('&'),indices=segments.map((segment,i)=>new URLSearchParams('key='+segment.split('=',1)[0]).get('key')===param?i:-1).filter(i=>i>=0);if(indices.length!==1)throw Error('分页参数位置不唯一');const index=indices[0],part=segments[index],eq=part.indexOf('=');if(eq<0)throw Error('分页参数缺少值');
 const out=[u.href];for(let i=1;i<pages;i++){const next=new URL(u.href),copy=segments.slice();copy[index]=part.slice(0,eq+1)+String(start+i);next.search='?'+copy.join('&');if(next.origin!==u.origin||next.pathname!==u.pathname||next.hash!==u.hash)throw Error('分页改变页面身份');out.push(next.href);}return out;
}
// Serialized into isolated world; must not capture external variables.
function extract(expected,raw){if(location.href!==expected)throw Error('页面上下文变化');const base=new URL(expected),out=[];const resolve=v=>{if(typeof v!=='string'||!v.trim())return null;try{const attr=document.querySelector('base[href]')?.getAttribute('href'),resolutionBase=attr?new URL(attr,base):base,u=new URL(v,resolutionBase);return ['https:','http:'].includes(u.protocol)&&u.origin===base.origin&&!u.username&&!u.password?u.href:null;}catch{return null;}};const cards=document.querySelectorAll(raw.card);for(let i=0;i<Math.min(cards.length,200);i++){const c=cards[i],title=(c.querySelector(raw.title)?.textContent||'').trim().slice(0,512),url=resolve(c.querySelector(raw.link)?.getAttribute('href'));if(title&&url)out.push({title,url,cover:raw.cover?resolve(c.querySelector(raw.cover)?.getAttribute('src')):null,type:raw.type||'other',identifier:raw.identifier?(c.querySelector(raw.identifier)?.textContent||'').trim().slice(0,256):''});}return out;}
// Bounded opt-in scrolling, never clicks links or navigates; stop on URL change.
async function extractScrolling(expected,raw,steps=4,delay=400){
 if(!Number.isInteger(steps)||steps<1||steps>8||!Number.isInteger(delay)||delay<100||delay>1500)throw Error('无效滚动采集参数');
 const base=new URL(expected),items=new Map();let stale=0;const startX=scrollX,startY=scrollY;
 const resolve=v=>{if(typeof v!=='string'||!v.trim())return null;try{const attr=document.querySelector('base[href]')?.getAttribute('href'),resolutionBase=attr?new URL(attr,base):base,u=new URL(v,resolutionBase);return ['https:','http:'].includes(u.protocol)&&u.origin===base.origin&&!u.username&&!u.password?u.href:null;}catch{return null;}};
 function scan(){if(location.href!==expected)throw Error('页面上下文变化');let count=0;const cards=document.querySelectorAll(raw.card);for(let i=0;i<Math.min(cards.length,200)&&items.size<200;i++){const c=cards[i],title=(c.querySelector(raw.title)?.textContent||'').trim().slice(0,512),url=resolve(c.querySelector(raw.link)?.getAttribute('href'));if(!title||!url)continue;const type=raw.type||'other',identifier=raw.identifier?(c.querySelector(raw.identifier)?.textContent||'').trim().slice(0,256):'',key=JSON.stringify([url,type,identifier]);if(items.has(key))continue;items.set(key,{title,url,cover:raw.cover?resolve(c.querySelector(raw.cover)?.getAttribute('src')):null,type,identifier});count++;}return count;}
 try{scan();for(let i=0;i<steps&&items.size<200&&stale<2;i++){if(location.href!==expected)throw Error('页面上下文变化');scrollBy(0,Math.max(300,innerHeight*0.85));await new Promise(r=>setTimeout(r,delay));stale=scan()?0:stale+1;}return [...items.values()];}finally{if(location.href===expected)scrollTo(startX,startY);}
}
function merge(batches){const map=new Map();for(const b of batches){for(const item of b.items){const u=new URL(item.url);const key=u.href;let entry=map.get(key);if(!entry){entry={title:item.title,url:key,cover:item.cover,sources:[]};map.set(key,entry);}if(!entry.sources.includes(b.site))entry.sources.push(b.site);}}return [...map.values()];}
function learn(site,before,after,keyword){const a=new URL(before),b=new URL(after),origin=new URL(site.url).origin;if(!keyword.trim()||a.origin!==origin||b.origin!==origin||a.href===b.href||a.username||a.password||b.username||b.password)throw Error('搜索前后地址不符合规则');const hits=[...b.searchParams.entries()].filter(([k,v])=>v===keyword&&a.searchParams.get(k)!==v);if(hits.length!==1||b.searchParams.getAll(hits[0][0]).length!==1)throw Error('不能唯一推断关键词参数');const token='JINGSOU_LEARN_TOKEN_927';if(b.href.includes(token))throw Error('保留标记冲突');b.searchParams.set(hits[0][0],token);b.hash='';const template=b.href.replace(token,'{query}');return template;}
// Require two independently observed searches; never claim a live website was verified.
function verify(site,template,samples,searchUrl){if(!Array.isArray(samples)||samples.length!==2||samples[0].keyword===samples[1].keyword)throw Error('需要两个不同关键词的实际搜索地址');for(const sample of samples){const expected=new URL(searchUrl(site,template,sample.keyword)),observed=new URL(sample.url);if(observed.username||observed.password||observed.origin!==expected.origin||observed.pathname!==expected.pathname||observed.hash!==expected.hash)throw Error('第二样本与候选规则不一致');const params=u=>JSON.stringify([...u.searchParams.entries()].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0));if(params(expected)!==params(observed))throw Error('搜索参数未通过样本核验');}return template;}
// Read-only candidate discovery, serialized into the isolated world. No DOM changes,
// no clicks, no network calls. Candidates require multiple distinct valid links.
function discover(expected){
 if(location.href!==expected)throw Error('页面上下文变化');
 const origin=new URL(expected).origin,base=document.querySelector('base[href]')?.getAttribute('href');
 const resolve=v=>{try{if(!v||!v.trim())return null;const u=new URL(v,base?new URL(base,expected):expected);return u.origin===origin&&!u.username&&!u.password&&['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}};
 const sig=e=>{const tag=e.localName;if(!/^[a-z][a-z0-9-]*$/.test(tag))return '';const cls=[...e.classList].filter(c=>/^[A-Za-z_][A-Za-z0-9_-]{0,63}$/.test(c)).sort().slice(0,3);return tag+cls.map(c=>'.'+CSS.escape(c)).join('');};
 const scan=document.createTreeWalker(document.body,NodeFilter.SHOW_ELEMENT),seen=new Set(),out=[];let e,visited=0;
 while((e=scan.nextNode())&&visited++<3000&&out.length<8){
  if(!['article','li','div','section','tr'].includes(e.localName)||e.closest('nav,header,footer,aside,form,[hidden]'))continue;
  const card=sig(e);if(!card||seen.has(card)||(!card.includes('.')&&!['article','li','tr'].includes(card)))continue;seen.add(card);
  const matches=document.querySelectorAll(card);if(matches.length<2||matches.length>200)continue;
  for(const title of ['h2','h3','h4','a[title]','a']){
   const samples=[],urls=new Set();let withCover=0;
   for(const c of matches){if(c.closest('nav,header,footer,aside,form,[hidden]'))continue;const t=(c.querySelector(title)?.textContent||'').trim().slice(0,512),links=[...c.querySelectorAll('a[href]')].map(a=>resolve(a.getAttribute('href'))).filter(Boolean);const link=c.querySelector('a[href]'),u=resolve(link?.getAttribute('href'));if(!t||!u||u===expected||new Set(links).size!==1||urls.has(u))continue;urls.add(u);if(resolve(c.querySelector('img[src]')?.getAttribute('src')))withCover++;samples.push({title:t,url:u});}
   if(samples.length!==matches.length||samples.length<2)continue;
   out.push({rule:{card,title,link:'a[href]',cover:withCover===samples.length?'img[src]':'',identifier:'',type:'other'},count:samples.length,samples:samples.slice(0,5)});break;
  }
 }
 return out;
}
const api={rule,validateSelectors,pageUrls,extract,extractScrolling,merge,learn,verify,discover};if(typeof module==='object')module.exports=api;else root.ResourceCollector=api;
})(globalThis);
