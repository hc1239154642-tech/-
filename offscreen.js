chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.target !== "offscreen") return;
  if (message.type === "parseGatherPage") {
    try { sendResponse({ ok: true, ...parsePage(message.html, message.url, message.rule) }); }
    catch (error) { sendResponse({ ok: false, error: error.message }); }
  }
  if (message.type === "convertImage") {
    convertImage(message.url, message.format)
      .then((dataUrl) => sendResponse({ ok: true, dataUrl }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
});

async function convertImage(url, format) {
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) throw new Error(`图片请求失败：${response.status}`);
  const bitmap = await createImageBitmap(await response.blob());
  const canvas = document.createElement("canvas"); canvas.width = bitmap.width; canvas.height = bitmap.height;
  canvas.getContext("2d").drawImage(bitmap, 0, 0);
  const mime = format === "jpeg" ? "image/jpeg" : `image/${format}`;
  const blob = await new Promise((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("浏览器不支持该格式")), mime, 0.94));
  return await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob); });
}

function parsePage(html, pageUrl, rule) {
  const document = new DOMParser().parseFromString(html, "text/html");
  const absolute = (value) => { try { return new URL(value, pageUrl).href; } catch { return ""; } };
  const images = [];
  const seen = new Set();
  const add = (url, width = 0, height = 0, alt = "", source = "分页页面") => {
    const resolved = absolute(url);
    if (!resolved || seen.has(resolved) || !(resolved.startsWith("http") || resolved.startsWith("data:image/"))) return;
    seen.add(resolved); images.push({ url: resolved, originalUrl: resolved, originalSource: source, width: Number(width) || 0, height: Number(height) || 0, alt });
  };

  if (rule?.imageSelector) {
    document.querySelectorAll(rule.imageSelector).forEach((element) => {
      const attr = rule.imageAttribute || "src";
      add(element.getAttribute(attr) || element.src, element.getAttribute("width"), element.getAttribute("height"), element.getAttribute("alt") || "", `规则：${rule.name || rule.match}`);
    });
  } else {
    document.querySelectorAll("img").forEach((image) => {
      const candidates = [image.getAttribute("data-original"), image.getAttribute("data-full"), image.getAttribute("data-src"), image.getAttribute("data-lazy-src")];
      const srcset = image.getAttribute("srcset") || image.getAttribute("data-srcset") || "";
      const bestSrcset = srcset.split(",").map((part) => part.trim().split(/\s+/)).sort((a, b) => (parseFloat(b[1]) || 0) - (parseFloat(a[1]) || 0))[0]?.[0];
      add(candidates.find(Boolean) || bestSrcset || image.getAttribute("src"), image.getAttribute("width"), image.getAttribute("height"), image.getAttribute("alt") || "", "分页高清源");
    });
  }

  const nextUrls = new Set();
  const addLink = (element) => { const url = absolute(element?.getAttribute("href")); if (url && url !== pageUrl && new URL(url).origin === new URL(pageUrl).origin) nextUrls.add(url); };
  if (rule?.nextSelector) document.querySelectorAll(rule.nextSelector).forEach(addLink);
  else {
    document.querySelectorAll("a[rel='next'], link[rel='next'], a.next, a[class*='next'], a[aria-label*='下一'], a[aria-label*='Next']").forEach(addLink);
    document.querySelectorAll("a[href]").forEach((link) => {
      const text = (link.textContent || "").trim();
      if (/^(下一页|下页|next|next page|›|»|>)$/i.test(text) || /^\d{1,4}$/.test(text) && link.closest("[class*='page'],[class*='pagination'],nav")) addLink(link);
    });
  }
  return { images, nextUrls: [...nextUrls] };
}
