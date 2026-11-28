// ============================================================================
//  BUSTERS – Blackwood Manor layout contract
//  Shared by every map module. All units are meters. +Y is up.
//  The front of the house faces +Z (the street). X runs west(-) -> east(+).
// ============================================================================

// Floor levels = TOP surface of each floor slab.
export const LEVEL = {
  BASEMENT: -3.0,
  GROUND: 0.0,
  UPPER: 3.4,
  ATTIC: 6.8,
  TERRAIN: -0.6, // yard ground height around the house
};
export const SLAB_T = 0.2;        // slab thickness (slab spans yTop-0.2 .. yTop)
export const EXT_T = 0.3;         // exterior wall thickness (centered on line)
export const INT_T = 0.15;        // interior wall thickness (centered on line)
export const DOOR_H = 2.2;        // standard door height
export const DOOR_W = 1.0;        // standard door width

// Exterior wall center lines (house footprint)
export const HOUSE = { x1: -15, x2: 15, z1: -10, z2: 10 };

// Roof: gable, ridge runs along X at z = 0.
//   eaves at y = ATTIC (6.8) at z = ±10.6, ridge at y = 10.8 at z = 0
//   roof overhang to x = ±15.6.  Roof surface height: y(z) = 10.8 - |z| * (4.0 / 10.6)
export const ROOF = { ridgeY: 10.8, eaveY: 6.8, eaveZ: 10.6, overhangX: 15.6 };
export const roofHeightAt = (z) => ROOF.ridgeY - Math.abs(z) * ((ROOF.ridgeY - ROOF.eaveY) / ROOF.eaveZ);

// ---------------------------------------------------------------------------
// Stairs (each is owned by ONE agent, see OWNER). Treads rise in +Y from y0->y1
// running along Z from zStart -> zEnd. Holes in the slab above must match `hole`.
// ---------------------------------------------------------------------------
export const STAIRS = {
  // Grand staircase in the foyer. Bottom near the front door, rises toward -Z.
  GRAND:    { x1: 1.4, x2: 2.8, zStart: 8.0, zEnd: 2.5, y0: 0.0, y1: 3.4, steps: 17, OWNER: 'ground',
              hole: [1.4, 2.5, 2.8, 8.0] /* in UPPER slab: x1,z1,x2,z2 */ },
  // Basement stairs in the pantry. Top at z=-2.2 (ground), descends toward -Z to z=-7.7.
  BASEMENT: { x1: -3.6, x2: -2.2, zStart: -7.7, zEnd: -2.2, y0: -3.0, y1: 0.0, steps: 15, OWNER: 'basement',
              hole: [-3.6, -7.7, -2.2, -2.2] /* in GROUND slab */ },
  // Attic stairs in the upper storage room. Bottom at z=-8.5, rises toward +Z.
  ATTIC:    { x1: 13.2, x2: 14.6, zStart: -8.5, zEnd: -3.0, y0: 3.4, y1: 6.8, steps: 17, OWNER: 'upper',
              hole: [13.2, -8.5, 14.6, -3.0] /* in ATTIC slab */ },
};

// ---------------------------------------------------------------------------
// Rooms (interior rectangles measured on wall center lines).
// ---------------------------------------------------------------------------
export const ROOMS = {
  ground: {
    living:   { name: 'Living Room',  x1: -15, z1: 2,   x2: -3, z2: 10 },
    foyer:    { name: 'Foyer',        x1: -3,  z1: 2,   x2: 3,  z2: 10 },
    dining:   { name: 'Dining Room',  x1: 3,   z1: 2,   x2: 15, z2: 10 },
    hall:     { name: 'Hallway',      x1: -15, z1: -1,  x2: 15, z2: 2 },
    library:  { name: 'Library',      x1: -15, z1: -10, x2: -7, z2: -1 },
    halfbath: { name: 'Washroom',     x1: -7,  z1: -10, x2: -4, z2: -1 },
    pantry:   { name: 'Pantry',       x1: -4,  z1: -10, x2: 0,  z2: -1 },
    laundry:  { name: 'Laundry',      x1: 0,   z1: -10, x2: 3,  z2: -1 },
    kitchen:  { name: 'Kitchen',      x1: 3,   z1: -10, x2: 15, z2: -1 },
  },
  upper: {
    master:   { name: 'Master Bedroom', x1: -15, z1: 2,   x2: -3, z2: 10 },
    landing:  { name: 'Landing',        x1: -3,  z1: 2,   x2: 3,  z2: 10 },
    guest:    { name: 'Guest Bedroom',  x1: 3,   z1: 2,   x2: 15, z2: 10 },
    hall:     { name: 'Upper Hallway',  x1: -15, z1: -1,  x2: 15, z2: 2 },
    kids:     { name: "Children's Room",x1: -15, z1: -10, x2: -6, z2: -1 },
    bath:     { name: 'Bathroom',       x1: -6,  z1: -10, x2: -2, z2: -1 },
    nursery:  { name: 'Nursery',        x1: -2,  z1: -10, x2: 5,  z2: -1 },
    storage:  { name: 'Storage Room',   x1: 5,   z1: -10, x2: 15, z2: -1 },
  },
  attic: {
    attic:    { name: 'Attic', x1: -15, z1: -7.5, x2: 15, z2: 7.5 }, // knee walls at z = ±7.5
  },
  // basement layout is free-form for the basement agent, but must contain the ritual chamber
};

// The ritual circle (win condition) – basement agent must build the chamber around it.
export const RITUAL = { x: -9, y: LEVEL.BASEMENT, z: 4, radius: 1.6 };

// ---------------------------------------------------------------------------
// Openings. "at" = center position ALONG the wall (x for walls running along X,
// z for walls running along Z). Door openings: bottom 0, top 2.2 (relative to floor).
// Windows: bottom = sill height, top = sill + height (relative to floor).
// side: 'front' (z=+10) 'back' (z=-10) 'west' (x=-15) 'east' (x=+15)
// ---------------------------------------------------------------------------
const W = (side, at, w = 1.2, bottom = 0.9, top = 2.4) => ({ side, at, w, bottom, top, kind: 'window' });
export const WINDOWS = {
  ground: [
    W('front', -12), W('front', -7), W('front', 7), W('front', 12),
    W('front', -1.6, 0.4, 0.3, 2.2), W('front', 1.6, 0.4, 0.3, 2.2), // door sidelights
    W('west', 7), W('west', 4), W('west', 0.5), W('west', -4), W('west', -8),
    W('east', 7), W('east', 4), W('east', 0.5), W('east', -4), W('east', -8),
    W('back', -12), W('back', -9), W('back', -5.5, 0.6, 1.5, 2.3), W('back', 1.5, 0.9), W('back', 5), W('back', 13),
  ],
  upper: [
    W('front', -12), W('front', -7), W('front', 0, 1.6), W('front', 7), W('front', 12),
    W('west', 7), W('west', 4), W('west', 0.5), W('west', -4), W('west', -8),
    W('east', 7), W('east', 4), W('east', 0.5), W('east', -4), W('east', -8),
    W('back', -12), W('back', -9), W('back', -4, 0.6, 1.5, 2.3), W('back', 0), W('back', 3), W('back', 8), W('back', 11),
  ],
};

// Exterior doors (ground floor)
export const EXT_DOORS = {
  front: { side: 'front', at: 0, w: 1.3, bottom: 0, top: 2.4 }, // z = +10, faces the porch
  back:  { side: 'back',  at: 9, w: 1.0, bottom: 0, top: 2.2 }, // z = -10, kitchen back door
};

// Interior doors. wall = {axis:'x', z} means a wall running along X at that z.
//                       {axis:'z', x} means a wall running along Z at that x.
// kind: 'door' (hinged door), 'arch' (open archway, no door)
export const INT_DOORS = {
  ground: [
    { id: 'g_foyer_living', axis: 'z', x: -3, at: 6, w: 1.8, kind: 'arch', top: 2.6 },
    { id: 'g_foyer_dining', axis: 'z', x: 3, at: 9.0, w: 1.3, kind: 'arch', top: 2.4 }, // near the front: grand stairs occupy x 1.4..2.8, z 2.5..8.0
    { id: 'g_foyer_hall',   axis: 'x', z: 2, at: -1, w: 2.0, kind: 'arch', top: 2.6 },
    { id: 'g_living_hall',  axis: 'x', z: 2, at: -9, w: 1.0, kind: 'door' },
    { id: 'g_dining_hall',  axis: 'x', z: 2, at: 9, w: 1.0, kind: 'door' },
    { id: 'g_library',      axis: 'x', z: -1, at: -11, w: 1.2, kind: 'door' },
    { id: 'g_halfbath',     axis: 'x', z: -1, at: -5.5, w: 0.9, kind: 'door' },
    { id: 'g_pantry',       axis: 'x', z: -1, at: -1.2, w: 1.0, kind: 'door' },
    { id: 'g_laundry',      axis: 'x', z: -1, at: 1.5, w: 0.9, kind: 'door' },
    { id: 'g_kitchen',      axis: 'x', z: -1, at: 6, w: 1.2, kind: 'arch', top: 2.4 },
    { id: 'g_laundry_kit',  axis: 'z', x: 3, at: -6, w: 0.9, kind: 'door' },
  ],
  upper: [
    // landing <-> upper hall is fully open (no wall on z=2 between x=-3..3, use a railing at the stair hole)
    { id: 'u_master',  axis: 'x', z: 2, at: -6, w: 1.0, kind: 'door' },
    { id: 'u_guest',   axis: 'x', z: 2, at: 6, w: 1.0, kind: 'door' },
    { id: 'u_kids',    axis: 'x', z: -1, at: -10, w: 1.0, kind: 'door' },
    { id: 'u_bath',    axis: 'x', z: -1, at: -4, w: 0.9, kind: 'door' },
    { id: 'u_nursery', axis: 'x', z: -1, at: 1.5, w: 1.0, kind: 'door' },
    { id: 'u_storage', axis: 'x', z: -1, at: 8, w: 1.0, kind: 'door' },
  ],
};

// ---------------------------------------------------------------------------
// Shared navigation node IDs (for the ghost). Each module creates the nodes it
// owns and may link() to IDs owned by other modules (links resolve at finalize).
// ---------------------------------------------------------------------------
export const NAV = {
  // owned by EXTERIOR/BASEMENT module
  FRONT_OUT: 'ext_front_porch',     // on the porch just outside the front door (0, 0, 11.2)
  BACK_OUT: 'ext_back_step',        // just outside the back door (9, 0, -11.2)
  BASE_STAIR_BOTTOM: 'b_stair_bottom', // (-2.9, -3.0, -8.4)
  BASE_STAIR_TOP: 'b_stair_top',       // (-2.9, 0.0, -1.65) – top landing inside the pantry (owned by basement module)
  // owned by GROUND module
  FRONT_IN: 'g_front_in',           // (0, 0, 9.0)
  BACK_IN: 'g_back_in',             // (9, 0, -9.0)
  GRAND_BOTTOM: 'g_grand_bottom',   // (2.1, 0, 8.7)
  PANTRY: 'g_pantry_center',        // (-1.2, 0, -3)  - must link to BASE_STAIR_TOP
  // owned by UPPER module
  GRAND_TOP: 'u_grand_top',         // (2.1, 3.4, 1.9)
  ATTIC_BOTTOM: 'u_attic_bottom',   // (13.9, 3.4, -9.3)
  ATTIC_TOP: 'a_attic_top',         // (13.9, 6.8, -2.3)
};

// Player spawn (front yard, facing the house)
export const SPAWNS = [
  { x: -1.5, y: LEVEL.TERRAIN, z: 22, yaw: 0 },
  { x: 0, y: LEVEL.TERRAIN, z: 22.5, yaw: 0 },
  { x: 1.5, y: LEVEL.TERRAIN, z: 22, yaw: 0 },
  { x: -1.5, y: LEVEL.TERRAIN, z: 23.5, yaw: 0 },
  { x: 0, y: LEVEL.TERRAIN, z: 24, yaw: 0 },
  { x: 1.5, y: LEVEL.TERRAIN, z: 23.5, yaw: 0 },
];

// Walkable yard boundary (the exterior module fences this in)
export const YARD = { x1: -38, x2: 38, z1: -32, z2: 34 };
