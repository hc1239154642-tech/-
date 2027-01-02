/* JingSou single management registry: 105 formal engines + 40 review-only candidates. */
(function(root){
'use strict';
const EXPECTED={formal:105,sourceCandidates:50,excludedResearch:10,pending:40,total:145};
const EXCLUDED_IDS=Object.freeze([
 'v4-google-cloud-vision','v4-cloudinary','v4-adobe-stock-api','v4-shutterstock-api',
 'v4-chatgpt','v4-gemini','v4-perplexity','v4-claude','v4-copilot','v4-naver-smartlens'
]);
const PENDING_CATEGORY_BY_ID=Object.freeze({
  "v4-copyseeker": "reverse",
  "v4-kagi": "reverse",
  "v4-unsplash": "reverse",
  "v4-adobe-stock": "reverse",
  "v4-shutterstock": "reverse",
  "v4-pixta": "reverse",
  "v4-alamy": "reverse",
  "v4-freepik": "reverse",
  "v4-360-visual": "reverse",
  "v4-getty": "reverse",
  "v4-istock": "reverse",
  "v4-depositphotos": "reverse",
  "v4-dreamstime": "keyword",
  "v4-123rf": "reverse",
  "v4-stocksy": "reverse",
  "v4-pond5": "reverse",
  "v4-vcg": "reverse",
  "v4-icons8": "reverse",
  "v4-ikea": "keyword",
  "v4-wildberries": "keyword",
  "v4-graphic-image-park": "reverse",
  "v4-au-design": "reverse",
  "v4-nz-trademark": "reverse",
  "v4-wipo-brand": "reverse",
  "v4-tmview": "reverse",
  "v4-picdetective": "reverse",
  "v4-rimg": "reverse",
  "v4-reversely": "reverse",
  "v4-imagereverse": "reverse",
  "v4-duplichecker": "reverse",
  "v4-reverly": "reverse",
  "v4-alibaba": "keyword",
  "v4-etsy": "keyword",
  "v4-ebay": "keyword",
  "v4-aliexpress": "keyword",
  "v4-taobao": "keyword",
  "v4-1688": "keyword",
  "v4-amazon": "keyword",
  "v4-aliprice": "keyword",
  "v4-searchbyimage": "keyword"
});
function uniqueIds(rows,label){
 const seen=new Set();
 for(const row of rows){
  if(!row||typeof row.id!=='string'||!row.id.trim())throw Error(label+' 存在无效 ID');
  if(seen.has(row.id))throw Error(label+' 存在重复 ID：'+row.id);
  seen.add(row.id);
 }
 return seen;
}
function build(formalCatalog,candidateCatalog){
 if(!Array.isArray(formalCatalog)||!Array.isArray(candidateCatalog))throw Error('统一引擎目录依赖未加载');
 if(formalCatalog.length!==EXPECTED.formal)throw Error('正式引擎数量异常：'+formalCatalog.length);
 if(candidateCatalog.length!==EXPECTED.sourceCandidates)throw Error('研究候选数量异常：'+candidateCatalog.length);
 const formalIds=uniqueIds(formalCatalog,'正式目录');
 const candidateIds=uniqueIds(candidateCatalog,'候选目录');
 if(candidateCatalog.some(row=>!['reverse','product','api','semantic','manual','stock','design'].includes(row?.kind)))
  throw Error('候选类型未映射');
 for(const id of formalIds)if(candidateIds.has(id))throw Error('正式引擎与候选 ID 冲突：'+id);
 const excluded=candidateCatalog.filter(row=>EXCLUDED_IDS.includes(row.id));
 if(excluded.length!==EXPECTED.excludedResearch||EXCLUDED_IDS.some(id=>!candidateIds.has(id)))throw Error('10 个研究专用项的排除清单不完整');
 if(excluded.some(row=>!['api','semantic'].includes(row.kind)&&row.id!=='v4-naver-smartlens'))throw Error('研究专用项分类不匹配');
 const pendingSource=candidateCatalog.filter(row=>!EXCLUDED_IDS.includes(row.id));
 if(pendingSource.length!==EXPECTED.pending)throw Error('普通候选数量异常：'+pendingSource.length);
 const formal=formalCatalog.map(row=>Object.freeze({...row,registryClass:'formal',registryStatus:'formal',executable:true}));
 const pending=pendingSource.map(row=>{
  const category=PENDING_CATEGORY_BY_ID[row.id];
  if(!category)throw Error('候选 ID 未纳入 A1 两分类迁移矩阵：'+row.id);
  if(!['reverse','keyword'].includes(category))throw Error('候选业务分类非法：'+row.id);
  return Object.freeze({...row,category,groupPath:category==='reverse'?'候选 | 反向识图':'候选 | 关键词',registryClass:'candidate',registryStatus:'pending-review',executable:false,enabled:false,hostVerified:false,collectionVerified:false,verificationState:'NOT_VERIFIED'});
 });
 if(pending.length!==EXPECTED.pending||pending.filter(row=>row.category==='reverse').length!==28||pending.filter(row=>row.category==='keyword').length!==12)
  throw Error('A1 候选分类数量与统一目录不一致');
 const managementCatalog=Object.freeze([...formal,...pending]);
 if(managementCatalog.length!==EXPECTED.total)throw Error('统一管理目录数量异常');
 uniqueIds(managementCatalog,'统一管理目录');
 const byCategory={reverse:0,keyword:0};
 for(const row of managementCatalog){
  if(!['reverse','keyword'].includes(row.category))throw Error('统一目录出现第三种业务分类：'+row.id+':'+row.category);
  byCategory[row.category]++;
 }
 if(byCategory.reverse!==73||byCategory.keyword!==72)throw Error('统一目录两分类总数异常：'+JSON.stringify(byCategory));
 const byId=new Map(managementCatalog.map(row=>[row.id,row]));
 const excludedResearch=Object.freeze(excluded.map(row=>Object.freeze({...row,registryClass:'research-only',registryStatus:'research-only',executable:false})));
 const summary=Object.freeze({total:managementCatalog.length,formal:formal.length,pending:pending.length,researchOnly:excludedResearch.length,sourceCandidates:candidateCatalog.length,byCategory:Object.freeze(byCategory)});
 return Object.freeze({
  schema:'jingsou-engine-registry-1',
  managementCatalog,
  formalCatalog:Object.freeze(formal),
  pendingCandidates:Object.freeze(pending),
  excludedResearch,
  summary,
  build,
  get(id){return byId.get(id)||null;},
  isCandidate(id){return byId.get(id)?.registryStatus==='pending-review';},
  isDeleted(id,hiddenKeys){const keys=hiddenKeys instanceof Set?hiddenKeys:new Set(Array.isArray(hiddenKeys)?hiddenKeys:[]);return byId.has(id)&&keys.has('deleted:'+id);},
  isExecutable(id){return byId.get(id)?.registryStatus==='formal'&&byId.get(id)?.executable===true;}
 });
}
const formal=typeof ENGINE_CATALOG!=='undefined'?ENGINE_CATALOG:null;
if(!root.V4VisualCandidates||!root.V4Expansion||!root.V4CandidatesN||typeof root.V4CandidatesN.catalog!=='function')throw Error('候选目录脚本顺序错误');
const candidates=root.V4CandidatesN.catalog(root.V4VisualCandidates,root.V4Expansion);
root.JingSouEngineRegistry=build(formal,candidates);
})(globalThis);
