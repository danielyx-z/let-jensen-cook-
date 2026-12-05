// A shared order guide, derived from the items on the factory floor and in both cooks' hands.
import * as THREE from 'three';
import { GPU_TIERS } from '../core/config.js';
import { canCombine, isBoxed } from './items.js';

const names = {
  wafer: 'raw wafer', chip: 'GPU chip', burnt: 'burnt chip', board: 'circuit board', vram: 'VRAM',
  fan: 'basic fan', liquid: 'liquid cooler', extinguisher: 'extinguisher', gpu: 'GPU',
};
const stationNames = { etcher: 'ETCHER', solder: 'ASSEMBLY', cooling: 'COOLING', test: 'TEST GPU', pack: 'BOX IT', delivery: 'PICKUP' };
const keyLabel = (code) => ({ Period: '.', Slash: '/' }[code] ?? code.replace('Key', ''));
const check = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3 3 7-7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function buildProgress(recipe, items, handsFull) {
  const gpu = items
    .filter(({ item: { gpu } }) => gpu && gpu.vram <= recipe.vram &&
      (!gpu.cooler || (gpu.vram === recipe.vram && gpu.cooler === recipe.cooler)))
    .sort((a, b) => rank(b.item.gpu) - rank(a.item.gpu))[0];
  const chip = items.find(({ item }) => item.kind === 'chip');
  const wafer = items.find(({ item, station }) => item.kind === 'wafer' && station?.type === 'etcher')
    ?? items.find(({ item }) => item.kind === 'wafer');
  const card = gpu?.item.gpu;
  const vram = card?.vram ?? 0;
  const step = card?.boxed ? 5 : card?.cooler ? 4 : card && vram === recipe.vram ? 3 : card || chip ? 2 : wafer ? 1 : 0;

  const part = (kind) => items.find(({ item }) => item.kind === kind);
  const bin = (kind) => ({ kind });
  const machine = (type, accepts) => ({ type, accepts });
  const move = (entry, type) => entry.station ?? machine(type, (st) => !st.item);
  const mergeAt = (first, second, type) => {
    const bench = [first.station, second.station].find((st) => st?.type === type);
    const openBench = machine(type, (st) => !st.item);
    if (!bench && handsFull && (first.carried || second.carried)) return openBench;
    const pickup = [first.station, second.station].find((st) => st && st !== bench);
    return pickup ?? bench ?? openBench;
  };

  let target, instruction, progress;
  if (step === 0) {
    target = bin('wafer');
    instruction = 'Collect a raw wafer';
  } else if (step === 1) {
    target = move(wafer, 'etcher');
    instruction = wafer.station?.type === 'etcher' ? 'Etching… grab the chip when ready' : 'Load the raw wafer into ETCHER';
    progress = wafer.station?.type === 'etcher' ? wafer.station.progress : undefined;
  } else if (step === 2 && !card) {
    const board = part('board');
    if (chip.station?.type === 'etcher') {
      target = chip.station;
      instruction = 'Grab the chip before it burns';
    } else if (!board && handsFull && chip.carried) {
      target = move(chip, 'solder');
      instruction = 'Set the chip down at ASSEMBLY';
    } else {
      target = board ? mergeAt(chip, board, 'solder') : bin('board');
      instruction = board ? 'Combine chip + board at ASSEMBLY' : 'Collect a circuit board';
    }
  } else if (step === 2) {
    const memory = part('vram');
    const missing = recipe.vram - vram;
    const stageGpu = !memory && handsFull && gpu.carried;
    target = stageGpu ? move(gpu, 'solder') : memory ? mergeAt(gpu, memory, 'solder') : bin('vram');
    instruction = stageGpu ? 'Set the GPU down at ASSEMBLY'
      : memory ? 'Install VRAM at ASSEMBLY' : `Collect ${missing} more VRAM`;
  } else if (step === 3) {
    const cooler = part(recipe.cooler);
    const stageGpu = !cooler && handsFull && gpu.carried;
    target = stageGpu ? move(gpu, 'cooling') : cooler ? mergeAt(gpu, cooler, 'cooling') : bin(recipe.cooler);
    instruction = stageGpu ? 'Set the GPU down at COOLING'
      : cooler ? 'Bring GPU + cooler to COOLING' : `Collect a ${names[recipe.cooler]}`;
  } else if (step === 4) {
    const type = card.tested ? 'pack' : 'test';
    target = move(gpu, type);
    instruction = gpu.station?.type === type
      ? (card.tested ? 'Hold Work to box the GPU' : 'Hold Work to test the GPU')
      : `Bring GPU to ${stationNames[type]}`;
    if (gpu.station?.type === type) progress = gpu.station.progress;
  } else {
    target = move(gpu, 'delivery');
    instruction = 'Bring the boxed GPU to PICKUP';
  }

  return { step, vram, target, instruction, progress };
}

function rank(card) {
  return Number(card.boxed) * 16 + Number(card.tested) * 8 + Number(!!card.cooler) * 4 + card.vram;
}

function stationHint(player, st, recipe) {
  const held = player.item;
  const item = st.item;
  const grab = keyLabel(player.bindings.grab);
  const work = keyLabel(player.bindings.work);
  const press = (action) => `${grab} · ${action}`;
  if (st.fire) return held?.kind === 'extinguisher' ? `Hold ${work} · Spray fire` : 'Get the extinguisher';
  if (st.type === 'delivery') return isBoxed(held) ? press('Deliver boxed GPU') : 'Bring a boxed GPU';
  if (st.type === 'trash') return held ? press('Discard held item') : '';
  if (item?.kind === 'wafer' && st.type === 'etcher') return 'Etching…';
  if (st.type === 'test' && item?.gpu.cooler && !item.gpu.tested) return `Hold ${work} · Test GPU`;
  if (st.type === 'pack' && item?.gpu.tested && !item.gpu.boxed) return `Hold ${work} · Box GPU`;
  if (!held && item) return press(`Pick up ${item.kind === 'gpu' && item.gpu.boxed ? 'boxed GPU' : names[item.kind]}`);
  if (st.def.dispense) {
    if (!held) return press(`Collect ${names[st.def.dispense]}`);
    return held.kind === st.def.dispense ? press(`Return ${names[held.kind]}`) : 'Set down your held item first';
  }
  if (item && held && (canCombine(item, held, st) || canCombine(held, item, st))) {
    if (recipe && st.type === 'cooling') {
      const card = item.gpu ?? held.gpu;
      if (card.vram < recipe.vram) return `For this order, add ${recipe.vram - card.vram} more VRAM before cooling`;
    }
    return press(st.type === 'cooling' ? 'Attach cooler' : 'Install component');
  }
  if (held && !item && st.def.accepts?.(held, st)) {
    if (st.type === 'etcher') return press('Load wafer and etch');
    return press(`Place ${names[held.kind]}`);
  }
  if (held && st.def.reject) return st.def.reject(st, held);
  if (st.type === 'resume') return press('Review a customer');
  if (st.type === 'etcher') return 'Bring a raw wafer';
  if (st.type === 'solder') return 'Bring a GPU chip and circuit board';
  if (st.type === 'cooling') return 'Bring a GPU and its cooler';
  if (st.type === 'test') return 'Bring a cooled GPU';
  if (st.type === 'pack') return 'Bring a tested GPU';
  return '';
}

function makeArrow() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.23, 0.16);
  shape.lineTo(-0.09, 0.16);
  shape.lineTo(-0.09, 0.36);
  shape.lineTo(0.09, 0.36);
  shape.lineTo(0.09, 0.16);
  shape.lineTo(0.23, 0.16);
  shape.lineTo(0, -0.10);
  shape.closePath();
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape),
    new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, depthTest: false }));
  const outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(shape.getPoints()),
    new THREE.LineBasicMaterial({ color: 0x1c1a2e, depthTest: false }));
  arrow.add(outline);
  arrow.renderOrder = 12;
  outline.renderOrder = 13;
  return arrow;
}

export function createGuidance(ctx, root, stations, flights, isSolid) {
  const panel = document.createElement('aside');
  panel.className = 'recipe-guide card';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'GPU recipe');
  panel.innerHTML = '<h2></h2><div class="recipe-ingredients"></div><ol></ol><div class="recipe-next" aria-live="polite"></div><progress max="1" aria-label="Manufacturing progress" hidden></progress>';
  document.querySelector('#hud').append(panel);
  const [heading, ingredients, steps, next, bar] = panel.children;

  const views = document.createElement('div');
  views.className = 'factory-hints';
  document.querySelector('#hud').append(views);
  const hints = [0, 1].map((i) => {
    const hint = document.createElement('div');
    hint.className = 'factory-hint card';
    hint.dataset.player = i + 1;
    views.append(hint);
    return hint;
  });

  const available = stations.filter(({ gx, gz }) =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !isSolid(gx + dx, gz + dz)));
  const arrow = makeArrow();
  arrow.name = 'recipe-guide-arrow';
  arrow.visible = false;
  root.add(arrow);

  let order, deliveredFor = 0, renderedRecipe, renderedStep;
  ctx.bus.on('order:delivered', ({ customer }) => {
    if (customer === order) deliveredFor = 1.1;
  });
  function reset() {
    order = null;
    deliveredFor = 0;
    panel.hidden = true;
    views.hidden = true;
    arrow.visible = false;
  }
  ctx.bus.on('shift:end', reset);

  return {
    reset,
    update(dt, clock) {
      deliveredFor = Math.max(0, deliveredFor - dt);
      if (!deliveredFor && order?.state !== 'approved') {
        order = ctx.customers.list.find((customer) => customer.state === 'approved');
      }
      const recipe = GPU_TIERS[order?.order.tier];
      views.hidden = false;
      views.dataset.split = ctx.players.length === 2;
      for (const [i, hint] of hints.entries()) {
        const player = ctx.players[i];
        let text = player?.target ? stationHint(player, player.target, recipe) : '';
        if (text && ctx.players.length === 2) text = `P${i + 1} · ${text}`;
        if (hint.textContent !== text) hint.textContent = text;
        hint.hidden = !text;
      }
      panel.hidden = !recipe;
      arrow.visible = false;
      if (!recipe) return;

      const items = [
        ...ctx.players.filter((p) => p.item).map(({ item }) => ({ item, carried: true })),
        ...stations.filter((st) => st.item && !st.fire).map((station) => ({ item: station.item, station })),
        ...flights.map(({ item }) => ({ item })),
      ];
      const guide = deliveredFor ? { step: 6, vram: recipe.vram, instruction: 'Delivered!' } : buildProgress(recipe, items, ctx.players.every((p) => p.item || p.busy));

      if (renderedRecipe !== recipe || renderedStep !== guide.step) {
        heading.textContent = recipe.name;
        heading.style.borderColor = `#${recipe.color.toString(16).padStart(6, '0')}`;
        const labels = ['Collect raw wafer', 'Etch GPU chip', 'Assemble chip + board', `Attach ${names[recipe.cooler]}`, 'Test + box GPU', 'Deliver at PICKUP'];
        steps.innerHTML = labels.map((label, i) => {
          const status = i < guide.step ? 'done' : i === guide.step ? 'current' : 'upcoming';
          return `<li class="${status}"${status === 'current' ? ' aria-current="step"' : ''}><span class="recipe-mark">${status === 'done' ? check : ''}</span>${label}</li>`;
        }).join('');
        renderedRecipe = recipe;
        renderedStep = guide.step;
      }
      const parts = `1 chip · 1 board · VRAM ${guide.vram}/${recipe.vram} · 1 ${names[recipe.cooler]}`;
      if (ingredients.textContent !== parts) ingredients.textContent = parts;
      bar.hidden = guide.progress === undefined;
      if (!bar.hidden) bar.value = guide.progress;

      const target = guide.target;
      const matches = (st) => target.kind ? st.def.dispense === target.kind : st.type === target.type;
      const candidates = !target ? [] : target.mesh ? [target] : available.filter((st) => !st.fire &&
        matches(st) && (!target.accepts || target.accepts(st)));
      let instruction = guide.instruction;
      if (target && !candidates.length) {
        const blocked = available.filter(matches);
        instruction = blocked.every((st) => st.fire) ? 'Get the extinguisher to clear the fire'
          : `Clear a spot at ${stationNames[target.type]}`;
        candidates.push(...blocked.filter((st) => !st.fire));
        if (!candidates.length) candidates.push(...available.filter((st) => st.type === 'extinguisher' && !st.fire));
      }
      if (next.textContent !== instruction) next.textContent = instruction;
      let nearest, distance = Infinity;
      for (const st of candidates) {
        for (const { pos } of ctx.players) {
          const d = Math.hypot(pos.x - st.x, pos.z - st.z);
          if (d < distance) { distance = d; nearest = st; }
        }
      }
      if (nearest) {
        arrow.visible = true;
        arrow.position.set(nearest.x, 2.65 + Math.sin(clock * 5) * 0.10, nearest.z);
      }
    },
  };
}
