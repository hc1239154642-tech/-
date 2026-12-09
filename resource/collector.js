/* Data-only resource extraction. No arbitrary code or auto-download. */
(function(root){'use strict';
const metadataFields=['author','publisher','year','artist','album','duration','format','pages','edition','editable','license'];
const selectorFields=['card','title','link','cover','identifier','exclude'];
function rule(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('缺少采集规则');
 const r={};for(const k of selectorFields){const v=raw[k],optional=['cover','identifier','exclude'].includes(k);if(!(optional&&(v===undefined||v===''))&&(typeof v!=='string'||!v.trim()||v.length>512))throw Error('无效选择器: '+k);if(v||!['identifier','exclude'].includes(k))r[k]=v||'';}
 if(raw.type!==undefined&&raw.type!==''){if(!['book','film','music','ppt','paper','model','software','image','other'].includes(raw.type))throw Error('无效资源类型');r.type=raw.type;}
 if(raw.metadata!==undefined){if(!raw.metadata||typeof raw.metadata!=='object'||Array.isArray(raw.metadata))throw Error('无效元数据规则');const m={};for(const [k,v] of Object.entries(raw.metadata)){if(!metadataFields.includes(k)||typeof v!=='string'||!v.trim()||v.length>512)throw Error('无效元数据选择器: '+k);m[k]=v;}if(Object.keys(m).length)r.metadata=m;}
 // Open-shadow roots are local structural paths, not arbitrary selectors. They
 // may enter the existing formal GET collector only through its ordinary sample gates.
 if(raw.scopedRoot!==undefined&&raw.scopedRoot!==''){
  const part='[a-z][a-z0-9-]*:nth-of-type\\([1-9]\\d{0,4}\\)',host=new RegExp('^body(?: > '+part+'){1,16}(?: >>> '+part+'(?: > '+part+'){0,15}){0,2}$'),card=new RegExp('^'+part+'(?: > '+part+'){0,15} > [a-z][a-z0-9-]*$'),field=new RegExp('^:scope(?: > '+part+'){1,16}$');
  if(typeof raw.scopedRoot!=='string'||raw.scopedRoot.length>512||!host.test(raw.scopedRoot)||!card.test(r.card)||!field.test(r.title)||!field.test(r.link)||r.cover&&!field.test(r.cover)||r.identifier||r.exclude||r.metadata||raw.coverOrigins!==undefined)throw Error('嵌套采集规则无效');r.scopedRoot=raw.scopedRoot;
 }
 if(raw.scopedFrameUrl!==undefined&&raw.scopedFrameUrl!==''){let u;try{u=new URL(raw.scopedFrameUrl);}catch{throw Error('框架来源无效');}if(!r.scopedRoot||r.scopedRoot.includes(' >>> ')||! / > iframe:nth-of-type\([1-9]\d{0,4}\)$/.test(r.scopedRoot)||typeof raw.scopedFrameUrl!=='string'||raw.scopedFrameUrl.length>512||u.href!==raw.scopedFrameUrl||u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||/(?:^|\/)(?:login|signin|signup|account|checkout|payment|captcha|challenge)(?:\/|$)/i.test(decodeURIComponent(u.pathname)))throw Error('仅支持明确的同源公开框架路径');r.scopedFrameUrl=u.href;}
 if(raw.scrollPlan!==undefined){const q=raw.scrollPlan;if(r.scopedFrameUrl||raw.pagination!==undefined||!q||Object.keys(q).sort().join(',')!=='delay,steps'||!Number.isInteger(q.steps)||q.steps<1||q.steps>8||!Number.isInteger(q.delay)||q.delay<100||q.delay>1500)throw Error('滚动规则无效或与分页冲突');r.scrollPlan={steps:q.steps,delay:q.delay};}
 if(raw.searchReceipt!==undefined){
  const rcp=raw.searchReceipt;
  const field=value=>typeof value==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(value)&&!['constructor','prototype','__proto__'].includes(value);
  if(!rcp||Object.keys(rcp).sort().join(',')!=='expectedStatus,idField,operationSelector,path,statusField'||typeof rcp.operationSelector!=='string'||!rcp.operationSelector.trim()||rcp.operationSelector.length>512||typeof rcp.path!=='string'||rcp.path.length>256||!/^\/(?:[A-Za-z0-9_-]+\/)+\{operationId\}$/.test(rcp.path)||!field(rcp.idField)||!field(rcp.statusField)||rcp.idField===rcp.statusField||typeof rcp.expectedStatus!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(rcp.expectedStatus))throw Error('搜索业务回执配置无效');
  r.searchReceipt={path:rcp.path,operationSelector:rcp.operationSelector,idField:rcp.idField,statusField:rcp.statusField,expectedStatus:rcp.expectedStatus};
 }
 if(raw.publisherImageLimit!==undefined){if(!Number.isInteger(raw.publisherImageLimit)||raw.publisherImageLimit<1||raw.publisherImageLimit>3)throw Error('来源图片核验数量须为1至3');r.publisherImageLimit=raw.publisherImageLimit;}
 if(raw.pagination!==undefined){const p=raw.pagination;if(!p||typeof p!=='object'||Array.isArray(p)||typeof p.param!=='string'||!/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(p.param)||!Number.isInteger(p.pages)||p.pages<2||p.pages>3)throw Error('无效分页配置：2至3页及明确参数名');if(p.nextSelector!==undefined&&(typeof p.nextSelector!=='string'||!p.nextSelector.trim()||p.nextSelector.length>512))throw Error('下一页选择器无效');r.pagination={param:p.param,pages:p.pages,...(p.nextSelector?{nextSelector:p.nextSelector}:{})};}
 return r;
}
function validateSelectors(r,doc){for(const k of selectorFields){if(r[k])doc.createDocumentFragment().querySelector(r[k]);}for(const v of Object.values(r.metadata||{}))doc.createDocumentFragment().querySelector(v);if(r.pagination?.nextSelector)doc.createDocumentFragment().querySelector(r.pagination.nextSelector);if(r.searchReceipt)doc.createDocumentFragment().querySelector(r.searchReceipt.operationSelector);return r;}
// Explicit numeric query pagination only. Never infer or click an arbitrary next link.
function pageUrls(rawUrl,raw,template){
 const r=rule(raw),u=new URL(rawUrl);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('无效分页来源');
 if(!r.pagination)return [u.href];
 const {param,pages}=r.pagination;if(typeof template!=='string'||template.split('{query}').length!==2)throw Error('缺少搜索模板');
 const marker='JINGSOU_PAGE_VALIDATION_TOKEN';if(template.includes(marker))throw Error('分页标记冲突');const t=new URL(template.replace('{query}',marker));
 // Match the entire reviewed route, including fixed raw query bytes, not
 // merely origin and page number. Keyword replacement is the only variable.
 const canonical=t.href,markerAt=canonical.indexOf(marker),prefix=canonical.slice(0,markerAt),suffix=canonical.slice(markerAt+marker.length);
 if(markerAt<0||canonical.indexOf(marker,markerAt+marker.length)>=0||!u.href.startsWith(prefix)||!u.href.endsWith(suffix)||u.href.length<=prefix.length+suffix.length)throw Error('分页页面与已审查模板不一致');
 const keywordBytes=u.href.slice(prefix.length,u.href.length-suffix.length);let keyword;try{keyword=decodeURIComponent(keywordBytes);}catch{throw Error('分页关键词编码无效');}if(!keyword.trim()||keyword.length>512||encodeURIComponent(keyword)!==keywordBytes)throw Error('分页关键词或固定参数已变化');
 const values=u.searchParams.getAll(param),tv=t.searchParams.getAll(param);
 if(t.origin!==u.origin||values.length!==1||tv.length!==1||tv[0]!==values[0]||!/^(0|[1-9]\d{0,5})$/.test(values[0]))throw Error('分页参数必须为搜索模板中固定的唯一数字，不能是关键词');
 const start=Number(values[0]);if(start+pages-1>999999)throw Error('分页范围超限');
 // Replace only the explicit page value; URLSearchParams.set() would re-encode unrelated fields.
 const segments=u.search.slice(1).split('&'),indices=segments.map((segment,i)=>new URLSearchParams('key='+segment.split('=',1)[0]).get('key')===param?i:-1).filter(i=>i>=0);if(indices.length!==1)throw Error('分页参数位置不唯一');const index=indices[0],part=segments[index],eq=part.indexOf('=');if(eq<0)throw Error('分页参数缺少值');
 const out=[u.href];for(let i=1;i<pages;i++){const next=new URL(u.href),copy=segments.slice();copy[index]=part.slice(0,eq+1)+String(start+i);next.search='?'+copy.join('&');if(next.origin!==u.origin||next.pathname!==u.pathname||next.hash!==u.hash)throw Error('分页改变页面身份');out.push(next.href);}return out;
}
// The page supplies evidence for the reviewed transition; it never chooses the target.
function readSearchOperationId(expected,selector){
 if(location.href!==expected||window!==window.top||document.prerendering)return null;
 const rows=document.querySelectorAll(selector);
 if(rows.length!==1)return null;
 const id=rows[0].getAttribute('data-operation-id');
 return typeof id==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(id)?id:null;
}
function verifyNextPageLink(expected,next,selector){
 if(location.href!==expected||window!==window.top||document.prerendering)return false;
 const from=new URL(expected),to=new URL(next);
 if(from.protocol!=='https:'||to.origin!==from.origin||to.pathname!==from.pathname||to.username||to.password||to.hash||to.href!==next||expected===next)return false;
 const links=document.querySelectorAll(selector),link=links[0];
 if(links.length!==1||!link.matches('a[href]:not([download])')||link.target&&!/^_self$/i.test(link.target)||link.closest('[hidden],[inert],[aria-hidden=true],[aria-disabled=true]')||!link.getClientRects().length)return false;
 for(let node=link;node;node=node.parentElement){const style=getComputedStyle(node);if(style.visibility!=='visible'||Number(style.opacity)===0)return false;}
 return link.href===next;
}
// Infer only a numeric query page step actually observed in two stable result samples.
// The existing GET template and pageUrls executor remain authoritative. Sample URLs
// and result links are ephemeral and never included in the returned rule draft.
function learnNumericPagination(template,first,second,raw,normalize){
 const bad=()=>{throw Error('两页样本不能形成唯一同源数字分页规则');};
 if(typeof normalize!=='function'||typeof template!=='string'||normalize(template)!==template||template.includes('JINGSOU_LEARN_PAGE_QUERY'))bad();
 const parse=v=>{if(typeof v!=='string'||v.length>8192)bad();const u=new URL(v);if(u.href!==v||u.protocol!=='https:'||u.username||u.password||u.port||u.hash||/(?:^|\/)(?:login|logout|signin|signup|account|checkout|payment|delete|upload|subscribe)(?:\/|$)/i.test(decodeURIComponent(u.pathname)))bad();return u;};
 const a=parse(first.url),b=parse(second.url),marker='JINGSOU_LEARN_PAGE_QUERY',t=parse(template.replace('{query}',marker)),base=rule(raw);
 if(base.pagination||a.origin!==b.origin||a.origin!==t.origin||a.pathname!==b.pathname||a.pathname!==t.pathname||!first.documentId||!second.documentId||first.documentId===second.documentId)bad();
 const params=u=>{const entries=[...u.searchParams];if(entries.length>32||new Set(entries.map(x=>x[0])).size!==entries.length)bad();return new Map(entries);};
 const x=params(a),y=params(b),z=params(t),query=[...z].filter(([,v])=>v===marker);if(query.length!==1||x.size!==y.size||!x.get(query[0][0]))bad();
 const changed=[...x].filter(([k,v])=>!y.has(k)||y.get(k)!==v);if(changed.length!==1)bad();const [param,start]=changed[0],end=y.get(param);
 if(param===query[0][0]||!/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(param)||! /^(0|[1-9]\d{0,5})$/.test(start)||! /^(0|[1-9]\d{0,5})$/.test(end||'')||Number(end)!==Number(start)+1)bad();
 // All other values must be represented by the previously reviewed GET template.
 if(z.size!==x.size&&z.size!==x.size-1||[...z].some(([k,v])=>!x.has(k)||k!==query[0][0]&&x.get(k)!==v)||[...x.keys()].some(k=>k!==param&&!z.has(k)))bad();
 const queryKey=query[0][0],firstParts=a.search.slice(1).split('&');const parts=firstParts.map(part=>{const eq=part.indexOf('=');if(eq<0)bad();const k=new URLSearchParams(part).keys().next().value;return k===queryKey?part.slice(0,eq+1)+'{query}':part;});const draft=normalize(a.origin+a.pathname+'?'+parts.join('&'));
 // Exact reconstruction via the same production numeric pagination generator.
 const candidate=rule({...base,pagination:{param,pages:2}});if(pageUrls(a.href,candidate,draft)[1]!==b.href)bad();
 const links=s=>{if(!Array.isArray(s.rows)||s.rows.length<2||s.rows.length>200||JSON.stringify(s.rows)!==JSON.stringify(s.confirmation))bad();const set=new Set(s.rows.map(r=>{if(!r||typeof r.url!=='string')bad();const u=new URL(r.url);if(u.origin!==a.origin||u.username||u.password||u.protocol!=='https:')bad();return u.href;}));if(set.size<2)bad();return set;};verifyExtraction([a.href,b.href],[first.rows,second.rows]);const old=links(first),fresh=links(second);const added=[...fresh].filter(u=>!old.has(u)).length;if(added<2)bad();
 return {template:draft,rule:candidate,evidence:{first:old.size,second:fresh.size,added},deployable:false};
}
// Learn a keyword entry from TWO actual, stable result pages. The user supplies
// the test keywords, not persistent history. Exactly one query value may differ.
function learnVerifiedSearchTemplate(first,second,raw,normalize){
 const fail=()=>{throw Error('不能从两个独立稳定样本唯一提炼搜索入口');};if(typeof normalize!=='function'||!first?.documentId||!second?.documentId||first.documentId===second.documentId||typeof first.keyword!=='string'||typeof second.keyword!=='string'||!first.keyword.trim()||!second.keyword.trim()||first.keyword.length>512||second.keyword.length>512||first.keyword.normalize('NFKC').trim().toLowerCase()===second.keyword.normalize('NFKC').trim().toLowerCase())fail();
 const parse=x=>{let u;try{u=new URL(x.url);if(u.href!==x.url||u.protocol!=='https:'||u.username||u.password||u.port||u.hash||/(?:^|\/)(?:login|logout|signin|signup|register|account|checkout|payment|delete|upload|subscribe)(?:\/|$)/i.test(decodeURIComponent(u.pathname))||JSON.stringify(x.rows)!==JSON.stringify(x.confirmation))fail();}catch{fail();}return u;};const a=parse(first),b=parse(second);if(a.origin!==b.origin||a.pathname!==b.pathname)fail();const params=u=>{const pairs=[...u.searchParams];if(!pairs.length||pairs.length>32||new Set(pairs.map(x=>x[0])).size!==pairs.length)fail();return new Map(pairs);};const x=params(a),y=params(b),changed=[...x].filter(([k,v])=>!y.has(k)||y.get(k)!==v);if(x.size!==y.size||changed.length!==1||changed[0][1]!==first.keyword||y.get(changed[0][0])!==second.keyword)fail();const key=changed[0][0],parts=a.search.slice(1).split('&').map(part=>{const i=part.indexOf('=');if(i<0)fail();return new URLSearchParams(part).keys().next().value===key?part.slice(0,i+1)+'{query}':part;});const template=normalize(a.origin+a.pathname+'?'+parts.join('&'));if(new URL(template.replace('{query}',encodeURIComponent(first.keyword))).href!==a.href||new URL(template.replace('{query}',encodeURIComponent(second.keyword))).href!==b.href)fail();const evidence=verifyExtraction([a.href,b.href],[first.rows,second.rows]);const left=new Set(first.rows.map(x=>new URL(x.url).href)),right=new Set(second.rows.map(x=>new URL(x.url).href));if(![...left].some(x=>!right.has(x))||![...right].some(x=>!left.has(x)))fail();return {site:a.origin,template,rule:rule(raw),evidence,deployable:false};
}
// Reuse actual document-bound extractor for recovery; only retry empty or
// transient unstable READS in the same authorized document, never mutations.
async function recoverStableExtraction(chrome,tabId,url,raw,{documentId=null,check=async()=>true,attempts=3,delay=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 if(!Number.isInteger(attempts)||attempts<1||attempts>3)throw Error('无效只读恢复次数');const r=rule(raw),origin=new URL(url).origin,current=async()=>await check()===true&&await chrome.permissions.contains({origins:[origin+'/*']})===true&&await check()===true;let bound=documentId,frameToken=null;const read=async()=>{const row=await executeBound(chrome,tabId,url,extract,r.scopedFrameUrl?[url,r,{frameReceipt:true}]:[url,r],{documentId:bound,beforeAction:current});bound=row.documentId;const value=r.scopedFrameUrl?row.result?.items:row.result;if(r.scopedFrameUrl){const token=row.result?.frameToken;if(typeof token!=='string'||!token||frameToken&&frameToken!==token)throw Error('框架文档已变化');frameToken=token;}if(!await current()||!Array.isArray(value)||value.length>200)throw Error('采集回执无效');const seen=new Set();for(const x of value){let u;try{u=new URL(x?.url);}catch{throw Error('采集回执地址无效');}if(u.href!==x.url||u.origin!==origin||u.username||u.password||u.href===url||typeof x.title!=='string'||!x.title.trim()||r.scopedRoot&&(seen.has(u.href)||r.cover&&!x.cover))throw Error('采集回执结构或来源无效');seen.add(u.href);}return structuredClone(value);};for(let i=0;i<attempts;i++){const a=await read(),b=await read();if(a.length>=(r.scopedRoot?2:1)&&JSON.stringify(a)===JSON.stringify(b)){if(!await current())throw Error('采集授权已变化');return {documentId:bound,items:b,attempts:i+1,...(frameToken?{frameToken}:{})};}if(i+1<attempts)await delay(350);}throw Error('稳定采集未确认；保留现场，不重复提交或导航');
}
// Serialized into isolated world; must not capture external variables.
function extract(expected,raw,absoluteCover){
 const base=new URL(expected),out=[];
 // Shared DOM/worker URL policy. The third argument is a pure absolute-cover
 // admission query, never a DOM read. Only explicit public numeric size fields.
 const admit=(u)=>{if(u.username||u.password||u.href.length>8192)return false;if(['https:','http:'].includes(u.protocol)&&u.origin===base.origin)return true;
  if(!Array.isArray(raw.coverOrigins)||!raw.coverOrigins.includes(u.origin)||u.protocol!=='https:'||u.port||u.href.includes('#')||! /\.(?:jpe?g|png|webp|avif|gif)$/i.test(u.pathname))return false;
  if(!u.search)return !u.href.includes('?');
  if(/%|\\/.test(u.pathname))return false;
  const parts=u.search.slice(1).split('&');if(parts.length>2)return false;
  const keys=new Set();for(const part of parts){const m=/^(w|h|width|height)=([1-9]\d{0,3})$/.exec(part);if(!m||Number(m[2])>8192||keys.has(m[1]))return false;keys.add(m[1]);}
  return [...keys].every(k=>k.length===1)||[...keys].every(k=>k.length>1);
 };
 const wantsFrameReceipt=absoluteCover?.frameReceipt===true;if(arguments.length===3&&!wantsFrameReceipt){try{if(typeof absoluteCover!=='string')return null;const u=new URL(absoluteCover);return u.href===absoluteCover&&admit(u)?u.href:null;}catch{return null;}}
 if(location.href!==expected)throw Error('页面上下文变化');
 // A validated open-shadow root can be used by the normal formal collector.
 // Standard rules continue to use the top document.
 let scope=document,frameDoc=null,frameHost=null,frameToken=null;const scoped=raw.scopedRoot!==undefined;const direct=(root,path)=>root===document?[...root.querySelectorAll(path)]:path.split(' > ').reduce((rows,part)=>rows.flatMap(r=>[...r.children].filter(e=>e.matches(part))),[root]);
 const visible=e=>!!e&&e.getClientRects().length>0&&!e.closest('[hidden],[inert],[aria-hidden=true],[contenteditable]:not([contenteditable=false]),form,nav,header,footer,aside')&&e.ownerDocument.defaultView.getComputedStyle(e).visibility==='visible';
 if(scoped){const part='[a-z][a-z0-9-]*:nth-of-type\\([1-9]\\d{0,4}\\)',pattern=new RegExp('^body(?: > '+part+'){1,16}(?: >>> '+part+'(?: > '+part+'){0,15}){0,2}$');if(typeof raw.scopedRoot!=='string'||raw.scopedRoot.length>512||!pattern.test(raw.scopedRoot)||base.protocol!=='https:'||/(?:^|\/)(?:login|signin|signup|account|checkout|payment|captcha|challenge)(?:\/|$)/i.test(base.pathname))throw Error('嵌套采集范围无效');for(const sel of raw.scopedRoot.split(' >>> ')){if(scope.querySelector('input[type=password]'))throw Error('敏感采集范围');const hosts=direct(scope,sel);if(hosts.length!==1||!visible(hosts[0]))throw Error('嵌套采集范围已变化');const host=hosts[0];if(raw.scopedFrameUrl){let u;try{u=new URL(raw.scopedFrameUrl);}catch{throw Error('框架来源无效');}if(scope!==document||raw.scopedRoot.includes(' >>> ')||host.localName!=='iframe'||host.hasAttribute('srcdoc')||host.hasAttribute('sandbox')||u.origin!==base.origin||u.href!==raw.scopedFrameUrl||u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||/(?:^|\/)(?:login|signin|signup|account|checkout|payment|captcha|challenge)(?:\/|$)/i.test(decodeURIComponent(u.pathname))||new URL(host.getAttribute('src')||'',document.baseURI).href!==u.href)throw Error('框架来源未获核验');frameDoc=host.contentDocument;frameHost=host;if(!frameDoc||frameDoc.URL!==u.href||frameDoc.readyState!=='complete'||!frameDoc.body)throw Error('框架文档未就绪或跨来源');scope=frameDoc.body;const tokens=globalThis.__jingsouFrameDocumentTokensV1??=new WeakMap();if(!tokens.has(frameDoc))tokens.set(frameDoc,Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''));frameToken=tokens.get(frameDoc);}else{if(!host.shadowRoot)throw Error('嵌套采集范围已变化');scope=host.shadowRoot;}}if(scope.querySelector('input[type=password]'))throw Error('敏感采集范围');const localCard=new RegExp('^'+part+'(?: > '+part+'){0,15} > [a-z][a-z0-9-]*$'),localField=new RegExp('^:scope(?: > '+part+'){1,16}$');if(!localCard.test(raw.card)||!localField.test(raw.title)||!localField.test(raw.link)||raw.cover&&!localField.test(raw.cover)||raw.identifier||raw.exclude||raw.metadata)throw Error('嵌套采集规则无效');}
 const finish=items=>{if(frameDoc&&(frameHost.contentDocument!==frameDoc||frameDoc.URL!==raw.scopedFrameUrl||!frameHost.isConnected))throw Error('框架文档已变化');if(wantsFrameReceipt&&!frameToken)throw Error('框架回执缺失');return wantsFrameReceipt?{items,frameToken}:items;};
 const resolve=(v,cover=false)=>{if(typeof v!=='string'||!v.trim())return null;try{const doc=frameDoc||document,docBase=frameDoc?new URL(frameDoc.URL):base,attr=doc.querySelector('base[href]')?.getAttribute('href'),resolutionBase=attr?new URL(attr,docBase):docBase,u=new URL(v,resolutionBase);if(u.username||u.password)return null;if(['https:','http:'].includes(u.protocol)&&u.origin===base.origin)return u.href;return cover&&admit(u)?u.href:null;}catch{return null;}};const cards=scoped?direct(scope,raw.card):scope.querySelectorAll(raw.card);if(scoped&&(cards.length<2||cards.length>200))return finish([]);for(let i=0;i<Math.min(cards.length,200);i++){const c=cards[i];if(scoped&&(!visible(c)||[raw.title,raw.link,...(raw.cover?[raw.cover]:[])].some(sel=>{const rows=c.querySelectorAll(sel);return rows.length!==1||!visible(rows[0]);})||c.querySelectorAll('a[href]').length!==1||!c.querySelector(raw.link)?.matches('a[href]')||raw.cover&&!c.querySelector(raw.cover)?.matches('img')))return finish([]);if(raw.exclude&&(c.matches(raw.exclude)||c.querySelector(raw.exclude)))continue;const title=(c.querySelector(raw.title)?.textContent||'').trim().slice(0,512),url=resolve(c.querySelector(raw.link)?.getAttribute('href'));const cover=raw.cover?resolve(c.querySelector(raw.cover)?.getAttribute('src'),true):null;if(scoped&&(!title||!url||(url===base.href||url===frameDoc?.URL)||out.some(x=>x.url===url)||raw.cover&&!cover))return finish([]);if(title&&url)out.push({title,url,cover,type:raw.type||'other',identifier:raw.identifier?(c.querySelector(raw.identifier)?.textContent||'').trim().slice(0,256):'',...(raw.metadata?{metadata:Object.fromEntries(Object.entries(raw.metadata).map(([k,v])=>[k,(c.querySelector(v)?.textContent||'').trim().slice(0,256)]).filter(([,v])=>v))}:{})});}return finish(out);}
// Bounded opt-in scrolling, never clicks links or navigates; stop on URL change.
async function extractScrolling(expected,raw,steps=4,delay=400,evidence=false){
 if(raw.scopedRoot)throw Error('嵌套规则不支持顶层滚动，须使用已核验数字分页');
 if(!Number.isInteger(steps)||steps<1||steps>8||!Number.isInteger(delay)||delay<100||delay>1500)throw Error('无效滚动采集参数');
 const base=new URL(expected),items=new Map();let stale=0;const startX=scrollX,startY=scrollY;
 const resolve=v=>{if(typeof v!=='string'||!v.trim())return null;try{const attr=document.querySelector('base[href]')?.getAttribute('href'),resolutionBase=attr?new URL(attr,base):base,u=new URL(v,resolutionBase);return ['https:','http:'].includes(u.protocol)&&u.origin===base.origin&&!u.username&&!u.password?u.href:null;}catch{return null;}};
 function scan(){if(location.href!==expected)throw Error('页面上下文变化');let count=0;const cards=document.querySelectorAll(raw.card);for(let i=0;i<Math.min(cards.length,200)&&items.size<200;i++){const c=cards[i];if(raw.exclude&&(c.matches(raw.exclude)||c.querySelector(raw.exclude)))continue;const title=(c.querySelector(raw.title)?.textContent||'').trim().slice(0,512),url=resolve(c.querySelector(raw.link)?.getAttribute('href'));if(!title||!url)continue;const type=raw.type||'other',identifier=raw.identifier?(c.querySelector(raw.identifier)?.textContent||'').trim().slice(0,256):'',key=JSON.stringify([url,type,identifier]);if(items.has(key))continue;items.set(key,{title,url,cover:raw.cover?resolve(c.querySelector(raw.cover)?.getAttribute('src')):null,type,identifier,...(raw.metadata?{metadata:Object.fromEntries(Object.entries(raw.metadata).map(([k,v])=>[k,(c.querySelector(v)?.textContent||'').trim().slice(0,256)]).filter(([,v])=>v))}:{})});count++;}return count;}
 try{scan();const initial=evidence?[...items.values()]:null;for(let i=0;i<steps&&items.size<200&&stale<2;i++){if(location.href!==expected)throw Error('页面上下文变化');scrollBy(0,Math.max(300,innerHeight*0.85));await new Promise(r=>setTimeout(r,delay));let added=scan();if(!added&&items.size<200){await new Promise(r=>setTimeout(r,delay));added=scan();}stale=added?0:stale+1;}return evidence?{initial,items:[...items.values()]}:[...items.values()];}finally{if(location.href===expected)scrollTo(startX,startY);}
}
// Explicit learned top-document scrolling. All reads reuse the formal extractor;
// each scroll is guarded by the current task, origin grant and bound document.
function scrollBoundStep(expected,action,position=null){
 if(location.href!==expected||window!==window.top||document.prerendering||document.querySelector('input[type=password],[aria-busy=true],[role=alert]'))throw Error('滚动文档未就绪');
 if(action==='position')return {x:scrollX,y:scrollY};
 if(action==='advance'){scrollBy(0,Math.max(300,innerHeight*0.85));return true;}
 if(action==='restore'&&Number.isFinite(position?.x)&&Number.isFinite(position?.y)){scrollTo(position.x,position.y);return true;}
 throw Error('无效滚动动作');
}
async function collectBoundScroll(chrome,tabId,url,raw,{documentId=null,check=async()=>true,delay=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const r=rule(raw),p=r.scrollPlan;if(!p||r.scopedFrameUrl||r.pagination)throw Error('需已选择独立滚动规则');const origin=new URL(url).origin,current=async()=>await check()===true&&await chrome.permissions.contains({origins:[origin+'/*']})===true&&await check()===true;let bound=documentId,start=null;
 const call=async(fn,args)=>{const row=await executeBound(chrome,tabId,url,fn,args,{documentId:bound,beforeAction:current});bound=row.documentId;if(!await current())throw Error('滚动授权已变化');return row.result;};
 const items=new Map();const read=async()=>{const rows=await call(extract,[url,r]);if(!Array.isArray(rows)||rows.length>200)throw Error('滚动回执无效');let added=0;for(const x of rows){const u=new URL(x?.url);if(u.href!==x.url||u.origin!==origin||u.username||u.password||u.href===url||typeof x.title!=='string'||!x.title.trim())throw Error('滚动结果来源无效');const k=JSON.stringify([x.url,x.type||'other',x.identifier||'']);const old=items.get(k);if(old&&JSON.stringify(old)!==JSON.stringify(x))throw Error('滚动期间资源内容变化');if(!old&&items.size<200){items.set(k,x);added++;}}return added;};
 let initial,observedSteps=0,stale=0,lastGrowth=0;try{start=await call(scrollBoundStep,[url,'position']);await read();initial=[...items.values()];if(initial.length<2)throw Error('滚动初始样本不足');for(let i=1;i<=p.steps&&items.size<200&&stale<2;i++){if(await call(scrollBoundStep,[url,'advance'])!==true)throw Error('滚动动作未确认');observedSteps=i;await delay(p.delay);let added=await read();if(!added){await delay(p.delay);added=await read();}if(added){lastGrowth=i;stale=0;}else stale++;}}finally{if(start)await call(scrollBoundStep,[url,'restore',start]);}
 if(!lastGrowth)throw Error('滚动未发现独立新增资源');return {documentId:bound,initial,items:[...items.values()],observedSteps,lastGrowth};
}
function merge(batches){const map=new Map();for(const b of batches){for(const item of b.items){const u=new URL(item.url);const key=u.href;let entry=map.get(key);if(!entry){entry={title:item.title,url:key,cover:item.cover,sources:[]};map.set(key,entry);}if(!entry.sources.includes(b.site))entry.sources.push(b.site);}}return [...map.values()];}
function learn(site,before,after,keyword){const a=new URL(before),b=new URL(after),origin=new URL(site.url).origin;if(!keyword.trim()||a.origin!==origin||b.origin!==origin||a.href===b.href||a.username||a.password||b.username||b.password)throw Error('搜索前后地址不符合规则');const hits=[...b.searchParams.entries()].filter(([k,v])=>v===keyword&&a.searchParams.get(k)!==v);if(hits.length!==1||b.searchParams.getAll(hits[0][0]).length!==1)throw Error('不能唯一推断关键词参数');const token='JINGSOU_LEARN_TOKEN_927';if(b.href.includes(token))throw Error('保留标记冲突');b.searchParams.set(hits[0][0],token);b.hash='';const template=b.href.replace(token,'{query}');return template;}
// Require two independently observed searches; never claim a live website was verified.
function verify(site,template,samples,searchUrl){if(!Array.isArray(samples)||samples.length!==2||samples[0].keyword===samples[1].keyword)throw Error('需要两个不同关键词的实际搜索地址');for(const sample of samples){const expected=new URL(searchUrl(site,template,sample.keyword)),observed=new URL(sample.url);if(observed.username||observed.password||observed.origin!==expected.origin||observed.pathname!==expected.pathname||observed.hash!==expected.hash)throw Error('第二样本与候选规则不一致');const params=u=>JSON.stringify([...u.searchParams.entries()].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0));if(params(expected)!==params(observed))throw Error('搜索参数未通过样本核验');}return template;}
// Read-only candidate discovery, serialized into the isolated world. No DOM changes,
// no clicks, no network calls. Candidates require multiple distinct valid links.
function discover(expected,sourceSelector=null){
 if(location.href!==expected)throw Error('页面上下文变化');
 const origin=new URL(expected).origin,base=document.querySelector('base[href]')?.getAttribute('href');
 const resolve=v=>{try{if(!v||!v.trim())return null;const u=new URL(v,base?new URL(base,expected):expected);return u.origin===origin&&!u.username&&!u.password&&['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}};
 const sig=e=>{const tag=e.localName;if(!/^[a-z][a-z0-9-]*$/.test(tag))return '';const cls=[...e.classList].filter(c=>/^[A-Za-z_][A-Za-z0-9_-]{0,63}$/.test(c)).sort().slice(0,3);return tag+cls.map(c=>'.'+CSS.escape(c)).join('');};
 const seen=new Set(),out=[],eligible=e=>['article','li','div','section','tr'].includes(e.localName)&&!e.closest('nav,header,footer,aside,form,[hidden]');
 const inspect=e=>{
  if(!eligible(e)||out.length>=8)return;
  const card=sig(e);if(!card||seen.has(card)||(!card.includes('.')&&!['article','li','tr'].includes(card)))return;seen.add(card);
  const matches=document.querySelectorAll(card);if(matches.length<2||matches.length>200)return;
  // Source selectors often identify an image or anchor used by a specialized
  // parser. They may only guide candidate containers; never copy a parser
  // selector into the generic collector without verifying all resource rows.
  if(sourceSelector&&Array.from(matches).some(c=>!c.matches(sourceSelector)&&!c.querySelector(sourceSelector)))return;
  for(const title of ['h2','h3','h4','a[title]','a']){
   const samples=[],urls=new Set();let withCover=0;
   for(const c of matches){if(c.closest('nav,header,footer,aside,form,[hidden]'))continue;const t=(c.querySelector(title)?.textContent||'').trim().slice(0,512),links=[...c.querySelectorAll('a[href]')].map(a=>resolve(a.getAttribute('href'))).filter(Boolean);const link=c.querySelector('a[href]'),u=resolve(link?.getAttribute('href'));if(!t||!u||u===expected||new Set(links).size!==1||urls.has(u))continue;urls.add(u);if(resolve(c.querySelector('img[src]')?.getAttribute('src')))withCover++;samples.push({title:t,url:u});}
   if(samples.length!==matches.length||samples.length<2)continue;
   out.push({rule:{card,title,link:'a[href]',cover:withCover===samples.length?'img[src]':'',identifier:'',type:'other'},count:samples.length,samples:samples.slice(0,5)});break;
  }
 };
 if(sourceSelector!==null){
  if(typeof sourceSelector!=='string'||!sourceSelector.trim()||sourceSelector.length>512)throw Error('源码结果选择器无效');
  const source=document.querySelectorAll(sourceSelector);if(source.length<2||source.length>200)return [];
  for(const node of source){let e=node;for(let depth=0;e&&depth<4&&out.length<8;depth++,e=e.parentElement)inspect(e);if(out.length>=8)break;}
 }else{
  const scan=document.createTreeWalker(document.body,NodeFilter.SHOW_ELEMENT);let e,visited=0;
  while((e=scan.nextNode())&&visited++<3000&&out.length<8)inspect(e);
 }
 return out;
}
// Distinct query pages must each expose at least two valid detail URLs and a changed result set.
function verifyExtraction(urls,samples){
 if(!Array.isArray(urls)||urls.length!==2||!Array.isArray(samples)||samples.length!==2)throw Error('需要两个页面样本');
 const pages=urls.map(x=>new URL(x));if(pages.some(p=>!['http:','https:'].includes(p.protocol)||p.username||p.password)||pages[0].origin!==pages[1].origin||pages[0].href===pages[1].href)throw Error('样本页面身份无效');
 const sets=samples.map((rows,i)=>{if(!Array.isArray(rows)||rows.length>200)throw Error('样本数量无效');const set=new Set();for(const row of rows){if(!row||typeof row.title!=='string'||!row.title.trim())throw Error('样本标题无效');const u=new URL(row.url);if(u.origin!==pages[i].origin||u.username||u.password||!['http:','https:'].includes(u.protocol)||pages.some(p=>p.href===u.href))throw Error('样本详情地址无效');set.add(u.href);}if(set.size<2)throw Error('每个样本至少需要两条不同资源');return set;});
 if(sets[0].size===sets[1].size&&[...sets[0]].every(x=>sets[1].has(x)))throw Error('两个关键词返回相同资源集合，需人工复核');return sets.map(s=>({count:s.size}));
}
// User-initiated candidate card picker. The temporary overlay does not write site data,
// click a link, or modify existing elements. Only an index into prevalidated candidates is returned.
function pickCandidate(expected,selectors,timeout=30000,field=null){
 if(field!==null&&(!["title","link","cover","identifier","author","publisher","year","artist","album","duration","format","pages","edition","editable","license","exclude"].includes(field)||selectors?.length!==1))throw Error("无效字段点选");
 if(location.href!==expected||!Array.isArray(selectors)||selectors.length<1||selectors.length>8||!Number.isInteger(timeout)||timeout<100||timeout>30000)throw Error('点选上下文或参数无效');
 if(new Set(selectors).size!==selectors.length||selectors.some(s=>typeof s!=='string'||!s.trim()||s.length>512||document.querySelectorAll(s).length<2||document.querySelectorAll(s).length>200))throw Error('候选结构不可靠');
 return new Promise(resolve=>{
  const overlay=document.createElement('div');overlay.setAttribute('data-jingsou-resource-picker','');overlay.style.cssText='all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;';
  const shadow=overlay.attachShadow({mode:'closed'}),tip=document.createElement('div'),outline=document.createElement('div');
  tip.style.cssText='position:fixed;top:12px;left:50%;transform:translateX(-50%);max-width:90vw;padding:10px 16px;background:#15263c;color:white;border-radius:6px;font:14px system-ui;box-shadow:0 2px 10px #0006;';
  outline.style.cssText='position:fixed;display:none;box-sizing:border-box;border:3px solid #2778ff;background:#2778ff12;pointer-events:none;';
  const prompt=field?'镜搜：在资源卡片内点击 '+field+' 字段；Esc 取消。':'镜搜：点击候选资源卡片；Esc 取消（30秒内）。';tip.textContent=prompt;shadow.append(outline,tip);
  let done=false,timer,watch;
  const events=['pointerdown','pointerup','mousedown','mouseup','click','auxclick','contextmenu'];
  const finish=(status,index)=>{if(done)return;done=true;clearTimeout(timer);clearInterval(watch);for(const name of events)window.removeEventListener(name,block,true);window.removeEventListener('pointermove',move,true);window.removeEventListener('keydown',key,true);window.removeEventListener('pagehide',changed,true);overlay.remove();resolve(index===undefined?{status}:typeof index==='string'?{status,selector:index}:{status,index});};
  function changed(){finish('context-changed');}
  function match(target){if(!(target instanceof Element)||target.closest('nav,header,footer,aside,form,[hidden]'))return null;for(let e=target;e&&e!==document.body;e=e.parentElement){const hits=[];for(let i=0;i<selectors.length;i++)if(e.matches(selectors[i]))hits.push(i);if(hits.length===1)return {el:e,index:hits[0]};if(hits.length>1)return null;}return null;}
  function move(ev){if(location.href!==expected)return changed();const m=match(ev.target);if(!m){outline.style.display='none';tip.textContent=prompt;return;}const r=m.el.getBoundingClientRect();Object.assign(outline.style,{display:'block',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});tip.textContent='镜搜：点击选中此卡片结构；Esc 取消。';}
  function block(ev){if(!ev.isTrusted)return;ev.preventDefault();ev.stopImmediatePropagation();if(location.href!==expected)return changed();if(ev.type!=='click'||ev.button!==0)return;const m=match(ev.target);if(!m){tip.textContent='未命中唯一候选卡片，请选择其他资源。Esc 取消。';return;}const count=document.querySelectorAll(selectors[m.index]).length;if(count<2||count>200){tip.textContent='候选结构已变化，请取消后重新学习。';return;}if(field){
   let el=ev.target;if(field==='exclude'){const candidates=[];for(let e=el;e&&m.el.contains(e);e=e.parentElement){const cls=[...e.classList].filter(x=>/^[A-Za-z_][A-Za-z0-9_-]{0,63}$/.test(x));for(const c of cls)candidates.push('.'+CSS.escape(c));if(e===m.el)break;}const cards=[...document.querySelectorAll(selectors[0])];const selector=candidates.find(s=>{const hits=cards.filter(c=>c.matches(s)||c.querySelector(s));return hits.includes(m.el)&&hits.length>0&&hits.length<cards.length;});if(!selector){tip.textContent='没有可区分的排除特征，请重新选择。';return;}finish('selected',selector);return;}if(field==='link'||field==='cover')el=el.closest(field==='link'?'a[href]':'img[src]');
   if(!el||el===m.el||!m.el.contains(el))return;
   const tag=e=>e.localName;const path=[];for(let e=el;e&&e!==m.el;e=e.parentElement){const t=tag(e);if(!/^[a-z][a-z0-9-]*$/.test(t))return;const siblings=[...e.parentElement.children].filter(x=>tag(x)===t);path.unshift(t+':nth-of-type('+(siblings.indexOf(e)+1)+')');}
   const cls=[...el.classList].filter(x=>/^[A-Za-z_][A-Za-z0-9_-]{0,63}$/.test(x)).slice(0,3);const candidates=[...(cls.length?[tag(el)+cls.map(c=>'.'+CSS.escape(c)).join('')]:[]),tag(el),':scope > '+path.join(' > ')];
   const cards=[...document.querySelectorAll(selectors[0])];const valid=e=>{if(!e)return false;if(field==='link'||field==='cover'){try{const v=e.getAttribute(field==='link'?'href':'src');if(!v?.trim())return false;const base=document.querySelector('base[href]')?.getAttribute('href');const u=new URL(v,base?new URL(base,expected):expected);return u.origin===new URL(expected).origin&&!u.username&&!u.password&&['http:','https:'].includes(u.protocol);}catch{return false;}}return !!e.textContent.trim();};
   const selector=candidates.find(s=>s.length<=512&&m.el.querySelector(s)===el&&cards.every(c=>c.querySelectorAll(s).length===1&&valid(c.querySelector(s))));
   if(!selector){tip.textContent='字段在其他卡片中不唯一或缺失，请重新点选。';return;}finish('selected',selector);return;
  }finish('selected',m.index);}
  function key(ev){if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();finish('cancelled');}}
  for(const name of events)window.addEventListener(name,block,true);window.addEventListener('pointermove',move,true);window.addEventListener('keydown',key,true);window.addEventListener('pagehide',changed,true);
  document.documentElement.append(overlay);timer=setTimeout(()=>finish('timeout'),timeout);watch=setInterval(()=>{if(location.href!==expected||!overlay.isConnected)changed();},200);
 });
}
// Diagnostic only: bounded DOM counts, never interprets zero results as confirmed rule failure.
function diagnose(expected,raw){if(raw.scopedRoot)throw Error('嵌套规则需使用当前根的实际采样诊断');if(location.href!==expected)throw Error('页面上下文变化');const all=[...document.querySelectorAll(raw.card)].slice(0,200),cards=all.filter(c=>!raw.exclude||!(c.matches(raw.exclude)||c.querySelector(raw.exclude))),fields={};for(const [k,v] of Object.entries({title:raw.title,link:raw.link,cover:raw.cover,identifier:raw.identifier,...raw.metadata})){if(!v)continue;let missing=0,ambiguous=0,invalid=0;for(const c of cards){const hits=c.querySelectorAll(v);if(!hits.length){missing++;continue;}if(hits.length>1)ambiguous++;const el=hits[0];if(k==='link'||k==='cover'){try{const a=el.getAttribute(k==='link'?'href':'src');if(!a?.trim())throw Error();const u=new URL(a,document.querySelector('base[href]')?.getAttribute('href')?new URL(document.querySelector('base[href]').getAttribute('href'),expected):expected);if(u.origin!==new URL(expected).origin||u.username||u.password||!['http:','https:'].includes(u.protocol))throw Error();}catch{invalid++;}}else if(!el.textContent.trim())invalid++;}fields[k]={missing,ambiguous,invalid};}return {cards:cards.length,excluded:all.length-cards.length,fields,status:!cards.length?'unknown-empty':Object.values(fields).some(x=>x.missing||x.ambiguous||x.invalid)?'needs-review':'structure-ok'};}
// Read-only form discovery. Serialized into the isolated page world. Never
// reads current field values, submits forms or interprets scripts. Complex
// forms (including POST or hidden parameters) remain review-only counts.
function discoverSearchForms(expected){
 if(location.href!==expected||window!==window.top||document.prerendering)throw Error('页面上下文变化');
 const here=new URL(expected);if(here.protocol!=='https:'||here.username||here.password||here.port)throw Error('只学习标准 HTTPS 网页');
 const forms=Array.from(document.forms);if(forms.length>128)return {candidates:[],descriptions:[],post:0,skipped:forms.length,truncated:true};
 const out=[],seen=new Set();let post=0,skipped=0;
 const visible=e=>{if(!e.isConnected||e.closest('[hidden],[inert],[aria-hidden="true"]')||!e.getClientRects().length)return false;for(let n=e;n;n=n.parentElement){const c=getComputedStyle(n);if(c.visibility!=='visible'||c.display==='none'||c.opacity==='0')return false;}return true;};
 const privateKey=k=>/(?:password|passwd|token|secret|session|csrf|auth|credential|api[_-]?key|email|phone|user[_-]?id|account|signature)/i.test(k);
 for(const form of forms){
  if(!visible(form)){skipped++;continue;}
  if(form.method.toUpperCase()==='POST'){post++;skipped++;continue;}
  try{
   if(form.method!=='get'||form.hasAttribute('method')&&form.getAttribute('method').toLowerCase()!=='get'||form.hasAttribute('novalidate')||form.target&&!['_self'].includes(form.target.toLowerCase())||form.closest('[contenteditable="true"]'))throw Error();
   const action=new URL(form.getAttribute('action')||here.origin+here.pathname,document.baseURI);
   if(action.href.includes('JINGSOU_FORM_QUERY')||action.origin!==here.origin||action.username||action.password||action.search||action.hash||action.port||/(?:^|\/)(?:login|logout|signin|signup|register|account|checkout|payment|delete|upload|subscribe)(?:\/|$)/i.test(action.pathname))throw Error();
   const controls=Array.from(form.elements);if(controls.length>64||controls.some(e=>e.matches('input[type=password],input[type=file],input[type=hidden],[formaction],[formmethod],[formenctype],[formtarget]')))throw Error();
   const fields=controls.filter(e=>e.name&&!e.matches(':disabled'));
   if(fields.length<1||fields.length>5||new Set(fields.map(e=>e.name)).size!==fields.length)throw Error();const searchFields=fields.filter(e=>e instanceof HTMLInputElement&&['search','text'].includes(e.type));if(searchFields.length!==1)throw Error();const input=searchFields[0];
   if(!(input instanceof HTMLInputElement)||!['search','text'].includes(input.type)||input.readOnly||!visible(input)||!(input.type==='search'||form.getAttribute('role')==='search')||!/^[-A-Za-z0-9_.]{1,64}$/.test(input.name)||privateKey(input.name))throw Error();
   if(document.characterSet.toUpperCase()!=='UTF-8'||form.acceptCharset&&!/^utf-?8$/i.test(form.acceptCharset.trim()))throw Error();
   const selector='input[name="'+CSS.escape(input.name)+'"]';
   for(const field of fields){if(field===input){action.searchParams.set(input.name,'JINGSOU_FORM_QUERY');continue;}if(!(field instanceof HTMLSelectElement)||field.multiple||!visible(field)||! /^(?:type|category|sort|language|lang|mode|filter)$/i.test(field.name)||privateKey(field.name)||field.selectedOptions.length!==1)throw Error();const option=field.selectedOptions[0],value=option.getAttribute('value');if(option.disabled||option.closest('[hidden],[inert],[aria-hidden=true],optgroup[disabled]')||typeof value!=='string'||! /^[a-zA-Z0-9_-]{1,40}$/.test(value)||value==='JINGSOU_FORM_QUERY')throw Error();action.searchParams.set(field.name,value);}const template=action.href.replace('JINGSOU_FORM_QUERY','{query}');
   if(seen.has(template))continue;seen.add(template);out.push({template,field:selector,method:'GET'});
   if(out.length>=16)break;
  }catch{skipped++;}
 }
 // Descriptions are links only; no automatic fetch or cross-origin access.
 const links=[];for(const el of Array.from(document.querySelectorAll('link[rel~="search"][type="application/opensearchdescription+xml"]')).slice(0,16)){try{const u=new URL(el.getAttribute('href'),document.baseURI);if(u.origin===here.origin&&!u.username&&!u.password&&!u.search&&!u.hash&&!links.includes(u.href))links.push(u.href);}catch{}}
 return {candidates:out,descriptions:links,post,skipped,truncated:out.length>=16};
}
// Common host-side document binding for learning, resource collection and engine reads.
// Injected callbacks must be self-contained. No navigation or retries here.
// Session draft, not a durable execution lease or approval. Strict allowlist;
// never store page URLs, samples, file bytes, upload state or verified receipts.
const LEARN_DRAFT_KEY='resourceLearnerSessionDraftsV1', LEARN_DRAFT_TTL=8*60*60*1000;
const SITE_TAGS=['architecture','landscape','design','photography','models','images','other'];
const PAGE_TYPES=['unknown','home','search','detail','upload','category'];
const FEATURE_TAGS=['search','results','image','detail','pagination','upload','filter'];
function draftLabels(raw){
 const list=(v,allowed)=>{if(!Array.isArray(v)||v.length>allowed.length||new Set(v).size!==v.length||v.some(x=>!allowed.includes(x)))throw Error('无效学习标记');return allowed.filter(x=>v.includes(x));};
 if(!raw||!PAGE_TYPES.includes(raw.pageType))throw Error('无效页面类型');
 return {siteTags:list(raw.siteTags,SITE_TAGS),pageType:raw.pageType,features:list(raw.features,FEATURE_TAGS)};
}
async function draftUrlHash(url){const u=new URL(url);if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.href!==url)throw Error('无效学习目标');const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(url));return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');}
function learnerDraft(raw,now=Date.now()){
 if(!raw||Object.keys(raw).sort().join(',')!=='at,documentId,labels,rule,tabId,urlHash'||!Number.isSafeInteger(raw.tabId)||raw.tabId<0||typeof raw.documentId!=='string'||!raw.documentId||raw.documentId.length>128||!/^[a-f0-9]{64}$/.test(raw.urlHash)||!Number.isSafeInteger(raw.at)||raw.at>now||now-raw.at>LEARN_DRAFT_TTL)throw Error('学习草稿无效或已过期');
 let r=null;if(raw.rule!==null){if(!raw.rule||!['card,cover,link,title','card,cover,link,scopedRoot,title'].includes(Object.keys(raw.rule).sort().join(',')))throw Error('学习草稿规则字段无效');r=rule(raw.rule);}
 return {at:raw.at,tabId:raw.tabId,documentId:raw.documentId,urlHash:raw.urlHash,labels:draftLabels(raw.labels),rule:r};
}
function draftList(raw,now=Date.now()){
 if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>12)throw Error('学习草稿库异常');const seen=new Set(),out=[];for(const v of raw){if(v&&Number.isSafeInteger(v.at)&&now-v.at>LEARN_DRAFT_TTL)continue;const d=learnerDraft(v,now);if(seen.has(d.tabId))throw Error('重复学习目标');seen.add(d.tabId);out.push(d);}return out;
}
async function storeLearnerDraft(storage,locks,raw,verify){
 if(!storage?.get||!storage?.set||!locks?.request||typeof verify!=='function')throw Error('会话草稿存储不可用');return locks.request(LEARN_DRAFT_KEY,async()=>{const now=Date.now(),d=learnerDraft(raw,now),prior=draftList((await storage.get(LEARN_DRAFT_KEY))[LEARN_DRAFT_KEY],now);if(await verify()!==true)throw Error('学习目标已变化');const next=[...prior.filter(x=>x.tabId!==d.tabId),d];if(next.length>12)throw Error('已达到12份会话草稿上限；不会覆盖其他标签草稿');await storage.set({[LEARN_DRAFT_KEY]:next});const saved=draftList((await storage.get(LEARN_DRAFT_KEY))[LEARN_DRAFT_KEY]);if(JSON.stringify(next)!==JSON.stringify(saved))throw Error('草稿写入未确认');return d;});
}
// Explicit local paused checkpoint, not a live task lease. No document identity,
// executable approval, raw page address, uploaded file, or result sample survives.
const LEARN_PAUSED_KEY='resourceLearnerPausedDraftsV1',LEARN_PAUSED_TTL=30*86400000,LEARN_PAUSED_LIMIT=12;
function pausedLearnerDraft(raw,now=Date.now(),allowExpired=false){
 if(!raw||Object.keys(raw).sort().join(',')!=='at,labels,origin,rule,urlHash'||!Number.isSafeInteger(raw.at)||raw.at<0||raw.at>now||!allowExpired&&now-raw.at>LEARN_PAUSED_TTL||typeof raw.origin!=='string'||raw.origin.length>512||!/^[a-f0-9]{64}$/.test(raw.urlHash))throw Error('持久学习草稿无效或已过期');
 const u=new URL(raw.origin);if(!['http:','https:'].includes(u.protocol)||u.origin!==raw.origin||u.username||u.password)throw Error('持久草稿网站身份无效');
 let r=null;if(raw.rule!==null){if(!raw.rule||!['card,cover,link,title','card,cover,link,scopedRoot,title'].includes(Object.keys(raw.rule).sort().join(',')))throw Error('持久草稿规则字段无效');r=rule(raw.rule);
  for(const selector of Object.values(r)){const structural=(r.scopedRoot?selector.replace(/^:scope(?= > )/,''):selector).replace(/:nth-(?:of-type|child)\([1-9]\d{0,4}\)/g,'').replace(/\[(?:href|src|class|role|data-[a-z0-9_-]+)\]/gi,'');if(!/^[a-z0-9_.* >+~,-]*$/i.test(structural))throw Error('持久草稿仅支持无 ID、无属性值的结构选择器；复杂规则请使用会话草稿');}
 }
 return {at:raw.at,origin:raw.origin,urlHash:raw.urlHash,labels:draftLabels(raw.labels),rule:r};
}
function pausedDraftList(raw,now=Date.now()){
 if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>LEARN_PAUSED_LIMIT)throw Error('持久草稿库异常');const seen=new Set(),out=[];for(const item of raw){const d=pausedLearnerDraft(item,now,true);if(seen.has(d.urlHash))throw Error('重复持久学习目标');seen.add(d.urlHash);if(now-d.at<=LEARN_PAUSED_TTL)out.push(d);}return out;
}
// CAS protects concurrent edits in distinct learner windows; expired entries are
// pruned only on explicit writes. Fail closed on malformed existing storage.
async function updatePausedDraft(storage,locks,urlHash,expected,next,verify){
 if(!storage?.get||!storage?.set||!locks?.request||typeof verify!=='function'||!/^[a-f0-9]{64}$/.test(urlHash))throw Error('持久草稿存储不可用');return locks.request(LEARN_PAUSED_KEY,async()=>{
  const now=Date.now(),raw=(await storage.get(LEARN_PAUSED_KEY))[LEARN_PAUSED_KEY],prior=pausedDraftList(raw,now),old=prior.find(d=>d.urlHash===urlHash)||null;
  if(JSON.stringify(old)!==JSON.stringify(expected))throw Error('持久草稿已在其他窗口变化，请重新读取');
  const candidate=next===null?null:pausedLearnerDraft(next,now);if(candidate&&(candidate.urlHash!==urlHash||old&&candidate.origin!==old.origin))throw Error('持久草稿目标不一致');
  const rows=[...prior.filter(d=>d.urlHash!==urlHash),...(candidate?[candidate]:[])];if(rows.length>LEARN_PAUSED_LIMIT)throw Error('已达到12份持久草稿上限；不会覆盖其他网页');
  if(await verify()!==true)throw Error('学习目标已变化');if(JSON.stringify((await storage.get(LEARN_PAUSED_KEY))[LEARN_PAUSED_KEY])!==JSON.stringify(raw))throw Error('持久草稿已变化，请重新读取');
  if(JSON.stringify(rows)===JSON.stringify(raw??[]))return rows;
  await storage.set({[LEARN_PAUSED_KEY]:rows});if(JSON.stringify(pausedDraftList((await storage.get(LEARN_PAUSED_KEY))[LEARN_PAUSED_KEY]))!==JSON.stringify(rows))throw Error('持久草稿写入未确认，请刷新核对，勿重复提交');return rows;
 });
}
// Short-lived multi-page observation chain. It records only page role,
// feature labels, URL hash and a coarse DOM-shape digest; it is not an action
// script, page-content archive, execution permission or restart-safe lease.
const LEARN_PAGE_CHAIN_KEY='resourceLearnerPageChainV1',LEARN_PAGE_CHAIN_LIMIT=24,LEARN_PAGE_CHAIN_TTL=8*60*60*1000;
const PAGE_ROLES=new Set(['home','search','detail','upload','category','other']);
const PAGE_FEATURE_GROUPS=Object.freeze({search:'input[type=search],[role=searchbox],input[type=text][name],input[type=text][placeholder],input[type=text][aria-label],form[role=search],details > summary:first-child',results:'[role=list],main article',image:'main img,article img',detail:'main a[href],article a[href]',pagination:'a[rel=next],button[aria-label*="next" i],button[aria-label*="下一页"]',upload:'input[type=file]',filter:'main select,main input[type=checkbox]'});
const PAGE_FEATURES=new Set(['search','results','image','detail','pagination','upload','filter']);
const PAGE_TRANSITIONS=new Set(['start','manual-navigation','spa-state-observed','search-submit-observed','pagination-observed','detail-opened','upload-result-observed','category-opened']);
const PAGE_TRANSITION_REQUIREMENTS=Object.freeze({
 'search-submit-observed':{fromRoles:['home','search'],fromFeature:'search',toRoles:['search']},
 'pagination-observed':{fromRoles:['search'],fromFeature:'pagination',toRoles:['search']},
 'detail-opened':{fromRoles:['home','search','category','detail'],fromFeature:'detail',toRoles:['detail']},
 'upload-result-observed':{fromRoles:['upload'],fromFeature:'upload',toRoles:['search','detail']},
 'category-opened':{fromRoles:['home','search','category'],fromFeature:'filter',toRoles:['category']}
});
function validatePageTransition(previous,row,{strict=row.transitionEvidenceVersion===1}={}){
 const sameUrl=previous.urlHash===row.urlHash,sameRevision=previous.revisionHash===row.revisionHash;
 if(sameUrl&&sameRevision)throw Error('当前页面结构与前序节点相同，没有新增观察证据');
 if(!strict){
  if(row.transition==='spa-state-observed'){
   if(!sameUrl||sameRevision||previous.tabId!==row.tabId)throw Error('SPA 结构变化证据无效');
   return true;
  }
  if(sameUrl)throw Error('同网址结构变化必须明确标记为 SPA 观察');
  return true;
 }
 if(row.transition==='spa-state-observed'){
  if(!sameUrl||sameRevision||previous.tabId!==row.tabId)throw Error('SPA 结构变化证据无效：必须为同标签页、同网址且结构摘要变化');
  return true;
 }
 if(sameUrl){
  if(row.transition==='manual-navigation')throw Error('同网址结构变化不能标记为手动导航');
  if(previous.tabId!==row.tabId)throw Error('同网址页面关系必须来自同一标签页');
 }
 if(row.transition==='manual-navigation')return true;
 const requirement=PAGE_TRANSITION_REQUIREMENTS[row.transition];
 if(!requirement)throw Error('未知页面行为关系');
 if(!requirement.fromRoles.includes(previous.role)||!previous.features.includes(requirement.fromFeature)||!requirement.toRoles.includes(row.role)){
  throw Error('页面行为关系与前序功能标记或当前页面类型不匹配：'+row.transition);
 }
 return true;
}
function pageObservation(raw,now=Date.now(),allowExpired=false){
 const legacyKeys='at,features,from,id,nodeCount,origin,revisionHash,role,tabId,transition,truncated,urlHash';
 const currentKeys=legacyKeys.replace(',truncated',',transitionEvidenceVersion,truncated');
 const keys=Object.keys(raw||{}).sort().join(',');
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||![legacyKeys,currentKeys].includes(keys)||keys===currentKeys&&raw.transitionEvidenceVersion!==1||!Number.isSafeInteger(raw.at)||raw.at<0||raw.at>now+5000||!allowExpired&&now-raw.at>LEARN_PAGE_CHAIN_TTL||!Number.isInteger(raw.tabId)||raw.tabId<0||raw.tabId>Number.MAX_SAFE_INTEGER||!PAGE_ROLES.has(raw.role)||!PAGE_TRANSITIONS.has(raw.transition)||typeof raw.truncated!=='boolean'||!Number.isInteger(raw.nodeCount)||raw.nodeCount<0||raw.nodeCount>1500||!Array.isArray(raw.features)||raw.features.length>PAGE_FEATURES.size||raw.features.some(x=>!PAGE_FEATURES.has(x))||new Set(raw.features).size!==raw.features.length||!/^([a-f0-9]{64})$/i.test(raw.urlHash)||!/^([a-f0-9]{64})$/i.test(raw.revisionHash)||!/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/i.test(raw.id)||raw.from!==null&&!/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/i.test(raw.from)||raw.transition==='start'&&raw.from!==null||raw.transition!=='start'&&raw.from===null)throw Error('多页面观察记录无效');
 let origin;try{const u=new URL(raw.origin);if(!['http:','https:'].includes(u.protocol)||u.origin!==raw.origin||u.username||u.password)throw Error();origin=u.origin;}catch{throw Error('多页面观察来源无效');}
 return {id:raw.id,at:raw.at,tabId:raw.tabId,origin,urlHash:raw.urlHash.toLowerCase(),revisionHash:raw.revisionHash.toLowerCase(),role:raw.role,features:[...raw.features].sort(),nodeCount:raw.nodeCount,truncated:raw.truncated,from:raw.from,transition:raw.transition,...(raw.transitionEvidenceVersion===1?{transitionEvidenceVersion:1}:{})};
}
function pageChainList(raw,now=Date.now()){
 if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>LEARN_PAGE_CHAIN_LIMIT)throw Error('多页面观察链异常');const seen=new Map(),out=[];
 for(const item of raw){const row=pageObservation(item,now,true);if(seen.has(row.id))throw Error('多页面观察身份重复');let active=now-row.at<=LEARN_PAGE_CHAIN_TTL;if(row.from){const prior=seen.get(row.from);if(!prior||prior.row.origin!==row.origin||prior.row.at>row.at)throw Error('多页面行为链前后关系无效');if(!prior.active)active=false;validatePageTransition(prior.row,row,{strict:row.transitionEvidenceVersion===1});}seen.set(row.id,{row,active});if(active)out.push(row);}
 return out;
}
// Portable evidence only: no raw page URL, tab/document ID, DOM text,
// selectors, form values, or executable action. Human review remains required.
function pageChainEvidence(raw,origin,now=Date.now()){
 if(typeof origin!=='string'||!Number.isSafeInteger(now)||now<0)throw Error('多页面证据导出参数无效');
 let normalized;try{const u=new URL(origin);if(!['http:','https:'].includes(u.protocol)||u.origin!==origin||u.username||u.password)throw Error();normalized=u.origin;}catch{throw Error('多页面证据网站来源无效');}
 const rows=pageChainList(raw,now).filter(row=>row.origin===normalized);
 if(!rows.length)throw Error('当前网站没有有效的多页面观察证据');
 const ids=new Set(rows.map(row=>row.id));
 const nodes=rows.map(row=>({id:row.id,at:row.at,revisionHash:row.revisionHash,role:row.role,features:[...row.features],nodeCount:row.nodeCount,truncated:row.truncated,from:row.from&&ids.has(row.from)?row.from:null,transition:row.transition,sameUrlAsPrevious:row.transition==='spa-state-observed',transitionEvidenceVersion:row.transitionEvidenceVersion||0}));
 return {format:'jingsou-page-chain-evidence',version:1,origin:normalized,exportedAt:now,nodeCount:nodes.length,nodes};
}
// Portable evidence is untrusted review material, not a session restore or proof of navigation.
const PAGE_CHAIN_EVIDENCE_LIMIT=65536;
function readPageChainEvidence(text,now=Date.now()){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>PAGE_CHAIN_EVIDENCE_LIMIT||!Number.isSafeInteger(now)||now<0)throw Error('行为链证据超限或无效');
 const p=JSON.parse(text),keys=x=>x&&typeof x==='object'&&!Array.isArray(x)?Object.keys(x).sort().join(','):'';
 if(keys(p)!=='exportedAt,format,nodeCount,nodes,origin,version'||p.format!=='jingsou-page-chain-evidence'||p.version!==1||!Number.isSafeInteger(p.exportedAt)||p.exportedAt<0||p.exportedAt>now||!Array.isArray(p.nodes)||p.nodes.length<1||p.nodes.length>LEARN_PAGE_CHAIN_LIMIT||p.nodeCount!==p.nodes.length)throw Error('行为链证据格式无效');
 try{const u=new URL(p.origin);if(!['http:','https:'].includes(u.protocol)||u.origin!==p.origin)throw Error();}catch{throw Error('行为链证据来源无效');}
 const seen=new Map(),uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
 for(const n of p.nodes){
  if(keys(n)!=='at,features,from,id,nodeCount,revisionHash,role,sameUrlAsPrevious,transition,transitionEvidenceVersion,truncated'||typeof n.id!=='string'||!uuid.test(n.id)||seen.has(n.id)||!Number.isSafeInteger(n.at)||n.at<0||n.at>p.exportedAt||p.exportedAt-n.at>LEARN_PAGE_CHAIN_TTL||!PAGE_ROLES.has(n.role)||!PAGE_TRANSITIONS.has(n.transition)||![0,1].includes(n.transitionEvidenceVersion)||typeof n.sameUrlAsPrevious!=='boolean'||n.sameUrlAsPrevious!==(n.transition==='spa-state-observed')||typeof n.truncated!=='boolean'||!Number.isInteger(n.nodeCount)||n.nodeCount<0||n.nodeCount>1500||typeof n.revisionHash!=='string'||!/^[a-f0-9]{64}$/.test(n.revisionHash)||!Array.isArray(n.features)||n.features.length>PAGE_FEATURES.size||n.features.some(x=>!PAGE_FEATURES.has(x))||new Set(n.features).size!==n.features.length||JSON.stringify(n.features)!==JSON.stringify([...n.features].sort()))throw Error('行为链证据节点无效');
  if(n.transition==='start'){if(n.from!==null)throw Error('起点不能有前序节点');}
  else{const prev=seen.get(n.from);if(!prev||prev.at>n.at)throw Error('行为链前序无效');if(n.sameUrlAsPrevious&&prev.revisionHash===n.revisionHash)throw Error('SPA 未记录结构变化');const r=PAGE_TRANSITION_REQUIREMENTS[n.transition];if(n.transitionEvidenceVersion===1&&r&&(!r.fromRoles.includes(prev.role)||!prev.features.includes(r.fromFeature)||!r.toRoles.includes(n.role)))throw Error('行为关系与人工标签不一致');}
  seen.set(n.id,n);
 }
 return p;
}
async function storePageObservation(storage,locks,raw,verify,clock=Date.now){
 if(!storage?.get||!storage?.set||!locks?.request||typeof verify!=='function')throw Error('多页面观察链存储不可用');return locks.request(LEARN_PAGE_CHAIN_KEY,async()=>{
  const now=clock(),before=(await storage.get(LEARN_PAGE_CHAIN_KEY))[LEARN_PAGE_CHAIN_KEY],prior=pageChainList(before,now),row=pageObservation(raw,now);
  if(row.transitionEvidenceVersion!==1)throw Error('新页面观察必须包含行为关系证据版本');
  if(prior.some(x=>x.id===row.id))throw Error('多页面观察身份已存在');if(row.from&&!prior.some(x=>x.id===row.from&&x.origin===row.origin))throw Error('行为链前序页面不存在、跨站或已过期');
  if(row.from){const previous=prior.find(x=>x.id===row.from);validatePageTransition(previous,row,{strict:true});}
  if(prior.length>=LEARN_PAGE_CHAIN_LIMIT)throw Error('已达到24个页面观察节点上限；不会覆盖其他记录');if(await verify()!==true)throw Error('当前网页或文档已变化');
  if(JSON.stringify((await storage.get(LEARN_PAGE_CHAIN_KEY))[LEARN_PAGE_CHAIN_KEY])!==JSON.stringify(before))throw Error('多页面观察链已变化，请重新读取');
  const next=[...prior,row];
  // Validate the complete prospective chain before the first write (including chronological order).
  pageChainList(next,now);
  await storage.set({[LEARN_PAGE_CHAIN_KEY]:next});const actual=pageChainList((await storage.get(LEARN_PAGE_CHAIN_KEY))[LEARN_PAGE_CHAIN_KEY],now);
  if(JSON.stringify(actual)!==JSON.stringify(next))throw Error('多页面观察链写入未确认');return {status:'saved',total:actual.length,row};
 });
}
// Read a bounded structural revision only: tag names and child counts, never
// text, href/src, IDs, classes, input values or arbitrary attributes.
async function observePageRevision(expected,groups){
 if(location.href!==expected||window!==window.top||document.prerendering||!document.body||!globalThis.crypto?.subtle||!groups||Object.keys(groups).length!==7||Object.values(groups).some(s=>typeof s!=='string'||!s||s.length>512))throw Error('页面结构观察上下文不可用');
 const counts={};for(const [key,selector] of Object.entries(groups)){const nodes=document.querySelectorAll(selector);counts[key]={visible:Array.from(nodes).filter(e=>{if(e.closest('[hidden],[inert],[aria-hidden="true"]')||!e.getClientRects().length)return false;for(let n=e;n;n=n.parentElement){const c=getComputedStyle(n);if(c.display==='none'||c.visibility!=='visible'||Number(c.opacity)===0)return false;}return true;}).length,truncated:nodes.length>500};}const shape=[],stack=[{node:document.body,depth:0}];let truncated=false,queued=1;
 const visible=e=>{if(e.closest('[hidden],[inert],[aria-hidden="true"]')||!e.getClientRects().length)return false;for(let n=e;n;n=n.parentElement){const c=getComputedStyle(n);if(c.display==='none'||c.visibility!=='visible'||Number(c.opacity)===0)return false;}return true;};
 while(stack.length){const {node,depth}=stack.pop();if(!visible(node))continue;if(shape.length>=1500){truncated=true;break;}shape.push([node.localName,node.childElementCount]);if(depth>=24){if(node.children.length)truncated=true;continue;}if(node.children.length>128)truncated=true;const room=Math.max(0,2000-queued),children=Array.from(node.children).slice(0,Math.min(128,room));if(children.length<node.children.length)truncated=true;queued+=children.length;for(let i=children.length-1;i>=0;i--)stack.push({node:children[i],depth:depth+1});}
 if(location.href!==expected)throw Error('页面结构观察期间网址已变化');const payload=JSON.stringify({counts,shape,truncated}),digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload));const revisionHash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 return {counts,revisionHash,nodes:shape.length,truncated};
}

// Durable, non-replayable learner upload intent. Shared across learner windows
// for one origin; the origin lock spans the external action. No image, selector,
// URL path/query, tab/document ID or execution permission is persisted.
const LEARN_UPLOAD_KEY='resourceLearnerUploadIntentsV1',LEARN_UPLOAD_LIMIT=12;
function uploadOrigin(raw){const u=new URL(raw);if(!['http:','https:'].includes(u.protocol)||u.origin!==raw||u.username||u.password||raw.length>512)throw Error('上传网站身份无效');return raw;}
function uploadIntentList(raw){
 if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>LEARN_UPLOAD_LIMIT)throw Error('上传待核对记录异常');const seen=new Set(),tokens=new Set();
 return raw.map(x=>{if(!x||Object.keys(x).sort().join(',')!=='at,origin,token'||!Number.isSafeInteger(x.at)||x.at<0||typeof x.token!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x.token))throw Error('上传待核对记录异常');const origin=uploadOrigin(x.origin);if(seen.has(origin)||tokens.has(x.token))throw Error('重复上传待核对记录');seen.add(origin);tokens.add(x.token);return {at:x.at,origin,token:x.token};});
}
async function readUploadIntent(storage,origin){uploadOrigin(origin);return uploadIntentList((await storage.get(LEARN_UPLOAD_KEY))[LEARN_UPLOAD_KEY]).find(x=>x.origin===origin)||null;}
function uploadIntentLocks(storage,locks,origin){if(!storage?.get||!storage?.set||!locks?.request)throw Error('上传待核对存储不可用');return LEARN_UPLOAD_KEY+':'+uploadOrigin(origin);}
async function writeUploadIntents(storage,locks,change){return locks.request(LEARN_UPLOAD_KEY,async()=>{const raw=(await storage.get(LEARN_UPLOAD_KEY))[LEARN_UPLOAD_KEY],next=uploadIntentList(change(uploadIntentList(raw)));if(JSON.stringify((await storage.get(LEARN_UPLOAD_KEY))[LEARN_UPLOAD_KEY])!==JSON.stringify(raw))throw Error('上传待核对记录已变化');await storage.set({[LEARN_UPLOAD_KEY]:next});if(JSON.stringify(uploadIntentList((await storage.get(LEARN_UPLOAD_KEY))[LEARN_UPLOAD_KEY]))!==JSON.stringify(next))throw Error('上传待核对记录写入未确认');return next;});}
function confirmedUploadObservation(result,origin){try{if(result?.status!=='new-results-observed'||typeof result.documentId!=='string'||!result.documentId||!Number.isInteger(result.added)||result.added<2||result.added>200||!Array.isArray(result.stableUrls)||result.stableUrls.length!==result.added||new Set(result.stableUrls).size!==result.added)return false;return result.stableUrls.every(raw=>{const u=new URL(raw);return u.href===raw&&u.origin===origin&&!u.username&&!u.password&&raw!==result.resultUrl;})&&(!result.resultUrl||new URL(result.resultUrl).origin===origin);}catch{return false;}}
async function withLearnerUploadIntent(storage,locks,origin,action,{releaseVerified=false}={}){
 const key=uploadIntentLocks(storage,locks,origin);if(typeof action!=='function')throw Error('上传交接参数无效');
 return locks.request(key,async()=>{const token=globalThis.crypto.randomUUID();await writeUploadIntents(storage,locks,rows=>{if(rows.some(x=>x.origin===origin))throw Error('该网站存在未核对上传，请人工检查后清除待核对记录；不会自动重传');if(rows.length>=LEARN_UPLOAD_LIMIT)throw Error('上传待核对记录已满，不覆盖旧记录');return [...rows,{at:Date.now(),origin,token}];});const result=await action();if(releaseVerified&&confirmedUploadObservation(result,origin))await writeUploadIntents(storage,locks,rows=>{if(!rows.some(x=>x.origin===origin&&x.token===token))throw Error('上传待核对凭证已变化');return rows.filter(x=>x.token!==token);});return result;});
}
async function acknowledgeLearnerUploadIntent(storage,locks,origin,token){
 const key=uploadIntentLocks(storage,locks,origin);return locks.request(key,{ifAvailable:true},async held=>{if(!held)throw Error('该网站上传交接仍在进行，请完成后再人工核对');return writeUploadIntents(storage,locks,rows=>{const old=rows.find(x=>x.origin===origin);if(!old||old.token!==token)throw Error('上传待核对记录已变化，请重新读取');return rows.filter(x=>x.origin!==origin);});});
}
// A bounded, read-only page feature observation; no text, form values, URL or
// candidate selectors returned. Labels remain explicitly manual and unverified.
function inspectPublisherImageDeclaration(expected,imageUrl=null){
 if(location.href!==expected||window!==window.top||document.prerendering||document.querySelector('input[type=password]'))throw Error('来源页上下文变化');
 const clean=raw=>{if(typeof raw!=='string'||!raw.trim()||raw.includes('?')||raw.includes('#'))return null;try{const u=new URL(raw,expected);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&u.href.length<=2048?u.href:null;}catch{return null;}};
 const page=clean(expected),discover=imageUrl===null,image=clean(imageUrl);if(page!==expected||new URL(page).pathname==='/'||!discover&&(image!==imageUrl||new URL(page).origin!==new URL(image).origin))throw Error('仅核验明确同源公开详情页和图片');
 const canonical=[...document.querySelectorAll('link[rel~=canonical]')];if(canonical.length>1||canonical.length===1&&clean(canonical[0].getAttribute('href'))!==page)throw Error('来源页声明身份不一致');
 const candidates=new Map();
 const add=(value,claim)=>{if(!value)return;const claims=candidates.get(value)||new Set();claims.add(claim);candidates.set(value,claims);};
 const links=[...document.querySelectorAll('link[rel~=image_src]')];if(links.length>8)throw Error('来源声明歧义');if(discover&&links.length>1)throw Error('来源图片声明不唯一');if(links.length===1)add(clean(links[0].getAttribute('href')),'image-src');
 const nodes=[...document.querySelectorAll('script[type="application/ld+json"]')];if(nodes.length>16)throw Error('结构化声明超限');let seen=0;const structured=new Map();const walk=(v,depth=0)=>{if(depth>8||++seen>256)throw Error('结构化声明超限');if(!v||typeof v!=='object')return;if(Array.isArray(v)){for(const x of v)walk(x,depth+1);return;}if(v['@type']==='ImageObject'||Array.isArray(v['@type'])&&v['@type'].includes('ImageObject')){const value=clean(v.contentUrl);if(value)structured.set(value,(structured.get(value)||0)+1);}for(const k of ['@graph','mainEntity','image','associatedMedia','primaryImageOfPage'])if(Object.hasOwn(v,k))walk(v[k],depth+1);};for(const node of nodes){const text=node.textContent||'';if(text.length>32768)throw Error('结构化声明超限');let data;try{data=JSON.parse(text);}catch{continue;}walk(data);}for(const [value,count] of structured){if(discover&&count!==1)throw Error('结构化来源图片声明不唯一');if(count===1)add(value,'imageobject-content-url');}
 if(discover&&candidates.size!==1)throw Error('详情页须有唯一可核验的来源图片声明');
 const selected=discover?candidates.keys().next().value:image;
 if(new URL(selected).origin!==new URL(page).origin)throw Error('来源图片须与详情页同源');
 return {sourcePage:page,url:selected,claims:[...(candidates.get(selected)||[])].sort(),authorityVerified:false};
}
function observePageFeatures(expected,groups){
 if(location.href!==expected||window!==window.top||document.prerendering||!groups||Object.keys(groups).length!==7||Object.values(groups).some(s=>typeof s!=='string'||!s||s.length>512))throw Error('页面上下文变化');
 const visible=e=>{if(e.closest('[hidden],[inert],[aria-hidden="true"]')||!e.getClientRects().length)return false;for(let n=e;n;n=n.parentElement){const c=getComputedStyle(n);if(c.display==='none'||c.visibility!=='visible'||c.opacity==='0')return false;}return true;};
 const counts={};for(const [key,selector] of Object.entries(groups)){const nodes=document.querySelectorAll(selector);if(nodes.length>500){counts[key]={visible:null,truncated:true};continue;}counts[key]={visible:Array.from(nodes).filter(visible).length,truncated:false};}return counts;
}
// Explicit, read-only marker. A structural selector is evidence, not an executable rule.
// In the extension isolated world the short-lived record keeps actual node identity,
// so identical-looking replacement nodes cannot inherit the previous observation.
function markPageFeature(expected,kind,token,mode='pick',timeout=30000){
 const types={trigger:'button[type=button][aria-haspopup=dialog],button[type=button][aria-expanded=false][aria-controls]',search:'input[type=search],[role=searchbox],input[type=text][name],input[type=text][placeholder],input[type=text][aria-label],form[role=search],details > summary:first-child',results:'main,article,[role=list],[role=grid]',image:'img',detail:'a[href]',pagination:'a[rel=next],button,[role=button]',upload:'input[type=file],label[for],button,[role=button],a[role=button]',filter:'select,input[type=checkbox],input[type=radio]'};
 if(location.href!==expected||window!==window.top||document.prerendering||!Object.hasOwn(types,kind)||typeof token!=='string'||!/^[a-f0-9-]{36}$/i.test(token)||!['pick','verify','click-trigger','image-read','image-relation-read'].includes(mode)||!Number.isInteger(timeout)||timeout<100||timeout>30000)throw Error('标记上下文或参数无效');
 const key='__jingsouFeatureMarkersV1',now=()=>Date.now(),ttl=5*60*1000;
 const state=globalThis[key]||(globalThis[key]={records:new Map(),active:false});
 for(const [k,v] of state.records)if(v.until<now())state.records.delete(k);
 // Only upload may be picked inside one currently open native dialog. The
 // overlay belongs to that top-layer dialog and is removed if it changes.
 const dialogContext=()=>{const ds=document.querySelectorAll('dialog[open]');return !ds.length?null:kind==='upload'&&ds.length===1?ds[0]:false;},scope=dialogContext();
 const blocked=e=>{if(!e?.isConnected||scope===false||dialogContext()!==scope||scope&&!scope.contains(e)||e.matches(':disabled,[aria-disabled=true],[inert]')||(!(kind==='upload'&&e.matches('input[type=file]'))&&e.matches('[hidden],[aria-hidden="true"],iframe,[contenteditable]:not([contenteditable=false])'))||e.closest('form')?.querySelector('input[type=password]'))return true;for(let n=e.parentElement;n;n=n.parentElement)if(n.matches('[hidden],[inert],[aria-hidden="true"],iframe,[contenteditable]:not([contenteditable=false])'))return true;return false;};
 const visible=e=>{if(blocked(e)||!e.getClientRects().length)return false;for(let n=e;n;n=n.parentElement){const c=getComputedStyle(n);if(c.display==='none'||c.visibility!=='visible'||Number(c.opacity)===0)return false;}return true;};
 const uploadTriggerFor=input=>{if(!input?.matches('input[type=file]')||blocked(input))return null;if(visible(input))return input;const labels=Array.from(input.labels||[]).filter(visible);if(labels.length===1)return labels[0];if(labels.length>1)return null;const controls=root=>Array.from(root.querySelectorAll('label,button,[role=button],a[role=button]')).filter(n=>visible(n)&&(/upload|image|photo|file|browse|choose|select|görsel|yükle|图片|上传|选择/i.test([n.getAttribute('aria-label'),n.getAttribute('title'),n.getAttribute('data-testid'),n.textContent].join(' '))));for(let root=input.parentElement,depth=0;root&&depth<6;root=root.parentElement,depth++){const files=Array.from(root.querySelectorAll('input[type=file]')).filter(n=>!blocked(n));if(files.length!==1||files[0]!==input)continue;const hits=controls(root);if(hits.length===1)return hits[0];if(hits.length>1)return null;}const all=Array.from(document.querySelectorAll('input[type=file]')).filter(n=>!blocked(n));if(all.length===1&&all[0]===input){const hits=controls(document);if(hits.length===1)return hits[0];}return null;};
 const uploadTargetFor=control=>{if(control?.matches('input[type=file]'))return uploadTriggerFor(control)?control:null;if(control?.matches('label[for]')){const input=document.getElementById(control.htmlFor);return input?.matches('input[type=file]')&&uploadTriggerFor(input)?input:null;}for(let root=control,depth=0;root&&depth<6;root=root.parentElement,depth++){const files=Array.from(root.querySelectorAll('input[type=file]')).filter(n=>!blocked(n));if(files.length===1)return uploadTriggerFor(files[0])?files[0]:null;if(files.length>1)return null;}const files=Array.from(document.querySelectorAll('input[type=file]')).filter(n=>!blocked(n));return files.length===1&&uploadTriggerFor(files[0])?files[0]:null;};
 const validMarkedElement=e=>kind==='upload'?!!(e?.matches('input[type=file]')&&uploadTriggerFor(e)):visible(e);
 const selectorFor=e=>{const parts=[];for(let n=e;n&&n!==document.body;n=n.parentElement){if(parts.length>=16||!n.parentElement||! /^[a-z][a-z0-9-]*$/.test(n.localName))return null;const siblings=Array.from(n.parentElement.children).filter(x=>x.localName===n.localName);parts.unshift(n.localName+':nth-of-type('+(siblings.indexOf(n)+1)+')');}const selector='body > '+parts.join(' > ');return parts.length&&selector.length<=512&&document.querySelectorAll(selector).length===1&&document.querySelector(selector)===e?selector:null;};
 // Bounded structure only: no text, href/src, id, class, values or arbitrary attributes.
 const structure=e=>{const out=[],stack=[e];while(stack.length){const n=stack.pop();if(out.length>=256||n.children.length>256)return null;out.push([n.localName,n.children.length,Array.from(Object.keys(types)).filter(k=>n.matches(types[k]))]);for(let i=n.children.length-1;i>=0;i--)stack.push(n.children[i]);}return JSON.stringify(out);};
 const stale=()=>({status:'stale'});
 const uploadAssociation=(trigger,input)=>{
  if(trigger===input)return 'self';
  if(trigger instanceof HTMLLabelElement&&trigger.control===input||trigger?.getAttribute('for')&&document.getElementById(trigger.getAttribute('for'))===input)return 'label-for';
  for(let node=trigger?.parentElement,depth=0;node&&node!==document.body&&node!==document.documentElement&&depth<7;node=node.parentElement,depth++){const files=[...node.querySelectorAll('input[type=file]')].filter(n=>!blocked(n));if(files.length===1&&files[0]===input)return 'unique-ancestor';if(files.length>1)return 'unknown';}
  const all=[...document.querySelectorAll('input[type=file]')].filter(n=>!blocked(n));return all.length===1&&all[0]===input?'unique-document':'unknown';
 };
 const validReceipt=r=>{if(!r||r.url!==expected||r.scope!==scope||r.until<now()||!validMarkedElement(r.element)||selectorFor(r.element)!==r.selector||structure(r.element)!==r.shape)return false;
  if(kind!=='upload')return true;
  const trigger=uploadTriggerFor(r.element);
  return !!trigger&&uploadTargetFor(trigger)===r.element&&uploadAssociation(trigger,r.element)===r.associationEvidence?.method&&(!r.triggerSelector||uploadTriggerFor(r.element)===r.triggerElement&&selectorFor(trigger)===r.triggerSelector&&structure(trigger)===r.triggerShape);
 };
 if(mode!=='pick'){
  const r=state.records.get(kind);if(!r||r.token!==token||!validReceipt(r)){if(r?.token===token)state.records.delete(kind);return stale();}
  if(mode==='verify')return {status:'current',selector:r.selector,...(kind==='upload'?{triggerSelector:r.triggerSelector,associationEvidence:r.associationEvidence}:{})};
  const e=r.element;
  if(mode==='image-read'||mode==='image-relation-read'){
   if(kind!=='image'||!e.complete||!Number.isSafeInteger(e.naturalWidth)||!Number.isSafeInteger(e.naturalHeight)||!e.naturalWidth||!e.naturalHeight)return {status:'unavailable'};
   const raw=e.currentSrc;if(!raw||raw.length>8192)return {status:'unavailable'};let u;try{u=new URL(raw);}catch{return {status:'unavailable'};}if(u.protocol!=='https:'||u.username||u.password)return {status:'unavailable'};
   const observation={status:'image-observed',url:u.href,width:e.naturalWidth,height:e.naturalHeight};
   if(mode==='image-read')return observation;
   // Only the explicitly picked image's enclosing link and bounded ancestor
   // structure are observed. No card is selected or rule executed automatically.
   const anchor=e.closest('a[href]');
   try{
    const page=new URL(expected),detail=new URL(anchor?.href||'');
    const images=anchor?.querySelectorAll('img');
    const path=decodeURIComponent(detail.pathname);
    if(anchor&&visible(anchor)&&!anchor.hasAttribute('download')&&!anchor.matches('[role=button]')&&
       images?.length===1&&images[0]===e&&detail.protocol==='https:'&&detail.origin===page.origin&&
       !detail.username&&!detail.password&&!detail.port&&!detail.search&&!detail.hash&&detail.href.length<=2048&&
       detail.pathname!=='/'&&detail.pathname!==page.pathname&&
       !/(?:^|[/])(?:account|login|logout|signin|signup|register|profile|checkout|cart|payment|delete|upload|download|subscribe|captcha|challenge)(?:[/]|$)/i.test(path))
     observation.detailCandidateUrl=detail.href;
   }catch{}
   if(observation.detailCandidateUrl&&anchor){
    const candidates=[];
    for(let node=anchor,depth=0;node&&node!==document.body&&depth<8;node=node.parentElement,depth++){
     const tag=String(node.localName||'').toLowerCase();
     if(!/^[a-z][a-z0-9-]{0,15}$/.test(tag))continue;
     const classes=Array.from(node.classList||[]).filter(value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(value)).slice(0,3).sort();
     if(!classes.length)continue;
     const selector=tag+classes.map(value=>'.'+value).join('');
     let matches,images,links;
     try{
      matches=Array.from(document.querySelectorAll(selector));
      images=node.querySelectorAll('img').length+(node.matches('img')?1:0);
      links=node.querySelectorAll('a[href]').length+(node.matches('a[href]')?1:0);
     }catch{continue;}
     if(matches.length<2||matches.length>200||!matches.includes(node)||images<1||images>20||links<1||links>20)continue;
     const childCount=Number(node.children?.length||0);
     if(!Number.isSafeInteger(childCount)||childCount<0||childCount>100000)continue;
     if(candidates.some(row=>row.selector===selector))continue;
     candidates.push({selector,tag,classes,matchCount:matches.length,childCount,imageCount:images,linkCount:links});
     if(candidates.length>=8)break;
    }
    if(candidates.length)observation.cardStructure={schema:'jingsou-image-card-structure-1',candidates};
   }
   return observation;
  }
  // A live, explicitly picked non-form dialog/expand button only. Never replay
  // imported selectors, submit a form, or retry after an uncertain dispatch.
  if(state.active||kind!=='trigger'||!e.matches(types.trigger)||e.form||e.closest('form,[role=dialog],dialog,[aria-disabled=true]')||document.visibilityState!=='visible'||document.querySelector('dialog[open],[aria-modal=true],[aria-busy=true],[role=alert],input[type=password]')||getComputedStyle(e).pointerEvents==='none'||/login|signin|sign.?up|account|profile|avatar|delete|purchase|checkout|pay|登录|注册|删除|支付|购买|头像/i.test([e.textContent,e.getAttribute('aria-label'),e.title,e.id,e.name].join(' ')))return {status:'blocked'};
  const box=e.getBoundingClientRect(),hit=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);if(!hit||!(hit===e||e.contains(hit)))return {status:'blocked'};
  state.records.delete(kind);e.click();return {status:'click-dispatched'};
 }
 if(state.active||document.visibilityState!=='visible'||scope===false)return {status:'unavailable'};
 // Keep only a still-current receipt until a successful replacement.
 // A cancelled pick must not resurrect a detached or ambiguous upload input.
 const previous=state.records.get(kind);if(previous&&!validReceipt(previous))state.records.delete(kind);
 state.active=true;
 return new Promise(resolve=>{
  const overlay=document.createElement('div');overlay.style.cssText='all:initial!important;display:block!important;position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483647!important;pointer-events:auto!important;cursor:crosshair!important;';overlay.setAttribute('data-jingsou-feature-picker','');
  const shadow=overlay.attachShadow({mode:'closed'}),tip=document.createElement('div'),outline=document.createElement('div');
  tip.style.cssText='position:fixed;top:12px;left:50%;transform:translateX(-50%);padding:10px 16px;background:#15263c;color:white;font:14px system-ui;pointer-events:none;';tip.textContent='镜搜：点选 '+kind+' 对应元素，Esc 取消（只读）';
  outline.style.cssText='position:fixed;display:none;box-sizing:border-box;border:3px solid #2778ff;pointer-events:none;';shadow.append(outline,tip);
  let done=false,timer,watch;const events=['pointerdown','pointerup','mousedown','mouseup','click','auxclick','contextmenu'];
  const finish=result=>{if(done)return;done=true;clearTimeout(timer);clearInterval(watch);for(const name of events)overlay.removeEventListener(name,block,true);overlay.removeEventListener('pointermove',move,true);window.removeEventListener('keydown',keyDown,true);window.removeEventListener('pagehide',changed,true);document.removeEventListener('visibilitychange',visibility,true);overlay.remove();state.active=false;if(result.status!=='selected'&&state.records.has(kind)&&!validReceipt(state.records.get(kind)))state.records.delete(kind);resolve(result);};
  const changed=()=>finish({status:'context-changed'}),visibility=()=>{if(document.visibilityState!=='visible')changed();};
  function hit(ev){if(location.href!==expected||!overlay.isConnected){changed();return null;}const nodes=document.elementsFromPoint(ev.clientX,ev.clientY);if(nodes[0]!==overlay){changed();return null;}const previousDisplay=overlay.style.getPropertyValue('display'),previousPriority=overlay.style.getPropertyPriority('display');let top=null;try{overlay.style.setProperty('display','none','important');top=document.elementFromPoint(ev.clientX,ev.clientY);}finally{if(previousDisplay)overlay.style.setProperty('display',previousDisplay,previousPriority);else overlay.style.removeProperty('display');}const e=top?.closest(types[kind]);return e&&(kind==='upload'?visible(e)&&!!uploadTargetFor(e):visible(e))?e:null;}
  function move(ev){const e=hit(ev);if(!e){outline.style.display='none';return;}const r=e.getBoundingClientRect();Object.assign(outline.style,{display:'block',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});}
  function block(ev){ev.stopImmediatePropagation();if(ev.type!=='click'){if(ev.type==='contextmenu'||ev.type==='auxclick')ev.preventDefault();return;}ev.preventDefault();if(!ev.isTrusted||ev.button!==0)return;const picked=hit(ev);if(!picked)return;const e=kind==='upload'?uploadTargetFor(picked):picked;if(!e){tip.textContent='未找到唯一关联的文件控件；请点选上传按钮或文件标签';return;}const trigger=kind==='upload'?(picked===e?uploadTriggerFor(e):picked):null;const selector=selectorFor(e),shape=structure(e),triggerSelector=kind==='upload'&&trigger!==e?selectorFor(trigger):null,triggerShape=kind==='upload'&&trigger!==e?structure(trigger):shape,method=kind==='upload'?uploadAssociation(trigger,e):null;if(!selector||shape===null||kind==='upload'&&(method==='unknown'||!triggerShape||trigger!==e&&!triggerSelector)){tip.textContent='触发器与真实文件控件关联不唯一或结构超限，请点选更明确的上传按钮/标签';return;}const associationEvidence=kind==='upload'?{relation:'visible-trigger-to-file-input-v1',method,triggerSelector:triggerSelector||selector,inputSelector:selector,triggerStructure:triggerShape,inputStructure:shape}:null;state.records.set(kind,{token,url:expected,element:e,selector,shape,triggerSelector,triggerElement:kind==='upload'&&trigger!==e?trigger:null,triggerShape,associationEvidence,scope,until:now()+ttl});finish({status:'selected',selector,triggerSelector,associationEvidence,control:'input[type=file]'});}
  function keyDown(ev){if(ev.isTrusted&&ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();finish({status:'cancelled'});}}
  try{for(const name of events)overlay.addEventListener(name,block,true);overlay.addEventListener('pointermove',move,true);window.addEventListener('keydown',keyDown,true);window.addEventListener('pagehide',changed,true);document.addEventListener('visibilitychange',visibility,true);(scope||document.documentElement).append(overlay);timer=setTimeout(()=>finish({status:'timeout'}),timeout);watch=setInterval(()=>{if(location.href!==expected||!overlay.isConnected||dialogContext()!==scope)changed();},100);}catch{finish({status:'unavailable'});}
 });
}


// Serialized read-only preflight. A matching structural path is NOT node identity,
// click permission, a successful submission, or original-image evidence.
function inspectWorkflowControls(expected,refs){
 const kinds={search:'input[type=search],form[role=search],details > summary:first-child',results:'main,article,[role=list],[role=grid]',image:'img',detail:'a[href]',pagination:'a[rel=next],button,[role=button]',upload:'input[type=file]',filter:'select,input[type=checkbox],input[type=radio]'};
 if(location.href!==expected||window!==window.top||document.prerendering||!Array.isArray(refs)||refs.length>7||!refs.length)throw Error('动作预检上下文无效');
 const seen=new Set();
 const visible=e=>{if(e.closest('[hidden],[inert],[aria-hidden="true"]')||!e.getClientRects().length)return false;for(let n=e;n;n=n.parentElement){const c=getComputedStyle(n);if(c.display==='none'||c.visibility!=='visible'||Number(c.opacity)===0)return false;}return true;};
 const modal=!!document.querySelector('dialog[open],[aria-modal="true"]'),busy=!!document.querySelector('[aria-busy="true"]'),alert=!!document.querySelector('[role="alert"]');
 const controls=refs.map(r=>{
  if(!r||Object.keys(r).sort().join(',')!=='feature,selector'||!Object.hasOwn(kinds,r.feature)||seen.has(r.feature)||typeof r.selector!=='string'||r.selector.length>512||!/^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d{0,4}\)){1,16}$/.test(r.selector))throw Error('动作预检引用无效');seen.add(r.feature);
  const matches=document.querySelectorAll(r.selector);let state='missing';
  if(matches.length>1)state='ambiguous';else if(matches.length===1){const e=matches[0];if(!e.matches(kinds[r.feature]))state='type-mismatch';else if(e.closest('iframe,[contenteditable]:not([contenteditable=false])')||e.closest('form')?.querySelector('input[type=password]'))state='blocked';else if(e.matches(':disabled,[aria-disabled=true]')||e.closest('[aria-disabled=true]'))state='disabled';else if(!visible(e))state='hidden';else if(modal||busy||alert||getComputedStyle(e).pointerEvents==='none')state='manual-review';else state='structural-match';}
  return {feature:r.feature,state};
 });
 if(location.href!==expected)throw Error('动作预检期间页面变化');return {modal,busy,alert,controls};
}
// Verify the receipt rather than trusting arbitrary fields or treating DOM hints as success.
function workflowControlReceipt(raw,refs){
 const states=['missing','ambiguous','type-mismatch','blocked','disabled','hidden','manual-review','structural-match'];
 if(!raw||Object.keys(raw).sort().join(',')!=='alert,busy,controls,modal'||['alert','busy','modal'].some(k=>typeof raw[k]!=='boolean')||!Array.isArray(raw.controls)||raw.controls.length!==refs.length||raw.controls.some((x,i)=>!x||Object.keys(x).sort().join(',')!=='feature,state'||x.feature!==refs[i].feature||!states.includes(x.state)||(raw.modal||raw.busy||raw.alert)&&x.state==='structural-match'))throw Error('动作预检回执无效');
 return {modal:raw.modal,busy:raw.busy,alert:raw.alert,controls:raw.controls.map(x=>({feature:x.feature,state:x.state}))};
}

async function executeBound(chrome,tabId,url,func,args=[],{documentId=null,strict=true,bindBefore=strict,beforeAction=null}={}){
 const fail=()=>Error('RESULT_CONTEXT_CHANGED: 目标页面或文档已变化');
 let parsed;try{parsed=new URL(url);}catch{throw fail();}
 if(!Number.isInteger(tabId)||tabId<0||!['http:','https:'].includes(parsed.protocol)||parsed.username||parsed.password||parsed.href!==url)throw fail();
 const assertTab=async()=>{const tab=await chrome.tabs.get(tabId);if(!tab||tab.id!==undefined&&tab.id!==tabId||tab.url!==url||tab.status!=='complete'||tab.pendingUrl)throw fail();};
 const receipt=(rows,id=null,required=false)=>{const row=Array.isArray(rows)&&rows.length===1?rows[0]:null;if(!row||row.frameId!==0||id&&row.documentId!==id||required&&(typeof row.documentId!=='string'||!row.documentId))throw fail();return row;};
 const probe=async id=>{const target=id?{tabId,documentIds:[id]}:{tabId};const row=receipt(await chrome.scripting.executeScript({target,func:()=>location.href}),id,true);if(row.result!==url)throw fail();return row.documentId;};
 if(bindBefore||documentId){await assertTab();documentId=await probe(documentId);await assertTab();}
 if(beforeAction){if(await beforeAction()!==true)throw fail();await assertTab();}
 const target=documentId?{tabId,documentIds:[documentId]}:{tabId};
 const row=receipt(await chrome.scripting.executeScript({target,func,args}),documentId,strict);
 await assertTab();
 if(row.documentId){await probe(row.documentId);await assertTab();}
 return row;
}

// Navigation is a mutation: use a document-targeted synchronous callback,
// not a tab-wide update after a separate document probe. No retry on lost
// injection receipt: navigation might already have been dispatched.
async function navigateBound(chrome,tabId,expected,next,documentId){
 const changed=()=>Error('RESULT_CONTEXT_CHANGED: 无法确认分页导航文档');
 let a,b;try{a=new URL(expected);b=new URL(next);}catch{throw changed();}
 if(!Number.isInteger(tabId)||tabId<0||typeof documentId!=='string'||!documentId||a.href!==expected||b.href!==next||!['http:','https:'].includes(a.protocol)||a.username||a.password||b.username||b.password||a.origin!==b.origin||a.pathname!==b.pathname||a.href===b.href||b.hash)throw changed();
 const tab=await chrome.tabs.get(tabId);
 if(!tab||tab.id!==undefined&&tab.id!==tabId||tab.url!==expected||tab.status!=='complete'||tab.pendingUrl)throw changed();
 let rows;
 try{rows=await chrome.scripting.executeScript({target:{tabId,documentIds:[documentId]},func:(from,to)=>{
  if(location.href!==from||window!==window.top||document.prerendering||document.visibilityState==='unloaded')return false;
  location.assign(to);return true;
 },args:[expected,next]});}catch{throw Error('PAGE_NAVIGATION_FAILED: 导航交接未确认；禁止自动重试');}
 const row=Array.isArray(rows)&&rows.length===1?rows[0]:null;
 if(!row||row.frameId!==0||row.documentId!==documentId||row.result!==true)throw changed();
 return true;
}

// Wait only for the exact page dispatched by navigateBound. A completed old
// tab is not a completed navigation; never adopt an unrelated redirect.
async function waitNavigationBound(chrome,tabId,previous,next,previousDocument,{timeoutMs=16000,clock=Date.now,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms)),intermediate=null}={}){
 const changed=()=>Error('RESULT_CONTEXT_CHANGED: 分页目标或文档已变化');
 if(typeof previousDocument!=='string'||!previousDocument||previous===next)throw changed();if(intermediate){let a,b,c;try{a=new URL(previous);b=new URL(next);c=new URL(intermediate);}catch{throw changed();}if(c.href!==intermediate||c.origin!==a.origin||c.origin!==b.origin||c.username||c.password||c.hash||!['http:','https:'].includes(c.protocol))throw changed();}
 const timeout=()=>Error("PAGE_NAVIGATION_FAILED: 分页目标未确认；禁止自动重试");
 const deadline=clock()+timeoutMs;
 for(let i=0;i<160&&clock()<=deadline;i++){
  const tab=await chrome.tabs.get(tabId);
  if(clock()>deadline)throw timeout();
  if(!tab||tab.id!==undefined&&tab.id!==tabId||![previous,next,...(intermediate?[intermediate]:[])].includes(tab.url)||tab.pendingUrl&&tab.pendingUrl!==next&&tab.pendingUrl!==intermediate)throw changed();
  if(tab.url===next&&tab.status==='complete'&&!tab.pendingUrl){
   const row=await executeBound(chrome,tabId,next,()=>location.href);
   if(clock()>deadline)throw timeout();
   if(!row.documentId||row.documentId===previousDocument||row.result!==next)throw changed();
   return {documentId:row.documentId};
  }
  if(clock()>=deadline)break;
  await sleep(Math.min(200,Math.max(0,deadline-clock())));
 }
 throw timeout();
}

// Execute only a confirmed native single-field search form. No arbitrary script,
// submit event, extra fields, or repeated attempt. POST requires explicit action.
// Legacy GET name retained for existing callers and script identity.
function submitWorkflowGetForm(expected,selector,key,query,next,postAction=null,pageParam=null){
 const reject=()=>{throw Error('WORKFLOW_FORM_CHANGED: 搜索表单身份或结构不符');};
 if(location.href!==expected||window!==window.top||document.prerendering||document.querySelector('dialog[open],[aria-modal="true"],[aria-busy="true"],[role="alert"],base[target]'))return reject();
 const a=new URL(expected),b=new URL(next),method=postAction===null?'get':'post',destination=postAction===null?b.origin+b.pathname:postAction;
 const safePath=u=>!/(?:^|\/)(?:login|logout|signin|signup|register|account|checkout|payment|delete|upload|subscribe)(?:\/|$)/i.test(decodeURIComponent(u.pathname));
 const d=new URL(destination);if(d.href!==destination||d.origin!==a.origin||d.search||d.hash||d.username||d.password||!safePath(a)||!safePath(b)||!safePath(d))return reject();
 const params=[...b.searchParams],pageValue=pageParam===null?null:b.searchParams.get(pageParam);
 if(pageParam!==null&&(typeof pageParam!=='string'||!/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(pageParam)||pageParam===key||method==='post'&&/(?:password|passwd|token|secret|session|csrf|auth|credential|api[_-]?key|email|phone|user[_-]?id|account|signature)/i.test(pageParam)||! /^(0|[1-9]\d{0,5})$/.test(pageValue||'')||b.searchParams.getAll(pageParam).length!==1||params.length!==2||b.searchParams.getAll(key).length!==1||b.searchParams.get(key)!==query))return reject();
 const expectedFields=pageParam===null?[[key,query]]:params;
 if(a.protocol!=='https:'||a.origin!==b.origin||a.href===b.href||a.search||a.hash||a.username||a.password||a.port||b.username||b.password||b.hash||typeof query!=='string'||!query.trim()||query.length>512||/[\x00-\x1f\x7f]/.test(query)||!/^[-A-Za-z0-9_.]{1,64}$/.test(key)||/(?:password|passwd|token|secret|session|csrf|auth|credential|api[_-]?key|email|phone|user[_-]?id|account|signature)/i.test(key)||(method==='post'?pageParam===null&&JSON.stringify(params)!==JSON.stringify([[key,query]]):b.search!=='?'+new URLSearchParams(expectedFields).toString())||typeof selector!=='string'||selector.length>512||!/^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d{0,4}\)){1,16}$/.test(selector))return reject();
 const matches=document.querySelectorAll(selector),selected=matches[0],input=selected instanceof HTMLFormElement?Array.from(selected.elements).find(e=>e instanceof HTMLInputElement&&e.name===key):selected,form=input?.form;
 const visible=e=>{if(!e?.isConnected||e.closest('[hidden],[inert],[aria-hidden="true"]')||!e.getClientRects().length)return false;for(let n=e;n;n=n.parentElement){const c=getComputedStyle(n);if(c.display==='none'||c.visibility!=='visible'||Number(c.opacity)===0)return false;}return true;};
 if(matches.length!==1||!(input instanceof HTMLInputElement)||!form||!form.contains(input)||!['search','text'].includes(input.type)||input.name!==key||input.readOnly||input.matches(':disabled,[aria-disabled=true]')||!visible(input)||!visible(form)||input.closest('details:not([open])')||!(input.type==='search'||form.getAttribute('role')==='search')||form.method!==method||form.hasAttribute('method')&&form.getAttribute('method').toLowerCase()!==method||method==='post'&&(form.enctype!=='application/x-www-form-urlencoded'||form.hasAttribute('enctype')&&form.getAttribute('enctype').toLowerCase()!=='application/x-www-form-urlencoded')||form.target&&!/^_self$/i.test(form.target)||form.hasAttribute('novalidate')||form.closest('[contenteditable="true"]')||document.characterSet.toUpperCase()!=='UTF-8'||form.acceptCharset&&!/^utf-?8$/i.test(form.acceptCharset.trim()))return reject();
 const action=new URL(form.getAttribute('action')||a.origin+a.pathname,document.baseURI),controls=Array.from(form.elements);
 // Only GET has a hidden numeric page input. POST page is result-only.
 const pageField=pageParam===null||method==='post'?null:controls.find(e=>e.name===pageParam);
 if(pageParam!==null&&method==='get'&&(!(pageField instanceof HTMLInputElement)||pageField.type!=='hidden'||pageField.value!==pageValue||pageField.matches(':disabled,[aria-disabled=true]')||!form.contains(pageField)||pageField.closest('datalist')))return reject();
 if(action.href!==destination||/(?:^|\/)(?:login|logout|signin|signup|register|account|checkout|payment|delete|upload|subscribe)(?:\/|$)/i.test(decodeURIComponent(action.pathname))||controls.length>64||controls.some(e=>e!==input&&e!==pageField&&(e.name||!e.matches('button[type=submit],button:not([type]),input[type=submit]'))||e.matches('[formaction],[formmethod],[formenctype],[formtarget],[formnovalidate],[dirname]'))||!controls.includes(input)||input.maxLength>=0&&query.length>input.maxLength)return reject();
 if(location.href!==expected)return reject();
 // Native submission intentionally bypasses page submit handlers; site JS may
 // still observe navigation/formdata. Exact destination is checked afterwards.
 Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,query);
 if(input.value!==query||!input.validity.valid||location.href!==expected)return reject();
 if(pageField&&JSON.stringify(controls.filter(e=>e===input||e===pageField).map(e=>[e.name,e.value]))!==JSON.stringify(expectedFields))return reject();
 HTMLFormElement.prototype.submit.call(form);return {status:'native-'+method+'-dispatched'};
}
function openWorkflowSearchDetails(expected,selector,searchSelector){
 if(location.href!==expected||window!==window.top||document.prerendering||document.querySelector('input[type=password],dialog[open],[aria-modal=true],[aria-busy=true],[role=alert]'))return false;
 const structural=/^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d{0,4}\)){1,16}$/;
 if(!structural.test(selector)||!structural.test(searchSelector)||!searchSelector.startsWith(selector+' > '))return false;
 const rows=document.querySelectorAll(selector),details=rows[0],controls=document.querySelectorAll(searchSelector),control=controls[0];
 if(rows.length!==1||!(details instanceof HTMLDetailsElement)||details.open||details.hasAttribute('name')||details.closest('[hidden],[inert],[aria-hidden=true],details details')||!details.getClientRects().length||controls.length!==1||!control.matches('form,input[type=search],input[type=text]')||control.closest('details')!==details)return false;
 const summary=details.querySelector(':scope > summary');
 if(!summary||summary!==details.firstElementChild||summary.closest('[hidden],[inert],[aria-hidden=true]')||!summary.getClientRects().length)return false;
 for(let node=summary;node;node=node.parentElement){const style=getComputedStyle(node);if(style.visibility!=='visible'||Number(style.opacity)===0)return false;}
 details.open=true;
 return details.open&&control.isConnected&&control.getClientRects().length>0;
}
async function executeWorkflowGetForm(chrome,tabId,entry,next,selector,key,query,check,postAction=null,pageParam=null,disclosure=null){
 const row=await executeBound(chrome,tabId,entry,()=>location.href);if(!row.documentId||row.result!==entry||await check()!==true)throw Error('搜索入口文档或授权已变化');
 const tab=await chrome.tabs.get(tabId);if(tab.url!==entry||tab.status!=='complete'||tab.pendingUrl)throw Error('搜索入口已变化');
 if(disclosure){
  const opened=await executeBound(chrome,tabId,entry,openWorkflowSearchDetails,[entry,disclosure,selector],{documentId:row.documentId,beforeAction:check});
  if(opened.result!==true||await check()!==true)throw Error('搜索展开未确认；未提交表单');
 }
 let receipt;try{const rows=await chrome.scripting.executeScript({target:{tabId,documentIds:[row.documentId]},func:submitWorkflowGetForm,args:[entry,selector,key,query,next,...(postAction===null&&pageParam===null?[]:[postAction,pageParam])]});receipt=Array.isArray(rows)&&rows.length===1?rows[0]:null;}catch(e){throw Error('表单交接未确认；不自动重试：'+e.message);}
 if(!receipt||receipt.frameId!==0||receipt.documentId!==row.documentId||receipt.result?.status!==(postAction===null?'native-get-dispatched':'native-post-dispatched'))throw Error('表单交接回执不确定；不自动重试');
 const result=await waitNavigationBound(chrome,tabId,entry,next,row.documentId,{intermediate:postAction});if(await check()!==true)throw Error('表单提交后授权或规则已变化');return result;
}
async function customUploadInput(expectedUrl,selector,imageData,markerToken=null,submitSelector="",expectedSteps=[],navigation=null,uploadRule=null){
 const inScope=()=>location.href===expectedUrl;
 // Revalidate all previously configured fields in the actual handoff call.
 // A later popup/filter handler can reset an earlier field between steps.
 const fieldsMatch=()=>Array.isArray(expectedSteps)&&expectedSteps.every(step=>{
  if(step.kind==='open')return true; // later popup may intentionally close the earlier one
  const rows=document.querySelectorAll(step.selector),n=rows.length===1?rows[0]:null;
  if(!n||!n.isConnected||n.matches(':disabled,[aria-disabled=true]')||!n.getClientRects().length||n.closest('[hidden],[inert],[aria-hidden=true]')||getComputedStyle(n).visibility!=='visible'||!n.validity?.valid||!/^(?:q|query|keyword|keywords|search|mode|type|category|language|lang|filter|sort|match|exact|image_mode)(?:[-_][a-z0-9]+)?$/i.test(n.name||''))return false;
  if(step.kind==='select')return n.matches('select:not([multiple])')&&n.selectedIndex===step.index&&!n.options[step.index]?.disabled&&!n.options[step.index]?.closest('optgroup[disabled]');
  if(step.kind==='check')return n.matches('input[type=checkbox]')&&n.checked===step.checked;
  return step.kind==='text'&&n.matches('input[type=search],input[type=text],input:not([type])')&&!n.readOnly&&/^(?:q|query|keyword|keywords|search)$/i.test(n.name)&&n.value===step.value;
 });
 const markerMatches=input=>{if(markerToken===null)return true;const r=globalThis.__jingsouFeatureMarkersV1?.records?.get('upload');return !!r&&r.token===markerToken&&r.url===expectedUrl&&r.until>=Date.now()&&r.selector===selector&&r.element===input&&r.scope===(document.querySelectorAll('dialog[open]').length===1?document.querySelector('dialog[open]'):document.querySelectorAll('dialog[open]').length?false:null)&&(!r.scope||r.scope.contains(input));};
 if(typeof imageData!=='string'||imageData.length>21000000||!/^data:image\/(?:png|jpeg|gif|webp|bmp|avif|heic|heif);base64,/i.test(imageData))return '无效本地图片；未发起交接';
 const negative=/\b(?:avatar|profile|account|portrait|selfie|video|audio|voice|microphone)\b|user[-_ ]?photo|create[-_ ]?pin|new[-_ ]?pin|头像|个人资料|发布图片|自拍/i;
 const evidence=node=>[node.id,node.getAttribute('name'),node.getAttribute('class'),node.getAttribute('aria-label'),node.getAttribute('title'),node.getAttribute('data-testid'),node.getAttribute('data-test-id'),...Array.from(node.labels||[],l=>l.textContent?.slice(0,120))].filter(Boolean).join(' ').replace(/[_-]/g,' ');
 const ancestors=input=>{const out=[];for(let n=input,i=0;n&&i<6;n=n.parentElement,i++)out.push(evidence(n));const scope=input.closest('form,[role=dialog],dialog');if(scope)out.push(evidence(scope));return out.join(' ');};
 const blocked=()=>/(?:^|\/)(?:login|signin|signup|captcha|challenge)(?:\/|$)/i.test(location.pathname)||!!document.querySelector('input[type=password],iframe[src*=captcha i]');
 const safe=(input,hasFile=false)=>!blocked()&&input.isConnected&&!input.matches(':disabled,[capture],[aria-disabled=true]')&&(hasFile||!input.files?.length)&&!/video|audio/i.test(input.accept)&&!negative.test(ancestors(input));
 let boundTrigger=null;
 const triggerMatches=input=>{
  if(!uploadRule)return true;
  if(uploadRule.relation!=='visible-trigger-to-file-input-v1'||uploadRule.inputSelector!==selector||typeof uploadRule.triggerSelector!=='string')return false;
  let triggers;try{triggers=[...document.querySelectorAll(uploadRule.triggerSelector)];}catch{return false;}
  if(triggers.length!==1)return false;const trigger=triggers[0];if(boundTrigger&&trigger!==boundTrigger)return false;boundTrigger=trigger;
  if(!trigger.isConnected||!trigger.getClientRects().length||trigger.matches(':disabled,[aria-disabled=true]')||trigger.closest('[hidden],[inert],[aria-hidden=true]')||getComputedStyle(trigger).visibility!=='visible')return false;
  let linked=null,method=null;
  if(trigger===input){linked=input;method='self';}
  else{
   const explicitLabel=trigger instanceof HTMLLabelElement||trigger.hasAttribute('for');
   if(explicitLabel){
    if(trigger instanceof HTMLLabelElement){linked=trigger.control;if(!linked&&trigger.htmlFor)linked=document.getElementById(trigger.htmlFor);}
    if(!linked&&trigger.getAttribute('for'))linked=document.getElementById(trigger.getAttribute('for'));
    if(linked!==input)return false;method='label-for';
   }else{
    for(let node=trigger.parentElement,depth=0;node&&node!==document.body&&node!==document.documentElement&&depth<7;node=node.parentElement,depth++){const rows=[...node.querySelectorAll('input[type=file]')];if(rows.length===1){linked=rows[0];method='unique-ancestor';break;}if(rows.length>1)return false;}
    if(!linked){const all=[...document.querySelectorAll('input[type=file]')];if(all.length===1){linked=all[0];method='unique-document';}}
    if(!/upload|image|photo|file|browse|choose|select|görsel|yükle|图片|上传|选择/i.test([trigger.getAttribute('aria-label'),trigger.getAttribute('title'),trigger.getAttribute('data-testid'),trigger.getAttribute('data-test-id'),trigger.textContent].filter(Boolean).join(' ')))return false;
   }
  }
  const learnedMethods=Array.isArray(uploadRule.samples)?uploadRule.samples.map(sample=>sample?.association?.method):[];
  return linked===input&&input.matches('input[type=file]')&&input.matches(selector)&&['self','label-for','unique-ancestor','unique-document'].includes(method)&&learnedMethods.includes(method);
 };
 // File events may invoke site handlers; only an explicit learned submit rule may submit. Bind the
 // associated form (including external form= owners), its effective destination
 // and transport attributes before asynchronous work. Unknown targets fail closed.
 const formState=input=>{
  const form=input.form;
  try{
   if(!form)return {form:null,signature:JSON.stringify([input.name,input.accept,input.multiple,input.getAttribute('form')])};
   const action=new URL(form.action||expectedUrl,expectedUrl),entry=new URL(expectedUrl);
   const target=(form.getAttribute('target')??document.querySelector('base[target]')?.getAttribute('target')??'').trim().toLowerCase();
   if(!form.isConnected||action.origin!==entry.origin||action.username||action.password||action.hash||!['http:','https:'].includes(action.protocol)||!['','_self'].includes(target)||!['get','post'].includes(form.method)||/(?:^|\/)(?:login|logout|signin|signup|register|account|checkout|payment|delete|subscribe|profile)(?:\/|$)/i.test(decodeURIComponent(action.pathname)))return null;
   // Complex forms may contain auxiliary controls, including hidden state. Keep
   // their identity and state only in this synchronous document-local fence;
   // never export, fill or persist any auxiliary field here. An explicitly learned
   // native form submission may send the website’s existing form fields normally.
   if(navigation&&(action.href!==navigation.actionUrl||form.method!=='post'||form.enctype!=='multipart/form-data'))return null;const controls=Array.from(form.elements);if(controls.length>64||!controls.includes(input))return null;
   const auxiliary=[];for(const e of controls){if(e===input)continue;
    if(!['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.tagName)||e.matches('[formaction],[formmethod],[formenctype],[formtarget],[formnovalidate]')||e.type==='password'||e.type==='file'&&e.files?.length)return null;
    const value=e.type==='file'?null:String(e.value??'');if(value!==null&&value.length>8192)return null;
    auxiliary.push([e,[e.tagName,e.type,e.name,e.matches(':disabled'),e.readOnly,e.required,e.multiple,e.checked,e.getAttribute('form'),value,e.tagName==='SELECT'?Array.from(e.selectedOptions,o=>o.index):null]]);
   }
   return {form,auxiliary,signature:JSON.stringify([input.name,input.accept,input.multiple,input.getAttribute('form'),action.href,target,form.method,form.enctype])};
  }catch{return null;}
 };
 const sameForm=(input,state)=>{const next=formState(input);return !!next&&next.form===state.form&&next.signature===state.signature&&(next.auxiliary||[]).length===(state.auxiliary||[]).length&&(next.auxiliary||[]).every(([el,values],i)=>el===state.auxiliary[i][0]&&JSON.stringify(values)===JSON.stringify(state.auxiliary[i][1]));};
 const submitControl=(input,state)=>{if(!submitSelector)return null;const rows=[...document.querySelectorAll(submitSelector)],button=rows.length===1?rows[0]:null;return button&&state.form&&button.form===state.form&&button.matches('button[type=submit],button:not([type]),input[type=submit]')&&!button.matches(':disabled,[aria-disabled=true]')&&button.getClientRects().length&&!button.closest('[hidden],[inert],[aria-hidden=true]')&&getComputedStyle(button).visibility==='visible'&&state.form.method==='post'&&state.form.enctype==='multipart/form-data'&&!negative.test(ancestors(button))?button:null;};
 const find=()=>{const all=[...document.querySelectorAll('input[type=file]')];
  const matches=selector?all.filter(x=>x.matches(selector)):all.filter(x=>x.accept.split(',').some(t=>/^(?:image\/|\.(?:jpe?g|png|gif|webp|bmp|avif|heic|heif)$)/i.test(t.trim())));
  return selector?matches:matches.length?matches:all.length===1&&!all[0].accept?all:[];};
 const deadline=Date.now()+6000;let ambiguous=false,unsafe=false;
 while(inScope()&&Date.now()<deadline){const candidates=find();
  if(candidates.length>1)ambiguous=true;
  if(candidates.length===1){const input=candidates[0],state=formState(input);if(!safe(input)||!markerMatches(input)||!triggerMatches(input)||!state||!fieldsMatch()){unsafe=true;break;}
   const submit=submitControl(input,state);if(submitSelector&&!submit){unsafe=true;break;}
   const blob=await(await fetch(imageData)).blob();
   if(!inScope()||!safe(input)||!markerMatches(input)||!triggerMatches(input)||!blob.size||!/^image\/(?:png|jpeg|gif|webp|bmp|avif|heic|heif)$/i.test(blob.type))return '上传控件或图片类型无效，请手动核对';
   const extension=blob.type.split('/')[1].replace('jpeg','jpg'),accept=input.accept.toLowerCase().split(',').map(x=>x.trim()).filter(Boolean);
   if(accept.length&&!accept.some(x=>x==='image/*'||x===blob.type||x==='.'+extension||extension==='jpg'&&x==='.jpeg'))return '上传控件不接受该图片格式';
   // Recheck identity after the asynchronous image read, before any mutation.
   const current=find();
   if(current.length!==1||current[0]!==input||!triggerMatches(input)||!fieldsMatch()||!sameForm(input,state)||submitSelector&&submitControl(input,state)!==submit)return '上传控件或所属表单已变化，请手动核对';
   const transfer=new DataTransfer();transfer.items.add(new File([blob],'jingsou-image.'+extension,{type:blob.type}));input.files=transfer.files;const handedFile=input.files[0];
   if(input.files.length!==1||input.files[0].size!==blob.size)return '文件交接未确认，请手动核对';
   input.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
   if(!inScope()||!safe(input,true)||!markerMatches(input)||!triggerMatches(input)||!fieldsMatch()||!sameForm(input,state)||input.files?.length!==1||input.files[0]!==handedFile||input.files[0].size!==blob.size||input.files[0].type!==blob.type||input.files[0].name!=='jingsou-image.'+extension||find().length!==1||find()[0]!==input)return '文件可能已交接，请人工核对，不自动重试';
   input.dispatchEvent(new Event('change',{bubbles:true,composed:true}));
   if(submitSelector){
    // Explicitly learned manual-submit mode only. A changed form, replacement,
    // invalid required field or busy/alert state is ambiguous: never replay.
    if(!inScope()||!safe(input,true)||!fieldsMatch()||!sameForm(input,state)||input.files?.length!==1||input.files[0]!==handedFile||submitControl(input,state)!==submit||document.querySelector('[aria-busy=true],[role=alert]')||Array.from(state.form.elements).some(e=>e.willValidate&&!e.validity.valid))return '文件可能已交接；提交条件已变化，请人工核对';
    HTMLFormElement.prototype.requestSubmit.call(state.form,submit);
   }
   return '';
  }
  await new Promise(resolve=>setTimeout(resolve,300));
 }
 return !inScope()?'页面已跳转，请在网站完成登录或手动上传':unsafe?'上传控件存在负面用途、已有文件或不安全状态，请手动核对':ambiguous?'未能唯一匹配图片上传控件，请手动上传或在设置中填写选择器':'PRE_HANDOFF_CONTROL_NOT_FOUND: 尚未找到自定义上传控件';
}

// Shared explicit handoff for custom search and learner. A browser receipt is
// not proof of server acceptance. Only the exact pre-mutation sentinel permits retry.
async function executeUploadBound(chrome,tabId,url,selector,imageData,{documentId=null,isCurrent=async()=>true,markerToken=null,submitSelector="",expectedSteps=[],uploadRule=null}={}){
 const entry=new URL(url);
 if(!['http:','https:'].includes(entry.protocol)||entry.username||entry.password||entry.href!==url)throw Error('上传目标无效');
 if(typeof selector!=='string'||selector.length>512||markerToken!==null&&(!documentId||typeof markerToken!=='string'||!/^[a-f0-9-]{36}$/i.test(markerToken)||!selector))throw Error('上传选择器或点选身份无效');
 if(!await isCurrent())throw Error("TASK_CHANGED");
 if(!await chrome.permissions.contains({origins:[entry.origin+'/*']}))throw Error('未授权目标网站');
 let row;
 try{row=await executeBound(chrome,tabId,url,customUploadInput,[url,selector,imageData,markerToken,submitSelector,expectedSteps,null,uploadRule],{documentId,beforeAction:async()=>await isCurrent()===true&&await chrome.permissions.contains({origins:[entry.origin+'/*']})===true&&await isCurrent()===true});}
 catch(error){throw Error('上传状态未确认，请人工核对，不自动重试',{cause:error});}
 if(row.result==='')return {documentId:row.documentId,status:'input-dispatched'};
 const error=Error(typeof row.result==='string'&&row.result?row.result:'上传回执无效，请人工核对');
 if(row.result==='PRE_HANDOFF_CONTROL_NOT_FOUND: 尚未找到自定义上传控件'){error.code='PRE_HANDOFF_CONTROL_NOT_FOUND';error.documentId=row.documentId;}
 throw error;
}

// The result page must be explicitly learned and reviewed. Read an independent
// public GET baseline before a one-shot native multipart submission. No replay
// of the upload if the injection acknowledgement or navigation is lost.
function readPublicOperationId(expected,selector){
 if(location.href!==expected||window!==window.top||document.prerendering||document.querySelector('input[type=password],[aria-busy=true],[role=alert]'))throw Error('业务回执页面未就绪');const rows=document.querySelectorAll(selector);if(!rows.length)return null;if(rows.length!==1)throw Error('业务ID歧义');const n=rows[0];if(!n.getClientRects().length||n.closest('form,[hidden],[inert],[aria-hidden=true]')||n.matches('input,textarea,select,script,style')||getComputedStyle(n).visibility!=='visible')throw Error('业务ID不可见');const id=(n.textContent||'').trim();if(!/^[A-Za-z0-9_-]{1,80}$/.test(id))throw Error('业务ID格式无效');return id;
}
async function captureUploadResultBaseline(chrome,url,flow,check){
 if(!await check())throw Error('上传权限或规则已变化');const tab=await chrome.tabs.create({url,active:false});if(!Number.isInteger(tab?.id))throw Error('结果基线标签创建失败');const deadline=Date.now()+10000;let bound=null;try{let ready=false;for(let i=0;i<60&&Date.now()<deadline;i++){const t=await chrome.tabs.get(tab.id);if(!await check()||t.pendingUrl&&t.pendingUrl!==url||t.url&&t.url!=='about:blank'&&t.url!==url)throw Error('结果基线导航变化');if(t.url===url&&t.status==='complete'&&!t.pendingUrl){ready=true;break;}await new Promise(r=>setTimeout(r,200));}if(!ready)throw Error('结果基线未就绪');const read=async(fn,args)=>{const r=await executeBound(chrome,tab.id,url,fn,args,{documentId:bound,beforeAction:check});bound=r.documentId;return r.result;};const first=await read(extract,[url,flow.resultRule]),oldId=flow.receipt?await read(readPublicOperationId,[url,flow.receipt.idSelector]):null,second=await read(extract,[url,flow.resultRule]);if(!Array.isArray(first)||first.length>200||JSON.stringify(first)!==JSON.stringify(second)||flow.receipt&&oldId!==await read(readPublicOperationId,[url,flow.receipt.idSelector])||!await check())throw Error('结果基线不稳定');const origin=new URL(url).origin,seen=new Set();for(const x of first){const u=new URL(x?.url);if(u.href!==x.url||u.origin!==origin||u.username||u.password||u.href===url||typeof x.title!=='string'||!x.title.trim()||seen.has(u.href))throw Error('结果基线来源或结构无效');seen.add(u.href);}return {rows:first,oldId};}finally{try{const t=await chrome.tabs.get(tab.id);if(t.url===url&&!t.pendingUrl)await chrome.tabs.remove(tab.id);}catch{}}
}
async function executeUploadNavigationBound(chrome,tabId,entry,selector,imageData,flow,documentId,check,uploadRule=null){
 const before=await executeBound(chrome,tabId,entry,()=>location.href,[],{documentId,beforeAction:check});if(!await check())throw Error('上传授权已变化');let rows;try{rows=await chrome.scripting.executeScript({target:{tabId,documentIds:[before.documentId]},func:customUploadInput,args:[entry,selector,imageData,null,flow.submitSelector,flow.steps,flow.navigation,uploadRule]});}catch{throw Error('跨文档上传交接未确认；不自动重试');}if(rows?.length!==1||rows[0].documentId!==before.documentId||rows[0].frameId!==0||rows[0].result!=='')throw Error('跨文档上传交接回执不确定；不自动重试');const result=await waitNavigationBound(chrome,tabId,entry,flow.navigation.resultUrl,before.documentId,{intermediate:flow.navigation.actionUrl});if(!await check())throw Error('上传后授权已变化');return result;
}
// Same-document SPA sequence: bounded popup transitions, explicit public form
// fields, shared file handoff, two independent reads of newly added result links.
async function uploadFlowStep(expected,step){
 const scope=()=>location.href===expected&&window===window.top&&!document.prerendering&&!document.querySelector('input[type=password],iframe[src*=captcha i]')&&!/(?:^|\/)(?:login|signin|signup|captcha|challenge|account|checkout|payment)(?:\/|$)/i.test(location.pathname);
 const visible=n=>!!n&&n.isConnected&&n.getClientRects().length>0&&!n.closest('[hidden],[inert],[aria-hidden=true]')&&getComputedStyle(n).visibility==='visible';
 const one=selector=>{const rows=document.querySelectorAll(selector);return rows.length===1&&visible(rows[0])?rows[0]:null;};
 const forbidden=n=>/(?:avatar|profile|account|password|token|secret|csrf|email|phone|payment|checkout|delete|publish|头像|个人资料|登录|支付|删除|发布)/i.test([n.id,n.name,n.getAttribute('aria-label'),n.getAttribute('title'),n.textContent?.slice(0,120)].filter(Boolean).join(' '));
 if(!scope())return false;const n=one(step.selector);if(!n||n.matches(':disabled,[aria-disabled=true]')||forbidden(n))return false;
 if(step.kind==='open'){
  if(!n.matches('button[type=button]')||n.form&&n.matches('[formaction],[formmethod],[formtarget],[formenctype]')||one(step.expect))return false;
  n.click();for(let i=0;i<40;i++){if(!scope())return false;if(one(step.expect))return true;await new Promise(r=>setTimeout(r,100));}return false;
 }
 // Only search-related visible fields, not hidden or credential inputs.
 if(!/^(?:q|query|keyword|keywords|search|mode|type|category|language|lang|filter|sort|match|exact|image_mode)(?:[-_][a-z0-9]+)?$/i.test(n.name||''))return false;
 if(step.kind==='select'&&n.matches('select:not([multiple])')&&n.options[step.index]&&!n.options[step.index].disabled&&!n.options[step.index].closest('optgroup[disabled]'))n.selectedIndex=step.index;
 else if(step.kind==='check'&&n.matches('input[type=checkbox]'))n.checked=step.checked;
 else if(step.kind==='text'&&n.matches('input[type=search],input[type=text],input:not([type])')&&!n.readOnly&&/^(?:q|query|keyword|keywords|search)$/i.test(n.name)&&!(n.maxLength>=0&&step.value.length>n.maxLength))n.value=step.value;
 else return false;
 const matches=()=>scope()&&one(step.selector)===n&&!n.matches(':disabled,[aria-disabled=true]')&&n.validity.valid&&(step.kind==='select'?n.selectedIndex===step.index:step.kind==='check'?n.checked===step.checked:n.value===step.value);
 if(!matches())return false;n.dispatchEvent(new Event('input',{bubbles:true,composed:true}));if(!matches())return false;n.dispatchEvent(new Event('change',{bubbles:true,composed:true}));return matches();
}
async function executeUploadFlow(chrome,tabId,url,selector,imageData,raw,{documentId=null,isCurrent=async()=>true,uploadRule=null,clock=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),timeoutMs=12000}={}){
 const normalize=root.jingsouNormalizeUploadFlow||(typeof require==='function'?(require('../engines.js'),root.jingsouNormalizeUploadFlow):null);if(!normalize)throw Error('复杂上传规则校验器不可用');
 const flow=normalize(raw),entry=new URL(url);if(flow.navigation&&(new URL(flow.navigation.actionUrl).origin!==entry.origin||new URL(flow.navigation.resultUrl).origin!==entry.origin||flow.navigation.resultUrl===url))throw Error('跨文档上传结果路径不符');if(entry.protocol!=='https:'||entry.search||entry.hash||entry.username||entry.password||entry.href!==url||typeof selector!=='string'||!selector||selector.length>512)throw Error('复杂上传入口无效');
 const origins=[...new Set([entry.origin,...(flow.resultRule.coverOrigins||[])])].map(o=>o+'/*');
 const check=async()=>await isCurrent()===true&&await chrome.permissions.contains({origins})===true&&await isCurrent()===true;
 let page=url;const read=async(fn,args)=>{if(!await check())throw Error('上传权限或规则已变化');const row=await executeBound(chrome,tabId,page,fn,args,{documentId,beforeAction:check});documentId=row.documentId;if(!await check())throw Error('上传权限或规则已变化');return row.result;};
 const rows=async()=>{const result=await read(extract,[page,flow.resultRule]);if(!Array.isArray(result)||result.length>200)throw Error('结果样本无效');const seen=new Set();for(const x of result){const u=new URL(x?.url);if(u.href!==x.url||u.origin!==entry.origin||u.username||u.password||u.href===page||typeof x.title!=='string'||!x.title.trim()||seen.has(u.href))throw Error('结果样本无效');seen.add(u.href);}return result;};
 const urls=async()=>new Set((await rows()).map(x=>x.url));
 const coverMode=!!flow.resultRule.cover;
 const coverPairs=result=>{const pairs=new Map(),ambiguous=new Set();for(const x of result){if(before.has(x.url))continue;if(typeof x.cover!=='string'||extract(url,flow.resultRule,x.cover)!==x.cover) {ambiguous.add(x.url);continue;}if(pairs.has(x.url)&&pairs.get(x.url)!==x.cover)ambiguous.add(x.url);pairs.set(x.url,x.cover);}for(const key of ambiguous)pairs.delete(key);return pairs;};
 // Bind entry before opening an independent baseline tab: a same-URL reload
 // during baseline reading must never silently select a new upload document.
 const initial=await executeBound(chrome,tabId,url,()=>location.href,[],{documentId,beforeAction:check});documentId=initial.documentId;
 const baseline=flow.navigation?await captureUploadResultBaseline(chrome,flow.navigation.resultUrl,flow,check):null;const before=baseline?new Set(baseline.rows.map(x=>x.url)):await urls();for(const step of flow.steps)if(await read(uploadFlowStep,[url,step])!==true)throw Error('复杂上传操作未确认，请人工核对，不自动重试');
 // Capture pre-handoff results again: opening a popup or changing filters is
 // not proof that an image upload produced those results.
 if(!baseline)for(const u of await urls())before.add(u);
 try{if(flow.navigation){const result=await executeUploadNavigationBound(chrome,tabId,url,selector,imageData,flow,documentId,check,uploadRule);documentId=result.documentId;page=flow.navigation.resultUrl;}else await executeUploadBound(chrome,tabId,url,selector,imageData,{documentId,isCurrent:check,submitSelector:flow.submitSelector,expectedSteps:flow.steps,uploadRule});}catch(error){throw Error("复杂上传交接未确认；禁止重放已执行操作",{cause:error});}
 const deadline=clock()+Math.min(20000,Math.max(1000,timeoutMs));let previous=new Map(),previousSignature=new Map();
 for(let i=0;i<40&&clock()<deadline;i++){
  const result=await rows(),current=coverMode?coverPairs(result):new Map(result.filter(x=>!before.has(x.url)).map(x=>[x.url,null]));
  const signatures=new Map(result.map(x=>[x.url,JSON.stringify([x.title,x.cover??null])]));const stable=[...current.keys()].filter(u=>previous.has(u)&&previous.get(u)===current.get(u)&&previousSignature.get(u)===signatures.get(u));
  if(stable.length>=2){let business=null;if(flow.receipt){const c=flow.receipt,id=await read(readPublicOperationId,[page,c.idSelector]);if(!id||id===baseline.oldId)throw Error('业务操作ID未产生变化');const S=root.JingSouScopedLearning||(typeof require==='function'?require('./scoped-learning'):null),Q=root.JingSouGalleryQuality||(typeof require==='function'?require('../gallery-quality'):null);if(!S||!Q)throw Error('业务回执核验器不可用');const contract={url:c.pathTemplate.replace('{operationId}',id),operationId:id,idField:c.idField,statusField:c.statusField,expectedStatus:c.expectedStatus},live=async()=>{try{return id===await read(readPublicOperationId,[page,c.idSelector]);}catch{return false;}};business=await S.verifyBusinessReceipt(contract,{site:entry.origin,quality:Q,permitted:o=>chrome.permissions.contains({origins:[o+'/*']}),current:live});if(business.state!=='supplied-contract-matched'||!await live())throw Error('业务回执与当前结果ID未通过核验');const again=await rows(),pairs=coverMode?coverPairs(again):new Map(again.map(x=>[x.url,null]));const signature=(rs,u)=>JSON.stringify(rs.filter(x=>x.url===u).map(x=>[x.title??null,x.cover??null]));if(stable.some(u=>!pairs.has(u)||coverMode&&pairs.get(u)!==current.get(u)||signature(result,u)!==signature(again,u))||!await live())throw Error('业务核验期间结果变化');}
   return {documentId,status:'new-results-observed',added:stable.length,stableUrls:stable,...(coverMode?{stableCovers:stable.map(u=>[u,current.get(u)])}:{}),...(flow.navigation?{resultUrl:page}:{}),...(business?{businessContractMatched:true,operationAssociationObserved:true}: {})};}
  previous=current;previousSignature=signatures;await sleep(300);
 }
 throw Error('上传后未取得稳定新增结果，请人工核对，不自动重试');
}

// Explicit, short-lived, top-document observation. Never capture text, values,
// file metadata, URLs, key events, cookies, or network bodies. No page mutations
// apart from a non-interactive recording indicator. No replay authorization.
// Read-only discovery for a stale structural control reference. No selector is
// silently replaced. Inspect open shadow roots and accessible same-origin frames
// with bounded structural paths; never access third-party frame content.
function inspectLearningContexts(expected,ref=null){
 if(location.href!==expected||window!==window.top||document.prerendering||location.protocol!=='https:'||document.querySelector('input[type=password]')||/(?:^|\/)(?:login|signin|signup|account|checkout|payment|captcha|challenge)(?:\/|$)/i.test(location.pathname))throw Error('学习上下文不支持');
 const kinds={search:'input[type=search],input[name=q],input[name=query]',upload:'input[type=file]',pagination:'a[rel=next],button[aria-label], [role=button][aria-label]',detail:'a[href]',image:'img',trigger:'button[type=button]',filter:'select,input[type=checkbox],input[type=radio]'};
 const path=(node,root)=>{const parts=[];for(let n=node;n&&n!==root;n=n.parentNode){if(n.nodeType!==1||parts.length>=16||! /^[a-z][a-z0-9-]*$/.test(n.localName)||!n.parentNode?.children)return null;const same=[...n.parentNode.children].filter(x=>x.localName===n.localName);parts.unshift(n.localName+':nth-of-type('+(same.indexOf(n)+1)+')');}return parts.length?parts.join(' > '):null;};
 const eligible=e=>!e.closest('[hidden],[inert],[aria-hidden=true],[contenteditable]:not([contenteditable=false])')&&!e.matches(':disabled,[aria-disabled=true]')&&!!e.getClientRects().length&&getComputedStyle(e).visibility==='visible'&&!/(?:password|secret|token|email|phone|credit|payment|account|login|csrf)/i.test([e.getAttribute('name'),e.getAttribute('autocomplete'),e.getAttribute('id')].filter(Boolean).join(' '));
 const selectorPattern=/^body(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d{0,4}\)){1,16}$/;if(ref&&(!Object.hasOwn(kinds,ref.feature)||typeof ref.selector!=='string'||ref.selector.length>512||!selectorPattern.test(ref.selector)))throw Error('旧控件引用无效');
 const contexts=[],repair=[];let budget=1200,truncated=false;
 const scan=(root,chain,kind,depth)=>{if(depth>3||contexts.length>=24){truncated=true;return;}if(root.querySelector('input[type=password]')){contexts.push({kind,chain,state:'sensitive-blocked',controls:[]});return;}const nodes=[...root.querySelectorAll('*')].slice(0,Math.min(400,budget));budget-=nodes.length;if(root.querySelectorAll('*').length>nodes.length)truncated=true;const controls=[];for(const e of nodes){if(!eligible(e))continue;const sel=path(e,root);if(!sel||sel.length>512)continue;for(const [feature,query] of Object.entries(kinds)){if(!e.matches(query))continue;if(feature==='pagination'&&!e.matches('a[rel=next]')&&!/^(?:next(?: page)?|load more|下一页|下一頁|加载更多|載入更多)$/i.test((e.getAttribute('aria-label')||'').trim()))continue;if(controls.length<24)controls.push({feature,selector:sel});else truncated=true;if(ref&&kind==='top'&&feature===ref.feature&&repair.length<24)repair.push('body > '+sel);}
 if(e.shadowRoot){scan(e.shadowRoot,[...chain,sel],'open-shadow',depth+1);}else if(e.matches('iframe')){let child=null;try{child=e.contentDocument;if(!child||e.contentWindow.location.origin!==location.origin||!child.body||/(?:^|\/)(?:login|signin|signup|account|checkout|payment|captcha|challenge)(?:\/|$)/i.test(e.contentWindow.location.pathname))child=null;}catch{}if(child)scan(child.body,[...chain,sel],'same-origin-frame',depth+1);else if(contexts.length<24)contexts.push({kind:'frame',chain:[...chain,sel],state:'inaccessible-or-unverified',controls:[]});}
 }if(contexts.length<24)contexts.push({kind,chain,state:'structural-candidate',controls});else truncated=true;};
 scan(document.body,[],'top',0);const current=ref?document.querySelector(ref.selector):null,valid=!!(current&&eligible(current)&&current.matches(kinds[ref.feature]));if(location.href!==expected)throw Error('学习期间页面变化');return {contexts,truncated,repair:ref?{state:valid?'existing-structural-match':repair.length===1&&!truncated?'unique-candidate':repair.length?'ambiguous-or-truncated':'missing',candidates:repair,requiresHumanReview:true}:null,deployable:false,liveVerified:false};
}
function observeActionTrace(expected,token,mode,remaining=120000,toolbar=false,initialPaused=false){
 const scoped=['start-scoped','stop-scoped','pause-scoped','resume-scoped'].includes(mode),chain=mode==='start-chain'||scoped,key='__jingsouActionTraceV1',valid=()=>(chain?location.origin===new URL(expected).origin:location.href===expected)&&(scoped||window===window.top)&&!document.prerendering&&location.protocol==='https:'&&!document.querySelector('input[type=password]')&&!/(?:^|\/)(?:login|signin|signup|account|checkout|payment|captcha|challenge)(?:\/|$)/i.test(location.pathname);
 if(!/^[a-f0-9-]{36}$/i.test(token)||!['start','stop','start-chain','start-scoped','stop-scoped','pause-chain','resume-chain','pause-scoped','resume-scoped'].includes(mode)||!valid())throw Error('操作记录上下文不支持');
 const old=globalThis[key];
 if(['pause-chain','resume-chain','pause-scoped','resume-scoped'].includes(mode)){
  if(!old||old.token!==token||!old.chain||Boolean(old.scoped)!==scoped||old.state!=='recording'||typeof old.setPaused!=='function')throw Error('操作记录已丢失或不是当前文档');
  old.setPaused(mode==='pause-chain'||mode==='pause-scoped');return {version:1,state:old.state,paused:old.paused};
 }
 if(mode==='stop'||mode==='stop-scoped'){
  if(!old||old.token!==token)throw Error('操作记录已丢失或不是当前文档');
  old.finish('stopped');delete globalThis[key];return {version:1,state:old.state,events:old.events};
 }
 if(old?.state==='recording')throw Error('已有操作记录，先结束或等待超时');
 const state={token,state:'recording',events:[],chain,scoped,paused:chain&&initialPaused===true};
 const emit=(kind,seq,event=null)=>{if(!chain)return;try{Promise.resolve(chrome.runtime.sendMessage({type:scoped?'jingsouScopedAction':'jingsouActionChain',token,kind,seq,event,at:Date.now()})).catch(()=>{});}catch{}};globalThis[key]=state;
 const direct=(root,path)=>root===document?[...root.querySelectorAll(path)]:path.split(' > ').reduce((rows,part)=>rows.flatMap(r=>[...r.children].filter(e=>e.matches(part))),[root]);const selector=e=>{const roots=[];let node=e;for(let depth=0;depth<4;depth++){const root=node?.getRootNode?.();if(!root)return null;const boundary=root===document?document.body:root,parts=[];for(let n=node;n&&n!==boundary;n=n.parentNode){if(parts.length>=16||!n.parentNode?.children||! /^[a-z][a-z0-9-]*$/.test(n.localName))return null;const same=Array.from(n.parentNode.children).filter(x=>x.localName===n.localName);parts.unshift(n.localName+':nth-of-type('+(same.indexOf(n)+1)+')');}const sel=(root===document?'body > ':'')+parts.join(' > ');if(!parts.length)return null;const matches=direct(root,sel);if(matches.length!==1||matches[0]!==node)return null;roots.unshift(sel);if(root===document){const full=roots.join(' >>> ');return full.length<=512?full:null;}if(!scoped||root.mode!=='open'||!root.host)return null;node=root.host;}return null;};
 const shadowRoots=new Set(),seenEvents=new WeakSet();const signals=()=>{const roots=[document,...(scoped?[...shadowRoots].filter(r=>r.host?.isConnected&&!r.querySelector('input[type=password]')):[])];const visible=e=>{for(let n=e;n;n=n.parentElement||n.getRootNode()?.host||null){if(n.matches('[hidden],[inert],[aria-hidden=true]')||getComputedStyle(n).display==='none'||getComputedStyle(n).visibility!=='visible')return false;}return true;};const has=q=>scoped?roots.some(r=>[...r.querySelectorAll(q)].slice(0,128).some(visible)):!!document.querySelector(q);return {modal:has('dialog[open],[aria-modal=true]'),busy:has('[aria-busy=true]'),alert:has('[role=alert]')};};
 const mark=document.createElement('div');mark.textContent=state.paused?'镜搜：已暂停 · 只读':'镜搜：只读操作记录中（最多2分钟）';mark.setAttribute('aria-hidden','true');mark.style.cssText='position:fixed!important;top:auto!important;right:12px!important;bottom:12px!important;left:auto!important;width:max-content!important;max-width:min(420px,calc(100vw - 24px))!important;z-index:2147483647!important;pointer-events:none!important;background:#172b4df2!important;color:white!important;padding:6px!important;border:1px solid #ffffff55!important;border-radius:8px!important;box-shadow:0 4px 18px #0003!important;font:13px sans-serif!important;';
 // Use the existing recording session, not a second recorder. Controls send
 // only a bounded command to the owning learner; it rechecks tab/document.
 let updateToolbar=null;
 if(toolbar===true&&(mode==='start-chain'||mode==='start-scoped'&&window===window.top)){
  mark.setAttribute('data-jingsou-action-tools','');mark.removeAttribute('aria-hidden');mark.style.setProperty('pointer-events','auto','important');
  const shadow=mark.attachShadow({mode:'closed'}),box=document.createElement('div');box.setAttribute('role','toolbar');box.setAttribute('aria-label','镜搜网页学习工具');box.style.cssText='display:flex;gap:4px;align-items:center;flex-wrap:wrap;max-width:min(400px,calc(100vw - 40px));font:12px system-ui;color:white';
  const status=document.createElement('span');status.textContent=state.paused?'镜搜：已暂停 · 只读':'镜搜：录制中 · 只读';box.append(status);
  const buttons=[];let pending=false;
  const toggle=document.createElement('button');toggle.type='button';toggle.textContent='人工标记';toggle.setAttribute('aria-expanded','false');toggle.style.cssText='font:13px system-ui;padding:5px 8px;color:#142338;background:#fff;border:1px solid #aab8c8;border-radius:3px;cursor:pointer';
  const palette=document.createElement('div');palette.hidden=true;palette.style.cssText='flex-basis:100%;';
  toggle.onclick=ev=>{ev.preventDefault();ev.stopImmediatePropagation();if(!ev.isTrusted||pending||state.state!=='recording'||!valid())return;palette.hidden=!palette.hidden;toggle.setAttribute('aria-expanded',String(!palette.hidden));};box.append(toggle);
  for(const [kind,label] of [['trigger','弹窗'],['search','搜索入口'],['upload','上传'],['results','结果区'],['image','图片'],['detail','详情'],['pagination','翻页'],['filter','筛选'],['pause',state.paused?'继续录制':'暂停录制'],['stop','结束录制']]){
   const button=document.createElement('button');button.type='button';button.textContent=label;button.style.cssText='font:13px system-ui;padding:5px 8px;color:#142338;background:#fff;border:1px solid #aab8c8;border-radius:3px;cursor:pointer';buttons.push(button);(kind==='stop'||kind==='pause'?box:palette).append(button);
   if(kind==='pause')updateToolbar=()=>{button.textContent=state.paused?'继续录制':'暂停录制';status.textContent=state.paused?'镜搜：已暂停 · 只读':'镜搜：录制中 · 只读';};
   button.onclick=async ev=>{ev.preventDefault();ev.stopImmediatePropagation();if(!ev.isTrusted||pending||state.state!=='recording'||!valid()||scoped&&state.paused&&kind!=='pause'&&kind!=='stop')return;pending=true;toggle.disabled=true;buttons.forEach(b=>b.disabled=true);const command=kind==='pause'?(state.paused?'resume':'pause'):kind;status.textContent=kind==='stop'?'正在结束…':kind==='pause'?'正在切换录制状态…':'请在网页点选对应控件，Esc 取消';
    try{const r=await chrome.runtime.sendMessage({type:scoped?'jingsouScopedActionControl':'jingsouActionChainControl',token,kind:command});if(kind==='pause')button.textContent=state.paused?'继续录制':'暂停录制';status.textContent=r?.ok?(kind==='stop'?'记录已结束':state.paused?'镜搜：已暂停 · 只读':kind==='pause'?'镜搜：录制中 · 只读':'已标记，继续录制'):'未确认：'+String(r?.error||'学习台未响应').slice(0,100);}
    catch{status.textContent='学习台未响应，请返回学习台核对';}finally{pending=false;toggle.disabled=false;buttons.forEach(b=>b.disabled=false);}
   };
  }
  box.append(palette);shadow.append(box);
 }
 const names=['click','change','submit','scroll'],duration=chain?Math.max(1,Math.min(120000,Number(remaining)||1)):120000,deadline=Date.now()+duration;let timer,watch,lastScroll=0,lastRoute=location.href,lastStructure='',lastScan=0,lastSignals=signals(),lastResultContent=null;const scanShadows=()=>{if(!scoped)return;const queue=[document];let budget=1500;while(queue.length&&budget>0){const root=queue.shift();for(const node of root.querySelectorAll('*')){if(--budget<0)break;const sr=node.shadowRoot;if(!sr||sr.querySelector('input[type=password]'))continue;if(!shadowRoots.has(sr)&&shadowRoots.size<32){shadowRoots.add(sr);for(const name of names)sr.addEventListener(name,record,true);}if(shadowRoots.has(sr))queue.push(sr);}}};
 state.finish=reason=>{if(state.state!=='recording')return;state.state=reason;for(const n of names)document.removeEventListener(n,record,true);for(const sr of shadowRoots)for(const n of names)sr.removeEventListener(n,record,true);shadowRoots.clear();window.removeEventListener('pagehide',leave,true);clearTimeout(timer);clearInterval(watch);mark.remove();emit(reason,state.events.length);};
 const leave=ev=>{if(chain&&ev?.type==='pagehide'&&!ev.isTrusted)return;if(!chain)state.events.length=0;state.finish(chain&&ev?.type==='pagehide'?'navigation':'context-changed');};
 const append=(kind,selector,control=null)=>{if(state.state!=='recording')return;const row={kind,selector,signals:kind==='pause-gap'?{modal:false,busy:false,alert:false}:signals(),...(scoped&&control?{control}: {})};state.events.push(row);emit('event',state.events.length,row);if(state.events.length>=64)state.finish('limit');};
 // A route marker carries no address. Structural samples are candidates, not content.
 state.setPaused=paused=>{if(state.state!=='recording'||!state.chain||state.paused===paused)return;append('pause-gap',null);state.paused=paused;if(updateToolbar)updateToolbar();else if(scoped)mark.textContent=paused?'镜搜：已暂停 · 只读':'镜搜：只读操作记录中（最多2分钟）';lastRoute=location.href;lastStructure='';lastScan=0;lastResultContent=null;lastScroll=0;lastSignals=paused?{modal:false,busy:false,alert:false}:signals();};
 const route=()=>{if(chain&&!state.paused&&location.href!==lastRoute){lastRoute=location.href;lastStructure='';append('route',null);}};
 const structure=()=>{if(!chain||state.paused||state.state!=='recording'||!valid()||Date.now()-lastScan<500)return;lastScan=Date.now();route();const visible=e=>e.getClientRects().length>0&&!e.closest('[hidden],[inert],[aria-hidden=true],nav,header,footer,aside')&&getComputedStyle(e).visibility==='visible';const rows=[];for(const [kind,query] of [['search-control','input[type=search],input[name=q],input[name=query]'],['upload-control','input[type=file]'],['next-control','a[rel=next]'],['image-candidate','main img,article img']]){const nodes=[...document.querySelectorAll(query)].slice(0,40).filter(visible);if(nodes.length===1){const sel=selector(nodes[0]);if(sel)rows.push([kind,sel]);}}const visibleScope=e=>{if(!visible(e))return false;for(let r=e.getRootNode();r!==document;r=r.host?.getRootNode()){if(!r?.host||!visible(r.host)||r.host.closest('form,[contenteditable]:not([contenteditable=false])')||r.querySelector('input[type=password]'))return false;}return true;};const parents=[];for(const root of [document,...(scoped?shadowRoots:[])]){if(root.querySelector('input[type=password]')||root!==document&&!visibleScope(root.host))continue;for(const parent of root.querySelectorAll('main,section,ul,ol,div')){if(parents.length>=400)break;parents.push(parent);}if(parents.length>=400)break;}let groups=0;const resultContent=[];for(const parent of parents){if(!visibleScope(parent)||parent.closest('form'))continue;const children=[...parent.children];if(children.length<2||children.length>200||!children.every(e=>e.localName===children[0].localName&&visible(e)&&e.querySelector('a[href]')))continue;const imageCounts=children.map(c=>c.querySelectorAll('img').length),withImages=imageCounts.every(n=>n===1),withoutImages=imageCounts.every(n=>n===0);if(!withImages&&!withoutImages)continue;const sel=selector(parent),card=selector(children[0]);if(!sel||!card)continue;const first=children[0],link=first.querySelector('a[href]'),title=first.querySelector('h2,h3,h4,[role=heading]')||link,cover=first.querySelector('img');const fields=[['result-title',title],['result-link',link],...(withImages?[['result-cover',cover]]:[])].map(([kind,node])=>[kind,selector(node)]);if(!fields.every(([,path])=>path?.startsWith(card+' > '))||!children.every(c=>c.querySelectorAll('a[href]').length===1&&fields.every(([kind,path])=>{const matches=c.querySelectorAll(':scope'+path.slice(card.length));return matches.length===1&&visible(matches[0])&&(kind==='result-link'?matches[0].matches('a[href]'):kind==='result-cover'?matches[0].matches('img'):true);})))continue;rows.push(['result-container',sel],['result-card',card],...fields,...(withoutImages?[['result-no-cover',null]]:[]));if(scoped)resultContent.push(children.map(c=>c.querySelector('a[href]')?.href||'').join('\n'));if(++groups>=3)break;}for(const e of [...document.querySelectorAll('iframe')].slice(0,4).filter(visible)){const sel=selector(e);if(sel)rows.push(['unsupported',sel]);}if(scoped&&resultContent.length){const value=JSON.stringify(resultContent);if(lastResultContent!==null&&lastResultContent!==value)append('result-changed',null);lastResultContent=value;}const signature=JSON.stringify(rows);if(signature===lastStructure)return;lastStructure=signature;for(const [kind,sel] of rows)append(kind,sel);};
 const observeSignals=()=>{if(!chain||state.paused||state.state!=='recording')return;const current=signals();for(const [key,on,off] of [['modal','modal-opened','modal-closed'],['busy','busy-started','busy-ended'],['alert','alert-present','alert-cleared']])if(current[key]!==lastSignals[key])append(current[key]?on:off,null);lastSignals=current;};
 function record(ev){if(!valid()){leave();return;}if(Date.now()>=deadline){state.finish('expired');return;}if(!ev.isTrusted||state.paused||state.state!=='recording'||ev.target===mark||mark.contains(ev.target)||ev.target?.closest?.('[data-jingsou-feature-picker]'))return;route();observeSignals();if(scoped&&seenEvents.has(ev))return;if(scoped)seenEvents.add(ev);if(chain&&!scoped&&ev.composedPath?.().some(x=>x instanceof ShadowRoot)){const sel=selector(ev.target);if(sel)append('unsupported',sel);return;}
  let e=scoped?(ev.composedPath?.()[0]||ev.target):ev.target,kind;if(scoped&&e?.getRootNode?.().querySelector?.('input[type=password]'))return;if(ev.type==='scroll'){if(Date.now()-lastScroll<700)return;lastScroll=Date.now();e=e===document?document.scrollingElement:e;kind='scroll';}
  else if(ev.type==='submit'){kind='submit';}
  else if(ev.type==='change'){if(!e?.matches)return;if(e.matches('input[type=file]'))kind='file';else if(e.matches('select,input[type=checkbox],input[type=radio]'))kind=chain?(e.matches('select:not([multiple])')?'select-choice':e.matches('input[type=checkbox]')?'check-choice':'unsupported'):'choice';else if(e.matches('input[type=search],input[type=text]')||(!chain&&e.matches('textarea'))||chain&&e.matches('input:not([type])'))kind='field';else kind='unsupported';}
  else {e=e?.closest?.('button,a[href],input[type=button],input[type=submit],[role=button]');if(!e)return;kind=e.matches('button[type=submit],input[type=submit],button:not([type])')&&e.form?'submit-trigger':e.matches('a[rel~=next]')||chain&&/^(?:next(?: page)?|load more|下一页|下一頁|加载更多|載入更多)$/i.test((e.getAttribute('aria-label')||'').trim())?'pagination':chain&&e.matches('a[href][download]')?'download-link':e.matches('a[href]')?'link':chain&&e.matches('button[type=button]')?'open-trigger':'click';}
  if(!e?.matches||e.closest('[contenteditable]:not([contenteditable=false]),[hidden],[inert]')||e.matches('input[type=password],input[type=hidden]'))return;
  // Root scroll is represented structurally, without CSS or page coordinates.
  const sel=kind==='scroll'&&(e===document.body||e===document.documentElement)?null:selector(e);if(!sel&&!(kind==='scroll'&&(e===document.body||e===document.documentElement)))return;
  if(chain&&e.getAttribute&&/(?:password|secret|token|email|phone|credit|payment|account|login|csrf)/i.test([e.getAttribute('name'),e.getAttribute('autocomplete'),e.getAttribute('id')].filter(Boolean).join(' ')))return;
  const row={kind,selector:sel,signals:signals()};if(kind==='scroll'&&JSON.stringify(state.events.at(-1))===JSON.stringify(row))return;
  const control=scoped&&sel?{tag:e.localName,type:e.matches('input,button')?e.type:null,role:['button','link','searchbox','textbox','checkbox','radio','combobox'].includes(e.getAttribute('role'))?e.getAttribute('role'):null}:null;append(kind,sel,control);
 }
 document.documentElement.append(mark);for(const n of names)document.addEventListener(n,record,true);window.addEventListener('pagehide',leave,true);timer=setTimeout(()=>state.finish('expired'),duration);watch=setInterval(()=>{if(!valid())leave();else{scanShadows();observeSignals();structure();}},100);scanShadows();if(state.paused)append('pause-gap',null);else{lastSignals=signals();structure();}return {version:1,state:'recording',...(scoped?{paused:state.paused}:{})};
}

const api={readSearchOperationId,verifyNextPageLink,openWorkflowSearchDetails,inspectLearningContexts,inspectPublisherImageDeclaration,observeActionTrace,LEARN_UPLOAD_KEY,LEARN_UPLOAD_LIMIT,uploadIntentList,readUploadIntent,withLearnerUploadIntent,acknowledgeLearnerUploadIntent,LEARN_PAUSED_KEY,LEARN_PAUSED_TTL,LEARN_PAUSED_LIMIT,pausedLearnerDraft,pausedDraftList,updatePausedDraft,LEARN_DRAFT_KEY,LEARN_DRAFT_TTL,draftLabels,draftUrlHash,learnerDraft,draftList,storeLearnerDraft,LEARN_PAGE_CHAIN_KEY,LEARN_PAGE_CHAIN_LIMIT,LEARN_PAGE_CHAIN_TTL,pageObservation,pageChainList,pageChainEvidence,PAGE_CHAIN_EVIDENCE_LIMIT,readPageChainEvidence,storePageObservation,validatePageTransition,PAGE_TRANSITION_REQUIREMENTS,PAGE_FEATURE_GROUPS,observePageRevision,observePageFeatures,markPageFeature,inspectWorkflowControls,workflowControlReceipt,discoverSearchForms,navigateBound,waitNavigationBound,submitWorkflowGetForm,executeWorkflowGetForm,customUploadInput,executeUploadBound,uploadFlowStep,executeUploadFlow,readPublicOperationId,captureUploadResultBaseline,executeUploadNavigationBound,executeBound,diagnose,metadataFields,verifyExtraction,pickCandidate,rule,validateSelectors,pageUrls,learnNumericPagination,learnVerifiedSearchTemplate,recoverStableExtraction,collectBoundScroll,scrollBoundStep,extract,extractScrolling,merge,learn,verify,discover};if(typeof module==='object')module.exports=api;else root.ResourceCollector=api;
})(globalThis);
