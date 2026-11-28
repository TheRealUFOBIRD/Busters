// ============================================================================
//  Blackwood Manor – house exterior: foundation, porch, roof, gables, turret,
//  chimneys and facade trim. (exterior/basement agent)
// ============================================================================
import * as THREE from 'three';
import { ROOF, WINDOWS } from './layout.js';
import { V, Local, slopeZ, slopeX } from './ext_util.js';

export const FX = 15.15, FZ = 10.15;              // outer wall faces
const K = (ROOF.ridgeY - ROOF.eaveY) / ROOF.eaveZ; // roof slope
const TH = Math.atan(K);
const RY = ROOF.ridgeY;
const roofLine = (z) => RY - Math.abs(z) * K;      // roof underside

/** Box attached to an exterior wall face; off = gap from face, d = thickness. */
function wallBox(b, side, at, y, w, h, off, d, mat, o = {}) {
  const base = o.base ?? ((side === 'front' || side === 'back') ? FZ : FX);
  const c = base + off + d / 2, tilt = o.tilt || 0;
  const opt = { collide: false };
  if (side === 'front') return b.box(at, y, c, w, h, d, mat, { ...opt, rotZ: tilt });
  if (side === 'back') return b.box(at, y, -c, w, h, d, mat, { ...opt, rotZ: tilt });
  if (side === 'east') return b.box(c, y, at, d, h, w, mat, { ...opt, rotX: tilt });
  return b.box(-c, y, at, d, h, w, mat, { ...opt, rotX: tilt });
}
function wallPt(side, along, y, off) {
  if (side === 'front') return V(along, y, FZ + off);
  if (side === 'back') return V(along, y, -FZ - off);
  if (side === 'east') return V(FX + off, y, along);
  return V(-FX - off, y, along);
}

export function buildHouseExterior(b, B, R) {
  foundation(b, B, R);
  porch(b, B, R);
  backStoop(b, B);
  roof(b, B);
  gables(b, B);
  turret(b, B);
  chimneys(b, B);
  facade(b, B, R);
}

// ---------------------------------------------------------------------------
function foundation(b, B, R) {
  const T = 0.14, y0 = -0.7, h = 0.7;
  b.box(-(FX + T / 2), y0, -T / 2, T, h, 2 * FZ + T, 'stone');              // west
  b.box(0, y0, -(FZ + T / 2), 2 * (FX + T), h, T, 'stone');                 // back
  const ez1 = -(FZ + T), ez2 = 1.99;
  b.box(FX + T / 2, y0, (ez1 + ez2) / 2, T, h, ez2 - ez1, 'stone');         // east (porch covers the rest)
  // stone cap course
  const vents = [['west', -6, 0], ['west', 2.5, 1], ['west', -1.5, 0], ['east', -8.6, 1], ['east', -2.2, 0],
    ['back', -11, 0], ['back', -3, 1], ['back', 3.5, 0], ['back', 12.5, 0]];
  for (const [side, at, boarded] of vents) {
    const base = ((side === 'front' || side === 'back') ? FZ : FX) + T;
    wallBox(b, side, at, -0.5, 0.62, 0.28, 0.004, 0.012, 'black', { base });
    wallBox(b, side, at, -0.2, 0.8, 0.08, 0.0, 0.035, 'stone_dark', { base });
    if (boarded) {
      wallBox(b, side, at, -0.47, 0.74, 0.1, 0.018, 0.025, 'wood_old', { base, tilt: -0.08 });
      wallBox(b, side, at, -0.33, 0.7, 0.1, 0.045, 0.025, 'wood_old', { base, tilt: 0.12 });
    } else {
      for (let i = 0; i < 6; i++) wallBox(b, side, at - 0.25 + i * 0.1, -0.5, 0.025, 0.28, 0.018, 0.02, 'iron', { base });
    }
  }
}

// ---------------------------------------------------------------------------
function porch(b, B, R) {
  const Z1 = FZ + 0.01, Z2 = 13.2, X1 = -14.95, X2 = 18.2, EZ = 2.0;
  const deck = ['wood_old', 'wood_old', 'wood_floor_grey', 'wood_old', 'wood_old', 'wood_old'];
  b.box((X1 + X2) / 2, -0.6, (Z1 + Z2) / 2, X2 - X1, 0.6, Z2 - Z1, deck);
  b.box((FX + 0.01 + X2) / 2, -0.6, (EZ + Z1) / 2, X2 - FX - 0.01, 0.6, Z1 - EZ, deck);
  const W = B('painted_white');
  // deck edge trim
  b.box((X1 + X2) / 2, -0.14, Z2 + 0.015, X2 - X1 + 0.06, 0.12, 0.03, 'painted_white', { collide: false });
  b.box(X2 + 0.015, -0.14, (EZ + Z2) / 2, 0.03, 0.12, Z2 - EZ + 0.06, 'painted_white', { collide: false });
  b.box(X1 - 0.015, -0.14, (Z1 + Z2) / 2, 0.03, 0.12, Z2 - Z1, 'painted_white', { collide: false });
  b.box((FX + X2) / 2, -0.14, EZ - 0.015, X2 - FX, 0.12, 0.03, 'painted_white', { collide: false });
  // lattice skirt (dark backing + diagonal strips)
  b.box((X1 + X2) / 2, -0.6, Z2 + 0.004, X2 - X1, 0.44, 0.004, 'black', { collide: false, cast: false });
  b.box(X2 + 0.004, -0.6, (EZ + Z2) / 2, 0.004, 0.44, Z2 - EZ, 'black', { collide: false, cast: false });
  for (let x = X1 + 0.2; x < X2 - 0.1; x += 0.32) {
    if (Math.abs(x) < 1.75) continue;
    for (const s of [1, -1]) W.box(x, -0.66, Z2 + 0.012, 0.03, 0.56, 0.012, { rotZ: s * Math.PI / 4 });
  }
  for (let z = EZ + 0.2; z < Z2 - 0.1; z += 0.32)
    for (const s of [1, -1]) W.box(X2 + 0.012, -0.66, z, 0.012, 0.56, 0.03, { rotX: s * Math.PI / 4 });

  // front steps
  b.stairs({ x1: -1.6, x2: 1.6, zStart: 14.6, zEnd: Z2, y0: -0.6, y1: 0, steps: 4 }, { mat: 'wood_floor_grey', riserMat: 'wood_old' });
  const stepTop = (z) => -0.6 + 0.15 * (Math.min(3, Math.floor((14.6 - z) / 0.35)) + 1);
  for (const sx of [-1.72, 1.72]) {
    b.box(sx, -0.6, 14.45, 0.13, 1.2, 0.13, 'painted_white', { collide: false });
    W.sphere(sx, 0.66, 14.45, 0.08);
    const rl = (z) => 0.42 + (14.45 - z) / 1.35 * 0.48;
    W.beam(V(sx, 0.42, 14.45), V(sx, 0.9, 13.1), 0.07, 0.06);
    for (let i = 1; i < 7; i++) { const z = 14.45 - i * 1.35 / 7, yb = stepTop(z); W.box(sx, yb, z, 0.035, rl(z) - yb, 0.035); }
    b.collider(sx - 0.05, -0.6, 13.2, sx + 0.05, 1.0, 14.6);
  }

  // turned columns
  const front = [-14.7, -10.2, -5.8, -1.9, 1.9, 5.8, 10.2, 14.4, 18.0];
  const east = [13.0, 9.6, 6.0, 2.25];
  const column = (x, z) => {
    W.box(x, 0, z, 0.32, 0.18, 0.32);
    const prof = [[0.18, 0.08, 0.12, 0.12], [0.26, 0.5, 0.085, 0.085], [0.76, 0.1, 0.085, 0.125], [0.86, 0.12, 0.125, 0.08],
      [0.98, 1.35, 0.072, 0.072], [2.33, 0.08, 0.072, 0.11], [2.41, 0.1, 0.11, 0.075], [2.51, 0.12, 0.075, 0.075]];
    for (const [y, h, rb, rt] of prof) W.cyl(x, y, z, rt, rb, h, { seg: 10 });
    W.box(x, 2.63, z, 0.3, 0.12, 0.3);
    b.collider(x - 0.16, 0, z - 0.16, x + 0.16, 2.75, z + 0.16);
  };
  for (const x of front) column(x, 13.0);
  for (const z of east.slice(1)) column(18.0, z);
  // header beams + ledgers
  b.box((X1 + 0.1 + 18.1) / 2, 2.75, 13.0, 18.1 - X1 - 0.1, 0.23, 0.2, 'painted_white', { collide: false });
  b.box(18.0, 2.75, (EZ + 12.9) / 2, 0.2, 0.23, 12.9 - EZ, 'painted_white', { collide: false });
  b.box((X1 + X2) / 2, 2.98, FZ + 0.06, X2 - X1, 0.16, 0.1, 'painted_white', { collide: false });
  b.box(FX + 0.06, 2.98, (EZ + FZ) / 2, 0.1, 0.16, FZ - EZ, 'painted_white', { collide: false });
  // spindle frieze + brackets
  const frieze = (axis, a1, a2, c) => {
    const P = (a, y) => (axis === 'x' ? V(a, y, c) : V(c, y, a));
    const bx = (a, y, w, h, d) => (axis === 'x' ? W.box(a, y, c, w, h, d) : W.box(c, y, a, d, h, w));
    bx((a1 + a2) / 2, 2.45, a2 - a1, 0.05, 0.06);
    for (let s = a1 + 0.08; s < a2 - 0.04; s += 0.11) bx(s, 2.5, 0.028, 0.25, 0.028);
    W.beam(P(a1, 2.05), P(a1 + 0.42, 2.75), 0.045, 0.05);
    W.beam(P(a2, 2.05), P(a2 - 0.42, 2.75), 0.045, 0.05);
    for (let s = a1 + 0.3; s < a2 - 0.2; s += 0.55) (axis === 'x' ? W.cyl(s, 2.33, c, 0.03, 0.0, 0.12, { seg: 6 }) : W.cyl(c, 2.33, s, 0.03, 0.0, 0.12, { seg: 6 }));
  };
  for (let i = 0; i < front.length - 1; i++) frieze('x', front[i] + 0.13, front[i + 1] - 0.13, 13.0);
  for (let i = 0; i < east.length - 1; i++) frieze('z', east[i + 1] + 0.13, east[i] - 0.13, 18.0);
  // railings (gap at the steps)
  const RO = { h: 0.9, mat: 'painted_white' };
  b.railing(-14.7, 13.0, -1.9, 13.0, 0, RO);
  b.railing(1.9, 13.0, 18.0, 13.0, 0, RO);
  b.railing(18.0, 13.0, 18.0, 2.25, 0, RO);
  b.railing(18.0, 2.25, 15.3, 2.25, 0, RO);
  b.railing(-14.8, 13.0, -14.8, 12.45, 0, RO);
  // porch roofs
  const PR = ['wood_old', 'wood_old', 'shingles', 'wood_old', 'painted_white', 'wood_old'];
  slopeZ(b, -15.05, 18.55, FZ, 3.15, 13.5, 2.95, 0.12, PR);
  slopeX(b, 1.7, 13.5, FX, 3.149, 18.55, 2.949, 0.12, ['painted_white', 'wood_old', 'shingles', 'wood_old', 'wood_old', 'wood_old']);

  // wall lantern by the door (flickering)
  const lx = -2.4, ly = 2.0, lz = FZ;
  const I = B('iron');
  I.box(lx, ly + 0.25, lz + 0.07, 0.05, 0.05, 0.14);
  I.box(lx, ly - 0.17, lz + 0.18, 0.2, 0.04, 0.2);
  I.cyl(lx, ly + 0.2, lz + 0.18, 0.0, 0.15, 0.13, { seg: 4, rotY: Math.PI / 4 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) I.box(lx + sx * 0.085, ly - 0.13, lz + 0.18 + sz * 0.085, 0.02, 0.33, 0.02);
  b.box(lx, ly - 0.13, lz + 0.18, 0.16, 0.33, 0.16, 'glass_dirty', { collide: false, cast: false });
  b.light(lx, ly + 0.03, lz + 0.18, { color: 0xffb060, intensity: 3.0, distance: 9, flicker: 0.6 });
  // door crown + pediment
  wallBox(b, 'front', 0, 2.55, 2.5, 0.12, 0.005, 0.1, 'painted_white');
  W.beam(V(-1.3, 2.7, FZ + 0.06), V(0, 2.98, FZ + 0.06), 0.08, 0.08);
  W.beam(V(1.3, 2.7, FZ + 0.06), V(0, 2.98, FZ + 0.06), 0.08, 0.08);

  // porch swing (animated)
  const sw = new THREE.Group(); sw.position.set(12.6, 3.0, 11.7);
  const mk = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, b.m(mat)); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; sw.add(m); return m; };
  mk(new THREE.BoxGeometry(1.5, 0.05, 0.5), 'wood_old', 0, -2.55, 0);
  for (let i = 0; i < 7; i++) mk(new THREE.BoxGeometry(0.08, 0.5, 0.025), 'wood_old', -0.66 + i * 0.22, -2.27, -0.28, -0.2);
  mk(new THREE.BoxGeometry(1.52, 0.06, 0.05), 'wood_old', 0, -2.0, -0.33, -0.2);
  for (const s of [-1, 1]) {
    mk(new THREE.BoxGeometry(0.05, 0.05, 0.5), 'wood_old', s * 0.73, -2.3, 0);
    mk(new THREE.BoxGeometry(0.05, 0.25, 0.05), 'wood_old', s * 0.73, -2.42, 0.22);
    for (const cz of [-0.22, 0.22]) {
      const { m, len } = limbMatFor(V(s * 0.74, -2.52, cz), V(s * 0.62, 0, 0));
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, len, 4), b.m('iron'));
      ch.applyMatrix4(m); sw.add(ch);
    }
  }
  b.add(sw, { static: false });
  for (const s of [-1, 1]) b.box(12.6 + s * 0.62, 2.99, 11.7, 0.06, 0.06, 0.06, 'iron', { collide: false });
  b.collider(11.8, 0, 11.35, 13.4, 0.8, 12.05);
  b.onUpdate((dt, t) => { sw.rotation.x = Math.sin(t * 1.3) * 0.07 + Math.sin(t * 0.37) * 0.03; });

  // rocking chair (rocks on its own...)
  const rc = new THREE.Group(); rc.position.set(-7.2, 0, 11.4);
  const rk = (w, h, d, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), b.m('wood_dark')); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; rc.add(m); };
  for (const s of [-1, 1]) {
    rk(0.04, 0.05, 0.36, s * 0.25, 0.04, 0); rk(0.04, 0.05, 0.3, s * 0.25, 0.08, 0.3, 0.35); rk(0.04, 0.05, 0.3, s * 0.25, 0.08, -0.3, -0.35);
    rk(0.04, 0.38, 0.04, s * 0.23, 0.25, 0.2); rk(0.04, 0.38, 0.04, s * 0.23, 0.25, -0.2);
    rk(0.045, 0.75, 0.045, s * 0.23, 0.8, -0.27, -0.15);
    rk(0.05, 0.04, 0.48, s * 0.25, 0.66, 0.0);
  }
  rk(0.5, 0.05, 0.48, 0, 0.44, 0);
  for (let i = 0; i < 5; i++) rk(0.025, 0.6, 0.025, -0.16 + i * 0.08, 0.8, -0.27, -0.15);
  rk(0.52, 0.07, 0.05, 0, 1.15, -0.33, -0.15);
  b.add(rc, { static: false });
  b.collider(-7.55, 0, 11.0, -6.85, 1.1, 11.8);
  b.onUpdate((dt, t) => { rc.rotation.x = Math.sin(t * 1.7) * 0.08 * (0.6 + 0.4 * Math.sin(t * 0.21)); });

  // little table + junk
  b.cyl(-9.4, 0.66, 11.2, 0.32, 0.32, 0.035, 'wood_dark', { segments: 12 });
  b.cyl(-9.4, 0.06, 11.2, 0.035, 0.05, 0.6, 'wood_dark', { segments: 8 });
  b.cyl(-9.4, 0, 11.2, 0.22, 0.24, 0.06, 'wood_dark', { segments: 10 });
  b.collider(-9.7, 0, 10.9, -9.1, 0.7, 11.5);
  b.cyl(-9.25, 0.695, 11.1, 0.05, 0.04, 0.1, 'porcelain_dirty', { segments: 8 });
  b.box(4.2, 0, 11.0, 0.35, 0.02, 0.25, 'paper', { collide: false, rotY: 0.4 });          // newspapers
  b.box(4.25, 0.02, 11.05, 0.33, 0.02, 0.24, 'paper', { collide: false, rotY: 0.7 });
  b.cyl(-13.4, 0, 11.0, 0.16, 0.12, 0.3, 'brick', { segments: 8 });                        // flower pot
  b.box(-13.0, 0, 11.3, 0.15, 0.06, 0.2, 'brick', { collide: false, rotY: 1.1 });          // shard
}

function limbMatFor(p0, p1) {
  const dir = new THREE.Vector3().subVectors(p1, p0); const len = dir.length(); dir.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const m = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  return { m, len };
}

// ---------------------------------------------------------------------------
function backStoop(b, B) {
  const deck = ['wood_old', 'wood_old', 'wood_floor_grey', 'wood_old', 'wood_old', 'wood_old'];
  const z1 = -FZ - 0.01, z2 = -11.6;
  b.box(9, -0.6, (z1 + z2) / 2, 1.8, 0.6, z1 - z2, deck);
  b.stairs({ x1: 8.4, x2: 9.6, zStart: -12.8, zEnd: z2, y0: -0.6, y1: 0, steps: 3 }, { mat: 'wood_floor_grey', riserMat: 'wood_old' });
  b.railing(8.15, -10.25, 8.15, -11.55, 0, { h: 0.85, mat: 'painted_white' });
  b.railing(9.85, -10.25, 9.85, -11.55, 0, { h: 0.85, mat: 'painted_white' });
  slopeZ(b, 8.0, 10.0, -FZ, 2.85, -11.1, 2.62, 0.08, ['wood_old', 'wood_old', 'shingles', 'wood_old', 'wood_old', 'painted_white']);
  const W = B('painted_white');
  for (const x of [8.1, 9.9]) W.beam(V(x, 2.2, -FZ - 0.03), V(x, 2.66, -10.95), 0.05, 0.06);
}

// ---------------------------------------------------------------------------
function roof(b, B) {
  const RM = ['wood_old', 'wood_old', 'shingles', 'wood_old', 'wood_old', 'wood_old'];
  const XO = ROOF.overhangX, ZE = 10.95, T = 0.15;
  slopeZ(b, -XO, XO, -0.07, RY + 0.07 * K, ZE, RY - ZE * K, T, RM);
  slopeZ(b, -XO, XO, -ZE, RY - ZE * K, 0.07, RY + 0.07 * K, T, RM);
  // stepped ceiling colliders for the attic (roof underside)
  for (let z0 = 0; z0 < 10.6; z0 += 0.5) {
    const z1 = Math.min(z0 + 0.5, 10.6), yl = RY - z1 * K;
    b.collider(-15, yl, z0, 15, yl + 0.6, z1);
    b.collider(-15, yl, -z1, 15, yl + 0.6, -z0);
  }
  // ridge cap + iron cresting
  const rTop = RY + T / Math.cos(TH);
  b.box(0, rTop - 0.07, 0, 2 * XO + 0.1, 0.12, 0.34, 'painted_black', { collide: false });
  const I = B('iron');
  I.box(0, rTop + 0.3, 0, 2 * XO - 0.3, 0.025, 0.025);
  for (let x = -XO + 0.2; x <= XO - 0.2; x += 0.35) {
    I.box(x, rTop + 0.04, 0, 0.02, 0.32, 0.02);
    I.cyl(x, rTop + 0.36, 0, 0, 0.03, 0.12, { seg: 4 });
    if (x + 0.35 <= XO - 0.2) I.torus(x + 0.175, rTop + 0.17, 0, 0.075, 0.01, { rs: 3, ts: 8 });
  }
  for (const s of [-1, 1]) {
    const x = s * (XO - 0.05);
    I.cyl(x, rTop, 0, 0.025, 0.045, 0.9, { seg: 8 });
    I.sphere(x, rTop + 0.55, 0, 0.07);
    I.cyl(x, rTop + 0.9, 0, 0, 0.035, 0.25, { seg: 6 });
  }
  // fascia, gutters, eave frieze, brackets
  const W = B('painted_white'), M = B('metal');
  for (const s of [1, -1]) {
    b.box(0, 6.56, s * 11.02, 2 * XO + 0.1, 0.3, 0.04, 'painted_white', { collide: false });
    b.box(0, 6.46, s * 11.12, 2 * XO, 0.12, 0.14, 'metal', { collide: false });
    for (const ex of [-1, 1]) M.box(ex * XO, 6.44, s * 11.12, 0.02, 0.16, 0.16);
    b.box(0, 6.75, s * (FZ + 0.1), 2 * FX, 0.27, 0.2, 'painted_white', { collide: false });
    for (let x = -14.2; x <= 14.3; x += 1.42) W.box(x, 6.57, s * (FZ + 0.32), 0.09, 0.17, 0.42);
  }
  // downspouts (back-east one broken)
  const spout = (sx, sz, yBot, broken) => {
    const x = sx * 14.75, zg = sz * 11.12, zw = sz * 10.25;
    M.box(x, 6.2, zg, 0.09, 0.28, 0.09);
    M.beam(V(x, 6.25, zg), V(x, 5.75, zw), 0.09, 0.09, { extra: 0.06 });
    M.box(x, yBot, zw, 0.09, 5.8 - yBot, 0.09);
    for (let y = yBot + 0.8; y < 5.6; y += 1.6) M.box(x, y, sz * 10.19, 0.14, 0.03, 0.03);
    if (broken) {
      M.beam(V(x, yBot + 0.02, zw), V(x + 0.45, yBot - 1.25, zw + sz * 0.3), 0.09, 0.09);
      M.beam(V(15.9, -0.555, sz * 11.0), V(16.9, -0.555, sz * 12.0), 0.09, 0.09);
    } else if (yBot < 0) {
      M.beam(V(x, -0.3, zw), V(x, -0.52, zw + sz * 0.35), 0.09, 0.09);
      b.box(x, -0.6, zw + sz * 0.55, 0.3, 0.05, 0.5, 'stone_dark', { collide: false });
    }
  };
  spout(1, 1, 3.27, false);
  spout(-1, -1, -0.6, false);
  spout(1, -1, 2.6, true);
}

// ---------------------------------------------------------------------------
function gables(b, B) {
  const top = (z) => roofLine(z) + 0.05;
  const shape = new THREE.Shape();
  shape.moveTo(-FZ, 6.8); shape.lineTo(FZ, 6.8); shape.lineTo(FZ, top(FZ)); shape.lineTo(0, RY + 0.05); shape.lineTo(-FZ, top(FZ)); shape.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 9.2, 0.45, 0, Math.PI * 2, true); shape.holes.push(hole);
  const mk = (depth, mat, x, rotY) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 });
    const m = new THREE.Mesh(g, b.m(mat)); m.position.set(x, 0, 0); m.rotation.y = rotY; b.add(m);
  };
  const W = B('painted_white');
  for (const s of [1, -1]) {
    mk(0.15, 'siding', s * FX, -s * Math.PI / 2);
    mk(0.15, 'wood_old', s * (FX - 0.15), -s * Math.PI / 2);
    b.collider(s > 0 ? FX - 0.3 : -FX, 6.8, -FZ, s > 0 ? FX : -FX + 0.3, RY, FZ);
    // round attic window
    b.cyl(s * 14.99, 9.19, 0, 0.46, 0.46, 0.02, 'glass_dirty', { rotZ: Math.PI / 2, segments: 16, cast: false });
    W.torus(s * (FX + 0.02), 9.2, 0, 0.47, 0.045, { rotY: Math.PI / 2, rs: 6, ts: 18 });
    W.box(s * 15.06, 8.75, 0, 0.03, 0.9, 0.03);
    W.box(s * 15.06, 9.185, 0, 0.03, 0.03, 0.9);
    W.box(s * (FX + 0.04), 9.62, 0, 0.06, 0.16, 0.14);
    W.box(s * (FX + 0.03), 6.8, 0, 0.06, 0.14, 2 * FZ + 0.06);
    // bargeboards with drops
    const xb = s * 15.64;
    for (const f of [1, -1]) {
      const n = V(0, Math.cos(TH), f * Math.sin(TH));
      const off = n.clone().multiplyScalar(-0.04);
      W.beam(V(xb, RY, 0).add(off), V(xb, RY - 10.95 * K, f * 10.95).add(off), 0.05, 0.3);
      for (let d = 0.9; d < 10.6; d += 0.7) W.cyl(xb, roofLine(d) - 0.19 - 0.12, f * d, 0.035, 0.0, 0.12, { seg: 6 });
    }
    // gingerbread truss in the peak
    const yc = RY - 2.6 * K - 0.19;
    W.box(xb, yc - 0.03, 0, 0.05, 0.06, 5.0);
    W.box(xb, yc, 0, 0.05, RY - 0.12 - yc, 0.06);
    for (const z of [-1.9, -1.25, -0.6, 0.6, 1.25, 1.9]) W.beam(V(xb, yc, 0), V(xb, roofLine(z) - 0.17, z), 0.03, 0.03);
    W.cyl(xb, yc - 0.02, 0, 0.17, 0.17, 0.04, { rotZ: Math.PI / 2, seg: 12 });
    W.cyl(xb, yc - 0.45, 0, 0.05, 0.02, 0.42, { seg: 8 });
    W.sphere(xb, yc - 0.47, 0, 0.06);
  }
}

// ---------------------------------------------------------------------------
function turret(b, B) {
  const cx = -16.25, cz = 11.25, Rr = 1.25, ap = Rr * Math.cos(Math.PI / 8), y0 = -0.6, yTop = 11.0;
  b.cyl(cx, y0, cz, Rr, Rr, yTop - y0, 'siding_dark', { segments: 8 });
  b.cyl(cx, y0 - 0.05, cz, Rr + 0.08, Rr + 0.08, 0.65, 'stone', { segments: 8 });
  for (const y of [0, 3.3, 6.75]) b.cyl(cx, y, cz, Rr + 0.05, Rr + 0.05, 0.16, 'painted_white', { segments: 8 });
  b.cyl(cx, yTop - 0.2, cz, Rr + 0.18, Rr + 0.1, 0.24, 'painted_white', { segments: 8 });
  b.cyl(cx, yTop + 0.05, cz, 0.03, Rr + 0.35, 3.9, 'shingles', { segments: 8 });
  b.collider(cx - Rr, y0, cz - Rr, cx + Rr, yTop + 1, cz + Rr);
  const I = B('iron'), W = B('painted_white');
  I.cyl(cx, yTop + 3.85, cz, 0.02, 0.045, 1.1, { seg: 8 });
  I.sphere(cx, yTop + 4.35, cz, 0.08);
  I.sphere(cx, yTop + 4.7, cz, 0.05);
  I.box(cx, yTop + 4.82, cz, 0.6, 0.02, 0.02, { rotY: 0.7 });
  I.cyl(cx + 0.3 * Math.cos(0.7), yTop + 4.78, cz - 0.3 * Math.sin(0.7), 0.0, 0.05, 0.1, { seg: 4, rotZ: -Math.PI / 2, rotY: 0.7, order: 'YXZ' });
  // brackets under the eave
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * Math.PI / 4;
    W.box(cx + Math.sin(a) * (ap + 0.08), yTop - 0.45, cz + Math.cos(a) * (ap + 0.08), 0.08, 0.25, 0.16, { rotY: a });
  }
  // windows
  for (const deg of [22.5, -22.5, -67.5, -112.5]) {
    const th = deg * Math.PI / 180, L = new Local(b, cx, 0, cz, th);
    const levels = [[0.9, 1.4], [4.3, 1.4]];
    if (deg === -22.5 || deg === -67.5) levels.push([7.7, 0.8]);
    for (const [yb, h] of levels) {
      L.box(0, yb, ap + 0.006, 0.6, h, 0.01, 'black');
      L.box(0, yb + 0.02, ap + 0.02, 0.56, h - 0.04, 0.01, 'glass_dirty', { cast: false });
      const F = { frame: L.m };
      for (const sx of [-1, 1]) W.box(sx * 0.32, yb, ap + 0.03, 0.05, h, 0.05, F);
      W.box(0, yb - 0.06, ap + 0.05, 0.75, 0.06, 0.12, F);
      W.box(0, yb + h, ap + 0.04, 0.74, 0.1, 0.08, F);
      W.box(0, yb + h / 2, ap + 0.03, 0.56, 0.03, 0.02, F);
      W.box(0, yb, ap + 0.03, 0.03, h, 0.02, F);
    }
  }
}

// ---------------------------------------------------------------------------
function chimneys(b, B) {
  const zc = -5.9;
  b.box(15.51, -0.65, zc, 0.7, 5.65, 1.3, 'brick_dark');
  b.box(15.46, 5.0, zc, 0.6, 0.3, 1.15, 'brick_dark', { collide: false });
  b.box(15.43, 5.3, zc, 0.54, 6.9, 1.0, 'brick_dark', { collide: false });
  b.box(15.43, 11.7, zc, 0.64, 0.1, 1.1, 'brick_dark', { collide: false });
  b.box(15.43, 12.2, zc, 0.74, 0.12, 1.2, 'stone_dark', { collide: false });
  for (const dz of [-0.25, 0.25]) b.cyl(15.43, 12.32, zc + dz, 0.09, 0.11, 0.38, 'rust', { segments: 8 });
  // ridge chimney
  b.box(-5, 10.45, 0, 1.0, 2.3, 0.9, 'brick_dark', { collide: false });
  b.box(-5, 12.2, 0, 1.12, 0.1, 1.02, 'brick_dark', { collide: false });
  b.box(-5, 12.75, 0, 1.2, 0.12, 1.1, 'stone_dark', { collide: false });
  for (const dx of [-0.28, 0.28]) b.cyl(-5 + dx, 12.87, 0, 0.1, 0.12, 0.42, 'rust', { segments: 8 });
}

// ---------------------------------------------------------------------------
function facade(b, B, R) {
  const W = B('painted_white');
  for (const [list, fy] of [[WINDOWS.ground, 0], [WINDOWS.upper, 3.4]]) for (const w of list) {
    if (w.w < 0.5) continue;
    const y0 = fy + w.bottom, y1 = fy + w.top, hw = w.w / 2;
    wallBox(b, w.side, w.at, y1 + 0.08, w.w + 0.4, 0.14, 0.005, 0.1, 'painted_white');
    if (w.side === 'front' || R() < 0.35) {
      const yb = y1 + 0.22;
      const pA = wallPt(w.side, w.at - hw - 0.18, yb, 0.06), pB = wallPt(w.side, w.at, yb + 0.3, 0.06), pC = wallPt(w.side, w.at + hw + 0.18, yb, 0.06);
      W.beam(pA, pB, 0.08, 0.08); W.beam(pB, pC, 0.08, 0.08);
    }
    const sw = Math.min(0.5, w.w * 0.42);
    for (const s of [-1, 1]) {
      if (R() < 0.08) continue;
      const crooked = R() < 0.22, tilt = crooked ? (R() - 0.5) * 0.24 : 0;
      const along = w.at + s * (hw + 0.1 + sw / 2 + (crooked ? 0.12 : 0));
      const mat = R() < 0.7 ? 'painted_black' : 'painted_green';
      wallBox(b, w.side, along, y0 - (crooked ? 0.1 : 0), sw, y1 - y0, 0.012, 0.035, mat, { tilt });
      if (!crooked) for (const fr of [0.18, 0.5, 0.82]) wallBox(b, w.side, along, y0 + (y1 - y0) * fr, sw - 0.04, 0.04, 0.047, 0.01, mat);
    }
  }
  // belt course
  wallBox(b, 'front', 0.1075, 3.3, 30.215, 0.16, 0.005, 0.06, 'painted_white');
  wallBox(b, 'back', 0, 3.3, 30.43, 0.16, 0.005, 0.06, 'painted_white');
  wallBox(b, 'east', 0, 3.3, 20.43, 0.16, 0.005, 0.06, 'painted_white');
  wallBox(b, 'west', -0.1075, 3.3, 20.215, 0.16, 0.005, 0.06, 'painted_white');
  // corner boards
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1]]) {
    b.box(sx * 15.11, 0, sz * 10.185, 0.22, 6.8, 0.04, 'painted_white', { collide: false });
    b.box(sx * 15.185, 0, sz * 10.11, 0.04, 6.8, 0.22, 'painted_white', { collide: false });
  }
}
