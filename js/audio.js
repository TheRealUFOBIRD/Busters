// Fully procedural horror audio via WebAudio (no sound files).
import { settings, onSettings } from './settings.js';

class AudioEngine {
  constructor() { this.ctx = null; this.started = false; this.loops = {}; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain();
    this.comp = c.createDynamicsCompressor();
    this.master.connect(this.comp); this.comp.connect(c.destination);
    this.music = c.createGain(); this.music.connect(this.master);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    // shared reverb
    this.reverb = c.createConvolver(); this.reverb.buffer = this._impulse(3.2, 2.5);
    this.reverbGain = c.createGain(); this.reverbGain.gain.value = 0.35;
    this.reverb.connect(this.reverbGain); this.reverbGain.connect(this.master);
    this.noiseBuf = this._noise(4);
    this.applyVolumes();
    onSettings(() => this.applyVolumes());
  }
  applyVolumes() {
    if (!this.ctx) return;
    this.master.gain.value = settings.masterVolume;
    this.music.gain.value = settings.musicVolume;
    this.sfx.gain.value = settings.sfxVolume;
  }
  _noise(sec) {
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  _impulse(sec, decay) {
    const c = this.ctx, len = c.sampleRate * sec, b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  _noiseSrc(loop = true) { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = loop; return s; }
  _out(bus = 'sfx', pos = null, reverb = 0.3) {
    const c = this.ctx, g = c.createGain();
    let tail = g;
    if (pos) {
      const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2; p.maxDistance = 60; p.rolloffFactor = 1.4;
      p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
      g.connect(p); tail = p;
    }
    tail.connect(bus === 'music' ? this.music : this.sfx);
    if (reverb > 0) { const r = c.createGain(); r.gain.value = reverb; tail.connect(r); r.connect(this.reverb); }
    return g;
  }
  setListener(pos, fwd, up) {
    if (!this.ctx) return;
    const l = this.ctx.listener, t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(pos.x, t, 0.02); l.positionY.setTargetAtTime(pos.y, t, 0.02); l.positionZ.setTargetAtTime(pos.z, t, 0.02);
      l.forwardX.setTargetAtTime(fwd.x, t, 0.02); l.forwardY.setTargetAtTime(fwd.y, t, 0.02); l.forwardZ.setTargetAtTime(fwd.z, t, 0.02);
      l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z;
    } else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
  }

  // ---------------- music / ambience ----------------
  menuMusic(on) {
    if (!this.ctx) return;
    if (on && !this.loops.menu) {
      const c = this.ctx, out = this._out('music', null, 0.6); out.gain.value = 0;
      out.gain.linearRampToValueAtTime(0.5, c.currentTime + 3);
      const nodes = [];
      for (const [f, type, g] of [[55, 'sawtooth', 0.05], [55.4, 'sawtooth', 0.05], [82.4, 'sine', 0.12], [110.3, 'triangle', 0.03]]) {
        const o = c.createOscillator(); o.type = type; o.frequency.value = f;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
        const gg = c.createGain(); gg.gain.value = g;
        o.connect(lp); lp.connect(gg); gg.connect(out); o.start(); nodes.push(o);
      }
      // music box melody (A minor, slightly detuned & slow)
      const notes = [69, 72, 76, 74, 72, 71, 72, 69, 64, 67, 69, 71, 72, 71, 69, 68];
      let i = 0;
      const tick = () => {
        if (!this.loops.menu) return;
        const n = notes[i++ % notes.length];
        this.bell(440 * Math.pow(2, (n - 69) / 12) * (1 + (Math.random() - 0.5) * 0.004), 0.08, out);
        this.loops.menu.timer = setTimeout(tick, 560 + Math.random() * 60);
      };
      this.loops.menu = { out, nodes, timer: setTimeout(tick, 1500) };
    } else if (!on && this.loops.menu) {
      const L = this.loops.menu; this.loops.menu = null; clearTimeout(L.timer);
      L.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.6);
      setTimeout(() => L.nodes.forEach((n) => n.stop()), 3000);
    }
  }
  bell(freq, vol = 0.1, dest = null) {
    const c = this.ctx, t = c.currentTime;
    const out = dest || this._out('sfx', null, 0.5);
    for (const [mul, g] of [[1, 1], [2.76, 0.35], [5.4, 0.12], [8.9, 0.05]]) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = freq * mul;
      const gg = c.createGain(); gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(vol * g, t + 0.005); gg.gain.exponentialRampToValueAtTime(0.0001, t + 2.4 / mul + 0.3);
      o.connect(gg); gg.connect(out); o.start(t); o.stop(t + 3);
    }
  }
  ambience(on) {
    if (!this.ctx) return;
    if (on && !this.loops.amb) {
      const c = this.ctx, out = this._out('music', null, 0.2); out.gain.value = 0;
      out.gain.linearRampToValueAtTime(1, c.currentTime + 4);
      // wind
      const n = this._noiseSrc(); const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 400; bp.Q.value = 0.8;
      const wg = c.createGain(); wg.gain.value = 0.06;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 250; lfo.connect(lg); lg.connect(bp.frequency);
      const lfo2 = c.createOscillator(); lfo2.frequency.value = 0.13; const lg2 = c.createGain(); lg2.gain.value = 0.04; lfo2.connect(lg2); lg2.connect(wg.gain);
      n.connect(bp); bp.connect(wg); wg.connect(out); n.start(); lfo.start(); lfo2.start();
      // deep drone
      const dr = c.createGain(); dr.gain.value = 0.0; dr.connect(out);
      const oscs = [];
      for (const f of [36.7, 37.1, 55, 73.6]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = c.createGain(); g.gain.value = 0.07; o.connect(g); g.connect(dr); o.start(); oscs.push(o); }
      // tension layer (rises with fear)
      const tn = c.createGain(); tn.gain.value = 0; tn.connect(out);
      for (const f of [233, 246.9, 311]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; const g = c.createGain(); g.gain.value = 0.02; o.connect(lp); lp.connect(g); g.connect(tn); o.start(); oscs.push(o); }
      this.loops.amb = { out, n, lfo, lfo2, oscs, drone: dr, tension: tn, wind: wg, nextEvent: c.currentTime + 6 };
      dr.gain.linearRampToValueAtTime(0.8, c.currentTime + 6);
    } else if (!on && this.loops.amb) {
      const L = this.loops.amb; this.loops.amb = null;
      L.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.5);
      setTimeout(() => { L.n.stop(); L.lfo.stop(); L.lfo2.stop(); L.oscs.forEach((o) => o.stop()); }, 2500);
    }
  }
  // called every frame in-game
  updateAmbience(dt, fear, listenerPos, indoors) {
    const L = this.loops.amb; if (!L) return;
    const t = this.ctx.currentTime;
    L.tension.gain.setTargetAtTime(fear * 0.9, t, 0.4);
    L.wind.gain.setTargetAtTime(indoors ? 0.025 : 0.07, t, 1.5);
    if (t > L.nextEvent) {
      L.nextEvent = t + 7 + Math.random() * 16;
      const r = Math.random();
      const p = { x: listenerPos.x + (Math.random() - 0.5) * 24, y: listenerPos.y + (Math.random() - 0.3) * 4, z: listenerPos.z + (Math.random() - 0.5) * 24 };
      if (r < 0.35) this.creak(p); else if (r < 0.5) this.thunder(); else if (r < 0.65) this.knock(p); else if (r < 0.8) this.whisper(p, 0.5); else if (r < 0.9) this.childLaugh(p); else this.thud(p);
    }
  }
  heartbeat(rate) {
    // rate 0..1, schedules beats
    if (!this.ctx) return;
    if (!this.loops.heart) this.loops.heart = { next: 0 };
    const H = this.loops.heart, t = this.ctx.currentTime;
    if (rate < 0.05) return;
    if (t >= H.next) {
      const bpm = 60 + rate * 90;
      H.next = t + 60 / bpm;
      const out = this._out('sfx', null, 0); out.gain.value = 0.25 + rate * 0.5;
      for (const [dt, f] of [[0, 55], [0.16, 48]]) {
        const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.6, t + dt); o.frequency.exponentialRampToValueAtTime(f, t + dt + 0.08);
        const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(1, t + dt + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.22);
        o.connect(g); g.connect(out); o.start(t + dt); o.stop(t + dt + 0.3);
      }
    }
  }

  // ---------------- one-shots ----------------
  _burst(pos, { dur = 0.1, freq = 800, q = 1, type = 'bandpass', vol = 0.3, reverb = 0.2, attack = 0.002, pitchEnd = null } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, s = this._noiseSrc(false);
    s.loopStart = Math.random() * 3; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (pitchEnd) f.frequency.exponentialRampToValueAtTime(pitchEnd, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const out = this._out('sfx', pos, reverb);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 3); s.stop(t + dur + 0.05);
  }
  footstep(pos, surface = 'wood', intensity = 1) {
    const base = { wood: [380, 0.09], tile: [1600, 0.06], carpet: [250, 0.07], grass: [2500, 0.12], stone: [900, 0.07], metal: [2200, 0.08] }[surface] || [500, 0.08];
    this._burst(pos, { dur: base[1], freq: base[0] * (0.85 + Math.random() * 0.3), q: 1.2, vol: 0.35 * intensity, reverb: surface === 'grass' ? 0.05 : 0.25, type: surface === 'grass' ? 'highpass' : 'bandpass' });
    if (surface === 'wood' && Math.random() < 0.12) this.creak(pos, 0.25);
  }
  creak(pos, vol = 0.4) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, dur = 0.6 + Math.random() * 1.2;
    const o = c.createOscillator(); o.type = 'sawtooth';
    const f0 = 180 + Math.random() * 300; o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * (0.6 + Math.random() * 0.8), t + dur);
    const am = c.createOscillator(); am.frequency.value = 25 + Math.random() * 40; const amg = c.createGain(); amg.gain.value = 0.5;
    const g = c.createGain(); g.gain.value = 0;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f0 * 3; bp.Q.value = 6;
    am.connect(amg); amg.connect(g.gain);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 0.5, t + 0.1); g.gain.linearRampToValueAtTime(0, t + dur);
    const out = this._out('sfx', pos, 0.5);
    o.connect(bp); bp.connect(g); g.connect(out); o.start(t); am.start(t); o.stop(t + dur + 0.1); am.stop(t + dur + 0.1);
  }
  door(pos, open = true) { this.creak(pos, 0.5); if (!open) setTimeout(() => this.thud(pos, 0.5), 350); }
  slam(pos) { this.thud(pos, 1.2); this._burst(pos, { dur: 0.4, freq: 300, q: 0.5, vol: 0.5, reverb: 0.7, type: 'lowpass' }); }
  thud(pos, vol = 0.6) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.3);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g); g.connect(this._out('sfx', pos, 0.6)); o.start(t); o.stop(t + 0.6);
    this._burst(pos, { dur: 0.15, freq: 200, vol: vol * 0.4, type: 'lowpass' });
  }
  knock(pos) { for (let i = 0; i < 3; i++) setTimeout(() => this.thud(pos, 0.35), i * 260 + Math.random() * 40); }
  thunder() {
    if (!this.ctx) return;
    this._burst(null, { dur: 4 + Math.random() * 3, freq: 120, q: 0.3, type: 'lowpass', vol: 0.5, reverb: 0.8, attack: 0.3, pitchEnd: 40 });
    if (this.onThunder) this.onThunder();
  }
  whisper(pos, vol = 0.6) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, dur = 1.2 + Math.random() * 1.5;
    const s = this._noiseSrc(); const out = this._out('sfx', pos, 0.6);
    const g = c.createGain(); g.gain.value = 0; out.gain.value = vol;
    for (const [f, q] of [[700, 8], [1200, 10], [2600, 12]]) {
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f, t);
      for (let k = 0; k < 6; k++) bp.frequency.linearRampToValueAtTime(f * (0.7 + Math.random() * 0.7), t + (k + 1) * dur / 6);
      s.connect(bp); bp.connect(g);
    }
    for (let k = 0; k < 8; k++) { g.gain.linearRampToValueAtTime(Math.random() * 0.25, t + k * dur / 8); }
    g.gain.linearRampToValueAtTime(0, t + dur);
    g.connect(out); s.start(t); s.stop(t + dur + 0.1);
  }
  childLaugh(pos) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, out = this._out('sfx', pos, 0.8); out.gain.value = 0.15;
    for (let k = 0; k < 5; k++) {
      const o = c.createOscillator(); o.type = 'triangle'; const st = t + k * 0.14;
      o.frequency.setValueAtTime(700 + Math.random() * 100, st); o.frequency.linearRampToValueAtTime(520, st + 0.1);
      const g = c.createGain(); g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.5, st + 0.02); g.gain.linearRampToValueAtTime(0, st + 0.11);
      o.connect(g); g.connect(out); o.start(st); o.stop(st + 0.15);
    }
  }
  scream(pos, vol = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, dur = 1.6;
    const out = this._out('sfx', pos, 0.7); out.gain.value = vol * 0.5;
    const ws = c.createWaveShaper(); const curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 6); } ws.curve = curve;
    for (const [f, d] of [[620, 0], [930, 7], [1240, -9], [470, 3]]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.detune.value = d * 10;
      o.frequency.setValueAtTime(f * 0.6, t); o.frequency.exponentialRampToValueAtTime(f * 1.3, t + 0.25); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + dur);
      const vib = c.createOscillator(); vib.frequency.value = 9; const vg = c.createGain(); vg.gain.value = f * 0.04; vib.connect(vg); vg.connect(o.frequency);
      const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(ws); o.start(t); vib.start(t); o.stop(t + dur); vib.stop(t + dur);
    }
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.7;
    ws.connect(bp); bp.connect(out);
    this._burst(pos, { dur: 1.2, freq: 3000, q: 0.5, vol: vol * 0.3, reverb: 0.7, attack: 0.03 });
  }
  jumpscare() {
    if (!this.ctx) return;
    this.scream(null, 1.6);
    const c = this.ctx, t = c.currentTime, out = this._out('sfx', null, 0.4); out.gain.value = 0.8;
    for (const f of [311, 330, 349, 466]) {
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f;
      const g = c.createGain(); g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 2);
    }
    this._burst(null, { dur: 0.6, freq: 60, type: 'lowpass', vol: 1.2, reverb: 0.3 });
  }
  ghostLoop(on, pos) {
    // continuous eerie moan attached to the ghost
    if (!this.ctx) return;
    if (on && !this.loops.ghost) {
      const c = this.ctx, p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2.5; p.rolloffFactor = 1.6; p.maxDistance = 50;
      const g = c.createGain(); g.gain.value = 0; g.connect(p); p.connect(this.sfx);
      const rv = c.createGain(); rv.gain.value = 0.5; p.connect(rv); rv.connect(this.reverb);
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 110;
      const lp = c.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 500; lp.Q.value = 3;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.3; const lg = c.createGain(); lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
      const n = this._noiseSrc(); const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 2; const ng = c.createGain(); ng.gain.value = 0.5;
      n.connect(nf); nf.connect(ng); ng.connect(g);
      o.connect(lp); lp.connect(g); o.start(); lfo.start(); n.start();
      this.loops.ghost = { p, g, o, lfo, n, lp };
    } else if (!on && this.loops.ghost) {
      const L = this.loops.ghost; this.loops.ghost = null; L.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      setTimeout(() => { L.o.stop(); L.lfo.stop(); L.n.stop(); }, 800);
    }
    const L = this.loops.ghost;
    if (L && pos) { const t = this.ctx.currentTime; L.p.positionX.setTargetAtTime(pos.x, t, 0.05); L.p.positionY.setTargetAtTime(pos.y, t, 0.05); L.p.positionZ.setTargetAtTime(pos.z, t, 0.05); }
  }
  ghostIntensity(v, chasing) {
    const L = this.loops.ghost; if (!L) return; const t = this.ctx.currentTime;
    L.g.gain.setTargetAtTime(0.06 + v * 0.25, t, 0.3);
    L.o.frequency.setTargetAtTime(chasing ? 150 : 95, t, 0.5);
    L.lp.frequency.setTargetAtTime(chasing ? 900 : 450, t, 0.5);
  }
  pickup() { this.bell(523, 0.12); setTimeout(() => this.bell(622, 0.1), 140); setTimeout(() => this.bell(784, 0.08), 280); }
  battery() { this._burst(null, { dur: 0.06, freq: 3000, vol: 0.3 }); setTimeout(() => this._burst(null, { dur: 0.08, freq: 2000, vol: 0.3 }), 90); }
  click() { this._burst(null, { dur: 0.03, freq: 2500, q: 2, vol: 0.25, reverb: 0 }); }
  uiHover() { this._burst(null, { dur: 0.05, freq: 1800, q: 4, vol: 0.06, reverb: 0.2 }); }
  uiClick() { if (!this.ctx) return; this.bell(330, 0.05); }
  ritualTone(progress) {
    if (!this.ctx) return;
    if (!this.loops.ritual) {
      const c = this.ctx, out = this._out('sfx', null, 0.8); out.gain.value = 0;
      const os = [110, 164.8, 220].map((f) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(out); o.start(); return o; });
      this.loops.ritual = { out, os };
    }
    const R = this.loops.ritual, t = this.ctx.currentTime;
    R.out.gain.setTargetAtTime(progress > 0 ? 0.12 : 0, t, 0.2);
    R.os.forEach((o, i) => o.frequency.setTargetAtTime([110, 164.8, 220][i] * (1 + progress * 0.5), t, 0.2));
  }
  stopAll() { this.ambience(false); this.ghostLoop(false); if (this.loops.ritual) { this.loops.ritual.out.gain.value = 0; } }
}

export const audio = new AudioEngine();
