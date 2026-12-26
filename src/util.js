export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = t => t * t * t * (t * (6 * t - 15) + 10);
export const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);
export const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const blur = (a, r, times = 2) => { let x = a; for (let q = 0; q < times; q++) { const n = x.length, o = new Float64Array(n); let s = 0; const g = i => x[clamp(i, 0, n - 1)]; for (let i = -r; i <= r; i++) s += g(i); for (let i = 0; i < n; i++) { o[i] = s / (2 * r + 1); s += g(i + r + 1) - g(i - r); } x = o; } return x; };
// a stable number from the sound itself, so the same song always gives the same track and keeps its scores
export const fingerprint = x => { let h = 2166136261; const k = Math.max(1, Math.floor(x.length / 4096)); for (let i = 0; i < x.length; i += k) { h ^= Math.round(x[i] * 400) & 255; h = Math.imul(h, 16777619); } h ^= x.length >> 11; return Math.imul(h, 16777619) >>> 0; };
