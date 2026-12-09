const JingsouTaskDB = (() => {
  const open = () => new Promise((resolve, reject) => {
    const request = indexedDB.open("jingsou-tasks", 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains("tasks")) request.result.createObjectStore("tasks", { keyPath: "taskId" }); };
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
  const run = async (mode, action) => { const db = await open(); return new Promise((resolve, reject) => { const tx = db.transaction("tasks", mode); const req = action(tx.objectStore("tasks")); let result; req.onsuccess = () => { result = req.result; if (mode === "readonly") { db.close(); resolve(result); } }; req.onerror = () => { db.close(); reject(req.error); }; tx.oncomplete = () => { if (mode !== "readonly") { db.close(); resolve(result); } }; tx.onerror = () => { db.close(); reject(tx.error); }; tx.onabort = () => { db.close(); reject(tx.error || new Error("IndexedDB transaction aborted")); }; }); };
  return { get: (id) => run("readonly", (store) => store.get(id)), put: (task) => run("readwrite", (store) => store.put(task)), delete: (id) => run("readwrite", (store) => store.delete(id)), list: () => run("readonly", (store) => store.getAll()) };
})();
globalThis.JingsouTaskDB = JingsouTaskDB;
