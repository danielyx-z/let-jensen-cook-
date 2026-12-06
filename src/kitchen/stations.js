// Station definitions keyed by layout character, plus their low-poly meshes.
//
// A def may provide:
//   type       string id
//   label      floating sign text (null = none). Adjacent stations of the same char share ONE label.
//   dispense   item kind handed out when grabbed with empty hands (crates, extinguisher rack)
//   accepts(item, st, ctx) -> bool   may this item be put down here? (default: false)
//   onPlace(st, player, ctx)        called after placing an item, including belt transfers
//   reject(st, held) -> string      feedback when a placement or combine fails
//   onGrab(st, player, ctx) -> bool  custom grab; return true if handled
//   onWork(st, player, dt, ctx)      called every frame while "work" is held facing it
//   update(st, dt, ctx)              called every frame during a shift (skipped while the station burns)
//   animate(st, dt, t, ctx)          visual-only per-frame hook (always runs, even while burning)
//   dir        [dx, dz] for conveyors (st.dir is the live, reversible copy)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from '../core/config.js';
import { box, cyl, at, neon, mat, group, makeLabel, makeBar } from '../core/gfx.js';
import { createItem, disposeItem, refreshItemMesh, isBoxed, combine, gpuTier, requiresTesting, readyToBox, recipeForVram } from './items.js';

import { stageSolderPart, takeSolderPart } from './solder.js';
import { holdItem } from './interact.js';

const C = CONFIG.COLORS;
const any = () => true;
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

const crate = (kind, label, color, tag) => ({ type: 'crate', dispense: kind, label, color, tag });
const acceptsGpu = (it) => it.kind === 'gpu' && !it.gpu.boxed;

function finishGpu(st, ctx, flag, dt, duration, color) {
  st.progress += dt / duration;
  st.bar.set(st.progress, color);
  if (st.progress < 1) return;
  const item = st.item;
  item.gpu[flag] = true;
  refreshItemMesh(item);
  st.progress = 0;
  st.bar.set(-1);
  ctx.bus.emit('station:done', { station: st, item });
}

function warnOnce(st, ctx, message) {
  if (!st.warned) ctx.toast(message, 'warn');
  st.warned = true;
}

// ---------- conveyor behaviour ----------
function beltUpdate(st, dt, ctx) {
  const it = st.item;
  if (!it) return;
  const { kitchen } = ctx;
  const T = CONFIG.TILE;
  st.beltT = Math.min(1, (st.beltT ?? 0.5) + dt / CONFIG.CONVEYOR_TIME);
  const off = (st.beltT - 0.5) * T * 0.9;
  it.mesh.position.set(st.x + st.dir.x * off, CONFIG.COUNTER_H + 0.02, st.z + st.dir.z * off);
  if (st.beltT < 1) return;

  const next = kitchen.stationAt(st.gx + st.dir.x, st.gz + st.dir.z);
  if (!next || next.fire || next.manufacturingTask) return; // belt end: item waits at the edge
  if (next.type === 'solder') {
    if (!stageSolderPart(next, it, kitchen)) return;
    kitchen.takeItem(st);
    ctx.bus.emit('item:conveyed', { station: next, from: st, item: it });
    return;
  }
  if (!next.item) {
    if (!next.def.accepts?.(it, next, ctx)) return;
    kitchen.takeItem(st);
    kitchen.placeItem(next, it);
    if (next.type === 'conveyor') next.beltT = 0;
    ctx.bus.emit('item:conveyed', { station: next, from: st, item: it });
    return;
  }
  if (next.type === 'conveyor') return; // queue up behind
  if (combine(next.item, it, next)) {
    kitchen.takeItem(st);
    disposeItem(it);
    ctx.bus.emit('item:combine', { player: null, station: next, item: next.item });
  } else if (combine(it, next.item, next)) {
    disposeItem(kitchen.takeItem(next));
    kitchen.takeItem(st);
    kitchen.placeItem(next, it);
    ctx.bus.emit('item:combine', { player: null, station: next, item: it });
  }
}
const belt = (dx, dz) => ({ type: 'conveyor', label: null, accepts: any, dir: [dx, dz], update: beltUpdate, animate: beltAnimate });


export const STATION_DEFS = {
  C: { type: 'counter', label: null, accepts: any },
  S: {
    type: 'solder', label: 'SOLDER', color: 0xff9f1c, tag: '#ffd23f',
    onGrab(st, player, ctx) {
      if (st.solderTask) { ctx.toast('This fixture is soldering. Use another SOLDER station.', 'info'); return true; }
      if (player.item) {
        if ((player.item.kind === 'fan' || player.item.kind === 'liquid') && !st.solderPart
          && st.item && combine(st.item, player.item, st)) {
          disposeItem(player.item);
          player.item = null;
          ctx.bus.emit('item:combine', { player, station: st, item: st.item });
          return true;
        }
        if (stageSolderPart(st, player.item, ctx.kitchen)) {
          const item = player.item;
          player.item = null;
          ctx.bus.emit('item:place', { player, station: st, item });
          if (st.solderPart) ctx.toast('Parts ready. Press Work at SOLDER.', 'info');
        } else {
          ctx.toast(st.solderPart ? 'Start soldering the parts already in this fixture.'
            : 'Load a board and chip, or a bare GPU and VRAM.', 'warn');
        }
        return true;
      }
      if (st.solderPart) {
        holdItem(player, takeSolderPart(st));
        ctx.bus.emit('item:pickup', { player, station: st, item: player.item });
        return true;
      }
      return false;
    },
    onWork(st, player, dt, ctx) {
      if (!ctx.input.wasPressed(player.bindings.work)) return;
      if (!st.solderPart) {
        const missing = { board: 'a GPU chip', chip: 'a circuit board', gpu: 'a VRAM module', vram: 'a bare GPU' };
        const part = missing[st.item?.kind];
        ctx.toast(part ? `Load ${part} before soldering.` : 'Load a circuit board and GPU chip first.', 'warn');
        return;
      }
      ctx.kitchen.solder.start(st, player);
    },
    animate(st, dt, t) { st.anim.tip.material = Math.sin(t * 9 + st.gx) > 0 ? neon(0xff9f1c, 3) : neon(0xff5a1a, 2); },
  },

  B: crate('board', 'BOARDS', 0x35c46a, '#35c46a'),
  V: crate('vram', 'RAM KITS', 0xff4fa3, '#ff4fa3'),
  F: crate('fan', 'BASIC FANS', 0x9aa0aa, '#fff4dc'),
  L: crate('liquid', 'LIQUID', 0x2f6bff, '#8fd0ff'),
  L: crate('liquid', 'LIQUID COOLERS', 0x2f6bff, '#8fd0ff'),
  K: { type: 'extinguisher', label: 'EXTINGUISHER', dispense: 'extinguisher', color: 0xff3030, tag: '#ff5a36' },

  '>': belt(1, 0), '<': belt(-1, 0), '^': belt(0, -1), v: belt(0, 1),

  E: {
    type: 'etcher', label: 'ETCHER', color: 0x8a7fd6, tag: '#ff4fa3',
    accepts: (it) => it.kind === 'wafer',
    reject: () => 'Use empty hands to start the ETCHER.',
    onGrab(st, player, ctx) {
      if (st.item?.kind === 'wafer') {
        ctx.toast('Wafer is etching. Grab the chip when it is ready.', 'info');
        return true;
      }
      if (st.item || player.item) return false;
      ctx.kitchen.placeItem(st, createItem('wafer'));
      st.progress = 0;
      ctx.bus.emit('station:start', { station: st, player });
      ctx.toast('Etching started. Grab the chip when ready.', 'info');
      return true;
    },
    onPlace(st, player, ctx) {
      ctx.bus.emit('station:start', { station: st, player });
    },
    update(st, dt, ctx) {
      const it = st.item;
      if (!it) { st.progress = 0; st.bar.set(-1); return; }
      if (it.kind === 'wafer') {
        st.progress += dt / CONFIG.ETCH_TIME;
        st.bar.set(st.progress, 0x29f0ff);
        if (st.progress >= 1) {
          it.kind = 'chip'; refreshItemMesh(it);
          st.progress = 0;
          st.bar.set(1, 0x86e2c6);
          ctx.bus.emit('station:done', { station: st, item: it });
        }
      } else if (it.kind === 'chip') {
        const remaining = CONFIG.BURN_TIME - st.progress;
        st.progress += dt;
        const left = CONFIG.BURN_TIME - st.progress;
        for (const mark of heatWarningMarks) {
          if (remaining > mark && left <= mark) ctx.bus.emit('hazard:heat', { station: st });
        }
        if (left <= 0) {
          it.kind = 'burnt'; refreshItemMesh(it);
          ctx.bus.emit('hazard:burn', { station: st });
          if (!ctx.kitchen.hazards?.ignite(st)) ctx.toast('A chip burned in the etcher!', 'bad');
        } else if (left <= CONFIG.HEAT_WARNING_TIME) {
          st.bar.set(left / CONFIG.HEAT_WARNING_TIME, 0xff6738);
        }
      } else {
        st.bar.set(-1);
      }
    },
    animate(st, dt, t) {
      const a = st.anim, it = st.item;
      let col = 0x6a5acd, k = 0.5;
      if (st.fire) { col = 0xff5a1a; k = 1.5; }
      else if (it?.kind === 'wafer') { col = 0x29f0ff; k = 1.2 + Math.sin(t * 12) * 0.6; }
      else if (it?.kind === 'chip') {
        const hot = isOverheating(st);
        col = hot ? 0xff5833 : 0x35c46a;
        k = hot ? 1.2 + Math.sin(t * 12) * 0.45 : 1;
      }
      else if (it?.kind === 'burnt') { col = 0x5a2a1a; k = 0.6; }
      a.glow.color.setHex(col); a.glow.emissive.setHex(col); a.glow.emissiveIntensity = k;
      a.ring.rotation.y += dt * (it?.kind === 'wafer' ? 6 : 0.8);
    },
  },

  T: {
    type: 'test', label: 'TEST GPU', color: 0x35c46a, tag: '#35c46a',
    accepts: (it) => acceptsGpu(it) && requiresTesting(it.gpu),
    reject: () => 'Only the B200 needs testing.',
    onWork(st, player, dt, ctx) {
      if (!ctx.input.wasPressed(player.bindings.work) || st.manufacturingTask || player.item) return;
      const it = st.item;
      if (!requiresTesting(it?.gpu)) {
        ctx.toast('Only the B200 needs a benchmark. Box other completed GPUs directly.', 'warn');
        return;
      }
      if (!it.gpu.tested) ctx.kitchen.manufacturing.start(st, player);
    },
  },

  P: {
    type: 'pack', label: 'BOX IT', color: 0xd9a866, tag: '#fff4dc',
    accepts: (it) => acceptsGpu(it) && !!gpuTier(it.gpu),
    reject: () => 'Bring an assembled GPU to box. The B200 must pass testing.',
    onWork(st, player, dt, ctx) {
      const it = st.item;
      if (!it) {
        if (ctx.input.wasPressed(player.bindings.work)) ctx.toast('Place an assembled GPU on BOX IT first.', 'warn');
        return;
      }
      if (it.gpu.boxed) return;
      if (!readyToBox(it.gpu)) {
        warnOnce(st, ctx, 'Finish assembly first. Only the B200 requires TEST GPU before boxing.');
        return;
      }
      if (!canBox(st, player) || st.workedThisFrame) return;
      st.workedThisFrame = true;
      st.working = 0.15;
      finishGpu(st, ctx, 'boxed', dt, CONFIG.PACK_TIME, 0xffd166);
    },
    update(st, dt) {
      st.workedThisFrame = false;
      if (readyToBox(st.item?.gpu)) st.bar.set(st.item.gpu.boxed ? 1 : st.progress, st.item.gpu.boxed ? 0x86e2c6 : 0xffd166);
      st.working = Math.max(0, (st.working ?? 0) - dt);
    },
    animate(st, dt, t) {
      // cardboard flaps flap while boxing
      const w = st.working > 0 ? Math.sin(t * 30) * 0.4 : 0;
      st.anim.tape.rotation.z = w;
    },
  },

  X: {
    type: 'trash', label: 'TRASH', color: 0x8a8a9a, tag: '#fff4dc',
    onGrab(st, player, ctx) {
      if (!player.item) return true;
      disposeItem(player.item);
      player.item = null;
      st.anim.lidKick = 1;
      ctx.bus.emit('item:trashed', { player });
      return true;
    },
    animate(st, dt) {
      const a = st.anim;
      a.lidKick = Math.max(0, (a.lidKick ?? 0) - dt * 3);
      a.lid.rotation.x = -a.lidKick * 1.1;
    },
  },

  D: {
    type: 'delivery', label: 'PICKUP', color: C.neonGreen, tag: '#35c46a',
    onGrab(st, player, ctx) {
      if (!isBoxed(player.item) || !readyToBox(player.item.gpu)) {
        ctx.toast('Bring a boxed GPU to PICKUP.', 'warn');
        return true;
      }
      if (ctx.customers.tryDeliver(player.item, player)) {
        disposeItem(player.item);
        player.item = null;
      }
      return true;
    },
  },

  R: {
    type: 'resume', label: 'RESUMES', color: C.neonPink, tag: '#ff4fa3',
    onGrab(st, player, ctx) {
      ctx.customers.openReview(player);
      return true;
    },
  },
};

const heatWarningMarks = [CONFIG.HEAT_WARNING_TIME, 2, 1];

export function isOverheating(st) {
  return st.type === 'etcher' && st.item?.kind === 'chip' && st.progress >= CONFIG.BURN_TIME - CONFIG.HEAT_WARNING_TIME;
}

export function canBox(st, player) {
  return st?.type === 'pack' && !st.fire && !player.item && st.item?.kind === 'gpu'
    && readyToBox(st.item.gpu) && !st.item.gpu.boxed && !!gpuTier(st.item.gpu);
}

export function stationStatus(st) {
  if (st.fire) return st.fire.sprayed > 0 ? 'Extinguishing' : 'On fire';
  if (st.type === 'solder') {
    if (st.solderTask) return 'Soldering';
    if (st.solderPart) return 'Parts ready';
  }
  if (st.type === 'etcher') {
    if (st.item?.kind === 'wafer') return 'Etching';
    if (st.item?.kind === 'chip') return isOverheating(st) ? 'Overheating' : 'Chip ready';
    if (st.item?.kind === 'burnt') return 'Scrap';
  }
  if (st.type === 'pack' && st.item) {
    if (st.item.gpu.boxed) return 'Boxed';
    if (!readyToBox(st.item.gpu)) return 'Needs testing';
    if (st.working > 0) return 'Boxing';
    return st.progress > 0 ? 'Boxing paused' : 'Ready to box';
  }
  return '';
}

const statusColors = {
  Etching: '#8fd0ff', 'Chip ready': '#86e2c6', Overheating: '#ff845f', Scrap: '#ff845f',
  'On fire': '#ff634a', Extinguishing: '#8fd0ff', Boxed: '#86e2c6',
  'Ready to box': '#f4ce83', Boxing: '#f4ce83', 'Boxing paused': '#f4ce83',
  Soldering: '#f4ce83', 'Parts ready': '#86e2c6',
};
const statusStyles = new Map();

export function updateStationStatus(st) {
  const text = stationStatus(st);
  if (!text) {
    if (st.statusLabel) st.statusLabel.visible = false;
    return;
  }
  if (!statusStyles.has(text)) {
    const style = makeLabel(text, { color: statusColors[text], height: 0.3 });
    style.material.depthTest = false;
    statusStyles.set(text, style);
  }
  const style = statusStyles.get(text);
  if (!st.statusLabel) {
    st.statusLabel = new THREE.Sprite(style.material);
    st.statusLabel.position.set(0, CONFIG.COUNTER_H + 0.64, 0);
    st.statusLabel.renderOrder = 8;
    st.mesh.add(st.statusLabel);
  }
  st.statusLabel.material = style.material;
  st.statusLabel.scale.copy(style.scale);
  st.statusLabel.visible = true;
}

// ---------- belt visuals ----------
let beltTex = null;
function getBeltTexture() {
  if (beltTex) return beltTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#3a3654'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#ffd23f';
  // a chevron pointing toward -v (= the belt's forward after mapping)
  g.beginPath(); g.moveTo(14, 44); g.lineTo(32, 22); g.lineTo(50, 44); g.lineTo(42, 44); g.lineTo(32, 32); g.lineTo(22, 44); g.closePath(); g.fill();
  beltTex = new THREE.CanvasTexture(c);
  beltTex.colorSpace = THREE.SRGBColorSpace;
  beltTex.wrapS = beltTex.wrapT = THREE.RepeatWrapping;
  beltTex.repeat.set(1, 1.5);
  return beltTex;
}
let beltMat = null;
function beltAnimate(st, dt, t) {
  // the shared texture scrolls once per frame (first belt to animate moves it)
  const f = t;
  if (beltTex && beltTex.userData.stamp !== f) {
    beltTex.userData.stamp = f;
    beltTex.offset.y = (beltTex.offset.y - dt / CONFIG.CONVEYOR_TIME * 1.5) % 1;
  }
  const a = st.anim;
  const want = Math.atan2(-st.dir.x, -st.dir.z);
  let d = want - a.top.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  a.top.rotation.y += d * Math.min(1, dt * 8);
}

let cabinetMaterial;
function cabinetFinish() {
  if (cabinetMaterial) return cabinetMaterial;
  const canvas = document.createElement('canvas');canvas.width = 256;canvas.height = 256;
  const g = canvas.getContext('2d');
  const shade = g.createLinearGradient(0, 0, 256, 0);
  shade.addColorStop(0, '#344d47');shade.addColorStop(.5, '#49635b');shade.addColorStop(1, '#344d47');
  g.fillStyle = shade;g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#203a32';g.lineWidth = 2;g.strokeRect(15, 16, 226, 224);
  g.fillStyle = '#c4d1c0';g.fillRect(185, 38, 35, 5);
  g.fillStyle = '#233e35';
  for (let i = 0; i < 6; i++) g.fillRect(35, 165 + i * 8, 94, 3);
  g.fillStyle = '#97cfae';g.fillRect(35, 37, 9, 5);
  const map = new THREE.CanvasTexture(canvas);map.colorSpace = THREE.SRGBColorSpace;
  cabinetMaterial = new THREE.MeshStandardMaterial({ map, roughness: .43, metalness: .22 });
  return cabinetMaterial;
}
function roundedEnclosure(w, h, d, material) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(.035, h / 3)), material);
  mesh.castShadow = true;mesh.receiveShadow = true;
  return mesh;
}

/** Build the station object + mesh. */
export function buildStation(def, ch) {
  const T = CONFIG.TILE, H = CONFIG.COUNTER_H;
  const color = def.color ?? C.counterTop;
  const anim = {};
  const mesh = group(
    at(roundedEnclosure(T * 0.96, H - 0.16, T * 0.96, cabinetFinish()), 0, (H - 0.16) / 2 + 0.08, 0),
    at(box(T * 0.9, 0.08, T * 0.9, 0x1c1a2e), 0, 0.04, 0),                    // kick plate
    at(box(T * 0.7, 0.05, 0.02, 0x334c58), 0, H * 0.55, T * 0.485),           // front panel seam
    at(box(T * 1.01, 0.03, T * 1.01, 0x1c1a2e), 0, H - 0.095, 0),             // ink edge under the top
    at(roundedEnclosure(T, 0.08, T, mat(C.counterTop, { rough: 0.32, metal: 0.18 })), 0, H - 0.04, 0),
  );

  switch (def.type) {
    case 'crate': {
      mesh.add(at(box(T * 0.82, 0.22, T * 0.82, 0x667c6b), 0, H + 0.11, 0));
      for (const s of [-1, 1]) {
        mesh.add(at(box(T * 0.84, 0.05, 0.05, 0x8a9e86), 0, H + 0.12, s * T * 0.39));
        mesh.add(at(box(0.05, 0.05, T * 0.84, 0x8a9e86), s * T * 0.39, H + 0.12, 0));
      }
      mesh.add(at(box(T * 0.7, 0.01, T * 0.7, 0x263e32), 0, H + 0.225, 0));
      // mini parts poking out of the crate, so you can tell crates apart at a glance
      const icons = [[-0.16, -0.1, 0.4], [0.14, 0.12, -0.5], [0.02, -0.02, 0.1]];
      for (const [x, z, r] of icons) {
        const it = createItem(def.dispense);
        it.mesh.scale.setScalar(0.62);
        it.mesh.position.set(x, H + 0.24, z);
        it.mesh.rotation.set(0.12, r, 0.05);
        mesh.add(it.mesh);
      }
      mesh.add(at(box(T * 0.4, 0.06, 0.02, mat(color)), 0, H + 0.11, T * 0.415)); // colour tag
      break;
    }
    case 'extinguisher': {
      mesh.add(at(box(T * 0.86, 0.06, T * 0.86, 0xfff4dc), 0, H + 0.03, 0));
      mesh.add(at(box(0.5, 0.9, 0.06, 0xcc2a30), 0, H + 0.45, -T * 0.4)); // red back board
      mesh.add(at(box(0.5, 0.06, 0.07, mat(0xff3030)), 0, H + 0.92, -T * 0.4));
      const ext = createItem('extinguisher');
      ext.mesh.position.set(0, H + 0.06, -0.12);
      ext.mesh.rotation.y = 0.5;
      mesh.add(ext.mesh);
      anim.ext = ext.mesh;
      break;
    }
    case 'conveyor': {
      mesh.add(at(box(T, 0.06, T, 0x1c1a2e), 0, H - 0.02, 0));
      const top = new THREE.Group();
      top.position.y = H + 0.012;
      if (!beltMat) beltMat = new THREE.MeshStandardMaterial({ map: getBeltTexture(), roughness: 0.8 });
      const surf = new THREE.Mesh(new THREE.PlaneGeometry(T * 0.8, T), beltMat);
      surf.rotation.x = -Math.PI / 2;
      surf.receiveShadow = true;
      top.add(surf);
      for (const s of [-1, 1]) top.add(at(box(0.07, 0.07, T, 0xffd23f), s * T * 0.43, 0.02, 0)); // rails
      top.add(at(box(T * 0.82, 0.02, 0.03, mat(0xffd166)), 0, 0.045, -T * 0.48)); // front lip glow
      top.rotation.y = Math.atan2(-def.dir[0], -def.dir[1]);
      mesh.add(top);
      anim.top = top;
      break;
    }
    case 'solder': {
      mesh.add(at(box(T * 0.88, 0.03, T * 0.88, 0x253e36), 0, H + 0.015, 0));
      mesh.add(at(box(T * 0.6, 0.012, T * 0.5, 0x3e8060), 0.02, H + 0.035, 0.05)); // ESD mat
      // iron stand + coiled holder + iron
      mesh.add(at(box(0.22, 0.05, 0.16, 0x444444), 0.38, H + 0.05, -0.36));
      mesh.add(at(cyl(0.05, 0.05, 0.18, 8, 0xb8c0cc, { metal: 0.8, rough: 0.3 }), 0.38, H + 0.16, -0.36));
      const iron = new THREE.Group();
      iron.position.set(0.3, H + 0.22, -0.32);
      iron.rotation.set(0.6, 0.6, 0.5);
      iron.add(at(cyl(0.035, 0.035, 0.22, 8, 0x1a1a1a), 0, 0.1, 0));
      iron.add(at(cyl(0.012, 0.02, 0.14, 6, 0xb8c0cc, { metal: 0.9 }), 0, -0.08, 0));
      const tip = at(box(0.025, 0.04, 0.025, neon(color, 3)), 0, -0.16, 0);
      iron.add(tip);
      mesh.add(iron);
      anim.tip = tip;
      // solder spool
      mesh.add(at(cyl(0.08, 0.08, 0.06, 10, 0xb8c0cc, { metal: 0.8 }), -0.4, H + 0.07, -0.38));
      mesh.add(at(cyl(0.03, 0.03, 0.07, 6, 0x7a5a3a), -0.4, H + 0.07, -0.38));
      break;
    }
    case 'etcher': {
      mesh.add(at(box(T * 0.88, 0.08, T * 0.88, 0x2f6bff), 0, H + 0.04, 0));
      // Open wafer bed keeps the chip visible from the shared camera.
      const glow = new THREE.MeshStandardMaterial({ color: 0x6a5acd, emissive: 0x6a5acd, emissiveIntensity: 0.6, flatShading: true });
      for (const side of [-1, 1]) {
        mesh.add(at(box(0.06, 0.12, T * 0.8, glow), side * T * 0.4, H + 0.1, 0));
      }
      const ring = at(cyl(T * 0.32, T * 0.32, 0.02, 12, 0x1a1530), 0, H + 0.09, 0);
      ring.add(at(box(T * 0.6, 0.012, 0.03, mat(0x29f0ff)), 0, 0.012, 0));
      mesh.add(ring);
      anim.glow = glow; anim.ring = ring;
      break;
    }
    case 'pack': {
      mesh.add(at(box(T * 0.88, 0.03, T * 0.88, 0x8a6a42), 0, H + 0.015, 0));
      mesh.add(at(box(0.3, 0.06, 0.24, 0xb08a5a), -0.38, H + 0.05, -0.38)); // flat-packed boxes
      mesh.add(at(box(0.3, 0.06, 0.24, 0xc09a6a), -0.37, H + 0.11, -0.36));
      const tape = new THREE.Group();
      tape.position.set(0.38, H + 0.08, -0.36);
      tape.add(at(cyl(0.08, 0.08, 0.06, 10, 0xd9c08a), 0, 0, 0));
      tape.add(at(box(0.14, 0.03, 0.03, 0xff3030), 0.06, 0.04, 0));
      tape.children[0].rotation.x = Math.PI / 2;
      mesh.add(tape);
      anim.tape = tape;
      break;
    }
    case 'cooling':
    case 'test': {
      mesh.add(at(box(T * 0.88, 0.03, T * 0.88, color), 0, H + 0.015, 0));
      mesh.add(at(box(T * 0.65, 0.025, T * 0.48, 0x253e36), 0, H + 0.035, 0.02));
      if (def.type === 'test') {
        mesh.add(at(box(0.5, 0.28, 0.09, 0x1c1a2e), 0, H + 0.17, -0.36));
        mesh.add(at(box(0.38, 0.16, 0.02, color), 0, H + 0.17, -0.31));
      }
      break;
    }
    case 'trash': {
      mesh.add(at(cyl(0.4, 0.34, 0.16, 10, 0x8a8aa0), 0, H + 0.08, 0));
      mesh.add(at(cyl(0.32, 0.32, 0.02, 10, 0x050507), 0, H + 0.165, 0));
      const lid = new THREE.Group();
      lid.position.set(0, H + 0.17, -0.36);
      lid.add(at(box(0.66, 0.03, 0.66, 0x35c46a), 0, 0, 0.33));
      lid.add(at(box(0.14, 0.04, 0.04, mat(0xff3030)), 0, 0.03, 0.55));
      mesh.add(lid);
      anim.lid = lid;
      break;
    }
    case 'delivery': {
      mesh.add(at(box(T * 0.9, 0.03, T * 0.9, 0x35c46a), 0, H + 0.015, 0));
      mesh.add(at(box(0.1, 1.2, 0.1, mat(color)), -T / 2 + 0.05, H + 0.6, 0));
      mesh.add(at(box(0.1, 1.2, 0.1, mat(color)), T / 2 - 0.05, H + 0.6, 0));
      mesh.add(at(box(T, 0.08, 0.08, mat(color)), 0, H + 1.2, 0));
      for (let i = 0; i < 3; i++) mesh.add(at(box(0.18, 0.02, 0.04, mat(0xfff4dc)), 0, H + 0.03, 0.3 - i * 0.24)); // arrows
      break;
    }
    case 'resume': {
      mesh.add(at(box(0.5, 0.04, 0.56, 0x3a2a1a), 0, H + 0.02, 0));        // clipboard tray
      mesh.add(at(box(0.4, 0.03, 0.48, 0xf5f0e6), 0.02, H + 0.05, 0));
      mesh.add(at(box(0.38, 0.03, 0.46, 0xe8e0d0), -0.02, H + 0.075, 0.02));
      for (let i = 0; i < 4; i++) mesh.add(at(box(0.24, 0.005, 0.02, 0x8a8a9a), -0.02, H + 0.093, -0.12 + i * 0.07));
      mesh.add(at(box(0.12, 0.04, 0.06, 0xb8c0cc, { metal: 0.8 }), -0.02, H + 0.1, -0.2)); // clip
      mesh.add(at(cyl(0.08, 0.1, 0.06, 8, 0xd4af37, { metal: 0.8, rough: 0.3 }), 0.38, H + 0.03, 0.32)); // service bell
      mesh.add(at(cyl(0.015, 0.015, 0.04, 6, 0xd4af37, { metal: 0.8 }), 0.38, H + 0.08, 0.32));
      break;
    }
  }

  // highlight square shown when a cook is facing this station
  const highlight = at(box(T * 1.02, 0.02, T * 1.02, mat(0xffffff)), 0, H + 0.005, 0);
  highlight.visible = false;
  highlight.castShadow = false;
  mesh.add(highlight);

  const bar = makeBar();
  bar.object.position.set(0, H + 0.95, 0);
  mesh.add(bar.object);

  let label = null;
  if (def.label) {
    label = makeLabel(def.label, { color: def.tag ?? '#fff4dc', height: 0.36 });
    label.position.set(0, H + 1.3, 0);
    label.renderOrder = 8;
    mesh.add(label);
  }

  const st = {
    def, ch, type: def.type, mesh, highlight, bar, label, anim,
    gx: 0, gz: 0, x: 0, z: 0,
    item: null, progress: 0,
    fire: null,                       // { t, hp, spread, fx } while burning (see hazards.js)
    dir: def.dir ? { x: def.dir[0], z: def.dir[1] } : null,
  };
  return st;
}
