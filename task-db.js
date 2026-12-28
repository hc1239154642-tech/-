const JingsouTaskDB = (() => {
  const open = () => new Promise((resolve, reject) => {
    const request = indexedDB.open("jingsou-tasks", 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains("tasks")) request.result.createObjectStore("tasks", { keyPath: "taskId" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB open failed"));
  });
  // A request succeeding is not the same as its transaction committing.
  // Resolve every operation only at transaction completion so a late abort
  // cannot be mistaken for an authoritative task read or write.
  const run = async (mode, action) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      let tx, result, settled = false;
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        try { db.close(); } catch {}
        if (error) reject(error);
        else resolve(value);
      };
      try {
        tx = db.transaction("tasks", mode);
        const request = action(tx.objectStore("tasks"));
        request.onsuccess = () => { result = request.result; };
        request.onerror = () => finish(request.error || new Error("IndexedDB request failed"));
        tx.oncomplete = () => finish(null, result);
        tx.onabort = () => finish(tx.error || new Error("IndexedDB transaction aborted"));
        // A transaction error normally leads to abort; settle from onabort
        // so callers observe the transaction's final outcome exactly once.
      } catch (error) {
        try { tx?.abort(); } catch {}
        finish(error);
      }
    });
  };
  return {
    get: (id) => run("readonly", (store) => store.get(id)),
    put: (task) => run("readwrite", (store) => store.put(task)),
    delete: (id) => run("readwrite", (store) => store.delete(id)),
    list: () => run("readonly", (store) => store.getAll())
  };
})();
globalThis.JingsouTaskDB = JingsouTaskDB;
