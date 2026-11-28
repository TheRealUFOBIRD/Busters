// DOM UI: screens, settings panel, HUD helpers.
import { settings, saveSettings, resetSettings } from './settings.js';
import { audio } from './audio.js';

const $ = (s) => document.querySelector(s);
export const ui = {
  $: $,
  stack: [],
  current: null,
  show(id, push = true) {
    if (this.current && push && this.current !== id) this.stack.push(this.current);
    document.querySelectorAll('.screen').forEach((s) => { if (s.id !== 'hud' && s.id !== 'dead') s.classList.toggle('active', s.id === id); });
    this.current = id;
    if (id === 'settings') renderSettings();
  },
  back() { const prev = this.stack.pop() || 'menu'; this.show(prev, false); },
  overlay(id, on) { $('#' + id).classList.toggle('active', on); },
  setHud(on) { this.hudOn = on; $('#hud').classList.toggle('active', on); },
  toast(msg, ms = 2600) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), ms);
  },
  feed(html) {
    const f = $('#feed'), li = document.createElement('li'); li.innerHTML = html; f.appendChild(li);
    while (f.children.length > 6) f.firstChild.remove();
    setTimeout(() => li.classList.add('fade'), 7000); setTimeout(() => li.remove(), 8200);
  },
  roomName(name) {
    const r = $('#room-name'); r.textContent = name; r.classList.add('show');
    clearTimeout(this._rt); this._rt = setTimeout(() => r.classList.remove('show'), 2600);
  },
  prompt(text, key = 'E') {
    const p = $('#prompt');
    if (!text) { p.classList.remove('show'); $('#crosshair').classList.remove('active'); return; }
    const html = (key ? `<kbd>${key}</kbd>` : '') + text;
    if (p._h !== html) { p.innerHTML = html; p._h = html; }
    p.classList.add('show'); $('#crosshair').classList.add('active');
  },
  hold(frac) {
    const r = $('#hold-ring');
    if (frac <= 0) { r.classList.remove('show'); return; }
    r.classList.add('show'); r.querySelector('circle').style.strokeDashoffset = String(100.5 * (1 - frac));
  },
  meters(stamina, exhausted, battery) {
    const s = $('#stamina-fill'), b = $('#battery-fill');
    s.style.width = (stamina * 100).toFixed(1) + '%'; s.classList.toggle('ex', exhausted);
    b.style.width = (battery * 100).toFixed(1) + '%'; b.classList.toggle('low', battery < 0.2);
  },
  relics(found, total) {
    const el = $('#relics');
    if (el.children.length !== total) { el.innerHTML = ''; for (let i = 0; i < total; i++) { const d = document.createElement('div'); d.className = 'r'; el.appendChild(d); } }
    [...el.children].forEach((d, i) => d.classList.toggle('got', i < found));
  },
  objective(text) { const o = $('#objective-text'); if (o.textContent !== text) o.textContent = text; },
  team(players, colors) {
    const el = $('#team');
    const html = players.map((p) => `<li class="${p.alive ? '' : 'dead'}"><span class="st">${p.alive ? (p.hidden ? 'hiding' : '') : (p.reviveLeft > 0 ? 'down ' + Math.ceil(p.reviveLeft) + 's' : 'lost')}</span>${esc(p.name)}<span class="dot" style="background:#${colors[p.color % 6].toString(16).padStart(6, '0')};color:#${colors[p.color % 6].toString(16).padStart(6, '0')}"></span></li>`).join('');
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
  },
};
export function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// ------------------------------------------------------------------ settings panel
const KEY_LABELS = { forward: 'Move forward', back: 'Move back', left: 'Strafe left', right: 'Strafe right', sprint: 'Sprint', crouch: 'Sneak', jump: 'Jump', interact: 'Interact', flashlight: 'Flashlight' };
const SETTINGS_DEF = {
  graphics: [
    { k: 'quality', label: 'Quality preset (texture detail on reload)', type: 'select', opts: [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']] },
    { k: 'resolutionScale', label: 'Resolution scale', type: 'range', min: 0.5, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' },
    { k: 'shadows', label: 'Dynamic shadows', type: 'toggle' },
    { k: 'bloom', label: 'Bloom', type: 'toggle' },
    { k: 'ao', label: 'Ambient occlusion', type: 'toggle' },
    { k: 'filmGrain', label: 'Film grain', type: 'toggle' },
    { k: 'brightness', label: 'Brightness', type: 'range', min: 0.6, max: 1.8, step: 0.05, fmt: (v) => v.toFixed(2) },
    { k: 'fov', label: 'Field of view', type: 'range', min: 60, max: 100, step: 1, fmt: (v) => v + '°' },
    { k: 'showFps', label: 'Show FPS', type: 'toggle' },
  ],
  audio: [
    { k: 'masterVolume', label: 'Master volume', type: 'range', min: 0, max: 1, step: 0.01, fmt: pct },
    { k: 'musicVolume', label: 'Music & ambience', type: 'range', min: 0, max: 1, step: 0.01, fmt: pct },
    { k: 'sfxVolume', label: 'Effects', type: 'range', min: 0, max: 1, step: 0.01, fmt: pct },
  ],
  controls: [
    { k: 'sensitivity', label: 'Mouse sensitivity', type: 'range', min: 0.2, max: 3, step: 0.05, fmt: (v) => v.toFixed(2) },
    { k: 'invertY', label: 'Invert Y axis', type: 'toggle' },
    ...Object.keys(KEY_LABELS).map((k) => ({ k: 'keys.' + k, label: KEY_LABELS[k], type: 'key' })),
  ],
  gameplay: [
    { k: 'headBob', label: 'Head bob & sway', type: 'range', min: 0, max: 1.5, step: 0.05, fmt: pct },
  ],
};
function pct(v) { return Math.round(v * 100) + '%'; }
let activeTab = 'graphics';
const get = (k) => k.startsWith('keys.') ? settings.keys[k.slice(5)] : settings[k];
const set = (k, v) => { if (k.startsWith('keys.')) settings.keys[k.slice(5)] = v; else settings[k] = v; saveSettings(); };

function renderSettings() {
  const body = $('#settings-body');
  body.innerHTML = '';
  document.querySelectorAll('#settings .tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === activeTab));
  for (const d of SETTINGS_DEF[activeTab]) {
    const row = document.createElement('div'); row.className = 'setting';
    const lab = document.createElement('span'); lab.textContent = d.label; row.appendChild(lab);
    const val = document.createElement('span'); val.className = 'val';
    let ctl;
    if (d.type === 'range') {
      ctl = document.createElement('input'); ctl.type = 'range'; ctl.min = d.min; ctl.max = d.max; ctl.step = d.step; ctl.value = get(d.k);
      val.textContent = d.fmt(+ctl.value);
      ctl.oninput = () => { val.textContent = d.fmt(+ctl.value); set(d.k, +ctl.value); };
    } else if (d.type === 'toggle') {
      ctl = document.createElement('div'); ctl.className = 'toggle' + (get(d.k) ? ' on' : '');
      ctl.onclick = () => { const v = !get(d.k); set(d.k, v); ctl.classList.toggle('on', v); audio.uiClick(); };
    } else if (d.type === 'select') {
      ctl = document.createElement('select');
      for (const [v, l] of d.opts) { const o = document.createElement('option'); o.value = v; o.textContent = l; ctl.appendChild(o); }
      ctl.value = get(d.k); ctl.onchange = () => set(d.k, ctl.value);
    } else if (d.type === 'key') {
      ctl = document.createElement('button'); ctl.className = 'keybind'; ctl.textContent = prettyKey(get(d.k));
      ctl.onclick = () => {
        ctl.classList.add('listening'); ctl.textContent = 'press a key…';
        const h = (e) => { e.preventDefault(); removeEventListener('keydown', h, true); if (e.code !== 'Escape') set(d.k, e.code); ctl.classList.remove('listening'); ctl.textContent = prettyKey(get(d.k)); };
        addEventListener('keydown', h, true);
      };
    }
    row.appendChild(ctl); row.appendChild(val); body.appendChild(row);
  }
}
export function prettyKey(code) { return (code || '').replace(/^Key/, '').replace(/^Digit/, '').replace('Left', ' L').replace('Right', ' R').replace('Space', 'Space'); }

export function initUI(handlers) {
  document.querySelectorAll('#settings .tab').forEach((t) => (t.onclick = () => { activeTab = t.dataset.tab; renderSettings(); audio.uiClick(); }));
  $('#settings-reset').onclick = () => { resetSettings(); renderSettings(); };
  document.querySelectorAll('[data-back]').forEach((b) => (b.onclick = () => { audio.uiClick(); ui.back(); }));
  document.querySelectorAll('[data-action]').forEach((b) => (b.onclick = () => { audio.init(); audio.uiClick(); handlers[b.dataset.action] && handlers[b.dataset.action](); }));
  document.querySelectorAll('button').forEach((b) => b.addEventListener('mouseenter', () => audio.uiHover()));
  const name = $('#player-name');
  name.value = settings.name || '';
  name.oninput = () => { settings.name = name.value.trim(); saveSettings(); };
  $('#join-code').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  $('#join-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#join-go').click(); });
}
