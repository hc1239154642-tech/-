(() => {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const find = (root, selectors) => {
    for (const selector of selectors) { const input=root.querySelector?.(selector); if(input)return input; }
    for(const node of root.querySelectorAll?.("*")||[])if(node.shadowRoot){
      const input=find(node.shadowRoot,selectors);if(input)return input;
    }
    return null;
  };
  const apply=(input,file)=>{
    try{
      const dt=new DataTransfer();dt.items.add(file);input.files=dt.files;
      for(const type of ["input","change"])input.dispatchEvent(new Event(type,{bubbles:true,composed:true}));
      return input.files?.length>0;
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
  const pinterestStatus=async(stage,reason="",createdAt=0)=>{
    await chrome.storage.local.set({pinterestLensUploadState:{stage,reason,createdAt,updatedAt:Date.now()}});
  };
  function openPinterestLens(){
    // Pinterest documents a desktop Lens icon in the signed-in search bar.
    // Do not click generic Upload/Create buttons: these create Pins rather
    // than perform reverse-image searches.
    const query=[
      'button[aria-label*="Lens" i]','[role="button"][aria-label*="Lens" i]',
      'button[aria-label*="visual search" i]',
      '[role="button"][aria-label*="visual search" i]',
      'button[title*="Lens" i]','[data-test-id*="lens" i] button'
    ];
    for(const selector of query){
      const el=document.querySelector(selector);
      if(!el)continue;
      const rect=el.getBoundingClientRect();
      if(rect.width&&rect.height){el.click();return true;}
    }
    return false;
  }
  globalThis.JingSouUploadRuntime={
    async start(){
      const rules=globalThis.JingSouUploadRules;
      const target=rules?.hosts?.[location.hostname];
      if(!target)return;
      const rule=rules.engines[target]||{selectors:["input[type='file']"],timeoutMs:30000};
      const key=`pendingUpload_${target}`;
      const stored=await chrome.storage.local.get(key);
      const pending=stored[key];
      if(!pending?.dataUrl||Date.now()-pending.createdAt>600000)return;
      const pinterest=target==="pinterest-lens";
      if(pending.preferTrusted&&/^(google-lens|yandex|bing-visual|sogou-visual)/.test(target)){
        banner("镜搜正在使用浏览器真实文件上传…");return;
      }
      if(pinterest){
        await pinterestStatus("waiting-lens","",pending.createdAt);
        if(/\/(?:login|signup)(?:\/|$)/i.test(location.pathname)){
          await pinterestStatus("auth-required","请先在 Pinterest 登录",pending.createdAt);
          banner("Pinterest Lens 需要登录后使用。",true);return;
        }
      }
      banner(pinterest?"正在查找 Pinterest Lens 图片搜索入口…":"镜搜正在等待图片上传入口…");
      const blob=await(await fetch(pending.dataUrl)).blob();
      const file=new File([blob],pending.fileName||"jingsou-image.png",{type:blob.type||"image/png",lastModified:Date.now()});
      const deadline=Date.now()+rule.timeoutMs;
      let lastLensOpen=0,lensActivated=false;
      while(Date.now()<deadline){
        if(pinterest&&!lensActivated&&Date.now()-lastLensOpen>1800){
          lensActivated=openPinterestLens();lastLensOpen=Date.now();
        }
        // Never fill a Pinterest file input intended to create a Pin.
        const input=(!pinterest||lensActivated)?find(document,rule.selectors):null;
        if(input&&apply(input,file)){
          if(pinterest)await pinterestStatus("input-set","网站文件控件已接收图片，等待搜索结果；尚不等于服务器上传成功",pending.createdAt);
          banner(pinterest?"镜搜已填入图片，正在等待 Pinterest 返回视觉搜索结果…":"镜搜已自动填入图片，正在等待网站处理…",true);
          await chrome.storage.local.remove(key);
          return;
        }
        await wait(500);
      }
      if(pinterest)await pinterestStatus("input-not-found","未找到 Pinterest Lens 文件输入控件；可能需要登录或该账号尚无此入口",pending.createdAt);
      banner(pinterest?"未找到 Pinterest Lens 上传控件，请检查已登录并且搜索栏显示 Lens 图标。":"未找到可用上传控件，请在此页面粘贴图片或手动选择文件。",true);
    }
  };
})();
