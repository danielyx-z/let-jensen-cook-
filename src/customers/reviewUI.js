// LANE 2: resume review panel in #review. One panel per cook, so two cooks can
// review two customers at once. Approve = cook's grab key, deny = cook's work key.
// In co-op the panel sits on the reviewing cook's half of the screen.
import { RULE_FOOTER } from './resumes.js';
import { GPU_TIERS } from '../core/config.js';

const KEY_LABEL = { Period: '.', Slash: '/', Comma: ',', Semicolon: ';', Enter: 'Enter', Space: 'Space' };
export const keyLabel = (code) => KEY_LABEL[code] ?? code.replace(/^Key|^Digit/, '');

const OPEN_GUARD = 0.3; // seconds before keys count, so a double-tap doesn't auto-approve
const COOK_NAME = ['Jensen', 'Intern'];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CSS = `
#review .rv-panel { position: absolute; top: 132px; width: min(400px, 40vw); z-index: 8;
  animation: rv-in .45s var(--pop); transition: opacity .3s, transform .3s var(--out); }
#review .rv-panel.rv-solo { left: 50%; transform: translateX(-50%) rotate(-1deg); }
#review .rv-panel.rv-left { right: calc(50% + 18px); transform: rotate(-1deg); }
#review .rv-panel.rv-right { left: calc(50% + 18px); transform: rotate(1deg); }
#review .rv-panel.rv-done { opacity: 0; translate: 0 26px; }
@keyframes rv-in { from { opacity: 0; translate: 0 -40px; } }
.rv-backer { padding: 12px 12px 12px; }
.rv-who { text-align: center; font-size: 20px; margin: 0 0 8px; }
.rv-rule { display: flex; gap: 8px; align-items: baseline; margin: 0 0 10px; padding: 5px 10px 3px;
  background: var(--sun); border: var(--stroke) solid var(--ink); border-radius: 10px; box-shadow: 0 3px 0 var(--ink); }
.rv-rule .display { font-size: 15px; white-space: nowrap; }
.rv-rule small { font-size: 11px; line-height: 1.2; color: var(--ink-soft); }
.rv-paper { position: relative; background: var(--paper); color: var(--ink); border: var(--stroke) solid var(--ink);
  border-radius: 6px; padding: 14px 14px 10px; font-size: clamp(12px, 1.15vw, 15px); line-height: 1.25;
  box-shadow: 0 3px 0 var(--ink); }
.rv-clip { position: absolute; left: 50%; top: -18px; width: 58px; height: 30px; margin-left: -29px; }
.rv-head { display: flex; gap: 10px; align-items: center; padding-bottom: 8px; margin-bottom: 6px;
  border-bottom: var(--stroke) dashed var(--ink); }
.rv-photo { flex: none; width: 50px; height: 58px; border-radius: 8px; border: var(--stroke) solid var(--ink);
  display: grid; place-items: center; font-family: var(--display); font-size: 22px; color: #fff;
  -webkit-text-stroke: 4px var(--ink); paint-order: stroke fill; box-shadow: var(--sheen); }
.rv-kicker { font-size: 10px; letter-spacing: .14em; color: var(--ink-soft); font-weight: 800; }
.rv-name { font-size: clamp(18px, 1.8vw, 24px); margin: 2px 0 1px; }
.rv-job { font-weight: 700; color: var(--ink-soft); }
.rv-order { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin: 2px 0 8px; }
.rv-tier { font-family: var(--display); font-size: 15px; color: #fff; -webkit-text-stroke: 4px var(--ink); paint-order: stroke fill;
  background: var(--tier); padding: 3px 10px 1px; border: var(--stroke) solid var(--ink); border-radius: 999px; }
.rv-price { font-family: var(--display); font-size: 15px; }
.rv-paper dl { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; }
.rv-paper dt { font-size: 10px; line-height: 1.9; letter-spacing: .1em; font-weight: 800; color: var(--ink-soft); text-transform: uppercase; }
.rv-paper dd { margin: 0; font-weight: 600; }
#review .rv-panel.rv-campaign { width: min(480px, 45vw); }
#review .rv-panel.rv-campaign.rv-solo { width: min(570px, 94vw); }
.rv-campaign .rv-rule { display: block; }
.rv-campaign .rv-rule small { display: block; margin-block: 3px; }
.rv-docs { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr)); gap: 10px;
  max-height: max(95px, calc(100dvh - 345px)); overflow: auto; padding: 1px 1px 5px; }
.rv-docs h3 { margin: 0 0 8px; font-size: 18px; }
.rv-docs dl { grid-template-columns: 1fr; gap: 1px; }
.rv-docs dd + dt { margin-top: 4px; }
.rv-docs dd { overflow-wrap: anywhere; }
.rv-campaign .rv-who { margin-bottom: 10px; }
.rv-keys { display: flex; gap: 10px; margin-top: 12px; }
.rv-btn { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 7px 6px 6px;
  border: var(--stroke) solid var(--ink); border-radius: 12px; box-shadow: 0 4px 0 var(--ink), var(--sheen); }
.rv-btn .display { font-size: 19px; color: #fff; -webkit-text-stroke: 5px var(--ink); paint-order: stroke fill; }
.rv-btn.ok { background: var(--p1); } .rv-btn.no { background: var(--tomato); }
.rv-panel.rv-picked-ok .rv-btn.ok, .rv-panel.rv-picked-no .rv-btn.no { transform: translateY(3px); box-shadow: 0 1px 0 var(--ink); }
.rv-stamp { position: absolute; left: 50%; top: 46%; padding: 4px 16px 0; font-family: var(--display); font-size: 40px;
  border: 6px solid currentColor; border-radius: 12px; background: rgba(255, 244, 220, .55); white-space: nowrap;
  transform: translate(-50%, -50%) rotate(-12deg) scale(2.6); opacity: 0; pointer-events: none; }
.rv-stamp.show { animation: rv-slam .32s var(--pop) forwards; }
.rv-stamp.ok { color: var(--p1-deep); } .rv-stamp.no { color: var(--tomato-deep); }
@keyframes rv-slam { 0% { opacity: 0; transform: translate(-50%, -50%) rotate(-12deg) scale(2.6); }
  60% { opacity: 1; transform: translate(-50%, -50%) rotate(-12deg) scale(.92); }
  100% { opacity: .92; transform: translate(-50%, -50%) rotate(-12deg) scale(1); } }
.rv-panel.rv-slammed .rv-backer { animation: rv-thud .25s ease-out .12s; }
@keyframes rv-thud { 50% { transform: translateY(5px); } }
@media (max-height: 600px) { #review .rv-panel { top: 96px; } .rv-paper { font-size: 11px; } }
@media (max-width: 600px) {
  #review .rv-panel.rv-left { right: calc(50% + 6px); }
  #review .rv-panel.rv-right { left: calc(50% + 6px); }
  .rv-campaign .rv-keys { flex-wrap: wrap; }
  .rv-campaign .rv-btn .display { font-size: 14px; }
}
`;

let cssInjected = false;
export function injectCSS(id, css) {
  if (document.getElementById(id)) return;
  const s = document.createElement('style');
  s.id = id;
  s.textContent = css;
  document.head.appendChild(s);
}


/**
 * createReviewUI(ctx) -> { open(player, customer, rule, tierColorCss, onDecide), update(dt), closeAll(), isOpen(player) }
 * onDecide(player, customer, approved) is called once; the panel then animates away.
 */
export function createReviewUI(ctx) {
  if (!cssInjected) { injectCSS('lane2-review-css', CSS); cssInjected = true; }
  const root = document.getElementById('review');
  const open = new Map(); // player -> { el, customer, t, onDecide }

  function campaignDocuments(customer, day) {
    const { order, resume } = customer;
    return `
      <div class="rv-rule">
        <span class="display">Blacklist</span><small>${day.blacklist.map(esc).join(' · ')}</small>
        <small>${esc(day.briefing)}</small>
      </div>
      <div class="rv-docs" tabindex="0" aria-label="Application documents">
        <section class="rv-paper">
          <h3 class="display">Order form</h3>
          <div class="rv-order"><span class="rv-tier">${order.quantity} × ${esc(GPU_TIERS[order.tier].name)}</span></div>
          <dl>
            <dt>Current employer</dt><dd>${esc(order.employer)}</dd>
            ${day.crossCheck ? `<dt>Final recipient</dt><dd>${esc(order.recipient)}</dd><dt>Intended use</dt><dd>${esc(order.use)}</dd>` : ''}
          </dl>
        </section>
        ${day.crossCheck ? `<section class="rv-paper">
          <h3 class="display">Résumé</h3>
          <dl>
            <dt>Current employer</dt><dd>${esc(resume.employer)}</dd>
            <dt>Previous employer</dt><dd>${esc(resume.previous)}</dd>
            <dt>Intended use</dt><dd>${esc(resume.use)}</dd>
          </dl>
        </section>` : ''}
      </div>`;
  }

  function render(player, c, rule, tierColor) {
    const r = c.resume;
    const b = player.bindings;
    const campaign = !!ctx.state.day;
    const side = ctx.state.mode === 2 ? (player.index === 0 ? 'rv-left' : 'rv-right') : 'rv-solo';
    const initials = r.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('');
    const el = document.createElement('div');
    el.className = `rv-panel ${side}${campaign ? ' rv-campaign' : ''}`;
    el.style.setProperty('--tier', tierColor);
    el.innerHTML = `
      <div class="card ${player.index === 1 ? 'p2' : 'p1'} tab rv-backer">
        <div class="rv-who display inked">${esc(campaign ? r.name : `${COOK_NAME[player.index] ?? 'Cook'}: spy or not?`)}</div>
        ${campaign ? campaignDocuments(c, rule) : `<div class="rv-rule"><span class="display">${esc(rule.title)}</span><small>${esc(RULE_FOOTER)}</small></div>
        <div class="rv-paper">
          <svg class="rv-clip" viewBox="0 0 58 30" aria-hidden="true"><path d="M6 28V10a6 6 0 0 1 6-6h34a6 6 0 0 1 6 6v18z" fill="#8a8fa8" stroke="#1c1a2e" stroke-width="3" stroke-linejoin="round"/><path d="M18 4c0-6 22-6 22 0" fill="none" stroke="#1c1a2e" stroke-width="3" stroke-linecap="round"/></svg>
          <div class="rv-head">
            <div class="rv-photo" style="background:hsl(${(r.seed % 360)},70%,58%)">${esc(initials)}</div>
            <div>
              <div class="rv-kicker">GPU APPLICATION #${String(r.id).padStart(4, '0')}</div>
              <div class="rv-name display">${esc(r.name)}</div>
              <div class="rv-job">${esc(r.job)}</div>
            </div>
          </div>
          <div class="rv-order"><span class="rv-tier">${esc(r.tierName)}</span><span class="rv-price">Card price ${esc(r.priceText)}</span></div>
          <dl>
            <dt>Use</dt><dd>${esc(r.use)}</dd>
            <dt>Budget</dt><dd>${esc(r.budgetText)}</dd>
            <dt>Refs</dt><dd>${esc(r.references)}</dd>
            <dt>Fun fact</dt><dd>${esc(r.funFact)}</dd>
          </dl>
        </div>`}
        <div class="rv-keys">
          <div class="rv-btn ok"><span class="key">${esc(keyLabel(b.grab))}</span><span class="display">APPROVE</span></div>
          <div class="rv-btn no"><span class="key">${esc(keyLabel(b.work))}</span><span class="display">DENY</span></div>
        </div>
      </div>
      <div class="rv-stamp"></div>`;
    root.appendChild(el);
    return el;
  }

  function finish(player, approved) {
    const o = open.get(player);
    if (!o) return;
    open.delete(player);
    player.busy = false;
    const stamp = o.el.querySelector('.rv-stamp');
    if (approved != null) {
      stamp.textContent = approved ? 'APPROVED' : 'DENIED';
      stamp.classList.add('show', approved ? 'ok' : 'no');
      o.el.classList.add('rv-slammed', approved ? 'rv-picked-ok' : 'rv-picked-no');
    }
    const el = o.el;
    setTimeout(() => el.classList.add('rv-done'), approved == null ? 0 : 650);
    setTimeout(() => el.remove(), approved == null ? 320 : 1000);
    ctx.bus.emit('review:close', { player, customer: o.customer, approved });
    if (approved != null) o.onDecide(player, o.customer, approved);
  }

  return {
    isOpen: (player) => open.has(player),
    open(player, customer, rule, tierColor, onDecide) {
      if (open.has(player)) return false;
      const el = render(player, customer, rule, tierColor);
      open.set(player, { el, customer, t: 0, onDecide });
      player.busy = true;
      ctx.bus.emit('review:open', { player, customer });
      return true;
    },
    update(dt) {
      const { input } = ctx;
      for (const [player, o] of [...open]) {
        o.t += dt;
        if (o.t < OPEN_GUARD) {
          // swallow early presses so they don't leak to other systems either
          input.consume(player.bindings.grab); input.consume(player.bindings.work);
          continue;
        }
        if (input.wasPressed(player.bindings.grab)) { input.consume(player.bindings.grab); finish(player, true); }
        else if (input.wasPressed(player.bindings.work)) { input.consume(player.bindings.work); finish(player, false); }
      }
    },
    /** Close a panel without a decision (customer vanished, shift ended). */
    cancel(player) { finish(player, null); },
    cancelFor(customer) { for (const [p, o] of [...open]) if (o.customer === customer) finish(p, null); },
    closeAll() {
      for (const p of [...open.keys()]) finish(p, null);
      root.querySelectorAll('.rv-panel').forEach((e) => e.remove());
    },
  };
}
