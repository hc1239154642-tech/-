/* Site-facing visual search entry detection.
 * No private endpoints, no synthetic mouse "trusted" events, and no Pin creation.
 * Structural evidence outranks translated text; all labels are bounded DOM text.
 */
(function(root,factory){
 const api=factory();
 if(root)root.JingSouVisualEntry=api;
 if(typeof module==="object"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const YANDEX_LABELS=[
  /search (?:by|with|using) (?:an? )?(?:image|photo|picture)|(?:upload|choose|select) (?:an? )?(?:image|photo|picture)|camera/i,
  /поиск по (?:картинке|фото|изображению)|загрузить (?:изображение|фото|картинку)|выбрать файл/i,
  /görsel(?:le| ile| arama|i yükle| yükle| ile ara)|görsele göre|fotoğraf(?:la| yükle|la aramayı kullanarak)|resim(?:le| yükle)|kamerayla|fotoğraf yükle/i,
  /сурет(?:пен| бойынша| арқылы|ті жүктеу)|файлды таңдау|фотомен іздеу/i,
  /rasm(?: bo.yicha| orqali| bilan| yukla)|surat(?: bo.yicha| orqali| yukla)|rasmni yuklash/i,
  /şəkil(?:lə| üzrə| axtar| yüklə)|foto ilə axtar/i,
  /სურათით ძიება|სურათის ატვირთვა|ფოტოთი ძებნა/i,
  /որոնել նկարով|որոնում ըստ պատկերի|վերբեռնել նկար/i,
  /пошук па (?:выяве|фота)|загрузіць выяву/i,
  /căutare după imagine|caută după imagine|încarcă imaginea/i
 ];
 const NEGATIVE=/(?:^|[^a-z])(?:avatar|profile|account|portrait|user[\s_-]*photo|face(?:[\s_-]*(?:upload|photo|image|recognition))?|selfie|video|audio|voice|microphone|create[\s_-]*pin|pin[\s_-]*create|new[\s_-]*pin|pinterest[\s_-]*ads|создать\s+пин)(?:$|[^a-z])/i;
 const NEGATIVE_TEXT=/头像|个人资料|個人資料|登录|登入|验证码|驗證碼|发布作品|發佈作品|login|captcha|attachment|附件/i;
 const isNegativeEvidence=value=>NEGATIVE.test(String(value||""))||NEGATIVE_TEXT.test(String(value||""));
 const clickedControls=new WeakSet();
 const normalize=s=>String(s||"").toLowerCase().normalize("NFKC").replace(/[’‘ʼʻʹ]/g,"'").replace(/\s+/g," ").trim().slice(0,220);
 const present=node=>{
  if(!node||node.disabled||node.getAttribute?.("aria-disabled")==="true")return false;
  const rect=node.getBoundingClientRect?.();
  if(!rect||rect.width<=0||rect.height<=0)return false;
  const style=typeof getComputedStyle==="function"?getComputedStyle(node):null;
  return style?.visibility!=="hidden"&&style?.display!=="none";
 };
 const evidence=node=>{
  if(!node)return "";
  return [
   node.getAttribute?.("aria-label"),node.getAttribute?.("title"),
   node.getAttribute?.("data-testid"),node.getAttribute?.("data-test-id"),
   node.getAttribute?.("data-tooltip"),node.getAttribute?.("id"),node.getAttribute?.("name"),
   node.getAttribute?.("class"),
   node.textContent?.trim().slice(0,100)
  ].filter(Boolean).join(" ").slice(0,430);
 };
 // Shared final handoff safety for both specialized and generic file selectors.
 // Do not inspect ancestor textContent: surrounding feeds may contain unrelated actions.
 function inputEvidence(n){
  const parts=[evidence(n),...Array.from(n.labels||[]).map(evidence)];
  const structural=x=>[x.id,x.getAttribute("name"),x.getAttribute("class"),x.getAttribute("aria-label"),x.getAttribute("title"),x.getAttribute("data-testid"),x.getAttribute("data-test-id")].join(" ");
  for(let x=n.parentElement||n.getRootNode?.()?.host,i=0;x&&i<12;x=x.parentElement||x.getRootNode?.()?.host,i++)parts.push(structural(x));
  if(n.form)parts.push(structural(n.form));
  return parts.join(" ").normalize("NFKC");
 }
 function safeFileInput(n,{allowFile=false,allowDisabled=false,file=null}={}){
  if(!n||n.localName!=="input"||n.type!=="file"||!n.isConnected||
     (!allowDisabled&&(n.disabled||n.matches(":disabled")))||
     (allowDisabled&&n.matches(":disabled")&&!n.disabled)||
     n.hasAttribute?.("capture")||n.getAttribute?.("aria-disabled")==="true"||(!allowFile&&n.files?.length))return false;
  for(let x=n;x;x=x.getRootNode?.()?.host){if(x.closest("[inert],[aria-disabled=true]"))return false;}
  const parts=inputEvidence(n),accept=String(n.accept||"").toLowerCase();
  if(isNegativeEvidence(parts)||/video|audio|pdf/i.test(accept))return false;
  if(accept&&!/image\/|\.(?:jpe?g|png|webp|gif|bmp|avif|tiff?|svg|heic|heif)/i.test(accept))return false;
  if(file&&accept){
    const mime=String(file.type||"").toLowerCase(),name=String(file.name||"").toLowerCase();
    if(!accept.split(",").map(x=>x.trim()).some(x=>x==="image/*"||x===mime||x.startsWith(".")&&(name.endsWith(x)||mime==="image/jpeg"&&/^\.jpe?g$/.test(x))))return false;
  }
  return true;
 }
 // R07: a drag surface is an explicit semantic search target, not a
 // fallback for ambiguous file inputs. Reuse the negative ancestor policy.
 function safeDropTarget(n){
  return !!n&&n.isConnected&&present(n)&&n.matches('input[placeholder]:not([type=file]),textarea[placeholder]')&&
   !n.matches(':disabled,[readonly],[aria-disabled=true]')&&!n.closest('[hidden],[inert],[aria-hidden=true],[aria-disabled=true]')&&
   /拖拽图片|拖曳圖片|粘贴图片网址/.test(n.getAttribute('placeholder')||'')&&
   !isNegativeEvidence(inputEvidence(n));
 }
 // R06/R08/R13: generic upload rules may identify a control, not override
 // ambiguity or the shared negative evidence policy. Inspect open shadow roots
 // only; a truncated observation is not sufficient authorization to upload.
 function selectExplicitInput(root,selectors,{requireSemantic=false}={}){
  if(!Array.isArray(selectors)||!selectors.length||selectors.some(s=>typeof s!=="string"||!s))return {status:"unsupported"};
  const queue=[root],seen=new Set(),matches=new Set();let nodes=0;
  try{while(queue.length){
    const scope=queue.shift();if(!scope||seen.has(scope))continue;
    if(seen.size>=32)return {status:"ambiguous"};seen.add(scope);
    for(const selector of selectors)for(const n of scope.querySelectorAll(selector)){matches.add(n);if(matches.size>64)return {status:"ambiguous"};}
    for(const n of scope.querySelectorAll("*")){if(++nodes>20000)return {status:"ambiguous"};if(n.shadowRoot)queue.push(n.shadowRoot);}
  }}catch{return {status:"unsupported"};}
  const eligible=[...matches].filter(n=>{
    if(!safeFileInput(n))return false;
    const parts=inputEvidence(n);
    return !requireSemantic||/以图搜图|以圖搜圖|按图搜索|按圖搜尋|上传图片|上傳圖片|识图|識圖|visual.?search|image.?search|search.?by.?image|reverse.?image/i.test(parts)||YANDEX_LABELS.some(re=>re.test(parts));
  });
  if(eligible.length===1)return {status:"input-ready",input:eligible[0]};
  return {status:eligible.length>1?"ambiguous":matches.size?"unsafe":"not-found"};
 }
 // Traverse open Web Component shadow roots without inspecting arbitrary iframes,
 // performing unbounded tree walks, or assuming every upload input is Lens.
 const queryDeepSnapshot=(root,selector,frames=false)=>{
  const queue=[],queued=new Set(),seen=new Set(),found=[],reasons=[];
  const MAX_SCOPES=16,MAX_NODES=2500,MAX_FRAMES=2500;
  let scannedNodes=0,scannedFrames=0,excludedCrossOriginFrames=0,excludedUnreadableFrames=0,stop=false;
  const mark=reason=>{if(!reasons.includes(reason))reasons.push(reason);};
  const enqueue=scope=>{
   if(!scope||seen.has(scope)||queued.has(scope))return;
   if(seen.size+queue.length>=MAX_SCOPES){mark("scope-limit");return;}
   queue.push(scope);queued.add(scope);
  };
  if(!root)mark("root-unavailable");else enqueue(root);
  while(queue.length&&!stop){
   const scope=queue.shift();queued.delete(scope);
   if(!scope||seen.has(scope))continue;
   if(seen.size>=MAX_SCOPES){mark("scope-limit");break;}
   seen.add(scope);
   const limit=scope===root?220:90;let matched=0;
   try{
    for(const node of scope.querySelectorAll?.(selector)||[]){
     if(matched>=limit){mark(scope===root?"root-selector-limit":"shadow-selector-limit");break;}
     matched++;found.push(node);
    }
   }catch{mark("selector-query-failed");}
   if(frames){
    try{
     for(const frame of scope.querySelectorAll?.("iframe")||[]){
      if(++scannedFrames>MAX_FRAMES){mark("frame-scan-limit");stop=true;break;}
      try{
       const doc=frame.contentDocument;
       if(!doc){excludedUnreadableFrames++;mark("frame-unreadable");continue;}
       const origin=doc.location?.origin;
       if(!origin){excludedUnreadableFrames++;mark("frame-origin-unreadable");continue;}
       if(origin!==root.location?.origin){excludedCrossOriginFrames++;mark("frame-cross-origin");continue;}
       enqueue(doc);
      }catch{excludedUnreadableFrames++;mark("frame-query-failed");}
     }
    }catch{mark("frame-query-failed");}
   }
   if(stop)break;
   try{
    for(const node of scope.querySelectorAll?.("*")||[]){
     if(++scannedNodes>MAX_NODES){mark("scope-scan-limit");stop=true;break;}
     if(node.shadowRoot)enqueue(node.shadowRoot);
    }
   }catch{mark("scope-scan-failed");}
  }
  if(queue.length)mark("scope-limit");
  return {items:[...new Set(found)],complete:reasons.length===0,truncationReasons:reasons,
   scopeCount:seen.size,scannedNodes,scannedFrames,excludedCrossOriginFrames,excludedUnreadableFrames,excludedFrames:excludedCrossOriginFrames+excludedUnreadableFrames};
 };
 const incompleteProbe=(snapshot,metrics={})=>({status:"ambiguous",metrics:{...metrics,probeComplete:false,probeIncomplete:true,truncated:true,truncationReasons:snapshot.truncationReasons||[],scopeCount:snapshot.scopeCount||0,scannedNodes:snapshot.scannedNodes||0,scannedFrames:snapshot.scannedFrames||0,excludedCrossOriginFrames:snapshot.excludedCrossOriginFrames||0,excludedUnreadableFrames:snapshot.excludedUnreadableFrames||0,excludedFrames:snapshot.excludedFrames||0,observed:snapshot.items?.length||0}});
 const descendants=root=>queryDeepSnapshot(root,"button,[role='button'],a[role='button'],label[for],span[role='button'],[class*='CbirButton' i],[class*='SearchByImage' i]");
 const rankedInputSurface=(root,engine)=>{
  const fileProbe=queryDeepSnapshot(root,"input[type='file']");
  if(!fileProbe.complete)return incompleteProbe(fileProbe,{fileInputs:fileProbe.items.length,eligibleInputs:0,rankedInputs:0});
  const loc=root.location||globalThis.location;
  const structural=node=>{
   const parts=[];let current=node;
   for(let depth=0;current&&depth<9;depth++,current=current.parentElement)parts.push(current.id,current.className,current.getAttribute?.("data-test-id"),current.getAttribute?.("data-testid"),current.getAttribute?.("aria-label"),current.getAttribute?.("title"));
   return parts.filter(Boolean).join(" ");
  };
  const relevant=fileProbe.items.map(node=>{
   const str=evidence(node)+" "+structural(node),accept=normalize(node.getAttribute?.("accept")||"");
   let score=0;
   if(accept.includes("image/")||/\.(?:jpe?g|png|webp|gif|avif|bmp|heic|heif|tiff?)/.test(accept))score+=5;
   if(engine==="pinterest"){
    if(/lens-file-upload|lens.*(?:file|upload)/i.test(str))score+=13;
    if(/lens-search/i.test(loc?.pathname||""))score+=2;
   }else{
    if(/cbir|searchbyimage|search-by-image|image.?search/i.test(str))score+=12;
    else if(/upload|image|photo|picture|camera|загруз|görsel|сурет/i.test(str))score+=6;
    if(node.closest?.("[role='dialog'],[class*='Cbir' i],[class*='ImageSearch' i]"))score+=3;
   }
   return {node,score,str};
  }).sort((a,b)=>b.score-a.score);
  const candidates=relevant.filter(row=>row.score>=(engine==="pinterest"?12:8));
  if(!candidates.length)return {status:"not-found"};
  if(candidates[1]?.score===candidates[0].score)return {status:"ambiguous"};
  const input=candidates[0].node;
  if(!safeFileInput(input,{allowFile:true}))return {status:"unsafe"};
  if(input.files?.length)return {status:"busy"};
  return {status:"input-ready",input};
 };
 const yandexPanelInput=(root)=>{
  const loc=root.location||globalThis.location;
  if(!loc||loc.protocol!=="https:"||!/^(?:www\.)?(?:yandex\.com|yandex\.ru|ya\.ru|yandex\.com\.tr|yandex\.kz|yandex\.by|yandex\.uz|yandex\.az|yandex\.md|yandex\.com\.am|yandex\.com\.ge)$/i.test(loc.hostname)||
    !/^(?:\/|\/images(?:\/|$)|\/gorsel(?:\/|$))/i.test(loc.pathname))return {status:"not-found"};
  const panels=queryDeepSnapshot(root,"[class*='CbirPanel-FileControls']");
  const files=queryDeepSnapshot(root,"input[type='file']");
  if(!panels.complete||!files.complete)return incompleteProbe(!panels.complete?panels:files,{fileInputs:files.items.length,eligibleInputs:0,rankedInputs:0,entryControls:0});
  const visiblePanels=panels.items.filter(present);
  if(!visiblePanels.length)return {status:"not-found"};
  const context=node=>{
   const parts=[];let current=node;
   for(let depth=0;current&&depth<9;depth++,current=current.parentElement)parts.push(current.id,current.className,current.getAttribute?.("data-test-id"),current.getAttribute?.("data-testid"),current.getAttribute?.("aria-label"),current.getAttribute?.("title"));
   return parts.filter(Boolean).join(" ");
  };
  const eligible=files.items.filter(node=>{
   const details=evidence(node)+" "+context(node),accept=String(node.getAttribute?.("accept")||node.accept||"").toLowerCase();
   const cbir=/CbirPanel-FileControls|CbirCore-FileInput/i.test(details);
   return safeFileInput(node,{allowFile:true})&&!isNegativeEvidence(details)&&(cbir||accept.includes("image/")||/\.(?:jpe?g|png|webp|gif|bmp|avif|heic|heif|tiff?)/i.test(accept));
  });
  const scoped=eligible.filter(node=>/CbirPanel-FileControls|CbirCore-FileInput/i.test(context(node)));
  const candidates=scoped.length?scoped:eligible;
  const metrics={fileInputs:files.items.length,eligibleInputs:eligible.length,rankedInputs:candidates.length,entryControls:0,probeComplete:true,probeStrategy:"yandex-cbir-panel",panelCount:visiblePanels.length};
  if(candidates.length>1)return {status:"ambiguous",metrics};
  if(!candidates.length)return {status:"panel-open",metrics};
  const input=candidates[0];
  return input.files?.length?{status:"busy",metrics}:{status:"input-ready",input,metrics};
 };
 const inputCandidates=(root,engine)=>{const result=rankedInputSurface(root,engine);return result.status==="input-ready"?result.input:result.status==="ambiguous"?result:null;};
 function isNativeFilePickerLabel(node,root){
  if(node?.localName!=="label")return false;
  if(node.control?.type==="file")return true;
  const id=String(node.htmlFor||node.getAttribute?.("for")||"");
  if(!id)return false;
  if(/^(?:image-search|.*(?:file|upload|picker).*)$/i.test(id))return true;
  try{return [...(root.querySelectorAll("input[type='file']")||[])].some(input=>String(input.id||input.getAttribute?.("id")||"")===id);}
  catch{return false;}
}
function chooseControl(root,engine){
  if(engine==="pinterest"){const result=pinterestSurface(root);return result.status==="button-ready"?result.button:result.status==="not-found"?null:result;}
  const labels=YANDEX_LABELS;
  let ranked=[];
  const nodeProbe=descendants(root);
  if(!nodeProbe.complete)return incompleteProbe(nodeProbe,{entryControls:0});
  for(const node of nodeProbe.items){
   if(!present(node)||isNativeFilePickerLabel(node,root))continue;
   const classText=String(node?.getAttribute?.("class")||node?.className||"");
   if(engine==="yandex"&&(node.matches?.("button.CbirPanel-FileControlsButton")||/(?:^|\s)CbirPanel-FileControlsButton(?:\s|$)/.test(classText)))continue;
   const str=evidence(node),normalized=normalize(str);
   if(isNegativeEvidence(str))continue;
   let score=0;

     if(node.matches?.("[class*='CbirButton' i],[class*='SearchByImage' i],[data-testid*='cbir' i],[data-testid*='image-search' i],[data-test-id*='cbir' i]"))score+=16;
     if(/cbir|searchbyimage|search-by-image|camera/i.test(str))score+=9;
     if(node.querySelector?.("svg.search3__svg_camera"))score+=16;
     if(/görsel yükle|fotoğrafla aramayı kullanarak|görselle ara/i.test(normalized))score+=9;
     if(node.closest?.("[class*='search' i],header,[role='search']"))score+=3;
   if(labels.some(re=>re.test(normalized)))score+=9;
   if(score<8)continue;
   ranked.push({node,score});
  }
  ranked.sort((a,b)=>b.score-a.score);
  return ranked[0]&&(!ranked[1]||ranked[0].score>ranked[1].score)?ranked[0].node:null;
 }

 const PIN_CAMERA_PATH="M2 19c0 1.1.9 2 2 2h11v2H4";
 const PIN_CAMERA_LABEL=/lens|visual.?search|image.?search|search (?:by|with|using) (?:an? )?image|search images|find similar images|画像で検索|画像から検索|画像検索|以图搜图|识图|圖片搜尋|图片搜索|按图搜索|按图片搜索/i;
 const PIN_PANEL_LABEL=/上传图片进行搜索|上傳圖片進行搜尋|选择一个文件或将文件拖放到此处|upload (?:an? )?image(?: to search)?|upload (?:a )?photo|choose a file or drag and drop|画像をアップロードして検索|画像をアップロード|画像を選択|bild hochladen.*suchen/i;
 const SITE_ENTRY=Object.freeze({
  lenso:"button.editor-settings__upload-button",
  "yandex-kz":"label[for='image-search'][data-testid='image-search.choose'],label[for='image-search']",
  "yandex-kz-reverse-images":"label[for='image-search'][data-testid='image-search.choose'],label[for='image-search']",
  "znzmo-visual":"svg use[href='#icon-a-26-tusou'],svg use[*|href='#icon-a-26-tusou']",
  "jjkjnet-visual":"#upload_sotu_btn",
  "3d66-image":".search_image_search,svg use[href='#tepeng-paizhao'],svg use[*|href='#tepeng-paizhao']"
 });
 const SPECIFIC={
  yandex:{panel:"[class*='Cbir' i],[class*='SearchByImage' i]",button:"[class*='CbirButton' i],[class*='SearchByImage' i],[data-testid*='cbir' i],[data-testid*='image-search' i],[data-test-id*='cbir' i],button:has(svg.search3__svg_camera),[role=button]:has(svg.search3__svg_camera),[aria-label*='görselle ara' i],[title*='görselle ara' i],[aria-label*='görsel yükle' i],[title*='görsel yükle' i],[aria-label*='fotoğrafla aramayı kullanarak' i]"},
  google:{panel:"div[jsname=QdEQIc],[class*=lens i],[data-lens-action]",input:"input[name='encoded_image'],input[jsname='pvR4Pb'],input[id*='lens' i],input[name*='lens' i]",button:"[data-lens-action],div[role=button][jsname=R5mgy],button:has(svg.hWdRGb),[role=button]:has(svg.hWdRGb),[aria-label*='Search by image' i],[title*='Search by image' i],[aria-label*='按图搜索'],[aria-label*='按图片搜索'],[aria-label*='Google Lens' i],[aria-label*='以圖片搜尋'],[aria-label*='使用圖片搜尋'],[aria-label*='依圖片搜尋'],[aria-label*='按圖片搜尋'],[title*='以圖片搜尋'],[aria-label*='以图搜图'],[aria-label*='以圖搜尋'],[aria-label*='以图搜索'],[aria-label*='画像で検索'],[aria-label*='Bild suchen' i],[aria-label*='recherche par image' i]",evidence:/lens|encoded_image|search.?by.?image|image.?search/i},
  bing:{panel:"#sbi_b,#sbi_bq,#sbi_upload,#sb_brtext,[id^=sb_img i],[id*=sbi i],[data-testid*=visualsearch i]",input:"#sb_fileinput,#sbi_file,input[type=file][name*='sbi' i],input[type=file][id*='sbi' i],input[type=file][id*='visual' i]",button:"#sb_sbiv,#sbi_b,#sb_brtext,[data-testid*='visualsearch' i],[aria-label*='visual search' i],[aria-label*='search by image' i],[aria-label*='视觉搜索'],[aria-label*='使用图像搜索'],[aria-label*='按图搜索'],[aria-label*='以图搜图'],[title*='视觉搜索'],[title*='visual search' i],[title*='search by image' i]",evidence:/sbi|sb_fileinput|visual.?search|image.?search/i},
  baidu:{input:"input[type=file][name='image'],input[type=file][name='file'],input[type=file][id*='upload' i]",button:"[aria-label*='识图'],[title*='识图'],[aria-label*='上传图片'],[title*='上传图片'],[class*='upload-btn' i]",evidence:/upload|image.?search|image.?file|识图|上传图片/i},
  sogou:{input:"input[type=file][name='pic'],input[type=file][name='image'],input[type=file][id*='upload' i]",button:"[aria-label*='识图'],[title*='识图'],[aria-label*='以图搜图'],[title*='以图搜图'],[class*='camera' i],[class*='pic-upload' i]",evidence:/upload|camera|image.?search|pic.?search|识图/i}
 };
 function scanSpecific(type,root){
  const spec=SPECIFIC[type],frames=type==="google"||type==="bing"||type==="baidu";
  const fileProbe=queryDeepSnapshot(root,"input[type='file']",frames);
  if(!fileProbe.complete)return incompleteProbe(fileProbe,{fileInputs:fileProbe.items.length,eligibleInputs:0,rankedInputs:0});
  const rawFiles=[...new Set(fileProbe.items)];
  const files=rawFiles.filter(n=>{
    const parts=[evidence(n),n.parentElement?.id,n.parentElement?.className,n.parentElement?.getAttribute?.("aria-label")].join(" ");
    const accept=normalize(n.getAttribute?.("accept")||"");
    return !n.disabled&&!n.hasAttribute?.("capture")&&!isNegativeEvidence(parts)&&!/video|audio|pdf/.test(accept);
  });
  const ranked=files.map(n=>{
   const details=[evidence(n),n.parentElement?.className,n.parentElement?.id].join(" ");
   const explicit=n.matches?.(spec.input)===true;
   const accepts=/image\/|\.(?:jpe?g|png|webp|gif|bmp|avif)/i.test(n.getAttribute?.("accept")||"");
   const label=[...(n.labels||[])].some(l=>/^(?:上传图像|上传图片|上傳圖片|上傳圖像|upload (?:an? )?(?:image|picture)|choose (?:an? )?image|select (?:an? )?image)$/i.test(normalize(l.textContent)));
   const panel=Boolean(spec.panel&&n.closest?.(spec.panel));
   return {n,score:(explicit?20:0)+(spec.evidence.test(details)?8:0)+(accepts?5:0)+(panel&&accepts?10:0)+(panel&&label?12:0)};
  }).sort((a,b)=>b.score-a.score);
  const sole=(type==="baidu"||type==="sogou")&&files.length===1&&
    /image\/|\.(?:jpe?g|png|webp|gif|bmp)/i.test(files[0].getAttribute?.("accept")||"");
  const metrics={fileInputs:rawFiles.length,eligibleInputs:files.length,rankedInputs:ranked.filter(x=>x.score>=13).length};
  if(ranked[0]&&(ranked[0].score>=13||sole)&&(!ranked[1]||ranked[0].score>ranked[1].score))
   return ranked[0].n.files?.length?{status:"busy",metrics}:{status:"input-ready",input:ranked[0].n,metrics};
  if(ranked.length>1&&ranked[0].score>=13&&ranked[0].score===ranked[1].score)return {status:"ambiguous",metrics};
  const controlProbe=queryDeepSnapshot(root,spec.button,frames);
  if(!controlProbe.complete)return incompleteProbe(controlProbe,{fileInputs:rawFiles.length,eligibleInputs:files.length,rankedInputs:ranked.filter(x=>x.score>=13).length});
  const controls=[...new Set(controlProbe.items)].filter(n=>present(n)&&!isNegativeEvidence(evidence(n)));
  const targets=[...new Set(controls.map(n=>n.closest?.("button,[role=button],a,label,[tabindex]")||n))].filter(node=>present(node)&&!isNativeFilePickerLabel(node,root));
  if(targets.length>1)return {status:"ambiguous",metrics:{...metrics,entryControls:targets.length}};
  const button=targets[0];
  return button?{status:"button-ready",button,metrics:{...metrics,entryControls:targets.length}}:{status:"not-found",metrics:{...metrics,entryControls:0}};
 }

 const YANDEX_TR_BUTTON_SELECTOR="[class*='CbirButton' i],[class*='SearchByImage' i],[data-testid*='cbir' i],[data-testid*='image-search' i],[data-test-id*='cbir' i],[aria-label*='görselle ara' i],[title*='görselle ara' i],[aria-label*='görsel yükle' i],[title*='görsel yükle' i],[aria-label*='fotoğrafla aramayı kullanarak' i]";
 function scanProviderPanelInput(type,root){
  const spec=SPECIFIC[type],probe=queryDeepSnapshot(root,"input[type='file']",true);
  const onlyCrossOrigin=!probe.complete&&probe.truncationReasons?.length>0&&probe.truncationReasons.every(reason=>reason==="frame-cross-origin");
  const metrics={fileInputs:probe.items.length,eligibleInputs:0,rankedInputs:0,entryControls:0,probeComplete:probe.complete,
    excludedCrossOriginFrames:probe.excludedCrossOriginFrames||0,scannedFrames:probe.scannedFrames||0,probeStrategy:"provider-panel-scoped"};
  if(!probe.complete&&!onlyCrossOrigin)return incompleteProbe(probe,metrics);
  const panelFor=node=>{
    let providerPanel=null;try{providerPanel=node.closest?.(spec.panel)||null;}catch{}
    if(providerPanel&&providerPanel!==node)return true;
    let dialogAncestor=null;try{dialogAncestor=node.closest?.("[role='dialog'],[aria-modal='true']")||null;}catch{}
    if(dialogAncestor){
      const dialogEvidence=String(dialogAncestor.innerText||dialogAncestor.textContent||"").slice(0,1600);
      const dialogSemantic=/visual.?search|image.?search|search by image|upload (?:an? )?(?:image|photo)|add (?:an? )?(?:image|photo)|drag.{0,30}image|图片.{0,12}(?:上传|搜索)|画像.{0,12}(?:アップロード|検索)/i.test(dialogEvidence);
      if(dialogSemantic&&!isNegativeEvidence(dialogEvidence))return true;
    }
    let current=node.parentElement;
    for(let depth=0;current&&depth<9;depth++,current=current.parentElement){
      const attrs=[current.id,current.className,current.getAttribute?.("data-testid"),current.getAttribute?.("data-test-id"),current.getAttribute?.("aria-label"),current.getAttribute?.("title")].filter(Boolean).join(" ");
      let exact=false;try{exact=Boolean(current.matches?.(spec.panel));}catch{}
      if(exact)return true;
      let dialog=false;try{dialog=Boolean(current.matches?.("[role='dialog'],[aria-modal='true']"));}catch{}
      const dialogText=dialog?String(current.innerText||current.textContent||"").slice(0,1600):"";
      const semantic=/visual.?search|image.?search|search by image|upload (?:an? )?(?:image|photo)|add (?:an? )?(?:image|photo)|drag.{0,30}image|图片.{0,12}(?:上传|搜索)|画像.{0,12}(?:アップロード|検索)/i.test(attrs+" "+dialogText);
      if(dialog&&semantic)return true;
      if(isNegativeEvidence(attrs+" "+dialogText))return false;
    }
    return false;
  };
  const eligible=[...new Set(probe.items)].filter(node=>{
    const accept=String(node.getAttribute?.("accept")||node.accept||"").toLowerCase();
    return panelFor(node)&&safeFileInput(node,{allowFile:true})&&(accept.includes("image/")||/\.(?:jpe?g|png|webp|gif|bmp|avif|heic|heif)/i.test(accept));
  });
  metrics.eligibleInputs=eligible.length;metrics.rankedInputs=eligible.length;metrics.probeStrategy="provider-panel-or-semantic-dialog";
  if(eligible.length>1)return {status:"ambiguous",metrics};
  if(!eligible.length)return onlyCrossOrigin?incompleteProbe(probe,metrics):{status:"not-found",metrics};
  const input=eligible[0];
  return input.files?.length?{status:"busy",metrics}:{status:"input-ready",input,metrics};
 }
 function scanProviderEntryButton(type,root,selector=SPECIFIC[type].button){
  const frames=type==="google"||type==="bing"||type==="baidu";
  const probe=queryDeepSnapshot(root,selector,frames);
  const base={fileInputs:0,eligibleInputs:0,rankedInputs:0,entryControls:0};
  if(!probe.complete)return incompleteProbe(probe,base);
  const controls=[...new Set(probe.items)].filter(node=>present(node)&&!isNegativeEvidence(evidence(node)));
  const interactiveSelector="button,[role=button],a,label,[tabindex]";
  const targets=[...new Set(controls.flatMap(node=>{
   if(node.matches?.(interactiveSelector))return [node];
   const ancestor=node.closest?.(interactiveSelector);
   if(ancestor)return [ancestor];
   return [...(node.querySelectorAll?.(interactiveSelector)||[])];
  }))].filter(present);
  const metrics={...base,entryControls:targets.length};
  if(targets.length>1)return {status:"ambiguous",metrics};
  return targets.length?{status:"button-ready",button:targets[0],metrics}:{status:"not-found",metrics};
 }

 // R3.8: real-host DOM fixtures, independent of translated text and CSS visibility.
 // Exact identity must be unique; disabled/capture/profile inputs never win.
 function googleFrameCoverage(root){
 const reasons=[];let scannedFrames=0,excludedCrossOriginFrames=0,excludedUnreadableFrames=0;
 const mark=reason=>{if(!reasons.includes(reason))reasons.push(reason);};
 try{
  const frames=[...(root.querySelectorAll("iframe")||[])];
  if(frames.length>2500){scannedFrames=2500;mark("frame-scan-limit");}
  else{
   const rootOrigin=root.location?.origin||"";
   for(const frame of frames){
    scannedFrames++;
    try{
     const doc=frame.contentDocument;
     if(!doc){
      const frameSrc=String(frame?.getAttribute?.("src")||frame?.src||"").trim();
      let frameOrigin="";try{if(frameSrc&&rootOrigin)frameOrigin=new URL(frameSrc,rootOrigin+"/").origin;}catch{}
      if(frameOrigin&&frameOrigin!=="null"&&frameOrigin!==rootOrigin){excludedCrossOriginFrames++;mark("frame-cross-origin");}
      else{excludedUnreadableFrames++;mark("frame-unreadable");}
      continue;
     }
     const origin=doc.location?.origin;
     if(!origin){excludedUnreadableFrames++;mark("frame-origin-unreadable");continue;}
     if(origin!==rootOrigin){excludedCrossOriginFrames++;mark("frame-cross-origin");}
    }catch{excludedUnreadableFrames++;mark("frame-query-failed");}
   }
  }
 }catch{mark("frame-query-failed");}
 return {scannedFrames,excludedCrossOriginFrames,excludedUnreadableFrames,
  excludedFrames:excludedCrossOriginFrames+excludedUnreadableFrames,
  probeComplete:reasons.length===0,probeIncomplete:reasons.length>0,truncated:reasons.length>0,truncationReasons:reasons};
}
function exactHostInput(type,root){
   const exactSelector=type==="pinterest"?"input#lens-file-upload[type=file],input[data-test-id='lens-file-upload'][type=file]":type==="lenso"?"input.upload-input[type=file]":"";
   // Provider-owned stable identifiers are queried directly before the bounded
   // whole-document census. Large unrelated feeds must not hide a positively
   // identified Bing/Google upload input behind the generic 2,500-node cap.
   const providerSelector=type==="google"?"input[type='file'][name='encoded_image'],input[type='file'][jsname='pvR4Pb']":type==="bing"?"#sb_fileinput[type='file'],#sbi_file[type='file']":type==="yandex"?"input.CbirCore-FileInput[type='file'],input[type='file']#image-search.image-search__picker":"";
   if(providerSelector){
    let direct=[];
    try{direct=[...new Set(root.querySelectorAll(providerSelector)||[])];}
    catch{return {status:"unsupported",metrics:{probeStrategy:"provider-exact-direct",probeComplete:false}};}
    let googleUploadModal=null,googleUploadModalCount=0,googleUploadModalTriggerCount=0,observedDirectCount=direct.length;
    if(type==="google"){
     let modals=[];
     try{modals=[...new Set(root.querySelectorAll("div[jsname='QdEQIc']")||[])].filter(present);}
     catch{return {status:"unsupported",metrics:{fileInputs:direct.length,eligibleInputs:0,rankedInputs:0,entryControls:0,probeComplete:false,probeStrategy:"google-upload-modal"}};}
     googleUploadModalCount=modals.length;
     if(modals.length>1)return {status:"ambiguous",metrics:{fileInputs:direct.length,eligibleInputs:direct.length,rankedInputs:direct.length,entryControls:0,probeComplete:true,probeStrategy:"google-upload-modal",googleUploadModalCount:modals.length}};
     if(modals.length===1){
      googleUploadModal=modals[0];
      let uploadTriggers=[];
      try{uploadTriggers=[...new Set(googleUploadModal.querySelectorAll("span[jsname='tAPGc'][role='button']")||[])].filter(present);}
      catch{return {status:"unsupported",metrics:{fileInputs:direct.length,eligibleInputs:0,rankedInputs:0,entryControls:0,probeComplete:false,probeStrategy:"google-upload-modal"}};}
      googleUploadModalTriggerCount=uploadTriggers.length;
      if(uploadTriggers.length>1)return {status:"ambiguous",metrics:{fileInputs:direct.length,eligibleInputs:direct.length,rankedInputs:direct.length,entryControls:0,probeComplete:true,probeStrategy:"google-upload-modal",googleUploadModalCount:1,googleUploadModalTriggerCount:uploadTriggers.length}};
      if(uploadTriggers.length!==1)return {status:"unsafe",metrics:{fileInputs:direct.length,eligibleInputs:0,rankedInputs:0,entryControls:0,probeComplete:true,probeStrategy:"google-upload-modal",googleUploadModalCount:1,googleUploadModalScoped:false,googleUploadModalTriggerCount:uploadTriggers.length}};
     }
    }
    const metrics={fileInputs:direct.length,eligibleInputs:direct.length,rankedInputs:direct.length,entryControls:0,probeStrategy:"provider-exact-direct",
     ...(type==="google"?{observedExactInputs:observedDirectCount,googleUploadModalCount,googleUploadModalTriggerCount,googleUploadModalScoped:Boolean(googleUploadModal),googleUploadModalInputAssociated:Boolean(googleUploadModal&&direct.length===1)}:{})};
    if(direct.length>1)return {status:"ambiguous",metrics};
    if(direct.length===1){
     // Google Lens's stable main-document file input is independently
     // actionable. Unreadable third-party iframes are outside this document's
     // upload target and must not mask this exact, unique provider control.
     if(type==="google"){
      const input=direct[0];
      const identity=node=>String(node?.getAttribute?.("name")||node?.name||"")==="encoded_image"||
       String(node?.getAttribute?.("jsname")||"")==="pvR4Pb";
      if(!identity(input)||!safeFileInput(input,{allowFile:true}))
       return {status:"unsafe",metrics:{...metrics,eligibleInputs:0,rankedInputs:0,probeStrategy:"google-exact-main-document"}};
      // An active QdEQIc modal plus its unique tAPGc upload trigger identifies
      // the upload session. Google's hidden encoded_image input is a sibling
      // in the supplied DOM, so do not require it to be a modal descendant.
      if(googleUploadModal){
       const modalMetrics={...metrics,...googleFrameCoverage(root),probeStrategy:"google-upload-modal-exact"};
       return input.files?.length?{status:"busy",input,metrics:modalMetrics}:{status:"input-ready",input,metrics:modalMetrics};
      }
      // Preserve same-origin iframe uniqueness checks, but do not let an
      // unreadable/cross-origin iframe veto the actionable top-document input.
      const frameMatches=[];let scannedFrames=0,excludedCrossOriginFrames=0,excludedUnreadableFrames=0;const frameFailures=[];
      const markFrameFailure=reason=>{if(!frameFailures.includes(reason))frameFailures.push(reason);};
      try{
       const frames=[...(root.querySelectorAll("iframe")||[])];
       if(frames.length>2500)return incompleteProbe({items:[input],truncationReasons:["frame-scan-limit"],scopeCount:1,scannedFrames:2500},
        {...metrics,probeStrategy:"google-exact-main-document"});
       const rootOrigin=root.location?.origin;
       if(!rootOrigin)return incompleteProbe({items:[input],truncationReasons:["root-origin-unreadable"],scopeCount:1,scannedFrames:0},
        {...metrics,probeStrategy:"google-exact-main-document"});
       for(const frame of frames){
        scannedFrames++;
        try{
         const doc=frame.contentDocument;
         if(!doc){
          // contentDocument=null is not proof of a cross-origin frame. Exclude
          // only when the declared src proves a different origin; otherwise
          // retain the incomplete-coverage fence.
          const frameSrc=String(frame?.getAttribute?.("src")||frame?.src||"").trim();
          let frameOrigin="";
          try{if(frameSrc)frameOrigin=new URL(frameSrc,rootOrigin+"/").origin;}catch{}
          if(frameOrigin&&frameOrigin!=="null"&&frameOrigin!==rootOrigin){excludedCrossOriginFrames++;continue;}
          excludedUnreadableFrames++;markFrameFailure("frame-unreadable");continue;
         }
         const origin=doc.location?.origin;
         if(!origin){excludedUnreadableFrames++;markFrameFailure("frame-origin-unreadable");continue;}
         if(origin!==rootOrigin){excludedCrossOriginFrames++;continue;}
         for(const node of doc.querySelectorAll("input[type='file']")||[])
          if(identity(node))frameMatches.push(node);
        }catch{excludedUnreadableFrames++;markFrameFailure("frame-query-failed");}
       }
      }catch{markFrameFailure("frame-query-failed");}
      const exact=[input,...frameMatches];
      const exactMetrics={...metrics,fileInputs:exact.length,
       eligibleInputs:exact.filter(n=>safeFileInput(n,{allowFile:true})).length,
       rankedInputs:exact.filter(n=>safeFileInput(n,{allowFile:true})).length,
       probeComplete:frameFailures.length===0&&excludedCrossOriginFrames===0,
       probeIncomplete:frameFailures.length>0||excludedCrossOriginFrames>0,
       truncationReasons:frameFailures,probeStrategy:"google-exact-main-document",scannedFrames,excludedCrossOriginFrames,excludedUnreadableFrames,excludedFrames:excludedCrossOriginFrames+excludedUnreadableFrames};
      if(exact.length>1)return {status:"ambiguous",metrics:exactMetrics};
      if(frameFailures.length)return incompleteProbe({items:exact,truncationReasons:frameFailures,scopeCount:1,scannedFrames,excludedCrossOriginFrames,excludedUnreadableFrames,excludedFrames:excludedCrossOriginFrames+excludedUnreadableFrames},exactMetrics);
      return input.files?.length?{status:"busy",metrics:exactMetrics}:{status:"input-ready",input,metrics:exactMetrics};
     }
     const providerIdentity=node=>type==="google"
      ?(String(node?.getAttribute?.("name")||node?.name||"")==="encoded_image"||String(node?.getAttribute?.("jsname")||"")==="pvR4Pb")
      :type==="bing"
       ?["sb_fileinput","sbi_file"].includes(String(node?.getAttribute?.("id")||node?.id||""))
       :(node?.matches?.("input.CbirCore-FileInput[type=file]")||
         String(node?.getAttribute?.("id")||node?.id||"")==="image-search"&&
         String(node?.getAttribute?.("class")||node?.className||"").split(/\s+/).includes("image-search__picker"));
     const reasons=[];let excludedCrossOriginFrames=0,scannedFrames=0,frameMatches=[];
     const mark=reason=>{if(!reasons.includes(reason))reasons.push(reason);};
     try{
      const frames=[...(root.querySelectorAll("iframe")||[])];
      if(frames.length>2500)mark("frame-scan-limit");
      else{
       const rootOrigin=root.location?.origin;
       if(!rootOrigin)mark("root-origin-unreadable");
       for(const frame of frames){
        scannedFrames++;
        try{
         const doc=frame.contentDocument;
         if(!doc){mark("frame-unreadable");continue;}
         const origin=doc.location?.origin;
         if(!origin){mark("frame-origin-unreadable");continue;}
         if(origin!==rootOrigin){excludedCrossOriginFrames++;mark("frame-cross-origin");continue;}
         for(const node of doc.querySelectorAll("input[type='file']")||[])
          if(providerIdentity(node))frameMatches.push(node);
        }catch{mark("frame-query-failed");}
       }
      }
     }catch{mark("frame-query-failed");}
     const exact=[...new Set([...direct,...frameMatches])];
     const complete=reasons.length===0;
     const onlyCrossOrigin=reasons.length>0&&reasons.every(reason=>reason==="frame-cross-origin");
     const exactMetrics={...metrics,fileInputs:exact.length,eligibleInputs:exact.filter(n=>safeFileInput(n,{allowFile:true})).length,
      rankedInputs:exact.filter(n=>safeFileInput(n,{allowFile:true})).length,
      probeComplete:complete,excludedCrossOriginFrames,scannedFrames};
     if(exact.length>1)return {status:"ambiguous",metrics:exactMetrics};
     if(!complete&&!onlyCrossOrigin)
      return incompleteProbe({items:exact,truncationReasons:reasons,scopeCount:1,scannedFrames},exactMetrics);
     const input=exact[0];
     if(!safeFileInput(input,{allowFile:true}))return {status:"unsafe",metrics:{...exactMetrics,eligibleInputs:0,rankedInputs:0}};
     // A unique main-document control remains usable when the only excluded
     // scopes are cross-origin frames; expose that limitation in the receipt.
     return input.files?.length?{status:"busy",metrics:exactMetrics}:{status:"input-ready",input,metrics:exactMetrics};
    }
   }
   // Observe the exact Google camera opener in the top document before the
   // generic iframe census. The supplied DOM identifies this control by
   // role=button + jsname=R5mgy; an unrelated unreadable iframe must not
   // prevent opening the provider's own upload panel.
   if(type==="google"){
    const entryMetrics={fileInputs:0,eligibleInputs:0,rankedInputs:0,entryControls:0,probeStrategy:"google-exact-entry-direct"};
    let entries=[];
    try{entries=[...new Set(root.querySelectorAll("div[role='button'][jsname='R5mgy']")||[])]
      .filter(node=>present(node)&&!isNegativeEvidence(evidence(node)));}catch{
      return {status:"unsupported",metrics:{...entryMetrics,probeComplete:false}};
    }
    if(entries.length>1)return {status:"ambiguous",metrics:{...entryMetrics,entryControls:entries.length,probeComplete:true}};
    if(entries.length===1)return {status:"button-ready",button:entries[0],
      metrics:{...entryMetrics,entryControls:1,probeComplete:true}};
   }
   const fileProbe=queryDeepSnapshot(root,"input[type='file']",type==="google"||type==="bing");
   const exactProbe=exactSelector?queryDeepSnapshot(root,exactSelector):{items:[],complete:true,truncationReasons:[],scopeCount:0};
   // Cross-origin frames are deliberately outside the inspection boundary. They
   // cannot be traversed or targeted from this document, so they must not mask
   // a unique exact provider input already found in the accessible DOM. Any
   // other incomplete reason (unreadable frame, cap, selector failure, etc.)
   // still fails closed; without an exact input, cross-origin-only remains ambiguous.
   const onlyExcludedCrossOriginFrames=snapshot=>!snapshot.complete&&
     snapshot.truncationReasons?.length>0&&snapshot.truncationReasons.every(reason=>reason==="frame-cross-origin");
   if(!fileProbe.complete&&!onlyExcludedCrossOriginFrames(fileProbe))return incompleteProbe(fileProbe,{fileInputs:fileProbe.items.length,eligibleInputs:0,rankedInputs:0,entryControls:0});
   if(!exactProbe.complete&&!onlyExcludedCrossOriginFrames(exactProbe))return incompleteProbe(exactProbe,{fileInputs:fileProbe.items.length,eligibleInputs:0,rankedInputs:0,entryControls:0});
   const raw=[...new Set([...fileProbe.items,...exactProbe.items])];
   const attr=(n,k)=>String(n.getAttribute?.(k)||"");
   const cls=(n,k)=>attr(n,"class").split(/\s+/).includes(k);
   const matches=n=>{
     const id=attr(n,"id"),name=attr(n,"name");
     if(type==="google")return name==="encoded_image";
     if(type==="bing")return id==="sb_fileinput"||id==="sbi_file";
     if(type==="pinterest")return id==="lens-file-upload"||attr(n,"data-test-id")==="lens-file-upload";
     if(type==="yandex-tr")return cls(n,"CbirCore-FileInput")||(id==="image-search"&&cls(n,"image-search__picker"));
     if(type==="yandex")return id==="image-search"||cls(n,"image-search__picker")||cls(n,"CbirCore-FileInput");
     if(type==="lenso")return cls(n,"upload-input");
     if(type==="3d66")return id==="newNavUploaderInput";
     return false;
   };
   const exact=raw.filter(matches);
   const eligible=exact.filter(n=>!n.disabled&&!n.hasAttribute?.("capture")&&
      !isNegativeEvidence([evidence(n),n.parentElement?.id,n.parentElement?.className,n.parentElement?.getAttribute?.("aria-label")].join(" "))&&
      !/video|audio|pdf/i.test(attr(n,"accept")));
   const metrics={fileInputs:raw.length,eligibleInputs:eligible.length,rankedInputs:eligible.length,entryControls:0,
     probeComplete:fileProbe.complete,excludedCrossOriginFrames:fileProbe.excludedCrossOriginFrames||0};
   if(exact.length>1){
     // R3.10: only disambiguate Pinterest duplicate exact identities when
     // one eligible active control remains. Transparent overlays are valid.
     if(type==="pinterest"){
       const active=eligible.filter(n=>n.isConnected!==false&&
         !n.closest?.("[hidden],[inert],[aria-hidden='true']")&&present(n));
       if(active.length===1)return active[0].files?.length?{status:"busy",metrics}:{status:"input-ready",input:active[0],metrics};
     }
     return {status:"ambiguous",metrics};
   }
   if(eligible.length===1)return eligible[0].files?.length?{status:"busy",metrics}:{status:"input-ready",input:eligible[0],metrics};
   if(exact.length)return {status:"unsafe",metrics};
   // Preserve the old ordinary 3D66 result panel fallback; never select AI.
   if(type==="3d66"){
     const scoped=raw.filter(n=>n.closest?.(".related-search-upload")&&attr(n,"id")!=="aiNavUploaderInput"&&!cls(n,"ai-upload-input")&&!n.disabled&&!n.hasAttribute?.("capture")&&!isNegativeEvidence(evidence(n)));
     if(scoped.length===1)return scoped[0].files?.length?{status:"busy",metrics:{...metrics,eligibleInputs:1,rankedInputs:1}}:{status:"input-ready",input:scoped[0],metrics:{...metrics,eligibleInputs:1,rankedInputs:1}};
     return {status:scoped.length>1?"ambiguous":"not-found",metrics};
   }
   if(type==="lenso")return {status:"not-found",metrics};
   return null;
 }
 // Single authoritative, read-only Pinterest surface detector. The runtime
 // owns the only click state; the generic open() API cannot click Pinterest.
 const pinterestId=id=>/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(id);
 function pinterestSurface(root=document){
  const loc=root.location||globalThis.location;
  if(!loc||loc.protocol!=="https:"||!/^(?:in|www|uk|de|fr|jp)\.pinterest\.com$/i.test(loc.hostname))return {status:"unsupported"};
  if(/^\/(?:[a-z]{2}\/)?(?:login|signup)(?:\/|$)/i.test(loc.pathname))return {status:"login"};
  if(!/^\/(?:[a-z]{2}\/)?(?:lens-search|visual-search|lens)(?:\/|$)/i.test(loc.pathname))return {status:"unsupported"};
  const text=String(root.body?.innerText||"").slice(0,20000);
  const busy=/正在上传图片|正在上傳圖片|uploading (?:an? |your )?(?:image|photo)|画像をアップロード中|bild wird hochgeladen|téléchargement de l.image/i.test(text);
  if(busy)return {status:"busy"};
  const exact=exactHostInput("pinterest",root);
  if(exact&&exact.status!=="not-found")return exact;
  if(exact?.status==="input-ready"){
    const n=exact.input;
    if(n.isConnected!==false&&!n.closest?.("[hidden],[inert],[aria-hidden='true']")&&present(n)){
      if(n.files?.length)return {status:"busy",metrics:exact.metrics};
      return exact;
    }
  }
  const countProbe=queryDeepSnapshot(root,"input[type='file']");
   if(!countProbe.complete)return incompleteProbe(countProbe,{fileInputs:countProbe.items.length,eligibleInputs:0,rankedInputs:0,entryControls:0});
   const metrics=exact?.metrics||{fileInputs:countProbe.items.length,eligibleInputs:0,rankedInputs:0,entryControls:0};
  const structural=node=>{
    const parts=[];let current=node;
    for(let depth=0;current&&depth<9;depth++,current=current.parentElement)parts.push(current.id,current.className,current.getAttribute?.("data-test-id"),current.getAttribute?.("data-testid"),current.getAttribute?.("aria-label"),current.getAttribute?.("title"));
    return parts.filter(Boolean).join(" ");
  };
  const imageInputs=countProbe.items.filter(node=>{
    const accept=String(node.getAttribute?.("accept")||node.accept||"").toLowerCase(),details=evidence(node)+" "+structural(node);
    return safeFileInput(node,{allowFile:true})&&!isNegativeEvidence(details)&&(accept.includes("image/")||/\.(?:jpe?g|png|webp|gif|bmp|avif|heic|heif)/i.test(accept))&&!node.closest?.("[hidden],[inert],[aria-hidden='true']");
  });
  const lensInputs=imageInputs.filter(node=>/lens-file-upload|lens.*(?:file|upload)/i.test(structural(node)));
  const candidates=lensInputs.length?lensInputs:imageInputs;
  metrics.eligibleInputs=imageInputs.length;metrics.rankedInputs=candidates.length;
  if(candidates.length>1)return {status:"ambiguous",metrics};
  // Negative Create-Pin evidence is evaluated only on the input and its ancestors
  // by safeFileInput; unrelated global navigation text must not suppress Lens.
  if(candidates.length===1){
    const input=candidates[0];
    return input.files?.length?{status:"busy",metrics}:{status:"input-ready",input,metrics};
  }
  const panel=PIN_PANEL_LABEL.test(text);
  if(panel)return {status:"panel-open",metrics};
  const recovery=/^(?:搜索新图片|搜尋新圖片|search (?:for )?(?:a )?new image|neues bild suchen|rechercher une nouvelle image|新しい画像を検索)$/i;
  const buttonProbe=queryDeepSnapshot(root,"button,[role='button']");
   if(!buttonProbe.complete)return incompleteProbe(buttonProbe,metrics);
   const allNodes=[...new Set(buttonProbe.items)];
  const exactRed=allNodes.filter(n=>[n.getAttribute?.("aria-label"),n.getAttribute?.("title"),n.textContent].some(t=>recovery.test(normalize(t))));
  const usable=n=>present(n)&&n.isConnected!==false&&!n.closest?.("[hidden],[inert],[aria-hidden='true'],[data-test-id*='create' i]")&&!isNegativeEvidence(evidence(n))&&!n.querySelector?.("input:not([type='file']),textarea,[contenteditable='true']");
  const red=exactRed.filter(usable);
  metrics.recoveryCandidates=exactRed.length;metrics.recoveryRejected=exactRed.length-red.length;
  const nodes=allNodes.filter(usable);
  const error=/出了点问题|暂时无法显示任何结果|something went wrong|can.t show any results|couldn.t load|ein fehler ist aufgetreten|une erreur est survenue|問題が発生/i.test(text);
  if(error||red.length){
    return red.length===1?{status:"button-ready",entry:"red",button:red[0],metrics:{...metrics,entryControls:1}}:{status:red.length>1?"ambiguous":"error-wait",metrics:{...metrics,entryControls:red.length}};
  }
  const camera=nodes.filter(n=>{
    const own=[n.getAttribute?.("aria-label"),n.getAttribute?.("title"),n.getAttribute?.("data-test-id"),n.getAttribute?.("data-testid")].filter(Boolean).join(" ");
    return [...(n.querySelectorAll?.("svg[viewBox='0 0 24 24'] path")||[])].some(p=>String(p.getAttribute("d")||"").startsWith(PIN_CAMERA_PATH))||
      PIN_CAMERA_LABEL.test(own);
  });
  if(camera.length===1&&camera[0].getAttribute?.("aria-expanded")==="true")return {status:"panel-open",metrics};
  return camera.length===1?{status:"button-ready",entry:"camera",button:camera[0],metrics:{...metrics,entryControls:1}}:{status:camera.length>1?"ambiguous":"not-found",metrics:{...metrics,entryControls:camera.length}};
 }
 // Pure transition function: one entry click maximum per upload operation.
 function pinterestDecision(state,surface){
  if(state==="submitted"||state==="stopped")return {state,action:"stop"};
  if(surface.status==="busy"||surface.status==="login"||surface.status==="unsupported")return {state:"stopped",action:"stop"};
  if(surface.status==="input-ready")return {state:"submitted",action:"upload"};
  if(state!=="idle")return {state,action:"wait"};
  if(surface.status==="panel-open")return {state:"panel",action:"wait"};
  if(surface.status==="button-ready"&&["red","camera"].includes(surface.entry))return {state:surface.entry,action:"click"};
  return {state,action:"wait"};
 }
 function kzSurface(root=document,engineId="yandex-kz"){
   const loc=root.location||globalThis.location;
   const images=engineId==="yandex-kz"||engineId==="yandex-kz-reverse-images";
   if(!images||!loc||loc.protocol!=="https:"||loc.hostname!=="yandex.kz"||loc.username||loc.password||loc.port)return {status:"unsupported"};
   const routeOk=/^\/images(?:\/search)?\/?$/i.test(loc?.pathname||"");
   // Yandex KZ reverse-image upload is supported only on its Images surface;
   // the homepage camera is retired and must never be clicked or treated as upload-ready.
   if(!routeOk)return {status:"unsupported",metrics:{probeStrategy:"kz-images-route-only",route:loc?.pathname||""}};
   // Yandex KZ Images has two observed, provider-owned file-input
   // identities. Check those exact controls before traversing a potentially
   // very large recommendation DOM; generic scan truncation is not evidence
   // that an exact, unique input is absent.
   const exactSelector="input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker";
   let direct=[];
   try{direct=[...new Set(root.querySelectorAll(exactSelector)||[])];}
   catch{return {status:"unsupported",metrics:{probeStrategy:"kz-exact-direct",probeComplete:false}};}
   const observedDirect=direct.filter(n=>n.matches?.("input.CbirCore-FileInput[type=file]"));
   const legacyDirect=direct.filter(n=>n.matches?.("input[type=file]#image-search.image-search__picker"));
   const exactDirect=[...new Set([...observedDirect,...legacyDirect])];
   if(exactDirect.length>1)return {status:"ambiguous",metrics:{fileInputs:exactDirect.length,eligibleInputs:exactDirect.length,rankedInputs:exactDirect.length,entryControls:0,probeStrategy:"kz-exact-direct"}};
   if(exactDirect.length===1){
    const input=exactDirect[0],metrics={fileInputs:1,eligibleInputs:1,rankedInputs:1,entryControls:0,selectorEvidence:{observed:observedDirect.length,legacy:legacyDirect.length},probeStrategy:"kz-exact-direct"};
    if(input.disabled){
     if(!safeFileInput(input,{allowFile:true,allowDisabled:true})||input.closest?.("[inert]"))return {status:"unsafe",metrics:{...metrics,eligibleInputs:0,rankedInputs:0}};
     return {status:"loading",metrics:{...metrics,controlReadiness:"native-disabled"}};
    }
    if(!safeFileInput(input,{allowFile:true})||input.closest?.("[inert]"))return {status:"unsafe",metrics:{...metrics,eligibleInputs:0,rankedInputs:0}};
    let labels=[];
    try{labels=[...new Set(root.querySelectorAll("label[for='image-search'][data-testid='image-search.choose'],label[for='image-search']")||[])];}catch{}
    const cameraLabels=labels.filter(n=>present(n)&&(n.control===input||n.htmlFor===input.id));
    metrics.entryControls=cameraLabels.length;
    return input.files?.length?{status:"busy",metrics}:{status:"input-ready",input,trigger:cameraLabels.length===1?cameraLabels[0]:null,metrics};
   }
   const fileProbe=queryDeepSnapshot(root,"input[type='file']");
    if(!fileProbe.complete)return incompleteProbe(fileProbe,{fileInputs:fileProbe.items.length,eligibleInputs:0,rankedInputs:0,entryControls:0});
    const raw=[...new Set(fileProbe.items)];
   const observed=raw.filter(n=>n.matches?.("input.CbirCore-FileInput[type=file]"));
   const legacy=raw.filter(n=>n.matches?.("input[type=file]#image-search.image-search__picker"));
   const exact=[...new Set([...observed,...legacy])];
   const eligible=exact.filter(n=>safeFileInput(n,{allowFile:Boolean(n.files?.length)})&&!n.closest?.("[inert]"));
   const labelProbe=exact.length===1?queryDeepSnapshot(root,"label[for='image-search'][data-testid='image-search.choose'],label[for='image-search']"):{items:[],complete:true,truncationReasons:[],scopeCount:0};
    if(!labelProbe.complete)return incompleteProbe(labelProbe,{fileInputs:raw.length,eligibleInputs:eligible.length,rankedInputs:eligible.length,entryControls:0});
    const cameraLabels=exact.length===1?[...new Set(labelProbe.items)]
     .filter(n=>present(n)&&(n.control===exact[0]||n.htmlFor===exact[0].id)):[];
   const metrics={fileInputs:raw.length,eligibleInputs:eligible.length,rankedInputs:eligible.length,entryControls:cameraLabels.length,
     selectorEvidence:{observed:observed.length,legacy:legacy.length}};
   if(exact.length>1)return {status:"ambiguous",metrics};
   if(eligible.length===1)return {status:eligible[0].files?.length?"busy":"input-ready",input:eligible[0],trigger:cameraLabels.length===1?cameraLabels[0]:null,metrics};
   if(exact.length)return {status:"unsafe",metrics};
   // The exact provider-owned Images input may materialize asynchronously
   // while page resources initialize. Wait for that identity; never click a
   // native picker label or generic camera. The root homepage is not accepted.
   const panelProbe=queryDeepSnapshot(root,".CbirPanel-FileControls");
    if(!panelProbe.complete)return incompleteProbe(panelProbe,metrics);
    if(panelProbe.items.some(n=>present(n)&&!n.closest?.("[hidden],[inert],[aria-hidden=true]")))return {status:"panel-open",metrics};
   // The homepage camera is retired. The Images route accepts only its
   // exact provider-owned file input identities; never click a generic camera.
   return {status:"not-found",metrics};
  }
 // These selectors come from the previous production entry adapters. They
 // are not live-site observations. Require a unique, usable search control.
 function designSurface(engineId,root=document){
  const loc=root.location||globalThis.location,znzmo=engineId==="znzmo-visual";
  if(!loc||loc.protocol!=="https:"||loc.username||loc.password||loc.port||loc.hostname!==(znzmo?"su.znzmo.com":"www.jjkjnet.com"))return {status:"unsupported"};
  if(/\/(?:login|signin|signup|register|account|captcha)(?:[./]|$)/i.test(loc.pathname)||root.querySelector("input[type=password],iframe[src*=captcha i]"))return {status:"login"};
  if(!znzmo&&!/^\/home\/index\/sotu(?:[/.]|$)/i.test(loc.pathname))return {status:"unsupported"};
  if(znzmo){
    const input=selectExplicitInput(root,["input[type=file]"],{requireSemantic:true});
    if(["input-ready","ambiguous","unsupported"].includes(input.status))return input;
  }
  const nodes=[...root.querySelectorAll(SITE_ENTRY[engineId])];
  if(nodes.length>64)return {status:"ambiguous"};
  const buttons=[...new Set(nodes.map(n=>znzmo?n.closest("svg")?.closest("[class*=iconCamera],button,[role=button],[role=img]"):n).filter(n=>present(n)&&n.isConnected&&!n.closest("[hidden],[inert],[aria-hidden=true],[aria-disabled=true]")&&!isNegativeEvidence(inputEvidence(n))))];
  if(buttons.length!==1)return {status:buttons.length?"ambiguous":"not-found"};
  return {status:"button-ready",button:buttons[0]};
 }
 // R03/R04: the ordinary 3D66 uploader, not the AI/publishing form.
 // A ready input takes precedence over a camera. A known but unsafe input,
 // ambiguous controls or an unknown route must never cause another click.
 function threeD66Surface(root){
  const loc=root.location||globalThis.location;
  if(!loc||loc.protocol!=="https:"||loc.hostname!=="www.3d66.com"||loc.port||loc.username||loc.password)return {status:"unsupported"};
  if(/\/(?:login|signin|signup|register|account|captcha)(?:[./]|$)/i.test(loc.pathname)||root.querySelector("input[type=password],iframe[src*=captcha i]"))return {status:"login"};
  if(loc.pathname!=="/"&&!/^\/sotu(?:\/|$)/i.test(loc.pathname))return {status:"unsupported"};
  const hit=exactHostInput("3d66",root);
  if(hit.status==="input-ready")return safeFileInput(hit.input)?hit:{status:hit.input.files?.length?"busy":"unsafe",metrics:hit.metrics};
  if(hit.status!=="not-found")return hit;
  if(root.querySelector("#newNavUploaderInput,.related-search-upload input[type=file]:not(#aiNavUploaderInput):not(.ai-upload-input)"))return {status:"unsafe",metrics:hit.metrics};
  const candidates=root.querySelectorAll(SITE_ENTRY["3d66-image"]);
  if(candidates.length>64)return {status:"ambiguous",metrics:hit.metrics};
  const buttons=new Set();
  for(const n of candidates){
   let button;
   if(n.localName==="use"){
    if((n.getAttribute("href")||n.getAttribute("xlink:href"))!=="#tepeng-paizhao")continue;
    const svg=n.closest("svg");button=svg?.closest("button,a,label,[role=button],[tabindex]")||svg?.parentElement;
   }else if(/搜(?:索)?相似图片/.test(n.textContent||""))button=n;
   if(!button)continue;
   // If the text and SVG identify the same action, count it once.
   button=button.closest(".search_image_search")||button;
   if(!present(button)||button.closest("[hidden],[inert],[aria-hidden=true],[aria-disabled=true]")||isNegativeEvidence(evidence(button))||/发布|头像|个人资料|\bai[-_ ]?upload/i.test(evidence(button)))continue;
   buttons.add(button);
  }
  const metrics={...hit.metrics,entryControls:buttons.size};
  return buttons.size===1?{status:"button-ready",button:[...buttons][0],metrics}:{status:buttons.size>1?"ambiguous":"not-found",metrics};
 }
 function scan(engineId,root=document){
  if(engineId==="znzmo-visual"||engineId==="jjkjnet-visual")return designSurface(engineId,root);
  if(engineId==="sogou-visual"){
    const loc=root.location||globalThis.location;
    if(!loc||loc.protocol!=="https:"||loc.username||loc.password||loc.port||!["pic.sogou.com","image.sogou.com"].includes(loc.hostname))return {status:"unsupported"};
    if(/\/(?:login|signin|signup|register|account|captcha)(?:[./]|$)/i.test(loc.pathname)||root.querySelector("input[type=password],iframe[src*=captcha i]"))return {status:"login"};
  }
  if(engineId==="yandex-kz"||engineId==="yandex-kz-reverse-images"){
    // The canonical surface owns both host and path validation. Do not let
    // this outer dispatcher downgrade an unsupported homepage to not-found.
    const hit=kzSurface(root,engineId);
    if(["not-found","panel-open"].includes(hit.status)){const panel=yandexPanelInput(root);if(panel.status!=="not-found")return panel;}
    return hit;
  }
  // The Turkish route has one observed CBIR file-input identity. Never rank
  // arbitrary image/attachment inputs as a fallback for this provider.
  if(engineId==="yandex-tr"){
    const exact=exactHostInput("yandex-tr",root);
    if(exact)return exact;
    const panel=yandexPanelInput(root);
    if(panel.status!=="not-found")return panel;
    // Legacy TR entry is a dedicated CBIR/SearchByImage control, never a
    // generic site search or camera-looking button.
    return scanProviderEntryButton("yandex",root,YANDEX_TR_BUTTON_SELECTOR);
  }
  // Bing Visual Search accepts only its two verified upload identities.
  // A recognized entry button may open the panel; any following file input
  // still has to match one of the exact IDs during the next scan.
  if(/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engineId)){
    const exact=exactHostInput("bing",root);
    if(exact&&exact.status!=="not-found")return exact;
    const panel=scanProviderPanelInput("bing",root);
    return panel.status!=="not-found"?panel:scanProviderEntryButton("bing",root);
  }
  if(pinterestId(engineId))return pinterestSurface(root);
  const specific=/^google-lens(?:-(?:hk|jp|uk|de|fr|ca|au))?$/.test(engineId)?"google":/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engineId)?"bing":engineId==="baidu"?"baidu":engineId==="sogou-visual"?"sogou":null;
  if(specific)return exactHostInput(specific,root)||scanSpecific(specific,root);
  if(engineId==="lenso"){
    const loc=root.location||globalThis.location;
    if(!loc||loc.protocol!=="https:"||loc.port||loc.username||loc.password||! /^(?:www\.)?lenso\.ai$/.test(loc.hostname))return {status:"unsupported"};
    if(/\/(?:login|signin|signup|register|account|captcha)(?:[./]|$)/i.test(loc.pathname)||[...(root.querySelectorAll?.("input[type=password],iframe[src*=captcha i]")||[])].some(present))return {status:"login"};
    const hit=exactHostInput("lenso",root);
    if(hit.status==="input-ready"&&!safeFileInput(hit.input))return {status:hit.input.files?.length?"busy":"unsafe",metrics:hit.metrics};
    if(hit.status!=="not-found")return hit;
    if(!/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?results\/[a-z0-9_-]+\/?$/i.test(loc.pathname))return hit;
    const buttons=[...(root.querySelectorAll?.(SITE_ENTRY.lenso)||[])].filter(n=>present(n)&&!n.closest?.("[hidden],[inert],[aria-hidden='true']"));
    return buttons.length===1?{status:"button-ready",button:buttons[0],metrics:{...hit.metrics,entryControls:1}}:buttons.length>1?{status:"ambiguous",metrics:hit.metrics}:hit;
  }
  if(engineId==="3d66-image")return threeD66Surface(root);
  const type=/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engineId)?"pinterest":
    String(engineId||"").startsWith("yandex")?"yandex":null;
  if(!type)return {status:"unsupported"};
  if(type==="pinterest"&&/\/(?:login|signup)(?:\/|$)/i.test(location.pathname))
   return {status:"login"};
  const exact=exactHostInput(type,root);
  if(exact)return exact;
  const upload=rankedInputSurface(root,type);
  if(upload.status!=="not-found")return upload;
  if(type==="yandex"){const panel=yandexPanelInput(root);if(panel.status!=="not-found")return panel;}
  const button=chooseControl(root,type);
  if(button?.status==="ambiguous")return button;
  if(button)return {status:"button-ready",button};
  return {status:"not-found"};
 }
 function open(engineId,root=document){
  if(engineId==="yandex-kz"||engineId==="yandex-kz-reverse-images"){
   const hit=scan(engineId,root);
   if(hit.status==="unsupported")return {opened:false,reason:"KZ_IMAGES_ROUTE_REQUIRED"};
   return {opened:false,reason:"KZ_RUNTIME_OWNS_ENTRY"};
  }
  if(engineId==="jjkjnet-visual")return {opened:false,reason:"JJK_RUNTIME_OWNS_ENTRY"};
  if(pinterestId(engineId))return {opened:false,reason:"PINTEREST_RUNTIME_OWNS_ENTRY"};
  const hit=scan(engineId,root);
  if(hit.status==="input-ready")return {opened:true,reason:"UPLOAD_INPUT_READY"};
  if(hit.status!=="button-ready")return {opened:false,reason:hit.status==="login"?"LOGIN_REQUIRED":"VISUAL_ENTRY_NOT_FOUND"};
  if(hit.button.getAttribute?.("aria-expanded")==="true")
    return {opened:true,reason:"VISUAL_ENTRY_ALREADY_EXPANDED"};
  if(clickedControls.has(hit.button))
    return {opened:true,reason:"VISUAL_ENTRY_ALREADY_CLICKED"};
  // One page-level click per visible node: repeated clicks often close the
  // modal before the reactive file input appears.
  clickedControls.add(hit.button);
  try{hit.button.click();}catch{return {opened:false,reason:"UPLOAD_ENTRY_CLICK_UNVERIFIED"};}
  return {opened:true,reason:"VISUAL_ENTRY_CLICKED"};
 }
 // Read-only reference to actual adapter selectors and semantic expressions.
 function referenceMetadata(){return {labels:YANDEX_LABELS.map(r=>({source:r.source,flags:r.flags})),negative:{source:NEGATIVE.source,flags:NEGATIVE.flags},siteEntry:{...SITE_ENTRY},pinterest:{cameraSelector:`button:has(svg[viewBox="0 0 24 24"] path[d^="${PIN_CAMERA_PATH}"]),[role="button"]:has(svg[viewBox="0 0 24 24"] path[d^="${PIN_CAMERA_PATH}"])`,cameraLabel:{source:PIN_CAMERA_LABEL.source,flags:PIN_CAMERA_LABEL.flags},panelLabel:{source:PIN_PANEL_LABEL.source,flags:PIN_PANEL_LABEL.flags}},specific:Object.fromEntries(Object.entries(SPECIFIC).map(([id,v])=>[id,{button:v.button,input:v.input,panel:v.panel||null}]))};}
 return {scan,open,chooseControl,inputCandidates,pinterestSurface,pinterestDecision,kzSurface,referenceMetadata,selectExplicitInput,safeFileInput,safeDropTarget};
});
