// ============================================================================
//  Blackwood Manor – UPPER FLOOR (y 3.4 .. 6.8) and ATTIC interior (y 6.8+)
//  Owner: upper agent.  Structure, gameplay markers and lighting live here;
//  room furnishing in upper_rooms.js, the attic in upper_attic.js,
//  primitive furniture helpers in upper_kit.js.
// ============================================================================
import {
  LEVEL, SLAB_T, EXT_T, INT_T, STAIRS, ROOMS, WINDOWS, INT_DOORS, NAV,
} from './layout.js';
import { Kit } from './upper_kit.js';
import { furnishUpperRooms } from './upper_rooms.js';
import { buildAttic } from './upper_attic.js';

const U = LEVEL.UPPER;
const R = ROOMS.upper;

export const WALLMAT = {
  master: 'wallpaper_red', landing: 'wallpaper_gold', guest: 'wallpaper_green', hall: 'wallpaper_cream',
  kids: 'wallpaper_blue', bath: 'plaster_dirty', nursery: 'wallpaper_pink', storage: 'plaster_dirty',
};
const FLOORMAT = {
  master: 'carpet_red', landing: 'wood_floor', guest: 'carpet_green', hall: 'wood_floor',
  kids: 'carpet_blue', bath: 'tile_white', nursery: 'wood_floor_grey', storage: 'wood_floor_grey',
};
const CURTAIN = {
  master: 'fabric_red', landing: 'fabric_green', guest: 'fabric_green', hall: 'fabric_brown',
  kids: 'fabric_blue', bath: 'fabric_white', nursery: 'fabric_pink', storage: 'fabric_white',
};

/** Which upper room a window on a given exterior side belongs to. */
function roomFor(side, at) {
  if (side === 'front') return at < -3 ? 'master' : at < 3 ? 'landing' : 'guest';
  if (side === 'back') return at < -6 ? 'kids' : at < -2 ? 'bath' : at < 5 ? 'nursery' : 'storage';
  const n = at > 2 ? (side === 'west' ? 'master' : 'guest') : at > -1 ? 'hall' : (side === 'west' ? 'kids' : 'storage');
  return n;
}

// windows that are boarded up
const BOARDED = new Set(['back:3', 'east:-8']);

export function buildUpper(b) {
  // Every decal seed is its own material (= draw call + generated texture), so while this
  // module builds, fold seeds onto a few variants per kind. Restored afterwards.
  const origDecal = b.decal, ownDecal = Object.prototype.hasOwnProperty.call(b, 'decal');
  b.decal = function (x, y, z, n, kind, size = 1, o = {}) {
    const s = o.seed ?? 1, seed = kind === 'portrait' ? (s % 6) + 1 : (s % 2) + 1;
    return origDecal.call(this, x, y, z, n, kind, size, { ...o, seed });
  };
  try {
    buildSlabs(b);
    buildExteriorWalls(b);
    buildInteriorWalls(b);
    buildTrim(b);
    buildCurtains(b);
    buildGallery(b);
    buildAtticStairs(b);
    furnishUpperRooms(b);
    buildAttic(b);
    buildMarkers(b);
  } finally {
    if (ownDecal) b.decal = origDecal; else delete b.decal;
  }
}

// ---------------------------------------------------------------------------
function ext(v, lo, hi) { return v === lo ? lo - EXT_T / 2 : v === hi ? hi + EXT_T / 2 : v; }

function buildSlabs(b) {
  const t = SLAB_T;
  for (const [key, r] of Object.entries(R)) {
    const x1 = ext(r.x1, -15, 15), x2 = ext(r.x2, -15, 15), z1 = ext(r.z1, -10, 10), z2 = ext(r.z2, -10, 10);
    const holes = key === 'landing' ? [STAIRS.GRAND.hole] : [];
    b.slab(x1, z1, x2, z2, U, { t, top: FLOORMAT[key], bottom: 'ceiling', edge: 'siding', holes });
  }
  // fascia around the grand stair hole (proud of the slab edge by 1 cm, top kept below the floor)
  const [hx1, hz1, hx2, hz2] = STAIRS.GRAND.hole;
  b.box(hx1 + 0.005, U - t - 0.06, (hz1 + hz2) / 2, 0.01, t + 0.055, hz2 - hz1, 'wood_dark', { collide: false });
  b.box((hx1 + hx2) / 2, U - t - 0.06, hz2 - 0.005, hx2 - hx1, t + 0.055, 0.01, 'wood_dark', { collide: false });

  // attic floor = upper ceiling
  b.slab(-15 - EXT_T / 2, -10 - EXT_T / 2, 15 + EXT_T / 2, 10 + EXT_T / 2, LEVEL.ATTIC,
    { t, top: 'wood_old', bottom: 'ceiling', edge: 'siding', holes: [STAIRS.ATTIC.hole] });
  const [ax1, az1, ax2, az2] = STAIRS.ATTIC.hole, A = LEVEL.ATTIC;
  b.box(ax1 - 0.005, A - t - 0.04, (az1 + az2) / 2, 0.01, t + 0.035, az2 - az1, 'wood_dark', { collide: false });
  b.box(ax2 + 0.005, A - t - 0.04, (az1 + az2) / 2, 0.01, t + 0.035, az2 - az1, 'wood_dark', { collide: false });
  b.box((ax1 + ax2) / 2, A - t - 0.04, az2 + 0.005, ax2 - ax1, t + 0.035, 0.01, 'wood_dark', { collide: false });
}

// ---------------------------------------------------------------------------
function windowOps(side, s1, s2) {
  return WINDOWS.upper.filter((w) => w.side === side && w.at > s1 && w.at < s2)
    .map((w) => ({ at: w.at, w: w.w, bottom: w.bottom, top: w.top, kind: 'window', broken: BOARDED.has(side + ':' + w.at) }));
}

function buildExteriorWalls(b) {
  const H = 3.39; // top tucked 1 cm into the attic slab (no coplanar top faces)
  const common = { y: U, h: H, t: EXT_T, matEdge: 'painted_white', frameMat: 'painted_white' };
  // front z=+10 (outside = +z = matPos)
  for (const [s1, s2, room] of [[-15.15, -3, 'master'], [-3, 3, 'landing'], [3, 15.15, 'guest']])
    b.wallX(10, s1, s2, { ...common, matPos: 'siding', matNeg: WALLMAT[room], openings: windowOps('front', s1, s2) });
  // back z=-10 (outside = -z = matNeg)
  for (const [s1, s2, room] of [[-15.15, -6, 'kids'], [-6, -2, 'bath'], [-2, 5, 'nursery'], [5, 15.15, 'storage']])
    b.wallX(-10, s1, s2, { ...common, matNeg: 'siding', matPos: WALLMAT[room], openings: windowOps('back', s1, s2) });
  // west x=-15 (outside = -x = matNeg)
  for (const [s1, s2, room] of [[-9.85, -1, 'kids'], [-1, 2, 'hall'], [2, 9.85, 'master']])
    b.wallZ(-15, s1, s2, { ...common, matNeg: 'siding', matPos: WALLMAT[room], openings: windowOps('west', s1, s2) });
  // east x=+15 (outside = +x = matPos)
  for (const [s1, s2, room] of [[-9.85, -1, 'storage'], [-1, 2, 'hall'], [2, 9.85, 'guest']])
    b.wallZ(15, s1, s2, { ...common, matPos: 'siding', matNeg: WALLMAT[room], openings: windowOps('east', s1, s2) });
}

// ---------------------------------------------------------------------------
const DOOR_OPT = {
  u_master: { open: true }, u_guest: {}, u_kids: { swing: -1 }, u_bath: { swing: -1, open: true },
  u_nursery: { swing: -1 }, u_storage: { swing: -1 },
};
function doorOps(axis, line, s1, s2) {
  return INT_DOORS.upper.filter((d) => d.axis === axis && (axis === 'x' ? d.z : d.x) === line && d.at > s1 && d.at < s2)
    .map((d) => ({ at: d.at, w: d.w, kind: d.kind, top: d.top ?? 2.2, bottom: 0, door: { ...(DOOR_OPT[d.id] || {}) } }));
}

function buildInteriorWalls(b) {
  const H = 3.2; // up to the ceiling (attic slab bottom)
  const common = { y: U, h: H, t: INT_T, matEdge: 'wood_dark', frameMat: 'wood_dark' };
  const e = INT_T / 2, wf = 15 - EXT_T / 2, zf = 10 - EXT_T / 2;
  // z = 2 (hallway north side). No wall between x -3..3 (landing is open to the hall)
  b.wallX(2, -wf, -3 + e, { ...common, matPos: WALLMAT.master, matNeg: WALLMAT.hall, openings: doorOps('x', 2, -wf, -3) });
  b.wallX(2, 3 - e, wf, { ...common, matPos: WALLMAT.guest, matNeg: WALLMAT.hall, openings: doorOps('x', 2, 3, wf) });
  // landing side walls
  b.wallZ(-3, 2 + e, zf, { ...common, matPos: WALLMAT.landing, matNeg: WALLMAT.master });
  b.wallZ(3, 2 + e, zf, { ...common, matPos: WALLMAT.guest, matNeg: WALLMAT.landing });
  // z = -1 (hallway south side), split per room behind it
  for (const [s1, s2, room] of [[-wf, -6, 'kids'], [-6, -2, 'bath'], [-2, 5, 'nursery'], [5, wf, 'storage']])
    b.wallX(-1, s1, s2, { ...common, matPos: WALLMAT.hall, matNeg: WALLMAT[room], openings: doorOps('x', -1, s1, s2) });
  // north-south partitions in the back half
  b.wallZ(-6, -zf, -1 - e, { ...common, matPos: WALLMAT.bath, matNeg: WALLMAT.kids });
  b.wallZ(-2, -zf, -1 - e, { ...common, matPos: WALLMAT.nursery, matNeg: WALLMAT.bath });
  b.wallZ(5, -zf, -1 - e, { ...common, matPos: WALLMAT.storage, matNeg: WALLMAT.nursery });
}

// ---------------------------------------------------------------------------
/** Inner face rectangle of an upper room. */
export function inner(key) {
  const r = R[key];
  const f = (v, isExt) => (isExt ? EXT_T / 2 : INT_T / 2);
  return {
    x1: r.x1 + f(r.x1, r.x1 === -15), x2: r.x2 - f(r.x2, r.x2 === 15),
    z1: r.z1 + f(r.z1, r.z1 === -10), z2: r.z2 - f(r.z2, r.z2 === 10),
  };
}

function buildTrim(b) {
  const yC = U + 3.2; // ceiling height
  const mold = (x1, z1, x2, z2, nx, nz) => {
    // molding running along a wall face; (nx,nz) points into the room
    const L = Math.hypot(x2 - x1, z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    for (const [dep, h, yb] of [[0.06, 0.14, yC - 0.14], [0.11, 0.05, yC - 0.05], [0.025, 0.04, yC - 0.2]]) {
      if (nz !== 0) b.box(cx, yb, cz + nz * dep / 2, L, h, dep, 'painted_white', { collide: false, cast: false });
      else b.box(cx + nx * dep / 2, yb, cz, dep, h, L, 'painted_white', { collide: false, cast: false });
    }
  };
  for (const key of Object.keys(R)) {
    const q = inner(key);
    if (key !== 'landing') mold(q.x1, q.z1, q.x2, q.z1, 0, 1);
    if (key === 'hall') { mold(q.x1, q.z2, -3 + INT_T / 2, q.z2, 0, -1); mold(3 - INT_T / 2, q.z2, q.x2, q.z2, 0, -1); }
    else mold(q.x1, q.z2, q.x2, q.z2, 0, -1);
    mold(q.x1, q.z1, q.x1, q.z2, 1, 0);
    mold(q.x2, q.z1, q.x2, q.z2, -1, 0);
  }
  // header beam over the open landing/hall boundary
  b.box(0, yC - 0.28, 2, 5.85, 0.28, 0.22, 'wood_dark', { collide: false });
  b.box(0, yC - 0.33, 2, 5.85, 0.05, 0.26, 'wood_dark', { collide: false });
  for (const x of [-2.865, 2.865]) b.box(x, U, 2, 0.13, 3.2, 0.24, 'wood_dark'); // pilasters at the opening
}

// ---------------------------------------------------------------------------
function buildCurtains(b) {
  const yawOf = { front: Math.PI, back: 0, west: Math.PI / 2, east: -Math.PI / 2 };
  let i = 0;
  for (const w of WINDOWS.upper) {
    i++;
    if (BOARDED.has(w.side + ':' + w.at)) continue;
    const room = roomFor(w.side, w.at), mat = CURTAIN[room];
    const face = { front: [w.at, 10 - EXT_T / 2], back: [w.at, -10 + EXT_T / 2], west: [-15 + EXT_T / 2, w.at], east: [15 - EXT_T / 2, w.at] }[w.side];
    const K = new Kit(b, face[0], U, face[1], yawOf[w.side]);
    if (room === 'storage') { // a sheet nailed over the window, half fallen
      K.box(0.1, w.bottom + 0.2, 0.06, w.w * 0.8, (w.top - w.bottom) * 0.7, 0.01, 'fabric_white', { rz: 0.12 });
      continue;
    }
    const rodY = w.top + 0.15, hw = w.w / 2, small = w.w < 1;
    K.rod(0, rodY, 0.13, 0.014, w.w + 0.7, 'x', 'brass');
    for (const s of [-1, 1]) { K.sph(s * (hw + 0.37), rodY, 0.13, 0.03, 'brass'); K.box(s * (hw + 0.28), rodY - 0.03, 0.06, 0.03, 0.06, 0.12, 'brass'); }
    const style = i % 5;
    const pw = small ? 0.25 : 0.45, bottomY = small ? w.bottom - 0.15 : 0.03, len = rodY - bottomY;
    for (const s of [-1, 1]) {
      const cx = s * (hw + 0.08);
      if (style === 2 && s > 0) { // panel ripped down: heap on the floor
        if (!small) { K.box(cx, 0, 0.35, 0.6, 0.06, 0.45, mat, { ry: 0.3 }); K.box(cx + 0.1, 0.05, 0.3, 0.35, 0.05, 0.3, mat, { ry: -0.4 }); }
        continue;
      }
      if (style === 1 && s < 0) { // torn: ragged short panel
        K.box(cx, rodY - len * 0.55, 0.12, pw, len * 0.55, 0.035, mat);
        K.box(cx - pw * 0.2, rodY - len * 0.75, 0.12, pw * 0.4, len * 0.2, 0.03, mat);
        K.box(cx + pw * 0.25, rodY - len * 0.65, 0.12, pw * 0.3, len * 0.1, 0.03, mat);
        continue;
      }
      // gathered drape: two overlapping folds
      K.box(cx - s * 0.06, bottomY, 0.11, pw * 0.6, len, 0.04, mat);
      K.box(cx + s * 0.08, bottomY + 0.02, 0.14, pw * 0.5, len - 0.02, 0.035, mat);
    }
    if (style === 3 || style === 0) K.box(0, rodY - 0.28, 0.17, w.w + 0.6, 0.3, 0.03, mat); // valance
    if (style === 4) K.box(0, w.bottom + 0.1, 0.1, w.w * 0.95, (w.top - w.bottom) * 0.8, 0.01, 'fabric_white', { cast: false }); // grimy lace sheer
    if (!small) K.decal(hw + 0.5, w.top - 0.3, 0.003, 'pz', i % 2 ? 'mold' : 'stain', 0.6, { seed: 200 + i });
  }
}

// ---------------------------------------------------------------------------
function buildGallery(b) {
  const [x1, z1, x2, z2] = STAIRS.GRAND.hole;
  const xr = x1 - 0.05, zr = z2 + 0.05;
  b.railing(xr, z1, xr, zr, U, { h: 1.0, mat: 'wood_dark' });
  b.railing(xr, zr, x2 + 0.05, zr, U, { h: 1.0, mat: 'wood_dark' });
  // turned newel caps
  for (const [x, z] of [[xr, z1], [xr, zr], [x2 + 0.05, zr]]) {
    b.sphere(x, U + 1.14, z, 0.07, 'wood_dark');
    b.box(x, U, z, 0.14, 0.12, 0.14, 'wood_dark', { collide: false });
  }
}

function buildAtticStairs(b) {
  const s = STAIRS.ATTIC;
  b.stairs(s, { mat: 'wood_old', riserMat: 'wood_dark', railing: 'left', railMat: 'wood_dark', balusterMat: 'wood_old' });
  // stringer boards (visual) on the open west side
  const len = Math.abs(s.zEnd - s.zStart), ang = Math.atan2(s.y1 - s.y0, len);
  b.box(s.x1 - 0.015, (s.y0 + s.y1) / 2 - 0.15, (s.zStart + s.zEnd) / 2, 0.03, 0.3, Math.hypot(len, s.y1 - s.y0), 'wood_dark', { collide: false, rotX: -ang });
}

// ---------------------------------------------------------------------------
function buildMarkers(b) {
  // rooms
  for (const r of Object.values(R)) b.room(r.name, r.x1, r.z1, r.x2, r.z2, U);
  const ar = ROOMS.attic.attic;
  b.room(ar.name, ar.x1, ar.z1, ar.x2, ar.z2, LEVEL.ATTIC);

  // ---- navigation (upper) ----
  const N = (id, x, z, y = U) => b.nav(id, x, y, z);
  N(NAV.GRAND_TOP, 2.1, 1.9);
  N(NAV.ATTIC_BOTTOM, 13.9, -9.3);
  N('u_hall_w', -12.5, 0.5); N('u_hall_1', -8, 0.5); N('u_hall_2', -4, 0.5); N('u_hall_c', 0, 0.5);
  N('u_hall_3', 4, 0.5); N('u_hall_4', 8, 0.5); N('u_hall_e', 12.5, 0.5);
  b.link('u_hall_w', 'u_hall_1', 'u_hall_2', 'u_hall_c', 'u_hall_3', 'u_hall_4', 'u_hall_e');
  b.link(NAV.GRAND_TOP, 'u_hall_c'); b.link(NAV.GRAND_TOP, 'u_hall_3');
  b.link(NAV.GRAND_TOP, NAV.GRAND_BOTTOM);
  N('u_landing', -0.8, 5.5); N('u_landing_n', -0.5, 8.8);
  b.link('u_hall_c', 'u_landing', 'u_landing_n');
  // doors: hall side / room side / room centre
  const doors = [
    ['master', -6, 2, 1, 'u_hall_1', 'u_hall_2', -7.5, 5.0],
    ['guest', 6, 2, 1, 'u_hall_3', 'u_hall_4', 8.5, 5.0],
    ['kids', -10, -1, -1, 'u_hall_w', 'u_hall_1', -10.5, -5.0],
    ['bath', -4, -1, -1, 'u_hall_2', null, -4.0, -5.5],
    ['nursery', 1.5, -1, -1, 'u_hall_c', 'u_hall_3', 1.5, -4.0],
    ['storage', 8, -1, -1, 'u_hall_4', null, 10.0, -4.5],
  ];
  for (const [k, x, z, dir, h1, h2, cx, cz] of doors) {
    N(`u_${k}_door_h`, x, z - dir * 0.6); N(`u_${k}_door_r`, x, z + dir * 0.9); N(`u_${k}`, cx, cz);
    b.link(h1, `u_${k}_door_h`, `u_${k}_door_r`, `u_${k}`);
    if (h2) b.link(h2, `u_${k}_door_h`);
  }
  N('u_master_fire', -5.0, 8.0); b.link('u_master', 'u_master_fire');
  N('u_guest_e', 12.0, 5.5); b.link('u_guest', 'u_guest_e');
  N('u_kids_w', -12.5, -7.0); b.link('u_kids', 'u_kids_w');
  N('u_storage_s', 12.4, -9.1);
  b.link('u_storage', 'u_storage_s', NAV.ATTIC_BOTTOM, NAV.ATTIC_TOP);

  // ---- gameplay spots ----
  // relic spots (upper floor); attic ones are placed in upper_attic.js
  for (const [x, y, z] of [
    [-10.0, 0.76, 2.35],   // master vanity
    [-10.85, 0.66, 9.55],  // master nightstand
    [-3.65, 1.22, 6.0],    // master mantel
    [-2.6, 0.54, 6.4],     // landing bench
    [3.4, 0.8, 6.2],       // guest desk
    [9.5, 0.66, 7.4],      // guest trunk
    [-11.0, 0.78, 1.72],   // hall side table
    [-10.5, 0.5, -9.6],    // kids toy chest
    [-14.5, 0.58, -6.0],   // kids dollhouse
    [-2.35, 0.92, -4.6],   // bath sink
    [4.65, 0.92, -3.95],   // nursery dresser (music box)
    [5.35, 1.12, -7.0],    // storage shelf
    [10.6, 0.78, -9.55],   // storage sewing machine
  ]) b.relicSpot(x, U + y, z);
  // item spots
  for (const [x, y, z] of [
    [-14.6, 1.0, 5.2],     // master dresser
    [8.18, 0.64, 9.5],     // guest nightstand
    [10.5, 0.78, 1.72],    // hall side table east
    [-7.0, 0.45, -6.8],    // kids bed
    [-1.65, 0.99, -5.8],   // nursery changing table
    [5.35, 0.62, -3.0],    // storage shelf low
  ]) b.itemSpot(x, U + y, z);
  b.itemSpot(-0.8, U + 0.02, 7.5);  // landing floor
  b.itemSpot(-3.0, U + 0.02, -3.0); // bathroom floor

  // ---- lights (12 total in this module incl. attic) ----
  b.light(-3.65, U + 1.44, 6.4, { color: 0xff9a40, intensity: 1.4, distance: 4.5, flicker: 0.5, fixture: 'candle' }); // master mantel candle
  b.cyl(-3.65, U + 1.21, 6.4, 0.02, 0.024, 0.2, 'wax', { segments: 8 });
  b.light(0, U + 2.45, 5.0, { color: 0xffc070, intensity: 2.2, distance: 8, flicker: 0.35, fixture: 'none' }); // landing chandelier
  b.light(8.3, U + 0.82, 9.6, { color: 0xffa860, intensity: 1.3, distance: 5, flicker: 0.3, fixture: 'none' });  // guest oil lamp
  b.light(-7.2, U + 2.12, -0.745, { color: 0xffc880, intensity: 2.0, distance: 6, broken: true });           // hall sconce W (broken)
  b.light(9.0, U + 2.12, 1.745, { color: 0xffc070, intensity: 1.8, distance: 6, flicker: 0.4 });             // hall sconce E
  b.light(-6.315, U + 0.72, -5.05, { color: 0xffb070, intensity: 0.9, distance: 4, flicker: 0.2, fixture: 'none' }); // kids nightlight
  b.light(-4.0, U + 2.78, -5.5, { color: 0xe8f0ff, intensity: 1.6, distance: 5, flicker: 0.7 });             // bathroom bulb
  b.light(9.5, U + 2.7, -5.0, { color: 0xffd090, intensity: 2.0, distance: 6, broken: true });              // storage bulb (broken)
  b.candle(4.6, U + 0.91, -3.6, { intensity: 1.1, distance: 4 });                                            // nursery candle
}
