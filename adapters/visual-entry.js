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
 const PINTEREST_LABELS=[
  /(?:pinterest )?lens|visual search|search (?:by|with|using) (?:an? )?image|(?:camera|search (?:for )?(?:a )?new image)/i,
  /以图搜图|识图|圖片搜尋|搜索新图片|搜尋新圖片|镜头搜索/i,
  /поиск по (?:фото|картинке)|визуальный поиск/i,
  /görselle ara|görsel arama|kamerayla ara/i,
  /visuelle suche|bildersuche|nach bild suchen|recherche visuelle|rechercher par image|画像で検索|画像検索|ビジュアル検索/i
 ];
 const NEGATIVE=/avatar|profile|account|portrait|user.?photo|face|selfie|video|audio|voice|microphone|create.?pin|pin.?create|new.?pin|создать пин|pinterest.?ads/i;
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
 // Traverse open Web Component shadow roots without inspecting arbitrary iframes,
 // performing unbounded tree walks, or assuming every upload input is Lens.
 const queryDeep=(root,selector,frames=false)=>{
  const queue=[root],seen=new Set(),found=[];
  while(queue.length&&seen.size<16){
   const scope=queue.shift();
   if(!scope||seen.has(scope))continue;
   seen.add(scope);
   // Reserve quota for each Web Component. A Pinterest page with 180+ feed
   // buttons must not starve a Lens button living inside a shadow root.
   const limit=scope===root?220:90;
   let matched=0;
   try{for(const node of scope.querySelectorAll?.(selector)||[]){
    if(matched++>=limit)break;
    found.push(node);
   }}catch{}
   if(frames)for(const frame of scope.querySelectorAll?.("iframe")||[]){
    try{const doc=frame.contentDocument;if(doc&&doc.location?.origin&&doc.location.origin===root.location?.origin&&!seen.has(doc))queue.push(doc);}catch{}
   }
   let scanned=0;
   for(const node of scope.querySelectorAll?.("*")||[]){
    if(++scanned>2500)break;
    if(node.shadowRoot&&!seen.has(node.shadowRoot))queue.push(node.shadowRoot);
   }
  }
  return found;
 };
 const descendants=root=>queryDeep(root,"button,[role='button'],a[role='button'],label[for],span[role='button'],[class*='CbirButton' i],[class*='SearchByImage' i]");
 const inputCandidates=(root,engine)=>{
  const files=queryDeep(root,"input[type='file']");
  const relevant=files.map(node=>{
   // Only structural attributes of the immediate parent may describe this
   // input. parentElement.textContent can include unrelated "Create Pin"
   // controls elsewhere in the page (e.g. when parent is <body>).
   const parent=node.parentElement;
   const str=evidence(node)+" "+[
     parent?.id,parent?.className,parent?.getAttribute?.("data-test-id"),
     parent?.getAttribute?.("data-testid"),parent?.getAttribute?.("aria-label")
   ].filter(Boolean).join(" ");
   const accept=normalize(node.getAttribute?.("accept")||"");
   if(node.disabled||node.hasAttribute?.("capture")||NEGATIVE.test(str)||/video|audio/.test(accept))
      return {node,score:-100};
   let score=0;
   if(accept.includes("image/")||/\.(?:jpe?g|png|webp|gif|avif)/.test(accept))score+=5;
   if(engine==="pinterest"){
    // Pinterest may have a Create-Pin image input on the same page.
    // Requiring a Lens-specific identity prevents uploading the source as a Pin.
    if(/lens-file-upload|lens.*(?:file|upload)/i.test(str))score+=13;
    if(/lens-search/i.test(location.pathname))score+=2;
   }else{
    if(/cbir|searchbyimage|search-by-image|image.?search/i.test(str))score+=12;
    else if(/upload|image|photo|picture|camera|загруз|görsel|сурет/i.test(str))score+=6;
    if(node.closest?.("[role='dialog'],[class*='Cbir' i],[class*='ImageSearch' i]"))score+=3;
   }
   return {node,score};
  }).sort((a,b)=>b.score-a.score);
  // Yandex generic image accept alone is not a CBIR identity. Require
  // a real search-UI anchor to avoid silently uploading to avatar/attachments.
  return relevant[0]?.score>=(engine==="pinterest"?12:8)?relevant[0].node:null;
 };
 function chooseControl(root,engine){
  const labels=engine==="pinterest"?PINTEREST_LABELS:YANDEX_LABELS;
  let ranked=[];
  for(const node of descendants(root)){
   if(!present(node))continue;
   const str=evidence(node),normalized=normalize(str);
   if(NEGATIVE.test(str))continue;
   let score=0;
   if(engine==="pinterest"){
     // The generic search wrapper can contain Lens descendants and receive
     // a click that opens keyword suggestions instead. Only accept a real
     // interactive control with its own Lens identity or the observed icon.
     if(!node.matches?.("button,[role='button'],a[role='button'],label[for='lens-file-upload']"))continue;
     if(node.querySelector?.("input:not([type='file']),textarea,[contenteditable='true']"))continue;
     const own=[node.getAttribute?.("aria-label"),node.getAttribute?.("title"),node.getAttribute?.("data-test-id"),node.getAttribute?.("data-testid")].filter(Boolean).join(" ");
     const recovery=/^(?:搜索新图片|搜尋新圖片|search (?:for )?(?:a )?new image)$/i.test(normalize(node.textContent));
     const camera=[...(node.querySelectorAll?.("svg[viewBox='0 0 24 24'] path")||[])].some(p=>String(p.getAttribute("d")||"").startsWith("M2 19c0 1.1.9 2 2 2h11v2H4"));
     const explicit=/lens|visual.?search|image.?search|以图搜图|识图|圖片搜尋|图片搜索|按图搜索|按图片搜索/i.test(own);
     if(!recovery&&!camera&&!explicit)continue;
     if(camera)score+=30;
     if(recovery)score+=20;
     if(explicit)score+=14;
     if(/lens/i.test(str)&&/button|lens|search/i.test(str))score+=14;
     if(/visual.?search|image.?search/i.test(str))score+=11;
     if(/(?:search|camera)/i.test(str)&&
        node.closest?.("[data-test-id*='search' i],[data-testid*='search' i],header,[role='search']"))score+=5;
     if(node.matches?.("[data-test-id*='lens' i],[data-testid*='lens' i]"))score+=12;
     if(node.querySelector?.("[data-test-id*='lens' i],[data-testid*='lens' i],svg[aria-label*='lens' i]"))score+=14;
     if(node.closest?.("[data-test-id*='create' i],[data-testid*='create' i]"))score=-100;
   }else{
     if(node.matches?.("[class*='CbirButton' i],[class*='SearchByImage' i],[data-testid*='cbir' i],[data-testid*='image-search' i],[data-test-id*='cbir' i]"))score+=16;
     if(/cbir|searchbyimage|search-by-image|camera/i.test(str))score+=9;
     if(node.matches?.("button.CbirPanel-FileControlsButton")&&/dosya seç/i.test(normalized))score+=16;
     if(node.querySelector?.("svg.search3__svg_camera"))score+=16;
     if(/görsel yükle|fotoğrafla aramayı kullanarak|görselle ara/i.test(normalized))score+=9;
     if(node.closest?.("[class*='search' i],header,[role='search']"))score+=3;
   }
   if(labels.some(re=>re.test(normalized)))score+=9;
   if(score<8)continue;
   ranked.push({node,score});
  }
  ranked.sort((a,b)=>b.score-a.score);
  return ranked[0]?.node||null;
 }

 const SPECIFIC={
  google:{panel:"div[jsname=QdEQIc],[class*=lens i],[data-lens-action]",input:"input[name='encoded_image'],input[id*='lens' i],input[name*='lens' i]",button:"[data-lens-action],button:has(svg.hWdRGb),[role=button]:has(svg.hWdRGb),[aria-label*='Search by image' i],[title*='Search by image' i],[aria-label*='按图搜索'],[aria-label*='按图片搜索'],[aria-label*='Google Lens' i],[aria-label*='以圖片搜尋'],[aria-label*='使用圖片搜尋'],[aria-label*='依圖片搜尋'],[aria-label*='按圖片搜尋'],[title*='以圖片搜尋'],[aria-label*='以图搜图'],[aria-label*='画像で検索'],[aria-label*='Bild suchen' i],[aria-label*='recherche par image' i]",evidence:/lens|encoded_image|search.?by.?image|image.?search/i},
  bing:{panel:"#sbi_b,#sbi_bq,#sbi_upload,#sb_brtext,[id^=sb_img i],[id*=sbi i],[class*=sbi i],[data-testid*=visualsearch i],[class*=visual-search i]",input:"#sb_fileinput,#sbi_file,input[type=file][name*='sbi' i],input[type=file][id*='sbi' i],input[type=file][id*='visual' i]",button:"#sb_sbiv,#sbi_b,#sb_brtext,[data-testid*='visualsearch' i],[aria-label*='visual search' i],[aria-label*='search by image' i],[aria-label*='视觉搜索'],[aria-label*='使用图像搜索'],[aria-label*='按图搜索'],[aria-label*='以图搜图'],[title*='视觉搜索'],[title*='visual search' i],[title*='search by image' i]",evidence:/sbi|sb_fileinput|visual.?search|image.?search/i},
  baidu:{input:"input[type=file][name='image'],input[type=file][name='file'],input[type=file][id*='upload' i]",button:"[aria-label*='识图'],[title*='识图'],[aria-label*='上传图片'],[title*='上传图片'],[class*='upload-btn' i]",evidence:/upload|image.?search|image.?file|识图|上传图片/i},
  sogou:{input:"input[type=file][name='pic'],input[type=file][name='image'],input[type=file][id*='upload' i]",button:"[aria-label*='识图'],[title*='识图'],[aria-label*='以图搜图'],[title*='以图搜图'],[class*='camera' i],[class*='pic-upload' i]",evidence:/upload|camera|image.?search|pic.?search|识图/i}
 };
 function scanSpecific(type,root){
  const spec=SPECIFIC[type],frames=type==="google"||type==="bing";
  const denied=/avatar|profile|account|portrait|selfie|user.?photo|(?:^|[^a-z])face(?:[^a-z]|$)|video|audio|voice|microphone|create.?pin|pin.?create|new.?pin/i;
  const rawFiles=[...new Set(queryDeep(root,"input[type='file']",frames))];
  const files=rawFiles.filter(n=>{
    const parts=[evidence(n),n.parentElement?.id,n.parentElement?.className,n.parentElement?.getAttribute?.("aria-label")].join(" ");
    const accept=normalize(n.getAttribute?.("accept")||"");
    return !n.disabled&&!n.hasAttribute?.("capture")&&!denied.test(parts)&&!/video|audio|pdf/.test(accept);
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
   return {status:"input-ready",input:ranked[0].n,metrics};
  if(ranked.length>1&&ranked[0].score>=13&&ranked[0].score===ranked[1].score)return {status:"ambiguous",metrics};
  const controls=[...new Set(queryDeep(root,spec.button,frames))].filter(n=>present(n)&&!denied.test(evidence(n)));
  const targets=[...new Set(controls.map(n=>n.closest?.("button,[role=button],a,label,[tabindex]")||n))].filter(present);
  const button=targets[0];
  return button?{status:"button-ready",button,metrics:{...metrics,entryControls:targets.length}}:{status:"not-found",metrics:{...metrics,entryControls:0}};
 }

 // R3.8: real-host DOM fixtures, independent of translated text and CSS visibility.
 // Exact identity must be unique; disabled/capture/profile inputs never win.
 function exactHostInput(type,root){
   const raw=[...new Set(queryDeep(root,"input[type='file']",type==="google"||type==="bing"))];
   const attr=(n,k)=>String(n.getAttribute?.(k)||"");
   const cls=(n,k)=>attr(n,"class").split(/\s+/).includes(k);
   const matches=n=>{
     const id=attr(n,"id"),name=attr(n,"name");
     if(type==="google")return name==="encoded_image";
     if(type==="bing")return id==="sb_fileinput";
     if(type==="pinterest")return id==="lens-file-upload"||attr(n,"data-test-id")==="lens-file-upload";
     if(type==="yandex")return id==="image-search"||cls(n,"image-search__picker")||cls(n,"CbirCore-FileInput");
     if(type==="lenso")return cls(n,"upload-input");
     if(type==="3d66")return id==="newNavUploaderInput";
     return false;
   };
   const exact=raw.filter(matches);
   const eligible=exact.filter(n=>!n.disabled&&!n.hasAttribute?.("capture")&&
      !NEGATIVE.test([evidence(n),n.parentElement?.id,n.parentElement?.className,n.parentElement?.getAttribute?.("aria-label")].join(" "))&&
      !/video|audio|pdf/i.test(attr(n,"accept")));
   const metrics={fileInputs:raw.length,eligibleInputs:eligible.length,rankedInputs:eligible.length,entryControls:0};
   if(exact.length>1){
     // R3.10: only disambiguate Pinterest duplicate exact identities when
     // one eligible active control remains. Transparent overlays are valid.
     if(type==="pinterest"){
       const active=eligible.filter(n=>n.isConnected!==false&&
         !n.closest?.("[hidden],[inert],[aria-hidden='true']")&&present(n));
       if(active.length===1)return {status:"input-ready",input:active[0],metrics};
     }
     return {status:"ambiguous",metrics};
   }
   if(eligible.length===1)return {status:"input-ready",input:eligible[0],metrics};
   if(exact.length)return {status:"not-found",metrics};
   // Preserve the old ordinary 3D66 result panel fallback; never select AI.
   if(type==="3d66"){
     const scoped=raw.filter(n=>n.closest?.(".related-search-upload")&&attr(n,"id")!=="aiNavUploaderInput"&&!cls(n,"ai-upload-input")&&!n.disabled&&!n.hasAttribute?.("capture")&&!NEGATIVE.test(evidence(n)));
     if(scoped.length===1)return {status:"input-ready",input:scoped[0],metrics:{...metrics,eligibleInputs:1,rankedInputs:1}};
     return {status:scoped.length>1?"ambiguous":"not-found",metrics};
   }
   if(type==="lenso")return {status:"not-found",metrics};
   return null;
 }
 function scan(engineId,root=document){
  const specific=/^google-lens(?:-(?:hk|jp|uk|de|fr|ca|au))?$/.test(engineId)?"google":/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(engineId)?"bing":engineId==="baidu"?"baidu":engineId==="sogou-visual"?"sogou":null;
  if(specific)return exactHostInput(specific,root)||scanSpecific(specific,root);
  if(engineId==="lenso"||engineId==="3d66-image")return exactHostInput(engineId==="lenso"?"lenso":"3d66",root);
  const type=/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(engineId)?"pinterest":
    String(engineId||"").startsWith("yandex")?"yandex":null;
  if(!type)return {status:"unsupported"};
  if(type==="pinterest"&&/\/(?:login|signup)(?:\/|$)/i.test(location.pathname))
   return {status:"login"};
  const exact=exactHostInput(type,root);
  if(exact)return exact;
  const upload=inputCandidates(root,type);
  if(upload)return {status:"input-ready",input:upload};
  const button=chooseControl(root,type);
  if(button)return {status:"button-ready",button};
  return {status:"not-found"};
 }
 function open(engineId,root=document){
  const hit=scan(engineId,root);
  if(hit.status==="input-ready")return {opened:true,reason:"UPLOAD_INPUT_READY"};
  if(hit.status!=="button-ready")return {opened:false,reason:hit.status==="login"?"LOGIN_REQUIRED":"VISUAL_ENTRY_NOT_FOUND"};
  if(hit.button.getAttribute?.("aria-expanded")==="true")
    return {opened:true,reason:"VISUAL_ENTRY_ALREADY_EXPANDED"};
  if(clickedControls.has(hit.button))
    return {opened:true,reason:"VISUAL_ENTRY_ALREADY_CLICKED"};
  // One page-level click per visible node: repeated clicks often close the
  // modal before the reactive file input appears.
  hit.button.click();
  clickedControls.add(hit.button);
  return {opened:true,reason:"VISUAL_ENTRY_CLICKED"};
 }
 return {scan,open,chooseControl,inputCandidates};
});
