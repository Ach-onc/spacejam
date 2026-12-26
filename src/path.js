// Turns a song into a track through space. Quiet parts drift and climb, drops fall off a cliff, then it loops and corkscrews.
import { clamp, lerp, smooth, blur, rng } from './util.js';
export const DS = 2, BEHIND = 160, AHEAD = 900, LEAD = 3.4, HZ = 60;

export function makePath(song, seed) {
  const R = rng(seed), total = song.duration + LEAD + 1, n = Math.ceil(total * HZ) + 2, T = i => i / HZ - LEAD;
  const sec = t => song.sections.findLast(s => t >= s.t) || song.sections[0], bar = 4 * 60 / song.bpm * (song.bpm > 150 ? 2 : 1);
  // --- speed
  let v = new Float64Array(n), yaw = new Float64Array(n), pitch = new Float64Array(n), roll = new Float64Array(n);
  for (let i = 0; i < n; i++) { const t = T(i), s = sec(Math.max(t, 0)); v[i] = 58 + 34 * s.heat + 14 * song.levelAt(Math.max(t, 0)) + (s.drop && t - s.t < bar ? 16 : 0) + clamp((song.bpm - 120) / 50, -.4, 1) * 8; }
  v = blur(v, 24); for (let i = 0; i < n; i++) { v[i] *= smooth(-LEAD + .5, -.2, T(i)); if (T(i) > song.duration - 1.2) v[i] *= lerp(1, .0, smooth(song.duration - 1.2, song.duration + .9, T(i))); }
  // --- shape, section by section
  const put = (a, t0, t1, f) => { for (let i = Math.max(0, Math.round((t0 + LEAD) * HZ)); i < Math.min(n, Math.round((t1 + LEAD) * HZ)); i++) a[i] = f((i / HZ - LEAD - t0) / (t1 - t0), a[i]); };
  const stunts = []; let side = R() < .5 ? 1 : -1;
  song.sections.forEach((s, k) => {
    const calm = s.kind === 'calm', next = song.sections[k + 1], step = bar * (calm ? 4 : 2);
    for (let t = s.t; t < s.end - .1; t += step) { side = -side; const e = Math.min(s.end, t + step), turn = side * (calm ? .10 : .17 + .15 * s.heat) * (.6 + .7 * R()), hill = (R() - .5) * (calm ? .16 : .34); put(yaw, t, e, () => turn); put(pitch, t, e, u => hill * Math.sin(u * Math.PI)); }
    if (calm) put(pitch, s.t, s.end, (u, a) => a + .06);
    if (next?.drop) { const t0 = Math.max(s.t, s.end - bar * 4); put(pitch, t0, s.end - bar * .28, (u, a) => a * (1 - u) + .55 * u * u); put(yaw, t0, s.end, (u, a) => a * (1 - u)); }     // climb...
    if (s.drop) { const d = Math.min(bar * 1.5, 3.2); put(pitch, s.t - bar * .1, s.t + d, u => -.95 * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** .7 || 0); put(yaw, s.t, s.t + d * .7, () => 0); }            // ...and fall
    // stunts on eight-bar lines inside loud parts
    if (s.heat > .7) for (let b = s.drop ? 4 : 2, j = 0; s.t + (b + 3) * bar < s.end; b += 4, j++) { const t = s.t + b * bar, loop = (j + k) % 3 === 1 && bar * 2 > 3; stunts.push({ t, dur: loop ? Math.max(bar * 2, 4.2) : bar * 1.5, kind: loop ? 'loop' : 'roll', dir: R() < .5 ? 1 : -1 }); }
  });
  put(yaw, -LEAD, bar * .5, () => 0); put(pitch, -LEAD, bar * .5, () => 0); put(yaw, song.duration - 2.5, song.duration + 9, () => 0); put(pitch, song.duration - 3.5, song.duration + 9, () => 0);
  yaw = blur(yaw, Math.round(HZ * .55)); pitch = blur(pitch, Math.round(HZ * .3)); for (let i = 0; i < n; i++) roll[i] = -yaw[i] * 1.5; roll = blur(roll, 14);
  const spin = new Float64Array(n);
  for (const q of stunts) {
    if (q.kind === 'roll') { const f = u => u * u * (3 - 2 * u) * Math.PI * 2 * q.dir; for (let i = 0; i < n; i++) { const u = (T(i) - q.t) / q.dur; if (u > 0) roll[i] += f(Math.min(1, u)); } }
    else { put(yaw, q.t, q.t + q.dur, (u, a) => a * .15 + q.dir * .13); put(pitch, q.t - .4, q.t, (u, a) => a * (1 - u)); put(pitch, q.t, q.t + q.dur, () => 0); const i0 = Math.round((q.t + LEAD) * HZ), i1 = Math.round((q.t + q.dur + LEAD) * HZ); for (let i = i0; i < n; i++) { const u = clamp((i - i0) / (i1 - i0)); spin[i] += (u - Math.sin(u * 2 * Math.PI) / (2 * Math.PI) * .55) * Math.PI * 2; } }
  }
  pitch = blur(pitch, 10); for (let i = 0; i < n; i++) pitch[i] += spin[i];
  // when the ship is crawling, don't let it turn on the spot
  for (let i = 0; i < n; i++) yaw[i] *= Math.min(1, v[i] / 50);
  // --- distance along the track for every moment
  const S = new Float64Array(n); for (let i = 1; i < n; i++) S[i] = S[i - 1] + (v[i] + v[i - 1]) / 2 / HZ;
  const sAt = t => { const x = clamp((t + LEAD) * HZ, 0, n - 1.001), i = x | 0; return S[i] + (S[i + 1] - S[i]) * (x - i); };
  const tAt = s => { if (s <= 0) return -LEAD; let a = 0, b = n - 1; if (s >= S[b]) return T(b); while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; } return T(a) + (s - S[a]) / Math.max(S[b] - S[a], 1e-6) / HZ; };
  const vAt = t => { const x = clamp((t + LEAD) * HZ, 0, n - 1.001), i = x | 0; return v[i] + (v[i + 1] - v[i]) * (x - i); };
  // --- lay down frames every DS units: position, right, up, forward
  const count = Math.ceil((S[n - 1] + BEHIND + AHEAD) / DS) + 2, P = new Float32Array(count * 3), X = new Float32Array(count * 3), U = new Float32Array(count * 3), F = new Float32Array(count * 3), time = new Float32Array(count);
  let x = 0, y = 0, z = 0, psi = 0, lastT = -LEAD; const i0 = BEHIND / DS;
  for (let i = i0; i < count; i++) {
    const s = (i - i0) * DS, t = s < S[n - 1] ? tAt(s) : T(n - 1), q = clamp((t + LEAD) * HZ, 0, n - 1.001), j = q | 0, k = q - j, th = s < S[n - 1] ? pitch[j] + (pitch[j + 1] - pitch[j]) * k : Math.round(pitch[n - 1] / 6.28318) * 6.28318, ph = s < S[n - 1] ? roll[j] + (roll[j + 1] - roll[j]) * k : Math.round(roll[n - 1] / 6.28318) * 6.28318;
    psi += (yaw[j] + (yaw[j + 1] - yaw[j]) * k) * Math.min(t - lastT, .1); lastT = t; time[i] = t;
    const ct = Math.cos(th), st = Math.sin(th), cp = Math.cos(psi), sp = Math.sin(psi), f = [sp * ct, st, -cp * ct], r = [cp, 0, sp], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], c = Math.cos(ph), d = Math.sin(ph);
    for (let a = 0; a < 3; a++) { X[i * 3 + a] = r[a] * c + u[a] * d; U[i * 3 + a] = u[a] * c - r[a] * d; F[i * 3 + a] = f[a]; }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; x += f[0] * DS; y += f[1] * DS; z += f[2] * DS;
  }
  for (let i = 0; i < i0; i++) { P[i * 3 + 2] = (i0 - i) * DS; X[i * 3] = 1; U[i * 3 + 1] = 1; F[i * 3 + 2] = -1; time[i] = -LEAD; }
  return { count, i0, P, X, U, F, time, sAt, tAt, vAt, length: S[n - 1], stunts, bar };
}

// Read the track at any distance. out = { p, r, u, f } as plain arrays.
export const newFrame = () => ({ p: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] });
export function frameAt(path, s, out) {
  const x = clamp(s / DS + path.i0, 0, path.count - 1.001), i = x | 0, k = x - i;
  for (const [a, b] of [[path.P, out.p], [path.X, out.r], [path.U, out.u], [path.F, out.f]]) for (let c = 0; c < 3; c++) b[c] = a[i * 3 + c] + (a[i * 3 + 3 + c] - a[i * 3 + c]) * k;
  return out;
}
// Slide one track into another, for browsing songs in the menu.
export function blendPath(a, b, k) {
  const n = Math.min(b.count, 700), o = { ...b, P: b.P.slice(), X: b.X.slice(), U: b.U.slice(), F: b.F.slice() };
  for (const key of ['P', 'X', 'U', 'F']) for (let i = 0; i < Math.min(n, a.count) * 3; i++) o[key][i] = a[key][i] + (b[key][i] - a[key][i]) * k;
  for (const key of ['X', 'U', 'F']) for (let i = 0; i < n; i++) { const l = Math.hypot(o[key][i * 3], o[key][i * 3 + 1], o[key][i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) o[key][i * 3 + c] /= l; }
  return o;
}
