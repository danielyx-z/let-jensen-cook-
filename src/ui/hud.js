// Core HUD: timer, cash, reputation, stars, toasts, title + end screens.
// Visual language: blister-card toy packaging (see src/ui/style.css tokens).
import { CONFIG } from '../core/config.js';

export function starsFor(state) {
  let s = 0;
  for (const t of CONFIG.STAR_CASH) if (state.cash >= t) s++;
  if (state.rep < 20) s = Math.min(s, 1); // terrible reputation caps you at one star
  return s;
}

// ---------- authored icons (one stroke weight, ink outline) ----------
const INK = '#1c1a2e';
export const ICONS = {
  coin: `<svg viewBox="0 0 34 34"><rect x="3" y="9" width="28" height="18" rx="3" fill="#20994d" stroke="${INK}" stroke-width="3" transform="rotate(-8 17 18)"/><rect x="3" y="8" width="28" height="18" rx="3" fill="#35c46a" stroke="${INK}" stroke-width="3"/><circle cx="17" cy="17" r="4.5" fill="#ffd23f" stroke="${INK}" stroke-width="2.5"/><path d="M7.5 12.5h3M23.5 21.5h3" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  heart: `<svg viewBox="0 0 34 34"><path d="M17 29 5.5 17.6A7 7 0 0 1 17 9a7 7 0 0 1 11.5 8.6Z" fill="#ff4fa3" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M9.5 13.5a3 3 0 0 1 3-2.5" stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none"/></svg>`,
  star: (on) => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}"><path d="m12 2.6 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9Z" fill="${on ? '#ffd23f' : '#fff4dc'}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>${on ? '<path d="M8.6 9.6 10 9.4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' : ''}</svg>`,
  hat: (fill = '#fff') => `<g><path d="M14 40c-8 0-11-12-2-15 0-9 12-12 16-6 4-6 16-3 16 6 9 3 6 15-2 15Z" fill="${fill}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><rect x="16" y="39" width="26" height="12" rx="3" fill="${fill}" stroke="${INK}" stroke-width="3.5"/><path d="M22 41v8M29 41v8M36 41v8" stroke="${INK}" stroke-width="2" opacity=".35"/></g>`,
  chevron: `<svg viewBox="0 0 12 12"><path d="m4 2 4 4-4 4" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  arrow: (deg) => `<svg viewBox="0 0 14 14" style="transform:rotate(${deg}deg)"><path d="M7 12V2.5M3 6.5 7 2.5l4 4" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  box: `<svg viewBox="0 0 34 34"><path d="M5 12 17 6l12 6v13l-12 6-12-6Z" fill="#d9a066" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M5 12l12 6 12-6M17 18v13" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="m11 9 12 6" stroke="#ffd23f" stroke-width="3"/></svg>`,
};
const soloArt = `<svg viewBox="0 0 58 56">${ICONS.hat()}</svg>`;
const coopArt = `<svg viewBox="0 0 76 56"><g transform="translate(18 2) scale(.92)">${ICONS.hat('#fff4dc')}</g><g transform="translate(-6 6) scale(.9)">${ICONS.hat()}</g></svg>`;

/** Scale the title/end card stack so it always fits the window (the overlay never scrolls). */
function fitBox(overlay) {
  const box = overlay.querySelector('.box');
  if (!box) return;
  box.style.zoom = '';
  const PEG_ROOM = 120, SIDE_ROOM = 32; // pegs/tabs stick out above the cards
  const s = Math.min(1, (innerHeight - PEG_ROOM) / box.offsetHeight, (innerWidth - SIDE_ROOM) / box.offsetWidth);
  box.style.zoom = String(s); // zoom (not transform) so the layout box shrinks too: nothing to scroll
  box.style.marginTop = `${PEG_ROOM / 3}px`;
}

function popEl(el) {
  el.classList.remove('pop');
  void el.offsetWidth; // restart the animation
  el.classList.add('pop');
}

export function createHud(ctx) {
  const { state, bus, input } = ctx;
  const hud = document.getElementById('hud');
  const overlay = document.getElementById('overlay');

  hud.insertAdjacentHTML('beforeend', `
    <div class="topbar">
      <div class="card sun stat" id="h-cashcard" aria-label="Cash">
        <span class="ico">${ICONS.coin}</span><div class="bubble" id="h-cash">$0</div>
      </div>
      <div class="card tomato tab timer" id="h-timer" aria-label="Time left">
        <div class="bubble" id="h-time">4:00</div>
        <div class="stars" id="h-stars"></div>
      </div>
      <div class="card cobalt stat" id="h-repcard" aria-label="Reputation">
        <span class="ico">${ICONS.heart}</span><div class="bubble meter"><i id="h-rep"></i></div>
      </div>
    </div>
    <div id="toasts" aria-live="polite"></div>
    <div id="divider"></div>
  `);
  const $ = (id) => document.getElementById(id);
  const elTime = $('h-time'), elTimer = $('h-timer'), elCash = $('h-cash'), elRep = $('h-rep'), elStars = $('h-stars');
  const elCashCard = $('h-cashcard'), elRepCard = $('h-repcard');
  const elToasts = $('toasts'), elDivider = $('divider');

  // ---- toasts as hang tags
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

  // ---- title: a toy box front with two blister packs
  function showTitle() {
    overlay.innerHTML = `
      <div class="box">
        <div class="card tomato tab logo"><i class="peg"></i>
          <h1 class="display inked"><span>Let Jensen</span>Cook</h1>
          <div class="strap">Build cards. Vet the buyer. Ship before they walk.</div>
        </div>
        <div class="packs">
          <button class="card p1 tab pack" data-mode="1"><i class="peg"></i>
            <div class="bubble">${soloArt}</div>
            <div class="name display inked">Solo</div>
            <div class="sub">Press <span class="key">1</span></div>
          </button>
          <button class="card p2 tab pack" data-mode="2"><i class="peg"></i>
            <div class="bubble">${coopArt}</div>
            <div class="name display inked">Co-op</div>
            <div class="sub">Press <span class="key">2</span></div>
          </button>
        </div>
        <div class="card controls">
          <span></span><span class="hd">Move</span><span class="hd">Grab</span><span class="hd">Work</span>
          <span class="who"><i style="background:var(--p1)"></i>Jensen</span>
          <span class="keys"><span class="key">W</span><span class="key">A</span><span class="key">S</span><span class="key">D</span></span>
          <span class="key">E</span><span class="key">F</span>
          <span class="who"><i style="background:var(--p2)"></i>Intern</span>
          <span class="keys" aria-label="Arrow keys">${[0, 270, 180, 90].map((d) => `<span class="key">${ICONS.arrow(d)}</span>`).join('')}</span>
          <span class="key">.</span><span class="key">/</span>
        </div>
        <div class="recipe">${['Etch', 'Solder + VRAM', 'Cooler', 'Box', 'Ship']
          .map((s) => `<span>${s}</span>`).join(ICONS.chevron)}</div>
      </div>`;
    overlay.style.display = 'flex';
    fitBox(overlay);
    overlay.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => ctx.startShift(+b.dataset.mode)));
  }

  function showEnd() {
    const s = starsFor(state);
    overlay.innerHTML = `
      <div class="box">
        <div class="card tomato tab logo"><i class="peg"></i>
          <h1 class="display inked">Shift over</h1>
          <div class="bigstars">${[0, 1, 2].map((i) => ICONS.star(i < s)).join('')}</div>
        </div>
        <div class="results">
          <div class="card sun stat"><span class="ico">${ICONS.coin}</span><div class="bubble">$${state.cash}</div></div>
          <div class="card cobalt stat"><span class="ico">${ICONS.heart}</span><div class="bubble">${Math.round(state.rep)}</div></div>
          <div class="card p1 stat" aria-label="Cards shipped"><span class="ico">${ICONS.box}</span><div class="bubble">${state.delivered}</div></div>
        </div>
        <div class="packs">
          <button class="card p1 tab pack" data-act="again"><i class="peg"></i><div class="name display inked">Again</div><div class="sub"><span class="key">Enter</span></div></button>
          <button class="card sun tab pack" data-act="title"><i class="peg"></i><div class="name display inked">Menu</div><div class="sub"><span class="key">Esc</span></div></button>
        </div>
      </div>`;
    overlay.style.display = 'flex';
    fitBox(overlay);
    overlay.querySelector('[data-act=again]').onclick = () => ctx.startShift(state.mode);
    overlay.querySelector('[data-act=title]').onclick = () => { state.phase = 'title'; showTitle(); };
    overlay.querySelector('[data-act=again]').focus({ preventScroll: true });
  }

  bus.on('shift:start', () => { overlay.style.display = 'none'; overlay.innerHTML = ''; });
  bus.on('shift:end', showEnd);
  bus.on('order:delivered', () => { state.delivered++; });

  showTitle();
  addEventListener('resize', () => fitBox(overlay));
  document.fonts?.ready.then(() => fitBox(overlay)); // web fonts change the stack height

  // only touch the DOM when a value actually changes
  let lastTime = '', lastCash = -1, lastRep = -1, lastStars = -1;

  return {
    update() {
      if (state.phase === 'title') {
        if (input.wasPressed('Digit1')) ctx.startShift(1);
        else if (input.wasPressed('Digit2')) ctx.startShift(2);
      } else if (state.phase === 'over') {
        if (input.wasPressed('Enter')) ctx.startShift(state.mode);
        else if (input.wasPressed('Escape')) { state.phase = 'title'; showTitle(); }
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
        if (lastCash >= 0 && state.cash !== 0) popEl(elCash);
        lastCash = state.cash;
      }
      const rep = Math.round(state.rep);
      if (rep !== lastRep) {
        elRep.style.width = `${rep}%`;
        elRep.classList.toggle('low', rep < 25);
        if (lastRep >= 0) popEl(elRep.parentElement);
        lastRep = rep;
      }
      const s = starsFor(state);
      if (s !== lastStars) {
        elStars.innerHTML = [0, 1, 2].map((i) => ICONS.star(i < s)).join('');
        lastStars = s;
      }
      if (document.body.dataset.phase !== state.phase) document.body.dataset.phase = state.phase;
      elDivider.style.display = state.phase !== 'title' && state.mode === 2 ? 'block' : 'none';
    },
  };
}
