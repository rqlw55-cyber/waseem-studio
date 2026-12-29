// Local persistence: IndexedDB. Originals are written once and never modified.
let dbp;
const open = () => dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open(typeof WS_DB === 'string' ? WS_DB : 'waseem-studio', 1);
  r.onupgradeneeded = () => { const d = r.result; for (const s of ['projects', 'media', 'chunks', 'cache', 'fonts', 'luts', 'kv']) d.createObjectStore(s); };
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
  r.onerror = () => no(r.error); r.onblocked = () => no(new Error('db blocked'));
});
const tx = async (s, mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(s, mode); const q = f(t.objectStore(s)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = e => no(t.error || q?.error || e.target?.error || new Error('storage')); }); };
const PART = 4 << 20, full = e => e?.name === 'QuotaExceededError', joined = v => v?.parts && v.key;
const raw = (s, k, v) => tx(s, 'readwrite', o => o.put(v, k));
// Safari can refuse to store a picked file as it is (large files, private browsing). Then it is copied in parts: blobs first, plain bytes if blobs are refused too.
async function putParts(k, v) { const n = Math.ceil(v.size / PART), clear = () => delRange('chunks', prefix('media', k)).catch(() => {}); for (const plain of [false, true]) { try { for (let i = 0; i < n; i++) { const b = await v.slice(i * PART, (i + 1) * PART).arrayBuffer(); await raw('chunks', ['media', k, i], plain ? b : new Blob([b])); } return await raw('media', k, { parts: n, key: k, type: v.type, name: v.name || '', at: v.lastModified || Date.now() }); } catch (e) { await clear(); if (plain || full(e)) throw e; } } }
export async function put(s, k, v) { if (s !== 'media' || !(v instanceof Blob)) return raw(s, k, v); try { return await raw(s, k, v); } catch (e) { if (full(e)) throw e; return putParts(k, v); } }
export async function get(s, k) { const v = await tx(s, 'readonly', o => o.get(k)); if (s !== 'media' || !joined(v)) return v; const c = await all('chunks', prefix('media', k)); return c.length === v.parts ? new File(c, v.name, { type: v.type, lastModified: v.at }) : undefined; }
export async function del(s, k) { if (s === 'media') await delRange('chunks', prefix('media', k)); return tx(s, 'readwrite', o => o.delete(k)); }
export const keys = (s, range) => tx(s, 'readonly', o => o.getAllKeys(range));
export const all = (s, range) => tx(s, 'readonly', o => o.getAll(range));
// All keys starting with an array prefix, e.g. ['m1','matte']
export const prefix = (...p) => IDBKeyRange.bound([...p], [...p, []]);
export const delRange = (s, r) => tx(s, 'readwrite', o => o.delete(r));
// What to tell the user when saving fails
export async function why(e) { const { quota = 0, usage = 0 } = await estimate(); return full(e) || quota && quota - usage < 5e7 ? 'space' : (e?.name && e.name !== 'Error' ? e.name + ': ' : '') + (e?.message || e); }
export async function estimate() { try { return await navigator.storage.estimate(); } catch { return {}; } }
export async function persist() { try { return await navigator.storage.persist(); } catch { return false; } }
const sizeOf = v => !v ? 0 : v instanceof Blob ? v.size : v.byteLength ?? (typeof v === 'object' ? Object.values(v).reduce((a, x) => a + (x && typeof x === 'object' ? sizeOf(x) : 8), 0) : 8);
export async function rangeSize(s, r) { return (await all(s, r)).reduce((a, v) => a + sizeOf(v), 0); }
