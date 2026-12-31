'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8'),ctx=vm.createContext({URL,console});
vm.runInContext(read('engines.js'),ctx,{filename:'engines.js'});
ctx.V4VisualCandidates=require('../research/v4-visual-lab/catalog.js');
ctx.V4Expansion=require('../research/v4-visual-lab/expansion.js');
ctx.V4CandidatesN=require('../visual-v4/candidates.js');
vm.runInContext(read('engine-registry.js'),ctx,{filename:'engine-registry.js'});
vm.runInContext(read('adapters/upload-rules.js'),ctx,{filename:'adapters/upload-rules.js'});
vm.runInContext(read('adapters/result-rules.js'),ctx,{filename:'adapters/result-rules.js'});
const H=require('../visual-v4/manual-handoff.js');const R=ctx.JingSouEngineRegistry;let n=0;
function t(name,fn){fn();console.log('PASS',++n,name);}
t('formal execution catalog remains exactly 105',()=>A.equal(vm.runInContext('ENGINE_CATALOG.length',ctx),105));
t('management catalog is exactly 145 unique IDs',()=>{A.equal(R.managementCatalog.length,145);A.equal(new Set(R.managementCatalog.map(x=>x.id)).size,145);});
t('summary separates 105 formal, 40 pending and 10 research-only',()=>A.deepEqual(JSON.parse(JSON.stringify(R.summary)),{total:145,formal:105,pending:40,researchOnly:10,sourceCandidates:50,byCategory:{reverse:73,keyword:72}}));
t('all 40 candidates are pending, disabled and non-executable',()=>{A.equal(R.pendingCandidates.length,40);A.ok(R.pendingCandidates.every(x=>x.registryStatus==='pending-review'&&!x.enabled&&!x.executable&&!x.hostVerified&&!x.collectionVerified));});
t('every manual candidate resolves to the same non-automating handoff envelope',()=>{const rows=R.pendingCandidates.filter(x=>x.mode==='manual');A.ok(rows.length>0);for(const row of rows){const h=H.create(R,ctx.V4Expansion,row.id);A.equal(h.engineId,row.id);A.equal(h.status,'USER_ACTION_REQUIRED');A.equal(h.executionMode,'MANUAL_ONLY');A.equal(h.automatedUpload,false);A.equal(h.automatedSubmit,false);A.equal(h.automatedCollection,false);A.equal(h.targetUrl,row.home);}});
t('40 candidate category mapping is complete',()=>A.deepEqual(R.pendingCandidates.reduce((o,x)=>(o[x.category]=(o[x.category]||0)+1,o),{}),{reverse:28,keyword:12}));
t('10 API, semantic and mobile research entries remain excluded',()=>A.deepEqual(Array.from(R.excludedResearch,x=>x.id).sort(),['v4-adobe-stock-api','v4-chatgpt','v4-claude','v4-cloudinary','v4-copilot','v4-gemini','v4-google-cloud-vision','v4-naver-smartlens','v4-perplexity','v4-shutterstock-api'].sort()));
t('formal IDs do not collide with pending candidate IDs',()=>A.equal(R.formalCatalog.some(x=>R.pendingCandidates.some(y=>x.id===y.id)),false));
t('formal entries and legacy compatibility aliases retain executable identity',()=>{
 A.ok(R.formalCatalog.every(x=>R.isExecutable(x.id)&&x.registryStatus==='formal'));
 const alias=R.get('yandex-kz-reverse-images');A.equal(alias.executable,true);A.equal(alias.legacyAliasOf,'yandex-kz');A.equal(R.isExecutable(alias.id),true);
});
t('candidate cannot enter the formal dispatcher',()=>A.throws(()=>vm.runInContext("jingsouResolveDispatchEngines(['v4-copyseeker'],ENGINE_CATALOG,[],[])",ctx),/未登记/));
t('candidate tombstone is accepted by the shared management helper',()=>A.ok(vm.runInContext("jingsouChangeBuiltinDeletion([],['v4-copyseeker'],'delete')",ctx).includes('deleted:v4-copyseeker')));
t('candidate tombstone can be restored',()=>A.deepEqual(Array.from(vm.runInContext("jingsouChangeBuiltinDeletion(['deleted:v4-copyseeker'],['v4-copyseeker'],'restore')",ctx)),[]));
t('candidate tombstone hides candidate from search onboarding',()=>A.equal(R.isDeleted('v4-copyseeker',['deleted:v4-copyseeker']),true));
t('restored candidate becomes visible to search onboarding',()=>A.equal(R.isDeleted('v4-copyseeker',[]),false));
t('research-only item is not affected by ordinary engine management',()=>A.equal(R.isDeleted('v4-chatgpt',['deleted:v4-chatgpt']),false));
t('duplicate candidate IDs fail closed',()=>{const formal=vm.runInContext('ENGINE_CATALOG',ctx),candidate=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),dup=[...candidate.slice(0,-1),{...candidate[0]}];A.throws(()=>R.build(formal,dup),/重复 ID/);});
t('formal-candidate collisions fail closed',()=>{const formal=vm.runInContext('ENGINE_CATALOG',ctx),candidate=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),collision=[...candidate.slice(1),{...candidate[0],id:formal[0].id}];A.throws(()=>R.build(formal,collision),/ID 冲突/);});

t('registry summary category totals reconcile to all 145 records',()=>A.equal(Object.values(R.summary.byCategory).reduce((a,b)=>a+b,0),145));
t('registry catalog and nested rows are immutable',()=>{A.ok(Object.isFrozen(R.managementCatalog));A.ok(Object.isFrozen(R.formalCatalog));A.ok(Object.isFrozen(R.pendingCandidates));A.ok(R.managementCatalog.every(Object.isFrozen));});
t('candidate ID outside A1 stable mapping fails closed',()=>{const formal=vm.runInContext('ENGINE_CATALOG',ctx),candidate=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).map(x=>({...x}));candidate[0].id='v4-unknown-unmapped-candidate';A.throws(()=>R.build(formal,candidate),/候选 ID 未纳入 A1 两分类迁移矩阵/);});
t('missing research exclusion fails closed',()=>{const formal=vm.runInContext('ENGINE_CATALOG',ctx),candidate=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).filter(x=>x.id!=='v4-chatgpt');A.throws(()=>R.build(formal,candidate),/研究候选数量异常/);});


t('Copyseeker searchable localized Terms summary documents deletion and 20MB without granting automation',()=>{const x=R.get('v4-copyseeker');A.match(x.note,/24 小时/);A.match(x.note,/搜索完成后自动删除/);A.match(x.note,/最大 20MB/);A.match(x.note,/Terms 搜索结果摘要.*2026-10-17/);A.match(x.note,/隐私政策正文.*无法读取/);A.equal(x.source,'https://copyseeker.net/reverse-image-search');A.equal(x.privacySource,'https://copyseeker.net/privacy-policy');A.equal(x.termsSource,'https://copyseeker.net/fr/terms-of-service');A.equal(x.mode,'manual');A.equal(x.executable,false);});
t('Kagi entry points to the actual reverse-image page and documents file POST',()=>{const x=R.get('v4-kagi');A.equal(x.home,'https://kagi.com/html');A.match(x.note,/file/);A.match(x.note,/POST/);});
t('PIXTA official page records the supported file and pixel limits',()=>{const x=R.get('v4-pixta');A.equal(x.source,'https://www.pixtastock.com/c34');A.match(x.note,/8MB/);A.match(x.note,/7000×7000/);});
t('iStock evidence points to the official reverse-image search feature page',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-istock');A.equal(x.source,'https://www.istockphoto.com/tools/reverse-image-search');A.match(x.note,/上传照片或视频/);});
t('360 visual search handoff preserves the official 2MB limit',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-360-visual'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-360-visual');A.equal(x.mode,'manual');A.equal(h.maxBytes,2000000);A.match(x.note,/2MB/);});
t('Magnific current official documentation records platform visual search without claiming global reverse search',()=>{const x=R.get('v4-freepik');A.equal(x.name,'Magnific（原 Freepik）');A.equal(x.home,'https://www.magnific.com/');A.equal(x.source,'https://www.magnific.com/ai/docs/troubleshooting');A.match(x.note,/上传或拖入图片/);A.match(x.note,/平台内素材搜索/);A.match(x.note,/不是全网反搜/);});


t('Stocksy visual-search source is official and retains manual review status',()=>{const x=R.get('v4-stocksy');A.equal(x.evidence,'provider-doc');A.ok(x.source.includes('support.stocksy.com'));A.equal(x.registryStatus,'pending-review');});
t('Stocksy visual-search has a complete manual-only handoff and stays library-scoped',()=>{const all=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),x=all.find(x=>x.id==='v4-stocksy'),h=ctx.V4Expansion.handoff(all,'v4-stocksy');A.equal(x.mode,'manual');A.equal(h.status,'MANUAL_ONLY');A.match(h.instruction,/不是全网反搜/);A.match(h.instruction,/不自动采集或下载/);});
t('Magnific manual handoff matches current platform-wide visual search evidence',()=>{const all=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),x=all.find(x=>x.id==='v4-freepik'),h=ctx.V4Expansion.handoff(all,'v4-freepik');A.equal(x.mode,'manual');A.equal(h.status,'MANUAL_ONLY');A.match(h.instruction,/上传或拖放参考图片/);A.match(h.instruction,/照片、矢量、插画、图标、视频、模板/);A.match(h.instruction,/不是全网反搜/);A.match(h.instruction,/不自动采集或下载/);});
t('Pond5 official visual-similarity upload is manual-only and library-scoped',()=>{const all=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),x=all.find(x=>x.id==='v4-pond5'),h=ctx.V4Expansion.handoff(all,'v4-pond5');A.equal(x.evidence,'provider-doc');A.equal(x.source,'https://www.pond5.com/help/en/articles/10086049-searching-using-pond5-visually-similar-search');A.equal(x.mode,'manual');A.match(x.note,/库内相似素材搜索，不是全网反搜/);A.match(x.note,/图片\/视频/);A.equal(h.status,'MANUAL_ONLY');A.match(h.instruction,/不是全网反搜/);});
t('Icons8 official search-by-image and licensing caveats are recorded',()=>{const x=R.get('v4-icons8');A.equal(x.evidence,'provider-doc');A.ok(x.source.includes('icons.docs.icons8.com'));A.match(x.note,/署名/);});
t('Depositphotos official webpage evidence supports manual stock-library handoff only',()=>{const x=R.get('v4-depositphotos'),h=H.create(R,ctx.V4Expansion,x.id);A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.equal(x.source,'https://depositphotos.com/search-by-image.html');A.match(x.note,/不是全网反搜/);A.equal(h.limits.maxBytes,10000000);A.deepEqual(h.limits.formats,['jpg','png','webp','bmp','tiff']);A.equal(h.formalExecutorEligible,false);A.equal(h.automatedUpload,false);A.equal(h.automatedCollection,false);});
t('Wildberries is correctly retained as mobile-only evidence',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-wildberries');A.equal(x.evidence,'mobile-doc');A.match(x.note,/仅有移动端证据/);});
t('Etsy image search remains mobile-only on the strength of its official iOS announcement',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-etsy');A.equal(x.evidence,'mobile-doc');A.equal(x.mode,'research');A.equal(x.source,'https://www.etsy.com/news/cant-describe-what-youre-looking-for-search-with-images-instead-dupe');A.match(x.note,/iOS App/);A.match(x.note,/桌面网页入口/);});
t('eBay image search remains mobile-app evidence, not desktop upload proof',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-ebay');A.equal(x.evidence,'mobile-doc');A.equal(x.mode,'research');A.match(x.source,/pages\.ebay\.com\/mobile-app/);A.match(x.note,/移动端入口证据/);});
t('Amazon Lens remains Shopping-app scoped',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-amazon');A.equal(x.evidence,'mobile-doc');A.equal(x.mode,'research');A.match(x.source,/aboutamazon\.com\/news\/retail\/how-to-use-amazon-lens/);A.match(x.note,/Amazon Shopping App/);});
t('AliExpress Taobao and 1688 official mobile sources remain research-only and non-executable',()=>{const expected={'v4-aliexpress':'https://play.google.com/store/apps/details?id=ru.aliexpress.buyer','v4-taobao':'https://data.alibabagroup.com/ecms-files/886023430/c330302f-bfdd-4c79-a5ac-614446292e68.pdf#page=23','v4-1688':'https://play.google.com/store/apps/details?hl=zh_CN&id=com.alibaba.lite'};for(const [id,source] of Object.entries(expected)){const x=R.get(id);A.equal(x.evidence,'mobile-doc');A.equal(x.mode,'research');A.equal(x.source,source);A.equal(x.enabled,false);A.equal(x.executable,false);A.match(x.note,/官方.*App|官方年报/);}});



t('Getty Images Search by Image source is readable in the Getty Images Services guide and remains manual-only',()=>{const x=R.get('v4-getty'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-getty');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.equal(x.source,'https://view.ceros.com/getty-images-services/dei-search-guide');A.match(x.note,/Getty Images Services/);A.match(x.note,/Ceros 承载/);A.match(x.note,/上传照片查找视觉相似内容/);A.match(x.note,/未给出上传格式/);A.equal(h.status,'MANUAL_ONLY');A.equal(x.executable,false);});
t('123RF official reverse-search page supports upload and drag-drop manual handoff',()=>{const x=R.get('v4-123rf'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-123rf');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.equal(x.source,'https://www.123rf.com/reverse-search/');A.equal(h.status,'MANUAL_ONLY');});

t('Alamy official reverse search handoff records JPG PNG but does not invent an undocumented file-size limit',()=>{const x=R.get('v4-alamy'),h=ctx.V4Expansion.handoff(ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),'v4-alamy');A.equal(x.source,'https://www.alamy.com/help/picture-research/');A.equal(h.status,'MANUAL_ONLY');A.equal(h.maxBytes,null);A.equal(Object.hasOwn(h.limits,'maxBytes'),false);A.deepEqual(Array.from(h.limits.formats),['jpg','png']);});
t('Reversely.ai stays research-only while browser automation permission and retention remain unverified',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-reversely');A.equal(x.mode,'research');A.match(x.note,/Face Search/);A.match(x.note,/禁止 bots\/scripts 等自动化使用/);A.match(x.note,/留存期限/);});
t('ImageReverse retention and external-provider boundary are explicitly recorded',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-imagereverse');A.doesNotMatch(x.note,/12\s?MB/);A.match(x.note,/30\s?天/);A.match(x.note,/外部搜索提供方/);A.match(x.note,/Face Recognition/);});
t('DupliChecker records official 20MB limit, deletion statement and unresolved third-party flow without granting automation',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-duplichecker');A.match(x.note,/上传图片处理后删除/);A.match(x.note,/不向第三方分享/);A.match(x.note,/Face Search/);A.match(x.note,/最大文件 20MB/);A.match(x.note,/实际第三方数据流仍需核实/);A.equal(x.mode,'research');A.equal(x.executable,false);});
t('Reverly web and iPhone evidence remains research-only and face-search is not integrated',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-reverly');A.equal(x.mode,'research');A.match(x.note,/iPhone App/);A.match(x.note,/Face Search/);A.match(x.note,/不接入该功能/);});

t('VCG official helper records JPG PNG and exclusive 50MB limit without invented inclusive max',()=>{const x=R.get('v4-vcg'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-vcg');A.equal(x.evidence,'provider-doc');A.equal(h.maxBytes,null);A.equal(h.limits.maxBytesExclusive,50000000);A.deepEqual(Array.from(h.limits.formats),['jpg','png']);});
t('IKEA Kreativ room upload is separated from historical reverse visual search',()=>{const x=R.get('v4-ikea');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'research');A.match(x.note,/最大 30MB/);A.match(x.note,/不是通用反向图片搜索/);A.ok(x.source.includes('customer-service/knowledge/'));});
t('Graphic Image Park shutdown date blocks long-term adapter work',()=>{const x=R.get('v4-graphic-image-park'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-graphic-image-park');A.equal(x.evidence,'provider-doc');A.equal(h.status,'MANUAL_ONLY');A.match(x.note,/2026-12-28/);A.match(h.instruction,/不建设长期自动化/);});
t('Australian Design Search is image similarity for registered designs with legal disclaimer',()=>{const x=R.get('v4-au-design'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-au-design');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.match(x.note,/视觉相似度/);A.match(h.instruction,/不构成新颖性/);});
t('IPONZ supports official logo image check and manual feature narrowing',()=>{const x=R.get('v4-nz-trademark'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-nz-trademark');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.match(x.note,/AI 提取特征/);A.match(h.instruction,/商品\/服务类别/);});
t('WIPO official image search is manual-only because robot queries and scraping are prohibited',()=>{const x=R.get('v4-wipo-brand'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-wipo-brand');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.match(x.note,/禁止机器人自动查询/);A.match(h.instruction,/不得代为提交或采集/);A.equal(h.status,'MANUAL_ONLY');});
t('TMview upload handoff enforces documented formats and 2MB cap',()=>{const x=R.get('v4-tmview'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-tmview');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.equal(h.maxBytes,2000000);A.deepEqual(Array.from(h.limits.formats),['jpg','png','gif','tiff']);A.equal(h.limits.minWidthExclusive,100);});
t('unknown provider upload size remains unspecified instead of assuming 8MB',()=>{const h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-getty');A.equal(h.maxBytes,null);A.equal(h.limits.maxBytes,undefined);});


t('every manual-mode candidate in the visual lab has a usable handoff record',()=>{const rows=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).filter(x=>x.mode==='manual');A.equal(rows.length,23);const all=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion);for(const x of rows){const h=ctx.V4Expansion.handoff(all,x.id);A.equal(h.id,x.id);A.equal(h.status,'MANUAL_ONLY');A.ok(h.home.startsWith('https://'));A.ok(h.source.startsWith('https://'));A.ok(h.instruction.length>10);}});
t('iStock manual handoff is present for its explicit provider-doc override',()=>{const h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-istock');A.equal(h.status,'MANUAL_ONLY');A.match(h.instruction,/iStock/);});
t('RIMG handoff discloses third-party search engines and unverified retention',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-rimg'),h=ctx.V4Expansion.handoff(ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),'v4-rimg');A.match(x.note,/Google Lens/);A.match(x.note,/Lenso.ai/);A.equal(h.status,'MANUAL_ONLY');A.match(h.instruction,/第三方引擎/);A.match(h.instruction,/日志.*45天/);A.match(h.instruction,/精确时长/);});


t('Claude semantic prompt is accepted from the canonical research catalog',()=>{const p=ctx.V4Expansion.prompt('v4-claude','景观建筑',ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion));A.match(p,/景观建筑/);A.match(p,/不编造/);});
t('non-semantic research item cannot generate an AI semantic prompt',()=>A.throws(()=>ctx.V4Expansion.prompt('v4-picdetective','景观建筑'),/不是语义检索候选/));


t('IKEA Kreativ room upload is not mislabeled as general reverse image search',()=>{const x=ctx.V4VisualCandidates.find(x=>x.id==='v4-ikea');A.ok(x);A.equal(x.mode,'research');A.ok(x.note.includes('不是通用反向图片搜索'));A.ok(x.source.includes('customer-service/knowledge/'));});
t('WIPO prohibition remains manual-only and blocks automation handoff',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-wipo-brand');A.ok(x);A.equal(x.mode,'manual');const h=ctx.V4Expansion.handoff(ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),'v4-wipo-brand');A.ok(h.instruction.includes('不得代为提交或采集'));});
t('TMview upload limits are exposed as structured constraints',()=>{const h=ctx.V4Expansion.handoff(ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),'v4-tmview');A.equal(h.limits.maxBytes,2000000);A.deepEqual(h.limits.formats,['jpg','png','gif','tiff']);});


t('AiPrice rebrand and upload workflows are canonicalized',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-aliprice');A.equal(x.name,'AiPrice（原 AliPrice）');A.ok(x.home.includes('aiprice.com'));A.ok(x.note.includes('2026-02-05'));A.ok(x.note.includes('右键'));});
t('Amazon Lens is documented as app-only rather than desktop upload',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-amazon');A.equal(x.evidence,'mobile-doc');A.ok(x.note.includes('Amazon Shopping App'));A.ok(x.note.includes('不把 App 功能误标为桌面网页'));});
t('eBay image search evidence is mobile app only',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-ebay');A.equal(x.evidence,'mobile-doc');A.ok(x.source.includes('pages.ebay.com/mobile-app'));A.ok(x.note.includes('手机 App 上传'));});
t('Pic Detective commercial integration requires prior written authorization',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-picdetective');A.ok(x.note.includes('书面授权'));A.ok(x.note.includes('不接入、不自动提交'));});
t('Dreamstime PhotoEye is not misrepresented as reverse image search',()=>{const x=R.get('v4-dreamstime');A.equal(x.evidence,'provider-doc');A.ok(x.note.includes('不是反向图片搜索'));});
t('no pending candidate remains supported only by a community aggregation list',()=>{A.equal(R.pendingCandidates.filter(x=>x.evidence==='community-list').length,0);});


t('canonical JavaScript and JSON candidate catalogs remain byte-equivalent in data',()=>{const json=JSON.parse(read('research/v4-visual-lab/catalog.json'));A.deepEqual(json,ctx.V4VisualCandidates);});
t('360 visual search source is not contaminated by unrelated provider evidence',()=>{const x=R.get('v4-360-visual');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.equal(x.source,'https://st.so.com/');A.ok(x.note.includes('2MB'));});


t('Stocksy visual search remains manual and is not a global reverse-search engine',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-stocksy');A.equal(x.mode,'manual');A.ok(x.note.includes('不是全网反搜'));});
t('Pond5 visual search is limited to its similar-video library',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-pond5');A.equal(x.source,'https://www.pond5.com/help/en/articles/10086049-searching-using-pond5-visually-similar-search');A.ok(x.note.includes('库内相似素材搜索'));A.ok(x.note.includes('不是全网反搜'));});
t('Alibaba image product search is explicitly a manual handoff',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-alibaba');A.equal(x.mode,'manual');A.ok(x.source.includes('seller.alibaba.com'));A.ok(x.note.includes('Upload Image'));});
t('Alibaba Upload Image has a complete manual-only handoff without implying automation permission',()=>{const all=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),x=all.find(x=>x.id==='v4-alibaba'),h=ctx.V4Expansion.handoff(all,'v4-alibaba');A.equal(x.mode,'manual');A.equal(h.status,'MANUAL_ONLY');A.match(h.instruction,/站内商品检索/);A.match(h.instruction,/不自动上传、提交、采集或下单/);});


function hostOf(row){
 const value=String(row.template||row.home||'').replace(/\{[^}]+\}/g,'placeholder');
 return value.match(/^https?:\/\/([^/?#{}]+)/i)?.[1].toLowerCase().replace(/^www\./,'').replace(/^m\./,'')||'';
}
const providerLabels=new Set(['google','bing','yandex','pinterest','baidu','sogou','naver','yahoo','flickr','unsplash','adobe','shutterstock','alamy','etsy','ebay','alibaba','aliexpress','taobao','1688','amazon','perplexity','chatgpt','gemini','claude','copilot','kagi','tineye','lenso','saucenao','ascii2d','iqdb','3d66','so','lianty','znzmo','jjkjnet','magnific','vcg','wipo','tmview','depositphotos','istock','getty','pond5','stocksy','pixabay','123rf']);
const publicSuffix2=new Set(['co.uk','com.tr','com.au','co.jp','com.hk','com.cn','com.br','com.mx','com.sg','com.my','com.tw','com.ua','com.am','com.ge','com.ar','co.kr','co.in','co.id','com.vn','com.ph','com.pk','com.sa','com.ae','co.za','com.ng','com.co']);
function siteKey(row){
 const host=hostOf(row);if(!host)return 'unknown:'+row.id;
 if(host==='ya.ru')return 'yandex';
 const labels=host.split('.'),brand=labels.find(x=>providerLabels.has(x));
 if(brand)return brand;
 const suffix=labels.slice(-2).join('.');
 return publicSuffix2.has(suffix)?labels.slice(-3).join('.'):suffix;
}
const siteGroups=new Map();
for(const row of R.managementCatalog){
 const key=siteKey(row);
 if(!siteGroups.has(key))siteGroups.set(key,{formal:new Set(),candidate:new Set(),ids:[]});
 const group=siteGroups.get(key);group.ids.push(row.id);
 (row.registryStatus==='formal'?group.formal:group.candidate).add(row.category);
}
const formalDual=[...siteGroups].filter(([,g])=>g.formal.has('reverse')&&g.formal.has('keyword')).map(([k])=>k).sort();
const catalogDual=[...siteGroups].filter(([,g])=>(g.formal.has('reverse')||g.candidate.has('reverse'))&&(g.formal.has('keyword')||g.candidate.has('keyword'))).map(([k])=>k).sort();
t('site-level mapping groups 145 records into 70 normalized provider/domain groups',()=>{A.equal(R.managementCatalog.length,145);A.equal(siteGroups.size,70);});
t('nine sites have both formal reverse-image and keyword search records, including the six legacy brands and three migrated design-resource domains',()=>A.deepEqual(formalDual,['3d66','baidu','bing','google','jjkjnet','pinterest','sogou','yandex','znzmo']));
t('one additional 360/so.com dual-capability mapping is candidate-only for reverse search',()=>{A.equal(catalogDual.length,10);const g=siteGroups.get('so');A.deepEqual([...g.formal].sort(),['keyword']);A.deepEqual([...g.candidate].sort(),['reverse']);A.equal(R.get('v4-360-visual').executable,false);});
t('upload and result adapter maps have no exact orphan engine keys outside the 145 registry',()=>{
 const ids=new Set(R.managementCatalog.map(x=>x.id)),u=ctx.JingSouUploadRules,r=ctx.JingSouResultRules;
 const orphan=[...new Set([...Object.keys(u.engines),...Object.keys(r)])].filter(id=>!ids.has(id)).sort();
 const orphanHosts=[...new Set(Object.values(u.hosts))].filter(id=>!ids.has(id)).sort();
 A.deepEqual(orphan,[]);A.deepEqual(orphanHosts,[]);
});
t('formal automatic upload coverage includes canonical KZ Images and hides the legacy alias',()=>{
 const rows=R.formalCatalog, u=ctx.JingSouUploadRules;
 const direct=rows.filter(x=>u.engines[x.id]),shared=rows.filter(x=>!u.engines[x.id]&&u.engines[u.canonicalEngineId(x.id)]);
 A.equal(direct.length,35,'canonical KZ Images counts as an automatic direct-upload rule');
 A.equal(shared.length,7,'regional provider aliases remain shared adapters');
 A.equal(direct.length+shared.length,42,'only executable automatic file-upload entries are counted');
 A.ok(u.engines['yandex-kz'],'canonical Yandex KZ has a direct web upload rule');
 A.equal(u.canonicalEngineId('yandex-kz-reverse-images'),'yandex-kz','legacy gallery ID maps to canonical KZ');
 A.ok(u.engines['yandex-kz-reverse-images'],'legacy selector evidence remains readable');
 A.deepEqual(Array.from(rows.filter(x=>x.category==='reverse'&&!u.engines[u.canonicalEngineId(x.id)]),x=>x.id).sort(),['jjkjnet-visual','yandex-ge','znzmo-visual']);
});
t('formal result-rule coverage does not disguise three assist/manual reverse entries',()=>{
 const rows=R.formalCatalog,resolve=ctx.JingSouResolveResultRule;
 A.equal(rows.filter(x=>resolve(x.id)).length,77);
 A.deepEqual(Array.from(rows.filter(x=>x.category==='reverse'&&!resolve(x.id)),x=>x.id).sort(),['3d66-image','lianty','yandex-ge']);
});
t('all formal keyword records have query templates except the manual-only Yandex Georgia entry',()=>{
 const missing=Array.from(R.formalCatalog.filter(x=>x.category==='keyword'&&!String(x.template||'').includes('{query}')),x=>x.id);
 A.deepEqual(missing,['yandex-ge-images']);
 A.equal(R.formalCatalog.filter(x=>x.category==='keyword'&&String(x.template||'').includes('{query}')).length,59);
});
t('all 40 pending candidates remain outside upload and result adapter execution',()=>{
 A.equal(R.pendingCandidates.filter(x=>ctx.JingSouUploadRules.engines[ctx.JingSouUploadRules.canonicalEngineId(x.id)]).length,0);
 A.equal(R.pendingCandidates.filter(x=>ctx.JingSouResolveResultRule(x.id)).length,0);
 A.ok(R.pendingCandidates.every(x=>!x.enabled&&!x.executable&&!x.hostVerified&&!x.collectionVerified));
});
t('145-row capability map matches current catalogs, aliases and verification matrix',()=>{
 function parseCsv(text){
  const rows=[];let row=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){
   const c=text[i];
   if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}
   else if(c==='"')quoted=true;
   else if(c===','){row.push(field);field='';}
   else if(c==='\n'){row.push(field);rows.push(row);row=[];field='';}
   else if(c!=='\r')field+=c;
  }
  if(field||row.length){row.push(field);rows.push(row);}
  return rows;
 }
 const headers=['site_group','site_group_status','engine_id','display_name','record_status','category','region','host','entry_mode','entry_url','region_candidate','upload_rule','result_rule','live_verified','executable','formal_site_capabilities','candidate_site_capabilities'];
 const mapRows=parseCsv(read('docs/ENGINE-144-CAPABILITY-MAP-2026-12-06.csv'));
 A.deepEqual(mapRows.shift(),headers);
 A.equal(mapRows.length,145);
 const records=new Map(mapRows.map(values=>[values[2],Object.fromEntries(headers.map((h,i)=>[h,values[i]]))]));
 A.equal(records.size,145);
 const kzRecord=records.get('yandex-kz'),kzAliasRecord=records.get('yandex-kz-reverse-images');
 A.equal(kzRecord.site_group_status,'formal-dual');
 A.equal(kzAliasRecord.site_group_status,'formal-dual');
 A.equal(kzAliasRecord.record_status,'formal');
 A.equal(kzAliasRecord.executable,'true');
 A.equal(kzAliasRecord.upload_rule,'direct');
 A.equal(kzAliasRecord.result_rule,'direct');
 A.equal(kzAliasRecord.candidate_site_capabilities,'');
 const matrixRows=parseCsv(read('docs/EF-G-105-engine-rule-matrix.csv'));
 const matrixHeaders=matrixRows.shift(),liveIndex=matrixHeaders.indexOf('liveVerified');
 const liveById=new Map(matrixRows.map(values=>[values[0],values[liveIndex]||'false']));
 for(const row of R.managementCatalog){
  const record=records.get(row.id),group=siteGroups.get(siteKey(row));
  A.ok(record,'missing capability map record '+row.id);
  const formalCaps=[...group.formal].sort(),candidateCaps=[...group.candidate].sort();
  const formalDual=formalCaps.includes('reverse')&&formalCaps.includes('keyword');
  const catalogDual=(formalCaps.includes('reverse')||candidateCaps.includes('reverse'))&&(formalCaps.includes('keyword')||candidateCaps.includes('keyword'));
  const groupStatus=formalDual?'formal-dual':catalogDual?'candidate-mixed-dual':'single-or-other';
  const upload=ctx.JingSouUploadRules,canonical=upload.canonicalEngineId(row.id);
  const uploadRule=upload.engines[row.id]?'direct':upload.engines[canonical]?'shared-alias':'none';
  const resultRule=Object.hasOwn(ctx.JingSouResultRules,row.id)?'direct':ctx.JingSouResolveResultRule(row.id)?'shared-alias':'none';
  const expected={
   site_group:siteKey(row),site_group_status:groupStatus,engine_id:row.id,display_name:row.name,
   record_status:row.registryStatus==='formal'?'formal':'candidate',category:ctx.JingSouResourceCategoryMigration.canonicalCategory(row.category),
   region:row.region||'',host:hostOf(row),entry_mode:row.mode||'',entry_url:row.template||row.home||'',
   region_candidate:row.regionCandidate===true?'true':'false',upload_rule:uploadRule,result_rule:resultRule,
   live_verified:row.registryStatus==='formal'?(liveById.get(row.id)||'false'):'not_applicable',
   executable:row.executable===true?'true':'false',
   formal_site_capabilities:formalCaps.join('|'),candidate_site_capabilities:candidateCaps.join('|')
  };
  for(const [key,value] of Object.entries(expected))A.equal(record[key],value,row.id+' map field '+key);
 }
});
console.log('TOTAL',n,'PASS; local pure-JS registry contracts and 145-record capability map, no host-site claims');


// Popup reverse-image engine grouping: user-facing groups are exactly the two
// categories, while the precomputed brand/region order and keyword groups stay intact.
{
 const popupSource=read('popup.js');
 const start=popupSource.indexOf('function popupManagedGroups(');
 const end=popupSource.indexOf('\nlet cancelPopupEngineBox',start);
 if(start<0||end<0)throw Error('popupManagedGroups source boundary missing');
 const helper=popupSource.slice(start,end);
 const model={
  BRANDS:[{id:'google',name:'Google'},{id:'bing',name:'Bing'},{id:'yandex',name:'Yandex'},{id:'pinterest',name:'Pinterest'}],
  normalize:()=>['google','bing','yandex','pinterest'],
  brandOf:engine=>engine.brandId||null
 };
 const reverseState={tab:'reverse',reverseBrandOrder:['google','bing','yandex','pinterest']};
 const reverseContext=vm.createContext({state:reverseState,JingSouReverseBrand:model});
 const groupReverse=vm.runInContext(helper+'; popupManagedGroups',reverseContext);
 const rows=[
  {id:'google-us',brandId:'google'},
  {id:'google-hk',brandId:'google'},
  {id:'bing-us',brandId:'bing'},
  {id:'yandex-kz',brandId:'yandex'},
  {id:'pin-jp',brandId:'pinterest'},
  {id:'unknown-custom',brandId:null}
 ];
 const grouped=groupReverse(rows,[],{},[]);
 t('popup reverse search exposes exactly 外网搜索 and 其他图像引擎',()=>{
  A.deepEqual(Array.from(grouped.keys()),['外网搜索','其他图像引擎']);
 });
 t('popup external group preserves configured brand order and regional order',()=>{
  A.deepEqual(Array.from(grouped.get('外网搜索'),x=>x.id),['google-us','google-hk','bing-us','yandex-kz','pin-jp']);
 });
 t('popup other-image-engine group retains unbranded engines',()=>{
  A.deepEqual(Array.from(grouped.get('其他图像引擎'),x=>x.id),['unknown-custom']);
 });
 const keywordState={tab:'keyword'};
 const keywordContext=vm.createContext({state:keywordState,JingSouReverseBrand:model,
  jingsouManagedSiteGroup:(engine)=>engine.siteGroup||null});
 vm.runInContext(read('keyword-group-order.js'),keywordContext,{filename:'keyword-group-order.js'});
 const groupKeyword=vm.runInContext(helper+'; popupManagedGroups',keywordContext);
 const keywordGroups=groupKeyword([{id:'kw-a',siteGroup:'设计素材'},{id:'kw-b',siteGroup:'外网图片'}],['设计素材'],{},[]);
 t('popup keyword grouping remains site-group based',()=>{
  A.deepEqual(Array.from(keywordGroups.keys()),['设计素材','外网图片']);
  A.deepEqual(Array.from(keywordGroups.get('设计素材'),x=>x.id),['kw-a']);
 });
}
