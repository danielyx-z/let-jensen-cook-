// Shared tuning knobs. Anyone may READ these; ask before renaming keys.

export const CONFIG = {
  SHIFT_SECONDS: 240,
  TILE: 1.2,            // world units per grid cell
  COUNTER_H: 0.9,       // counter top height (items sit here)
  PLAYER_SPEED: 4.2,
  PLAYER_RADIUS: 0.32,

  // Kitchen timings (seconds)
  ETCH_TIME: 3,
  BURN_TIME: 6,         // after etching finishes, chip burns if left this long
  PACK_TIME: 1.2,       // hold "work" this long to box a cooled GPU

  // Hazards (lane 3)
  FIRE_DESTROY_TIME: 5,       // seconds of fire until the item on a burning station is destroyed
  FIRE_SPREAD_TIME: 7,        // a fire jumps to one neighbouring station every N seconds
  FIRE_MAX: 4,                // max stations burning at once
  EXTINGUISH_TIME: 1.0,       // seconds of spraying (hold Work with the extinguisher) to put one out
  CONVEYOR_TIME: 0.8,         // seconds for a belt to carry an item one tile
  CONVEYOR_SWITCH_AT: [0.4, 0.72], // fractions of the shift when every belt reverses
  CONVEYOR_WARN: 4,           // seconds of warning before a reversal

  // Feel (lane 3)
  DASH_TAP_WINDOW: 0.26,      // double-tap a direction within this many seconds to dash
  DASH_TIME: 0.16,
  DASH_SPEED: 3.2,            // multiplier on PLAYER_SPEED while dashing
  DASH_COOLDOWN: 0.5,
  THROW_RANGE: 4,             // tiles: grab with nothing in front throws the held item up to this far
  THROW_SPEED: 11,            // world units per second

  // Camera framing (used by updateCamera in main.js). elev = sin of the pitch angle.
  // aspect = viewport aspect below which the camera starts pulling back to keep the width.
  CAMERA: {
    solo:  { follow: 0.08, offsetZ: -3.6, clampX: 1, clampZ: [-4.2, -3.0], dist: 23, elev: 0.76, fov: 40, aspect: 1.75 },
  },

  // Customers / scoring
  PATIENCE: 90,
  START_REP: 50,        // 0..100
  STAR_CASH: [1200, 4500, 12000],

  COLORS: {
    bg: 0x859ba5,
    floorA: 0xb3c2c7,
    floorB: 0xaabcc3,
    sidewalk: 0xd8cfe6,
    counter: 0x526c78,
    counterTop: 0xd3dde0,
    neonCyan: 0x2f6bff,    // (legacy key names) cobalt
    neonPink: 0xff4fa3,    // pink
    neonGreen: 0x35c46a,   // green
    p1: 0x35c46a,
    p2: 0xff4fa3,
    wall: 0xb0c1c9,
    fire: 0xff5a1a,
    ink: 0x1c1a2e,
    sun: 0xffd23f,
    tomato: 0xff5a36,
    cobalt: 0x2f6bff,
    paper: 0xfff4dc,
  },
};

export const BINDINGS = {
  p1: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', grab: 'KeyE', work: 'KeyF' },
  p2: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', grab: 'Period', work: 'Slash' },
};

// Arcade recipes. `pay` is base cash before tips.
export const GPU_TIERS = {
  potato: { name: 'GeForce RTX 5060',      vram: 0, cooler: 'fan',    pay: 350,  color: 0xc8a165 },
  gamer:  { name: 'GeForce RTX 5070',    vram: 1, cooler: 'fan',    pay: 650,  color: 0x29f0ff },
  ai:     { name: 'GeForce RTX 5090',  vram: 2, cooler: 'fan', pay: 3000, color: 0x76ff3a },
};

// Orders specify a model. Dispatch assigns a boxed build to a matching order.
export const GPU_MODELS = {
  potato: [GPU_TIERS.potato.name],
  gamer: [GPU_TIERS.gamer.name, 'NVIDIA RTX A6000'],
  ai: [GPU_TIERS.ai.name, 'NVIDIA A100', 'NVIDIA H100', 'NVIDIA H200', 'NVIDIA B200', 'NVIDIA B300'],
};

export const GPU_BUILD_LABELS = { potato: 'Fan build', gamer: 'VRAM + fan build', ai: 'Dual VRAM + fan build' };

const COMMERCIAL_PRICES = {
  'NVIDIA RTX A6000': 4900,
  'NVIDIA A100': 12000,
  'NVIDIA H100': 27000,
  'NVIDIA H200': 34000,
  'NVIDIA B200': 43000,
  'NVIDIA B300': 55000,
};

export const modelPrice = (tier, name) => COMMERCIAL_PRICES[name] ?? GPU_TIERS[tier].pay;
export const formatCash = (amount) => `$${amount.toLocaleString('en-US')}`;
