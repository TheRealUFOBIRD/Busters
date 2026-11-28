// ============================================================================
//  Helpers for the exterior + basement module (local to this agent).
// ============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Deterministic RNG (mulberry32) – the map must be identical on every client. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _up = new THREE.Vector3(0, 1, 0), _ax = new THREE.Vector3(1, 0, 0);

/** Basis whose local Z runs p0->p1 (for boxes). */
export function beamMatrix(p0, p1) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length(); dir.normalize();
  const up = Math.abs(dir.y) > 0.95 ? _ax : _up;
  const side = new THREE.Vector3().crossVectors(up, dir).normalize();
  const rUp = new THREE.Vector3().crossVectors(dir, side).normalize();
  const m = new THREE.Matrix4().makeBasis(side, rUp, dir);
  m.setPosition((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
  return { m, len };
}
/** Basis whose local Y runs p0->p1 (for cylinders). */
export function limbMatrix(p0, p1) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length(); dir.normalize();
  const up = Math.abs(dir.y) > 0.95 ? _ax : _up;
  const side = new THREE.Vector3().crossVectors(up, dir).normalize();
  const zz = new THREE.Vector3().crossVectors(side, dir).normalize();
  const m = new THREE.Matrix4().makeBasis(side, dir, zz);
  m.setPosition((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
  return { m, len };
}

const _o = new THREE.Object3D();
function mtx(x, y, z, o) {
  _o.position.set(x, y, z);
  _o.rotation.set(o.rotX || 0, o.rotY || 0, o.rotZ || 0, o.order || 'XYZ');
  if (o.scale) _o.scale.set(o.scale[0], o.scale[1], o.scale[2]); else _o.scale.set(1, 1, 1);
  _o.updateMatrix();
  const m = _o.matrix.clone();
  if (o.frame) m.premultiply(o.frame);
  return m;
}

/** Collects many small primitives of ONE material into a single merged static mesh (no collision). */
export class Batch {
  constructor(b, mat, o = {}) { this.b = b; this.mat = mat; this.o = o; this.geos = []; }
  add(geo, m) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    g.applyMatrix4(m);
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') g.deleteAttribute(n);
    g.clearGroups();
    this.geos.push(g);
  }
  /** x,z center, y bottom (like builder.box). */
  box(x, y, z, w, h, d, o = {}) { this.add(new THREE.BoxGeometry(w, h, d), mtx(x, y + h / 2, z, o)); }
  /** x,z center, y bottom. */
  cyl(x, y, z, rt, rb, h, o = {}) { this.add(new THREE.CylinderGeometry(rt, rb, h, o.seg || 8, 1, !!o.open), mtx(x, y + h / 2, z, o)); }
  /** center x,y,z */
  sphere(x, y, z, r, o = {}) { this.add(new THREE.SphereGeometry(r, o.seg || 7, o.seg2 || 5), mtx(x, y, z, o)); }
  /** center x,y,z, ring in local XY plane */
  torus(x, y, z, R, t, o = {}) { this.add(new THREE.TorusGeometry(R, t, o.rs || 4, o.ts || 10, o.arc ?? Math.PI * 2), mtx(x, y, z, o)); }
  /** box from p0 to p1 (w = horizontal width, h = height) */
  beam(p0, p1, w, h, o = {}) {
    const { m, len } = beamMatrix(p0, p1);
    if (o.frame) m.premultiply(o.frame);
    this.add(new THREE.BoxGeometry(w, h, len + (o.extra || 0)), m);
  }
  /** tapered cylinder from p0 (radius r0) to p1 (radius r1) */
  limb(p0, p1, r0, r1, seg = 6, o = {}) {
    const { m, len } = limbMatrix(p0, p1);
    if (o.frame) m.premultiply(o.frame);
    this.add(new THREE.CylinderGeometry(r1, r0, len, seg, 1, false), m);
  }
  geom(geo, m) { this.add(geo, m || new THREE.Matrix4()); }
  flush() {
    if (!this.geos.length) return null;
    const g = mergeGeometries(this.geos, false);
    this.geos = [];
    if (!g) return null;
    const mesh = new THREE.Mesh(g, this.b.m(this.mat));
    this.b.add(mesh, { cast: this.o.cast });
    return mesh;
  }
}
/** Registry: const B = batches(b); B('iron').box(...); ... B.flush() */
export function batches(b) {
  const map = new Map();
  const f = (mat) => { let x = map.get(mat); if (!x) map.set(mat, x = new Batch(b, mat, { cast: mat !== 'leaves_dead' && mat !== 'flame' })); return x; };
  f.flush = () => { for (const x of map.values()) x.flush(); };
  return f;
}

/** Local frame (position + rotation) for props. Meshes become merged statics. */
export class Local {
  constructor(b, x, y, z, rotY = 0, rotX = 0, rotZ = 0) {
    this.b = b;
    const o = new THREE.Object3D();
    o.position.set(x, y, z); o.rotation.set(rotX, rotY, rotZ, 'YXZ');
    o.updateMatrixWorld(true);
    this.m = o.matrixWorld.clone();
  }
  mesh(geo, mat, lx, ly, lz, o = {}) {
    const mesh = new THREE.Mesh(geo, this.b.m(mat));
    mesh.position.set(lx, ly, lz);
    mesh.rotation.set(o.rotX || 0, o.rotY || 0, o.rotZ || 0);
    mesh.updateMatrix();
    mesh.applyMatrix4(this.m);
    this.b.add(mesh, { cast: o.cast });
    if (o.collide) this.b._colliderFromMesh(mesh, o.tag);
    return mesh;
  }
  box(lx, ly, lz, w, h, d, mat, o = {}) { return this.mesh(new THREE.BoxGeometry(w, h, d), mat, lx, ly + h / 2, lz, o); }
  cyl(lx, ly, lz, rt, rb, h, mat, o = {}) { return this.mesh(new THREE.CylinderGeometry(rt, rb, h, o.seg || 10, 1, !!o.open), mat, lx, ly + h / 2, lz, o); }
  sphere(lx, ly, lz, r, mat, o = {}) {
    const g = new THREE.SphereGeometry(r, o.seg || 8, o.seg2 || 6);
    if (o.scale) g.scale(o.scale[0], o.scale[1], o.scale[2]);
    return this.mesh(g, mat, lx, ly, lz, o);
  }
  pt(lx, ly, lz) { return new THREE.Vector3(lx, ly, lz).applyMatrix4(this.m); }
}

/** Sloped plate along Z: underside line from (zA,yA) to (zB,yB), spanning x1..x2, thickness t (grows "up"). */
export function slopeZ(b, x1, x2, zA, yA, zB, yB, t, mat, o = {}) {
  if (zB < zA) [zA, zB, yA, yB] = [zB, zA, yB, yA];
  const dz = zB - zA, dy = yB - yA, L = Math.hypot(dz, dy), r = -Math.atan2(dy, dz);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, t, L), b.m(mat));
  mesh.position.set((x1 + x2) / 2, (yA + yB) / 2 + Math.cos(r) * t / 2, (zA + zB) / 2 + Math.sin(r) * t / 2);
  mesh.rotation.x = r;
  b.add(mesh, o);
  return mesh;
}
/** Sloped plate along X: underside line from (xA,yA) to (xB,yB), spanning z1..z2. */
export function slopeX(b, z1, z2, xA, yA, xB, yB, t, mat, o = {}) {
  if (xB < xA) [xA, xB, yA, yB] = [xB, xA, yB, yA];
  const dx = xB - xA, dy = yB - yA, L = Math.hypot(dx, dy), r = Math.atan2(dy, dx);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(L, t, z2 - z1), b.m(mat));
  mesh.position.set((xA + xB) / 2 - Math.sin(r) * t / 2, (yA + yB) / 2 + Math.cos(r) * t / 2, (z1 + z2) / 2);
  mesh.rotation.z = r;
  b.add(mesh, o);
  return mesh;
}

/** Hollow cabinet / wardrobe / locker with the opening facing local +z (rotY turns it). y = floor. */
export function cabinet(b, x, y, z, rotY, o = {}) {
  const w = o.w ?? 1.1, d = o.d ?? 0.7, h = o.h ?? 2.1, mat = o.mat || 'wood_dark', t = 0.04;
  const L = new Local(b, x, y, z, rotY);
  L.box(0, 0, -d / 2 + t / 2, w, h, t, mat, { collide: true });
  for (const s of [-1, 1]) L.box(s * (w / 2 - t / 2), 0, 0, t, h, d, mat, { collide: true });
  L.box(0, h - t, 0, w - 2 * t, t, d - t, mat, { collide: true });
  L.box(0, 0, 0.01, w - 2 * t - 0.01, 0.06, d - t - 0.02, mat);
  L.box(0, h, -0.01, w + 0.08, 0.07, d + 0.06, mat);
  const ang = o.doorAng ?? 1.95, dw = w / 2 - 0.01;
  L.box(-w / 2 + Math.cos(ang) * dw / 2, 0.08, d / 2 + Math.sin(ang) * dw / 2, dw, h - 0.16, 0.03, mat, { rotY: -ang });
  if (o.twoDoors) {
    const a2 = ang * 0.8;
    L.box(w / 2 - Math.cos(a2) * dw / 2, 0.08, d / 2 + Math.sin(a2) * dw / 2, dw, h - 0.16, 0.03, mat, { rotY: a2 });
  }
  if (o.vents) for (let i = 0; i < 4; i++) L.box(0.25, h - 0.5 - i * 0.07, -d / 2 + t + 0.003, 0.3, 0.02, 0.005, 'black');
  return L;
}
