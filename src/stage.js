// Everything along the track: bubbles, hoops, ribbons, glass, licorice, and scenery that moves with the music.
import * as THREE from 'three';
import { Pool, U, LIGHT, col, turn } from './look.js';
import { wrap, stick, smin, ball } from './surface.js';
import { frameAt, newFrame, DS } from './path.js';
import { ribbonAt } from './map.js';
import { clamp, lerp, rng, smooth } from './util.js';
import { WIDTH } from './track.js';

const SPEC = ['#ff2e8a', '#ff5fc4', '#d07bff', '#8f8dff', '#43c8ff', '#35f0d8', '#a6f56a', '#ffe14d'].map(col), WHITE = col('#ffffff'), INK = col('#140820'), RED = col('#ff1f5a');
export const pitchColor = (x, out = new THREE.Color()) => { const k = clamp((x + 7) / 14) * (SPEC.length - 1.001), i = k | 0; return out.copy(SPEC[i]).lerp(SPEC[i + 1], k - i); };
const roundBox = (w, h, d, r) => wrap((x, y, z) => { const a = Math.abs(x) - w + r, b = Math.abs(y) - h + r, c = Math.abs(z) - d + r; return Math.min(Math.max(a, b, c), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) - r; }, [-w - .1, -h - .1, -d - .1], [w + .1, h + .1, d + .1], Math.min(w, h, Math.max(d, .12)) / 3.2);
const far = 600, _f = newFrame(), _g = newFrame(), _q = new Array(9), _c = new THREE.Color();

export class Stage {
  constructor(scene, mirror) {
    this.scene = scene; this.mirror = mirror; const P = (g, n, o) => new Pool(g, n, scene, mirror, o), sph = new THREE.SphereGeometry(1, 24, 14);
    const stripes = 'base = mix(base, vec3(1., .07, .28), STR); glow += STR * (.55 + uKick * .8);', cane = 'float STR = smoothstep(-.08, .08, sin(vL.y * 5.5 + atan(vL.z, vL.x) * 2.) - .35);', jaw = 'float STR = smoothstep(-.06, .06, sin(vL.y * 7. + sin(vL.x * 2.4 + vL.z * 2.) * .8) - .35);';
    this.pool = {
      core: P(sph, 220), hoop: P(new THREE.TorusGeometry(1, .075, 14, 56), 70), tile: P(roundBox(.62, .8, .08, .08), 420, { transparent: true, order: 4 }), jaw: P(sph, 60, { paint: jaw + stripes }), cane: P(new THREE.CapsuleGeometry(1, 9, 8, 24).translate(0, 4.6, 0), 60, { paint: cane + stripes }),
      arch: P(new THREE.TorusGeometry(1, .035, 12, 64, Math.PI), 40, { paint: 'float st = smoothstep(-.1, .1, sin(atan(vL.y, vL.x) * 26.)); base = mix(base, vec3(1.), st * .8);' }), ring: P(new THREE.TorusGeometry(1, .022, 10, 72), 60), bar: P(roundBox(.5, .5, .5, .13).translate(0, .5, 0), 260), 
      heart: P(wrap((x, y, z) => { const a = Math.abs(x); return smin(stick(a, y, z * 1.15, [0, -.72, 0], [.42, .28, 0], .10, .46), stick(a, y, z * 1.15, [0, -.5, 0], [.1, .1, 0], .2, .4), .12); }, [-1.1, -1.1, -.6], [1.1, 1, .6], .06), 60), star: P(wrap((x, y, z) => { let d = 9; for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * Math.PI * .4; d = smin(d, stick(x, y, z * 1.1, [0, 0, 0], [Math.cos(a) * .82, Math.sin(a) * .82, 0], .36, .13), .18); } return d; }, [-1.15, -1.1, -.5], [1.15, 1.15, .5], .055), 60),
      cloud: P(wrap((x, y, z) => { let d = 9; for (const [a, b, c, r] of [[0, 0, 0, .62], [.62, -.1, .1, .46], [-.66, -.08, -.05, .5], [.25, .3, -.1, .44], [-.3, .28, .12, .42], [1.08, -.2, 0, .3], [-1.1, -.2, .05, .32]]) d = smin(d, ball(x - a, y - b, z - c, r), .16); return d; }, [-1.6, -.8, -.8], [1.6, .9, .8], .07), 70), lolly: P(new THREE.SphereGeometry(1, 32, 24).scale(1, 1, .32), 50, { paint: 'float sw = smoothstep(-.15, .15, sin(atan(vL.y, vL.x) * 3. + length(vL.xy) * 9. + uTime)); base = mix(base, vec3(1., .95, .98), sw);' }), pole: P(new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, .5, 0), 50),
      spark: P(new THREE.IcosahedronGeometry(1, 1), 900), shell: P(sph, 340, { transparent: true, order: 5 }), streak: P(new THREE.BoxGeometry(1, 1, 1), 90) };
    this.bits = []; this.ribbons = []; this.debris = [];
    // one shader for all ribbons
    this.ribU = { ...U, uFrom: { value: 0 }, uOn: { value: 0 } };
    const vs = 'attribute float aS; attribute vec3 aC; varying vec3 vN, vW, vC; varying float vS; void main() { vS = aS; vC = aC; vN = normal; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fs = `${LIGHT} varying vec3 vN, vW, vC; varying float vS; uniform float uFrom, uOn; void main() { if (vS < uFrom) discard; vec3 V = uEye - vW; float dist = length(V); V /= dist; vec3 N = normalize(vN), R = reflect(-V, N); float nv = max(dot(N, V), 0.), f = pow(1. - nv, 4.); float run = smoothstep(.55, 1., sin(vS * .55 - uTime * 9.) * .5 + .5); vec3 c = vC * (skyBase(N) + .45) * .8 + studio(R, .04) * (.14 + f) + vC * (.45 + run * .9 + uKick * .3) + vec3(1., .95, 1.) * exp(-(vS - uFrom) * .35) * uOn * 2.5; gl_FragColor = vec4(haze(c, -V, dist), 1.); }`;
    this.ribM = [THREE.FrontSide, THREE.BackSide].map(side => new THREE.ShaderMaterial({ uniforms: this.ribU, vertexShader: vs, fragmentShader: fs, side }));
    // engine trails
    const n = 46, g = new THREE.BufferGeometry(); this.trailN = n; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(n * 4 * 2), 2)); const I = []; for (let t = 0; t < 2; t++) for (let i = 0; i < n - 1; i++) { const a = t * n * 2 + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I); { const k = g.attributes.k.array; for (let t = 0; t < 2; t++) for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) { const o = (t * n * 2 + i * 2 + s) * 2; k[o] = i / (n - 1); k[o + 1] = s * 2 - 1; } }
    this.trailU = { ...U, uAmt: { value: 0 }, uTrim: { value: col('#35e6ff') } }; const tm = new THREE.ShaderMaterial({ uniforms: this.trailU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 k; varying vec2 vK; void main() { vK = k; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vK; uniform float uAmt; uniform vec3 uTrim, uA; void main() { float e = 1. - vK.y * vK.y, a = e * e * pow(1. - vK.x, 1.5) * uAmt; gl_FragColor = vec4(mix(mix(vec3(1.), uTrim, smoothstep(0., .06, vK.x)), uA, smoothstep(.05, .7, vK.x)) * a * .75, 1.); }' });
    this.trail = new THREE.Mesh(g, tm); this.trail.frustumCulled = false; this.trail.renderOrder = 7; scene.add(this.trail); this.hist = [];
  }

  setSong(song, path, map, seed) {
    this.song = song; this.path = path; this.map = map; this.bits.length = 0; this.debris.length = 0; this.hist.length = 0;
    for (const o of map.items) { o.at = path.sAt(o.t); o.done = 0; if (o.kind !== 'ribbon') pitchColor(o.x, o.color = new THREE.Color()); else o.color = pitchColor(o.pts[0].x, new THREE.Color()); if (o.kind === 'glass') o.tiles = null; }
    for (const r of this.ribbons) { r.a.removeFromParent(); r.b.removeFromParent(); r.a.geometry.dispose(); r.b.geometry.dispose(); } this.ribbons = map.items.filter(o => o.kind === 'ribbon').map(o => this.makeRibbon(o));
    this.dress(song, path, rng(seed + 5));
  }
  // draw one of everything where nobody can see it, so nothing has to be prepared mid-song
  warm(render) { const f = newFrame(); for (const k in this.pool) { const p = this.pool[k]; p.begin(); p.add(f, 0, -500, 0, null, 1, 1, 1, WHITE, 1); p.end(); } for (const r of this.ribbons) r.a.visible = r.b.visible = true; this.trail.visible = true; render(); for (const r of this.ribbons) r.a.visible = r.b.visible = false; }
  reset() { for (const o of this.map.items) { o.done = 0; o.armed = undefined; o.tiles = null; o.next = 0; o.held = 0; o.on = false; o.lost = false; } this.bits.length = 0; this.debris.length = 0; this.hist.length = 0; }
  makeRibbon(o) {
    const s0 = this.path.sAt(o.t), s1 = this.path.sAt(o.end), n = Math.max(6, Math.ceil((s1 - s0) / 1.6)), J = 10, out = [1, -1].map(flip => { const P = [], N = [], S = [], C = [], I = [], c1 = new THREE.Color();
      for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n), t = this.path.tAt(s), p = ribbonAt(o, t); frameAt(this.path, s, _f); pitchColor(p.x, c1); const cap = Math.sqrt(clamp(Math.min(i, n - i) / 2.2, .02, 1)), rx = .72 * cap, ry = .26 * cap; for (let j = 0; j < J; j++) { const a = j / J * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a), l = Math.hypot(cx / rx, cy / ry); for (let c = 0; c < 3; c++) { P.push(_f.p[c] + _f.r[c] * (p.x + cx * rx) + _f.u[c] * (p.y + cy * ry) * flip); N.push(_f.r[c] * cx / rx / l + _f.u[c] * cy / ry / l * flip); } S.push(s); C.push(c1.r, c1.g, c1.b); if (i < n) { const a0 = i * J + j, b0 = i * J + (j + 1) % J; I.push(a0, b0, a0 + J, b0, b0 + J, a0 + J); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const m = new THREE.Mesh(g, this.ribM[flip > 0 ? 0 : 1]); m.frustumCulled = false; m.visible = false; (flip > 0 ? this.scene : this.mirror).add(m); return m; });
    return { o, a: out[0], b: out[1], s0, s1 };
  }

  // ---------- scenery
  dress(song, path, R) {
    const D = this.props = [], bar = path.bar, add = (t, kind, x, y, size, color, extra = {}) => { const s = path.sAt(t); if (s > 120 || kind === 'cloud' || kind === 'bub') D.push({ s, kind, x, y, size, color: _c.copy(color).clone(), spin: R() * 6.28, rate: (R() - .5) * 1.2, ...extra }); }, pick = () => SPEC[(R() * SPEC.length) | 0], sideX = (a, b) => (R() < .5 ? -1 : 1) * lerp(a, b, R());
    let k = 0; for (const sec of song.sections) { k++; const n = Math.max(1, Math.round((sec.end - sec.t) / bar)), step = (sec.end - sec.t) / n, look = sec.kind === 'drop' ? ['tunnel', 'city'][k % 2] : sec.kind === 'calm' ? 'clouds' : sec.kind === 'build' ? 'rings' : ['lollies', 'arches'][k % 2];
      for (let b = 0; b < n; b++) { const t = sec.t + b * step, beat = step / 4;
        for (let j = 0; j < 2; j++) add(t + R() * step, R() < .5 ? 'heart' : 'star', sideX(18, 46), 4 + R() * 26, 1.6 + R() * 2.4, pick(), { chrome: R() < .3 });
        for (let j = 0; j < 3; j++) add(t + R() * step, 'bub', sideX(14, 60), -8 + R() * 38, 1 + R() * R() * 6, WHITE);
        if (look === 'clouds' || sec.heat < .4) for (let j = 0; j < 4; j++) add(t + R() * step, 'cloud', sideX(20, 64), -14 + R() * 30, 5 + R() * 8, R() < .5 ? col('#ffd6ee') : col('#d9e4ff'));
        if (look === 'arches') { add(t, 'arch', 0, -.4, 13, SPEC[(b * 2 + k) % 8]); if (b % 2) for (const q of [-1, 1]) add(t + step / 2, 'lolly', q * 15, 0, 2.4, pick()); }
        if (look === 'lollies') for (const q of [-1, 1]) for (let j = 0; j < 2; j++) add(t + (j + (q > 0 ? .25 : 0)) * step / 2, 'lolly', q * (14 + R() * 5), 0, 1.8 + R() * 1.6, SPEC[(b + j * 3 + (q > 0 ? 4 : 0)) % 8]);
        if (look === 'rings') { const m = b >= n / 2 ? 4 : 2; for (let j = 0; j < m; j++) add(t + j * step / m, 'ring', 0, 3, lerp(17, 12.5, b / n), SPEC[(b + j) % 8], { build: b / n }); }
        if (look === 'tunnel') { for (let j = 0; j < 4; j++) add(t + j * beat, 'ring', 0, 2.5, 14, SPEC[(b * 4 + j) % 8], { beat: 1 }); }
        if (look === 'city') { add(t, 'arch', 0, -.4, 13, SPEC[(b * 3) % 8]); }
        if (sec.heat > .6) for (const q of [-1, 1]) for (let j = 0; j < 6; j++) add(t + (j + .5) / 6 * step, 'bar', q * (look === 'tunnel' ? 19 : 14.5 + (j % 2) * 3.2), -1, 2.3, SPEC[(j + b + (q > 0 ? 4 : 0)) % 8], { band: j % 3, q });
      } }
    D.sort((a, b) => a.s - b.s); this.p0 = 0;
  }

  burst(s, x, y, color, n, power = 1, size = 1, vs = 0) { for (let i = 0; i < n && this.bits.length < 850; i++) { const a = Math.random() * 6.283, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), v = (5 + Math.random() * 13) * power; this.bits.push({ s, x, y, vx: Math.cos(a) * r * v, vy: Math.sin(a) * r * v + 3 * power, vs: vs + z * v, life: 0, max: .45 + Math.random() * .55, size: (.07 + Math.random() * .13) * size, color, glow: 1.4 }); } }
  smash(o, x, y, vs) { this.tilesOf(o); for (const t of o.tiles) { const d = Math.hypot(t.x - x, t.y - y), k = 26 / (1 + d * .45); this.debris.push({ s: o.at, x: t.x, y: t.y, vx: (t.x - x) / (d + .4) * k + (Math.random() - .5) * 7, vy: (t.y - y) / (d + .4) * k + Math.random() * 8, vs: vs * (.35 + Math.random() * .75), a: 0, b: 0, c: 0, ra: (Math.random() - .5) * 14, rb: (Math.random() - .5) * 14, rc: (Math.random() - .5) * 9, life: 0, max: 1.4 + Math.random(), color: t.color }); } o.done = 1; }
  tilesOf(o) { if (o.tiles) return; o.tiles = []; for (let i = 0; i < 14; i++) for (let j = 0; j < 5; j++) o.tiles.push({ x: (i - 6.5) * 1.34, y: 1 + j * 1.72, color: pitchColor((i - 6.5) * 1.05 + j * .3, new THREE.Color()) }); }

  // s: where the ship is, t: song time, grow: 0..1 how much of the world is inflated (menu -> flight)
  update(s, t, dt, o) {
    const { pool, path, song } = this, p = pool, time = U.uTime.value, kick = U.uKick.value, grow = o.grow ?? 1; for (const k in p) p[k].begin();
    const zoom = d => (1 - smooth(far - 110, far - 20, d)) * grow, shown = i => i.at > s - 14 && i.at < s + far;
    // --- props
    const D = this.props; while (this.p0 > 0 && D[this.p0 - 1].s > s - 40) this.p0--; while (this.p0 < D.length && D[this.p0].s < s - 40) this.p0++;
    let hi = this.p0; while (hi < D.length && D[hi].s < s + far) hi++;
    for (let i = hi - 1; i >= this.p0; i--) { const d = D[i], z = zoom(d.s - s); if (z < .01) continue; frameAt(path, d.s, _f); const k = d.size * z, a = d.spin + time * d.rate;
      if (d.kind === 'heart' || d.kind === 'star') { const q = turn(Math.sin(a) * .25, a * .7, 0, _q), b = k * (1 + kick * .10); p[d.kind].add(_f, d.x, d.y + Math.sin(a * 2) * .8, 0, q, b, b, b, d.color, 1, d.chrome ? 0 : .12, d.chrome ? .9 : .1, .05); }
      else if (d.kind === 'bub') { const b = k * (1 + Math.sin(a * 3) * .03); p.shell.add(_f, d.x, d.y + Math.sin(a) * 1.5, 0, null, b, k * 2 - b, b, d.color, .9, 0, 0, .02, 1); }
      else if (d.kind === 'cloud') p.cloud.add(_f, d.x, d.y, 0, turn(0, d.spin, 0, _q), k, k * .8, k, d.color, 1, .10, 0, .9);
      else if (d.kind === 'arch') { const b = k * (1 + kick * .025); p.arch.add(_f, 0, d.y, 0, null, b, b, b * 1.4, d.color, 1, .35 + kick * .9, .2, .05); }
      else if (d.kind === 'ring') { const near = d.beat ? 1.1 + 1.6 * Math.exp(-Math.abs(d.s - s) * .02) * kick : .6 + d.build * 1.2 + kick * .8; p.ring.add(_f, 0, d.y, 0, turn(0, 0, time * .3, _q), k, k, k * 1.6, d.color, 1, near, .2, .05); }
      else if (d.kind === 'lolly') { p.pole.add(_f, d.x, -2, 0, null, .16 * z, (5.6 + d.size) * z, .16 * z, WHITE, 1, .1, .1, .1); const b = k * (1 + kick * .08); p.lolly.add(_f, d.x, (4 + d.size) * z, 0, turn(0, Math.sin(a) * .5, 0, _q), b, b, b, d.color, 1, .18, 0, .05); }
      else if (d.kind === 'bar') { const e = song.pulseAt(d.band, t - Math.max(0, d.s - s) * .0012), h = (1.2 + 11 * Math.pow(clamp(e), 1.6)) * z; p.bar.add(_f, d.x, d.y, 0, null, k, h, k, d.color, 1, .10 + e * e * .9, .15, .05); } }
    // --- things you play
    const L = this.map.items; let i1 = L.length; while (i1 > 0 && L[i1 - 1].at > s + far) i1--;
    for (let i = i1 - 1; i >= 0; i--) { const n = L[i]; if (n.at < s - 16) { if (n.at < s - 400) break; continue; } if (n.done === 1) continue; const z = zoom(n.at - s), beat = (1 + kick * .10) * (1 + clamp((n.at - s) / 600) * 1.1); if (z < .01) continue; frameAt(path, n.at, _f); const dim = n.done === 2 ? .35 : 1;
      if (n.kind === 'note') { const b = 1.3 * z * beat, w = 1 + Math.sin(time * 5 + n.id) * .04; p.shell.add(_f, n.x, n.y, 0, null, b * w, b * (2 - w), b, WHITE, 1, .02, 0, .0, .92); const c = .74 * z * beat; p.core.add(_f, n.x, n.y, 0, null, c, c, c, n.color, 1, (.75 + kick * .7) * dim, .1, .04); }
      else if (n.kind === 'hoop') { const a = time * .8 + n.id, b = 2.55 * z * beat; p.hoop.add(_f, n.x, n.y, 0, turn(0, 0, a, _q), b, b, b * 1.5, n.color, 1, (1.0 + kick) * dim, .2, .04); p.hoop.add(_f, n.x, n.y, 0, null, b * .8, b * .8, b * .8, WHITE, 1, .5 * dim, .3, .04); const c = .5 * z; p.core.add(_f, n.x, n.y, 0, null, c, c, c, n.color, 1, .9 * dim, .1, .04); }
      else if (n.kind === 'glass') { this.tilesOf(n); const near = clamp(1 - (n.at - s) / 160), left = n.t - t; if (o.next === n && left < 1.5 && left > -.12) { const b = lerp(2.4, 9.5, clamp(left / 1.5)); p.hoop.add(_f, o.shipX || 0, o.shipY || 3, -1.5, null, b, b, b, WHITE, 1, 1.2 + 2 * clamp(1 - left * 2), 0, .1); p.hoop.add(_f, o.shipX || 0, o.shipY || 3, -1.5, null, 2.4, 2.4, 2.4, SPEC[7], 1, 1.4, 0, .1); } for (const q of n.tiles) p.tile.add(_f, q.x, q.y, 0, null, z, z, z, q.color, .42 + .3 * near, .30 + .8 * near * (.4 + .6 * Math.sin(time * 16) ** 2) + kick * .3, .1, .02, .35); }
      else if (n.kind === 'block') { if (n.type === 'ball') { const b = n.r * z; p.jaw.add(_f, n.x, n.y, 0, turn(0, time * 1.5 + n.id, .5, _q), b, b, b, INK, 1, 0, .1, .04); } else p.cane.add(_f, n.x, 0, 0, null, n.r * z, z, n.r * z, INK, 1, 0, .1, .04); } }
    for (const r of this.ribbons) { const v = grow > .98 && r.s1 > s - 6 && r.s0 < s + far - 60; r.a.visible = r.b.visible = v && !r.o.lost; } this.ribU.uFrom.value = s; this.ribU.uOn.value = o.onRibbon ? 1 : 0;
    // --- sparks and glass
    for (let i = this.bits.length - 1; i >= 0; i--) { const b = this.bits[i]; b.life += dt; if (b.life > b.max || b.s < s - 20) { this.bits[i] = this.bits[this.bits.length - 1]; this.bits.pop(); continue; } b.vy -= 16 * dt; const dr = Math.exp(-1.6 * dt); b.vx *= dr; b.vy *= dr; b.s += b.vs * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y < .1 && Math.abs(b.x) < WIDTH) { b.y = .1; b.vy = Math.abs(b.vy) * .55; } frameAt(path, b.s, _f); const k = b.size * (1 - (b.life / b.max) ** 2); p.spark.add(_f, b.x, b.y, 0, null, k, k, k, b.color, 1, b.glow, 0, .1); }
    for (let i = this.debris.length - 1; i >= 0; i--) { const b = this.debris[i]; b.life += dt; if (b.life > b.max || b.s < s - 24) { this.debris[i] = this.debris[this.debris.length - 1]; this.debris.pop(); continue; } b.vy -= 13 * dt; b.s += b.vs * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y < .4 && Math.abs(b.x) < WIDTH) { b.y = .4; b.vy = Math.abs(b.vy) * .5; } b.a += b.ra * dt; b.b += b.rb * dt; b.c += b.rc * dt; frameAt(path, b.s, _f); const k = 1 - (b.life / b.max) ** 3; p.tile.add(_f, b.x, b.y, 0, turn(b.a, b.b, b.c, _q), k, k, k, b.color, .8, .5, .1, .02, .3); }
    // --- streaks of light when it's fast
    const rush = clamp((o.speed - 60) / 60); if (rush > .02) for (let i = 0; i < 80; i++) { const h = Math.sin(i * 127.1) * 43758.5453, a = (h - Math.floor(h)) * 6.283, h2 = Math.sin(i * 311.7) * 9631.17, q = h2 - Math.floor(h2), span = 260, z = ((i * 37.7 - s * 1.6) % span + span) % span - 20, r = 13 + q * 22, x = Math.cos(a) * r, y = 3 + Math.sin(a) * r * .8; if (y < 0 && Math.abs(x) < WIDTH + 1) continue; frameAt(path, s + z, _f); p.streak.add(_f, x, y, 0, null, .035, .035, 5 + rush * 14, i % 3 ? WHITE : SPEC[i % 8], 1, 1.6 * rush * smooth(230, 120, z), 0, .5); }
    for (const k in p) p[k].end();
  }

  // engine trails, drawn from where the ship has been
  trails(points, amt, eye, trim) {
    this.trailU.uAmt.value = amt; this.trailU.uTrim.value.copy(trim); this.hist.unshift(points); if (this.hist.length > this.trailN) this.hist.pop(); const P = this.trail.geometry.attributes.position.array, H = this.hist, v = new THREE.Vector3(), d = new THREE.Vector3(), e = new THREE.Vector3();
    for (let t = 0; t < 2; t++) for (let i = 0; i < this.trailN; i++) { const a = H[Math.min(i, H.length - 1)][t], b = H[Math.min(i + 1, H.length - 1)][t], w = .13 * (1 - i / this.trailN * .7); d.subVectors(a, b); if (d.lengthSq() < 1e-8) d.set(0, 0, 1); e.subVectors(eye, a); v.crossVectors(d, e).normalize().multiplyScalar(w); const o = (t * this.trailN * 2 + i * 2) * 3; P[o] = a.x + v.x; P[o + 1] = a.y + v.y; P[o + 2] = a.z + v.z; P[o + 3] = a.x - v.x; P[o + 4] = a.y - v.y; P[o + 5] = a.z - v.z; }
    this.trail.geometry.attributes.position.needsUpdate = true; this.trail.visible = amt > .01;
  }
}
