/* JingSou single management registry: 104 formal engines + 40 review-only candidates. */
(function(root){
'use strict';
const EXPECTED={formal:104,sourceCandidates:50,excludedResearch:10,pending:40,total:144};
const EXCLUDED_IDS=Object.freeze([
 'v4-google-cloud-vision','v4-cloudinary','v4-adobe-stock-api','v4-shutterstock-api',
 'v4-chatgpt','v4-gemini','v4-perplexity','v4-claude','v4-copilot','v4-naver-smartlens'
]);
const CATEGORY_MAP=Object.freeze({reverse:'reverse',stock:'design',product:'keyword',design:'design'});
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
 for(const id of formalIds)if(candidateIds.has(id))throw Error('正式引擎与候选 ID 冲突：'+id);
 const excluded=candidateCatalog.filter(row=>EXCLUDED_IDS.includes(row.id));
 if(excluded.length!==EXPECTED.excludedResearch||EXCLUDED_IDS.some(id=>!candidateIds.has(id)))throw Error('10 个研究专用项的排除清单不完整');
 if(excluded.some(row=>!['api','semantic'].includes(row.kind)&&row.id!=='v4-naver-smartlens'))throw Error('研究专用项分类不匹配');
 const pendingSource=candidateCatalog.filter(row=>!EXCLUDED_IDS.includes(row.id));
 if(pendingSource.length!==EXPECTED.pending)throw Error('普通候选数量异常：'+pendingSource.length);
 const formal=formalCatalog.map(row=>Object.freeze({...row,registryClass:'formal',registryStatus:'formal',executable:true}));
 const pending=pendingSource.map(row=>{
  const category=CATEGORY_MAP[row.kind];
  if(!category)throw Error('候选类型未映射：'+row.kind);
  return Object.freeze({...row,category,registryClass:'candidate',registryStatus:'pending-review',executable:false,enabled:false,hostVerified:false,collectionVerified:false,verificationState:'NOT_VERIFIED'});
 });
 const managementCatalog=Object.freeze([...formal,...pending]);
 if(managementCatalog.length!==EXPECTED.total)throw Error('统一管理目录数量异常');
 uniqueIds(managementCatalog,'统一管理目录');
 const byCategory={reverse:0,keyword:0,design:0};
 for(const row of managementCatalog)byCategory[row.category]=(byCategory[row.category]||0)+1;
 const excludedResearch=Object.freeze(excluded.map(row=>Object.freeze({...row,registryClass:'research-only',registryStatus:'research-only',executable:false})));
 // Research-only API candidates share the same canonical IDs and lookup surface,
 // but remain outside the 144 executable/search-management count until separately approved.
 const byId=new Map([...managementCatalog,...excludedResearch].map(row=>[row.id,row]));
 const apiGovernanceCandidates=Object.freeze(excludedResearch.filter(row=>row.kind==='api'));
 const summary=Object.freeze({total:managementCatalog.length,formal:formal.length,pending:pending.length,researchOnly:excludedResearch.length,apiGovernance:apiGovernanceCandidates.length,sourceCandidates:candidateCatalog.length,byCategory:Object.freeze(byCategory)});
 return Object.freeze({
  schema:'jingsou-engine-registry-1',
  managementCatalog,
  formalCatalog:Object.freeze(formal),
  pendingCandidates:Object.freeze(pending),
  excludedResearch,
  apiGovernanceCandidates,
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
