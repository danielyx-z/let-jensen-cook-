import { CONFIG } from '../core/config.js';
import { keyLabel } from '../customers/reviewUI.js';
import { canCombine, combine, disposeItem } from './items.js';

const GREEN_START = 0.53;
const GREEN_END = 0.85;
const greenBand = (task) => !task.memory && task.index === 1 ? [0.62, 0.78] : [GREEN_START, GREEN_END];
function showGreenBand(task) {
  const [start, end] = greenBand(task);
  task.panel.style.setProperty('--green-start', `${start * 100}%`);
  task.panel.style.setProperty('--green-end', `${end * 100}%`);
  task.panel.querySelector('[data-solder-step]').textContent = task.memory ? 'One pass' : `Lead ${task.index + 1} of ${task.done.length}`;
}
const HEAT_PER_SECOND = 1.2;

export function acceptsSolderPart(st, item) {
  if (st.fire || st.solderPart || st.solderTask) return false;
  if (!st.item) return ['board', 'chip', 'gpu', 'vram'].includes(item.kind);
  if (![st.item.kind, item.kind].some((kind) => kind === 'chip' || kind === 'vram')) return false;
  if ([item.kind, st.item.kind].some((kind) => kind === 'fan')) return false;
  return canCombine(st.item, item, st) || canCombine(item, st.item, st);
}

export function stageSolderPart(st, item, kitchen) {
  if (!acceptsSolderPart(st, item)) return false;
  if (!st.item) {
    kitchen.placeItem(st, item);
  } else {
    st.solderPart = item;
    st.mesh.add(item.mesh);
    item.mesh.position.set(0.36, CONFIG.COUNTER_H + 0.12, -0.22);
    item.mesh.rotation.set(0, 0, 0);
    item.mesh.scale.setScalar(0.65);
  }
  return true;
}

export function takeSolderPart(st) {
  const item = st.solderPart;
  st.solderPart = null;
  return item;
}

export function createSolderTasks(ctx) {
  const root = document.getElementById('hud');
  const active = new Map();

  function close(task) {
    active.delete(task.player);
    task.station.solderTask = null;
    task.player.busy = false;
    task.panel.remove();
  }

  function finish(task) {
    const { station, player } = task;
    const kitchen = ctx.kitchen;
    const part = takeSolderPart(station);
    const first = station.item;
    if (task.memory) (first.kind === 'vram' ? first : part).modules = task.memoryCount;
    let result = combine(first, part, station);
    if (result) {
      disposeItem(part);
    } else {
      result = combine(part, first, station);
      if (result) {
        disposeItem(kitchen.takeItem(station));
        kitchen.placeItem(station, result);
      }
    }
    close(task);
    if (!result) {
      stageSolderPart(station, part, kitchen);
      return;
    }
    ctx.bus.emit('item:combine', { player, station, item: result });
    ctx.toast('Solder joints complete.', 'good');
  }

  ctx.bus.on('hazard:fire', ({ station }) => {
    if (station.solderTask) close(station.solderTask);
  });
  ctx.bus.on('item:burned', ({ station }) => {
    const part = takeSolderPart(station);
    if (part) disposeItem(part);
  });

  return {
    isActive: (player) => active.has(player),

    start(station, player) {
      if (player.busy || player.item || station.fire || !station.solderPart || station.solderTask) return;
      const memory = [station.item.kind, station.solderPart.kind].includes('vram');
      const count = memory ? 1 : 2;
      const keys = player.bindings;
      const gpu = station.item.gpu ?? station.solderPart.gpu;
      const maxMemory = memory ? 2 - gpu.vram : 0;
      const padKeys = memory ? `<span><kbd>${keyLabel(keys.left)}</kbd> <kbd>${keyLabel(keys.right)}</kbd> RAM amount</span>` : `<span><kbd>${keyLabel(keys.left)}</kbd> <kbd>${keyLabel(keys.right)}</kbd> Select pad</span>`;
      const panel = document.createElement('section');
      panel.className = 'solder-panel card';
      panel.dataset.operator = player.index;
      panel.innerHTML = `
        <header><strong>${memory ? 'Install RAM kit' : 'Solder GPU die'}</strong><span class="caption">${player.index === 0 ? 'Jensen' : 'Elon'}</span></header>
        ${memory ? `<p class="memory-selection">Install <strong data-memory-count>1</strong> module<span data-memory-model></span> · one pass</p>` : ''}
        <div class="caption" data-solder-step></div>
        <div class="solder-pads">${Array.from({ length: count }, (_, i) => `<span class="solder-pad">${i + 1}</span>`).join('')}</div>
        <div class="solder-gauge" role="img" aria-label="Heat gauge with a green target band"><i></i></div>
        <p class="solder-feedback" aria-live="polite">Release in the green band.</p>
        <footer><kbd>${keyLabel(keys.work)}</kbd> Heat ${padKeys}<span><kbd>${keyLabel(keys.grab)}</kbd> Exit</span></footer>`;
      root.appendChild(panel);
      const task = {
        station, player, panel, pads: [...panel.querySelectorAll('.solder-pad')],
        meter: panel.querySelector('.solder-gauge i'), feedback: panel.querySelector('.solder-feedback'),
        memory, memoryCount: 1, maxMemory,
        done: Array(count).fill(false), index: 0, heat: 0, cooldown: 0, heating: false, ready: false,
      };
      if (memory) task.panel.querySelector('[data-memory-model]').textContent = gpu.vram === 0 ? ' · H100' : ' · B200';
      showGreenBand(task);
      task.pads[0].classList.add('selected');
      active.set(player, task);
      station.solderTask = task;
      player.busy = true;
    },

    update(dt) {
      const { input } = ctx;
      for (const task of active.values()) {
        const { player, pads, done, feedback } = task;
        const [greenStart, greenEnd] = greenBand(task);
        const keys = player.bindings;
        if (input.wasPressed(keys.grab)) {
          input.consume(keys.grab);
          close(task);
          continue;
        }
        const down = input.isDown(keys.work);
        if (task.memory && !down && !task.heating) {
          const direction = Number(input.wasPressed(keys.right)) - Number(input.wasPressed(keys.left));
          if (direction) {
            task.memoryCount = Math.max(1, Math.min(task.maxMemory, task.memoryCount + direction));
            task.panel.querySelector('[data-memory-count]').textContent = task.memoryCount;
            const gpu = task.station.item.gpu ?? task.station.solderPart.gpu;
            task.panel.querySelector('[data-memory-model]').textContent = gpu.vram + task.memoryCount === 1 ? ' · H100' : ' · B200';
          }
        }
        if (!task.ready) {
          task.ready = !down;
          continue;
        }

        if (task.cooldown > 0) task.cooldown = Math.max(0, task.cooldown - dt);
        if (task.heating && !down) {
          if (task.heat >= greenStart && task.heat <= greenEnd) {
            done[task.index] = true;
            pads[task.index].classList.add('complete');
            if (!done.every(Boolean)) ctx.bus.emit('solder:joint');
            if (done.every(Boolean)) {
              finish(task);
              continue;
            }
            pads[task.index].classList.remove('selected');
            task.index = done.indexOf(false);
            pads[task.index].classList.add('selected');
            feedback.textContent = 'Joint set. Heat the next pad.';
          } else if (task.heat < greenStart) {
            feedback.textContent = 'Too cool. Try that pad again.';
            ctx.bus.emit('solder:rework');
          }
          task.heat = 0;
        }
        if (!down) {
          const direction = Number(input.wasPressed(keys.right)) - Number(input.wasPressed(keys.left));
          if (direction && pads.length > 1) {
            pads[task.index].classList.remove('selected');
            do { task.index = (task.index + direction + pads.length) % pads.length; } while (done[task.index]);
            pads[task.index].classList.add('selected');
          }
        }
        task.heating = down;
        if (down && !task.cooldown) {
          task.heat += dt * HEAT_PER_SECOND;
          if (task.heat > greenEnd) {
            task.heating = false;
            task.heat = 0;
            task.cooldown = 0.6;
            task.ready = false;
            feedback.textContent = 'Overheated. Release, then rework the pad.';
            ctx.bus.emit('solder:rework');
          }
        }
        showGreenBand(task);
        task.meter.style.left = `${Math.min(1, task.heat) * 100}%`;
      }
    },

    reset() {
      for (const task of active.values()) close(task);
    },
  };
}
