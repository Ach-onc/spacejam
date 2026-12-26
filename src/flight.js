// How the ship moves across the track. Shared by the game and the test pilot, so what the tests prove is what you fly.
import { clamp } from './util.js';
export const HALF = 8.2, LOW = 1.0, HIGH = 7.2;
export const newShip = () => ({ x: 0, y: 1.9, vx: 0, vy: 0, dash: 0, cool: 0, dx: 0, dy: 0 });
export const DASH = .26, COOL = .3;
export function dash(s) { if (s.cool > 0) return false; s.dash = DASH; s.cool = COOL; return true; }
// input: { mode: 'point', x, y } aims at a spot; { mode: 'keys', x, y } pushes in a direction
export function fly(s, input, dt) {
  s.dash = Math.max(0, s.dash - dt); s.cool = Math.max(0, s.cool - dt);
  const boost = s.dash > 0 ? 1.7 : 1;
  for (let left = dt; left > 1e-6; left -= 1 / 240) {
    const h = Math.min(left, 1 / 240);
    if (input.mode === 'point') {
      const w = 17 * Math.sqrt(boost), tx = clamp(input.x, -HALF, HALF), ty = clamp(input.y, LOW, HIGH);
      s.vx += ((tx - s.x) * w * w - 2 * w * s.vx) * h; s.vy += ((ty - s.y) * w * w - 2 * w * s.vy) * h;
      const m = 62 * boost, v = Math.hypot(s.vx, s.vy); if (v > m) { s.vx *= m / v; s.vy *= m / v; }
    } else {
      const k = Math.min(1, h * 15), l = Math.max(1, Math.hypot(input.x, input.y)); s.vx += (input.x / l * 27 * boost - s.vx) * k; s.vy += (input.y / l * 19 * boost - s.vy) * k;
    }
    s.x += s.vx * h; s.y += s.vy * h;
    if (Math.abs(s.x) > HALF) { s.x = clamp(s.x, -HALF, HALF); s.vx = 0; } if (s.y < LOW || s.y > HIGH) { s.y = clamp(s.y, LOW, HIGH); s.vy = 0; }
  }
}
