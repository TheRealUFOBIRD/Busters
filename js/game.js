// Game session: lobby, match state, host simulation, networking glue, interactions.
import * as THREE from 'three';
import { settings } from './settings.js';
import { audio } from './audio.js';
import { ui, esc } from './ui.js';
import { RemotePlayer, PLAYER_COLORS } from './remotePlayers.js';
import { SPAWNS, RITUAL, LEVEL, HOUSE } from './map/layout.js';
import { mulberry } from './textures.js';
import { getMat } from './materials.js';

const SNAP_HZ = 15, STATE_HZ = 20;
const REVIVE_WINDOW = 60, REVIVE_TIME = 3, RITUAL_TIME = 15;
const RELIC_KINDS = ['doll', 'skull', 'musicbox', 'locket', 'book', 'mirror', 'candelabra', 'rosary'];
const RELIC_NAMES = { doll: 'porcelain doll', skull: 'carved skull', musicbox: 'music box', locket: "Eleanor's locket", book: 'black grimoire', mirror: 'hand mirror', candelabra: 'bone candelabrum', rosary: 'broken rosary' };

let glowTex = null;
function glowSprite(color) {
  if (!glowTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); }
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
}

function relicMesh(kind) {
  const g = new THREE.Group();
  const cursed = new THREE.MeshStandardMaterial({ color: 0x2a0606, emissive: 0x6a0a04, emissiveIntensity: 0.6, roughness: 0.5 });
  const M = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, typeof mat === 'string' ? getMat(mat) : mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  switch (kind) {
    case 'doll': M(new THREE.ConeGeometry(0.07, 0.16, 10), 'fabric_red', 0, 0.08); M(new THREE.SphereGeometry(0.045, 12, 10), 'porcelain', 0, 0.2); M(new THREE.SphereGeometry(0.05, 10, 8, 0, 7, 0, 1.4), 'wood_dark', 0, 0.215); M(new THREE.SphereGeometry(0.008, 6, 4), 'black', -0.015, 0.205, 0.04); M(new THREE.SphereGeometry(0.008, 6, 4), 'black', 0.015, 0.205, 0.04); break;
    case 'skull': { const s = M(new THREE.SphereGeometry(0.075, 14, 12), 'bone', 0, 0.08); s.scale.set(0.9, 0.95, 1.1); M(new THREE.BoxGeometry(0.08, 0.04, 0.07), 'bone', 0, 0.02, 0.03); M(new THREE.SphereGeometry(0.018, 8, 6), 'black', -0.026, 0.085, 0.07); M(new THREE.SphereGeometry(0.018, 8, 6), 'black', 0.026, 0.085, 0.07); break; }
    case 'musicbox': M(new THREE.BoxGeometry(0.16, 0.08, 0.11), 'wood_dark', 0, 0.04); { const lid = M(new THREE.BoxGeometry(0.16, 0.015, 0.11), 'wood_dark', 0, 0.09, -0.04); lid.rotation.x = -0.9; } M(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8), 'brass', 0, 0.105); M(new THREE.SphereGeometry(0.012, 8, 6), 'porcelain', 0, 0.135); break;
    case 'locket': { const t = M(new THREE.TorusGeometry(0.05, 0.007, 8, 24), 'brass', 0, 0.06); t.rotation.x = Math.PI / 2.4; M(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16), 'brass', 0, 0.018).rotation.x = 0.2; break; }
    case 'book': M(new THREE.BoxGeometry(0.16, 0.04, 0.22), 'black', 0, 0.02); M(new THREE.BoxGeometry(0.15, 0.035, 0.21), 'paper', 0.006, 0.02); M(new THREE.BoxGeometry(0.06, 0.002, 0.06), cursed, 0, 0.041); break;
    case 'mirror': M(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 20), 'brass', 0, 0.01); M(new THREE.CylinderGeometry(0.06, 0.06, 0.017, 20), 'mirror', 0, 0.011); M(new THREE.BoxGeometry(0.025, 0.015, 0.12), 'brass', 0, 0.01, 0.12); break;
    case 'candelabra': M(new THREE.CylinderGeometry(0.05, 0.06, 0.02, 12), 'bone', 0, 0.01); M(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), 'bone', 0, 0.1); M(new THREE.BoxGeometry(0.18, 0.015, 0.015), 'bone', 0, 0.16); for (const x of [-0.09, 0, 0.09]) M(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), 'wax', x, 0.2); break;
    default: for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; M(new THREE.SphereGeometry(0.011, 6, 4), 'wood_dark', Math.cos(a) * 0.07, 0.01, Math.sin(a) * 0.07); } M(new THREE.BoxGeometry(0.015, 0.06, 0.008), 'iron', 0.1, 0.01, 0).rotation.z = Math.PI / 2; break;
  }
  const glow = glowSprite(0xff3020); glow.scale.setScalar(0.55); glow.position.y = 0.1; g.add(glow);
  g.userData.glow = glow;
  return g;
}
function batteryMesh() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.065, 12), new THREE.MeshStandardMaterial({ color: 0x8a6a1a, metalness: 0.6, roughness: 0.35 }));
  b.rotation.z = Math.PI / 2; b.position.y = 0.017; g.add(b);
  const b2 = b.clone(); b2.position.z = 0.04; g.add(b2);
  const glow = glowSprite(0xfff0a0); glow.scale.setScalar(0.22); glow.position.y = 0.03; g.add(glow);
  g.userData.glow = glow;
  return g;
}

export class Game {
  constructor(ctx) {
    Object.assign(this, ctx); // renderer, world, map, ghost, player, input, net
    this.scene = this.renderer.scene;
    this.players = new Map(); // id -> {id,name,color,ready,alive,remote,state,deadT,deadPos}
    this.active = false;
    this.ghostInterference = 0;
    this.relics = []; this.batteries = [];
    this.relicsFound = 0; this.relicsTotal = 5;
    this.ritualProgress = 0; this.ritualActive = false;
    this.snapT = 0; this.stateT = 0;
    this.bodies = new Map();
    this.hold = { key: null, t: 0 };
    this.stats = {};
    this._setupNet();
    this.ghost._doorCb = (door, slam) => this.setDoor(door.id, true, true);
  }

  // ------------------------------------------------------------------ lobby
  me() { return this.players.get(this.net.id); }
  localName() { return (settings.name || '').trim() || 'Buster ' + ((Math.random() * 900 + 100) | 0); }
  createLobby() {
    this.players.clear();
    this.players.set(this.net.id, { id: this.net.id, name: this.localName(), color: 0, ready: true, alive: true });
    this.difficulty = 1;
    this.refreshLobby();
  }
  lobbyList() { return [...this.players.values()].map((p) => ({ id: p.id, name: p.name, color: p.color, ready: p.ready })); }
  refreshLobby() {
    if (this.net.isHost) this.net.broadcast({ t: 'lobby', players: this.lobbyList(), diff: this.difficulty });
    const ul = ui.$('#lobby-players'); ul.innerHTML = '';
    const list = [...this.players.values()];
    for (let i = 0; i < 6; i++) {
      const p = list[i], li = document.createElement('li');
      if (!p) { li.className = 'empty'; li.textContent = 'waiting for a soul…'; ul.appendChild(li); continue; }
      const col = '#' + PLAYER_COLORS[p.color % 6].toString(16).padStart(6, '0');
      li.innerHTML = `<span class="dot" style="background:${col};color:${col}"></span>${esc(p.name)}${p.id === this.net.id ? ' <span class="muted small">(you)</span>' : ''}<span class="tag ${p.ready ? 'ready' : ''}">${p.id === 'h' ? 'HOST' : p.ready ? 'READY' : 'NOT READY'}</span>`;
      if (this.net.mode === 'host' && p.id !== 'h') { const k = document.createElement('button'); k.className = 'kick'; k.textContent = '✕'; k.title = 'Remove'; k.onclick = () => this.net.kick(p.id); li.appendChild(k); }
      ul.appendChild(li);
    }
    const host = this.net.isHost;
    ui.$('#lobby-start').style.display = host ? '' : 'none';
    ui.$('#lobby-ready').style.display = host ? 'none' : '';
    ui.$('#difficulty').disabled = !host;
    ui.$('#difficulty').value = String(this.difficulty);
    const allReady = list.every((p) => p.ready);
    ui.$('#lobby-start').disabled = !allReady;
    ui.$('#lobby-status').textContent = host ? (allReady ? `${list.length}/6 in the circle. Begin when ready.` : 'Waiting for everyone to be ready…') : 'Waiting for the host to begin…';
    const me = this.me(); if (me) { ui.$('#lobby-ready').textContent = me.ready ? 'Not ready' : 'Ready'; ui.$('#lobby-ready').classList.toggle('on', me.ready); }
  }

  _setupNet() {
    const n = this.net;
    n.on('hello', (m, from) => { // host
      if (this.active) { n.sendTo(from, { t: 'reject', reason: 'A game is already in progress.' }); return; }
      const used = new Set([...this.players.values()].map((p) => p.color));
      let color = 0; while (used.has(color)) color++;
      this.players.set(from, { id: from, name: String(m.name || 'Buster').slice(0, 16), color, ready: false, alive: true });
      n.sendTo(from, { t: 'welcome', id: from });
      this.refreshLobby();
      ui.toast(`${m.name} joined the séance`);
    });
    n.on('welcome', () => {});
    n.on('reject', (m) => { this.onLeave && this.onLeave(m.reason); });
    n.on('lobby', (m) => {
      const prev = this.players;
      this.players = new Map(m.players.map((p) => [p.id, { ...prev.get(p.id), ...p, alive: true }]));
      this.difficulty = m.diff; this.refreshLobby();
    });
    n.on('ready', (m, from) => { const p = this.players.get(from); if (p) { p.ready = !!m.v; this.refreshLobby(); } });
    n.on('peerLeft', (m) => {
      const p = this.players.get(m.id); if (!p) return;
      if (p.remote) p.remote.dispose();
      this.players.delete(m.id);
      ui.toast(`${p.name} left`); if (this.active) ui.feed(`<b>${esc(p.name)}</b> fled the manor`);
      this.refreshLobby();
      if (this.active) this.checkLose();
    });
    n.on('hostLeft', () => { this.onLeave && this.onLeave('The host closed the séance.'); });
    n.on('netError', (m) => ui.toast(m.msg));
    n.on('start', (m) => this.startMatch(m));
    n.on('ps', (m, from) => { const p = this.players.get(from); if (p) p.state = m.s; });
    n.on('snap', (m) => {
      for (const [id, s] of Object.entries(m.ps)) { if (id === this.net.id) continue; const p = this.players.get(id); if (p) p.state = s; }
      if (m.g) this.ghost.applyNet(m.g);
      this.ritualProgress = m.rit;
      for (const [id, l] of Object.entries(m.rv || {})) { const p = this.players.get(id); if (p) p.reviveLeft = l; }
    });
    n.on('act', (m, from) => this.hostAct(m, from));
    n.on('door', (m) => this.applyDoor(m.i, m.o, m.s));
    n.on('picked', (m) => this.applyPicked(m));
    n.on('hideState', (m) => { const h = this.map.hideSpots[m.i]; if (h) h.occupant = m.occ; });
    n.on('killed', (m) => this.applyKilled(m));
    n.on('revived', (m) => this.applyRevived(m));
    n.on('ghostEvent', (m) => this.applyGhostEvent(m));
    n.on('activity', (m) => this.applyActivity(m));
    n.on('end', (m) => this.applyEnd(m));
    n.on('chat', (m, from) => {
      if (this.net.isHost) { const p = this.players.get(from); const out = { t: 'chat', name: p ? p.name : '?', m: String(m.m).slice(0, 120) }; this.net.broadcast(out); this.applyChat(out); }
      else this.applyChat(m);
    });
  }
  emit(msg) { // host broadcast + local apply
    this.net.broadcast(msg);
    const h = { ghostEvent: 'applyGhostEvent', activity: 'applyActivity' }[msg.t];
    if (h) this[h](msg);
  }
  sendChat(text) {
    text = text.trim(); if (!text) return;
    if (this.net.isHost) { const out = { t: 'chat', name: this.me().name, m: text.slice(0, 120) }; this.net.broadcast(out); this.applyChat(out); }
    else this.net.send({ t: 'chat', m: text });
  }
  applyChat(m) { ui.feed(`<b>${esc(m.name)}:</b> ${esc(m.m)}`); }

  // ------------------------------------------------------------------ match start
  hostStart() {
    const seed = (Math.random() * 1e9) | 0;
    const n = this.players.size;
    const total = Math.min(8, 4 + Math.ceil(n / 2));
    const rnd = mulberry(seed);
    const pick = (spots, count, minD) => {
      const idx = spots.map((_, i) => i).sort(() => rnd() - 0.5), out = [];
      for (const i of idx) { if (out.length >= count) break; if (out.every((j) => spots[j].distanceTo(spots[i]) > minD)) out.push(i); }
      for (const i of idx) { if (out.length >= count) break; if (!out.includes(i)) out.push(i); }
      return out;
    };
    const relics = pick(this.map.relicSpots, total, 7);
    const bats = pick(this.map.itemSpots, Math.min(this.map.itemSpots.length, 6 + n), 4);
    const kinds = relics.map((_, i) => RELIC_KINDS[(i + (seed % 8)) % RELIC_KINDS.length]);
    const order = [...this.players.keys()];
    const msg = { t: 'start', seed, relics, bats, kinds, order, diff: this.difficulty, total };
    this.net.broadcast(msg);
    this.startMatch(msg);
  }
  startMatch(m) {
    this.active = true; this.over = false;
    this.relicsTotal = m.total; this.relicsFound = 0; this.ritualProgress = 0; this.ritualActive = false;
    this.startTime = performance.now();
    this.stats = { deaths: 0, revives: 0, batteries: 0, stuns: 0 };
    this.difficulty = m.diff;
    // clear old pickups
    for (const r of [...this.relics, ...this.batteries]) this.scene.remove(r.mesh);
    this.relics = m.relics.map((si, i) => { const pos = this.map.relicSpots[si].clone(); const mesh = relicMesh(m.kinds[i]); mesh.position.copy(pos); mesh.rotation.y = i * 1.7; this.scene.add(mesh); return { i, pos, kind: m.kinds[i], taken: false, mesh }; });
    this.batteries = m.bats.map((si, i) => { const pos = this.map.itemSpots[si].clone(); const mesh = batteryMesh(); mesh.position.copy(pos); mesh.rotation.y = i; this.scene.add(mesh); return { i, pos, taken: false, mesh }; });
    // doors reset
    for (const d of this.map.doors) { d.setOpen(!!d.initialOpen); }
    for (const h of this.map.hideSpots) h.occupant = null;
    // players
    for (const p of this.players.values()) { if (p.remote) p.remote.dispose(); p.remote = null; p.alive = true; p.reviveLeft = 0; p.state = null; }
    m.order.forEach((id, i) => {
      const p = this.players.get(id); if (!p) return;
      if (id === this.net.id) { const s = SPAWNS[i % SPAWNS.length]; this.player.teleport(s.x, s.y + 0.05, s.z, s.yaw); }
      else p.remote = new RemotePlayer(this.scene, id, p.name, p.color);
    });
    this.player.alive = true; this.player.battery = 1; this.player.stamina = 1; this.player.flashOn = true; this.player.hand.visible = true;
    for (const b of this.bodies.values()) this.scene.remove(b);
    this.bodies.clear();
    if (this.net.isHost) this.ghost.initBrain(this.map, this.difficulty); else this.ghost.netTarget = null;
    this.ghost.visible = false; this.ghost.state = 'dormant';
    this.spectateIdx = 0;
    ui.relics(0, this.relicsTotal);
    this.onStart && this.onStart();
    ui.feed(`<b>Blackwood Manor.</b> Find the ${this.relicsTotal} cursed relics.`);
  }

  // ------------------------------------------------------------------ host authority
  hostAct(m, from) {
    if (!this.net.isHost || !this.active) return;
    const p = this.players.get(from); if (!p) return;
    if (m.a === 'door') { const d = this.map.doors[m.i]; if (d && !d.locked) this.setDoor(m.i, !d.open, false); }
    else if (m.a === 'pick') {
      const list = m.k === 'relic' ? this.relics : this.batteries, it = list[m.i];
      if (!it || it.taken) return;
      if (m.k === 'relic' && p.alive === false) return;
      const msg = { t: 'picked', k: m.k, i: m.i, by: from, name: p.name };
      this.net.broadcast(msg); this.applyPicked(msg);
    } else if (m.a === 'hide') {
      const h = this.map.hideSpots[m.i]; if (!h) return;
      if (m.v && h.occupant && h.occupant !== from) return;
      h.occupant = m.v ? from : null;
      this.net.broadcast({ t: 'hideState', i: m.i, occ: h.occupant });
      if (from === this.net.id) return;
      this.net.sendTo(from, { t: 'hideState', i: m.i, occ: h.occupant });
    } else if (m.a === 'revive') {
      const t = this.players.get(m.id);
      if (t && !t.alive && t.reviveLeft > 0 && p.alive) { const msg = { t: 'revived', id: m.id, by: from, name: p.name, tname: t.name }; this.net.broadcast(msg); this.applyRevived(msg); }
    } else if (m.a === 'ritual') { p.ritualHold = !!m.v; }
  }
  act(m) { if (this.net.isHost) this.hostAct(m, this.net.id); else this.net.send({ t: 'act', ...m }); }

  setDoor(i, open, slam) { // host
    const d = this.map.doors[i]; if (!d || d.open === open) return;
    const msg = { t: 'door', i, o: open, s: slam };
    this.net.broadcast(msg); this.applyDoor(i, open, slam);
  }
  applyDoor(i, open, slam) {
    const d = this.map.doors[i]; if (!d) return;
    d.setOpen(open);
    if (slam) { d.angle = open ? d.target * 0.7 : d.angle * 0.3; audio.slam(d.pos); } else audio.door(d.pos, open);
  }
  applyPicked(m) {
    const list = m.k === 'relic' ? this.relics : this.batteries, it = list[m.i];
    if (!it || it.taken) return;
    it.taken = true; this.scene.remove(it.mesh);
    const mine = m.by === this.net.id;
    if (m.k === 'relic') {
      this.relicsFound++;
      ui.relics(this.relicsFound, this.relicsTotal);
      audio.pickup();
      ui.feed(`<b>${esc(m.name)}</b> found the ${RELIC_NAMES[it.kind] || 'relic'} (${this.relicsFound}/${this.relicsTotal})`);
      if (this.relicsFound >= this.relicsTotal) { ui.feed('<b>All relics found.</b> She knows. Go to the cellar.'); audio.scream(it.pos, 0.6); this.renderer.lightning(); }
      else setTimeout(() => audio.whisper(it.pos, 0.8), 600);
      if (this.net.isHost && this.ghost.brain) this.ghost.brain.phaseTimer = Math.min(this.ghost.brain.phaseTimer, 6);
    } else {
      if (mine) { this.player.battery = Math.min(1, this.player.battery + 0.6); this.stats.batteries++; audio.battery(); ui.toast('Fresh batteries'); }
    }
  }
  ghostKill(id) { // host
    const p = this.players.get(id); if (!p || !p.alive) return;
    const pos = id === this.net.id ? this.player.position.toArray() : p.state ? p.state.p : [0, 0, 0];
    const msg = { t: 'killed', id, name: p.name, pos };
    this.net.broadcast(msg); this.applyKilled(msg);
  }
  applyKilled(m) {
    const p = this.players.get(m.id); if (!p) return;
    p.alive = false; p.reviveLeft = this.players.size > 1 ? REVIVE_WINDOW : 0; this.stats.deaths++;
    // a hiding player is pulled out
    for (const h of this.map.hideSpots) if (h.occupant === m.id) h.occupant = null;
    this._spawnBody(m.id, new THREE.Vector3(...m.pos));
    if (m.id === this.net.id) { this.player.alive = false; if (this.player.hidden) this.player.exitHide(); this.onLocalDeath && this.onLocalDeath(); }
    else { audio.scream({ x: m.pos[0], y: m.pos[1] + 1, z: m.pos[2] }, 1); ui.feed(`<b>${esc(m.name)}</b> was taken!`); }
    if (this.net.isHost) this.checkLose();
  }
  _spawnBody(id, pos) {
    const g = new THREE.Group();
    const p = this.players.get(id);
    const mat = new THREE.MeshStandardMaterial({ color: PLAYER_COLORS[(p ? p.color : 0) % 6], roughness: 0.9 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 4, 10), mat); torso.rotation.z = Math.PI / 2; torso.position.y = 0.18; g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshStandardMaterial({ color: 0x8a7a6a })); head.position.set(0.5, 0.14, 0); g.add(head);
    const glow = glowSprite(0x80a0ff); glow.scale.setScalar(1.2); glow.position.y = 0.5; g.add(glow); g.userData.glow = glow;
    g.position.copy(pos); g.rotation.y = Math.random() * 6;
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(g); this.bodies.set(id, g);
  }
  applyRevived(m) {
    const p = this.players.get(m.id); if (!p) return;
    p.alive = true; p.reviveLeft = 0; this.stats.revives++;
    const b = this.bodies.get(m.id); if (b) { this.scene.remove(b); this.bodies.delete(m.id); }
    ui.feed(`<b>${esc(m.name)}</b> pulled <b>${esc(m.tname)}</b> back from the dark`);
    audio.bell(392, 0.12);
    if (m.id === this.net.id) {
      this.player.alive = true; this.player.stamina = 0.3;
      if (b) this.player.teleport(b.position.x, b.position.y + 0.1, b.position.z, this.player.yaw);
      this.onLocalRevive && this.onLocalRevive();
    }
  }
  checkLose() {
    if (this.over) return;
    const alive = [...this.players.values()].filter((p) => p.alive);
    if (!alive.length) {
      const msg = { t: 'end', win: false, time: this.elapsed(), relics: this.relicsFound, total: this.relicsTotal, stats: this.stats };
      setTimeout(() => { this.net.broadcast(msg); this.applyEnd(msg); }, 2200);
      this.over = true;
    }
  }
  elapsed() { return (performance.now() - this.startTime) / 1000; }
  applyEnd(m) { this.over = true; this.active = false; this.onEnd && this.onEnd(m); }

  // ------------------------------------------------------------------ ghost events (visual/audio for everyone)
  applyGhostEvent(m) {
    const pos = { x: m.pos[0], y: m.pos[1] + 1.5, z: m.pos[2] };
    if (m.e === 'manifest') { audio.scream(pos, 0.9); this.renderer.lightning(); ui.feed('<i>The air turns ice cold… she is hunting.</i>'); this.huntBanner = 3; }
    else if (m.e === 'vanish') { audio.whisper(pos, 0.6); ui.feed('<i>The cold recedes… for now.</i>'); }
    else if (m.e === 'spotted') { audio.scream(pos, 0.7); if (m.id === this.net.id) this.player.fear = 1; }
    else if (m.e === 'stunned') { audio.scream(pos, 1.1); this.stats.stuns++; ui.feed('<i>Your light burns her. She recoils!</i>'); }
    else if (m.e === 'banished') { audio.whisper(pos, 0.5); }
  }
  // host: dormant ghost causes paranormal activity near a player
  ghostActivity(p, ghost) {
    const r = Math.random(), pp = p.pos;
    const near = this.map.doors.filter((d) => d.pos.distanceTo(pp) < 9 && d.pos.distanceTo(pp) > 2.5 && !d.locked);
    if (r < 0.3 && near.length) { const d = near[(Math.random() * near.length) | 0]; this.setDoor(d.id, !d.open, true); return; }
    const kinds = ['whisper', 'knock', 'laugh', 'steps', 'lights', 'glimpse'];
    const kind = kinds[(Math.random() * kinds.length) | 0];
    const a = Math.random() * Math.PI * 2, rr = 3 + Math.random() * 6;
    const pos = [pp.x + Math.cos(a) * rr, pp.y + 1, pp.z + Math.sin(a) * rr];
    if (kind === 'glimpse' && ghost.nodes) {
      const cand = ghost.nodes.filter((n) => { const d = Math.hypot(n.x - pp.x, n.z - pp.z); return d > 7 && d < 16 && Math.abs(n.y - pp.y) < 1 && this.world.lineOfSight({ x: n.x, y: n.y + 1.5, z: n.z }, p.eye); });
      if (cand.length) { const n = cand[(Math.random() * cand.length) | 0]; ghost.pos.set(n.x, n.y, n.z); ghost.yaw = Math.atan2(pp.x - n.x, pp.z - n.z); ghost.visible = true; ghost.state = 'idle'; ghost._glimpse = 0.9; return; }
    }
    this.emit({ t: 'activity', k: kind, pos });
  }
  applyActivity(m) {
    const pos = { x: m.pos[0], y: m.pos[1], z: m.pos[2] };
    if (m.k === 'whisper') audio.whisper(pos, 0.9);
    else if (m.k === 'knock') audio.knock(pos);
    else if (m.k === 'laugh') audio.childLaugh(pos);
    else if (m.k === 'steps') { for (let i = 0; i < 5; i++) setTimeout(() => audio.footstep(pos, 'wood', 0.8), i * 420); }
    else if (m.k === 'lights') { this.lightSurge = 2.5; audio.whisper(pos, 0.4); }
  }

  // ------------------------------------------------------------------ per frame
  localState() {
    const pl = this.player, cam = this.renderer.camera;
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    return { p: [+pl.position.x.toFixed(2), +pl.position.y.toFixed(2), +pl.position.z.toFixed(2)], y: +pl.yaw.toFixed(3), pi: +pl.pitch.toFixed(3),
      c: pl.mode === 'sneak' ? 1 : 0, f: pl.flashOn ? 1 : 0, fo: pl.focus ? 1 : 0, n: +pl.noise.toFixed(2), h: pl.hidden ? 1 : 0, a: pl.alive ? 1 : 0,
      d: [+dir.x.toFixed(3), +dir.y.toFixed(3), +dir.z.toFixed(3)] };
  }
  brainPlayers() {
    const out = [];
    for (const p of this.players.values()) {
      let s = p.id === this.net.id ? this.localState() : p.state;
      if (!s) continue;
      const pos = new THREE.Vector3(s.p[0], s.p[1], s.p[2]);
      const eye = p.id === this.net.id ? this.renderer.camera.position.clone() : new THREE.Vector3(s.p[0], s.p[1] + (s.c ? 1.0 : 1.6), s.p[2]);
      out.push({ id: p.id, pos, eye, alive: p.alive && !!s.a, hidden: !!s.h, crouch: !!s.c, noise: s.n, flashOn: !!s.f, focus: !!s.fo, lookDir: { x: s.d[0], y: s.d[1], z: s.d[2] } });
    }
    return out;
  }

  update(dt) {
    if (!this.active) return;
    const net = this.net, pl = this.player;
    // network send
    this.stateT += dt;
    if (net.mode === 'client' && this.stateT > 1 / STATE_HZ) { this.stateT = 0; net.send({ t: 'ps', s: this.localState() }); }
    // host simulation
    if (net.isHost) {
      const bp = this.brainPlayers();
      if (this.ghost._glimpse > 0) { this.ghost._glimpse -= dt; if (this.ghost._glimpse <= 0) { this.ghost.visible = false; this.ghost.state = 'dormant'; } }
      else this.ghost.updateBrain(dt, bp, this);
      // revive timers
      for (const p of this.players.values()) if (!p.alive && p.reviveLeft > 0) { p.reviveLeft -= dt; if (p.reviveLeft <= 0) { p.reviveLeft = 0; } }
      this.checkLoseTimers();
      // ritual
      if (this.relicsFound >= this.relicsTotal && !this.over) {
        let holders = 0;
        for (const p of this.players.values()) {
          const hold = p.id === net.id ? this.localRitualHold : p.ritualHold;
          const s = p.id === net.id ? this.localState() : p.state;
          if (hold && p.alive && s && Math.hypot(s.p[0] - RITUAL.x, s.p[2] - RITUAL.z) < RITUAL.radius + 0.6 && Math.abs(s.p[1] - RITUAL.y) < 1) holders++;
        }
        this.ritualActive = holders > 0 || this.ritualProgress > 0;
        if (holders) this.ritualProgress = Math.min(1, this.ritualProgress + dt / RITUAL_TIME * (1 + (holders - 1) * 0.35));
        else this.ritualProgress = Math.max(0, this.ritualProgress - dt / 40);
        if (this.ritualProgress >= 1) {
          const msg = { t: 'end', win: true, time: this.elapsed(), relics: this.relicsFound, total: this.relicsTotal, stats: this.stats };
          this.net.broadcast(msg); this.applyEnd(msg); return;
        }
      }
      this.snapT += dt;
      if (net.mode === 'host' && this.snapT > 1 / SNAP_HZ) {
        this.snapT = 0;
        const ps = {}, rv = {};
        for (const p of this.players.values()) { ps[p.id] = p.id === net.id ? this.localState() : p.state; if (!p.alive) rv[p.id] = +p.reviveLeft.toFixed(1); }
        net.broadcast({ t: 'snap', ps, g: this.ghost.netState(), rit: +this.ritualProgress.toFixed(3), rv });
      }
    }
    // remote avatars
    for (const p of this.players.values()) if (p.remote && p.state) { p.remote.setState({ ...p.state, a: p.alive ? 1 : 0 }); p.remote.update(dt); }
    // pickups animation
    const t = performance.now() / 1000;
    for (const r of this.relics) if (!r.taken) { r.mesh.rotation.y += dt * 0.4; r.mesh.userData.glow.material.opacity = 0.35 + 0.25 * Math.sin(t * 2 + r.i); }
    for (const b of this.batteries) if (!b.taken) b.mesh.userData.glow.material.opacity = 0.3 + 0.3 * Math.sin(t * 3 + b.i);
    for (const b of this.bodies.values()) b.userData.glow.material.opacity = 0.25 + 0.15 * Math.sin(t * 2);

    // fear & interference
    const g = this.ghost, gd = g.pos.distanceTo(pl.position);
    const vis = g.alpha > 0.3;
    let fear = vis ? Math.max(0, 1 - gd / 16) : 0;
    if (g.state === 'chase') fear = Math.max(fear, 0.55);
    if (this.huntBanner > 0) { this.huntBanner -= dt; fear = Math.max(fear, 0.35); }
    pl.fear += (fear - pl.fear) * Math.min(1, dt * 2);
    this.ghostInterference = vis ? Math.max(0, 1 - gd / 11) : 0;
    audio.heartbeat(pl.alive ? Math.max(0, pl.fear * 1.2 - 0.1) : 0);
    audio.ghostLoop(true, g.pos);
    audio.ghostIntensity(g.visible ? 1 : 0.05, g.state === 'chase');
    if (this.lightSurge > 0) this.lightSurge -= dt;

    this._interactions(dt);
    this._hud(dt);
  }
  checkLoseTimers() {
    // everyone dead and nobody revivable -> lose
    const all = [...this.players.values()];
    if (!this.over && all.length && all.every((p) => !p.alive)) this.checkLose();
  }

  // ------------------------------------------------------------------ interactions
  _interactions(dt) {
    const pl = this.player, input = this.input, K = settings.keys;
    const cam = this.renderer.camera, eye = cam.position;
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    let best = null, bestScore = -1;
    const consider = (pos, radius, data) => {
      const d = eye.distanceTo(pos); if (d > radius) return;
      const to = pos.clone().sub(eye).normalize();
      const dot = to.dot(dir);
      if (dot < (d < 1 ? 0.5 : 0.86)) return;
      const score = dot * 2 - d * 0.3;
      if (score <= bestScore) return;
      if (data.los !== false) {
        const dd = Math.max(0, d - (data.kind === 'relic' || data.kind === 'bat' ? 0.6 : 0.25));
        const hit = this.world.raycast(eye.x, eye.y, eye.z, to.x, to.y, to.z, dd, data.ignore || null);
        if (hit < dd - 0.05) return;
      }
      best = data; bestScore = score;
    };
    if (pl.hidden) {
      ui.prompt('Leave hiding spot');
      if (input.hit(K.interact)) { const h = pl.exitHide(); this.act({ a: 'hide', i: h.id, v: false }); }
      ui.hold(0);
      return;
    }
    if (!pl.alive) { ui.prompt(null); ui.hold(0); return; }
    for (const r of this.relics) if (!r.taken) consider(r.pos.clone().add(new THREE.Vector3(0, 0.1, 0)), 2.2, { kind: 'relic', i: r.i, text: 'Take the ' + (RELIC_NAMES[r.kind] || 'relic') });
    for (const b of this.batteries) if (!b.taken) consider(b.pos.clone().add(new THREE.Vector3(0, 0.03, 0)), 2.0, { kind: 'bat', i: b.i, text: 'Take batteries' });
    for (const it of this.map.interactables) {
      if (it.type === 'door') consider(it.door.pos, it.radius, { kind: 'door', door: it.door, text: it.prompt(), ignore: 'door' });
      else if (it.type === 'hide') consider(it.hide.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), it.radius + 0.4, { kind: 'hide', hide: it.hide, text: it.prompt(), los: false });
    }
    for (const [id, body] of this.bodies) {
      const p = this.players.get(id);
      if (p && !p.alive && p.reviveLeft > 0) consider(body.position.clone().add(new THREE.Vector3(0, 0.2, 0)), 2.2, { kind: 'revive', id, text: `Hold to revive ${p.name}`, hold: REVIVE_TIME, los: false });
    }
    const inCircle = Math.hypot(pl.position.x - RITUAL.x, pl.position.z - RITUAL.z) < RITUAL.radius + 0.6 && Math.abs(pl.position.y - RITUAL.y) < 1;
    if (inCircle) {
      if (this.relicsFound >= this.relicsTotal) best = { kind: 'ritual', text: 'Hold to perform the banishing' };
      else if (!best) best = { kind: 'none', text: `The circle is cold. ${this.relicsTotal - this.relicsFound} relics still missing.`, key: '' };
    }
    if (!best) { ui.prompt(null); ui.hold(0); this.hold.t = 0; this._setRitualHold(false); return; }
    ui.prompt(best.text, best.key ?? 'E');
    const down = input.down(K.interact), hit = input.hit(K.interact);
    if (best.kind === 'ritual') { this._setRitualHold(down); ui.hold(0); return; }
    this._setRitualHold(false);
    if (best.hold) {
      const key = best.kind + best.id;
      if (down) { if (this.hold.key !== key) { this.hold.key = key; this.hold.t = 0; } this.hold.t += dt; ui.hold(this.hold.t / best.hold);
        if (this.hold.t >= best.hold) { this.hold.t = 0; this.act({ a: 'revive', id: best.id }); } }
      else { this.hold.t = 0; ui.hold(0); }
      return;
    }
    ui.hold(0);
    if (!hit) return;
    if (best.kind === 'relic') this.act({ a: 'pick', k: 'relic', i: best.i });
    else if (best.kind === 'bat') this.act({ a: 'pick', k: 'bat', i: best.i });
    else if (best.kind === 'door') { if (best.door.locked) { audio.thud(best.door.pos, 0.2); ui.toast('It will not budge.'); } else this.act({ a: 'door', i: best.door.id }); }
    else if (best.kind === 'hide') {
      const h = best.hide;
      if (h.occupant && h.occupant !== this.net.id) { ui.toast('Someone is already hiding there.'); return; }
      h.occupant = this.net.id; this.act({ a: 'hide', i: h.id, v: true }); pl.enterHide(h);
    }
  }
  _setRitualHold(v) {
    if (this.localRitualHold === v) return;
    this.localRitualHold = v;
    if (!this.net.isHost) this.net.send({ t: 'act', a: 'ritual', v });
  }
  onFootstep() {}

  _hud(dt) {
    const pl = this.player;
    ui.meters(pl.stamina, pl.exhausted, pl.battery);
    let obj;
    if (this.relicsFound < this.relicsTotal) obj = `Find the cursed relics (${this.relicsFound}/${this.relicsTotal})`;
    else obj = this.ritualProgress > 0 ? 'Hold the circle! Complete the banishing.' : 'Carry the relics to the ritual circle in the cellar';
    if (!pl.alive) obj = 'You are dead. Wait for a teammate to revive you.';
    ui.objective(obj);
    const list = [...this.players.values()].map((p) => ({ name: p.name, color: p.color, alive: p.alive, reviveLeft: p.reviveLeft, hidden: p.id === this.net.id ? !!pl.hidden : p.state && p.state.h }));
    ui.team(list, PLAYER_COLORS);
    const rb = ui.$('#ritual-bar');
    rb.classList.toggle('show', this.ritualProgress > 0);
    ui.$('#ritual-fill').style.width = (this.ritualProgress * 100).toFixed(1) + '%';
    audio.ritualTone(this.ritualProgress > 0 ? this.ritualProgress : 0);
    ui.$('#hidden-vignette').classList.toggle('show', !!pl.hidden);
    // room name
    const p = pl.position;
    let room = null;
    for (const r of this.map.rooms) if (p.x >= r.x1 && p.x <= r.x2 && p.z >= r.z1 && p.z <= r.z2 && p.y > r.y - 0.8 && p.y < r.y + 2.4) { room = r; break; }
    const rn = room ? room.name : null;
    if (rn && rn !== this._room) { ui.roomName(rn); }
    this._room = rn;
    const n = (rn || '').toLowerCase();
    pl.surfaceHint = /kitchen|laundry|bath|wash/.test(n) ? 'tile' : /bedroom|children|nursery|master|guest/.test(n) ? 'carpet' : /cellar|basement|boiler|furnace|coal|wine|ritual|crypt|workshop|lab/.test(n) ? 'stone' : 'wood';
    this.indoors = p.x > HOUSE.x1 - 0.2 && p.x < HOUSE.x2 + 0.2 && p.z > HOUSE.z1 - 0.2 && p.z < HOUSE.z2 + 0.2;
  }

  // spectate camera when dead
  spectateTarget() {
    const alive = [...this.players.values()].filter((p) => p.alive && p.remote && p.state);
    if (!alive.length) return null;
    this.spectateIdx = ((this.spectateIdx % alive.length) + alive.length) % alive.length;
    return alive[this.spectateIdx];
  }
  leave() {
    this.active = false;
    for (const p of this.players.values()) if (p.remote) p.remote.dispose();
    for (const r of [...this.relics, ...this.batteries]) this.scene.remove(r.mesh);
    for (const b of this.bodies.values()) this.scene.remove(b);
    this.relics = []; this.batteries = []; this.bodies.clear();
    this.players.clear();
    this.ghost.visible = false; this.ghost.brain = null; this.ghost.netTarget = null; this.ghost.state = 'dormant';
    audio.ghostLoop(false);
  }
}
