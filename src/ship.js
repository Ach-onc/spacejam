// The ship. Modelled as inflated shapes that melt into each other, so it looks blown from candy and chrome.
import * as THREE from 'three';
import { wrap, smin, smax, egg, stick, poly, slab, ball, len } from './surface.js';
import { candy, U, LIGHT, col } from './look.js';
export const PAINTS = [
  { name: 'Bubblegum', hull: '#fff1f8', wing: '#ff3fa4', trim: '#35e6ff' }, { name: 'Blue Raz', hull: '#eaf6ff', wing: '#2f7bff', trim: '#ff5fc8' },
  { name: 'Grape', hull: '#f3eaff', wing: '#8a3dff', trim: '#ffe066' }, { name: 'Lemon', hull: '#fffbe6', wing: '#ffc928', trim: '#ff3fa4' }, { name: 'Chrome', hull: '#e8e6f4', wing: '#cfd3ea', trim: '#ff3fa4', metal: 1 }];
const hull = (x, y, z) => { const a = Math.abs(x); let d = stick(x, y * 1.18, z, [0, -.03, -2.05], [0, .02, -.2], .10, .60); d = smin(d, egg(x, y - .02, z - .35, .66, .47, 1.35), .4); d = smin(d, stick(a, y, z, [.3, .02, .5], [.5, 0, 1.35], .3, .2), .35); return smax(d, -(z - 1.62) * -1 - .0, .12); };
const WING = [[.2, -.95], [.85, -.25], [2.05, .80], [2.30, 1.25], [2.15, 1.75], [1.2, 1.62], [.2, 1.45]], FIN = [[.65, .0], [1.15, .72], [1.72, 1.06], [2.0, .96], [1.85, .0]];
const wing = (x, y, z) => { const a = Math.abs(x), h = y + .06 + .10 * a - .035 * a * a; let d = slab(poly(a, z, WING), h, .19 - .04 * a, .08); const lean = a - 2.16 - y * .34; return smin(d, slab(poly(z, y + .28, FIN), lean, .095, .07), .22); };
const pod = (x, y, z) => { const a = Math.abs(x) - .98, b = y - .06; let d = stick(a, b, z, [0, 0, .25], [0, 0, 1.55], .20, .33); d = smax(d, z - 1.72, .08); return smax(d, -(len(a, b) - .235 + Math.max(0, 1.5 - z) * .6), .06); };
const ring = (x, y, z) => { const a = Math.abs(x) - .98, b = y - .06; return len(len(a, b) - .31, z - 1.68) - .062; };
const glass = (x, y, z) => egg(x, y - .33, z + .42, .36, .33, .86);

export function makeShip() {
  const g = new THREE.Group(), geo = { hull: wrap(hull, [-1, -.8, -2.4], [1, .8, 1.9], .045), wing: wrap(wing, [-2.8, -.6, -1.15], [2.8, 1.1, 2.15], .045), pod: wrap(pod, [-1.5, -.45, -.1], [1.5, .55, 1.9], .035), ring: wrap(ring, [-1.5, -.45, 1.5], [1.5, .55, 1.85], .03), glass: wrap(glass, [-.5, -.1, -1.4], [.5, .8, .6], .035) };
  const trim = { uTrim: { value: col('#35e6ff') } };
  const mats = {
    hull: candy({ color: '#fff1f8', rough: .05, uniforms: { ...trim, uWing: { value: col('#ff3fa4') } }, decl: 'uniform vec3 uTrim, uWing;', paint: `float w = fwidth(vL.y) + .004, st = smoothstep(w, -w, abs(vL.y + .02 + vL.z * .03) - .045 - .02 * smoothstep(-2., 1., vL.z)); base = mix(base, uWing, st); float nose = smoothstep(.01, -.01, vL.z + 1.62 + vL.y * .3); base = mix(base, uWing, nose); float band = smoothstep(w, -w, abs(vL.z - .95) - .03); glow += band * 1.6; base = mix(base, uTrim, band); metal = max(metal, .22);` }),
    wing: candy({ color: '#ff3fa4', rough: .05, uniforms: trim, decl: 'uniform vec3 uTrim;', paint: `float a = abs(vL.x), w = fwidth(a) + .003; float edge = smoothstep(w, -w, abs(vL.z - (-.25 + (a - .85) * .875) - .30) - .045) * smoothstep(1.28, 1.32, a) * smoothstep(2.0, 1.96, a) * step(0., N.y + 2.); base = mix(base, uTrim, edge); glow += edge * 2.2; metal = max(metal, .18);` }),
    pod: candy({ color: '#e9e2ff', metal: 1, rough: .04 }), ring: candy({ color: '#ff3fa4', glow: .5, metal: .5, rough: .05 }), glass: candy({ color: '#180a38', metal: .25, rough: .0, uniforms: {}, paint: 'metal = .35; base = mix(base, rainbow(nvG * .9 + .1) * .5, .5);', decl: '' }) };
  mats.glass.fragmentShader = mats.glass.fragmentShader.replace('metal = .35;', 'float nvG = clamp(dot(N, V), 0., 1.); metal = .35;');
  for (const k in geo) g.add(new THREE.Mesh(geo[k], mats[k]));
  // engine fire: a stretched teardrop that brightens with the music
  const fm = new THREE.ShaderMaterial({ uniforms: { ...U, uPower: { value: 0 }, uTrim: trim.uTrim }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vU; varying vec3 vN, vW; uniform float uPower, uTime; void main() { vU = uv; float k = 1. - uv.y; vec3 p = position; float len = .25 + uPower * 3.2; p.xy *= (.55 + .45 * min(uPower * 2., 1.)) * (1. + .10 * sin(uTime * 70. + k * 9.) * k); p.z *= len; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${LIGHT} varying vec2 vU; varying vec3 vN, vW; uniform float uPower; uniform vec3 uTrim; void main() { float k = 1. - vU.y, nv = abs(dot(normalize(vN), normalize(uEye - vW))); float a = pow(clamp(1. - k, 0., 1.), 1.6) * smoothstep(.0, .75, nv); vec3 c = mix(vec3(1.4, 1.3, 1.5), uTrim, smoothstep(.0, .35, k)); c = mix(c, uA, smoothstep(.3, 1., k)); gl_FragColor = vec4(c * a * (.8 + uPower * 3.4), a); }` });
  const pts = []; for (let i = 0; i <= 24; i++) { const k = i / 24; pts.push(new THREE.Vector2(.23 * Math.pow(1 - k, .7) * (1 + .35 * Math.sin(Math.min(1, k * 3) * Math.PI)), k)); }
  const fg = new THREE.LatheGeometry(pts, 24); fg.rotateX(Math.PI / 2); fg.computeVertexNormals(); { const uv = fg.attributes.uv, po = fg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - Math.abs(po.getZ(i))); }
  for (const s of [-1, 1]) { const f = new THREE.Mesh(fg, fm); f.position.set(s * .98, .06, 1.62); f.renderOrder = 6; g.add(f); }
  const twin = g.clone(); for (const o of [g, twin]) { o.matrixAutoUpdate = false; o.traverse(m => { m.frustumCulled = false; }); }
  const paint = i => { const p = PAINTS[i], set = (u, h) => u.value.copy(col(h)), c4 = (m, h, mt) => { const c = col(h); m.uniforms.uColor.value.set(c.r, c.g, c.b, 1); m.uniforms.uMode.value.y = mt; }; c4(mats.hull, p.hull, p.metal ? 1 : 0); c4(mats.wing, p.wing, p.metal ? 1 : 0); c4(mats.ring, p.metal ? p.trim : p.wing, .5); set(mats.hull.uniforms.uWing, p.metal ? p.trim : p.wing); set(trim.uTrim, p.trim); };
  paint(0); return { group: g, twin, power: fm.uniforms.uPower, paint, trim: trim.uTrim.value };
}
