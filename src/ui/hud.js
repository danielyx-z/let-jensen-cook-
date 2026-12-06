// Core HUD: timer, cash, reputation, stars, toasts, title + end screens.
import { formatCash, GPU_TIERS } from '../core/config.js';
import { campaignPassed, DAYS, starsFor } from '../customers/campaign.js';
import { DAY_REACTIONS, dayReaction } from './dayReaction.js';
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
  ['chip', 'Etch', 'Start ETCHER. Grab the chip when ready.'],
  ['board', 'Assemble', 'Leave the chip at SOLDER. Add a board, solder both pads, then attach a fan.'],
  ['boxed', 'Box', 'Take the GPU to BOX IT. Hold Work to seal it.'],
  ['gpu', 'Ship', 'Deliver the box to PICKUP.'],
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
        <div class="menu-art" aria-hidden="true"><div class="menu-orbit"></div><div class="menu-wafer"></div><span class="menu-art-label">Silicon dreams. Real pressure.</span></div>
        <div class="title-content">
          <div class="menu-eyebrow">A two-player factory game</div>
          <h1>Let Jensen <span>Cook</span></h1>
          <p>Build GPUs. Screen buyers. Ship before they walk.</p>
          <div class="title-actions">
            <button class="title-action primary" data-start-duo><span>Start Duo Run</span><kbd>Enter</kbd></button>
          </div>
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
    bus.emit('menu:show');
  }

  function showGuide() {
    input.consume('Enter');
    overlay.dataset.guide = '';
    overlay.innerHTML = `
      <main class="title-screen production-guide briefing-screen" aria-labelledby="guide-title">
        <div class="menu-art" aria-hidden="true"><div class="menu-orbit"></div><div class="menu-wafer"></div></div>
        <div class="title-content briefing-intro">
          <div class="menu-eyebrow">Day 0 · Your first shift</div>
          <h1 id="guide-title">Build a <span>GPU.</span></h1>
          <p>One RTX 5090. One buyer.<br>Aim for three minutes. No failure. Follow the arrow.</p>
        </div>
        <ol class="briefing-steps">${guideSteps.map(([icon, title, text], index) => `
          <li><span class="briefing-number">0${index + 1}</span>${itemIcon(icon)}<div><h2>${title}</h2><p>${text}</p></div></li>`).join('')}</ol>
        <div class="briefing-footer">
          <div class="briefing-actions">
            <button class="title-action primary" data-guide-continue><span>Start shift</span><kbd>Enter</kbd></button>
            <button class="briefing-back" data-guide-back>Back to menu</button>
          </div>
          <p>Grab <kbd>E</kbd> / <kbd>.</kbd> <span>·</span> Work <kbd>F</kbd> / <kbd>/</kbd></p>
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

  function showEnd(result) {
    const final = state.dayNumber === DAYS.length - 1;
    const failed = result.outcome === 'failed';
    const gameOver = result.outcome === 'game-over';
    const next = result.outcome === 'passed' && !final;
    const auditPassed = final && campaignPassed(state.results);
    const heading = gameOver ? 'Game over' : failed ? 'Shift failed' : `Day ${state.dayNumber} complete`;
    const policy = next && DAYS[state.dayNumber + 1]?.executiveOrder;
    const message = gameOver ? 'Trump Patience ran out.'
      : failed ? `Ship ${formatCash(result.minimumRevenue)} in approved sales to pass this shift.`
      : final ? (auditPassed ? state.day.victory : state.day.defeat) : '';
    const action = failed ? 'Retry day' : next ? 'Next day' : 'Play again';
    const tutorialNext = state.day.tutorial && next;
    const titleLead = gameOver ? 'Game' : failed ? 'Shift' : `Day ${state.dayNumber}`;
    const titleEnd = gameOver ? 'Over.' : failed ? 'Failed.' : 'Complete.';
    overlay.innerHTML = `
      <main class="title-screen summary shift-summary" data-outcome="${result.outcome}" aria-labelledby="shift-heading">
        <div class="menu-art" aria-hidden="true"><div class="menu-orbit"></div><div class="menu-wafer"></div></div>
        <div class="title-content summary-title">
          <div class="menu-eyebrow">Shift report · ${state.day.title}</div>
          <h1 id="shift-heading">${titleLead}<span>${titleEnd}</span></h1>
          <div class="bigstars">${rating(result.stars)}</div>
          ${message ? `<p class="shift-note">${message}</p>` : ''}
        </div>
        <div class="summary-detail">
          <div class="summary-revenue"><span class="menu-eyebrow">Approved shipments</span><strong>${formatCash(result.revenue)}</strong><small>of ${formatCash(result.maximumRevenue)} available</small></div>
          ${tutorialNext ? '' : `<div class="summary-metrics" aria-label="Shift statistics">
            ${metric('Cards shipped', `<strong class="reading">${result.delivered}</strong>`)}
            ${metric('Correct / incorrect', `<strong class="reading">${result.correctDecisions} / ${result.incorrectDecisions}</strong>`)}
            ${metric('Trump Patience', `<strong class="reading">${result.trumpPatience}%</strong>`)}
            ${metric('Reputation', `<strong class="reading">${Math.round(result.rep)}%</strong>`)}
          </div>`}
          ${policy ? `<section class="summary-next">
            <div class="menu-eyebrow">Up next · Day ${state.dayNumber + 1}</div>
            <h2>${tutorialNext ? 'Watch out for spies.' : policy.title}</h2>
            <p>${policy.rules.join(' ')}</p>
            ${tutorialNext ? `<ul class="summary-blacklist">${DAYS[1].blacklist.map(name => `<li>${name}</li>`).join('')}</ul>
              <p class="summary-ram">H100: add one RAM kit at SOLDER, then attach a fan and box it. No testing needed.</p>` : ''}
          </section>` : ''}
        </div>
        <div class="summary-footer">
          <button class="title-action primary" data-act="continue"><span>${tutorialNext ? 'Start Day 1' : action}</span><kbd>Enter</kbd></button>
          <button class="briefing-back" data-act="title">Main menu <kbd>Esc</kbd></button>
          <span class="summary-cash">Shift cash ${formatCash(result.cash)}</span>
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
    else if (state.shiftResult.outcome === 'passed' && state.dayNumber < DAYS.length - 1) ctx.nextDay();
    else {
      state.phase = 'title';
      showGuide();
    }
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

  bus.on('shift:end', (result) => { elToasts.replaceChildren(); showEnd(result); });

  showTitle();

  // only touch the DOM when a value actually changes
  let lastTime = '', lastRevenue = -1, lastRep = -1, lastStars = -1, lastPatience = -1;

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
      const time = state.day?.tutorial && t === 0 ? 'Overtime' : state.training ? 'Untimed' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
      if (time !== lastTime) {
        elTime.textContent = time;
        elTimer.classList.toggle('urgent', state.phase === 'playing' && !state.day?.tutorial && t <= 30);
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
