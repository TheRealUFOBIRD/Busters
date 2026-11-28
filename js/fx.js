// Visual effects: volumetric flashlight beams, fake bounce lighting, ground mist, grass.
import * as THREE from 'three';
import { HOUSE, LEVEL, YARD } from './map/layout.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------------------
// Volumetric beam: an additive cone with view-angle softening + drifting dust noise.
// Its length is clipped every frame to the first wall the beam hits.
// ---------------------------------------------------------------------------
const beamVS = `
  varying float vAlong; varying vec3 vN; varying vec3 vV; varying vec3 vW;
  void main(){
    vAlong = uv.y;                      // 1 at the lens, 0 at the far end
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const beamFS = `
  uniform float uIntensity, uTime, uLen; uniform vec3 uColor;
  varying float vAlong; varying vec3 vN; varying vec3 vV; varying vec3 vW;
  float h(vec3 p){ return fract(sin(dot(p, vec3(17.1, 31.7, 11.3))) * 43758.5453); }
  float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
  void main(){
    // softer toward the silhouette of the cone
    float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
    // fade near the lens (avoid a solid blob in first person) and toward the end
    float along = smoothstep(0.0, 0.8 / uLen, 1.0 - vAlong) * smoothstep(0.0, 0.6, vAlong);
    float dust = 0.55 + 0.45 * n3(vW * 2.2 + vec3(0.0, uTime * 0.15, uTime * 0.07));
    float a = edge * along * dust * uIntensity;
    gl_FragColor = vec4(uColor * a, a);
  }`;

export class Beam {
  constructor(scene, color = 0xfff1d6, strength = 1) {
    // unit cone: tip at origin, extends along -Z for length 1, radius 1 at the end
    const geo = new THREE.CylinderGeometry(0.02, 1, 1, 28, 1, true);
    geo.translate(0, -0.5, 0); geo.rotateX(Math.PI / 2); // tip at z=0, wide end at z=-1
    // uv.y: cylinder top (tip) has v=1, bottom has v=0 — kept
    this.mat = new THREE.ShaderMaterial({
      vertexShader: beamVS, fragmentShader: beamFS, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uIntensity: { value: 0 }, uTime: { value: 0 }, uLen: { value: 1 }, uColor: { value: new THREE.Color(color) } },
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    this.strength = strength;
    scene.add(this.mesh);
    this.len = 6;
  }
  // origin/dir in world space; angle = spotlight half-angle; inten = spotlight intensity
  update(dt, world, origin, dir, angle, inten, t) {
    const visible = inten > 0.5;
    this.mesh.visible = visible;
    if (!visible) return;
    const hit = world.raycast(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, 18, 'glass');
    const target = Math.max(0.4, Math.min(16, hit));
    this.len += (target - this.len) * Math.min(1, dt * 20);
    const r = Math.tan(angle) * this.len * 0.85;
    this.mesh.position.copy(origin);
    _q.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    this.mesh.quaternion.copy(_q);
    this.mesh.scale.set(r, r, this.len);
    // long beams look denser; scale with light power
    this.mat.uniforms.uIntensity.value = Math.min(0.4, inten / 60 * 0.17) * this.strength * (0.6 + Math.min(1, this.len / 6) * 0.4);
    this.mat.uniforms.uTime.value = t;
    this.mat.uniforms.uLen.value = this.len;
  }
  dispose() { this.mesh.parent && this.mesh.parent.remove(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose(); }
}

// ---------------------------------------------------------------------------
// Fake one-bounce GI: a soft warm point light just in front of where the beam lands.
// ---------------------------------------------------------------------------
export class BounceLight {
  constructor(scene) {
    this.light = new THREE.PointLight(0xffd8b0, 0, 7, 2);
    this.light.castShadow = false;
    scene.add(this.light);
    this.pos = new THREE.Vector3();
  }
  update(dt, world, origin, dir, inten) {
    if (inten < 0.5) { this.light.intensity += (0 - this.light.intensity) * Math.min(1, dt * 15); return; }
    const hit = world.raycast(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, 20, 'glass');
    const d = Math.min(hit, 20);
    _b.copy(origin).addScaledVector(dir, Math.max(0.2, d - 0.45));
    this.pos.lerp(_b, Math.min(1, dt * 18));
    this.light.position.copy(this.pos);
    // energy that reaches the surface falls off with distance; close walls bounce a lot
    const e = hit < 20 ? inten * 0.035 * Math.min(1, 4 / (1 + d * d * 0.25)) : 0;
    this.light.intensity += (e - this.light.intensity) * Math.min(1, dt * 12);
    this.light.distance = 3.5 + Math.min(4, d * 0.5);
  }
}

// ---------------------------------------------------------------------------
// Ground mist: soft drifting billboards hugging the yard.
// ---------------------------------------------------------------------------
function mistTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const x = S / 2 + (Math.random() - 0.5) * S * 0.5, y = S / 2 + (Math.random() - 0.5) * S * 0.3, r = 18 + Math.random() * 34;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class GroundMist {
  constructor(scene, count = 140) {
    const tex = mistTexture();
    this.mat = new THREE.MeshBasicMaterial({ map: tex, color: 0x8892a8, transparent: true, opacity: 0.32, depthWrite: false, fog: true });
    const geo = new THREE.PlaneGeometry(1, 1);
    this.mesh = new THREE.InstancedMesh(geo, this.mat, count);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
    this.parts = [];
    const pad = 1.5;
    for (let i = 0; i < count; i++) {
      let x, z;
      do { x = YARD.x1 + Math.random() * (YARD.x2 - YARD.x1); z = YARD.z1 + Math.random() * (YARD.z2 - YARD.z1); }
      while (x > HOUSE.x1 - pad && x < HOUSE.x2 + pad && z > HOUSE.z1 - pad && z < HOUSE.z2 + 4);
      this.parts.push({ x, z, y: LEVEL.TERRAIN + 0.25 + Math.random() * 0.5, s: 5 + Math.random() * 7, v: 0.15 + Math.random() * 0.25, ph: Math.random() * 6.28, rot: Math.random() * 6.28 });
    }
    scene.add(this.mesh);
    this._m = new THREE.Matrix4(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3();
  }
  update(dt, camera, t) {
    const camQ = camera.quaternion;
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      p.x += p.v * dt; // slow drift with the wind (+x)
      if (p.x > YARD.x2) p.x = YARD.x1;
      if (p.x > HOUSE.x1 - 1.5 && p.x < HOUSE.x2 + 1.5 && p.z > HOUSE.z1 - 1.5 && p.z < HOUSE.z2 + 4) p.x = HOUSE.x2 + 1.6;
      this._p.set(p.x, p.y + Math.sin(t * 0.3 + p.ph) * 0.08, p.z);
      // billboard around Y only, flattened: wide and low
      _q.copy(camQ);
      this._s.set(p.s, p.s * 0.32, 1);
      this._m.compose(this._p, _q, this._s);
      this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// Grass: instanced crossed-quad tufts with an alpha texture and wind sway.
// Placed by raycasting the collision world so it never grows on paths/objects.
// ---------------------------------------------------------------------------
function grassTexture() {
  const W = 128, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const x = 8 + Math.random() * (W - 16), h = H * (0.45 + Math.random() * 0.55), lean = (Math.random() - 0.5) * 26, w = 2 + Math.random() * 3;
    const dry = Math.random();
    const col = dry < 0.55 ? `rgb(${60 + dry * 60},${66 + dry * 30},${30 + dry * 10})` : `rgb(${90 + dry * 40},${78 + dry * 20},${48})`;
    g.fillStyle = col;
    g.beginPath(); g.moveTo(x - w, H); g.quadraticCurveTo(x + lean * 0.3, H - h * 0.6, x + lean, H - h); g.quadraticCurveTo(x + lean * 0.3 + 1, H - h * 0.6, x + w, H); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Grass {
  constructor(scene, world, count = 14000) {
    const tex = grassTexture();
    const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1, color: 0xb0b0a0 });
    this.uniforms = { uTime: { value: 0 } };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.uniforms.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float sway = uv.y * uv.y;
          vec4 ip = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
          float w = sin(uTime * 1.6 + ip.x * 0.35 + ip.z * 0.2) * 0.6 + sin(uTime * 3.1 + ip.x) * 0.25;
          transformed.x += w * 0.12 * sway; transformed.z += w * 0.05 * sway;`);
      // grass normals point up for soft, even moonlight
      sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(1.0,0.0,0.0);\n#endif');
    };
    // two crossed quads, 0.55 m tall
    const q1 = new THREE.PlaneGeometry(0.7, 0.55); q1.translate(0, 0.275, 0);
    const q2 = q1.clone(); q2.rotateY(Math.PI / 2);
    const geo = mergeTwo(q1, q2);
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.receiveShadow = true; this.mesh.castShadow = false;
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion();
    let n = 0, tries = 0;
    while (n < count && tries < count * 6) {
      tries++;
      const x = YARD.x1 + 1 + Math.random() * (YARD.x2 - YARD.x1 - 2), z = YARD.z1 + 1 + Math.random() * (YARD.z2 - YARD.z1 - 2);
      if (x > HOUSE.x1 - 2 && x < HOUSE.x2 + 2 && z > HOUSE.z1 - 2 && z < HOUSE.z2 + 4.5) continue;
      // must land on bare terrain (no path, porch, stone or prop above it)
      const hit = world.raycast(x, 6, z, 0, -1, 0, 12);
      const top = 6 - hit;
      if (Math.abs(top - LEVEL.TERRAIN) > 0.004) continue;
      // keep the dirt walk/driveway bare: the exterior builds these as thin boxes above terrain,
      // so any hit higher than terrain was already rejected above.
      const sc = 0.6 + Math.random() * 0.9;
      p.set(x, LEVEL.TERRAIN, z); q.setFromAxisAngle(_up, Math.random() * Math.PI); s.set(sc, sc * (0.7 + Math.random() * 0.6), sc);
      m.compose(p, q, s); this.mesh.setMatrixAt(n++, m);
    }
    this.mesh.count = n;
    scene.add(this.mesh);
  }
  update(t) { this.uniforms.uTime.value = t; }
}
function mergeTwo(a, b) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const A = a.attributes[name].array, B = b.attributes[name].array, out = new Float32Array(A.length + B.length);
    out.set(A); out.set(B, A.length); g.setAttribute(name, new THREE.BufferAttribute(out, a.attributes[name].itemSize));
  }
  const ia = a.index.array, ib = b.index.array, na = a.attributes.position.count;
  const idx = new Uint16Array(ia.length + ib.length); idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + na;
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
