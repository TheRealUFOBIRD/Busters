// ============================================================================
//  Blackwood Manor – GROUND FLOOR (y 0 .. 3.4)
//  Slabs, walls, openings, grand staircase, pantry stair railing, trim,
//  gameplay markers (rooms / nav). Furniture lives in ground_rooms.js.
// ============================================================================
import * as THREE from 'three';
import { LEVEL, SLAB_T, EXT_T, INT_T, ROOMS, STAIRS, WINDOWS, EXT_DOORS, INT_DOORS, NAV } from './layout.js';
import { buildGroundRooms } from './ground_rooms.js';

const Y = LEVEL.GROUND, H_EXT = 3.39, H_INT = 3.2, CEIL = 3.2; // walls stop short of the upper floor surface (no coplanar tops)
const R = ROOMS.ground;

// wallpaper / inside wall material per room
export const WALLMAT = {
  living: 'wallpaper_red', foyer: 'wallpaper_gold', dining: 'wallpaper_green', hall: 'wallpaper_cream',
  library: 'wallpaper_blue', halfbath: 'plaster_dirty', pantry: 'plaster_dirty', laundry: 'plaster', kitchen: 'plaster',
};
const FLOORMAT = {
  living: 'wood_floor', foyer: 'wood_floor', dining: 'wood_floor', hall: 'wood_floor',
  library: 'wood_floor_dark', halfbath: 'tile_white', pantry: 'wood_floor_grey', laundry: 'tile_check', kitchen: 'tile_check',
};
// door swings (swing +1 -> opens toward +z for x-walls / +x for z-walls)
const DOORCFG = {
  g_living_hall: { swing: 1, hinge: 'min' },
  g_dining_hall: { swing: 1, hinge: 'min' },
  g_library: { swing: -1, hinge: 'min' },
  g_halfbath: { swing: -1, hinge: 'min' },
  g_pantry: { swing: -1, hinge: 'max' },     // hinge on the east side so the leaf never blocks the stair landing
  g_laundry: { swing: -1, hinge: 'min' },
  g_laundry_kit: { swing: 1, hinge: 'min' },
};
const BOARDED = new Set(['back:13', 'west:-8']); // a couple of boarded-up windows

const isExt = (axis, c) => (axis === 'x' ? Math.abs(c) === 10 : Math.abs(c) === 15);
const tOf = (axis, c) => (isExt(axis, c) ? EXT_T : INT_T);

// ---------------------------------------------------------------- openings per wall line
function extOps(side) {
  const ops = WINDOWS.ground.filter((w) => w.side === side).map((w) => ({
    at: w.at, w: w.w, bottom: w.bottom, top: w.top, kind: 'window', broken: BOARDED.has(side + ':' + w.at),
  }));
  if (EXT_DOORS.front.side === side) ops.push({ at: EXT_DOORS.front.at, w: EXT_DOORS.front.w, bottom: 0, top: EXT_DOORS.front.top, kind: 'door', frameMat: 'wood_dark',
    door: { hinge: 'min', swing: -1, t: 0.08, mat: 'wood_dark' } });           // heavy front door, swings inward (-z)
  if (EXT_DOORS.back.side === side) ops.push({ at: EXT_DOORS.back.at, w: EXT_DOORS.back.w, bottom: 0, top: EXT_DOORS.back.top, kind: 'door',
    door: { hinge: 'min', swing: 1, mat: 'door' } });                          // back door, swings inward (+z)
  return ops;
}
const SIDE_LINE = { front: ['x', 10], back: ['x', -10], west: ['z', -15], east: ['z', 15] };
function intOps(axis, c) {
  return INT_DOORS.ground.filter((d) => d.axis === axis && (axis === 'x' ? d.z === c : d.x === c)).map((d) => ({
    id: d.id, at: d.at, w: d.w, bottom: 0, top: d.top ?? 2.2, kind: d.kind, door: DOORCFG[d.id] || {}, frameMat: 'wood_dark',
  }));
}
/** all openings on a wall line (for trim / wainscot) */
export function opsOnLine(axis, c) {
  for (const [side, [a, cc]] of Object.entries(SIDE_LINE)) if (a === axis && cc === c) return extOps(side);
  return intOps(axis, c);
}

/** Inner rectangle (wall faces) of a room */
export function inner(r) {
  return { x1: r.x1 + tOf('z', r.x1) / 2, x2: r.x2 - tOf('z', r.x2) / 2, z1: r.z1 + tOf('x', r.z1) / 2, z2: r.z2 - tOf('x', r.z2) / 2 };
}
/** The 4 sides of a room: {axis, c (line), s (inner surface coord), n (+1/-1 into room), a1, a2, ops} */
export function roomSides(r) {
  const I = inner(r);
  return [
    { key: 's', axis: 'x', c: r.z1, s: I.z1, n: 1, a1: I.x1, a2: I.x2, ops: opsOnLine('x', r.z1) },
    { key: 'n', axis: 'x', c: r.z2, s: I.z2, n: -1, a1: I.x1, a2: I.x2, ops: opsOnLine('x', r.z2) },
    { key: 'w', axis: 'z', c: r.x1, s: I.x1, n: 1, a1: I.z1, a2: I.z2, ops: opsOnLine('z', r.x1) },
    { key: 'e', axis: 'z', c: r.x2, s: I.x2, n: -1, a1: I.z1, a2: I.z2, ops: opsOnLine('z', r.x2) },
  ];
}

/** Strip of trim along a room side (skipping openings that reach below yTop). */
export function trimStrip(b, side, y0, h, depth, gap, mat, o = {}) {
  const { axis, s, n } = side;
  const trimEnds = o.trimEnds ?? (axis === 'z' ? 0.03 : 0);
  let a1 = side.a1 + trimEnds, a2 = side.a2 - trimEnds;
  if (o.from != null) a1 = Math.max(a1, o.from); if (o.to != null) a2 = Math.min(a2, o.to);
  const cuts = side.ops.filter((op) => op.bottom < y0 + h + 0.02 && op.top + 0.08 > y0)
    .map((op) => [op.at - op.w / 2 - 0.075, op.at + op.w / 2 + 0.075]).sort((p, q) => p[0] - q[0]);
  const pieces = []; let cur = a1;
  for (const [c1, c2] of cuts) { if (c2 < a1 || c1 > a2) continue; if (c1 > cur) pieces.push([cur, c1]); cur = Math.max(cur, c2); }
  if (cur < a2) pieces.push([cur, a2]);
  const off = s + n * (gap + depth / 2);
  for (const [p1, p2] of pieces) {
    if (p2 - p1 < 0.04) continue;
    if (axis === 'x') b.box((p1 + p2) / 2, Y + y0, off, p2 - p1, h, depth, mat, { collide: false, cast: false });
    else b.box(off, Y + y0, (p1 + p2) / 2, depth, h, p2 - p1, mat, { collide: false, cast: false });
  }
}
function wainscot(b, r, mat, top = 0.8, railMat = 'wood_dark') {
  for (const sd of roomSides(r)) {
    trimStrip(b, sd, 0.14, top - 0.14, 0.018, 0.005, mat);
    trimStrip(b, sd, top - 0.02, 0.05, 0.04, 0.005, railMat);
  }
}
function crown(b, r, mat = 'painted_white', skip = []) {
  for (const sd of roomSides(r)) {
    if (skip.includes(sd.key)) continue;
    trimStrip(b, sd, 3.07, 0.12, 0.06, 0.004, mat, { trimEnds: sd.axis === 'z' ? 0.12 : 0 });
    trimStrip(b, sd, 3.13, 0.055, 0.12, 0.004, mat, { trimEnds: sd.axis === 'z' ? 0.12 : 0 });
  }
}

// ======================================================================
export function buildGround(b) {
  const doors0 = b.doors.length;
  // ------------------------------------------------------------ slabs
  const ext = (v, axis) => (axis === 'x' ? (v === -15 ? -15.15 : v === 15 ? 15.15 : v) : (v === -10 ? -10.15 : v === 10 ? 10.15 : v));
  for (const [key, r] of Object.entries(R)) {
    const holes = key === 'pantry' ? [STAIRS.BASEMENT.hole] : [];
    b.slab(ext(r.x1, 'x'), ext(r.z1, 'z'), ext(r.x2, 'x'), ext(r.z2, 'z'), Y, { t: SLAB_T, top: FLOORMAT[key], bottom: 'wood_old', edge: 'wood_old', holes });
  }

  // ------------------------------------------------------------ exterior walls (per-room segments)
  const extSeg = (side, a1, a2, room) => {
    const ops = extOps(side).filter((op) => op.at > a1 && op.at < a2);
    const inside = WALLMAT[room];
    const common = { y: Y, h: H_EXT, t: EXT_T, openings: ops, baseboard: false, matEdge: inside, frameMat: 'painted_white' };
    if (side === 'front') b.wallX(10, a1, a2, { ...common, matPos: 'siding', matNeg: inside });
    else if (side === 'back') b.wallX(-10, a1, a2, { ...common, matPos: inside, matNeg: 'siding' });
    else if (side === 'west') b.wallZ(-15, a1, a2, { ...common, matPos: inside, matNeg: 'siding' });
    else b.wallZ(15, a1, a2, { ...common, matPos: 'siding', matNeg: inside });
  };
  extSeg('front', -15.15, -3, 'living'); extSeg('front', -3, 3, 'foyer'); extSeg('front', 3, 15.15, 'dining');
  extSeg('back', -15.15, -7, 'library'); extSeg('back', -7, -4, 'halfbath'); extSeg('back', -4, 0, 'pantry');
  extSeg('back', 0, 3, 'laundry'); extSeg('back', 3, 15.15, 'kitchen');
  extSeg('west', -9.85, -1, 'library'); extSeg('west', -1, 2, 'hall'); extSeg('west', 2, 9.85, 'living');
  extSeg('east', -9.85, -1, 'kitchen'); extSeg('east', -1, 2, 'hall'); extSeg('east', 2, 9.85, 'dining');

  // ------------------------------------------------------------ interior walls
  const iw = { y: Y, h: H_INT, t: INT_T, frameMat: 'wood_dark' };
  const segX = (z, x1, x2, pos, neg) => b.wallX(z, x1, x2, { ...iw, matPos: WALLMAT[pos], matNeg: WALLMAT[neg], matEdge: WALLMAT[neg],
    openings: intOps('x', z).filter((op) => op.at > x1 && op.at < x2) });
  const segZ = (x, z1, z2, pos, neg) => b.wallZ(x, z1, z2, { ...iw, matPos: WALLMAT[pos], matNeg: WALLMAT[neg], matEdge: WALLMAT[neg],
    openings: intOps('z', x).filter((op) => op.at > z1 && op.at < z2) });
  const xi = 15 - EXT_T / 2, zi = 10 - EXT_T / 2;
  segX(2, -xi, -3, 'living', 'hall'); segX(2, -3, 3, 'foyer', 'hall'); segX(2, 3, xi, 'dining', 'hall');
  segX(-1, -xi, -7, 'hall', 'library'); segX(-1, -7, -4, 'hall', 'halfbath'); segX(-1, -4, 0, 'hall', 'pantry');
  segX(-1, 0, 3, 'hall', 'laundry'); segX(-1, 3, xi, 'hall', 'kitchen');
  const zf1 = 2 + INT_T / 2, zb2 = -1 - INT_T / 2;
  segZ(-3, zf1, zi, 'foyer', 'living'); segZ(3, zf1, zi, 'dining', 'foyer');
  segZ(-7, -zi, zb2, 'halfbath', 'library'); segZ(-4, -zi, zb2, 'pantry', 'halfbath');
  segZ(0, -zi, zb2, 'laundry', 'pantry'); segZ(3, -zi, zb2, 'kitchen', 'laundry');

  // inside baseboards on exterior walls
  for (const [key, r] of Object.entries(R)) for (const sd of roomSides(r)) if (isExt(sd.axis, sd.c)) trimStrip(b, sd, 0, 0.14, 0.02, 0.002, 'wood_dark', { trimEnds: 0 });

  fixDoorBoxes(b, doors0);

  // ------------------------------------------------------------ trim: crown + wainscot
  crown(b, R.foyer, 'painted_white', ['e']);
  crown(b, R.living); crown(b, R.dining, 'wood_dark'); crown(b, R.hall); crown(b, R.library, 'wood_dark');
  wainscot(b, R.dining, 'wood_panel'); wainscot(b, R.library, 'wood_panel');
  wainscot(b, R.halfbath, 'tile_green', 1.2, 'porcelain_dirty');
  wainscot(b, R.kitchen, 'tile_white', 0.8, 'tile_white');

  // ------------------------------------------------------------ grand staircase
  buildGrandStairs(b);
  // ------------------------------------------------------------ pantry stair-hole railing (top end z=-2.2 left open)
  const [hx1, hz1, hx2, hz2] = STAIRS.BASEMENT.hole; // -3.6,-7.7,-2.2,-2.2
  b.railing(hx2 + 0.05, hz2, hx2 + 0.05, hz1 - 0.05, Y, { h: 0.95, mat: 'wood_old' });
  b.railing(hx1 - 0.05, hz1 - 0.05, hx2 + 0.05, hz1 - 0.05, Y, { h: 0.95, mat: 'wood_old' });
  b.railing(hx1 - 0.05, hz2, hx1 - 0.05, hz1 - 0.05, Y, { h: 0.95, mat: 'wood_old' });
  // worn edge boards around the hole
  b.box(hx2 + 0.05, Y, (hz1 + hz2) / 2, 0.1, 0.006, hz2 - hz1, 'wood_old', { collide: false, cast: false });

  // ------------------------------------------------------------ rooms, furniture, lights, spots
  for (const [key, r] of Object.entries(R)) b.room(r.name, r.x1, r.z1, r.x2, r.z2, Y);
  buildGroundRooms(b, { inner, roomSides, trimStrip, WALLMAT });

  // ------------------------------------------------------------ navigation
  buildNav(b);
}

/** builder.door() refreshes the collision box from panel.matrixWorld without refreshing the pivot first,
 *  so the box lags one transform behind (a closed door starts with a phantom box at the world origin,
 *  i.e. in our hallway). Recompute with a fresh pivot matrix now and after every swing step. */
function fixDoorBoxes(b, from) {
  const bb = new THREE.Box3();
  const refresh = (d) => {
    d.pivot.updateMatrixWorld(true);
    bb.setFromObject(d.panel);
    d.box.min[0] = bb.min.x; d.box.min[1] = bb.min.y; d.box.min[2] = bb.min.z;
    d.box.max[0] = bb.max.x; d.box.max[1] = bb.max.y; d.box.max[2] = bb.max.z;
  };
  for (let i = from; i < b.doors.length; i++) {
    const d = b.doors[i], orig = d.update;
    d.update = (dt) => { const a0 = d.angle; orig(dt); if (d.angle !== a0) refresh(d); };
    refresh(d);
  }
}

// ======================================================================
function buildGrandStairs(b) {
  const G = STAIRS.GRAND, n = G.steps, rise = (G.y1 - G.y0) / n, run = (G.zEnd - G.zStart) / n; // run < 0
  b.stairs(G, { mat: 'wood_dark', riserMat: 'wood', railing: 'left', railMat: 'wood_dark', balusterMat: 'wood_dark', solid: true });
  const cx = (G.x1 + G.x2) / 2, ar = Math.abs(run);
  for (let i = 0; i < n; i++) {
    const zf = G.zStart + run * i;            // front (nosing) edge of step i
    const ytop = G.y0 + rise * (i + 1), zc = zf + run / 2;
    // carpet runner: tread + riser, brass stair rod
    b.box(cx, ytop + 0.002, zc + 0.01, 0.95, 0.012, ar + 0.01, 'carpet_red', { collide: false, cast: false });
    b.box(cx, ytop - rise + 0.003, zf + 0.022, 0.95, rise - 0.035, 0.01, 'carpet_red', { collide: false, cast: false });
    b.cyl(cx, ytop - rise + 0.02, zf + 0.035, 0.008, 0.008, 1.0, 'brass', { segments: 6, rotZ: Math.PI / 2, cast: false });
    // closed skirt board against the east wall
    b.box(G.x2 + 0.06, G.y0, zc, 0.12, ytop + 0.12, ar + 0.001, 'wood_dark', { collide: false });
    // panelled closed side under the stair (west face)
    if (ytop > 0.3) b.box(G.x1 - 0.008, G.y0 + 0.02, zc, 0.012, ytop - 0.14, ar + 0.002, 'wood_panel', { collide: false, cast: false });
  }
  // west stringer along the slope
  const len = Math.hypot(G.zStart - G.zEnd, G.y1 - G.y0), ang = Math.atan2(G.y1 - G.y0, G.zStart - G.zEnd);
  const str = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, len), b.m('wood_dark'));
  str.position.set(G.x1 - 0.02, (G.y0 + G.y1) / 2 + 0.02, (G.zStart + G.zEnd) / 2); str.rotation.x = ang;
  b.add(str);
  // locked little cupboard door painted onto the closed under-stair side (decorative only)
  b.box(G.x1 - 0.02, 0.04, 4.6, 0.015, 1.45, 0.7, 'door', { collide: false });
  b.box(G.x1 - 0.03, 0.75, 4.35, 0.02, 0.05, 0.05, 'brass', { collide: false });
  b.box(G.x1 - 0.03, 0.8, 4.35, 0.01, 0.06, 0.02, 'black', { collide: false });
  // heavy carved newel post + bullnose at the bottom
  const nx = G.x1 + 0.03, nz = G.zStart + 0.02;
  b.cyl(G.x1 + 0.05, 0, G.zStart - ar / 2, 0.2, 0.2, rise - 0.006, 'wood_dark', { segments: 12 }); // bullnose
  const y0 = rise;
  b.box(nx, y0, nz, 0.26, 0.16, 0.26, 'wood_dark', { collide: false });
  b.box(nx, y0 + 0.16, nz, 0.2, 0.7, 0.2, 'wood_dark', { collide: false });
  b.box(nx, y0 + 0.3, nz, 0.21, 0.4, 0.21, 'wood_panel', { collide: false });
  b.box(nx, y0 + 0.86, nz, 0.24, 0.06, 0.24, 'wood_dark', { collide: false });
  b.cyl(nx, y0 + 0.92, nz, 0.07, 0.1, 0.12, 'wood_dark', { segments: 10 });
  b.cyl(nx, y0 + 1.04, nz, 0.13, 0.08, 0.08, 'wood_dark', { segments: 10 });
  b.sphere(nx, y0 + 1.2, nz, 0.09, 'wood_dark', { segments: 10 });
  b.sphere(nx, y0 + 1.31, nz, 0.03, 'wood_dark', { segments: 8 });
  b.collider(nx - 0.13, 0, nz - 0.13, nx + 0.13, y0 + 1.3, nz + 0.13);
}

// ======================================================================
function buildNav(b) {
  const N = (id, x, z) => b.nav(id, x, Y, z);
  const L = (...ids) => b.link(...ids);
  // shared
  N(NAV.FRONT_IN, 0, 9.0); N(NAV.BACK_IN, 9, -9.0); N(NAV.GRAND_BOTTOM, 2.1, 8.7); N(NAV.PANTRY, -1.2, -3);
  // foyer
  N('g_foyer', 0, 5.5);
  N('g_fl_f', -2.4, 6); N('g_fl_l', -3.6, 6);
  N('g_fd_f', 2.3, 9.0); N('g_fd_d', 3.6, 9.0);
  N('g_fh_f', -1, 2.6); N('g_fh_h', -1, 1.4);
  L(NAV.FRONT_IN, 'g_foyer'); L(NAV.FRONT_IN, NAV.GRAND_BOTTOM); N('g_foyer_ne', 0.8, 8.4); L(NAV.GRAND_BOTTOM, 'g_foyer_ne', 'g_foyer');
  L('g_foyer', 'g_fl_f', 'g_fl_l'); L(NAV.FRONT_IN, 'g_fd_f', 'g_fd_d'); L(NAV.GRAND_BOTTOM, 'g_fd_f');
  L('g_foyer', 'g_fh_f', 'g_fh_h');
  // living
  N('g_living', -9, 6); N('g_lh_l', -9, 2.7); N('g_lh_h', -9, 1.3);
  L('g_fl_l', 'g_living', 'g_lh_l', 'g_lh_h');
  // dining
  N('g_dining_w', 5.0, 5.5); N('g_dining', 9, 3.6); N('g_dh_d', 9, 2.7); N('g_dh_h', 9, 1.3);
  L('g_fd_d', 'g_dining_w', 'g_dining', 'g_dh_d', 'g_dh_h');
  // hall spine (z = 0.5)
  const spine = [-13, -11, -9, -5.5, -1.2, 1.5, 6, 9, 13].map((x) => N('g_hall_' + String(x).replace('-', 'm').replace('.', '_'), x, 0.5));
  L(...spine);
  const sp = (x) => 'g_hall_' + String(x).replace('-', 'm').replace('.', '_');
  N('g_hall_fx', -1, 0.5); L(sp(-1.2), 'g_hall_fx', sp(1.5)); L('g_fh_h', 'g_hall_fx');
  L('g_lh_h', sp(-9)); L('g_dh_h', sp(9));
  // back rooms: [id, x, roomNode, roomX, roomZ]
  const back = [['lib', -11, 'g_library', -11, -5.5], ['wc', -5.5, 'g_washroom', -5.5, -5.0], ['pan', -1.2, NAV.PANTRY, null, null],
    ['lau', 1.5, 'g_laundry', 1.5, -5.0], ['kit', 6, 'g_kitchen', 9, -5.5]];
  for (const [k, x, room, rx, rz] of back) {
    N(`g_${k}_h`, x, -0.35); N(`g_${k}_r`, x, -1.65);
    if (rx != null) N(room, rx, rz);
    L(sp(x), `g_${k}_h`, `g_${k}_r`, room);
  }
  // kitchen <-> laundry door, back door
  N('g_lk_l', 2.35, -6); N('g_lk_k', 3.65, -6);
  L('g_laundry', 'g_lk_l', 'g_lk_k', 'g_kitchen');
  N('g_kit_e', 12.5, -3.0); L('g_kitchen', 'g_kit_e');
  L('g_kitchen', NAV.BACK_IN);
  // library corners for ghost wandering
  N('g_lib_w', -13.5, -4.5); L('g_library', 'g_lib_w');
  N('g_living_w', -12.6, 6.6); L('g_living', 'g_living_w');
  N('g_dining_e', 13.2, 4.2); L('g_dining', 'g_dining_e');
  // links to nodes owned by other modules
  L(NAV.FRONT_IN, NAV.FRONT_OUT);
  L(NAV.BACK_IN, NAV.BACK_OUT);
  L(NAV.PANTRY, NAV.BASE_STAIR_TOP);
  L(NAV.GRAND_BOTTOM, NAV.GRAND_TOP);
}
