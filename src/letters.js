// The title, as balloons.
import { wrap, stick, smin } from './surface.js';
const arc = (cx, cy, rx, ry, a, b, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
const L = {
  S: [[...arc(.5, 1.0, .36, .32, 25, 270), ...arc(.5, .38, .38, .32, 80, -155)]], P: [[[.2, .08], [.2, 1.3]], [[.2, 1.3], ...arc(.52, .95, .36, .35, 90, -90), [.2, .6]]],
  A: [[[.06, .08], [.5, 1.32], [.94, .08]], [[.27, .45], [.73, .45]]], C: [arc(.56, .7, .44, .62, 48, 312, 14)], E: [[[.88, 1.3], [.2, 1.3], [.2, .08], [.88, .08]], [[.2, .7], [.76, .7]]],
  J: [[[.42, 1.3], [.8, 1.3], [.8, .42], ...arc(.46, .42, .34, .34, 0, -165)]], M: [[[.06, .08], [.14, 1.3], [.56, .5], [.98, 1.3], [1.06, .08]]],
};
export function letter(ch) {
  const seg = []; for (const s of L[ch]) for (let i = 0; i + 1 < s.length; i++) if (Math.hypot(s[i][0] - s[i + 1][0], s[i][1] - s[i + 1][1]) > 1e-4) seg.push([[s[i][0], s[i][1], 0], [s[i + 1][0], s[i + 1][1], 0]]);
  const w = ch === 'M' ? 1.12 : 1, f = (x, y, z) => { let d = 9; const px = x + w / 2, py = y + .7; for (const [a, b] of seg) d = smin(d, stick(px, py, z * 1.05, a, b, .175), .07); return d; };
  return { geo: wrap(f, [-.95, -1.05, -.3], [.95, 1.05, .3], .036), w };
}
