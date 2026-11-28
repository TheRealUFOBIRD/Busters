// ============================================================================
//  MapBuilder – the API every map module uses.  See js/map/README.md.
//  Conventions: box()/cyl() take x,z = CENTER and y = BOTTOM. Units meters.
// ============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getMat, getDecalMat } from '../materials.js';

const _m4 = new THREE.Matrix4(), _v = new THREE.Vector3();

export class MapBuilder {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.root = new THREE.Group(); this.root.name = 'map';
    scene && scene.add(this.root);
    this.statics = [];          // meshes to merge
    this.vlights = [];          // virtual lights (pooled at runtime)
    this.navNodes = new Map();  // id -> {id,x,y,z,links:Set}
    this.navLinks = [];
    this.relicSpots = [];
    this.itemSpots = [];
    this.hideSpots = [];
    this.spawns = [];
    this.doors = [];
    this.interactables = [];
    this.updaters = [];
    this.rooms = [];
    this.flickerMats = [];
    this.stats = { boxes: 0, colliders: 0 };
    this._autoNav = 0;
  }
  m(mat) { return Array.isArray(mat) ? mat.map((x) => getMat(x)) : getMat(mat); }

  // ---------------- primitives ----------------
  /** Box with center x,z and bottom y. mat = name | material | array[6] (+x,-x,+y,-y,+z,-z).
   *  o: {collide=true, cast=true, receive=true, rotY=0, rotX=0, rotZ=0, static=true, tag} */
  box(x, y, z, w, h, d, mat, o = {}) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, this.m(mat));
    mesh.position.set(x, y + h / 2, z);
    mesh.rotation.set(o.rotX || 0, o.rotY || 0, o.rotZ || 0);
    this._place(mesh, o);
    if (o.collide !== false) {
      if (!o.rotX && !o.rotZ && !o.rotY) this.collider(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, o.tag);
      else this._colliderFromMesh(mesh, o.tag);
    }
    this.stats.boxes++;
    return mesh;
  }
  /** Cylinder: x,z center, y bottom. o: {segments=16, collide=false, rotX, rotZ, rotY} */
  cyl(x, y, z, rTop, rBot, h, mat, o = {}) {
    const geo = new THREE.CylinderGeometry(rTop, rBot, h, o.segments || 16, 1, !!o.open);
    const mesh = new THREE.Mesh(geo, this.m(mat));
    mesh.position.set(x, y + h / 2, z);
    mesh.rotation.set(o.rotX || 0, o.rotY || 0, o.rotZ || 0);
    this._place(mesh, { keepUV: o.keepUV ?? false, ...o });
    if (o.collide) { if (o.rotX || o.rotZ) this._colliderFromMesh(mesh, o.tag); else { const r = Math.max(rTop, rBot); this.collider(x - r, y, z - r, x + r, y + h, z + r, o.tag); } }
    return mesh;
  }
  /** Sphere center x,y,z. */
  sphere(x, y, z, r, mat, o = {}) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, o.segments || 16, Math.max(6, (o.segments || 16) >> 1)), this.m(mat));
    mesh.position.set(x, y, z);
    if (o.scale) mesh.scale.set(...o.scale);
    this._place(mesh, o);
    if (o.collide) this.collider(x - r, y - r, z - r, x + r, y + r, z + r);
    return mesh;
  }
  /** Add any custom mesh/group (already positioned). o: {collide=false, static=true, keepUV=false} */
  add(obj, o = {}) {
    if (obj.isMesh) this._place(obj, o);
    else { this.root.add(obj); obj.traverse((c) => { if (c.isMesh) { c.castShadow = o.cast !== false; c.receiveShadow = true; } }); }
    if (o.collide) this._colliderFromMesh(obj, o.tag);
    return obj;
  }
  /** Raw invisible collision box (min/max corners). */
  collider(minx, miny, minz, maxx, maxy, maxz, tag = null) {
    this.stats.colliders++;
    return this.world.addBox(minx, miny, minz, maxx, maxy, maxz, tag);
  }
  _colliderFromMesh(obj, tag) {
    obj.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(obj);
    this.collider(b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z, tag);
  }
  _place(mesh, o) {
    mesh.castShadow = o.cast !== false;
    mesh.receiveShadow = o.receive !== false;
    if (o.keepUV) mesh.userData.keepUV = true;
    if (o.static === false) { this.root.add(mesh); }
    else this.statics.push(mesh);
  }

  // ---------------- architecture ----------------
  /** Wall running along X at fixed z, from x1..x2.
   *  o: {y=0 (floor), h=3.4, t=0.15, mat|matPos|matNeg, openings:[{at,w,bottom=0,top=2.2,kind:'door'|'arch'|'window'|'hole', ...}],
   *      baseboard=true, door:{locked,open,mat}} matPos faces +z, matNeg faces -z */
  wallX(z, x1, x2, o = {}) { return this._wall('x', z, Math.min(x1, x2), Math.max(x1, x2), o); }
  /** Wall running along Z at fixed x, from z1..z2. matPos faces +x, matNeg faces -x. */
  wallZ(x, z1, z2, o = {}) { return this._wall('z', x, Math.min(z1, z2), Math.max(z1, z2), o); }

  _wall(axis, c, a1, a2, o) {
    const y = o.y ?? 0, H = o.h ?? 3.4, t = o.t ?? 0.15;
    const mp = this.m(o.matPos || o.mat || 'plaster'), mn = this.m(o.matNeg || o.mat || 'plaster');
    const edge = this.m(o.matEdge || o.matNeg || o.mat || 'plaster');
    // materials order +x,-x,+y,-y,+z,-z
    const mats = axis === 'x' ? [edge, edge, edge, edge, mp, mn] : [mp, mn, edge, edge, edge, edge];
    const ops = (o.openings || []).map((op) => ({ bottom: 0, top: op.kind === 'window' ? 2.4 : 2.2, kind: 'door', ...op }))
      .sort((p, q) => p.at - q.at);
    const seg = (s1, s2, yb, yt) => {
      if (s2 - s1 < 0.005 || yt - yb < 0.005) return;
      const L = s2 - s1, mid = (s1 + s2) / 2;
      if (axis === 'x') this.box(mid, y + yb, c, L, yt - yb, t, mats, { tag: o.tag });
      else this.box(c, y + yb, mid, t, yt - yb, L, mats, { tag: o.tag });
    };
    let cur = a1;
    for (const op of ops) {
      const s1 = op.at - op.w / 2, s2 = op.at + op.w / 2;
      seg(cur, s1, 0, H);
      seg(s1, s2, 0, op.bottom);          // below (sill)
      seg(s1, s2, Math.min(op.top, H), H); // lintel
      cur = s2;
      this._opening(axis, c, op, y, t, o);
    }
    seg(cur, a2, 0, H);
    if (o.baseboard !== false) {
      const bm = o.baseMat || 'wood_dark';
      for (const side of [1, -1]) {
        const off = side * (t / 2 + 0.01);
        let s = a1;
        const pieces = [];
        for (const op of ops) { if (op.bottom < 0.15) { pieces.push([s, op.at - op.w / 2]); s = op.at + op.w / 2; } }
        pieces.push([s, a2]);
        for (const [p1, p2] of pieces) if (p2 - p1 > 0.05) {
          if (axis === 'x') this.box((p1 + p2) / 2, y, c + off, p2 - p1, 0.14, 0.02, bm, { collide: false });
          else this.box(c + off, y, (p1 + p2) / 2, 0.02, 0.14, p2 - p1, bm, { collide: false });
        }
      }
    }
  }

  _opening(axis, c, op, y, t, wo) {
    const s1 = op.at - op.w / 2, s2 = op.at + op.w / 2;
    const fm = op.frameMat || wo.frameMat || 'painted_white';
    const ft = 0.07, fd = t + 0.04;
    const P = (along, yy, w, h, d, mat, opt = {}) => axis === 'x'
      ? this.box(along, yy, c, w, h, d, mat, { collide: false, ...opt })
      : this.box(c, yy, along, d, h, w, mat, { collide: false, ...opt });
    if (op.kind === 'hole') return;
    // frame / casing
    const top = op.top, bot = op.bottom;
    P(s1 - ft / 2, y + bot, ft, top - bot + ft, fd, fm);
    P(s2 + ft / 2, y + bot, ft, top - bot + ft, fd, fm);
    P(op.at, y + top, op.w + ft * 2, ft, fd, fm);
    if (op.kind === 'window') {
      P(op.at, y + bot - 0.05, op.w + 0.2, 0.05, fd + 0.1, fm); // sill
      const gm = op.glass || (op.dirty !== false ? 'glass_dirty' : 'glass');
      if (!op.broken) {
        P(op.at, y + bot, op.w, top - bot, 0.02, gm, { cast: false, static: true });
        // glass collides (tag glass so ghost/LOS sees through)
        if (axis === 'x') this.collider(s1, y + bot, c - 0.05, s2, y + top, c + 0.05, 'glass');
        else this.collider(c - 0.05, y + bot, s1, c + 0.05, y + top, s2, 'glass');
      } else {
        // boarded up window
        for (let i = 0; i < 3; i++) P(op.at, y + bot + 0.2 + i * (top - bot - 0.4) / 2, op.w + 0.2, 0.18, 0.03 + t, 'wood_old', { rotZ: 0 });
        if (axis === 'x') this.collider(s1, y + bot, c - 0.1, s2, y + top, c + 0.1);
        else this.collider(c - 0.1, y + bot, s1, c + 0.1, y + top, s2);
      }
      // muntins
      const mw = 0.03;
      P(op.at, y + bot, mw, top - bot, 0.04, fm);
      P(op.at, y + (bot + top) / 2, op.w, mw, 0.04, fm);
    } else if (op.kind === 'door') {
      const d = this.door(axis, c, op.at, op.w, { y, h: top, t: 0.05, ...wo.door, ...op.door });
      op._door = d;
    }
  }

  /** Floor/ceiling slab spanning yTop - t .. yTop. holes: [[x1,z1,x2,z2], ...] (axis aligned, inside rect)
   *  o: {t=0.2, top: matName (walk surface), bottom: matName (ceiling of room below), edge} */
  slab(x1, z1, x2, z2, yTop, o = {}) {
    const t = o.t ?? 0.2;
    const top = this.m(o.top || 'wood_floor'), bot = this.m(o.bottom || 'ceiling'), edge = this.m(o.edge || o.bottom || 'ceiling');
    const mats = [edge, edge, top, bot, edge, edge];
    let rects = [[Math.min(x1, x2), Math.min(z1, z2), Math.max(x1, x2), Math.max(z1, z2)]];
    for (const h of o.holes || []) {
      const hx1 = Math.min(h[0], h[2]), hz1 = Math.min(h[1], h[3]), hx2 = Math.max(h[0], h[2]), hz2 = Math.max(h[1], h[3]);
      const next = [];
      for (const r of rects) {
        if (hx2 <= r[0] || hx1 >= r[2] || hz2 <= r[1] || hz1 >= r[3]) { next.push(r); continue; }
        const cx1 = Math.max(r[0], hx1), cx2 = Math.min(r[2], hx2), cz1 = Math.max(r[1], hz1), cz2 = Math.min(r[3], hz2);
        if (r[1] < cz1) next.push([r[0], r[1], r[2], cz1]);
        if (cz2 < r[3]) next.push([r[0], cz2, r[2], r[3]]);
        if (r[0] < cx1) next.push([r[0], cz1, cx1, cz2]);
        if (cx2 < r[2]) next.push([cx2, cz1, r[2], cz2]);
      }
      rects = next;
    }
    for (const r of rects) if (r[2] - r[0] > 0.01 && r[3] - r[1] > 0.01)
      this.box((r[0] + r[2]) / 2, yTop - t, (r[1] + r[3]) / 2, r[2] - r[0], t, r[3] - r[1], mats, { tag: o.tag });
  }

  /** Straight staircase along Z. s = {x1,x2,zStart,zEnd,y0,y1,steps} (zStart is the BOTTOM end).
   *  o: {mat='wood_dark', riserMat, railing:'left'|'right'|'both'|'none', solid=true (fill underneath)} */
  stairs(s, o = {}) {
    const n = s.steps, rise = (s.y1 - s.y0) / n, run = (s.zEnd - s.zStart) / n; // run signed
    const w = s.x2 - s.x1, cx = (s.x1 + s.x2) / 2;
    const tm = o.mat || 'wood_dark', rm = o.riserMat || o.mat || 'wood_dark';
    for (let i = 0; i < n; i++) {
      const zc = s.zStart + run * (i + 0.5);
      const ytop = s.y0 + rise * (i + 1);
      const solid = o.solid !== false;
      const yb = solid ? s.y0 : ytop - rise;
      // visual: tread + body
      this.box(cx, ytop - 0.04, zc, w + 0.04, 0.04, Math.abs(run) + 0.03, tm, { collide: false });
      this.box(cx, yb, zc, w, ytop - 0.04 - yb, Math.abs(run), rm, { collide: false });
      this.collider(s.x1, s.y0 - 0.01, Math.min(zc - run / 2, zc + run / 2), s.x2, ytop, Math.max(zc - run / 2, zc + run / 2));
    }
    const rail = o.railing || 'none';
    const len = Math.abs(s.zEnd - s.zStart), ang = Math.atan2(s.y1 - s.y0, len);
    const dir = Math.sign(s.zEnd - s.zStart);
    const doRail = (x) => {
      const hyp = Math.hypot(len, s.y1 - s.y0);
      const midz = (s.zStart + s.zEnd) / 2, midy = (s.y0 + s.y1) / 2 + 0.9;
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, hyp), this.m(o.railMat || 'wood_dark'));
      r.position.set(x, midy, midz); r.rotation.x = dir > 0 ? -ang : ang; this._place(r, {});
      for (let i = 0; i <= n; i += 1) {
        const z = s.zStart + run * i, yy = s.y0 + rise * i;
        this.box(x, yy, z, 0.035, 0.9, 0.035, o.balusterMat || 'wood_dark', { collide: false });
      }
      this.box(x, s.y0, s.zStart, 0.12, 1.15, 0.12, o.railMat || 'wood_dark', { collide: false }); // newel post
      // collision: a tall thin wall along the rail
      this.collider(x - 0.04, s.y0, Math.min(s.zStart, s.zEnd), x + 0.04, s.y1 + 1.0, Math.max(s.zStart, s.zEnd));
    };
    if (rail === 'left' || rail === 'both') doRail(s.x1 + 0.03);
    if (rail === 'right' || rail === 'both') doRail(s.x2 - 0.03);
  }

  /** Railing/balustrade along an axis-aligned line at floor height y. o: {h=1.0, mat} */
  railing(x1, z1, x2, z2, y, o = {}) {
    const h = o.h ?? 1.0, mat = o.mat || 'wood_dark';
    const len = Math.hypot(x2 - x1, z2 - z1), alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1);
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    if (alongX) { this.box(cx, y + h - 0.06, cz, len, 0.06, 0.09, mat, { collide: false }); this.box(cx, y, cz, len, 0.06, 0.09, mat, { collide: false }); }
    else { this.box(cx, y + h - 0.06, cz, 0.09, 0.06, len, mat, { collide: false }); this.box(cx, y, cz, 0.09, 0.06, len, mat, { collide: false }); }
    const n = Math.max(2, Math.round(len / 0.14));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      const post = i === 0 || i === n;
      this.box(x, y, z, post ? 0.1 : 0.035, post ? h + 0.08 : h, post ? 0.1 : 0.035, mat, { collide: false });
    }
    this.collider(Math.min(x1, x2) - 0.05, y, Math.min(z1, z2) - 0.05, Math.max(x1, x2) + 0.05, y + h + 0.3, Math.max(z1, z2) + 0.05);
  }

  /** Hinged door filling an opening. axis = wall axis ('x' | 'z'), c = wall line coord, at = center along wall.
   *  o: {y=0, h=2.2, t=0.05, mat='door', open=false, locked=false, hinge:'min'|'max', swing:1|-1}
   *  Returns door object {id, open, toggle()}. Doors are networked by creation order. */
  door(axis, c, at, w, o = {}) {
    const y = o.y ?? 0, h = (o.h ?? 2.2) - 0.02, t = o.t ?? 0.05;
    const hingeMin = (o.hinge || 'min') === 'min';
    const pivot = new THREE.Group();
    const hingeAlong = hingeMin ? at - w / 2 : at + w / 2;
    if (axis === 'x') pivot.position.set(hingeAlong, y, c); else pivot.position.set(c, y, hingeAlong);
    const sgn = hingeMin ? 1 : -1;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? w - 0.02 : t, h, axis === 'x' ? t : w - 0.02), this.m(o.mat || 'door'));
    if (axis === 'x') panel.position.set(sgn * (w / 2), h / 2, 0); else panel.position.set(0, h / 2, sgn * (w / 2));
    panel.castShadow = panel.receiveShadow = true;
    pivot.add(panel);
    // knob
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), this.m('brass'));
    const kd = (w - 0.12) * sgn;
    if (axis === 'x') knob.position.set(kd, 1.0, 0.05); else knob.position.set(0.05, 1.0, kd);
    pivot.add(knob);
    const knob2 = knob.clone(); if (axis === 'x') knob2.position.z = -0.05; else knob2.position.x = -0.05; pivot.add(knob2);
    // panel detailing
    for (const yy of [0.55, 1.5]) {
      const ins = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? w * 0.6 : t + 0.012, 0.6, axis === 'x' ? t + 0.012 : w * 0.6), this.m(o.mat || 'door'));
      if (axis === 'x') ins.position.set(sgn * w / 2, yy, 0); else ins.position.set(0, yy, sgn * w / 2);
      ins.scale.set(axis === 'x' ? 1 : 1, 1, 1); pivot.add(ins);
    }
    this.root.add(pivot);
    const box = this.world.addBox(0, 0, 0, 0, 0, 0, 'door', true);
    const door = {
      id: this.doors.length, axis, pivot, panel, box, locked: !!o.locked,
      open: !!o.open, angle: 0, target: 0, swing: o.swing ?? 1, sgn,
      pos: new THREE.Vector3(axis === 'x' ? at : c, y + 1.1, axis === 'x' ? c : at),
      onToggle: null,
      setOpen(v, dirHint) { this.open = v; this.target = v ? (Math.PI / 2 * 0.92) * this.swing : 0; },
      toggle() { if (this.locked) return false; this.setOpen(!this.open); return true; },
    };
    const updBox = () => {
      pivot.updateMatrixWorld(true);
      const b3 = new THREE.Box3().setFromObject(panel);
      box.min[0] = b3.min.x; box.min[1] = b3.min.y; box.min[2] = b3.min.z;
      box.max[0] = b3.max.x; box.max[1] = b3.max.y; box.max[2] = b3.max.z;
    };
    if (door.open) { door.setOpen(true); door.angle = door.target; }
    pivot.rotation.y = door.angle * (axis === 'x' ? -sgn : sgn);
    updBox();
    door.update = (dt) => {
      if (Math.abs(door.angle - door.target) < 0.001) return;
      door.angle += (door.target - door.angle) * Math.min(1, dt * 6);
      if (Math.abs(door.angle - door.target) < 0.002) door.angle = door.target;
      pivot.rotation.y = door.angle * (axis === 'x' ? -sgn : sgn);
      updBox();
    };
    this.doors.push(door);
    this.interactables.push({ pos: door.pos, radius: 1.8, type: 'door', door,
      prompt: () => (door.locked ? 'Locked' : door.open ? 'Close door' : 'Open door') });
    return door;
  }

  // ---------------- lighting & decoration ----------------
  /** Virtual point light (runtime keeps the nearest ~8 real lights).
   *  o: {color=0xffc880, intensity=4, distance=7, flicker=0..1, fixture:'bulb'|'candle'|'lamp'|'none'} */
  light(x, y, z, o = {}) {
    const L = { pos: new THREE.Vector3(x, y, z), color: new THREE.Color(o.color ?? 0xffc880), intensity: o.intensity ?? 4,
      distance: o.distance ?? 7, flicker: o.flicker ?? 0.15, seed: Math.random() * 100, broken: !!o.broken, mesh: null };
    const fx = o.fixture || 'bulb';
    if (fx !== 'none') {
      const mat = (fx === 'candle' ? getMat('flame') : getMat('bulb')).clone();
      let mesh;
      if (fx === 'candle') { mesh = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 6), mat); mesh.position.set(x, y, z); }
      else { mesh = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mat); mesh.position.set(x, y, z); }
      mesh.castShadow = false;
      this.root.add(mesh); L.mesh = mesh; L.baseEmissive = mat.emissiveIntensity ?? 1;
    }
    this.vlights.push(L);
    return L;
  }
  /** Candle with flame + light. y = bottom of candle (table surface). */
  candle(x, y, z, o = {}) {
    const h = o.h ?? 0.18;
    this.cyl(x, y, z, 0.022, 0.025, h, 'wax', { segments: 10, cast: false });
    return this.light(x, y + h + 0.03, z, { color: 0xff9a40, intensity: o.intensity ?? 1.6, distance: o.distance ?? 4, flicker: 0.5, fixture: 'candle' });
  }
  /** Flat decal. normal: 'px','nx','py','ny','pz','nz' (direction the decal faces). kind see DECAL_KINDS. */
  decal(x, y, z, normal, kind, size = 1, o = {}) {
    const mat = getDecalMat(kind, o.seed ?? 1);
    const geo = new THREE.PlaneGeometry(size * (o.aspect || 1), size);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    const rot = { px: [0, Math.PI / 2, 0], nx: [0, -Math.PI / 2, 0], py: [-Math.PI / 2, 0, 0], ny: [Math.PI / 2, 0, 0], pz: [0, 0, 0], nz: [0, Math.PI, 0] }[normal];
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.rotateZ(o.rot || 0);
    mesh.translateZ(0.005);
    this._place(mesh, { keepUV: true, cast: false });
    return mesh;
  }

  // ---------------- gameplay markers ----------------
  /** Named room for HUD + ghost wandering. */
  room(name, x1, z1, x2, z2, y) { this.rooms.push({ name, x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2), y }); }
  /** Navigation node for the ghost. Ids are global strings. */
  nav(id, x, y, z) { if (this.navNodes.has(id)) console.warn('[nav] duplicate id', id); this.navNodes.set(id, { id, x, y, z, links: new Set() }); return id; }
  /** Link nav nodes (bidirectional). link(a,b,c,...) links a-b, b-c ... */
  link(...ids) { for (let i = 0; i < ids.length - 1; i++) this.navLinks.push([ids[i], ids[i + 1]]); }
  relicSpot(x, y, z) { this.relicSpots.push(new THREE.Vector3(x, y, z)); }
  itemSpot(x, y, z) { this.itemSpots.push(new THREE.Vector3(x, y, z)); }
  /** Spot a player can hide in (wardrobe, closet, under bed). yaw = view direction out of the hiding spot. */
  hideSpot(x, y, z, yaw, label = 'Hide') {
    const h = { pos: new THREE.Vector3(x, y, z), yaw, label, occupant: null, id: this.hideSpots.length };
    this.hideSpots.push(h);
    this.interactables.push({ pos: h.pos, radius: 1.5, type: 'hide', hide: h, prompt: () => (h.occupant ? 'Occupied' : label) });
    return h;
  }
  spawn(x, y, z, yaw = 0) { this.spawns.push({ x, y, z, yaw }); }
  /** Per-frame callback fn(dt, time) for animated props. */
  onUpdate(fn) { this.updaters.push(fn); }

  // ---------------- finalize ----------------
  finalize() {
    // nav links
    for (const [a, b] of this.navLinks) {
      const A = this.navNodes.get(a), B = this.navNodes.get(b);
      if (!A || !B) { console.warn('[nav] missing node in link', a, b); continue; }
      A.links.add(b); B.links.add(a);
    }
    // merge statics by material, generating world-space UVs
    const buckets = new Map();
    for (const mesh of this.statics) {
      mesh.updateMatrixWorld(true);
      let geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geo.applyMatrix4(mesh.matrixWorld);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const groups = Array.isArray(mesh.material) && geo.groups.length ? geo.groups : [{ start: 0, count: geo.attributes.position.count, materialIndex: 0 }];
      for (const g of groups) {
        const mat = mats[g.materialIndex];
        const part = sliceGeo(geo, g.start, g.count);
        if (!(mesh.userData.keepUV || mat.userData.keepUV)) worldUV(part, mat.userData.uvScale || 2);
        const key = mat.uuid + (mesh.castShadow ? 'c' : 'n');
        let bk = buckets.get(key); if (!bk) buckets.set(key, bk = { mat, geos: [], cast: mesh.castShadow });
        bk.geos.push(part);
      }
    }
    let drawCalls = 0;
    for (const bk of buckets.values()) {
      // split into chunks so frustum culling still helps
      const chunks = new Map();
      for (const g of bk.geos) {
        g.computeBoundingBox();
        const c = g.boundingBox.getCenter(_v);
        const k = Math.floor(c.x / 12) + ',' + Math.floor(c.y / 3.4) + ',' + Math.floor(c.z / 12);
        let a = chunks.get(k); if (!a) chunks.set(k, a = []); a.push(g);
      }
      for (const arr of chunks.values()) {
        const merged = mergeGeometries(arr.map((g) => { for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n); return g; }), false);
        if (!merged) continue;
        merged.computeBoundingSphere(); merged.computeBoundingBox();
        const mesh = new THREE.Mesh(merged, bk.mat);
        mesh.castShadow = bk.cast; mesh.receiveShadow = true;
        mesh.matrixAutoUpdate = false;
        this.root.add(mesh); drawCalls++;
      }
    }
    this.statics = [];
    this.stats.drawCalls = drawCalls;
    return this;
  }
}

function sliceGeo(geo, start, count) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = geo.attributes[name]; if (!a) continue;
    out.setAttribute(name, new THREE.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize));
  }
  if (!out.attributes.uv) out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  if (!out.attributes.normal) out.computeVertexNormals();
  return out;
}

// Triplanar-ish box projection: UVs from world position by dominant normal axis.
function worldUV(geo, scale) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array, uv = geo.attributes.uv.array;
  const cnt = geo.attributes.position.count;
  for (let i = 0; i < cnt; i++) {
    const nx = Math.abs(n[i * 3]), ny = Math.abs(n[i * 3 + 1]), nz = Math.abs(n[i * 3 + 2]);
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    let u, v;
    if (ny >= nx && ny >= nz) { u = x; v = z; }
    else if (nx >= nz) { u = z; v = y; }
    else { u = x; v = y; }
    uv[i * 2] = u / scale; uv[i * 2 + 1] = v / scale;
  }
  geo.attributes.uv.needsUpdate = true;
}
