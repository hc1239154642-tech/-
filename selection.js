(() => {
  if (window.__jingsouSelecting) return;
  window.__jingsouSelecting = true;
  const overlay = document.createElement("div");
  const box = document.createElement("div");
  const tip = document.createElement("div");
  overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:rgba(8,13,25,.45);cursor:crosshair;user-select:none;touch-action:none";
  box.style.cssText = "position:fixed;display:none;border:2px solid #6f7cff;background:rgba(255,255,255,.12);box-shadow:0 0 0 9999px rgba(8,13,25,.35);pointer-events:none";
  tip.textContent = "拖动选择区域 · Esc 取消";
  tip.style.cssText = "position:fixed;top:20px;left:50%;transform:translateX(-50%);padding:9px 14px;border-radius:10px;background:#172a67;color:white;font:14px system-ui;box-shadow:0 6px 20px #0005;pointer-events:none";
  overlay.append(box, tip);
  let startX = 0, startY = 0, pointerId = null, dragging = false, cleaned = false;
  const notify = message => {
    try {
      const note = document.createElement("div");
      note.textContent = String(message || "框选截图失败");
      note.style.cssText = "position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;max-width:80vw;padding:10px 14px;border-radius:8px;background:#7f1d1d;color:white;font:14px system-ui;box-shadow:0 6px 20px #0005";
      document.documentElement.append(note);
      window.setTimeout(() => note.remove(), 5000);
    } catch (error) { console.warn("框选截图错误提示无法显示", error); }
  };
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    const captured = pointerId;
    dragging = false;
    pointerId = null;
    if (captured !== null) {
      try { if (overlay.hasPointerCapture?.(captured)) overlay.releasePointerCapture(captured); } catch {}
    }
    overlay.remove();
    window.__jingsouSelecting = false;
    document.removeEventListener("pointermove", onPointerMove, true);
    document.removeEventListener("pointerup", onPointerUp, true);
    document.removeEventListener("pointercancel", onPointerCancel, true);
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("visibilitychange", onVisibility, true);
    window.removeEventListener("blur", onBlur, true);
    window.removeEventListener("pagehide", onPageHide, true);
  };
  const clamp = (value, maximum) => Math.max(0, Math.min(maximum, Number(value) || 0));
  const onPointerDown = event => {
    if (dragging || event.isPrimary === false ||
        (event.pointerType === "mouse" && event.button !== 0) ||
        !Number.isInteger(event.pointerId)) return;
    event.preventDefault?.();
    pointerId = event.pointerId;
    startX = clamp(event.clientX, window.innerWidth);
    startY = clamp(event.clientY, window.innerHeight);
    dragging = true;
    box.style.display = "block";
    try { overlay.setPointerCapture?.(pointerId); } catch {}
  };
  const onPointerMove = event => {
    if (!dragging || event.pointerId !== pointerId) return;
    event.preventDefault?.();
    const x = clamp(event.clientX, window.innerWidth), y = clamp(event.clientY, window.innerHeight);
    box.style.left = Math.min(startX, x) + "px";
    box.style.top = Math.min(startY, y) + "px";
    box.style.width = Math.abs(x - startX) + "px";
    box.style.height = Math.abs(y - startY) + "px";
  };
  const onPointerUp = async event => {
    if (!dragging || event.pointerId !== pointerId) return;
    event.preventDefault?.();
    const endX = clamp(event.clientX, window.innerWidth), endY = clamp(event.clientY, window.innerHeight);
    const rect = {
      x: Math.min(startX, endX), y: Math.min(startY, endY),
      width: Math.abs(endX - startX), height: Math.abs(endY - startY),
      viewportWidth: Math.max(1, Number(window.innerWidth) || 0),
      viewportHeight: Math.max(1, Number(window.innerHeight) || 0)
    };
    cleanup();
    if (rect.width < 10 || rect.height < 10) return;
    try {
      const response = await chrome.runtime.sendMessage({ type: "areaSelected", rect });
      if (!response?.ok) notify(response?.error || "框选截图失败：后台未返回成功回执");
    } catch (error) {
      notify("框选截图失败：" + String(error?.message || error || "后台消息调用失败"));
    }
  };
  const onPointerCancel = event => { if (dragging && event.pointerId === pointerId) cleanup(); };
  const onLostPointerCapture = event => { if (dragging && event.pointerId === pointerId) cleanup(); };
  const onKey = event => { if (event.key === "Escape") { event.preventDefault?.(); cleanup(); } };
  const onBlur = () => cleanup();
  const onVisibility = () => { if (document.visibilityState === "hidden") cleanup(); };
  const onPageHide = () => cleanup();
  overlay.addEventListener("pointerdown", onPointerDown);
  overlay.addEventListener("lostpointercapture", onLostPointerCapture);
  document.addEventListener("pointermove", onPointerMove, true);
  document.addEventListener("pointerup", onPointerUp, true);
  document.addEventListener("pointercancel", onPointerCancel, true);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("visibilitychange", onVisibility, true);
  window.addEventListener("blur", onBlur, true);
  window.addEventListener("pagehide", onPageHide, true);
  document.documentElement.append(overlay);
})();
