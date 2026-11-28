// ============================================================================
//  Upper floor helpers: a local-frame "Kit" for building furniture from
//  primitives, plus a library of Victorian furniture pieces.
//  Local frame: origin = center of the footprint ON THE FLOOR, front = +z,
//  yaw rotates the piece (0: front faces +z, PI/2: +x, PI: -z, -PI/2: -x).
// ============================================================================
import * as THREE from 'three';

const _Y = new THREE.Vector3(0, 1, 0);
const _e = new THREE.Euler();
const _ql = new THREE.Quaternion();

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export class Kit {
  /** group: if given, meshes go into this (dynamic) group in group-local coords and colliders are skipped. */
  constructor(b, x, y, z, yaw = 0, group = null) {
    this.b = b; this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.group = group;
    this.c = Math.cos(yaw); this.s = Math.sin(yaw);
  }
  /** local -> world */
  wp(lx, ly, lz) { return [this.x + lx * this.c + lz * this.s, this.y + ly, this.z - lx * this.s + lz * this.c]; }
  /** yaw a camera needs to look along the piece's front (+local z) */
  get lookYaw() { return this.yaw + Math.PI; }
  sub(lx, ly, lz, dyaw = 0) { // child kit
    const [x, y, z] = this.group ? [lx, ly, lz] : this.wp(lx, ly, lz);
    if (this.group) { const g = new THREE.Group(); g.position.set(lx, ly, lz); g.rotation.y = dyaw; this.group.add(g); return new Kit(this.b, 0, 0, 0, 0, g); }
    return new Kit(this.b, x, y, z, this.yaw + dyaw);
  }
  _mesh(geo, mat, lx, lyc, lz, o) {
    const mesh = new THREE.Mesh(geo, this.b.m(mat));
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0);
    if (o.scale) mesh.scale.set(o.scale[0], o.scale[1], o.scale[2]);
    if (this.group) {
      mesh.position.set(lx, lyc, lz); mesh.rotation.copy(_e);
      mesh.castShadow = o.cast !== false; mesh.receiveShadow = true;
      this.group.add(mesh); return mesh;
    }
    const [wx, wy, wz] = this.wp(lx, lyc, lz);
    mesh.position.set(wx, wy, wz);
    _ql.setFromEuler(_e);
    mesh.quaternion.setFromAxisAngle(_Y, this.yaw).multiply(_ql);
    this.b.add(mesh, { collide: !!o.collide, cast: o.cast });
    return mesh;
  }
  /** box: lx,lz center, ly bottom */
  box(lx, ly, lz, w, h, d, mat, o = {}) {
    this.b.stats.boxes++;
    return this._mesh(new THREE.BoxGeometry(w, h, d), mat, lx, ly + h / 2, lz, o);
  }
  /** box by center */
  boxC(lx, lyc, lz, w, h, d, mat, o = {}) {
    this.b.stats.boxes++;
    return this._mesh(new THREE.BoxGeometry(w, h, d), mat, lx, lyc, lz, o);
  }
  /** upright cylinder, ly bottom */
  cyl(lx, ly, lz, rt, rb, h, mat, o = {}) {
    return this._mesh(new THREE.CylinderGeometry(rt, rb, h, o.seg || 10, 1, !!o.open), mat, lx, ly + h / 2, lz, o);
  }
  /** horizontal rod centered at lx,lyc,lz along local axis 'x' or 'z' */
  rod(lx, lyc, lz, r, len, axis, mat, o = {}) {
    const oo = { ...o };
    if (axis === 'x') oo.rz = Math.PI / 2; else oo.rx = Math.PI / 2;
    return this._mesh(new THREE.CylinderGeometry(r, r, len, o.seg || 8), mat, lx, lyc, lz, oo);
  }
  sph(lx, lyc, lz, r, mat, o = {}) {
    return this._mesh(new THREE.SphereGeometry(r, o.seg || 10, Math.max(6, (o.seg || 10) >> 1)), mat, lx, lyc, lz, o);
  }
  cone(lx, ly, lz, r, h, mat, o = {}) {
    return this._mesh(new THREE.ConeGeometry(r, h, o.seg || 10), mat, lx, ly + h / 2, lz, o);
  }
  /** collider from local AABB corners */
  col(x1, y1, z1, x2, y2, z2) {
    if (this.group) return;
    const pts = [this.wp(x1, y1, z1), this.wp(x2, y1, z1), this.wp(x1, y1, z2), this.wp(x2, y1, z2)];
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[2]);
    this.b.collider(Math.min(...xs), this.y + Math.min(y1, y2), Math.min(...zs), Math.max(...xs), this.y + Math.max(y1, y2), Math.max(...zs));
  }
  /** decal (only for yaw multiples of 90deg). ln = local normal 'px','nx','py','ny','pz','nz' */
  decal(lx, ly, lz, ln, kind, size = 1, o = {}) {
    if (this.group) return;
    const v = { px: [1, 0], nx: [-1, 0], pz: [0, 1], nz: [0, -1] }[ln];
    let n = ln;
    if (v) {
      const wx = v[0] * this.c + v[1] * this.s, wz = -v[0] * this.s + v[1] * this.c;
      n = Math.abs(wx) > Math.abs(wz) ? (wx > 0 ? 'px' : 'nx') : (wz > 0 ? 'pz' : 'nz');
    }
    const [x, y, z] = this.wp(lx, ly, lz);
    return this.b.decal(x, y, z, n, kind, size, o);
  }
  /** unlit decorative flame */
  flame(lx, ly, lz) { return this.cone(lx, ly, lz, 0.011, 0.04, 'flame', { seg: 6, cast: false }); }
}

export const kit = (b, x, y, z, yaw = 0) => new Kit(b, x, y, z, yaw);

// ---------------------------------------------------------------------------
//  Furniture.  Every function takes a Kit (K) and options; returns info.
// ---------------------------------------------------------------------------

/** Hollow wardrobe with a hanging rod – usable as a hide spot. Returns {pos:[x,y,z], yaw}. */
export function wardrobe(K, o = {}) {
  const W = o.w ?? 1.3, D = o.d ?? 0.72, H = o.h ?? 2.2, m = o.mat || 'wood_dark';
  const hd = D / 2;
  K.box(0, 0, 0.005, W, 0.13, D - 0.01, m);                  // plinth
  K.box(0, 0.13, 0, W - 0.08, 0.03, D - 0.08, m);            // inner floor
  K.box(0, 0, -hd + 0.015, W, H, 0.03, m);                    // back
  K.box(-W / 2 + 0.02, 0, 0, 0.04, H, D, m); K.box(W / 2 - 0.02, 0, 0, 0.04, H, D, m);
  K.box(0, H - 0.05, 0, W - 0.08, 0.05, D - 0.02, m);         // top
  K.box(0, H, 0.01, W + 0.1, 0.08, D + 0.06, m);               // cornice
  K.box(0, H + 0.08, 0, W + 0.04, 0.05, D + 0.02, m);
  K.box(0, H + 0.13, -0.05, W * 0.5, 0.12, 0.04, m);           // crest
  const dw = W / 2 - 0.05;
  for (const s of [-1, 1]) {
    const cx = s * (dw / 2 + 0.015);
    const open = o.ajar && s > 0;
    if (!open) {
      K.box(cx, 0.16, hd - 0.02, dw, H - 0.22, 0.03, m);
      K.box(cx, 0.32, hd - 0.002, dw - 0.16, 0.62, 0.012, m);
      K.box(cx, 1.08, hd - 0.002, dw - 0.16, 0.78, 0.012, m);
      K.sph(s * 0.07, 1.12, hd + 0.01, 0.02, 'brass');
    } else {
      // door swung slightly open (rotated about its outer hinge)
      const hx = W / 2 - 0.035, a = 0.5;
      K.box(hx - Math.cos(a) * dw / 2, 0.16, hd - 0.02 + Math.sin(a) * dw / 2, dw, H - 0.22, 0.03, m, { ry: a });
    }
  }
  // interior: rod + hanging coats at the sides (centre left clear for the camera)
  K.rod(0, 1.85, 0, 0.012, W - 0.1, 'x', 'brass');
  K.box(-0.42, 0.95, 0, 0.09, 0.88, 0.46, o.coat1 || 'fabric_brown');
  K.box(0.44, 1.05, 0.02, 0.08, 0.78, 0.42, o.coat2 || 'fabric_red');
  K.box(-0.3, 1.25, 0, 0.07, 0.58, 0.4, 'fabric_white');
  K.box(0.25, 0.16, -0.15, 0.12, 0.08, 0.26, 'black'); K.box(0.4, 0.16, -0.12, 0.12, 0.08, 0.26, 'black');
  for (const s of [-1, 1]) K.box(s * (W / 2 - 0.05), 0, D / 2 - 0.05, 0.08, 0.03, 0.08, m); // feet
  K.col(-W / 2 - 0.02, 0, -hd, W / 2 + 0.02, H + 0.2, hd + 0.03);
  return { pos: K.wp(0, 0, 0), yaw: K.lookYaw };
}

/** Four-poster bed with canopy and curtains. Head at local -z. */
export function fourPosterBed(K, o = {}) {
  const W = 1.7, L = 2.15, m = 'wood_dark', cloth = o.cloth || 'fabric_red';
  const hw = W / 2, hl = L / 2, PH = 2.3;
  for (const [x, z] of [[-hw, -hl], [hw, -hl], [-hw, hl], [hw, hl]]) {
    K.box(x, 0, z, 0.1, 0.5, 0.1, m);
    K.cyl(x, 0.5, z, 0.04, 0.045, PH - 0.5, m, { seg: 8 });
    K.sph(x, 0.62, z, 0.065, m); K.sph(x, 1.3, z, 0.055, m);
    K.sph(x, PH + 0.05, z, 0.05, m);
  }
  // rails
  K.box(-hw, 0.25, 0, 0.06, 0.22, L - 0.1, m); K.box(hw, 0.25, 0, 0.06, 0.22, L - 0.1, m);
  K.box(0, 0.25, hl, W - 0.1, 0.22, 0.06, m);
  // headboard
  K.box(0, 0.45, -hl, W - 0.1, 1.05, 0.05, m);
  K.box(0, 1.5, -hl, W + 0.06, 0.08, 0.08, m);
  for (const x of [-0.5, 0, 0.5]) K.box(x, 0.65, -hl + 0.03, 0.4, 0.6, 0.02, 'wood');
  // footboard
  K.box(0, 0.45, hl, W - 0.1, 0.45, 0.05, m); K.box(0, 0.9, hl, W + 0.02, 0.06, 0.08, m);
  // mattress + bedding
  K.box(0, 0.45, 0, W - 0.12, 0.24, L - 0.12, 'fabric_white');
  K.box(0, 0.69, 0.12, W - 0.04, 0.06, L - 0.36, cloth);
  K.box(-hw + 0.03, 0.32, 0.12, 0.02, 0.4, L - 0.4, cloth); K.box(hw - 0.03, 0.32, 0.12, 0.02, 0.4, L - 0.4, cloth);
  K.box(-0.4, 0.69, -hl + 0.3, 0.6, 0.14, 0.38, 'fabric_white', { rx: -0.15 });
  K.box(0.4, 0.69, -hl + 0.32, 0.6, 0.12, 0.38, 'fabric_white', { rx: -0.2, ry: 0.1 });
  K.decal(0.2, 0.755, 0.4, 'py', 'stain', 0.7, { seed: 3 });
  K.decal(-0.3, 0.755, -0.2, 'py', 'blood', 0.35, { seed: 5 });
  // canopy frame + top + valance
  K.box(-hw, PH - 0.08, 0, 0.06, 0.08, L, m); K.box(hw, PH - 0.08, 0, 0.06, 0.08, L, m);
  K.box(0, PH - 0.08, -hl, W, 0.08, 0.06, m); K.box(0, PH - 0.08, hl, W, 0.08, 0.06, m);
  K.box(0, PH - 0.03, 0, W - 0.06, 0.02, L - 0.06, cloth);
  K.box(0, PH - 0.3, hl + 0.04, W + 0.06, 0.24, 0.015, cloth); K.box(-hw - 0.04, PH - 0.3, 0, 0.015, 0.24, L, cloth);
  K.box(hw + 0.04, PH - 0.3, 0.2, 0.015, 0.24, L - 0.4, cloth); // torn short valance on one side
  // gathered curtains at the four posts
  K.box(-hw - 0.05, 0.25, -hl + 0.2, 0.05, PH - 0.32, 0.35, cloth);
  K.box(hw + 0.05, 0.25, -hl + 0.2, 0.05, PH - 0.32, 0.35, cloth);
  K.box(-hw - 0.05, 0.35, hl - 0.18, 0.05, PH - 0.42, 0.3, cloth);
  K.box(hw + 0.05, 1.2, hl - 0.15, 0.05, PH - 1.27, 0.26, cloth, { rz: 0.03 }); // torn
  K.box(hw - 0.2, 0.25, hl + 0.06, 0.4, PH - 0.32, 0.05, cloth);
  K.col(-hw - 0.08, 0, -hl - 0.06, hw + 0.08, 1.2, hl + 0.08);
}

/** Wrought iron bed. Head at local -z. */
export function ironBed(K, o = {}) {
  const W = 1.3, L = 2.0, hw = W / 2, hl = L / 2, im = 'iron';
  for (const [x, z, h] of [[-hw, -hl, 1.3], [hw, -hl, 1.3], [-hw, hl, 0.95], [hw, hl, 0.95]]) {
    K.cyl(x, 0, z, 0.025, 0.025, h, im, { seg: 8 }); K.sph(x, h + 0.02, z, 0.04, 'brass');
  }
  for (const [z, h] of [[-hl, 1.3], [hl, 0.95]]) {
    K.rod(0, h - 0.06, z, 0.018, W, 'x', im); K.rod(0, 0.5, z, 0.018, W, 'x', im);
    for (let x = -hw + 0.13; x < hw - 0.05; x += 0.13) K.cyl(x, 0.5, z, 0.009, 0.009, h - 0.56, im, { seg: 6 });
    K.cyl(0, h - 0.3, z, 0.12, 0.12, 0.02, 'brass', { rx: Math.PI / 2, seg: 12 });
  }
  K.rod(-hw, 0.36, 0, 0.02, L, 'z', im); K.rod(hw, 0.36, 0, 0.02, L, 'z', im);
  K.box(0, 0.36, 0, W - 0.06, 0.2, L - 0.06, 'fabric_white');
  K.decal(0.1, 0.565, 0.2, 'py', 'stain', 0.8, { seed: 11 });
  K.decal(-0.2, 0.565, -0.3, 'py', 'mold', 0.5, { seed: 12 });
  K.box(0.15, 0.56, 0.35, W - 0.3, 0.04, 0.9, o.sheet || 'fabric_blue', { ry: 0.12 });
  K.box(hw + 0.02, 0.1, 0.3, 0.03, 0.48, 0.8, o.sheet || 'fabric_blue', { rz: -0.1 });
  K.box(0, 0.56, -hl + 0.28, 0.6, 0.12, 0.35, 'fabric_white');
  K.col(-hw - 0.04, 0, -hl - 0.04, hw + 0.04, 1.0, hl + 0.04);
}

/** Small child's bed. Head at -z. */
export function smallBed(K, o = {}) {
  const W = 0.9, L = 1.75, hw = W / 2, hl = L / 2, m = o.mat || 'painted_white', cloth = o.cloth || 'fabric_blue';
  for (const [x, z, h] of [[-hw, -hl, 1.0], [hw, -hl, 1.0], [-hw, hl, 0.75], [hw, hl, 0.75]]) {
    K.box(x, 0, z, 0.06, h, 0.06, m); K.sph(x, h + 0.03, z, 0.035, m);
  }
  K.box(0, 0.5, -hl, W - 0.06, 0.42, 0.04, m); K.box(0, 0.45, hl, W - 0.06, 0.24, 0.04, m);
  for (let x = -hw + 0.15; x < hw - 0.1; x += 0.15) K.box(x, 0.5, hl, 0.03, 0.25, 0.03, m);
  K.box(-hw, 0.2, 0, 0.04, 0.14, L - 0.06, m); K.box(hw, 0.2, 0, 0.04, 0.14, L - 0.06, m);
  K.box(0, 0.24, 0, W - 0.08, 0.16, L - 0.08, 'fabric_white');
  K.box(0, 0.4, 0.15, W - 0.04, 0.04, L - 0.45, cloth);
  K.box(0, 0.4, -hl + 0.2, 0.5, 0.1, 0.25, 'fabric_white');
  if (o.teddy) { K.sph(0.15, 0.55, -hl + 0.35, 0.09, 'fabric_brown'); K.sph(0.15, 0.7, -hl + 0.36, 0.06, 'fabric_brown'); K.sph(0.1, 0.75, -hl + 0.36, 0.022, 'fabric_brown'); K.sph(0.2, 0.75, -hl + 0.36, 0.022, 'fabric_brown'); }
  K.col(-hw - 0.03, 0, -hl - 0.03, hw + 0.03, 0.8, hl + 0.03);
}

/** Baby crib with slats. Long axis = local x. */
export function crib(K, o = {}) {
  const W = 1.3, D = 0.72, H = 1.0, m = o.mat || 'wood_light';
  for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) {
    K.box(x, 0, z, 0.05, H, 0.05, m); K.sph(x, H + 0.03, z, 0.03, m);
  }
  for (const z of [-D / 2, D / 2]) {
    K.box(0, 0.3, z, W, 0.04, 0.035, m); K.box(0, H - 0.06, z, W, 0.05, 0.04, m);
    for (let x = -W / 2 + 0.1; x < W / 2 - 0.05; x += 0.1) {
      if (o.broken && z > 0 && Math.abs(x - 0.2) < 0.06) continue;
      K.box(x, 0.34, z, 0.022, H - 0.4, 0.022, m);
    }
  }
  for (const x of [-W / 2, W / 2]) { K.box(x, 0.3, 0, 0.035, 0.04, D, m); K.box(x, H - 0.06, 0, 0.04, 0.05, D, m); for (let z = -D / 2 + 0.1; z < D / 2 - 0.05; z += 0.1) K.box(x, 0.34, z, 0.022, H - 0.4, 0.022, m); }
  K.box(0, 0.3, 0, W - 0.06, 0.1, D - 0.06, 'fabric_white');
  K.box(0.2, 0.4, 0, 0.6, 0.03, D - 0.12, o.blanket || 'fabric_pink', { ry: 0.08 });
  K.decal(-0.3, 0.405, 0, 'py', 'stain', 0.35, { seed: 21 });
  if (o.doll) { K.sph(-0.35, 0.47, 0.05, 0.06, 'porcelain_dirty'); K.box(-0.35, 0.4, -0.1, 0.1, 0.06, 0.16, 'fabric_white'); }
  K.col(-W / 2 - 0.03, 0, -D / 2 - 0.03, W / 2 + 0.03, H, D / 2 + 0.03);
}

/** Chest of drawers. */
export function dresser(K, o = {}) {
  const W = o.w ?? 1.3, H = o.h ?? 1.0, D = o.d ?? 0.5, m = o.mat || 'wood_dark', rows = o.rows ?? 4;
  for (const [x, z] of [[-W / 2 + 0.05, -D / 2 + 0.05], [W / 2 - 0.05, -D / 2 + 0.05], [-W / 2 + 0.05, D / 2 - 0.05], [W / 2 - 0.05, D / 2 - 0.05]]) K.box(x, 0, z, 0.06, 0.1, 0.06, m);
  K.box(0, 0.1, 0, W, H - 0.13, D, m);
  K.box(0, H - 0.03, 0.01, W + 0.05, 0.04, D + 0.04, o.top || m);
  const dh = (H - 0.2) / rows;
  for (let i = 0; i < rows; i++) {
    const y = 0.14 + i * dh, open = o.openRow === i;
    const z = D / 2 + (open ? 0.2 : 0.005);
    K.box(0, y, z, W - 0.1, dh - 0.04, 0.025, m);
    if (open) { K.box(0, y, D / 2 + 0.2 - 0.22, W - 0.14, dh - 0.08, 0.4, m); K.box(0.1, y + dh - 0.12, D / 2, 0.3, 0.03, 0.2, 'fabric_white', { ry: 0.3 }); }
    for (const x of [-W * 0.25, W * 0.25]) K.box(x, y + dh / 2 - 0.03, z + 0.02, 0.08, 0.02, 0.02, 'brass');
  }
  if (o.backboard) { K.box(0, H, -D / 2 + 0.02, W, 0.25, 0.03, m); }
  K.col(-W / 2, 0, -D / 2, W / 2, H, D / 2 + 0.02);
}

/** Vanity table with mirror and stool. */
export function vanity(K, o = {}) {
  const W = 1.2, D = 0.5, m = 'wood_dark';
  for (const x of [-W / 2 + 0.05, W / 2 - 0.05]) for (const z of [-D / 2 + 0.05, D / 2 - 0.05]) K.cyl(x, 0, z, 0.025, 0.018, 0.7, m, { seg: 8 });
  K.box(0, 0.6, 0, W, 0.12, D, m); K.box(0, 0.72, 0.01, W + 0.04, 0.03, D + 0.04, 'marble');
  for (const x of [-0.35, 0.35]) { K.box(x, 0.62, D / 2 + 0.005, 0.4, 0.08, 0.02, m); K.sph(x, 0.66, D / 2 + 0.02, 0.012, 'brass'); }
  // mirror
  K.box(0, 0.75, -D / 2 + 0.06, 0.05, 0.5, 0.04, m, {}); K.box(-0.4, 0.75, -D / 2 + 0.06, 0.04, 0.5, 0.04, m); K.box(0.4, 0.75, -D / 2 + 0.06, 0.04, 0.5, 0.04, m);
  K.box(0, 1.2, -D / 2 + 0.06, 0.8, 0.85, 0.05, m);
  K.box(0, 1.25, -D / 2 + 0.09, 0.68, 0.75, 0.01, 'mirror');
  K.box(0.05, 1.5, -D / 2 + 0.096, 0.005, 0.5, 0.004, 'black', { rz: 0.6 });
  K.box(0.1, 1.4, -D / 2 + 0.096, 0.005, 0.35, 0.004, 'black', { rz: -0.9 });
  K.decal(-0.15, 1.45, -D / 2 + 0.097, 'pz', 'hand', 0.22, { seed: 31 });
  K.sph(0, 2.08, -D / 2 + 0.06, 0.06, m, { scale: [2, 0.6, 0.5] });
  // items
  K.cyl(-0.4, 0.75, 0.05, 0.03, 0.035, 0.12, 'glass_dirty', { seg: 8 }); K.cyl(-0.4, 0.87, 0.05, 0.01, 0.01, 0.03, 'brass', { seg: 6 });
  K.cyl(-0.3, 0.75, 0.1, 0.02, 0.025, 0.08, 'glass_dirty', { seg: 8 });
  K.box(0.3, 0.75, 0.08, 0.06, 0.02, 0.18, 'brass', { ry: 0.4 }); K.box(0.42, 0.75, 0.0, 0.08, 0.02, 0.14, 'bone', { ry: -0.3 });
  K.box(0.15, 0.75, 0.12, 0.12, 0.04, 0.08, 'wood', { ry: 0.2 });
  K.col(-W / 2, 0, -D / 2, W / 2, 2.1, D / 2);
  // stool (separate)
  const S = K.sub(0.05, 0, D / 2 + 0.35, 0.2);
  for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) S.cyl(x, 0, z, 0.015, 0.02, 0.42, m, { seg: 6 });
  S.cyl(0, 0.42, 0, 0.21, 0.2, 0.07, 'fabric_red', { seg: 12 });
  S.col(-0.2, 0, -0.2, 0.2, 0.49, 0.2);
}

/** Writing desk. */
export function desk(K, o = {}) {
  const W = o.w ?? 1.2, D = o.d ?? 0.6, m = o.mat || 'wood';
  K.box(0, 0.74, 0, W, 0.04, D, m);
  K.box(-W / 2 + 0.22, 0.05, 0, 0.42, 0.69, D - 0.04, m);
  for (let i = 0; i < 3; i++) { K.box(-W / 2 + 0.22, 0.1 + i * 0.21, D / 2 - 0.01, 0.38, 0.18, 0.02, m); K.sph(-W / 2 + 0.22, 0.19 + i * 0.21, D / 2 + 0.01, 0.012, 'brass'); }
  for (const z of [-D / 2 + 0.04, D / 2 - 0.04]) K.box(W / 2 - 0.04, 0, z, 0.05, 0.74, 0.05, m);
  K.box(-W / 2 + 0.22, 0, 0, 0.44, 0.05, D, m);
  K.box(0, 0.78, -D / 2 + 0.1, W, 0.3, 0.18, m); // hutch
  for (let i = 0; i < 4; i++) K.box(-W / 2 + 0.15 + i * (W - 0.3) / 3, 0.8, -D / 2 + 0.19, 0.02, 0.26, 0.02, m);
  // clutter
  K.box(0.1, 0.78, 0.1, 0.32, 0.005, 0.24, 'paper', { ry: 0.2 }); K.box(0.15, 0.785, 0.14, 0.28, 0.005, 0.2, 'paper', { ry: -0.15 });
  K.cyl(-0.15, 0.78, 0.12, 0.03, 0.03, 0.06, 'black', { seg: 8 }); K.box(-0.08, 0.79, 0.08, 0.008, 0.008, 0.15, 'black', { ry: 0.5 });
  K.box(0.38, 0.78, 0.05, 0.16, 0.05, 0.22, 'fabric_brown', { ry: 0.1 }); // book
  K.col(-W / 2, 0, -D / 2, W / 2, 1.08, D / 2);
}

/** Simple side chair (front = +z, seat faces +z). */
export function chair(K, o = {}) {
  const m = o.mat || 'wood_dark', S = 0.44;
  for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) K.box(x, 0, z, 0.04, 0.45, 0.04, m);
  K.box(0, 0.45, 0, S, 0.05, S, o.seat || 'fabric_green');
  for (const x of [-0.19, 0.19]) K.box(x, 0.45, -0.2, 0.04, 0.52, 0.04, m);
  K.box(0, 0.93, -0.2, S, 0.07, 0.04, m);
  for (const x of [-0.08, 0, 0.08]) K.box(x, 0.5, -0.2, 0.025, 0.43, 0.02, m);
  K.box(0, 0.15, 0, 0.38, 0.03, 0.03, m);
  if (!o.noCol) K.col(-0.22, 0, -0.22, 0.22, 0.95, 0.22);
}

/** Rocking chair built into any kit (works in group mode for animation). Front = +z. */
export function rockingChair(K, o = {}) {
  const m = o.mat || 'wood_dark';
  for (const x of [-0.24, 0.24]) {
    K.box(x, 0.02, 0.0, 0.04, 0.04, 0.5, m);
    K.box(x, 0.05, 0.36, 0.04, 0.04, 0.26, m, { rx: 0.35 });
    K.box(x, 0.05, -0.36, 0.04, 0.04, 0.26, m, { rx: -0.35 });
    K.box(x, 0.04, 0.18, 0.035, 0.42, 0.035, m); K.box(x, 0.04, -0.18, 0.035, 0.42, 0.035, m);
    K.box(x, 0.46, -0.22, 0.04, 0.62, 0.04, m, { rx: -0.12 });
    K.box(x, 0.62, 0.0, 0.05, 0.03, 0.4, m); K.box(x, 0.46, 0.17, 0.03, 0.17, 0.03, m);
  }
  K.box(0, 0.44, 0, 0.5, 0.04, 0.42, m);
  K.box(0, 0.48, 0, 0.42, 0.04, 0.36, o.cushion || 'fabric_red');
  for (const x of [-0.14, -0.07, 0, 0.07, 0.14]) K.box(x, 0.5, -0.25, 0.025, 0.55, 0.015, m, { rx: -0.12 });
  K.box(0, 1.03, -0.3, 0.52, 0.07, 0.04, m, { rx: -0.12 });
  if (o.shawl) K.box(0.05, 0.75, -0.26, 0.45, 0.4, 0.02, o.shawl, { rx: -0.12 });
}

/** Steamer trunk. Front = +z. */
export function trunk(K, o = {}) {
  const W = o.w ?? 0.95, D = o.d ?? 0.55, H = o.h ?? 0.5, m = o.mat || 'wood_old';
  K.box(0, 0, 0, W, H, D, m);
  if (o.open) {
    K.box(0, H, -D / 2 - 0.02, W, D * 0.9, 0.06, m, { rx: -0.25 });
    K.box(0, H - 0.08, 0, W - 0.1, 0.05, D - 0.1, o.inside || 'fabric_white');
  } else {
    K.cyl(0, H - 0.1, 0, D / 2, D / 2, W, m, { rz: Math.PI / 2, seg: 10, scale: [1, 1, 0.45] });
  }
  for (const x of [-W / 2 + 0.15, W / 2 - 0.15]) K.box(x, -0.001, 0, 0.05, H + 0.01, D + 0.02, 'iron');
  K.box(0, 0.06, 0, W + 0.02, 0.04, D + 0.02, 'iron');
  K.box(0, H - 0.14, D / 2 + 0.012, 0.1, 0.12, 0.02, 'brass');
  for (const x of [-W / 2 - 0.01, W / 2 + 0.01]) K.box(x, H * 0.55, 0, 0.02, 0.04, 0.16, 'black');
  K.col(-W / 2, 0, -D / 2, W / 2, H + (o.open ? 0.3 : 0.15), D / 2);
}

export function rug(K, w, d, mat = 'carpet_red', o = {}) {
  K.box(0, 0.004, 0, w, 0.008, d, mat, { cast: false });
  K.box(0, 0.002, 0, w + 0.1, 0.006, d + 0.1, o.border || 'fabric_brown', { cast: false });
  if (o.stain !== false) K.decal(w * 0.15, 0.0125, -d * 0.1, 'py', 'stain', Math.min(w, d) * 0.5, { seed: o.seed || 7 });
}

/** Fireplace on a wall. Origin = wall face (local z=0), protrudes toward +z. */
export function fireplace(K, o = {}) {
  const BW = o.w ?? 2.0, BD = 0.5, H = o.h ?? 3.2;
  K.box(0, 0, BD / 2, BW, H, BD, o.breast || 'brick_dark');
  // surround
  K.box(0, 0, BD + 0.02, 1.5, 1.15, 0.04, 'marble_dark');
  K.box(0, 0.0, BD + 0.045, 0.8, 0.75, 0.01, 'black');
  K.box(0, 0.0, BD - 0.2, 0.8, 0.75, 0.4, 'black', { cast: false });
  K.box(0, 1.15, BD + 0.08, 1.75, 0.06, 0.2, 'wood_dark'); // mantel shelf
  K.box(0, 1.05, BD + 0.06, 1.6, 0.1, 0.1, 'wood_dark');
  for (const x of [-0.65, 0.65]) K.box(x, 0, BD + 0.05, 0.14, 1.05, 0.08, 'wood_dark');
  K.box(0, 0, BD + 0.3, 1.8, 0.05, 0.6, 'stone_dark'); // hearth
  for (const x of [-0.25, 0.25]) { K.box(x, 0.05, BD + 0.05, 0.03, 0.25, 0.3, 'iron'); K.sph(x, 0.32, BD + 0.18, 0.03, 'brass'); }
  K.box(0, 0.05, BD - 0.05, 0.5, 0.03, 0.3, 'dirt', { cast: false }); // ash
  K.box(0.05, 0.08, BD - 0.05, 0.4, 0.06, 0.07, 'wood_old', { ry: 0.3 }); K.box(-0.05, 0.08, BD - 0.1, 0.35, 0.06, 0.07, 'black', { ry: -0.4 });
  // overmantel mirror
  K.box(0, 1.5, BD + 0.01, 1.1, 1.0, 0.04, 'wood_dark'); K.box(0, 1.58, BD + 0.035, 0.94, 0.84, 0.01, 'mirror');
  K.decal(0, 1.9, BD + 0.042, 'pz', 'writing', 0.6, { seed: 41 });
  // fire irons
  K.cyl(0.85, 0.05, BD + 0.25, 0.08, 0.08, 0.02, 'iron'); K.cyl(0.85, 0.05, BD + 0.25, 0.012, 0.012, 0.7, 'iron', { seg: 6 });
  K.decal(-0.3, 0.051 + 0.005, BD + 0.45, 'py', 'stain', 0.5, { seed: 42 });
  K.col(-BW / 2, 0, 0, BW / 2, H, BD + 0.1);
  K.col(-0.9, 0, BD, 0.9, 0.05, BD + 0.6);
}

export function bench(K, o = {}) {
  const W = o.w ?? 1.5, m = 'wood_dark';
  for (const x of [-W / 2 + 0.06, W / 2 - 0.06]) for (const z of [-0.17, 0.17]) K.cyl(x, 0, z, 0.025, 0.02, 0.42, m, { seg: 8 });
  K.box(0, 0.42, 0, W, 0.05, 0.42, m); K.box(0, 0.47, 0.01, W - 0.1, 0.06, 0.38, o.cushion || 'fabric_green');
  K.box(0, 0.45, -0.2, W, 0.5, 0.04, m); K.box(0, 0.95, -0.2, W + 0.06, 0.05, 0.06, m);
  for (const x of [-W / 2, W / 2]) K.box(x, 0.42, 0, 0.05, 0.25, 0.42, m);
  K.col(-W / 2, 0, -0.23, W / 2, 1.0, 0.22);
}

export function plantStand(K, o = {}) {
  K.cyl(0, 0, 0, 0.18, 0.2, 0.03, 'wood_dark');
  K.cyl(0, 0.03, 0, 0.03, 0.04, 0.9, 'wood_dark', { seg: 8 });
  K.cyl(0, 0.93, 0, 0.17, 0.15, 0.03, 'wood_dark');
  K.cyl(0, 0.96, 0, 0.13, 0.09, 0.2, 'stone_dark');
  K.cyl(0, 1.15, 0, 0.11, 0.11, 0.01, 'dirt');
  for (let i = 0; i < 6; i++) { const a = i * 1.05; K.box(Math.cos(a) * 0.05, 1.12, Math.sin(a) * 0.05, 0.012, 0.35 - i * 0.03, 0.012, 'leaves_dead', { rx: Math.sin(a) * 0.5, rz: Math.cos(a) * 0.6 }); }
  K.box(0.15, 0.002, 0.1, 0.06, 0.004, 0.1, 'leaves_dead', { ry: 0.6 });
  K.col(-0.2, 0, -0.2, 0.2, 1.2, 0.2);
}

export function sideTable(K, o = {}) {
  const W = o.w ?? 0.7, D = o.d ?? 0.4, H = o.h ?? 0.78, m = o.mat || 'wood_dark';
  for (const x of [-W / 2 + 0.04, W / 2 - 0.04]) for (const z of [-D / 2 + 0.04, D / 2 - 0.04]) K.cyl(x, 0, z, 0.02, 0.014, H - 0.03, m, { seg: 6 });
  K.box(0, H - 0.14, 0, W - 0.04, 0.11, D - 0.04, m); K.box(0, H - 0.03, 0, W, 0.03, D, o.top || m);
  K.box(0, 0.15, 0, W - 0.1, 0.02, D - 0.1, m);
  K.sph(0, H - 0.085, D / 2 - 0.01, 0.012, 'brass');
  K.col(-W / 2, 0, -D / 2, W / 2, H, D / 2);
  return H;
}

/** Open shelf unit. Front = +z. Returns shelf heights. */
export function shelves(K, o = {}) {
  const W = o.w ?? 1.6, D = o.d ?? 0.42, H = o.h ?? 2.1, n = o.levels ?? 5, m = o.mat || 'wood_old';
  K.box(-W / 2 + 0.02, 0, 0, 0.04, H, D, m); K.box(W / 2 - 0.02, 0, 0, 0.04, H, D, m);
  K.box(0, 0, -D / 2 + 0.01, W, H, 0.02, m);
  const ys = [];
  for (let i = 0; i < n; i++) { const y = 0.05 + i * (H - 0.1) / (n - 1); K.box(0, y, 0, W - 0.08, 0.03, D - 0.02, m, i === 2 && o.sag ? { rz: 0.04 } : {}); ys.push(y + 0.03); }
  K.col(-W / 2, 0, -D / 2, W / 2, H, D / 2);
  return ys;
}

/** Clutter on a shelf at height y: boxes, jars, books. */
export function shelfClutter(K, y, W, D, r) {
  let x = -W / 2 + 0.1;
  while (x < W / 2 - 0.15) {
    const t = r(), w = 0.08 + r() * 0.25;
    if (x + w > W / 2 - 0.08) break;
    if (t < 0.35) K.box(x + w / 2, y, (r() - 0.5) * 0.08, w, 0.12 + r() * 0.2, D * (0.5 + r() * 0.4), r() < 0.5 ? 'paper' : 'wood_old', { ry: (r() - 0.5) * 0.2 });
    else if (t < 0.6) { const rr = 0.03 + r() * 0.04; K.cyl(x + rr, y, (r() - 0.5) * 0.1, rr, rr, 0.08 + r() * 0.14, r() < 0.5 ? 'glass_dirty' : 'porcelain_dirty', { seg: 8 }); }
    else if (t < 0.85) { for (let i = 0; i < 4; i++) K.box(x + i * 0.045 + 0.02, y, 0, 0.035, 0.18 + r() * 0.06, D * 0.7, ['fabric_red', 'fabric_brown', 'fabric_green', 'fabric_blue'][(i + (r() * 4 | 0)) % 4], { rz: i === 3 ? 0.25 : 0 }); }
    x += w + 0.04;
  }
}

/** Stack of cardboard / wooden boxes. */
export function boxStack(K, r, o = {}) {
  const n = o.n ?? 3; let y = 0, W = o.w ?? 0.6, D = o.d ?? 0.5;
  for (let i = 0; i < n; i++) {
    const w = W * (0.75 + r() * 0.25), d = D * (0.75 + r() * 0.25), h = 0.3 + r() * 0.25;
    const mat = r() < 0.6 ? 'paper' : 'wood_old';
    K.box((r() - 0.5) * 0.08, y, (r() - 0.5) * 0.08, w, h, d, mat, { ry: (r() - 0.5) * 0.3 });
    if (mat === 'paper') K.box(0, y + h - 0.004, 0, w * 0.15, 0.008, d + 0.004, 'fabric_brown', { ry: 0 });
    y += h;
  }
  if (o.collide !== false) K.col(-W / 2, 0, -D / 2, W / 2, y, D / 2);
  return y;
}

/** Furniture-shaped lump draped with a white sheet. */
export function sheetCovered(K, w, h, d, o = {}) {
  K.box(0, 0, 0, w * 0.92, h * 0.92, d * 0.92, o.under || 'wood_dark');
  K.box(0, h * 0.9, 0, w, h * 0.1, d, 'fabric_white');
  K.box(0, 0.02, d / 2, w, h * 0.9, 0.02, 'fabric_white', { rx: -0.04 });
  K.box(0, 0.02, -d / 2, w, h * 0.9, 0.02, 'fabric_white', { rx: 0.04 });
  K.box(-w / 2, 0.02, 0, 0.02, h * 0.9, d, 'fabric_white', { rz: 0.04 });
  K.box(w / 2, 0.02, 0, 0.02, h * 0.9, d, 'fabric_white', { rz: -0.04 });
  if (o.bump) K.sph(o.bump[0], h, o.bump[1], o.bump[2], 'fabric_white', { scale: [1.4, 0.6, 1.0] });
  K.box(w * 0.4, 0.001, d / 2 + 0.15, 0.4, 0.01, 0.3, 'fabric_white', { ry: 0.3, cast: false });
  K.col(-w / 2, 0, -d / 2, w / 2, h + 0.05, d / 2);
}

/** Dress form / mannequin torso on a tripod. */
export function dressForm(K, o = {}) {
  const m = o.mat || 'fabric_white';
  for (let i = 0; i < 3; i++) { const a = i * 2.094; K.box(Math.sin(a) * 0.15, 0.02, Math.cos(a) * 0.15, 0.03, 0.03, 0.32, 'wood_dark', { ry: a }); }
  K.cyl(0, 0, 0, 0.03, 0.04, 0.05, 'wood_dark');
  K.cyl(0, 0.05, 0, 0.015, 0.015, 0.85, 'brass', { seg: 6 });
  K.sph(0, 1.0, 0, 0.17, m, { scale: [1.15, 0.9, 0.8] });       // hips
  K.cyl(0, 1.08, 0, 0.17, 0.15, 0.3, m, { seg: 12, scale: [1.1, 1, 0.75] }); // waist
  K.sph(0, 1.42, 0, 0.19, m, { scale: [1.15, 0.8, 0.75] });     // chest
  K.cyl(0, 1.52, 0, 0.045, 0.06, 0.12, m, { seg: 8 });
  K.sph(0, 1.66, 0, 0.035, 'wood_dark');
  if (o.dress) { K.cyl(0, 0.35, 0, 0.18, 0.36, 0.72, o.dress, { seg: 12, open: true }); }
  if (o.torn) K.box(0.08, 1.2, 0.13, 0.12, 0.3, 0.01, 'black', { rz: 0.4 });
  K.col(-0.2, 0, -0.2, 0.2, 1.7, 0.2);
}

/** Rocking horse. Front = +z (head). */
export function rockingHorse(K, o = {}) {
  const s = o.scale ?? 1, m = o.mat || 'painted_white';
  for (const x of [-0.16 * s, 0.16 * s]) {
    K.box(x, 0.03 * s, 0, 0.04 * s, 0.05 * s, 0.7 * s, 'wood_dark');
    K.box(x, 0.06 * s, 0.42 * s, 0.04 * s, 0.05 * s, 0.22 * s, 'wood_dark', { rx: 0.5 });
    K.box(x, 0.06 * s, -0.42 * s, 0.04 * s, 0.05 * s, 0.22 * s, 'wood_dark', { rx: -0.5 });
    for (const z of [-0.22 * s, 0.22 * s]) K.box(x * 0.7, 0.06 * s, z, 0.05 * s, 0.4 * s, 0.05 * s, m, { rz: x > 0 ? 0.15 : -0.15 });
  }
  K.box(0, 0.45 * s, 0, 0.2 * s, 0.2 * s, 0.6 * s, m);
  K.box(0, 0.58 * s, 0.32 * s, 0.13 * s, 0.32 * s, 0.13 * s, m, { rx: 0.4 });
  K.box(0, 0.8 * s, 0.42 * s, 0.12 * s, 0.13 * s, 0.25 * s, m, { rx: 0.2 });
  K.box(0, 0.78 * s, 0.3 * s, 0.03 * s, 0.22 * s, 0.2 * s, 'fabric_brown', { rx: 0.4 });
  K.box(0, 0.65 * s, -0.05 * s, 0.22 * s, 0.03 * s, 0.22 * s, 'fabric_red');
  K.box(0, 0.38 * s, -0.34 * s, 0.03 * s, 0.25 * s, 0.05 * s, 'fabric_brown', { rx: -0.4 });
  for (const x of [-0.05 * s, 0.05 * s]) { K.sph(x, 0.86 * s, 0.48 * s, 0.015 * s, 'black'); K.box(x, 0.9 * s, 0.36 * s, 0.02 * s, 0.06 * s, 0.02 * s, m); }
  K.col(-0.2 * s, 0, -0.5 * s, 0.2 * s, 0.9 * s, 0.5 * s);
}

/** Dollhouse on a low table. Front = +z (open front). */
export function dollhouse(K, o = {}) {
  sideTable(K, { w: 0.9, d: 0.5, h: 0.55, mat: 'wood' });
  const y = 0.55;
  K.box(0, y, -0.02, 0.8, 0.6, 0.02, 'wallpaper_pink');
  K.box(-0.4, y, 0.0, 0.02, 0.6, 0.42, 'painted_white'); K.box(0.4, y, 0.0, 0.02, 0.6, 0.42, 'painted_white');
  K.box(0, y, 0, 0.8, 0.02, 0.42, 'wood_light'); K.box(0, y + 0.3, 0, 0.78, 0.02, 0.42, 'wood_light');
  K.box(0, y, -0.2, 0.8, 0.62, 0.02, 'painted_white');
  K.box(0.0, y + 0.3, 0.0, 0.02, 0.3, 0.4, 'painted_white');
  K.box(-0.22, y + 0.66, 0, 0.5, 0.02, 0.48, 'painted_black', { rz: 0.6 });
  K.box(0.22, y + 0.66, 0, 0.5, 0.02, 0.48, 'painted_black', { rz: -0.6 });
  K.box(0, y + 0.6, -0.19, 0.78, 0.2, 0.02, 'painted_white');
  // tiny furniture + dolls
  K.box(-0.2, y + 0.02, 0.0, 0.18, 0.06, 0.1, 'fabric_red'); K.box(0.2, y + 0.32, -0.05, 0.16, 0.04, 0.24, 'fabric_white');
  K.box(0.2, y + 0.02, -0.05, 0.12, 0.1, 0.08, 'wood_dark');
  K.sph(-0.25, y + 0.38, 0.05, 0.025, 'porcelain_dirty'); K.box(-0.25, y + 0.32, 0.05, 0.04, 0.05, 0.03, 'fabric_blue');
  K.sph(0.28, y + 0.08, 0.12, 0.022, 'porcelain_dirty'); K.box(0.28, y + 0.02, 0.12, 0.035, 0.05, 0.03, 'fabric_red', { rz: 1.4 });
  K.decal(-0.15, y + 0.15, -0.007, 'pz', 'blood', 0.12, { seed: 51 });
}

export function toyChest(K, o = {}) {
  const W = 0.8, D = 0.45, H = 0.45, m = o.mat || 'painted_green';
  K.box(0, 0, 0, W, H, D, m);
  K.box(0, H, -D / 2 - 0.02, W, D, 0.03, m, { rx: -0.3 });
  K.box(0, H - 0.05, 0, W - 0.06, 0.04, D - 0.06, 'black');
  K.sph(-0.15, H + 0.0, 0.0, 0.08, 'fabric_brown'); K.sph(-0.15, H + 0.1, 0.0, 0.055, 'fabric_brown');
  K.box(0.15, H - 0.02, 0.05, 0.12, 0.12, 0.12, 'fabric_red', { ry: 0.4 });
  K.cyl(0.25, H - 0.02, -0.08, 0.06, 0.06, 0.1, 'painted_white', { seg: 10 });
  K.col(-W / 2, 0, -D / 2, W / 2, H + 0.3, D / 2);
}

export function toyBlocks(K, r, n = 10) {
  const mats = ['fabric_red', 'fabric_blue', 'painted_green', 'wood_light', 'painted_white'];
  for (let i = 0; i < n; i++) {
    const s = 0.06;
    K.box((r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.6, s, s, s, mats[i % mats.length], { ry: r() * 3 });
  }
  // a small tower
  for (let i = 0; i < 4; i++) K.box(0.05, i * 0.06, 0.05, 0.06, 0.06, 0.06, mats[(i + 2) % mats.length], { ry: i * 0.3 });
}

export function woodenToys(K, r) {
  // toy train
  for (let i = 0; i < 3; i++) {
    K.box(i * 0.18, 0.025, 0, 0.15, 0.08, 0.08, i === 0 ? 'fabric_red' : 'wood_light');
    for (const x of [-0.04, 0.04]) for (const z of [-0.045, 0.045]) K.rod(i * 0.18 + x, 0.025, z, 0.022, 0.012, 'z', 'black');
  }
  K.cyl(0.04, 0.1, 0, 0.022, 0.022, 0.07, 'black', { seg: 8 });
  // soldiers
  for (let i = 0; i < 4; i++) {
    const x = 0.3 + r() * 0.3, z = 0.2 + r() * 0.3, fallen = i === 2;
    if (fallen) K.box(x, 0.012, z, 0.025, 0.025, 0.12, 'fabric_red', { ry: r() * 3 });
    else { K.box(x, 0, z, 0.03, 0.08, 0.025, 'fabric_red'); K.box(x, 0.08, z, 0.025, 0.035, 0.025, 'fabric_blue'); }
  }
  K.sph(-0.3, 0.07, 0.3, 0.07, 'fabric_red', { seg: 10 }); // ball
  // jack-in-the-box
  K.box(-0.35, 0, -0.2, 0.14, 0.14, 0.14, 'painted_green'); K.cyl(-0.35, 0.14, -0.2, 0.025, 0.025, 0.15, 'metal', { seg: 6 }); K.sph(-0.35, 0.32, -0.2, 0.045, 'porcelain_dirty');
}

/** Clawfoot bathtub. Long axis = local x. Front = +z. */
export function clawTub(K, o = {}) {
  const L = 1.7, W = 0.78, H = 0.62, y0 = 0.12, t = 0.05, m = 'porcelain_dirty';
  K.box(0, y0, 0, L - 0.2, 0.06, W - 0.1, m);
  K.box(0, y0, -W / 2 + t / 2, L - 0.16, H - y0, t, m); K.box(0, y0, W / 2 - t / 2, L - 0.16, H - y0, t, m);
  for (const s of [-1, 1]) {
    K.cyl(s * (L / 2 - 0.2), y0, 0, W / 2, W / 2 - 0.04, H - y0, m, { seg: 12, open: true });
    K.cyl(s * (L / 2 - 0.2), y0, 0, W / 2 - 0.04, W / 2 - 0.06, 0.06, m, { seg: 12 });
  }
  // rim
  K.box(0, H - 0.02, -W / 2 + 0.02, L - 0.4, 0.04, 0.06, 'porcelain'); K.box(0, H - 0.02, W / 2 - 0.02, L - 0.4, 0.04, 0.06, 'porcelain');
  // dark water
  K.box(0, y0 + 0.06, 0, L - 0.42, H - y0 - 0.18, W - 0.12, 'water');
  for (const s of [-1, 1]) K.cyl(s * (L / 2 - 0.2), y0 + 0.06, 0, W / 2 - 0.06, W / 2 - 0.06, H - y0 - 0.18, 'water', { seg: 12 });
  // claw feet
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { K.sph(sx * (L / 2 - 0.25), 0.06, sz * (W / 2 - 0.12), 0.06, 'brass'); K.box(sx * (L / 2 - 0.25), 0, sz * (W / 2 - 0.12), 0.09, 0.03, 0.09, 'brass'); }
  // tap
  K.cyl(-L / 2 + 0.08, H - 0.02, 0, 0.015, 0.015, 0.22, 'brass', { seg: 6 });
  K.box(-L / 2 + 0.13, H + 0.17, 0, 0.12, 0.025, 0.025, 'brass');
  K.decal(0.2, H - 0.019 + 0.021, W / 2 - 0.02, 'py', 'hand', 0.15, { seed: 61 });
  K.col(-L / 2, 0, -W / 2, L / 2, H, W / 2);
}

/** Victorian toilet with high pull-chain cistern. Back against wall at local -z. */
export function toilet(K, o = {}) {
  K.cyl(0, 0, 0.05, 0.12, 0.16, 0.3, 'porcelain_dirty', { seg: 10 });
  K.cyl(0, 0.3, 0.08, 0.2, 0.15, 0.12, 'porcelain_dirty', { seg: 12, scale: [1, 1, 1.25] });
  K.cyl(0, 0.42, 0.08, 0.2, 0.2, 0.03, 'wood_dark', { seg: 12, scale: [1, 1, 1.25] });
  K.cyl(0, 0.425, 0.08, 0.15, 0.15, 0.03, 'black', { seg: 10, scale: [1, 1, 1.25] });
  K.box(0, 0.42, -0.17, 0.36, 0.5, 0.03, 'wood_dark', { rx: -0.08 }); // lid up
  K.box(0, 2.0, -0.12, 0.45, 0.25, 0.22, 'iron');
  K.cyl(-0.15, 0.35, -0.16, 0.022, 0.022, 1.65, 'metal', { seg: 6 });
  K.cyl(0.15, 1.35, -0.05, 0.004, 0.004, 0.65, 'iron', { seg: 4 });
  K.cyl(0.15, 1.25, -0.05, 0.015, 0.015, 0.1, 'wood_dark', { seg: 6 });
  K.decal(0, 0.456, 0.08, 'py', 'blood', 0.12, { seed: 71 });
  K.col(-0.22, 0, -0.2, 0.22, 0.45, 0.32);
}

/** Pedestal sink. Back at -z. */
export function sink(K, o = {}) {
  K.cyl(0, 0, -0.02, 0.1, 0.14, 0.78, 'porcelain_dirty', { seg: 10 });
  K.box(0, 0.78, 0, 0.6, 0.12, 0.45, 'porcelain_dirty');
  K.box(0, 0.86, 0.02, 0.44, 0.04, 0.32, 'black');
  K.box(0, 0.9, -0.2, 0.6, 0.12, 0.04, 'porcelain_dirty');
  for (const x of [-0.12, 0.12]) { K.cyl(x, 0.9, -0.15, 0.012, 0.012, 0.1, 'brass', { seg: 6 }); K.box(x, 0.99, -0.15, 0.06, 0.015, 0.015, 'brass'); }
  K.box(0, 0.92, -0.14, 0.02, 0.02, 0.1, 'brass');
  K.decal(0.05, 0.901 + 0.0, 0.05, 'py', 'blood', 0.18, { seed: 72 });
  K.col(-0.3, 0, -0.22, 0.3, 0.95, 0.23);
}

/** Wall mirror (origin at the wall face, faces +z). */
export function wallMirror(K, w, h, o = {}) {
  K.box(0, 0, 0.02, w + 0.1, h + 0.1, 0.04, o.frame || 'wood_dark');
  K.box(0, 0.05, 0.045, w, h, 0.01, 'mirror');
  if (o.cracked) {
    K.box(0.05, h * 0.2, 0.052, 0.006, h * 0.7, 0.004, 'black', { rz: 0.5 });
    K.box(-0.05, h * 0.4, 0.052, 0.006, h * 0.5, 0.004, 'black', { rz: -0.8 });
    K.box(0.0, h * 0.5, 0.052, 0.006, h * 0.4, 0.004, 'black', { rz: 1.7 });
    K.box(0.1, h * 0.55, 0.052, 0.006, h * 0.3, 0.004, 'black', { rz: 2.6 });
  }
}

/** Treadle sewing machine. Front = +z. */
export function sewingMachine(K, o = {}) {
  for (const x of [-0.35, 0.35]) {
    K.box(x, 0, 0, 0.04, 0.72, 0.4, 'iron');
    K.box(x, 0.2, 0, 0.02, 0.3, 0.3, 'black');
  }
  K.box(0, 0.08, 0.05, 0.6, 0.02, 0.25, 'iron'); // treadle
  K.cyl(0.33, 0.3, 0, 0.22, 0.22, 0.02, 'iron', { rz: Math.PI / 2, seg: 12 });
  K.box(0, 0.72, 0, 0.85, 0.04, 0.45, 'wood');
  // machine head
  K.box(-0.05, 0.76, -0.02, 0.38, 0.06, 0.16, 'black');
  K.box(0.12, 0.76, -0.02, 0.08, 0.26, 0.12, 'black');
  K.box(-0.02, 0.98, -0.02, 0.32, 0.08, 0.1, 'black');
  K.box(-0.17, 0.83, -0.02, 0.06, 0.18, 0.08, 'black');
  K.cyl(-0.17, 0.79, -0.02, 0.003, 0.003, 0.05, 'metal', { seg: 4 });
  K.cyl(0.18, 0.92, -0.02, 0.05, 0.05, 0.03, 'metal', { rz: Math.PI / 2, seg: 10 });
  K.cyl(0.0, 1.06, 0.0, 0.012, 0.012, 0.05, 'fabric_red', { seg: 6 });
  K.box(-0.25, 0.76, 0.1, 0.25, 0.01, 0.18, 'fabric_blue', { ry: 0.3 });
  K.col(-0.43, 0, -0.23, 0.43, 1.1, 0.23);
}

/** Music box (sits on a surface at local y=0). */
export function musicBox(K) {
  K.box(0, 0, 0, 0.18, 0.08, 0.12, 'wood_dark');
  K.box(0, 0.08, -0.07, 0.18, 0.11, 0.012, 'wood_dark', { rx: -0.3 });
  K.box(0, 0.08, -0.06, 0.15, 0.08, 0.005, 'mirror', { rx: -0.3 });
  K.cyl(0, 0.08, 0.01, 0.025, 0.025, 0.005, 'brass', { seg: 10 });
  K.cyl(0, 0.085, 0.01, 0.003, 0.003, 0.04, 'brass', { seg: 4 });
  K.cyl(0, 0.125, 0.01, 0.002, 0.012, 0.022, 'fabric_pink', { seg: 6 });
  K.sph(0, 0.155, 0.01, 0.006, 'porcelain');
  K.box(0.1, 0.03, 0.0, 0.015, 0.008, 0.008, 'brass');
}

/** Hanging chandelier (y = ceiling attach point, world). */
export function chandelier(b, x, yCeil, z, o = {}) {
  const K = new Kit(b, x, 0, z, 0);
  const drop = o.drop ?? 0.9, yb = yCeil - drop;
  K.cyl(0, yCeil - 0.04, 0, 0.08, 0.08, 0.04, 'brass');
  K.cyl(0, yb + 0.25, 0, 0.008, 0.008, drop - 0.29, 'iron', { seg: 4 });
  K.sph(0, yb + 0.15, 0, 0.09, 'brass', { scale: [1, 1.5, 1] });
  K.cyl(0, yb, 0, 0.02, 0.05, 0.1, 'brass', { seg: 8 });
  const n = o.arms ?? 6;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, r = 0.32;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    K.box(cx / 2, yb + 0.12, cz / 2, r, 0.02, 0.02, 'brass', { ry: -a });
    K.cyl(cx, yb + 0.1, cz, 0.04, 0.025, 0.04, 'brass', { seg: 8 });
    if (i === 2 && o.brokenArm) continue;
    K.cyl(cx, yb + 0.14, cz, 0.012, 0.012, 0.09 - (i % 3) * 0.02, 'wax', { seg: 6 });
    K.box(cx, yb + 0.0, cz, 0.008, 0.1, 0.008, 'glass_dirty');
  }
  // cobweb strands
  K.box(0.15, yb + 0.2, 0.05, 0.003, 0.5, 0.003, 'fabric_white', { rz: 0.5, cast: false });
}

/** Picture frame with a portrait decal on a wall. n = wall normal 'px'... (world) */
export function portrait(b, x, y, z, n, w, h, seed, o = {}) {
  const frame = o.frame || (seed % 3 === 0 ? 'brass' : 'wood_dark');
  const t = 0.035, fw = 0.06;
  const ax = n === 'px' || n === 'nx'; // wall runs along z
  const sg = (n === 'px' || n === 'pz') ? 1 : -1;
  const P = (along, yy, ww, hh) => {
    if (ax) b.box(x + sg * t / 2, yy, z + along, t, hh, ww, frame, { collide: false });
    else b.box(x + along, yy, z + sg * t / 2, ww, hh, t, frame, { collide: false });
  };
  P(0, y - h / 2 - fw, w + fw * 2, fw); P(0, y + h / 2, w + fw * 2, fw);
  P(-w / 2 - fw / 2, y - h / 2, fw, h); P(w / 2 + fw / 2, y - h / 2, fw, h);
  // backing
  if (ax) b.box(x + sg * 0.01, y - h / 2, z, 0.02, h, w, 'black', { collide: false });
  else b.box(x, y - h / 2, z + sg * 0.01, w, h, 0.02, 'black', { collide: false });
  const dx = ax ? x + sg * 0.021 : x, dz = ax ? z : z + sg * 0.021;
  b.decal(dx, y, dz, n, 'portrait', h, { aspect: w / h, seed, rot: o.tilt || 0 });
  if (o.slash) b.decal(ax ? dx + sg * 0.004 : dx, y, ax ? dz : dz + sg * 0.004, n, 'scratches', h * 0.7, { seed: seed + 100 });
}
