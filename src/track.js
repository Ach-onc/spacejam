// The road: a black mirror that's always wet. Things near it are drawn a second time upside-down into `mirror`, and the road shows that picture, rippled and blurred.
import * as THREE from 'three';
import { U, LIGHT } from './look.js';
import { DS } from './path.js';
import { clamp } from './util.js';
export const WIDTH = 9.6; const ROWS = 340, BACK = 24, SEG = 10, RAIL = .34, COLS = 9;
export class Track {
  constructor(scene, mirror) {
    this.pulse = { value: 0 }; this.ship = { value: new THREE.Vector4() }; this.beat = { value: 0 }; this.res = { value: new THREE.Vector2(1, 1) }; this.mir = { value: null }; this.rich = { value: 1 }; this.sweep = { value: -999 }; this.hurt = { value: 0 };
    const uniforms = { ...U, uShip: this.ship, uBeat: this.beat, uRes: this.res, uMirror: this.mir, uRich: this.rich, uSweep: this.sweep, uHurt: this.hurt };
    const vs = 'attribute vec4 aInfo; attribute vec3 aRight; varying vec3 vW, vN, vR; varying vec4 vI; void main() { vW = position; vN = normal; vR = aRight; vI = aInfo; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
    const top = `${LIGHT} varying vec3 vW, vN, vR; varying vec4 vI; uniform vec4 uShip; uniform float uBeat, uRich, uSweep, uHurt; uniform vec2 uRes; uniform sampler2D uMirror;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
      float line(float d, float w) { float a = fwidth(d) * 1.2; return smoothstep(w + a, w - a * .2, abs(d)) * clamp(w / max(a, 1e-5) * 1.4, 0., 1.); }
      void main() { vec3 V = uEye - vW; float dist = length(V); V /= dist; vec3 N = normalize(vN); bool under = dot(N, V) < 0.; float x = vI.x, s = vI.w, q = vI.y, lev = vI.z;
        if (under) { vec3 R = reflect(-V, -N); float f = pow(1. - abs(dot(N, V)), 4.); float st = smoothstep(-.03, .03, sin(s * .39 + abs(x) * .9)); vec3 b = mix(uA, uMid, st) * .55; gl_FragColor = vec4(haze(b * (skyBase(-N) + .35) + studio(R, .12) * (.08 + f), -V, dist), 1.); return; }
        // ripples: tiny, longer along the direction of travel
        vec2 p = vec2(x * .8, s * .22); float e = .12, n0 = noise(p) + .5 * noise(p * 2.7 + 9.), nx = noise(p + vec2(e, 0)) + .5 * noise((p + vec2(e, 0)) * 2.7 + 9.), ny = noise(p + vec2(0, e)) + .5 * noise((p + vec2(0, e)) * 2.7 + 9.); vec2 g = vec2(nx - n0, ny - n0) / e;
        float calm = 1. / (1. + dist * .02), wake = exp(-pow((x - uShip.x) * .9, 2.)) * smoothstep(1., -2., s - uShip.w) * exp((s - uShip.w) * .035) * uShip.z; g += vec2(sin(s * 1.6 - uTime * 22.), cos(s * 2.1 - uTime * 17. + x)) * wake * 2.2;
        vec3 n = normalize(N + (vR * g.x + cross(N, vR) * g.y) * .016 * calm); float nv = max(dot(n, V), .0), F = .16 + .84 * pow(1. - nv, 3.2);
        vec2 uv = gl_FragCoord.xy / uRes + g * vec2(.0055, .009) * calm; vec4 m = vec4(0.); float jit = hash(gl_FragCoord.xy); 
        if (uRich > .5) { for (int i = 0; i < 5; i++) { float k = (float(i) + jit) / 5. - .5; m += textureLod(uMirror, uv + vec2(k * .002, k * .022), .8 + abs(k) * 2.2); } m /= 5.; } else m = textureLod(uMirror, uv, 1.);
        vec3 sky = roadLight(reflect(-V, n), .10) * mix(1., .55, smoothstep(25., 150., dist)), c = m.rgb + sky * (1. - clamp(m.a, 0., 1.)); c = c * F * vec3(1.0, .95, 1.02); vec3 body = mix(uLow, uTop, .5) * .10; c += body;
        // paint: lanes, beat lines, bar lines
        float near = smoothstep(uFar * .8, 40., dist), bl = line((fract(q + .5) - .5), .005), bar = line(fract(q / 4. + .5) - .5, .0016); float fl = exp(-fract(uBeat) * 4.) * uKick;
        float inner = smoothstep(${WIDTH.toFixed(1)}, 8.2, abs(x)); c += mix(uB, uA, .5 + .5 * sin(q * .39)) * bl * (.35 + .5 * lev) * inner * near; c += vec3(1., .9, 1.) * bar * .75 * inner * near;
        float lanes = line(abs(abs(x) - 3.2), .03) + line(x, .03) * .0; c += uB * lanes * .22 * near * step(.45, fract(s * .08));
        // the song itself runs down both edges: brighter where it's louder, so you can see it coming
        float ed = smoothstep(2.6, 0., ${WIDTH.toFixed(1)} - abs(x)); vec3 ec = x < 0. ? uB : uA; c += ec * ed * ed * (.08 + 1.0 * lev * lev + fl * .5) * near;
        // a glow under the ship, and rings that run out when you hit something
        float sh = length(vec2((x - uShip.x) * .8, (s - uShip.w) * .45)); c += uB * exp(-sh * sh * .5) * .35 * uShip.z; float sw = s - uSweep; c += mix(uC, vec3(1.), .5) * exp(-sw * sw * .02) * step(-900., uSweep) * .8; c = mix(c, c * vec3(1.6, .35, .5), uHurt * .6);
        gl_FragColor = vec4(haze(c, -V, dist), 1.); }`;
    this.road = this.mesh(COLS, uniforms, vs, top, THREE.DoubleSide); scene.add(this.road);
    const rail = `${LIGHT} varying vec3 vW, vN, vR; varying vec4 vI; uniform float uBeat; void main() { vec3 V = uEye - vW; float dist = length(V); V /= dist; vec3 N = normalize(vN), R = reflect(-V, N); float f = pow(1. - max(dot(N, V), 0.), 5.); vec3 b = vI.x < 0. ? uB : uA; float tw = smoothstep(-.1, .1, sin(vI.w * .9 + vI.x * 0.)); b = mix(b, vec3(1.), tw * .55 * step(.0, 1.)); vec3 c = b * (skyBase(N) + .5) * .6 + studio(R, .05) * (.12 + f) + b * (.2 + .75 * vI.z * vI.z + uKick * .3); gl_FragColor = vec4(haze(c, -V, dist), 1.); }`;
    this.rails = this.mesh(SEG * 2, uniforms, vs, rail, THREE.FrontSide, true); scene.add(this.rails); this.twin = this.mesh(SEG * 2, uniforms, vs, rail, THREE.BackSide, true); mirror.add(this.twin); this.from = null;
  }
  mesh(cols, uniforms, vertexShader, fragmentShader, side, tubes) {
    const g = new THREE.BufferGeometry(), n = ROWS * cols, I = []; for (const [k, s] of [['position', 3], ['normal', 3], ['aRight', 3], ['aInfo', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < ROWS - 1; i++) { const a = i * cols, b = a + cols; if (!tubes) for (let j = 0; j < cols - 1; j++) I.push(a + j, a + j + 1, b + j, a + j + 1, b + j + 1, b + j); else for (let t = 0; t < 2; t++) for (let j = 0; j < SEG; j++) { const p = t * SEG + j, q = t * SEG + (j + 1) % SEG; I.push(a + p, a + q, b + p, a + q, b + q, b + p); } }
    g.setIndex(I); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side })); m.frustumCulled = false; return m;
  }
  setSong(song, path) { this.q = new Float32Array(path.count); this.lev = new Float32Array(path.count); for (let i = 0; i < path.count; i++) { const t = path.time[i]; this.q[i] = song.beatAt(t) - song.bar0; const rest = i <= path.i0 ? 0 : clamp((t + 3) / 2); this.lev[i] = song.levelAt(Math.max(0, t)) * rest * .75 + Math.min(1, song.pulseAt(0, Math.max(0, t))) * .3 * rest; } for (let i = 0; i <= path.i0 + 12; i++) this.q[i] = this.q[path.i0 + 12] - (path.i0 + 12 - i) * .09; { const e = Math.min(path.count - 1, path.i0 + Math.floor(path.sAt(song.duration - 1.6) / DS)); for (let i = e + 1; i < path.count; i++) this.q[i] = this.q[e] + (i - e) * .09; } this.from = null; }
  update(path, s, force) {
    const first = clamp(Math.floor(s / DS) + path.i0 - BACK, 0, path.count - ROWS - 1); if (first === this.from && !force) return; this.from = first;
    const a = k => this.road.geometry.attributes[k].array, P = a('position'), N = a('normal'), X = a('aRight'), J = a('aInfo'), p = path.P, r = path.X, u = path.U; let v = 0;
    for (let i = 0; i < ROWS; i++) { const k = (first + i) * 3, sd = (first + i - path.i0) * DS, q = this.q[first + i], l = this.lev[first + i]; for (let j = 0; j < COLS; j++) { const w = (j / (COLS - 1) * 2 - 1) * WIDTH; for (let c = 0; c < 3; c++) { P[v * 3 + c] = p[k + c] + r[k + c] * w; N[v * 3 + c] = u[k + c]; X[v * 3 + c] = r[k + c]; } J[v * 4] = w; J[v * 4 + 1] = q; J[v * 4 + 2] = l; J[v * 4 + 3] = sd; v++; } }
    for (const [m, flip] of [[this.rails, 1], [this.twin, -1]]) { const b = n => m.geometry.attributes[n].array, P = b('position'), N = b('normal'), J = b('aInfo'); let v = 0; for (let i = 0; i < ROWS; i++) { const k = (first + i) * 3, sd = (first + i - path.i0) * DS, l = this.lev[first + i]; for (const w of [-WIDTH, WIDTH]) for (let j = 0; j < SEG; j++) { const an = j / SEG * Math.PI * 2, cx = Math.cos(an), cy = Math.sin(an) * flip; for (let c = 0; c < 3; c++) { const n = r[k + c] * cx + u[k + c] * cy; N[v * 3 + c] = n; P[v * 3 + c] = p[k + c] + r[k + c] * (w + Math.sign(w) * .1) + u[k + c] * .16 * flip + n * RAIL; } J[v * 4] = w; J[v * 4 + 1] = 0; J[v * 4 + 2] = l; J[v * 4 + 3] = sd; v++; } } }
    for (const m of [this.road, this.rails, this.twin]) for (const k in m.geometry.attributes) m.geometry.attributes[k].needsUpdate = true;
  }
}
