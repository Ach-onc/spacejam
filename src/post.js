// Final picture: glow, colour, a touch of lens, and the mirror pass underneath the road.
import * as THREE from 'three';
const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), null); quad.frustumCulled = false; const cam = new THREE.Camera(), VS = 'varying vec2 v; void main() { v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const mat = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o });
export class Post {
  constructor(renderer) {
    this.r = renderer; const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.scene = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: true, samples: 4 }); this.mirror = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.mips = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, HF));
    this.down = mat('uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(float x, float y) { vec3 c = texture2D(t, v + px * vec2(x, y)).rgb; if (!(c.r + c.g + c.b < 1e4)) c = vec3(0.); c = min(c, vec3(24.)); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 1.7, l); c /= 1. + l * .06; } return c; } void main() { vec3 c = s(0., 0.) * .25 + (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) * .125 + (s(-2., 0.) + s(2., 0.) + s(0., 2.) + s(0., -2.)) * .0625; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = mat('uniform sampler2D t; uniform vec2 px; uniform float k; vec3 s(float x, float y) { return texture2D(t, v + px * vec2(x, y)).rgb; } void main() { vec3 c = s(0., 0.) * 4. + (s(-1., 0.) + s(1., 0.) + s(0., 1.) + s(0., -1.)) * 2. + s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.); gl_FragColor = vec4(c / 16. * k, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.u = { t: { value: this.scene.texture }, b: { value: this.mips[0].texture }, glow: { value: .5 }, warp: { value: 0 }, split: { value: 0 }, fade: { value: 0 }, grey: { value: 0 }, flash: { value: new THREE.Vector4(1, 1, 1, 0) }, time: { value: 0 }, aspect: { value: 1 }, center: { value: new THREE.Vector2(.5, .5) } };
    this.final = mat(`uniform sampler2D t, b; uniform float glow, warp, split, fade, grey, time, aspect; uniform vec4 flash; uniform vec2 center;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
      vec3 tone(vec3 c) { c *= 1.02; float l = dot(c, vec3(.25, .6, .15)); vec3 a = 1. - exp(-c * 1.25); float b = 1. - exp(-l * 1.1); a = mix(vec3(b), a, 1.12); return pow(clamp(a, 0., 1.), vec3(.4545)); }
      void main() { vec2 d = v - center; float r = length(d * vec2(aspect, 1.)); vec3 c = vec3(0.);
        if (warp > .004) { float j = h(v) ; float w = 0.; for (int i = 0; i < 8; i++) { float k = (float(i) + j) / 8.; vec2 p = v - d * k * warp * smoothstep(.12, .95, r); float g = 1. - k * .5; c += texture2D(t, p).rgb * g; w += g; } c /= w; } else c = texture2D(t, v).rgb;
        if (split > .001) { vec2 o = d * split * r; c.r = mix(c.r, texture2D(t, v + o).r, .8); c.b = mix(c.b, texture2D(t, v - o).b, .8); }
        c += texture2D(b, v).rgb * glow; c = tone(c); c = mix(c, vec3(dot(c, vec3(.3, .6, .1))) * vec3(.9, .78, 1.05), grey); c *= 1. - .30 * smoothstep(.45, 1.25, r); c = mix(c, flash.rgb, flash.a); c *= 1. - fade; c += (h(v * 1.7) - .5) / 160.; gl_FragColor = vec4(c, 1.); }`, this.u);
  }
  size(w, h, scale) { const W = Math.max(8, Math.round(w * scale)), H = Math.max(8, Math.round(h * scale)); this.w = W; this.h = H; this.scene.setSize(W, H); this.mirror.setSize(Math.ceil(W * .6), Math.ceil(H * .6)); let a = W, b = H; for (const m of this.mips) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); } this.u.aspect.value = w / h; }
  pass(m, target) { quad.material = m; this.r.setRenderTarget(target); this.r.render(quad, cam); }
  render(scene, mirror, camera, wet) {
    const r = this.r; if (wet) { r.setRenderTarget(this.mirror); r.setClearColor(0, 0); r.clear(); r.render(mirror, camera); }
    r.setRenderTarget(this.scene); r.setClearColor(0, 1); r.clear(); r.render(scene, camera);
    let src = this.scene; this.down.uniforms.first.value = 1; for (const m of this.mips) { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.pass(this.down, m); this.down.uniforms.first.value = 0; src = m; }
    for (let i = this.mips.length - 1; i > 0; i--) { const m = this.mips[i]; this.up.uniforms.t.value = m.texture; this.up.uniforms.px.value.set(1 / m.width, 1 / m.height); this.up.uniforms.k.value = [0, .9, .85, .8, .75, .7][i]; this.pass(this.up, this.mips[i - 1]); }
    this.pass(this.final, null);
  }
}
