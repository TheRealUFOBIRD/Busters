// ============================================================================
//  Attic interior (floor y = 6.8). The roof and the gable end walls are built
//  by the exterior module; this file adds knee walls, rafters / collar ties,
//  the stair-hole railing, clutter, the shrine, lights and markers.
// ============================================================================
import * as THREE from 'three';
import { LEVEL, STAIRS, NAV, roofHeightAt } from './layout.js';
import {
  Kit, rng, trunk, rockingChair, rockingHorse, dressForm, boxStack, crib, sheetCovered, wallMirror,
} from './upper_kit.js';

const A = LEVEL.ATTIC;
const XI = 14.85;                 // gable inner faces (x = ±15 wall, 0.3 thick)
const KZ = 7.5;                   // knee wall line
const SLOPE = Math.atan2(10.8 - 6.8, 10.6);
const RAFTER_OFF = 0.13;          // rafter top sits this far below the roof surface
const K = (b, x, z, yaw = 0, y = A) => new Kit(b, x, y, z, yaw);
const HP = Math.PI / 2;

export function buildAttic(b) {
  kneeWalls(b);
  rafters(b);
  stairRail(b);
  clutter(b);
  shrine(b);
  markers(b);
}

function kneeWalls(b) {
  const top = roofHeightAt(KZ) + 0.12;
  const [hx1, , hx2] = STAIRS.ATTIC.hole;
  for (const s of [-1, 1]) {
    const z = s * KZ;
    if (s < 0) {
      // the attic stairwell passes under the south knee wall: header over the hole
      b.box((-XI + hx1) / 2, A, z, hx1 + XI, top - A, 0.06, 'wood_old', { collide: false });
      b.box((hx2 + XI) / 2, A, z, XI - hx2, top - A, 0.06, 'wood_old', { collide: false });
      b.box((hx1 + hx2) / 2, A - 0.35, z, hx2 - hx1, top - A + 0.35, 0.06, 'wood_old', { collide: false });
      b.collider(-XI, A - 0.35, z - 0.05, XI, A + 2.4, z + 0.05);
    } else {
      b.box(0, A, z, XI * 2, top - A, 0.06, 'wood_old', { collide: false });
      b.collider(-XI, A, z - 0.05, XI, A + 2.4, z + 0.05);
    }
    // studs + sill plate on the inner face
    const zi = z - s * 0.045;
    b.box(0, A, zi, XI * 2, 0.08, 0.03, 'wood_dark', { collide: false });
    for (let x = -14.4; x <= 14.41; x += 1.2) b.box(x, A, zi, 0.07, top - A - 0.1, 0.03, 'wood_dark', { collide: false });
  }
}

function rafters(b) {
  const cosA = Math.cos(SLOPE);
  const zLen = KZ + 0.1;
  const len = zLen / cosA;
  for (const s of [-1, 1]) {
    const zc = s * zLen / 2;
    const rot = s < 0 ? -SLOPE : SLOPE;
    // roof boarding (sarking) resting on the rafters
    const ys = roofHeightAt(zc) - RAFTER_OFF + 0.0125 / cosA;
    b.box(0, ys - 0.0125, zc, XI * 2, 0.025, len, 'wood_old', { collide: false, rotX: rot, cast: false });
    // rafters
    const yc = roofHeightAt(zc) - RAFTER_OFF - 0.08 / cosA;
    for (let i = 0; i <= 24; i++) {
      const x = -14.4 + i * 1.2;
      b.box(x, yc - 0.08, zc, 0.08, 0.16, len, 'wood_old', { collide: false, rotX: rot });
    }
  }
  // ridge beam
  b.box(0, roofHeightAt(0) - RAFTER_OFF - 0.22, 0, XI * 2, 0.22, 0.1, 'wood_dark', { collide: false });
  // collar ties every second rafter (2.4 m headroom)
  const yTie = 9.2, zTie = (10.8 - RAFTER_OFF - 0.17 / cosA - (yTie + 0.05)) / Math.tan(SLOPE) + 0.1;
  for (let i = 0; i <= 24; i += 2) {
    const x = -14.4 + i * 1.2 + 0.075;
    b.box(x, yTie, 0, 0.06, 0.12, zTie * 2, 'wood_old', { collide: false });
  }
  // cobweb sheets in the rafter bays
  const r = rng(808);
  for (let i = 0; i < 26; i++) {
    const x = -14.0 + r() * 28, z = (r() < 0.5 ? -1 : 1) * (1.5 + r() * 5.2);
    const y = roofHeightAt(z) - RAFTER_OFF - 0.35 - r() * 0.2;
    const near = Math.round((x + 14.4) / 1.2) * 1.2 - 14.4; // hug the nearest rafter side
    b.decal(near + 0.045, y, z, 'px', 'cobweb', 0.7 + r() * 0.5, { seed: 820 + i });
  }
  for (let i = 0; i < 8; i++) b.decal(-13 + i * 3.6, yTie - 0.004, 0.6 - (i % 2) * 1.2, 'ny', 'cobweb', 0.9, { seed: 850 + i });
}

function stairRail(b) {
  const [x1, , x2, z2] = STAIRS.ATTIC.hole;
  const zs = -KZ + 0.04;
  b.railing(x1 - 0.04, zs, x1 - 0.04, z2, A, { h: 1.0, mat: 'wood_old' });
  b.railing(x2 + 0.04, zs, x2 + 0.04, z2, A, { h: 1.0, mat: 'wood_old' });
}

function clutter(b) {
  const r = rng(909);
  // trunks
  trunk(K(b, -8.0, -6.3, 0.1), { w: 1.0, d: 0.55 });
  trunk(K(b, 5.0, 6.35, Math.PI - 0.1), { w: 0.9, d: 0.5, mat: 'wood_dark' });
  trunk(K(b, 9.5, -6.2, 0.05), { open: true, inside: 'fabric_red' });
  const tk = K(b, 9.5, -6.2, 0.05, A + 0.42);
  tk.box(-0.2, 0, 0.0, 0.3, 0.06, 0.25, 'fabric_white', { ry: 0.3 }); tk.box(0.2, 0, 0.05, 0.2, 0.05, 0.2, 'paper', { ry: -0.2 });
  trunk(K(b, -13.6, 5.9, 0.3), { w: 0.8, d: 0.45, h: 0.42 });
  // dress forms
  dressForm(K(b, -4.0, -5.0, 0.6), { dress: 'fabric_white', torn: true });
  dressForm(K(b, -4.7, -5.6, -0.3), { mat: 'fabric_brown' });
  // rocking horse
  rockingHorse(K(b, -8.6, 5.5, 2.4), { mat: 'wood_light' });
  // stacked boxes
  for (const [x, z, n] of [[3.0, -6.5, 2], [6.0, -6.6, 2], [6.8, -6.3, 1], [-2.0, 6.5, 2], [11.2, 5.9, 2], [14.1, 4.2, 3], [14.0, 2.6, 2], [-11.5, -6.4, 2], [0.8, -6.4, 1]])
    boxStack(K(b, x, z, (r() - 0.5) * 0.8), r, { n });
  // hat boxes
  for (const [x, z] of [[-1.2, 6.8], [-0.9, 6.9]]) b.cyl(x, A, z, 0.18, 0.18, 0.22, 'fabric_pink', { segments: 12, collide: true });
  // cheval mirror, cracked, with shards on the floor
  const cm = K(b, -6.0, 5.3, Math.PI);
  for (const x of [-0.4, 0.4]) { cm.box(x, 0, 0, 0.05, 1.5, 0.05, 'wood_dark'); cm.box(x, 0, 0, 0.08, 0.04, 0.4, 'wood_dark'); }
  const mirror = cm.sub(0, 0.25, 0, 0);
  mirror.box(0, 0, 0, 0.7, 1.15, 0.04, 'wood_dark', { rx: -0.1 });
  mirror.box(0, 0.05, 0.022, 0.6, 1.05, 0.008, 'mirror', { rx: -0.1 });
  for (const [x, y, a] of [[0.05, 0.3, 0.5], [-0.1, 0.5, -0.9], [0.1, 0.6, 1.7], [0.0, 0.2, 2.6]]) mirror.box(x, y, 0.03, 0.006, 0.5, 0.004, 'black', { rx: -0.1, rz: a });
  mirror.box(0.18, 0.75, 0.031, 0.2, 0.25, 0.003, 'black', { rx: -0.1, rz: 0.3 }); // missing piece
  cm.col(-0.45, 0, -0.22, 0.45, 1.5, 0.22);
  for (let i = 0; i < 7; i++) cm.box((r() - 0.5) * 0.7, 0.001, 0.25 + r() * 0.4, 0.03 + r() * 0.07, 0.004, 0.02 + r() * 0.06, 'mirror', { ry: r() * 3, cast: false });
  // old crib
  crib(K(b, 0.0, 6.0, Math.PI), { mat: 'wood_old', blanket: 'fabric_white', broken: true, doll: true });
  // sheets
  sheetCovered(K(b, -3.0, -6.0, 0.1), 1.4, 0.9, 0.7, { bump: [0.3, 0, 0.2] });
  sheetCovered(K(b, 8.0, 5.8, -0.2), 1.2, 0.8, 0.8, {});
  sheetCovered(K(b, 12.6, 5.6, 0.4), 0.8, 1.1, 0.8, { bump: [0, 0, 0.25] });
  // paintings leaning against the knee walls
  for (const [x, s, w, h] of [[-11.0, 1, 0.8, 0.6], [-10.2, 1, 0.6, 0.75], [2.5, -1, 0.9, 0.7], [-6.8, -1, 0.7, 0.55]]) {
    const P = K(b, x, s * (KZ - 0.12), s > 0 ? Math.PI : 0);
    P.box(0, 0, 0, w, h, 0.04, 'wood_dark', { rx: -0.15 }); P.box(0, 0.05, 0.022, w - 0.1, h - 0.1, 0.005, 'black', { rx: -0.15 });
  }
  // a fallen floor lamp and a rolled rug
  b.cyl(4.0, A + 0.08 - 0.75, 4.6, 0.015, 0.015, 1.5, 'brass', { rotZ: HP - 0.05, segments: 6 });
  b.cyl(4.8, A, 4.6, 0.2, 0.3, 0.25, 'fabric_red', { rotZ: 1.2, segments: 10, open: true });
  b.cyl(-1.0, A + 0.15 - 1.0, -6.6, 0.15, 0.15, 2.0, 'carpet_green', { rotZ: HP, segments: 10 });
  b.collider(-2.0, A, -6.75, 0.0, A + 0.3, -6.45);
  // dust sheets / rags on the floor
  for (let i = 0; i < 6; i++) b.box(-12 + r() * 24, A + 0.002, (r() < 0.5 ? -1 : 1) * (4.5 + r() * 2), 0.5 + r() * 0.5, 0.008, 0.4 + r() * 0.4, 'fabric_white', { collide: false, rotY: r() * 3, cast: false });
  // decay on the floor
  for (let i = 0; i < 6; i++) b.decal(-12 + i * 4.8 + r(), A + 0.004, (r() - 0.5) * 8, 'py', 'stain', 1.0 + r() * 1.2, { seed: 900 + i });
  b.decal(12.0, A + 0.006, -1.0, 'py', 'footprints', 1.4, { seed: 910, rot: HP });
  b.decal(6.0, A + 0.006, -0.3, 'py', 'footprints', 1.4, { seed: 911, rot: HP });
  b.decal(0.0, A + 0.006, 0.2, 'py', 'footprints', 1.4, { seed: 912, rot: HP });
  b.decal(-6.0, A + 0.006, 0.0, 'py', 'footprints', 1.4, { seed: 913, rot: HP });
  // cobwebs on the knee walls
  for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1; b.decal(-13 + i * 3.5, A + 0.75, s * (KZ - 0.035), s > 0 ? 'nz' : 'pz', 'cobweb', 0.9, { seed: 930 + i }); }

  // the rocking chair that rocks by itself
  const outer = new THREE.Group(); outer.position.set(-10.6, A, 2.6); outer.rotation.y = -HP - 0.5;
  const inner = new THREE.Group(); outer.add(inner);
  rockingChair(new Kit(b, 0, 0, 0, 0, inner), { shawl: 'fabric_white', cushion: 'fabric_brown' });
  b.add(outer, { static: false });
  b.collider(-10.95, A, 2.25, -10.25, A + 1.1, 2.95);
  b.onUpdate((dt, t) => { inner.rotation.x = Math.sin((t || 0) * 1.1) * 0.09; });

  // bare bulb hanging from the ridge
  b.cyl(0, 8.95, 0, 0.004, 0.004, roofHeightAt(0) - RAFTER_OFF - 0.22 - 8.95, 'black', { segments: 4, cast: false });
  b.cyl(0, 8.93, 0, 0.018, 0.022, 0.05, 'brass', { segments: 8 });
  b.light(0, 8.87, 0, { color: 0xffd8a0, intensity: 2.6, distance: 10, flicker: 0.3 });
}

function shrine(b) {
  const r = rng(1001);
  const S = K(b, -14.3, 0, HP); // front faces +x
  // altar: an old table covered with a black cloth
  for (const x of [-0.6, 0.6]) for (const z of [-0.22, 0.22]) S.box(x, 0, z, 0.05, 0.6, 0.05, 'wood_old');
  S.box(0, 0.6, 0, 1.4, 0.04, 0.55, 'wood_old');
  S.box(0, 0.64, 0, 1.45, 0.01, 0.6, 'black');
  S.box(0, 0.25, 0.3, 1.45, 0.39, 0.01, 'black', { rx: 0.05 });
  S.col(-0.72, 0, -0.3, 0.72, 0.65, 0.32);
  // board nailed to the gable behind it, scrawled over
  S.box(0, 0.3, -0.42, 1.8, 1.6, 0.03, 'wood_old');
  S.decal(0, 1.15, -0.404, 'pz', 'writing', 1.3, { seed: 1002 });
  S.decal(0.55, 1.6, -0.404, 'pz', 'hand', 0.25, { seed: 1003 });
  for (let i = 0; i < 5; i++) S.box(-0.7 + i * 0.33, 0.6 + (i % 2) * 0.5 + r() * 0.2, -0.402, 0.12, 0.16, 0.003, 'paper', { rz: (r() - 0.5) * 0.4 });
  S.box(0, 1.4, -0.4, 0.03, 0.5, 0.02, 'wood_dark'); S.box(0, 1.52, -0.4, 0.3, 0.03, 0.02, 'wood_dark'); // inverted cross bar
  // altar items: skull, bowl of blood, dolls, bones, dead flowers
  S.sph(0, 0.74, 0.0, 0.09, 'bone', { scale: [1, 0.9, 1.15] }); S.box(0, 0.65, 0.05, 0.1, 0.06, 0.08, 'bone');
  for (const x of [-0.035, 0.035]) S.sph(x, 0.75, 0.085, 0.022, 'black');
  S.cyl(0.35, 0.65, 0.05, 0.09, 0.06, 0.05, 'brass', { seg: 10 }); S.cyl(0.35, 0.69, 0.05, 0.08, 0.08, 0.005, 'blood', { seg: 10 });
  S.sph(-0.4, 0.71, 0.05, 0.045, 'porcelain_dirty'); S.box(-0.4, 0.65, -0.03, 0.09, 0.03, 0.15, 'fabric_white', { ry: 0.3 });
  for (let i = 0; i < 3; i++) S.box(-0.2 + i * 0.12, 0.655, 0.18, 0.015, 0.012, 0.14, 'bone', { ry: r() * 3 });
  for (let i = 0; i < 4; i++) S.box(0.55, 0.65, 0.0, 0.008, 0.25, 0.008, 'leaves_dead', { rx: (i - 1.5) * 0.3, rz: 0.2 });
  // candles: two lit (lights) + several burnt-down ones with tiny flames
  const [c1x, , c1z] = S.wp(-0.6, 0, 0.12), [c2x, , c2z] = S.wp(0.6, 0, 0.12);
  b.candle(c1x, A + 0.65, c1z, { h: 0.22, intensity: 1.5, distance: 5 });
  b.candle(c2x, A + 0.65, c2z, { h: 0.15, intensity: 1.2, distance: 4.5 });
  for (const [x, z, h] of [[-0.25, 0.2, 0.08], [0.2, 0.22, 0.12], [-0.5, -0.12, 0.06]]) { S.cyl(x, 0.65, z, 0.02, 0.025, h, 'wax', { seg: 8 }); S.flame(x, 0.65 + h + 0.005, z); }
  // pentagram on the floor with a ring of candles
  const px = -12.4, pz = 0;
  b.decal(px, A + 0.006, pz, 'py', 'pentagram', 2.6, { seed: 1010 });
  b.decal(px + 0.3, A + 0.008, pz + 1.6, 'py', 'writing', 1.2, { seed: 1011, rot: 0.3 });
  b.decal(px - 0.2, A + 0.008, pz - 1.7, 'py', 'writing', 1.1, { seed: 1012, rot: 2.8 });
  b.decal(px + 0.6, A + 0.009, pz + 0.3, 'py', 'blood', 0.4, { seed: 1013 });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.3, x = px + Math.cos(a) * 1.25, z = pz + Math.sin(a) * 1.25, h = 0.06 + r() * 0.12;
    b.cyl(x, A, z, 0.025, 0.03, h, 'wax', { segments: 8 });
    if (i % 2 === 0) b.add(new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.04, 6), b.m('flame')).translateX(x).translateY(A + h + 0.025).translateZ(z), { cast: false });
    b.box(x, A + 0.001, z, 0.09, 0.004, 0.09, 'wax', { collide: false, cast: false }); // melted wax puddle
  }
}

function markers(b) {
  const N = (id, x, z) => b.nav(id, x, A, z);
  N(NAV.ATTIC_TOP, 13.9, -2.3);
  N('a_east', 10.0, 0.0); N('a_center', 2.0, 0.0); N('a_west', -6.0, 0.5); N('a_shrine', -11.4, -1.2);
  N('a_north', 2.0, 4.0); N('a_south', -2.0, -4.0); N('a_ne', 10.5, 3.8);
  b.link(NAV.ATTIC_TOP, 'a_east', 'a_center', 'a_west', 'a_shrine');
  b.link('a_center', 'a_north'); b.link('a_center', 'a_south'); b.link('a_east', 'a_ne');
  // relic + item spots in the attic
  b.relicSpot(-14.0, A + 0.66, -0.35);  // shrine
  b.relicSpot(9.5, A + 0.45, -6.2);     // open trunk
  b.relicSpot(0.0, A + 0.42, 6.0);      // old crib
  b.relicSpot(-8.0, A + 0.62, -6.3);    // closed trunk
  b.itemSpot(2.0, A + 0.02, -1.6);
  b.itemSpot(-3.0, A + 0.92, -6.0);     // on the sheet
}
