chrome.storage.local.get("pendingCapture").then(({ pendingCapture }) => {
  if (pendingCapture?.dataUrl) document.querySelector("#image").src = pendingCapture.dataUrl;
});
document.querySelector("#open").addEventListener("click", async () => {
  try { await chrome.action.openPopup(); } catch { alert("请点击浏览器工具栏中的镜搜图标继续搜索。"); }
});
