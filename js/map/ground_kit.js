// ============================================================================
//  Ground floor helper kit: local-space "pieces" (furniture built facing +Z,
//  then rotated/placed), a seeded RNG and a library of Victorian furniture.
//  Used only by groundFloor.js / ground_rooms.js.
// ============================================================================
import * as THREE from 'three';

// ---------------------------------------------------------------- RNG
// Deterministic so every client builds the identical house.
export function rng(seed = 1) {
  let a = seed >>> 0;
  const f = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.pick = (arr) => arr[Math.floor(f() * arr.length) % arr.length];
  return f;
}

// ---------------------------------------------------------------- inline materials
const IMC = new Map();
export function im(name, color, rough = 0.8, metal = 0, extra = {}) {
  if (IMC.has(name)) return IMC.get(name);
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  m.name = 'g_' + name; m.userData.uvScale = 1;
  IMC.set(name, m);
  return m;
}
export const BOOKS = () => [
  im('book_red', 0x4a1612, 0.85), im('book_green', 0x1e3220, 0.85), im('book_blue', 0x1a2238, 0.85),
  im('book_brown', 0x4a3020, 0.9), im('book_black', 0x141210, 0.8), im('book_ochre', 0x6a5228, 0.85),
];
export const M = {
  gilt: () => im('gilt', 0x7a5e24, 0.45, 0.85),
  crystal: () => im('crystal', 0x9aa4a8, 0.15, 0.2, { transparent: true, opacity: 0.55, depthWrite: false }),
  rot: () => im('rotfood', 0x2a2410, 0.95),
  wine: () => im('wine', 0x2a0408, 0.3),
  clockface: () => im('clockface', 0xb8ad8a, 0.7),
  ocean: () => im('globe', 0x5a5a3a, 0.6),
  ash: () => im('ash', 0x3a3834, 1.0),
  wicker: () => im('wicker', 0x6a5230, 0.95),
  jar: () => im('jar', 0x5a6a50, 0.25, 0, { transparent: true, opacity: 0.6 }),
  jarfill: () => im('jarfill', 0x4a2a14, 0.6),
  label: () => im('label', 0x9a8a6a, 0.9),
  ivory: () => im('ivory', 0xbab096, 0.4),
  sackcloth: () => im('sack', 0x6a5a40, 1.0),
  flame: () => im('flame_s', 0xffb04a, 1, 0, { emissive: 0xff8a20, emissiveIntensity: 1.2 }),
};

// ---------------------------------------------------------------- pieces
/** Build furniture in local space (front faces +Z, origin = floor center) and bake it into the map.
 *  pl: {x, y=0, z, yaw=0, rx=0, rz=0, ground=false (drop so lowest point rests on y)}
 *  cols: [[lx, ly, lz, w, h, d], ...] local collision boxes (center x/z, bottom y).
 *  Returns {toWorld(lx,ly,lz) -> Vector3}. */
export function piece(b, pl, fn, cols = []) {
  const g = new THREE.Group();
  g.position.set(pl.x, pl.y || 0, pl.z);
  g.rotation.set(pl.rx || 0, pl.yaw || 0, pl.rz || 0, 'YXZ');
  const add = (mesh, o = {}) => { mesh.castShadow = o.cast !== false; mesh.receiveShadow = true; if (o.keepUV) mesh.userData.keepUV = true; g.add(mesh); return mesh; };
  const P = {
    box(x, y, z, w, h, d, mat, o = {}) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), b.m(mat));
      m.position.set(x, y + h / 2, z); m.rotation.set(o.rotX || 0, o.rotY || 0, o.rotZ || 0);
      b.stats.boxes++; return add(m, o);
    },
    cyl(x, y, z, rt, rb, h, mat, o = {}) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, o.seg || 10, 1, !!o.open), b.m(mat));
      m.position.set(x, y + h / 2, z); m.rotation.set(o.rotX || 0, o.rotY || 0, o.rotZ || 0);
      return add(m, o);
    },
    /** horizontal cylinder centered at x,y,z along local axis 'x' or 'z' */
    rod(x, y, z, r, len, axis, mat, o = {}) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, o.seg || 8), b.m(mat));
      m.position.set(x, y, z); if (axis === 'x') m.rotation.z = Math.PI / 2; else m.rotation.x = Math.PI / 2;
      return add(m, o);
    },
    sph(x, y, z, r, mat, o = {}) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, o.seg || 10, Math.max(5, (o.seg || 10) >> 1)), b.m(mat));
      m.position.set(x, y, z); if (o.scale) m.scale.set(...o.scale);
      return add(m, o);
    },
    mesh(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, o = {}) {
      const m = new THREE.Mesh(geo, b.m(mat)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return add(m, o);
    },
  };
  fn(P);
  g.updateMatrixWorld(true);
  if (pl.ground) {
    const bb = new THREE.Box3().setFromObject(g);
    g.position.y += (pl.y || 0) - bb.min.y + 0.003;
    g.updateMatrixWorld(true);
  }
  const mw = g.matrixWorld.clone();
  for (const c of cols) {
    const [lx, ly, lz, w, h, d] = c;
    const bb = new THREE.Box3();
    for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1])
      bb.expandByPoint(new THREE.Vector3(lx + sx * w / 2, ly + sy * h, lz + sz * d / 2).applyMatrix4(mw));
    b.collider(bb.min.x, bb.min.y, bb.min.z, bb.max.x, bb.max.y, bb.max.z);
  }
  for (const m of [...g.children]) {
    m.matrixWorld.decompose(m.position, m.quaternion, m.scale);
    g.remove(m);
    b.add(m, { cast: m.castShadow, keepUV: !!m.userData.keepUV });
  }
  return { toWorld: (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(mw) };
}

// ======================================================================
//  Furniture (all local: front +Z, origin floor center). Return nothing.
// ======================================================================
export function turnedLeg(P, x, z, h, mat, r = 0.03) {
  P.box(x, 0, z, r * 1.6, 0.06, r * 1.6, mat);
  P.cyl(x, 0.06, z, r * 0.7, r, h * 0.35, mat, { seg: 8 });
  P.cyl(x, 0.06 + h * 0.35, z, r * 0.8, r * 0.7, h * 0.12, mat, { seg: 8 });
  P.cyl(x, 0.06 + h * 0.47, z, r * 0.9, r * 0.8, h * 0.53 - 0.06, mat, { seg: 8 });
}

export function table(P, w, d, h, mat = 'wood_dark', o = {}) {
  const t = o.top ?? 0.045;
  P.box(0, h - t, 0, w, t, d, mat);
  P.box(0, h - t - 0.012, 0, w - 0.03, 0.012, d - 0.03, mat); // under-lip molding
  const ix = w / 2 - (o.inset ?? 0.07), iz = d / 2 - (o.inset ?? 0.07);
  P.box(0, h - t - 0.11, iz, w - 0.14, 0.1, 0.025, mat); P.box(0, h - t - 0.11, -iz, w - 0.14, 0.1, 0.025, mat);
  P.box(ix, h - t - 0.11, 0, 0.025, 0.1, d - 0.14, mat); P.box(-ix, h - t - 0.11, 0, 0.025, 0.1, d - 0.14, mat);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    if (o.turned !== false) turnedLeg(P, sx * ix, sz * iz, h - t, mat, o.legR ?? 0.032);
    else P.box(sx * ix, 0, sz * iz, 0.05, h - t, 0.05, mat);
  }
  if (o.drawer) { P.box(0, h - t - 0.1, iz + 0.014, w * 0.4, 0.08, 0.01, mat); P.box(0, h - t - 0.065, iz + 0.024, 0.04, 0.015, 0.015, 'brass'); }
}

export function chair(P, mat = 'wood_dark', seat = 'fabric_red', o = {}) {
  const sh = 0.45, s = 0.44, q = 0.19;
  for (const sx of [-1, 1]) {
    P.box(sx * q, 0, q, 0.04, sh, 0.04, mat);            // front legs
    P.box(sx * q, 0, -q, 0.04, sh + (o.broken && sx > 0 ? 0.25 : 0.56), 0.04, mat); // back legs/posts
    P.box(sx * q, 0.14, 0, 0.022, 0.022, 0.36, mat);
  }
  P.box(0, 0.14, q, 0.36, 0.022, 0.022, mat);
  P.box(0, sh - 0.04, 0, s, 0.04, s, mat);
  P.box(0, sh, 0.01, s - 0.05, 0.035, s - 0.07, seat);
  if (!o.broken) P.box(0, sh + 0.47, -q, 0.44, 0.08, 0.035, mat); // crest rail
  P.box(0, sh + 0.12, -q, 0.36, 0.035, 0.03, mat);
  P.box(0, sh + 0.15, -q, 0.09, 0.32, 0.02, mat); // splat
}
export const CHAIR_COL = [[0, 0, 0, 0.44, 0.9, 0.44]];

/** Sheet-draped armchair / sofa. len = seat width. */
export function draped(P, len, rr, o = {}) {
  const W = 'fabric_white', d = o.d ?? 0.85;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(sx * (len / 2 + 0.1), 0, sz * (d / 2 - 0.08), 0.05, 0.08, 0.05, 'wood_dark');
  P.box(0, 0.06, 0.02, len + 0.36, 0.4, d - 0.02, W);                    // skirt / body
  P.box(0, 0.46, 0.06, len, 0.08, d - 0.3, W, { rotX: rr.range(-0.03, 0.03) });         // seat cushion
  P.box(0, 0.06, -d / 2 + 0.14, len + 0.3, 0.92, 0.26, W, { rotX: -0.06 });  // back
  P.box(0, 0.96, -d / 2 + 0.16, len + 0.2, 0.09, 0.22, W, { rotZ: rr.range(-0.03, 0.03) });
  for (const sx of [-1, 1]) {
    P.box(sx * (len / 2 + 0.09), 0.06, 0.02, 0.2, 0.6, d - 0.04, W);
    P.box(sx * (len / 2 + 0.09), 0.64, 0.03, 0.24, 0.06, d - 0.02, W, { rotZ: sx * 0.12 });
  }
  // folds hanging to the floor
  for (let i = 0; i < 3; i++) P.box(rr.range(-len / 2, len / 2), 0.01, d / 2 + 0.005, rr.range(0.15, 0.35), 0.45, 0.02, W, { rotZ: rr.range(-0.08, 0.08), cast: false });
  P.box(0, 0.5, 0.0, len * 0.7, 0.05, 0.4, W, { rotY: rr.range(-0.3, 0.3) }); // rumpled fold
}

/** Bookcase: w x h x d. books: fill ratio. */
export function bookcase(P, w, h, d, rr, o = {}) {
  const mat = o.mat || 'wood_dark', rows = o.rows || 6, books = BOOKS();
  P.box(-w / 2 + 0.02, 0, 0, 0.04, h, d, mat); P.box(w / 2 - 0.02, 0, 0, 0.04, h, d, mat);
  P.box(0, 0, 0, w - 0.08, 0.1, d - 0.02, mat);                 // plinth
  P.box(0, 0, d / 2 - 0.005, w, 0.12, 0.02, mat);                // kick board
  P.box(0, 0.12, -d / 2 + 0.01, w - 0.08, h - 0.2, 0.02, mat);   // back
  P.box(0, h - 0.06, 0.01, w + 0.06, 0.06, d + 0.04, mat);       // cornice
  P.box(0, h - 0.12, d / 2 + 0.01, w + 0.02, 0.06, 0.03, mat);
  const y0 = 0.1, top = h - 0.12, sp = (top - y0) / rows;
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * sp;
    if (r > 0) P.box(0, y - 0.025, 0, w - 0.08, 0.025, d - 0.03, mat);
    P.box(0, y - 0.04 + (r ? 0 : 0.03), d / 2 - 0.01, w - 0.08, 0.02, 0.02, mat); // shelf lip
    if (o.noBooks) continue;
    let x = -w / 2 + 0.05;
    const xe = w / 2 - 0.05, maxH = Math.min(sp - 0.05, 0.34);
    while (x < xe - 0.03) {
      const roll = rr();
      if (roll < 0.06 && !(o.keep && o.keep(r))) { x += rr.range(0.08, 0.25); continue; } // gap
      if (o.keep && o.keep(r) && x > -0.25 && x < 0.25) { x = 0.25; continue; }       // keep a free spot for relics
      const bw = rr.range(0.025, 0.07), bh = maxH * rr.range(0.62, 0.98), bd = Math.min(d - 0.06, rr.range(0.16, 0.24));
      if (x + bw > xe) break;
      const m = books[Math.floor(rr() * books.length) % books.length];
      if (roll > 0.97) { // a lying stack
        const n = 2 + Math.floor(rr() * 3); let yy = y;
        for (let k = 0; k < n && x + 0.22 < xe; k++) { const t = rr.range(0.03, 0.05); P.box(x + 0.11, yy, -d / 2 + 0.03 + bd / 2, 0.22, t, bd, books[(k + r) % books.length], { cast: false, rotY: rr.range(-0.1, 0.1) }); yy += t; }
        x += 0.25; continue;
      }
      const lean = roll > 0.92 ? rr.range(0.15, 0.3) : 0;
      P.box(x + bw / 2 + lean * bh * 0.5, y, -d / 2 + 0.03 + bd / 2, bw, bh, bd, m, { cast: false, rotZ: -lean });
      x += bw + 0.002 + lean * bh;
    }
  }
}

/** Wardrobe with a REAL hollow interior (hide spot at local 0,0,-0.02). Front +Z. */
export function wardrobe(P, w, d, h, mat = 'wood_dark', o = {}) {
  const t = 0.04;
  P.box(0, 0, -d / 2 + 0.015, w, h, 0.03, mat);                // back
  P.box(-w / 2 + t / 2, 0, 0, t, h, d, mat); P.box(w / 2 - t / 2, 0, 0, t, h, d, mat);
  P.box(0, h - 0.05, 0, w, 0.05, d, mat);                     // roof
  P.box(0, h, 0.01, w + 0.08, 0.08, d + 0.06, mat);           // cornice
  P.box(0, h + 0.08, -0.02, w * 0.5, 0.1, 0.03, mat);         // crest
  P.box(0, 0, 0, w - 2 * t, 0.03, d - 0.04, mat);             // floor board (3 cm, walkable)
  P.box(0, 0, d / 2 - 0.02, w, 0.1, 0.04, mat);               // front kick
  P.rod(0, h - 0.25, -0.05, 0.012, w - 0.1, 'x', 'brass');    // hanging rail
  // hanging coats inside
  if (o.coats !== false) for (const cx of [-w / 2 + 0.15, w / 2 - 0.15]) { P.box(cx, h - 1.25, -0.08, 0.1, 0.95, 0.4, o.coatMat || 'fabric_brown', { rotY: cx * 0.5 }); }
  // doors: left closed, right ajar ~70deg (static, no collision)
  const dw = w / 2 - t * 0.5;
  P.box(-w / 4, 0.1, d / 2 - 0.01, dw, h - 0.17, 0.03, mat);
  P.box(-w / 4, 0.4, d / 2 + 0.008, dw * 0.7, 0.7, 0.012, mat);
  P.box(-w / 4, 1.25, d / 2 + 0.008, dw * 0.7, 0.75, 0.012, mat);
  P.box(-0.04, 1.1, d / 2 + 0.02, 0.015, 0.08, 0.015, 'brass');
  const a = o.ajar ?? 1.15;
  const hx = w / 2 - t, hz = d / 2;
  const cx = hx - Math.cos(a) * dw / 2, cz = hz + Math.sin(a) * dw / 2;
  P.box(cx, 0.1, cz, dw, h - 0.17, 0.03, mat, { rotY: a });
  if (o.mirror) P.box(cx + Math.sin(a) * 0.02, 0.6, cz + Math.cos(a) * 0.02, dw * 0.6, 1.2, 0.005, 'mirror', { rotY: a });
}
export function wardrobeCols(w, d, h) {
  return [[0, 0, -d / 2 + 0.015, w, h + 0.1, 0.03], [-w / 2 + 0.02, 0, 0, 0.04, h + 0.1, d], [w / 2 - 0.02, 0, 0, 0.04, h + 0.1, d],
    [-w / 4, 0, d / 2 - 0.01, w / 2, h, 0.04], [0, h - 0.05, 0, w, 0.15, d]];
}

/** Sideboard / dresser base. w x h x d with drawers and doors. */
export function sideboard(P, w, h, d, mat = 'wood_dark', o = {}) {
  P.box(0, 0.12, 0, w, h - 0.16, d, mat);
  P.box(0, h - 0.04, 0.01, w + 0.05, 0.04, d + 0.04, o.topMat || mat);
  P.box(0, 0.08, 0, w - 0.04, 0.04, d - 0.03, mat);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.cyl(sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06), 0.03, 0.022, 0.12, mat, { seg: 8 });
  const n = o.drawers ?? 3, dw = (w - 0.08) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.04 + dw * (i + 0.5);
    P.box(x, h - 0.22, d / 2 + 0.005, dw - 0.03, 0.14, 0.012, mat);
    P.box(x, h - 0.16, d / 2 + 0.016, 0.07, 0.015, 0.015, 'brass');
    P.box(x, 0.17, d / 2 + 0.005, dw - 0.03, h - 0.44, 0.012, mat);
    P.box(x, 0.24, d / 2 + 0.012, dw - 0.12, h - 0.58, 0.008, mat);
    P.sph(x + (i % 2 ? -1 : 1) * (dw / 2 - 0.06), 0.17 + (h - 0.44) / 2, d / 2 + 0.02, 0.014, 'brass', { seg: 6 });
  }
}

/** Cabinet with glazed upper hutch (china cabinet / kitchen dresser). */
export function hutch(P, w, h, d, rr, o = {}) {
  const mat = o.mat || 'wood_dark';
  sideboard(P, w, 0.9, d, mat, { drawers: o.drawers ?? 2, topMat: o.topMat });
  const ud = d * 0.6, uz = -d / 2 + ud / 2, uh = h - 0.95;
  P.box(0, 0.9, uz - ud / 2 + 0.01, w - 0.04, uh, 0.02, mat); // back
  P.box(-w / 2 + 0.03, 0.9, uz, 0.05, uh, ud, mat); P.box(w / 2 - 0.03, 0.9, uz, 0.05, uh, ud, mat);
  P.box(0, h - 0.06, uz + 0.01, w + 0.06, 0.08, ud + 0.06, mat);
  const shelves = 3, sp = (uh - 0.1) / shelves;
  for (let i = 0; i < shelves; i++) {
    const y = 0.92 + i * sp;
    if (i) P.box(0, y - 0.02, uz, w - 0.1, 0.02, ud - 0.02, mat);
    // plates standing, cups
    for (let x = -w / 2 + 0.15; x < w / 2 - 0.12; x += 0.2) {
      if (rr() < 0.15) continue;
      if (rr() < 0.85) P.cyl(x, y + 0.11, uz - ud / 2 + 0.05, 0.11, 0.11, 0.012, rr() < 0.8 ? 'porcelain_dirty' : 'porcelain', { rotX: Math.PI / 2 - 0.15, seg: 12, cast: false });
      else P.cyl(x, y, uz + 0.04, 0.035, 0.03, 0.07, 'porcelain', { seg: 8, cast: false });
    }
  }
  if (o.glass !== false) {
    // glazed doors
    const gz = uz + ud / 2;
    for (const sx of [-1, 1]) {
      const cx = sx * w / 4;
      P.box(cx, 0.92, gz, w / 2 - 0.04, uh - 0.1, 0.01, sx < 0 && o.brokenGlass ? 'invisible' : 'glass_dirty', { cast: false });
      P.box(cx, 0.92, gz + 0.012, w / 2 - 0.04, 0.04, 0.025, mat); P.box(cx, 0.92 + uh - 0.14, gz + 0.012, w / 2 - 0.04, 0.04, 0.025, mat);
      P.box(cx - sx * (w / 4 - 0.04), 0.92, gz + 0.012, 0.04, uh - 0.1, 0.025, mat);
      P.box(cx, 0.92 + (uh - 0.1) / 2, gz + 0.012, w / 2 - 0.04, 0.02, 0.02, mat);
    }
    P.box(0, 0.92, gz + 0.012, 0.04, uh - 0.1, 0.025, mat);
  }
}

export function grandfatherClock(P) {
  const mat = 'wood_dark';
  P.box(0, 0, 0, 0.56, 0.08, 0.36, mat);
  P.box(0, 0.08, 0, 0.5, 0.5, 0.32, mat);
  P.box(0, 0.2, 0.165, 0.32, 0.26, 0.01, mat);
  P.box(0, 0.58, 0, 0.54, 0.05, 0.34, mat);
  P.box(0, 0.63, 0, 0.4, 1.0, 0.26, mat);                   // waist
  P.box(0, 0.72, 0.135, 0.26, 0.8, 0.006, 'glass_dirty', { cast: false });
  P.rod(0, 1.1, 0.06, 0.004, 0.75, 'z', 'brass');          // (pendulum rod hidden behind glass) dummy
  P.box(0, 0.88, 0.06, 0.006, 0.6, 0.006, 'brass');
  P.cyl(0, 0.82, 0.08, 0.07, 0.07, 0.015, 'brass', { rotX: Math.PI / 2, seg: 12 });
  P.box(0, 1.63, 0, 0.52, 0.05, 0.34, mat);
  P.box(0, 1.68, 0, 0.48, 0.5, 0.3, mat);                   // hood
  P.cyl(0, 1.93, 0.152, 0.17, 0.17, 0.006, M.clockface(), { rotX: Math.PI / 2, seg: 16 });
  P.cyl(0, 1.93, 0.16, 0.185, 0.185, 0.006, 'brass', { rotX: Math.PI / 2, seg: 16, open: true });
  P.box(0.02, 1.93, 0.158, 0.1, 0.008, 0.004, 'black', { rotZ: 0.6 });   // hands (stopped at 3:33)
  P.box(-0.02, 1.95, 0.158, 0.006, 0.12, 0.004, 'black', { rotZ: 0.2 });
  P.box(0, 2.18, 0, 0.54, 0.06, 0.34, mat);
  P.box(0, 2.24, -0.02, 0.4, 0.08, 0.22, mat, { rotX: 0 });
  for (const sx of [-0.22, 0, 0.22]) P.sph(sx, 2.36, 0, 0.03, 'brass', { seg: 6 });
  for (const sx of [-1, 1]) P.cyl(sx * 0.215, 1.68, 0.14, 0.018, 0.018, 0.5, mat, { seg: 8 });
}

export function coatRack(P, rr) {
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; P.box(Math.sin(a) * 0.17, 0, Math.cos(a) * 0.17, 0.05, 0.04, 0.36, 'wood_dark', { rotY: a }); }
  P.cyl(0, 0, 0, 0.03, 0.04, 1.85, 'wood_dark', { seg: 8 });
  P.sph(0, 1.88, 0, 0.045, 'wood_dark', { seg: 8 });
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P.box(Math.sin(a) * 0.09, 1.7 - (i % 2) * 0.15, Math.cos(a) * 0.09, 0.02, 0.02, 0.16, 'brass', { rotY: a, rotX: -0.6 }); }
  P.box(0.12, 0.65, 0.05, 0.22, 1.05, 0.18, 'fabric_brown', { rotZ: 0.05, rotY: 0.4 });  // long coat
  P.box(-0.1, 1.15, -0.02, 0.2, 0.55, 0.12, 'fabric_green', { rotY: -0.8 });          // shawl
  P.cyl(-0.06, 1.88, 0.05, 0.14, 0.14, 0.012, 'black', { seg: 12, rotX: 0.3 });          // bowler brim
  P.cyl(-0.06, 1.88, 0.05, 0.08, 0.09, 0.1, 'black', { seg: 12, rotX: 0.3 });
}

export function umbrellaStand(P) {
  P.cyl(0, 0, 0, 0.13, 0.12, 0.55, 'brass', { seg: 10, open: true });
  P.cyl(0, 0, 0, 0.12, 0.12, 0.02, 'brass', { seg: 10 });
  P.cyl(0, 0.53, 0, 0.14, 0.14, 0.03, 'brass', { seg: 10, open: true });
  P.cyl(0.03, 0.05, 0.02, 0.012, 0.012, 0.85, 'wood_dark', { seg: 6, rotZ: 0.12 });
  P.cyl(0.1, 0.83, 0.02, 0.025, 0.012, 0.04, 'wood_dark', { seg: 6 });
  P.cyl(-0.04, 0.05, -0.02, 0.04, 0.012, 0.75, 'black', { seg: 8, rotX: -0.1 });
  P.cyl(-0.02, 0.06, 0.04, 0.01, 0.01, 0.9, 'wood_light', { seg: 6, rotZ: -0.15, rotX: 0.1 });
}

export function fireplace(P, rr) {
  // origin at the wall face; extends +Z. 2.0 wide breast to the ceiling.
  const B = 'brick', W = 2.0, D = 0.45, ow = 0.9, oh = 0.85;
  P.box(-(W + ow) / 4, 0, D / 2, (W - ow) / 2, 3.18, D, B);
  P.box((W + ow) / 4, 0, D / 2, (W - ow) / 2, 3.18, D, B);
  P.box(0, oh, D / 2, ow, 3.18 - oh, D, B);
  P.box(0, 0, 0.04, ow, oh, 0.08, 'brick_dark');                     // firebox back
  P.box(0, 0.0, D / 2, ow, 0.03, D - 0.02, 'brick_dark');            // firebox floor
  P.box(0, 0.03, 0.24, ow - 0.1, 0.01, 0.35, M.ash(), { cast: false });
  // marble surround
  const Mz = D + 0.025;
  P.box(-0.62, 0, Mz, 0.28, oh + 0.26, 0.05, 'marble'); P.box(0.62, 0, Mz, 0.28, oh + 0.26, 0.05, 'marble');
  P.box(0, oh, Mz, 0.96, 0.26, 0.05, 'marble');
  P.box(0, oh + 0.06, Mz + 0.03, 0.3, 0.12, 0.012, 'marble_dark');     // keystone
  for (const sx of [-1, 1]) { P.box(sx * 0.62, 0, Mz + 0.03, 0.32, 0.12, 0.06, 'marble'); P.box(sx * 0.62, oh - 0.1, Mz + 0.04, 0.22, 0.14, 0.06, 'wood_dark'); } // plinths + corbels
  P.box(0, oh + 0.26, D + 0.12, 1.9, 0.06, 0.28, 'wood_dark');         // mantel shelf (top y = 1.17)
  P.box(0, oh + 0.24, D + 0.06, 1.8, 0.03, 0.16, 'wood_dark');
  // hearth
  P.box(0, 0, D + 0.3, 1.8, 0.04, 0.55, 'marble_dark');
  // iron grate + cold logs
  P.box(0, 0.03, 0.28, 0.6, 0.04, 0.03, 'iron');
  for (let i = -2; i <= 2; i++) P.box(i * 0.12, 0.03, 0.22, 0.02, 0.2, 0.25, 'iron');
  P.rod(-0.05, 0.16, 0.22, 0.05, 0.55, 'x', 'wood_dark', { seg: 8 });
  P.rod(0.04, 0.24, 0.2, 0.045, 0.5, 'x', 'black', { seg: 8 });
  // fire tools
  P.box(0.85, 0.04, D + 0.45, 0.14, 0.02, 0.14, 'iron');
  P.cyl(0.85, 0.04, D + 0.45, 0.008, 0.008, 0.75, 'iron', { seg: 6 });
  P.box(0.85, 0.8, D + 0.45, 0.12, 0.012, 0.012, 'iron');
  P.cyl(0.8, 0.06, D + 0.45, 0.006, 0.006, 0.7, 'iron', { seg: 6, rotZ: 0.06 });
  // gilt mirror above the mantel
  P.box(0, 1.45, 0.47, 1.1, 1.25, 0.04, M.gilt());
  P.box(0, 1.52, 0.495, 0.96, 1.1, 0.01, 'mirror');
  P.box(0, 2.7, 0.47, 0.5, 0.12, 0.05, M.gilt());
}

export function piano(P) {
  const C = 'wood_dark', w = 1.5;
  P.box(0, 0.05, -0.08, w, 0.62, 0.44, C);          // lower case
  P.box(0, 0, -0.08, w + 0.02, 0.05, 0.46, C);
  P.box(0, 0.67, 0.0, w - 0.14, 0.05, 0.6, C);       // key bed
  P.box(0, 0.72, 0.15, w - 0.16, 0.022, 0.16, M.ivory(), { cast: false }); // white keys
  const n = 52, kw = (w - 0.16) / n;
  for (let i = 0; i < n - 1; i++) { const k = i % 7; if (k === 2 || k === 6) continue; P.box(-(w - 0.16) / 2 + kw * (i + 1), 0.742, 0.12, kw * 0.55, 0.014, 0.09, 'black', { cast: false }); }
  P.box(0, 0.742, 0.06, w - 0.16, 0.015, 0.02, 'black');
  for (const sx of [-1, 1]) { P.box(sx * (w / 2 - 0.04), 0.62, 0.05, 0.08, 0.2, 0.5, C); P.cyl(sx * (w / 2 - 0.06), 0, 0.24, 0.035, 0.03, 0.67, C, { seg: 8 }); }
  P.box(0, 0.72, -0.15, w, 0.62, 0.3, C);            // upper case
  P.box(0, 0.86, 0.005, w - 0.2, 0.36, 0.012, C);    // front panel
  P.box(-0.3, 0.9, 0.01, 0.4, 0.28, 0.008, 'fabric_red'); P.box(0.3, 0.9, 0.01, 0.4, 0.28, 0.008, 'fabric_red');
  P.box(0, 1.34, -0.12, w + 0.04, 0.04, 0.38, C);    // top lid
  P.box(0, 0.79, 0.04, w - 0.2, 0.05, 0.08, C, { rotX: 0.4 });  // fallboard open
  P.box(-0.1, 0.92, 0.06, 0.32, 0.24, 0.005, 'paper', { rotX: -0.25, cast: false }); // sheet music
  for (const sx of [-1, 1]) { P.box(sx * 0.6, 1.1, 0.012, 0.05, 0.05, 0.08, 'brass'); P.cyl(sx * 0.6, 1.14, 0.06, 0.02, 0.02, 0.1, 'wax', { seg: 6 }); }
  P.box(0.4, 1.38, -0.15, 0.18, 0.12, 0.12, C);       // photo frames on top
  P.box(0.4, 1.4, -0.088, 0.12, 0.08, 0.005, 'paper');
  // bench
  P.box(0, 0.42, 0.62, 0.9, 0.08, 0.36, C);
  P.box(0, 0.5, 0.62, 0.85, 0.03, 0.33, 'fabric_red');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(sx * 0.4, 0, 0.62 + sz * 0.14, 0.04, 0.42, 0.04, C);
}

export function stove(P) {
  const I = 'iron', w = 1.3, d = 0.7;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.cyl(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.04, 0.05, 0.16, I, { seg: 8 });
  P.box(0, 0.16, 0, w, 0.66, d, I);
  P.box(0, 0.82, 0.02, w + 0.08, 0.04, d + 0.06, I);  // cooktop
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { P.cyl(-0.42 + i * 0.42, 0.86, -0.12 + j * 0.26, 0.11, 0.11, 0.01, I, { seg: 12 }); P.box(-0.42 + i * 0.42 + 0.06, 0.87, -0.12 + j * 0.26, 0.05, 0.012, 0.015, 'metal'); }
  // doors + nickel trim
  P.box(-0.3, 0.26, d / 2 + 0.01, 0.55, 0.45, 0.02, I); P.box(0.36, 0.26, d / 2 + 0.01, 0.4, 0.45, 0.02, I);
  P.box(-0.3, 0.66, d / 2 + 0.03, 0.18, 0.025, 0.03, 'metal'); P.box(0.36, 0.66, d / 2 + 0.03, 0.12, 0.025, 0.03, 'metal');
  P.box(0, 0.75, d / 2 + 0.01, w, 0.05, 0.02, 'metal'); P.box(0, 0.16, d / 2 + 0.01, w, 0.04, 0.02, 'metal');
  P.box(0.36, 0.36, d / 2 + 0.025, 0.2, 0.1, 0.01, 'rust');                   // draft vent
  P.rod(0, 0.8, d / 2 + 0.08, 0.012, w - 0.1, 'x', 'metal');                // towel bar
  P.box(0.2, 0.45, d / 2 + 0.085, 0.25, 0.35, 0.01, 'fabric_white', { cast: false }); // dirty towel
  // high back + warming shelf
  P.box(0, 0.86, -d / 2 + 0.05, w, 0.7, 0.1, I);
  P.box(0, 1.5, -d / 2 + 0.14, w, 0.04, 0.3, I);
  P.box(0, 1.54, -d / 2 + 0.25, w, 0.03, 0.02, 'metal');
  // stovepipe to ceiling
  P.cyl(0.35, 1.54, -d / 2 + 0.12, 0.08, 0.08, 1.64, 'iron', { seg: 10 });
  P.cyl(0.35, 2.3, -d / 2 + 0.12, 0.1, 0.1, 0.04, 'iron', { seg: 10 });
  // pots on top
  P.cyl(-0.42, 0.87, -0.12, 0.13, 0.12, 0.2, 'iron', { seg: 10 });
  P.cyl(0.0, 0.87, 0.14, 0.09, 0.11, 0.14, 'rust', { seg: 10 });
  P.rod(0.0, 0.98, 0.32, 0.01, 0.12, 'z', 'rust');
  P.sph(0.42, 0.95, -0.12, 0.09, 'iron', { seg: 10, scale: [1, 0.8, 1] }); // kettle
  P.rod(0.42, 1.06, -0.12, 0.008, 0.14, 'x', 'iron');
}

export function counter(P, len, rr, o = {}) {
  const d = 0.6, h = o.h ?? 0.84, C = o.mat || 'painted_green';
  P.box(0, 0, -0.03, len, 0.1, d - 0.08, 'black');
  P.box(0, 0.1, -0.01, len, h - 0.14, d - 0.04, C);
  P.box(0, h - 0.04, 0, len + 0.02, 0.04, d, o.top || 'wood_old');
  const n = Math.max(1, Math.round(len / 0.55)), dw = len / n;
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + dw * (i + 0.5);
    P.box(x, h - 0.2, d / 2 - 0.025, dw - 0.04, 0.13, 0.012, C);
    P.box(x, h - 0.15, d / 2 - 0.012, 0.06, 0.015, 0.012, 'brass');
    if (o.sinkAt != null && Math.abs(x - o.sinkAt) < dw / 2) continue;
    const open = rr() < 0.15;
    P.box(x + (open ? dw * 0.35 : 0), 0.14, d / 2 - (open ? -0.15 : 0.025), open ? 0.02 : dw - 0.04, h - 0.4, open ? dw - 0.04 : 0.012, C, { rotY: 0 });
    if (!open) P.sph(x + dw / 2 - 0.06, h - 0.38, d / 2 - 0.005, 0.012, 'brass', { seg: 6 });
  }
}

export function iceBox(P) {
  const C = 'wood_light';
  P.box(0, 0, 0, 0.85, 0.08, 0.6, C);
  P.box(0, 0.08, 0, 0.82, 1.38, 0.58, C);
  P.box(0, 1.46, 0, 0.88, 0.05, 0.64, C);
  const doors = [[-0.2, 0.92, 0.36, 0.48], [0.2, 0.92, 0.36, 0.48], [0, 0.14, 0.72, 0.7]];
  for (const [x, y, w, h] of doors) {
    P.box(x, y, 0.295, w, h, 0.02, C);
    P.box(x, y + 0.05, 0.307, w - 0.08, h - 0.1, 0.008, C);
    P.box(x + w / 2 - 0.05, y + h / 2 - 0.05, 0.315, 0.04, 0.1, 0.02, 'brass');
    P.box(x - w / 2 + 0.02, y + 0.08, 0.31, 0.02, 0.07, 0.02, 'brass'); P.box(x - w / 2 + 0.02, y + h - 0.15, 0.31, 0.02, 0.07, 0.02, 'brass');
  }
  P.box(0, 0.02, 0.32, 0.4, 0.04, 0.08, 'metal'); // drip pan
}

export function butcherTable(P) {
  const C = 'wood_old';
  P.box(0, 0.72, 0, 1.6, 0.16, 0.8, 'wood_light');
  P.box(0, 0.7, 0, 1.5, 0.02, 0.7, C);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(sx * 0.7, 0, sz * 0.32, 0.1, 0.7, 0.1, C);
  P.box(0, 0.15, 0, 1.4, 0.03, 0.62, C); // low shelf
  P.box(-0.4, 0.18, 0, 0.35, 0.18, 0.3, 'iron'); // bucket-ish
  // knives & cleaver
  P.box(0.35, 0.88, 0.1, 0.32, 0.005, 0.04, 'metal', { rotY: 0.3, cast: false });
  P.box(0.5, 0.88, 0.15, 0.12, 0.022, 0.03, 'wood_dark', { rotY: 0.3, cast: false });
  P.box(-0.1, 0.88, -0.15, 0.22, 0.008, 0.1, 'metal', { rotY: -0.5, cast: false });
  P.box(0.02, 0.88, -0.22, 0.12, 0.025, 0.03, 'wood_dark', { rotY: -0.5, cast: false });
  P.box(-0.55, 0.88, 0.2, 0.25, 0.005, 0.025, 'rust', { rotY: 1.3, cast: false });
  // knife block
  P.box(0.6, 0.88, -0.25, 0.16, 0.18, 0.1, 'wood_dark');
  for (let i = 0; i < 4; i++) P.box(0.56 + i * 0.027, 1.06, -0.25, 0.015, 0.06, 0.03, 'wood_dark');
  // side knife rail
  P.rod(0, 0.8, 0.43, 0.01, 1.2, 'x', 'iron');
}

export function potRack(P, rr) {
  // hangs from ceiling (origin at floor); rack at y 2.35
  for (const sx of [-1, 1]) { P.box(sx * 0.6, 2.4, 0, 0.012, 0.79, 0.012, 'iron'); }
  P.box(0, 2.35, 0, 1.4, 0.04, 0.5, 'iron');
  P.box(0, 2.36, 0, 1.3, 0.02, 0.4, 'black');
  for (let i = 0; i < 6; i++) {
    const x = -0.55 + i * 0.22, z = (i % 2 ? 0.18 : -0.18), l = rr.range(0.08, 0.2);
    P.box(x, 2.35 - l, z, 0.008, l, 0.008, 'iron');
    const r = rr.range(0.08, 0.14);
    if (i % 3 === 2) P.cyl(x, 2.35 - l - 0.32, z, 0.01, 0.01, 0.32, 'rust', { seg: 6 }); // ladle
    else { P.cyl(x, 2.35 - l - 0.25, z, r, r * 0.9, r * 0.9, i % 2 ? 'rust' : 'iron', { seg: 10 }); P.box(x, 2.35 - l - 0.06, z, 0.02, 0.18, 0.02, 'iron'); }
  }
}

export function toilet(P) {
  P.cyl(0, 0, 0.12, 0.13, 0.11, 0.28, 'porcelain_dirty', { seg: 12 });
  P.cyl(0, 0.28, 0.14, 0.19, 0.15, 0.12, 'porcelain_dirty', { seg: 12 });
  P.cyl(0, 0.4, 0.14, 0.2, 0.2, 0.03, 'wood_dark', { seg: 12 });   // seat
  P.cyl(0, 0.395, 0.14, 0.13, 0.13, 0.04, 'black', { seg: 10 });   // dark bowl inside
  P.box(0, 0.42, -0.06, 0.38, 0.4, 0.03, 'wood_dark', { rotX: -0.12 }); // lid up
  P.box(0, 0.2, -0.06, 0.22, 0.25, 0.14, 'porcelain_dirty');
  // high tank with pull chain
  P.box(0, 1.95, -0.1, 0.5, 0.3, 0.22, 'wood_dark');
  P.box(0, 2.24, -0.1, 0.56, 0.03, 0.26, 'wood_dark');
  for (const sx of [-1, 1]) P.box(sx * 0.18, 1.8, -0.17, 0.04, 0.15, 0.08, 'iron');
  P.cyl(0.0, 0.42, -0.06, 0.02, 0.02, 1.55, 'brass', { seg: 6 });
  P.box(0.22, 1.32, 0.0, 0.006, 0.63, 0.006, 'iron');
  P.cyl(0.22, 1.24, 0.0, 0.02, 0.015, 0.08, 'porcelain', { seg: 6 });
}

export function pedestalSink(P) {
  P.cyl(0, 0, 0, 0.12, 0.16, 0.05, 'porcelain_dirty', { seg: 12 });
  P.cyl(0, 0.05, 0, 0.07, 0.1, 0.65, 'porcelain_dirty', { seg: 12 });
  P.box(0, 0.7, 0.02, 0.55, 0.15, 0.42, 'porcelain_dirty');
  P.box(0, 0.83, 0.03, 0.42, 0.015, 0.3, 'rust', { cast: false }); // stained basin
  P.box(0, 0.85, -0.17, 0.55, 0.12, 0.04, 'porcelain_dirty');
  for (const sx of [-1, 1]) { P.cyl(sx * 0.14, 0.85, -0.12, 0.012, 0.012, 0.1, 'brass', { seg: 6 }); P.box(sx * 0.14, 0.95, -0.1, 0.06, 0.015, 0.015, 'brass'); }
  P.rod(0, 0.92, -0.07, 0.01, 0.1, 'z', 'brass');
  P.cyl(0, 0.0, -0.18, 0.02, 0.02, 0.7, 'brass', { seg: 6 });
}

export function shelfUnit(P, w, h, d, rr, o = {}) {
  const C = o.mat || 'wood_old', rows = o.rows || 5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(sx * (w / 2 - 0.025), 0, sz * (d / 2 - 0.025), 0.05, h, 0.05, C);
  for (let r = 0; r < rows; r++) {
    const y = 0.12 + r * (h - 0.2) / (rows - 1);
    P.box(0, y - 0.025, 0, w, 0.025, d, C);
    if (r === rows - 1 && o.topFree) continue;
    let x = -w / 2 + 0.07;
    while (x < w / 2 - 0.08) {
      const t = rr();
      if (o.keep && o.keep(r) && Math.abs(x) < 0.2) { x = 0.2; continue; }
      if (t < 0.12) { x += rr.range(0.08, 0.2); continue; }
      if (t < 0.55) { // jar
        const r0 = rr.range(0.04, 0.06), hh = rr.range(0.12, 0.22);
        P.cyl(x + r0, y, rr.range(-d / 4, d / 4), r0, r0, hh, M.jar(), { seg: 8, cast: false });
        P.cyl(x + r0, y + 0.01, 0, r0 * 0.85, r0 * 0.85, hh * rr.range(0.3, 0.8), rr() < 0.5 ? M.jarfill() : M.rot(), { seg: 8, cast: false });
        P.cyl(x + r0, y + hh, 0, r0 * 0.8, r0 * 0.8, 0.02, 'rust', { seg: 8, cast: false });
        x += r0 * 2 + 0.02;
      } else if (t < 0.85) { // tin can
        const r0 = rr.range(0.035, 0.05), hh = rr.range(0.08, 0.14);
        if (rr() < 0.2) P.cyl(x + r0, y + r0, 0, r0, r0, hh, 'rust', { seg: 8, rotZ: Math.PI / 2, cast: false });
        else { P.cyl(x + r0, y, rr.range(-d / 4, d / 4), r0, r0, hh, rr() < 0.5 ? 'rust' : 'metal', { seg: 8, cast: false }); }
        x += r0 * 2 + 0.015;
      } else { // box / crate
        const bw = rr.range(0.12, 0.22);
        P.box(x + bw / 2, y, 0, bw, rr.range(0.08, 0.2), d * 0.7, rr() < 0.5 ? 'wood_light' : M.label(), { cast: false, rotY: rr.range(-0.1, 0.1) });
        x += bw + 0.02;
      }
    }
  }
}

export function sack(P, x, z, rr, s = 1) {
  P.box(x, 0, z, 0.42 * s, 0.5 * s, 0.32 * s, M.sackcloth(), { rotY: rr.range(-0.5, 0.5) });
  P.box(x, 0.5 * s, z, 0.32 * s, 0.1 * s, 0.24 * s, M.sackcloth(), { rotY: rr.range(-0.5, 0.5), rotZ: rr.range(-0.2, 0.2) });
  P.box(x, 0.58 * s, z, 0.08, 0.08, 0.08, M.sackcloth());
}

export function basket(P, x, z, r = 0.22, h = 0.3, fill = 'fabric_white') {
  P.cyl(x, 0, z, r, r * 0.85, h, M.wicker(), { seg: 10, open: true });
  P.cyl(x, 0, z, r * 0.85, r * 0.85, 0.02, M.wicker(), { seg: 10 });
  P.cyl(x, h - 0.02, z, r + 0.01, r + 0.01, 0.025, M.wicker(), { seg: 10, open: true });
  if (fill) P.box(x, h - 0.12, z, r * 1.3, 0.14, r * 1.2, fill, { rotY: 0.4, cast: false });
}

export function globe(P) {
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; P.box(Math.sin(a) * 0.14, 0, Math.cos(a) * 0.14, 0.04, 0.5, 0.04, 'wood_dark', { rotY: a, rotX: Math.cos(a) * 0.25, rotZ: -Math.sin(a) * 0.25 }); }
  P.cyl(0, 0.48, 0, 0.27, 0.27, 0.04, 'wood_dark', { seg: 16 });
  P.cyl(0, 0.08, 0, 0.12, 0.12, 0.02, 'wood_dark', { seg: 10 });
  P.sph(0, 0.78, 0, 0.24, M.ocean(), { seg: 16 });
  P.mesh(new THREE.TorusGeometry(0.26, 0.008, 6, 24), 'brass', 0, 0.78, 0, 0, Math.PI / 2, 0.41);
}

export function ladder(P, h) {
  for (const sx of [-1, 1]) P.box(sx * 0.2, 0, 0, 0.04, h, 0.06, 'wood_light');
  for (let y = 0.3; y < h - 0.1; y += 0.3) P.rod(0, y, 0, 0.015, 0.38, 'x', 'wood_light');
  for (const sx of [-1, 1]) P.cyl(sx * 0.2, h - 0.04, -0.06, 0.025, 0.025, 0.04, 'brass', { seg: 6 });
}

export function desk(P, rr) {
  const C = 'wood_dark';
  for (const sx of [-1, 1]) { // pedestals with drawers
    P.box(sx * 0.55, 0, 0, 0.45, 0.72, 0.7, C);
    for (let i = 0; i < 3; i++) { P.box(sx * 0.55, 0.06 + i * 0.22, 0.355, 0.4, 0.19, 0.012, C); P.box(sx * 0.55, 0.15 + i * 0.22, 0.366, 0.08, 0.015, 0.015, 'brass'); }
  }
  P.box(0, 0.72, 0, 1.6, 0.05, 0.8, C);
  P.box(0, 0.77, 0, 1.4, 0.006, 0.6, 'fabric_green', { cast: false });
  P.box(0, 0.58, 0.32, 0.64, 0.12, 0.02, C);
  P.box(0, 0.06, -0.33, 0.64, 0.5, 0.02, C); // modesty panel
  // clutter
  for (let i = 0; i < 6; i++) P.box(rr.range(-0.6, 0.4), 0.776 + i * 0.002, rr.range(-0.2, 0.25), 0.21, 0.002, 0.297, 'paper', { rotY: rr.range(-0.6, 0.6), cast: false });
  P.cyl(0.35, 0.776, 0.12, 0.03, 0.035, 0.05, 'black', { seg: 8 }); // inkwell
  P.box(0.3, 0.83, 0.1, 0.005, 0.005, 0.18, 'bone', { rotX: 0.5, cast: false });
  P.box(-0.35, 0.776, -0.15, 0.25, 0.06, 0.18, BOOKS()[0], { rotY: 0.2 });
  P.box(-0.33, 0.836, -0.13, 0.22, 0.05, 0.16, BOOKS()[3], { rotY: -0.1 });
  P.box(0.05, 0.776, -0.25, 0.3, 0.04, 0.22, BOOKS()[4], { rotY: 0.05 }); // open ledger
  // oil lamp (light added by caller at local (0.6, 1.08, -0.2))
  P.cyl(0.6, 0.776, -0.2, 0.07, 0.08, 0.04, 'brass', { seg: 10 });
  P.cyl(0.6, 0.816, -0.2, 0.025, 0.06, 0.12, 'brass', { seg: 10 });
  P.sph(0.6, 0.98, -0.2, 0.07, 'glass_dirty', { seg: 10, cast: false });
  P.cyl(0.6, 1.02, -0.2, 0.03, 0.035, 0.16, 'glass_dirty', { seg: 8, open: true, cast: false });
}

export function oilLamp(P, x, y, z) {
  P.cyl(x, y, z, 0.06, 0.07, 0.03, 'brass', { seg: 10 });
  P.cyl(x, y + 0.03, z, 0.02, 0.05, 0.1, 'brass', { seg: 8 });
  P.sph(x, y + 0.17, z, 0.06, 'glass_dirty', { seg: 10, cast: false });
  P.cyl(x, y + 0.2, z, 0.025, 0.03, 0.14, 'glass_dirty', { seg: 8, open: true, cast: false });
}

export function candelabra(P, x, y, z, n = 5, lit = []) {
  P.cyl(x, y, z, 0.07, 0.09, 0.03, 'brass', { seg: 10 });
  P.cyl(x, y + 0.03, z, 0.015, 0.025, 0.3, 'brass', { seg: 8 });
  P.sph(x, y + 0.2, z, 0.03, 'brass', { seg: 8 });
  P.rod(x, y + 0.32, z, 0.01, 0.36, 'x', 'brass');
  const pos = [];
  for (let i = 0; i < n; i++) {
    const cx = x - 0.18 + i * 0.36 / (n - 1), cy = y + 0.32 + (i === (n >> 1) ? 0.06 : 0);
    P.cyl(cx, cy, z, 0.025, 0.02, 0.03, 'brass', { seg: 8 });
    const h = [0.12, 0.05, 0.16, 0.09, 0.03][i % 5];
    P.cyl(cx, cy + 0.03, z, 0.012, 0.014, h, 'wax', { seg: 6 });
    pos.push([cx, cy + 0.03 + h, z]);
  }
  return pos;
}

export function plateSetting(P, x, z, rr, side = 1) {
  P.cyl(x, 0, z, 0.13, 0.12, 0.014, rr() < 0.7 ? 'porcelain_dirty' : 'porcelain', { seg: 12, cast: false });
  if (rr() < 0.6) P.sph(x + rr.range(-0.03, 0.03), 0.02, z, rr.range(0.03, 0.06), M.rot(), { seg: 6, scale: [1.3, 0.5, 1] });
  P.box(x + 0.17, 0, z, 0.012, 0.004, 0.18, 'metal', { cast: false });
  P.box(x - 0.17, 0, z, 0.012, 0.004, 0.17, 'metal', { cast: false, rotY: rr.range(-0.2, 0.2) });
  if (rr() < 0.7) { const gx = x + 0.16, gz = z - side * 0.14; P.cyl(gx, 0, gz, 0.03, 0.03, 0.008, 'glass_dirty', { seg: 8, cast: false }); P.cyl(gx, 0.008, gz, 0.006, 0.006, 0.08, 'glass_dirty', { seg: 6, cast: false }); P.cyl(gx, 0.088, gz, 0.035, 0.02, 0.07, 'glass_dirty', { seg: 8, open: true, cast: false }); }
  else P.cyl(x + 0.2, 0.035, z - side * 0.16, 0.035, 0.035, 0.08, 'glass_dirty', { seg: 8, rotZ: Math.PI / 2, cast: false }); // tipped goblet
}
