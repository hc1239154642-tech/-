/* P02: fixed provider API contracts. No persistence of credentials or input bytes. */
(function(root){'use strict';
const C=typeof module==='object'&&module.exports?require('./contracts.js'):root.V4ContractsN;
const E=typeof module==='object'&&module.exports?require('../research/v4-visual-lab/expansion.js'):root.V4Expansion;
const providers=Object.freeze({adobe:Object.freeze({id:'v4-adobe-stock-api',origin:'https://stock.adobe.io',name:'Adobe Stock'}),vision:Object.freeze({id:'v4-google-cloud-vision',origin:'https://vision.googleapis.com',name:'Google Cloud Vision'}),shutterstock:Object.freeze({id:'v4-shutterstock-api',origin:'https://api.shutterstock.com',name:'Shutterstock'})});
function get(k){if(!Object.hasOwn(providers,k))throw Error('未知 API');return providers[k];}
function secret(v){if(typeof v!=='string'||v.length<8||v.length>4096||!/^[A-Za-z0-9._~+\/=\-]+$/.test(v))throw Error('凭据格式无效');return v;}
function adobeResults(d){if(!d||d.error||d.error_code||!Array.isArray(d.files)||d.files.length>100)throw Error('Adobe 回执无效');return d.files.map(x=>{const id=typeof x.id==='number'&&Number.isSafeInteger(x.id)?String(x.id):x.id;if(typeof id!=='string'||!/^\d{1,32}$/.test(id)||!E.safeUrl(x.thumbnail_url)||!new URL(x.thumbnail_url).hostname.endsWith('.ftcdn.net'))throw Error('Adobe 预览证据无效');if(x.media_type_id!==1&&x.media_type_id!==2&&x.media_type_id!==3)throw Error('不支持的素材类型');const s=x.details_url||'';if(s&&(!E.safeUrl(s)||new URL(s).hostname!=='stock.adobe.com'))throw Error('Adobe 来源无效');return {imageUrl:x.thumbnail_url,sourceUrl:s,kind:'similar',assetId:id};});}
function request(k,bytes,mime,credential,consent){const p=get(k);C.validateImage(bytes,mime,consent);const data=k==='adobe'?null:C.base64(bytes);const token=secret(credential);const headers={};let url,body;if(k==='adobe'){url=p.origin+'/Rest/Media/1/Search/Files';const u=new URL(url);u.searchParams.set('locale','en_US');u.searchParams.set('search_parameters[limit]','50');for(const s of ['id','thumbnail_url','details_url','media_type_id'])u.searchParams.append('result_columns[]',s);for(const s of ['photo','illustration','vector'])u.searchParams.set('search_parameters[filters][content_type:'+s+']','1');for(const s of ['video','template','3d'])u.searchParams.set('search_parameters[filters][content_type:'+s+']','0');url=u.href;headers['x-api-key']=token;headers['X-Product']='JingSou/4.0';body=new FormData();body.set('search_parameters[similar_image]','1');body.set('similar_image',new Blob([bytes],{type:mime}),mime==='image/png'?'reference.png':'reference.jpg');}else{headers['Content-Type']='application/json';if(k==='vision'){url=p.origin+'/v1/images:annotate';headers['x-goog-api-key']=token;body=JSON.stringify({requests:[{image:{content:data},features:[{type:'WEB_DETECTION',maxResults:50}]}]});}else{url=p.origin+'/v2/cv/images';headers.Authorization='Bearer '+token;body=JSON.stringify({base64_image:data});}}return {url,method:'POST',headers,body};}
const MAX_RESPONSE_BYTES=2*1024*1024;
const paths=Object.freeze({adobe:Object.freeze({POST:'/Rest/Media/1/Search/Files'}),vision:Object.freeze({POST:'/v1/images:annotate'}),shutterstock:Object.freeze({POST:'/v2/cv/images',GET:'/v2/cv/similar/images'})});
function assertResponseType(r){const type=String(r?.headers?.get?.('content-type')||'').trim();if(!/^application\/(?:json|[a-z0-9.+-]+\+json)(?:\s*;|$)/i.test(type))throw Error('供应商响应 Content-Type 不是 JSON');const length=r.headers?.get?.('content-length');if(length!==null&&length!==undefined){if(!/^\d+$/.test(String(length)))throw Error('供应商响应长度声明无效');if(Number(length)>MAX_RESPONSE_BYTES)throw Error('响应超过 2 MiB');}}
function assertResponseRoute(r,expectedUrl){if(!r?.url)return;let actual,expected;try{actual=new URL(r.url);expected=new URL(expectedUrl);}catch{throw Error('供应商响应地址无效');}if(actual.origin!==expected.origin||actual.pathname!==expected.pathname||actual.search!==expected.search||actual.username||actual.password||actual.hash||actual.protocol!=='https:')throw Error('供应商响应发生非预期跨域或路径跳转');}
async function cancelAndReject(r,error){try{await r?.body?.cancel();}catch{}throw error;}
async function readResponse(r,{expectedUrl=null,onRead=null}={}){if(!r||!Number.isInteger(r.status)||typeof r.ok!=='boolean')throw Error('供应商响应对象无效');if(!r.ok)return cancelAndReject(r,Error('供应商 HTTP '+r.status));try{assertResponseType(r);if(expectedUrl)assertResponseRoute(r,expectedUrl);}catch(e){return cancelAndReject(r,e);}if(!r.body||typeof r.body.getReader!=='function')throw Error('无法读取受限响应');const reader=r.body.getReader();let n=0;const chunks=[];try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>MAX_RESPONSE_BYTES)throw Error('响应超过 2 MiB');chunks.push(value);}}finally{try{await reader.cancel()}catch{} reader.releaseLock();}if(typeof onRead==='function')await onRead(n);const bytes=new Uint8Array(n);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw Error('供应商响应不是有效 JSON');}}
function exactObjectKeys(value,keys){return Boolean(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===keys.slice().sort().join(','));}
function exactQuery(url,expected){const actual=[...url.searchParams.entries()].sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1])),want=expected.slice().sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1]));if(JSON.stringify(actual)!==JSON.stringify(want))throw Error('供应商请求参数不符合固定契约');}
function base64Body(value){return typeof value==='string'&&value.length>0&&value.length<=Math.ceil(C.MAX*4/3)+4&&/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value);}
function assertRequestRoute(kind,r){
 const p=get(kind),u=new URL(r.url),allowed=paths[kind]?.[r.method];
 if(!allowed||u.origin!==p.origin||u.pathname!==allowed||u.username||u.password||u.hash||u.protocol!=='https:')throw Error('供应商请求路由不在固定契约内');
 if(kind==='adobe'){
  if(r.method!=='POST')throw Error('Adobe 仅允许固定 POST');
  const expected=[['locale','en_US'],['search_parameters[limit]','50'],...['id','thumbnail_url','details_url','media_type_id'].map(x=>['result_columns[]',x]),...['photo','illustration','vector'].map(x=>['search_parameters[filters][content_type:'+x+']','1']),...['video','template','3d'].map(x=>['search_parameters[filters][content_type:'+x+']','0'])];exactQuery(u,expected);
  if(typeof FormData==='undefined'||!(r.body instanceof FormData)||[...r.body.keys()].sort().join(',')!=='search_parameters[similar_image],similar_image'||r.body.get('search_parameters[similar_image]')!=='1')throw Error('Adobe multipart 正文不符合固定契约');
  const file=r.body.get('similar_image');if(!file||!Number.isInteger(file.size)||file.size<8||file.size>C.MAX||!['image/png','image/jpeg'].includes(file.type))throw Error('Adobe 图片正文无效');
 }else if(kind==='vision'){
  if(r.method!=='POST'||u.search)throw Error('Cloud Vision 仅允许固定 POST 路由');let body;try{body=JSON.parse(r.body);}catch{throw Error('Cloud Vision JSON 正文无效');}
  if(!exactObjectKeys(body,['requests'])||!Array.isArray(body.requests)||body.requests.length!==1||!exactObjectKeys(body.requests[0],['image','features'])||!exactObjectKeys(body.requests[0].image,['content'])||!base64Body(body.requests[0].image.content)||!Array.isArray(body.requests[0].features)||body.requests[0].features.length!==1||!exactObjectKeys(body.requests[0].features[0],['type','maxResults'])||body.requests[0].features[0].type!=='WEB_DETECTION'||body.requests[0].features[0].maxResults!==50)throw Error('Cloud Vision 请求字段不符合固定契约');
 }else if(r.method==='POST'){
  if(u.search)throw Error('Shutterstock 上传不得附加查询参数');let body;try{body=JSON.parse(r.body);}catch{throw Error('Shutterstock 上传 JSON 正文无效');}
  if(!exactObjectKeys(body,['base64_image'])||!base64Body(body.base64_image))throw Error('Shutterstock 上传字段不符合固定契约');
 }else if(r.method==='GET'){
  exactQuery(u,[['asset_id',u.searchParams.get('asset_id')||''],['safe','true'],['per_page','100']]);
  if(!/^U[A-Za-z0-9_-]{1,128}$/.test(u.searchParams.get('asset_id')||''))throw Error('Shutterstock 上传回执 ID 无效');
  if(r.body!==undefined&&r.body!==null)throw Error('Shutterstock GET 不得携带正文');
 }else throw Error('Shutterstock 请求方法不符合固定契约');
 return u;
}
async function run({kind,bytes,mime,credential,consent,signal,onAudit},fetcher){
 const p=get(kind),first=request(kind,bytes,mime,credential,consent);
 if(typeof fetcher!=='function')throw Error('无网络客户端');
 let lastRoute=null,lastResponseStatus=null,lastResponseContentType='',lastResponseBytes=null,failedAudit=false;
 const errorCode=error=>{
  const message=String(error?.message||'');
  const http=message.match(/^供应商 HTTP (\d{3})$/);
  if(http){const n=Number(http[1]);if([400,401,403,404,413,429].includes(n))return `HTTP_${n}`;if(n>=400&&n<500)return 'HTTP_4XX';if(n>=500&&n<600)return 'HTTP_5XX';if(n>=100&&n<400)return 'HTTP_OTHER';return 'INVALID_RESPONSE';}
  if(signal?.aborted||message.includes('已取消'))return 'ABORTED';
  if(message.includes('路由')||message.includes('跳转'))return 'INVALID_ROUTE';
  return 'INVALID_RESPONSE';
 };
 async function emit(event){
  if(typeof onAudit!=='function')return;
  await onAudit({provider:p.id,...event});
 }
 async function send(r){
  if(signal?.aborted){failedAudit=true;await emit({stage:'CANCELLED',method:r.method,origin:null,path:null,httpStatus:null,contentType:'',responseBytes:null,errorCode:'ABORTED'});throw Error('已取消');}
  const u=assertRequestRoute(kind,r);lastRoute=u;
  await emit({stage:'REQUEST_STARTED',method:r.method,origin:u.origin,path:u.pathname,httpStatus:null,contentType:'',responseBytes:null,errorCode:null});
  let response;
  try{
   response=await fetcher(u.href,{method:r.method,headers:r.headers,body:r.body,signal,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
  }catch(error){
   failedAudit=true;await emit({stage:'REQUEST_FAILED',method:r.method,origin:u.origin,path:u.pathname,httpStatus:null,contentType:'',responseBytes:null,errorCode:signal?.aborted?'ABORTED':'NETWORK_ERROR'});
   throw error;
  }
  const contentType=String(response?.headers?.get?.('content-type')||'').slice(0,120);
  const rawLength=response?.headers?.get?.('content-length');
  const declared=rawLength!==null&&rawLength!==undefined&&/^\d+$/.test(String(rawLength))?Number(rawLength):null;
  lastResponseStatus=Number.isInteger(response?.status)?response.status:null;lastResponseContentType=contentType;lastResponseBytes=declared!==null&&declared<=MAX_RESPONSE_BYTES?declared:null;await emit({stage:'RESPONSE_RECEIVED',method:r.method,origin:u.origin,path:u.pathname,httpStatus:lastResponseStatus,contentType,responseBytes:lastResponseBytes,errorCode:null});
  let actualBytes=null;
  try{
   const data=await readResponse(response,{expectedUrl:u.href,onRead:n=>{actualBytes=n;}});
   lastResponseBytes=actualBytes;await emit({stage:'RESPONSE_VALIDATED',method:r.method,origin:u.origin,path:u.pathname,httpStatus:response.status,contentType,responseBytes:actualBytes,errorCode:null});
   return data;
  }catch(error){
   failedAudit=true;await emit({stage:'REQUEST_FAILED',method:r.method,origin:u.origin,path:u.pathname,httpStatus:response.status,contentType,responseBytes:actualBytes,errorCode:errorCode(error)});
   throw error;
  }
 }
 try{
  let data=await send(first);
  if(kind==='shutterstock'){
   const next=C.similar(data);
   data=await send({url:next.url,method:'GET',headers:{Authorization:'Bearer '+secret(credential)}});
  }
  const rows=kind==='adobe'?adobeResults(data):kind==='vision'?E.parseVision(data):C.results(data,E.safeUrl);
  await emit({stage:'RESULTS_PARSED',method:null,origin:lastRoute?.origin||null,path:lastRoute?.pathname||null,httpStatus:lastResponseStatus,contentType:lastResponseContentType,responseBytes:lastResponseBytes,resultCount:rows.length,errorCode:null});
  return rows.map(x=>({provider:p.id,imageUrl:x.imageUrl,sourceUrl:x.sourceUrl||'',kind:x.kind,assetId:x.assetId||'',verification:'UNVERIFIED',license:'UNKNOWN'}));
 }catch(error){
  if(typeof onAudit==='function'&&!failedAudit){
   try{await emit({stage:'REQUEST_FAILED',method:null,origin:lastRoute?.origin||null,path:lastRoute?.pathname||null,httpStatus:lastResponseStatus,contentType:lastResponseContentType,responseBytes:lastResponseBytes,errorCode:errorCode(error)});failedAudit=true;}catch{}
  }
  throw error;
 }
}
const api={providers,get,request,adobeResults,run,readResponse,assertRequestRoute,assertResponseRoute,assertResponseType,MAX_RESPONSE_BYTES};if(typeof module==='object'&&module.exports)module.exports=api;else root.V4LiveAPI=api;
})(globalThis);
