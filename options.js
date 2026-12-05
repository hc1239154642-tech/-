const $ = (selector) => document.querySelector(selector);
let customEngines = [];
let keywordGroups = [];
let localRules = [];
let pendingBookmarkEntries = [];

init();
async function init() {
  const data = await chrome.storage.local.get(["openInBackground", "trustedVisualUpload", "customEngines", "keywordGroups", "shortcutEnabled", "lazyPreview", "gatherDelay", "maxGatherPages", "downloadFormat", "downloadConcurrency", "downloadFolder", "downloadNameTemplate", "localRules", "cloudRulesUrl", "fluxDownPort"]);
  $("#openInBackground").checked = data.openInBackground !== false;
  // New installs default to compatibility upload; an explicit false is respected.
  $("#trustedVisualUpload").checked = data.trustedVisualUpload !== false;
  await refreshF4Settings();
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.keywordGroups) {
      keywordGroups = Array.isArray(changes.keywordGroups.newValue)?changes.keywordGroups.newValue:[];
      render();
    }
    if (area === "local" && changes.customEngines) {
      customEngines = changes.customEngines.newValue || [];
      render();
    }
    if (area === "local" && changes.shortcutEnabled) {
      void refreshF4Settings();
    }
  });
  $("#lazyPreview").checked = data.lazyPreview !== false;
  $("#gatherDelay").value = data.gatherDelay ?? 500;
  $("#maxGatherPages").value = data.maxGatherPages ?? 30;
  $("#downloadFormat").value = data.downloadFormat || "original";
  $("#downloadConcurrency").value = Math.min(16, Math.max(1, Number(data.downloadConcurrency) || 8));
  $("#downloadFolder").value = data.downloadFolder || "镜搜图片";
  $("#downloadNameTemplate").value = data.downloadNameTemplate || "{index}-{engine}-{name}";
  $("#cloudRulesUrl").value = data.cloudRulesUrl || "";
  $("#fluxDownPort").value = data.fluxDownPort || 17800;
  customEngines = data.customEngines || [];
  keywordGroups = Array.isArray(data.keywordGroups)?data.keywordGroups:[];
  localRules = data.localRules || [];
  render(); renderRules(); bindSettings();
  if (await chrome.permissions.contains({permissions: ["management"]}).catch(() => false)) {
    void refreshDownloadManagers();
  }
}

function bindSettings() {
  ["openInBackground", "lazyPreview", "trustedVisualUpload"].forEach((id) => $("#" + id).addEventListener("change", (event) => saveSetting(id, event.target.checked)));
  $("#shortcutEnabled").addEventListener("change", configureF4Shortcut);
  $("#authorizeF4").addEventListener("click", authorizeF4Permission);
  ["gatherDelay", "maxGatherPages"].forEach((id) => $("#" + id).addEventListener("change", (event) => saveSetting(id, Number(event.target.value))));
  $("#downloadFormat").addEventListener("change", (event) => saveSetting("downloadFormat", event.target.value));
  $("#downloadConcurrency").addEventListener("change", (event) => saveSetting("downloadConcurrency", Math.min(16, Math.max(1, Number(event.target.value) || 8))));
  $("#downloadFolder").addEventListener("change", (event) => saveSetting("downloadFolder", event.target.value.trim() || "镜搜图片"));
  $("#downloadNameTemplate").addEventListener("change", (event) => saveSetting("downloadNameTemplate", event.target.value.trim() || "{index}-{engine}-{name}"));
}

const supportedDownloadManagers = [
  ["cpcifbdmkopohnnofedkjghjiclmhdah", "NeatDownloadManager"],
  ["meleenglfggcmcajknpeeeiobnpfmahc", "FluxDown"],
  ["ngpampappnmepgilojfohadhhmbhlaek", "IDM"]
];

async function refreshDownloadManagers() {
  const found = await Promise.all(supportedDownloadManagers.map(async ([id, name]) => {
    const item = await chrome.management.get(id).catch(() => null);
    return item ? name + (item.enabled ? "（已启用）" : "（已停用）") : "";
  }));
  $("#downloadManagerStatus").textContent = ["浏览器下载（可用）", ...found.filter(Boolean)].join(" · ") +
    "。接管由各扩展及其桌面程序决定。";
}

$("#detectDownloadManagers").addEventListener("click", async () => {
  try {
    if (!await chrome.permissions.request({permissions: ["management"]})) {
      $("#downloadManagerStatus").textContent = "未授权检测，浏览器下载仍可用。";
      return;
    }
    await refreshDownloadManagers();
  } catch (error) {
    $("#downloadManagerStatus").textContent = "无法检测下载扩展：" + error.message;
  }
});

$("#fluxDownForm").addEventListener("submit", async event => {
  event.preventDefault();
  const status = $("#fluxDownStatus");
  const token = $("#fluxDownToken").value.trim().replace(/^api\s*[:：]\s*/i,"");
  if (!token) return;
  try {
    if (!await chrome.permissions.request({origins:["http://127.0.0.1/*"]})) {
      status.textContent = "未授权访问本机 FluxDown";
      return;
    }
    await chrome.storage.local.set({fluxDownToken:token,fluxDownPort:Number($("#fluxDownPort").value)});
    $("#fluxDownToken").value = "";
    status.textContent = "正在测试本机管理 API…";
    const response = await chrome.runtime.sendMessage({type:"testFluxDownConnection"});
    status.textContent = response?.ok ? "FluxDown 连接验证通过，可以批量下载。" : response?.error || "无法验证 FluxDown 连接";
  } catch {
    status.textContent = "保存连接失败";
  }
});

async function refreshF4Settings(){
  const saved=await chrome.storage.local.get("shortcutEnabled");
  const desired=saved.shortcutEnabled!==false;
  const active=await JingSouF4.enabled().catch(()=>false);
  $("#shortcutEnabled").checked=desired;
  $("#authorizeF4").hidden=!desired||active;
  $("#f4PermissionStatus").textContent=active?
    "F4 已启用：浏览器权限与监听器均已验证":desired?
    "F4 默认勾选，但尚未获得必要网页权限；点击「授权启用 F4」后才可实际使用":
    "F4 已关闭";
}
async function authorizeF4Permission(){
  const button=$("#authorizeF4");button.disabled=true;
  try{
    await JingSouF4.setEnabled(true);
  }catch(error){
    showStatus("F4 授权未完成："+String(error.message||error));
  }finally{
    button.disabled=false;await refreshF4Settings();
  }
}

async function configureF4Shortcut(event) {
  const field = event.target;
  field.disabled = true;
  try {
    await JingSouF4.setEnabled(field.checked);
  } catch (error) {
    showStatus(`快捷键设置失败：${error.message}`);
  } finally {
    await refreshF4Settings();
    field.disabled = false;
  }
}

async function saveSetting(key, value) { await chrome.storage.local.set({ [key]: value }); showStatus("设置已保存"); }

function keywordTemplateKey(template) {
  if (!template?.includes("{query}")) throw Error("网址模板必须包含 {query}");
  let url;
  try { url = new URL(template.trim()); }
  catch { throw Error("网址模板必须是有效的 HTTPS 地址"); }
  if (url.protocol !== "https:" || url.username || url.password)
    throw Error("网址模板必须是有效的 HTTPS 地址");
  return url.href;
}

function updateCustomEngines(update) {
  // Both forms and deletion share the same storage record across settings tabs.
  return navigator.locks.request("jingsou-custom-engines", async () => {
    const {customEngines: saved = []} = await chrome.storage.local.get("customEngines");
    const next = update(saved);
    if (next !== saved) await chrome.storage.local.set({customEngines: next});
    customEngines = next;
    render();
  });
}

async function addKeywordSites(entries, category) {
  const summary = {added: 0, skipped: []};
  await updateCustomEngines(saved => {
    const known = new Map();
    for (const engine of [...ENGINE_CATALOG, ...saved]) {
      if (engine.category === "reverse" || !engine.template) continue;
      try { known.set(keywordTemplateKey(engine.template), engine.name); }
      catch { /* A legacy invalid template should not block adding valid sites. */ }
    }
    const added = [];
    for (const {name, template, line, groupPath} of entries) {
      try {
        const key = keywordTemplateKey(template);
        if (known.has(key)) throw Error("网址已存在（" + known.get(key) + "）");
        const siteName = name || new URL(key).hostname;
        added.push({id: `custom-${crypto.randomUUID()}`, name: siteName, category, mode: "keyword", color: "#64748b", template, ...(groupPath ? {groupPath: String(groupPath).slice(0,300)} : {})});
        known.set(key, siteName);
      } catch (error) {
        summary.skipped.push((line ? `第 ${line} 行 ` : "") + error.message);
      }
    }
    summary.added = added.length;
    return added.length ? [...saved, ...added] : saved;
  });
  return summary;
}

async function submitKeywordSites(form, entries) {
  const button = form.querySelector("button");
  const status = $("#customKeywordStatus");
  button.disabled = true;
  try {
    const {added, skipped} = await addKeywordSites(entries, $("#customCategory").value);
    status.textContent = [added ? `已添加 ${added} 个网站` : "", ...skipped].filter(Boolean).join("\n");
    if (!skipped.length) form.reset();
  } catch (error) {
    status.textContent = error.message || "无法保存网站";
  } finally {
    button.disabled = false;
  }
}

// Candidate-only inference. A browser tab is evidence of the observed URL,
// not of an upload workflow. No saved engine until the user explicitly confirms.
const templateCandidates={keyword:[],reverse:[]};
async function websiteTabs(single=false){
 const tabs=await chrome.tabs.query({currentWindow:true});
 const pages=tabs.filter(tab=>JingSouSiteTemplates.safeUrl(tab.url));
 if(!pages.length)throw Error("请先打开 HTTPS 搜索网站并实际执行一次搜索");
 // Settings is typically the active tab: select the most recently visited
 // real website instead of treating chrome-extension://options as a website.
 pages.sort((a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0));
 return single?pages.slice(0,1):pages.slice(0,30);
}
function drawTemplateCandidates(kind){
 const rows=templateCandidates[kind],prefix=kind==="keyword"?"keyword":"reverse";
 const host=$("#"+prefix+"TemplateCandidates");host.replaceChildren();
 for(const [index,candidate] of rows.entries()){
  const line=document.createElement("div");line.className="template-candidate";
  const check=document.createElement("input");check.type="checkbox";check.className="template-candidate-pick";
  check.dataset.index=String(index);
  check.checked=candidate.status==="ready";
  check.disabled=candidate.status!=="ready";
  const text=document.createElement("div");text.className="template-candidate-details";
  const name=document.createElement("input");name.type="text";name.maxLength=100;
  name.value=candidate.name||"未命名网站";name.setAttribute("aria-label","候选网站名称");
  name.addEventListener("input",()=>candidate.name=name.value.trim());
  const path=document.createElement("code");path.textContent=candidate.template||candidate.home||candidate.source||"";
  const message=document.createElement("small");
  message.textContent=candidate.status==="ready"?
    "已识别实际 "+(kind==="keyword"?"关键词":"图片网址")+"参数："+candidate.observedKey+"，请复核后勾选保存":
    candidate.reason;
  text.append(name,path,message);
  if(kind==="reverse"&&candidate.status!=="ready"){
    const manual=document.createElement("button");manual.type="button";manual.textContent="填入上传网站表单";
    manual.addEventListener("click",()=>{
      $("#reverseName").value=candidate.name||"";
      $("#reverseMode").value="assist";
      $("#reverseAddress").value=candidate.home||"";
      updateReverseFields();
      showStatus("已填入候选上传页。请手动核对站点上传入口、选择器和权限后再保存");
    });text.append(manual);
  }
  line.append(check,text);host.append(line);
 }
 const valid=rows.filter(c=>c.status==="ready").length;
 $("#save"+(kind==="keyword"?"Keyword":"Reverse")+"Candidates").disabled=!valid;
 $("#"+prefix+"TemplateStatus").textContent=
  "识别 "+rows.length+" 个网站；可核对模板 "+valid+" 个，待人工确认 "+(rows.length-valid)+" 个。没有自动保存。";
}
async function inferOpenedWebsites(kind,single){
 const prefix=kind==="keyword"?"keyword":"reverse";
 const button=$("#infer"+(kind==="keyword"?"Keyword":"Reverse")+(single?"Current":"Tabs"));
 button.disabled=true;
 try{
  const tabs=await websiteTabs(single);
  templateCandidates[kind]=JingSouSiteTemplates.collect(tabs,kind,30);
  drawTemplateCandidates(kind);
 }catch(error){
  $("#"+prefix+"TemplateStatus").textContent=String(error.message||error);
 }finally{button.disabled=false;}
}
async function saveInferredSites(kind){
 const key=kind==="keyword"?"Keyword":"Reverse";
 const selected=[...document.querySelectorAll("#"+(kind==="keyword"?"keyword":"reverse")+"TemplateCandidates .template-candidate-pick:checked")];
 const entries=selected.map(input=>templateCandidates[kind][Number(input.dataset.index)]).filter(Boolean);
 if(!entries.length)return showStatus("请先勾选有效的搜索网址模板");
 const button=$("#save"+key+"Candidates");button.disabled=true;
 try{
  if(kind==="keyword"){
    const result=await addKeywordSites(entries.map(x=>({name:x.name,template:x.template})), $("#customCategory").value);
    $("#keywordTemplateStatus").textContent="已保存 "+result.added+" 个关键词网站；跳过 "+result.skipped.length+" 个。"+result.skipped.slice(0,3).join("；");
  }else{
    const valid=entries.filter(x=>x.status==="ready"&&x.mode==="url"&&x.template?.includes("{imageUrl}"));
    const origins=[...new Set(valid.map(x=>new URL(x.template).origin+"/*"))];
    if(!valid.length)throw Error("没有可保存的图片 URL 模板");
    // Permission request must occur directly in this user click handler.
    if(origins.length&&!await chrome.permissions.request({origins}))
      throw Error("未授予所选图片搜索网站权限，未保存任何模板");
    let added=0,skipped=0;
    await updateCustomEngines(saved=>{
      const known=new Set([...ENGINE_CATALOG,...saved].filter(x=>x.category==="reverse").map(x=>x.template||x.home));
      const append=[];
      for(const entry of valid){
        try{
          const definition=customReverseDefinition("url",entry.template,"","");
          const identifier=definition.template||definition.home;
          if(known.has(identifier)){skipped++;continue;}
          known.add(identifier);
          append.push({id:"custom-"+crypto.randomUUID(),name:String(entry.name||new URL(entry.template).hostname).slice(0,100),
            category:"reverse",...definition});
        }catch{skipped++;}
      }
      added=append.length;
      return append.length?[...saved,...append]:saved;
    });
    $("#reverseTemplateStatus").textContent="已保存 "+added+" 个图片网址搜索网站，跳过 "+skipped+" 个；上传型候选均未自动保存";
  }
 }catch(error){$("#"+(kind==="keyword"?"keyword":"reverse")+"TemplateStatus").textContent=String(error.message||error);}
 finally{button.disabled=false;}
}
for(const kind of ["keyword","reverse"]){
 const prefix=kind==="keyword"?"Keyword":"Reverse";
 $("#infer"+prefix+"Current").addEventListener("click",()=>inferOpenedWebsites(kind,true));
 $("#infer"+prefix+"Tabs").addEventListener("click",()=>inferOpenedWebsites(kind,false));
 $("#save"+prefix+"Candidates").addEventListener("click",()=>saveInferredSites(kind));
}

$("#customForm").addEventListener("submit", event => {
  event.preventDefault();
  void submitKeywordSites(event.currentTarget, [{
    name: $("#customName").value.trim(), template: $("#customTemplate").value.trim()
  }]);
});

$("#customBatchForm").addEventListener("submit", event => {
  event.preventDefault();
  const entries = $("#customBatchTemplates").value.split(/\r?\n/).flatMap((raw, index) => {
    if (!raw.trim()) return [];
    const separator = raw.indexOf("\t");
    const name = separator < 0 ? "" : raw.slice(0, separator).trim();
    const template = (separator < 0 ? raw : raw.slice(separator + 1)).trim();
    return [{name, template, line: index + 1}];
  });
  if (!entries.length) {
    $("#customKeywordStatus").textContent = "请至少填写一个网址模板";
    return;
  }
  void submitKeywordSites(event.currentTarget, entries);
});

function renderBookmarkPreview(){
  const host=$("#bookmarkPreview");host.replaceChildren();
  const entries=pendingBookmarkEntries;
  const status=$("#bookmarkStatus");
  const inferred=entries.filter(x=>x.template).length;
  status.textContent=entries.length ? `已读取 ${entries.length} 个 HTTPS 书签，自动识别 ${inferred} 个搜索模板；请检查或补全后再保存。` : "未读取到可导入的 HTTPS 网站。";
  const groups=new Map();
  for(const entry of entries){
    const name=entry.groupPath||"未分组";
    if(!groups.has(name))groups.set(name,[]);
    groups.get(name).push(entry);
  }
  for(const [name,sites] of groups){
    const details=document.createElement("details");details.open=groups.size<=5;
    details.className="bookmark-folder";
    const heading=document.createElement("summary");heading.textContent=name+"（"+sites.length+"）";
    details.append(heading);
    for(const entry of sites){
      const row=document.createElement("div");row.className="bookmark-row";
      const check=document.createElement("input");check.type="checkbox";check.checked=Boolean(entry.template);
      const label=document.createElement("label");label.textContent=entry.name+" · "+entry.url;
      const template=document.createElement("input");template.type="text";template.value=entry.template||"";
      template.placeholder="需填写 HTTPS 搜索网址，含 {query}";
      template.setAttribute("aria-label",entry.name+" 的搜索网址模板");
      check.addEventListener("change",()=>{entry.selected=check.checked;});
      template.addEventListener("input",()=>{entry.template=template.value.trim();});
      entry.selected=check.checked;
      row.append(check,label,template);details.append(row);
    }
    host.append(details);
  }
  $("#saveBookmarkSites").disabled=!entries.length;
}
$("#bookmarkFile").addEventListener("change",async event=>{
  pendingBookmarkEntries=[];
  const file=event.target.files?.[0];
  if(!file)return;
  try{
    if(file.size>2*1024*1024)throw Error("HTML 书签文件不能超过 2 MB");
    pendingBookmarkEntries=JingSouBookmarks.parse(await file.text());
    renderBookmarkPreview();
  }catch(error){
    $("#bookmarkPreview").replaceChildren();
    $("#bookmarkStatus").textContent="解析失败："+String(error.message||error);
    $("#saveBookmarkSites").disabled=true;
  }finally{event.target.value="";}
});
$("#saveBookmarkSites").addEventListener("click",async event=>{
  const button=event.currentTarget;
  button.disabled=true;
  try{
    const entries=pendingBookmarkEntries.filter(e=>e.selected);
    if(!entries.length){$("#bookmarkStatus").textContent="没有选中网站";return;}
    const valid=[],errors=[];
    for(const entry of entries){
      try{
        keywordTemplateKey(entry.template);
        valid.push({name:entry.name,template:entry.template,groupPath:entry.groupPath});
      }catch(error){errors.push(entry.name+"："+error.message);}
    }
    if(!valid.length){$("#bookmarkStatus").textContent="没有有效搜索模板。"+errors.slice(0,3).join("；");return;}
    const result=await addKeywordSites(valid,$("#bookmarkCategory").value);
    $("#bookmarkStatus").textContent=`已保存 ${result.added} 个，去重/跳过 ${result.skipped.length} 个，模板无效 ${errors.length} 个。`+
      (errors.length?" "+errors.slice(0,3).join("；"):"");
  }catch(error){$("#bookmarkStatus").textContent="保存失败："+String(error.message||error);}
  finally{button.disabled=false;}
});

$("#reverseMode").addEventListener("change", updateReverseFields);
function updateReverseFields() {
  const upload = $("#reverseMode").value === "assist";
  $("#reverseExampleField").hidden = upload;
  $("#reverseSelectorField").hidden = !upload;
  $("#reverseAddress").placeholder = upload ? "https://example.com/upload" : "https://example.com/search?image={imageUrl}";
}
$("#customReverseForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const name = $("#reverseName").value.trim();
    if (!name) throw Error("请输入网站名称");
    const mode = $("#reverseMode").value;
    const selector = $("#reverseSelector").value.trim();
    if (mode === "assist" && selector) document.querySelector(selector);
    const definition = customReverseDefinition(mode, $("#reverseAddress").value.trim(), $("#reverseExample").value.trim(), selector);
    const origin = new URL(definition.home || definition.template).origin;
    if (!await chrome.permissions.request({ origins: [origin + "/*"] })) throw Error("未授权访问该搜图网站");
    const engine = { id: `custom-${crypto.randomUUID()}`, name, category: "reverse", ...definition };
    await updateCustomEngines(saved => [...saved, engine]);
    form.reset();
    updateReverseFields();
    render();
    showStatus("以图搜图网站已添加，请在搜图面板勾选后使用");
  } catch (error) {
    showStatus(error.message || "无法添加搜图网站");
  } finally {
    button.disabled = false;
  }
});

$("#ruleForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  localRules.push(normalizeRule({ name: $("#ruleName").value.trim(), match: $("#ruleMatch").value.trim(), imageSelector: $("#ruleImageSelector").value.trim(), imageAttribute: $("#ruleImageAttribute").value.trim() || "src", nextSelector: $("#ruleNextSelector").value.trim() }));
  await saveRules(); event.target.reset(); showStatus("本地规则已保存");
});

$("#makeRuleTemplate").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.startsWith("http")) return showStatus("请先打开需要适配的网站");
  const url = new URL(tab.url); $("#ruleName").value = tab.title || url.hostname; $("#ruleMatch").value = url.hostname; $("#ruleImageSelector").value = ".gallery img"; $("#ruleImageAttribute").value = "data-original"; $("#ruleNextSelector").value = "a.next"; showStatus("模板已生成，请按网站 DOM 修改选择器后保存");
});

$("#importRules").addEventListener("click", () => $("#ruleFile").click());
$("#ruleFile").addEventListener("change", async (event) => {
  try {
    const raw = JSON.parse(await event.target.files[0].text());
    const items = Array.isArray(raw) ? raw : raw.rules || raw.data || [raw];
    const imported = items.map(normalizeRule).filter((rule) => rule.match && rule.imageSelector);
    localRules.push(...imported); await saveRules(); showStatus(`已导入 ${imported.length} 条规则`);
  } catch (error) { showStatus(`导入失败：${error.message}`); }
  event.target.value = "";
});

$("#exportRules").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ format: "jingsou-rules-v1", rules: localRules }, null, 2)], { type: "application/json" });
  const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "jingsou-rules.json"; link.click(); URL.revokeObjectURL(link.href);
});

$("#syncCloudRules").addEventListener("click", async () => {
  try {
    const url = $("#cloudRulesUrl").value.trim();
    if (!url.startsWith("https://")) throw new Error("规则订阅必须使用 HTTPS");
    const origin = `${new URL(url).origin}/*`;
    if (!await chrome.permissions.request({ origins: [origin] })) throw new Error("未授予订阅地址权限");
    const raw = await (await fetch(url, { cache: "no-store" })).json();
    const items = Array.isArray(raw) ? raw : raw.rules || raw.data || [];
    const cloudRules = items.map(normalizeRule).filter((rule) => rule.match && rule.imageSelector);
    await chrome.storage.local.set({ cloudRulesUrl: url, cloudRules, cloudRulesUpdatedAt: Date.now() }); showStatus(`云端规则已同步：${cloudRules.length} 条`);
  } catch (error) { showStatus(`同步失败：${error.message}`); }
});

function normalizeRule(rule) {
  return { id: rule.id || `rule-${crypto.randomUUID()}`, name: rule.name || rule.title || rule.site || "未命名规则", match: rule.match || rule.domain || rule.host || rule.url || "", imageSelector: rule.imageSelector || rule.imgSelector || rule.selector || rule.image || "", imageAttribute: rule.imageAttribute || rule.attribute || rule.attr || rule.srcAttr || "src", nextSelector: rule.nextSelector || rule.next || rule.paginationSelector || rule.pageSelector || "", pageLimit: Number(rule.pageLimit || rule.maxPage || 0) || undefined };
}
async function saveRules() { await chrome.storage.local.set({ localRules }); renderRules(); }

function groupPathName(value){
 const path=String(value||"").trim().split("/").map(x=>x.trim()).filter(Boolean).join(" / ");
 if(!path||path.length>300||path==="未分组")throw Error("请输入有效分组名（不超过300字），不能使用系统保留名称「未分组」");
 return path;
}
async function mutateKeywordGroups(mutator){
 // Same lock as updateCustomEngines: group membership and empty groups commit together.
 await navigator.locks.request("jingsou-custom-engines",async()=>{
  const data=await chrome.storage.local.get(["customEngines","keywordGroups"]);
  const before={engines:Array.isArray(data.customEngines)?data.customEngines:[],groups:Array.isArray(data.keywordGroups)?data.keywordGroups:[]};
  const next=mutator(before);
  await chrome.storage.local.set({customEngines:next.engines,keywordGroups:next.groups});
  customEngines=next.engines;keywordGroups=next.groups;
 });
 render();
}
async function createKeywordGroup(name){
 const path=groupPathName(name);
 await mutateKeywordGroups(({engines,groups})=>{
  if(groups.includes(path)||engines.some(x=>x.category!=="reverse"&&x.groupPath===path))throw Error("该分组已经存在");
  return {engines,groups:[...groups,path]};
 });
}
async function renameKeywordGroup(from,newName){
 const path=groupPathName(newName);
 if(path===from)return;
 await mutateKeywordGroups(({engines,groups})=>{
  if(groups.includes(path)||engines.some(x=>x.category!=="reverse"&&x.groupPath===path))throw Error("目标分组已存在");
  return {groups:[...new Set(groups.map(x=>x===from?path:x))],
    engines:engines.map(x=>x.category!=="reverse"&&(x.groupPath||"未分组")===from?{...x,groupPath:path}:x)};
 });
}
async function removeKeywordGroup(path){
 await mutateKeywordGroups(({engines,groups})=>({
   groups:groups.filter(x=>x!==path),
   // Delete folder only; do not silently delete its websites.
   engines:engines.map(x=>x.category!=="reverse"&&(x.groupPath||"未分组")===path?
     {...x,groupPath:""}:x)
 }));
}
async function moveKeywordEngine(engineId,path){
 await mutateKeywordGroups(({engines,groups})=>{
  if(path!=="未分组"&&!groups.includes(path)&&!engines.some(x=>x.category!=="reverse"&&x.groupPath===path))
    throw Error("目标分组不存在");
  return {groups,engines:engines.map(x=>x.id===engineId&&x.category!=="reverse"?{...x,groupPath:path==="未分组"?"":path}:x)};
 });
}
$("#addKeywordGroup").addEventListener("click",async()=>{
 const name=prompt("新建关键词网站分组（可以用 / 表示层级）","");
 if(name===null)return;
 try{await createKeywordGroup(name);showStatus("分组已创建，可将网站拖入文件夹");}
 catch(error){showStatus(error.message);}
});
function render() {
  const keywordSites = customEngines.filter(engine => engine.category !== "reverse");
  $("#customKeywordCount").textContent = `（${keywordSites.length}）`;
  for (const [list, sites] of [["#customList", keywordSites], ["#customReverseList", customEngines.filter(engine => engine.category === "reverse")]]) {
    const host=$(list);host.replaceChildren();
    const groups=new Map();
    if(list==="#customList"){
      for(const name of keywordGroups)if(name&&name!=="未分组")groups.set(name,[]);
    }
    for(const engine of sites){
      const path=list==="#customList"?(engine.groupPath||"未分组"):"以图搜图网站";
      if(!groups.has(path))groups.set(path,[]);
      groups.get(path).push(engine);
    }
    if(list==="#customList"&&!groups.has("未分组"))groups.set("未分组",[]);
    for(const [path,items] of groups){
      const folder=document.createElement("details");folder.className="bookmark-folder";
      folder.open=groups.size<=5;folder.dataset.groupPath=path;
      const heading=document.createElement("summary");heading.textContent=path+"（"+items.length+"）";
      folder.append(heading);
      if(list==="#customList"){
        folder.addEventListener("dragover",event=>{
          if(!event.dataTransfer?.types.includes("application/x-jingsou-keyword-site"))return;
          event.preventDefault();event.dataTransfer.dropEffect="move";folder.classList.add("drop-target");
        });
        folder.addEventListener("dragleave",event=>{
          if(!folder.contains(event.relatedTarget))folder.classList.remove("drop-target");
        });
        folder.addEventListener("drop",async event=>{
          folder.classList.remove("drop-target");
          const id=event.dataTransfer?.getData("application/x-jingsou-keyword-site");
          if(!id)return;
          event.preventDefault();event.stopPropagation();
          try{await moveKeywordEngine(id,path);showStatus("网站已移动到「"+path+"」");}
          catch(error){showStatus(error.message);}
        });
        const actions=document.createElement("div");actions.className="bookmark-group-actions";
        if(path!=="未分组"){
          const rename=document.createElement("button");rename.type="button";rename.textContent="重命名";
          rename.addEventListener("click",async()=>{
            const next=prompt("修改分组名称",path);
            if(next===null)return;
            try{await renameKeywordGroup(path,next);}
            catch(error){showStatus(error.message);}
          });
          const remove=document.createElement("button");remove.type="button";remove.textContent="删除分组";
          remove.title="只删除分组，不删除其中网站；网站移入未分组";
          remove.addEventListener("click",async()=>{
            if(!confirm("删除分组「"+path+"」？其中的 "+items.length+" 个网站将移到「未分组」，不会删除网站。"))return;
            try{await removeKeywordGroup(path);}
            catch(error){showStatus(error.message);}
          });
          actions.append(rename,remove);
        }
        const hint=document.createElement("small");hint.textContent="拖动下方网站卡片至其他分组";
        actions.append(hint);folder.append(actions);
      }
      if(!items.length){
        const hint=document.createElement("p");hint.className="help empty-folder";
        hint.textContent="空分组 · 可拖入网站";folder.append(hint);
      }
      folder.append(...items.map(engine=>{
        const row=makeItem(engine.name,engine.template||engine.home,()=>
          updateCustomEngines(saved=>saved.filter(value=>value.id!==engine.id)).catch(error=>showStatus(error.message)));
        if(list==="#customList"){
          row.draggable=true;row.dataset.engineId=engine.id;
          row.title="拖动到其他网站分组";
          row.addEventListener("dragstart",event=>{
            event.dataTransfer.setData("application/x-jingsou-keyword-site",engine.id);
            event.dataTransfer.effectAllowed="move";
            row.classList.add("dragging");
          });
          row.addEventListener("dragend",()=>row.classList.remove("dragging"));
          const move=document.createElement("button");move.type="button";move.textContent="移动分组";
          move.addEventListener("click",async()=>{
            const next=prompt("把网站移动到哪个已存在分组？",engine.groupPath||"未分组");
            if(next===null)return;
            const target=next.trim()?groupPathName(next):"未分组";
            try{await moveKeywordEngine(engine.id,target);}
            catch(error){showStatus(error.message);}
          });
          row.append(move);
        }
        return row;
      }));
      host.append(folder);
    }
  }
  if (!keywordSites.length) {
    const empty = document.createElement("p");
    empty.className = "help";
    empty.textContent = "尚未添加自定义网址";
    $("#customList").append(empty);
  }
  const reverseBuiltin=ENGINE_CATALOG.filter(engine=>engine.category==="reverse");
  $("#builtinReverseCount").textContent="（"+reverseBuiltin.length+"）";
  const reverseHost=$("#builtinReverseList");
  reverseHost.replaceChildren(...reverseBuiltin.map(engine=>{
    const item=document.createElement("div");item.className="custom-item builtin-reverse-item";
    const info=document.createElement("span");
    const heading=document.createElement("b");heading.textContent=engine.name;
    const mode=document.createElement("small");
    mode.textContent="方式："+(engine.mode==="assist"?"上传图片（辅助）":engine.mode==="url"?"图片网址":"站点适配")+
      " · 内置编号："+engine.id;
    const address=document.createElement("small");address.className="builtin-reverse-address";
    const url=String(engine.home||engine.template||"");
    address.textContent="网站："+(url||"未设置公开地址");
    info.append(heading,mode,address);item.append(info);return item;
  }));
  const builtins = $("#builtinKeywordList");
  if (!builtins.childElementCount) {
    builtins.replaceChildren(...ENGINE_CATALOG.filter(engine => engine.category !== "reverse" && engine.template).map(engine => {
      const item = document.createElement("li");
      item.textContent = `${engine.name} · ${engine.template}`;
      return item;
    }));
  }
}
function renderRules() {
  $("#ruleList").replaceChildren(...localRules.map((rule) => { const item = makeItem(rule.name, `${rule.match} · ${rule.imageSelector} · ${rule.nextSelector || "自动分页"}`, async () => { localRules = localRules.filter((value) => value.id !== rule.id); await saveRules(); }); item.className = "rule-item"; return item; }));
}
function makeItem(name, description, onRemove) { const item = document.createElement("div"); item.className = "custom-item"; const text = document.createElement("span"); const title = document.createElement("b"); title.textContent = name; const detail = document.createElement("small"); detail.textContent = description; text.append(title, detail); const remove = document.createElement("button"); remove.textContent = "删除"; remove.addEventListener("click", onRemove); item.append(text, remove); return item; }
function showStatus(message) { $("#status").textContent = message; setTimeout(() => $("#status").textContent = "", 3500); }
