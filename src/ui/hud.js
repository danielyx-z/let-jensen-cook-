// Core HUD: timer, cash, reputation, stars, toasts, title + end screens.
import { formatCash, GPU_TIERS } from '../core/config.js';
import { campaignPassed, DAYS, starsFor } from '../customers/campaign.js';
import { keyLabel } from '../customers/reviewUI.js';
import { describeItem } from '../kitchen/items.js';
import { interactionPrompt } from '../kitchen/interact.js';
import { itemIcon, recipeParts } from './recipeIcons.js';

const star = (on) => `<span class="star${on ? ' on' : ''}" aria-hidden="true">${on ? '★' : '☆'}</span>`;
const rating = (score) => `<span class="rating" role="img" aria-label="${score} of 3 stars">${[0, 1, 2].map((i) => star(i < score)).join('')}</span>`;

const metric = (label, value, id = '') => `
  <div class="stat"${id ? ` id="${id}"` : ''}>
    <span class="caption">${label}</span>${value}
  </div>`;

const operatorNames = ['Jensen', 'Intern'];
const operatorPanels = operatorNames.map((name) => `
  <section class="operator-panel card">
    <strong class="caption operator-name">${name}</strong>
    <div class="operator-readouts">
      <span class="caption">Carrying</span><span class="held-item"><span data-held-icon></span><span data-held></span></span>
      <span class="caption">Facing</span><span data-facing></span>
    </div>
    <div class="operator-action"><kbd data-key hidden></kbd><span data-action></span></div>
  </section>`).join('');

const guideSteps = [
  ['wafer', 'Etch', 'Take a wafer from WAFERS and load it into ETCHER. Grab the chip when ready.'],
  ['board', 'Solder', 'Load a board and chip. Press Work, then release heat in the green band on each pad.'],
  ['fan', 'Cool', 'Fit the matching cooler. At COOLING, press Work and tap to reach 65°C.'],
  ['gpu', 'Test + box', 'At TEST GPU, activate five healthy cores. At BOX IT, hold Work to pack the card.'],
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
      <section class="stat shift-revenue" aria-label="Daily revenue">
        <div class="revenue-heading"><span class="caption">Revenue</span><strong id="h-revenue">$0</strong></div>
        <ol id="h-goals" class="revenue-goals" aria-label="Revenue star thresholds">
          ${[1, 2, 3].map((count) => `<li>
            <span class="goal-track" aria-hidden="true"><i></i></span>
            <span class="goal-label"><span class="star" aria-hidden="true">☆</span><span class="visually-hidden">${count} ${count === 1 ? 'star' : 'stars'} </span><span data-target></span></span>
          </li>`).join('')}
        </ol>
        <span id="h-goal-status" class="visually-hidden" role="status"></span>
      </section>
      ${metric('Shift clock', '<strong id="h-time" class="reading">4:00</strong>', 'h-timer')}
      ${metric('Reputation', '<strong id="h-rep-value" class="reading"></strong><div class="meter" aria-hidden="true"><i id="h-rep"></i></div>', 'h-repcard')}
      <div class="stat" id="h-trump-card" hidden><span class="caption">Trump Patience</span><strong id="h-trump" class="reading"></strong></div>
    </div>
    <div id="toasts" aria-live="polite"></div>
    <div id="operator-dock" aria-label="Operator status">${operatorPanels}</div>
  `);
  const $ = (id) => document.getElementById(id);
  const elTime = $('h-time'), elTimer = $('h-timer'), elRevenue = $('h-revenue'), elRep = $('h-rep');
  const goalStatus = $('h-goal-status');
  const goals = [...$('h-goals').children].map((marker) => ({
    marker, track: marker.querySelector('i'), target: marker.querySelector('[data-target]'),
    icon: marker.querySelector('.star'),
  }));
  const elRepValue = $('h-rep-value');
  const elRepCard = $('h-repcard');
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

  // ---- floating reputation changes
  function delta(card, text, up) {
    const d = document.createElement('div');
    d.className = `delta ${up ? 'up' : 'down'}`;
    d.textContent = text;
    card.appendChild(d);
    setTimeout(() => d.remove(), 1500);
  }
  bus.on('score:add', ({ rep = 0 }) => {
    if (state.phase !== 'playing') return;
    if (rep) delta(elRepCard, `${rep > 0 ? '+' : '−'}${Math.abs(rep)}`, rep > 0);
  });

  function showTitle() {
    overlay.removeAttribute('data-guide');
    overlay.innerHTML = `
      <main class="title-screen">
        <div class="title-content">
          <h1>Let Jensen <span>Cook</span></h1>
          <p>Build GPUs. Screen buyers. Ship before they walk.</p>
          <div class="title-actions">
            <button class="title-action primary" data-mode="1"><span>Solo shift</span><kbd>1</kbd></button>
            <button class="title-action" data-mode="2"><span>Co-op shift</span><kbd>2</kbd></button>
            <button class="title-action" data-guide-open>Recipe guide</button>
          </div>
        </div>
        <table class="title-controls" aria-label="Keyboard controls">
          <thead><tr><td></td><th scope="col">Move</th><th scope="col">Grab</th><th scope="col">Work</th></tr></thead>
          <tbody>
            <tr><th scope="row">Jensen</th><td><kbd>W A S D</kbd></td><td><kbd>E</kbd></td><td><kbd>F</kbd></td></tr>
            <tr><th scope="row">Intern</th><td><kbd aria-label="Arrow keys">↑ ← ↓ →</kbd></td><td><kbd>.</kbd></td><td><kbd>/</kbd></td></tr>
          </tbody>
        </table>
      </main>`;
    overlay.style.display = 'flex';
    overlay.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => showGuide(+b.dataset.mode)));
    overlay.querySelector('[data-guide-open]').onclick = () => showGuide();
  }

  function showGuide(mode) {
    overlay.dataset.guide = '';
    overlay.innerHTML = `
      <main class="console production-guide" aria-labelledby="guide-title">
        <h1 id="guide-title">Build a GPU</h1>
        <ol class="guide-steps">${guideSteps.map(([icon, title, text]) => `
          <li>${itemIcon(icon)}<strong>${title}</strong><span>${text}</span></li>`).join('')}</ol>
        <div class="guide-recipes">${(mode ? [['potato', GPU_TIERS.potato]] : Object.entries(GPU_TIERS)).map(([tier, recipe]) => `
          <section style="--recipe-color:#${recipe.color.toString(16).padStart(6, '0')}">
            <h2>${recipe.recipeName} · ${recipe.name}</h2>${recipeParts(tier)}
          </section>`).join('')}</div>
        ${mode ? `<p>${DAYS[0].intro}</p>` : ''}
        <p class="guide-fire">${itemIcon('extinguisher')} Collect chips before they overheat. For a fire, take the extinguisher, face the flames, and hold Work.</p>
        <div class="actions">
          <button class="action primary" data-guide-continue>${mode ? 'Start shift' : 'Back to menu'}</button>
          ${mode ? '<button class="action" data-guide-back>Back to menu</button>' : ''}
        </div>
      </main>`;
    const button = overlay.querySelector('[data-guide-continue]');
    button.onclick = () => {
      if (!mode) return showTitle();
      overlay.removeAttribute('data-guide');
      ctx.startShift(mode, true);
    };
    const back = overlay.querySelector('[data-guide-back]');
    if (back) back.onclick = showTitle;
    button.focus({ preventScroll: true });
  }

  function showEnd(result) {
    const final = state.dayNumber === DAYS.length;
    const failed = result.outcome === 'failed';
    const gameOver = result.outcome === 'game-over';
    const next = result.outcome === 'passed' && !final;
    const auditPassed = final && campaignPassed(state.results);
    const heading = gameOver ? 'Game over' : failed ? 'Shift failed' : `Day ${state.dayNumber} complete`;
    const policy = next && DAYS[state.dayNumber]?.executiveOrder;
    const message = gameOver ? 'Trump Patience ran out.'
      : failed ? `Ship ${formatCash(result.minimumRevenue)} in approved sales to pass this shift.`
      : final ? (auditPassed ? state.day.victory : state.day.defeat) : '';
    const action = failed ? 'Retry day' : next ? 'Next day' : 'Play again';
    overlay.innerHTML = `
      <main class="console summary" data-outcome="${result.outcome}" aria-labelledby="shift-heading">
        <header class="console-header caption"><span class="status-light"></span> Day ${state.dayNumber} · ${state.day.title}</header>
        <div class="summary-content">
          <h1 id="shift-heading">${heading}</h1>
          <div class="bigstars">${rating(result.stars)}</div>
          <div class="shift-totals">
            ${metric('Revenue earned', `<strong class="reading">${formatCash(result.revenue)}</strong>`)}
            ${metric('Maximum revenue', `<strong class="reading">${formatCash(result.maximumRevenue)}</strong>`)}
          </div>
          <div class="results" aria-label="Shift statistics">
            ${metric('Correct decisions', `<strong class="reading">${result.correctDecisions}</strong>`)}
            ${metric('Incorrect decisions', `<strong class="reading">${result.incorrectDecisions}</strong>`)}
            ${metric('Trump Patience', `<strong class="reading">${result.trumpPatience}%</strong>`)}
            ${metric('Total cash', `<strong class="reading">${formatCash(result.cash)}</strong>`)}
            ${metric('Reputation', `<strong class="reading">${Math.round(result.rep)}%</strong>`)}
            ${metric('Cards shipped', `<strong class="reading">${result.delivered}</strong>`)}
          </div>
          ${message ? `<p class="shift-note">${message}</p>` : ''}
          ${policy ? `<section class="campaign-news"><h2>Tomorrow’s restrictions</h2><p>${policy.rules.join(' ')}</p></section>` : ''}
          <div class="actions">
            <button class="action primary" data-act="continue">${action} <kbd>Enter</kbd></button>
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
    if (state.shiftResult.outcome === 'failed') ctx.retryDay();
    else if (state.shiftResult.outcome === 'passed' && state.dayNumber < DAYS.length) ctx.nextDay();
    else {
      state.phase = 'title';
      showGuide(state.mode);
    }
  }

  window.addEventListener('keydown', (event) => {
    if (state.phase !== 'over' || event.code !== 'Enter' || event.target.closest?.('[data-act="title"]')) return;
    event.preventDefault();
    input.consume('Enter');
    if (!event.repeat) continueRun();
  });

  bus.on('shift:start', ({ mode }) => {
    overlay.style.display = 'none';
    overlay.innerHTML = '';
    dock.dataset.mode = mode;
    hud.dataset.mode = mode;
    elToasts.replaceChildren();
    elRepCard.querySelectorAll('.delta').forEach((element) => element.remove());
    goalStatus.textContent = '';
    lastRevenue = lastStars = -1;
    goals.forEach(({ marker, track, target }, index) => {
      marker.classList.remove('achieved');
      track.style.width = '0%';
      const amount = formatCash(state.goals.thresholds[index]);
      target.textContent = index === 0 ? `Goal ${amount}` : amount;
    });
  });
  bus.on('lesson:show', ({ day, recipe }) => {
    const name = recipe ? GPU_TIERS[recipe].name : day.title;
    const detail = recipe
      ? `Solder ${GPU_TIERS[recipe].vram} VRAM before fitting the ${GPU_TIERS[recipe].cooler === 'liquid' ? 'liquid cooler' : 'fan'}.`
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

  bus.on('shift:end', (result) => { elToasts.replaceChildren(); showEnd(result); });

  showTitle();

  // only touch the DOM when a value actually changes
  let lastTime = '', lastRevenue = -1, lastRep = -1, lastStars = -1, lastPatience = -1;

  return {
    update() {
      if (state.phase === 'title') {
        if (overlay.hasAttribute('data-guide')) {
          if (input.wasPressed('Escape')) showTitle();
        } else if (input.wasPressed('Digit1')) showGuide(1);
        else if (input.wasPressed('Digit2')) showGuide(2);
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
      if (state.goals && state.revenue !== lastRevenue) {
        const { thresholds } = state.goals;
        const stars = starsFor(state.revenue, thresholds);
        elRevenue.textContent = formatCash(state.revenue);
        goals.forEach(({ marker, track, icon }, index) => {
          const start = thresholds[index - 1] ?? 0;
          const finish = thresholds[index];
          const progress = state.revenue >= finish ? 1 : Math.max(0, (state.revenue - start) / (finish - start));
          track.style.width = `${progress * 100}%`;
          marker.classList.toggle('achieved', index < stars);
          setReadout(icon, index < stars ? '★' : '☆');
        });
        if (lastStars >= 0 && stars > lastStars) {
          goalStatus.textContent = stars === 1 ? 'Minimum revenue goal reached. 1 star earned.' : `${stars} stars earned.`;
        }
        lastStars = stars;
        lastRevenue = state.revenue;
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
