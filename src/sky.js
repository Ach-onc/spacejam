// Space, but it's candyfloss: a painted nebula, twinkling stars and a few gumball planets.
import * as THREE from 'three';
import { U, LIGHT, candy, col } from './look.js';
import { rng } from './util.js';
export class Sky {
  constructor(renderer, scene) {
    // paint the clouds once into a cube, as masks, so changing colours later is free
    const rt = new THREE.WebGLCubeRenderTarget(1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(.1, 10, rt), s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d;
      float h(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + 1.), f.x), f.y), f.z); }
      float fbm(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
      void main() { vec3 p = normalize(d) * 2.1 + 11.; vec3 w = vec3(fbm(p + 3.), fbm(p + 9.7), fbm(p + 17.3)); float a = fbm(p + w * 2.3), b = fbm(p * 1.3 + w.zxy * 2.8 + 20.), c = fbm(p * 2.6 + w * 1.5 + 40.); gl_FragColor = vec4(smoothstep(.40, .86, a), smoothstep(.42, .88, b), smoothstep(.30, .75, c), 1.); }` })));
    cam.update(renderer, s);
    this.group = new THREE.Group(); scene.add(this.group);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uMap: { value: rt.texture } }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
      fragmentShader: `${LIGHT} varying vec3 d; uniform samplerCube uMap; void main() { vec3 v = normalize(d), c = skyBase(v), m = texture(uMap, v).rgb; float w = 1. - smoothstep(.55, .98, abs(v.y)); c *= .75 + .5 * m.b; c += uA * pow(m.r, 2.2) * (.25 + 1.1 * m.b) * (.4 + .6 * w) * .95; c += uB * pow(m.g, 2.4) * (.2 + m.b) * .62; c += mix(uC, vec3(1.), .4) * pow(m.r * m.g, 2.) * 1.5; c *= .82 + .18 * uKick; gl_FragColor = vec4(c, 1.); }` })); dome.renderOrder = -10; dome.frustumCulled = false; this.group.add(dome);
    // stars
    const R = rng(4), N = 2600, P = new Float32Array(N * 3), A = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const z = R() * 2 - 1, a = R() * 6.283, r = Math.sqrt(1 - z * z); P.set([r * Math.cos(a) * 1700, z * 1700, r * Math.sin(a) * 1700], i * 3); A.set([Math.pow(R(), 7) * 5 + 1.2, R() * 6.28, R()], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('a', new THREE.BufferAttribute(A, 3)); this.px = { value: 1 };
    const stars = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uPx: this.px }, vertexShader: 'attribute vec3 a; varying vec3 vA; uniform float uPx, uTime; void main() { vA = vec3(.55 + .45 * sin(uTime * (1. + a.z * 2.) + a.y), a.z, a.x); gl_PointSize = a.x * uPx * (1. + step(3.2, a.x) * 2.); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec3 vA; uniform vec3 uA, uB; void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = length(p), c = smoothstep(1., 0., r); float g = vA.z > 3.2 ? pow(max(0., 1. - abs(p.x * p.y) * 60.), 3.) * (1. - r) * .8 + smoothstep(.35, 0., r) : c * c; gl_FragColor = vec4(mix(vec3(1.), mix(uA, uB, vA.y), .35) * g * vA.x * 1.5, 1.); }' })); stars.frustumCulled = false; stars.renderOrder = -9; this.group.add(stars);
    // planets
    this.planets = []; const ballg = new THREE.SphereGeometry(1, 64, 40), swirl = `float b = vL.y * SCALE + sin(vL.x * 3. + vL.y * 5.) * .22 + sin(vL.z * 4. - vL.y * 3.) * .18, s = smoothstep(-.12, .12, sin(b * 3.14159)); base = mix(base, mix(uA, uB, SHIFT), s * .85);`;
    for (const [x, y, z, r, c, sc, sh, ring] of [[-.72, .34, -.62, 250, '#ffd9ef', '2.6', '.08', 1], [.86, .16, -.5, 105, '#fff0a8', '4.2', '.0', 0], [.25, .62, .75, 170, '#c9f4ff', '3.1', '.75', 1], [-.5, -.35, .8, 210, '#ffc4e6', '2.2', '.35', 0], [.55, -.5, -.68, 150, '#d9c6ff', '3.6', '1.', 0]]) {
      const m = new THREE.Mesh(ballg, candy({ color: c, rough: .1, paint: swirl.replace(/SCALE/g, sc).replace('SHIFT', sh) })); m.material.uniforms.uFar = { value: 1e6 }; m.position.set(x, y, z).normalize().multiplyScalar(1250); m.scale.setScalar(r); m.rotation.set(.4, 0, .35); m.renderOrder = -8; m.frustumCulled = false; this.group.add(m); this.planets.push(m);
      if (ring) for (const [a, b, h, gl] of [[1.45, .07, '#ff7ac6', .5], [1.72, .045, '#7df0ff', .7]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(a, b, 12, 120), candy({ color: h, glow: gl * .5, rough: .05 })); t.material.uniforms.uFar = { value: 1e6 }; t.scale.z = .25; t.rotation.x = Math.PI / 2 - .12; t.frustumCulled = false; t.renderOrder = -8; m.add(t); }
    }
  }
  update(eye, dt) { this.group.position.copy(eye); this.planets.forEach((p, i) => { p.rotation.y += dt * .02 * (i % 2 ? -1 : 1); }); }
}
