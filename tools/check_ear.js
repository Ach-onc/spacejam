// Grade the analysis against songs whose true notes are known.
import { analyze, toMono } from '../src/analyze.js';
window.done = (async () => {
  const names = window.args.length ? window.args : ['1-bubble-theory', '2-chrome-milkshake', '3-jawbreaker'];
  await Promise.all(names.map(async name => {
    const bin = Uint8Array.from(atob(await readFile(`music/out/${name}.mp3`)), c => c.charCodeAt(0)), truth = JSON.parse(atob(await readFile(`music/out/${name}.json`)));
    const buf = await new OfflineAudioContext(2, 44100, 44100).decodeAudioData(bin.buffer), t0 = performance.now(), a = await analyze(toMono(buf)), ms = performance.now() - t0, beat = 60 / truth.bpm;
    const phase = a.beats.map(t => { const p = t / beat; return (p - Math.round(p)) * beat * 1000; }), mean = phase.reduce((x, y) => x + y) / phase.length, worst = Math.max(...phase.map(Math.abs)), q = Math.round(a.timeAt(a.bar0 + 4) / beat);
    const T = [...new Set(truth.events.map(e => e[0]))].sort((x, y) => x - y), hit = a.notes.filter(n => T.some(t => Math.abs(t - n.t) < .05)).length, strong = [...new Set(truth.events.filter(e => ['kick', 'snare', 'clap', 'chord', 'crash'].includes(e[1])).map(e => e[0]))], found = strong.filter(t => a.notes.some(n => Math.abs(t - n.t) < .05)).length;
    console.log(`${name}: ${ms.toFixed(0)} ms | bpm ${a.bpm.toFixed(2)} (true ${truth.bpm}) steady ${a.steady} | beat off by ${mean.toFixed(1)} ms, worst ${worst.toFixed(1)} | bar starts on beat ${((q % 4) + 4) % 4} (want 0) | notes real ${(hit / a.notes.length * 100).toFixed(0)}% of ${a.notes.length}, big hits found ${(found / strong.length * 100).toFixed(0)}% | key ${a.key.root}${a.key.minor ? 'm' : ''}`);
    console.log('   ' + a.sections.map(s => `${Math.round(s.t / beat / 4)}+${s.bars}:${s.kind}(${s.heat.toFixed(2)})`).join('  '));
  }));
  if (window.args.length) return;
  // awkward inputs
  const bin = Uint8Array.from(atob(await readFile('music/out/2-chrome-milkshake.mp3')), c => c.charCodeAt(0)), x = toMono(await new OfflineAudioContext(2, 44100, 44100).decodeAudioData(bin.buffer)), R = 22050;
  const y = new Float32Array(R * 90), truth = []; { let p = 0, last = -1; for (let i = 0; i < y.length; i++) { const k = p | 0; y[i] = x[k] + (x[k + 1] - x[k]) * (p - k); const b = Math.floor(p / R / (60 / 106)); if (b > last) { last = b; truth.push(i / R); } p += 1 + .06 * Math.sin(i / R / 9); } }
  const a = await analyze(y), near = truth.slice(20, -4).map(t => Math.min(...a.beats.map(b => Math.abs(b - t))) * 1000).sort((p, q) => p - q); console.log(`tempo drifting +-6%: steady ${a.steady}, typical beat error ${near[near.length >> 1].toFixed(0)} ms, 90% under ${near[near.length * .9 | 0].toFixed(0)} ms`);
  const odd = { silence: new Float32Array(R * 20), noise: new Float32Array(R * 20).map(() => Math.random() - .5), 'one second': x.slice(R * 40, R * 41), 'tone': new Float32Array(R * 10).map((_, i) => Math.sin(i * .05)) };
  for (const k in odd) { const a = await analyze(odd[k]), bad = [a.bpm, a.duration, ...a.beats, ...a.level, ...a.sections.flatMap(s => [s.t, s.end, s.heat]), ...a.notes.flatMap(n => [n.t, n.s, n.pitch])].some(v => !Number.isFinite(v)); console.log(`${k}: ${bad ? 'FAIL not finite' : 'ok'} bpm ${a.bpm.toFixed(0)}, ${a.notes.length} notes, ${a.sections.length} sections`); }
})();
