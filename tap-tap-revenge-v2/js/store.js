// Saves songs, charts, scores and settings in this browser. Falls back to memory when storage is blocked.
const Store = (() => {
  const mem = { kv: new Map(), songs: new Map() };
  const open = new Promise(res => {
    try {
      const r = indexedDB.open('tap-tap-revenge-v2', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('songs'); };
      r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null);
    } catch (e) { res(null); }
  });
  const run = async (store, mode, fn) => {
    const db = await open; if (!db) return undefined;
    return new Promise((ok, no) => { const tx = db.transaction(store, mode), q = fn(tx.objectStore(store)); tx.oncomplete = () => ok(q && q.result); tx.onerror = tx.onabort = () => no(tx.error || new Error('Storage failed')); });
  };
  return {
    async get(s, k) { const db = await open; return db ? run(s, 'readonly', o => o.get(k)) : mem[s].get(k); },
    async set(s, k, v) { const db = await open; if (!db) { mem[s].set(k, v); return; } return run(s, 'readwrite', o => o.put(v, k)); },
    async del(s, k) { const db = await open; if (!db) { mem[s].delete(k); return; } return run(s, 'readwrite', o => o.delete(k)); },
    lasting: open.then(db => !!db)
  };
})();
