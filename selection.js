(() => {
  if (window.__jingsouSelecting) return;
  window.__jingsouSelecting = true;
  const overlay = document.createElement("div");
  const box = document.createElement("div");
  const tip = document.createElement("div");
  overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:rgba(8,13,25,.45);cursor:crosshair;user-select:none";
  box.style.cssText = "position:fixed;display:none;border:2px solid #6f7cff;background:rgba(255,255,255,.12);box-shadow:0 0 0 9999px rgba(8,13,25,.35);pointer-events:none";
  tip.textContent = "拖动选择区域 · Esc 取消";
  tip.style.cssText = "position:fixed;top:20px;left:50%;transform:translateX(-50%);padding:9px 14px;border-radius:10px;background:#172a67;color:white;font:14px system-ui;box-shadow:0 6px 20px #0005;pointer-events:none";
  overlay.append(box, tip);
  document.documentElement.append(overlay);
  let startX = 0, startY = 0, dragging = false;
  const cleanup = () => { overlay.remove(); window.__jingsouSelecting = false; document.removeEventListener("keydown", onKey, true); };
  const onKey = (event) => { if (event.key === "Escape") cleanup(); };
  document.addEventListener("keydown", onKey, true);
  overlay.addEventListener("mousedown", (event) => { dragging = true; startX = event.clientX; startY = event.clientY; box.style.display = "block"; });
  overlay.addEventListener("mousemove", (event) => {
    if (!dragging) return;
    const x = Math.min(startX, event.clientX), y = Math.min(startY, event.clientY);
    const width = Math.abs(event.clientX - startX), height = Math.abs(event.clientY - startY);
    box.style.left = `${x}px`; box.style.top = `${y}px`; box.style.width = `${width}px`; box.style.height = `${height}px`;
  });
  overlay.addEventListener("mouseup", async (event) => {
    if (!dragging) return;
    dragging = false;
    const rect = { x: Math.min(startX, event.clientX), y: Math.min(startY, event.clientY), width: Math.abs(event.clientX - startX), height: Math.abs(event.clientY - startY), viewportWidth: innerWidth, viewportHeight: innerHeight };
    cleanup();
    if (rect.width < 10 || rect.height < 10) return;
    await chrome.runtime.sendMessage({ type: "areaSelected", rect });
  });
})();
