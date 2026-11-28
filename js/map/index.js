import { MapBuilder } from './builder.js';

// Modules are imported dynamically so one broken module can't take down the whole game.
const MODULES = [
  ['exterior+basement', './exteriorBasement.js', 'buildExterior'],
  ['ground', './groundFloor.js', 'buildGround'],
  ['upper+attic', './upperFloor.js', 'buildUpper'],
];

export async function buildMap(scene, world) {
  const b = new MapBuilder(scene, world);
  for (const [name, path, fn] of MODULES) {
    try {
      const mod = await import(path);
      mod[fn](b);
    } catch (e) { console.error('[map] module failed:', name, e); }
  }
  b.finalize();
  return b;
}
