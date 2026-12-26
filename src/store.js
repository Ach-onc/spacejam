// Scores and settings, plus the songs you add. All of it stays in this browser.
const K = 'spacejam:'; const mem = {};
export const get = (k, d) => { try { const v = localStorage.getItem(K + k); return v === null ? (mem[k] ?? d) : JSON.parse(v); } catch { return mem[k] ?? d; } };
export const set = (k, v) => { mem[k] = v; try { localStorage.setItem(K + k, JSON.stringify(v)); } catch { } };
const db = () => new Promise((ok, no) => { const r = indexedDB.open('spacejam', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('songs', mode), r = f(t.objectStore('songs')); t.oncomplete = () => { ok(r?.result); d.close(); }; t.onerror = t.onabort = () => { no(t.error); d.close(); }; }); };
export const saveSong = s => run('readwrite', o => o.put(s)).then(() => true, () => false), dropSong = id => run('readwrite', o => o.delete(id)).catch(() => { }), songs = () => run('readonly', o => o.getAll()).then(l => l || [], () => []);
