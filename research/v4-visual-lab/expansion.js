/* V4 isolated, non-network evidence and handoff layer. */
(function(root){'use strict';
const extra=[
 {id:'v4-360-visual',name:'360识图',kind:'reverse',region:'中国',home:'https://st.so.com/',source:'https://st.so.com/',mode:'manual',note:'官网明确上传、拖图和 Chrome 截图；不超过 2MB，不支持文字输入；仅手动交接。'},
 {id:'v4-chatgpt',name:'ChatGPT',kind:'semantic',region:'国际',home:'https://chatgpt.com/',source:'https://help.openai.com/en/articles/8555545-uploading-files-and-audio-to-chatgpt',mode:'semantic',note:'图片输入；联网检索与结果来源另验。'},
 {id:'v4-gemini',name:'Gemini',kind:'semantic',region:'国际',home:'https://gemini.google.com/',source:'https://support.google.com/gemini/answer/14903178?hl=en',mode:'semantic',note:'桌面上传；不等于反向图片索引。'},
 {id:'v4-perplexity',name:'Perplexity',kind:'semantic',region:'国际',home:'https://www.perplexity.ai/',source:'https://www.perplexity.ai/help-center/en/articles/10352901-what-is-perplexity-pro',mode:'semantic',note:'官方 Pro 文件上传；配额、图文联合搜索另验。'}
].map(x=>Object.freeze({...x,evidence:'provider-doc',enabled:false,hostVerified:false,collectionVerified:false}));
function catalog(base){const m=new Map(base.map(x=>[x.id,x]));for(const x of extra)m.set(x.id,x);return [...m.values()];}
const instructions={
 'v4-copyseeker':'在官网选择上传图片或图片 URL，人工检查来源及相似结果；不要提交保密或个人敏感图片。',
 'v4-kagi':'按官方 /reverse/upload 流程人工使用；浏览器上传及结果回读尚未验收，不自动提交。',
 'v4-unsplash':'使用官网 Visual Search 上传图片；搜索结果只用于定位，逐图核对许可。',
 'v4-adobe-stock':'使用相机入口上传自有参考图，按内容/颜色/构图查看相似素材；不自动购买。',
 'v4-shutterstock':'使用 Search by Image 相机入口；上传前遵守 5MB/4000px 限制；不得自动购买或授权。',
 'v4-pixta':'上传 JPG/PNG；遵守小于 8MB 且小于 7000×7000 的限制；订阅权限需人工确认。',
 'v4-alamy':'在 Alamy 官方 Search by Image 入口上传 JPG/PNG；官方帮助文档未公布该功能的上传文件大小上限，不自行假定 5MB。结果仅用于定位 Alamy 素材，逐图核验授权条件。',
 'v4-depositphotos':'在 Depositphotos 官方 Reverse Image Search 页面或主搜索栏相机入口上传/粘贴图片 URL；支持 JPG/PNG/WebP/BMP/TIFF、最大 10MB；结果仅代表 Depositphotos 素材库相似匹配，逐项核验账户计划与授权；不自动采集或下载。',
 'v4-freepik':'在 Magnific 官方搜索栏人工上传或拖放参考图片，按照片、矢量、插画、图标、视频、模板等类型筛选平台内视觉相似素材；这不是全网反搜，不自动采集或下载；下载与商用许可逐项核对。',
 'v4-istock':'在 iStock 官方 Search by Image 工具上传参考图，人工查看视觉相似素材；逐项核验素材授权。',
 'v4-pond5':'在 Pond5 官方 Visual Search 中上传或拖放本地图片/视频，人工查看 Pond5 库内视觉相似素材；这不是全网反搜。登录、上传限制与账户/许可边界需人工确认；镜搜不自动提交、采集或下载。',
 'v4-stocksy':'在 Stocksy 官网 Visual Search 中人工拖入自有图片或网页图片；结果仅代表 Stocksy 素材库内的视觉相似匹配，不是全网反搜；逐项核验素材授权，不自动采集或下载。',
 'v4-rimg':'RIMG 官方隐私政策确认上传图片会发送至 Google Lens、Bing Visual Search、Yandex、Lenso.ai 等第三方引擎；图片处理后短期删除但未公布精确时长，关联上传日志（文件名、IP、时间戳）保留45天；第三方引擎另适用其自身留存政策。仅由用户本人使用非保密测试图人工操作，不上传客户或个人敏感资料。',
 'v4-alibaba':'在 Alibaba.com 搜索栏选择 Upload Image，由用户本人选择非保密产品参考图；该能力用于站内商品检索，地区、登录状态和账户可用性需人工确认；镜搜不自动上传、提交、采集或下单。',
 'v4-360-visual':'拖图或通过正规入口上传，官网提示不超过 2MB；仅手动交接。',
 'v4-getty':'打开 Getty 官方 Search Guide，由用户本人核对当前账户/地区是否提供 Search by Image；若入口不可见或条件不符即停止，不自动上传、采集、加购或购买。',
 'v4-123rf':'点击相机图标进入 Search by Image，上传或拖放参考图；结果仅代表 123RF 素材库相似结果。',
 'v4-vcg':'使用 VCG 官方用图助手，上传 JPG/PNG（小于 50MB）查找相同/相似版权图；网页悬停入口需要官方扩展。',
 'v4-icons8':'打开 Icons8 官网 Search by Image，用户本人上传参考图查找 Icons8 图标/插画/照片库内相似素材；免费类别按官方要求署名，Logo/Characters 商业使用需先核对商标权利人许可；不自动采集或下载。',
 'v4-graphic-image-park':'使用日本官方图像意匠检索，选择形状/颜色/局部模式；服务公告于 2026-12-28 17:00 停止，不建设长期自动化。',
 'v4-au-design':'在 Australian Design Search 的 Images of a design 中上传设计图；结果仅为检索线索，不构成新颖性或显著性法律判断。',
 'v4-nz-trademark':'在 IPONZ Trade Mark Check 选择 Logo or image check 上传商标图；按识别特征和商品/服务类别人工筛选。',
 'v4-wipo-brand':'只允许用户本人在 WIPO 页面手动上传 JPG/PNG/WebP；WIPO 明确禁止机器人自动查询、抓取及批量下载，镜搜不得代为提交或采集。',
 'v4-tmview':'点击 TMview 相机入口上传 JPG/PNG/GIF/TIFF；遵守大于 100×100 且不超过 2MB 的限制，可人工选择局部区域。'
};
const uploadLimits=Object.freeze({
 'v4-alamy':Object.freeze({formats:Object.freeze(['jpg','png'])}),
 'v4-depositphotos':Object.freeze({maxBytes:10000000,formats:Object.freeze(['jpg','png','webp','bmp','tiff'])}),
 'v4-shutterstock':Object.freeze({maxBytes:5000000,maxWidth:4000,maxHeight:4000}),
 'v4-pixta':Object.freeze({maxBytesExclusive:8000000,maxWidthExclusive:7000,maxHeightExclusive:7000,formats:Object.freeze(['jpg','png'])}),
 'v4-360-visual':Object.freeze({maxBytes:2000000}),
 'v4-vcg':Object.freeze({maxBytesExclusive:50000000,formats:Object.freeze(['jpg','png'])}),
 'v4-tmview':Object.freeze({maxBytes:2000000,minWidthExclusive:100,minHeightExclusive:100,formats:Object.freeze(['jpg','png','gif','tiff'])})
});
function handoff(base,id){const x=catalog(base).find(x=>x.id===id);if(!x||!Object.hasOwn(instructions,id)||x.mode!=='manual')throw Error('没有人工上传交接协议');const limits=uploadLimits[id]||{};return {id:x.id,home:x.home,source:x.source,instruction:instructions[id],status:'MANUAL_ONLY',maxBytes:limits.maxBytes??null,limits};}
function prompt(id,goal,candidateRows){const rows=Array.isArray(candidateRows)?candidateRows:(root.V4CandidatesN&&root.V4VisualCandidates?root.V4CandidatesN.catalog(root.V4VisualCandidates,api):extra);if(!rows.some(x=>x.id===id&&x.kind==='semantic'&&x.mode==='semantic'))throw Error('不是语义检索候选');const g=String(goal||'景观建筑参考').trim();if(!g||g.length>200)throw Error('检索目标长度');return `请分析我手动上传的图片，围绕「${g}」提炼可见设计要素，生成中英文搜索词，并在具备联网权限时查找实际案例来源。区分观察、推断和未知；仅列可核验来源网页，不编造图片URL或作者，不识别人脸，不将AI回答当作真实图片资源。` ;}
function safeUrl(v){if(typeof v!=='string'||v.length>4096||/[\x00-\x20\x7f\\]/.test(v))return '';try{const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname.includes(':'))return '';const h=u.hostname.toLowerCase().replace(/\.$/,'');if(!h.includes('.')||/\.(?:local|internal|localhost|test|invalid|example|onion|lan|home|corp)$/.test(h)||/^\d+\.\d+\.\d+\.\d+$/.test(h))return '';return v;}catch{return '';}}
const MAX=1000;
function normalize(row){if(!row||typeof row!=='object')throw Error('记录格式');const imageUrl=safeUrl(row.imageUrl),sourceUrl=row.sourceUrl?safeUrl(row.sourceUrl):'';if(!imageUrl||row.sourceUrl&&!sourceUrl)throw Error('非法URL');if(!['full','partial','similar','manual'].includes(row.kind))throw Error('类型');return {imageUrl,sourceUrl,kind:row.kind,origin:row.origin==='cloud-vision-import'?'cloud-vision-import':'manual-import',verification:'UNVERIFIED',license:'UNKNOWN'};}
function stage(rows){if(!Array.isArray(rows)||rows.length>MAX)throw Error('记录数量超限');const seen=new Set(),out=[];for(const raw of rows){const r=normalize(raw),key=JSON.stringify([r.imageUrl,r.sourceUrl,r.kind,r.origin]);if(!seen.has(key)){seen.add(key);out.push(r);}}return out;}
function parseVision(data){if(!data||!Array.isArray(data.responses)||data.responses.length!==1)throw Error('需要单图API回执');const r=data.responses[0];if(!r||r.error||!r.webDetection||typeof r.webDetection!=='object'||Array.isArray(r.webDetection))throw Error('API失败或无Web Detection');const w=r.webDetection,rows=[];function push(x,kind,sourceUrl=''){if(!x||typeof x.url!=='string')throw Error('图片记录错误');if(rows.length>=MAX)throw Error('记录数量超限');rows.push({imageUrl:x.url,sourceUrl,kind,origin:'cloud-vision-import'});}function list(obj,key){if(obj[key]===undefined)return [];if(!Array.isArray(obj[key])||obj[key].length>MAX)throw Error('列表格式或容量');return obj[key];}for(const [k,t] of [['fullMatchingImages','full'],['partialMatchingImages','partial'],['visuallySimilarImages','similar']])for(const x of list(w,k))push(x,t);for(const p of list(w,'pagesWithMatchingImages')){if(!p||!safeUrl(p.url))throw Error('来源页面无效');for(const [k,t] of [['fullMatchingImages','full'],['partialMatchingImages','partial']])for(const x of list(p,k))push(x,t,p.url);}return stage(rows);}
function manualStage(rows){if(!Array.isArray(rows)||rows.length>MAX)throw Error('记录数量超限');return stage(rows.map(x=>({...x,origin:'manual-import',kind:'manual'})));}
function exportStage(rows){return {schema:'jingsou-v4-review-only-1',productionImport:false,items:stage(rows)};}
function score(m){const keys={relevance:25,unique:20,source:20,upload:15,stability:10,speed:5,cost:5};if(!m||Object.keys(keys).some(k=>typeof m[k]!=='number'||!Number.isFinite(m[k])||m[k]<0||m[k]>100))return null;return Object.entries(keys).reduce((s,[k,w])=>s+m[k]*w/100,0);}
const api=Object.freeze({catalog,handoff,prompt,safeUrl,stage,manualStage,parseVision,exportStage,score,MAX});if(typeof module==='object'&&module.exports)module.exports=api;else root.V4Expansion=api;
})(globalThis);
