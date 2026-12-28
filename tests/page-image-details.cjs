"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "page-image-details.js"), "utf8");
const backgroundSource = fs.readFileSync(path.join(__dirname, "..", "background.js"), "utf8");
const gallerySource = fs.readFileSync(path.join(__dirname, "..", "gallery.js"), "utf8");
const qualitySource = fs.readFileSync(path.join(__dirname, "..", "gallery-quality.js"), "utf8");
const identitySource = fs.readFileSync(path.join(__dirname, "..", "resource", "identity.js"), "utf8");
const hdRulesSource = fs.readFileSync(path.join(__dirname, "..", "gallery-hd-rules.js"), "utf8");
assert.ok(backgroundSource.includes('"page-image-details.js"'));
assert.ok(backgroundSource.includes('jingsou-page-images-details'));
assert.ok(backgroundSource.includes('JingSouPageImageDetails.collect'));
assert.ok(backgroundSource.includes('chrome.permissions.request({origins:missing})'));
assert.ok(gallerySource.includes("详情页图片候选 · 低置信度"));
assert.ok(gallerySource.includes('detailPageCandidate?"详情页候选":"原图"'));
assert.ok(gallerySource.includes("与父图原图关系未验证"));
assert.ok(gallerySource.includes("加入原图核验候选"));
assert.ok(gallerySource.includes("selectDetailPageCandidate"));
const sandbox = { URL, Map, Set, Date, Promise, Object, Array, Number, String, Math, setTimeout, clearTimeout };
sandbox.globalThis = sandbox;
vm.runInNewContext(source, sandbox, { filename: "page-image-details.js" });
const api = sandbox.JingSouPageImageDetails;
assert.ok(api && typeof api.collect === "function");
assert.equal(api.safeDetailImageUrl("https://cdn.example/full.jpg?token=secret"), "",
  "signed detail-page image URLs are rejected before persistence");
assert.equal(api.safeDetailImageUrl("https://cdn.example/full.jpg?width=1200#preview"),
  "https://cdn.example/full.jpg?width=1200",
  "safe non-sensitive detail image query is retained and fragments are removed");

function discoverDomFixture({ currentSrc = "", src = "", attrs = {}, srcset = "", pictureSources = [] } = {}) {
  const doc = {
    baseURI: "https://site.example/gallery", prerendering: false, defaultView: null,
    querySelectorAll(selector) { return selector === "*" ? [img] : selector === "img" ? [img] : []; }
  };
  const link = {
    ownerDocument: doc, href: "https://site.example/item/1",
    hasAttribute() { return false; }, closest() { return null; },
    getBoundingClientRect() { return { width: 100, height: 100 }; }
  };
  const img = {
    ownerDocument: doc, currentSrc, src, alt: "lazy image",
    naturalWidth: 300, naturalHeight: 200, width: 300, height: 200,
    getAttribute(name) { return attrs[name] || (name === "srcset" ? srcset : ""); },
    closest(selector) {
      if (selector === "a[href]") return link;
      if (selector === "picture") return pictureSources.length ? { querySelectorAll() { return pictureSources; } } : null;
      return null;
    }
  };
  const win = {};
  win.top = win;
  win.getComputedStyle = () => ({ display: "block", visibility: "visible", opacity: "1" });
  doc.defaultView = win;
  const realm = {
    URL, Map, Set, Date, Promise, Object, Array, Number, String, Math,
    location: { href: "https://site.example/gallery", origin: "https://site.example" },
    window: win, document: doc
  };
  realm.globalThis = realm;
  vm.runInNewContext(source, realm, { filename: "page-image-details-discovery.js" });
  return realm.JingSouPageImageDetails.discoverDetailLinks("https://site.example/gallery");
}
let discovered = discoverDomFixture({ attrs: { "data-src": "/images/lazy-thumb.jpg" } });
assert.equal(discovered.length, 1);
assert.equal(discovered[0].parentUrl, "https://site.example/images/lazy-thumb.jpg");
discovered = discoverDomFixture({ srcset: "/images/large-thumb.jpg 2x" });
assert.equal(discovered.length, 1);
assert.equal(discovered[0].parentUrl, "https://site.example/images/large-thumb.jpg");
discovered = discoverDomFixture({
  pictureSources: [{ getAttribute(name) { return name === "srcset" ? "/images/picture-thumb.webp 1x" : ""; } }]
});
assert.equal(discovered.length, 1);
assert.equal(discovered[0].parentUrl, "https://site.example/images/picture-thumb.webp");
discovered = discoverDomFixture();
assert.equal(discovered.length, 0, "empty src must not resolve to the page URL");
console.log("PASS lazy data-src, responsive srcset and picture source parent aliases; empty src rejected");

const qualitySandbox = { URL, Map, Set, Date, Promise, Object, Array, Number, String, Math, JSON };
qualitySandbox.globalThis = qualitySandbox;
vm.runInNewContext(identitySource, qualitySandbox, { filename: "resource/identity.js" });
vm.runInNewContext(qualitySource, qualitySandbox, { filename: "gallery-quality.js" });
const quality = qualitySandbox.JingSouGalleryQuality;
assert.ok(quality && typeof quality.chooseOriginalCandidate === "function");
const detailParent = {
  resultId:"parent-result", engineId:"google-images",
  url:"https://images.example/preview.jpg", width:200, height:200,
  originalVerified:false,
  detailPageCandidates:[{
    url:"https://cdn.example/full.jpg", detailPageUrl:"https://site.example/item/1",
    confidence:"low", evidence:"same-origin-image-anchor", width:1200, height:900
  }]
};
assert.equal(quality.chooseOriginalCandidate(detailParent).status, "no-distinct-original",
  "detail-page candidates never enter the original pool without explicit user selection");
const promotedDetailParent = quality.selectDetailPageCandidate(detailParent, "https://cdn.example/full.jpg");
assert.deepEqual(Array.from(quality.selectedDetailPageCandidateUrls(promotedDetailParent)), ["https://cdn.example/full.jpg"]);
assert.equal(quality.chooseOriginalCandidate(promotedDetailParent).url, "https://cdn.example/full.jpg",
  "an explicitly selected, linked, materially larger detail candidate becomes an unverified original candidate");
assert.equal(promotedDetailParent.originalVerified, false);
assert.equal(quality.verifiedOriginalMatches(promotedDetailParent), false,
  "selection never grants original verification or byte evidence");
assert.throws(() => quality.selectDetailPageCandidate(detailParent, "https://cdn.example/unlinked.jpg"),
  /父图关系未验证/);
assert.throws(() => quality.selectDetailPageCandidate({...detailParent, candidateKind:"detail-page-image"},
  "https://cdn.example/full.jpg"), /不能作为独立原图核验对象/);
assert.equal(quality.chooseOriginalCandidate({...detailParent,
  detailPageCandidateSelections:["https://cdn.example/unlinked.jpg"]}).status, "no-distinct-original",
  "unrelated persisted selection strings cannot bypass the parent relation");
assert.throws(() => quality.selectDetailPageCandidate({
  ...detailParent, detailPageCandidates:[{...detailParent.detailPageCandidates[0],
    url:"https://cdn.example/full.jpg?token=secret"}]
}, "https://cdn.example/full.jpg?token=secret"), /候选地址无效/,
  "signed image URLs are not promoted into durable candidate evidence");
assert.throws(() => quality.selectDetailPageCandidate({
  ...detailParent, detailPageCandidates:[{...detailParent.detailPageCandidates[0],
    detailPageUrl:"https://site.example/item/1?token=secret"}]
}, "https://cdn.example/full.jpg"), /父图关系未验证/,
  "signed detail-page URLs are not promoted into durable candidate evidence");
const hdModule = { exports: {} };
const hdSandbox = { URL, Map, Set, Date, Promise, Object, Array, Number, String, Math, JSON, module: hdModule, JingSouGalleryQuality: quality };
hdSandbox.globalThis = hdSandbox;
vm.runInNewContext(hdRulesSource, hdSandbox, { filename: "gallery-hd-rules.js" });
const hdRules = hdModule.exports;
assert.ok(hdRules && typeof hdRules.forImage === "function");

async function fixture({ permitted = true, links = [], detailRows = null, redirect = false, fail = false, challenge = false, timeBudget = false, discoveryBudget = false, hangDiscovery = false, hangTabCreate = false, extraParents = [], existingDetailCandidates = true, sourceChangedAfterCollect = false, hang = false, detailApi = api, parentUrl = "https://site.example/thumb.jpg", parentCandidateUrls = ["https://site.example/full.jpg"] } = {}) {
  const created = [], removed = [], calls = [];
  let clock = 0, sourceTabReads = 0, nowCalls = 0, discoveryCalls = 0;
  const sourceTab = { id: 1, url: "https://site.example/gallery", windowId: 9 };
  const chromeApi = {
    permissions: { contains: async () => permitted },
    scripting: { executeScript: async options => [{ result: options.target?.tabId === 2 ? !challenge : links }] },
    tabs: {
      create: async options => {
        created.push(options);
        if (hangTabCreate) return new Promise(resolve => setTimeout(() => resolve({ id: 2 }), 15));
        return { id: 2 };
      },
      get: async id => {
        if (id === 1) {
          sourceTabReads++;
          return sourceChangedAfterCollect && sourceTabReads > 1 ? { ...sourceTab, url: "https://site.example/changed" } : sourceTab;
        }
        return { id: 2, url: redirect ? "https://other.example/redirect" : created.at(-1)?.url, status: "complete" };
      },
      remove: async id => { removed.push(id); }
    }
  };
  const rows = [{ url: parentUrl, width: 200, height: 200, originalUrl: "", originalVerified: false, sourcePage: sourceTab.url, originalCandidateUrls: parentCandidateUrls, detailPageCandidates: existingDetailCandidates ? [{ url: parentCandidateUrls[0] || "https://site.example/full.jpg", confidence: "low" }] : [] }, ...extraParents];
  const result = await detailApi.collect({
    sourceTab, rows, chromeApi,
    discoverCandidates: async () => { discoveryCalls++; return hangDiscovery ? new Promise(() => {}) : links; },
    waitForReady: async () => true,
    now: discoveryBudget ? () => (++nowCalls >= 3 ? 50000 : 0) :
      timeBudget ? () => { clock += 50000; return clock; } : () => Date.now(),
    collectOne: async (tab, skipDetails) => {
      calls.push({ tabId: tab.id, skipDetails });
      if (fail) throw Error("detail extraction failed");
      if (hang) return new Promise(() => {});
      return typeof detailRows === "function" ? detailRows(tab) : detailRows || [{
        url: "https://site.example/full.jpg", width: 1600, height: 1200,
        originalUrl: "https://site.example/full.jpg", originalSource: "page-link",
        originalCandidateUrl: "https://site.example/claimed-original.jpg",
        originalCandidateUrls: ["https://site.example/claimed-original.jpg"],
        variants: [{ url: "https://site.example/claimed-variant.jpg", width: 2400, height: 1800 }],
        originalVerified: true, verifiedOriginalUrl: "https://site.example/claimed-original.jpg",
        originalWidth: 2400, originalHeight: 1800,
        originalByteEvidence: { byteLength: 128, finalUrl: "https://site.example/claimed-original.jpg" },
        originalVerificationStatus: "verified", originalVerificationFailure: "none",
        originalSha256: "a".repeat(64), originalMimeType: "image/jpeg",
        byteLength: 128, pixelEvidence: { width: 2400, height: 1800 },
        pixelEvidenceId: "forged-pixel", hdCandidateUrls: ["https://site.example/hd.jpg"],
        downloadEvidence: { saved: true }, verifiedOriginal: true,
        photoEvidenceId: "forged-detail-evidence", assetId: "forged-asset-id",
        engineId: "bing", engineLabel: "Bing", title: "Detail image title", alt: "Main image",
        mimeType: "image/jpeg", pageTitle: "Detail page"
      }];
    }
  });
  return { rows: result, created, removed, calls, discoveryCalls };
}

async function main() {
  assert.equal(api.safeDetailPageUrl("https://site.example/gallery", "https://site.example/item/1"), "https://site.example/item/1");
  for (const unsafe of [
    "https://evil.example/item/1", "https://site.example/full.jpg", "https://site.example/login",
    "https://user:pass@site.example/item/1", "https://site.example/item/1#fragment",
    "https://site.example/item/1?token=secret", "javascript:alert(1)"
  ]) assert.equal(api.safeDetailPageUrl("https://site.example/gallery", unsafe), "");
  for (const key of [
    "access-token", "auth_token", "session_id", "jwt", "hdnts", "hdnea",
    "AWSAccessKeyId", "GoogleAccessId", "key-pair-id", "policy", "expires",
    "X-Amz-Signature", "X-Amz-Credential", "X-Goog-Signature", "__gda__",
    "cf_clearance", "__cf_bm"
  ]) {
    assert.equal(api.safeDetailPageUrl("https://site.example/gallery", "https://site.example/item/1?" + key + "=secret"), "",
      "credential-bearing detail-page URL must not be followed or persisted: " + key);
  }

  let f = await fixture({
    links: [{ parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/1" }]
  });
  assert.equal(f.created.length, 1);
  assert.deepEqual(f.removed, [2]);
  assert.deepEqual(f.calls, [{ tabId: 2, skipDetails: true }]);
  assert.equal(f.rows.length, 2);
  assert.equal(f.rows[0].originalUrl, "");
  assert.equal(f.rows[0].originalVerified, false);
  assert.equal(f.rows[0].detailPageCandidates[0].confidence, "low");
  assert.equal(f.rows[1].candidateKind, "detail-page-image");
  assert.equal(f.rows[1].candidateConfidence, "low");
  assert.equal(f.rows[1].originalUrl, "");
  assert.equal(f.rows[1].originalVerified, false);
  for (const field of [
    "originalCandidateUrl", "originalCandidateUrls", "variants", "verifiedOriginalUrl",
    "originalWidth", "originalHeight", "originalByteEvidence", "originalVerificationStatus",
    "originalVerificationFailure", "originalSha256", "originalMimeType", "byteLength",
    "pixelEvidence", "pixelEvidenceId", "hdCandidateUrls", "downloadEvidence",
    "verifiedOriginal", "photoEvidenceId", "assetId", "publisherMetadataCandidate"
  ]) assert.equal(Object.hasOwn(f.rows[1], field), false, "detail candidate must not inherit " + field);
  assert.equal(f.rows[1].engineId, "bing");
  assert.equal(f.rows[1].engineLabel, "Bing");
  assert.equal(f.rows[1].title, "Detail image title");
  assert.equal(f.rows[1].mimeType, "image/jpeg");
  assert.equal(f.rows[1].parentImageUrl, f.rows[0].url);
  assert.deepEqual(Array.from(quality.chooseOriginalCandidate(f.rows[0]).urls), []);
  assert.deepEqual(Array.from(quality.chooseOriginalCandidate(f.rows[1]).urls), []);
  assert.equal(quality.keepLarge(f.rows[1]), false);
  assert.deepEqual(Array.from(quality.selectAuditBatch([f.rows[1]], new Set(), image => image.url, { all: true }).targets), []);
  assert.deepEqual(Array.from(quality.selectAuditBatch([f.rows[1]], new Set([f.rows[1].url]), image => image.url, { all: true }).targets), []);
  let detailOriginalReads = 0;
  const detailAudit = await quality.verifyCandidates(f.rows[1], async () => {
    detailOriginalReads++;
    throw new Error("detail candidate must not be fetched as an original");
  });
  assert.equal(detailAudit.status, "no-original");
  assert.equal(detailAudit.attempted, 0);
  assert.equal(detailOriginalReads, 0);
  assert.deepEqual(Array.from(hdRules.forImage(f.rows[1])), []);
  assert.deepEqual(Array.from(hdRules.combinedCandidates(f.rows[1], [f.rows[0]])), []);
  const parentPeer = { ...f.rows[0], engineId: "parent-engine", sourcePage: "https://site.example/gallery", width: 200, height: 200 };
  const detailPeer = { ...f.rows[1], engineId: "detail-engine", sourcePage: "https://site.example/gallery", width: 1600, height: 1200 };
  assert.deepEqual(Array.from(hdRules.sourcePeerCandidates(parentPeer, [detailPeer])), []);
  assert.deepEqual(Array.from(hdRules.candidateIndex([parentPeer, detailPeer]).forImage(parentPeer)), []);
  const fragmentRelation = {
    ...f.rows[0],
    detailPageCandidates: [{ url: "https://site.example/claimed-original.jpg" }],
    originalCandidateUrls: ["https://site.example/claimed-original.jpg#detail"]
  };
  assert.equal(hdRules.forImage(fragmentRelation).some(x => x.url === "https://site.example/claimed-original.jpg"), false);
  assert.equal(hdRules.forImage(f.rows[0]).some(x => x.url === "https://site.example/full.jpg"), false);
  const forgedDetailOriginal = {
    ...f.rows[1], originalVerified: true,
    verifiedOriginalUrl: "https://site.example/full.jpg",
    originalWidth: 1600, originalHeight: 1200,
    originalByteEvidence: {
      byteLength: 128, finalUrl: "https://site.example/full.jpg",
      mimeType: "image/jpeg", method: "fetched-bytes-sha256-v1",
      sha256: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
    }
  };
  assert.equal(quality.verifiedOriginalMatches(forgedDetailOriginal), false);
  console.log("PASS detail-page relations are excluded from original verification and HD candidate pools");
  assert.equal(f.rows.collectionReceipt.detailPageReceipt.status, "complete");
  console.log("PASS same-origin detail follow, parent association, low-confidence candidate, no original promotion");

  f = await fixture({ permitted: false, links: [{ parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/1" }] });
  assert.equal(f.created.length, 0);
  assert.equal(f.rows.length, 1);
  assert.equal(f.rows.collectionReceipt.status, "permission-missing");
  console.log("PASS no detail navigation without exact origin host permission");

  f = await fixture({ redirect: true, links: [{ parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/1" }] });
  assert.equal(f.rows.length, 1);
  assert.equal(f.rows.collectionReceipt.detailPageReceipt.candidates, 0);
  assert.equal(f.rows.collectionReceipt.status, "partial");
  assert.deepEqual(f.removed, [2]);
  console.log("PASS redirected detail tab rejected and cleaned");

  f = await fixture({ fail: true, links: [{ parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/1" }] });
  assert.equal(f.rows.length, 1);
  assert.equal(f.rows.collectionReceipt.status, "partial");
  assert.equal(f.rows.collectionReceipt.detailPageReceipt.failures.length, 1);
  assert.deepEqual(f.removed, [2]);
  console.log("PASS detail extraction failure preserves original page rows and cleans temporary tab");

  f = await fixture({ challenge: true, links: [{ parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/1" }] });
  assert.equal(f.rows.length, 1);
  assert.equal(f.calls.length, 0);
  assert.equal(f.rows.collectionReceipt.status, "partial");
  assert.deepEqual(f.removed, [2]);
  console.log("PASS login/challenge detail page is rejected before image extraction");

  const many = Array.from({ length: 9 }, (_, i) => ({
    parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/" + i
  }));
  f = await fixture({ links: many });
  assert.equal(f.created.length, 4);
  assert.equal(f.removed.length, 4);
  assert.equal(f.rows.collectionReceipt.detailPageReceipt.visited, 4);
  assert.equal(f.rows.collectionReceipt.status, "partial");
  assert.equal(f.rows.collectionReceipt.detailPageReceipt.reason, "detail-page-limit");
  console.log("PASS sequential detail traversal capped at four pages");
  f = await fixture({
    extraParents: [{ url: "https://site.example/thumb-2.jpg", width: 200, height: 200, originalUrl: "", originalVerified: false, sourcePage: "https://site.example/gallery" }],
    links: [
      { parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/shared" },
      { parentUrl: "https://site.example/thumb-2.jpg", detailUrl: "https://site.example/item/shared" }
    ]
  });
  assert.equal(f.created.length, 1);
  assert.equal(f.removed.length, 1);
  assert.equal(f.rows.length, 3);
  assert.deepEqual(Array.from(f.rows[2].parentImageUrls), ["https://site.example/thumb.jpg", "https://site.example/thumb-2.jpg"]);
  assert.equal(f.rows[0].detailPageCandidates.length, 1);
  assert.equal(f.rows[0].detailPageCandidates[0].detailPageUrl, "https://site.example/item/shared");
  assert.equal(f.rows[1].detailPageCandidates.length, 1);
  console.log("PASS shared detail page fetched once and candidate associated to each matching parent");
  const cappedRows = tab => Array.from({ length: 15 }, (_, i) => ({
    url: "https://site.example/" + tab.url.split("/").pop() + "-full-" + i + ".jpg",
    width: 1600, height: 1200
  }));
  f = await fixture({
    links: Array.from({ length: 4 }, (_, i) => ({
      parentUrl: "https://site.example/thumb.jpg",
      detailUrl: "https://site.example/item/cap-" + i
    })),
    detailRows: cappedRows
  });
  assert.equal(f.created.length, 4);
  assert.equal(f.rows.collectionReceipt.detailPageReceipt.candidates, 12);
  assert.equal(f.rows.length, 13);
  assert.deepEqual(Array.from(f.rows.collectionReceipt.detailPageReceipt.detailPages, x => x.candidateCount), [3, 3, 3, 3]);
  console.log("PASS three candidates per detail page and twelve-candidate total cap");
  const detailAssetUrls = Array.from({ length: 12 }, (_, i) =>
    "https://i.pinimg.com/236x/ab/cd/ef/" + (i + 1).toString(16).padStart(16, "0") + ".jpg");
  f = await fixture({
    existingDetailCandidates: false,
    parentCandidateUrls: detailAssetUrls,
    links: Array.from({ length: 4 }, (_, i) => ({
      parentUrl: "https://site.example/thumb.jpg",
      detailUrl: "https://site.example/item/cap-isolation-" + i
    })),
    detailRows: tab => {
      const index = Number(tab.url.match(/cap-isolation-(\d+)/)?.[1] || 0);
      return detailAssetUrls.slice(index * 3, index * 3 + 3).map(url => ({ url, width: 1600, height: 1200 }));
    }
  });
  assert.equal(f.rows[0].detailPageCandidates.length, 12,
    "all twelve bounded detail relations must survive on the parent image");
  assert.deepEqual(Array.from(hdRules.forImage(f.rows[0])), [],
    "detail-page URLs cannot re-enter parent HD candidates after the per-page cap is reached");
  assert.deepEqual(Array.from(hdRules.candidateIndex(f.rows).forImage(f.rows[0])), [],
    "batch candidate index must preserve the same twelve-relation isolation");
  console.log("PASS all twelve low-confidence detail relations remain excluded from parent and indexed HD candidate pools");


  f = await fixture({
    existingDetailCandidates: false,
    links: [{ parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/1" }],
    detailRows: [{ url: "https://site.example/metadata.jpg", width: 0, height: 0, publisherMetadataCandidate: true }]
  });
  assert.equal(f.rows.length, 1);
  assert.deepEqual(f.rows[0].detailPageCandidates, []);
  console.log("PASS metadata-only detail candidates do not create a parent-image relation");
  f = await fixture({ timeBudget: true, links: [{ parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/1" }] });
  assert.equal(f.created.length, 0);
  assert.equal(f.rows.collectionReceipt.status, "partial");
  assert.equal(f.rows.collectionReceipt.detailPageReceipt.reason, "detail-follow-budget-exhausted");
  console.log("PASS permission preflight stops before detail navigation when the shared deadline is exhausted");
  f = await fixture({
    discoveryBudget: true, hangDiscovery: true,
    links: [{ parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/1" }]
  });
  assert.equal(f.discoveryCalls, 1);
  assert.equal(f.created.length, 0);
  assert.equal(f.rows.collectionReceipt.status, "partial");
  assert.equal(f.rows.collectionReceipt.detailPageReceipt.reason, "detail-follow-budget-exhausted");
  console.log("PASS never-resolving detail-link discovery is bounded by the shared deadline before any temporary tab is opened");

  f = await fixture({
    sourceChangedAfterCollect: true,
    links: [{ parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/1" }]
  });
  assert.equal(f.rows.length, 1);
  assert.equal(f.rows.collectionReceipt.status, "partial");
  assert.equal(f.rows.collectionReceipt.detailPageReceipt.reason, "source-tab-identity-changed");
  assert.deepEqual(f.removed, [2]);
  console.log("PASS source tab navigation during detail extraction prevents stale candidate association");

  const timeoutSandbox = { URL, Map, Set, Date, Promise, Object, Array, Number, String, Math,
    setTimeout: (fn) => global.setTimeout(fn, 5), clearTimeout: id => global.clearTimeout(id) };
  timeoutSandbox.globalThis = timeoutSandbox;
  vm.runInNewContext(source, timeoutSandbox, { filename: "page-image-details-timeout.js" });
  f = await fixture({
    detailApi: timeoutSandbox.JingSouPageImageDetails,
    hang: true,
    links: [{ parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/1" }]
  });
  assert.equal(f.rows.length, 1);
  assert.equal(f.rows.collectionReceipt.status, "partial");
  assert.equal(f.rows.collectionReceipt.detailPageReceipt.reason, "detail-follow-budget-exhausted");
  assert.deepEqual(f.removed, [2]);
  console.log("PASS hanging detail extraction is time-bounded and temporary tab is cleaned");
  f = await fixture({
    detailApi: timeoutSandbox.JingSouPageImageDetails,
    hangTabCreate: true,
    links: [{ parentUrl: "https://site.example/thumb.jpg", detailUrl: "https://site.example/item/1" }]
  });
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(f.rows.length, 1);
  assert.equal(f.rows.collectionReceipt.status, "partial");
  assert.equal(f.rows.collectionReceipt.detailPageReceipt.reason, "detail-follow-budget-exhausted");
  assert.deepEqual(f.removed, [2]);
  console.log("PASS late tab.create receipt after deadline triggers cleanup of the newly-created temporary tab");
  console.log("TOTAL 15 detail-page policy/transaction scenarios PASS + 4 DOM discovery smoke scenarios PASS");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
