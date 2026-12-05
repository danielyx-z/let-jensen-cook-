// LANE 1: customer character art.
//
// Contract (PLAN.md §9 "Character model API"):
//   ARCHETYPES
//   randomLook(rand, archetype?) -> look   plain JSON-able object (colours are numbers)
//   createCustomerModel(look)    -> { group, update(dt, mood), dispose() }
//     group: feet at y=0, faces +z, ~1.6-1.95 units tall (big hair included)
//     group.userData.bubbleAnchor: Object3D above the head for order bubbles
//     mood: 'walking' | 'waiting' | 'impatient' | 'happy' | 'angry' | 'reading'
//
// Look fields (all optional except archetype; anything missing gets a default):
//   archetype   true archetype ('baddie' | 'gamer' | 'researcher' | 'scalper' | 'villain' | 'miner')
//   appearAs    archetype the model is DRAWN as (a disguised scalper may appearAs 'baddie')
//   disguise    null | 'sunglasses' | 'trench' | 'cashbag' | 'moustache' | 'gpupockets'
//   height      body scale (~0.92..1.0)
//   skin, hair, hairTip, lips, nails, metal      colours
//   hairStyle   'buns' | 'puff' | 'afro' | 'long' | 'ponytail' | 'braids' | 'bob' | 'short' | 'curly' | 'slick'
//   top, jacket, jacketStyle ('crop' | 'puffer' | 'hoodie' | 'labcoat' | 'flannel' | 'coat' | 'vest')
//   pants, pantsStyle ('cargo' | 'flare' | 'jogger' | 'jeans'), shoes, sole, accent
//   bag (colour or null), prop ('phone' | 'can' | 'clipboard' | 'cat' | 'boxes' | null), propColor
//   lashes (bool), beard (colour or null), glasses (bool), hat (null | 'hardhat' | 'beanie')
//   phase       animation phase offset (seconds) so a crowd doesn't move in sync
//
// Performance: each rig part is baked into ONE vertex-coloured mesh (plus a mesh per glowing
// material), so a customer is ~10-14 draw calls. Bake materials are module-level and shared.
import * as THREE from 'three';
import { box, cyl, cone, ball, neon, mat, at, group, rng } from '../core/gfx.js';

export const ARCHETYPES = ['baddie', 'gamer', 'researcher', 'scalper', 'villain', 'miner'];
export const DISGUISES = ['sunglasses', 'trench', 'cashbag', 'moustache', 'gpupockets'];
export const MOODS = ['walking', 'waiting', 'impatient', 'happy', 'angry', 'reading'];

// ---------------------------------------------------------------- palettes
const SKIN = [0xffe3cc, 0xf6caa4, 0xeab48c, 0xd9a073, 0xc48655, 0xa86d43, 0x8c5634, 0x6e4127, 0x55301c, 0x3f2416];
const HAIR_NATURAL = [0x16110e, 0x16110e, 0x2a1a12, 0x4a2c1a, 0x7a4a26, 0xd9a84e, 0x9b3b1c];
const HAIR_BRIGHT = [0xff4fa8, 0x9b5cff, 0x2fd3ff, 0x1fe0b0, 0xff3b3b, 0xf2f2f2, 0xffb020, 0xff7ad9];
const FASHION = [0xff3fb4, 0xff8a00, 0xfff04a, 0x7cff4f, 0x29f0ff, 0x6b5cff, 0xb08aff, 0xffffff, 0x1a1a20, 0xe23d3d, 0xf4d7b8, 0x0f9f86, 0xffb3d9];
const TOPS = [0xffffff, 0x1a1a20, 0xffb3d9, 0xf4d7b8, 0xfff04a, 0x29f0ff, 0xb08aff, 0xe23d3d];
const PANTS = [0x1b1b22, 0x23314f, 0x5b86c4, 0x6b6b4a, 0xd8cdb8, 0xffffff, 0xff3fb4, 0x4b2d6b, 0x8a8a8a];
const NAILS = [0xff2d6f, 0xff4fd8, 0x29f0ff, 0xfff04a, 0x7cff4f, 0xffffff, 0x9b5cff, 0x111111, 0xff8a00];
const LIPS = [0xc2456b, 0x9c2f4f, 0xd96a7a, 0x7a2a3a, 0xa8584a, 0xe05b8b, 0x6e2a50];
const BAGS = [0x111111, 0xf2e6d0, 0xff3fb4, 0xe23d3d, 0x6b5cff, 0xffffff, 0x8a5a2b, 0x29f0ff];
const SHOES = [0xffffff, 0xffffff, 0x1a1a20, 0xff3fb4, 0xf4d7b8, 0x29f0ff, 0xfff04a];
const GOLD = 0xffc93c, SILVER = 0xdfe6f0;

// ---------------------------------------------------------------- look generation
const pickOf = (rand) => (a) => a[Math.floor(rand() * a.length)];

function baseLook(rand, appearAs) {
  const pick = pickOf(rand);
  const skin = pick(SKIN);
  const look = {
    archetype: appearAs, appearAs, disguise: null,
    height: +(0.92 + rand() * 0.08).toFixed(3),
    phase: +(rand() * 10).toFixed(2),
    skin, lips: pick(LIPS), nails: skin, metal: pick([GOLD, GOLD, SILVER]),
    hair: pick(HAIR_NATURAL), hairTip: null, hairStyle: 'short',
    top: pick(TOPS), jacket: pick(FASHION), jacketStyle: 'crop',
    pants: pick(PANTS), pantsStyle: 'jeans', shoes: pick(SHOES), sole: 0xffffff,
    accent: pick([0x29f0ff, 0xff3fb4, 0x76ff3a, 0xfff04a, 0xb08aff]),
    bag: null, prop: 'phone', propColor: pick(FASHION),
    lashes: false, beard: null, glasses: false, hat: null, hoops: false,
  };

  if (appearAs === 'baddie') {
    Object.assign(look, {
      hairStyle: pick(['buns', 'puff', 'afro', 'long', 'ponytail', 'braids', 'bob', 'long', 'braids', 'ponytail']),
      hair: rand() < 0.45 ? pick(HAIR_BRIGHT) : pick(HAIR_NATURAL),
      jacketStyle: pick(['crop', 'puffer', 'crop', 'puffer']),
      pantsStyle: pick(['cargo', 'flare']),
      nails: pick(NAILS), lashes: true, hoops: rand() < 0.85,
      bag: pick(BAGS), sole: pick([0xffffff, 0xffffff, 0x1a1a20, 0xff3fb4, 0xfff04a]),
    });
    if (rand() < 0.4) look.hairTip = pick(HAIR_BRIGHT);
  } else if (appearAs === 'gamer') {
    Object.assign(look, {
      hairStyle: pick(['short', 'curly', 'long', 'ponytail', 'buns', 'short', 'afro']),
      hair: rand() < 0.3 ? pick(HAIR_BRIGHT) : pick(HAIR_NATURAL),
      jacketStyle: 'hoodie', jacket: pick([0x1a1a20, 0x2a2350, 0x6b5cff, 0x0f9f86, 0xe23d3d, 0x3a3a46, 0xff8a00]),
      pantsStyle: 'jogger', pants: pick([0x1b1b22, 0x3a3a46, 0x23314f]),
      prop: pick(['phone', 'can', 'can']), propColor: pick([0x76ff3a, 0x29f0ff, 0xff3fb4]),
      lashes: rand() < 0.4, beard: rand() < 0.2 ? look.hair : null,
      sole: pick([0xffffff, 0x1a1a20]),
    });
  } else if (appearAs === 'researcher') {
    Object.assign(look, {
      hairStyle: pick(['bob', 'short', 'curly', 'ponytail', 'long', 'buns', 'afro']),
      hair: pick([...HAIR_NATURAL, 0xc8c8c8, 0xe8e8e8]),
      jacketStyle: 'labcoat', jacket: 0xf4f6fa, top: pick([0x3b6fb6, 0x7a3a5a, 0x2f7a5a, 0x5a4a8a, 0x222222]),
      pantsStyle: 'jeans', pants: pick([0x2a2a35, 0x5a5048, 0x23314f]),
      shoes: pick([0x3a2a20, 0x1a1a20, 0xffffff]), sole: 0x2a2a2a,
      prop: 'clipboard', propColor: 0xa8763e, glasses: true,
      lashes: rand() < 0.5, beard: rand() < 0.2 ? look.hair : null,
    });
  } else if (appearAs === 'miner') {
    Object.assign(look, {
      hairStyle: pick(['short', 'curly', 'long', 'ponytail']), hat: 'hardhat',
      jacketStyle: 'flannel', top: pick([0xc0392b, 0x2f6b3a, 0x2d4a8a]), jacket: pick([0xff7a1a, 0xd4ff1a]),
      pantsStyle: 'jeans', pants: pick([0x23314f, 0x3b5a8a, 0x5a4a30]),
      shoes: 0x6b4423, sole: 0x2a1a10, prop: 'phone', propColor: 0x1a1a20,
      beard: rand() < 0.55 ? look.hair : null, lashes: rand() < 0.3,
    });
  } else if (appearAs === 'scalper') {
    Object.assign(look, {
      hairStyle: 'short', hat: 'beanie', accent: pick([0xff3b3b, 0x76ff3a, 0xfff04a]),
      jacketStyle: 'vest', jacket: pick([0x1a1a20, 0x3a3a46, 0x6b6b4a]), top: pick([0x8a8a8a, 0xe23d3d, 0x2a2350]),
      pantsStyle: 'cargo', pants: pick([0x6b6b4a, 0x1b1b22]), prop: 'boxes', propColor: 0x76ff3a,
      metal: GOLD, beard: rand() < 0.4 ? look.hair : null,
    });
  } else if (appearAs === 'villain') {
    Object.assign(look, {
      hairStyle: 'slick', hair: pick([0x111111, 0xe8e8e8, 0x2a1a12]),
      jacketStyle: 'coat', jacket: 0x17121f, top: pick([0x7a1fff, 0xb0002a, 0x0f9f86]), accent: pick([0xb05cff, 0xff2d6f]),
      pantsStyle: 'jeans', pants: 0x17121f, shoes: 0x0d0d10, sole: 0x0d0d10,
      prop: 'cat', propColor: pick([0xffffff, 0xf2a65a, 0x333333]), beard: look.hair, metal: GOLD,
    });
  }
  return look;
}

/**
 * Random look. archetype is optional; scalpers and villains are usually disguised as someone else.
 * opts (optional): { appearAs, disguise } to force what the model is drawn as and which clue it carries
 * (e.g. to match a resume's looksLike/disguise).
 */
export function randomLook(rand = rng(), archetype, opts = {}) {
  const pick = pickOf(rand);
  archetype = archetype && ARCHETYPES.includes(archetype) ? archetype
    : pick(['baddie', 'baddie', 'baddie', 'baddie', 'gamer', 'researcher', 'miner', 'scalper', 'villain']);
  if (opts.appearAs || opts.disguise !== undefined) {
    const appearAs = ARCHETYPES.includes(opts.appearAs) ? opts.appearAs : archetype;
    const look = baseLook(rand, appearAs);
    look.archetype = archetype;
    look.disguise = normDisguise(opts.disguise);
    return look;
  }
  if (archetype === 'scalper' || archetype === 'villain') {
    const disguised = rand() < 0.75;
    const appearAs = disguised ? pick(['baddie', 'baddie', 'gamer', 'researcher', 'miner']) : archetype;
    const look = baseLook(rand, appearAs);
    look.archetype = archetype;
    look.disguise = disguised
      ? pick(archetype === 'scalper'
        ? ['cashbag', 'gpupockets', 'sunglasses', 'gpupockets']
        : ['trench', 'moustache', 'sunglasses', 'trench'])
      : null;
    return look;
  }
  return baseLook(rand, archetype);
}

const DISGUISE_ALIASES = { pockets: 'gpupockets', gpus: 'gpupockets', shades: 'sunglasses', mustache: 'moustache', cash: 'cashbag' };
/** Normalise a disguise name (accepts a few aliases); unknown values become null. */
function normDisguise(d) {
  if (!d) return null;
  d = DISGUISE_ALIASES[d] ?? d;
  return DISGUISES.includes(d) ? d : null;
}

// ---------------------------------------------------------------- baking (draw-call reduction)
const BAKE_MATTE = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75, metalness: 0.05 });
const BAKE_GLOSS = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.32, metalness: 0.45 });
const BAKE_ANGRY = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75, metalness: 0.05, color: 0xff7468, emissive: 0x5a0800 });

const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4();

/** Merge every static mesh under `node` (stopping at other rig nodes) into one vertex-coloured mesh per bucket. */
function bake(node) {
  node.updateMatrixWorld(true);
  _inv.copy(node.matrixWorld).invert();
  const buckets = new Map();
  const doomed = [];
  const visit = (o) => {
    for (const c of o.children) {
      if (c.userData.rig || c.userData.keep) continue;
      if (c.isMesh) doomed.push(c);
      visit(c);
    }
  };
  visit(node);
  for (const m of doomed) {
    const src = m.material;
    let key, material;
    if (src.emissive && src.emissive.getHex() !== 0) { key = src.uuid; material = src; }
    else if (m.userData.skin) { key = 'skin'; material = BAKE_MATTE; }
    else if (src.metalness > 0.3 || src.roughness < 0.45) { key = 'gloss'; material = BAKE_GLOSS; }
    else { key = 'matte'; material = BAKE_MATTE; }
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = { material, pos: [], nor: [], col: [], vc: material.vertexColors }));
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(_m.multiplyMatrices(_inv, m.matrixWorld));
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { b.pos.push(p[i]); b.nor.push(n[i]); }
    if (b.vc) { const c = src.color; for (let i = 0; i < p.length; i += 3) b.col.push(c.r, c.g, c.b); }
    g.dispose();
    m.geometry.dispose();
  }
  // remove the source meshes (and the now-empty helper groups)
  for (const m of doomed) m.removeFromParent();
  const prune = (o) => { for (const c of [...o.children]) { if (c.userData.rig || c.userData.keep) continue; prune(c); if (!c.isMesh && c.children.length === 0 && !c.userData.anchor) c.removeFromParent(); } };
  prune(node);
  const out = {};
  for (const [key, b] of buckets) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    if (b.vc) g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, b.material);
    const glow = !b.vc;
    mesh.castShadow = !glow;
    mesh.receiveShadow = !glow;
    node.add(mesh);
    out[key] = mesh;
  }
  return out;
}

// ---------------------------------------------------------------- small builders
const skinPart = (m) => { m.userData.skin = true; return m; };
const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
const scl = (o, x = 1, y = x, z = x) => { o.scale.set(x, y, z); return o; };
const GLOSSY = { rough: 0.3, metal: 0.55 };
function shade(hex, f) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return c.getHex();
}
function ring(r, tube, color, opts) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 4, 12), mat(color, opts));
  return m;
}
function rigNode(x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.userData.rig = true;
  return g;
}

// Proportions (body-local units, before look.height scale):
//   shoes 0..0.18, legs pivot at hip y 0.8, torso pivot y 0.82 (box up to 1.32),
//   head pivot (neck) y 1.33, head box 1.33..1.75, shoulders y 1.28 (x ±0.3)
const HIP_Y = 0.8, TORSO_Y = 0.82, NECK = 0.51, SHOULDER = 0.46, HEAD_C = 0.21;
const FACE_Z = 0.19;

// ---------------------------------------------------------------- hair & headwear (head-local)
function buildHair(h, look) {
  const c = look.hair, tip = look.hairTip ?? c;
  const s = look.hairStyle;
  const hat = look.hat;
  // base cap (always, unless slick): a rounded dome + back + sides, so the top of the head reads as hair
  if (s !== 'slick') {
    h.add(at(scl(ball(0.25, c), 1.0, 0.55, 0.95), 0, 0.4, -0.02));
    h.add(at(box(0.48, 0.3, 0.12, c), 0, 0.26, -0.18));
    h.add(at(box(0.06, 0.22, 0.34, c), -0.225, 0.3, -0.02));
    h.add(at(box(0.06, 0.22, 0.34, c), 0.225, 0.3, -0.02));
    // side-swept fringe
    h.add(at(rot(box(0.3, 0.08, 0.08, c), 0, 0, -0.25), -0.07, 0.38, 0.18));
  }
  if (hat) { // hats squash everything to a short fringe under them
    if (s === 'long' || s === 'braids' || s === 'ponytail') h.add(at(box(0.44, 0.5, 0.08, c), 0, 0.02, -0.21));
    return 0.62;
  }
  switch (s) {
    case 'buns':
      h.add(at(box(0.46, 0.06, 0.06, c), 0, 0.4, 0.2));
      h.add(at(ball(0.17, c), -0.19, 0.58, -0.04), at(ball(0.17, c), 0.19, 0.58, -0.04));
      h.add(at(scl(ball(0.08, tip, undefined, 0), 1, 0.6, 1), -0.13, 0.7, 0), at(scl(ball(0.08, tip, undefined, 0), 1, 0.6, 1), 0.13, 0.7, 0));
      return 0.78;
    case 'puff':
      h.add(at(box(0.46, 0.06, 0.06, c), 0, 0.4, 0.2));
      h.add(at(cyl(0.12, 0.14, 0.08, 8, look.accent), 0, 0.5, -0.05));
      h.add(at(ball(0.27, c), 0, 0.72, -0.07));
      if (tip !== c) h.add(at(ball(0.17, tip), 0, 0.87, -0.07));
      return 1.0;
    case 'afro':
      h.add(at(ball(0.36, c), 0, 0.4, -0.16));
      return 0.78;
    case 'long':
      h.add(at(box(0.46, 0.08, 0.07, c), 0.05, 0.4, 0.2));
      h.add(at(scl(ball(0.29, c), 1.0, 0.5, 1.0), 0, 0.42, -0.04));
      h.add(at(box(0.6, 0.74, 0.16, c), 0, 0.02, -0.2));
      h.add(at(box(0.58, 0.16, 0.17, tip), 0, -0.38, -0.2));
      h.add(at(box(0.12, 0.6, 0.2, c), -0.28, 0.1, 0.06), at(box(0.12, 0.6, 0.2, c), 0.28, 0.1, 0.06));
      h.add(at(box(0.12, 0.12, 0.2, tip), -0.28, -0.24, 0.06), at(box(0.12, 0.12, 0.2, tip), 0.28, -0.24, 0.06));
      return 0.6;
    case 'ponytail':
      h.add(at(box(0.46, 0.07, 0.06, c), 0, 0.41, 0.2));
      h.add(at(rot(cyl(0.08, 0.08, 0.07, 8, look.accent), 0.9, 0, 0), 0, 0.56, -0.12));
      return 0.66; // tail itself is a rig node (it swings)
    case 'braids': {
      h.add(at(box(0.46, 0.05, 0.05, c), 0, 0.42, 0.2));
      for (let i = 0; i < 6; i++) {
        const x = -0.2 + i * 0.08;
        h.add(at(box(0.06, 0.78, 0.06, c), x, 0.0, -0.24));
        h.add(at(box(0.08, 0.06, 0.08, i % 2 ? GOLD : tip), x, -0.42, -0.24));
      }
      for (const x of [-0.25, 0.25]) {
        h.add(at(box(0.07, 0.72, 0.07, c), x, 0.0, 0.1));
        h.add(at(box(0.09, 0.07, 0.09, GOLD), x, -0.38, 0.1));
      }
      return 0.6;
    }
    case 'bob':
      h.add(at(box(0.48, 0.1, 0.08, c), 0, 0.37, 0.2));
      h.add(at(box(0.09, 0.4, 0.4, c), -0.25, 0.16, 0.0), at(box(0.09, 0.4, 0.4, c), 0.25, 0.16, 0.0));
      h.add(at(box(0.52, 0.42, 0.1, c), 0, 0.17, -0.2));
      h.add(at(box(0.1, 0.08, 0.42, tip), -0.25, -0.06, 0.0), at(box(0.1, 0.08, 0.42, tip), 0.25, -0.06, 0.0));
      return 0.6;
    case 'curly':
      for (const [x, z] of [[-0.16, 0.1], [0, 0.12], [0.16, 0.1], [-0.2, -0.1], [0, -0.12], [0.2, -0.1]]) h.add(at(ball(0.11, c, undefined, 0), x, 0.47, z));
      return 0.66;
    case 'slick':
      h.add(at(box(0.45, 0.08, 0.41, c, GLOSSY), 0, 0.43, -0.01));
      h.add(at(box(0.45, 0.32, 0.08, c, GLOSSY), 0, 0.26, -0.18));
      h.add(at(rot(box(0.1, 0.1, 0.04, c, GLOSSY), 0, 0, Math.PI / 4), 0, 0.37, 0.19)); // widow's peak
      return 0.56;
    default: // short
      h.add(at(box(0.46, 0.06, 0.05, c), 0.04, 0.41, 0.2));
      return 0.56;
  }
}

function buildHat(h, look) {
  if (look.hat === 'hardhat') {
    h.add(at(scl(ball(0.27, 0xffd21a, GLOSSY), 1, 0.7, 1.05), 0, 0.44, 0));
    h.add(at(cyl(0.31, 0.31, 0.03, 10, 0xffd21a, GLOSSY), 0, 0.42, 0.03));
    h.add(at(box(0.04, 0.06, 0.5, 0xe0b000), 0, 0.6, 0));
    h.add(at(cyl(0.065, 0.065, 0.06, 8, 0x333333), 0, 0.52, 0.25));
    const lamp = at(rot(cyl(0.05, 0.05, 0.02, 8, neon(0xfff6c0, 3)), Math.PI / 2, 0, 0), 0, 0.52, 0.285);
    h.add(lamp);
    // gag: a gold "crypto" coin stuck to the side of the hat
    h.add(at(rot(cyl(0.07, 0.07, 0.02, 10, GOLD, GLOSSY), 0, 0, Math.PI / 2), 0.27, 0.45, 0.02));
  } else if (look.hat === 'beanie') {
    h.add(at(cyl(0.24, 0.25, 0.22, 8, look.accent), 0, 0.5, -0.01));
    h.add(at(cyl(0.26, 0.26, 0.08, 8, shade(look.accent, 0.75)), 0, 0.4, -0.01));
    h.add(at(ball(0.08, 0xffffff, undefined, 0), 0, 0.66, -0.01));
  }
}

// ---------------------------------------------------------------- face (head-local)
function buildFace(h, look) {
  const dark = 0x1a1016;
  const shades = look.disguise === 'sunglasses' || (look.appearAs === 'scalper' && !look.disguise);
  // nose + ears
  h.add(skinPart(at(box(0.06, 0.07, 0.05, look.skin), 0, 0.17, FACE_Z + 0.02)));
  h.add(skinPart(at(box(0.05, 0.09, 0.07, look.skin), -0.22, 0.2, 0)), skinPart(at(box(0.05, 0.09, 0.07, look.skin), 0.22, 0.2, 0)));
  if (!shades) {
    for (const sx of [-1, 1]) {
      h.add(at(box(0.11, 0.1, 0.02, 0xffffff), sx * 0.095, 0.245, FACE_Z + 0.005));
      h.add(at(box(0.06, 0.085, 0.02, dark), sx * 0.085, 0.24, FACE_Z + 0.015));
      if (look.lashes) {
        h.add(at(box(0.13, 0.025, 0.03, dark), sx * 0.095, 0.3, FACE_Z + 0.015));
        h.add(at(rot(box(0.06, 0.022, 0.04, dark), 0, 0, sx * 0.6), sx * 0.165, 0.315, FACE_Z + 0.015));
        h.add(at(rot(box(0.045, 0.02, 0.04, dark), 0, 0, sx * 0.9), sx * 0.15, 0.335, FACE_Z + 0.015));
      }
      const browTilt = look.appearAs === 'villain' ? sx * 0.45 : -sx * 0.12;
      h.add(at(rot(box(0.12, 0.03, 0.03, shade(look.hair, 0.8)), 0, 0, browTilt), sx * 0.1, 0.355, FACE_Z + 0.01));
    }
  }
  // mouth
  if (look.lashes || look.appearAs === 'baddie') h.add(at(box(0.11, 0.04, 0.02, look.lips), 0, 0.085, FACE_Z + 0.01));
  else h.add(at(box(0.1, 0.025, 0.02, 0x6e2a2a), 0, 0.085, FACE_Z + 0.01));
  if (look.appearAs === 'scalper' && !look.disguise) h.add(at(box(0.06, 0.03, 0.02, GOLD, GLOSSY), 0.03, 0.08, FACE_Z + 0.02)); // gold tooth grin

  // glasses (researcher) - clear frames, not sunglasses
  if (look.glasses && !shades) {
    for (const sx of [-1, 1]) {
      h.add(at(box(0.14, 0.025, 0.03, 0xc0392b), sx * 0.1, 0.305, FACE_Z + 0.03));
      h.add(at(box(0.14, 0.025, 0.03, 0xc0392b), sx * 0.1, 0.185, FACE_Z + 0.03));
      h.add(at(box(0.025, 0.14, 0.03, 0xc0392b), sx * 0.165, 0.245, FACE_Z + 0.03));
      h.add(at(box(0.025, 0.14, 0.03, 0xc0392b), sx * 0.035, 0.245, FACE_Z + 0.03));
    }
    h.add(at(box(0.06, 0.02, 0.03, 0xc0392b), 0, 0.26, FACE_Z + 0.03));
  }
  if (shades) {
    h.add(at(box(0.44, 0.11, 0.04, 0x0a0a0e, GLOSSY), 0, 0.25, FACE_Z + 0.03));
    h.add(at(box(0.06, 0.02, 0.01, neon(0x29f0ff, 2.5)), -0.15, 0.28, FACE_Z + 0.055));
    h.add(at(box(0.06, 0.02, 0.01, neon(0x29f0ff, 2.5)), 0.08, 0.28, FACE_Z + 0.055));
  }
  // villain monocle
  if (look.appearAs === 'villain' && !look.disguise) {
    h.add(at(ring(0.06, 0.012, GOLD, GLOSSY), 0.095, 0.245, FACE_Z + 0.035));
    h.add(at(box(0.012, 0.22, 0.012, GOLD, GLOSSY), 0.15, 0.13, FACE_Z + 0.03));
  }
  // beard / goatee
  if (look.beard != null) {
    if (look.appearAs === 'villain') {
      h.add(at(rot(cone(0.06, 0.16, 4, look.beard), Math.PI, 0, 0), 0, -0.03, FACE_Z));
      h.add(at(box(0.16, 0.03, 0.03, look.beard), 0, 0.125, FACE_Z + 0.02));
    } else {
      h.add(at(box(0.44, 0.16, 0.1, look.beard), 0, 0.03, FACE_Z - 0.03));
      h.add(at(box(0.18, 0.04, 0.03, look.beard), 0, 0.125, FACE_Z + 0.02));
    }
  }
  // fake moustache (disguise): too big, wrong colour
  if (look.disguise === 'moustache') {
    const mc = look.hair === 0x16110e ? 0x8a5a2b : 0x111111;
    h.add(at(box(0.16, 0.06, 0.05, mc), 0, 0.13, FACE_Z + 0.04));
    h.add(at(rot(box(0.12, 0.05, 0.05, mc), 0, 0, 0.5), -0.12, 0.15, FACE_Z + 0.04));
    h.add(at(rot(box(0.12, 0.05, 0.05, mc), 0, 0, -0.5), 0.12, 0.15, FACE_Z + 0.04));
  }
  // hoop earrings: oversized so they read from the game camera
  if (look.hoops) {
    for (const sx of [-1, 1]) h.add(at(rot(ring(0.075, 0.016, look.metal, GLOSSY), 0, sx * 0.5, 0), sx * 0.25, 0.04, 0.02));
  }
}

// ---------------------------------------------------------------- headset (gamer)
function buildHeadset(h, look) {
  const dark = 0x1a1a22;
  h.add(at(box(0.52, 0.06, 0.1, dark), 0, 0.53, 0));
  for (const sx of [-1, 1]) {
    h.add(at(box(0.05, 0.3, 0.07, dark), sx * 0.26, 0.38, 0));
    h.add(at(rot(cyl(0.12, 0.12, 0.09, 10, dark), 0, 0, Math.PI / 2), sx * 0.27, 0.2, 0));
    h.add(at(rot(cyl(0.08, 0.08, 0.02, 10, neon(look.accent, 2.5)), 0, 0, Math.PI / 2), sx * 0.32, 0.2, 0));
  }
  h.add(at(rot(box(0.03, 0.03, 0.22, dark), 0, 0.5, 0), -0.22, 0.12, 0.13));
  h.add(at(ball(0.035, neon(look.accent, 2), undefined, 0), -0.14, 0.1, 0.22));
}

// ---------------------------------------------------------------- torso (torso-local; pivot at TORSO_Y)
function buildTorso(t, look) {
  const js = look.disguise === 'trench' ? 'trench' : look.jacketStyle;
  const J = look.jacket, T = look.top;
  let frontZ = 0.15; // where straps/badges sit
  // base shirt (always full length: normal coverage)
  t.add(at(box(0.46, 0.5, 0.28, T), 0, 0.25, 0));
  t.add(skinPart(at(cyl(0.08, 0.09, 0.08, 8, look.skin), 0, NECK, 0)));
  switch (js) {
    case 'crop': // cropped jacket over a full top
      t.add(at(box(0.54, 0.28, 0.34, J), 0, 0.37, 0));
      t.add(at(box(0.14, 0.28, 0.02, T), 0, 0.37, 0.172));
      t.add(at(rot(box(0.12, 0.14, 0.05, shade(J, 0.82)), 0, 0, 0.5), -0.12, 0.47, 0.17));
      t.add(at(rot(box(0.12, 0.14, 0.05, shade(J, 0.82)), 0, 0, -0.5), 0.12, 0.47, 0.17));
      t.add(at(box(0.56, 0.05, 0.36, shade(J, 0.82)), 0, 0.24, 0));
      frontZ = 0.18;
      break;
    case 'puffer': {
      t.add(at(box(0.62, 0.46, 0.42, J), 0, 0.3, 0));
      for (const y of [0.13, 0.3, 0.47]) t.add(at(box(0.64, 0.06, 0.44, shade(J, 0.8)), 0, y, 0));
      t.add(at(box(0.46, 0.12, 0.38, J), 0, 0.55, -0.02));
      t.add(at(box(0.03, 0.44, 0.02, 0xdddddd, GLOSSY), 0, 0.3, 0.215));
      frontZ = 0.23;
      break;
    }
    case 'hoodie':
      t.add(at(box(0.52, 0.52, 0.32, J), 0, 0.25, 0));
      t.add(at(box(0.32, 0.14, 0.03, shade(J, 0.8)), 0, 0.1, 0.165));
      t.add(at(box(0.42, 0.18, 0.18, shade(J, 0.85)), 0, 0.52, -0.14)); // hood
      t.add(at(box(0.02, 0.14, 0.02, 0xffffff), -0.06, 0.4, 0.17), at(box(0.02, 0.14, 0.02, 0xffffff), 0.06, 0.4, 0.17));
      t.add(at(box(0.5, 0.035, 0.02, neon(look.accent, 2)), 0, 0.28, 0.165)); // RGB stripe
      frontZ = 0.17;
      break;
    case 'labcoat':
      t.add(at(box(0.52, 0.52, 0.32, J), 0, 0.25, 0));
      t.add(at(box(0.12, 0.3, 0.02, T), 0, 0.35, 0.165));
      t.add(at(rot(box(0.1, 0.22, 0.04, shade(J, 0.9)), 0, 0, 0.35), -0.09, 0.38, 0.17));
      t.add(at(rot(box(0.1, 0.22, 0.04, shade(J, 0.9)), 0, 0, -0.35), 0.09, 0.38, 0.17));
      for (const sx of [-1, 1]) t.add(at(box(0.25, 0.42, 0.3, J), sx * 0.13, -0.2, 0.0)); // coat tails
      t.add(at(box(0.12, 0.1, 0.02, shade(J, 0.92)), 0.14, 0.32, 0.17)); // pocket
      t.add(at(box(0.02, 0.08, 0.02, 0x2a6bff), 0.12, 0.38, 0.18), at(box(0.02, 0.08, 0.02, 0xe23d3d), 0.16, 0.38, 0.18));
      t.add(at(box(0.09, 0.12, 0.02, 0xffffff), -0.15, 0.25, 0.18)); // ID badge
      t.add(at(box(0.07, 0.03, 0.01, neon(0x29f0ff, 1.5)), -0.15, 0.28, 0.192));
      frontZ = 0.17;
      break;
    case 'flannel': // miner: flannel shirt + hi-vis vest
      t.add(at(box(0.5, 0.5, 0.3, T), 0, 0.25, 0));
      for (const y of [0.1, 0.25, 0.4]) t.add(at(box(0.51, 0.03, 0.31, shade(T, 0.6)), 0, y, 0));
      t.add(at(box(0.18, 0.46, 0.32, J), -0.17, 0.26, 0), at(box(0.18, 0.46, 0.32, J), 0.17, 0.26, 0));
      t.add(at(box(0.54, 0.16, 0.32, J), 0, 0.1, 0));
      t.add(at(box(0.55, 0.04, 0.33, neon(0xe8eef5, 0.6)), 0, 0.16, 0));
      t.add(at(box(0.04, 0.42, 0.01, neon(0xe8eef5, 0.6)), -0.17, 0.27, 0.165), at(box(0.04, 0.42, 0.01, neon(0xe8eef5, 0.6)), 0.17, 0.27, 0.165));
      frontZ = 0.17;
      break;
    case 'vest': // scalper: hoodie + puffy vest + bulging backpack
      t.add(at(box(0.5, 0.5, 0.3, T), 0, 0.25, 0));
      t.add(at(box(0.58, 0.42, 0.38, J), 0, 0.28, 0));
      t.add(at(box(0.2, 0.42, 0.02, T), 0, 0.28, 0.19));
      t.add(at(box(0.44, 0.52, 0.24, 0x2a2a30), 0, 0.28, -0.3));
      for (const [x, y, r] of [[-0.12, 0.6, 0.2], [0.08, 0.64, -0.15], [0.16, 0.55, 0.3]]) {
        t.add(at(rot(box(0.18, 0.24, 0.08, 0x1a1a1a), 0, 0, r), x, y, -0.3));
        t.add(at(rot(box(0.16, 0.04, 0.085, neon(look.propColor, 1.6)), 0, 0, r), x, y + 0.06, -0.3));
      }
      frontZ = 0.2;
      break;
    case 'coat': // villain: long coat, popped collar, purple lining
      t.add(at(box(0.56, 0.54, 0.34, J), 0, 0.26, 0));
      t.add(at(box(0.14, 0.42, 0.02, look.top), 0, 0.3, 0.172));
      for (const sx of [-1, 1]) {
        t.add(at(rot(box(0.08, 0.34, 0.26, look.accent), 0, sx * 0.35, sx * 0.25), sx * 0.26, 0.6, 0.0));
        t.add(at(box(0.27, 0.52, 0.32, J), sx * 0.14, -0.24, 0.0));
      }
      frontZ = 0.18;
      break;
    case 'trench': // disguise: beige trench coat, collar up, belt
      t.add(at(box(0.58, 0.54, 0.36, 0xc8a46a), 0, 0.26, 0));
      t.add(at(box(0.6, 0.06, 0.38, 0x6b4a24), 0, 0.12, 0));
      t.add(at(box(0.07, 0.07, 0.02, GOLD, GLOSSY), 0, 0.12, 0.2));
      for (const sx of [-1, 1]) {
        t.add(at(rot(box(0.08, 0.3, 0.26, 0xb08f58), 0, sx * 0.3, sx * 0.2), sx * 0.25, 0.6, 0.02));
        t.add(at(box(0.28, 0.48, 0.34, 0xc8a46a), sx * 0.145, -0.22, 0.0));
        for (const y of [0.2, 0.34]) t.add(at(box(0.04, 0.04, 0.02, 0x6b4a24), sx * 0.08, y, 0.19));
      }
      frontZ = 0.19;
      break;
  }

  // crossbody handbag (baddie)
  if (look.bag != null) {
    t.add(at(rot(box(0.035, 0.6, 0.02, shade(look.bag, 0.7)), 0, 0, -0.72), 0.0, 0.28, frontZ + 0.01));
    const bag = group(
      box(0.25, 0.18, 0.1, look.bag, look.bag === 0x111111 ? GLOSSY : undefined),
      at(box(0.26, 0.08, 0.11, shade(look.bag, 0.85)), 0, 0.06, 0.005),
      at(box(0.05, 0.05, 0.02, look.metal, GLOSSY), 0, 0.03, 0.06),
    );
    t.add(at(bag, -0.17, 0.03, frontZ + 0.04));
  }
  // miner gag: pickaxe on the back, head poking over the right shoulder
  if (look.appearAs === 'miner') {
    const pick = group(
      box(0.05, 0.95, 0.05, 0x8a5a2b),
      at(rot(box(0.56, 0.07, 0.07, 0x8a8f99, GLOSSY), 0, 0, 0.18), 0, 0.45, 0),
      at(rot(cone(0.045, 0.14, 4, 0x8a8f99, GLOSSY), 0, 0, -Math.PI / 2 + 0.18), 0.34, 0.51, 0),
      at(rot(cone(0.045, 0.14, 4, 0x8a8f99, GLOSSY), 0, 0, Math.PI / 2 + 0.18), -0.34, 0.39, 0),
      at(rot(cyl(0.07, 0.07, 0.02, 10, GOLD, GLOSSY), Math.PI / 2, 0, 0), 0, 0.3, 0.04),
    );
    t.add(at(rot(pick, 0, 0, -0.5), 0.05, 0.42, -0.24));
  }
  // disguise: GPUs poking out of the jacket
  if (look.disguise === 'gpupockets') {
    t.add(at(rot(gpuCard(), 0.15, 0, 0.25), 0.14, 0.4, frontZ + 0.02));
  }
  // villain cape
  if (look.appearAs === 'villain' && !look.disguise) {
    t.add(at(rot(box(0.62, 1.1, 0.04, 0x221a2e), 0.1, 0, 0), 0, -0.05, -0.22));
    t.add(at(rot(box(0.6, 1.08, 0.02, look.accent), 0.1, 0, 0), 0, -0.05, -0.195));
  }
}

function gpuCard() {
  return group(
    box(0.2, 0.06, 0.13, 0x1f2a22),
    at(box(0.2, 0.012, 0.13, 0x1a7a3a), 0, -0.035, 0),
    at(rot(cyl(0.04, 0.04, 0.02, 8, 0x111111), 0, 0, 0), -0.05, 0.035, 0),
    at(rot(cyl(0.04, 0.04, 0.02, 8, 0x111111), 0, 0, 0), 0.05, 0.035, 0),
    at(box(0.18, 0.01, 0.01, neon(0x76ff3a, 2)), 0, 0.03, 0.066),
  );
}

// ---------------------------------------------------------------- arms (arm-local; pivot at shoulder, hangs along -y)
function buildArm(a, look, side) {
  const js = look.disguise === 'trench' ? 'trench' : look.jacketStyle;
  const sleeveCol = { crop: look.jacket, puffer: look.jacket, hoodie: look.jacket, labcoat: look.jacket,
    flannel: look.top, vest: look.top, coat: look.jacket, trench: 0xc8a46a }[js] ?? look.top;
  const puffy = js === 'puffer';
  a.add(at(box(puffy ? 0.21 : 0.15, 0.42, puffy ? 0.22 : 0.17, sleeveCol), 0, -0.2, 0));
  if (puffy) a.add(at(box(0.23, 0.05, 0.24, shade(sleeveCol, 0.8)), 0, -0.2, 0));
  if (js === 'flannel') a.add(at(box(0.16, 0.03, 0.18, shade(sleeveCol, 0.6)), 0, -0.25, 0));
  a.add(at(box(0.16, 0.05, 0.18, shade(sleeveCol, 0.8)), 0, -0.41, 0)); // cuff
  const gloved = look.appearAs === 'villain' && !look.disguise;
  const hand = at(ball(0.08, gloved ? 0x1a1a1a : look.skin, undefined, 0), 0, -0.48, 0.0);
  if (!gloved) skinPart(hand);
  a.add(hand);
  if (look.nails !== look.skin) {
    for (const dx of [-0.035, 0, 0.035]) a.add(at(box(0.026, 0.06, 0.03, look.nails, GLOSSY), dx, -0.55, 0.035));
  }
  if (look.metal && look.hoops) a.add(at(rot(cyl(0.085, 0.085, 0.03, 8, look.metal, GLOSSY), 0, 0, 0), 0, -0.38, 0)); // bangle
}

// ---------------------------------------------------------------- legs (leg-local; pivot at hip)
function buildLeg(l, look, side) {
  const P = look.pants;
  switch (look.pantsStyle) {
    case 'flare':
      l.add(at(cyl(0.1, 0.11, 0.38, 8, P), 0, -0.2, 0));
      l.add(at(cyl(0.11, 0.17, 0.3, 8, P), 0, -0.53, 0.01));
      break;
    case 'cargo':
      l.add(at(box(0.22, 0.66, 0.23, P), 0, -0.34, 0));
      l.add(at(box(0.05, 0.16, 0.15, shade(P, 0.8)), side * 0.13, -0.36, 0));
      break;
    case 'jogger':
      l.add(at(box(0.2, 0.58, 0.21, P), 0, -0.3, 0));
      l.add(at(box(0.18, 0.08, 0.19, shade(P, 0.75)), 0, -0.62, 0));
      l.add(at(box(0.015, 0.58, 0.015, 0xffffff), side * 0.1, -0.3, 0));
      break;
    default:
      l.add(at(box(0.2, 0.66, 0.21, P), 0, -0.34, 0));
  }
  // chunky platform sneaker / boot
  const boot = look.appearAs === 'miner' || look.appearAs === 'villain';
  l.add(at(box(0.22, boot ? 0.06 : 0.1, 0.34, look.sole), 0, boot ? -0.77 : -0.75, 0.04));
  l.add(at(box(0.2, boot ? 0.16 : 0.11, 0.29, look.shoes), 0, boot ? -0.66 : -0.65, 0.03));
  if (!boot) l.add(at(box(0.21, 0.025, 0.08, look.accent), 0, -0.69, 0.15));
}

// ---------------------------------------------------------------- held props
function buildProps(armL, armR, look) {
  const hand = -0.5;
  let leftBusy = false;
  if (look.disguise === 'cashbag') {
    const sack = group(
      scl(ball(0.17, 0xd8c79a), 1, 1.1, 0.85),
      at(cyl(0.05, 0.08, 0.08, 6, 0xb8a476), 0, 0.2, 0),
      // "$" made of blocks
      at(box(0.1, 0.025, 0.02, 0x1f8a3a), 0, 0.06, 0.15),
      at(box(0.1, 0.025, 0.02, 0x1f8a3a), 0, 0, 0.155),
      at(box(0.1, 0.025, 0.02, 0x1f8a3a), 0, -0.06, 0.15),
      at(box(0.025, 0.05, 0.02, 0x1f8a3a), -0.04, 0.03, 0.153),
      at(box(0.025, 0.05, 0.02, 0x1f8a3a), 0.04, -0.03, 0.153),
      at(box(0.018, 0.18, 0.02, 0x1f8a3a), 0, 0, 0.16),
    );
    armL.add(at(sack, 0, hand - 0.2, 0.05));
    leftBusy = true;
  }
  if (!leftBusy && look.prop === 'clipboard') {
    const cb = group(box(0.22, 0.3, 0.02, look.propColor), at(box(0.18, 0.22, 0.01, 0xffffff), 0, -0.02, 0.015),
      at(box(0.08, 0.03, 0.03, 0xb0b6c0, GLOSSY), 0, 0.14, 0.015));
    for (const y of [0.04, 0, -0.04, -0.08]) cb.add(at(box(0.13, 0.012, 0.01, 0x7a8aa8), 0, y, 0.022));
    armL.add(at(rot(cb, -0.3, 0, 0), 0, hand - 0.06, 0.09));
  } else if (!leftBusy && look.prop === 'cat') {
    const C = look.propColor;
    const cat = group(scl(ball(0.15, C), 1.3, 0.9, 0.9), at(ball(0.11, C), 0.14, 0.1, 0.04),
      at(cone(0.04, 0.08, 4, C), 0.1, 0.22, 0.04), at(cone(0.04, 0.08, 4, C), 0.19, 0.22, 0.04),
      at(box(0.025, 0.02, 0.01, neon(0xffe94a, 2)), 0.11, 0.12, 0.15), at(box(0.025, 0.02, 0.01, neon(0xffe94a, 2)), 0.18, 0.12, 0.14),
      at(rot(box(0.04, 0.22, 0.04, C), 0, 0, 0.9), -0.2, 0.05, 0));
    armL.add(at(cat, 0.1, hand + 0.02, 0.12));
  } else if (!leftBusy && look.prop === 'boxes') {
    const stack = group();
    for (let i = 0; i < 3; i++) {
      stack.add(at(box(0.3, 0.1, 0.22, 0x1a1a1a), 0, i * 0.105, 0));
      stack.add(at(box(0.31, 0.02, 0.23, neon(look.propColor, 1.6)), 0, i * 0.105 + 0.03, 0));
    }
    armL.add(at(stack, 0.12, hand + 0.02, 0.14));
  }
  // right hand: phone / energy drink
  if (look.prop === 'can') {
    armR.add(at(cyl(0.05, 0.05, 0.15, 8, look.propColor, GLOSSY), 0, hand - 0.02, 0.07));
    armR.add(at(cyl(0.051, 0.051, 0.03, 8, neon(look.propColor, 1.5)), 0, hand + 0.02, 0.07));
  } else if (look.prop && look.prop !== 'clipboard' || look.appearAs === 'baddie') {
    armR.add(at(box(0.11, 0.19, 0.025, look.propColor), 0, hand - 0.03, 0.07));
    armR.add(at(box(0.09, 0.16, 0.01, neon(0x9fe8ff, 1.4)), 0, hand - 0.03, 0.086));
  }
}

// ---------------------------------------------------------------- the model
export function createCustomerModel(look = randomLook()) {
  look = { ...baseLook(rng(1), look.appearAs ?? look.archetype ?? 'baddie'), ...look };
  if (!look.appearAs) look.appearAs = look.archetype;
  look.disguise = normDisguise(look.disguise);

  const root = new THREE.Group();
  root.name = `customer:${look.archetype}`;
  const body = rigNode();
  body.scale.setScalar(look.height);
  root.add(body);

  // pelvis (static in body)
  const pelvis = rigNode(0, HIP_Y, 0);
  pelvis.add(at(box(0.44, 0.16, 0.28, look.pants), 0, 0.02, 0));
  if (look.pantsStyle === 'cargo' || look.pantsStyle === 'jeans') pelvis.add(at(box(0.46, 0.04, 0.29, shade(look.pants, 0.6)), 0, 0.09, 0));
  if (look.disguise === 'gpupockets') {
    pelvis.add(at(rot(gpuCard(), 0, 0, 1.2), -0.21, 0.08, 0.06));
    pelvis.add(at(rot(gpuCard(), 0, 0, -1.3), 0.21, 0.1, 0.06));
  }
  body.add(pelvis);

  const legL = rigNode(-0.11, HIP_Y, 0), legR = rigNode(0.11, HIP_Y, 0);
  buildLeg(legL, look, -1); buildLeg(legR, look, 1);
  body.add(legL, legR);

  const torso = rigNode(0, TORSO_Y, 0);
  buildTorso(torso, look);
  body.add(torso);

  const shoulderX = look.jacketStyle === 'puffer' && look.disguise !== 'trench' ? 0.35 : 0.3;
  const armL = rigNode(-shoulderX, SHOULDER, 0), armR = rigNode(shoulderX, SHOULDER, 0);
  buildArm(armL, look, -1); buildArm(armR, look, 1);
  buildProps(armL, armR, look);
  torso.add(armL, armR);

  const head = rigNode(0, NECK, 0);
  head.add(skinPart(at(box(0.42, 0.4, 0.38, look.skin), 0, HEAD_C, 0)));
  buildFace(head, look);
  let hairTop = buildHair(head, look);
  buildHat(head, look);
  if (look.appearAs === 'gamer') { buildHeadset(head, look); hairTop = Math.max(hairTop, 0.6); }
  torso.add(head);

  let tail = null;
  if (look.hairStyle === 'ponytail' && !look.hat) {
    tail = rigNode(0, 0.58, -0.16);
    tail.add(at(ball(0.14, look.hair, undefined, 0), 0, 0.02, -0.05));
    tail.add(at(box(0.2, 0.55, 0.17, look.hair), 0, -0.28, -0.08));
    tail.add(at(box(0.16, 0.16, 0.14, look.hairTip ?? look.hair), 0, -0.6, -0.08));
    head.add(tail);
  }

  // bake every rig node into a couple of meshes
  const nodes = [pelvis, legL, legR, torso, armL, armR, head, tail].filter(Boolean);
  let headSkin = null;
  for (const n of nodes) {
    const out = bake(n);
    if (n === head) headSkin = out.skin;
  }

  // bubble anchor above the head (fixed on the root so it doesn't bob)
  const anchor = new THREE.Object3D();
  anchor.position.set(0, (TORSO_Y + NECK + hairTop + 0.22) * look.height, 0);
  anchor.userData.anchor = true;
  root.add(anchor);
  root.userData.bubbleAnchor = anchor;
  root.userData.look = look;

  // ------------------------------------------------------------ animation
  const restArm = 0.07;
  const cur = { bodyY: 0, bodyZ: 0, torsoX: 0, torsoY: 0, torsoZ: 0, headX: 0, headY: 0, headZ: 0,
    armLX: 0, armLZ: -restArm, armRX: 0, armRZ: restArm, legLX: 0, legRX: 0, tailX: 0.55 };
  const tgt = { ...cur };
  const keys = Object.keys(cur);
  // which hand is busy holding something (so it stays bent)
  const holdL = look.prop === 'cat' || look.prop === 'boxes' || look.disguise === 'cashbag' ? (look.disguise === 'cashbag' ? 0 : -0.9) : 0;
  const checks = look.prop === 'clipboard' && look.disguise !== 'cashbag' ? 'L' : look.prop === 'can' ? 'can'
    : (look.prop === 'phone' || look.appearAs === 'baddie') ? 'R' : null;
  let t = look.phase ?? 0;
  let lastMood = null;

  function pose(mood) {
    for (const k of keys) tgt[k] = 0;
    tgt.armLZ = -restArm; tgt.armRZ = restArm; tgt.tailX = 0.55;
    tgt.armLX = holdL; if (holdL) tgt.armLZ = 0.25;
    const s = Math.sin;
    switch (mood) {
      case 'walking': {
        const w = t * 9;
        tgt.legLX = s(w) * 0.55; tgt.legRX = -s(w) * 0.55;
        if (!holdL) tgt.armLX = -s(w) * 0.45;
        tgt.armRX = s(w) * 0.45;
        tgt.bodyY = Math.abs(s(w)) * 0.05;
        tgt.torsoY = s(w) * 0.08; tgt.torsoX = 0.05;
        tgt.tailX = 0.7 + Math.abs(s(w)) * 0.2; tgt.headZ = s(w) * 0.03;
        break;
      }
      case 'waiting': {
        tgt.torsoZ = s(t * 1.3) * 0.04; tgt.headZ = s(t * 1.3 + 0.6) * 0.06;
        tgt.bodyY = Math.abs(s(t * 1.3)) * 0.01; tgt.tailX = 0.55 + s(t * 1.3) * 0.05;
        const cyc = (t % 8);
        if (checks && cyc > 4) { // phone check
          if (checks === 'R') { tgt.armRX = -1.25; tgt.armRZ = -0.35; tgt.headX = 0.3; tgt.headY = 0.12; }
          else if (checks === 'L') { tgt.armLX = -1.15; tgt.armLZ = 0.35; tgt.headX = 0.3; tgt.headY = -0.12; }
          else if (checks === 'can') {
            const sip = cyc > 6;
            tgt.armRX = sip ? -2.5 : -1.0; tgt.armRZ = sip ? -0.5 : -0.2; tgt.headX = sip ? -0.25 : 0.1;
          }
        } else { tgt.headY = s(t * 0.7) * 0.35; }
        break;
      }
      case 'impatient': {
        // arms crossed, foot tapping, looking around
        tgt.armLX = -1.35; tgt.armLZ = 1.0; tgt.armRX = -1.2; tgt.armRZ = -1.0;
        tgt.legRX = -Math.max(0, s(t * 14)) * 0.22;
        tgt.bodyY = Math.max(0, s(t * 14)) * 0.008;
        tgt.headY = s(t * 1.6) * 0.45; tgt.headX = -0.05; tgt.torsoZ = 0.05;
        tgt.tailX = 0.55 + s(t * 14) * 0.03;
        break;
      }
      case 'happy': {
        const b = Math.abs(s(t * 8));
        tgt.bodyY = b * 0.14;
        tgt.armLZ = -2.75 - s(t * 8) * 0.2; tgt.armRZ = 2.75 + s(t * 8) * 0.2;
        if (holdL) { tgt.armLZ = 0.25; tgt.armLX = holdL; }
        tgt.legLX = -b * 0.25; tgt.legRX = -b * 0.25;
        tgt.headZ = s(t * 4) * 0.12; tgt.headX = -0.15;
        tgt.tailX = 0.6 + b * 0.5;
        break;
      }
      case 'angry': {
        const w = t * 11;
        const st = Math.max(0, s(w));
        tgt.legLX = -Math.max(0, s(w)) * 0.7; tgt.legRX = -Math.max(0, -s(w)) * 0.7;
        tgt.bodyY = Math.abs(s(w)) * 0.06;
        tgt.torsoX = 0.15; tgt.headX = 0.1;
        tgt.armLX = -0.4 + s(w * 2) * 0.5; tgt.armLZ = -0.35;
        tgt.armRX = -0.4 - s(w * 2) * 0.5; tgt.armRZ = 0.35;
        if (holdL) { tgt.armLX = holdL; tgt.armLZ = 0.25; }
        tgt.headY = s(t * 25) * 0.08; tgt.bodyZ = s(w) * 0.04 * st;
        tgt.tailX = 0.7 + Math.abs(s(w)) * 0.4;
        break;
      }
      case 'reading': {
        // being reviewed: hands clasped hopefully, head tilting, little nods
        tgt.armLX = -0.75; tgt.armLZ = 0.55; tgt.armRX = -0.75; tgt.armRZ = -0.55;
        tgt.headZ = 0.18 + s(t * 0.9) * 0.1; tgt.headX = s(t * 3) * 0.08 - 0.05;
        tgt.torsoX = 0.08; tgt.torsoZ = s(t * 0.9) * 0.03;
        tgt.bodyY = Math.max(0, s(t * 3)) * 0.015;
        break;
      }
      default:
        tgt.headY = s(t * 0.7) * 0.2;
    }
  }

  function apply() {
    body.position.y = cur.bodyY;
    body.rotation.z = cur.bodyZ;
    torso.rotation.set(cur.torsoX, cur.torsoY, cur.torsoZ);
    head.rotation.set(cur.headX, cur.headY, cur.headZ);
    armL.rotation.set(cur.armLX, 0, cur.armLZ);
    armR.rotation.set(cur.armRX, 0, cur.armRZ);
    legL.rotation.x = cur.legLX;
    legR.rotation.x = cur.legRX;
    if (tail) tail.rotation.x = cur.tailX;
  }
  apply();

  return {
    group: root,
    look,
    update(dt, mood = 'waiting') {
      t += dt;
      if (mood !== lastMood) {
        if (headSkin) headSkin.material = mood === 'angry' ? BAKE_ANGRY : BAKE_MATTE;
        lastMood = mood;
      }
      pose(mood);
      const k = 1 - Math.exp(-dt * 16);
      for (const key of keys) cur[key] += (tgt[key] - cur[key]) * k;
      apply();
    },
    dispose() {
      // baked geometries are unique per model; materials are shared and stay alive
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      root.removeFromParent();
    },
  };
}
