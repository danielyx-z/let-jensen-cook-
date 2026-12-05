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

/**
 * createReviewUI(ctx) -> { open(player, customer, rule, tierColorCss, onDecide), update(dt), closeAll(), isOpen(player) }
 * onDecide(player, customer, approved) is called once; the panel then animates away.
 */
export function createReviewUI(ctx) {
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
      <div class="card rv-backer">
        <div class="caption rv-who">${esc(campaign ? r.name : `Buyer screening · ${COOK_NAME[player.index] ?? 'Cook'}`)}</div>
        ${campaign ? campaignDocuments(c, rule) : `<div class="rv-rule"><span>${esc(rule.title)}</span><small>${esc(rule.text)} ${esc(RULE_FOOTER)}</small></div>
        <div class="rv-paper">
          <div class="rv-head">
            <div class="rv-photo">${esc(initials)}</div>
            <div>
              <div class="caption">GPU APPLICATION #${String(r.id).padStart(4, '0')}</div>
              <div class="rv-name">${esc(r.name)}</div>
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
          <div class="rv-btn ok"><span class="key">${esc(keyLabel(b.grab))}</span><span>APPROVE</span></div>
          <div class="rv-btn no"><span class="key">${esc(keyLabel(b.work))}</span><span>DENY</span></div>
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
      o.el.classList.add(approved ? 'rv-picked-ok' : 'rv-picked-no');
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
