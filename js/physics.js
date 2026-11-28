// Axis-aligned box collision world with a spatial hash, player movement and raycasts.
const CELL = 4;

export class World {
  constructor() {
    this.boxes = [];
    this.dynamic = [];      // boxes whose bounds change (doors)
    this.grid = new Map();
    this._stamp = 0;
  }
  _key(ix, iz) { return ix * 73856093 ^ iz * 19349663; }
  addBox(minx, miny, minz, maxx, maxy, maxz, tag = null, dynamic = false) {
    const b = { min: [Math.min(minx, maxx), Math.min(miny, maxy), Math.min(minz, maxz)],
                max: [Math.max(minx, maxx), Math.max(miny, maxy), Math.max(minz, maxz)], tag, _s: 0, enabled: true };
    if (dynamic) { this.dynamic.push(b); return b; }
    this.boxes.push(b);
    const x0 = Math.floor(b.min[0] / CELL), x1 = Math.floor(b.max[0] / CELL);
    const z0 = Math.floor(b.min[2] / CELL), z1 = Math.floor(b.max[2] / CELL);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const k = this._key(ix, iz);
      let a = this.grid.get(k); if (!a) this.grid.set(k, a = []);
      a.push(b);
    }
    return b;
  }
  // returns boxes overlapping XZ rect
  query(minx, minz, maxx, maxz, out = []) {
    out.length = 0;
    const s = ++this._stamp;
    const x0 = Math.floor(minx / CELL), x1 = Math.floor(maxx / CELL);
    const z0 = Math.floor(minz / CELL), z1 = Math.floor(maxz / CELL);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const a = this.grid.get(this._key(ix, iz)); if (!a) continue;
      for (const b of a) {
        if (b._s === s) continue; b._s = s;
        if (b.max[0] < minx || b.min[0] > maxx || b.max[2] < minz || b.min[2] > maxz) continue;
        out.push(b);
      }
    }
    for (const b of this.dynamic) {
      if (!b.enabled) continue;
      if (b.max[0] < minx || b.min[0] > maxx || b.max[2] < minz || b.min[2] > maxz) continue;
      out.push(b);
    }
    return out;
  }

  // Move a vertical cylinder (approximated as square) with feet at pos.
  // body = { pos:{x,y,z}, vel:{x,y,z}, radius, height, onGround, stepHeight }
  move(body, dt) {
    const r = body.radius, H = body.height, step = body.stepHeight ?? 0.42;
    const p = body.pos;
    const list = this._tmp || (this._tmp = []);
    // horizontal, axis separated
    for (const axis of [0, 2]) {
      const d = (axis === 0 ? body.vel.x : body.vel.z) * dt;
      if (d === 0) continue;
      const nSub = Math.ceil(Math.abs(d) / (r * 0.8));
      const sd = d / nSub;
      for (let s = 0; s < nSub; s++) {
        if (axis === 0) p.x += sd; else p.z += sd;
        this.query(p.x - r, p.z - r, p.x + r, p.z + r, list);
        const lo = p.y + (body.onGround ? step : 0.05), hi = p.y + H;
        for (const b of list) {
          if (b.max[1] <= lo || b.min[1] >= hi) continue;
          if (b.max[0] <= p.x - r || b.min[0] >= p.x + r || b.max[2] <= p.z - r || b.min[2] >= p.z + r) continue;
          if (axis === 0) {
            if (sd > 0) p.x = b.min[0] - r - 1e-4; else p.x = b.max[0] + r + 1e-4;
            body.vel.x = 0;
          } else {
            if (sd > 0) p.z = b.min[2] - r - 1e-4; else p.z = b.max[2] + r + 1e-4;
            body.vel.z = 0;
          }
        }
      }
    }
    // vertical
    body.vel.y -= 18 * dt;
    if (body.vel.y < -30) body.vel.y = -30;
    const ny = p.y + body.vel.y * dt;
    const rr = r * 0.85;
    this.query(p.x - rr, p.z - rr, p.x + rr, p.z + rr, list);
    let ground = -Infinity, ceil = Infinity;
    const wasG = body.onGround;
    for (const b of list) {
      if (b.max[0] <= p.x - rr || b.min[0] >= p.x + rr || b.max[2] <= p.z - rr || b.min[2] >= p.z + rr) continue;
      if (b.max[1] <= p.y + (wasG ? step : 0.05) && b.max[1] > ground) ground = b.max[1];
      if (b.min[1] >= p.y + H - 0.05 && b.min[1] < ceil) ceil = b.min[1];
    }
    const wasGround = body.onGround;
    body.onGround = false;
    if (body.vel.y <= 0) {
      if (wasGround && ground > -Infinity && ground >= p.y - step) { p.y = ground; body.vel.y = 0; body.onGround = true; }
      else if (ny <= ground) { p.y = ground; body.vel.y = 0; body.onGround = true; }
      else p.y = ny;
    } else {
      if (ny + H >= ceil) { p.y = ceil - H; body.vel.y = 0; } else p.y = ny;
    }
    if (p.y < -50) { p.y = 5; body.vel.y = 0; }
    return body.onGround;
  }

  // Ray vs boxes. Returns distance or Infinity.
  raycast(ox, oy, oz, dx, dy, dz, maxDist, ignoreTag = null) {
    const ex = ox + dx * maxDist, ez = oz + dz * maxDist;
    const list = this._rlist || (this._rlist = []);
    this.query(Math.min(ox, ex), Math.min(oz, ez), Math.max(ox, ex), Math.max(oz, ez), list);
    let best = maxDist;
    const inv = [1 / dx, 1 / dy, 1 / dz], o = [ox, oy, oz];
    for (const b of list) {
      if (ignoreTag && b.tag === ignoreTag) continue;
      let t0 = 0, t1 = best;
      let hit = true;
      for (let a = 0; a < 3; a++) {
        let ta = (b.min[a] - o[a]) * inv[a], tb = (b.max[a] - o[a]) * inv[a];
        if (ta > tb) { const t = ta; ta = tb; tb = t; }
        if (ta > t0) t0 = ta; if (tb < t1) t1 = tb;
        if (t0 > t1) { hit = false; break; }
      }
      if (hit && t0 < best) best = t0;
    }
    return best;
  }
  lineOfSight(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-3) return true;
    return this.raycast(a.x, a.y, a.z, dx / d, dy / d, dz / d, d, 'glass') >= d - 0.05;
  }
}
