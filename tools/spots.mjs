// Checks every relic/item spot can be picked up from some standing position.
import * as THREE from 'three';
import { World } from '../js/physics.js';
import { buildMap } from '../js/map/index.js';
console.warn = () => {};
const world = new World(), b = await buildMap(new THREE.Scene(), world);
for (const d of b.doors) { d.setOpen(true); d.angle = 0.001; for (let i = 0; i < 200; i++) d.update(0.05); }
function reachable(s) {
  for (let r = 0.5; r <= 1.9; r += 0.2) for (let a = 0; a < 24; a++) {
    const x = s.x + Math.cos(a / 24 * Math.PI * 2) * r, z = s.z + Math.sin(a / 24 * Math.PI * 2) * r;
    // drop a body from slightly above the spot height
    const floor = Math.max(...[-3, -0.6, 0, 3.4, 6.8].filter((l) => l <= s.y + 0.05));
    const body = { pos: { x, y: floor + 0.02, z }, vel: { x: 0, y: 0, z: 0 }, radius: 0.3, height: 1.75, onGround: true };
    // reject if starting inside geometry
    const list = world.query(x - 0.3, z - 0.3, x + 0.3, z + 0.3);
    if (list.some((bx) => bx.max[1] > floor + 0.42 && bx.min[1] < floor + 1.7 && bx.max[0] > x - 0.3 && bx.min[0] < x + 0.3 && bx.max[2] > z - 0.3 && bx.min[2] < z + 0.3)) continue;
    for (let i = 0; i < 90; i++) world.move(body, 1 / 60);
    if (!body.onGround || Math.abs(body.pos.y - floor) > 0.45 || Math.abs(body.pos.x - x) > 0.05 || Math.abs(body.pos.z - z) > 0.05) continue;
    for (const eyeH of [1.63, 1.03]) {
      const e = { x, y: body.pos.y + eyeH, z }, t = { x: s.x, y: s.y + 0.1, z: s.z };
      const dx = t.x - e.x, dy = t.y - e.y, dz = t.z - e.z, d = Math.hypot(dx, dy, dz);
      if (d > 2.15) continue;
      const hit = world.raycast(e.x, e.y, e.z, dx / d, dy / d, dz / d, Math.max(0, d - 0.6));
      if (hit >= d - 0.65) return true;
    }
  }
  return false;
}
const bad = [];
b.relicSpots.forEach((s, i) => { if (!reachable(s)) bad.push('relic#' + i + ' ' + s.toArray().map((v) => v.toFixed(2)).join(',')); });
b.itemSpots.forEach((s, i) => { if (!reachable(s)) bad.push('item#' + i + ' ' + s.toArray().map((v) => v.toFixed(2)).join(',')); });
console.log(`relic ${b.relicSpots.length}, item ${b.itemSpots.length}, unreachable ${bad.length}`);
bad.forEach((x) => console.log('  ' + x));
