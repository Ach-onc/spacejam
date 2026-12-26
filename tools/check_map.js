// A test pilot flies every song on every level: a perfect one must get everything, a clumsy human-ish one shows how hard it feels.
import { analyze, toMono } from '../src/analyze.js'; import { makePath, frameAt, newFrame } from '../src/path.js'; import { makeMap, LEVELS, WIN, ribbonAt } from '../src/map.js'; import { newShip, fly, dash } from '../src/flight.js'; import { fingerprint, rng } from '../src/util.js';
function pilot(map, song, mode, sloppy, R) {
  const s = newShip(), it = map.items; let i = 0, hit = 0, all = 0, crash = 0, glass = 0, glasses = 0, last = { x: 0, y: 2 }, off = { x: 0, y: 0 }, next = 0, ribbonOn = 0, ribbonAll = 0; const live = [];
  for (let t = -1; t < song.duration; t += 1 / 60) {
    if (sloppy && t > next) { next = t + .3 + R() * .3; const g = () => (R() + R() + R() - 1.5) * 1.1; off = { x: g() * sloppy, y: g() * sloppy * .6 }; }
    const aim = map.lineAt(t + (mode === 'point' ? .115 : .09)); aim.x += off.x; aim.y += off.y;
    if (mode === 'point') fly(s, { mode, x: aim.x, y: aim.y }, 1 / 60); else fly(s, { mode, x: Math.max(-1, Math.min(1, (aim.x - s.x) * .55)), y: Math.max(-1, Math.min(1, (aim.y - s.y) * .7)) }, 1 / 60);
    for (; i < it.length && it[i].t <= t; i++) { const o = it[i]; if (o.kind === 'block') { const dy = o.type === 'pole' ? 0 : s.y - o.y; if (Math.hypot(s.x - o.x, dy) < o.r + .75) crash++; } else if (o.kind === 'glass') { glasses++; glass++; } else { all++; if (Math.hypot(s.x - o.x, s.y - o.y) < (o.kind === 'hoop' ? 2.6 : WIN.good)) hit++; else if (!sloppy && mode === 'point' && window.args[0]) console.log('   missed', o.kind, o.t.toFixed(2), o.x.toFixed(1), o.y.toFixed(1), 'ship', s.x.toFixed(1), s.y.toFixed(1), 'before', it.slice(0, i).filter(q => q.kind !== 'block').slice(-1).map(q => q.kind + q.t.toFixed(2) + ',' + (q.end || 0).toFixed(2)).join()); if (o.kind === 'ribbon') live.push(o); } }
    for (const o of live) if (t < o.end) { const p = ribbonAt(o, t); ribbonAll++; if (Math.hypot(s.x - p.x, s.y - p.y) < WIN.good) ribbonOn++; }
  }
  return { hit: hit / Math.max(all, 1), crash, ribbon: ribbonAll ? ribbonOn / ribbonAll : 1 };
}
window.done = (async () => { let bad = 0;
  await Promise.all(['1-bubble-theory', '2-chrome-milkshake', '3-jawbreaker'].map(async name => {
    const bin = Uint8Array.from(atob(await readFile(`music/out/${name}.mp3`)), c => c.charCodeAt(0)), x = toMono(await new OfflineAudioContext(2, 44100, 44100).decodeAudioData(bin.buffer)), song = await analyze(x), seed = fingerprint(x), path = makePath(song, seed), f = newFrame(), g = newFrame();
    let bend = 0, square = 0, where = 0; for (let s = -100; s < path.length + 500; s += 2) { frameAt(path, s, f); frameAt(path, s + 2, g); const c = Math.acos(Math.min(1, f.f[0] * g.f[0] + f.f[1] * g.f[1] + f.f[2] * g.f[2])) / 2; if (c > bend) { bend = c; where = path.tAt(s); } square = Math.max(square, Math.abs(f.r[0] * f.u[0] + f.r[1] * f.u[1] + f.r[2] * f.u[2]), Math.abs(f.f[0] * f.u[0] + f.f[1] * f.u[1] + f.f[2] * f.u[2])); }
    console.log(`${name}: track ${path.length.toFixed(0)} long, tightest curve radius ${(1 / bend).toFixed(0)} at ${where.toFixed(1)}s, frame error ${square.toFixed(3)}, stunts ${path.stunts.map(s => s.kind).join(' ')}`); if (1 / bend < 22 || square > .02) { bad++; console.log('FAIL track shape'); }
    for (const l in LEVELS) { const m = makeMap(song, l, seed), k = {}; m.items.forEach(o => { k[o.kind] = (k[o.kind] || 0) + 1; }); const p = pilot(m, song, 'point', 0, rng(1)), q = pilot(m, song, 'keys', 0, rng(1)), h = pilot(m, song, 'point', 1.5, rng(2)), ok = p.hit === 1 && p.crash === 0 && p.ribbon > .99; if (!ok) bad++;
      console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${l.padEnd(7)} ${JSON.stringify(k)} | perfect mouse ${(p.hit * 100).toFixed(1)}% crashes ${p.crash} ribbon ${(p.ribbon * 100).toFixed(0)}% | perfect keys ${(q.hit * 100).toFixed(1)}% crashes ${q.crash} | sloppy human ${(h.hit * 100).toFixed(0)}% crashes ${h.crash}`); }
  })); if (bad) throw new Error(bad + ' problems'); console.log('all good');
})();
