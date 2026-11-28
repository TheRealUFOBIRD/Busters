// Persistent user settings (localStorage)
const KEY = 'busters.settings.v1';

export const DEFAULTS = {
  v: 2,
  name: '',
  sensitivity: 1.0,     // 0.2 .. 3
  invertY: false,
  fov: 75,              // 60 .. 100
  headBob: 1.0,         // 0 .. 1.5
  masterVolume: 0.8,
  musicVolume: 0.6,
  sfxVolume: 0.9,
  voiceProximity: true, // reserved
  quality: 'high',      // low | medium | high | ultra
  shadows: true,
  bloom: true,
  filmGrain: true,
  ao: true,
  motionBlur: false,
  brightness: 1.0,      // 0.6 .. 1.6 (gamma-ish exposure)
  resolutionScale: 1.0, // 0.5 .. 1
  showFps: false,
  keys: { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', crouch: 'ControlLeft', jump: 'Space', interact: 'KeyE', flashlight: 'KeyF', drop: 'KeyG' },
};

export const settings = load();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    if ((s.v || 1) < 2) { s.ao = true; s.v = 2; } // v2: ambient occlusion on by default
    return { ...structuredClone(DEFAULTS), ...s, keys: { ...DEFAULTS.keys, ...(s.keys || {}) } };
  } catch { return structuredClone(DEFAULTS); }
}
const listeners = new Set();
export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {}
  for (const l of listeners) l(settings);
}
export function onSettings(fn) { listeners.add(fn); }
export function resetSettings() { const n = settings.name; Object.assign(settings, structuredClone(DEFAULTS)); settings.name = n; saveSettings(); }

export const QUALITY = {
  low:    { shadowMap: 512,  pixelRatio: 0.75, lights: 4, moonShadow: 1024, aniso: 2 },
  medium: { shadowMap: 1024, pixelRatio: 1.0,  lights: 6, moonShadow: 2048, aniso: 4 },
  high:   { shadowMap: 2048, pixelRatio: 1.0,  lights: 8, moonShadow: 2048, aniso: 8 },
  ultra:  { shadowMap: 2048, pixelRatio: 1.5,  lights: 10, moonShadow: 4096, aniso: 16 },
};
