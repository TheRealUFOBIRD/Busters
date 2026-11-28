// BUSTERS – entry point
import * as THREE from 'three';
import { settings, onSettings } from './settings.js';
import { Renderer } from './render.js';
import { World } from './physics.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Ghost } from './ghost.js';
import { Net } from './net.js';
import { Game } from './game.js';
import { audio } from './audio.js';
import { ui, initUI } from './ui.js';
import { buildMap } from './map/index.js';
import { LEVEL } from './map/layout.js';
import { Beam, BounceLight, GroundMist, Grass } from './fx.js';

const TIPS = [
  'She hears you sprint. She rarely hears you sneak.',
  'A focused beam (right mouse) can drive her back — if your batteries last.',
  'When the lights die and the air turns cold, she is hunting.',
  'Wardrobes and closets can hide you. Unless she saw you climb in.',
  'A fallen friend can be pulled back from the dark — for a minute.',
  'Doors slam on their own here. Mostly.',
  'Headphones help. She is always closer than she sounds.',
];

const canvas = document.getElementById('game');
const loadFill = document.getElementById('load-fill'), loadText = document.getElementById('load-text');
document.getElementById('load-tip').textContent = TIPS[(Math.random() * TIPS.length) | 0];
const setLoad = (f, t) => { loadFill.style.width = (f * 100).toFixed(0) + '%'; if (t) loadText.textContent = t; };
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

let R, world, map, player, ghost, net, game, input;
let mode = 'menu'; // menu | playing | dead | ended
let paused = false;
const clock = new THREE.Clock();
let fpsAcc = 0, fpsN = 0;
let jumpscare = null;
let fx = null;
const _o = new THREE.Vector3(), _t = new THREE.Vector3(), _dir = new THREE.Vector3();

async function boot() {
  try {
    setLoad(0.05, 'Waking the house…');
    await frame();
    R = new Renderer(canvas);
    world = new World();
    input = new Input(canvas);
    setLoad(0.15, 'Weathering the wallpaper…');
    await frame();
    map = await buildMap(R.scene, world);
    for (const d of map.doors) d.initialOpen = d.open;
    console.info('[map]', map.stats, 'lights', map.vlights.length, 'nav', map.navNodes.size);
    R.setVirtualLights(map.vlights);
    setLoad(0.45, 'Calling her name…');
    ghost = new Ghost(R.scene, world);
    await ghost.load('assets/ghost.glb', (e) => { if (e.total) setLoad(0.45 + 0.4 * (e.loaded / e.total)); });
    setLoad(0.88, 'Lighting the candles…');
    player = new Player(R, world);
    setLoad(0.9, 'Letting the mist roll in…');
    await frame();
    fx = { beam: new Beam(R.scene), bounce: new BounceLight(R.scene), mist: new GroundMist(R.scene), grass: new Grass(R.scene, world) };
    net = new Net();
    game = new Game({ renderer: R, world, map, ghost, player, input, net });
    wireGame();
    window.__busters = { R, world, map, ghost, player, game, net, audio, THREE, fx, input };
    // warm up shaders
    R.renderer.compile(R.scene, R.camera);
    setLoad(1, 'Enter, if you dare.');
    await frame();
    onSettings(() => { R.applySettings(); player.applySettings(); });
    initUI(menuHandlers);
    ui.show('menu', false);
    showMenuScene();
    clock.start();
    requestAnimationFrame(loop);
  } catch (e) {
    console.error(e);
    setLoad(1, 'The house refused you: ' + (e.message || e));
  }
}

// ------------------------------------------------------------------ menu
function showMenuScene() {
  mode = 'menu';
  input.enabled = false; input.unlock();
  ui.setHud(false); ui.overlay('dead', false);
  player.spot.intensity = 0; player.fill.intensity = 0; player.hand.visible = false;
  ghost.visible = false;
  // place the ghost silently in an upstairs window for the menu shot
  ghost.pos.set(-7, LEVEL.UPPER, 9.2); ghost.yaw = 0; ghost.state = 'idle'; ghost.visible = true;
  audio.ambience(false); audio.ghostLoop(false);
  const startMusic = () => { audio.init(); audio.menuMusic(true); removeEventListener('pointerdown', startMusic); removeEventListener('keydown', startMusic); };
  if (audio.ctx) audio.menuMusic(true); else { addEventListener('pointerdown', startMusic); addEventListener('keydown', startMusic); }
}
const menuHandlers = {
  solo: () => { net.solo(); game.createLobby(); game.difficulty = 1; game.hostStart(); },
  host: async () => {
    ui.show('lobby'); ui.$('#lobby-code').textContent = '·····'; ui.$('#lobby-status').textContent = 'Opening the circle…';
    ui.$('#lobby-code-wrap').style.display = '';
    try { const code = await net.host(); ui.$('#lobby-code').textContent = code; game.createLobby(); }
    catch (e) { ui.$('#lobby-status').textContent = e.message; }
  },
  join: () => { ui.show('join'); ui.$('#join-error').textContent = ''; setTimeout(() => ui.$('#join-code').focus(), 50); },
  settings: () => ui.show('settings'),
  howto: () => ui.show('howto'),
  credits: () => ui.show('credits'),
};
document.getElementById('join-go').onclick = async () => {
  const code = ui.$('#join-code').value.trim();
  if (code.length !== 5) { ui.$('#join-error').textContent = 'A code has five characters.'; return; }
  ui.$('#join-error').textContent = 'Reaching out…';
  try {
    await net.join(code);
    game.players.clear();
    net.send({ t: 'hello', name: game.localName() });
    ui.$('#join-error').textContent = '';
    ui.show('lobby'); ui.$('#lobby-code').textContent = code; ui.$('#lobby-status').textContent = 'Joining…';
  } catch (e) { ui.$('#join-error').textContent = e.message; }
};
document.getElementById('copy-code').onclick = () => { navigator.clipboard?.writeText(ui.$('#lobby-code').textContent).then(() => ui.toast('Code copied')); };
document.getElementById('lobby-leave').onclick = () => { net.close(); game.players.clear(); ui.show('menu', false); ui.stack = []; };
document.getElementById('lobby-ready').onclick = () => { const me = game.me(); const v = !(me && me.ready); net.send({ t: 'ready', v }); if (me) { me.ready = v; game.refreshLobby(); } };
document.getElementById('lobby-start').onclick = () => { if (net.isHost) game.hostStart(); };
document.getElementById('difficulty').onchange = (e) => { game.difficulty = +e.target.value; game.refreshLobby(); };
document.getElementById('resume').onclick = () => resume();
document.getElementById('quit').onclick = () => quitToMenu();
document.getElementById('end-menu').onclick = () => quitToMenu();
document.getElementById('click-to-play').onclick = () => { ui.overlay('click-to-play', false); resume(); };

function wireGame() {
  game.onStart = () => {
    mode = 'playing'; paused = false;
    audio.init(); audio.menuMusic(false); audio.ambience(true);
    ui.show(null, false); ui.stack = [];
    ui.setHud(true); ui.overlay('dead', false);
    player.hand.visible = true;
    input.enabled = true; input.lock();
    setTimeout(() => { if (!input.locked && mode === 'playing') ui.overlay('click-to-play', true); }, 400);
    R.applySettings();
  };
  game.onLocalDeath = () => startJumpscare();
  game.onLocalRevive = () => { mode = 'playing'; ui.overlay('dead', false); player.hand.visible = true; };
  game.onEnd = (m) => {
    mode = 'ended';
    input.unlock(); input.enabled = false;
    ui.setHud(false); ui.overlay('dead', false);
    const t = ui.$('#end-title');
    t.textContent = m.win ? 'She Is Banished' : 'Blackwood Keeps You';
    t.classList.toggle('win', m.win);
    ui.$('#end-text').textContent = m.win ? 'The candles gutter out. For the first time in a century, Blackwood Manor is silent.' : 'The house is quiet again. It is always quiet, afterwards.';
    const mm = Math.floor(m.time / 60), ss = Math.floor(m.time % 60);
    ui.$('#end-stats').innerHTML = `<li><span>Time in the house</span><span>${mm}:${String(ss).padStart(2, '0')}</span></li><li><span>Relics found</span><span>${m.relics}/${m.total}</span></li><li><span>Souls taken</span><span>${m.stats.deaths}</span></li><li><span>Souls returned</span><span>${m.stats.revives}</span></li><li><span>Times she was driven back</span><span>${m.stats.stuns}</span></li>`;
    ui.show('end', false);
    audio.ambience(false); audio.ghostLoop(false);
    if (m.win) audio.bell(523, 0.15); else audio.scream(null, 0.5);
  };
  game.onLeave = (reason) => { quitToMenu(); if (reason) ui.toast(reason, 4000); };
  input.onLockChange = (locked) => {
    if (locked) ui.overlay('click-to-play', false);
    if (!locked && (mode === 'playing' || mode === 'dead') && !chatOpen) pause();
  };
}

function pause() {
  if (mode !== 'playing' && mode !== 'dead') return;
  paused = true;
  ui.$('#pause-note').textContent = net.online ? 'The séance continues without you — she does not wait.' : 'Time stands still. For now.';
  ui.show('pause', false);
}
function resume() {
  paused = false; ui.show(null, false); ui.stack = []; input.lock();
}
function quitToMenu() {
  game.leave(); net.close();
  paused = false; ui.stack = [];
  ui.show('menu', false);
  showMenuScene();
}

// chat
let chatOpen = false;
const chatEl = document.getElementById('chat'), chatInput = document.getElementById('chat-input');
addEventListener('keydown', (e) => {
  if (mode !== 'playing' && mode !== 'dead') return;
  if (!chatOpen && e.code === 'KeyT' && net.online && !paused) {
    e.preventDefault(); chatOpen = true; chatEl.classList.add('open'); input.enabled = false; input.keys.clear(); setTimeout(() => chatInput.focus(), 0);
  } else if (chatOpen && (e.key === 'Enter' || e.key === 'Escape')) {
    if (e.key === 'Enter') game.sendChat(chatInput.value);
    chatInput.value = ''; chatOpen = false; chatEl.classList.remove('open'); input.enabled = true; chatInput.blur();
  }
});
addEventListener('mousedown', (e) => {
  if (mode === 'dead' && input.locked && e.button === 0) { game.spectateIdx++; }
});

// ------------------------------------------------------------------ jumpscare
function startJumpscare() {
  mode = 'dead';
  jumpscare = { t: 0 };
  ghost.jumpscare = true;
  audio.jumpscare();
  player.hand.visible = false;
}
function updateJumpscare(dt) {
  const j = jumpscare; j.t += dt;
  const cam = R.camera;
  const f = new THREE.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize();
  // ghost face right in front of the camera, shaking
  const shake = Math.max(0, 1 - j.t / 1.6);
  ghost.pos.set(cam.position.x + f.x * 0.75, cam.position.y - 1.95, cam.position.z + f.z * 0.75);
  ghost.yaw = Math.atan2(-f.x, -f.z);
  ghost.root.rotation.y = ghost.yaw;
  cam.rotation.z = (Math.random() - 0.5) * 0.12 * shake;
  cam.rotation.x = player.pitch * (1 - Math.min(1, j.t * 2)) + (Math.random() - 0.5) * 0.08 * shake;
  if (j.t > 1.7) {
    jumpscare = null; ghost.jumpscare = false;
    if (net.isHost) { /* brain repositions the ghost */ } else ghost.netTarget && ghost.pos.copy(ghost.netTarget.pos);
    if (player.alive) { mode = 'playing'; player.hand.visible = true; R.camera.rotation.z = 0; return; }
    ui.overlay('dead', true);
    ui.$('#dead-sub').textContent = game.players.size > 1 ? 'Your friends can still pull you back — for a minute.' : 'There is no one left to save you.';
  }
}

// ------------------------------------------------------------------ main loop
let menuT = 0;
function loop() {
  requestAnimationFrame(loop);
  let dt = Math.min(clock.getDelta(), 0.05);
  // map animated props + doors
  for (const d of map.doors) d.update(dt);
  for (const u of map.updaters) { try { u(dt, R.clockT); } catch (e) {} }

  let postFx = { fear: 0, damage: 0, blackout: 0 };
  if (mode === 'menu') {
    menuT += dt;
    const a = -0.35 + Math.sin(menuT * 0.03) * 0.35;
    const cam = R.camera;
    if (!window.__dbgCam) {
      cam.position.set(Math.sin(a) * 30, 2.2 + Math.sin(menuT * 0.1) * 0.4, 14 + Math.cos(a) * 20);
      cam.rotation.order = 'YXZ';
      cam.lookAt(0, 4.2, 0);
    }
    if (Math.random() < dt / 14) { R.lightning(); setTimeout(() => audio.thunder(), 400 + Math.random() * 1500); }
    ghost.updateVisual(dt, cam.position);
    if (!window.__dbgCam) ghost.setOpacity(0.6 + Math.sin(menuT * 0.7) * 0.25 * (Math.random() < 0.97 ? 1 : 0));
    R.updateLights(dt, cam.position, null, 0);
    R.updateDust(dt, cam.position);
    postFx.fear = 0.08;
  } else {
    if (!paused || net.online) {
      if (mode === 'playing' && !paused) { input.poll(dt); player.update(dt, input, game); }
      else if (mode === 'playing') player.update(dt, { mouse: { dx: 0, dy: 0 }, down: () => false, hit: () => false }, game);
      if (mode === 'dead' && !jumpscare) spectate(dt);
      game.update(dt);
    }
    if (jumpscare) { updateJumpscare(dt); postFx.damage = Math.max(0, 0.6 - jumpscare.t * 0.3); postFx.fear = 1; }
    else {
      postFx.fear = player.fear * 0.9;
      if (mode === 'dead') { postFx.fear = 0.35; postFx.damage = 0.12; }
    }
    if (game.huntBanner > 0) postFx.blackout = Math.max(0, game.huntBanner - 2.6) * 1.5;
    ghost.updateVisual(dt, R.camera.position);
    R.updateLights(dt, R.camera.position, ghost.alpha > 0.2 ? ghost.pos : (game.lightSurge > 0 ? player.position : null), game.lightSurge > 0 ? 1 : game.relicsFound / Math.max(1, game.relicsTotal));
    R.updateDust(dt, R.camera.position);
    // audio listener
    const f = new THREE.Vector3(); R.camera.getWorldDirection(f);
    audio.setListener(R.camera.position, f, { x: 0, y: 1, z: 0 });
    audio.updateAmbience(dt, player.fear, R.camera.position, game.indoors);
    input.endFrame();
  }
  updateFx(dt);
  R.render(dt, postFx);
  // fps
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { const el = document.getElementById('fps'); el.textContent = settings.showFps ? Math.round(fpsN / fpsAcc) + ' fps' : ''; fpsAcc = 0; fpsN = 0; }
}

function beamFrom(spot, target) {
  spot.getWorldPosition(_o); target.getWorldPosition(_t);
  return _dir.copy(_t).sub(_o).normalize();
}
function updateFx(dt) {
  if (!fx) return;
  const t = R.clockT;
  fx.mist.update(dt, R.camera, t);
  fx.grass.update(t);
  const inGame = mode === 'playing' || mode === 'dead';
  const localOn = inGame && player.alive && !player.hidden ? player.spot.intensity : 0;
  if (localOn > 0) { const d = beamFrom(player.spot, player.spotTarget); fx.beam.update(dt, world, _o, d, player.spot.angle, localOn, t); fx.bounce.update(dt, world, _o, d, localOn); }
  else { fx.beam.update(dt, world, _o, _dir, 0, 0, t); fx.bounce.update(dt, world, _o, _dir, 0); }
  for (const p of game.players.values()) {
    const r = p.remote; if (!r) continue;
    if (!r.beam) r.beam = new Beam(R.scene, 0xfff1d6, 0.8);
    const on = r.root.visible ? r.spot.intensity : 0;
    if (on > 0) { const d = beamFrom(r.spot, r.spotTarget); r.beam.update(dt, world, _o, d, r.spot.angle, on, t); }
    else r.beam.update(dt, world, _o, _dir, 0, 0, t);
  }
}

function spectate(dt) {
  const t = game.spectateTarget();
  const cam = R.camera;
  ui.$('#spectating').textContent = t ? `Watching ${t.name} — click to switch` : '';
  if (!t) return;
  const r = t.remote.root;
  const yaw = t.state.y;
  const back = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(2.2);
  const want = r.position.clone().add(back).add(new THREE.Vector3(0, 2.0, 0));
  // keep camera out of walls
  const dir = want.clone().sub(r.position.clone().add(new THREE.Vector3(0, 1.6, 0)));
  const len = dir.length(); dir.normalize();
  const hit = world.raycast(r.position.x, r.position.y + 1.6, r.position.z, dir.x, dir.y, dir.z, len);
  const final = r.position.clone().add(new THREE.Vector3(0, 1.6, 0)).add(dir.multiplyScalar(Math.max(0.3, hit - 0.25)));
  cam.position.lerp(final, Math.min(1, dt * 6));
  cam.lookAt(r.position.x, r.position.y + 1.4, r.position.z);
}

boot();
