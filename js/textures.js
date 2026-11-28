// Procedural, tileable PBR texture generation (albedo + normal + roughness).
import * as THREE from 'three';

const HAS_DOM = typeof document !== 'undefined';

// ---------- seeded RNG + tileable value noise ----------
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Noise {
  constructor(seed = 1) {
    const r = mulberry(seed);
    this.p = new Uint8Array(512);
    this.v = new Float32Array(256);
    for (let i = 0; i < 256; i++) { this.p[i] = i; this.v[i] = r(); }
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = this.p[i]; this.p[i] = this.p[j]; this.p[j] = t; }
    for (let i = 0; i < 256; i++) this.p[i + 256] = this.p[i];
  }
  // periodic value noise, period in lattice cells
  n(x, y, px, py) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py;
    const x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
    const p = this.p, v = this.v;
    const a = v[p[p[x0] + y0]], b = v[p[p[x1] + y0]], c = v[p[p[x0] + y1]], d = v[p[p[x1] + y1]];
    const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  }
  // fbm over uv in [0,1), freq = base lattice cells across tile
  fbm(u, v, freq = 4, oct = 5, fx = 1, fy = 1) {
    let s = 0, amp = 0.5, f = freq, norm = 0;
    for (let o = 0; o < oct; o++) {
      const px = Math.max(1, Math.round(f * fx)), py = Math.max(1, Math.round(f * fy));
      s += amp * this.n(u * px, v * py, px, py); norm += amp; amp *= 0.5; f *= 2;
    }
    return s / norm;
  }
}

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];

function makeCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

// Generic pixel generator: fn(u,v,i,j) -> {c:[r,g,b], h:height0..1, r:rough0..1}
function generate(size, fn, opts = {}) {
  const N = size;
  const col = new Uint8ClampedArray(N * N * 4);
  const hgt = new Float32Array(N * N);
  const rgh = new Uint8ClampedArray(N * N * 4);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const o = fn(i / N, j / N, i, j);
      const k = j * N + i;
      col[k * 4] = o.c[0]; col[k * 4 + 1] = o.c[1]; col[k * 4 + 2] = o.c[2]; col[k * 4 + 3] = 255;
      hgt[k] = o.h ?? 0.5;
      const r = clamp(o.r ?? 0.8) * 255;
      rgh[k * 4] = r; rgh[k * 4 + 1] = r; rgh[k * 4 + 2] = r; rgh[k * 4 + 3] = 255;
    }
  }
  return finish(N, col, hgt, rgh, opts);
}

function finish(N, col, hgt, rgh, opts) {
  const strength = opts.normalStrength ?? 2.0;
  const nrm = new Uint8ClampedArray(N * N * 4);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const l = hgt[j * N + ((i - 1 + N) % N)], r = hgt[j * N + ((i + 1) % N)];
      const u = hgt[((j - 1 + N) % N) * N + i], d = hgt[((j + 1) % N) * N + i];
      let nx = (l - r) * strength * N / 256, ny = (u - d) * strength * N / 256, nz = 1;
      const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
      const k = (j * N + i) * 4;
      nrm[k] = (nx * 0.5 + 0.5) * 255; nrm[k + 1] = (ny * 0.5 + 0.5) * 255; nrm[k + 2] = (nz * 0.5 + 0.5) * 255; nrm[k + 3] = 255;
    }
  }
  const toTex = (data, srgb) => {
    const c = makeCanvas(N, N);
    c.getContext('2d').putImageData(new ImageData(data, N, N), 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: toTex(col, true), normalMap: toTex(nrm, false), roughnessMap: toTex(rgh, false) };
}

// Overlay a canvas-drawn pattern onto albedo/height before finishing
function generateWithCanvas(size, drawFn, pixelFn, opts) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  drawFn(g, size);
  const pat = g.getImageData(0, 0, size, size).data;
  return generate(size, (u, v, i, j) => {
    const k = (j * size + i) * 4;
    return pixelFn(u, v, i, j, [pat[k], pat[k + 1], pat[k + 2], pat[k + 3]]);
  }, opts);
}

// ---------------------------------------------------------------------------
// Texture recipes
// ---------------------------------------------------------------------------
const R = {};

// Aged wooden floor planks (planks run along U)
R.woodFloor = (o) => {
  const n = new Noise(o.seed || 11), rnd = mulberry(o.seed || 11);
  const base = hex(o.color ?? 0x5a3a22), dark = hex(o.dark ?? 0x2a170c);
  const rows = o.rows || 6, segs = 2;
  const offs = Array.from({ length: rows }, () => rnd());
  const tones = Array.from({ length: rows * segs }, () => 0.75 + rnd() * 0.45);
  return generate(o.size || 512, (u, v) => {
    const row = Math.floor(v * rows), fv = v * rows - row;
    const uu = (u + offs[row]) % 1, seg = Math.floor(uu * segs), fu = uu * segs - seg;
    const tone = tones[row * segs + seg];
    const grain = n.fbm(uu * 1, v * 1, 2, 4, 1, 24);
    const rings = Math.sin((grain * 18 + fv * 3) * Math.PI) * 0.5 + 0.5;
    const dirt = n.fbm(u, v, 3, 5);
    let t = clamp(0.35 + rings * 0.35 + (grain - 0.5) * 0.8) * tone;
    let c = mix3(dark, base, clamp(t));
    const gap = (fv < 0.03 || fv > 0.97 || fu < 0.006 || fu > 0.994);
    let h = 0.6 + rings * 0.06 - dirt * 0.05;
    if (gap) { c = [c[0] * 0.25, c[1] * 0.25, c[2] * 0.25]; h = 0.1; }
    const scuff = clamp((dirt - 0.55) * 3);
    c = mix3(c, [c[0] * 0.55, c[1] * 0.55, c[2] * 0.5], scuff);
    return { c, h, r: gap ? 0.95 : 0.55 + scuff * 0.3 + rings * 0.1 };
  }, { normalStrength: 2.5 });
};

// Furniture / dark polished wood, long grain along V
R.wood = (o) => {
  const n = new Noise(o.seed || 21);
  const base = hex(o.color ?? 0x3b2314), dark = hex(o.dark ?? 0x160b05);
  return generate(o.size || 512, (u, v) => {
    const g = n.fbm(u, v, 2, 5, 10, 1);
    const rings = Math.sin((g * 22 + u * 4) * Math.PI) * 0.5 + 0.5;
    const d = n.fbm(u, v, 4, 4);
    const c = mix3(dark, base, clamp(0.3 + rings * 0.5 + (d - 0.5) * 0.6));
    return { c, h: 0.5 + rings * 0.05, r: 0.45 + d * 0.3 };
  }, { normalStrength: 1.2 });
};

// Painted wood with peeling paint (doors, trims, window frames)
R.paintedWood = (o) => {
  const n = new Noise(o.seed || 31);
  const paint = hex(o.color ?? 0xd8d2c0), wood = hex(0x4a3524), grime = hex(0x3a3328);
  return generate(o.size || 256, (u, v) => {
    const peel = n.fbm(u, v, 6, 5);
    const g = n.fbm(u, v, 2, 4, 8, 1);
    const dirt = n.fbm(u, v, 3, 4);
    const bare = peel > 0.64;
    let c = bare ? mix3(wood, [20, 12, 6], g * 0.5) : mix3(paint, grime, clamp((dirt - 0.4) * 1.5));
    return { c, h: bare ? 0.35 : 0.6 + g * 0.03, r: bare ? 0.85 : 0.5 + dirt * 0.3 };
  }, { normalStrength: 3 });
};

// Victorian damask wallpaper, aged with water stains
R.wallpaper = (o) => {
  const n = new Noise(o.seed || 41);
  const size = o.size || 512;
  const base = o.color ?? '#5a1e22', pat = o.pattern ?? '#7a3a30';
  const draw = (g, S) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#fff';
    const motif = (cx, cy, s) => {
      g.save(); g.translate(cx, cy); g.scale(s, s);
      g.beginPath();
      for (let side = -1; side <= 1; side += 2) {
        g.moveTo(0, -60);
        g.bezierCurveTo(side * 40, -50, side * 50, -10, side * 20, 0);
        g.bezierCurveTo(side * 55, 10, side * 45, 55, 0, 62);
      }
      g.fill();
      g.globalCompositeOperation = 'destination-out';
      g.beginPath(); g.ellipse(0, 0, 10, 26, 0, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = 'source-over';
      g.beginPath(); g.arc(0, -72, 6, 0, Math.PI * 2); g.arc(0, 74, 6, 0, Math.PI * 2); g.fill();
      for (let side = -1; side <= 1; side += 2) {
        g.beginPath(); g.ellipse(side * 34, -40, 6, 14, side * 0.6, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(side * 34, 42, 6, 14, -side * 0.6, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    };
    const s = S / 512;
    for (const [x, y] of [[128, 128], [384, 384], [128, 640], [384, -128], [-128, 384], [640, 128], [384, 896 - 512], [640, 640], [-128, -128], [640, -128], [-128, 640]]) motif(x * s, y * s, s * 1.4);
    // stripes
    g.fillRect(0, 0, 3 * s, S); g.fillRect(256 * s, 0, 3 * s, S);
  };
  const b = hexStr(base), p = hexStr(pat);
  return generateWithCanvas(size, draw, (u, v, i, j, px) => {
    const m = px[0] / 255;
    const d = n.fbm(u, v, 3, 5);
    const stain = clamp((n.fbm(u * 0.5 + 0.3, v, 2, 4, 1, 1) - 0.55) * 4);
    const drip = clamp((n.fbm(u, v, 3, 3, 8, 0.5) - 0.62) * 5) * (1 - v) * 0;
    let c = mix3(b, p, m * 0.85);
    c = mix3(c, [c[0] * 0.7 + 25, c[1] * 0.6 + 18, c[2] * 0.4 + 5], stain * 0.6);
    c = mix3(c, [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], clamp((d - 0.5) * 1.6) + drip);
    return { c, h: 0.5 + m * 0.04 + d * 0.04, r: 0.75 - m * 0.15 };
  }, { normalStrength: 1.5 });
};

function hexStr(s) { const h = parseInt(s.replace('#', ''), 16); return hex(h); }

// Cracked old plaster
R.plaster = (o) => {
  const n = new Noise(o.seed || 51), n2 = new Noise((o.seed || 51) + 7);
  const base = hex(o.color ?? 0x9a9284);
  return generate(o.size || 512, (u, v) => {
    const d = n.fbm(u, v, 4, 6);
    const cr = Math.abs(n2.fbm(u, v, 3, 5) - 0.5);
    const crack = cr < 0.012 ? 1 : 0;
    const stain = clamp((n.fbm(u, v, 2, 3) - 0.5) * 3);
    let c = mix3(base, [base[0] * 0.55, base[1] * 0.5, base[2] * 0.42], stain * 0.7 + (d - 0.5) * 0.4);
    if (crack) c = [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4];
    return { c, h: 0.5 + d * 0.15 - crack * 0.3, r: 0.85 + d * 0.1 };
  }, { normalStrength: 2 });
};

// Brick (running bond)
R.brick = (o) => {
  const n = new Noise(o.seed || 61), rnd = mulberry(o.seed || 61);
  const base = hex(o.color ?? 0x6b3426), mortar = hex(o.mortar ?? 0x6d665a);
  const rows = 8, cols = 4;
  const tones = Array.from({ length: rows * cols * 2 }, () => 0.7 + rnd() * 0.5);
  return generate(o.size || 512, (u, v) => {
    const row = Math.floor(v * rows), fv = v * rows - row;
    const uu = (u + (row % 2) * 0.125) % 1;
    const col = Math.floor(uu * cols), fu = uu * cols - col;
    const isM = fv < 0.08 || fu < 0.04;
    const d = n.fbm(u, v, 8, 5);
    if (isM) return { c: mix3(mortar, [40, 38, 34], d * 0.5), h: 0.2 + d * 0.1, r: 0.95 };
    const t = tones[row * cols + col];
    const c = mix3([base[0] * t, base[1] * t, base[2] * t], [30, 22, 18], clamp((d - 0.45) * 1.5));
    return { c, h: 0.7 + d * 0.2, r: 0.8 + d * 0.15 };
  }, { normalStrength: 3 });
};

// Fieldstone / foundation
R.stone = (o) => {
  const n = new Noise(o.seed || 71);
  const base = hex(o.color ?? 0x5d5a55);
  const S = o.size || 512, cells = 7;
  const rnd = mulberry(o.seed || 71);
  const pts = [];
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) pts.push([(i + 0.2 + rnd() * 0.6) / cells, (j + 0.2 + rnd() * 0.6) / cells, 0.6 + rnd() * 0.5]);
  return generate(S, (u, v) => {
    let d1 = 9, d2 = 9, tone = 1;
    for (const p of pts) {
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const dx = u - p[0] - ox, dy = v - p[1] - oy, d = dx * dx + dy * dy;
        if (d < d1) { d2 = d1; d1 = d; tone = p[2]; } else if (d < d2) d2 = d;
      }
    }
    const edge = Math.sqrt(d2) - Math.sqrt(d1);
    const dn = n.fbm(u, v, 6, 5);
    const m = edge < 0.012;
    const c = m ? [38, 36, 33] : mix3([base[0] * tone, base[1] * tone, base[2] * tone], [25, 28, 20], clamp((dn - 0.5) * 2));
    return { c, h: m ? 0.1 : 0.5 + clamp(edge * 8) * 0.3 + dn * 0.2, r: 0.9 };
  }, { normalStrength: 3 });
};

// Concrete / basement floor
R.concrete = (o) => {
  const n = new Noise(o.seed || 81);
  const base = hex(o.color ?? 0x5c5a55);
  return generate(o.size || 512, (u, v) => {
    const d = n.fbm(u, v, 5, 6);
    const wet = clamp((n.fbm(u, v, 2, 3) - 0.55) * 3);
    const c = mix3(base, [base[0] * 0.5, base[1] * 0.48, base[2] * 0.45], clamp((d - 0.5) * 2 + wet * 0.5));
    return { c, h: 0.5 + d * 0.15, r: 0.9 - wet * 0.55 };
  });
};

// Ceramic tile (checker or plain)
R.tile = (o) => {
  const n = new Noise(o.seed || 91);
  const a = hex(o.color ?? 0xd8d4c8), b = hex(o.color2 ?? (o.checker ? 0x1c1c1c : 0xd8d4c8));
  const cells = o.cells || 8;
  return generate(o.size || 512, (u, v) => {
    const i = Math.floor(u * cells), j = Math.floor(v * cells);
    const fu = u * cells - i, fv = v * cells - j;
    const gr = fu < 0.04 || fv < 0.04;
    const d = n.fbm(u, v, 6, 5);
    const grime = clamp((d - 0.5) * 2.2);
    if (gr) return { c: mix3([90, 85, 75], [30, 28, 22], grime), h: 0.2, r: 0.95 };
    let c = (i + j) % 2 ? b : a;
    c = mix3(c, [c[0] * 0.6 + 20, c[1] * 0.58 + 15, c[2] * 0.5], grime * 0.7);
    return { c, h: 0.6, r: 0.18 + grime * 0.5 };
  }, { normalStrength: 2 });
};

// Carpet / rug with border pattern
R.carpet = (o) => {
  const n = new Noise(o.seed || 101);
  const a = hex(o.color ?? 0x4a1214), b = hex(o.color2 ?? 0x8a6a2a);
  return generate(o.size || 512, (u, v) => {
    const fib = n.fbm(u, v, 64, 2);
    const d = n.fbm(u, v, 4, 4);
    const pu = Math.abs(u - 0.5) * 2, pv = Math.abs(v - 0.5) * 2;
    const pat = (Math.sin(pu * 18) * Math.sin(pv * 18) > 0.4 ? 1 : 0) * (Math.max(pu, pv) < 0.75 ? 1 : 0) + (Math.max(pu, pv) > 0.85 && Math.max(pu, pv) < 0.9 ? 1 : 0);
    let c = mix3(a, b, pat * 0.7);
    c = mix3(c, [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5], clamp(fib * 0.6 + (d - 0.5)));
    return { c, h: fib, r: 0.97 };
  }, { normalStrength: 1 });
};

// Fabric (upholstery / curtains / bedsheets)
R.fabric = (o) => {
  const n = new Noise(o.seed || 111);
  const a = hex(o.color ?? 0x5a4a3a);
  return generate(o.size || 256, (u, v, i, j) => {
    const weave = ((i + (j % 2)) % 2) * 0.15 + ((j >> 1) % 2) * 0.05;
    const d = n.fbm(u, v, 4, 5);
    const c = mix3(a, [a[0] * 0.5, a[1] * 0.45, a[2] * 0.4], clamp(weave + (d - 0.5) * 1.2));
    return { c, h: 0.5 + weave, r: 0.95 };
  }, { normalStrength: 0.8 });
};

// Overgrown dead grass
R.grass = (o) => {
  const n = new Noise(o.seed || 121), n2 = new Noise(122);
  return generate(o.size || 512, (u, v) => {
    const blades = n.fbm(u, v, 48, 3, 1, 3);
    const patch = n2.fbm(u, v, 3, 5);
    const dry = clamp((patch - 0.45) * 2.5);
    let c = mix3([38, 46, 22], [74, 66, 40], dry);
    c = mix3([c[0] * 0.4, c[1] * 0.4, c[2] * 0.4], c, blades);
    const mud = clamp((0.35 - patch) * 4);
    c = mix3(c, [42, 34, 24], mud);
    return { c, h: blades * 0.6 + patch * 0.4, r: 0.95 - mud * 0.2 };
  }, { normalStrength: 2 });
};

R.dirt = (o) => {
  const n = new Noise(o.seed || 131);
  return generate(o.size || 512, (u, v) => {
    const d = n.fbm(u, v, 6, 6);
    const pebble = n.fbm(u, v, 32, 2) > 0.72;
    let c = mix3([34, 26, 18], [78, 62, 44], d);
    if (pebble) c = mix3(c, [95, 90, 82], 0.6);
    return { c, h: d + (pebble ? 0.3 : 0), r: 0.95 };
  }, { normalStrength: 2.5 });
};

// Asphalt roof shingles (rows along U, V is down-slope)
R.shingles = (o) => {
  const n = new Noise(o.seed || 141), rnd = mulberry(141);
  const base = hex(o.color ?? 0x2b2b2e);
  const rows = 8, cols = 8;
  const tones = Array.from({ length: rows * cols }, () => 0.7 + rnd() * 0.5);
  return generate(o.size || 512, (u, v) => {
    const row = Math.floor(v * rows), fv = v * rows - row;
    const uu = (u + (row % 2) * 0.0625) % 1, col = Math.floor(uu * cols), fu = uu * cols - col;
    const t = tones[row * cols + col];
    const d = n.fbm(u, v, 16, 4);
    const moss = clamp((n.fbm(u, v, 3, 4) - 0.55) * 3);
    let c = [base[0] * t, base[1] * t, base[2] * t];
    c = mix3(c, [50, 60, 32], moss * 0.7);
    const edge = fu < 0.02 || fv > 0.92;
    return { c: edge ? [12, 12, 12] : c, h: edge ? 0.1 : 0.3 + fv * 0.5 + d * 0.1, r: 0.9 };
  }, { normalStrength: 3 });
};

// Weathered clapboard siding (boards along U)
R.siding = (o) => {
  const n = new Noise(o.seed || 151);
  const paint = hex(o.color ?? 0x8f8b80);
  const rows = 10;
  return generate(o.size || 512, (u, v) => {
    const row = Math.floor(v * rows), fv = v * rows - row;
    const g = n.fbm(u, v, 2, 4, 12, 1);
    const peel = n.fbm(u, v, 5, 5) > 0.63;
    const dirt = n.fbm(u, v, 2, 4);
    let c = peel ? mix3([60, 50, 40], [30, 24, 18], g) : mix3(paint, [50, 52, 45], clamp((dirt - 0.35) * 1.4));
    c = mix3(c, [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4], clamp((fv - 0.85) * 6));
    return { c, h: fv * 0.8 + g * 0.05, r: peel ? 0.9 : 0.7 };
  }, { normalStrength: 3 });
};

// Rusty metal
R.metal = (o) => {
  const n = new Noise(o.seed || 161);
  const base = hex(o.color ?? 0x5a5a5e);
  return generate(o.size || 256, (u, v) => {
    const d = n.fbm(u, v, 5, 6);
    const rust = clamp((n.fbm(u, v, 3, 5) - 0.45) * (o.rust ?? 2.5));
    const c = mix3(base, [96, 48, 22], rust);
    return { c, h: 0.5 + rust * 0.2 + d * 0.05, r: 0.35 + rust * 0.6 };
  }, { normalStrength: 1.5 });
};

// Marble (fireplace, bathroom)
R.marble = (o) => {
  const n = new Noise(o.seed || 171);
  const a = hex(o.color ?? 0xcfcac0), b = hex(o.vein ?? 0x4a4640);
  return generate(o.size || 512, (u, v) => {
    const t = n.fbm(u, v, 3, 6);
    const vein = Math.pow(1 - Math.abs(Math.sin((u * 3 + t * 6) * Math.PI)), 12);
    const c = mix3(a, b, clamp(vein * 0.8 + (t - 0.5) * 0.3));
    return { c, h: 0.5, r: 0.15 + t * 0.2 };
  }, { normalStrength: 0.3 });
};

// Tree bark
R.bark = (o) => {
  const n = new Noise(o.seed || 181);
  return generate(o.size || 256, (u, v) => {
    const f = n.fbm(u, v, 3, 5, 6, 1);
    const ridge = Math.abs(Math.sin(f * 20));
    const c = mix3([20, 16, 12], [70, 60, 50], ridge);
    return { c, h: ridge, r: 0.95 };
  }, { normalStrength: 4 });
};

// Wood paneling / wainscot (vertical boards + rails)
R.panel = (o) => {
  const n = new Noise(o.seed || 191);
  const base = hex(o.color ?? 0x3a2214);
  return generate(o.size || 512, (u, v) => {
    const g = n.fbm(u, v, 2, 5, 1, 12);
    const fu = (u * 4) % 1, fv = (v * 2) % 1;
    const inset = fu > 0.12 && fu < 0.88 && fv > 0.1 && fv < 0.9;
    const bevel = inset && (fu < 0.16 || fu > 0.84 || fv < 0.14 || fv > 0.86);
    let c = mix3([18, 10, 5], base, clamp(0.5 + (g - 0.5) * 1.5));
    if (bevel) c = [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6];
    return { c, h: inset ? (bevel ? 0.45 : 0.4) : 0.6, r: 0.5 + g * 0.2 };
  }, { normalStrength: 2.5 });
};

const cache = new Map();
export function makeTexSet(recipe, opts = {}) {
  if (!HAS_DOM) return null;
  const key = recipe + JSON.stringify(opts);
  if (cache.has(key)) return cache.get(key);
  const set = R[recipe](opts);
  cache.set(key, set);
  return set;
}

// ---------------------------------------------------------------------------
// Decal textures (transparent): blood, handprint, scratches, writing
// ---------------------------------------------------------------------------
export function makeDecal(kind, seed = 1) {
  if (!HAS_DOM) return null;
  const key = 'decal_' + kind + seed;
  if (cache.has(key)) return cache.get(key);
  const S = 256, c = makeCanvas(S, S), g = c.getContext('2d');
  const r = mulberry(seed * 977 + kind.length);
  g.clearRect(0, 0, S, S);
  if (kind === 'blood' || kind === 'bloodpool') {
    g.fillStyle = 'rgba(70,4,4,0.95)';
    const blobs = kind === 'bloodpool' ? 14 : 7;
    for (let i = 0; i < blobs; i++) {
      g.beginPath();
      g.ellipse(S / 2 + (r() - 0.5) * S * 0.45, S / 2 + (r() - 0.5) * S * 0.45, 15 + r() * 45, 10 + r() * 35, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(S / 2 + (r() - 0.5) * S * 0.9, S / 2 + (r() - 0.5) * S * 0.9, 1 + r() * 5, 0, 7); g.fill(); }
  } else if (kind === 'drips') {
    g.fillStyle = 'rgba(60,4,4,0.9)';
    for (let i = 0; i < 12; i++) { const x = r() * S, w = 3 + r() * 7, h = 40 + r() * 200; g.fillRect(x, 0, w, h); g.beginPath(); g.arc(x + w / 2, h, w * 0.8, 0, 7); g.fill(); }
    g.fillRect(0, 0, S, 18);
  } else if (kind === 'hand') {
    g.fillStyle = 'rgba(80,6,6,0.9)';
    g.beginPath(); g.ellipse(128, 150, 42, 52, 0, 0, 7); g.fill();
    const fingers = [[-38, -40, -0.5], [-16, -75, -0.15], [8, -82, 0], [30, -70, 0.15], [52, -10, 0.9]];
    for (const [x, y, a] of fingers) { g.save(); g.translate(128 + x, 150 + y); g.rotate(a); g.beginPath(); g.ellipse(0, -10, 10, 34, 0, 0, 7); g.fill(); g.restore(); }
    g.fillRect(100, 190, 50, 60);
  } else if (kind === 'scratches') {
    g.strokeStyle = 'rgba(20,10,8,0.9)'; g.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const ox = 40 + k * 60;
      for (let f = 0; f < 4; f++) { g.lineWidth = 3 + r() * 3; g.beginPath(); g.moveTo(ox + f * 14, 20 + r() * 20); g.bezierCurveTo(ox + f * 14 + 10, 90, ox + f * 14 - 6, 160, ox + f * 14 + 8, 230 - r() * 30); g.stroke(); }
    }
  } else if (kind === 'getout' || kind === 'writing') {
    g.fillStyle = 'rgba(90,6,6,0.92)';
    g.font = 'bold 72px Georgia, serif'; g.textAlign = 'center';
    const words = kind === 'getout' ? ['GET', 'OUT'] : ['SHE', 'SEES'];
    g.fillText(words[0], 128, 110); g.fillText(words[1], 128, 190);
    for (let i = 0; i < 18; i++) { const x = 40 + r() * 176, y = 110 + r() * 90; g.fillRect(x, y, 3, 20 + r() * 50); }
  } else if (kind === 'stain' || kind === 'mold') {
    const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    const col = kind === 'mold' ? '30,40,20' : '50,35,15';
    grd.addColorStop(0, `rgba(${col},0.75)`); grd.addColorStop(0.6, `rgba(${col},0.4)`); grd.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${col},${r() * 0.4})`; g.beginPath(); g.arc(r() * S, r() * S, r() * 20, 0, 7); g.fill(); }
  } else if (kind === 'pentagram') {
    g.strokeStyle = 'rgba(140,10,10,0.95)'; g.lineWidth = 7;
    g.beginPath(); g.arc(128, 128, 118, 0, 7); g.stroke();
    g.beginPath(); g.arc(128, 128, 100, 0, 7); g.stroke();
    g.beginPath();
    for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * (Math.PI * 4 / 5); const x = 128 + Math.cos(a) * 100, y = 128 + Math.sin(a) * 100; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    g.font = '20px serif'; g.fillStyle = 'rgba(140,10,10,0.9)';
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.save(); g.translate(128 + Math.cos(a) * 109, 128 + Math.sin(a) * 109); g.rotate(a + Math.PI / 2); g.fillText('ᚱᛟᚦᛗᛉᛞᚨᛁᛃᛇᛈᛊ'[i], -6, 7); g.restore(); }
  } else if (kind === 'footprints') {
    g.fillStyle = 'rgba(30,20,12,0.7)';
    for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(100 + (i % 2) * 50, 220 - i * 60, 14, 26, 0, 0, 7); g.fill(); }
  } else if (kind === 'cobweb') {
    g.strokeStyle = 'rgba(220,220,210,0.55)'; g.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 256, Math.sin(a) * 256); g.stroke(); }
    for (let k = 1; k < 9; k++) {
      g.beginPath();
      for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2, rr = k * 28 + Math.sin(i * 1.7) * 4; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? g.quadraticCurveTo(x * 0.9, y * 0.9, x, y) : g.moveTo(x, y); }
      g.stroke();
    }
  } else if (kind === 'portrait') {
    // dark creepy portrait painting
    const grd = g.createLinearGradient(0, 0, 0, S); grd.addColorStop(0, '#1a140c'); grd.addColorStop(1, '#0a0806');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    g.fillStyle = '#2a2018'; g.beginPath(); g.ellipse(128, 250, 90, 80, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#6a5a48'; g.beginPath(); g.ellipse(128, 115, 42, 55, 0, 0, 7); g.fill();
    g.fillStyle = '#120c08'; g.beginPath(); g.ellipse(128, 85, 50, 40, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#000'; g.beginPath(); g.ellipse(112, 112, 8, 6, 0, 0, 7); g.ellipse(144, 112, 8, 6, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(200,0,0,0.8)'; g.beginPath(); g.arc(112, 112, 2, 0, 7); g.arc(144, 112, 2, 0, 7); g.fill();
    g.strokeStyle = '#2a1a10'; g.lineWidth = 2; g.beginPath(); g.moveTo(115, 145); g.quadraticCurveTo(128, 140, 141, 145); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}
