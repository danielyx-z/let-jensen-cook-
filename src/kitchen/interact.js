// Grab / work rules shared by both cooks (Overcooked-style).
import { createItem, combine, disposeItem } from './items.js';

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
    bus.emit('item:combine', { player, station: st, item: held });
  } else if (st.def.reject) {
    ctx.toast(st.def.reject(st, held), 'warn');
  }
}

/** "Work" held while facing station `st` (may be null). */
export function interactWork(ctx, player, st, dt) {
  if (player.item?.kind === 'extinguisher') {
    ctx.kitchen.hazards?.spray(player, st, dt);
    return;
  }
  if (st?.fire) return;
  st?.def.onWork?.(st, player, dt, ctx);
}
