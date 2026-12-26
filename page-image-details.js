(() => {
  "use strict";

  const MAX_DETAIL_PAGES = 4;
  const MAX_CANDIDATES = 12;
  const MAX_IMAGES_PER_DETAIL = 3;
  const MAX_DURATION_MS = 45000;
  const IMAGE_PATH = /\.(?:avif|webp|jpe?g|png|gif|bmp|tiff?)(?:$|[?#])/i;
  const BLOCKED_PATH = /(?:^|\/)(?:login|logout|signin|signup|register|account|auth|oauth|checkout|payment|captcha|challenge|consent|verify|upload|delete)(?:\/|$)/i;
  // Detail-page URLs are persisted in gallery evidence and receipts. Never
  // follow a signed/credential-bearing URL or persist its query parameters.
  const SENSITIVE_QUERY = /^(?:token|access[_-]?token|auth(?:orization)?|auth[_-]?token|session(?:[_-]?id)?|sid|signature|sig|key|api[_-]?key|jwt|auth[_-]?key|hdnts|hdnea|awsaccesskeyid|googleaccessid|key-pair-id|policy|expires|x-amz-.+|x-goog-.+|__gda__|cf_clearance|__cf_bm)$/i;

  function canonicalUrl(value) {
    try {
      const url = new URL(value);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return "";
      url.hash = "";
      return url.href;
    } catch {
      return "";
    }
  }

  // A detail-page image URL may be signed even when the detail page URL is safe.
  // Never persist bearer-like query material into the gallery candidate ledger.
  function safeDetailImageUrl(value) {
    if (typeof value !== "string" || value.length > 4096) return "";
    const canonical = canonicalUrl(value);
    if (!canonical) return "";
    try {
      const url = new URL(canonical);
      for (const key of url.searchParams.keys()) if (SENSITIVE_QUERY.test(key)) return "";
      return url.href;
    } catch {
      return "";
    }
  }

  function safeDetailPageUrl(sourceUrl, rawUrl) {
    const source = canonicalUrl(sourceUrl);
    if (!source || typeof rawUrl !== "string" || rawUrl.length > 4096) return "";
    let from, target;
    try {
      from = new URL(source);
      target = new URL(rawUrl, source);
    } catch {
      return "";
    }
    if (!["http:", "https:"].includes(target.protocol) || target.username || target.password ||
        target.origin !== from.origin || target.hash || target.href === source ||
        IMAGE_PATH.test(target.pathname) || BLOCKED_PATH.test(target.pathname)) return "";
    for (const key of target.searchParams.keys()) if (SENSITIVE_QUERY.test(key)) return "";
    return target.href;
  }

  function discoverDetailLinks(expectedUrl) {
    if (location.href !== expectedUrl || window !== window.top || document.prerendering) return [];
    const roots = [{ root: document, base: document.baseURI || location.href }];
    const documents = new Set([document]);
    let inspected = 0;
    for (let i = 0; i < roots.length && i < 24 && inspected < 4000; i++) {
      let nodes;
      try { nodes = roots[i].root.querySelectorAll("*"); } catch { continue; }
      for (const node of nodes) {
        if (++inspected > 4000) break;
        if (node.shadowRoot && roots.length < 24) roots.push({ root: node.shadowRoot, base: node.ownerDocument?.baseURI || roots[i].base });
        if (node.tagName === "IFRAME" && roots.length < 24) {
          try {
            const child = node.contentDocument;
            if (child && child !== document && !documents.has(child) &&
                child.location.origin === location.origin && !child.prerendering) {
              documents.add(child);
              roots.push({ root: child, base: child.baseURI || node.src || roots[i].base });
            }
          } catch {}
        }
      }
    }
    const found = new Map();
    for (const entry of roots) {
      let images;
      try { images = entry.root.querySelectorAll("img"); } catch { continue; }
      for (const img of images) {
        if (found.size >= 32) break;
        try {
          const link = img.closest("a[href]");
          if (!link || link.hasAttribute("download") ||
              link.closest("form,[hidden],[inert],[aria-hidden=true],[aria-disabled=true]")) continue;
          const rect = link.getBoundingClientRect();
          const view = link.ownerDocument?.defaultView || window;
          const style = view.getComputedStyle(link);
          if (rect.width <= 0 || rect.height <= 0 || style.display === "none" ||
              style.visibility !== "visible" || Number(style.opacity || 1) === 0) continue;
          const base = img.ownerDocument?.baseURI || entry.base;
          // Keep aliases used by the page extractor. Lazy/responsive pages may
          // expose the collected thumbnail through data-src/srcset while
          // img.currentSrc or img.src is empty or only a placeholder.
          const parentUrls = new Set();
          const addParentUrl = raw => {
            if (typeof raw !== "string" || !raw.trim()) return;
            try {
              const candidate = new URL(raw.trim(), base);
              if (["http:", "https:"].includes(candidate.protocol) && !candidate.username && !candidate.password) {
                candidate.hash = "";
                parentUrls.add(candidate.href);
              }
            } catch {}
          };
          addParentUrl(img.currentSrc);
          addParentUrl(img.getAttribute("src"));
          for (const name of ["data-src", "data-lazy-src", "data-original", "data-full", "data-full-src", "data-large-file", "data-zoom-image"]) {
            addParentUrl(img.getAttribute(name));
          }
          const responsiveSets = [img.getAttribute("srcset"), img.getAttribute("data-srcset")];
          try {
            for (const source of [...(img.closest("picture")?.querySelectorAll("source[srcset],source[data-srcset]") || [])].slice(0, 16)) {
              responsiveSets.push(source.getAttribute("srcset"), source.getAttribute("data-srcset"));
            }
          } catch {}
          for (const set of responsiveSets) {
            if (typeof set !== "string" || !set.trim()) continue;
            for (const entry of set.split(",").slice(0, 16)) {
              const candidate = entry.trim().split(/\s+/)[0];
              if (candidate && !candidate.startsWith("data:")) addParentUrl(candidate);
            }
          }
          const detailUrl = new URL(link.href, base).href;
          if (!parentUrls.size || !detailUrl || detailUrl === expectedUrl) continue;
          for (const parentUrl of [...parentUrls].slice(0, 8)) {
            const key = detailUrl + "\n" + parentUrl;
            if (!found.has(key)) found.set(key, {
              parentUrl, detailUrl, alt: String(img.alt || "").slice(0, 240),
              width: Math.max(0, Number(img.naturalWidth || img.width) || 0),
              height: Math.max(0, Number(img.naturalHeight || img.height) || 0)
            });
            if (found.size >= 64) break;
          }
        } catch {}
      }
    }
    return [...found.values()].slice(0, 32);
  }

  function isEligibleDetailPage(expectedUrl) {
    if (location.href !== expectedUrl || window !== window.top || document.prerendering || document.readyState !== "complete") return false;
    try {
      if (document.querySelector('input[type="password"],iframe[src*="captcha" i],[id*="captcha" i],[class*="captcha" i]')) return false;
    } catch { return false; }
    const text = String(document.body?.innerText || "").slice(0, 5000);
    return !/(?:verify you are human|captcha|access denied|security check|人机验证|验证码|请先登录|请登录后)/i.test(text);
  }

  function imageArea(row) {
    return Math.max(0, Number(row?.width) || 0) * Math.max(0, Number(row?.height) || 0);
  }

  // Detail-page extraction is untrusted input. Copy only display metadata;
  // never spread arbitrary fields into the gallery's verified-original schema.
  const DETAIL_CANDIDATE_ALLOWED_FIELDS = Object.freeze([
    "engineId", "engineName", "engineLabel", "title", "alt",
    "width", "height", "naturalWidth", "naturalHeight",
    "mimeType", "format", "contentType", "pageTitle"
  ]);

  function detailCandidatePayload(candidate) {
    const input = candidate && typeof candidate === "object" ? candidate : {};
    const row = {};
    for (const field of DETAIL_CANDIDATE_ALLOWED_FIELDS) {
      const value = input[field];
      if (typeof value === "string" && value.length <= 240) row[field] = value;
      else if (typeof value === "number" && Number.isFinite(value) && value >= 0) row[field] = value;
    }
    return row;
  }

  function awaitWithinBudget(value, deadline, now) {
    const remaining = Math.max(0, deadline - now());
    if (!remaining) {
      const error = new Error("detail-follow-budget-exhausted");
      error.code = "DETAIL_FOLLOW_BUDGET_EXHAUSTED";
      return Promise.reject(error);
    }
    let timer = null;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error("detail-follow-budget-exhausted");
        error.code = "DETAIL_FOLLOW_BUDGET_EXHAUSTED";
        reject(error);
      }, remaining);
    });
    return Promise.race([Promise.resolve(value), timeout]).finally(() => {
      if (timer !== null) clearTimeout(timer);
    });
  }

  async function collect(options = {}) {
    const rows = Array.isArray(options.rows) ? options.rows : [];
    const sourceTab = options.sourceTab;
    const api = options.chromeApi || (typeof chrome !== "undefined" ? chrome : null);
    const collectOne = options.collectOne;
    const waitForReady = options.waitForReady;
    const now = typeof options.now === "function" ? options.now : () => Date.now();
    const receipt = { status: "complete", visited: 0, candidates: 0, skipped: 0, failures: [] };
    const finish = () => { rows.collectionReceipt = { mode: "same-origin-detail-follow", status: receipt.status, detailPageReceipt: receipt }; return rows; };
    if (!api || !Number.isInteger(sourceTab?.id) || typeof sourceTab.url !== "string" ||
        typeof collectOne !== "function" || typeof waitForReady !== "function") {
      receipt.status = "blocked";
      receipt.reason = "invalid-source";
      return finish();
    }
    const source = canonicalUrl(sourceTab.url);
    if (!source) {
      receipt.status = "blocked";
      receipt.reason = "invalid-source-url";
      return finish();
    }
    const sourcePageUrl = sourceTab.url;
    const origin = new URL(source).origin;
    // One deadline covers permission lookup, candidate discovery, tab operations,
    // readiness, eligibility and extraction; do not leave the pre-navigation
    // phases outside the advertised 45-second cap.
    const deadline = now() + MAX_DURATION_MS;
    let permitted = false;
    try {
      permitted = await awaitWithinBudget(api.permissions.contains({ origins: [origin + "/*"] }), deadline, now);
    } catch (error) {
      receipt.status = "partial";
      receipt.reason = error?.code === "DETAIL_FOLLOW_BUDGET_EXHAUSTED"
        ? "detail-follow-budget-exhausted" : "host-permission-check-failed";
      return finish();
    }
    if (!permitted) {
      receipt.status = "permission-missing";
      receipt.reason = "host-permission-not-granted";
      return finish();
    }
    let discovered = [];
    try {
      const discovery = typeof options.discoverCandidates === "function"
        ? options.discoverCandidates(sourceTab)
        : api.scripting.executeScript({
            target: { tabId: sourceTab.id, allFrames: false },
            args: [sourcePageUrl],
            func: discoverDetailLinks
          });
      const result = await awaitWithinBudget(discovery, deadline, now);
      discovered = typeof options.discoverCandidates === "function"
        ? result : Array.isArray(result?.[0]?.result) ? result[0].result : [];
    } catch (error) {
      receipt.status = "partial";
      receipt.reason = error?.code === "DETAIL_FOLLOW_BUDGET_EXHAUSTED"
        ? "detail-follow-budget-exhausted" : "detail-link-inspection-failed";
      return finish();
    }
    const unique = new Map();
    for (const item of Array.isArray(discovered) ? discovered : []) {
      const detailUrl = safeDetailPageUrl(source, item?.detailUrl);
      const parentUrl = canonicalUrl(item?.parentUrl);
      if (!detailUrl || !parentUrl) continue;
      let group = unique.get(detailUrl);
      if (!group) { group = { detailUrl, parents: [] }; unique.set(detailUrl, group); }
      if (!group.parents.some(parent => parent.parentUrl === parentUrl)) {
        group.parents.push({ ...item, detailUrl, parentUrl });
      }
    }
    if (!unique.size) {
      receipt.reason = "no-safe-image-detail-links";
      return finish();
    }
    if (unique.size > MAX_DETAIL_PAGES) {
      receipt.status = "partial";
      receipt.reason = "detail-page-limit";
    }
    const parentByUrl = new Map();
    for (const row of rows) {
      const key = canonicalUrl(row?.url);
      if (key && !parentByUrl.has(key)) parentByUrl.set(key, row);
    }
    const existingByUrl = new Map(rows.map(row => [canonicalUrl(row?.url), row]).filter(([key]) => key));
    for (const item of [...unique.values()].slice(0, MAX_DETAIL_PAGES)) {
      if (now() >= deadline || receipt.candidates >= MAX_CANDIDATES) {
        receipt.status = "partial";
        receipt.reason = "detail-follow-budget-exhausted";
        break;
      }
      const parents = item.parents.map(entry => parentByUrl.get(entry.parentUrl)).filter(Boolean);
      if (!parents.length) { receipt.skipped++; continue; }
      let detailTab = null;
      try {
        const sourceNow = await awaitWithinBudget(api.tabs.get(sourceTab.id), deadline, now);
        if (!sourceNow || sourceNow.id !== sourceTab.id || sourceNow.url !== sourcePageUrl || sourceNow.pendingUrl) {
          receipt.status = "partial";
          receipt.reason = "source-tab-identity-changed";
          break;
        }
        const pendingCreate = Promise.resolve(api.tabs.create({
          url: item.detailUrl, active: false,
          ...(Number.isInteger(sourceTab.windowId) ? { windowId: sourceTab.windowId } : {})
        }));
        try {
          detailTab = await awaitWithinBudget(pendingCreate, deadline, now);
        } catch (error) {
          // If Chrome resolves tab creation after the budget timeout, remove
          // that late tab as soon as its ID becomes available.
          void pendingCreate.then(lateTab => {
            if (Number.isInteger(lateTab?.id)) return api.tabs.remove(lateTab.id).catch(() => {});
          }).catch(() => {});
          throw error;
        }
        const remainingMs = Math.max(0, deadline - now());
        if (!Number.isInteger(detailTab?.id) || detailTab.id < 0 || remainingMs <= 0 ||
            !await awaitWithinBudget(waitForReady(detailTab.id, item.detailUrl, Math.min(12000, remainingMs)), deadline, now)) {
          receipt.skipped++;
          if (now() >= deadline) {
            receipt.status = "partial";
            receipt.reason = "detail-follow-budget-exhausted";
            break;
          }
          continue;
        }
        const current = await awaitWithinBudget(api.tabs.get(detailTab.id), deadline, now);
        if (!current || current.id !== detailTab.id || current.url !== item.detailUrl ||
            current.pendingUrl || current.status !== "complete") {
          receipt.skipped++;
          continue;
        }
        const eligibility = await awaitWithinBudget(api.scripting.executeScript({
          target: { tabId: detailTab.id, allFrames: false },
          args: [item.detailUrl],
          func: isEligibleDetailPage
        }), deadline, now);
        if (eligibility?.[0]?.result !== true) { receipt.skipped++; continue; }
        const detailRows = await awaitWithinBudget(collectOne(current, true), deadline, now);
        if (!Array.isArray(detailRows)) throw new Error("detail-result-invalid");
        const sourceAfter = await awaitWithinBudget(api.tabs.get(sourceTab.id), deadline, now);
        if (!sourceAfter || sourceAfter.id !== sourceTab.id || sourceAfter.url !== sourcePageUrl || sourceAfter.pendingUrl) {
          receipt.status = "partial";
          receipt.reason = "source-tab-identity-changed";
          break;
        }
        if (now() >= deadline) {
          receipt.status = "partial";
          receipt.reason = "detail-follow-budget-exhausted";
          break;
        }
        receipt.visited++;
        const associated = new Map();
        let pageCandidateCount = 0;
        for (const candidate of detailRows) {
          if (receipt.candidates >= MAX_CANDIDATES || pageCandidateCount >= MAX_IMAGES_PER_DETAIL) break;
          const imageUrl = safeDetailImageUrl(candidate?.url);
          if (!imageUrl || !imageArea(candidate)) continue;
          const area = imageArea(candidate);
          const matchingParents = parents.filter(parent =>
            imageUrl !== canonicalUrl(parent.url) && area >= Math.max(250000, imageArea(parent) * 1.2));
          if (!matchingParents.length) continue;
          const relation = {
            url: imageUrl, detailPageUrl: item.detailUrl,
            confidence: "low", evidence: "same-origin-image-anchor",
            width: Number(candidate.width) || 0, height: Number(candidate.height) || 0
          };
          for (const parent of matchingParents) {
            parent.detailPageCandidates = [...(parent.detailPageCandidates || []).filter(x => x?.url !== imageUrl), relation].slice(-MAX_CANDIDATES);
            if (!associated.has(parent.url)) associated.set(parent.url, parent);
          }
          pageCandidateCount++;
          let candidateRow = existingByUrl.get(imageUrl);
          if (!candidateRow) {
            candidateRow = {
              ...detailCandidatePayload(candidate),
              url: imageUrl,
              originalUrl: "",
              originalSource: "",
              originalVerified: false,
              originalLinkStatus: "candidate",
              candidateKind: "detail-page-image",
              candidateConfidence: "low",
              parentImageUrl: matchingParents[0].url,
              parentImageUrls: matchingParents.map(parent => parent.url).slice(0, 12),
              detailPageUrl: item.detailUrl,
              sourcePage: matchingParents[0].sourcePage || sourcePageUrl,
              sourcePages: [...new Set(matchingParents.flatMap(parent => [...(parent.sourcePages || []), parent.sourcePage || sourcePageUrl]).concat(item.detailUrl))].slice(0, 12)
            };
            rows.push(candidateRow);
            existingByUrl.set(imageUrl, candidateRow);
            receipt.candidates++;
          } else if (candidateRow.candidateKind === "detail-page-image") {
            candidateRow.parentImageUrls = [...new Set([...(candidateRow.parentImageUrls || [candidateRow.parentImageUrl]), ...matchingParents.map(parent => parent.url)])].slice(0, 12);
          }
        }
        if (pageCandidateCount) receipt.detailPages = [...(receipt.detailPages || []), {
          url: item.detailUrl, parentImageUrls: [...associated.keys()].slice(0, 12), candidateCount: pageCandidateCount
        }].slice(0, MAX_DETAIL_PAGES);
      } catch (error) {
        receipt.status = "partial";
        if (error?.code === "DETAIL_FOLLOW_BUDGET_EXHAUSTED") receipt.reason = "detail-follow-budget-exhausted";
        receipt.failures.push(String(error?.message || error).slice(0, 100));
        if (error?.code === "DETAIL_FOLLOW_BUDGET_EXHAUSTED") break;
      } finally {
        if (Number.isInteger(detailTab?.id)) {
          try { await awaitWithinBudget(api.tabs.remove(detailTab.id), deadline, now); }
          catch { /* removal was requested; do not let cleanup exceed the shared deadline */ }
        }
      }
    }
    if (receipt.skipped > 0 && receipt.status === "complete") {
      receipt.status = "partial";
      receipt.reason = "detail-pages-skipped";
    }
    return finish();
  }

  globalThis.JingSouPageImageDetails = Object.freeze({
    MAX_DETAIL_PAGES, safeDetailPageUrl, safeDetailImageUrl, discoverDetailLinks, isEligibleDetailPage, collect
  });
})();
