// Core HUD: timer, cash, reputation, stars, toasts, title + end screens.
import { BINDINGS, CONFIG } from '../core/config.js';
import { DAYS } from '../customers/campaign.js';
import { keyLabel } from '../customers/reviewUI.js';
import { describeItem } from '../kitchen/items.js';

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

const operatorNames = ['Jensen', 'Intern'];
const operatorPanels = Object.values(BINDINGS).map((keys, index) => `
  <section class="operator-panel card">
    <strong class="caption operator-name">${operatorNames[index]}</strong>
    <div class="operator-readouts">
      <span class="caption">Carrying</span><span data-held></span>
      <span class="caption">Facing</span><span data-facing></span>
    </div>
    <div class="operator-controls" data-controls><kbd>${keyLabel(keys.grab)}</kbd> Grab · <kbd>${keyLabel(keys.work)}</kbd> Work</div>
    <div class="operator-hint" data-hint hidden></div>
  </section>`).join('');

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
    facing: panel.querySelector('[data-facing]'),
    controls: panel.querySelector('[data-controls]'),
    hint: panel.querySelector('[data-hint]'),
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
    if (cash) delta(elCashCard, `${cash > 0 ? '+' : '−'}$${Math.abs(cash)}`, cash > 0);
    if (rep) delta(elRepCard, `${rep > 0 ? '+' : '−'}${Math.abs(rep)}`, rep > 0);
  });

  function showTitle() {
    overlay.innerHTML = `
      <main class="console">
        <header class="console-header caption"><span class="status-light"></span> GPU production floor</header>
        <div class="console-main">
          <section class="launch">
            <h1>Let Jensen<br>Cook<span>.</span></h1>
            <p class="intro">Follow the recipe when a Dispatch Queue order is ready. Screen buyers at RESUMES on days that require approval.</p>
            <div class="actions">
              <button class="action primary" data-mode="1">Solo shift <kbd>1</kbd></button>
              <button class="action" data-mode="2">Co-op shift <kbd>2</kbd></button>
            </div>
            <table class="controls" aria-label="Keyboard controls">
              <thead><tr><td></td><th scope="col">Move</th><th scope="col">Grab</th><th scope="col">Work</th></tr></thead>
              <tbody>
                <tr><th scope="row"><i class="operator jensen"></i>Jensen</th><td><kbd>W A S D</kbd></td><td><kbd>E</kbd></td><td><kbd>F</kbd></td></tr>
                <tr><th scope="row"><i class="operator intern"></i>Intern</th><td><kbd aria-label="Arrow keys">↑ ← ↓ →</kbd></td><td><kbd>.</kbd></td><td><kbd>/</kbd></td></tr>
              </tbody>
            </table>
          </section>
          <div class="wafer-view" aria-hidden="true"><div class="wafer"></div></div>
        </div>
        <ol class="recipe" aria-label="Production sequence">
          ${['Etch', 'Assemble', 'Fit cooler', 'Test + box', 'Ship'].map((step) => `<li>${step}</li>`).join('')}
        </ol>
      </main>`;
    overlay.style.display = 'flex';
    overlay.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => ctx.startShift(+b.dataset.mode)));
  }

  function showEnd() {
    const final = state.dayNumber === DAYS.length;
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
    const heading = final ? 'Campaign complete' : next ? `Day ${state.dayNumber} complete` : 'Shift over';
    overlay.innerHTML = `
      <main class="console summary">
        <header class="console-header caption"><span class="status-light"></span> Shift report</header>
        <div class="summary-content">
          <h1>${heading}<span>.</span></h1>
          <div class="bigstars">${rating(s)}</div>
          <div class="results">
            ${metric('Revenue', `<strong class="reading">$${summary.cash}</strong>`)}
            ${metric('Reputation', `<strong class="reading">${Math.round(summary.rep)}%</strong>`)}
            ${metric('Cards shipped', `<strong class="reading">${summary.delivered}</strong>`)}
          </div>
          ${state.day ? `<section class="campaign-news">
            ${next ? `<h2>Fab News</h2><p>${state.day.news}</p>` : ''}
            <p><strong>Trump Patience ${state.trumpPatience}%</strong>${state.day.patienceChange ? ` · ${state.day.patienceChange} percentage points after the shipment` : ''}</p>
            ${s < earnedStars ? `<p>Trump Patience capped the rating at ${s} ${s === 1 ? 'star' : 'stars'}.</p>` : ''}
          </section>` : ''}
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
    if (state.dayNumber > 0 && state.dayNumber < DAYS.length) ctx.nextDay();
    else ctx.startShift(state.mode);
  }

  window.addEventListener('keydown', (event) => {
    if (state.phase !== 'over' || event.code !== 'Enter' || event.target.closest?.('[data-act="title"]')) return;
    event.preventDefault();
    if (!event.repeat) continueRun();
  });

  bus.on('shift:start', ({ mode }) => {
    overlay.style.display = 'none';
    overlay.innerHTML = '';
    dock.dataset.mode = mode;
  });
  bus.on('shift:end', () => { elToasts.replaceChildren(); showEnd(); });

  showTitle();

  // only touch the DOM when a value actually changes
  let lastTime = '', lastCash = -1, lastRep = -1, lastStars = -1, lastPatience = -1;

  return {
    update() {
      if (state.phase === 'title') {
        if (input.wasPressed('Digit1')) ctx.startShift(1);
        else if (input.wasPressed('Digit2')) ctx.startShift(2);
      } else if (state.phase === 'over') {
        if (input.wasPressed('Escape')) { state.phase = 'title'; showTitle(); }
      }

      const t = Math.max(0, Math.ceil(state.timeLeft));
      const time = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
      if (time !== lastTime) {
        elTime.textContent = time;
        elTimer.classList.toggle('urgent', state.phase === 'playing' && t <= 30);
        lastTime = time;
      }
      if (state.cash !== lastCash) {
        elCash.textContent = `$${state.cash}`;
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
          const { held, facing, controls, hint } = readouts[player.index];
          const station = player.target;
          setReadout(held, describeItem(player.item) || 'Empty hands');
          const name = station?.def.label ?? station?.type ?? 'Aisle';
          if (player.busy) {
            setReadout(facing, ctx.kitchen.solder.isActive(player) ? 'Soldering'
              : ctx.kitchen.manufacturing.isActive(player) ? 'Running diagnostics' : 'Buyer screening');
          } else {
            const status = station?.fire ? ' · Fire' : station?.solderPart ? ' · Work to start' : '';
            setReadout(facing, name + status);
          }
          const action = ctx.kitchen.stationHint(player);
          setReadout(hint, action);
          hint.hidden = !action;
          controls.hidden = !!action;
        }
      }
    },
  };
}
