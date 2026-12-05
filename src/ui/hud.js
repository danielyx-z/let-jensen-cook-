// Core HUD: timer, cash, reputation, stars, toasts, title + end screens.
import { BINDINGS, CONFIG, formatCash, GPU_TIERS } from '../core/config.js';
import { DAY_REACTIONS, dayReaction } from './dayReaction.js';
import { DAYS } from '../customers/campaign.js';
import { keyLabel } from '../customers/reviewUI.js';
import { describeItem } from '../kitchen/items.js';
import { interactionPrompt } from '../kitchen/interact.js';
import { itemIcon, recipeParts } from './recipeIcons.js';

export function starsFor(state, thresholds = CONFIG.STAR_CASH) {
  let s = 0;
  for (const t of thresholds) if (state.cash >= t) s++;
  if (state.rep < 20) s = Math.min(s, 1); // terrible reputation caps you at one star
  return s;
}

const star = (on) => `<span class="star${on ? ' on' : ''}" aria-hidden="true">★</span>`;
const rating = (score) => `<span class="rating" role="img" aria-label="${score} of 3 stars">${[0, 1, 2].map((i) => star(i < score)).join('')}</span>`;

const metric = (label, value, id = '') => `
  <div class="stat"${id ? ` id="${id}"` : ''}>
    <span class="caption">${label}</span>${value}
  </div>`;

const operatorNames = ['Jensen', 'Elon'];
const operatorPanels = operatorNames.map((name) => `
  <section class="operator-panel card">
    <div class="operator-readouts">
      <strong class="caption operator-name">${name}</strong>
      <span class="held-item" aria-label="Carrying"><span data-held-icon></span><span data-held></span></span>
    </div>
    <div data-facing></div>
    <div class="operator-action"><kbd data-key hidden></kbd><span data-action></span></div>
  </section>`).join('');

const guideSteps = [
  ['wafer', 'Etch', 'Press Grab at an empty ETCHER to start. Wafers are included. Grab the chip when ready.'],
  ['board', 'Solder', 'Load a board and chip. Press Work, then release heat in the green band on each pad.'],
  ['fan', 'Assemble', 'Set the chip down at SOLDER, collect a board, and finish assembly. Attach the matching cooler.'],
  ['gpu', 'Test + box', 'Only B200 needs TEST GPU: activate five healthy cores. Box every completed card at BOX IT.'],
  ['boxed', 'Ship', 'Take the box to Pickup for an approved buyer.'],
];

function setReadout(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

export function createHud(ctx) {
  const { state, bus, input } = ctx;
  const hud = document.getElementById('hud');
  const overlay = document.getElementById('overlay');

  hud.insertAdjacentHTML('beforeend', `
    <div class="topbar card" aria-label="Shift metrics">
      ${metric('Revenue', '<strong id="h-cash" class="reading">$0</strong>', 'h-cashcard')}
      ${metric('Shift clock', '<strong id="h-time" class="reading">4:00</strong><div id="h-stars"></div>', 'h-timer')}
      ${metric('Reputation', '<strong id="h-rep-value" class="reading"></strong><div class="meter" aria-hidden="true"><i id="h-rep"></i></div>', 'h-repcard')}
      <div class="stat" id="h-trump-card" hidden><span class="caption">Trump Patience</span><strong id="h-trump" class="reading"></strong></div>
    </div>
    <div id="toasts" aria-live="polite"></div>
    <div id="operator-dock" aria-label="Operator status">${operatorPanels}</div>
  `);
  const $ = (id) => document.getElementById(id);
  const elTime = $('h-time'), elTimer = $('h-timer'), elCash = $('h-cash'), elRep = $('h-rep'), elStars = $('h-stars');
  const elRepValue = $('h-rep-value');
  const elCashCard = $('h-cashcard'), elRepCard = $('h-repcard');
  const elTrumpCard = $('h-trump-card'), elTrump = $('h-trump');
  const elToasts = $('toasts');
  const dock = $('operator-dock');
  const readouts = [...dock.children].map((panel) => ({
    held: panel.querySelector('[data-held]'),
    icon: panel.querySelector('[data-held-icon]'),
    facing: panel.querySelector('[data-facing]'),
    key: panel.querySelector('[data-key]'),
    action: panel.querySelector('[data-action]'),
  }));
  // ---- shift notifications
  bus.on('toast', ({ text, kind = 'info' }) => {
    const d = document.createElement('div');
    d.className = `toast ${kind}`;
    d.textContent = text;
    elToasts.appendChild(d);
    while (elToasts.children.length > 2) elToasts.firstChild.remove();
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 320); }, 2400);
  });

  // ---- floating deltas so every number shows its change
  function delta(card, text, up) {
    const d = document.createElement('div');
    d.className = `delta ${up ? 'up' : 'down'}`;
    d.textContent = text;
    card.appendChild(d);
    setTimeout(() => d.remove(), 1500);
  }
  bus.on('score:add', ({ cash = 0, rep = 0 }) => {
    if (state.phase !== 'playing') return;
    if (cash) delta(elCashCard, `${cash > 0 ? '+' : '−'}${formatCash(Math.abs(cash))}`, cash > 0);
    if (rep) delta(elRepCard, `${rep > 0 ? '+' : '−'}${Math.abs(rep)}`, rep > 0);
  });

  function showTitle() {
    overlay.removeAttribute('data-guide');
    overlay.innerHTML = `
      <main class="title-screen">
        <div class="menu-art" aria-hidden="true"><div class="menu-orbit"></div><div class="menu-wafer"></div><span class="menu-art-label">Silicon dreams. Real pressure.</span></div>
        <div class="title-content">
          <div class="menu-eyebrow">A two-player factory game</div>
          <h1>Let Jensen <span>Cook</span></h1>
          <p>Build GPUs. Screen buyers. Ship before they walk.</p>
          <div class="title-actions">
            <button class="title-action primary" data-start-duo><span>Start Duo Run</span><kbd>Enter</kbd></button>
          </div>
          <button class="menu-sound" data-menu-sound>Enable ambient music <span>↗</span></button>
        </div>
        <table class="title-controls" aria-label="Keyboard controls">
          <thead><tr><td></td><th scope="col">Move</th><th scope="col">Grab</th><th scope="col">Work</th></tr></thead>
          <tbody>
            <tr><th scope="row">Jensen</th><td><kbd>W A S D</kbd></td><td><kbd>E</kbd></td><td><kbd>F</kbd></td></tr>
            <tr><th scope="row">Elon</th><td><kbd aria-label="Arrow keys">↑ ← ↓ →</kbd></td><td><kbd>.</kbd></td><td><kbd>/</kbd></td></tr>
          </tbody>
        </table>
      </main>`;
    overlay.style.display = 'flex';
    overlay.querySelector('[data-start-duo]').onclick = showGuide;
    overlay.querySelector('[data-menu-sound]').onclick = () => bus.emit('audio:enable');
    bus.emit('menu:show');
  }

  bus.on('audio:status', ({ enabled }) => {
    const button = overlay.querySelector('[data-menu-sound]');
    if (button) button.textContent = enabled ? 'Ambient music on · M to mute' : 'Enable ambient music ↗';
  });

  function showGuide() {
    input.consume('Enter');
    overlay.dataset.guide = '';
    overlay.innerHTML = `
      <main class="console production-guide" aria-labelledby="guide-title">
        <h1 id="guide-title">Build a GPU</h1>
        <ol class="guide-steps">${guideSteps.map(([icon, title, text]) => `
          <li>${itemIcon(icon)}<strong>${title}</strong><span>${text}</span></li>`).join('')}</ol>
        <div class="guide-recipes">${[['potato', GPU_TIERS.potato]].map(([tier, recipe]) => `
          <section style="--recipe-color:#${recipe.color.toString(16).padStart(6, '0')}">
            <h2>${recipe.recipeName} · ${recipe.name}</h2>${recipeParts(tier)}
          </section>`).join('')}</div>
        <p>${DAYS[0].intro}</p>
        <p class="guide-fire">${itemIcon('extinguisher')} Collect chips before they overheat. For a fire, take the extinguisher, face the flames, and hold Work.</p>
        <div class="actions">
          <button class="action primary" data-guide-continue>Start shift</button>
          <button class="action" data-guide-back>Back to menu</button>
        </div>
      </main>`;
    const button = overlay.querySelector('[data-guide-continue]');
    button.onclick = () => {
      input.consume('Enter');
      overlay.removeAttribute('data-guide');
      ctx.startShift();
    };
    overlay.querySelector('[data-guide-back]').onclick = showTitle;
    button.focus({ preventScroll: true });
  }

  function showEnd() {
    const final = state.dayNumber === DAYS.length - 1;
    const campaignTotals = state.results.reduce((total, day) => ({
      cash: total.cash + day.cash,
      rep: total.rep + day.rep / DAYS.length,
      delivered: total.delivered + day.delivered,
    }), { cash: 0, rep: 0, delivered: 0 });
    const summary = final ? campaignTotals : state;
    const thresholds = final
      ? DAYS[0].starCash.map((_, i) => DAYS.reduce((sum, day) => sum + day.starCash[i], 0))
      : state.day?.starCash;
    const patienceCap = state.trumpPatience < 40 ? 1 : state.trumpPatience < 70 ? 2 : 3;
    const earnedStars = starsFor(summary, thresholds);
    const s = final ? Math.min(earnedStars, patienceCap) : earnedStars;
    const next = state.day && !final;
    const passed = final && state.results.every((result, index) =>
      !result.illegalShipments && result.cash >= DAYS[index].starCash[0]);
    const heading = final ? (passed ? 'Campaign complete' : 'Campaign failed') : `Day ${state.dayNumber} complete`;
    const lastDay = state.results.at(-1);
    const news = state.day.newsWithoutShipment && !lastDay?.incidentFulfilled ? state.day.newsWithoutShipment : state.day.news;
    overlay.innerHTML = `
      <main class="console summary">
        <header class="console-header caption"><span class="status-light"></span> Shift report</header>
        <div class="summary-content">
          <h1>${heading}<span>.</span></h1>
          <div class="bigstars">${rating(s)}</div>
          <div class="results">
            ${metric('Revenue', `<strong class="reading">${formatCash(summary.cash)}</strong>`)}
            ${metric('Reputation', `<strong class="reading">${Math.round(summary.rep)}%</strong>`)}
            ${metric('Cards shipped', `<strong class="reading">${summary.delivered}</strong>`)}
          </div>
          <section class="campaign-news">
            ${next ? `<h2>Fab News</h2><p>${news}</p><p>${state.day.announcement}</p>` : `<p>${passed ? state.day.victory : state.day.defeat}</p>`}
            <p class="day-reaction"><strong>Trump · fictional game dialogue</strong><br>“${DAY_REACTIONS[dayReaction(state)]}”</p>
            <p><strong>Trump Patience ${state.trumpPatience}%</strong></p>
            ${state.day.patienceChange ? `<p>Scripted news event. Trump Patience ${state.day.patienceChange} percentage points.</p>` : ''}
            ${s < earnedStars ? `<p>Trump Patience capped the rating at ${s} ${s === 1 ? 'star' : 'stars'}.</p>` : ''}
          </section>
          <div class="actions">
            <button class="action primary" data-act="continue">${next ? 'Next Day' : 'Play Again'} <kbd>Enter</kbd></button>
            <button class="action" data-act="title">Main menu <kbd>Esc</kbd></button>
          </div>
        </div>
      </main>`;
    overlay.style.display = 'flex';
    const button = overlay.querySelector('[data-act=continue]');
    button.onclick = continueRun;
    overlay.querySelector('[data-act=title]').onclick = () => { state.phase = 'title'; showTitle(); };
    button.focus({ preventScroll: true });
  }

  function continueRun() {
    if (state.day && state.dayNumber < DAYS.length - 1) ctx.nextDay();
    else ctx.startShift();
  }

  window.addEventListener('keydown', (event) => {
    if (state.phase !== 'over' || event.code !== 'Enter' || event.target.closest?.('[data-act="title"]')) return;
    event.preventDefault();
    input.consume(event.code);
    if (!event.repeat) continueRun();
  });

  bus.on('shift:start', () => {
    overlay.style.display = 'none';
    overlay.innerHTML = '';
  });
  bus.on('lesson:show', ({ day, recipe }) => {
    const name = recipe ? GPU_TIERS[recipe].name : day.title;
    const detail = recipe
      ? `Use one RAM kit. Choose ${GPU_TIERS[recipe].vram} module${GPU_TIERS[recipe].vram === 1 ? '' : 's'} with Left / Right, then solder once before fitting the ${GPU_TIERS[recipe].cooler === 'liquid' ? 'liquid cooler' : 'fan'}.`
      : day.intro;
    overlay.innerHTML = `
      <main class="console production-guide" aria-labelledby="lesson-title">
        <h1 id="lesson-title">${name}</h1>
        <p>${detail}</p>
        ${recipe ? recipeParts(recipe) : `<h2>Government blacklist</h2><ul>${day.blacklist.map((name) => `<li>${name}</li>`).join('')}</ul>`}
        <div class="actions"><button class="action primary" data-lesson-continue>Continue <kbd>Enter</kbd></button></div>
      </main>`;
    overlay.style.display = 'flex';
    const button = overlay.querySelector('[data-lesson-continue]');
    button.onclick = () => {
      overlay.style.display = 'none';
      overlay.replaceChildren();
      ctx.resumeLesson();
    };
    button.focus({ preventScroll: true });
  });
  bus.on('intro:start', () => {
    overlay.innerHTML = `
      <div class="opening" aria-label="Opening cutscene">
        <div class="opening-skip"><kbd>Enter</kbd> Skip</div>
      </div>`;
    overlay.style.display = 'flex';
  });

  bus.on('intro:order', ({ resume, order, dialogue }) => {
    const opening = overlay.querySelector('.opening');
    opening.insertAdjacentHTML('beforeend', `
      <div class="opening-handoff">
        <p class="opening-line"><strong></strong><span>Here’s my shipment order.</span></p>
        <div class="opening-paper">
          <span class="caption">Shipment order</span>
          <strong class="opening-model"></strong>
          <span class="opening-total"></span>
        </div>
      </div>`);
    opening.querySelector('.opening-line strong').textContent = resume.name;
    opening.querySelector('.opening-line span').textContent = `“${dialogue}”`;
    opening.querySelector('.opening-model').textContent = `${order.quantity} × ${resume.tierName}`;
    opening.querySelector('.opening-total').textContent = formatCash(order.quantity * resume.price);
  });

  bus.on('intro:pullback', () => { overlay.querySelector('.opening-handoff')?.classList.add('leaving'); });

  bus.on('intro:end', () => {
    overlay.style.display = 'none';
    overlay.innerHTML = '';
  });

  bus.on('shift:end', () => { elToasts.replaceChildren(); showEnd(); });

  showTitle();

  // only touch the DOM when a value actually changes
  let lastTime = '', lastCash = -1, lastRep = -1, lastStars = -1, lastPatience = -1;

  return {
    update() {
      if (state.phase === 'title') {
        if (overlay.hasAttribute('data-guide')) {
          if (input.wasPressed('Escape')) showTitle();
        } else if (input.wasPressed('Enter')) showGuide();
      } else if (state.phase === 'lesson') {
        if (input.wasPressed('Enter')) overlay.querySelector('[data-lesson-continue]')?.click();
      } else if (state.phase === 'over') {
        if (input.wasPressed('Escape')) { state.phase = 'title'; showTitle(); }
      }

      const t = Math.max(0, Math.ceil(state.timeLeft));
      const time = state.training ? 'Untimed' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
      if (time !== lastTime) {
        elTime.textContent = time;
        elTimer.classList.toggle('urgent', state.phase === 'playing' && t <= 30);
        lastTime = time;
      }
      if (state.cash !== lastCash) {
        elCash.textContent = formatCash(state.cash);
        lastCash = state.cash;
      }
      const rep = Math.round(state.rep);
      if (rep !== lastRep) {
        elRepValue.textContent = `${rep}%`;
        elRep.style.width = `${rep}%`;
        elRep.classList.toggle('low', rep < 25);
        lastRep = rep;
      }
      const patience = state.trumpPatience;
      elTrumpCard.hidden = !state.day || state.phase !== 'playing';
      if (patience !== lastPatience) {
        elTrump.textContent = `${patience}%`;
        elTrumpCard.classList.toggle('low', patience < 70);
        lastPatience = patience;
      }
      const s = starsFor(state, state.day?.starCash);
      if (s !== lastStars) {
        elStars.innerHTML = rating(s);
        lastStars = s;
      }
      if (document.body.dataset.phase !== state.phase) document.body.dataset.phase = state.phase;
      if (state.phase === 'playing') {
        for (const player of ctx.players) {
          const { held, facing, icon, key, action } = readouts[player.index];
          const kind = player.item?.gpu?.boxed ? 'boxed' : player.item?.kind ?? '';
          if (icon.dataset.kind !== kind) {
            icon.dataset.kind = kind;
            icon.innerHTML = kind ? itemIcon(kind) : '';
          }
          const prompt = interactionPrompt(ctx, player);
          setReadout(held, describeItem(player.item) || 'Empty hands');
          setReadout(facing, prompt.detail);
          setReadout(action, prompt.action ?? '');
          setReadout(key, prompt.key ? keyLabel(player.bindings[prompt.key]) : '');
          key.hidden = !prompt.key;
        }
      }
    },
  };
}
