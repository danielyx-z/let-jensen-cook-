// Grab / work rules shared by both cooks (Overcooked-style).
import { createItem, combine, canCombine, describeItem, disposeItem, ITEM_NAMES, isBoxed } from './items.js';
import { canBox, stationStatus } from './stations.js';
import { acceptsSolderPart } from './solder.js';

export function interactionPrompt(ctx, player) {
  const st = player.target;
  const held = player.item;
  const tool = held?.kind === 'extinguisher';
  const fire = tool && ctx.kitchen.hazards.target(player);
  if (player.busy) return { detail: ctx.kitchen.solder.isActive(player) ? 'Soldering'
    : ctx.kitchen.manufacturing.isActive(player) ? 'Running diagnostics' : 'Buyer screening' };
  if (fire) return { detail: stationStatus(fire), key: 'work', action: 'Hold to extinguish' };
  if (!st) {
    if (tool) return { detail: 'Aisle', action: 'Face a burning station' };
    if (held && ctx.kitchen.throwTarget(player)) return { detail: 'Aisle', key: 'grab', action: 'Throw toward station' };
    return { detail: 'Aisle' };
  }

  const item = st.item;
  const name = st.def.label ?? (st.type === 'conveyor' ? 'Conveyor' : 'Counter');
  const status = stationStatus(st);
  const beltDirection = st.dir?.x ? (st.dir.x > 0 ? 'Right' : 'Left') : (st.dir?.z > 0 ? 'Down' : 'Up');
  const detail = status ? `${name} • ${status}`
    : st.type === 'conveyor' ? `${name} • ${st.warnT > 0 ? 'Reversing soon' : beltDirection}` : name;
  const grab = (action) => ({ detail, key: 'grab', action });
  const hint = (action) => ({ detail, action });
  if (st.fire) return hint('Get the extinguisher');
  if (st.type === 'etcher') {
    if (item?.kind === 'wafer') return hint('Wait for the chip');
    if (held) return held.kind === 'wafer' && !item ? grab('Load wafer and etch') : hint(st.def.reject());
    if (item) return grab(item.kind === 'burnt' ? 'Take scrap to Trash' : 'Take chip');
    return hint('Collect a raw wafer from WAFERS');
  }
  if (st.type === 'delivery') {
    if (isBoxed(held)) return grab('Ship boxed GPU');
    return hint('Bring a boxed GPU');
  }
  if (st.type === 'resume') return grab('Review buyer');
  if (st.type === 'trash') return held ? grab('Discard held item') : hint('Bring scrap or spare parts');
  if (st.type === 'solder') {
    if (st.solderTask) return hint('Fixture in use');
    if (st.solderPart) {
      if (held) return hint('Free your hands to solder');
      return { detail, key: 'work', action: 'Start soldering' };
    }
    if (held && acceptsSolderPart(st, held)) return grab(`Load ${describeItem(held)}`);
  }
  if (st.manufacturingTask) return hint('Station in use');
  if (!held && st.type === 'cooling' && item?.gpu.cooler && !item.gpu.cooled) {
    return { detail, key: 'work', action: 'Start Let Jensen Cool' };
  }
  if (!held && st.type === 'test' && item?.gpu.cooled && !item.gpu.tested) {
    return { detail, key: 'work', action: 'Start Benchmark or Bankruptcy' };
  }
  if (canBox(st, player)) return { detail, key: 'work', action: 'Hold to box GPU' };
  if (st.type === 'pack' && item && held && !item.gpu.boxed) return hint('Free your hands to box');
  if (!held) {
    if (item) return grab(`Take ${describeItem(item)}`);
    if (st.def.dispense) return grab(`Take ${ITEM_NAMES[st.def.dispense]}`);
    if (st.type === 'solder') return hint('Bring a board and chip');
    if (st.type === 'pack') return hint('Bring a tested GPU');
    if (st.type === 'test') return hint('Bring a cooled GPU');
    if (st.type === 'cooling') return hint('Bring a GPU and its cooler');
    return hint('Empty surface');
  }
  if (st.def.dispense === held.kind) return grab(`Return ${ITEM_NAMES[held.kind]}`);
  if (!item) {
    if (st.def.accepts?.(held, st, ctx)) return grab(`Place ${describeItem(held)}`);
    return hint(st.def.reject?.(st, held) ?? 'Use a work surface');
  }
  if (canCombine(item, held, st) || canCombine(held, item, st)) {
    const component = held.kind === 'gpu' ? item.kind : held.kind;
    if (component === 'board' || component === 'chip') return grab('Solder board and chip');
    return grab(`Fit ${ITEM_NAMES[component]}`);
  }
  const gpu = item.kind === 'gpu' ? item.gpu : held.gpu;
  const part = item.kind === 'gpu' ? held : item;
  if (gpu && !gpu.cooler) {
    if (part.kind === 'liquid') return hint('Liquid cooling needs 2 VRAM');
    if (part.kind === 'fan') return hint('2 VRAM needs liquid cooling');
    if (part.kind === 'vram') return hint(gpu.vram >= 2 ? 'GPU already has 2 VRAM' : 'Fit VRAM at Solder');
  }
  if (gpu?.cooler && part.kind === 'vram') return hint('Fit VRAM before the cooler');
  if ([item.kind, held.kind].includes('board') && [item.kind, held.kind].includes('chip')) {
    return hint('Solder the board and chip at Solder');
  }
  return hint('Surface occupied');
}

/** Attach an item to the cook's hands. */
export function holdItem(player, item) {
  player.item = item;
  player.group.add(item.mesh);
  item.mesh.position.set(0, 0.95, 0.42);
  item.mesh.rotation.set(0, 0, 0);
  item.mesh.scale.setScalar(1);
}

/** "Grab" pressed while facing station `st` (may be null). */
export function interactGrab(ctx, player, st) {
  const { kitchen, bus } = ctx;
  if (!st) {
    // nothing in front + holding something: throw it (lands on the first station in line, if it fits)
    if (player.item && player.item.kind !== 'extinguisher') kitchen.throwItem?.(player);
    return;
  }
  if (st.fire) {
    // burning stations can't be used
    if (player.item?.kind !== 'extinguisher') ctx.toast('It\'s on fire! Grab the extinguisher and hold Work.', 'warn');
    else ctx.toast('Hold Work to spray!', 'info');
    return;
  }
  if (st.manufacturingTask) {
    ctx.toast('This station is in use.', 'info');
    return;
  }
  if (st.def.onGrab?.(st, player, ctx)) return;

  // empty hands: take what's on the station, or take from a crate
  if (!player.item) {
    if (st.type === 'etcher' && st.item?.kind === 'wafer') return;
    if (st.item) {
      holdItem(player, kitchen.takeItem(st));
      bus.emit('item:pickup', { player, station: st, item: player.item });
    } else if (st.def.dispense) {
      holdItem(player, createItem(st.def.dispense));
      bus.emit('item:pickup', { player, station: st, item: player.item });
    }
    return;
  }

  const held = player.item;

  // station empty: put it down
  if (!st.item) {
    if (st.def.accepts?.(held, st, ctx)) {
      player.item = null;
      kitchen.placeItem(st, held, player);
      bus.emit('item:place', { player, station: st, item: held });
    } else if (st.def.dispense === held.kind) {
      // return a part to its own crate
      player.item = null;
      disposeItem(held);
    } else if (st.def.reject) {
      ctx.toast(st.def.reject(st, held), 'warn');
    }
    return;
  }

  // both full: try to combine (result stays where the "base" was)
  if (combine(st.item, held, st)) {
    player.item = null;
    disposeItem(held);
    bus.emit('item:combine', { player, station: st, item: st.item });
  } else if (combine(held, st.item, st)) {
    disposeItem(kitchen.takeItem(st));
    player.item = null;
    kitchen.placeItem(st, held);
    bus.emit('item:combine', { player, station: st, item: held });
  } else if (st.def.reject) {
    ctx.toast(st.def.reject(st, held), 'warn');
  }
}

/** "Work" held while facing station `st` (may be null). */
export function interactWork(ctx, player, st, dt) {
  if (player.item?.kind === 'extinguisher') {
    const { hazards } = ctx.kitchen;
    hazards.spray(player, hazards.target(player), dt);
    return;
  }
  if (st?.fire) return;
  st?.def.onWork?.(st, player, dt, ctx);
}
