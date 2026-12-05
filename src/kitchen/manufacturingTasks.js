import { keyLabel } from '../customers/reviewUI.js';
import { refreshItemMesh } from './items.js';

const HOT = 120;
const SAFE = 65;
const COOL_REPEAT_TIME = 0.16;
const TARGET_CORES = 5;
const coolingLines = [
  'Jensen is cooking too hard.',
  'Please do not melt shareholder value.',
  'Your GPU is becoming a toaster.',
];
const benchmarkLines = ['Benchmark sponsored by ourselves.', 'Please ignore the smoke.', 'Shareholders are pleased.'];
// Each layout has five connected healthy cores and four faulty ones.
const layouts = [[0, 1, 4, 5, 8], [2, 1, 4, 3, 6], [6, 7, 4, 1, 0]];

function coolingPanel(task, tap) {
  const work = keyLabel(task.player.bindings.work);
  task.panel.innerHTML = `
    <div class="cooling-board" aria-hidden="true">
      <div class="cooling-chip"></div><div class="cooling-fan"><i></i></div>
      <div class="cooling-heat"><i></i><i></i><i></i></div>
    </div>
    <div class="task-readout"><output>${HOT}°C</output><span>Target ${SAFE}°C</span></div>
    <progress max="1" value="0" aria-label="Cooling progress"></progress>
    <p class="task-instructions">Hold or tap <kbd>${work}</kbd> to reach 65°C. Heat rises if you pause.</p>
    <p class="task-feedback">${coolingLines[0]}</p>
    <button type="button" class="task-button"><kbd>${work}</kbd> Tap to cool</button>`;
  task.panel.querySelector('button').addEventListener('click', tap);
  task.temperature = HOT;
  task.idle = 0;
  task.repeatIn = COOL_REPEAT_TIME;
  task.output = task.panel.querySelector('output');
  task.board = task.panel.querySelector('.cooling-board');
}

function benchmarkPanel(task, layout, activate) {
  const keys = task.player.bindings;
  const valid = layouts[layout % layouts.length];
  task.good = new Set(valid);
  task.completed = [];
  task.selected = valid[0];
  task.panel.innerHTML = `
    <p class="task-instructions">
      <kbd>${keyLabel(keys.up)}</kbd> <kbd>${keyLabel(keys.left)}</kbd>
      <kbd>${keyLabel(keys.down)}</kbd> <kbd>${keyLabel(keys.right)}</kbd> Select
      <kbd>${keyLabel(keys.work)}</kbd> Activate
    </p>
    <p class="task-instructions">Activate all five green cores. Avoid red.</p>
    <div class="core-grid" aria-label="Diagnostic cores"></div>
    <div class="task-readout"><output>0 / ${TARGET_CORES}</output><span>Faulty cores cost one point</span></div>
    <progress max="${TARGET_CORES}" value="0" aria-label="Benchmark progress"></progress>
    <p class="task-feedback">${benchmarkLines[0]}</p>`;
  task.output = task.panel.querySelector('output');
  const grid = task.panel.querySelector('.core-grid');
  task.cores = Array.from({ length: 9 }, (_, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.addEventListener('click', () => activate(i));
    grid.append(button);
    return button;
  });
  renderCores(task);
}

function renderCores(task) {
  task.cores.forEach((core, i) => {
    const done = task.completed.includes(i);
    const good = task.good.has(i);
    core.className = `core ${good ? 'healthy' : 'faulty'}${done ? ' activated' : ''}${i === task.selected ? ' selected' : ''}`;
    core.textContent = done ? '✓' : good ? '+' : '×';
    core.setAttribute('aria-label', `Core ${i + 1}: ${done ? 'activated' : good ? 'healthy' : 'faulty'}`);
  });
}

export function createManufacturingTasks(ctx) {
  const root = document.getElementById('hud');
  const active = new Map();
  let layout = 0;

  function close(task) {
    active.delete(task.player);
    task.station.manufacturingTask = null;
    task.station.bar.set(-1);
    task.player.busy = false;
    task.panel.remove();
  }

  function finish(task) {
    const { station, item, type } = task;
    if (active.get(task.player) !== task || station.fire || station.item !== item) return;
    if (type === 'cooling') item.gpu.cooled = true;
    else item.gpu.tested = true;
    refreshItemMesh(item);
    close(task);
    ctx.bus.emit('station:done', { station, item });
    ctx.toast(type === 'cooling' ? 'Let Jensen Cool!' : 'It runs Doom. Ship it.', 'good');
  }

  function setProgress(task, progress) {
    task.progress = progress;
    task.meter.value = progress * task.meter.max;
    task.station.bar.set(progress, 0x86e2c6);
  }

  function tap(task) {
    if (active.get(task.player) !== task) return;
    task.temperature = Math.max(SAFE, task.temperature - 5);
    task.idle = 0;
    task.repeatIn = COOL_REPEAT_TIME;
    updateCooling(task, 0);
    if (task.temperature <= SAFE) finish(task);
  }

  function updateCooling(task, dt) {
    task.idle += dt;
    if (task.idle > .38) task.temperature = Math.min(HOT, task.temperature + 8 * dt);
    const progress = (HOT - task.temperature) / (HOT - SAFE);
    const reading = `${Math.ceil(task.temperature)}°C`;
    if (task.output.textContent !== reading) task.output.textContent = reading;
    task.board.style.setProperty('--heat', (1 - progress).toFixed(2));
    task.board.classList.toggle('is-cooling', task.idle < .4 && progress > 0);
    const feedback = coolingLines[progress < .33 ? 0 : progress < .66 ? 1 : 2];
    if (task.feedback.textContent !== feedback) task.feedback.textContent = feedback;
    setProgress(task, progress);
  }

  function activate(task, i) {
    if (active.get(task.player) !== task) return;
    task.selected = i;
    if (!task.good.has(i)) {
      task.completed.pop();
      task.feedback.textContent = 'Faulty core. Please ignore the smoke.';
    } else if (!task.completed.includes(i)) {
      task.completed.push(i);
      task.feedback.textContent = benchmarkLines[task.completed.length > 2 ? 2 : 0];
    }
    task.output.textContent = `${task.completed.length} / ${TARGET_CORES}`;
    setProgress(task, task.completed.length / TARGET_CORES);
    renderCores(task);
    if (task.completed.length === TARGET_CORES) finish(task);
  }

  ctx.bus.on('hazard:fire', ({ station }) => {
    if (station.manufacturingTask) close(station.manufacturingTask);
  });

  return {
    isActive: (player) => active.has(player),

    start(station, player) {
      if (player.busy || station.fire || station.manufacturingTask || !station.item?.gpu) return;
      const type = station.type;
      const panel = document.createElement('section');
      panel.className = 'manufacturing-panel card';
      panel.dataset.operator = player.index;
      panel.dataset.mode = ctx.state.mode;
      const title = type === 'cooling' ? 'Let Jensen Cool' : 'Benchmark or Bankruptcy';
      panel.setAttribute('aria-label', title);
      const body = document.createElement('div');
      panel.innerHTML = `<header><strong>${title}</strong><span class="caption">${player.index === 0 ? 'Jensen' : 'Intern'}</span></header>`;
      panel.append(body);
      const task = { station, player, item: station.item, type, panel: body, progress: 0 };
      if (type === 'cooling') coolingPanel(task, () => tap(task));
      else benchmarkPanel(task, layout++, (i) => activate(task, i));
      task.panel = panel;
      task.feedback = panel.querySelector('.task-feedback');
      task.meter = panel.querySelector('progress');
      const exit = document.createElement('button');
      exit.type = 'button';
      exit.className = 'task-exit';
      exit.innerHTML = `<kbd>${keyLabel(player.bindings.grab)}</kbd> Exit`;
      exit.addEventListener('click', () => close(task));
      panel.append(exit);
      active.set(player, task);
      station.manufacturingTask = task;
      player.busy = true;
      ctx.input.consume(player.bindings.work);
      root.append(panel);
    },

    update(dt) {
      const { input } = ctx;
      for (const task of active.values()) {
        const keys = task.player.bindings;
        if (task.station.item !== task.item || input.wasPressed(keys.grab)) {
          input.consume(keys.grab);
          close(task);
          continue;
        }
        if (task.type === 'cooling') {
          if (input.isDown(keys.work)) task.repeatIn -= dt;
          else task.repeatIn = COOL_REPEAT_TIME;
          if (input.wasPressed(keys.work) || task.repeatIn <= 0) {
            input.consume(keys.work);
            tap(task);
          } else {
            updateCooling(task, dt);
          }
          continue;
        } else {
          const row = Math.floor(task.selected / 3);
          const col = task.selected % 3;
          const dx = Number(input.wasPressed(keys.right)) - Number(input.wasPressed(keys.left));
          const dy = Number(input.wasPressed(keys.down)) - Number(input.wasPressed(keys.up));
          if (dx || dy) {
            task.selected = Math.max(0, Math.min(2, row + dy)) * 3 + Math.max(0, Math.min(2, col + dx));
            renderCores(task);
          }
        }
        if (input.wasPressed(keys.work)) {
          input.consume(keys.work);
          activate(task, task.selected);
        }
      }
    },

    reset() {
      for (const task of active.values()) close(task);
      layout = 0;
    },
  };
}
