(() => {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  // Yandex Images can finish the document load long before its CBIR widgets mount.
  // Wake on provider DOM changes, but retain a bounded polling tick for missed events.
  const waitForYandexSurfaceChange = (ms=500) => new Promise(resolve => {
    const Observer=globalThis.MutationObserver||document.defaultView?.MutationObserver;
    if(typeof Observer!=="function"||!document.documentElement){wait(ms).then(resolve);return;}
    let observer=null,timer=null,settled=false;
    const finish=()=>{if(settled)return;settled=true;try{observer?.disconnect();}catch{}if(timer!==null)clearTimeout(timer);resolve();};
    try{
      observer=new Observer(records=>{if(records.some(record=>!record.target?.closest?.("#jingsou-upload-status")))finish();});
      observer.observe(document.documentElement,{childList:true,subtree:true,attributes:true});
      timer=setTimeout(finish,ms);
    }catch{try{observer?.disconnect();}catch{}wait(ms).then(resolve);}
  });
  // Missing-control time is measured per stage, not from page entry.
  // Loading, changed state and explicit progress reset the idle window;
  // the provider's existing outer deadline is never extended.
  function createEntryIdle(clock=()=>Date.now()){
    let phase=null,since=null;
    return (next,quiet,limitMs)=>{
      if(!quiet){phase=null;since=null;return false;}
      if(phase!==next||since===null){phase=next;since=clock();}
      return clock()-since>=limitMs;
    };
  }
  const apply=async(input,file,mark,inScope)=>{
    // From the assignment onward, an exception is ambiguous: the site may
    // already have accepted or reacted to the file. Never replay this write.
    const safe=globalThis.JingSouVisualEntry?.safeFileInput;
    const metrics=globalThis.JingSouUploadRuntime?.metrics;
    const handoffStage=(stage,failed=false)=>{
      if(metrics&&typeof metrics==="object"){
        metrics.handoffStage=stage;
        if(failed)metrics.handoffFailureStage=stage;
      }
    };
    if(!inScope()){handoffStage(1,true);mark("FAILED",{code:"UPLOAD_TARGET_CHANGED"});return false;}
    if(!safe?.(input,{file})){handoffStage(1,true);mark("FAILED",{code:input?.files?.length?"UPLOAD_IN_PROGRESS":"UPLOAD_CONTROL_AMBIGUOUS"});return false;}
    mark("INPUT_READY");
    const realm=input.ownerDocument?.defaultView||globalThis;
    const Transfer=realm.DataTransfer||DataTransfer, Ev=realm.Event||Event;
    let handoffAttempted=false;
    try{
      // Stage 2: the in-memory DataTransfer is prepared but has not been
      // assigned to the provider input; this is not yet a file handoff.
      const dt=new Transfer();
      dt.items.add(file);
      if(!dt.files||dt.files.length!==1||dt.files[0]!==file){
        handoffStage(2,true);
        mark("FAILED",{code:"UPLOAD_HANDOFF_PREPARE_FAILED"});
        return false;
      }
      handoffStage(2);
      if(!inScope()||!safe(input,{file})){
        handoffStage(3,true);
        mark("FAILED",{code:"UPLOAD_TARGET_CHANGED"});
        return false;
      }
      mark("HANDOFF_ATTEMPTED");
      handoffAttempted=true;
      input.files=dt.files;
      handoffStage(3);
      let expectedBytesPromise=null;
      const sameFile=async()=>{
        const actual=input.files?.[0];
        if(input.files?.length!==1||actual?.name!==file.name||actual?.size!==file.size||actual?.type!==file.type)return false;
        if(actual===file)return true;
        if(typeof actual.arrayBuffer!=="function"||typeof file.arrayBuffer!=="function")return false;
        try{
          expectedBytesPromise ||= file.arrayBuffer().then(buffer=>new Uint8Array(buffer));
          const [actualBuffer,expectedBytes]=await Promise.all([actual.arrayBuffer(),expectedBytesPromise]);
          const actualBytes=new Uint8Array(actualBuffer);
          if(actualBytes.length!==expectedBytes.length)return false;
          for(let i=0;i<actualBytes.length;i++)if(actualBytes[i]!==expectedBytes[i])return false;
          return true;
        }catch{return false;}
      };
      if(!(await sameFile())){handoffStage(4,true);return false;}
      handoffStage(4);
      input.dispatchEvent(new Ev("input",{bubbles:true,composed:true}));
      handoffStage(5);
      // Do not write a second file or dispatch change to a replaced control.
      // The numeric failure stage distinguishes page-side mutation after input.
      if(!inScope()||!safe(input,{allowFile:true,file})){handoffStage(6,true);return false;}
      if(!(await sameFile())){handoffStage(7,true);return false;}
      handoffStage(7);
      input.dispatchEvent(new Ev("change",{bubbles:true,composed:true}));
      handoffStage(8);
      const confirmed=await sameFile();
      handoffStage(9,!confirmed);
      return confirmed;
    }catch{
      handoffStage(handoffAttempted?10:2,true);
      if(handoffAttempted)mark("HANDOFF_UNVERIFIED");
      else mark("FAILED",{code:"UPLOAD_HANDOFF_PREPARE_FAILED"});
      return false;
    }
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
  async function uploadToJjkjnet(file, deadline, mark, entryScope) {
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
    const inScope=()=>entryScope()&&!document.querySelector("input[type=password],iframe[src*=captcha i]");
    const safeDrop=globalThis.JingSouVisualEntry?.safeDropTarget;
    const dropTargets=()=>[...document.querySelectorAll("input[placeholder],textarea[placeholder]")].filter(n=>safeDrop?.(n));
    let existing, entry, dropAt;
    const idle=createEntryIdle();
    while (Date.now() < deadline) {
      if(!inScope()){mark("FAILED",{code:"UPLOAD_TARGET_CHANGED"});return "unverified";}
      if (!entry) {
        const surface=globalThis.JingSouVisualEntry.scan("jjkjnet-visual");
        if(["ambiguous","unsupported","login"].includes(surface.status)){mark("FAILED",{code:surface.status==="ambiguous"?"UPLOAD_CONTROL_AMBIGUOUS":"UPLOAD_TARGET_CHANGED"});return "unverified";}
        const button=surface.status==="button-ready"?surface.button:null;
        if (button) {
          existing = new Set(fileInputs());
          entry = button;
          dropAt = Date.now() + 3000;
          mark("ENTRY_FOUND");
          if(!inScope()){mark("FAILED",{code:"UPLOAD_TARGET_CHANGED"});return "unverified";}
          button.click();
        }
      }

      if (entry) {
        if(!inScope()){mark("FAILED",{code:"UPLOAD_TARGET_CHANGED"});return "unverified";}
        const drops=dropTargets(),dropField=drops.length===1?drops[0]:null;
        const scope = dropField?.parentElement;
        const nearby = [...(scope?.querySelectorAll(selector) || [])];
        const linked = entry.querySelector(selector);
        const added = fileInputs().filter(input => !existing.has(input));
        const candidates = [...new Set([...(linked?[linked]:[]),...nearby,...added])];
        if(candidates.length===1){
          if(await apply(candidates[0],file,mark,inScope)){mark("FILE_SET");return "file";}
          mark("HANDOFF_UNVERIFIED");
          return "unverified";
        }

        if(Date.now()>=dropAt&&(candidates.length>1||drops.length>1)){mark("FAILED",{code:"UPLOAD_CONTROL_AMBIGUOUS"});return "unverified";}
        if (dropField && candidates.length===0 && Date.now() >= dropAt) {
          const transfer = new DataTransfer();
          transfer.items.add(file);
          mark("INPUT_READY");mark("HANDOFF_ATTEMPTED");
          for (const type of ["dragenter","dragover","drop"]) {
            const current=dropTargets();
            if(!inScope()||current.length!==1||current[0]!==dropField){mark("HANDOFF_UNVERIFIED");return "unverified";}
            dropField.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,composed:true,dataTransfer:transfer}));
          }
          mark("HANDOFF_UNVERIFIED");
          return "drop";
        }
      }
      if(idle(entry?"panel":"entry",document.readyState==="complete",entry?18000:15000))break;
      await wait(300);
    }
    throw Error("集简搜图页未找到「上传搜图」对应的文件控件或拖拽区域");
  }

  globalThis.JingSouUploadRuntime={
    async start(pending){
      globalThis.JingSouUploadRuntime.lastEvidence=null;
      globalThis.JingSouUploadRuntime.metrics={};
      if (!pending?.dataUrl || typeof pending.entryUrl!=="string" || !pending.entryUrl || location.origin !== pending.origin || location.href!==pending.entryUrl) throw Error("UPLOAD_TARGET_CHANGED");
      const inScope=()=>location.origin===pending.origin&&location.href===pending.entryUrl;
      const checkScope=()=>{if(inScope())return true;mark("FAILED",{code:"UPLOAD_TARGET_CHANGED"});return false;};
      const originalId=pending.engineId;
      const target=globalThis.JingSouUploadRules.canonicalEngineId(originalId);
      const confirmation=globalThis.JingSouUploadConfirmation?.make({engineId:originalId});
      const mark=(stage,data={})=>{
        if(!confirmation)return;
        globalThis.JingSouUploadRuntime.lastEvidence=confirmation.mark(stage,data);
      };
      globalThis.JingSouUploadRuntime.lastEvidence=confirmation?.snapshot()||null;
      globalThis.JingSouUploadRuntime.metrics={};
      const rules = globalThis.JingSouUploadRules;
      const rule = rules.engines[target] || {selectors: ["input[type='file']"], timeoutMs: 30000};
      const pinterest = /^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(target);
      const googleLens = /^google-lens(?:-(?:hk|jp|uk|de|fr|ca|au))?$/.test(target);
      const shortWaitVisual=pinterest||target.startsWith("yandex")||googleLens||["bing-visual","baidu","sogou-visual","znzmo-visual"].includes(target);
      const scopedVisual=shortWaitVisual||["lenso","3d66-image"].includes(target);
      if (pinterest && /\/(?:login|signup)(?:\/|$)/i.test(location.pathname)) {
        banner("Pinterest Lens 需要登录后使用。",true);
        throw Error("请先在 Pinterest 登录");
      }
      banner(pinterest?"正在查找 Pinterest Lens 图片搜索入口…":"镜搜正在等待图片上传入口…");
      let blob;
      try{blob=await(await fetch(pending.dataUrl)).blob();}catch{mark("FAILED",{code:"UPLOAD_SOURCE_DECODE_FAILED"});return false;}
      if(!checkScope())return false;
      if(blob.size===0||!/^image\//i.test(blob.type||"")){mark("FAILED",{code:"UPLOAD_SOURCE_INVALID"});return false;}
      globalThis.JingSouUploadRuntime.metrics={uploadBytes:Number(blob.size)||0,fileInputs:0,eligibleInputs:0,rankedInputs:0,entryControls:0};
      // Same R09 limits used by the rule learning library; an unverifiable
      // mandatory dimension check must not proceed to a file handoff.
      const sourceCheck=await rules.checkSource(target,blob,typeof createImageBitmap==="function"?createImageBitmap:undefined);
      if(!checkScope())return false;
      if(!sourceCheck.ok){mark("FAILED",{code:"UPLOAD_SOURCE_INVALID"});banner("图片不符合已知上传限制，或无法验证尺寸。",true);return false;}
      const extension = {"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","image/bmp":"bmp","image/avif":"avif"}[blob.type] || "png";
      const file=new File([blob],pending.fileName||"jingsou-image."+extension,{type:blob.type||"image/png",lastModified:Date.now()});
      const deadline=Date.now()+rule.timeoutMs;
      // Background direct lanes are allowed only to hand off an already
      // observed exact input. No button clicks, fallback selectors or retry
      // of an ambiguous write are permitted on this path.
      if(pending.directSelector&&!pinterest){
        const expected=target==="yandex-kz"||target==="yandex-kz-reverse-images"||target==="yandex-tr"?"input.CbirCore-FileInput[type=file],input[type=file]#image-search.image-search__picker":/^google-lens(?:-(?:hk|jp|uk|de|fr|ca|au))?$/.test(target)?"input[type=file][name=encoded_image],input[type=file][jsname=pvR4Pb]":/^bing-visual(?:-(?:us|uk|de|fr|jp|ca|au|hk))?$/.test(target)?"#sb_fileinput[type=file],#sbi_file[type=file]":/^pinterest-lens(?:-(?:us|uk|de|fr|jp))?$/.test(target)?"#lens-file-upload[data-test-id='lens-file-upload'][type='file']":"";
        if(!expected||pending.directSelector!==expected||!checkScope()){mark("FAILED",{code:"UPLOAD_TARGET_CHANGED"});return false;}
        let hits=[...document.querySelectorAll(expected)];
        if(/^google-lens(?:-(?:hk|jp|uk|de|fr|ca|au))?$/.test(target)){
          let modals=[];
          try{modals=[...document.querySelectorAll("div[jsname='QdEQIc']")].filter(node=>{
            if(!node?.isConnected)return false;
            const rect=node.getBoundingClientRect?.();
            if(!rect||rect.width<=0||rect.height<=0)return false;
            const style=typeof getComputedStyle==="function"?getComputedStyle(node):null;
            return !style||style.display!=="none"&&style.visibility!=="hidden";
          });}catch{mark("FAILED",{code:"UPLOAD_CONTROL_AMBIGUOUS"});return false;}
          if(modals.length>1){mark("FAILED",{code:"UPLOAD_CONTROL_AMBIGUOUS"});return false;}
          if(modals.length===1){
            const modal=modals[0];
            const triggers=[...modal.querySelectorAll("span[jsname='tAPGc'][role='button']")].filter(node=>{
              if(!node?.isConnected)return false;
              const rect=node.getBoundingClientRect?.();
              if(!rect||rect.width<=0||rect.height<=0)return false;
              const style=typeof getComputedStyle==="function"?getComputedStyle(node):null;
              return !style||style.display!=="none"&&style.visibility!=="hidden";
            });
            if(triggers.length!==1){mark("FAILED",{code:"UPLOAD_CONTROL_AMBIGUOUS"});return false;}
            // The observed encoded_image input is a document-level sibling.
          }
        }
        const surface=globalThis.JingSouVisualEntry.scan(target);
        if(surface?.metrics)Object.assign(globalThis.JingSouUploadRuntime.metrics,surface.metrics);
        if(hits.length!==1||surface?.status!=="input-ready"||surface.input!==hits[0]||!globalThis.JingSouVisualEntry.safeFileInput(hits[0],{file})){
          mark("FAILED",{code:"UPLOAD_CONTROL_AMBIGUOUS"});return false;
        }
        if(!(await apply(hits[0],file,mark,inScope))){mark("HANDOFF_UNVERIFIED");return false;}
        mark("FILE_SET");banner("镜搜已填入文件控件，尚未确认网站接收图片…",true);return true;
      }
      if (target === "jjkjnet-visual") {
        if (location.hostname !== "www.jjkjnet.com" || !/^\/home\/index\/sotu(?:[/.]|$)/i.test(location.pathname))
          throw Error("请在集简登录后打开「上传搜图」页面");
        const method = await uploadToJjkjnet(file, deadline, mark, inScope);
        if(method==="unverified"){banner("文件交接状态未确认，请勿重复上传。",true);return false;}
        banner(method === "drop" ? "镜搜已将图片拖入集简搜图框，正在等待结果…" :
          "镜搜已将图片填入集简上传控件，正在等待结果…", true);
        return true;
      }

      // Pinterest has exactly one entry controller, per upload operation.
      // Never use generic open(), recovery fallback, or a second button click.
      if(pinterest){
        const adapter=globalThis.JingSouVisualEntry;
        let state="idle",lastStatus="not-found",sawAmbiguous=false;
        const idle=createEntryIdle();
        while(Date.now()<deadline){
          if(!checkScope())return false;
          const surface=adapter.pinterestSurface();
          lastStatus=surface.status;
          if(surface.status==="ambiguous")sawAmbiguous=true;
          if(surface.metrics)Object.assign(globalThis.JingSouUploadRuntime.metrics,surface.metrics);
          const next=adapter.pinterestDecision(state,surface);
          state=next.state;
          // A complete, unchanged, missing-entry surface should not monopolize
          // the focus lane for the full hard budget. Loading, explicit site
          // error/recovery controls, and an opened panel retain their budget.
          if(idle("entry",state==="idle"&&surface.status==="not-found"&&document.readyState==="complete",15000))break;
          if(next.action==="stop"){
            const code=surface.status==="busy"?"PINTEREST_UPLOAD_IN_PROGRESS":surface.status==="login"?"LOGIN_REQUIRED":"UPLOAD_TARGET_HOST_MISMATCH";
            mark("FAILED",{code});
            banner("Pinterest 上传停止："+code,true);
            return false;
          }
          if(next.action==="click"){
            if(!checkScope())return false;
            // Latch BEFORE the click, even if click throws or the DOM changes.
            globalThis.JingSouUploadRuntime.metrics.pinterestEntryClicks=1;
            globalThis.JingSouUploadRuntime.metrics.pinterestRedClicks=state==="red"?1:0;
            globalThis.JingSouUploadRuntime.metrics.pinterestCameraClicks=state==="camera"?1:0;
            mark("ENTRY_FOUND");
            try{surface.button.click();}catch{
              mark("FAILED",{code:"PINTEREST_ENTRY_CLICK_UNVERIFIED"});
              return false;
            }
            banner("图片上传窗口正在打开…");
          }else if(next.action==="upload"){
            if(await apply(surface.input,file,mark,inScope)){
              mark("FILE_SET");
              banner("镜搜已填入 Lens 图片，等待视觉搜索结果…",true);
              return true;
            }
            mark("HANDOFF_UNVERIFIED");
            banner("文件交接状态未确认，已停止自动上传。",true);
            return false;
          }
          await wait(500);
        }
        // Once a click or an open panel has been observed, generic pre-handoff
        // retry must not replay a click. Distinguish this from no entry found.
        const code=lastStatus==="ambiguous"||state==="idle"&&sawAmbiguous?"UPLOAD_CONTROL_AMBIGUOUS":state==="idle"?"UPLOAD_CONTROL_NOT_FOUND":"PINTEREST_PANEL_INPUT_TIMEOUT";
        mark("FAILED",{code});
        banner("Pinterest Lens 上传入口未就绪："+code,true);
        return false;
      }
      if(target==="yandex-kz"||target==="yandex-kz-reverse-images"){
        let clicked=false,last="not-found";
        while(Date.now()<deadline){
          if(!checkScope())return false;
          const hit=globalThis.JingSouVisualEntry.scan(target);last=hit.status;
          if(hit.metrics)Object.assign(globalThis.JingSouUploadRuntime.metrics,hit.metrics);
          if(["unsupported","busy","unsafe","ambiguous"].includes(hit.status)){mark("FAILED",{code:hit.status==="busy"?"UPLOAD_IN_PROGRESS":hit.status==="unsupported"?"UPLOAD_TARGET_CHANGED":"UPLOAD_CONTROL_AMBIGUOUS"});return false;}
          if(hit.status==="input-ready"){
            if(await apply(hit.input,file,mark,inScope)){mark("FILE_SET");return true;}
            mark("HANDOFF_UNVERIFIED");return false;
          }
          if(hit.status==="button-ready"&&!clicked){
            if(!checkScope())return false;
            // Latch before the click: a thrown click may still have opened the provider panel.
            clicked=true;mark("ENTRY_FOUND");
            globalThis.JingSouUploadRuntime.metrics.kzEntryClicks=1;
            try{hit.button.click();}catch{mark("FAILED",{code:"UPLOAD_ENTRY_CLICK_UNVERIFIED"});return false;}
          }
          // document.readyState=complete is not evidence that Yandex CBIR is ready.
          // Keep the full provider budget while the exact panel/input is still mounting.
          await waitForYandexSurfaceChange(500);
        }
        const code=last==="ambiguous"?"UPLOAD_CONTROL_AMBIGUOUS":clicked?"UPLOAD_PANEL_INPUT_TIMEOUT":"UPLOAD_CONTROL_INIT_TIMEOUT";
        mark("FAILED",{code});return false;
      }
      let sawLensControl=false,attemptedLensInput=false;
      const entryIdle=createEntryIdle();
      let visualButtonActivated=false;
      while(Date.now()<deadline){
        if(!checkScope())return false;
        const locator=scopedVisual?globalThis.JingSouVisualEntry?.scan(target):null;
        if(locator?.metrics)Object.assign(globalThis.JingSouUploadRuntime.metrics,locator.metrics);
        if(["lenso","znzmo-visual","sogou-visual","3d66-image"].includes(target)&&["busy","unsupported","login","unsafe","ambiguous"].includes(locator?.status)){mark("FAILED",{code:locator.status==="busy"?"UPLOAD_IN_PROGRESS":locator.status==="login"?"LOGIN_REQUIRED":["unsafe","ambiguous"].includes(locator.status)?"UPLOAD_CONTROL_AMBIGUOUS":"UPLOAD_TARGET_HOST_MISMATCH"});return false;}
        if(locator?.status==="input-ready"){sawLensControl=true;mark("INPUT_READY");}
        if(locator?.status==="button-ready"&&!visualButtonActivated){
          // Latch and record before the click; an exception may follow a
          // successful state change. Never retry the entry on that evidence.
          if(!checkScope())return false;
          visualButtonActivated=true;mark("ENTRY_FOUND");
          const opened=globalThis.JingSouVisualEntry.open(target);
          if(!opened?.opened){mark("FAILED",{code:"UPLOAD_ENTRY_CLICK_UNVERIFIED"});return false;}
          await wait(260);continue;
        }
        // A missing visual entry is a diagnosable failure, not a reason to
        // sleep through an entire 30/45s upload timeout.
        const settled=document.readyState==="complete",quiet=settled&&(!locator||["not-found","ambiguous","panel-open"].includes(locator.status));
        const idleStage=visualButtonActivated||locator?.status==="panel-open"?"panel":"entry";
        const stalled=shortWaitVisual&&entryIdle(idleStage,quiet&&!locator?.input,visualButtonActivated?18000:11000);
        if(shortWaitVisual&&target.startsWith("yandex")&&locator?.status==="panel-open"&&!locator?.input&&!visualButtonActivated&&stalled){
          mark("FAILED",{code:"UPLOAD_PANEL_INPUT_TIMEOUT"});
          banner("Yandex 上传面板已打开，但尚未发现安全的图片文件控件；未点击“选择文件”，未交接图片。",true);
          return false;
        }
        if(shortWaitVisual&&
           !locator?.input&&!visualButtonActivated&&
           !sawLensControl&&stalled){
          const empty=!(document.body?.innerText||"").trim()&&!(document.querySelectorAll?.("input,button,img")||[]).length;
          mark("FAILED",{code:empty?"UPLOAD_PAGE_BLANK":locator?.status==="ambiguous"?"UPLOAD_CONTROL_AMBIGUOUS":"UPLOAD_CONTROL_NOT_FOUND"});
          banner(empty?"搜索网站页面空白，未提交图片。":"未找到识图入口；没有进行图片上传。",true);
          return false;
        }
        if(shortWaitVisual&&
           visualButtonActivated&&!locator?.input&&stalled){
          mark("FAILED",{code:locator?.status==="ambiguous"?"UPLOAD_CONTROL_AMBIGUOUS":"UPLOAD_PANEL_INPUT_TIMEOUT"});
          banner("识图按钮已展开，但未找到有效文件控件；已停止等待。",true);
          return false;
        }
        const scopedSelectors = target.startsWith("yandex")
          ? ["[role=dialog] input[type=file]:not([capture],[disabled])",
             "[class*=Cbir i] input[type=file]:not([capture],[disabled])",
             "input[type=file][accept*='image' i]:not([capture],[disabled],[id*='avatar' i],[name*='avatar' i],[id*='profile' i],[name*='profile' i])",
             "input[type=file][name*='image' i]:not([disabled])", "input[type=file]:not([accept]):not([capture]):not([disabled])"]
          : target === "3d66-image"
            ? ["#newNavUploaderInput[type=file]:not([disabled])", ".related-search-upload input[type=file]:not([disabled])"]
            : rule.selectors;
        const explicit=scopedVisual?null:globalThis.JingSouVisualEntry.selectExplicitInput(document,scopedSelectors,{requireSemantic:!rules.engines[target]});
        if(explicit&&["unsafe","ambiguous","unsupported"].includes(explicit.status)){mark("FAILED",{code:explicit.status==="ambiguous"?"UPLOAD_CONTROL_AMBIGUOUS":"UPLOAD_CONTROL_NOT_FOUND"});banner("上传控件存在冲突或不安全，已停止自动交接。",true);return false;}
        const input=scopedVisual?locator?.status==="input-ready"?locator.input:null:explicit?.input;
        if(input){
          attemptedLensInput=true;
          mark("INPUT_READY");
          if(await apply(input,file,mark,inScope)){
            mark("FILE_SET");
            if(target==="sogou-visual"){
              await wait(350);
              const txt=document.body?.innerText||"";
              if(/上传失败.{0,18}请检查网络|请检查网络后重试|图片上传失败|图片上传出错/i.test(txt.slice(0,6000)+" "+txt.slice(-6000))){mark("FAILED",{code:"SITE_REJECTED_UPLOAD"});banner("搜狗网站拒绝了上传；请手动检查网络或图片格式。",true);return false;}
            }
            banner("镜搜已填入文件控件，尚未确认网站接收图片…",true);
            return true;
          }
          mark("HANDOFF_UNVERIFIED");
          banner("文件交接状态未确认，已停止自动上传。",true);
          return false;
        }
        if(!shortWaitVisual&&!scopedVisual&&entryIdle("generic-entry",settled&&!input,15000))break;
        await wait(500);
      }
      mark("FAILED",{code:visualButtonActivated?"UPLOAD_PANEL_INPUT_TIMEOUT":attemptedLensInput?"UPLOAD_INPUT_EMPTY":scopedVisual&&globalThis.JingSouVisualEntry?.scan(target)?.status==="ambiguous"?"UPLOAD_CONTROL_AMBIGUOUS":"UPLOAD_CONTROL_NOT_FOUND"});
      banner("未找到可用上传控件，请在此页面粘贴图片或手动选择文件。",true);
      return false;
    }
  };
})();
