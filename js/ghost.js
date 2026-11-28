// The ghost: model, custom keyframed animations layered on the rig, and host-side AI.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { audio } from './audio.js';

const GHOST_HEIGHT = 2.25;

// Ethereal ghost shader chunks: cold fresnel rim + noise dissolve with a glowing edge.
const GHOST_FRAG_HEAD = `#include <common>
uniform float uRim, uDissolve, uTime;
varying vec3 vGP;
float gh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float gn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const GHOST_FRAG_DISSOLVE = `#include <alphatest_fragment>
float dn = gn(vGP + vec3(0.0, uTime * 0.6, 0.0)) * 0.7 + gn(vGP * 3.1) * 0.3;
if (dn > uDissolve) discard;
float burn = smoothstep(uDissolve - 0.08, uDissolve, dn) * step(uDissolve, 0.999);`;
const GHOST_FRAG_RIM = `#include <emissivemap_fragment>
float fr = 1.0 - abs(dot(normalize(vViewPosition), normal));
totalEmissiveRadiance += vec3(0.32, 0.45, 1.0) * pow(fr, 2.6) * uRim * (0.8 + 0.2 * sin(uTime * 3.0));
totalEmissiveRadiance += vec3(0.5, 0.7, 1.4) * burn * 2.5;`;
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

// ---------------------------------------------------------------------------
// Custom animation authoring: each pose = { boneKey: [x,y,z] euler offsets (rad) applied on top of rest pose }
// ---------------------------------------------------------------------------
const BONES = {
  hips: 'Hips_01', spine1: 'Spine1_02', spine2: 'Spine2_03', spine3: 'Spine3_04', neck: 'Neck_05', head: 'Head_06',
  shL: 'Shoulder_L_07', armL: 'Arm_L_08', foreL: 'ForeArm_L_09', handL: 'Hand_L_010',
  shR: 'Shoulder_R_027', armR: 'Arm_R_028', foreR: 'ForeArm_R_029', handR: 'Hand_R_030',
  legL: 'LegUp_L_047', kneeL: 'LegLow_L_048', footL: 'Foot_L_049', legR: 'LegUp_R_051', kneeR: 'LegLow_R_00', footR: 'Foot_R_052',
};
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];

// Keyframe specs: [time, pose]. Mirrored helpers keep both arms consistent.
const ANIMS = {
  // slow, drifting float with limp arms – used while roaming
  Roam: { dur: 4.0, loop: true, keys: [
    [0, { spine1: [0.06, 0, 0.02], neck: [0.1, 0.1, 0.05], head: [0.25, 0.15, 0.2], armL: [0.1, 0, 0.05], armR: [0.1, 0, -0.05], foreL: [0, 0, 0.15], foreR: [0, 0, -0.15], legL: [-0.15, 0, 0], legR: [0.1, 0, 0], kneeL: [0.35, 0, 0], kneeR: [0.2, 0, 0] }],
    [2, { spine1: [0.1, 0, -0.03], neck: [0.15, -0.1, -0.05], head: [0.3, -0.2, -0.25], armL: [-0.05, 0, 0.1], armR: [-0.05, 0, -0.1], foreL: [0, 0, 0.25], foreR: [0, 0, -0.25], legL: [0.1, 0, 0], legR: [-0.15, 0, 0], kneeL: [0.2, 0, 0], kneeR: [0.4, 0, 0] }],
    [4, 'loop'],
  ] },
  // twitching head turns, looking around
  Search: { dur: 5.0, loop: true, keys: [
    [0, { spine1: [0.05, 0, 0], spine2: [0, 0, 0], head: [0.1, 0, 0], armL: [0.2, 0, 0], armR: [0.2, 0, 0] }],
    [0.9, { spine2: [0, 0.35, 0], neck: [0, 0.4, 0], head: [0.05, 0.55, 0.15] }],
    [1.0, { spine2: [0, 0.35, 0], neck: [0, 0.45, 0], head: [0.0, 0.7, 0.3] }], // twitch
    [2.2, { spine2: [0, 0.3, 0], neck: [0, 0.4, 0], head: [0.15, 0.6, 0.1] }],
    [3.0, { spine2: [0, -0.35, 0], neck: [0, -0.4, 0], head: [0.05, -0.6, -0.15] }],
    [3.1, { spine2: [0, -0.35, 0], neck: [0, -0.45, 0], head: [-0.1, -0.75, -0.4] }],
    [4.3, { spine2: [0, -0.2, 0], neck: [0, -0.3, 0], head: [0.2, -0.4, 0] }],
    [5.0, 'loop'],
  ] },
  // arms forward, hunched, aggressive lurching
  Hunt: { dur: 1.2, loop: true, keys: [
    [0, { spine1: [0.35, 0, 0.05], spine2: [0.15, 0, 0], neck: [-0.2, 0, 0], head: [-0.25, 0.1, 0.15], armL: [-1.1, 0, 0.2], armR: [-1.0, 0, -0.2], foreL: [-0.3, 0, 0], foreR: [-0.5, 0, 0], legL: [-0.5, 0, 0], kneeL: [0.8, 0, 0], legR: [0.2, 0, 0], kneeR: [0.3, 0, 0] }],
    [0.6, { spine1: [0.4, 0, -0.05], spine2: [0.15, 0, 0], neck: [-0.2, 0, 0], head: [-0.3, -0.1, -0.15], armL: [-1.0, 0, 0.2], armR: [-1.15, 0, -0.2], foreL: [-0.5, 0, 0], foreR: [-0.3, 0, 0], legL: [0.2, 0, 0], kneeL: [0.3, 0, 0], legR: [-0.5, 0, 0], kneeR: [0.8, 0, 0] }],
    [1.2, 'loop'],
  ] },
  // head thrown back then shrieking forward, arms spread wide
  Scream: { dur: 1.6, loop: false, keys: [
    [0, { spine1: [0, 0, 0], head: [0, 0, 0], armL: [0, 0, 0], armR: [0, 0, 0] }],
    [0.35, { spine1: [-0.3, 0, 0], spine2: [-0.2, 0, 0], neck: [-0.4, 0, 0], head: [-0.6, 0, 0], armL: [0, 0, 1.1], armR: [0, 0, -1.1], foreL: [0, 0, 0.3], foreR: [0, 0, -0.3] }],
    [0.6, { spine1: [0.45, 0, 0], spine2: [0.25, 0, 0], neck: [0.1, 0, 0], head: [0.25, 0, 0], armL: [-0.6, 0, 1.3], armR: [-0.6, 0, -1.3], foreL: [-0.4, 0, 0.2], foreR: [-0.4, 0, -0.2] }],
    [0.7, { spine1: [0.45, 0, 0], head: [0.3, 0.15, 0.2], armL: [-0.6, 0, 1.35], armR: [-0.6, 0, -1.35] }],
    [0.8, { spine1: [0.45, 0, 0], head: [0.25, -0.15, -0.2], armL: [-0.6, 0, 1.3], armR: [-0.6, 0, -1.3] }],
    [1.6, { spine1: [0.3, 0, 0], head: [0.1, 0, 0], armL: [-0.3, 0, 0.6], armR: [-0.3, 0, -0.6] }],
  ] },
  // lunge and grab
  Attack: { dur: 1.1, loop: false, keys: [
    [0, { spine1: [0.2, 0, 0], armL: [-0.6, 0, 0.3], armR: [-0.6, 0, -0.3] }],
    [0.25, { spine1: [-0.25, 0, 0], neck: [-0.3, 0, 0], head: [-0.3, 0, 0], armL: [-2.2, 0, 0.5], armR: [-2.2, 0, -0.5], foreL: [-0.2, 0, 0], foreR: [-0.2, 0, 0] }],
    [0.5, { spine1: [0.6, 0, 0], spine2: [0.3, 0, 0], neck: [0.1, 0, 0], head: [0.2, 0, 0], armL: [-1.5, 0, -0.1], armR: [-1.5, 0, 0.1], foreL: [-0.9, 0, 0], foreR: [-0.9, 0, 0], legL: [-0.6, 0, 0], kneeL: [1.0, 0, 0] }],
    [1.1, { spine1: [0.5, 0, 0], spine2: [0.2, 0, 0], head: [0.3, 0.2, 0.3], armL: [-1.3, 0, 0], armR: [-1.3, 0, 0], foreL: [-1.1, 0, 0], foreR: [-1.1, 0, 0] }],
  ] },
  // recoil from the focused flashlight beam
  Stunned: { dur: 0.9, loop: true, keys: [
    [0, { spine1: [-0.35, 0.1, 0], neck: [-0.2, 0, 0], head: [-0.4, 0.3, 0.2], armL: [-1.9, 0.3, 0.3], armR: [-1.7, -0.2, -0.4], foreL: [-1.6, 0, 0], foreR: [-1.5, 0, 0] }],
    [0.15, { spine1: [-0.4, -0.1, 0], head: [-0.5, -0.3, -0.25], armL: [-2.0, 0.3, 0.3], armR: [-1.8, -0.2, -0.4], foreL: [-1.7, 0, 0], foreR: [-1.6, 0, 0] }],
    [0.45, { spine1: [-0.3, 0.05, 0], head: [-0.35, 0.2, 0.1], armL: [-1.85, 0.3, 0.3], armR: [-1.75, -0.2, -0.4], foreL: [-1.5, 0, 0], foreR: [-1.5, 0, 0] }],
    [0.9, 'loop'],
  ] },
  // creepy idle with broken-neck tilt + finger curls
  Idle: { dur: 6.0, loop: true, keys: [
    [0, { head: [0.2, 0, 0.6], neck: [0, 0, 0.2], spine1: [0.1, 0, 0], armL: [0.05, 0, 0], armR: [0.05, 0, 0], fingersL: 0.4, fingersR: 0.4 }],
    [2.8, { head: [0.25, 0.1, 0.7], neck: [0, 0, 0.25], spine1: [0.12, 0, 0], fingersL: 0.8, fingersR: 0.6 }],
    [3.0, { head: [0.1, -0.3, -0.5], neck: [0, 0, -0.2], spine1: [0.1, 0, 0], fingersL: 0.9, fingersR: 0.9 }], // snap
    [5.5, { head: [0.15, -0.2, -0.55], neck: [0, 0, -0.2], spine1: [0.1, 0, 0], fingersL: 0.5, fingersR: 0.5 }],
    [6.0, 'loop'],
  ] },
};

// Authoring convention for arms: [x = -forward raise, y, z = outward (L) / -outward (R)]; forearms: [x = -bend].
// This rig's real axes: arms  -X = outward, +Z = forward (left) / -Z = forward (right); forearm +Z bends (left) / -Z (right).
function remap(key, o) {
  switch (key) {
    case 'armL': return [-o[2], o[1], -o[0]];
    case 'armR': return [o[2], o[1], o[0]];
    case 'foreL': return [0, o[1], -o[0]];
    case 'foreR': return [0, o[1], o[0]];
    default: return o;
  }
}

function buildClip(name, spec, bones) {
  const keys = spec.keys.slice();
  const lastReal = keys.filter((k) => k[1] !== 'loop');
  if (keys[keys.length - 1][1] === 'loop') keys[keys.length - 1] = [keys[keys.length - 1][0], keys[0][1]];
  // collect all bones touched
  const touched = new Set();
  for (const [, pose] of keys) for (const k of Object.keys(pose)) touched.add(k);
  const tracks = [];
  for (const key of touched) {
    if (key === 'fingersL' || key === 'fingersR') {
      const side = key === 'fingersL' ? 'L' : 'R';
      for (const f of FINGERS) for (let seg = 1; seg <= 3; seg++) {
        const bone = bones[`${f}${seg}_${side}`]; if (!bone) continue;
        const times = [], vals = [];
        let last = 0;
        for (const [t, pose] of keys) { const c = pose[key] ?? last; last = c; times.push(t);
          _e.set(c * 0.9, 0, 0); _q.setFromEuler(_e); const q = (bone.userData.base || bone.userData.rest).clone().multiply(_q); vals.push(q.x, q.y, q.z, q.w); }
        tracks.push(new THREE.QuaternionKeyframeTrack(bone.name + '.quaternion', times, vals));
      }
      continue;
    }
    const bone = bones[BONES[key]]; if (!bone) continue;
    const times = [], vals = [];
    let last = [0, 0, 0];
    for (const [t, pose] of keys) {
      const o = pose[key] ?? last; last = o;
      const r = remap(key, o);
      _e.set(r[0], r[1], r[2], 'XYZ'); _q.setFromEuler(_e);
      const q = (bone.userData.base || bone.userData.rest).clone().multiply(_q);
      times.push(t); vals.push(q.x, q.y, q.z, q.w);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(bone.name + '.quaternion', times, vals));
  }
  return new THREE.AnimationClip(name, spec.dur, tracks);
}

// ---------------------------------------------------------------------------
export class Ghost {
  constructor(scene, world) {
    this.scene = scene; this.world = world;
    this.root = new THREE.Group(); this.root.name = 'ghost';
    scene.add(this.root);
    this.pos = this.root.position; this.yaw = 0;
    this.state = 'dormant'; this.visible = false; this.anim = 'Idle';
    this.netTarget = null;
    this.alpha = 0;
    this.loaded = false;
    // cold glow around the ghost
    this.glow = new THREE.PointLight(0x5a78ff, 0, 5, 2);
    this.glow.position.set(0, 1.6, 0.3);
    this.root.add(this.glow);
    this.headLookTarget = null;
    this.fxU = { uRim: { value: 1.2 }, uDissolve: { value: 1 }, uTime: { value: 0 } };
  }

  async load(url, onProgress) {
    const gltf = await new GLTFLoader().loadAsync(url, onProgress);
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const h = box.max.y - box.min.y;
    const s = GHOST_HEIGHT / h;
    model.scale.multiplyScalar(s);
    model.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(model);
    model.position.y -= b2.min.y - 0.12; // float slightly above the ground
    const cx = (b2.min.x + b2.max.x) / 2, cz = (b2.min.z + b2.max.z) / 2;
    model.position.x -= cx; model.position.z -= cz;
    this.model = model;
    this.root.add(model);
    this.mats = [];
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
        const m = o.material;
        m.transparent = true; m.depthWrite = m.name !== 'Hair' && m.name !== 'Dress';
        m.userData.baseOpacity = m.opacity;
        m.emissive = new THREE.Color(0x0a1030); m.emissiveIntensity = 0.6;
        if (m.name === 'Body') { m.color = new THREE.Color(0.72, 0.74, 0.8); }
        m.alphaTest = 0.02;
        // ethereal shader: cold fresnel rim + noisy dissolve when (de)materialising
        m.onBeforeCompile = (sh) => {
          sh.uniforms.uRim = this.fxU.uRim; sh.uniforms.uDissolve = this.fxU.uDissolve; sh.uniforms.uTime = this.fxU.uTime;
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vGP;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGP = position * 6.0;');
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', GHOST_FRAG_HEAD)
            .replace('#include <alphatest_fragment>', GHOST_FRAG_DISSOLVE)
            .replace('#include <emissivemap_fragment>', GHOST_FRAG_RIM);
        };
        m.needsUpdate = true;
        this.mats.push(m);
      }
      if (o.isBone) o.userData.rest = o.quaternion.clone();
    });
    this.bones = {};
    model.traverse((o) => { if (o.isBone) this.bones[o.name] = o; });
    // shortname access for fingers: e.g. Index1_L
    for (const name of Object.keys(this.bones)) { const m = name.match(/^(Thumb|Index|Middle|Ring|Pinky)(\d)_(L|R)/); if (m) this.bones[`${m[1]}${m[2]}_${m[3]}`] = this.bones[name]; }
    this.head = this.bones[BONES.head]; this.neck = this.bones[BONES.neck];

    // eyes: glowing points placed in front of the head in world space then parented to the head bone
    const eyeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(200,220,255,0.9)'); gr.addColorStop(1, 'rgba(80,120,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    this.eyes = [];
    if (this.head) {
      this.head.updateMatrixWorld(true);
      const hp = this.head.getWorldPosition(new THREE.Vector3());
      for (const sx of [-1, 1]) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: eyeTex, color: 0xcfe0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        const wp = hp.clone().add(new THREE.Vector3(sx * 0.035 * GHOST_HEIGHT / 1.8, 0.07, 0.11));
        this.head.worldToLocal(wp); sp.position.copy(wp);
        const ws = new THREE.Vector3(); this.head.getWorldScale(ws);
        sp.scale.setScalar(0.06 / ws.x);
        this.head.add(sp); this.eyes.push(sp);
      }
    }
    // animations
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = {};
    for (const clip of gltf.animations) {
      const n = clip.name.replace('Armature|', '').replace(' ', '');
      this.actions[n] = this.mixer.clipAction(clip);
    }
    // sample a natural base pose (arms down) from the rig's own stalking clip; custom clips are authored relative to it
    const baseClip = this.actions.Stalking1 || Object.values(this.actions)[0];
    if (baseClip) {
      baseClip.reset().play(); this.mixer.update(0.0001);
      model.traverse((o) => { if (o.isBone) o.userData.base = o.quaternion.clone(); });
      baseClip.stop(); this.mixer.update(0);
    }
    for (const [name, spec] of Object.entries(ANIMS)) {
      const clip = buildClip(name, spec, this.bones);
      const a = this.mixer.clipAction(clip);
      if (!spec.loop) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions[name] = a;
    }
    this.current = null;
    this.play('Idle', 0);
    this.loaded = true;
    this.setOpacity(0);
  }

  // mapping state -> animation (both built-in and custom ones)
  animFor(state) {
    switch (state) {
      case 'roam': return this._roamAnim || 'Stalking1';
      case 'investigate': return 'Stalking3';
      case 'chase': return this.actions.Chasing ? 'Chasing' : 'Hunt';
      case 'lunge': return 'Hunt';
      case 'search': return 'Search';
      case 'attack': return 'Attack';
      case 'stunned': return 'Stunned';
      case 'scream': return 'Scream';
      case 'manifest': return 'Scream';
      default: return 'Idle';
    }
  }
  play(name, fade = 0.4) {
    if (!this.actions[name]) name = 'Idle';
    if (this.current === name) return;
    const next = this.actions[name];
    next.reset(); next.setEffectiveWeight(1); next.play();
    if (this.current && this.actions[this.current]) this.actions[this.current].crossFadeTo(next, fade, false);
    this.current = name;
  }
  setOpacity(a) {
    this.alpha = a;
    if (!this.mats) return;
    // dissolve carries most of the fade; opacity only softens the last part
    this.fxU.uDissolve.value = Math.min(1.0001, a * 1.05);
    for (const m of this.mats) m.opacity = (m.userData.baseOpacity ?? 1) * Math.min(1, 0.35 + a * 0.75);
    this.model.visible = a > 0.01;
    for (const e of this.eyes) e.material.opacity = a;
    this.glow.intensity = a * 1.6;
  }

  // ------------------------------------------------------------------ visuals (all clients)
  updateVisual(dt, camPos) {
    if (!this.loaded) return;
    // interpolate toward network target (non-host)
    if (this.netTarget) {
      const t = this.netTarget;
      const d = this.pos.distanceTo(t.pos);
      if (d > 6) this.pos.copy(t.pos); else this.pos.lerp(t.pos, Math.min(1, dt * 10));
      let dy = t.yaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.yaw += dy * Math.min(1, dt * 8);
      this.state = t.state; this.visible = t.visible;
    }
    this.root.rotation.y = this.yaw;
    const want = this.animFor(this.state);
    if (this.jumpscare) this.play('Scream', 0.05); else this.play(want, this.state === 'attack' ? 0.15 : 0.45);
    // reset procedurally-layered bones so the head-tracking offset never accumulates
    for (const b of [this.neck, this.head]) if (b && b.userData.base) b.quaternion.copy(b.userData.base);
    const speedMul = this.state === 'chase' ? 1.25 : 1;
    this.mixer.update(dt * speedMul);
    this.fxU.uTime.value = performance.now() / 1000;
    // float bob
    const t = performance.now() / 1000;
    this.model.position.y += (Math.sin(t * 1.7) * 0.05 - (this._bob || 0)); this._bob = Math.sin(t * 1.7) * 0.05;
    // head tracks the nearest player (procedural layer on top of the clip)
    if (this.head && camPos && this.alpha > 0.1 && !this.jumpscare) {
      this.root.updateMatrixWorld(true);
      const hp = this.head.getWorldPosition(_v1);
      _v2.copy(camPos).sub(hp);
      const localYaw = Math.atan2(_v2.x, _v2.z) - this.yaw;
      const a = Math.atan2(Math.sin(localYaw), Math.cos(localYaw));
      const lim = 1.1;
      const target = Math.max(-lim, Math.min(lim, a)) * (_v2.length() < 14 ? 1 : 0);
      this._headYaw = (this._headYaw || 0) + (target - (this._headYaw || 0)) * Math.min(1, dt * 4);
      this.neck && this.neck.rotateY(this._headYaw * 0.4);
      this.head.rotateY(this._headYaw * 0.6);
    }
    // opacity: fade in/out, phasing flicker
    let targetA = this.visible ? 1 : 0;
    if (this.visible && this.state !== 'chase' && this.state !== 'attack' && Math.random() < 0.02) targetA = 0.15;
    if (this.jumpscare) targetA = 1;
    const na = this.alpha + (targetA - this.alpha) * Math.min(1, dt * (targetA > this.alpha ? 2.5 : 4));
    this.setOpacity(na);
    for (const e of this.eyes) e.material.opacity = na * (0.7 + Math.random() * 0.3);
  }

  // ------------------------------------------------------------------ AI (host only)
  initBrain(map, difficulty = 1) {
    this.map = map;
    this.nodes = [...map.navNodes.values()];
    this.brain = {
      phaseTimer: 25, // grace period at start
      hunting: false, target: null, path: [], lastSeen: null, lastSeenT: 0,
      stateT: 0, stunMeter: 0, cooldown: 0, eventT: 6, difficulty, aggression: 0,
    };
    const start = this.nodes.find((n) => n.y < -1) || this.nodes[0];
    if (start) this.pos.set(start.x, start.y, start.z);
    this.state = 'dormant'; this.visible = false;
  }
  nearestNode(p, needLOS = true) {
    let best = null, bd = Infinity;
    for (const n of this.nodes) {
      const dy = Math.abs(n.y - p.y);
      if (dy > 2.2) continue;
      const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2 + dy * dy * 4;
      if (d < bd) {
        if (needLOS && d > 0.25 && !this.world.lineOfSight({ x: p.x, y: p.y + 1, z: p.z }, { x: n.x, y: n.y + 1, z: n.z })) continue;
        bd = d; best = n;
      }
    }
    return best || (needLOS ? this.nearestNode(p, false) : this.nodes[0]);
  }
  findPath(fromPos, toPos) {
    const s = this.nearestNode(fromPos), g = this.nearestNode(toPos);
    if (!s || !g) return [];
    const nodes = this.map.navNodes;
    const open = new Map([[s.id, 0]]), came = new Map(), gs = new Map([[s.id, 0]]);
    const h = (n) => Math.hypot(n.x - g.x, (n.y - g.y) * 2, n.z - g.z);
    const fs = new Map([[s.id, h(s)]]);
    let iter = 0;
    while (open.size && iter++ < 2000) {
      let cur = null, cf = Infinity;
      for (const [id] of open) { const f = fs.get(id); if (f < cf) { cf = f; cur = id; } }
      if (cur === g.id) {
        const path = [nodes.get(cur)]; let c = cur;
        while (came.has(c)) { c = came.get(c); path.unshift(nodes.get(c)); }
        return path;
      }
      open.delete(cur);
      const cn = nodes.get(cur);
      for (const nid of cn.links) {
        const nn = nodes.get(nid); if (!nn) continue;
        const tg = gs.get(cur) + Math.hypot(nn.x - cn.x, nn.y - cn.y, nn.z - cn.z);
        if (tg < (gs.get(nid) ?? Infinity)) { came.set(nid, cur); gs.set(nid, tg); fs.set(nid, tg + h(nn)); open.set(nid, 1); }
      }
    }
    return [g];
  }
  _setState(s) { if (this.state !== s) { this.state = s; this.brain.stateT = 0; } }

  // players: [{id, pos(feet), eye, alive, hidden, crouch, noise, flashOn, focus, lookDir}]
  updateBrain(dt, players, game) {
    const B = this.brain; if (!B || !this.nodes.length) return;
    B.stateT += dt; B.cooldown -= dt;
    B.aggression = game.relicsFound / game.relicsTotal;
    const alive = players.filter((p) => p.alive);
    if (!alive.length) return;
    const eye = _v1.set(this.pos.x, this.pos.y + 1.8, this.pos.z);

    // ---- hunt phase cycle ----
    if (this.state === 'dormant' || this.state === 'roam' || this.state === 'search' || this.state === 'investigate') {
      B.phaseTimer -= dt;
      if (B.phaseTimer <= 0) {
        B.hunting = !B.hunting;
        if (game.ritualActive || B.aggression >= 1) B.hunting = true;
        B.phaseTimer = B.hunting ? 35 + B.aggression * 30 : Math.max(12, 45 - B.aggression * 30) * (1 / B.difficulty);
        if (B.hunting) {
          // manifest near (but not on top of) a random player
          const p = alive[(Math.random() * alive.length) | 0];
          const far = this.nodes.filter((n) => { const d = Math.hypot(n.x - p.pos.x, n.z - p.pos.z); return d > 9 && d < 22 && Math.abs(n.y - p.pos.y) < 2; });
          const n = far.length ? far[(Math.random() * far.length) | 0] : this.nodes[(Math.random() * this.nodes.length) | 0];
          this.pos.set(n.x, n.y, n.z);
          this._setState('scream'); this.visible = true;
          game.emit({ t: 'ghostEvent', e: 'manifest', pos: this.pos.toArray() });
        } else {
          this._setState('dormant'); this.visible = false;
          game.emit({ t: 'ghostEvent', e: 'vanish', pos: this.pos.toArray() });
        }
      }
    }
    if (this.state === 'scream') { if (B.stateT > 1.6) this._setState('roam'); return; }
    if (this.state === 'attack') {
      if (B.stateT > 1.3) {
        this.visible = false; this._setState('dormant'); B.hunting = false; B.phaseTimer = 14; B.cooldown = 10;
        const n = this.nodes[(Math.random() * this.nodes.length) | 0]; this.pos.set(n.x, n.y, n.z);
      }
      return;
    }
    if (this.state === 'stunned') {
      if (B.stateT > 3.2) {
        this.visible = false; this._setState('dormant'); B.hunting = false; B.phaseTimer = 20 - B.aggression * 8; B.stunMeter = 0;
        const n = this.nodes[(Math.random() * this.nodes.length) | 0]; this.pos.set(n.x, n.y, n.z);
        game.emit({ t: 'ghostEvent', e: 'banished', pos: this.pos.toArray() });
      }
      return;
    }

    // ---- perception ----
    let seen = null, seenD = Infinity, heard = null;
    const fwdX = Math.sin(this.yaw), fwdZ = Math.cos(this.yaw);
    for (const p of alive) {
      const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, dy = p.pos.y - this.pos.y;
      const d = Math.hypot(dx, dz, dy * 1.5);
      if (p.hidden) {
        // only found if the ghost was chasing this player and is right there
        if (this.state === 'chase' && B.target === p.id && d < 3.2) { seen = p; seenD = d; }
        continue;
      }
      let range = 11 + (p.flashOn ? 7 : 0) - (p.crouch ? 4 : 0) + B.aggression * 5;
      const cos = (dx * fwdX + dz * fwdZ) / (Math.hypot(dx, dz) || 1);
      const inCone = cos > -0.1 || d < 3.5;
      if (B.hunting && d < range && inCone && this.world.lineOfSight(eye, p.eye)) { if (d < seenD) { seen = p; seenD = d; } }
      const hearR = p.noise * (16 + B.aggression * 8);
      if (B.hunting && d < hearR && !heard) heard = p;
      // flashlight focus stun
      if (this.visible && p.focus && d < 11 && p.lookDir) {
        const tx = this.pos.x - p.eye.x, ty = this.pos.y + 1.3 - p.eye.y, tz = this.pos.z - p.eye.z;
        const tl = Math.hypot(tx, ty, tz);
        const dot = (tx * p.lookDir.x + ty * p.lookDir.y + tz * p.lookDir.z) / tl;
        if (dot > 0.955 && this.world.lineOfSight(p.eye, { x: this.pos.x, y: this.pos.y + 1.3, z: this.pos.z })) {
          B.stunMeter += dt * (1.3 - B.aggression * 0.5);
        }
      }
    }
    B.stunMeter = Math.max(0, B.stunMeter - dt * 0.25);
    if (B.stunMeter > 1.6 && this.visible) { this._setState('stunned'); B.stunMeter = 0; game.emit({ t: 'ghostEvent', e: 'stunned', pos: this.pos.toArray() }); return; }

    // ---- decision ----
    if (!B.hunting) {
      // dormant: invisible, drifts around causing activity near players
      this._setState('dormant'); this.visible = false;
      B.eventT -= dt;
      if (B.eventT <= 0) {
        B.eventT = 6 + Math.random() * 10 - B.aggression * 4;
        const p = alive[(Math.random() * alive.length) | 0];
        game.ghostActivity(p, this);
      }
      this._wander(dt, 1.2, alive);
      return;
    }
    if (seen && B.cooldown <= 0) {
      if (this.state !== 'chase') game.emit({ t: 'ghostEvent', e: 'spotted', id: seen.id, pos: this.pos.toArray() });
      this._setState('chase'); B.target = seen.id; B.lastSeen = seen.pos.clone(); B.lastSeenT = 0; B.path = [];
    } else if (heard && this.state !== 'chase') {
      B.lastSeen = heard.pos.clone(); B.path = []; this._setState('investigate');
    }

    const chaseSpeed = (3.6 + B.aggression * 1.0) * (0.85 + 0.15 * B.difficulty);
    if (this.state === 'chase') {
      B.lastSeenT += dt;
      const tp = alive.find((p) => p.id === B.target);
      if (seen && seen.id === B.target) {
        // direct pursuit
        this._moveToward(seen.pos, chaseSpeed, dt);
        // catch
        const dx = seen.pos.x - this.pos.x, dz = seen.pos.z - this.pos.z;
        if (Math.hypot(dx, dz) < 1.05 && Math.abs(seen.pos.y - this.pos.y) < 1.5) {
          this._setState('attack');
          game.ghostKill(seen.id);
          return;
        }
      } else if (tp && B.lastSeenT < 5) {
        // follow to last known position (via nav when not visible)
        this._followPath(dt, chaseSpeed * 0.9, B.lastSeen);
        if (this.pos.distanceTo(B.lastSeen) < 0.8 && tp && !tp.hidden) B.lastSeen = tp.pos.clone(); // "senses" target briefly
      } else { this._setState('search'); B.path = []; }
      return;
    }
    if (this.state === 'investigate') {
      if (!B.lastSeen || this._followPath(dt, 2.2, B.lastSeen)) { this._setState('search'); B.path = []; }
      return;
    }
    if (this.state === 'search') {
      if (B.stateT > 5) this._setState('roam');
      return;
    }
    this._setState('roam');
    this._wander(dt, 1.5, alive);
  }

  _wander(dt, speed, alive) {
    const B = this.brain;
    if (!B.wanderGoal || this._followPath(dt, speed, B.wanderGoal)) {
      // bias wander toward players
      const p = alive[(Math.random() * alive.length) | 0];
      const cand = this.nodes.filter((n) => Math.hypot(n.x - p.pos.x, n.z - p.pos.z) < 16);
      const n = (cand.length && Math.random() < 0.7 ? cand : this.nodes)[(Math.random() * (cand.length && Math.random() < 0.7 ? cand.length : this.nodes.length)) | 0] || this.nodes[0];
      B.wanderGoal = new THREE.Vector3(n.x, n.y, n.z); B.path = [];
    }
  }
  // returns true when the goal is reached
  _followPath(dt, speed, goal) {
    const B = this.brain;
    if (!B.path.length || !B.pathGoal || B.pathGoal.distanceTo(goal) > 1.5) {
      B.path = this.findPath(this.pos, goal); B.pathGoal = goal.clone();
    }
    // skip to direct when visible
    const eye = { x: this.pos.x, y: this.pos.y + 1.2, z: this.pos.z };
    if (Math.abs(goal.y - this.pos.y) < 0.6 && this.pos.distanceTo(goal) < 10 && this.world.lineOfSight(eye, { x: goal.x, y: goal.y + 1.2, z: goal.z })) {
      this._moveToward(goal, speed, dt);
      return this.pos.distanceTo(goal) < 0.6;
    }
    const n = B.path[0];
    if (!n) { this._moveToward(goal, speed, dt); return this.pos.distanceTo(goal) < 0.6; }
    _v2.set(n.x, n.y, n.z);
    this._moveToward(_v2, speed, dt);
    if (this.pos.distanceTo(_v2) < 0.45) B.path.shift();
    return false;
  }
  _moveToward(target, speed, dt) {
    const dx = target.x - this.pos.x, dy = target.y - this.pos.y, dz = target.z - this.pos.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 0.01) return;
    const step = Math.min(d, speed * dt);
    this.pos.x += dx / d * step; this.pos.y += dy / d * step; this.pos.z += dz / d * step;
    const want = Math.atan2(dx, dz);
    if (Math.hypot(dx, dz) > 0.05) { let a = want - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); this.yaw += a * Math.min(1, dt * 6); }
    // open doors in the way (slam)
    if (this.map && this.visible) for (const door of this.map.doors) {
      if (!door.open && !door.locked && Math.hypot(door.pos.x - this.pos.x, door.pos.z - this.pos.z) < 1.1 && Math.abs(door.pos.y - 1.1 - this.pos.y) < 1.5) {
        this._doorCb && this._doorCb(door, true);
      }
    }
  }
  netState() { return { p: [+this.pos.x.toFixed(2), +this.pos.y.toFixed(2), +this.pos.z.toFixed(2)], y: +this.yaw.toFixed(2), s: this.state, v: this.visible ? 1 : 0 }; }
  applyNet(g) {
    if (!this.netTarget) this.netTarget = { pos: new THREE.Vector3(), yaw: 0 };
    this.netTarget.pos.set(g.p[0], g.p[1], g.p[2]); this.netTarget.yaw = g.y; this.netTarget.state = g.s; this.netTarget.visible = !!g.v;
  }
}
