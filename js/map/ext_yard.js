// ============================================================================
//  Blackwood Manor – yard: terrain, fence & gates, trees, graveyard + crypt,
//  shed, well, car, lamps, clutter, exterior nav/rooms/markers.
// ============================================================================
import * as THREE from 'three';
import { YARD, NAV } from './layout.js';
import { V, Local, slopeX, slopeZ, rng } from './ext_util.js';

const TY = -0.6; // terrain top
const GRAVE = { x1: -26, z1: 4.5, x2: -25, z2: 6.5 };

export function buildYard(b, B, R) {
  terrain(b, B, R);
  fences(b, B, R);
  graveyard(b, B, R);
  shed(b, B, R);
  well(b, B);
  car(b, B);
  lamps(b, B);
  trees(b, B);
  bushes(b, B, R);
  clutter(b, B, R);
  navAndMarkers(b);
}

// ---------------------------------------------------------------------------
function terrain(b, B, R) {
  b.slab(-46, -40, 46, 42, TY, { t: 0.4, top: 'grass', bottom: 'dirt', edge: 'dirt',
    holes: [[-15.15, -10.15, 15.15, 10.15], [GRAVE.x1, GRAVE.z1, GRAVE.x2, GRAVE.z2]] });
  const path = (x1, z1, x2, z2, h = 0.012) => b.box((x1 + x2) / 2, TY, (z1 + z2) / 2, x2 - x1, h, z2 - z1, 'dirt', { collide: false, cast: false });
  path(-1.25, 14.6, 1.25, 33.9);              // front walk
  path(20.5, -7.5, 24.5, 33.9);              // driveway
  path(9.6, -13.3, 20.5, -12.3);             // drive -> back stoop
  path(8.2, -22.4, 9.4, -12.8);              // stoop -> shed
  path(-22.0, -0.7, -15.3, 0.7);             // side yard -> graveyard gate
  // irregular blobs (slightly different heights to avoid z-fighting)
  const blob = (x, z, w, d, rot, k) => b.box(x, TY, z, w, 0.016 + k * 0.003, d, 'dirt', { collide: false, cast: false, rotY: rot });
  let k = 0;
  for (let z = 15.5; z < 33; z += 1.7) { blob((R() - 0.5) * 1.2, z, 1.0 + R() * 0.8, 0.9 + R() * 0.6, R() * 3, (k++) % 3); }
  for (let z = -6; z < 33; z += 2.3) { blob(22.5 + (R() - 0.5) * 3, z, 1.3 + R(), 1.2 + R(), R() * 3, (k++) % 3); }
  blob(0, 23, 4.6, 3.6, 0.2, 1); blob(-1, 22.2, 2.4, 2.0, 0.9, 2);
  blob(-29, 0, 5, 2.2, 0.1, 1); blob(-28, 3, 1.2, 6, 0.05, 2); blob(-29.5, -3.4, 4, 1.4, 0, 0);
}

// ---------------------------------------------------------------------------
function fenceLine(I, R, x1, z1, x2, z2, o = {}) {
  const h = o.h ?? 2.0, y = TY, step = o.step ?? 0.24, postN = Math.max(1, Math.round((o.post ?? 2.4) / step));
  const len = Math.hypot(x2 - x1, z2 - z1), alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1);
  const n = Math.max(1, Math.round(len / step));
  for (const ry of (o.rails || [0.18, h - 0.35])) {
    if (alongX) I.box((x1 + x2) / 2, y + ry, z1, len, 0.04, 0.03); else I.box(x1, y + ry, (z1 + z2) / 2, 0.03, 0.04, len);
  }
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
    if (i % postN === 0 || i === n) {
      I.box(x, y, z, 0.08, h + 0.12, 0.08);
      I.sphere(x, y + h + 0.17, z, 0.06, { seg: 6, seg2: 4 });
    } else {
      const r = R();
      if (r < 0.025) continue; // missing picket
      const bent = r > 0.97 ? (R() - 0.5) * 0.4 : 0;
      const ph = h - 0.1 - (r < 0.06 ? 0.4 : 0);
      I.box(x, y, z, 0.022, ph, 0.022, alongX ? { rotZ: bent } : { rotX: bent });
      if (!bent) I.cyl(x, y + ph, z, 0, 0.035, 0.12, { seg: 4 });
    }
  }
}

function gate(b, B, cx, z, halfW) {
  const I = B('iron');
  for (const s of [-1, 1]) {
    const px = cx + s * (halfW + 0.3);
    b.box(px, TY, z, 0.6, 2.7, 0.6, 'stone');
    b.box(px, TY + 2.7, z, 0.75, 0.15, 0.75, 'stone_dark', { collide: false });
    b.sphere(px, TY + 3.07, z, 0.22, 'stone', { segments: 10 });
    // leaf
    const a1 = cx + s * 0.03, a2 = cx + s * halfW;
    const topY = (x) => TY + 2.05 + 0.4 * (1 - Math.pow(Math.abs(x - cx) / halfW, 2));
    for (const ry of [0.12, 0.75, 1.6]) I.box((a1 + a2) / 2, TY + ry, z, Math.abs(a2 - a1), 0.05, 0.04);
    let prev = null;
    for (let i = 0; i <= 12; i++) {
      const x = a1 + (a2 - a1) * i / 12, p = V(x, topY(x), z);
      if (prev) I.beam(prev, p, 0.04, 0.04, { extra: 0.02 });
      prev = p;
    }
    for (let x = a1; s > 0 ? x <= a2 + 1e-3 : x >= a2 - 1e-3; x += s * 0.12) {
      const ty = topY(x);
      I.box(x, TY + 0.12, z, 0.022, ty - TY - 0.12, 0.022);
      I.cyl(x, ty, z, 0, 0.04, 0.16, { seg: 4 });
    }
    for (let i = 0; i < 3; i++) {
      const x = a1 + (a2 - a1) * (0.2 + i * 0.3);
      I.torus(x, TY + 1.0, z, 0.12, 0.012, { rs: 3, ts: 12 });
      I.torus(x, TY + 1.35, z, 0.12, 0.012, { rs: 3, ts: 12 });
    }
  }
  // chain + padlock
  const Rs = B('rust');
  for (let i = 0; i < 9; i++) Rs.torus(cx + (i - 4) * 0.045, TY + 1.15 - Math.abs(i - 4) * 0.03, z + 0.04, 0.03, 0.007, { rotX: i % 2 ? Math.PI / 2 : 0, rs: 3, ts: 8 });
  b.box(cx, TY + 0.92, z + 0.05, 0.1, 0.12, 0.04, 'rust', { collide: false });
}

function fences(b, B, R) {
  const I = B('iron');
  const { x1, x2, z1, z2 } = YARD;
  fenceLine(I, R, x1, z2, -2.8, z2);
  fenceLine(I, R, 2.8, z2, 19.6, z2);
  fenceLine(I, R, 25.4, z2, x2, z2);
  fenceLine(I, R, x1, z1, x2, z1);
  fenceLine(I, R, x1, z1, x1, z2);
  fenceLine(I, R, x2, z1, x2, z2);
  gate(b, B, 0, z2, 2.2);
  gate(b, B, 22.5, z2, 2.3);
  // tall invisible boundary colliders
  b.collider(x1 - 0.3, -2, z2 - 0.12, x2 + 0.3, 8, z2 + 0.3);
  b.collider(x1 - 0.3, -2, z1 - 0.3, x2 + 0.3, 8, z1 + 0.12);
  b.collider(x1 - 0.3, -2, z1, x1 + 0.12, 8, z2);
  b.collider(x2 - 0.12, -2, z1, x2 + 0.3, 8, z2);
  // mailbox by the gate
  b.box(3.4, TY, 32.9, 0.1, 1.1, 0.1, 'wood_old');
  b.box(3.4, TY + 1.1, 32.9, 0.24, 0.22, 0.48, 'rust', { collide: false, rotZ: 0.06 });
  b.cyl(3.4, TY + 1.21, 32.66, 0.12, 0.12, 0.48, 'rust', { segments: 10, rotX: Math.PI / 2 });
  b.box(3.54, TY + 1.2, 33.0, 0.02, 0.22, 0.05, 'painted_black', { collide: false, rotX: 0.9 });
}

// ---------------------------------------------------------------------------
function headstone(b, B, x, z, type, R) {
  const L = new Local(b, x, TY, z, (R() - 0.5) * 0.5, (R() - 0.5) * 0.28, (R() - 0.5) * 0.22);
  const mat = type === 4 ? 'marble' : (R() < 0.5 ? 'stone' : 'stone_dark');
  if (type === 0 || type === 4) {
    L.box(0, -0.15, 0, 0.62, 1.0, 0.14, mat, { collide: true });
    L.cyl(0, 0.85 - 0.07, 0, 0.31, 0.31, 0.14, mat, { rotX: Math.PI / 2, seg: 12 });
    L.box(0, -0.12, 0, 0.8, 0.2, 0.3, 'stone_dark');
  } else if (type === 1) {
    L.box(0, -0.15, 0, 0.14, 1.45, 0.12, mat, { collide: true });
    L.box(0, 0.8, 0, 0.55, 0.13, 0.12, mat);
    L.box(0, -0.12, 0, 0.45, 0.22, 0.3, 'stone_dark');
  } else if (type === 2) {
    L.box(0, -0.15, 0, 0.6, 0.35, 0.6, 'stone_dark', { collide: true });
    L.box(0, 0.2, 0, 0.38, 1.4, 0.38, 'marble');
    L.cyl(0, 1.6, 0, 0, 0.27, 0.35, 'marble', { seg: 4, rotY: Math.PI / 4 });
  } else {
    L.box(0, -0.15, 0, 0.5, 0.55, 0.11, mat, { collide: true });
  }
  if (type !== 2 && R() < 0.7) B('dirt').sphere(x + (R() - 0.5) * 0.1, TY - 0.05, z + 1.0, 0.5, { scale: [0.85, 0.25, 1.9] });
}

function graveyard(b, B, R) {
  const I = B('iron');
  const gx1 = -36, gx2 = -22, gz1 = -12, gz2 = 10;
  const o = { h: 1.2, step: 0.16, post: 2.0, rails: [0.12, 0.95] };
  fenceLine(I, R, gx1, gz1, gx2, gz1, o);
  fenceLine(I, R, gx1, gz2, gx2, gz2, o);
  fenceLine(I, R, gx1, gz1, gx1, gz2, o);
  fenceLine(I, R, gx2, gz1, gx2, -0.9, o);
  fenceLine(I, R, gx2, 0.9, gx2, gz2, o);
  b.collider(gx1 - 0.1, TY, gz1 - 0.1, gx2 + 0.1, TY + 2, gz1 + 0.1);
  b.collider(gx1 - 0.1, TY, gz2 - 0.1, gx2 + 0.1, TY + 2, gz2 + 0.1);
  b.collider(gx1 - 0.1, TY, gz1, gx1 + 0.1, TY + 2, gz2);
  b.collider(gx2 - 0.1, TY, gz1, gx2 + 0.1, TY + 2, -0.9);
  b.collider(gx2 - 0.1, TY, 0.9, gx2 + 0.1, TY + 2, gz2);
  // open gate leaf (swung inward)
  for (let x = -22.05; x > -22.9; x -= 0.12) { I.box(x, TY + 0.05, -0.82, 0.022, 1.1, 0.022); I.cyl(x, TY + 1.15, -0.82, 0, 0.035, 0.1, { seg: 4 }); }
  for (const ry of [0.12, 0.95]) I.box(-22.47, TY + ry, -0.82, 0.86, 0.04, 0.03);
  // headstones
  const stones = [[-24.5, -3, 0], [-24.5, -6, 1], [-24.6, -9, 3], [-26.5, -10.5, 0], [-29.5, -11, 2], [-34.5, -11, 1],
    [-35, -3, 0], [-35, 1, 3], [-33, 3, 1], [-35, 6, 0], [-32.5, 8.5, 2], [-30, 8.8, 0], [-25, 8.6, 1],
    [-31.5, 2.5, 0], [-31, 5.5, 3], [-33.5, -1.5, 1], [-24, 1.8, 3], [-34.8, -7, 0]];
  for (const [x, z, t] of stones) headstone(b, B, x, z, t, R);
  headstone(b, B, -25.5, 7.25, 4, R);
  // fresh open grave
  const D = B('dirt');
  const { x1, z1, x2, z2 } = GRAVE;
  D.box(x1 - 0.15, -2.4, (z1 + z2) / 2, 0.3, 1.4, z2 - z1 + 0.6);
  D.box(x2 + 0.15, -2.4, (z1 + z2) / 2, 0.3, 1.4, z2 - z1 + 0.6);
  D.box((x1 + x2) / 2, -2.4, z1 - 0.15, x2 - x1, 1.4, 0.3);
  D.box((x1 + x2) / 2, -2.4, z2 + 0.15, x2 - x1, 1.4, 0.3);
  D.box((x1 + x2) / 2, -2.5, (z1 + z2) / 2, x2 - x1, 0.2, z2 - z1);
  b.box(-25.5, -2.3, 5.5, 0.6, 0.3, 1.75, 'wood_dark', { collide: false });
  b.box(-25.45, -2.0, 5.5, 0.62, 0.04, 1.77, 'wood_dark', { collide: false, rotY: 0.08, rotZ: 0.05 });
  b.collider(x1, -2.3, z1, x2, TY + 1.2, z2);
  D.sphere(-24.2, TY, 5.5, 0.65, { scale: [1.0, 0.55, 1.6], seg: 8, seg2: 6 });
  D.sphere(-24.0, TY, 4.6, 0.4, { scale: [1, 0.5, 1] });
  b.collider(-24.85, TY, 4.4, -23.6, TY + 0.45, 6.5);
  B('wood_old').beam(V(-24.15, TY + 0.25, 5.2), V(-24.0, TY + 1.35, 4.95), 0.04, 0.04);
  B('rust').beam(V(-24.17, TY + 0.05, 5.24), V(-24.15, TY + 0.33, 5.2), 0.22, 0.02);
  b.decal(-23.2, TY + 0.002, 4.0, 'py', 'footprints', 1.2, { rot: 0.6 });
  b.decal(-21.0, TY + 0.002, 2.8, 'py', 'footprints', 1.2, { rot: 0.9, seed: 2 });
  // broken lantern near the grave
  b.box(-23.4, TY, 6.8, 0.16, 0.25, 0.16, 'iron', { collide: false, rotZ: 1.4 });

  mausoleum(b, B, R);
}

function mausoleum(b, B, R) {
  const cx = -31, cz = -7, y0 = TY, fl = -0.45;
  b.box(cx, y0, cz, 4.4, 0.15, 5.4, 'stone_dark');
  b.box(cx, y0, -4.1, 1.8, 0.075, 0.4, 'stone_dark');
  const WM = 'marble_dark', hh = 3.05;
  b.box(cx, fl, -9.35, 4.0, hh, 0.3, WM);
  b.box(-32.85, fl, -7.0, 0.3, hh, 4.4, WM);
  b.box(-29.15, fl, -7.0, 0.3, hh, 4.4, WM);
  b.box(-32.3, fl, -4.65, 1.4, hh, 0.3, WM);
  b.box(-29.7, fl, -4.65, 1.4, hh, 0.3, WM);
  b.box(cx, 1.75, -4.65, 1.2, 0.85, 0.3, WM);
  b.box(cx, 2.6, cz, 4.3, 0.35, 5.3, 'marble', { collide: false });
  slopeX(b, -9.85, -4.15, -33.45, 2.92, cx, 3.8, 0.14, 'stone_dark');
  slopeX(b, -9.85, -4.15, -28.55, 2.92, cx, 3.8, 0.14, 'stone_dark');
  const tri = new THREE.Shape(); tri.moveTo(-2.15, 2.95); tri.lineTo(2.15, 2.95); tri.lineTo(0, 3.78); tri.closePath();
  for (const z of [-4.55, -9.65]) {
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false }), b.m('marble'));
    m.position.set(cx, 0, z); b.add(m);
  }
  for (const x of [-31.95, -30.05]) {
    b.cyl(x, fl, -4.2, 0.13, 0.15, 3.05, 'marble', { segments: 10, collide: true });
    b.box(x, fl, -4.2, 0.36, 0.12, 0.36, 'marble', { collide: false });
  }
  b.decal(cx, 2.15, -4.5, 'pz', 'writing', 0.55, { aspect: 2.2, seed: 3 });
  // half-open iron door
  const Lg = new Local(b, -31.6, fl, -4.45, -1.2);
  const I = B('iron');
  for (let x = 0.05; x < 1.18; x += 0.1) I.box(x, 0.02, 0, 0.022, 2.1, 0.022, { frame: Lg.m });
  for (const y of [0.05, 1.0, 2.08]) I.box(0.6, y, 0, 1.18, 0.05, 0.035, { frame: Lg.m });
  // interior
  b.box(-32.25, fl, -7.8, 0.8, 0.8, 2.4, 'stone_dark');
  b.box(-32.2, fl + 0.8, -7.75, 0.9, 0.07, 2.5, 'marble', { collide: false, rotY: 0.12 });
  b.box(cx, 0.6, -9.05, 2.4, 0.05, 0.3, 'marble', { collide: false });
  for (const dx of [-0.8, -0.2, 0.5]) b.cyl(cx + dx, 0.65, -9.05, 0.07, 0.1, 0.28, 'brass', { segments: 8 });
  b.candle(-32.3, fl + 0.87, -6.75, { intensity: 1.0, distance: 4.5 });
  b.cyl(-32.15, fl + 0.87, -6.95, 0.02, 0.025, 0.08, 'wax', { segments: 8 });
  b.decal(-30.9, 1.2, -9.2, 'pz', 'writing', 1.0, { seed: 4 });
  b.decal(-29.3, 2.2, -5.2, 'nx', 'cobweb', 0.9);
  b.decal(-32.7, 2.2, -8.8, 'px', 'cobweb', 0.9, { seed: 2 });
  b.decal(-31.0, fl + 0.003, -6.0, 'py', 'stain', 1.2);
  b.hideSpot(-30.3, fl, -8.4, Math.PI, 'Hide in the crypt');
  b.relicSpot(-32.3, fl + 0.87, -7.6);
  b.room('Crypt', -33, -9.5, -29, -4.5, TY);
}

// ---------------------------------------------------------------------------
function shed(b, B, R) {
  const x1 = 6.25, x2 = 9.75, z1 = -25.5, z2 = -22.5, fy = -0.5, h = 2.3, t = 0.08;
  b.box((x1 + x2) / 2, TY, (z1 + z2) / 2, x2 - x1, 0.1, z2 - z1, 'wood_old');
  const wo = { y: fy, h, t, mat: 'wood_old', baseboard: false };
  b.wallX(z1 + t / 2, x1, x2, wo);
  b.wallX(z2 - t / 2, x1, x2, { ...wo, openings: [{ at: 8, w: 1.0, kind: 'hole', top: 2.0 }] });
  b.wallZ(x1 + t / 2, z1 + t, z2 - t, { ...wo, openings: [{ at: -24.4, w: 0.7, kind: 'hole', bottom: 0.9, top: 1.5 }] });
  b.wallZ(x2 - t / 2, z1 + t, z2 - t, { ...wo, openings: [{ at: -23.6, w: 0.5, kind: 'hole', bottom: 0.4, top: 1.3 }] });
  // sagging roof + collapsed section
  slopeZ(b, 6.05, 9.95, -25.75, 1.82, -22.25, 1.95, 0.06, ['wood_old', 'wood_old', 'shingles', 'wood_old', 'wood_old', 'wood_old'], {});
  b.box(6.75, 0.6, -23.6, 1.0, 0.05, 1.6, 'wood_old', { collide: false, rotZ: 0.75, rotX: 0.1 });
  b.box(6.9, -0.5, -22.9, 0.12, 0.05, 1.5, 'wood_old', { collide: false, rotY: 0.6 });
  // door hanging off its hinge
  const Ld = new Local(b, 7.5, fy, -22.46, -2.1, 0, 0.12);
  Ld.box(0.48, 0.05, 0, 0.95, 1.95, 0.04, 'wood_old');
  // workbench + tools
  b.box(7.15, fy, -25.1, 1.6, 0.9, 0.6, 'wood_dark');
  b.box(6.75, fy + 0.9, -25.2, 0.3, 0.12, 0.2, 'rust', { collide: false });
  b.box(7.6, fy + 0.9, -25.05, 0.45, 0.02, 0.12, 'metal', { collide: false, rotY: 0.3 });
  b.box(6.4, fy + 1.4, -25.42, 1.0, 0.03, 0.12, 'wood_dark', { collide: false });
  for (const x of [6.5, 6.75, 7.0]) b.cyl(x, fy + 1.43, -25.4, 0.05, 0.05, 0.14, 'glass_dirty', { segments: 8, cast: false });
  const W = B('wood_old'), M = B('rust');
  W.beam(V(9.55, fy, -25.2), V(9.6, fy + 1.7, -25.35), 0.035, 0.035);       // rake
  M.box(9.58, fy + 1.55, -25.35, 0.4, 0.04, 0.06);
  W.beam(V(9.3, fy + 1.9, -25.42), V(8.2, fy + 1.6, -25.42), 0.035, 0.035); // scythe on the wall
  M.beam(V(8.2, fy + 1.6, -25.4), V(8.55, fy + 1.1, -25.4), 0.03, 0.12);
  b.cyl(9.3, fy, -23.2, 0.25, 0.22, 0.6, 'rust', { segments: 10, collide: true });   // barrel
  b.decal(8.0, fy + 0.002, -24.0, 'py', 'stain', 1.5, { seed: 5 });
  b.decal(6.33, 1.4, -25.3, 'px', 'cobweb', 0.9);
  b.hideSpot(8.9, fy, -24.8, Math.PI, 'Hide in the shed');
  b.relicSpot(7.0, fy + 0.9, -25.15);
  b.itemSpot(6.9, fy, -23.2);
  b.room('Tool Shed', x1, z1, x2, z2, TY);
  // loose planks outside
  for (let i = 0; i < 4; i++) b.box(10.3 + i * 0.12, TY, -24 + i * 0.3, 0.15, 0.03, 1.8, 'wood_old', { collide: false, rotY: 0.3 + i * 0.4 });
}

// ---------------------------------------------------------------------------
function well(b, B) {
  const x = -12, z = -20;
  b.cyl(x, TY, z, 0.85, 0.92, 0.75, 'stone', { segments: 10, collide: true });
  b.cyl(x, TY + 0.6, z, 0.7, 0.7, 0.02, 'black', { segments: 10 });
  b.cyl(x, TY + 0.75, z, 0.9, 0.9, 0.06, 'stone_dark', { segments: 10, open: true });
  for (const s of [-1, 1]) b.box(x + s * 0.95, TY, z, 0.12, 2.2, 0.12, 'wood_old');
  b.cyl(x - 1.05, TY + 1.4, z, 0.06, 0.06, 2.1, 'wood_old', { rotZ: Math.PI / 2, segments: 8 });
  slopeZ(b, x - 1.25, x + 1.25, z - 0.85, TY + 1.95, z, TY + 2.45, 0.05, 'shingles');
  slopeZ(b, x - 1.25, x + 1.25, z + 0.85, TY + 1.95, z, TY + 2.45, 0.05, 'shingles');
  b.cyl(x, TY + 0.95, z, 0.012, 0.012, 0.5, 'fabric_brown', { segments: 4 });
  b.cyl(x, TY + 0.72, z, 0.14, 0.11, 0.24, 'wood_old', { segments: 8 });
  B('iron').beam(V(x + 1.05, TY + 1.45, z), V(x + 1.2, TY + 1.15, z), 0.03, 0.03);
  b.relicSpot(x + 0.78, TY + 0.81, z + 0.2);
}

// ---------------------------------------------------------------------------
function car(b, B) {
  const L = new Local(b, 22.8, TY, -3.0, 0.15);
  L.box(0, 0.32, 0, 1.8, 0.55, 4.6, 'car_paint', { collide: true });
  L.box(0, 0.87, 1.45, 1.7, 0.04, 1.45, 'car_paint', { rotX: -0.12 });        // hood ajar
  L.box(0, 0.87, -0.45, 1.66, 0.08, 2.1, 'car_paint');
  L.box(0, 1.47, -0.55, 1.56, 0.06, 1.7, 'car_paint');
  for (const sx of [-1, 1]) for (const zz of [0.55, -0.4, -1.35]) L.box(sx * 0.76, 0.95, zz, 0.06, 0.52, 0.06, 'car_paint');
  L.box(0, 0.95, 0.56, 1.5, 0.52, 0.02, 'glass_dirty', { rotX: 0.3, cast: false });
  L.box(0, 0.95, -1.42, 1.5, 0.5, 0.02, 'glass_dirty', { rotX: -0.3, cast: false });
  L.box(0.77, 0.95, -0.4, 0.02, 0.5, 1.8, 'glass_dirty', { cast: false });   // other side window is smashed
  L.box(0, 0.7, -0.4, 1.4, 0.12, 0.6, 'fabric_brown');
  for (const [sx, zz, flat] of [[-1, 1.5, 0], [1, 1.5, 0], [-1, -1.5, 1], [1, -1.5, 0]]) {
    const r = 0.36, yc = flat ? 0.26 : 0.36;
    L.cyl(sx * 0.88, yc - 0.12, zz, r, r, 0.24, 'rubber', { rotZ: Math.PI / 2, seg: 10 });
    L.cyl(sx * 1.01, yc - 0.01, zz, 0.18, 0.18, 0.02, 'rust', { rotZ: Math.PI / 2, seg: 10 });
  }
  for (const sx of [-1, 1]) L.sphere(sx * 0.6, 0.6, 2.31, 0.11, 'glass_dirty');
  L.box(0, 0.3, 2.33, 1.9, 0.12, 0.1, 'rust');
  L.box(0, 0.3, -2.33, 1.9, 0.12, 0.1, 'rust');
  L.box(0.905, 0.4, 0.8, 0.02, 0.3, 0.9, 'rust');
  L.box(-0.905, 0.35, -1.2, 0.02, 0.25, 1.1, 'rust');
  L.box(0.3, 0.875, 1.3, 0.6, 0.01, 0.5, 'rust', { rotX: -0.12 });
  b.itemSpot(22.95, 0.32, -0.9);
  b.decal(22.8, TY + 0.002, -3.4, 'py', 'stain', 2.4, { seed: 6 });
}

// ---------------------------------------------------------------------------
function lampPost(b, B, x, z, lit, tilt = 0) {
  const L = new Local(b, x, TY, z, 0, 0, tilt);
  L.cyl(0, 0, 0, 0.12, 0.16, 0.45, 'iron', { seg: 8 });
  L.cyl(0, 0.45, 0, 0.045, 0.055, 2.75, 'iron', { seg: 8 });
  L.cyl(0, 3.2, 0, 0.09, 0.05, 0.08, 'iron', { seg: 8 });
  L.box(0, 3.28, 0, 0.26, 0.04, 0.26, 'iron');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.box(sx * 0.11, 3.32, sz * 0.11, 0.025, 0.42, 0.025, 'iron');
  if (lit) L.box(0, 3.32, 0, 0.2, 0.42, 0.2, 'glass_dirty', { cast: false });
  L.cyl(0, 3.74, 0, 0.0, 0.2, 0.2, 'iron', { seg: 4, rotY: Math.PI / 4 });
  b.collider(x - 0.16, TY, z - 0.16, x + 0.16, TY + 3.2, z + 0.16);
  if (lit) b.light(x, TY + 3.5, z, { color: 0xffc070, intensity: 3.2, distance: 11, flicker: 0.4 });
}
function lamps(b, B) {
  lampPost(b, B, -2.4, 18.0, true);
  lampPost(b, B, 2.4, 28.5, true);
  lampPost(b, B, -2.4, 28.5, false, 0.12);
  b.box(-2.1, TY, 28.7, 0.12, 0.01, 0.1, 'glass_dirty', { collide: false, cast: false, rotY: 0.5 });
}

// ---------------------------------------------------------------------------
function tree(b, B, x, z, H, r0, seed, extra) {
  const R = rng(seed);
  const bark = B('bark'), lv = B('leaves_dead');
  let p = V(x, TY - 0.1, z), rad = r0;
  const dir = V(0, 1, 0);
  const segs = 5, segLen = H / segs;
  const pts = [];
  for (let i = 0; i < segs; i++) {
    dir.x += (R() - 0.5) * 0.55; dir.z += (R() - 0.5) * 0.55; dir.y = 1; dir.normalize();
    const q = p.clone().addScaledVector(dir, segLen * (i === 0 ? 0.85 : 1));
    const r1 = r0 * (1 - (i + 1) / (segs + 1.2));
    bark.limb(p, q, rad, r1, i < 2 ? 9 : 7);
    pts.push({ p: q.clone(), r: r1 });
    p = q; rad = r1;
  }
  // roots
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + R();
    bark.limb(V(x, TY + 0.35, z), V(x + Math.cos(a) * r0 * 3.2, TY - 0.05, z + Math.sin(a) * r0 * 3.2), r0 * 0.5, r0 * 0.12, 5);
  }
  const branch = (s, d, len, r, depth) => {
    const mid = s.clone().addScaledVector(d, len * 0.5);
    mid.x += (R() - 0.5) * len * 0.25; mid.y += (R() - 0.3) * len * 0.2; mid.z += (R() - 0.5) * len * 0.25;
    const d2 = d.clone(); d2.x += (R() - 0.5) * 0.6; d2.y += (R() - 0.45) * 0.6; d2.z += (R() - 0.5) * 0.6; d2.normalize();
    const e = mid.clone().addScaledVector(d2, len * 0.5);
    bark.limb(s, mid, r, r * 0.75, depth > 1 ? 6 : 5);
    bark.limb(mid, e, r * 0.75, r * 0.45, depth > 1 ? 6 : 4);
    if (depth > 0) {
      const n = 2 + (R() < 0.4 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const nd = d2.clone(); nd.x += (R() - 0.5) * 1.4; nd.y += (R() - 0.3) * 0.9; nd.z += (R() - 0.5) * 1.4; nd.normalize();
        branch(k === 0 ? e : mid, nd, len * (0.5 + R() * 0.2), r * 0.45, depth - 1);
      }
    } else {
      for (let k = 0; k < 3; k++) bark.limb(e, e.clone().add(V((R() - 0.5) * 0.7, (R() - 0.2) * 0.5, (R() - 0.5) * 0.7)), r * 0.4, 0.004, 3);
      if (R() < 0.45) for (let k = 0; k < 3; k++) lv.box(e.x + (R() - 0.5) * 0.4, e.y + (R() - 0.5) * 0.3, e.z + (R() - 0.5) * 0.4, 0.09, 0.004, 0.07, { rotX: R() * 3, rotY: R() * 3 });
    }
  };
  for (let i = 1; i < segs; i++) {
    const n = i === segs - 1 ? 3 : 1 + (R() < 0.6 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const a = R() * Math.PI * 2;
      const d = V(Math.cos(a), 0.35 + R() * 0.5, Math.sin(a)).normalize();
      branch(pts[i - 1].p, d, H * (0.42 - i * 0.04), pts[i - 1].r * 0.65, i < 3 ? 2 : 1);
    }
  }
  b.collider(x - r0 * 0.9, TY, z - r0 * 0.9, x + r0 * 0.9, TY + H * 0.6, z + r0 * 0.9);
  if (extra) extra(bark, pts);
}

function trees(b, B) {
  // big tree with tire swing
  tree(b, B, -9, 25.5, 9, 0.48, 11, (bark) => {
    bark.limb(V(-9, 3.6, 25.5), V(-7.6, 4.3, 25.4), 0.2, 0.14, 7);
    bark.limb(V(-7.6, 4.3, 25.4), V(-5.6, 4.5, 25.3), 0.14, 0.07, 6);
    bark.limb(V(-5.6, 4.5, 25.3), V(-4.6, 5.2, 25.6), 0.07, 0.02, 5);
    const sw = new THREE.Group(); sw.position.set(-6.4, 4.38, 25.35);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 3.2, 5), b.m('fabric_brown')); rope.position.y = -1.6; sw.add(rope);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.11, 6, 12), b.m('rubber')); tire.position.y = -3.2 - 0.3; tire.rotation.y = 1.2; tire.castShadow = true; sw.add(tire);
    b.add(sw, { static: false });
    b.onUpdate((dt, t) => { sw.rotation.z = Math.sin(t * 0.9) * 0.05; sw.rotation.x = Math.sin(t * 0.63 + 1) * 0.03; tire.rotation.y = 1.2 + Math.sin(t * 0.4) * 0.3; });
  });
  // hanging tree with noose
  tree(b, B, -24.5, 16.5, 8, 0.42, 12, (bark) => {
    bark.limb(V(-24.5, 3.2, 16.5), V(-23.0, 3.9, 16.6), 0.17, 0.11, 7);
    bark.limb(V(-23.0, 3.9, 16.6), V(-21.6, 4.2, 16.4), 0.11, 0.04, 6);
    const F = B('fabric_brown');
    F.limb(V(-22.3, 4.05, 16.5), V(-22.3, 2.3, 16.5), 0.018, 0.018, 4);
    F.torus(-22.3, 2.1, 16.5, 0.2, 0.02, { rs: 4, ts: 10, rotY: 0.4 });
    F.cyl(-22.3, 2.25, 16.5, 0.035, 0.035, 0.22, { seg: 6 });
  });
  const list = [[12.5, 27, 8.5, 0.42, 13], [30, 21, 7.5, 0.38, 14], [-31, 27, 8, 0.4, 15], [-23, -22, 9, 0.46, 16],
    [28, -21, 7.5, 0.38, 17], [-5, -27, 7, 0.35, 18], [33, 4, 8, 0.4, 19], [-35, -26, 6.5, 0.32, 20], [16, -27, 6, 0.3, 21],
    [-17.5, 30, 6, 0.3, 22]];
  for (const [x, z, h, r, s] of list) tree(b, B, x, z, h, r, s);
}

// ---------------------------------------------------------------------------
function bush(b, B, R, x, z, s) {
  const Lv = B('leaves'), Ld = B('leaves_dead'), bark = B('bark');
  for (let i = 0; i < 6; i++) {
    const a = R() * 6.28, d = R() * 0.45 * s;
    const M = i % 3 === 2 ? Ld : Lv;
    M.sphere(x + Math.cos(a) * d, TY + 0.25 * s + R() * 0.3 * s, z + Math.sin(a) * d, (0.35 + R() * 0.25) * s, { seg: 7, seg2: 5, scale: [1, 0.75, 1] });
  }
  for (let i = 0; i < 5; i++) {
    const a = R() * 6.28;
    bark.limb(V(x, TY, z), V(x + Math.cos(a) * 0.8 * s, TY + (0.6 + R() * 0.6) * s, z + Math.sin(a) * 0.8 * s), 0.025, 0.004, 3);
  }
  if (s > 0.8) b.collider(x - 0.5 * s, TY, z - 0.5 * s, x + 0.5 * s, TY + 0.9 * s, z + 0.5 * s);
}
function bushes(b, B, R) {
  const list = [[-13, 13.9, 1], [-9.5, 14.0, 0.9], [-5.5, 13.9, 1.1], [5, 13.9, 1], [9, 14.0, 0.9], [13, 13.9, 1.1], [16.6, 13.9, 1],
    [-16.3, 5, 1], [-16.3, -3, 0.9], [-16.4, -8, 1.1], [-6, -11.3, 1], [3, -11.3, 0.9], [-11, -11.3, 0.8],
    [16.4, -2, 1], [16.5, -8.4, 0.9], [18.9, 0.6, 1.0], [-20, 25, 1.2], [-14, 32, 1.1], [10, 32, 1.2], [33, 32, 1.3],
    [35, -10, 1.2], [-36.5, 18, 1.2], [26, 10, 1.0], [-6, -31, 1.1], [24, -30, 1.2], [-37, -18, 1.0]];
  for (const [x, z, s] of list) bush(b, B, R, x, z, s);
}

// ---------------------------------------------------------------------------
function clutter(b, B, R) {
  const Ld = B('leaves_dead'), Lv = B('leaves'), bark = B('bark');
  const inHouse = (x, z) => x > -15.4 && x < 15.4 && z > -10.4 && z < 10.4;
  const inGrave = (x, z) => x > GRAVE.x1 - 0.2 && x < GRAVE.x2 + 0.2 && z > GRAVE.z1 - 0.2 && z < GRAVE.z2 + 0.2;
  const onPorch = (x, z) => (x > -14.95 && x < 18.2 && z > 10.15 && z < 13.2) || (x > 15.15 && x < 18.2 && z > 2 && z < 10.15);
  const inTurret = (x, z) => Math.hypot(x + 16.25, z - 11.25) < 1.4;
  for (let i = 0; i < 1100; i++) {
    const x = YARD.x1 + R() * (YARD.x2 - YARD.x1), z = YARD.z1 + R() * (YARD.z2 - YARD.z1);
    if (inHouse(x, z) || inGrave(x, z) || inTurret(x, z)) continue;
    const y = onPorch(x, z) ? 0.002 : TY + 0.016 + R() * 0.004;
    Ld.box(x, y, z, 0.07 + R() * 0.05, 0.003, 0.05 + R() * 0.04, { rotY: R() * 6.28, rotX: (R() - 0.5) * 0.2 });
  }
  // extra leaves piled on porch near the walls
  for (let i = 0; i < 160; i++) {
    const x = -14.5 + R() * 32, z = 10.3 + R() * 0.9;
    Ld.box(x, 0.002 + R() * 0.004, z, 0.08, 0.003, 0.06, { rotY: R() * 6.28 });
  }
  // grass / weed tufts
  for (let i = 0; i < 380; i++) {
    const x = YARD.x1 + 0.5 + R() * (YARD.x2 - YARD.x1 - 1), z = YARD.z1 + 0.5 + R() * (YARD.z2 - YARD.z1 - 1);
    if (inHouse(x, z) || onPorch(x, z) || inGrave(x, z) || inTurret(x, z)) continue;
    if (Math.abs(x) < 3.2 && z > 13 && z < 34) continue;        // front walk / spawn
    if (x > 20 && x < 25 && z > -8) continue;                    // driveway
    const h = 0.2 + R() * 0.35, M = R() < 0.5 ? Lv : Ld;
    for (let k = 0; k < 3; k++) M.box(x + (R() - 0.5) * 0.15, TY, z + (R() - 0.5) * 0.15, 0.04, h, 0.006, { rotY: R() * 3.14, rotX: (R() - 0.5) * 0.5 });
  }
  // fallen sticks
  for (let i = 0; i < 70; i++) {
    const x = YARD.x1 + R() * (YARD.x2 - YARD.x1), z = YARD.z1 + R() * (YARD.z2 - YARD.z1);
    if (inHouse(x, z) || onPorch(x, z) || inGrave(x, z) || inTurret(x, z)) continue;
    const a = R() * 6.28, l = 0.4 + R() * 1.0;
    bark.limb(V(x, TY + 0.03, z), V(x + Math.cos(a) * l, TY + 0.02, z + Math.sin(a) * l), 0.025, 0.008, 4);
  }
  // old wheelbarrow + rusty tub in back yard
  b.box(-4, TY + 0.2, -18, 0.7, 0.35, 1.0, 'rust', { rotZ: 0.25 });
  b.cyl(-4.2, TY, -17.3, 0.18, 0.18, 0.06, 'rubber', { rotZ: Math.PI / 2, segments: 10 });
  b.cyl(14, TY, -18, 0.5, 0.42, 0.45, 'rust', { segments: 12, collide: true });
  b.decal(14, TY + 0.002, -18, 'py', 'stain', 1.6, { seed: 7 });
}

// ---------------------------------------------------------------------------
function navAndMarkers(b) {
  const n = (id, x, y, z) => b.nav(id, x, y, z);
  n(NAV.FRONT_OUT, 0, 0, 11.2);
  n('ext_steps_top', 0, 0, 12.4);
  n('ext_porch_w', -11.5, 0, 12.3);
  n('ext_porch_e', 10.5, 0, 12.4);
  n('ext_porch_ne', 16.6, 0, 12.4);
  n('ext_porch_east', 16.6, 0, 4.5);
  n('ext_steps_bot', 0, TY, 15.4);
  n('ext_path_a', 0, TY, 17.0);
  n('ext_spawn', 0, TY, 23.0);
  n('ext_path_b', 0, TY, 28.0);
  n('ext_gate', 0, TY, 32.5);
  n('ext_fw', -18.5, TY, 16.5);
  n('ext_w', -19, TY, 2);
  n('ext_bw', -19, TY, -14);
  n('ext_well', -12, TY, -17.5);
  n('ext_back', 0, TY, -14.5);
  n('ext_back_bot', 9, TY, -13.6);
  n(NAV.BACK_OUT, 9, 0, -11.2);
  n('ext_shed_front', 8, TY, -21.6);
  n('ext_shed_in', 8.3, -0.5, -23.8);
  n('ext_be', 20, TY, -14);
  n('ext_e', 20, TY, -1);
  n('ext_fe', 20, TY, 16);
  n('ext_drive', 22.5, TY, 26);
  n('ext_grave_gate', -21.2, TY, 0);
  n('ext_grave', -28, TY, 0);
  n('ext_grave_s', -28, TY, -3.5);
  n('ext_grave_n', -28, TY, 6);
  n('ext_crypt_door', -31, TY, -3.4);
  n('ext_crypt', -30.6, -0.45, -6.8);
  b.link(NAV.FRONT_OUT, NAV.FRONT_IN);
  b.link(NAV.BACK_OUT, NAV.BACK_IN);
  b.link(NAV.FRONT_OUT, 'ext_steps_top', 'ext_steps_bot', 'ext_path_a', 'ext_spawn', 'ext_path_b', 'ext_gate');
  b.link('ext_steps_top', 'ext_porch_w');
  b.link('ext_steps_top', 'ext_porch_e', 'ext_porch_ne', 'ext_porch_east');
  b.link('ext_path_a', 'ext_fw', 'ext_w', 'ext_bw', 'ext_back', 'ext_back_bot', NAV.BACK_OUT);
  b.link('ext_bw', 'ext_well');
  b.link('ext_back', 'ext_shed_front', 'ext_shed_in');
  b.link('ext_back_bot', 'ext_be', 'ext_e', 'ext_fe', 'ext_path_a');
  b.link('ext_fe', 'ext_drive');
  b.link('ext_w', 'ext_grave_gate', 'ext_grave', 'ext_grave_s', 'ext_crypt_door', 'ext_crypt');
  b.link('ext_grave', 'ext_grave_n');
  b.link('ext_fw', 'ext_grave_gate');

  // rooms (small ones first)
  b.room('Porch', -15, 10.15, 18.2, 13.2, 0);
  b.room('Porch', 15.15, 2, 18.2, 10.15, 0);
  b.room('Back Stoop', 8.1, -11.6, 9.9, -10.15, 0);
  b.room('Graveyard', -38, -14, -21, 13.2, TY);
  b.room('Front Yard', -38, 13.2, 38, 34, TY);
  b.room('West Yard', -21, -10.15, -15.15, 13.2, TY);
  b.room('Driveway', 15.15, -10.15, 38, 13.2, TY);
  b.room('Back Yard', -21, -32, 38, -10.15, TY);
  b.room('Back Yard', -38, -32, -21, -14, TY);

  // markers
  b.relicSpot(-24.6, TY, 7.9);          // by the fresh grave headstone
  b.itemSpot(-9.4, 0.695, 11.3);        // porch table
}
