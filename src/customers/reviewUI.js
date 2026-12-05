// Shipment screening sits beside the reviewing player’s controls.

const KEY_LABEL = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Period: '.', Slash: '/', Comma: ',', Semicolon: ';', Enter: 'Enter', Space: 'Space' };
export const keyLabel = (code) => KEY_LABEL[code] ?? code.replace(/^Key|^Digit/, '');

const OPEN_GUARD = 0.3; // seconds before keys count, so a double-tap doesn't auto-approve
const COOK_NAME = ['Jensen', 'Elon'];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * createReviewUI(ctx) -> { open(player, customer, tierColorCss, onDecide), update(dt), closeAll(), isOpen(player) }
 * onDecide(player, customer, approved) is called once; the panel then animates away.
 */
export function createReviewUI(ctx) {
  const root = document.getElementById('review');
  const open = new Map(); // player -> { el, customer, t, onDecide }

  function campaignDocuments(customer, day) {
    const { order, resume } = customer;
    return `
      <div class="rv-rule">
        <strong>Government blacklist</strong>
        <ul class="rv-blacklist">${day.blacklist.map((name) => `<li>${esc(name)}</li>`).join('')}</ul>
        <small>${esc(day.briefing)}</small>
      </div>
      <div class="rv-docs" aria-label="Application documents">
        <section class="rv-paper">
          <h3 class="display">Order form</h3>
          <div class="rv-order"><span class="rv-tier">${order.quantity} × ${esc(resume.tierName)}</span><strong>${esc(resume.priceText)} each</strong></div>
          <dl>
            <dt>Current employer</dt><dd>${esc(order.employer)}</dd>
            ${day.crossCheck ? `<dt>Declared recipient</dt><dd>${esc(order.recipient)}</dd>` : ''}
            <dt>Purchase purpose</dt><dd>${esc(order.use)}</dd>
            <dt>Customer</dt><dd>${esc(order.name)}</dd>
          </dl>
        </section>
        ${day.crossCheck ? `<section class="rv-paper">
          <h3 class="display">Supporting document</h3>
          <dl>
            <dt>Current employer</dt><dd>${esc(resume.employer)}</dd>
            <dt>Final recipient</dt><dd>${esc(resume.recipient)}</dd>
            <dt>Intended use</dt><dd>${esc(resume.use)}</dd>
            <dt>Project</dt><dd>${esc(resume.project)}</dd>
          </dl>
        </section>` : ''}
      </div>`;
  }

  function render(player, c, tierColor) {
    const r = c.resume;
    const b = player.bindings;
    const el = document.createElement('section');
    el.className = 'card rv-panel rv-campaign';
    el.dataset.operator = player.index;
    el.setAttribute('aria-label', 'Shipment order review');
    el.style.setProperty('--tier', tierColor);
    el.innerHTML = `
      <header class="rv-header">
        <strong>${esc(r.name)}</strong>
        <span class="caption">${esc(COOK_NAME[player.index])} · #${String(r.id).padStart(4, '0')}</span>
      </header>
      <div class="rv-body" tabindex="0" aria-label="Order paperwork">
        ${campaignDocuments(c, ctx.state.day)}
      </div>
      <div class="rv-keys">
          <button type="button" class="rv-btn ok" data-approve><kbd>${esc(keyLabel(b.grab))}</kbd> Approve order</button>
          <button type="button" class="rv-btn no" data-deny><kbd>${esc(keyLabel(b.work))}</kbd> Deny order</button>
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
    open(player, customer, tierColor, onDecide) {
      if (open.has(player)) return false;
      const el = render(player, customer, tierColor);
      const review = {
        el, customer, t: 0, onDecide,
        documents: el.querySelector('.rv-body'),
      };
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
        const scrollable = o.documents.scrollHeight > o.documents.clientHeight;
        const direction = Number(input.isDown(player.bindings.down)) - Number(input.isDown(player.bindings.up));
        if (direction && scrollable) o.documents.scrollTop += direction * 180 * dt;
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
