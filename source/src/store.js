// Local persistence: IndexedDB. Originals are written once and never modified.
let dbp;
const open = () => dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open(typeof WS_DB === 'string' ? WS_DB : 'waseem-studio', 1);
  r.onupgradeneeded = () => { const d = r.result; for (const s of ['projects', 'media', 'chunks', 'cache', 'fonts', 'luts', 'kv']) d.createObjectStore(s); };
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
  r.onerror = () => no(r.error); r.onblocked = () => no(new Error('db blocked'));
});
const tx = async (s, mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(s, mode); const q = f(t.objectStore(s)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('storage')); }); };
export const put = (s, k, v) => tx(s, 'readwrite', o => o.put(v, k));
export const get = (s, k) => tx(s, 'readonly', o => o.get(k));
export const del = (s, k) => tx(s, 'readwrite', o => o.delete(k));
export const keys = (s, range) => tx(s, 'readonly', o => o.getAllKeys(range));
export const all = (s, range) => tx(s, 'readonly', o => o.getAll(range));
// All keys starting with an array prefix, e.g. ['m1','matte']
export const prefix = (...p) => IDBKeyRange.bound([...p], [...p, []]);
export const delRange = (s, r) => tx(s, 'readwrite', o => o.delete(r));
export async function estimate() { try { return await navigator.storage.estimate(); } catch { return {}; } }
export async function persist() { try { return await navigator.storage.persist(); } catch { return false; } }
const sizeOf = v => !v ? 0 : v instanceof Blob ? v.size : v.byteLength ?? (typeof v === 'object' ? Object.values(v).reduce((a, x) => a + (x && typeof x === 'object' ? sizeOf(x) : 8), 0) : 8);
export async function rangeSize(s, r) { return (await all(s, r)).reduce((a, v) => a + sizeOf(v), 0); }
