// Avatars for other players: procedural humanoid with walk cycle, flashlight and name tag.
import * as THREE from 'three';
import { buildFlashlightModel, makeFlashlightCookie } from './player.js';

export const PLAYER_COLORS = [0x6a2a22, 0x2a4a6a, 0x3e5a2a, 0x6a5a2a, 0x4a2a5a, 0x2a5a5a];
let cookie = null;

function nameTag(name) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = '28px "Special Elite", monospace'; g.textAlign = 'center';
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 12, 256, 40);
  g.fillStyle = '#d8cfb8'; g.fillText(name.slice(0, 16), 128, 42);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false }));
  s.scale.set(0.9, 0.225, 1);
  return s;
}

export class RemotePlayer {
  constructor(scene, id, name, colorIdx) {
    this.id = id; this.name = name;
    this.root = new THREE.Group();
    scene.add(this.root);
    const jacket = new THREE.MeshStandardMaterial({ color: PLAYER_COLORS[colorIdx % 6], roughness: 0.9 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x1e1e22, roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xb08a70, roughness: 0.7 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.9 });
    const boots = new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.8 });
    const M = (geo, mat, x, y, z, parent = this.root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    this.hips = new THREE.Group(); this.hips.position.y = 0.95; this.root.add(this.hips);
    this.torso = new THREE.Group(); this.hips.add(this.torso);
    M(new THREE.CapsuleGeometry(0.2, 0.38, 4, 12), jacket, 0, 0.32, 0, this.torso).scale.set(1, 1, 0.7);
    M(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), skin, 0, 0.66, 0, this.torso);
    this.head = new THREE.Group(); this.head.position.y = 0.8; this.torso.add(this.head);
    M(new THREE.SphereGeometry(0.115, 16, 12), skin, 0, 0, 0, this.head).scale.set(0.9, 1.05, 1);
    M(new THREE.SphereGeometry(0.12, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), hair, 0, 0.02, 0.01, this.head);
    // hood/beanie
    M(new THREE.SphereGeometry(0.125, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), new THREE.MeshStandardMaterial({ color: 0x222, roughness: 1 }), 0, 0.04, 0, this.head);
    const limb = (x, y, len, r, mat, parent) => {
      const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g);
      M(new THREE.CapsuleGeometry(r, len, 4, 8), mat, 0, -len / 2 - r, 0, g);
      return g;
    };
    this.armL = limb(-0.26, 0.55, 0.28, 0.055, jacket, this.torso);
    this.armR = limb(0.26, 0.55, 0.28, 0.055, jacket, this.torso);
    this.foreR = limb(0, -0.4, 0.24, 0.045, jacket, this.armR);
    this.foreL = limb(0, -0.4, 0.24, 0.045, jacket, this.armL);
    this.legL = limb(-0.1, 0, 0.38, 0.075, pants, this.hips);
    this.legR = limb(0.1, 0, 0.38, 0.075, pants, this.hips);
    this.shinL = limb(0, -0.5, 0.34, 0.065, pants, this.legL);
    this.shinR = limb(0, -0.5, 0.34, 0.065, pants, this.legR);
    M(new THREE.BoxGeometry(0.11, 0.08, 0.24), boots, 0, -0.5, 0.05, this.shinL);
    M(new THREE.BoxGeometry(0.11, 0.08, 0.24), boots, 0, -0.5, 0.05, this.shinR);
    // flashlight in right hand
    this.flash = buildFlashlightModel();
    this.flash.position.set(0, -0.32, 0.05); this.flash.rotation.x = -Math.PI / 2;
    this.foreR.add(this.flash);
    this.spot = new THREE.SpotLight(0xfff1d6, 0, 28, 0.5, 0.55, 1.6);
    this.spot.map = cookie || (cookie = makeFlashlightCookie());
    this.spot.castShadow = false;
    this.spot.position.set(0, 0, -0.18);
    this.spotTarget = new THREE.Object3D(); this.spotTarget.position.set(0, 0, -5);
    this.flash.add(this.spot, this.spotTarget); this.spot.target = this.spotTarget;
    this.tag = nameTag(name); this.tag.position.y = 2.05; this.root.add(this.tag);
    this.target = { pos: new THREE.Vector3(), yaw: 0, pitch: 0 };
    this.walkT = 0; this.prev = new THREE.Vector3(); this.state = {};
    this.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }
  setState(s) {
    this.state = s;
    this.target.pos.set(s.p[0], s.p[1], s.p[2]); this.target.yaw = s.y; this.target.pitch = s.pi;
  }
  update(dt) {
    const r = this.root, s = this.state;
    if (r.position.distanceTo(this.target.pos) > 5) r.position.copy(this.target.pos);
    else r.position.lerp(this.target.pos, Math.min(1, dt * 12));
    let dy = this.target.yaw + Math.PI - r.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    r.rotation.y += dy * Math.min(1, dt * 10);
    const speed = r.position.distanceTo(this.prev) / Math.max(dt, 1e-4); this.prev.copy(r.position);
    const dead = s.a === 0, hidden = !!s.h;
    r.visible = !hidden;
    if (dead) {
      r.rotation.z = 0; this.hips.rotation.x = -Math.PI / 2; this.hips.position.y = 0.2;
      this.spot.intensity = 0; this.tag.visible = true;
      return;
    }
    this.hips.rotation.x = 0;
    const crouch = s.c ? 1 : 0;
    this.walkT += dt * Math.min(speed, 6) * 2.2;
    const sw = Math.sin(this.walkT) * Math.min(1, speed / 2.5) * 0.7;
    this.hips.position.y = 0.95 - crouch * 0.35 + Math.abs(Math.cos(this.walkT)) * 0.03 * Math.min(1, speed / 2);
    this.torso.rotation.x = crouch * 0.45 + (speed > 4 ? 0.2 : 0);
    this.legL.rotation.x = sw - crouch * 0.9; this.legR.rotation.x = -sw - crouch * 0.9;
    this.shinL.rotation.x = Math.max(0, -sw) * 0.9 + crouch * 1.4; this.shinR.rotation.x = Math.max(0, sw) * 0.9 + crouch * 1.4;
    this.armL.rotation.x = -sw * 0.8;
    // flashlight arm aims with the view pitch
    this.armR.rotation.x = -1.25 - (this.target.pitch || 0) * 0.9 - this.torso.rotation.x; this.foreR.rotation.x = -0.25;
    this.head.rotation.x = -(this.target.pitch || 0) * 0.6;
    this.spot.intensity = s.f ? (s.fo ? 120 : 55) : 0;
    this.spot.angle = s.fo ? 0.3 : 0.5;
    this.flash.userData.lens.emissiveIntensity = s.f ? 3 : 0.05;
  }
  dispose() { this.root.parent && this.root.parent.remove(this.root); if (this.beam) { this.beam.dispose(); this.beam = null; } }
}
