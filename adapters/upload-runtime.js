(() => {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const find = (root, selectors) => {
    for (const selector of selectors) { const input=root.querySelector?.(selector); if(input)return input; }
    for(const node of root.querySelectorAll?.("*")||[])if(node.shadowRoot){
      const input=find(node.shadowRoot,selectors);if(input)return input;
    }
    return null;
  };
  const apply=(input,file,mark)=>{
    // From the assignment onward, an exception is ambiguous: the site may
    // already have accepted or reacted to the file. Never replay this write.
    mark("INPUT_READY");
    const realm=input.ownerDocument?.defaultView||globalThis;
    const Transfer=realm.DataTransfer||DataTransfer, Ev=realm.Event||Event;
    const dt=new Transfer();dt.items.add(file);
    mark("HANDOFF_ATTEMPTED");
    try{
      input.files=dt.files;
      if (!input.files?.length) return false;
      for(const type of ["input","change"])input.dispatchEvent(new Ev(type,{bubbles:true,composed:true}));
      return true;
    }catch{return false;}
  };
  const banner=(message,final=false)=>{
    let node=document.querySelector("#jingsou-upload-status");
    if(!node){
      node=document.createElement("div");node.id="jingsou-upload-status";
      node.style.cssText="position:fixed;z-index:2147483647;left:8px;right:auto;top:16px;max-width:min(260px,35vw);padding:9px 11px;border-radius:8px;background:#172a67;color:#fff;font:12px/1.4 system-ui;box-shadow:0 5px 16px #0004;pointer-events:none;user-select:none";
      document.documentElement.append(node);
    }
    node.textContent=message;if(final)setTimeout(()=>node.remove(),7000);
  };
  function clickPinterestSearchNewImage(){
    if (!/^\/(?:[a-z]{2}\/)?lens-search(?:\/|$)/i.test(location.pathname)) return false;
    const labels = /^(?:搜索新图片|搜尋新圖片|search (?:for )?(?:a )?new image|neues bild suchen|rechercher une nouvelle image|新しい画像を検索)$/i;
    const controls = document.querySelectorAll("button,[role='button'],label[for='lens-file-upload']");
    for (const control of controls) {
      const names = [control.getAttribute("aria-label"), control.getAttribute("title"), control.textContent];
      if (!names.some(name => labels.test(String(name || "").replace(/\s+/g, " ").trim()))) continue;
      if (control.disabled || control.getAttribute("aria-disabled") === "true") continue;
      const rect = control.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      control.click();
      return control;
    }
    return false;
  }

  function openPinterestLens(){
    // Prefer the shared verified Lens entry detector. A generic "create/upload"
    // button might create a Pin and MUST NOT be used for image search.
    return globalThis.JingSouVisualEntry?.open("pinterest-lens")?.opened===true;
  }
  async function uploadToJjkjnet(file, deadline, mark) {
    const selector = 'input[type=file]:not([disabled],[capture])';
    const fileInputs = () => {
      const inputs = [...document.querySelectorAll(selector)];
      for (const frame of document.querySelectorAll("iframe")) {
        try {
          if (frame.contentDocument?.location?.origin === location.origin)
            inputs.push(...frame.contentDocument.querySelectorAll(selector));
        } catch {}
      }
      return inputs;
    };
    let existing, entry, dropAt;
    while (Date.now() < deadline) {
      if (!entry) {
        const button = document.querySelector("#upload_sotu_btn");
        if (button?.getClientRects().length) {
          existing = new Set(fileInputs());
          entry = button;
          dropAt = Date.now() + 3000;
          button.click();
        }
      }

      if (entry) {
        const dropField = [...document.querySelectorAll("input[placeholder],textarea[placeholder]")].find(node =>
          /拖拽图片|拖曳圖片|粘贴图片网址/.test(node.getAttribute("placeholder") || "") &&
          !node.disabled && node.getClientRects().length
        );
        const scope = dropField?.parentElement;
        const nearby = [...(scope?.querySelectorAll(selector) || [])];
        const linked = entry.querySelector(selector);
        const added = fileInputs().filter(input => !existing.has(input));
        const candidates = linked ? [linked] : nearby.length ? nearby : added;
        if(candidates.length===1){
          if(apply(candidates[0],file,mark)){mark("FILE_SET");return "file";}
          mark("HANDOFF_UNVERIFIED");
          return "unverified";
        }

        if (dropField && Date.now() >= dropAt) {
          const transfer = new DataTransfer();
          transfer.items.add(file);
          mark("INPUT_READY");mark("HANDOFF_ATTEMPTED");
          for (const type of ["dragenter","dragover","drop"]) {
            dropField.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,composed:true,dataTransfer:transfer}));
          }
          mark("HANDOFF_UNVERIFIED");
          return "drop";
        }
      }
      await wait(300);
    }
    throw Error("集简搜图页未找到「上传搜图」对应的文件控件或拖拽区域");
  }

  globalThis.JingSouUploadRuntime={
    async start(pending){
      if (!pending?.dataUrl || location.origin !== pending.origin) return false;
      const originalId=pending.engineId;
      const target=/^google-lens-(?:hk|jp|uk|de|fr|ca|au)$/.test(originalId)?"google-lens":/^pinterest-lens-(?:us|uk|de|fr|jp)$/.test(originalId)?"pinterest-lens":/^bing-visual-(?:us|uk|de|fr|jp|ca|au|hk)$/.test(originalId)?"bing-visual":originalId;
      const confirmation=globalThis.JingSouUploadConfirmation?.make({engineId:originalId});
      const mark=(stage,data={})=>{
        if(!confirmation)return;
        globalThis.JingSouUploadRuntime.lastEvidence=confirmation.mark(stage,data);
      };
      globalThis.JingSouUploadRuntime.lastEvidence=confirmation?.snapshot()||null;
      globalThis.JingSouUploadRuntime.metrics={};
      const rules = globalThis.JingSouUploadRules;
      const rule = rules.engines[target] || {selectors: ["input[type='file']"], timeoutMs: 30000};
      const pinterest = target === "pinterest-lens";
      const shortWaitVisual=pinterest||target.startsWith("yandex")||["google-lens","bing-visual","baidu","sogou-visual"].includes(target);
      const scopedVisual=shortWaitVisual||["lenso","3d66-image"].includes(target);
      if (pinterest && /\/(?:login|signup)(?:\/|$)/i.test(location.pathname)) {
        banner("Pinterest Lens 需要登录后使用。",true);
        throw Error("请先在 Pinterest 登录");
      }
      banner(pinterest?"正在查找 Pinterest Lens 图片搜索入口…":"镜搜正在等待图片上传入口…");
      let blob;
      try{blob=await(await fetch(pending.dataUrl)).blob();}catch{mark("FAILED",{code:"UPLOAD_SOURCE_DECODE_FAILED"});return false;}
      if(blob.size===0||!/^image\//i.test(blob.type||"")){mark("FAILED",{code:"UPLOAD_SOURCE_INVALID"});return false;}
      globalThis.JingSouUploadRuntime.metrics={uploadBytes:Number(blob.size)||0,fileInputs:0,eligibleInputs:0,rankedInputs:0,entryControls:0};
      // Lenso public upload panel: 10 MB maximum; reject only clearly oversized files.
      // The site is authoritative for the decimal/binary MB boundary and extra formats.
      if(target==="lenso"){
        if(blob.size>10*1024*1024){mark("FAILED",{code:"UPLOAD_SOURCE_INVALID"});banner("Lenso 图片超过 10 MB，请缩小后重试。",true);return false;}
        if(typeof createImageBitmap==="function"){
          let bitmap;
          try{bitmap=await createImageBitmap(blob);if(bitmap.width<200||bitmap.height<200){mark("FAILED",{code:"UPLOAD_SOURCE_INVALID"});banner("Lenso 图片最小尺寸为 200 × 200 像素。",true);return false;}}catch{}finally{bitmap?.close?.();}
        }
      }
      const extension = {"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","image/bmp":"bmp","image/avif":"avif"}[blob.type] || "png";
      const file=new File([blob],pending.fileName||"jingsou-image."+extension,{type:blob.type||"image/png",lastModified:Date.now()});
      const deadline=Date.now()+rule.timeoutMs;
      if (target === "jjkjnet-visual") {
        if (location.hostname !== "www.jjkjnet.com" || !/^\/home\/index\/sotu(?:[/.]|$)/i.test(location.pathname))
          throw Error("请在集简登录后打开「上传搜图」页面");
        const method = await uploadToJjkjnet(file, deadline, mark);
        if(method==="unverified"){banner("文件交接状态未确认，请勿重复上传。",true);return false;}
        banner(method === "drop" ? "镜搜已将图片拖入集简搜图框，正在等待结果…" :
          "镜搜已将图片填入集简上传控件，正在等待结果…", true);
        return true;
      }

      let lastLensOpen=0,lensActivated=false,searchNewActivated=false,searchNewControl=null;
      let sawLensControl=false,attemptedLensInput=false,kazakhPickerOpened=false;
      const startedAt=Date.now();
      let visualButtonActivated=false;
      while(Date.now()<deadline){
        const locator=scopedVisual?globalThis.JingSouVisualEntry?.scan(target):null;
        if(pinterest){
          const text=String(document.body?.innerText||"").slice(0,12000);
          if(/正在上传图片|正在上傳圖片|uploading (?:an? |your )?image|uploading (?:an? |your )?photo|画像をアップロード中|bild wird hochgeladen/i.test(text)){mark("FAILED",{code:"PINTEREST_UPLOAD_IN_PROGRESS"});banner("Pinterest 已有图片正在上传；不重复提交。",true);return false;}
          const oldError=/出了点问题|暂时无法显示任何结果|something went wrong|can.t show any results|couldn.t load/i.test(text);
          if(oldError&&!searchNewActivated&&locator?.status!=="input-ready"){
            if((searchNewControl=clickPinterestSearchNewImage())){searchNewActivated=true;mark("ENTRY_FOUND");await wait(750);continue;}
            // Do not inject into an old error page while its recovery control loads.
            await wait(500);continue;
          }
        }
        // R3.10 field feedback: the background error survives opening the
        // Lens upload panel. A uniquely identified active Lens input takes
        // precedence over that stale error; ambiguous controls never upload.
        if(pinterest&&searchNewActivated&&locator?.status!=="input-ready"&&searchNewControl?.isConnected&&
           searchNewControl.getClientRects().length&&
           /出了点问题|暂时无法显示任何结果|something went wrong|can.t show any results|couldn.t load/i.test(String(document.body?.innerText||"").slice(0,12000))){
          await wait(500);continue;
        }
        if(locator?.metrics)Object.assign(globalThis.JingSouUploadRuntime.metrics,locator.metrics);
        if(locator?.status==="input-ready"){sawLensControl=true;mark("INPUT_READY");}
        if(locator?.status==="button-ready"&&!visualButtonActivated&&!(pinterest&&searchNewActivated&&locator.button===searchNewControl)){
          const opened=globalThis.JingSouVisualEntry.open(target);
          visualButtonActivated=Boolean(opened?.opened);
          if(visualButtonActivated){mark("ENTRY_FOUND");await wait(260);continue;}
        }
        // A missing visual entry is a diagnosable failure, not a reason to
        // sleep through an entire 30/45s upload timeout.
        const idle=Date.now()-startedAt;
        if(shortWaitVisual&&
           !locator?.input&&!visualButtonActivated&&!searchNewActivated&&
           !sawLensControl&&idle>=(pinterest?20000:11000)){
          const empty=!(document.body?.innerText||"").trim()&&!(document.querySelectorAll?.("input,button,img")||[]).length;
          mark("FAILED",{code:empty?"UPLOAD_PAGE_BLANK":locator?.status==="ambiguous"?"UPLOAD_CONTROL_AMBIGUOUS":"UPLOAD_CONTROL_NOT_FOUND"});
          banner(empty?"搜索网站页面空白，未提交图片。":"未找到识图入口；没有进行图片上传。",true);
          return false;
        }
        if(shortWaitVisual&&
           visualButtonActivated&&!locator?.input&&idle>=(pinterest?35000:18000)){
          mark("FAILED",{code:locator?.status==="ambiguous"?"UPLOAD_CONTROL_AMBIGUOUS":"UPLOAD_CONTROL_NOT_FOUND"});
          banner("识图按钮已展开，但未找到有效文件控件；已停止等待。",true);
          return false;
        }
        if(pinterest&&locator?.status!=="input-ready"&&!visualButtonActivated&&!searchNewActivated&&(searchNewControl=clickPinterestSearchNewImage())){
          searchNewActivated=true;
          await wait(500);
          continue;
        }
        // The signed-in /lens-search/ page already exposes a real Lens input.
        // opacity:0 does not make it invalid. Never upload into Create Pin.
        const directLensInput=pinterest&&locator?.status==="input-ready"?locator.input:null;
        if(directLensInput)sawLensControl=true;
        if(pinterest&&!directLensInput&&!lensActivated&&!visualButtonActivated&&!searchNewActivated&&Date.now()-lastLensOpen>1800){
          lensActivated=openPinterestLens();lastLensOpen=Date.now();
        }
        const scopedSelectors = target.startsWith("yandex")
          ? ["[role=dialog] input[type=file]:not([capture],[disabled])",
             "[class*=Cbir i] input[type=file]:not([capture],[disabled])",
             "input[type=file][accept*='image' i]:not([capture],[disabled],[id*='avatar' i],[name*='avatar' i],[id*='profile' i],[name*='profile' i])",
             "input[type=file][name*='image' i]:not([disabled])", "input[type=file]:not([accept]):not([capture]):not([disabled])"]
          : target === "3d66-image"
            ? ["#newNavUploaderInput[type=file]:not([disabled])", ".related-search-upload input[type=file]:not([disabled])"]
            : target === "znzmo-visual"
              ? ["[role=dialog] input[type=file]:not([disabled])","[class*=upload i] input[type=file]:not([disabled],[capture])","input[type=file][accept*=image i]:not([disabled],[capture])","input[type=file][accept*='.jpg' i]:not([disabled],[capture])"]
              : rule.selectors;
        const input=pinterest?directLensInput:
          scopedVisual?locator?.status==="input-ready"?locator.input:null:
          find(document,scopedSelectors);
        if (!input && target === "yandex-kz" && !kazakhPickerOpened) {
          const control = [...document.querySelectorAll("[role=dialog] button,[role=dialog] label,[class*=Cbir i] button")].find(node =>
            /^(?:выбрать файл|загрузить изображение|загрузить фото|суретті жүктеу|файлды таңдау|choose file|upload image)$/i.test(
              (node.getAttribute("aria-label") || node.textContent || "").trim()
            ) && node.getClientRects().length);
          if (control) { control.click(); kazakhPickerOpened = true; }
        }
        if(input){
          attemptedLensInput=true;
          mark("INPUT_READY");
          if(apply(input,file,mark)){
            mark("FILE_SET");
            if(target==="sogou-visual"){
              await wait(350);
              const txt=document.body?.innerText||"";
              if(/上传失败.{0,18}请检查网络|请检查网络后重试|图片上传失败|图片上传出错/i.test(txt.slice(0,6000)+" "+txt.slice(-6000))){mark("FAILED",{code:"SITE_REJECTED_UPLOAD"});banner("搜狗网站拒绝了上传；请手动检查网络或图片格式。",true);return false;}
            }
            banner(pinterest?"镜搜已填入 Lens 图片，等待视觉搜索结果…":"镜搜已填入文件控件，尚未确认网站接收图片…",true);
            return true;
          }
          mark("HANDOFF_UNVERIFIED");
          banner("文件交接状态未确认，已停止自动上传。",true);
          return false;
        }
        await wait(500);
      }
      mark("FAILED",{code:attemptedLensInput?"UPLOAD_INPUT_EMPTY":scopedVisual&&globalThis.JingSouVisualEntry?.scan(target)?.status==="ambiguous"?"UPLOAD_CONTROL_AMBIGUOUS":"UPLOAD_CONTROL_NOT_FOUND"});
      banner(pinterest?(sawLensControl||attemptedLensInput
        ?"Pinterest Lens 上传控件存在，但文件未被接受。"
        :"未找到 Pinterest Lens 专用上传控件；请确认已登录并打开 /lens-search/ 页面。")
        :"未找到可用上传控件，请在此页面粘贴图片或手动选择文件。",true);
      return false;
    }
  };
})();
