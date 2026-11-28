// Shared material library. getMat('name') returns a cached MeshStandardMaterial.
// userData.uvScale = meters per texture repeat (used by builder world-space UVs).
import * as THREE from 'three';
import { makeTexSet, makeDecal } from './textures.js';
import { settings } from './settings.js';

// surfaces that fill the screen get 1024px textures on Ultra
const HI_RES = new Set(['woodFloor', 'wallpaper', 'plaster', 'brick', 'stone', 'carpet', 'tile', 'panel', 'siding', 'shingles', 'concrete', 'grass']);

const HAS_DOM = typeof document !== 'undefined';

// name: [recipe, recipeOpts, uvScale(m), extra material params, fallbackColor]
const LIB = {
  // floors
  wood_floor:      ['woodFloor', { color: 0x5a3a22 }, 2.0, {}, 0x5a3a22],
  wood_floor_dark: ['woodFloor', { color: 0x3a2416, dark: 0x140904, seed: 12 }, 2.0, {}, 0x3a2416],
  wood_floor_grey: ['woodFloor', { color: 0x5e554a, dark: 0x221d18, seed: 13 }, 2.0, {}, 0x5e554a],
  carpet_red:      ['carpet', { color: 0x4a1214, color2: 0x8a6a2a }, 3.0, {}, 0x4a1214],
  carpet_green:    ['carpet', { color: 0x1e3020, color2: 0x7a6a3a, seed: 102 }, 3.0, {}, 0x1e3020],
  carpet_blue:     ['carpet', { color: 0x1a2440, color2: 0x8a7a5a, seed: 103 }, 3.0, {}, 0x1a2440],
  tile_check:      ['tile', { checker: true, color: 0xd0ccc0, color2: 0x181818 }, 2.4, {}, 0x888888],
  tile_white:      ['tile', { color: 0xd8d4c8, cells: 10 }, 1.6, {}, 0xd8d4c8],
  tile_green:      ['tile', { color: 0x5a7a6a, cells: 12, seed: 92 }, 1.6, {}, 0x5a7a6a],
  concrete:        ['concrete', {}, 4.0, {}, 0x5c5a55],
  concrete_dark:   ['concrete', { color: 0x3a3936, seed: 82 }, 4.0, {}, 0x3a3936],
  // walls
  wallpaper_red:   ['wallpaper', { color: '#4a1618', pattern: '#6e2c26' }, 1.4, {}, 0x4a1618],
  wallpaper_green: ['wallpaper', { color: '#24301f', pattern: '#3f4e30', seed: 42 }, 1.4, {}, 0x24301f],
  wallpaper_blue:  ['wallpaper', { color: '#1e2638', pattern: '#3a4660', seed: 43 }, 1.4, {}, 0x1e2638],
  wallpaper_gold:  ['wallpaper', { color: '#5a4a2a', pattern: '#7a6838', seed: 44 }, 1.4, {}, 0x5a4a2a],
  wallpaper_pink:  ['wallpaper', { color: '#6a4a4a', pattern: '#8a6262', seed: 45 }, 1.4, {}, 0x6a4a4a],
  wallpaper_cream: ['wallpaper', { color: '#7a705a', pattern: '#8e8468', seed: 46 }, 1.4, {}, 0x7a705a],
  plaster:         ['plaster', {}, 3.0, {}, 0x9a9284],
  plaster_dirty:   ['plaster', { color: 0x6e665a, seed: 52 }, 3.0, {}, 0x6e665a],
  ceiling:         ['plaster', { color: 0x8a8476, seed: 53 }, 3.0, {}, 0x8a8476],
  wood_panel:      ['panel', {}, 1.6, {}, 0x3a2214],
  brick:           ['brick', {}, 2.0, {}, 0x6b3426],
  brick_dark:      ['brick', { color: 0x3a2018, mortar: 0x3a3630, seed: 62 }, 2.0, {}, 0x3a2018],
  stone:           ['stone', {}, 2.5, {}, 0x5d5a55],
  stone_dark:      ['stone', { color: 0x3a3834, seed: 72 }, 2.5, {}, 0x3a3834],
  siding:          ['siding', {}, 2.5, {}, 0x8f8b80],
  siding_dark:     ['siding', { color: 0x4e4a44, seed: 152 }, 2.5, {}, 0x4e4a44],
  // wood
  wood:            ['wood', {}, 1.5, {}, 0x3b2314],
  wood_dark:       ['wood', { color: 0x24140a, dark: 0x0c0603, seed: 22 }, 1.5, {}, 0x24140a],
  wood_light:      ['wood', { color: 0x7a5a3a, dark: 0x3a2414, seed: 23 }, 1.5, {}, 0x7a5a3a],
  wood_old:        ['wood', { color: 0x4a4038, dark: 0x1a1612, seed: 24 }, 1.5, {}, 0x4a4038],
  painted_white:   ['paintedWood', {}, 1.5, {}, 0xd8d2c0],
  painted_green:   ['paintedWood', { color: 0x3a4a3a, seed: 32 }, 1.5, {}, 0x3a4a3a],
  painted_black:   ['paintedWood', { color: 0x1a1a1a, seed: 33 }, 1.5, {}, 0x1a1a1a],
  door:            ['paintedWood', { color: 0x4a2e1e, seed: 34 }, 2.2, {}, 0x4a2e1e],
  // misc
  metal:           ['metal', { rust: 1.0 }, 1.0, { metalness: 0.8 }, 0x5a5a5e],
  rust:            ['metal', { rust: 4 }, 1.0, { metalness: 0.5 }, 0x6a3a1a],
  brass:           ['metal', { color: 0x8a6a2a, rust: 0.8, seed: 162 }, 1.0, { metalness: 0.9 }, 0x8a6a2a],
  iron:            ['metal', { color: 0x222224, rust: 1.5, seed: 163 }, 1.0, { metalness: 0.7 }, 0x222224],
  marble:          ['marble', {}, 2.0, {}, 0xcfcac0],
  marble_dark:     ['marble', { color: 0x2a2826, vein: 0x8a8070, seed: 172 }, 2.0, {}, 0x2a2826],
  fabric_red:      ['fabric', { color: 0x5a1a1a }, 0.8, {}, 0x5a1a1a],
  fabric_green:    ['fabric', { color: 0x2a3a2a, seed: 112 }, 0.8, {}, 0x2a3a2a],
  fabric_brown:    ['fabric', { color: 0x4a3a2a, seed: 113 }, 0.8, {}, 0x4a3a2a],
  fabric_white:    ['fabric', { color: 0xa8a294, seed: 114 }, 0.8, {}, 0xa8a294],
  fabric_blue:     ['fabric', { color: 0x2a3450, seed: 115 }, 0.8, {}, 0x2a3450],
  fabric_pink:     ['fabric', { color: 0x8a6466, seed: 116 }, 0.8, {}, 0x8a6466],
  grass:           ['grass', {}, 5.0, {}, 0x3a4022],
  dirt:            ['dirt', {}, 4.0, {}, 0x3a2c1e],
  shingles:        ['shingles', {}, 2.5, {}, 0x2b2b2e],
  bark:            ['bark', {}, 1.5, {}, 0x2a2016],
};

// Simple (non-textured) materials
const SIMPLE = {
  glass:       () => new THREE.MeshPhysicalMaterial({ color: 0x8899aa, roughness: 0.08, metalness: 0, transmission: 0, transparent: true, opacity: 0.18, depthWrite: false }),
  glass_dirty: () => new THREE.MeshStandardMaterial({ color: 0x55605a, roughness: 0.35, transparent: true, opacity: 0.35, depthWrite: false }),
  mirror:      () => new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.05, metalness: 1 }),
  black:       () => new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 }),
  porcelain:   () => new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.2 }),
  porcelain_dirty: () => new THREE.MeshStandardMaterial({ color: 0x9a9480, roughness: 0.45 }),
  paper:       () => new THREE.MeshStandardMaterial({ color: 0xb8ab8a, roughness: 0.95 }),
  bone:        () => new THREE.MeshStandardMaterial({ color: 0xc8bc9a, roughness: 0.7 }),
  wax:         () => new THREE.MeshStandardMaterial({ color: 0xe0d6b8, roughness: 0.6, emissive: 0x2a1a00, emissiveIntensity: 0.4 }),
  flame:       () => new THREE.MeshBasicMaterial({ color: 0xffb04a }),
  bulb:        () => new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffd890, emissiveIntensity: 2 }),
  ember:       () => new THREE.MeshStandardMaterial({ color: 0x401000, emissive: 0xff4000, emissiveIntensity: 1.5 }),
  water:       () => new THREE.MeshStandardMaterial({ color: 0x1a1e18, roughness: 0.05, metalness: 0.3 }),
  blood:       () => new THREE.MeshStandardMaterial({ color: 0x3a0303, roughness: 0.2 }),
  leaves:      () => new THREE.MeshStandardMaterial({ color: 0x1a2212, roughness: 0.9 }),
  leaves_dead: () => new THREE.MeshStandardMaterial({ color: 0x3a2e1a, roughness: 0.9 }),
  rubber:      () => new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.8 }),
  car_paint:   () => new THREE.MeshStandardMaterial({ color: 0x3a1a14, roughness: 0.5, metalness: 0.6 }),
  invisible:   () => new THREE.MeshBasicMaterial({ visible: false }),
};

const cache = new Map();

export function getMat(name) {
  if (typeof name !== 'string') return name;
  if (cache.has(name)) return cache.get(name);
  let m;
  if (SIMPLE[name]) {
    m = SIMPLE[name]();
    m.userData.uvScale = 1;
  } else if (LIB[name]) {
    const [recipe, opts, uvScale, extra, fallback] = LIB[name];
    const o2 = settings.quality === 'ultra' && HI_RES.has(recipe) ? { ...opts, size: 1024 } : opts;
    const set = HAS_DOM ? makeTexSet(recipe, o2) : null;
    m = new THREE.MeshStandardMaterial({ color: set ? 0xffffff : fallback, roughness: 1, metalness: 0, ...extra });
    if (set) { m.map = set.map; m.normalMap = set.normalMap; m.roughnessMap = set.roughnessMap; m.normalScale.set(1, 1); }
    m.userData.uvScale = uvScale;
  } else {
    console.warn('[materials] unknown material', name, '- using plaster');
    return getMat('plaster');
  }
  m.name = name;
  cache.set(name, m);
  return m;
}

export const MATERIAL_NAMES = [...Object.keys(LIB), ...Object.keys(SIMPLE)];

const decalCache = new Map();
export function getDecalMat(kind, seed = 1) {
  seed = (Math.abs(seed | 0) % 3) + 1; // cap variants: each seed is its own material + draw call
  const key = kind + seed;
  if (decalCache.has(key)) return decalCache.get(key);
  const tex = HAS_DOM ? makeDecal(kind, seed) : null;
  const m = new THREE.MeshStandardMaterial({
    map: tex, transparent: true, depthWrite: false, roughness: kind.startsWith('blood') ? 0.3 : 0.9,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, color: tex ? 0xffffff : 0x400000,
  });
  if (kind === 'portrait') { m.transparent = false; m.depthWrite = true; }
  m.userData.uvScale = 1;
  m.userData.keepUV = true;
  decalCache.set(key, m);
  return m;
}
export const DECAL_KINDS = ['blood', 'bloodpool', 'drips', 'hand', 'scratches', 'getout', 'writing', 'stain', 'mold', 'pentagram', 'footprints', 'cobweb', 'portrait'];
