'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8'),ctx=vm.createContext({URL,console});
vm.runInContext(read('engines.js'),ctx,{filename:'engines.js'});
ctx.V4VisualCandidates=require('../research/v4-visual-lab/catalog.js');
ctx.V4Expansion=require('../research/v4-visual-lab/expansion.js');
ctx.V4CandidatesN=require('../visual-v4/candidates.js');
vm.runInContext(read('engine-registry.js'),ctx,{filename:'engine-registry.js'});
const H=require('../visual-v4/manual-handoff.js');const R=ctx.JingSouEngineRegistry;let n=0;
function t(name,fn){fn();console.log('PASS',++n,name);}
t('formal execution catalog remains exactly 104',()=>A.equal(vm.runInContext('ENGINE_CATALOG.length',ctx),104));
t('management catalog is exactly 144 unique IDs',()=>{A.equal(R.managementCatalog.length,144);A.equal(new Set(R.managementCatalog.map(x=>x.id)).size,144);});
t('summary separates 104 formal, 40 pending and 10 research-only',()=>A.deepEqual(JSON.parse(JSON.stringify(R.summary)),{total:144,formal:104,pending:40,researchOnly:10,sourceCandidates:50,byCategory:{reverse:53,keyword:65,design:26}}));
t('all 40 candidates are pending, disabled and non-executable',()=>{A.equal(R.pendingCandidates.length,40);A.ok(R.pendingCandidates.every(x=>x.registryStatus==='pending-review'&&!x.enabled&&!x.executable&&!x.hostVerified&&!x.collectionVerified));});
t('every manual candidate resolves to the same non-automating handoff envelope',()=>{const rows=R.pendingCandidates.filter(x=>x.mode==='manual');A.ok(rows.length>0);for(const row of rows){const h=H.create(R,ctx.V4Expansion,row.id);A.equal(h.engineId,row.id);A.equal(h.status,'USER_ACTION_REQUIRED');A.equal(h.executionMode,'MANUAL_ONLY');A.equal(h.automatedUpload,false);A.equal(h.automatedSubmit,false);A.equal(h.automatedCollection,false);A.equal(h.targetUrl,row.home);}});
t('40 candidate category mapping is complete',()=>A.deepEqual(R.pendingCandidates.reduce((o,x)=>(o[x.category]=(o[x.category]||0)+1,o),{}),{reverse:9,design:20,keyword:11}));
t('10 API, semantic and mobile research entries remain excluded',()=>A.deepEqual(Array.from(R.excludedResearch,x=>x.id).sort(),['v4-adobe-stock-api','v4-chatgpt','v4-claude','v4-cloudinary','v4-copilot','v4-gemini','v4-google-cloud-vision','v4-naver-smartlens','v4-perplexity','v4-shutterstock-api'].sort()));
t('formal IDs do not collide with pending candidate IDs',()=>A.equal(R.formalCatalog.some(x=>R.pendingCandidates.some(y=>x.id===y.id)),false));
t('formal entries retain executable identity',()=>A.ok(R.formalCatalog.every(x=>R.isExecutable(x.id)&&x.registryStatus==='formal')));
t('candidate cannot enter the formal dispatcher',()=>A.throws(()=>vm.runInContext("jingsouResolveDispatchEngines(['v4-copyseeker'],ENGINE_CATALOG,[],[])",ctx),/未登记/));
t('candidate tombstone is accepted by the shared management helper',()=>A.ok(vm.runInContext("jingsouChangeBuiltinDeletion([],['v4-copyseeker'],'delete')",ctx).includes('deleted:v4-copyseeker')));
t('candidate tombstone can be restored',()=>A.deepEqual(Array.from(vm.runInContext("jingsouChangeBuiltinDeletion(['deleted:v4-copyseeker'],['v4-copyseeker'],'restore')",ctx)),[]));
t('candidate tombstone hides candidate from search onboarding',()=>A.equal(R.isDeleted('v4-copyseeker',['deleted:v4-copyseeker']),true));
t('restored candidate becomes visible to search onboarding',()=>A.equal(R.isDeleted('v4-copyseeker',[]),false));
t('research-only item is not affected by ordinary engine management',()=>A.equal(R.isDeleted('v4-chatgpt',['deleted:v4-chatgpt']),false));
t('duplicate candidate IDs fail closed',()=>{const formal=vm.runInContext('ENGINE_CATALOG',ctx),candidate=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),dup=[...candidate.slice(0,-1),{...candidate[0]}];A.throws(()=>R.build(formal,dup),/重复 ID/);});
t('formal-candidate collisions fail closed',()=>{const formal=vm.runInContext('ENGINE_CATALOG',ctx),candidate=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),collision=[...candidate.slice(1),{...candidate[0],id:formal[0].id}];A.throws(()=>R.build(formal,collision),/ID 冲突/);});

t('registry summary category totals reconcile to all 144 records',()=>A.equal(Object.values(R.summary.byCategory).reduce((a,b)=>a+b,0),144));
t('registry catalog and nested rows are immutable',()=>{A.ok(Object.isFrozen(R.managementCatalog));A.ok(Object.isFrozen(R.formalCatalog));A.ok(Object.isFrozen(R.pendingCandidates));A.ok(R.managementCatalog.every(Object.isFrozen));});
t('unsupported candidate kind fails closed',()=>{const formal=vm.runInContext('ENGINE_CATALOG',ctx),candidate=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).map(x=>({...x}));candidate[0].kind='unknown-kind';A.throws(()=>R.build(formal,candidate),/候选类型未映射/);});
t('missing research exclusion fails closed',()=>{const formal=vm.runInContext('ENGINE_CATALOG',ctx),candidate=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).filter(x=>x.id!=='v4-chatgpt');A.throws(()=>R.build(formal,candidate),/研究候选数量异常/);});


t('Copyseeker evidence records the official privacy retention wording conflict',()=>{const x=R.get('v4-copyseeker');A.match(x.note,/24 小时/);A.match(x.note,/表述不一致/);A.ok(x.source.includes('privacy-policy'));});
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
t('Depositphotos MCP evidence is not mislabeled as a browser upload endpoint',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-depositphotos');A.equal(x.evidence,'provider-doc');A.match(x.note,/不等于网页端通用图片上传入口/);});
t('Wildberries is correctly retained as mobile-only evidence',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-wildberries');A.equal(x.evidence,'mobile-doc');A.match(x.note,/仅有移动端证据/);});
t('Etsy image search remains mobile-only on the strength of its official iOS announcement',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-etsy');A.equal(x.evidence,'mobile-doc');A.equal(x.mode,'research');A.equal(x.source,'https://www.etsy.com/news/cant-describe-what-youre-looking-for-search-with-images-instead-dupe');A.match(x.note,/iOS App/);A.match(x.note,/桌面网页入口/);});
t('eBay image search remains mobile-app evidence, not desktop upload proof',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-ebay');A.equal(x.evidence,'mobile-doc');A.equal(x.mode,'research');A.match(x.source,/pages\.ebay\.com\/mobile-app/);A.match(x.note,/移动端入口证据/);});
t('Amazon Lens remains Shopping-app scoped',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-amazon');A.equal(x.evidence,'mobile-doc');A.equal(x.mode,'research');A.match(x.source,/aboutamazon\.com\/news\/retail\/how-to-use-amazon-lens/);A.match(x.note,/Amazon Shopping App/);});
t('AliExpress Taobao and 1688 third-party aggregator evidence cannot activate native adapters',()=>{const all=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion);for(const id of ['v4-aliexpress','v4-taobao','v4-1688']){const x=all.find(x=>x.id===id);A.equal(x.evidence,'community-list');A.equal(x.mode,'research');A.match(x.note,/第三方聚合/);A.match(x.note,/不证明/);}});



t('Getty Images official Search by Image source and manual-only status are recorded',()=>{const x=R.get('v4-getty'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-getty');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.equal(x.source,'https://www.gettyimages.com/search-guide/getting-started');A.match(x.note,/照片或视频/);A.equal(h.status,'MANUAL_ONLY');});
t('123RF official reverse-search page supports upload and drag-drop manual handoff',()=>{const x=R.get('v4-123rf'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-123rf');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.equal(x.source,'https://www.123rf.com/reverse-search/');A.equal(h.status,'MANUAL_ONLY');});

t('Alamy official reverse search handoff records JPG PNG but does not invent an undocumented file-size limit',()=>{const x=R.get('v4-alamy'),h=ctx.V4Expansion.handoff(ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),'v4-alamy');A.equal(x.source,'https://www.alamy.com/help/picture-research/');A.equal(h.status,'MANUAL_ONLY');A.equal(h.maxBytes,null);A.equal(Object.hasOwn(h.limits,'maxBytes'),false);A.deepEqual(Array.from(h.limits.formats),['jpg','png']);});
t('Reversely.ai stays research-only while browser automation permission and retention remain unverified',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-reversely');A.equal(x.mode,'research');A.match(x.note,/Face Search/);A.match(x.note,/自动化权限/);A.match(x.note,/留存期限/);});
t('ImageReverse retention and external-provider boundary are explicitly recorded',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-imagereverse');A.doesNotMatch(x.note,/12\s?MB/);A.match(x.note,/30\s?天/);A.match(x.note,/外部搜索提供方/);A.match(x.note,/Face Recognition/);});
t('DupliChecker records its official post-processing deletion statement without inventing file limits',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-duplichecker');A.match(x.note,/处理完成后从系统删除/);A.match(x.note,/不向第三方分享/);A.match(x.note,/Face Search/);A.match(x.note,/大小限制.*需单独核实/);A.doesNotMatch(x.note,/20MB/);});
t('Reverly is marked iPhone-only and face-search is not integrated',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-reverly');A.equal(x.mode,'research');A.match(x.note,/iPhone App/);A.match(x.note,/Face Search/);A.match(x.note,/不接入该功能/);});

t('VCG official helper records JPG PNG and exclusive 50MB limit without invented inclusive max',()=>{const x=R.get('v4-vcg'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-vcg');A.equal(x.evidence,'provider-doc');A.equal(h.maxBytes,null);A.equal(h.limits.maxBytesExclusive,50000000);A.deepEqual(Array.from(h.limits.formats),['jpg','png']);});
t('IKEA Kreativ room upload is separated from historical reverse visual search',()=>{const x=R.get('v4-ikea');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'research');A.match(x.note,/最大 30MB/);A.match(x.note,/不是通用反向图片搜索/);A.ok(x.source.includes('customer-service/knowledge/'));});
t('Graphic Image Park shutdown date blocks long-term adapter work',()=>{const x=R.get('v4-graphic-image-park'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-graphic-image-park');A.equal(x.evidence,'provider-doc');A.equal(h.status,'MANUAL_ONLY');A.match(x.note,/2026-12-28/);A.match(h.instruction,/不建设长期自动化/);});
t('Australian Design Search is image similarity for registered designs with legal disclaimer',()=>{const x=R.get('v4-au-design'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-au-design');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.match(x.note,/视觉相似度/);A.match(h.instruction,/不构成新颖性/);});
t('IPONZ supports official logo image check and manual feature narrowing',()=>{const x=R.get('v4-nz-trademark'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-nz-trademark');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.match(x.note,/AI 提取特征/);A.match(h.instruction,/商品\/服务类别/);});
t('WIPO official image search is manual-only because robot queries and scraping are prohibited',()=>{const x=R.get('v4-wipo-brand'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-wipo-brand');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.match(x.note,/禁止机器人自动查询/);A.match(h.instruction,/不得代为提交或采集/);A.equal(h.status,'MANUAL_ONLY');});
t('TMview upload handoff enforces documented formats and 2MB cap',()=>{const x=R.get('v4-tmview'),h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-tmview');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.equal(h.maxBytes,2000000);A.deepEqual(Array.from(h.limits.formats),['jpg','png','gif','tiff']);A.equal(h.limits.minWidthExclusive,100);});
t('unknown provider upload size remains unspecified instead of assuming 8MB',()=>{const h=ctx.V4Expansion.handoff(ctx.V4VisualCandidates,'v4-getty');A.equal(h.maxBytes,null);A.equal(h.limits.maxBytes,undefined);});


t('every manual-mode candidate in the visual lab has a usable handoff record',()=>{const rows=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).filter(x=>x.mode==='manual');A.equal(rows.length,21);const all=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion);for(const x of rows){const h=ctx.V4Expansion.handoff(all,x.id);A.equal(h.id,x.id);A.equal(h.status,'MANUAL_ONLY');A.ok(h.home.startsWith('https://'));A.ok(h.source.startsWith('https://'));A.ok(h.instruction.length>10);}});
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
t('Pic Detective commercial integration requires prior written authorization',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-picdetective');A.ok(x.note.includes('书面授权'));A.ok(x.note.includes('不集成其搜索服务'));});
t('Dreamstime PhotoEye is not misrepresented as reverse image search',()=>{const x=R.get('v4-dreamstime');A.equal(x.evidence,'provider-doc');A.ok(x.note.includes('不是反向图片搜索'));});
t('1688 Taobao and AliExpress remain third-party aggregation evidence',()=>{for(const id of ['v4-1688','v4-taobao','v4-aliexpress']){const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id===id);A.equal(x.evidence,'community-list');A.ok(x.note.includes('第三方'));}});


t('canonical JavaScript and JSON candidate catalogs remain byte-equivalent in data',()=>{const json=JSON.parse(read('research/v4-visual-lab/catalog.json'));A.deepEqual(json,ctx.V4VisualCandidates);});
t('360 visual search source is not contaminated by unrelated provider evidence',()=>{const x=R.get('v4-360-visual');A.equal(x.evidence,'provider-doc');A.equal(x.mode,'manual');A.equal(x.source,'https://st.so.com/');A.ok(x.note.includes('2MB'));});


t('Stocksy visual search remains manual and is not a global reverse-search engine',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-stocksy');A.equal(x.mode,'manual');A.ok(x.note.includes('不是全网反搜'));});
t('Pond5 visual search is limited to its similar-video library',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-pond5');A.equal(x.source,'https://www.pond5.com/help/en/articles/10086049-searching-using-pond5-visually-similar-search');A.ok(x.note.includes('库内相似素材搜索'));A.ok(x.note.includes('不是全网反搜'));});
t('Alibaba image product search is explicitly a manual handoff',()=>{const x=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion).find(x=>x.id==='v4-alibaba');A.equal(x.mode,'manual');A.ok(x.source.includes('seller.alibaba.com'));A.ok(x.note.includes('Upload Image'));});
t('Alibaba Upload Image has a complete manual-only handoff without implying automation permission',()=>{const all=ctx.V4CandidatesN.catalog(ctx.V4VisualCandidates,ctx.V4Expansion),x=all.find(x=>x.id==='v4-alibaba'),h=ctx.V4Expansion.handoff(all,'v4-alibaba');A.equal(x.mode,'manual');A.equal(h.status,'MANUAL_ONLY');A.match(h.instruction,/站内商品检索/);A.match(h.instruction,/不自动上传、提交、采集或下单/);});

console.log('TOTAL',n,'PASS; local pure-JS registry contracts, no host-site claims');
