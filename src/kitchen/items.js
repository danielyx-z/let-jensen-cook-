// Items the cooks carry. An item is { kind, gpu, mesh }.
//   kinds: wafer, chip, burnt, board, vram, fan, liquid, gpu, extinguisher (a tool, never combines)
//   gpu (only when kind === 'gpu'): { vram: 0..2, cooler: null|'fan'|'liquid', cooled, tested, boxed }
import * as THREE from 'three';
import { box, cyl, at, neon, mat, disposeTree, makeLabel } from '../core/gfx.js';
import { GPU_TIERS } from '../core/config.js';

let nextId = 1;

export const ITEM_NAMES = {
  wafer: 'Wafer', chip: 'Chip', burnt: 'Burnt chip', board: 'Board', vram: 'RAM kit',
  fan: 'Fan', liquid: 'Liquid cooler', extinguisher: 'Extinguisher',
};

export function createItem(kind) {
  const item = { id: nextId++, kind, gpu: null, mesh: new THREE.Group() };
  if (kind === 'gpu') item.gpu = { vram: 0, cooler: null, tested: false, boxed: false };
  refreshItemMesh(item);
  return item;
}

export function disposeItem(item) {
  if (item?.mesh) disposeTree(item.mesh);
}

export const recipeForVram = (vram) => Object.entries(GPU_TIERS).find(([, recipe]) => recipe.vram === vram);

/** Tier key for an exact hardware recipe, independent of testing and boxing. */
export function gpuTier(gpu) {
  const entry = recipeForVram(gpu?.vram);
  return entry && entry[1].cooler === gpu.cooler ? entry[0] : null;
}

export const requiresTesting = (gpu) => gpuTier(gpu) === 'ai';
export const readyToBox = (gpu) => !!gpuTier(gpu) && (!requiresTesting(gpu) || gpu.tested);

export const isBoxed = (item) => item?.kind === 'gpu' && item.gpu.boxed;

export function describeItem(item) {
  if (!item) return '';
  if (item.kind !== 'gpu') return ITEM_NAMES[item.kind];
  const g = item.gpu;
  const tier = gpuTier(g);
  if (g.boxed) return `Boxed ${tier ? GPU_TIERS[tier].name : 'GPU'}`;
  if (tier) {
    const status = g.tested ? 'tested' : requiresTesting(g) ? 'needs testing' : 'ready to box';
    return `${GPU_TIERS[tier].recipeName} • ${status}`;
  }
  return `Bare GPU • ${g.vram} VRAM`;
}

/**
 * Try to merge `add` INTO `base`. Mutates and returns `base` on success, null if they
 * don't combine. Caller disposes `add`. `station` is where it happens (some combos are
 * station-only). Callers should try both orders.
 */
export function combine(base, add, station) {
  if (!canCombine(base, add, station)) return null;
  if (base.kind !== 'gpu') {
    base.kind = 'gpu';
    base.gpu = { vram: 0, cooler: null, tested: false, boxed: false };
  } else if (add.kind === 'vram') {
    base.gpu.vram += add.modules ?? 1;
  } else {
    base.gpu.cooler = add.kind;
  }
  refreshItemMesh(base);
  return base;
}

/** Would combine(base, add, station) succeed? (no mutation) */
export function canCombine(base, add, station) {
  const atSolder = station?.type === 'solder';
  if (atSolder && ((base.kind === 'board' && add.kind === 'chip') || (base.kind === 'chip' && add.kind === 'board'))) return true;
  if (base.kind !== 'gpu' || base.gpu.boxed || base.gpu.tested || base.gpu.cooler) return false;
  if (atSolder && add.kind === 'vram' && Number.isInteger(add.modules ?? 1) && (add.modules ?? 1) >= 1 && base.gpu.vram + (add.modules ?? 1) <= 2) return true;
  return (add.kind === 'fan' || add.kind === 'liquid') && !!gpuTier({ vram: base.gpu.vram, cooler: add.kind });
}

// ---------- visuals ----------

const CHIP = 0x22252e, GOLD = 0xe0b84a, PCB = 0x1d7a46, PCB_DARK = 0x145a33, SILVER = 0xb8c0cc;
const SHROUD = 0x2a2d36, RED = 0xd8262e;

// one canvas texture per tier for the retail box art (cached, never disposed)
const boxArt = new Map();
function boxArtMaterial(tier) {
  const key = tier ?? 'mystery';
  if (boxArt.has(key)) return boxArt.get(key);
  const t = tier ? GPU_TIERS[tier] : { name: '???', color: 0x888888 };
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  const hex = '#' + t.color.toString(16).padStart(6, '0');
  g.fillStyle = '#fff4dc'; g.fillRect(0, 0, 128, 64);
  g.fillStyle = hex; g.fillRect(0, 0, 10, 64); g.fillRect(0, 54, 128, 10);
  g.fillStyle = '#1c1a2e'; g.font = 'bold 22px system-ui, sans-serif'; g.textBaseline = 'middle';
  g.fillText(t.name, 18, 28, 100);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, flatShading: true });
  boxArt.set(key, m);
  return m;
}

/** Things that should keep moving (fan blades) are tagged with userData.spin = speed. */
function fanBlades(r, y, x = 0, z = 0) {
  const hub = at(cyl(r * 0.3, r * 0.3, 0.03, 8, 0x16181d), x, y, z);
  for (let i = 0; i < 4; i++) {
    const b = box(r * 1.7, 0.012, r * 0.42, 0x3a3e48);
    b.rotation.set(0.35, (i * Math.PI) / 4, 0);
    hub.add(b);
  }
  hub.userData.spin = 9;
  return hub;
}

export function refreshItemMesh(item) {
  const g = item.mesh;
  for (const c of [...g.children]) disposeTree(c);
  g.userData.kind = item.kind;
  switch (item.kind) {
    case 'wafer': {
      g.add(at(cyl(0.29, 0.29, 0.035, 12, SILVER, { metal: 0.7, rough: 0.25 }), 0, 0.018, 0));
      g.add(at(cyl(0.25, 0.25, 0.04, 12, 0x8a7fd6, { metal: 0.6, rough: 0.2, emissive: 0x3a2a8a, emissiveIntensity: 0.5 }), 0, 0.022, 0));
      // die grid
      for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
        g.add(at(box(0.1, 0.012, 0.1, 0xb9b0ff, { metal: 0.5, rough: 0.2 }), ix * 0.12, 0.046, iz * 0.12));
      }
      g.add(at(box(0.06, 0.04, 0.03, 0x111111), 0, 0.022, 0.28)); // notch
      break;
    }
    case 'chip':
      g.add(at(box(0.38, 0.06, 0.38, GOLD), 0, 0.03, 0)); // substrate
      g.add(at(box(0.27, 0.07, 0.27, CHIP, { metal: 0.3, rough: 0.4 }), 0, 0.078, 0));
      g.add(at(box(0.13, 0.012, 0.13, GOLD, { metal: 0.8, rough: 0.25 }), 0, 0.118, 0));
      for (let i = -1; i <= 1; i++) {
        g.add(at(box(0.03, 0.02, 0.32, GOLD, { metal: 0.8, rough: 0.3 }), i * 0.07, 0.012, 0));
      }
      break;
    case 'burnt':
      g.add(at(box(0.28, 0.05, 0.28, 0x1a1210), 0, 0.025, 0));
      g.add(at(box(0.2, 0.06, 0.2, 0x0b0b0b), 0, 0.07, 0));
      g.add(at(box(0.1, 0.05, 0.07, 0x3a2a1a), 0.04, 0.11, -0.03));
      g.add(at(box(0.05, 0.02, 0.05, neon(0xff5a1a, 1.4)), -0.05, 0.105, 0.05)); // glowing ember
      break;
    case 'board':
      g.add(at(box(0.64, 0.04, 0.36, PCB), 0, 0.02, 0));
      g.add(at(box(0.5, 0.012, 0.03, GOLD, { metal: 0.8, rough: 0.3 }), 0.02, 0.045, 0.16)); // PCIe fingers
      g.add(at(box(0.04, 0.16, 0.36, SILVER, { metal: 0.8, rough: 0.3 }), -0.32, 0.08, 0)); // bracket
      g.add(at(box(0.18, 0.012, 0.18, 0xd8d8c0), 0.06, 0.045, -0.02)); // chip socket
      for (let i = 0; i < 3; i++) g.add(at(box(0.36, 0.008, 0.012, 0x7fd8a0), 0.06, 0.042, -0.12 + i * 0.05)); // traces
      break;
    case 'vram':
      for (let i = 0; i < 3; i++) {
        g.add(at(box(0.08, 0.04, 0.24, 0x101418), -0.1 + i * 0.1, 0.02, 0));
        g.add(at(box(0.06, 0.012, 0.04, GOLD, { metal: 0.8 }), -0.1 + i * 0.1, 0.045, 0.1));
      }
      g.add(at(box(0.32, 0.01, 0.06, mat(0xff3fb4)), 0, 0.045, -0.06));
      break;
    case 'fan':
      g.add(at(box(0.36, 0.06, 0.36, 0x6b6f78, { metal: 0.5, rough: 0.4 }), 0, 0.03, 0));
      g.add(at(cyl(0.155, 0.155, 0.02, 12, 0x15171c), 0, 0.065, 0));
      g.add(fanBlades(0.13, 0.085));
      break;
    case 'liquid':
      g.add(at(box(0.36, 0.1, 0.22, 0x2a3a66, { metal: 0.5, rough: 0.35 }), 0, 0.05, -0.04)); // radiator
      for (let i = 0; i < 5; i++) g.add(at(box(0.012, 0.09, 0.2, 0x4a5a8a), -0.14 + i * 0.07, 0.055, -0.04));
      g.add(at(cyl(0.07, 0.07, 0.07, 10, 0x1a1d24), 0, 0.035, 0.15)); // pump block
      g.add(at(cyl(0.05, 0.05, 0.02, 10, mat(0x29b6ff)), 0, 0.075, 0.15));
      g.add(at(box(0.03, 0.03, 0.14, mat(0x29b6ff)), -0.08, 0.12, 0.06));
      g.add(at(box(0.03, 0.03, 0.14, mat(0x29b6ff)), 0.08, 0.12, 0.06));
      break;
    case 'gpu':
      buildGpu(g, item.gpu);
      break;
    case 'extinguisher': {
      const body = at(cyl(0.11, 0.11, 0.46, 10, RED, { rough: 0.35, metal: 0.3 }), 0, 0.23, 0);
      g.add(body);
      g.add(at(ball(0.11, RED), 0, 0.46, 0));
      g.add(at(box(0.16, 0.03, 0.06, 0x222222), 0.03, 0.56, 0)); // handle
      g.add(at(cyl(0.025, 0.025, 0.08, 6, 0x222222), 0, 0.53, 0));
      g.add(at(box(0.05, 0.05, 0.22, 0x1a1a1a), 0, 0.5, 0.12)); // nozzle (points +z = forward when held)
      g.add(at(box(0.18, 0.1, 0.012, 0xf5f0e6), 0, 0.26, 0.11)); // label
      g.add(at(box(0.18, 0.02, 0.014, RED), 0, 0.26, 0.112));
      break;
    }
  }
}

function ball(r, color, opts) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(color, opts));
  m.castShadow = true;
  return m;
}

function buildGpu(g, gpu) {
  const tier = gpuTier(gpu);
  if (gpu.boxed) {
    const color = tier ? GPU_TIERS[tier].color : 0x888888;
    g.add(at(box(0.66, 0.32, 0.44, 0xb08a5a), 0, 0.16, 0));
    const art = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.3), boxArtMaterial(tier));
    art.position.set(0, 0.17, 0.222);
    g.add(art);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.4), boxArtMaterial(tier));
    top.rotation.x = -Math.PI / 2;
    top.position.set(0, 0.322, 0);
    g.add(top);
    g.add(at(box(0.67, 0.04, 0.45, mat(color)), 0, 0.3, 0));
    g.add(at(box(0.1, 0.33, 0.45, 0xd9c08a), 0.2, 0.165, 0)); // tape
    return;
  }
  g.add(at(box(0.68, 0.04, 0.36, PCB), 0, 0.02, 0));
  g.add(at(box(0.6, 0.006, 0.3, PCB_DARK), 0, 0.043, 0));
  g.add(at(box(0.52, 0.012, 0.03, GOLD, { metal: 0.8, rough: 0.3 }), 0.02, 0.045, 0.165));
  g.add(at(box(0.04, 0.18, 0.36, SILVER, { metal: 0.8, rough: 0.3 }), -0.34, 0.09, 0));
  g.add(at(box(0.18, 0.05, 0.18, CHIP, { metal: 0.3, rough: 0.4 }), 0.08, 0.065, 0));
  g.add(at(box(0.09, 0.012, 0.09, GOLD, { metal: 0.8, rough: 0.25 }), 0.08, 0.095, 0));
  for (let i = 0; i < gpu.vram; i++) {
    g.add(at(box(0.07, 0.04, 0.2, 0x101418), -0.1 - i * 0.09, 0.06, 0));
    g.add(at(box(0.07, 0.01, 0.04, mat(0xff3fb4)), -0.1 - i * 0.09, 0.085, -0.06));
  }
  const accent = tier ? GPU_TIERS[tier].color : 0x29f0ff;
  if (gpu.cooler === 'fan') {
    g.add(at(box(0.62, 0.09, 0.34, SHROUD, { metal: 0.4, rough: 0.4 }), 0, 0.15, 0));
    g.add(at(box(0.62, 0.02, 0.02, mat(accent)), 0, 0.2, 0.17));
    for (const x of [0.15, -0.15]) {
      g.add(at(cyl(0.125, 0.125, 0.02, 12, 0x111318), x, 0.2, 0));
      g.add(fanBlades(0.11, 0.215, x, 0));
    }
  } else if (gpu.cooler === 'liquid') {
    g.add(at(box(0.62, 0.1, 0.34, 0x2a3a66, { metal: 0.5, rough: 0.35 }), 0, 0.15, 0));
    g.add(at(cyl(0.09, 0.09, 0.03, 12, 0x1a1d24), 0.05, 0.215, 0));
    g.add(at(cyl(0.07, 0.07, 0.02, 12, mat(0x29b6ff)), 0.05, 0.235, 0));
    g.add(at(box(0.5, 0.04, 0.05, mat(accent)), 0, 0.22, 0.12));
    g.add(at(box(0.04, 0.04, 0.3, mat(0x29b6ff)), -0.22, 0.22, -0.02));
  }
  if (gpu.tested) {
    const led = at(box(0.07, 0.07, 0.07, neon(0x76ff3a, 3)), 0.3, 0.13, 0.17);
    g.add(led);
  }
  const recipe = recipeForVram(gpu.vram)?.[1];
  if (recipe) {
    const cooler = (gpu.cooler ?? recipe.cooler) === 'liquid' ? 'Liquid' : 'Fan';
    const ingredients = `✓ Chip  ✓ Board  ·  ${gpu.vram ? `✓ ${gpu.vram} VRAM  ·  ` : ''}${gpu.cooler ? '✓' : '□'} ${cooler}`;
    g.add(at(checklistLabel(ingredients), 0, 0.45, 0));
    if (gpu.cooler) g.add(at(checklistLabel(readyToBox(gpu) ? '✓ Ready  ·  Box it' : '□ Test B200'), 0, 0.69, 0));
  }
}

// Labels repeat across cards. Share their textures for the lifetime of the kitchen.
const checklistLabels = new Map();
function checklistLabel(text) {
  if (!checklistLabels.has(text)) checklistLabels.set(text, makeLabel(text, { height: 0.21 }));
  return checklistLabels.get(text).clone();
}
