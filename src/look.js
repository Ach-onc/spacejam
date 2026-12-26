// Colours, light and the candy material that everything is made of.
import * as THREE from 'three';
export const col = h => new THREE.Color(h);          // sRGB hex -> linear
export const PALETTES = [
  { name: 'bubblegum', top: '#1c0850', mid: '#ff4fb0', low: '#2a0640', a: '#ff2e9a', b: '#2fe6ff', c: '#ffe066' },
  { name: 'raspberry', top: '#061566', mid: '#3f9bff', low: '#12063e', a: '#ff4fd0', b: '#3dffe4', c: '#fff07a' },
  { name: 'grape', top: '#14044a', mid: '#a45cff', low: '#1d063c', a: '#ff45d0', b: '#74f2ff', c: '#ffb3f2' },
  { name: 'peach', top: '#3a0a62', mid: '#ff7a6b', low: '#3a0630', a: '#ff2f77', b: '#ffd23f', c: '#7df3ff' },
  { name: 'mint', top: '#042654', mid: '#34dcb4', low: '#06123c', a: '#ff58c4', b: '#5cffd2', c: '#fff27a' },
].map(p => ({ name: p.name, ...Object.fromEntries(['top', 'mid', 'low', 'a', 'b', 'c'].map(k => [k, col(p[k])])) }));

// uniforms every shader shares
export const U = { uTop: { value: PALETTES[0].top.clone() }, uMid: { value: PALETTES[0].mid.clone() }, uLow: { value: PALETTES[0].low.clone() }, uA: { value: PALETTES[0].a.clone() }, uB: { value: PALETTES[0].b.clone() }, uC: { value: PALETTES[0].c.clone() }, uLocal: { value: new THREE.Matrix3() }, uTime: { value: 0 }, uKick: { value: 0 }, uFar: { value: 640 }, uEye: { value: new THREE.Vector3() } };
export function tint(k, from, to) { for (const [u, n] of [['uTop', 'top'], ['uMid', 'mid'], ['uLow', 'low'], ['uA', 'a'], ['uB', 'b'], ['uC', 'c']]) U[u].value.copy(from[n]).lerp(to[n], k); }

export const LIGHT = /* glsl */`
uniform vec3 uTop, uMid, uLow, uA, uB, uC, uEye; uniform mat3 uLocal; uniform float uTime, uKick, uFar;
vec3 skyBase(vec3 d) { float h = d.y; vec3 c = mix(uLow * .7, uMid * .34, smoothstep(-.42, .0, h)); return mix(c, uTop * .62, smoothstep(-.03, .34, h)); }
float pane(vec2 p, vec2 b, float s) { vec2 q = smoothstep(b + s, b - s, abs(p)); return q.x * q.y; }
// a photo studio that travels with the ship: long softboxes above and beside, so every glossy thing always catches a clean highlight
vec3 studio(vec3 d, float r) {
  vec3 l = uLocal * d, c = skyBase(d); float s = .05 + r * .75, k = 1. / (1. + r * 1.6);
  if (l.y > 0.) { vec2 p = l.xz / (l.y + .12); c += vec3(1., .93, .98) * 4.4 * k * pane(p - vec2(.25, .1), vec2(.30, 1.25), s) + mix(uC, vec3(1.), .4) * 1.2 * k * pane(p + vec2(1.15, -.2), vec2(.10, .9), s); }
  float x = abs(l.x) + .15; vec2 q = l.yz / x; vec3 side = l.x < 0. ? uB : uA; c += side * 2.4 * k * pane(q - vec2(.28, .0), vec2(.16, 1.2), s) * smoothstep(0., .25, abs(l.x));
  c += mix(uA, uB, .5 + .5 * l.x) * .55 * exp(-abs(l.y + .02) * 9.); return c;
}
// the same light without the overhead lamps, for the road: hills would flare white otherwise
vec3 roadLight(vec3 d, float r) { vec3 l = uLocal * d, c = skyBase(d) * 1.1; float s = .05 + r * .75, x = abs(l.x) + .15; vec2 q = l.yz / x; c += (l.x < 0. ? uB : uA) * 1.9 * pane(q - vec2(.28, .0), vec2(.16, 1.2), s) * smoothstep(0., .25, abs(l.x)); c += mix(uA, uB, .5 + .5 * l.x) * .4 * exp(-abs(l.y + .02) * 9.); return c; }
vec3 rainbow(float t) { return .5 + .5 * cos(6.28318 * (t + vec3(0., .33, .67))); }
vec3 haze(vec3 c, vec3 dir, float dist) { float k = smoothstep(.35, 1., dist / uFar); return mix(c, skyBase(dir) * 1.05, k * k); }
`;

const VERT = /* glsl */`
#ifdef INST
attribute vec4 iColor; attribute vec4 iMode;
varying vec4 vCol, vMode;
#endif
varying vec3 vN, vW, vL; 
void main() {
  vL = position; vec4 p = vec4(position, 1.); vec3 n = normal;
  #ifdef INST
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n; vCol = iColor; vMode = iMode;
  #endif
  vec4 w = modelMatrix * p; vW = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */`
${LIGHT}
#ifdef INST
varying vec4 vCol, vMode;
#else
uniform vec4 uColor, uMode;
#endif
varying vec3 vN, vW, vL; uniform float uOpacity;
PAINT_DECL
void main() {
  #ifdef INST
  vec4 color = vCol, mode = vMode;
  #else
  vec4 color = uColor, mode = uMode;
  #endif
  // mode: x glow, y metal, z roughness, w film (soap-bubble colours)
  vec3 V = normalize(uEye - vW), N = normalize(vN); if (dot(N, V) < 0.) N = reflect(N, V);
  vec3 base = color.rgb; float glow = mode.x, metal = mode.y, rough = mode.z, film = mode.w, alpha = color.a * uOpacity;
  PAINT
  float nv = clamp(dot(N, V), 0., 1.), f = pow(1. - nv, 5.); vec3 R = reflect(-V, N), env = studio(R, rough);
  vec3 lN = uLocal * N; float wrapl = clamp(dot(lN, normalize(vec3(.35, .85, -.35))) * .6 + .4, 0., 1.);
  vec3 body = base * (skyBase(N) * .9 + vec3(1., .92, .97) * wrapl * .95 + .05) + base * base * pow(1. - nv, 2.) * .8 * mix(uA, uB, .5 + .5 * lN.x);   // soft light, plus light leaking through the edges like jelly
  vec3 F = mix(vec3(.085), mix(base, vec3(1.), .25), metal); F += (1. - F) * f * (1. - rough * .6);
  vec3 irid = mix(vec3(1.), rainbow(nv * 1.6 + vL.y * .25 + uTime * .05) * 1.5, film); vec3 c = body * (1. - metal) * (1. - film * .9) + env * F * irid + base * glow;
  if (film > 0.) { alpha *= mix(1., clamp(.10 + f * 1.1 + pow(1. - nv, 2.5) * .6 + dot(env * F, vec3(.5)), 0., 1.), film); c += irid * film * pow(1. - nv, 3.) * .5; }
  c = haze(c, -V, distance(uEye, vW)); gl_FragColor = vec4(c, alpha);
}`;
const make = (defs, o = {}) => new THREE.ShaderMaterial({ defines: defs, uniforms: { ...U, uOpacity: { value: o.opacity ?? 1 }, uColor: { value: new THREE.Vector4(1, 1, 1, 1) }, uMode: { value: new THREE.Vector4(0, 0, .1, 0) }, ...(o.uniforms || {}) }, vertexShader: VERT, fragmentShader: FRAG.replace('PAINT_DECL', o.decl || '').replace('PAINT', o.paint || ''), transparent: !!o.transparent, depthWrite: !o.transparent, side: o.side ?? THREE.FrontSide, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending });
export function candy({ color = '#ff5fb8', glow = 0, metal = 0, rough = .08, film = 0, ...o } = {}) { const m = make({}, o), c = col(color); m.uniforms.uColor.value.set(c.r, c.g, c.b, o.alpha ?? 1); m.uniforms.uMode.value.set(glow, metal, rough, film); return m; }

// Many copies of one shape, each with its own place and colour, and a twin upside-down under the track for the reflection.
export class Pool {
  constructor(geo, max, scene, mirror, o = {}) {
    this.max = max; this.n = 0; const g = geo.clone(), one = side => { const m = new THREE.InstancedMesh(g, make({ INST: 1 }, { ...o, side }), max); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.renderOrder = o.order || 0; return m; };
    this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); this.m = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iColor', this.c); g.setAttribute('iMode', this.m);
    this.main = one(o.double ? THREE.DoubleSide : THREE.FrontSide); scene.add(this.main); if (mirror) { this.twin = one(o.double ? THREE.DoubleSide : THREE.BackSide); mirror.add(this.twin); }
  }
  begin() { this.n = 0; }
  // fr: track frame, (x, y, z): across, above, along; q: optional 3x3 turn; sx..: size
  add(fr, x, y, z, q, sx, sy, sz, color, alpha, glow = 0, metal = 0, rough = .08, film = 0) {
    if (this.n >= this.max) return; const i = this.n++, { p, r, u, f } = fr, A = this.main.instanceMatrix.array, B = this.twin && this.twin.instanceMatrix.array, o = i * 16, S = [sx, sy, sz];
    for (let c = 0; c < 3; c++) { const a = q ? q[c * 3] * S[c] : c === 0 ? S[0] : 0, b = q ? q[c * 3 + 1] * S[c] : c === 1 ? S[1] : 0, d = q ? q[c * 3 + 2] * S[c] : c === 2 ? S[2] : 0; for (let k = 0; k < 3; k++) { A[o + c * 4 + k] = r[k] * a + u[k] * b - f[k] * d; if (B) B[o + c * 4 + k] = r[k] * a - u[k] * b - f[k] * d; } A[o + c * 4 + 3] = 0; if (B) B[o + c * 4 + 3] = 0; }
    for (let k = 0; k < 3; k++) { A[o + 12 + k] = p[k] + r[k] * x + u[k] * y + f[k] * z; if (B) B[o + 12 + k] = p[k] + r[k] * x - u[k] * y + f[k] * z; } A[o + 15] = 1; if (B) B[o + 15] = 1;
    const C = this.c.array, M = this.m.array, j = i * 4; C[j] = color.r; C[j + 1] = color.g; C[j + 2] = color.b; C[j + 3] = alpha; M[j] = glow; M[j + 1] = metal; M[j + 2] = rough; M[j + 3] = film;
  }
  end() { for (const m of [this.main, this.twin]) if (m) { m.count = this.n; m.visible = this.n > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, this.n * 16); m.instanceMatrix.needsUpdate = true; } for (const a of [this.c, this.m]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
}
const _e = new THREE.Euler(), _m = new THREE.Matrix4();
export function turn(x, y, z, out = new Array(9)) { _m.makeRotationFromEuler(_e.set(x, y, z)); const e = _m.elements; for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) out[c * 3 + k] = e[c * 4 + k]; return out; }
