// Decides what goes where: bubbles on the notes, ribbons on the long ones, glass on the big hits, and things to dodge.
import { clamp, lerp, rng, smooth } from './util.js';
import { HALF } from './flight.js';
export const LEVELS = {
  chill: { name: 'Chill', rate: 1.9, gap: .9, move: 9, blocks: 0, mortal: false, tall: 1.6, glass: 16 },
  cruise: { name: 'Cruise', rate: 3.0, gap: .45, move: 15, blocks: .55, mortal: true, tall: 3.0, glass: 8 },
  crush: { name: 'Crush', rate: 5.2, gap: .2, move: 23, blocks: 1, mortal: true, tall: 4.4, glass: 8 },
};
export const WIN = { perfect: 1.15, good: 2.35, dashPerfect: .075, dashGood: .19 };

export function makeMap(song, level, seed) {
  const L = LEVELS[level], R = rng(seed ^ level.length * 7919), beat = 60 / song.bpm, big = song.bpm > 150 ? 2 : 1, items = [], secAt = t => song.sections.findLast(s => t >= s.t) || song.sections[0], endT = song.duration - 1.6;
  // --- glass: the first hit of every drop, then every so many bars while it's loud. Each one needs the whole hit to itself.
  const glass = []; for (const s of song.sections) { if (s.t < 3) continue; if (s.drop) glass.push(s.t); if (s.heat > .7) for (let b = L.glass * big; b < s.bars - 1; b += L.glass * big) glass.push(song.barT(s.bar + b)); }
  const G = glass.filter((t, i) => t < endT && glass.findIndex(o => Math.abs(o - t) < 1) === i).sort((a, b) => a - b), nearGlass = (t, pad) => G.some(g => Math.abs(g - t) < pad);
  // --- choose the notes that matter most, leaving room between them
  const gapAt = t => { const h = secAt(t).heat; return Math.max(L.gap * beat * .98, 1 / (L.rate * lerp(.55, 1.12, h))) * (h < .34 ? 1.1 : 1); };
  const worth = n => n.s * .8 + (Math.abs(n.q - Math.round(n.q)) < .01 ? .55 : Math.abs(n.q * 2 - Math.round(n.q * 2)) < .01 ? .28 : 0) + Math.min(n.mid, 1.5) * .3 + (((Math.round(n.q) - song.bar0) % 4 + 4) % 4 === 0 && Math.abs(n.q - Math.round(n.q)) < .01 ? .25 : 0) + (n.hold > beat ? .2 : 0);
  const picked = []; for (const n of song.notes.filter(n => n.t > .25 && n.t < endT && !nearGlass(n.t, Math.max(.24, beat * .45))).map(n => ({ ...n, w: worth(n) })).sort((a, b) => b.w - a.w)) { const g = gapAt(n.t); let ok = true; for (const p of picked) if (Math.abs(p.t - n.t) < g * .97) { ok = false; break; } if (ok) picked.push(n); }
  picked.sort((a, b) => a.t - b.t);
  // --- where: higher notes to the right, like a piano. When the tune holds still, keep drifting so your hands don't.
  let x = 0, y = 1.9, way = R() < .5 ? 1 : -1, last = 0;
  picked.forEach((n, i) => {
    const near = []; for (let j = Math.max(0, i - 9); j < Math.min(picked.length, i + 10); j++) near.push(picked[j].pitch); near.sort((a, b) => a - b); const mid = near[near.length >> 1], span = Math.max(5, near[Math.floor(near.length * .9)] - near[Math.floor(near.length * .1)]);
    let tx = clamp((n.pitch - mid) / span * 11, -7, 7); if (Math.abs(tx - x) < 1.5) { tx = x + way * (2 + R() * 2.6); }
    if (Math.abs(tx) > 6.9) { way = -Math.sign(tx); tx = clamp(tx, -6.9, 6.9) + way * R() * 2.5; }
    const s = secAt(n.t), wave = .5 + .5 * Math.sin(n.q / 8 * Math.PI * .5 + s.bar), ty = 1.7 + L.tall * wave * (s.heat < .34 ? .75 : s.heat) * (.5 + .5 * clamp(n.high + n.mid * .4)), dt = Math.max(.05, n.t - last), reach = L.move * dt + .6, dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy * 1.3), k = d > reach ? reach / d : 1;
    if (Math.sign(dx) === way && R() < .2) way = -way; x += dx * k; y += dy * k; last = n.t; items.push({ kind: 'note', t: n.t, x, y, s: n.s, pitch: n.pitch, hold: n.hold, q: n.q });
  });
  // --- long notes become ribbons you follow
  const out = []; let lastRibbon = -9;
  for (let i = 0; i < items.length; i++) { const a = items[i], b = items[i + 1], room = b ? b.t - a.t : 9, len = Math.min(Math.max(a.hold, 0), 3.2);
    const wants = len > beat * 1.1 || (secAt(a.t).heat < .5 && a.t - lastRibbon > beat * 7 && a.q % 4 === 0);
    if (wants && a.t - lastRibbon > beat * 3 && a.t > 1.5) { const end = Math.min(a.t + Math.max(len, beat * 2.5), endT, ...G.filter(g => g > a.t).map(g => g - Math.max(.45, beat * .75))); let j = i + 1; while (j < items.length && items[j].t < end - beat * .3) j++; const inside = items.slice(i + 1, j);
      if (end - a.t > beat * 1.6) { const pts = [{ t: a.t, x: a.x, y: a.y }, ...inside.filter((p, k, l) => p.t - (k ? l[k - 1].t : a.t) > beat * .7).map(p => ({ t: p.t, x: p.x, y: p.y }))]; const z = pts[pts.length - 1]; if (end - z.t > beat * .4) pts.push({ t: end, x: clamp(z.x + (pts.length > 1 ? 0 : way * Math.min(5, L.move * (end - z.t) * .5)), -6.8, 6.8), y: z.y }); out.push({ kind: 'ribbon', t: a.t, end: pts[pts.length - 1].t, pts, pitch: a.pitch, s: a.s, x: a.x, y: a.y }); lastRibbon = end; i = j - 1; continue; } }
    out.push(a); }
  // --- nothing may be out of reach: leave a breath after ribbons, and pull in anything too far from what came before
  for (let i = 1, end = -9; i < out.length; i++) { const p = out[i - 1]; if (p.kind === 'ribbon') end = p.end; if (out[i].t < end + Math.max(.2, L.gap * beat)) { out.splice(i, 1); i--; } }
  { let px = 0, py = 1.9, pt = -1; const pull = o => { const d = Math.hypot(o.x - px, o.y - py), m = (L.move + 3) * (o.t - pt) + .4; if (d > m) { o.x = px + (o.x - px) * m / d; o.y = py + (o.y - py) * m / d; } px = o.x; py = o.y; pt = o.t; }; for (const o of out) { if (o.kind === 'ribbon') { o.pts.forEach(pull); o.x = o.pts[0].x; o.y = o.pts[0].y; } else pull(o); } }
  // --- hoops on the strongest beats of loud parts
  let lastHoop = -9; for (const n of out) if (n.kind === 'note' && n.s > .5 && secAt(n.t).heat > .55 && n.t - lastHoop > beat * 7.5 * big && ((Math.round(n.q) - song.bar0) % 4 + 4) % 4 === 0 && Math.abs(n.q - Math.round(n.q)) < .01) { n.kind = 'hoop'; n.y = Math.min(Math.max(n.y, 2.4), n.y + .6); lastHoop = n.t; }
  for (const t of G) out.push({ kind: 'glass', t, x: 0, y: 3.2, s: 1, pitch: 72 });
  out.sort((a, b) => a.t - b.t);
  // the line a perfect pilot flies
  const line = []; for (const o of out) { if (o.kind === 'glass') continue; if (o.kind === 'ribbon') line.push(...o.pts); else line.push({ t: o.t, x: o.x, y: o.y }); } if (!line.length) line.push({ t: 0, x: 0, y: 2 });
  let c = 0; const lineAt = t => { if (t < line[c].t) c = 0; while (c < line.length - 2 && line[c + 1].t <= t) c++; const a = line[c], b = line[c + 1] || a; if (t <= a.t || a === b) return { x: a.x, y: a.y }; const k = smooth(0, 1, (t - a.t) / Math.max(b.t - a.t, 1e-3)); return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }; };
  // --- things to dodge: always beside the line, never on it, and not where you'd cross to reach the next note
  if (L.blocks) for (let b = 2; b < song.bars; b++) { const t0 = song.barT(b), s = secAt(t0 + .05); if (s.heat < .3) continue; for (const h of big === 2 ? [0] : [0, 2]) { const t = song.timeAt(song.bar0 + b * 4 + h + .5); if (t > endT || t < 4 || R() > L.blocks * (.35 + .6 * s.heat) || nearGlass(t, .9)) continue;
      let lo = 9, hi = -9, top = 0; for (let u = -.34; u <= .34; u += .04) { const p = lineAt(t + u); lo = Math.min(lo, p.x); hi = Math.max(hi, p.x); top = Math.max(top, p.y); } const rad = 1.15 + R() * .5, spots = [-7, -4.7, -2.4, 0, 2.4, 4.7, 7].filter(q => q < lo - rad - 1.75 || q > hi + rad + 1.75); if (!spots.length) continue;
      const many = 1 + (R() < L.blocks * .5 ? 1 : 0) + (R() < L.blocks * .3 ? 1 : 0), type = R() < .5 ? 'ball' : 'pole'; spots.sort((p, q) => Math.min(Math.abs(p - lo), Math.abs(p - hi)) - Math.min(Math.abs(q - lo), Math.abs(q - hi))); for (const q of spots.slice(0, many)) out.push({ kind: 'block', type, t, x: q, y: type === 'ball' ? rad + .1 : 0, r: type === 'ball' ? rad : .75, s: 1 }); } }
  out.sort((a, b) => a.t - b.t); out.forEach((o, i) => { o.id = i; });
  // --- the most points possible
  let count = 0; for (const o of out) { if (o.kind === 'ribbon') { o.ticks = Math.max(2, Math.round((o.end - o.t) / (beat / 2))); count += 1 + o.ticks * .25; } else if (o.kind !== 'block') count += o.kind === 'glass' ? 2 : 1; }
  return { items: out, level: L, id: level, lineAt, weight: count, beat };
}
// where a ribbon is at time t
export function ribbonAt(o, t) { const p = o.pts; let i = 0; while (i < p.length - 2 && p[i + 1].t <= t) i++; const k = smooth(p[i].t, p[i + 1].t, t); return { x: lerp(p[i].x, p[i + 1].x, k), y: lerp(p[i].y, p[i + 1].y, k) }; }
export const inside = HALF;
