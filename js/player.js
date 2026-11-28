// Local first-person player: movement, head bob/wobble, flashlight in hand.
import * as THREE from 'three';
import { settings, QUALITY } from './settings.js';
import { getMat } from './materials.js';
import { audio } from './audio.js';
import { HOUSE, LEVEL } from './map/layout.js';

const STAND_H = 1.75, CROUCH_H = 1.15;
const SPEED = { sneak: 1.35, walk: 2.7, sprint: 5.1 };

export function makeFlashlightCookie() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.18, '#f4f0e4'); gr.addColorStop(0.22, '#b8b4a8'); gr.addColorStop(0.42, '#9a968a');
  gr.addColorStop(0.47, '#d8d4c8'); gr.addColorStop(0.55, '#555'); gr.addColorStop(0.85, '#1a1a1a'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  // lens imperfections
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.beginPath(); g.arc(S / 2 + (Math.random() - 0.5) * S * 0.5, S / 2 + (Math.random() - 0.5) * S * 0.5, Math.random() * 20, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildFlashlightModel() {
  const g = new THREE.Group();
  const metal = getMat('iron');
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 14), metal);
  body.rotation.x = Math.PI / 2; g.add(body);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0195, 0.0195, 0.11, 14), getMat('rubber'));
  grip.rotation.x = Math.PI / 2; grip.position.z = 0.03; g.add(grip);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.019, 0.04, 14), metal);
  neck.rotation.x = Math.PI / 2; neck.position.z = -0.12; g.add(neck);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.035, 16), metal);
  head.rotation.x = Math.PI / 2; head.position.z = -0.155; g.add(head);
  const lensMat = new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xfff2cc, emissiveIntensity: 3 });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 16), lensMat);
  lens.position.z = -0.1735; lens.rotation.y = Math.PI; g.add(lens);
  const btn = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.006, 0.018), getMat('rubber'));
  btn.position.set(0, 0.02, -0.05); g.add(btn);
  g.userData.lens = lensMat;
  return g;
}

function buildHand() {
  // gloved hand wrapped around the flashlight + sleeve
  const g = new THREE.Group();
  const glove = new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.85 });
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x2a2e26, roughness: 0.95 });
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.085), glove);
  palm.position.set(0.022, -0.012, 0.03); g.add(palm);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0085, 6, 10, Math.PI * 1.2), glove);
    f.rotation.set(0, Math.PI / 2, -0.4); f.position.set(-0.004, 0, 0.065 - i * 0.021); g.add(f);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.035, 4, 8), glove);
  thumb.rotation.set(Math.PI / 2.4, 0, 0.5); thumb.position.set(-0.012, 0.022, 0.0); g.add(thumb);
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.08, 12), glove);
  wrist.rotation.x = Math.PI / 2 - 0.25; wrist.position.set(0.03, -0.03, 0.105); g.add(wrist);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.4, 12), sleeve);
  arm.rotation.x = Math.PI / 2 - 0.3; arm.position.set(0.05, -0.08, 0.32); g.add(arm);
  return g;
}

export class Player {
  constructor(renderer, world) {
    this.r = renderer; this.world = world;
    this.camera = renderer.camera;
    this.body = { pos: new THREE.Vector3(0, 0, 20), vel: new THREE.Vector3(), radius: 0.3, height: STAND_H, onGround: false, stepHeight: 0.42 };
    this.yaw = 0; this.pitch = 0;
    this.mode = 'walk';
    this.stamina = 1; this.battery = 1;
    this.flashOn = true; this.focus = false;
    this.alive = true; this.hidden = null;
    this.bobT = 0; this.bobAmp = 0; this.lastStepSign = 1;
    this.eyeOffset = 0; this.landDip = 0; this.roll = 0; this.prevYaw = 0; this.prevPitch = 0;
    this.noise = 0; this.fear = 0; this.exhausted = false;
    this.swayX = 0; this.swayY = 0;
    this.camSmoothY = null;

    // hand + flashlight rig attached to camera
    this.hand = new THREE.Group();
    this.camera.add(this.hand);
    this.hand.position.set(0.2, -0.2, -0.38);
    this.flashModel = buildFlashlightModel();
    this.hand.add(this.flashModel);
    this.handMesh = buildHand(); this.hand.add(this.handMesh);
    // first person: never show our own lens glare; add a faint spill so hand + torch read in the dark
    this.flashModel.traverse((o) => { if (o.isMesh && o.material === this.flashModel.userData.lens) o.visible = false; });
    this.spill = new THREE.PointLight(0xffe2c0, 0.06, 0.9, 2); this.spill.position.set(-0.05, 0.08, -0.25); this.hand.add(this.spill);
    this.hand.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    this.spot = new THREE.SpotLight(0xfff1d6, 60, 34, 0.52, 0.55, 1.6);
    this.spot.map = makeFlashlightCookie();
    this.spot.position.set(0, 0, -0.17);
    this.spot.castShadow = true;
    this.spot.shadow.camera.near = 0.15; this.spot.shadow.camera.far = 34;
    this.spot.shadow.bias = -0.00015; this.spot.shadow.normalBias = 0.02;
    this.spotTarget = new THREE.Object3D(); this.spotTarget.position.set(0, 0, -5);
    this.flashModel.add(this.spot, this.spotTarget); this.spot.target = this.spotTarget;
    // faint fill so close surfaces in the beam scatter some light back
    this.fill = new THREE.PointLight(0xffe8c8, 0.5, 4, 2);
    this.fill.position.set(0, 0, -1.1); this.flashModel.add(this.fill);
    this.applySettings();
  }
  applySettings() {
    const q = QUALITY[settings.quality];
    this.spot.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    if (this.spot.shadow.map) { this.spot.shadow.map.dispose(); this.spot.shadow.map = null; }
    this.spot.castShadow = settings.shadows;
  }
  teleport(x, y, z, yaw = 0) {
    this.body.pos.set(x, y, z); this.body.vel.set(0, 0, 0); this.yaw = yaw; this.pitch = 0; this.camSmoothY = null; this.hidden = null;
  }
  get eyeHeight() { return this.body.height - 0.12; }
  get position() { return this.body.pos; }
  surface() {
    const p = this.body.pos;
    const inside = p.x > HOUSE.x1 && p.x < HOUSE.x2 && p.z > HOUSE.z1 && p.z < HOUSE.z2;
    if (p.y < LEVEL.BASEMENT + 0.5) return 'stone';
    if (!inside) return p.y > LEVEL.TERRAIN + 0.3 ? 'wood' : 'grass';
    return this.surfaceHint || 'wood';
  }

  update(dt, input, game) {
    const K = settings.keys, cam = this.camera, b = this.body;
    // --- look ---
    const sens = 0.0022 * settings.sensitivity;
    if (!this.dead) {
      this.yaw -= input.mouse.dx * sens;
      this.pitch -= input.mouse.dy * sens * (settings.invertY ? -1 : 1);
      this.pitch = Math.max(-1.52, Math.min(1.52, this.pitch));
    }
    if (this.hidden) return this._updateHidden(dt, input, game);
    if (!this.alive) return;

    // --- movement intent ---
    const fwd = (input.down(K.forward) ? 1 : 0) - (input.down(K.back) ? 1 : 0);
    const str = (input.down(K.right) ? 1 : 0) - (input.down(K.left) ? 1 : 0);
    const moving = fwd !== 0 || str !== 0;
    const wantCrouch = input.down(K.crouch) || input.down('KeyC');
    let wantSprint = input.down(K.sprint) && fwd > 0 && !wantCrouch && !this.exhausted;
    this.mode = wantCrouch ? 'sneak' : wantSprint && moving ? 'sprint' : 'walk';
    // stamina
    if (this.mode === 'sprint') { this.stamina -= dt / 6.5; if (this.stamina <= 0) { this.stamina = 0; this.exhausted = true; } }
    else { this.stamina = Math.min(1, this.stamina + dt / (moving ? 9 : 5)); if (this.stamina > 0.35) this.exhausted = false; }
    // crouch height (check headroom before standing)
    const targetH = wantCrouch ? CROUCH_H : STAND_H;
    if (targetH > b.height) {
      const free = this.world.raycast(b.pos.x, b.pos.y + b.height - 0.02, b.pos.z, 0, 1, 0, STAND_H - b.height + 0.05);
      if (free > STAND_H - b.height) b.height = Math.min(STAND_H, b.height + dt * 4);
    } else b.height = Math.max(targetH, b.height - dt * 5);

    const speed = SPEED[this.mode] * (this.exhausted ? 0.8 : 1);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let mx = -sy * fwd + cy * str, mz = -cy * fwd - sy * str;
    const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const accel = b.onGround ? 12 : 2.5;
    const tx = moving ? mx * speed : 0, tz = moving ? mz * speed : 0;
    b.vel.x += (tx - b.vel.x) * Math.min(1, accel * dt);
    b.vel.z += (tz - b.vel.z) * Math.min(1, accel * dt);
    if (input.hit(K.jump) && b.onGround && this.mode !== 'sneak') { b.vel.y = 4.6; b.onGround = false; this.noise = Math.max(this.noise, 0.5); }
    const wasAir = !b.onGround, vyBefore = b.vel.y;
    this.world.move(b, dt);
    if (wasAir && b.onGround && vyBefore < -3) { this.landDip = Math.min(0.12, -vyBefore * 0.015); audio.footstep(b.pos, this.surface(), 1.3); this.noise = Math.max(this.noise, 0.6); }

    // --- head bob / wobble ---
    const hs = Math.hypot(b.vel.x, b.vel.z);
    const freq = { sneak: 1.35, walk: 1.85, sprint: 2.7 }[this.mode];
    const ampT = b.onGround ? Math.min(1, hs / SPEED[this.mode]) * { sneak: 0.6, walk: 1, sprint: 1.7 }[this.mode] : 0;
    this.bobAmp += (ampT - this.bobAmp) * Math.min(1, dt * 8);
    this.bobT += dt * freq * Math.PI * 2 * (hs > 0.1 ? 1 : 0);
    const hb = settings.headBob;
    const bobY = Math.abs(Math.sin(this.bobT)) * 0.055 * this.bobAmp * hb - 0.03 * this.bobAmp * hb;
    const bobX = Math.cos(this.bobT) * 0.035 * this.bobAmp * hb;
    // footsteps at each half-cycle
    const sgn = Math.sign(Math.sin(this.bobT));
    if (sgn !== this.lastStepSign && hs > 0.5 && b.onGround) {
      this.lastStepSign = sgn;
      const vol = { sneak: 0.25, walk: 0.7, sprint: 1.2 }[this.mode];
      audio.footstep(b.pos, this.surface(), vol);
      this.noise = Math.max(this.noise, { sneak: 0.08, walk: 0.35, sprint: 1 }[this.mode]);
      if (game) game.onFootstep(this.mode);
    }
    this.noise = Math.max(0, this.noise - dt * 0.8);

    // smooth stairs: camera follows feet with lag
    const eye = b.pos.y + this.eyeHeight;
    if (this.camSmoothY === null || Math.abs(this.camSmoothY - eye) > 1.2) this.camSmoothY = eye;
    this.camSmoothY += (eye - this.camSmoothY) * Math.min(1, dt * 14);
    this.landDip *= Math.pow(0.02, dt);

    // breathing idle sway + fear wobble + exhaustion
    const t = performance.now() / 1000;
    const breath = Math.sin(t * (this.exhausted ? 3.2 : 1.4)) * (this.exhausted ? 0.012 : 0.004);
    const fearWob = this.fear * 0.02 * hb;
    // strafe / turn roll
    const dYaw = this.yaw - this.prevYaw; this.prevYaw = this.yaw;
    const rollT = -str * 0.018 * hb + Math.sin(this.bobT) * 0.008 * this.bobAmp * hb - dYaw * 0.6 * hb + Math.sin(t * 0.9) * fearWob;
    this.roll += (rollT - this.roll) * Math.min(1, dt * 6);

    cam.position.set(b.pos.x + cy * bobX, this.camSmoothY + bobY - this.landDip + breath, b.pos.z - sy * bobX);
    cam.rotation.set(0, 0, 0); cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw + Math.sin(t * 0.7) * fearWob * 0.5;
    cam.rotation.x = this.pitch + Math.cos(this.bobT * 2) * 0.004 * this.bobAmp * hb + Math.sin(t * 1.1) * fearWob * 0.4;
    cam.rotation.z = this.roll;

    this._updateHand(dt, input, game, dYaw);
  }

  _updateHand(dt, input, game, dYaw) {
    // inertia sway: hand lags behind view rotation
    const dPitch = this.pitch - this.prevPitch; this.prevPitch = this.pitch;
    this.swayX += (-dYaw * 0.9 - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (dPitch * 0.9 - this.swayY) * Math.min(1, dt * 10);
    const bt = this.bobT, a = this.bobAmp * settings.headBob;
    const sprintTuck = this.mode === 'sprint' ? 1 : 0;
    this._tuck = (this._tuck || 0) + (sprintTuck - (this._tuck || 0)) * Math.min(1, dt * 6);
    const focusPush = this.focus ? 1 : 0;
    this._fp = (this._fp || 0) + (focusPush - (this._fp || 0)) * Math.min(1, dt * 8);
    this.hand.position.set(
      0.2 + Math.cos(bt) * 0.012 * a - this.swayX * 0.4 + this._tuck * 0.04 - this._fp * 0.06,
      -0.2 + Math.abs(Math.sin(bt)) * 0.01 * a - this.swayY * 0.4 - this._tuck * 0.05 + this._fp * 0.04,
      -0.38 + this._fp * -0.08);
    this.hand.rotation.set(this.swayY * 1.2 + this._tuck * -0.35 + Math.sin(bt) * 0.02 * a, this.swayX * 1.5 + 0.05 + this._tuck * 0.4, Math.cos(bt) * 0.03 * a);

    // flashlight
    const K = settings.keys;
    if (input.hit(K.flashlight) || input.mouse.leftPressed) { if (this.battery > 0) { this.flashOn = !this.flashOn; audio.click(); } }
    this.focus = this.flashOn && input.mouse.right && this.battery > 0;
    const drain = this.flashOn ? (this.focus ? 1 / 22 : 1 / 260) : 0;
    this.battery = Math.max(0, this.battery - drain * dt);
    if (this.battery <= 0 && this.flashOn) { this.flashOn = false; audio.click(); }
    let inten = this.flashOn ? (this.focus ? 140 : 60) : 0;
    // low battery & ghost interference flicker
    if (this.flashOn && this.battery < 0.15 && Math.random() < (0.15 - this.battery) * 0.6) inten *= Math.random() * 0.3;
    if (this.flashOn && game && game.ghostInterference > 0 && Math.random() < game.ghostInterference * 0.35) inten *= Math.random() * 0.15;
    this.spot.intensity = inten * (0.55 + 0.45 * Math.min(1, this.battery * 4));
    this.spot.angle += ((this.focus ? 0.3 : 0.52) - this.spot.angle) * Math.min(1, dt * 8);
    this.fill.intensity = inten > 0 ? 0.6 : 0;
    this.spill.intensity = inten > 0 ? 0.06 : 0.01;
    this.flashModel.userData.lens.emissiveIntensity = inten > 0 ? 3 : 0.05;
  }

  enterHide(h) {
    this.hidden = h; this.body.vel.set(0, 0, 0);
    this._preHide = this.body.pos.clone();
    this.yaw = h.yaw; this.pitch = 0;
    audio.door(h.pos, true);
  }
  exitHide() {
    const h = this.hidden; if (!h) return;
    this.hidden = null;
    this.hand.visible = true;
    if (this._preHide) this.body.pos.copy(this._preHide);
    this.camSmoothY = null;
    audio.door(h.pos, false);
    return h;
  }
  _updateHidden(dt, input, game) {
    const h = this.hidden, cam = this.camera;
    // limited look while hiding
    const d = ((this.yaw - h.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    if (Math.abs(d) > 0.9) this.yaw = h.yaw + Math.sign(d) * 0.9;
    this.pitch = Math.max(-0.6, Math.min(0.5, this.pitch));
    const t = performance.now() / 1000;
    cam.position.set(h.pos.x, h.pos.y + 1.55 + Math.sin(t * 1.6) * 0.006, h.pos.z);
    cam.rotation.order = 'YXZ'; cam.rotation.set(this.pitch, this.yaw, Math.sin(t * 0.8) * 0.01);
    this.stamina = Math.min(1, this.stamina + dt / 5);
    this.noise = 0;
    this.spot.intensity = 0; this.flashOn = false; this.fill.intensity = 0;
    this.flashModel.userData.lens.emissiveIntensity = 0.05;
    this.hand.visible = false;
  }
  get eyePos() { return this.camera.position; }
}
