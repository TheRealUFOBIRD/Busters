// ============================================================================
//  Upper floor furnishing: master, landing, guest, hallway, children's room,
//  bathroom, nursery, storage room.
// ============================================================================
import * as THREE from 'three';
import { LEVEL } from './layout.js';
import {
  Kit, rng, wardrobe, fourPosterBed, ironBed, smallBed, crib, dresser, vanity, desk, chair, rockingChair,
  trunk, rug, fireplace, bench, plantStand, sideTable, shelves, shelfClutter, boxStack, sheetCovered,
  dressForm, rockingHorse, dollhouse, toyChest, toyBlocks, woodenToys, clawTub, toilet, sink, wallMirror,
  sewingMachine, musicBox, chandelier, portrait,
} from './upper_kit.js';

const U = LEVEL.UPPER;
const CEIL = U + 3.2;
const PI = Math.PI, HP = Math.PI / 2;
const K = (b, x, z, yaw = 0, y = U) => new Kit(b, x, y, z, yaw);

// wall faces
const F = {
  master: { x1: -14.85, x2: -3.075, z1: 2.075, z2: 9.85 },
  landing: { x1: -2.925, x2: 2.925, z1: 2.0, z2: 9.85 },
  guest: { x1: 3.075, x2: 14.85, z1: 2.075, z2: 9.85 },
  hall: { x1: -14.85, x2: 14.85, z1: -0.925, z2: 1.925 },
  kids: { x1: -14.85, x2: -6.075, z1: -9.85, z2: -1.075 },
  bath: { x1: -5.925, x2: -2.075, z1: -9.85, z2: -1.075 },
  nursery: { x1: -1.925, x2: 4.925, z1: -9.85, z2: -1.075 },
  storage: { x1: 5.075, x2: 14.85, z1: -9.85, z2: -1.075 },
};

/** decals hugging a room's walls/ceiling: cobwebs in the top corners + stains */
function decay(b, key, seed, o = {}) {
  const f = F[key], e = 0.004;
  const r = rng(seed);
  const corners = [[f.x1, f.z1], [f.x2, f.z1], [f.x1, f.z2], [f.x2, f.z2]];
  corners.forEach(([x, z], i) => {
    if (key === 'landing' && z === f.z1) return;
    const sx = x === f.x1 ? 1 : -1, sz = z === f.z1 ? 1 : -1;
    b.decal(x + sx * e, CEIL - 0.45, z + sz * 0.45, sx > 0 ? 'px' : 'nx', 'cobweb', 0.8, { seed: seed + i });
    b.decal(x + sx * 0.5, CEIL - 0.004, z + sz * 0.5, 'ny', 'cobweb', 0.9, { seed: seed + i + 10 });
  });
  // ceiling water stain + mould
  b.decal(f.x1 + (f.x2 - f.x1) * (0.3 + r() * 0.4), CEIL - 0.004, f.z1 + (f.z2 - f.z1) * (0.3 + r() * 0.4), 'ny', 'stain', 1.6 + r(), { seed: seed + 20 });
  if (o.mold !== false) b.decal(f.x1 + 0.004, CEIL - 0.9, f.z1 + (f.z2 - f.z1) * 0.5, 'px', 'mold', 1.4, { seed: seed + 21 });
  if (o.floorStain !== false) b.decal(f.x1 + (f.x2 - f.x1) * 0.6, U + 0.004, f.z1 + (f.z2 - f.z1) * 0.35, 'py', 'stain', 1.2, { seed: seed + 22 });
}

function hangBulb(b, x, z, len = 0.45) {
  b.cyl(x, CEIL - len, z, 0.004, 0.004, len, 'black', { segments: 4, cast: false });
  b.cyl(x, CEIL - len + 0.04, z, 0.018, 0.022, 0.05, 'brass', { segments: 8 });
  b.cyl(x, CEIL - 0.03, z, 0.05, 0.05, 0.03, 'brass', { segments: 8 });
}

function sconce(b, x, y, z, n) {
  const K2 = new Kit(b, x, U, z, { pz: 0, nz: PI, px: HP, nx: -HP }[n]);
  K2.box(0, y - 0.12, 0.015, 0.1, 0.18, 0.03, 'brass');
  K2.box(0, y - 0.06, 0.1, 0.025, 0.025, 0.17, 'brass');
  K2.cyl(0, y - 0.06, 0.18, 0.04, 0.025, 0.05, 'brass');
  K2.cyl(0, y - 0.01, 0.18, 0.07, 0.04, 0.14, 'glass_dirty', { seg: 8, open: true, cast: false });
}

export function furnishUpperRooms(b) {
  master(b); landing(b); guest(b); hall(b); kids(b); bath(b); nursery(b); storage(b);
}

// ---------------------------------------------------------------------------
function master(b) {
  const f = F.master, r = rng(101);
  // four-poster against the front wall between the windows
  fourPosterBed(K(b, -9.5, 9.85 - 1.18, PI));
  // nightstands
  for (const x of [-10.85, -8.15]) {
    const h = sideTable(K(b, x, 9.6, PI), { w: 0.5, d: 0.42, h: 0.62 });
    if (x < -10) { const L = K(b, x, 9.6, 0, U + h); L.cyl(0.1, 0, 0, 0.03, 0.03, 0.02, 'brass'); L.cyl(0.1, 0.02, 0, 0.012, 0.012, 0.08, 'wax'); L.box(-0.08, 0, 0.02, 0.14, 0.04, 0.1, 'fabric_brown'); }
    else { const L = K(b, x, 9.6, 0, U + h); L.cyl(0, 0, 0, 0.06, 0.07, 0.03, 'brass'); L.cyl(0, 0.03, 0, 0.012, 0.02, 0.3, 'brass', { seg: 6 }); L.cyl(0, 0.3, 0, 0.08, 0.16, 0.16, 'fabric_red', { seg: 10, open: true }); }
  }
  // wardrobe (hide) on the hall wall
  const wd = wardrobe(K(b, -13.0, f.z1 + 0.37, 0), { coat1: 'fabric_brown', coat2: 'fabric_red' });
  b.hideSpot(wd.pos[0], U, wd.pos[2], wd.yaw, 'Hide in wardrobe');
  // vanity with mirror
  vanity(K(b, -10.0, f.z1 + 0.26, 0));
  // dresser on the west wall between the windows
  dresser(K(b, f.x1 + 0.26, 5.5, HP), { w: 1.35, h: 1.0, d: 0.5, openRow: 1, backboard: true });
  const D = K(b, f.x1 + 0.26, 5.5, HP, U + 1.0);
  D.box(0.35, 0, 0.0, 0.18, 0.24, 0.12, 'wood_dark'); D.cyl(-0.3, 0, 0.02, 0.06, 0.05, 0.22, 'porcelain_dirty', { seg: 10 });
  D.box(-0.05, 0, 0.05, 0.22, 0.015, 0.16, 'paper', { ry: 0.3 });
  portrait(b, f.x1, U + 1.85, 5.5, 'px', 0.6, 0.8, 3);
  // fireplace on the landing wall
  fireplace(K(b, f.x2, 6.4, -HP));
  // rocking chair facing the fire
  const rc = K(b, -5.0, 4.3, HP - 0.7); rockingChair(rc, { shawl: 'fabric_green' }); rc.col(-0.3, 0, -0.5, 0.3, 1.1, 0.5);
  // small round tea table + chair
  const tt = K(b, -6.2, 8.6, 0.3);
  tt.cyl(0, 0, 0, 0.18, 0.22, 0.04, 'wood_dark'); tt.cyl(0, 0.04, 0, 0.03, 0.04, 0.62, 'wood_dark', { seg: 8 }); tt.cyl(0, 0.66, 0, 0.35, 0.35, 0.03, 'wood_dark', { seg: 12 });
  tt.cyl(0.1, 0.69, 0.05, 0.05, 0.04, 0.06, 'porcelain_dirty', { seg: 10 }); tt.cyl(-0.12, 0.69, -0.05, 0.08, 0.08, 0.01, 'porcelain_dirty', { seg: 10 });
  tt.col(-0.35, 0, -0.35, 0.35, 0.7, 0.35);
  chair(K(b, -6.5, 7.8, 0.8), { seat: 'fabric_red' });
  rug(K(b, -8.2, 5.4, 0), 3.4, 2.6, 'carpet_green', { seed: 9 });
  // decay & detail
  decay(b, 'master', 110);
  b.decal(-12.0, U + 1.6, f.z1 + 0.004, 'pz', 'scratches', 0.9, { seed: 111 });
  b.decal(-9.2, U + 0.005 + 0.01, 6.8, 'py', 'blood', 0.5, { seed: 112 });
  b.decal(-8.0, U + 0.02, 6.2, 'py', 'footprints', 1.2, { seed: 113, rot: 0.6 });
  portrait(b, -13.9, U + 1.9, f.z2, 'nz', 0.55, 0.7, 4);
  portrait(b, -4.4, U + 1.8, f.z1, 'pz', 0.7, 0.55, 5, { slash: true });
  for (let i = 0; i < 4; i++) b.box(-11.5 + r() * 4, U + 0.01, 4 + r() * 3, 0.05 + r() * 0.06, 0.004, 0.04, 'paper', { collide: false, rotY: r() * 3, cast: false });
}

// ---------------------------------------------------------------------------
function landing(b) {
  const f = F.landing;
  bench(K(b, f.x1 + 0.23, 6.2, HP), { w: 1.5, cushion: 'fabric_red' });
  portrait(b, f.x1, U + 1.75, 5.6, 'px', 0.5, 0.65, 7);
  portrait(b, f.x1, U + 1.85, 6.8, 'px', 0.45, 0.6, 8);
  portrait(b, f.x1, U + 2.25, 4.3, 'px', 0.8, 0.6, 9);
  portrait(b, -1.6, U + 1.9, f.z2, 'nz', 0.6, 0.8, 10);
  portrait(b, 1.8, U + 1.9, f.z2, 'nz', 0.5, 0.65, 11, { slash: true });
  plantStand(K(b, -2.45, 9.35));
  // grandfather clock (stopped)
  const gc = K(b, f.x1 + 0.22, 3.0, HP);
  gc.box(0, 0, 0, 0.5, 0.15, 0.4, 'wood_dark'); gc.box(0, 0.15, 0, 0.42, 1.25, 0.32, 'wood_dark');
  gc.box(0, 0.45, 0.161, 0.2, 0.7, 0.005, 'glass_dirty', { cast: false }); gc.cyl(0, 0.55, 0.12, 0.06, 0.06, 0.01, 'brass', { rx: HP });
  gc.cyl(0, 0.62, 0.12, 0.004, 0.004, 0.5, 'brass', { seg: 4 });
  gc.box(0, 1.4, 0, 0.5, 0.55, 0.36, 'wood_dark'); gc.cyl(0, 1.66, 0.185, 0.16, 0.16, 0.01, 'bone', { rx: HP, seg: 14 });
  gc.box(0.03, 1.66, 0.195, 0.008, 0.12, 0.004, 'black', { rz: 0.4 }); gc.box(-0.02, 1.66, 0.195, 0.008, 0.08, 0.004, 'black', { rz: 2.2 });
  gc.box(0, 1.95, 0, 0.56, 0.08, 0.4, 'wood_dark'); gc.box(0, 2.03, -0.02, 0.3, 0.14, 0.3, 'wood_dark');
  gc.col(-0.25, 0, -0.2, 0.25, 2.17, 0.2);
  // side table with vase beyond the gallery rail
  const h = sideTable(K(b, 2.35, 9.5, PI), { w: 0.6, d: 0.4 });
  const V = K(b, 2.35, 9.5, 0, U + h); V.cyl(0, 0, 0, 0.05, 0.08, 0.25, 'porcelain_dirty'); V.cyl(0, 0.25, 0, 0.06, 0.04, 0.06, 'porcelain_dirty');
  for (let i = 0; i < 4; i++) V.box(0, 0.28, 0, 0.008, 0.3, 0.008, 'leaves_dead', { rx: (i - 1.5) * 0.25, rz: (i % 2 - 0.5) * 0.4 });
  rug(K(b, -0.6, 5.6, 0), 2.2, 3.6, 'carpet_red', { seed: 15 });
  chandelier(b, 0, CEIL, 5.0, { drop: 0.95, brokenArm: true });
  decay(b, 'landing', 120, { mold: false });
  b.decal(-0.5, U + 0.02, 3.2, 'py', 'footprints', 1.4, { seed: 121, rot: 3.1 });
  b.decal(f.x2 - 0.004, U + 2.3, 9.0, 'nx', 'drips', 1.0, { seed: 122 });
}

// ---------------------------------------------------------------------------
function guest(b) {
  const f = F.guest, r = rng(202);
  ironBed(K(b, 9.5, f.z2 - 1.05, PI), { sheet: 'fabric_green' });
  // nightstand + oil lamp (light in upperFloor.js)
  const h = sideTable(K(b, 8.3, 9.6, PI), { w: 0.5, d: 0.42, h: 0.62 });
  const L = K(b, 8.3, 9.6, 0, U + h);
  L.cyl(0, 0, 0, 0.07, 0.08, 0.05, 'brass'); L.cyl(0, 0.05, 0, 0.06, 0.04, 0.1, 'glass_dirty', { seg: 10 });
  L.cyl(0, 0.15, 0, 0.03, 0.045, 0.2, 'glass_dirty', { seg: 10, open: true, cast: false });
  L.cyl(0, 0.15, 0, 0.008, 0.008, 0.06, 'flame', { seg: 6, cast: false });
  wardrobe(K(b, 13.0, f.z1 + 0.37, 0), { mat: 'wood', coat1: 'fabric_white', coat2: 'fabric_blue', ajar: true });
  b.hideSpot(13.0, U, f.z1 + 0.37, PI, 'Hide in wardrobe');
  desk(K(b, f.x1 + 0.31, 6.5, HP), { w: 1.2, d: 0.6 });
  chair(K(b, 4.05, 6.4, -HP + 0.25));
  trunk(K(b, 9.5, 7.38, PI), { w: 0.9, d: 0.5 });
  // sheets over furniture
  sheetCovered(K(b, f.x2 - 0.3, 5.5, -HP), 1.3, 1.0, 0.55, { bump: [0.3, 0.0, 0.15] });
  sheetCovered(K(b, 11.6, 3.7, 0.6), 0.85, 1.0, 0.85, { bump: [0, -0.25, 0.25] });
  sheetCovered(K(b, 12.6, 7.2, 0.2), 0.7, 0.75, 0.7, {});
  // mirror over the desk + a chamber pot
  wallMirror(K(b, f.x1, 6.5, HP, U + 1.3), 0.6, 0.8, { cracked: true });
  K(b, 10.6, 8.4).cyl(0, 0, 0, 0.12, 0.1, 0.13, 'porcelain_dirty');
  rug(K(b, 9.0, 5.5, 0.05), 2.8, 2.0, 'carpet_blue', { seed: 21 });
  decay(b, 'guest', 210);
  b.decal(f.x2 - 0.004, U + 1.3, 2.9, 'nx', 'getout', 1.1, { seed: 211 });
  b.decal(5.2, U + 0.004 + 0.01, 4.8, 'py', 'bloodpool', 0.7, { seed: 212 });
  portrait(b, 4.4, U + 1.9, f.z2, 'nz', 0.5, 0.65, 12);
  portrait(b, 10.5, U + 1.8, f.z1, 'pz', 0.6, 0.6, 13);
  for (let i = 0; i < 5; i++) b.box(4 + r() * 1.5, U + 0.01, 5.5 + r() * 2, 0.2, 0.004, 0.28, 'paper', { collide: false, rotY: r() * 3, cast: false });
}

// ---------------------------------------------------------------------------
function hall(b) {
  const f = F.hall, r = rng(303);
  // runner
  b.box(0, U, 0.5, 28.0, 0.01, 1.1, 'carpet_red', { collide: false, cast: false });
  b.box(0, U, 0.5, 28.1, 0.006, 1.18, 'fabric_brown', { collide: false, cast: false });
  b.decal(-5.0, U + 0.016, 0.6, 'py', 'footprints', 1.3, { seed: 301, rot: HP });
  b.decal(6.5, U + 0.016, 0.3, 'py', 'blood', 0.5, { seed: 302 });
  // side tables
  for (const [x, z, yaw] of [[-11.0, f.z2 - 0.21, PI], [10.5, f.z2 - 0.21, PI], [-7.5, f.z1 + 0.21, 0]]) {
    const h = sideTable(K(b, x, z, yaw), { w: 0.75, d: 0.4 });
    const T = K(b, x, z, yaw, U + h);
    T.cyl(-0.18, 0, 0, 0.04, 0.06, 0.2, 'porcelain_dirty'); T.box(0.15, 0, 0.0, 0.16, 0.2, 0.03, 'wood_dark', { rx: -0.2 });
    T.box(0.15, 0.03, 0.012, 0.11, 0.13, 0.005, 'black', { rx: -0.2 });
  }
  // linen closet (hide) between the nursery and storage doors
  wardrobe(K(b, 4.8, f.z1 + 0.33, 0), { w: 1.15, d: 0.65, h: 2.3, mat: 'painted_white', coat1: 'fabric_white', coat2: 'fabric_white' });
  b.hideSpot(4.8, U, f.z1 + 0.33, PI, 'Hide in linen closet');
  // family portraits
  const north = [[-14.0, 1.9, 0.5, 0.65], [-13.0, 2.1, 0.6, 0.8], [-12.0, 1.8, 0.45, 0.6], [-9.0, 1.95, 0.7, 0.9], [-8.0, 2.05, 0.45, 0.55],
    [-4.6, 1.9, 0.5, 0.7], [-3.7, 2.0, 0.4, 0.5], [3.9, 1.95, 0.5, 0.65], [4.8, 2.1, 0.4, 0.5], [8.0, 1.9, 0.55, 0.7], [12.0, 1.95, 0.8, 0.6], [13.6, 2.0, 0.45, 0.6]];
  north.forEach(([x, y, w, h], i) => portrait(b, x, U + y, f.z2, 'nz', w, h, 20 + i, { slash: i === 4 || i === 9 }));
  const south = [[-14.0, 1.85, 0.5, 0.65], [-12.6, 2.0, 0.6, 0.75], [-8.6, 2.1, 0.4, 0.55], [-6.6, 1.95, 0.5, 0.65], [-1.5, 1.9, 0.55, 0.75],
    [-0.4, 2.05, 0.45, 0.55], [3.0, 1.9, 0.4, 0.55], [10.0, 1.95, 0.5, 0.7], [12.2, 2.0, 0.7, 0.55], [13.8, 1.9, 0.45, 0.6]];
  south.forEach(([x, y, w, h], i) => portrait(b, x, U + y, f.z1, 'pz', w, h, 40 + i, { slash: i === 6 }));
  // one portrait has fallen off the wall
  const fp = K(b, -2.4, -0.55, 0.2);
  fp.box(0, 0, 0, 0.6, 0.75, 0.04, 'wood_dark', { rx: -0.3 }); fp.box(0.3, 0.0, 0.25, 0.05, 0.01, 0.12, 'glass_dirty', { ry: 0.7 });
  fp.box(-0.2, 0.0, 0.3, 0.07, 0.01, 0.05, 'glass_dirty', { ry: 2.1 });
  // sconces (lights in upperFloor.js)
  sconce(b, -7.2, 2.15, f.z1, 'pz'); sconce(b, 9.0, 2.15, f.z2, 'nz');
  sconce(b, -2.6, 2.15, f.z1, 'pz'); sconce(b, 11.4, 2.15, f.z1, 'pz'); // dead ones
  // decay
  decay(b, 'hall', 310, { floorStain: false });
  b.decal(-14.846, U + 1.2, -0.4, 'px', 'hand', 0.3, { seed: 311 });
  b.decal(0.2, U + 1.4, f.z1 + 0.004, 'pz', 'scratches', 0.8, { seed: 312 });
  b.decal(-10.6, U + 2.4, f.z2 - 0.004, 'nz', 'drips', 0.9, { seed: 313 });
  b.decal(14.846, U + 2.6, 1.55, 'nx', 'mold', 0.7, { seed: 314 });
  for (let i = 0; i < 6; i++) b.decal(-12 + i * 4.5 + r(), CEIL - 0.004, 0.5, 'ny', 'cobweb', 0.7, { seed: 315 + i });
}

// ---------------------------------------------------------------------------
function kids(b) {
  const f = F.kids, r = rng(404);
  smallBed(K(b, f.x2 - 0.92, -3.3, -HP), { cloth: 'fabric_blue', teddy: true });
  smallBed(K(b, f.x2 - 0.92, -6.8, -HP), { cloth: 'fabric_red' });
  const h = sideTable(K(b, f.x2 - 0.24, -5.05, -HP), { w: 0.45, d: 0.4, h: 0.6, mat: 'painted_white' });
  const NL = K(b, f.x2 - 0.24, -5.05, 0, U + h); // nightlight lamp
  NL.cyl(0, 0, 0, 0.05, 0.06, 0.03, 'brass'); NL.cyl(0, 0.03, 0, 0.05, 0.05, 0.16, 'fabric_pink', { seg: 10, open: true, cast: false });
  NL.cyl(0, 0.07, 0, 0.012, 0.012, 0.03, 'wax');
  const wd = wardrobe(K(b, -13.3, f.z2 - 0.37, PI), { w: 1.2, mat: 'painted_white', coat1: 'fabric_blue', coat2: 'fabric_pink' });
  b.hideSpot(wd.pos[0], U, wd.pos[2], wd.yaw, 'Hide in wardrobe');
  toyChest(K(b, -10.5, f.z1 + 0.25, 0));
  dollhouse(K(b, f.x1 + 0.27, -6.0, HP));
  const rh = K(b, -12.2, -4.4, 0.7); rockingHorse(rh);
  toyBlocks(K(b, -10.3, -6.2, 0.3), r, 12);
  woodenToys(K(b, -12.3, -7.6, -0.4), r);
  // little tea party
  const tp = K(b, -12.9, -8.7, 0);
  tp.cyl(0, 0, 0, 0.03, 0.04, 0.42, 'wood_light', { seg: 8 }); tp.cyl(0, 0.42, 0, 0.3, 0.3, 0.03, 'painted_white', { seg: 12 });
  tp.cyl(0, 0, 0, 0.14, 0.16, 0.02, 'wood_light');
  for (const [x, z] of [[0.1, 0.05], [-0.12, -0.05], [0.0, -0.15]]) tp.cyl(x, 0.45, z, 0.03, 0.025, 0.04, 'porcelain', { seg: 8 });
  tp.col(-0.3, 0, -0.3, 0.3, 0.45, 0.3);
  for (const [x, z] of [[-0.55, 0.0], [0.5, 0.15]]) {
    const c = tp.sub(x, 0, z, x < 0 ? HP : -HP);
    c.box(0, 0, 0, 0.26, 0.28, 0.26, 'wood_light'); c.box(0, 0.28, -0.12, 0.26, 0.28, 0.03, 'wood_light');
    c.sph(0, 0.4, 0, 0.07, 'fabric_white'); c.sph(0, 0.53, 0, 0.055, 'porcelain_dirty');
    c.box(0, 0.58, 0, 0.12, 0.04, 0.12, 'fabric_brown');
  }
  // kid drawings on the walls
  const cols = ['fabric_red', 'fabric_blue', 'painted_green', 'black'];
  const drawings = [[f.x2, -4.6, 'nx'], [f.x2, -5.6, 'nx'], [f.x2, -2.2, 'nx'], [-8.0, f.z2, 'nz'], [-8.8, f.z2, 'nz'], [-11.2, f.z2, 'nz'], [f.x1, -2.5, 'px']];
  drawings.forEach(([x, z, n], i) => {
    const D = new Kit(b, x, U + 1.35 + (i % 3) * 0.12, z, { nx: -HP, nz: PI, px: HP }[n]);
    D.box(0, 0, 0.003, 0.3, 0.22, 0.004, 'paper', { rz: (r() - 0.5) * 0.2 });
    for (let k = 0; k < 4; k++) D.box((r() - 0.5) * 0.2, 0.04 + r() * 0.14, 0.006, 0.03 + r() * 0.08, 0.008, 0.002, cols[(i + k) % 4], { rz: r() * 3 });
    D.box(0.05, 0.05, 0.006, 0.02, 0.08, 0.002, 'black'); D.sph(0.05, 0.15, 0.006, 0.015, 'black', { scale: [1, 1, 0.15] });
  });
  decay(b, 'kids', 410);
  b.decal(-9.2, U + 0.8, f.z2 - 0.004, 'nz', 'scratches', 1.0, { seed: 411 });
  b.decal(f.x1 + 0.004, U + 0.6, -2.9, 'px', 'scratches', 0.7, { seed: 412 });
  b.decal(-8.6, U + 1.3, f.z1 + 0.004, 'pz', 'writing', 1.0, { seed: 413 });
  b.decal(f.x2 - 0.004, U + 1.2, -8.6, 'nx', 'hand', 0.25, { seed: 414 });
  b.decal(-9.0, U + 0.018, -4.4, 'py', 'footprints', 1.0, { seed: 415, rot: 2.0 });
  rug(K(b, -10.5, -5.2, 0), 2.4, 1.8, 'carpet_red', { seed: 40 });
}

// ---------------------------------------------------------------------------
function bath(b) {
  const f = F.bath, r = rng(505);
  // tiled wainscot (green) with a white cap rail
  const wy = U + 0.14, wh = 1.16;
  const wain = (x1, z1, x2, z2, nx, nz) => {
    const L = Math.hypot(x2 - x1, z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    if (nz) { b.box(cx, wy, cz + nz * 0.006, L, wh, 0.012, 'tile_green', { collide: false, cast: false }); b.box(cx, wy + wh, cz + nz * 0.015, L, 0.05, 0.03, 'tile_white', { collide: false, cast: false }); }
    else { b.box(cx + nx * 0.006, wy, cz, 0.012, wh, L, 'tile_green', { collide: false, cast: false }); b.box(cx + nx * 0.015, wy + wh, cz, 0.03, 0.05, L, 'tile_white', { collide: false, cast: false }); }
  };
  wain(f.x1, f.z1, f.x2, f.z1, 0, 1);
  wain(f.x1, f.z2, -4.52, f.z2, 0, -1); wain(-3.48, f.z2, f.x2, f.z2, 0, -1);
  wain(f.x1, f.z1, f.x1, f.z2, 1, 0); wain(f.x2, f.z1, f.x2, f.z2, -1, 0);
  clawTub(K(b, -4.0, f.z1 + 0.45, 0));
  b.decal(-4.0, U + 1.9, f.z1 + 0.004, 'pz', 'drips', 1.2, { seed: 501 });
  b.decal(-3.3, U + 0.9, f.z1 + 0.016, 'pz', 'hand', 0.3, { seed: 502 });
  toilet(K(b, f.x1 + 0.22, -6.8, HP));
  sink(K(b, f.x2 - 0.24, -4.6, -HP));
  wallMirror(K(b, f.x2, -4.6, -HP, U + 1.35), 0.5, 0.7, { cracked: true });
  b.decal(f.x2 - 0.052, U + 1.75, -4.55, 'nx', 'writing', 0.5, { seed: 503 });
  // medicine cabinet + towel rail
  const mc = K(b, f.x1, -4.2, HP, U + 1.4);
  mc.box(0, 0, 0.08, 0.45, 0.6, 0.16, 'painted_white'); mc.box(0.12, 0.05, 0.25, 0.2, 0.5, 0.02, 'painted_white', { ry: -0.9 });
  for (const y of [0.15, 0.35]) { mc.cyl(-0.12, y, 0.08, 0.025, 0.025, 0.09, 'glass_dirty', { seg: 6 }); mc.cyl(0.0, y, 0.06, 0.02, 0.02, 0.12, 'porcelain', { seg: 6 }); }
  mc.col(-0.23, 0, 0, 0.23, 0.6, 0.18);
  const tr = K(b, f.x2, -7.6, -HP, U);
  tr.rod(0, 1.1, 0.08, 0.012, 0.6, 'x', 'brass'); for (const x of [-0.3, 0.3]) tr.box(x, 1.08, 0.04, 0.02, 0.04, 0.08, 'brass');
  tr.box(0.05, 0.6, 0.08, 0.35, 0.5, 0.02, 'fabric_white');
  b.decal(f.x2 - 0.03, U + 0.75, -7.55, 'nx', 'blood', 0.3, { seed: 504 });
  // floor: puddle trailing from the tub, footprints
  b.decal(-4.2, U + 0.004, -8.4, 'py', 'bloodpool', 0.6, { seed: 505 });
  b.decal(-3.8, U + 0.006, -6.5, 'py', 'footprints', 1.2, { seed: 506, rot: 0.2 });
  b.decal(-4.8, U + 0.005, -5.0, 'py', 'stain', 1.0, { seed: 507 });
  // bath mat + scattered things
  b.box(-4.0, U, -8.7, 0.8, 0.01, 0.45, 'fabric_white', { collide: false, cast: false });
  b.box(-2.6, U + 0.002, -3.1, 0.06, 0.03, 0.18, 'wood_dark', { collide: false, rotY: 0.7 });
  hangBulb(b, -4.0, -5.5, 0.4);
  decay(b, 'bath', 510, { floorStain: false });
}

// ---------------------------------------------------------------------------
function nursery(b) {
  const f = F.nursery, r = rng(606);
  crib(K(b, 1.5, -6.5, 0), { doll: true, broken: true });
  // mobile above the crib – slowly turns
  const g = new THREE.Group(); g.position.set(1.5, U + 1.55, -6.5);
  const M = new Kit(b, 0, 0, 0, 0, g);
  M.cyl(0, 0.02, 0, 0.003, 0.003, CEIL - (U + 1.57), 'black', { seg: 4 });
  for (let i = 0; i < 2; i++) M.box(0, 0, 0, 0.6, 0.01, 0.01, 'wood_light', { ry: i * HP });
  const shapes = ['sph', 'box', 'cone', 'sph'];
  for (let i = 0; i < 4; i++) {
    const a = i * HP, x = Math.cos(a) * 0.29, z = Math.sin(a) * 0.29, len = 0.18 + (i % 2) * 0.08;
    M.cyl(x, -len, z, 0.002, 0.002, len, 'black', { seg: 3 });
    const mat = ['fabric_pink', 'fabric_blue', 'painted_white', 'fabric_white'][i];
    if (shapes[i] === 'sph') M.sph(x, -len - 0.04, z, 0.04, mat); else if (shapes[i] === 'box') M.box(x, -len - 0.08, z, 0.06, 0.06, 0.06, mat); else M.cone(x, -len - 0.08, z, 0.04, 0.08, mat);
  }
  b.add(g, { static: false });
  b.onUpdate((dt, t) => { g.rotation.y += dt * 0.25; g.rotation.z = Math.sin((t || 0) * 0.7) * 0.03; });
  // rocking chair watching the crib
  const rc = K(b, -0.7, -3.4, 2.5); rockingChair(rc, { cushion: 'fabric_pink', shawl: 'fabric_white' }); rc.col(-0.3, 0, -0.5, 0.3, 1.1, 0.5);
  // changing table (west wall)
  dresser(K(b, f.x1 + 0.26, -5.8, HP), { w: 1.0, h: 0.92, d: 0.5, mat: 'painted_white', rows: 3 });
  const ct = K(b, f.x1 + 0.26, -5.8, HP, U + 0.92);
  ct.box(0, 0, 0, 0.9, 0.06, 0.45, 'fabric_pink'); ct.box(0, 0, -0.22, 0.95, 0.12, 0.03, 'painted_white');
  ct.cyl(0.35, 0.06, 0.05, 0.04, 0.04, 0.1, 'porcelain', { seg: 8 });
  // small dresser + music box + candle (light in upperFloor.js)
  dresser(K(b, f.x2 - 0.24, -4.0, -HP), { w: 0.9, h: 0.9, d: 0.45, mat: 'painted_white', rows: 3, openRow: 0 });
  musicBox(K(b, f.x2 - 0.25, -4.3, -HP - 0.3, U + 0.9));
  K(b, f.x2 - 0.3, -3.6, 0, U + 0.9).cyl(0, 0, 0, 0.05, 0.05, 0.01, 'brass');
  // teddy, pram, blocks
  const td = K(b, 3.6, -8.9, 0.6);
  td.sph(0, 0.1, 0, 0.1, 'fabric_brown', { scale: [1, 1.1, 0.9] }); td.sph(0, 0.27, 0, 0.075, 'fabric_brown');
  for (const x of [-0.05, 0.05]) td.sph(x, 0.33, 0, 0.025, 'fabric_brown'); td.box(0.02, 0.18, 0.06, 0.02, 0.07, 0.01, 'black', { rz: 0.7 }); // torn seam
  const pr = K(b, 3.8, -2.6, -0.5);
  for (const x of [-0.28, 0.28]) for (const z of [-0.35, 0.35]) pr.rod(x, 0.15, z, 0.14, 0.02, 'x', 'iron', { seg: 10 });
  pr.box(0, 0.32, 0, 0.5, 0.35, 0.8, 'painted_black'); pr.box(0, 0.67, -0.25, 0.52, 0.35, 0.35, 'fabric_brown', { rx: -0.5 });
  pr.rod(0, 0.9, 0.55, 0.015, 0.5, 'x', 'iron'); pr.box(0, 0.62, 0.48, 0.02, 0.3, 0.02, 'iron', { rx: 0.4 });
  pr.col(-0.32, 0, -0.5, 0.32, 0.95, 0.58);
  toyBlocks(K(b, 0.4, -8.2, 0.9), r, 8);
  b.box(1.5, U, -6.5, 2.2, 0.008, 1.6, 'fabric_pink', { collide: false, cast: false });
  // decay & writing
  decay(b, 'nursery', 610);
  b.decal(1.5, U + 1.9, f.z1 + 0.004, 'pz', 'writing', 1.6, { seed: 611 });
  b.decal(-0.2, U + 1.0, f.z1 + 0.004, 'pz', 'hand', 0.25, { seed: 612 });
  b.decal(0.1, U + 1.15, f.z1 + 0.004, 'pz', 'hand', 0.22, { seed: 613, rot: 0.4 });
  b.decal(f.x2 - 0.004, U + 2.2, -7.5, 'nx', 'drips', 1.0, { seed: 614 });
  b.decal(1.0, U + 0.012, -5.3, 'py', 'blood', 0.35, { seed: 615 });
  portrait(b, f.x1, U + 1.9, -3.2, 'px', 0.4, 0.5, 60);
}

// ---------------------------------------------------------------------------
function storage(b) {
  const f = F.storage, r = rng(707);
  // shelving along the west wall
  for (const z of [-3.0, -5.0, -7.0]) {
    const S = K(b, f.x1 + 0.22, z, HP);
    const ys = shelves(S, { w: 1.7, d: 0.42, h: 2.1, levels: 5, sag: z === -5.0 });
    ys.slice(0, 4).forEach((y, i) => { const sk = S.sub(0, y, 0); shelfClutter(sk, 0, 1.6, 0.36, r); });
  }
  // armoire (hide) against the hall wall
  wardrobe(K(b, 11.0, f.z2 - 0.37, PI), { w: 1.3, mat: 'wood_old', coat1: 'fabric_white', coat2: 'fabric_brown' });
  b.hideSpot(11.0, U, f.z2 - 0.37, 0, 'Hide in armoire');
  sewingMachine(K(b, 10.6, f.z1 + 0.25, 0));
  dressForm(K(b, 6.4, -9.2, 0.4), { dress: 'fabric_red' });
  dressForm(K(b, 7.2, -8.6, -0.6), { torn: true });
  dressForm(K(b, 6.4, -8.2, 2.2), { mat: 'fabric_brown' });
  // old furniture
  sheetCovered(K(b, 8.0, -6.3, 0.1), 1.8, 0.85, 0.8, { bump: [-0.5, 0, 0.25] });
  const uc = K(b, 8.2, -6.3, 0.1, U + 0.85); chair(uc.sub(0.3, 0, 0, 0.5), { noCol: true }); // chair on top of the sofa
  K(b, 9.4, f.z1 + 0.05, 0).box(0, 0, 0, 1.4, 1.3, 0.06, 'wood_dark', { rx: -0.08, collide: true }); // headboard leaning
  for (const [x, z, n] of [[6.3, -1.7, 3], [12.4, -1.6, 2], [14.0, -1.8, 4], [13.4, -2.4, 2], [9.5, -1.6, 2], [12.0, -5.4, 3]]) boxStack(K(b, x, z, r() * 0.6), r, { n });
  trunk(K(b, 9.5, -8.9, 0.15), { open: true, inside: 'fabric_pink' });
  // old frames leaning
  for (let i = 0; i < 3; i++) K(b, 12.2 + i * 0.05, -3.6 - i * 0.04, -HP).box(0, 0, 0, 0.7 - i * 0.12, 0.9 - i * 0.15, 0.04, i === 1 ? 'brass' : 'wood_dark', { rx: -0.15 });
  K(b, 12.25, -3.6, -HP).col(-0.4, 0, -0.2, 0.4, 0.9, 0.2);
  // rolled carpet + birdcage
  b.cyl(6.5, U + 0.15 - 0.9, -4.0, 0.15, 0.15, 1.8, 'carpet_red', { rotX: HP, segments: 10 });
  b.collider(6.35, U, -4.9, 6.65, U + 0.3, -3.1);
  const bc = K(b, 7.0, -1.9, 0);
  bc.cyl(0, 0, 0, 0.05, 0.08, 0.6, 'iron', { seg: 6 }); bc.cyl(0, 0.6, 0, 0.18, 0.18, 0.4, 'brass', { seg: 10, open: true, cast: false });
  bc.cone(0, 1.0, 0, 0.18, 0.15, 'brass'); bc.sph(0.02, 0.66, 0, 0.04, 'bone');
  bc.col(-0.18, 0, -0.18, 0.18, 1.15, 0.18);
  hangBulb(b, 9.5, -5.0, 0.5);
  decay(b, 'storage', 710);
  b.decal(f.x2 - 0.004, U + 1.6, -1.8, 'nx', 'scratches', 0.9, { seed: 711 });
  b.decal(12.8, U + 0.004, -9.2, 'py', 'footprints', 1.2, { seed: 712, rot: -HP });
  b.decal(10.4, U + 0.004, -7.0, 'py', 'stain', 1.4, { seed: 713 });
  // the area under / around the attic stairs: cobwebs
  b.decal(14.0, U + 2.7, F.storage.z1 + 0.004, 'pz', 'cobweb', 0.9, { seed: 714 });
}
