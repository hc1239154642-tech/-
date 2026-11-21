const $ = (selector) => document.querySelector(selector);
let customEngines = [];
let localRules = [];

init();
async function init() {
  const data = await chrome.storage.local.get(["openInBackground", "trustedVisualUpload", "customEngines", "shortcutEnabled", "lazyPreview", "gatherDelay", "maxGatherPages", "downloadFormat", "downloadConcurrency", "downloadFolder", "downloadNameTemplate", "localRules", "cloudRulesUrl", "fluxDownPort"]);
  $("#openInBackground").checked = data.openInBackground !== false;
  $("#trustedVisualUpload").checked = data.trustedVisualUpload === true;
  $("#shortcutEnabled").checked = await JingSouF4.enabled().catch(() => false);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.customEngines) {
      customEngines = changes.customEngines.newValue || [];
      render();
    }
    if (area === "local" && changes.shortcutEnabled) {
      JingSouF4.enabled().then((value) => { $("#shortcutEnabled").checked = value; }).catch(() => { $("#shortcutEnabled").checked = false; });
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
  localRules = data.localRules || [];
  render(); renderRules(); bindSettings();
  if (await chrome.permissions.contains({permissions: ["management"]}).catch(() => false)) {
    void refreshDownloadManagers();
  }
}

function bindSettings() {
  ["openInBackground", "lazyPreview", "trustedVisualUpload"].forEach((id) => $("#" + id).addEventListener("change", (event) => saveSetting(id, event.target.checked)));
  $("#shortcutEnabled").addEventListener("change", configureF4Shortcut);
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

async function configureF4Shortcut(event) {
  const field = event.target;
  field.disabled = true;
  try {
    await JingSouF4.setEnabled(field.checked);
  } catch (error) {
    showStatus(`快捷键设置失败：${error.message}`);
  } finally {
    field.checked = await JingSouF4.enabled().catch(() => false);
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
    for (const {name, template, line} of entries) {
      try {
        const key = keywordTemplateKey(template);
        if (known.has(key)) throw Error("网址已存在（" + known.get(key) + "）");
        const siteName = name || new URL(key).hostname;
        added.push({id: `custom-${crypto.randomUUID()}`, name: siteName, category, mode: "keyword", color: "#64748b", template});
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

function render() {
  const keywordSites = customEngines.filter(engine => engine.category !== "reverse");
  $("#customKeywordCount").textContent = `（${keywordSites.length}）`;
  for (const [list, sites] of [["#customList", keywordSites], ["#customReverseList", customEngines.filter(engine => engine.category === "reverse")]]) {
    $(list).replaceChildren(...sites.map(engine =>
      makeItem(engine.name, engine.template || engine.home, () =>
        updateCustomEngines(saved => saved.filter(value => value.id !== engine.id)).catch(error => showStatus(error.message)))));
  }
  if (!keywordSites.length) {
    const empty = document.createElement("p");
    empty.className = "help";
    empty.textContent = "尚未添加自定义网址";
    $("#customList").append(empty);
  }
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
