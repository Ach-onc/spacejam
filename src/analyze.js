// Listens to a song: finds the beat, the notes, the sections and the drops. Input is mono samples at 22050 Hz.
export const RATE = 22050, HOP = 256, N = 1024;
const FPS = RATE / HOP;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function makeFFT(n) {
  const bits = Math.log2(n), rev = new Uint32Array(n), cos = new Float32Array(n / 2), sin = new Float32Array(n / 2);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
  return (re, im) => {
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let s = 2; s <= n; s <<= 1) { const h = s >> 1, k = n / s; for (let i = 0; i < n; i += s) for (let j = 0; j < h; j++) { const c = cos[j * k], d = sin[j * k], a = i + j, b = a + h; const x = re[b] * c + im[b] * d, y = im[b] * c - re[b] * d; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  };
}
const smooth = (a, r) => { const n = a.length, o = new Float32Array(n); let s = 0, c = 0; for (let i = -r; i < n; i++) { if (i + r < n) { s += a[i + r]; c++; } if (i - r - 1 >= 0) { s -= a[i - r - 1]; c--; } if (i >= 0) o[i] = s / c; } return o; };
const percentile = (a, p) => { const b = Float32Array.from(a).sort(); return b.length ? b[Math.floor(clamp(p, 0, 1) * (b.length - 1))] : 0; };
const at = (a, t) => { const x = clamp(t * FPS, 0, a.length - 1.001), i = x | 0; return a[i] + (a[i + 1] - a[i]) * (x - i); };

// Turn whatever the browser decoded into mono 22050 Hz.
export function toMono(buffer) {
  const L = buffer.getChannelData(0), R = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : L, k = buffer.sampleRate / RATE, n = Math.floor(L.length / k), o = new Float32Array(n), w = Math.max(1, Math.round(k));
  for (let i = 0; i < n; i++) { const p = Math.floor(i * k); let s = 0; for (let j = 0; j < w; j++) s += (L[p + j] || 0) + (R[p + j] || 0); o[i] = s / (2 * w); }
  return o;
}

export async function analyze(x, tick = async () => {}) {
  const frames = Math.max(8, Math.floor((x.length - N) / HOP)), fft = makeFFT(N), win = new Float32Array(N).map((_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
  let pk = 0; for (let i = 0; i < x.length; i += 7) pk = Math.max(pk, Math.abs(x[i])); const gain = .9 / Math.max(pk, 1e-4);
  // log-spaced bands
  const BANDS = 48, edge = []; for (let b = 0; b <= BANDS; b++) edge.push(Math.max(b + 1, Math.round(35 * (10000 / 35) ** (b / BANDS) / RATE * N))); for (let b = 1; b <= BANDS; b++) edge[b] = Math.max(edge[b], edge[b - 1] + 1);
  const bandHz = edge.map(e => e * RATE / N), group = edge.map((_, b) => bandHz[b] < 170 ? 0 : bandHz[b] < 2600 ? 1 : 2);
  const re = new Float32Array(N), im = new Float32Array(N), S = [0, 1, 2, 3].map(() => new Float32Array(BANDS)), flux = [0, 1, 2].map(() => new Float32Array(frames)), energy = [0, 1, 2].map(() => new Float32Array(frames)), pitch = new Float32Array(frames), tone = new Float32Array(frames), chroma = new Float32Array(frames * 12);
  const semi = new Float32Array(N / 2).map((_, k) => 69 + 12 * Math.log2(Math.max(k, .5) * RATE / N / 440)), prevMag = new Float32Array(N / 2);
  for (let f = 0; f < frames; f++) {
    const o = f * HOP; for (let i = 0; i < N; i++) { re[i] = x[o + i] * win[i] * gain; im[i] = 0; } fft(re, im);
    const cur = S[f % 4], old = S[(f + 2) % 4];
    for (let b = 0; b < BANDS; b++) { let e = 0; for (let k = edge[b]; k < edge[b + 1]; k++) e += Math.hypot(re[k], im[k]); const v = Math.log1p(e / (edge[b + 1] - edge[b]) * 1.5); cur[b] = v; energy[group[b]][f] += v * v;
      if (f > 2) { const p = Math.max(old[b], b ? old[b - 1] : 0, b < BANDS - 1 ? old[b + 1] : 0), d = v - p; if (d > 0) flux[group[b]][f] += d; } }
    // loudest newly-arrived tone between 220 and 2100 Hz: roughly the tune
    let best = 0, bk = 0, sum = 1e-6; for (let k = 10; k < 98; k++) { const m = Math.hypot(re[k], im[k]), rise = m + .8 * Math.max(0, m - prevMag[k]), w = rise * (1 + .5 * (Math.hypot(re[2 * k], im[2 * k]) > m * .3 ? 1 : 0)) * Math.sqrt(k / 30); sum += m; if (w > best) { best = w; bk = k; } chroma[f * 12 + ((Math.round(semi[k]) % 12) + 12) % 12] += m; prevMag[k] = m; }
    const m0 = Math.hypot(re[bk - 1], im[bk - 1]), m1 = Math.hypot(re[bk], im[bk]), m2 = Math.hypot(re[bk + 1], im[bk + 1]), dd = m0 - 2 * m1 + m2, off = Math.abs(dd) > 1e-9 ? clamp(.5 * (m0 - m2) / dd, -.5, .5) : 0;
    pitch[f] = 69 + 12 * Math.log2((bk + off) * RATE / N / 440); tone[f] = m1 * 3 / sum;
    if (f % 700 === 0) await tick(f / frames * .8);
  }
  const LAT = (N / 2) / HOP - .5;                                                              // a frame "hears" its own middle
  for (const a of flux) { const p = percentile(a, .97) || 1; for (let i = 0; i < a.length; i++) a[i] /= p; }
  const onset = new Float32Array(frames); for (let i = 0; i < frames; i++) onset[i] = flux[0][i] * 1.1 + flux[1][i] + flux[2][i] * .7;
  const local = smooth(onset, Math.round(FPS * .35)), clean = onset.map((v, i) => Math.max(0, v - local[i] * .9));

  // ---- tempo: how well does the song line up with itself, shifted by one beat (and two, and four)
  const maxLag = Math.ceil(FPS * 60 / 60 * 4.2), ac = new Float32Array(maxLag); for (let l = 1; l < maxLag; l++) { let s = 0; for (let i = l; i < frames; i++) s += clean[i] * clean[i - l]; ac[l] = s / (frames - l); }
  await tick(.86);
  const acAt = l => { const i = l | 0; return i + 1 < maxLag ? ac[i] + (ac[i + 1] - ac[i]) * (l - i) : 0; };
  let bestBpm = 120, bestScore = -1; for (let bpm = 68; bpm <= 200; bpm += .25) { const l = FPS * 60 / bpm, s = (acAt(l) + acAt(2 * l) * .8 + acAt(4 * l) * .9 + acAt(l / 2) * .35 + acAt(l / 4) * .25) * Math.exp(-.5 * (Math.log2(bpm / 128) / .62) ** 2); if (s > bestScore) { bestScore = s; bestBpm = bpm; } }
  if (bestBpm < 92) bestBpm *= 2;                                                         // slow counts and double-time counts sound the same; pick the finer grid
  // ---- a perfectly steady grid, fitted over the whole song (true of nearly all electronic and pop music)
  const kickish = new Float32Array(frames); for (let i = 0; i < frames; i++) kickish[i] = Math.max(0, flux[0][i] * 1.4 + flux[1][i] * .6 + flux[2][i] * .4 - local[i] * .5);
  const comb = (period, phase) => { let s = 0, c = 0; for (let p = phase; p < frames - 2; p += period) { const i = p | 0, u = p - i; s += Math.max(kickish[i] * (1 - u) + kickish[i + 1] * u, 0); c++; } return s / Math.max(c, 1); };
  const fit = (c0, span, step) => { let b = { s: -1 }; for (let bpm = c0 - span; bpm <= c0 + span; bpm += step) { const p = FPS * 60 / bpm; for (let ph = 0; ph < p; ph += 1) { const s = comb(p, ph); if (s > b.s) b = { s, bpm, ph, p }; } } return b; };
  let g = fit(bestBpm, 1.5, .06); await tick(.9); g = fit(g.bpm, .06, .005); if (Math.abs(g.bpm - Math.round(g.bpm)) < .035) { const r = fit(Math.round(g.bpm), 0, 1); if (r.s > g.s * .97) g = r; }
  { let b = g; for (let ph = g.ph - 1.5; ph <= g.ph + 1.5; ph += .1) { const s = comb(g.p, ph); if (s > b.s) b = { ...g, s, ph }; } g = b; }
  // ---- songs that speed up and slow down: follow the beat instead (dynamic programming)
  await tick(.93); const P = g.p, score = new Float32Array(frames), back = new Int32Array(frames).fill(-1);
  for (let i = 0; i < frames; i++) { let b = 0, bi = -1; for (let j = Math.max(0, Math.round(i - 1.35 * P)); j <= i - .7 * P; j++) { const r = Math.log((i - j) / P), s = score[j] - 60 * r * r; if (s > b) { b = s; bi = j; } } score[i] = kickish[i] + .92 * b; back[i] = bi; }
  let e = frames - 1; for (let i = Math.max(0, Math.round(frames - 1.2 * P)); i < frames; i++) if (score[i] > score[e]) e = i;
  const dp = []; for (let i = e; i >= 0; i = back[i]) dp.unshift(i);
  const mean = (list) => list.reduce((s, p) => s + kickish[clamp(Math.round(p), 0, frames - 1)], 0) / Math.max(list.length, 1);
  const grid = []; for (let p = g.ph; p < frames; p += P) grid.push(p);
  const steady = mean(grid) > mean(dp) * .72; let beats = steady ? grid : dp; while (beats[0] > P * .8) beats.unshift(beats[0] - P); while (beats[beats.length - 1] < frames - P * .5) beats.push(beats[beats.length - 1] + P);
  beats = beats.map(b => (b + LAT) * HOP / RATE);
  const period = P * HOP / RATE;
  const beatAt = t => { let a = 0, b = beats.length - 1; if (t <= beats[0]) return (t - beats[0]) / period; if (t >= beats[b]) return b + (t - beats[b]) / period; while (b - a > 1) { const m = (a + b) >> 1; if (beats[m] <= t) a = m; else b = m; } return a + (t - beats[a]) / (beats[b] - beats[a]); };
  const timeAt = q => { const i = Math.floor(q); return i < 0 ? beats[0] + q * period : i >= beats.length - 1 ? beats[beats.length - 1] + (q - beats.length + 1) * period : beats[i] + (beats[i + 1] - beats[i]) * (q - i); };

  // ---- which beat is the "one": chords change there, and the big moments start there
  await tick(.95); const fr = t => clamp(Math.round(t * FPS - LAT), 0, frames - 1), chr = q => { const a = fr(timeAt(q)), b = Math.max(a + 1, fr(timeAt(q + 1))), v = new Float32Array(12); for (let f = a; f < b; f++) for (let c = 0; c < 12; c++) v[c] += chroma[f * 12 + c]; const n = Math.hypot(...v) || 1; return v.map(z => z / n); };
  const lowE = q => { const a = fr(timeAt(q)), b = Math.max(a + 1, fr(timeAt(q + 1))); let s = 0; for (let f = a; f < b; f++) s += energy[0][f] + energy[1][f] * .5 + energy[2][f] * .5; return s / (b - a); };
  const cs = beats.map((_, i) => chr(i)), le = beats.map((_, i) => lowE(i)), lm = percentile(le, .8) || 1, one = [0, 0, 0, 0], jump = [0, 0, 0, 0];
  for (let i = 4; i < beats.length - 4; i++) { let d = 1; for (let c = 0; c < 12; c++) d -= cs[i][c] * cs[i - 1][c]; one[i % 4] += d; const after = (le[i] + le[i + 1] + le[i + 2] + le[i + 3]) / 4, before = (le[i - 1] + le[i - 2] + le[i - 3] + le[i - 4]) / 4; jump[i % 4] += (Math.max(0, Math.abs(after - before) / lm - .12)) ** 1.5; one[i % 4] += flux[0][fr(beats[i])] * .02; }
  const so = one.reduce((a, b) => a + b, 1e-6), sj = jump.reduce((a, b) => a + b, 1e-6); let down = 0, ds = -1; for (let i = 0; i < 4; i++) { const s = one[i] / so + jump[i] / sj; if (s > ds) { ds = s; down = i; } }
  const bar0 = down - 4 * Math.ceil(down / 4), bars = Math.max(1, Math.ceil((beats.length - bar0) / 4));

  // ---- notes: peaks in the onset curve, snapped to the nearest quarter-beat when they're close
  const notes = [], r = Math.round(FPS * .035), floor = percentile(clean, .9) * .3; let lastF = -99;
  for (let i = 2; i < frames - 2; i++) { const v = clean[i]; if (v < floor) continue; let top = true; for (let j = Math.max(0, i - r); j <= Math.min(frames - 1, i + r); j++) if (clean[j] > v || (clean[j] === v && j < i)) { top = false; break; } if (!top || i - lastF < r) continue; lastF = i;
    const t0 = (i + LAT) * HOP / RATE, q = beatAt(t0), qs = Math.round(q * 4) / 4, ts = timeAt(qs), snapped = Math.abs(ts - t0) < .042, f2 = clamp(i + 3, 0, frames - 1);
    let len = 0; for (let j = f2; j < Math.min(frames, f2 + FPS * 3); j++) { if (Math.abs(pitch[j] - pitch[f2]) < .8 && tone[j] > .1) len = j - f2; else if (j - f2 - len > 6) break; }
    const n = { t: snapped ? ts : t0, q: snapped ? qs : q, s: v, low: flux[0][i], mid: flux[1][i], high: flux[2][i], pitch: pitch[f2], hold: len / FPS }; const p = notes[notes.length - 1]; if (p && Math.abs(p.t - n.t) < .03) { if (n.s > p.s) notes[notes.length - 1] = n; } else notes.push(n); }
  const sTop = percentile(notes.map(n => n.s), .95) || 1; for (const n of notes) n.s = Math.min(1, n.s / sTop);

  // ---- loudness over time, and sections cut on four-bar lines
  const loud = new Float32Array(frames); for (let i = 0; i < frames; i++) loud[i] = Math.sqrt(energy[0][i] * 1.3 + energy[1][i] + energy[2][i] * 1.2); const lo = percentile(loud, .04), hi = percentile(loud, .97), norm = a => { const l = percentile(a, .04), h = percentile(a, .97); return a.map(v => clamp((v - l) / (h - l + 1e-6), 0, 1.2)); };
  const level = smooth(loud.map(v => clamp((v - lo) / (hi - lo + 1e-6), 0, 1.1)), Math.round(FPS * .5)), pulse = [0, 1, 2].map(k => smooth(norm(energy[k].map(Math.sqrt)), 2));
  const barT = b => timeAt(bar0 + b * 4), avg = (a, t0, t1) => { const i0 = fr(t0), i1 = Math.max(i0 + 1, fr(t1)); let s = 0; for (let i = i0; i < i1; i++) s += a[i]; return s / (i1 - i0); };
  const feat = []; for (let b = 0; b < bars; b++) { const a = Math.max(0, barT(b)), z = Math.max(a + .1, barT(b + 1)); feat.push([avg(level, a, z) * 1.6, avg(pulse[0], a, z) * 1.5, avg(pulse[1], a, z) * .8, avg(pulse[2], a, z) * 1.1, Math.min(1.5, avg(flux[1], a, z) * 1.5)]); }
  const dist = (b, w) => { let d = 0; for (let k = 0; k < 5; k++) { let p = 0, n = 0, pc = 0, nc = 0; for (let j = 1; j <= w; j++) if (b - j >= 0) { p += feat[b - j][k]; pc++; } for (let j = 0; j < w; j++) if (b + j < bars) { n += feat[b + j][k]; nc++; } d += (p / Math.max(pc, 1) - n / Math.max(nc, 1)) ** 2; } return Math.sqrt(d); };
  const nov = feat.map((_, b) => b < 2 || b > bars - 2 ? 0 : (dist(b, 4) + dist(b, 2)) / 2), cuts = [0]; const order = nov.map((v, b) => [v * (b % 8 === 0 ? 1.35 : b % 4 === 0 ? 1.2 : 1), b]).sort((a, b) => b[0] - a[0]); for (const [v, b] of order) if (v > .3 && cuts.every(c => Math.abs(c - b) >= 4)) cuts.push(b); cuts.sort((a, b) => a - b);
  const sections = cuts.map((b, i) => { const z = cuts[i + 1] ?? bars, m = [0, 1, 2, 3, 4].map(k => { let s = 0; for (let j = b; j < z; j++) s += feat[j][k]; return s / (z - b); }); return { bar: b, bars: z - b, t: i ? barT(b) : 0, end: i + 1 < cuts.length ? barT(z) : x.length / RATE, power: m[0] / 1.6 * .45 + m[1] / 1.5 * .3 + m[3] / 1.1 * .25 }; });
  const pw = sections.map(s => s.power), pmax = Math.max(...pw), pmin = Math.min(...pw); sections.forEach((s, i) => { s.heat = pmax - pmin > .08 ? (s.power - pmin) / (pmax - pmin) : .6; });
  sections.forEach((s, i) => { const p = sections[i - 1]; s.drop = !!p && s.heat > .72 && (s.heat - p.heat > .16 || feat[s.bar][1] - feat[s.bar - 1][1] > .45); s.kind = s.drop || s.heat > .88 ? 'drop' : s.heat < .34 ? 'calm' : sections[i + 1] && sections[i + 1].heat > .72 && sections[i + 1].heat - s.heat > .16 && s.bars <= 16 ? 'build' : 'verse'; });
  // the key, so sound effects are always in tune
  const total = new Float32Array(12); for (let f = 0; f < frames; f++) for (let c = 0; c < 12; c++) total[c] += chroma[f * 12 + c]; const maj = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], min = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]; let key = { root: 0, minor: false }, ks = -1e9; const mu = total.reduce((a, b) => a + b, 0) / 12;
  for (let k = 0; k < 12; k++) for (const [pf, mn] of [[maj, false], [min, true]]) { const pm = pf.reduce((a, b) => a + b) / 12; let s = 0, n = 0; for (let c = 0; c < 12; c++) { s += (total[(c + k) % 12] - mu) * (pf[c] - pm); n += (pf[c] - pm) ** 2; } s /= Math.sqrt(n); if (s > ks) { ks = s; key = { root: k, minor: mn }; } }
  await tick(1);
  return { duration: x.length / RATE, bpm: 60 / period, steady, beats, bar0, bars, notes, sections, level, pulse, key, beatAt, timeAt, barT, levelAt: t => at(level, t - LAT / FPS), pulseAt: (k, t) => at(pulse[k], t - LAT / FPS) };
}
