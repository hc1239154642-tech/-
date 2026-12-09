document.addEventListener("keydown", (event) => {
  if (event.key !== "F4" || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  chrome.runtime.sendMessage({ type: "f4GatherCurrent" });
}, true);
