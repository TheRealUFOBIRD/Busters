// ============================================================================
//  Blackwood Manor – ground floor furnishing, decay, lights and gameplay spots.
// ============================================================================
import * as THREE from 'three';
import { ROOMS, STAIRS } from './layout.js';
import {
  rng, M, im, piece, table, chair, CHAIR_COL, draped, bookcase, wardrobe, wardrobeCols, sideboard, hutch,
  grandfatherClock, coatRack, umbrellaStand, fireplace, piano, stove, counter, iceBox, butcherTable, potRack,
  toilet, pedestalSink, shelfUnit, sack, basket, globe, ladder, desk, oilLamp, candelabra, plateSetting,
} from './ground_kit.js';

const R = ROOMS.ground;
const CEIL = 3.2;
const PI = Math.PI;

export function buildGroundRooms(b, K) {
  const rr = rng(1890);
  const sides = (room) => Object.fromEntries(K.roomSides(R[room]).map((s) => [s.key, s]));
  const yawOf = (sd) => (sd.axis === 'x' ? (sd.n > 0 ? 0 : PI) : (sd.n > 0 ? PI / 2 : -PI / 2));
  /** placement of a piece of depth d whose back touches wall side sd at position `at` */
  const on = (sd, at, d, gap = 0.01) => {
    const off = sd.s + sd.n * (gap + d / 2);
    return sd.axis === 'x' ? { x: at, z: off, yaw: yawOf(sd) } : { x: off, z: at, yaw: yawOf(sd) };
  };
  const nrm = (sd) => (sd.axis === 'x' ? (sd.n > 0 ? 'pz' : 'nz') : (sd.n > 0 ? 'px' : 'nx'));
  const wallPt = (sd, at, off) => (sd.axis === 'x' ? [at, sd.s + sd.n * off] : [sd.s + sd.n * off, at]);
  const wdecal = (sd, at, y, kind, size, o = {}) => { const [x, z] = wallPt(sd, at, o.off ?? 0.002); b.decal(x, y, z, nrm(sd), kind, size, o); };
  const fdecal = (x, z, kind, size, o = {}) => b.decal(x, (o.y ?? 0) + 0.001, z, 'py', kind, size, o);
  const NC = { collide: false };
  const NCS = { collide: false, cast: false };

  // ---------------------------------------------------------------- shared helpers
  const portrait = (sd, at, y, w, h, seed, frame = M.gilt()) => {
    const [x, z] = wallPt(sd, at, 0.006 + 0.02);
    if (sd.axis === 'x') b.box(x, y - 0.06, z, w + 0.12, h + 0.12, 0.04, frame, NC); else b.box(x, y - 0.06, z, 0.04, h + 0.12, w + 0.12, frame, NC);
    const [dx, dz] = wallPt(sd, at, 0.047);
    b.decal(dx, y + h / 2, dz, nrm(sd), 'portrait', h, { aspect: w / h, seed });
  };
  const rug = (x, z, w, d, mat, o = {}) => {
    b.box(x, 0, z, w, 0.012, d, mat, NCS);
    const fr = im('fringe', 0x8a7a5a, 1);
    if (o.alongX !== false) { b.box(x - w / 2 - 0.03, 0, z, 0.06, 0.006, d - 0.04, fr, NCS); b.box(x + w / 2 + 0.03, 0, z, 0.06, 0.006, d - 0.04, fr, NCS); }
    if (o.stain !== false) b.decal(x + (o.sx ?? 0.2) * w / 2, 0.013, z - 0.15 * d / 2, 'py', 'stain', Math.min(w, d) * 0.5, { seed: 3, rot: 0.7 });
  };
  const cobwebs = (room, corners = [0, 1, 2, 3], seed = 1) => {
    const I = K.inner(R[room]);
    const cs = [[I.x1, I.z1, 1, 1], [I.x2, I.z1, -1, 1], [I.x1, I.z2, 1, -1], [I.x2, I.z2, -1, -1]];
    for (const ci of corners) {
      const [x, z, sx, sz] = cs[ci];
      b.decal(x + sx * 0.4, 2.8, z, sz > 0 ? 'pz' : 'nz', 'cobweb', 0.8, { seed: (seed + ci) % 3 + 1, rot: ci * 0.5 });
      b.decal(x, 2.85, z + sz * 0.35, sx > 0 ? 'px' : 'nx', 'cobweb', 0.6, { seed: (seed + ci + 1) % 3 + 1 });
      b.decal(x + sx * 0.35, CEIL - 0.001, z + sz * 0.35, 'ny', 'cobweb', 0.7, { seed: (seed + ci + 2) % 3 + 1, rot: ci });
    }
  };
  const curtains = (sd, at, ww, top, mat, torn = false) => {
    const off = 0.13;
    const P = (along, y, w, h, d, m, o = {}) => {
      const [x, z] = wallPt(sd, along, off + (o.dz || 0));
      if (sd.axis === 'x') b.box(x, y, z, w, h, d, m, { ...NC, rotZ: o.rot || 0 }); else b.box(x, y, z, d, h, w, m, { ...NC, rotX: o.rot || 0 });
    };
    // brass rod with finials
    const [rx, rz] = wallPt(sd, at, off);
    b.cyl(rx, top + 0.22, rz, 0.012, 0.012, ww + 1.0, 'brass', { segments: 6, rotZ: sd.axis === 'x' ? PI / 2 : 0, rotX: sd.axis === 'z' ? PI / 2 : 0, cast: false });
    P(at, top + 0.02, ww + 0.9, 0.24, 0.03, mat, { dz: 0.03 });  // valance
    for (const s of [-1, 1]) {
      const c = at + s * (ww / 2 + 0.16);
      const y0 = torn && s > 0 ? 0.9 : 0.03;
      for (let k = -1; k <= 1; k++) P(c + k * 0.15, y0, 0.16, top + 0.2 - y0, 0.035, mat, { dz: (k & 1) * 0.025, rot: torn && s > 0 ? 0.04 * k : 0 });
      P(c + s * 0.0, 1.0, 0.5, 0.04, 0.06, 'brass', { dz: 0.02 }); // tie-back
    }
  };
  const sconce = (sd, at, y, lo) => {
    const [x, z] = wallPt(sd, at, 0.01);
    const [ax, az] = wallPt(sd, at, 0.12);
    const [sx, sz] = wallPt(sd, at, 0.2);
    if (sd.axis === 'x') b.box(x, y - 0.12, z, 0.12, 0.24, 0.02, 'brass', NC); else b.box(x, y - 0.12, z, 0.02, 0.24, 0.12, 'brass', NC);
    if (sd.axis === 'x') b.box(ax, y - 0.02, az, 0.02, 0.02, 0.2, 'brass', NC); else b.box(ax, y - 0.02, az, 0.2, 0.02, 0.02, 'brass', NC);
    b.cyl(sx, y - 0.04, sz, 0.03, 0.03, 0.04, 'brass', { segments: 8 });
    b.cyl(sx, y, sz, 0.08, 0.04, 0.14, 'glass_dirty', { segments: 10, open: true, cast: false });
    return b.light(sx, y + 0.06, sz, { color: 0xffc070, intensity: 1.8, distance: 6, ...lo });
  };
  const hangingBulb = (x, z, y, lo) => {
    b.box(x, y + 0.08, z, 0.008, CEIL - y - 0.08, 0.008, 'black', NC);
    b.cyl(x, y + 0.04, z, 0.02, 0.025, 0.05, 'brass', { segments: 8 });
    b.cyl(x, y + 0.08, z, 0.16, 0.05, 0.06, 'painted_white', { segments: 12, open: true, cast: false });
    return b.light(x, y, z, { color: 0xffd090, intensity: 2.2, distance: 7, ...lo });
  };
  const chandelier = (x, z, yb, lit, broken, lo) => {
    const arms = 6, Rr = 0.42, top = CEIL - 0.004;
    piece(b, { x, z }, (P) => {
      P.cyl(0, top - 0.035, 0, 0.17, 0.2, 0.035, 'painted_white', { seg: 12 });
      let i = 0;
      for (let y = top - 0.035; y > yb + 0.45; y -= 0.065, i++) P.box(0, y - 0.065, 0, 0.012, 0.065, 0.035, 'brass', { rotY: (i % 2) * PI / 2, cast: false });
      P.cyl(0, yb + 0.15, 0, 0.025, 0.035, 0.32, M.gilt(), { seg: 8 });
      P.sph(0, yb + 0.1, 0, 0.09, M.gilt(), { seg: 10 });
      P.cyl(0, yb - 0.12, 0, 0.12, 0.02, 0.16, M.gilt(), { seg: 10 });
      P.sph(0, yb - 0.15, 0, 0.03, M.crystal(), { seg: 6, cast: false });
      for (let k = 0; k < arms; k++) {
        if (broken && k === 2) continue;
        const a = k * 2 * PI / arms, sx = Math.sin(a), sz = Math.cos(a);
        const droop = broken && k === 4 ? 0.35 : 0;
        P.box(sx * Rr / 2, yb + 0.06 - droop / 2, sz * Rr / 2, 0.02, 0.02, Rr, M.gilt(), { rotY: a, rotX: droop * 0.9 });
        const ex = sx * Rr, ez = sz * Rr, ey = yb + 0.06 - droop;
        P.box(ex, ey, ez, 0.02, 0.1, 0.02, M.gilt());
        P.cyl(ex, ey + 0.1, ez, 0.04, 0.02, 0.03, M.gilt(), { seg: 8 });
        if (!broken || k % 2) {
          const h = [0.12, 0.07, 0.14, 0.04, 0.1, 0.09][k];
          P.cyl(ex, ey + 0.13, ez, 0.013, 0.015, h, 'wax', { seg: 6 });
          if (lit) P.mesh(new THREE.ConeGeometry(0.011, 0.04, 6), M.flame(), ex, ey + 0.15 + h, ez, 0, 0, 0, { cast: false });
        }
        for (const t of [0.55, 1]) { if (broken && rr() < 0.4) continue; P.box(sx * Rr * t, yb - 0.06 + (t < 1 ? 0.04 : 0), sz * Rr * t, 0.014, 0.06, 0.014, M.crystal(), { cast: false, rotY: a }); }
      }
    });
    return b.light(x, yb + 0.25, z, { color: 0xffb060, intensity: 2.6, distance: 8, fixture: 'none', ...lo });
  };
  const papers = (x, z, n, spread, y = 0) => { for (let i = 0; i < n; i++) b.box(x + rr.range(-spread, spread), y + 0.002 + i * 0.0015, z + rr.range(-spread, spread), 0.21, 0.0015, 0.297, 'paper', { collide: false, cast: false, rotY: rr.range(0, PI) }); };

  // ====================================================================== FOYER
  {
    const S = sides('foyer');
    rug(-0.35, 5.7, 2.0, 3.4, 'carpet_red', { sx: -0.3 });
    // grandfather clock (stopped at 3:33)
    let p = on(S.w, 3.1, 0.36);
    piece(b, p, (P) => grandfatherClock(P), [[0, 0, 0, 0.56, 2.4, 0.36]]);
    b.itemSpot(-2.3, 0, 3.75);
    // console table with dead oil lamp + portrait
    p = on(S.w, 8.0, 0.42);
    piece(b, p, (P) => {
      table(P, 1.1, 0.42, 0.8, 'wood_dark', { drawer: true });
      oilLamp(P, -0.35, 0.8, -0.05);
      P.box(0.3, 0.8, 0.0, 0.2, 0.004, 0.14, 'paper', NCS); P.box(0.32, 0.804, 0.02, 0.18, 0.004, 0.12, 'paper', { rotY: 0.4, cast: false });
      P.cyl(0.05, 0.8, -0.08, 0.06, 0.04, 0.22, 'porcelain_dirty', { seg: 10 }); // vase
      for (let k = 0; k < 3; k++) P.box(0.05 + k * 0.02, 1.0, -0.08, 0.006, 0.25, 0.006, M.rot(), { rotZ: -0.4 + k * 0.35, cast: false }); // dead flowers
    }, [[0, 0, 0, 1.1, 0.8, 0.42]]);
    b.relicSpot(-2.65, 0.8, 8.15);
    b.light(-2.755, 1.0, 8.35, { color: 0xffb060, intensity: 1.2, distance: 4, broken: true, fixture: 'candle' });
    portrait(S.w, 8.0, 1.45, 0.7, 0.9, 1);
    portrait(S.w, 4.4, 1.5, 0.55, 0.75, 2);
    portrait(S.e, 4.6, 1.9, 0.75, 0.9, 3);    // seen while climbing the stairs
    // coat rack + umbrella stand beside the door
    piece(b, { x: -2.45, z: 9.35 }, (P) => coatRack(P, rr), [[0, 0, 0, 0.36, 1.9, 0.36]]);
    piece(b, { x: -1.9, z: 9.6 }, (P) => umbrellaStand(P), [[0, 0, 0, 0.28, 0.6, 0.28]]);
    // small hall bench under the stairs side
    piece(b, { x: 0.95, z: 3.4, yaw: -PI / 2 }, (P) => {
      P.box(0, 0.4, 0, 0.9, 0.05, 0.38, 'wood_dark'); P.box(0, 0.45, 0, 0.86, 0.04, 0.34, 'fabric_red');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) turnedLeg_(P, sx * 0.4, sz * 0.15, 0.4);
      P.box(0.2, 0.49, 0.0, 0.22, 0.03, 0.3, 'fabric_white', { rotY: 0.3, cast: false }); // forgotten shawl
    }, [[0, 0, 0, 0.9, 0.5, 0.38]]);
    chandelier(-0.35, 5.6, 2.45, true, false, { flicker: 0.4 });
    fdecal(0.9, 8.6, 'footprints', 0.9, { rot: 0.3, seed: 1 });
    fdecal(-1.6, 3.0, 'stain', 0.8, { seed: 2 });
    wdecal(S.n, -2.4, 2.4, 'mold', 0.9, { seed: 1 });
    cobwebs('foyer', [0, 2, 3], 1);
  }

  // ====================================================================== LIVING ROOM
  {
    const S = sides('living');
    // fireplace on the hall-side wall
    piece(b, { x: -12.6, z: S.s.s + 0.005 }, (P) => {
      fireplace(P, rr);
      // mantel clutter (mantel top y = 1.17)
      for (const [x, h] of [[-0.75, 0.12], [-0.45, 0.2], [0.45, 0.07]]) { P.cyl(x, 1.17, 0.6, 0.03, 0.035, 0.03, 'brass', { seg: 8 }); P.cyl(x, 1.2, 0.6, 0.012, 0.014, h, 'wax', { seg: 6 }); }
      P.box(0.0, 1.17, 0.58, 0.28, 0.24, 0.12, 'wood_dark'); P.cyl(0, 1.31, 0.645, 0.07, 0.07, 0.006, M.clockface(), { rotX: PI / 2, seg: 12 }); // mantel clock
      P.box(0.75, 1.17, 0.58, 0.12, 0.16, 0.02, M.gilt(), { rotX: -0.15 }); // photo frame
    }, [[0, 0, 0.225, 2.0, 3.18, 0.45], [0, 0, 0.5, 1.9, 1.23, 0.12]]);
    b.relicSpot(-12.0, 1.17, S.s.s + 0.6);
    b.candle(-13.2, 1.17, S.s.s + 0.6, { h: 0.1, intensity: 1.3, distance: 4 });
    rug(-12.6, 4.3, 3.6, 2.8, 'carpet_red', { sx: 0.5 });
    // sheet-covered sofa facing the fire, two armchairs, coffee table
    piece(b, { x: -12.6, z: 5.1, yaw: PI }, (P) => draped(P, 1.8, rr), [[0, 0, 0, 2.2, 0.95, 0.85]]);
    piece(b, { x: -14.1, z: 3.7, yaw: PI / 2 + 0.25 }, (P) => draped(P, 0.6, rr, { d: 0.8 }), [[0, 0, 0, 0.95, 0.95, 0.8]]);
    piece(b, { x: -11.05, z: 3.8, yaw: -PI / 2 - 0.2 }, (P) => draped(P, 0.6, rr, { d: 0.8 }), [[0, 0, 0, 0.95, 0.95, 0.8]]);
    piece(b, { x: -12.6, z: 3.75 }, (P) => {
      table(P, 1.0, 0.55, 0.45, 'wood_dark', { legR: 0.025 });
      P.box(0.2, 0.45, 0.05, 0.3, 0.04, 0.22, im('book_red', 0x4a1612), { rotY: 0.3 });
      P.cyl(-0.25, 0.45, -0.05, 0.05, 0.04, 0.06, 'porcelain_dirty', { seg: 10 }); // teacup
      P.cyl(-0.25, 0.45, -0.05, 0.08, 0.08, 0.008, 'porcelain_dirty', { seg: 10 });
      P.box(-0.05, 0.45, 0.12, 0.21, 0.002, 0.3, 'paper', { rotY: -0.5, cast: false });
    }, [[0, 0, 0, 1.0, 0.45, 0.55]]);
    b.relicSpot(-12.75, 0.45, 3.85);
    // upright piano on the foyer wall
    let p = on(S.e, 8.4, 0.62);
    const pw = piece(b, { ...p, x: S.e.s - 0.32 }, (P) => piano(P), [[0, 0, -0.05, 1.52, 1.38, 0.54], [0, 0, 0.62, 0.9, 0.52, 0.36]]);
    const pt = pw.toWorld(-0.4, 1.38, -0.12); b.relicSpot(pt.x, pt.y, pt.z);
    // bookcase
    p = on(S.e, 3.3, 0.36, 0.01);
    piece(b, p, (P) => bookcase(P, 1.2, 2.2, 0.36, rr, { rows: 5 }), [[0, 0, 0, 1.2, 2.2, 0.36]]);
    b.itemSpot(-3.9, 0, 4.4);
    // standing lamp (dead) between the west windows
    piece(b, { x: -14.45, z: 5.5 }, (P) => {
      P.cyl(0, 0, 0, 0.16, 0.18, 0.04, 'brass', { seg: 10 }); P.cyl(0, 0.04, 0, 0.015, 0.015, 1.45, 'brass', { seg: 6 });
      P.cyl(0, 1.38, 0, 0.13, 0.26, 0.28, 'fabric_pink', { seg: 10, open: true });
      for (let k = 0; k < 10; k++) { const a = k * PI / 5; P.box(Math.sin(a) * 0.255, 1.3, Math.cos(a) * 0.255, 0.01, 0.08, 0.01, 'fabric_pink', { cast: false }); }
    }, [[0, 0, 0, 0.36, 1.7, 0.36]]);
    b.light(-14.45, 1.45, 5.5, { color: 0xffc080, intensity: 1.6, distance: 5, broken: true });
    // tea table and an overturned chair
    piece(b, { x: -10.9, z: 5.35 }, (P) => {
      P.cyl(0, 0, 0, 0.16, 0.2, 0.04, 'wood_dark', { seg: 10 }); P.cyl(0, 0.04, 0, 0.03, 0.04, 0.6, 'wood_dark', { seg: 8 });
      P.cyl(0, 0.64, 0, 0.3, 0.3, 0.03, 'wood_dark', { seg: 14 });
      P.cyl(0.08, 0.67, 0.05, 0.05, 0.04, 0.06, 'porcelain_dirty', { seg: 8 });
    }, [[0, 0, 0, 0.6, 0.67, 0.6]]);
    piece(b, { x: -6.4, z: 8.1, yaw: 0.7, rx: -PI / 2, ground: true }, (P) => chair(P, 'wood_dark', 'fabric_green'), [[0, 0, 0, 0.6, 0.5, 0.6]]);
    // writing desk / secretary in the front-east corner? -> small card table
    piece(b, { x: -5.2, z: 9.2 }, (P) => {
      table(P, 0.8, 0.8, 0.74, 'wood', { legR: 0.022 });
      P.box(0, 0.74, 0, 0.7, 0.004, 0.7, 'fabric_green', NCS);
      for (let k = 0; k < 9; k++) P.box(rr.range(-0.25, 0.25), 0.746 + k * 0.001, rr.range(-0.25, 0.25), 0.06, 0.001, 0.09, 'paper', { rotY: rr.range(0, 3), cast: false }); // playing cards
    }, [[0, 0, 0, 0.8, 0.74, 0.8]]);
    piece(b, { x: -5.85, z: 8.85, yaw: PI / 2 + 0.4 }, (P) => chair(P, 'wood', 'fabric_green'), CHAIR_COL);
    // curtains
    for (const w of [-12, -7]) curtains(S.n, w, 1.2, 2.4, 'fabric_red', w === -7);
    for (const w of [7, 4]) curtains(S.w, w, 1.2, 2.4, 'fabric_red');
    // decay
    fdecal(-7.5, 5.5, 'stain', 1.4, { seed: 4 });
    fdecal(-5.0, 6.0, 'footprints', 1.0, { rot: PI / 2, seed: 2 });
    wdecal(S.n, -9.5, 1.7, 'mold', 1.2, { seed: 2 });
    wdecal(S.w, 2.9, 0.6, 'mold', 0.9, { seed: 3, off: 0.004 });
    wdecal(S.e, 6.0 + 1.6, 1.2, 'scratches', 0.6, { seed: 1 });
    cobwebs('living', [0, 1, 2, 3], 2);
  }

  // ====================================================================== DINING ROOM
  {
    const S = sides('dining');
    const tx = 9, tz = 6.2;
    rug(tx, tz, 5.6, 3.2, 'carpet_green', { sx: -0.6 });
    piece(b, { x: tx, z: tz }, (P) => {
      table(P, 4.0, 1.1, 0.76, 'wood_dark', { inset: 0.12 });
      for (const sz of [-1, 1]) turnedLeg_(P, 0, sz * 0.43, 0.715, 0.035);
      P.box(0, 0.76, 0, 3.6, 0.003, 0.4, 'fabric_red', NCS); // runner
    }, [[0, 0, 0, 4.0, 0.76, 1.1]]);
    b.decal(tx + 0.9, 0.766, tz - 0.2, 'py', 'stain', 0.5, { seed: 5 }); // spilled wine
    piece(b, { x: tx, y: 0.766, z: tz }, (P) => {
      for (const x of [-1.4, 0, 1.4]) { plateSetting(P, x, -0.32, rr, -1); plateSetting(P, x, 0.32, rr, 1); }
      plateSetting(P, -1.75, 0, rr, 1); plateSetting(P, 1.75, 0, rr, 1);
      candelabra(P, 0, 0, 0, 5);
      candelabra(P, 1.05, 0, 0.0, 3);
      P.cyl(-0.9, 0, 0.05, 0.16, 0.12, 0.05, 'porcelain_dirty', { seg: 12 }); P.sph(-0.9, 0.06, 0.05, 0.1, M.rot(), { seg: 8, scale: [1.2, 0.5, 1] }); // rotten roast
      P.cyl(0.55, 0, -0.08, 0.04, 0.05, 0.25, 'glass_dirty', { seg: 8, cast: false }); P.cyl(0.55, 0.25, -0.08, 0.015, 0.02, 0.06, 'glass_dirty', { seg: 6, cast: false }); // decanter
      P.cyl(0.62, 0.035, 0.1, 0.035, 0.035, 0.22, 'glass_dirty', { seg: 8, rotZ: PI / 2 + 0.2, cast: false }); // tipped bottle
    });
    b.light(tx, 0.766 + 0.38 + 0.03 + 0.16 + 0.025, tz, { color: 0xff9a40, intensity: 1.4, distance: 4.5, flicker: 0.6, fixture: 'candle' });
    b.relicSpot(tx - 0.7, 0.763, tz);
    // chairs (some knocked over)
    for (const [x, z, yaw] of [[7.6, tz - 0.95, 0], [9.0, tz - 0.95, 0], [10.4, tz - 0.95, 0], [7.6, tz + 0.95, PI], [9.0, tz + 0.95, PI], [6.55, tz, PI / 2]])
      piece(b, { x: x === 7.6 && z < tz ? 7.75 : x, z: x === 7.6 && z < tz ? tz - 1.25 : z, yaw: x === 7.6 && z < tz ? 0.5 : yaw }, (P) => chair(P, 'wood_dark', 'fabric_green'), CHAIR_COL);
    piece(b, { x: 10.6, z: tz + 1.5, yaw: PI + 0.4, rx: -PI / 2, ground: true }, (P) => chair(P, 'wood_dark', 'fabric_green'), [[0, 0, 0, 0.6, 0.5, 0.6]]);
    piece(b, { x: 11.95, z: tz - 0.2, yaw: -PI / 2 + 0.3, rz: PI / 2, ground: true }, (P) => chair(P, 'wood_dark', 'fabric_green', { broken: true }), [[0, 0, 0, 0.5, 0.6, 0.6]]);
    chandelier(tx, tz, 2.4, false, true, { broken: true, intensity: 2 });
    // sideboard with silver
    let p = on(S.s, 5.2, 0.5);
    piece(b, p, (P) => {
      sideboard(P, 1.8, 0.95, 0.5, 'wood_dark');
      P.cyl(-0.4, 0.95, 0, 0.2, 0.2, 0.015, 'metal', { seg: 14 });          // tray
      P.cyl(-0.45, 0.965, 0.02, 0.04, 0.05, 0.2, 'glass_dirty', { seg: 8, cast: false });
      P.cyl(-0.3, 0.965, -0.05, 0.04, 0.05, 0.16, 'glass_dirty', { seg: 8, cast: false });
      P.cyl(0.4, 0.95, -0.05, 0.12, 0.08, 0.06, 'porcelain_dirty', { seg: 12 }); // soup tureen
      P.cyl(0.4, 1.01, -0.05, 0.12, 0.13, 0.1, 'porcelain_dirty', { seg: 12 });
      P.box(0, 1.2, -0.23, 1.2, 0.5, 0.02, 'mirror'); P.box(0, 1.17, -0.235, 1.3, 0.58, 0.015, M.gilt());
    }, [[0, 0, 0, 1.8, 0.97, 0.5]]);
    b.relicSpot(5.2, 0.95, S.s.s + 0.3);
    b.itemSpot(5.95, 0.95, S.s.s + 0.3);
    p = on(S.s, 12.5, 0.5);
    piece(b, p, (P) => hutch(P, 1.6, 2.3, 0.5, rr, { brokenGlass: true }), [[0, 0, 0, 1.6, 2.3, 0.5]]);
    p = on(S.n, 9.5, 0.48);
    piece(b, p, (P) => hutch(P, 1.6, 2.2, 0.48, rr, {}), [[0, 0, 0, 1.6, 2.2, 0.48]]);
    // broken plates fallen from the open cabinet
    for (let k = 0; k < 7; k++) b.box(12.3 + rr.range(-0.6, 0.6), 0.002, 2.9 + rr.range(-0.3, 0.4), rr.range(0.04, 0.1), 0.008, rr.range(0.04, 0.09), 'porcelain', { ...NCS, rotY: rr.range(0, 3) });
    portrait(S.e, 5.5, 1.5, 0.7, 0.95, 4);
    portrait(S.w, 5.0, 1.45, 0.9, 1.1, 5);
    for (const w of [7, 12]) curtains(S.n, w, 1.2, 2.4, 'fabric_green');
    for (const w of [7, 4]) curtains(S.e, w, 1.2, 2.4, 'fabric_green', w === 4);
    wdecal(S.n, 14.2, 1.9, 'mold', 1.0, { seed: 4 });
    wdecal(S.e, 8.6, 2.2, 'drips', 0.6, { seed: 1 });
    fdecal(5.5, 4.0, 'stain', 1.0, { seed: 6 });
    cobwebs('dining', [0, 1, 2, 3], 3);
  }

  // ====================================================================== HALLWAY
  {
    const S = sides('hall');
    rug(-8.0, 0.5, 11.0, 0.95, 'carpet_red', { sx: 0.3 });
    rug(7.0, 0.5, 13.0, 0.95, 'carpet_red', { sx: -0.5 });
    const tables = [[-12.3, 'relic'], [-5.0, 'item'], [3.8, 'relic'], [12.0, null]];
    tables.forEach(([x, spot], i) => {
      const p = on(S.n, x, 0.4);
      piece(b, p, (P) => {
        table(P, 0.9, 0.4, 0.8, 'wood_dark', { drawer: true, legR: 0.025 });
        if (i % 2) { P.cyl(0.25, 0.8, 0, 0.05, 0.07, 0.03, 'brass', { seg: 8 }); P.cyl(0.25, 0.83, 0, 0.012, 0.014, 0.12, 'wax', { seg: 6 }); }
        else { P.cyl(0.25, 0.8, -0.05, 0.07, 0.05, 0.28, 'porcelain_dirty', { seg: 10 }); P.box(0.25, 1.05, -0.05, 0.008, 0.2, 0.008, M.rot(), { rotZ: 0.5, cast: false }); }
      }, [[0, 0, 0, 0.9, 0.8, 0.4]]);
      if (spot === 'relic') b.relicSpot(x + 0.15, 0.8, p.z);
      if (spot === 'item') b.itemSpot(x + 0.15, 0.8, p.z);
      portrait(S.n, x, 1.35, 0.6, 0.8, 6 + i);
    });
    // linen press – hide spot
    {
      const w = 1.2, d = 0.8, h = 2.3;
      const p = on(S.s, 12.6, d);
      const pc = piece(b, p, (P) => wardrobe(P, w, d, h, 'wood_dark', { coatMat: 'fabric_white' }), wardrobeCols(w, d, h));
      const hp = pc.toWorld(0, 0.03, -0.03);
      b.hideSpot(hp.x, hp.y, hp.z, p.yaw + PI, 'Hide in linen press');
    }
    // hall bench
    piece(b, on(S.s, -8.3, 0.4), (P) => {
      P.box(0, 0.4, 0, 1.2, 0.05, 0.4, 'wood_dark');
      for (const sx of [-1, 1]) { P.box(sx * 0.57, 0, 0, 0.05, 0.4, 0.38, 'wood_dark'); P.box(sx * 0.57, 0.45, -0.05, 0.05, 0.25, 0.3, 'wood_dark'); }
      P.box(0, 0.45, -0.19, 1.2, 0.5, 0.03, 'wood_dark');
    }, [[0, 0, 0, 1.2, 0.95, 0.4]]);
    sconce(S.s, -8.3, 1.95, { flicker: 0.7 });
    sconce(S.s, 3.8, 1.95, { flicker: 0.5 });
    sconce(S.s, 10.4, 1.95, { broken: true });
    // GET OUT scrawled between the washroom and pantry doors
    wdecal(S.s, -3.35, 1.05, 'getout', 1.2, { seed: 1 });
    wdecal(S.s, -2.05, 0.6, 'scratches', 0.7, { seed: 2 });
    fdecal(-1.5, -0.4, 'footprints', 0.8, { rot: -PI / 2, seed: 3 });
    fdecal(10.5, 1.3, 'stain', 0.9, { seed: 7 });
    wdecal(S.e, 1.7, 1.4, 'mold', 0.9, { seed: 5 });
    wdecal(S.w, -0.5, 1.6, 'mold', 0.8, { seed: 6 });
    cobwebs('hall', [0, 1, 2, 3], 1);
  }

  // ====================================================================== LIBRARY
  {
    const S = sides('library');
    const gap = 0.06, bd = 0.4, bh = 3.02;
    const unit = (sd, at, w, keep) => {
      const p = on(sd, at, bd, gap);
      const pc = piece(b, p, (P) => bookcase(P, w, bh, bd, rr, { rows: 6, keep: keep ? (r) => r === 2 : null }), [[0, 0, 0, w, bh, bd]]);
      if (keep) { const sp = (bh - 0.12 - 0.1) / 6, t = pc.toWorld(0, 0.1 + 2 * sp, 0); b.relicSpot(t.x, t.y, t.z); }
    };
    // east wall (shared with washroom): 6 units z -9.75 .. -1.55
    const ez1 = -9.75, ez2 = -1.6, n = 6, uw = (ez2 - ez1) / n;
    for (let i = 0; i < n; i++) unit(S.e, ez1 + uw * (i + 0.5), uw - 0.01, i === 3);
    // north wall either side of the door
    unit(S.n, -14.75 + 0.67, 1.32); unit(S.n, -12.1 - 0.66, 1.3);
    unit(S.n, -9.745, 1.41); unit(S.n, -8.305, 1.41);
    // west wall between windows, back wall left of the windows
    unit(S.w, -6.0, 1.6);
    unit(S.s, -13.75, 1.85); unit(S.s, -10.5, 1.5);
    // rolling ladder leaning on the east shelves
    piece(b, { x: -8.45, z: -5.2, yaw: -PI / 2, rx: -0.28 }, (P) => ladder(P, 3.0));
    // reading desk + chair
    const dk = piece(b, { x: -12.3, z: -7.0, yaw: PI }, (P) => desk(P, rr), [[0, 0, 0, 1.6, 0.8, 0.8]]);
    const lp = dk.toWorld(0.6, 1.0, -0.2);
    b.light(lp.x, lp.y, lp.z, { color: 0xffa850, intensity: 1.8, distance: 5.5, flicker: 0.3, fixture: 'candle' });
    const rs = dk.toWorld(-0.1, 0.776, 0.1); b.relicSpot(rs.x, rs.y, rs.z);
    piece(b, { x: -12.2, z: -7.85, yaw: 0.15 }, (P) => chair(P, 'wood_dark', 'fabric_green'), CHAIR_COL);
    papers(-11.6, -6.2, 9, 0.6);
    for (let k = 0; k < 5; k++) b.box(-10.9 + rr.range(-0.4, 0.4), 0, -6.5 + rr.range(-0.4, 0.4), 0.17, 0.05, 0.24, im('book_brown', 0x4a3020), { ...NC, rotY: rr.range(0, 3) }); // fallen books
    // wingback armchair + side table
    piece(b, { x: -9.3, z: -3.1, yaw: PI + 0.6 }, (P) => wingback(P, 'fabric_green'), [[0, 0, 0, 0.85, 1.2, 0.85]]);
    piece(b, { x: -8.55, z: -2.3 }, (P) => {
      P.cyl(0, 0, 0, 0.14, 0.16, 0.03, 'wood_dark', { seg: 10 }); P.cyl(0, 0.03, 0, 0.025, 0.03, 0.55, 'wood_dark', { seg: 8 });
      P.cyl(0, 0.58, 0, 0.24, 0.24, 0.025, 'wood_dark', { seg: 12 });
      P.box(0, 0.605, 0, 0.16, 0.04, 0.22, im('book_red', 0x4a1612), { rotY: 0.4 });
      P.cyl(0.1, 0.605, -0.1, 0.03, 0.03, 0.05, 'glass_dirty', { seg: 8, cast: false });
    }, [[0, 0, 0, 0.48, 0.63, 0.48]]);
    piece(b, { x: -14.0, z: -2.6 }, (P) => globe(P), [[0, 0, 0, 0.55, 1.05, 0.55]]);
    b.itemSpot(-13.6, 0, -3.4);
    rug(-11.2, -4.6, 3.4, 2.6, 'carpet_green', { sx: 0.4 });
    curtains(S.w, -4, 1.2, 2.4, 'fabric_blue'); curtains(S.s, -12, 1.2, 2.4, 'fabric_blue', true); curtains(S.s, -9, 1.2, 2.4, 'fabric_blue');
    wdecal(S.w, -2.2, 2.0, 'mold', 1.0, { seed: 7 });
    fdecal(-10.0, -8.4, 'stain', 1.0, { seed: 8 });
    cobwebs('library', [0, 1, 2, 3], 2);
    // extra cobwebs across shelf corners
    b.decal(-7.6, 2.6, -9.3, 'nx', 'cobweb', 0.7, { seed: 2 });
  }

  // ====================================================================== WASHROOM
  {
    const S = sides('halfbath');
    let p = on(S.s, -6.3, 0.46, 0.0);
    piece(b, { ...p, z: S.s.s + 0.22 }, (P) => toilet(P), [[0, 0, 0.1, 0.42, 0.45, 0.55]]);
    p = on(S.e, -6.0, 0.4, 0.0);
    const sk = piece(b, { ...p, x: S.e.s - 0.2 }, (P) => pedestalSink(P), [[0, 0, 0, 0.56, 0.86, 0.45]]);
    const st = sk.toWorld(0.2, 0.85, 0.12); b.relicSpot(st.x, st.y, st.z);
    // mirror
    const [mx, mz] = wallPt(S.e, -6.0, 0.012);
    b.box(mx, 1.25, mz, 0.024, 0.75, 0.55, M.gilt(), NC);
    b.box(mx - 0.014, 1.3, mz, 0.006, 0.65, 0.45, 'mirror', NC);
    wdecal(S.e, -6.0, 1.62, 'stain', 0.45, { off: 0.032, seed: 9 });
    sconce(S.e, -6.0, 2.25, { broken: true, intensity: 1.4 });
    // towel rail + towel, small cabinet
    const [tx, tz] = wallPt(S.w, -4.0, 0.06);
    b.cyl(tx, 1.2, tz, 0.012, 0.012, 0.6, 'brass', { segments: 6, rotX: PI / 2 });
    b.box(tx, 0.75, tz, 0.03, 0.46, 0.35, 'fabric_white', NC);
    piece(b, on(S.w, -7.2, 0.35), (P) => sideboard(P, 0.6, 0.8, 0.35, 'painted_white', { drawers: 1 }), [[0, 0, 0, 0.6, 0.8, 0.35]]);
    b.itemSpot(-6.55, 0, -3.9);
    fdecal(-5.6, -8.6, 'stain', 1.0, { seed: 10 });
    fdecal(-4.6, -5.8, 'drips', 0.5, { seed: 2 });
    wdecal(S.s, -4.6, 2.0, 'mold', 1.0, { seed: 8 });
    wdecal(S.w, -9.2, 2.3, 'mold', 0.9, { seed: 9 });
    cobwebs('halfbath', [0, 1], 3);
  }

  // ====================================================================== PANTRY
  {
    const S = sides('pantry');
    const units = [[-3.2, 'relic'], [-4.9, 'item'], [-6.6, null]];
    for (const [z, spot] of units) {
      const p = on(S.e, z, 0.4, 0.01);
      const pc = piece(b, p, (P) => shelfUnit(P, 1.6, 2.2, 0.4, rr, { rows: 5, keep: spot ? (r) => r === 2 : null }), [[0, 0, 0, 1.6, 2.2, 0.4]]);
      if (spot) { const t = pc.toWorld(0, 0.12 + 2 * (2.2 - 0.2) / 4, 0); (spot === 'relic' ? b.relicSpot : b.itemSpot).call(b, t.x, t.y, t.z); }
    }
    // larder cupboard – hide spot (south-east corner)
    {
      const w = 1.25, d = 0.85, h = 2.2;
      const p = on(S.s, -0.75, d, 0.01);
      const pc = piece(b, p, (P) => wardrobe(P, w, d, h, 'wood_old', { coats: false }), wardrobeCols(w, d, h));
      const hp = pc.toWorld(0, 0.03, -0.03);
      b.hideSpot(hp.x, hp.y, hp.z, p.yaw + PI, 'Hide in larder');
    }
    // sacks, barrel and crates behind the stair railing
    piece(b, { x: 0, z: 0 }, (P) => {
      sack(P, -3.5, -9.4, rr); sack(P, -3.05, -9.5, rr, 0.9); sack(P, -3.35, -8.85, rr, 0.8);
      P.cyl(-2.3, 0, -9.35, 0.3, 0.27, 0.85, 'wood_old', { seg: 12 });
      P.cyl(-2.3, 0.15, -9.35, 0.285, 0.285, 0.04, 'rust', { seg: 12, open: true }); P.cyl(-2.3, 0.65, -9.35, 0.31, 0.31, 0.04, 'rust', { seg: 12, open: true });
      P.box(-2.6, 0, -8.4, 0.5, 0.35, 0.4, 'wood_light', { rotY: 0.2 });
    }, [[-3.25, 0, -9.2, 1.1, 0.6, 1.1], [-2.3, 0, -9.35, 0.6, 0.85, 0.6], [-2.6, 0, -8.4, 0.55, 0.35, 0.5]]);
    // spilled flour sack
    b.box(-1.4, 0, -8.3, 0.4, 0.12, 0.3, M.sackcloth(), { ...NC, rotY: 0.6 });
    fdecal(-1.6, -8.0, 'stain', 0.8, { seed: 11 });
    // hanging ham on a hook, bare bulb
    b.box(-1.5, 2.6, -6.0, 0.006, 0.6, 0.006, 'iron', NC);
    b.sphere(-1.5, 2.4, -6.0, 0.16, M.rot(), { scale: [0.8, 1.3, 0.8], segments: 8 });
    hangingBulb(-1.5, -4.0, 2.75, { flicker: 0.6 });
    // a bloody drag toward the basement stairs (sparingly)
    fdecal(-2.6, -1.75, 'drips', 0.7, { rot: PI / 2, seed: 3 });
    fdecal(-1.6, -1.55, 'footprints', 0.7, { rot: PI / 2, seed: 4 });
    wdecal(S.w, -2.0, 1.8, 'scratches', 0.6, { seed: 3 });
    wdecal(S.s, -2.4, 1.6, 'mold', 1.2, { seed: 10 });
    cobwebs('pantry', [0, 1, 2, 3], 1);
  }

  // ====================================================================== LAUNDRY
  {
    const S = sides('laundry');
    // galvanized washtub on a stand with a wringer
    const p = on(S.w, -8.4, 0.9, 0.02);
    piece(b, p, (P) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(sx * 0.33, 0, sz * 0.33, 0.06, 0.5, 0.06, 'wood_old');
      P.box(0, 0.2, 0, 0.7, 0.03, 0.7, 'wood_old');
      P.cyl(0, 0.5, 0, 0.42, 0.36, 0.38, 'metal', { seg: 12, open: true });
      P.cyl(0, 0.5, 0, 0.36, 0.36, 0.01, 'metal', { seg: 12 });
      P.cyl(0, 0.6, 0, 0.37, 0.37, 0.01, 'water', { seg: 12, cast: false });
      P.cyl(0, 0.86, 0, 0.43, 0.43, 0.025, 'metal', { seg: 12, open: true });
      P.box(0.1, 0.62, 0.05, 0.4, 0.06, 0.3, 'fabric_white', { rotY: 0.5, cast: false });
      // wringer on the back rim
      for (const sx of [-1, 1]) P.box(sx * 0.25, 0.86, -0.3, 0.04, 0.4, 0.06, 'iron');
      P.rod(0, 1.0, -0.3, 0.035, 0.46, 'x', M.wicker()); P.rod(0, 1.08, -0.3, 0.035, 0.46, 'x', M.wicker());
      P.box(0, 1.24, -0.3, 0.54, 0.04, 0.06, 'iron');
      P.rod(0.3, 1.04, -0.3, 0.012, 0.1, 'x', 'iron'); P.box(0.36, 1.04, -0.3, 0.02, 0.2, 0.02, 'iron'); P.rod(0.38, 1.18, -0.3, 0.015, 0.08, 'x', 'wood_dark');
      // washboard leaning in
      P.box(-0.15, 0.55, 0.1, 0.3, 0.5, 0.02, 'wood_light', { rotX: -0.3 });
    }, [[0, 0, 0, 0.9, 0.9, 0.9]]);
    // copper boiler on a brick base (SE corner)
    piece(b, on(S.s, 2.4, 0.8, 0.01), (P) => {
      P.box(0, 0, 0, 0.8, 0.65, 0.8, 'brick');
      P.box(0, 0.15, 0.401, 0.3, 0.25, 0.01, 'iron');
      P.cyl(0, 0.65, 0, 0.33, 0.3, 0.32, 'brass', { seg: 12 });
      P.cyl(0, 0.97, 0, 0.34, 0.34, 0.03, 'wood_old', { seg: 12 });
      P.cyl(0.1, 0.0, -0.3, 0.06, 0.06, 3.18, 'iron', { seg: 8 }); // flue
    }, [[0, 0, 0, 0.8, 1.0, 0.8]]);
    // folding table with irons and folded linen
    const ft = on(S.e, -8.0, 0.55, 0.02);
    piece(b, ft, (P) => {
      table(P, 1.1, 0.55, 0.8, 'wood_old', { turned: false });
      P.box(-0.25, 0.8, 0, 0.36, 0.06, 0.3, 'fabric_white'); P.box(-0.25, 0.86, 0.02, 0.34, 0.05, 0.28, 'fabric_white', { rotY: 0.1 });
      for (const x of [0.25, 0.42]) { P.box(x, 0.8, 0, 0.09, 0.07, 0.16, 'iron'); P.box(x, 0.87, 0, 0.02, 0.05, 0.1, 'iron'); }
    }, [[0, 0, 0, 1.1, 0.8, 0.55]]);
    b.relicSpot(ft.x, 0.8, -8.0 + 0.07);
    // clotheslines across the room with hanging sheets
    for (const z of [-3.4, -4.6, -5.6]) {
      b.box(1.5, 2.12, z, 2.84, 0.008, 0.008, 'paper', NC);
      for (const sx of [0.08, 2.92]) b.box(sx, 2.08, z, 0.02, 0.06, 0.02, 'iron', NC);
      const n = 2 + Math.floor(rr() * 2);
      for (let k = 0; k < n; k++) {
        const w = rr.range(0.5, 0.85), x = 0.45 + k * 1.0 + rr.range(-0.1, 0.1), hh = rr.range(0.7, 1.25);
        b.box(x, 2.12 - hh, z + rr.range(-0.02, 0.02), w, hh, 0.01, k % 2 ? 'fabric_white' : 'fabric_pink', { ...NC, rotY: rr.range(-0.15, 0.15), cast: true });
        b.box(x - w / 2 + 0.03, 2.1, z, 0.012, 0.05, 0.02, 'wood_light', NC); b.box(x + w / 2 - 0.03, 2.1, z, 0.012, 0.05, 0.02, 'wood_light', NC);
      }
    }
    piece(b, { x: 0, z: 0 }, (P) => { basket(P, 2.45, -3.0); basket(P, 0.5, -6.6, 0.24, 0.34, 'fabric_brown'); basket(P, 2.55, -7.1, 0.2, 0.26, null); },
      [[2.45, 0, -3.0, 0.46, 0.3, 0.46], [0.5, 0, -6.6, 0.5, 0.34, 0.5], [2.55, 0, -7.1, 0.42, 0.26, 0.42]]);
    b.itemSpot(0.45, 0, -4.9);
    // lantern hanging on a nail
    const [lx, lz] = wallPt(S.w, -4.0, 0.12);
    piece(b, { x: lx, z: lz }, (P) => {
      P.box(-0.1, 1.95, 0, 0.12, 0.015, 0.015, 'iron');
      P.cyl(0, 1.62, 0, 0.07, 0.08, 0.03, 'iron', { seg: 8 });
      P.cyl(0, 1.65, 0, 0.05, 0.06, 0.16, 'glass_dirty', { seg: 8, cast: false, open: true });
      P.cyl(0, 1.81, 0, 0.03, 0.07, 0.05, 'iron', { seg: 8 });
      P.box(0, 1.86, 0, 0.005, 0.09, 0.05, 'iron');
    });
    b.light(lx, 1.72, lz, { color: 0xff9a40, intensity: 1.4, distance: 5, flicker: 0.35, fixture: 'candle' });
    fdecal(1.2, -8.7, 'stain', 1.2, { seed: 12 });
    wdecal(S.s, 0.5, 1.6, 'mold', 1.3, { seed: 11 });
    wdecal(S.e, -2.6, 2.2, 'mold', 1.0, { seed: 12 });
    cobwebs('laundry', [0, 1, 2, 3], 2);
  }

  // ====================================================================== KITCHEN
  {
    const S = sides('kitchen');
    // cast iron range against the hall wall
    let p = on(S.n, 10.5, 0.72, 0.01);
    piece(b, p, (P) => stove(P), [[0, 0, 0.02, 1.38, 0.86, 0.76], [0, 0.86, -0.3, 1.3, 0.72, 0.12]]);
    piece(b, { x: 11.55, z: S.n.s - 0.3 }, (P) => { // coal scuttle + wood box
      P.cyl(0, 0, 0, 0.16, 0.13, 0.32, 'iron', { seg: 10 }); P.sph(0, 0.3, 0, 0.12, 'black', { seg: 8, scale: [1, 0.4, 1] });
      P.box(0.45, 0, 0, 0.45, 0.4, 0.4, 'wood_old');
      for (let k = 0; k < 4; k++) P.rod(0.45, 0.43 + (k > 2 ? 0.07 : 0), -0.12 + (k % 3) * 0.12, 0.04, 0.4, 'x', 'bark');
    }, [[0.22, 0, 0, 0.9, 0.45, 0.42]]);
    // counters along the back wall (gap for the back door at x = 8.5 .. 9.5)
    const cA1 = 3.1, cA2 = 8.3, cB1 = 9.8, cB2 = 14.83;
    piece(b, on(S.s, (cA1 + cA2) / 2, 0.6, 0.0), (P) => counter(P, cA2 - cA1, rr, { sinkAt: 5.0 - (cA1 + cA2) / 2 }), [[0, 0, 0, cA2 - cA1, 0.84, 0.6]]);
    piece(b, on(S.s, (cB1 + cB2) / 2, 0.6, 0.0), (P) => counter(P, cB2 - cB1, rr), [[0, 0, 0, cB2 - cB1, 0.84, 0.6]]);
    // soapstone sink + hand pump under the window
    piece(b, { x: 5.0, y: 0.84, z: -9.52 }, (P) => {
      const w = 0.7, d = 0.44, h = 0.18;
      P.box(0, 0, 0, w, 0.03, d, 'stone_dark');
      P.box(-w / 2 + 0.02, 0, 0, 0.04, h, d, 'stone_dark'); P.box(w / 2 - 0.02, 0, 0, 0.04, h, d, 'stone_dark');
      P.box(0, 0, d / 2 - 0.02, w, h, 0.04, 'stone_dark'); P.box(0, 0, -d / 2 + 0.02, w, h, 0.04, 'stone_dark');
      P.box(0, 0.03, 0, w - 0.08, 0.02, d - 0.08, 'water', { cast: false });
      P.box(0.1, 0.05, 0.02, 0.24, 0.015, 0.2, 'porcelain_dirty', { rotY: 0.3, cast: false }); // dirty plates
      P.cyl(-0.45, 0, -0.12, 0.05, 0.06, 0.06, 'iron', { seg: 8 }); P.cyl(-0.45, 0.06, -0.12, 0.035, 0.035, 0.32, 'iron', { seg: 8 });
      P.box(-0.45, 0.28, -0.03, 0.025, 0.025, 0.18, 'iron'); P.box(-0.45, 0.4, -0.12, 0.02, 0.02, 0.3, 'iron', { rotX: 0.5 });
    }, [[0, 0, 0, 0.7, 0.18, 0.44], [-0.45, 0, -0.12, 0.12, 0.4, 0.12]]);
    b.relicSpot(7.6, 0.84, -9.55);
    b.itemSpot(13.0, 0.84, -9.55);
    // wall cupboard above counter A, open plate shelf above counter B
    piece(b, on(S.s, 7.0, 0.35, 0.0), (P) => {
      P.box(0, 1.55, 0, 2.4, 0.8, 0.35, 'painted_green');
      for (let k = 0; k < 4; k++) { P.box(-0.9 + k * 0.6, 1.6, 0.18, 0.55, 0.7, 0.015, 'painted_green'); P.sph(-0.9 + k * 0.6 + (k % 2 ? -0.22 : 0.22), 1.75, 0.2, 0.012, 'brass', { seg: 6 }); }
      P.box(0, 2.35, 0.02, 2.46, 0.05, 0.39, 'painted_green');
    }, [[0, 1.55, 0, 2.4, 0.85, 0.35]]);
    piece(b, on(S.s, 11.0, 0.26, 0.0), (P) => {
      for (const y of [1.6, 2.0]) { P.box(0, y, 0, 2.2, 0.03, 0.26, 'wood_old'); for (const sx of [-1, 1]) P.box(sx * 0.95, y - 0.15, -0.08, 0.03, 0.15, 0.08, 'wood_old'); }
      for (let k = 0; k < 8; k++) { if (rr() < 0.25) continue; P.cyl(-0.9 + k * 0.26, 1.63 + 0.11, -0.06, 0.11, 0.11, 0.012, 'porcelain_dirty', { rotX: PI / 2 - 0.2, seg: 12, cast: false }); }
      for (let k = 0; k < 6; k++) P.cyl(-0.8 + k * 0.3, 2.03, 0, 0.045, 0.04, 0.14 + (k % 3) * 0.04, k % 2 ? M.jar() : 'rust', { seg: 8, cast: false });
    });
    // ice box + kitchen dresser on the east wall
    p = on(S.e, -2.4, 0.64, 0.01);
    piece(b, p, (P) => iceBox(P), [[0, 0, 0, 0.88, 1.51, 0.64]]);
    b.relicSpot(p.x, 1.51, -2.4);
    p = on(S.e, -6.0, 0.5, 0.01);
    piece(b, p, (P) => hutch(P, 1.8, 2.3, 0.5, rr, { mat: 'painted_green', glass: false, topMat: 'wood_old' }), [[0, 0, 0, 1.8, 2.3, 0.5]]);
    // butcher's table, pot rack, blood
    piece(b, { x: 11.6, z: -5.2 }, (P) => butcherTable(P), [[0, 0, 0, 1.6, 0.88, 0.8]]);
    b.decal(11.75, 0.881, -5.05, 'py', 'blood', 0.5, { seed: 2 });
    b.relicSpot(11.15, 0.88, -5.4);
    piece(b, { x: 11.6, z: -5.2 }, (P) => potRack(P, rr));
    b.box(11.6, CEIL - 0.04, -5.2, 0.12, 0.04, 0.12, 'iron', NC);
    fdecal(11.0, -4.35, 'bloodpool', 1.1, { seed: 1 });
    fdecal(9.9, -7.4, 'drips', 0.8, { rot: 0.6, seed: 4 });
    wdecal(S.s, 10.1, 1.25, 'hand', 0.35, { seed: 1, rot: 0.2, off: 0.004 });
    // work table with chairs
    piece(b, { x: 7.0, z: -6.5 }, (P) => {
      table(P, 1.3, 0.8, 0.76, 'wood_old', { turned: false });
      P.cyl(-0.3, 0.76, 0.1, 0.12, 0.1, 0.014, 'porcelain_dirty', { seg: 12, cast: false });
      P.cyl(0.25, 0.76, -0.1, 0.04, 0.035, 0.09, 'porcelain_dirty', { seg: 8 });
      P.sph(0.05, 0.8, 0.15, 0.04, M.rot(), { seg: 6 }); P.sph(0.12, 0.79, 0.2, 0.035, M.rot(), { seg: 6 });
      P.box(0.4, 0.76, 0.2, 0.3, 0.003, 0.25, 'fabric_white', NCS);
    }, [[0, 0, 0, 1.3, 0.76, 0.8]]);
    piece(b, { x: 6.8, z: -7.2 }, (P) => chair(P, 'wood_old', 'wood_old'), CHAIR_COL);
    piece(b, { x: 7.9, z: -7.65, yaw: 2.2, rx: -PI / 2, ground: true }, (P) => chair(P, 'wood_old', 'wood_old'), [[0, 0, 0, 0.6, 0.5, 0.6]]);
    // broken china, rotting vegetables, a dropped pot and bucket
    for (let k = 0; k < 10; k++) b.box(8.2 + rr.range(-0.7, 0.7), 0.002, -3.9 + rr.range(-0.6, 0.6), rr.range(0.03, 0.09), 0.008, rr.range(0.03, 0.08), 'porcelain_dirty', { ...NCS, rotY: rr.range(0, 3) });
    for (let k = 0; k < 6; k++) b.sphere(13.0 + rr.range(-0.5, 0.5), 0.04, -7.3 + rr.range(-0.4, 0.4), rr.range(0.03, 0.05), M.rot(), { segments: 6 });
    b.cyl(9.3, 0.12, -3.2, 0.13, 0.12, 0.2, 'iron', { segments: 10, rotZ: PI / 2, cast: false });
    b.cyl(13.3, 0, -3.6, 0.15, 0.12, 0.28, 'rust', { segments: 10, open: true, collide: true });
    fdecal(13.0, -7.3, 'stain', 1.0, { seed: 13 });
    fdecal(5.5, -8.6, 'stain', 1.3, { seed: 14 });
    // broom closet – hide spot (north-west corner)
    {
      const w = 1.1, d = 0.8, h = 2.25;
      const cp = on(S.n, 3.66, d, 0.01);
      const pc = piece(b, cp, (P) => {
        wardrobe(P, w, d, h, 'painted_green', { coats: false, ajar: 1.3 });
        P.box(-0.35, 0.03, -0.25, 0.03, 1.3, 0.03, 'wood_light', { rotZ: 0.12 }); P.box(-0.43, 0.03, -0.25, 0.2, 0.25, 0.06, M.wicker(), { rotZ: 0.12 }); // broom
        P.cyl(0.35, 0.03, -0.22, 0.13, 0.11, 0.28, 'metal', { seg: 10, open: true }); // bucket
      }, wardrobeCols(w, d, h));
      const hp = pc.toWorld(0, 0.03, -0.0);
      b.hideSpot(hp.x, hp.y, hp.z, cp.yaw + PI, 'Hide in broom closet');
    }
    hangingBulb(8.0, -4.6, 2.7, { flicker: 0.8, intensity: 2.4 });
    wdecal(S.e, -8.9, 1.8, 'mold', 1.1, { seed: 13 });
    wdecal(S.n, 13.5, 2.3, 'stain', 1.0, { seed: 15 });
    cobwebs('kitchen', [0, 1, 2, 3], 3);
  }
}

// small helpers that need the local P builder
function turnedLeg_(P, x, z, h, r = 0.025) {
  P.cyl(x, 0, z, r * 0.7, r * 0.9, h * 0.4, 'wood_dark', { seg: 8 });
  P.cyl(x, h * 0.4, z, r * 1.1, r * 0.7, h * 0.15, 'wood_dark', { seg: 8 });
  P.cyl(x, h * 0.55, z, r * 0.9, r * 1.1, h * 0.45, 'wood_dark', { seg: 8 });
}
function wingback(P, fab) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.cyl(sx * 0.32, 0, sz * 0.3, 0.025, 0.02, 0.14, 'wood_dark', { seg: 6 });
  P.box(0, 0.14, 0.02, 0.8, 0.3, 0.78, fab);
  P.box(0, 0.44, 0.06, 0.6, 0.1, 0.62, fab);                 // cushion
  P.box(0, 0.14, -0.33, 0.8, 1.05, 0.16, fab, { rotX: -0.08 }); // back
  for (const sx of [-1, 1]) {
    P.box(sx * 0.35, 0.44, 0.04, 0.12, 0.24, 0.72, fab);      // arms
    P.cyl(sx * 0.35, 0.62, 0.38, 0.07, 0.07, 0.12, fab, { seg: 8, rotX: PI / 2 });
    P.box(sx * 0.36, 0.68, -0.2, 0.1, 0.5, 0.3, fab, { rotY: sx * 0.3 }); // wings
  }
  P.box(0.1, 0.55, 0.15, 0.25, 0.04, 0.18, 'paper', { rotY: 0.6, cast: false }); // open book on seat
}
