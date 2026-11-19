const JingsouTaskDB = (() => {
  const open = () => new Promise((resolve, reject) => {
    const request = indexedDB.open("jingsou-tasks", 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains("tasks")) request.result.createObjectStore("tasks", { keyPath: "taskId" }); };
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
  const run = async (mode, action) => { const db = await open(); return new Promise((resolve, reject) => { const tx = db.transaction("tasks", mode); const req = action(tx.objectStore("tasks")); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); tx.oncomplete = () => db.close(); }); };
  return { get: (id) => run("readonly", (store) => store.get(id)), put: (task) => run("readwrite", (store) => store.put(task)), delete: (id) => run("readwrite", (store) => store.delete(id)), list: () => run("readonly", (store) => store.getAll()) };
})();
globalThis.JingsouTaskDB = JingsouTaskDB;
