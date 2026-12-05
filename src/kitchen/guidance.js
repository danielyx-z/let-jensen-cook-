// A shared order guide, derived from the items on the factory floor and in both cooks' hands.
import * as THREE from 'three';
import { GPU_TIERS } from '../core/config.js';
import { canCombine, isBoxed } from './items.js';
import { acceptsSolderPart } from './solder.js';

const names = {
  wafer: 'raw wafer', chip: 'GPU chip', burnt: 'burnt chip', board: 'circuit board', vram: 'VRAM',
  fan: 'basic fan', liquid: 'liquid cooler', extinguisher: 'extinguisher', gpu: 'GPU',
};
const keyLabel = (code) => ({ Period: '.', Slash: '/' }[code] ?? code.replace('Key', ''));
const check = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3 3 7-7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const bin = (kind) => ({ kind });
const machine = (type) => ({ type, accepts: (st) => !st.item });
const pickUp = ({ station, item }) => ({ target: station, instruction: `Pick up ${item.gpu?.boxed ? 'the boxed GPU' : names[item.kind]}`, key: 'grab' });

function stage(entry, type) {
  if (!entry.station) return { target: machine(type), instruction: `Place ${names[entry.item.kind]}`, key: 'grab' };
  const pickup = pickUp(entry);
  const destination = { cooling: 'COOLING', test: 'TEST GPU', pack: 'BOX IT' }[type];
  if (destination && entry.station.type !== type) pickup.instruction += ` for ${destination}`;
  return pickup;
}

function solderAction(st, instruction) {
  const task = st.solderTask;
  if (!task) return { target: st, instruction, key: 'work' };
  return {
    target: st,
    instruction: 'Heat each pad, then release in the green band',
    key: 'hold',
    player: task.player,
    progress: task.done.filter(Boolean).length / task.done.length,
  };
}

function joinParts(first, second, type) {
  const bench = [first.station, second.station].find((st) => st?.type === type);
  const other = bench === second.station ? first : second;
  if (bench) {
    return other.station ? pickUp(other) : {
      target: bench,
      instruction: type === 'cooling' ? `Attach ${names[second.item.kind]}` : `Load ${names[other.item.kind]}`,
      key: 'grab',
    };
  }
  const carried = [first, second].find((entry) => entry.carried);
  return stage(carried ?? first, type);
}

function buildProgress(recipe, items, handsFull, chipBurned) {
  const gpu = items
    .filter(({ item: { gpu } }) => gpu && gpu.vram <= recipe.vram &&
      (!gpu.cooler || (gpu.vram === recipe.vram && gpu.cooler === recipe.cooler)))
    .sort((a, b) => rank(b.item.gpu) - rank(a.item.gpu) ||
      Number(!!b.station?.solderPart) - Number(!!a.station?.solderPart))[0];
  const chip = items.find(({ item, station }) => item.kind === 'chip' && station?.solderPart)
    ?? items.find(({ item }) => item.kind === 'chip');
  const wafer = items.find(({ item, station }) => item.kind === 'wafer' && station?.type === 'etcher')
    ?? items.find(({ item }) => item.kind === 'wafer');
  const card = gpu?.item.gpu;
  const vram = card?.vram ?? 0;
  const part = (kind, bench) => items.find(({ item, station }) => item.kind === kind && bench && station === bench)
    ?? items.find(({ item }) => item.kind === kind);
  const choose = (step, action) => ({ step, vram, ...action });

  if (card?.boxed) return choose(5, gpu.station ? pickUp(gpu) : {
    target: machine('delivery'), instruction: 'Deliver the boxed GPU', key: 'grab',
  });
  if (card?.cooler && !card.cooled) {
    return choose(3, gpu.station?.type === 'cooling'
      ? manufacturingAction(gpu.station, 'Start Let Jensen Cool', 'Tap the cooling control until the GPU reaches 65°C')
      : stage(gpu, 'cooling'));
  }
  if (card?.cooled) {
    const type = card.tested ? 'pack' : 'test';
    if (gpu.station?.type !== type) return choose(4, stage(gpu, type));
    return choose(4, card.tested ? {
      target: gpu.station, instruction: 'Box the GPU', key: 'hold', progress: gpu.station.progress,
    } : manufacturingAction(gpu.station, 'Start Benchmark or Bankruptcy', 'Select and activate five green cores'));
  }
  if (card) {
    if (vram === recipe.vram) {
      const cooler = part(recipe.cooler, gpu.station);
      return choose(3, cooler ? joinParts(gpu, cooler, 'cooling')
        : handsFull && gpu.carried ? stage(gpu, 'cooling')
        : { target: bin(recipe.cooler), instruction: `Collect a ${names[recipe.cooler]}`, key: 'grab' });
    }
    const memory = part('vram', gpu.station);
    if (memory?.station && memory.station === gpu.station) {
      return choose(2, solderAction(gpu.station, 'Start soldering VRAM'));
    }
    return choose(2, memory ? joinParts(gpu, memory, 'solder')
      : handsFull && gpu.carried ? stage(gpu, 'solder')
      : { target: bin('vram'), instruction: `Collect ${recipe.vram - vram} more VRAM`, key: 'grab' });
  }
  if (chip) {
    const board = part('board', chip.station);
    if (chip.station?.type === 'etcher') return choose(2, { ...pickUp(chip), instruction: 'Grab the GPU chip before it burns' });
    if (chip.station && board?.station === chip.station) return choose(2, solderAction(chip.station, 'Start soldering the GPU chip'));
    return choose(2, board ? joinParts(chip, board, 'solder')
      : handsFull && chip.carried ? stage(chip, 'solder')
      : { target: bin('board'), instruction: 'Collect a circuit board', key: 'grab' });
  }
  if (wafer) {
    return choose(1, wafer.station?.type === 'etcher' ? {
      target: wafer.station, instruction: 'Etching… wait for the GPU chip', progress: wafer.station.progress,
    } : stage(wafer, 'etcher'));
  }
  return choose(0, { target: bin('wafer'), instruction: chipBurned ? 'Collect a replacement wafer' : 'Collect a raw wafer', key: 'grab' });
}

function manufacturingAction(station, start, running) {
  const task = station.manufacturingTask;
  if (!task) return { target: station, instruction: start, key: 'work' };
  const key = keyLabel(task.player.bindings.work);
  const instruction = station.type === 'cooling' ? `Tap ${key} or click to cool to 65°C`
    : `${running} with ${key}. Avoid red cores.`;
  return { target: station, instruction, player: task.player, progress: task.progress };
}

function rank(card) {
  return Number(card.boxed) * 16 + Number(card.tested) * 8 + Number(!!card.cooler) * 4 + Number(!!card.cooled) + card.vram;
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
  if (st.type === 'solder') {
    if (st.solderTask) return 'Soldering in progress';
    if (held && acceptsSolderPart(st, held)) return press(`Load ${names[held.kind]}`);
    if (st.solderPart) return `${work} · Start soldering`;
    if (!held && item) return press(`Pick up ${names[item.kind]}`);
    if (item?.kind === 'board') return 'Bring a GPU chip';
    if (item?.kind === 'chip') return 'Bring a circuit board';
    if (item?.gpu && !item.gpu.cooler) return 'Bring VRAM or pick up the GPU';
    return held?.kind === 'fan' || held?.kind === 'liquid' ? 'Attach the cooler at COOLING' : 'Bring a GPU chip and circuit board';
  }
  if (item?.kind === 'wafer' && st.type === 'etcher') return 'Etching…';
  if (st.manufacturingTask) return 'Station in use';
  if (st.type === 'cooling' && item?.gpu.cooler && !item.gpu.cooled) return `${work} · Start Let Jensen Cool`;
  if (st.type === 'test' && item?.gpu.cooled && !item.gpu.tested) return `${work} · Start benchmark`;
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
  if (st.type === 'resume') return press('Review a pending order');
  if (st.type === 'etcher') return 'Bring a raw wafer';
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
  arrow.scale.setScalar(1.45);
  arrow.renderOrder = 12;
  outline.renderOrder = 13;
  return arrow;
}

export function createGuidance(ctx, root, stations, flights, isSolid) {
  const panel = document.createElement('aside');
  panel.className = 'recipe-guide card';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'GPU recipe');
  panel.innerHTML = '<h2></h2><div class="recipe-dispatch"></div><div class="recipe-ingredients"></div><ol></ol><div class="recipe-next" aria-live="polite"></div><progress max="1" aria-label="Manufacturing progress" hidden></progress>';
  document.querySelector('#hud-right').prepend(panel);
  const [heading, dispatch, ingredients, steps, next, bar] = panel.children;

  const available = stations.filter(({ gx, gz }) =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !isSolid(gx + dx, gz + dz)));
  const arrow = makeArrow();
  arrow.name = 'recipe-guide-arrow';
  arrow.visible = false;
  root.add(arrow);

  let order, shipment, deliveredFor = 0, renderedRecipe, renderedStep, chipBurned = false;
  ctx.bus.on('order:delivered', ({ customer }) => {
    if (customer === order) {
      shipment = customer;
      deliveredFor = 1.1;
    }
  });
  ctx.bus.on('hazard:burn', () => { if (order) chipBurned = true; });
  function reset() {
    order = null;
    shipment = null;
    chipBurned = false;
    deliveredFor = 0;
    panel.hidden = true;
    arrow.visible = false;
  }
  ctx.bus.on('shift:end', reset);

  return {
    reset,
    stationHint(player) {
      return player.target ? stationHint(player, player.target, GPU_TIERS[order?.order.tier]) : '';
    },
    update(dt, clock) {
      deliveredFor = Math.max(0, deliveredFor - dt);
      const previous = order;
      order = deliveredFor ? shipment : ctx.customers.dispatchOrder;
      if (previous !== order) chipBurned = false;
      const recipe = GPU_TIERS[order?.order.tier];
      panel.hidden = !recipe;
      arrow.visible = false;
      if (!recipe) return;

      const items = [
        ...ctx.players.filter((p) => p.item).map(({ item }) => ({ item, carried: true })),
        ...stations.flatMap((station) => station.fire ? [] : [station.item, station.solderPart]
          .filter(Boolean).map((item) => ({ item, station }))),
        ...flights.map(({ item }) => ({ item })),
      ];
      const guide = deliveredFor
        ? { step: 6, vram: recipe.vram, instruction: order.remaining ? 'GPU delivered. Build the next unit.' : 'Order complete!' }
        : buildProgress(recipe, items, ctx.players.every((p) => p.item || p.busy), chipBurned);
      if (guide.step > 0) chipBurned = false;

      const orderTitle = order.resume.tierName;
      if (heading.textContent !== orderTitle) heading.textContent = orderTitle;
      const quantity = order.order.quantity;
      const detail = quantity > 1 ? ` · ${quantity - order.remaining}/${quantity} shipped` : '';
      const dispatchText = `${order.resume.name} · ${recipe.recipeName}${detail}`;
      if (dispatch.textContent !== dispatchText) dispatch.textContent = dispatchText;
      if (renderedRecipe !== recipe || renderedStep !== guide.step) {
        heading.style.borderColor = `#${recipe.color.toString(16).padStart(6, '0')}`;
        const assembly = recipe.vram ? 'Solder chip, board + VRAM' : 'Solder chip + board';
        const labels = ['Collect wafer', 'Etch chip', assembly, 'Cool to 65°C', 'Test + box', 'Deliver'];
        steps.innerHTML = labels.map((label, i) => {
          const status = i < guide.step ? 'done' : i === guide.step ? 'current' : 'upcoming';
          return `<li class="${status}"${status === 'current' ? ' aria-current="step"' : ''}><span class="recipe-mark">${status === 'done' ? check : ''}</span><span>${label}</span></li>`;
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
      let action = guide;
      let candidates = !target ? [] : target.mesh ? [target] : available.filter((st) => !st.fire &&
        matches(st) && (!target.accepts || target.accepts(st)));
      if (target && !candidates.length) {
        const blocked = available.filter(matches);
        candidates = blocked.filter((st) => !st.fire);
        if (candidates.length) {
          action = { instruction: 'Clear a spot for the next part', key: 'grab' };
        } else {
          const equipped = ctx.players.find((p) => p.item?.kind === 'extinguisher');
          action = equipped
            ? { instruction: 'Put out the fire', key: 'hold', player: equipped }
            : { instruction: 'Collect the extinguisher', key: 'grab' };
          candidates = equipped ? blocked : available.filter((st) => st.def.dispense === 'extinguisher' && !st.fire);
        }
      }
      if (action.key === 'grab' && (target?.kind || action !== guide) && ctx.players.every((p) => p.busy || p.item)) {
        const player = ctx.players.find((p) => !p.busy && p.item);
        const returns = player && available.filter((st) => st.def.dispense === player.item.kind && !st.fire);
        if (player) {
          action = { instruction: `Set down the ${names[player.item.kind]} to free your hands`, key: 'grab', player };
          candidates = returns.length ? returns : available.filter((st) => st.type === 'counter' && !st.item && !st.fire);
        }
      }
      let instruction = action.instruction;
      let nearest, distance = Infinity;
      for (const st of candidates) {
        for (const { pos } of action.player ? [action.player] : ctx.players) {
          const d = Math.hypot(pos.x - st.x, pos.z - st.z);
          if (d < distance) { distance = d; nearest = st; }
        }
      }
      if (nearest) {
        const keys = action.player ? [action.player] : ctx.players;
        const key = action.key === 'grab' ? 'grab' : 'work';
        const binding = keys.map((p) => keyLabel(p.bindings[key])).join(' or ');
        if (action.key) {
          const station = nearest.def.label ?? 'counter';
          const verb = action.key === 'hold' ? 'Hold' : 'Press';
          instruction = `${station} · ${verb} ${binding} to ${instruction[0].toLowerCase()}${instruction.slice(1)}`;
        }
        arrow.visible = true;
        arrow.position.set(nearest.x, 2.65 + Math.sin(clock * 5) * 0.10, nearest.z);
      }
      if (next.textContent !== instruction) next.textContent = instruction;
    },
  };
}
