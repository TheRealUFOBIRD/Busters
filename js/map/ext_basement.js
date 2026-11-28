// ============================================================================
//  Blackwood Manor – BASEMENT (floor top y=-3.0, ceiling = ground slab underside y=-0.2)
//  Rooms: Old Cellar (stairs), Wine Cellar, Boiler Room, Crawl Passage,
//         Ritual Chamber, Storage Cellar, Coal Room, Laboratory.
// ============================================================================
import { LEVEL, EXT_T, INT_T, STAIRS, RITUAL, NAV } from './layout.js';
import { V, Local, cabinet } from './ext_util.js';

const Y = LEVEL.BASEMENT, CEIL = -0.2, H = CEIL - Y;

export function buildBasement(b, B, R) {
  shell(b);
  b.stairs(STAIRS.BASEMENT, { railing: 'both', mat: 'wood_old', riserMat: 'wood_old', railMat: 'wood_dark', balusterMat: 'wood_old' });
  oldCellar(b, B, R);
  wineCellar(b, B, R);
  boilerRoom(b, B, R);
  corridor(b, B, R);
  ritualChamber(b, B, R);
  storage(b, B, R);
  coalRoom(b, B, R);
  lab(b, B, R);
  ceiling(b, B, R);
  navRooms(b);
}

// ---------------------------------------------------------------------------
function shell(b) {
  b.slab(-15.15, -10.15, 15.15, 10.15, Y, { top: 'concrete', bottom: 'stone_dark', edge: 'stone_dark', t: 0.2 });
  const ext = { y: Y, h: H, t: EXT_T, baseboard: false };
  b.wallX(-10, -15.15, 15.15, { ...ext, matPos: 'stone', matNeg: 'stone', matEdge: 'stone' });
  b.wallX(10, -15.15, -3, { ...ext, matPos: 'stone', matNeg: 'stone_dark', matEdge: 'stone' });
  b.wallX(10, -3, 15.15, { ...ext, matPos: 'stone', matNeg: 'brick', matEdge: 'stone' });
  b.wallZ(-15, -9.85, -2, { ...ext, matPos: 'brick', matNeg: 'stone', matEdge: 'stone' });
  b.wallZ(-15, -2, 9.85, { ...ext, matPos: 'stone_dark', matNeg: 'stone', matEdge: 'stone' });
  b.wallZ(15, -9.85, 9.85, { ...ext, matPos: 'stone', matNeg: 'stone', matEdge: 'stone' });
  const it = { y: Y, h: H, t: INT_T, baseboard: false, mat: 'brick', frameMat: 'wood_old', door: { mat: 'wood_old' } };
  b.wallX(-2, -14.85, 14.85, { ...it, openings: [{ at: -11, w: 1.0, kind: 'door' }, { at: 0, w: 1.2, kind: 'arch', top: 2.2 }, { at: 9, w: 1.0, kind: 'door' }] });
  b.wallX(-0.6, -14.85, 14.85, { ...it, openings: [{ at: -5, w: 1.1, kind: 'door', door: { mat: 'wood_dark' } }, { at: 1, w: 1.4, kind: 'arch', top: 2.2 }, { at: 11, w: 1.0, kind: 'door' }] });
  b.wallX(4, 5.075, 14.85, { ...it, openings: [{ at: 12, w: 1.0, kind: 'door' }] });
  b.wallZ(-7, -9.85, -2.075, { ...it, openings: [{ at: -6, w: 1.2, kind: 'hole', top: 2.0 }] });
  b.wallZ(3, -9.85, -2.075, { ...it, openings: [{ at: -8, w: 1.2, kind: 'arch', top: 2.2 }] });
  b.wallZ(-3, -0.525, 9.85, { ...it, matNeg: 'stone_dark', matPos: 'brick', openings: [{ at: 7, w: 1.0, kind: 'hole', top: 1.9 }] });
  b.wallZ(5, -0.525, 9.85, { ...it, openings: [{ at: 7, w: 1.0, kind: 'door' }] });
}

const puddle = (b, x, z, w, d, rot = 0) => b.box(x, Y, z, w, 0.006, d, 'water', { collide: false, cast: false, rotY: rot });

// ---------------------------------------------------------------------------
function oldCellar(b, B, R) {
  // hanging bulb at the stair foot
  b.cyl(-1.2, -0.85, -8.6, 0.006, 0.006, 0.65, 'black', { segments: 4 });
  b.light(-1.2, -0.9, -8.6, { intensity: 2.4, distance: 8, flicker: 0.35 });
  // workbench + pegboard
  b.box(1.4, Y + 0.85, -9.52, 2.4, 0.06, 0.64, 'wood_old', { collide: false });
  for (const x of [0.3, 2.5]) for (const z of [-9.78, -9.26]) b.box(x, Y, z, 0.07, 0.85, 0.07, 'wood_old', { collide: false });
  b.box(1.4, Y + 0.2, -9.52, 2.3, 0.03, 0.58, 'wood_old', { collide: false });
  b.collider(0.2, Y, -9.84, 2.6, Y + 0.91, -9.2);
  b.box(1.4, Y + 1.05, -9.83, 2.2, 0.9, 0.02, 'wood_old', { collide: false });
  b.box(0.5, Y + 0.91, -9.6, 0.22, 0.14, 0.14, 'iron', { collide: false });
  b.box(1.0, Y + 0.91, -9.4, 0.3, 0.03, 0.06, 'wood_dark', { collide: false, rotY: 0.4 });
  b.box(1.9, Y + 0.91, -9.5, 0.55, 0.005, 0.14, 'metal', { collide: false, rotY: -0.2 });
  for (const x of [0.6, 1.1, 1.6, 2.1]) b.box(x, Y + 1.35, -9.8, 0.04, 0.3, 0.02, 'rust', { collide: false, rotZ: (R() - 0.5) * 0.6 });
  // preserve shelves
  shelfUnit(b, B, R, -6.71, -8.35, 0.42, 2.5, 1.9, 'x', 'jars');
  // junk
  b.box(2.2, Y, -3.6, 0.7, 0.7, 0.7, 'wood_light', { rotY: 0.2 });
  b.box(2.25, Y + 0.7, -3.55, 0.5, 0.45, 0.5, 'wood', { rotY: -0.3 });
  b.box(-6.3, Y, -2.8, 0.6, 0.5, 0.6, 'wood', { rotY: 0.5 });
  b.cyl(-6.2, Y, -9.3, 0.42, 0.36, 0.38, 'metal', { segments: 12, collide: true, open: true });
  b.cyl(-6.2, Y + 0.02, -9.3, 0.36, 0.36, 0.01, 'water', { segments: 12 });
  b.box(-6.5, Y + 0.38, -9.3, 0.3, 0.5, 0.02, 'wood_old', { collide: false, rotX: 0.3, rotY: 1.57 });
  puddle(b, -1.1, -9.0, 1.1, 0.7, 0.3);
  b.decal(-6.92, -1.0, -9.6, 'px', 'cobweb', 0.9);
  b.decal(2.92, -0.9, -2.3, 'nx', 'cobweb', 0.9, { seed: 2 });
  b.decal(-4.5, -2.2, -9.85, 'pz', 'mold', 1.4);
  b.decal(-0.5, Y + 0.002, -5.0, 'py', 'stain', 1.8, { seed: 3 });
  b.relicSpot(1.2, Y + 0.91, -9.5);
  b.itemSpot(-4.6, Y, -9.4);
}

/** Shelf unit centered at (x,z), depth d, length L along `axis` ('x' = runs along Z against an X-facing wall). */
function shelfUnit(b, B, R, x, z, d, L, h, axis, fill) {
  const Wd = B('wood_dark');
  const along = axis === 'x' ? 'z' : 'x';
  const P = (a, y, c, w, hh, dd) => (along === 'z' ? Wd.box(x + c, y, z + a, dd, hh, w) : Wd.box(x + a, y, z + c, w, hh, dd));
  const levels = [0.05, 0.5, 0.95, 1.4, h - 0.04];
  for (const y of levels) P(0, Y + y, 0, L, 0.03, d);
  for (const a of [-L / 2 + 0.02, L / 2 - 0.02]) for (const c of [-d / 2 + 0.02, d / 2 - 0.02]) P(a, Y, c, 0.04, h, 0.04);
  if (along === 'z') b.collider(x - d / 2, Y, z - L / 2, x + d / 2, Y + h, z + L / 2);
  else b.collider(x - L / 2, Y, z - d / 2, x + L / 2, Y + h, z + d / 2);
  const G = B('glass_dirty'), Cn = [B('leaves'), B('blood'), B('leaves_dead'), B('bone')], Bx = B('wood_light'), Pp = B('paper');
  for (const y of levels.slice(0, 4)) {
    for (let a = -L / 2 + 0.15; a < L / 2 - 0.1; a += 0.19 + R() * 0.12) {
      if (R() < 0.25) continue;
      const px = along === 'z' ? x : x + a, pz = along === 'z' ? z + a : z;
      if (fill === 'jars') {
        const hh = 0.14 + R() * 0.12, r = 0.05 + R() * 0.03;
        G.cyl(px, Y + y + 0.03, pz, r, r, hh, { seg: 8 });
        Cn[(R() * 4) | 0].cyl(px, Y + y + 0.035, pz, r * 0.8, r * 0.8, hh * (0.4 + R() * 0.5), { seg: 6 });
      } else {
        const w = 0.2 + R() * 0.2, hh = 0.15 + R() * 0.25;
        (R() < 0.6 ? Bx : Pp).box(px, Y + y + 0.03, pz, w, hh, d * 0.7, { rotY: (R() - 0.5) * 0.4 });
      }
    }
  }
}

// ---------------------------------------------------------------------------
function wineCellar(b, B, R) {
  const Wd = B('wood_dark'), Bt = B('black'), Gl = B('glass_dirty');
  const levels = [0.1, 0.45, 0.8, 1.15, 1.5, 1.85];
  // rack along west wall (x -14.85..-14.39)
  const rack = (alongZ, a1, a2, c) => {
    for (const y of levels) alongZ ? Wd.box(c, Y + y - 0.03, (a1 + a2) / 2, 0.46, 0.03, a2 - a1) : Wd.box((a1 + a2) / 2, Y + y - 0.03, c, a2 - a1, 0.03, 0.46);
    for (let a = a1; a <= a2 + 1e-3; a += (a2 - a1) / 8) alongZ ? Wd.box(c, Y, a, 0.46, 2.0, 0.04) : Wd.box(a, Y, c, 0.04, 2.0, 0.46);
    for (const y of levels.slice(0, 5)) for (let a = a1 + 0.08; a < a2 - 0.05; a += 0.11) {
      const r = R(); if (r < 0.18) continue;
      const M = r < 0.3 ? Gl : Bt;
      if (alongZ) M.cyl(c, Y + y + 0.045 - 0.15, a, 0.04, 0.04, 0.3, { rotZ: Math.PI / 2, seg: 6 });
      else M.cyl(a, Y + y + 0.045 - 0.15, c, 0.04, 0.04, 0.3, { rotX: Math.PI / 2, seg: 6 });
    }
  };
  rack(true, -9.5, -2.6, -14.62);
  b.collider(-14.85, Y, -9.5, -14.39, Y + 2.0, -2.6);
  rack(false, -13.9, -7.6, -9.62);
  b.collider(-13.9, Y, -9.85, -7.6, Y + 2.0, -9.39);
  // barrels on cradles
  for (const z of [-5.0, -6.1]) {
    b.cyl(-12.2, Y + 0.12 + 0.45 - 0.5, z, 0.45, 0.45, 1.0, 'wood_dark', { rotZ: Math.PI / 2, segments: 12 });
    for (const dx of [-0.38, 0.38]) b.cyl(-12.2 + dx, Y + 0.57 - 0.025, z, 0.465, 0.465, 0.05, 'iron', { rotZ: Math.PI / 2, segments: 12 });
    for (const dx of [-0.3, 0.3]) b.box(-12.2 + dx, Y, z, 0.1, 0.2, 0.8, 'wood_old', { collide: false });
    b.collider(-12.7, Y, z - 0.45, -11.7, Y + 1.02, z + 0.45);
    b.cyl(-11.68, Y + 0.45, z, 0.03, 0.03, 0.08, 'wood_old', { rotZ: Math.PI / 2, segments: 6 });
  }
  b.cyl(-8.2, Y, -8.7, 0.4, 0.4, 1.1, 'wood_dark', { segments: 12, collide: true });
  b.cyl(-8.2, Y + 1.1, -8.7, 0.38, 0.38, 0.02, 'wood_old', { segments: 12 });
  b.candle(-12.2, Y + 1.02, -5.0, { intensity: 1.2, distance: 5 });
  b.decal(-12.2, Y + 0.002, -4.3, 'py', 'bloodpool', 1.0, { seed: 2 });   // spilled wine...
  b.decal(-11.4, Y + 0.002, -6.9, 'py', 'stain', 1.4, { seed: 4 });
  for (let i = 0; i < 6; i++) Gl.box(-10.4 + R() * 1.2, Y, -7.2 + R() * 1.0, 0.06, 0.005, 0.04, { rotY: R() * 3 });   // broken glass
  b.decal(-14.84, -0.8, -9.5, 'px', 'cobweb', 1.0, { seed: 3 });
  b.decal(-7.6, -0.8, -9.84, 'pz', 'cobweb', 0.9, { seed: 4 });
  // tall wine cabinet = hiding spot
  cabinet(b, -7.45, Y, -3.05, -Math.PI / 2, { w: 1.1, d: 0.7, h: 2.1, mat: 'wood_dark' });
  b.hideSpot(-7.45, Y, -3.05, Math.PI / 2, 'Hide in the cabinet');
  b.relicSpot(-12.2, Y + 1.02, -6.1);
  b.relicSpot(-14.62, Y + 1.15, -3.1);
}

// ---------------------------------------------------------------------------
function boilerRoom(b, B, R) {
  const fx = 9, fz = -6.8;
  b.cyl(fx, Y, fz, 1.0, 1.1, 1.85, 'iron', { segments: 12, collide: true });
  b.cyl(fx, Y + 1.85, fz, 0.5, 1.0, 0.35, 'iron', { segments: 12 });
  b.cyl(fx, Y + 2.2, fz, 0.4, 0.4, 0.08, 'rust', { segments: 10 });
  b.cyl(fx, Y + 2.28, fz, 0.18, 0.18, 0.52, 'rust', { segments: 8 });
  for (const yy of [0.25, 1.0, 1.7]) b.cyl(fx, Y + yy, fz, 1.08 - yy * 0.02, 1.1 - yy * 0.02, 0.06, 'rust', { segments: 12 });
  // fire box
  b.box(fx, Y + 0.45, -5.7, 0.75, 0.55, 0.3, 'iron', { collide: false });
  b.box(fx, Y + 0.5, -5.548, 0.55, 0.4, 0.01, 'ember', { collide: false, cast: false });
  for (let i = 0; i < 5; i++) b.box(fx - 0.22 + i * 0.11, Y + 0.5, -5.535, 0.025, 0.4, 0.02, 'iron', { collide: false });
  b.box(fx + 0.62, Y + 0.45, -5.45, 0.5, 0.55, 0.04, 'iron', { collide: false, rotY: -1.1 });
  b.box(fx, Y + 0.08, -5.75, 0.6, 0.25, 0.2, 'iron', { collide: false });
  b.box(fx, Y + 0.002, -5.2, 0.6, 0.008, 0.5, 'ember', { collide: false, cast: false, rotY: 0.2 });
  b.light(fx, Y + 0.7, -5.1, { color: 0xff5520, intensity: 2.8, distance: 6.5, flicker: 0.45, fixture: 'none' });
  // gravity ducts ("octopus" arms)
  const M = B('metal'), Rs = B('rust');
  for (const a of [0.3, 1.5, 2.6, 3.8, 5.0]) {
    const s = V(fx + Math.cos(a) * 0.4, -0.72, fz + Math.sin(a) * 0.4), e = V(fx + Math.cos(a) * 3, -0.48, fz + Math.sin(a) * 3);
    M.limb(s, e, 0.14, 0.13, 10);
    M.cyl(e.x, -0.48, e.z, 0.13, 0.13, 0.28, { seg: 10 });
  }
  b.cyl(13.9, Y, -9.1, 0.35, 0.35, 1.6, 'rust', { segments: 12, collide: true });
  b.cyl(13.9, Y + 1.6, -9.1, 0.2, 0.35, 0.15, 'rust', { segments: 12 });
  // ceiling pipes
  const pipeX = (x1, x2, y, z, r, Mt) => Mt.cyl((x1 + x2) / 2, y - (x2 - x1) / 2, z, r, r, x2 - x1, { rotZ: Math.PI / 2, seg: 8 });
  const pipeZ = (z1, z2, y, x, r, Mt) => Mt.cyl(x, y - (z2 - z1) / 2, (z1 + z2) / 2, r, r, z2 - z1, { rotX: Math.PI / 2, seg: 8 });
  pipeX(3.1, 14.8, -0.5, -9.55, 0.06, Rs);
  pipeX(3.1, 14.8, -0.62, -9.3, 0.045, M);
  pipeZ(-9.6, -2.1, -0.45, 14.6, 0.05, Rs);
  Rs.cyl(13.9, Y + 1.75, -9.1, 0.05, 0.05, H - 1.75 - 0.05, { seg: 8 });
  Rs.cyl(14.6, Y + 0.4, -6.0, 0.05, 0.05, H - 0.4, { seg: 8 });
  B('iron').torus(14.5, Y + 1.3, -6.0, 0.14, 0.015, { rotY: Math.PI / 2, rs: 4, ts: 10 });
  for (const [x, z] of [[9, -5.74], [9.7, -5.95]]) b.cyl(x, Y + 1.35, z, 0.07, 0.07, 0.03, 'brass', { rotX: Math.PI / 2, segments: 10 });
  // misc
  b.box(13.8, Y, -2.9, 0.7, 0.6, 0.7, 'wood_old', { rotY: 0.15 });
  B('wood_old').beam(V(6.1, Y, -9.7), V(6.2, Y + 1.25, -9.82), 0.04, 0.04);
  Rs.box(6.08, Y, -9.62, 0.25, 0.3, 0.03, { rotX: 0.1 });
  b.box(4.3, Y, -3.0, 1.1, 0.4, 0.6, 'black', { collide: true, rotY: 0.1 });           // ash pile bin
  b.decal(9, Y + 0.002, -4.6, 'py', 'stain', 2.2, { seed: 8 });
  b.decal(14.84, -0.9, -2.4, 'nx', 'cobweb', 0.9, { seed: 5 });
  b.decal(3.08, -0.8, -9.7, 'px', 'cobweb', 0.8, { seed: 6 });
  puddle(b, 12.6, -7.6, 1.2, 0.8, 0.5);
  b.relicSpot(13.8, Y + 0.6, -2.9);
  b.itemSpot(5.0, Y, -9.3);
}

// ---------------------------------------------------------------------------
function corridor(b, B, R) {
  const Rs = B('rust'), M = B('metal'), Wo = B('wood_old');
  Rs.cyl(0, -0.55 - 14.8, -1.75, 0.07, 0.07, 29.6, { rotZ: Math.PI / 2, seg: 8 });
  M.cyl(0, -0.72 - 14.8, -0.85, 0.045, 0.045, 29.6, { rotZ: Math.PI / 2, seg: 8 });
  for (let x = -13.5; x <= 13.5; x += 3.0) {
    Wo.box(x, -0.74, -1.3, 0.2, 0.54, 1.25);                 // low cross beams
    M.box(x + 0.3, -0.66, -1.75, 0.04, 0.2, 0.18);           // pipe hangers
  }
  b.cyl(-2, -0.75, -1.3, 0.006, 0.006, 0.55, 'black', { segments: 4 });
  b.light(-2, -0.8, -1.3, { intensity: 1.5, distance: 6, flicker: 0.55 });
  puddle(b, 6.0, -1.3, 1.4, 0.8, 0.1);
  puddle(b, -9.0, -1.2, 0.9, 0.7, 0.8);
  b.decal(-13.0, -2.2, -1.925, 'pz', 'mold', 1.3, { seed: 2 });
  b.decal(4.0, -1.6, -0.675, 'nz', 'scratches', 0.9);
  b.decal(-14.84, -1.0, -1.3, 'px', 'cobweb', 1.0, { seed: 7 });
  b.decal(14.84, -1.0, -1.3, 'nx', 'cobweb', 1.0, { seed: 8 });
  b.decal(-6.5, -1.7, -0.675, 'nz', 'hand', 0.5, { seed: 3 });
  const Bn = B('bone');
  Bn.cyl(12.6, Y + 0.02, -1.8, 0.015, 0.015, 0.3, { rotZ: Math.PI / 2, rotY: 0.3, seg: 5 });
  Bn.sphere(12.9, Y + 0.04, -1.75, 0.04);
  b.relicSpot(-14.3, Y, -1.3);
}

// ---------------------------------------------------------------------------
function chain(Bi, pts, link = 0.06) {
  let k = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], c = pts[i + 1], L = a.distanceTo(c), n = Math.max(1, Math.round(L / link));
    for (let j = 0; j < n; j++) {
      const p0 = a.clone().lerp(c, j / n), p1 = a.clone().lerp(c, (j + 1) / n);
      if (k++ % 2) Bi.beam(p0, p1, 0.03, 0.008, { extra: 0.015 }); else Bi.beam(p0, p1, 0.008, 0.03, { extra: 0.015 });
    }
  }
}
const sag = (a, c, depth, n = 8) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n; const p = a.clone().lerp(c, t); p.y -= depth * 4 * t * (1 - t); out.push(p); } return out; };

function ritualChamber(b, B, R) {
  const cx = RITUAL.x, cz = RITUAL.z;
  b.box(-8.9625, Y, 4.6625, 11.775, 0.01, 10.375, 'stone_dark', { collide: false });
  const FY = Y + 0.01;
  b.decal(cx, FY + 0.002, cz, 'py', 'pentagram', 3.4);
  // lit candles at the points of the star
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + k * Math.PI * 2 / 5;
    b.candle(cx + Math.cos(a) * 1.75, FY, cz + Math.sin(a) * 1.75, { h: 0.2 + (k % 2) * 0.07, intensity: 1.3, distance: 4.5 });
  }
  const Wx = B('wax');
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + Math.PI / 5 + k * Math.PI / 5 + (R() - 0.5) * 0.15, r = 1.9 + R() * 0.25;
    const hh = 0.05 + R() * 0.2;
    Wx.cyl(cx + Math.cos(a) * r, FY, cz + Math.sin(a) * r, 0.02, 0.03, hh, { seg: 8 });
    Wx.cyl(cx + Math.cos(a) * r, FY, cz + Math.sin(a) * r, 0.06, 0.07, 0.008, { seg: 8 });
  }
  // altar
  b.box(cx, Y, 7.6, 2.2, 0.95, 0.9, 'stone_dark');
  b.box(cx, Y + 0.95, 7.6, 2.4, 0.08, 1.05, 'marble_dark', { collide: false });
  const AT = Y + 1.03;
  b.box(cx, AT, 7.6, 1.0, 0.008, 1.08, 'fabric_red', { collide: false, cast: false });
  b.box(cx, Y + 0.45, 7.13, 1.0, 0.57, 0.008, 'fabric_red', { collide: false, cast: false });
  const Bn = B('bone');
  Bn.sphere(cx - 0.5, AT + 0.095, 7.75, 0.095, { scale: [0.85, 1, 1.1] });
  Bn.box(cx - 0.5, AT + 0.005, 7.68, 0.12, 0.04, 0.1);
  b.box(cx + 0.4, AT + 0.005, 7.5, 0.36, 0.06, 0.27, 'fabric_brown', { collide: false, rotY: 0.3 });
  b.box(cx + 0.4, AT + 0.066, 7.5, 0.6, 0.012, 0.25, 'paper', { collide: false, rotY: 0.3, rotZ: 0.05 });
  const Br = B('brass');
  Br.cyl(cx + 0.05, AT, 7.9, 0.06, 0.05, 0.03, { seg: 10 });
  Br.cyl(cx + 0.05, AT + 0.03, 7.9, 0.012, 0.012, 0.12, { seg: 6 });
  Br.cyl(cx + 0.05, AT + 0.15, 7.9, 0.07, 0.03, 0.1, { seg: 10 });
  B('metal').box(cx - 0.1, AT + 0.005, 7.3, 0.03, 0.01, 0.32, { rotY: 0.7 });
  for (const dx of [-1.0, -0.85, 0.85, 1.0]) Wx.cyl(cx + dx, AT, 7.8 + (dx > 0 ? 0.1 : 0), 0.025, 0.03, 0.12 + R() * 0.2, { seg: 8 });
  b.decal(cx, FY + 0.002, 6.6, 'py', 'bloodpool', 1.1);
  b.decal(cx, AT + 0.012, 7.6, 'py', 'blood', 0.6, { seed: 3 });
  b.light(cx, -0.9, 7.0, { color: 0xff2a1a, intensity: 1.6, distance: 7.5, flicker: 0.65, fixture: 'none' });
  // pillars
  for (const [x, z] of [[-13.3, 1.3], [-13.3, 8.6], [-4.7, 8.6]]) {
    b.cyl(x, Y, z, 0.3, 0.34, H, 'stone_dark', { segments: 10, collide: true });
    b.box(x, Y, z, 0.8, 0.15, 0.8, 'stone_dark', { collide: false });
    b.box(x, CEIL - 0.15, z, 0.75, 0.15, 0.75, 'stone_dark', { collide: false });
  }
  // chains
  const Ir = B('iron');
  chain(Ir, [V(-14.45, CEIL, 1.6), V(-14.45, -1.7, 1.6)]);
  chain(Ir, [V(-14.45, CEIL, 2.5), V(-14.45, -1.45, 2.5)]);
  chain(Ir, [V(-3.5, CEIL, 9.42), V(-3.5, -1.6, 9.42)]);
  chain(Ir, [V(-12.0, CEIL, 9.45), V(-12.0, -1.3, 9.45)]);
  chain(Ir, sag(V(-14.84, -1.2, 5.4), V(-14.84, -1.2, 6.8), 0.45));
  chain(Ir, sag(V(-8.0, -1.0, 9.82), V(-6.4, -1.0, 9.82), 0.3));
  Ir.torus(-14.45, -1.76, 1.6, 0.06, 0.012, { rotY: 0.4, rs: 4, ts: 10 });
  Ir.torus(-12.0, -1.36, 9.45, 0.05, 0.012, { arc: Math.PI * 1.4, rs: 4, ts: 10 });
  // shackled skeleton (west wall)
  const sx = -14.5, sz = 3.6, sy = Y + 0.01;
  for (const dz of [-0.35, 0.35]) {
    Ir.box(-14.83, -1.4, sz + dz, 0.04, 0.1, 0.1);
    chain(Ir, [V(-14.8, -1.38, sz + dz), V(-14.55, -1.55, sz + dz * 0.8)]);
    Ir.torus(-14.5, -1.6, sz + dz * 0.8, 0.05, 0.015, { rotY: Math.PI / 2, rs: 4, ts: 8 });
  }
  Bn.sphere(sx + 0.05, sy + 0.85, sz, 0.1, { scale: [1.0, 1.05, 0.9] });
  Bn.box(sx + 0.13, sy + 0.72, sz, 0.08, 0.05, 0.09);
  Bn.beam(V(sx - 0.05, sy + 0.25, sz), V(sx + 0.02, sy + 0.75, sz), 0.04, 0.04);
  for (let i = 0; i < 5; i++) Bn.torus(sx + 0.05, sy + 0.4 + i * 0.065, sz, 0.12 - i * 0.008, 0.012, { rotX: Math.PI / 2, arc: Math.PI, rotZ: -Math.PI / 2, rs: 3, ts: 8 });
  for (const dz of [-0.35, 0.35]) {
    Bn.beam(V(sx + 0.02, sy + 0.7, sz + dz * 0.4), V(sx + 0.0, sy + 0.95, sz + dz * 0.75), 0.03, 0.03);
    Bn.beam(V(sx + 0.0, sy + 0.95, sz + dz * 0.75), V(sx + 0.02, sy + 1.4, sz + dz * 0.8), 0.025, 0.025);
    Bn.beam(V(sx + 0.05, sy + 0.12, sz + dz * 0.3), V(sx + 0.5, sy + 0.25, sz + dz * 0.45), 0.035, 0.035);
    Bn.beam(V(sx + 0.5, sy + 0.25, sz + dz * 0.45), V(sx + 0.9, sy + 0.03, sz + dz * 0.5), 0.03, 0.03);
  }
  b.collider(-14.85, Y, sz - 0.5, -13.55, Y + 0.6, sz + 0.5);
  // scattered bones
  for (let i = 0; i < 14; i++) {
    const corner = [[-14.2, 9.2], [-14.3, 0.2], [-3.7, 9.2], [-6.5, 9.4], [-11.5, 0.0]][i % 5];
    const x = corner[0] + (R() - 0.5) * 1.0, z = corner[1] + (R() - 0.5) * 0.8, a = R() * 3;
    Bn.limb(V(x, FY + 0.02, z), V(x + Math.cos(a) * 0.35, FY + 0.02, z + Math.sin(a) * 0.35), 0.018, 0.014, 5);
    Bn.sphere(x, FY + 0.025, z, 0.03);
  }
  Bn.sphere(-6.6, FY + 0.09, 9.3, 0.09); Bn.sphere(-14.0, FY + 0.09, 0.3, 0.09);
  // upright coffin
  b.box(-14.5, Y, 7.0, 0.32, 1.95, 0.65, 'wood_dark');
  b.box(-14.3, Y + 0.02, 7.25, 0.05, 1.9, 0.62, 'wood_dark', { collide: false, rotY: -0.5 });
  // decals
  b.decal(-14.85, -1.6, 4.6, 'px', 'writing', 1.6, { seed: 2 });
  b.decal(cx, -1.4, 9.85, 'nz', 'writing', 2.0, { seed: 5 });
  b.decal(-3.075, -1.5, 3.5, 'nx', 'getout', 1.4);
  b.decal(-5.6, -1.6, -0.525, 'pz', 'scratches', 1.0, { seed: 2 });
  b.decal(-4.3, -1.3, -0.525, 'pz', 'hand', 0.5);
  b.decal(-7.5, -1.0, 9.85, 'nz', 'drips', 1.0);
  b.decal(-10.5, -1.0, 9.85, 'nz', 'drips', 1.0, { seed: 2 });
  b.decal(-14.85, -1.0, 8.0, 'px', 'blood', 0.9, { seed: 6 });
  b.decal(-12.6, FY + 0.002, 7.4, 'py', 'blood', 1.0, { seed: 7 });
  b.decal(-5.8, FY + 0.002, 0.8, 'py', 'footprints', 1.0, { rot: 2.4 });
  for (const [x, y, z, n] of [[-14.84, -0.7, 0.0, 'px'], [-14.84, -0.7, 9.3, 'px'], [-3.08, -0.7, 9.3, 'nx'], [-3.6, -0.7, 9.84, 'nz']]) b.decal(x, y, z, n, 'cobweb', 1.1, { seed: (x * 7) | 0 });
  b.decal(-14.84, -2.4, 6.0, 'px', 'mold', 1.2, { seed: 3 });
  // rubble at the broken wall to storage
  const Bk = B('brick');
  for (let i = 0; i < 14; i++) Bk.box(-3 + (R() - 0.5) * 1.4, FY, 7 + (R() - 0.5) * 1.8, 0.2, 0.06, 0.1, { rotY: R() * 3, rotX: (R() - 0.5) * 0.4 });
  b.relicSpot(cx + 0.7, AT, 7.85);
  b.relicSpot(-14.0, FY, 9.2);
}

// ---------------------------------------------------------------------------
function sheetBlob(b, x, z, w, h, d, rot = 0) {
  b.box(x, Y, z, w, h, d, 'wood_dark', { rotY: rot });
  b.box(x, Y + 0.02, z, w + 0.08, h, d + 0.08, 'fabric_white', { collide: false, rotY: rot });
  b.box(x, Y + h + 0.02, z, w * 0.6, 0.12, d * 0.8, 'fabric_white', { collide: false, rotY: rot + 0.1 });
}
function storage(b, B, R) {
  shelfUnit(b, B, R, -2.69, 3.0, 0.45, 5.0, 2.0, 'x', 'boxes');
  sheetBlob(b, -1.6, 9.05, 1.8, 0.8, 0.8, 0.05);
  sheetBlob(b, 4.35, 4.5, 0.6, 1.7, 0.9);
  b.box(4.35, Y, 2.4, 0.6, 0.55, 1.0, 'wood_dark');
  for (const dz of [-0.3, 0.3]) b.box(4.35, Y + 0.01, 2.4 + dz, 0.62, 0.56, 0.04, 'brass', { collide: false });
  b.box(4.2, Y, 0.6, 0.7, 0.7, 0.7, 'wood_light');
  b.box(4.2, Y + 0.7, 0.6, 0.7, 0.7, 0.7, 'wood', { rotY: 0.25 });
  b.box(3.2, Y, 0.3, 0.5, 0.4, 0.5, 'wood_old', { rotY: 0.7 });
  b.cyl(-2.6, Y + 0.12, 8.0, 0.12, 0.12, 1.6, 'carpet_red', { rotX: 1.3, segments: 8 });
  // paintings leaning against the lab wall
  for (const [z, s] of [[5.8, 1], [6.3, 2]]) {
    const L = new Local(b, 4.8, Y, z, -Math.PI / 2, -0.12);
    L.box(0, 0.02, 0, 0.7, 0.9, 0.04, 'wood_dark');
    L.box(0, 0.08, 0.025, 0.58, 0.78, 0.01, 'black');
    b.decal(4.775 - 0.05 * s, Y + 0.5, z, 'nx', 'portrait', 0.7, { seed: s, aspect: 0.75 });
  }
  b.box(-1.2, Y, 1.8, 0.45, 0.45, 0.45, 'wood_dark', { rotY: 0.6 });                         // chair-ish
  b.box(-1.2, Y + 0.45, 1.6, 0.45, 0.55, 0.05, 'wood_dark', { collide: false, rotY: 0.6, rotX: -0.2 });
  b.box(-0.6, Y, 2.6, 0.5, 0.04, 0.12, 'wood_dark', { collide: false, rotY: 1.2 });
  cabinet(b, 3.2, Y, 9.5, Math.PI, { w: 1.1, d: 0.7, h: 2.1, mat: 'wood', twoDoors: true, doorAng: 2.1 });
  b.hideSpot(3.2, Y, 9.5, 0, 'Hide in the wardrobe');
  b.decal(-2.92, -0.8, 9.6, 'px', 'cobweb', 1.0, { seed: 9 });
  b.decal(4.92, -0.8, -0.4, 'nx', 'cobweb', 0.9, { seed: 10 });
  b.decal(1.0, Y + 0.002, 5.5, 'py', 'stain', 2.0, { seed: 11 });
  b.decal(0.0, -2.3, 9.85, 'nz', 'mold', 1.5, { seed: 5 });
  b.relicSpot(-2.65, Y + 0.98, 1.6);
  b.itemSpot(4.2, Y + 1.4, 0.6);
}

// ---------------------------------------------------------------------------
function coalRoom(b, B, R) {
  const Bk = B('black');
  Bk.sphere(13.9, Y, 1.7, 1.5, { seg: 9, seg2: 6, scale: [1, 0.42, 1.15] });
  for (let i = 0; i < 40; i++) Bk.sphere(12.2 + R() * 2.2, Y + 0.02, 0.1 + R() * 3.4, 0.05 + R() * 0.07, { seg: 4, seg2: 3 });
  b.collider(12.6, Y, 0.2, 14.85, Y + 0.6, 3.3);
  B('rust').beam(V(14.85, -1.05, 1.8), V(13.5, -2.25, 1.8), 0.6, 0.04);
  b.box(14.83, -1.15, 1.8, 0.04, 0.6, 0.7, 'iron', { collide: false });
  // wheelbarrow + shovel
  b.box(7.2, Y + 0.3, 2.9, 0.65, 0.3, 0.95, 'rust');
  b.cyl(7.2 - 0.06, Y, 3.5, 0.16, 0.16, 0.12, 'rubber', { rotZ: Math.PI / 2, segments: 10 });
  B('wood_old').beam(V(6.95, Y + 0.45, 2.4), V(6.95, Y + 0.3, 1.9), 0.04, 0.04);
  B('wood_old').beam(V(7.45, Y + 0.45, 2.4), V(7.45, Y + 0.3, 1.9), 0.04, 0.04);
  B('wood_old').beam(V(12.0, Y + 0.05, 3.7), V(12.3, Y + 1.3, 3.85), 0.04, 0.04);
  B('rust').box(11.98, Y + 0.02, 3.68, 0.24, 0.3, 0.02, { rotX: 0.2 });
  b.box(6.0, Y, 0.4, 0.6, 0.6, 0.6, 'wood_old');
  b.decal(10.5, Y + 0.002, 2.0, 'py', 'stain', 2.6, { seed: 12 });
  b.decal(12.4, Y + 0.002, 0.1, 'py', 'footprints', 1.0, { rot: -1.0 });
  b.decal(5.08, -0.8, 3.8, 'px', 'cobweb', 0.9, { seed: 11 });
  b.decal(14.84, -2.2, 3.5, 'nx', 'mold', 1.2, { seed: 7 });
  b.relicSpot(6.0, Y + 0.6, 0.4);
}

// ---------------------------------------------------------------------------
function lab(b, B, R) {
  const tx = 10.2, tz = 7.0;
  b.box(tx, Y + 0.8, tz, 2.0, 0.06, 0.8, 'metal', { collide: false });
  for (const dx of [-0.9, 0.9]) for (const dz of [-0.33, 0.33]) b.box(tx + dx, Y, tz + dz, 0.06, 0.8, 0.06, 'iron', { collide: false });
  b.collider(tx - 1.0, Y, tz - 0.4, tx + 1.0, Y + 0.86, tz + 0.4);
  for (const dx of [-0.6, 0.1, 0.7]) {
    b.box(tx + dx, Y + 0.861, tz, 0.09, 0.012, 0.84, 'fabric_brown', { collide: false, cast: false });
    b.box(tx + dx, Y + 0.84, tz + 0.43, 0.09, 0.2, 0.012, 'fabric_brown', { collide: false, cast: false });
    b.box(tx + dx, Y + 0.866, tz + 0.2, 0.06, 0.01, 0.05, 'brass', { collide: false, cast: false });
  }
  b.decal(tx - 0.2, Y + 0.862, tz, 'py', 'bloodpool', 0.7, { seed: 4 });
  b.decal(tx + 0.3, Y + 0.002, tz - 0.6, 'py', 'bloodpool', 1.3, { seed: 5 });
  b.cyl(tx, Y + 0.002, tz - 0.9, 0.12, 0.12, 0.006, 'iron', { segments: 10 });   // floor drain
  // surgical lamp
  b.cyl(tx, -0.7, tz, 0.012, 0.012, 0.5, 'iron', { segments: 4 });
  b.cyl(tx, -0.95, tz, 0.08, 0.3, 0.25, 'metal', { segments: 12, open: true });
  b.light(tx, -1.0, tz, { color: 0xcfe8ff, intensity: 2.2, distance: 6.5, flicker: 0.7 });
  // specimen shelves on the north wall
  shelfUnit(b, B, R, 7.5, 9.61, 0.45, 3.0, 2.0, 'z', 'jars');
  b.cyl(5.7, Y, 4.7, 0.36, 0.36, 0.1, 'iron', { segments: 12, collide: true });
  b.cyl(5.7, Y + 0.1, 4.7, 0.34, 0.34, 1.35, 'glass_dirty', { segments: 12, cast: false });
  b.cyl(5.7, Y + 0.1, 4.7, 0.31, 0.31, 1.1, 'water', { segments: 12 });
  B('bone').sphere(5.7, Y + 0.9, 4.7, 0.13, { scale: [0.9, 1.2, 0.9] });
  B('leaves').sphere(5.7, Y + 0.5, 4.7, 0.18, { scale: [0.8, 1.6, 0.7] });
  b.cyl(5.7, Y + 1.45, 4.7, 0.36, 0.36, 0.08, 'iron', { segments: 12 });
  // desk with microscope / books
  b.box(14.42, Y + 0.74, 5.3, 0.84, 0.05, 1.4, 'wood_dark', { collide: false });
  for (const dz of [-0.62, 0.62]) b.box(14.42, Y, 5.3 + dz, 0.8, 0.74, 0.06, 'wood_dark', { collide: false });
  b.collider(14.0, Y, 4.6, 14.85, Y + 0.79, 6.0);
  const Br = B('brass');
  Br.cyl(14.5, Y + 0.79, 4.95, 0.08, 0.09, 0.03, { seg: 10 });
  Br.beam(V(14.55, Y + 0.8, 4.95), V(14.5, Y + 1.12, 4.95), 0.03, 0.03);
  Br.cyl(14.47, Y + 0.95, 4.95, 0.025, 0.025, 0.2, { seg: 8, rotZ: 0.2 });
  for (let i = 0; i < 4; i++) b.box(14.6, Y + 0.79 + i * 0.05, 5.8, 0.25, 0.05, 0.18, i % 2 ? 'fabric_red' : 'fabric_brown', { collide: false, rotY: i * 0.15 });
  B('bone').sphere(14.3, Y + 0.87, 5.35, 0.08);
  b.box(14.2, Y + 0.79, 5.55, 0.3, 0.005, 0.22, 'paper', { collide: false, rotY: 0.3 });
  // instrument cart
  b.box(8.0, Y + 0.8, 8.6, 0.7, 0.04, 0.45, 'metal', { collide: false });
  b.box(8.0, Y + 0.25, 8.6, 0.7, 0.03, 0.45, 'metal', { collide: false });
  for (const dx of [-0.32, 0.32]) for (const dz of [-0.2, 0.2]) b.box(8.0 + dx, Y, 8.6 + dz, 0.03, 0.8, 0.03, 'metal', { collide: false });
  b.collider(7.65, Y, 8.37, 8.35, Y + 0.84, 8.83);
  const Mt = B('metal');
  for (let i = 0; i < 5; i++) Mt.box(7.8 + i * 0.08, Y + 0.84, 8.55, 0.015, 0.005, 0.2, { rotY: (R() - 0.5) * 0.3 });
  b.cyl(8.2, Y + 0.84, 8.7, 0.05, 0.04, 0.12, 'glass_dirty', { segments: 8, cast: false });
  // chalkboard on z=4 wall
  b.box(8.0, Y + 1.0, 4.095, 2.6, 1.1, 0.03, 'painted_black', { collide: false });
  b.box(8.0, Y + 0.95, 4.115, 2.7, 0.05, 0.08, 'wood_dark', { collide: false });
  b.decal(8.0, Y + 1.55, 4.111, 'pz', 'writing', 1.0, { aspect: 2.4, seed: 8 });
  // locker = hiding spot
  cabinet(b, 14.55, Y, 9.0, -Math.PI / 2, { w: 0.8, d: 0.6, h: 2.0, mat: 'metal', vents: true, doorAng: 1.8 });
  b.hideSpot(14.52, Y, 9.0, Math.PI / 2, 'Hide in the locker');
  b.decal(5.08, -0.8, 9.6, 'px', 'cobweb', 1.0, { seed: 12 });
  b.decal(14.84, -0.8, 4.4, 'nx', 'cobweb', 0.9, { seed: 13 });
  b.decal(11.5, -1.8, 9.85, 'nz', 'hand', 0.5, { seed: 6 });
  b.decal(13.0, -1.2, 9.85, 'nz', 'drips', 0.8, { seed: 4 });
  b.relicSpot(14.35, Y + 0.79, 5.15);
  b.itemSpot(8.0, Y + 0.84, 8.6);
}

// ---------------------------------------------------------------------------
function ceiling(b, B, R) {
  const Wo = B('wood_old');
  const [hx1, hz1, hx2, hz2] = STAIRS.BASEMENT.hole;
  for (let x = -14; x <= 14.7; x += 2.2) {
    if (x > hx1 - 0.1 && x < hx2 + 0.1) {
      Wo.box(x, CEIL - 0.2, (-9.85 + hz1) / 2, 0.12, 0.2, hz1 + 9.85);
      Wo.box(x, CEIL - 0.2, (hz2 + 9.85) / 2, 0.12, 0.2, 9.85 - hz2);
    } else Wo.box(x, CEIL - 0.2, 0, 0.12, 0.2, 19.7);
  }
  Wo.box(0, CEIL - 0.35, 4.3, 29.7, 0.15, 0.25);
  for (const x of [-12, -6]) Wo.box(x, Y, 4.3, 0.2, H - 0.35, 0.2);   // posts under girder (outside ritual circle)
  b.collider(-12.1, Y, 4.2, -11.9, CEIL, 4.4);
  b.collider(-6.1, Y, 4.2, -5.9, CEIL, 4.4);
}

// ---------------------------------------------------------------------------
function navRooms(b) {
  const n = (id, x, z, y = Y) => b.nav(id, x, y, z);
  n(NAV.BASE_STAIR_BOTTOM, -2.9, -8.4);
  n(NAV.BASE_STAIR_TOP, -2.9, -1.65, 0);
  n('b_cellar_w', -5, -8.4); n('b_cellar_e', 0.8, -8.4); n('b_cellar_ne', 0.6, -4.0); n('b_d_cellar_corr', 0, -2.0);
  n('b_d_wine_cellar', -7, -6); n('b_wine', -11, -6); n('b_d_wine', -11, -2);
  n('b_d_boiler_cellar', 3, -8); n('b_boiler_s', 5.5, -8.5); n('b_boiler_w', 5.5, -4.5); n('b_boiler_n', 9, -3.6);
  n('b_boiler_e', 12.5, -4.5); n('b_boiler_se', 12.3, -8.0); n('b_d_boiler', 9, -2.0);
  n('b_corr_w', -13.5, -1.3); n('b_corr_1', -11, -1.3); n('b_corr_2', -5, -1.3); n('b_corr_3', 0.5, -1.3);
  n('b_corr_4', 9, -1.3); n('b_corr_5', 11, -1.3); n('b_corr_e', 13.8, -1.3);
  n('b_d_ritual', -5, -0.6); n('b_ritual_e', -5.5, 2.0); n('b_ritual_c', RITUAL.x, RITUAL.z); n('b_ritual_w', -12.5, 2.8);
  n('b_ritual_altar', RITUAL.x, 6.5); n('b_ritual_ne', -5.5, 6.5); n('b_d_ritual_storage', -3, 7);
  n('b_storage_w', -1, 7); n('b_d_storage', 1, -0.6); n('b_storage_s', 1, 0.8); n('b_storage_c', 1, 4.5); n('b_storage_n', 1, 7.5);
  n('b_d_lab_storage', 5, 7); n('b_lab_w', 6.5, 6.0); n('b_lab_c', 10.2, 5.4); n('b_lab_e', 13.2, 6.5);
  n('b_d_lab_coal', 12, 4); n('b_coal', 10, 1.6); n('b_d_coal', 11, -0.6);
  const L = (...a) => b.link(...a);
  L(NAV.BASE_STAIR_TOP, NAV.BASE_STAIR_BOTTOM);
  L(NAV.BASE_STAIR_TOP, NAV.PANTRY);
  L(NAV.BASE_STAIR_BOTTOM, 'b_cellar_w', 'b_d_wine_cellar', 'b_wine', 'b_d_wine', 'b_corr_1');
  L(NAV.BASE_STAIR_BOTTOM, 'b_cellar_e', 'b_cellar_ne', 'b_d_cellar_corr', 'b_corr_3');
  L('b_cellar_e', 'b_d_boiler_cellar', 'b_boiler_s', 'b_boiler_w', 'b_boiler_n', 'b_d_boiler', 'b_corr_4');
  L('b_boiler_n', 'b_boiler_e', 'b_boiler_se', 'b_boiler_s');
  L('b_corr_w', 'b_corr_1', 'b_corr_2', 'b_corr_3', 'b_corr_4', 'b_corr_5', 'b_corr_e');
  L('b_corr_2', 'b_d_ritual', 'b_ritual_e', 'b_ritual_c', 'b_ritual_w');
  L('b_ritual_c', 'b_ritual_altar');
  L('b_ritual_e', 'b_ritual_ne', 'b_d_ritual_storage', 'b_storage_w', 'b_storage_n');
  L('b_corr_3', 'b_d_storage', 'b_storage_s', 'b_storage_c', 'b_storage_n', 'b_d_lab_storage', 'b_lab_w', 'b_lab_c', 'b_lab_e');
  L('b_lab_c', 'b_d_lab_coal', 'b_coal', 'b_d_coal', 'b_corr_5');

  b.room('Old Cellar', -7, -10, 3, -2, Y);
  b.room('Wine Cellar', -15, -10, -7, -2, Y);
  b.room('Boiler Room', 3, -10, 15, -2, Y);
  b.room('Crawl Passage', -15, -2, 15, -0.6, Y);
  b.room('Ritual Chamber', -15, -0.6, -3, 10, Y);
  b.room('Storage Cellar', -3, -0.6, 5, 10, Y);
  b.room('Coal Room', 5, -0.6, 15, 4, Y);
  b.room('Laboratory', 5, 4, 15, 10, Y);
}
