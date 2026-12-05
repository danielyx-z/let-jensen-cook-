// Shipment screening fills the reviewing player’s viewport.
import { GPU_TIERS } from '../core/config.js';
import { portraitLayers } from '../characters/portrait25d.js';
import { RULE_FOOTER } from './resumes.js';

const KEY_LABEL = { ArrowLeft: '←', ArrowRight: '→', Period: '.', Slash: '/', Comma: ',', Semicolon: ';', Enter: 'Enter', Space: 'Space' };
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
        <span class="display">Blacklist</span><small>${(day.blacklist ?? []).map(esc).join(' · ')}</small>
        <small>${esc(day.briefing)}</small>
      </div>
      <div class="rv-docs" tabindex="0" aria-label="Application documents">
        <section class="rv-paper">
          <h3 class="display">Order form</h3>
          <div class="rv-order"><span class="rv-tier">${order.quantity} × ${esc(resume.tierName)}</span><strong>${esc(resume.priceText)} each</strong></div>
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
    const layers = portraitLayers(c.portrait);
    const head = c.portrait?.head;
    const tier = GPU_TIERS[c.order.tier];
    const portrait = layers ? `
      <div class="rv-portrait-art" style="--portrait-ratio:${c.portrait.body.w / c.portrait.body.h}">
        <img src="${esc(layers.body)}" alt="">
        ${layers.head ? `<img class="rv-portrait-head" src="${esc(layers.head)}" alt="" style="
          left:${head.x / c.portrait.body.w * 100}%;top:${head.y / c.portrait.body.h * 100}%;
          width:${head.w / c.portrait.body.w * 100}%;
          transform-origin:${(c.portrait.pivot[0] - head.x) / head.w * 100}% ${(c.portrait.pivot[1] - head.y) / head.h * 100}%">` : ''}
      </div>` : '';
    const el = document.createElement('section');
    el.className = `rv-panel ${side}${campaign ? ' rv-campaign' : ''}`;
    el.setAttribute('aria-label', 'Shipment order review');
    el.style.setProperty('--tier', tierColor);
    el.innerHTML = `
      <div class="rv-portrait">
        <div class="rv-customer" aria-hidden="true">${portrait}</div>
        <div class="rv-request">
          <strong>${esc(r.name)}</strong>
          <p>“I’d like to order ${c.order.quantity} × ${esc(r.tierName)}.”</p>
        </div>
      </div>
      <div class="rv-backer">
        <header class="rv-header">
          <div class="caption">${esc(COOK_NAME[player.index] ?? 'Cook')} · Order #${String(r.id).padStart(4, '0')}</div>
          <h1>Shipment order</h1>
        </header>
        ${campaign ? campaignDocuments(c, rule) : `<div class="rv-paper">
          <div class="rv-order">
            <div>
              <h2 class="rv-tier">${esc(r.tierName)}</h2>
              <div class="rv-build">1 unit · ${tier.vram ? `${tier.vram} VRAM module${tier.vram === 1 ? '' : 's'}` : 'No added VRAM'} · ${tier.cooler === 'liquid' ? 'Liquid cooler' : 'Basic fan'}</div>
            </div>
            <strong class="rv-price">${esc(r.priceText)}</strong>
          </div>
          <div class="rv-buyer">
            <div class="caption">Buyer résumé</div>
            <h2 class="rv-name">${esc(r.name)}</h2>
            <div class="rv-job">${esc(r.job)}</div>
          </div>
          <dl>
            <dt>Intended use</dt><dd>${esc(r.use)}</dd>
            <dt>Budget</dt><dd>${esc(r.budgetText)}</dd>
            <dt>References</dt><dd>${esc(r.references)}</dd>
            <dt>Fun fact</dt><dd>${esc(r.funFact)}</dd>
          </dl>
        </div>
        <div class="rv-rule"><strong>${esc(rule.title)}</strong><small>${esc(rule.text)} ${esc(RULE_FOOTER)}</small></div>`}
        <div class="rv-keys">
          <button type="button" class="rv-btn ok" data-approve><kbd>${esc(keyLabel(b.grab))}</kbd> Approve order</button>
          <button type="button" class="rv-btn no" data-deny><kbd>${esc(keyLabel(b.work))}</kbd> Deny order</button>
        </div>
      </div>
      <div class="rv-stamp" role="status"></div>`;
    root.appendChild(el);
    return el;
  }

  function finish(player, approved) {
    const o = open.get(player);
    if (!o) return;
    open.delete(player);
    player.busy = false;
    o.el.inert = true;
    const stamp = o.el.querySelector('.rv-stamp');
    if (approved != null) {
      stamp.textContent = approved ? 'APPROVED' : 'DENIED';
      stamp.classList.add('show', approved ? 'ok' : 'no');
      o.el.classList.add(approved ? 'rv-picked-ok' : 'rv-picked-no');
    }
    const el = o.el;
    setTimeout(() => el.classList.add('rv-done'), approved == null ? 0 : 220);
    setTimeout(() => el.remove(), approved == null ? 180 : 400);
    ctx.bus.emit('review:close', { player, customer: o.customer, approved });
    if (approved != null) o.onDecide(player, o.customer, approved);
  }

  return {
    isOpen: (player) => open.has(player),
    open(player, customer, rule, tierColor, onDecide) {
      if (open.has(player)) return false;
      const el = render(player, customer, rule, tierColor);
      const review = { el, customer, t: 0, onDecide };
      open.set(player, review);
      for (const [selector, approved] of [['[data-approve]', true], ['[data-deny]', false]]) {
        el.querySelector(selector).addEventListener('click', () => {
          if (open.get(player) === review && review.t >= OPEN_GUARD) finish(player, approved);
        });
      }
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
