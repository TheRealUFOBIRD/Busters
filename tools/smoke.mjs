// Node smoke test for the map: node tools/smoke.mjs
import * as THREE from 'three';
import { World } from '../js/physics.js';
import { buildMap } from '../js/map/index.js';
import { STAIRS, NAV, LEVEL, SPAWNS, RITUAL } from '../js/map/layout.js';

const origWarn = console.warn; let warns = 0; console.warn = (...a) => { warns++; origWarn(...a); };
const scene = new THREE.Scene(), world = new World();
const t0 = Date.now();
const b = await buildMap(scene, world);
console.log(`built in ${Date.now() - t0}ms  boxes=${b.stats.boxes} colliders=${world.boxes.length} drawCalls=${b.stats.drawCalls}`);
let tris = 0; scene.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
console.log(`triangles=${Math.round(tris)} lights=${b.vlights.length} doors=${b.doors.length} rooms=${b.rooms.length} hide=${b.hideSpots.length} relicSpots=${b.relicSpots.length} itemSpots=${b.itemSpots.length}`);

// nav connectivity
const nodes = b.navNodes; const start = nodes.get(NAV.FRONT_OUT) || nodes.values().next().value;
if (!start) console.log('NAV: no nodes'); else {
  const seen = new Set([start.id]), q = [start];
  while (q.length) { const n = q.shift(); for (const l of n.links) if (!seen.has(l)) { seen.add(l); q.push(nodes.get(l)); } }
  const unreached = [...nodes.keys()].filter((k) => !seen.has(k));
  console.log(`NAV: ${nodes.size} nodes, reachable from ${start.id}: ${seen.size}` + (unreached.length ? `  UNREACHED: ${unreached.join(', ')}` : ''));
  for (const id of Object.values(NAV)) if (!nodes.has(id)) console.log('NAV missing shared id:', id);
}

// open every door for the walk tests
for (const d of b.doors) { d.locked = false; d.setOpen(true); d.angle = 0.001; for (let i = 0; i < 200; i++) d.update(0.05); }
// physics walk tests
function walk(from, to, label, expectY) {
  const body = { pos: { ...from }, vel: { x: 0, y: 0, z: 0 }, radius: 0.3, height: 1.75, onGround: false };
  for (let i = 0; i < 60; i++) world.move(body, 1 / 60); // settle
  const steps = 60 * 12;
  for (let i = 0; i < steps; i++) {
    const dx = to.x - body.pos.x, dz = to.z - body.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.2) break;
    body.vel.x = dx / d * 2.5; body.vel.z = dz / d * 2.5;
    world.move(body, 1 / 60);
  }
  const p = body.pos, ok = Math.hypot(p.x - to.x, p.z - to.z) < 0.4 && (expectY === undefined || Math.abs(p.y - expectY) < 0.15);
  console.log(`${ok ? 'OK  ' : 'FAIL'} walk ${label}: ended at (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})` + (expectY !== undefined ? ` expected y=${expectY}` : ''));
}
const G = STAIRS.GRAND, Bs = STAIRS.BASEMENT, A = STAIRS.ATTIC;
const gx = (G.x1 + G.x2) / 2, bx = (Bs.x1 + Bs.x2) / 2, ax = (A.x1 + A.x2) / 2;
walk({ x: SPAWNS[0].x, y: SPAWNS[0].y + 0.5, z: SPAWNS[0].z }, { x: 0, z: 13 }, 'spawn -> porch front', 0);
walk({ x: 0, y: 0.5, z: 13 }, { x: 0, z: 7 }, 'porch -> foyer (through front door)', 0);
walk({ x: gx, y: 0.3, z: G.zStart + 0.6 }, { x: gx, z: G.zEnd - 0.5 }, 'grand stairs up', LEVEL.UPPER);
walk({ x: bx, y: 0.3, z: Bs.zEnd + 0.4 }, { x: bx, z: Bs.zStart - 0.6 }, 'basement stairs down', LEVEL.BASEMENT);
walk({ x: ax, y: 3.7, z: A.zStart - 0.5 }, { x: ax, z: A.zEnd + 0.5 }, 'attic stairs up', LEVEL.ATTIC);
walk({ x: RITUAL.x + 2, y: RITUAL.y + 0.3, z: RITUAL.z }, { x: RITUAL.x, z: RITUAL.z }, 'ritual circle reachable', LEVEL.BASEMENT);
console.log(`warnings: ${warns}`);
