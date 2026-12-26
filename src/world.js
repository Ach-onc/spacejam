// Everything you can see, in one place.
import * as THREE from 'three';
import { U } from './look.js'; import { Sky } from './sky.js'; import { Track } from './track.js'; import { Post } from './post.js'; import { makeShip } from './ship.js'; import { letter } from './letters.js'; import { candy } from './look.js'; import { newFrame, frameAt } from './path.js';
export class World {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.mirror = new THREE.Scene(); for (const s of [this.scene, this.mirror]) s.matrixWorldAutoUpdate = true;
    this.cam = new THREE.PerspectiveCamera(60, 1, .3, 4000); this.post = new Post(r); this.sky = new Sky(r, this.scene); this.track = new Track(this.scene, this.mirror); this.track.mir.value = this.post.mirror.texture; this.ship = makeShip(); this.scene.add(this.ship.group); this.mirror.add(this.ship.twin); this.fr = newFrame(); this.scale = 1;
    // title letters
    this.letters = []; const word = 'SPACEJAM', cols = ['#ff3fa4', '#ff6fc0', '#ff9ad6', '#c98bff', '#8fa2ff', '#4fd2ff', '#5cf0e0', '#ffe066'], made = {}; let x = 0; for (let i = 0; i < 8; i++) { const L = made[word[i]] ||= letter(word[i]), m = candy({ color: cols[i], rough: .04, glow: .12 }), a = new THREE.Mesh(L.geo, m), b = new THREE.Mesh(L.geo, m); for (const o of [a, b]) { o.matrixAutoUpdate = false; o.frustumCulled = false; } this.scene.add(a); this.mirror.add(b); x += L.w * .5 + .08; this.letters.push({ a, b, x, i }); x += L.w * .5 + .1; } for (const l of this.letters) l.x -= x / 2;
  }
  // put an object at (x, y) across the track and z ahead, with its mirror image under it
  place(a, b, fr, x, y, z, local) { const { p, r, u, f } = fr, m = a.matrix.elements, set = (o, k) => { const e = o.matrix.elements; e[0] = r[0]; e[1] = r[1]; e[2] = r[2]; e[4] = u[0] * k; e[5] = u[1] * k; e[6] = u[2] * k; e[8] = -f[0]; e[9] = -f[1]; e[10] = -f[2]; for (let c = 0; c < 3; c++) e[12 + c] = p[c] + r[c] * x + u[c] * y * k + f[c] * z; e[15] = 1; if (local) o.matrix.multiply(local); o.matrixWorldNeedsUpdate = true; }; set(a, 1); if (b) set(b, -1); }
  size(w, h, scale) { this.w = w; this.h = h; this.scale = scale; this.renderer.setPixelRatio(1); this.renderer.setSize(Math.round(w * Math.max(1, scale)), Math.round(h * Math.max(1, scale)), false); this.post.size(w, h, scale); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.track.res.value.set(this.post.w, this.post.h); this.sky.px.value = Math.max(1, this.post.h / 900); }
  render(dt, wet = true) { this.renderer.info.reset(); U.uEye.value.copy(this.cam.position); this.sky.update(this.cam.position, dt); this.cam.updateMatrixWorld(); this.post.render(this.scene, this.mirror, this.cam, wet); }
}
