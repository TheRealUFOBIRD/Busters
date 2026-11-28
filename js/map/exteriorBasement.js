// ============================================================================
//  Blackwood Manor – EXTERIOR (yard, porch, roof, facade) + BASEMENT.
//  Split into ext_house.js / ext_yard.js / ext_basement.js (helpers: ext_util.js).
// ============================================================================
import { batches, rng } from './ext_util.js';
import { buildHouseExterior } from './ext_house.js';
import { buildYard } from './ext_yard.js';
import { buildBasement } from './ext_basement.js';

export function buildExterior(b) {
  const B = batches(b);
  const parts = [['house', buildHouseExterior, 101], ['yard', buildYard, 202], ['basement', buildBasement, 303]];
  for (const [name, fn, seed] of parts) {
    try { fn(b, B, rng(seed)); } catch (e) { console.error('[exterior] part failed:', name, e); }
  }
  B.flush();
}
