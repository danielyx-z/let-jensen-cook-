// LANE 2: customers, resumes, approval ("spy or not").
//
//   createCustomers(ctx) -> {
//     update(dt), reset(),
//     tryDeliver(item, player) -> bool   // boxed GPU dropped at a PICKUP window
//     openReview(player)                  // cook pressed grab at a RESUMES desk
//     list                                // current customers (read-only for others)
//     rule                                // this shift's rule card (read-only)
//   }
//
// Customer states: walking -> needsReview -> reviewing -> approved -> leaving
//                                                      \-> leaving (denied)
// Events: review:open/close (reviewUI), order:approved, order:denied, order:delivered,
//         customer:left, rule:card.
import { CONFIG, formatCash, GPU_TIERS } from '../core/config.js';
import { rng, makeLabel, makeBar } from '../core/gfx.js';
import { gpuTier } from '../kitchen/items.js';
import { createCustomerModel, randomLook } from '../characters/customerModel.js';
import { createPortraitModel, pickPortrait, portraitsReady } from '../characters/portrait25d.js';
import { generateResume, judge, pickRule, RULE_FOOTER } from './resumes.js';
import { createReviewUI } from './reviewUI.js';
import { campaignApplication } from './campaign.js';
import { itemIcon, recipeParts } from '../ui/recipeIcons.js';

// Tuning for this lane (kept here so lane 2 doesn't need to edit core config).
const T = {
  FIRST_SPAWN: 1.5,
  SECOND_SPAWN: 9,         // a quick second customer so the queue fills up
  SPAWN_EVERY: [18, 24],   // seconds between later customers (solo)
  COOP_SPAWN_MULT: 0.9,    // co-op: a bit faster
  EMPTY_QUEUE_SPAWN: 6,    // if nobody is waiting, the next one comes sooner
  QUEUE_FULL_RETRY: 2,
  TIER_PATIENCE: { potato: 0.9, gamer: 1.05, ai: 1.35 }, // x CONFIG.PATIENCE
  REVIEW_DRAIN: 0.35,      // patience drains slower while being read
  IMPATIENT_AT: 0.3,       // patience fraction where they start tapping feet
  WALK_SPEED: 2.6,
  TIP_MAX: 0.5,            // tip = pay * TIP_MAX * patience fraction
  REP_DELIVERY: 3,
  REP_FAST_BONUS: 1,       // delivered with > 60% patience left
  REP_GOOD_DENY: 3,
  REP_WRONG_DENY: -3,
  REP_WALKOUT: -6,
  REP_BAD_APPROVE: { scalper: -12, villain: -15, miner: -10, rule: -7 },
};

const LINES = {
  approveWrongDeliver: {
    scalper: (c) => `That was a scalper! ${c.resume.name}'s card is already on AuctionBay.`,
    villain: (c) => `That was a villain! Enjoy your new doom laser, everyone.`,
    miner: () => 'That was a crypto miner! The rule card said no.',
    rule: (c) => `Rule broken: ${c.verdict.reason}`,
  },
  approveWrongLeave: {
    scalper: () => 'That was a scalper! At least they left empty-handed.',
    villain: () => 'That was a villain! They got bored of waiting. Phew?',
    miner: () => 'That was a crypto miner! Good thing they left.',
    rule: (c) => `They shouldn't have been approved: ${c.verdict.reason}`,
  },
  goodDeny: {
    scalper: ['Good call! That was a scalper.', 'Denied a scalper. The bots weep.'],
    villain: ['Good call! That was a villain.', 'Villain denied. The doom laser stays dark.'],
    miner: ['Good call! Crypto miner, banned today.', 'Miner denied. The power grid thanks you.'],
    rule: ['Good call! Rules are rules.', 'By the book. Corporate is proud.'],
  },
  wrongDeny: ['Lost sale! {name} was legit.', 'Oops, {name} was a real customer.', '{name} was legit. They are telling the group chat.'],
  walkout: ['{name} walked out!', '{name} got tired of waiting.', '{name} left a one-star review.'],
};

const TIER_CSS = { potato: 'var(--warning)', gamer: '#9cc9f9', ai: 'var(--signal)' };
const STATUS_TEXT = { walking: 'ARRIVING', needsReview: 'REVIEW', reviewing: 'READING', approved: 'APPROVED' };
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const fill = (s, c) => s.replace('{name}', c.resume.name.split(' ')[0]);

export function createCustomers(ctx) {
  const { bus, kitchen } = ctx;
  const review = createReviewUI(ctx);
  const list = [];
  const params = new URLSearchParams(location.search);
  const forceRule = params.get('rule');
  let rule = pickRule(1, rng());
  let spawnTimer = T.FIRST_SPAWN;
  let spawned = 0;
  let nextId = 1;
  const shiftRand = { r: rng() };

  // ---- HUD bits
  const hudEl = document.getElementById('hud');
  let ordersEl = document.getElementById('orders');
  if (!ordersEl) { ordersEl = document.createElement('div'); ordersEl.id = 'orders'; hudEl.appendChild(ordersEl); }
  const badge = document.createElement('div');
  badge.id = 'rule-badge';
  badge.className = 'card';
  document.getElementById('hud-right').appendChild(badge);

  function showRule() {
    const day = ctx.state.day;
    const title = day ? `Day ${ctx.state.dayNumber} · ${day.title}` : rule.title;
    const description = day?.briefing ?? `${rule.text} ${RULE_FOOTER}`;
    badge.innerHTML = `<strong class="rb-t">${title}</strong><small>${description}</small><small class="rb-lesson" hidden></small>`;
    badge.style.display = 'block';
  }

  bus.on('shift:start', ({ shift }) => {
    shiftRand.r = rng((shift * 7919 + ((Math.random() * 1e6) | 0)) >>> 0);
    rule = ctx.state.day ?? pickRule(shift, shiftRand.r, rule?.id, forceRule);
    showRule();
    if (!ctx.state.day) ctx.toast(`Today's rule: ${rule.title}`, 'warn');
    bus.emit('rule:card', { rule });
  });
  bus.on('shift:end', () => {
    review.closeAll();
    badge.style.display = 'none';
  });

  // ---- 3D bubble over each customer: status label + patience bar
  function setBubble(c, text, color) {
    if (c.bubbleText === text) return;
    c.bubbleText = text;
    if (c.label) { c.label.removeFromParent(); c.label.material.map?.dispose(); c.label.material.dispose(); }
    c.label = makeLabel(text, { color, height: 0.3 });
    c.label.position.y = 0.32;
    c.bubble.add(c.label);
  }

  const usedPortraits = new Set();
  let portraitsLoaded = false;
  portraitsReady.then(() => { portraitsLoaded = true; });

  function spawn(customer, opening = false) {
    const used = new Set(list.filter((c) => c.state !== 'leaving').map((c) => c.spot));
    const free = kitchen.queueSpots.filter((s) => !used.has(s.index));
    if (!free.length) return false;
    const spot = opening ? free[Math.floor(free.length / 2)] : free[Math.floor(shiftRand.r() * free.length)];
    const seed = (shiftRand.r() * 2 ** 32) >>> 0;
    const r = rng(seed);
    const id = nextId++;
    const application = customer && campaignApplication(customer, rule, id);
    const resume = application?.resume ?? generateResume(r, rule, id);
    const order = application?.order ?? { tier: resume.tier, quantity: 1 };
    const look = randomLook(r, 'baddie');
    const portrait = pickPortrait(r, 'baddie', usedPortraits);
    if (portrait) {
      usedPortraits.add(portrait.id);
      look.portrait = portrait.id;
      if (portrait.name) resume.name = portrait.name;
    }
    const model = (portrait && createPortraitModel(look, { scale: 1.25 })) || createCustomerModel(look);
    model.group.position.set(kitchen.entrance.x, 0, kitchen.entrance.z);
    ctx.scene.add(model.group);

    const anchor = model.group.userData?.bubbleAnchor;
    const bubble = new ctx.THREE.Group();
    if (anchor) anchor.add(bubble); else { bubble.position.y = 2.05; model.group.add(bubble); }
    const bar = makeBar(0.7, 0.09);
    bubble.add(bar.object);

    const maxPatience = customer?.patience ?? CONFIG.PATIENCE * T.TIER_PATIENCE[order.tier];
    const c = {
      id, resume, look, portrait, model, bubble, bar, label: null, bubbleText: '',
      spot: spot.index, spotPos: spot,
      path: kitchen.entryPath ? kitchen.entryPath(spot) : [{ x: spot.x, z: kitchen.entrance.z }, { x: spot.x, z: spot.z }],
      order, remaining: order.quantity, lesson: application?.lesson,
      verdict: application?.verdict ?? judge(resume, rule),
      approved: false, reviewedBy: null,
      state: 'walking', mood: 'walking',
      patience: maxPatience, maxPatience,
      emote: 0,
    };
    list.push(c);
    spawned++;
    return c;
  }

  function leave(c, mood) {
    c.state = 'leaving';
    c.mood = mood;
    c.emote = 1.2; // show happy/angry in place briefly before walking off
    c.path = kitchen.exitPath ? kitchen.exitPath(c.spotPos) : [{ x: c.spotPos.x, z: kitchen.exit.z }, { x: kitchen.exit.x, z: kitchen.exit.z }];
    c.bar.set(-1);
    if (c.label) c.label.visible = false;
    review.cancelFor(c);
  }

  function walk(c, dt, speed = T.WALK_SPEED) {
    const g = c.model.group.position;
    while (c.path.length) {
      const t = c.path[0];
      const dx = t.x - g.x, dz = t.z - g.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.04) { c.path.shift(); continue; }
      const step = Math.min(d, speed * dt);
      g.x += (dx / d) * step; g.z += (dz / d) * step;
      c.model.group.rotation.y = Math.atan2(dx, dz);
      return false;
    }
    return true;
  }

  function disposeCustomer(c) {
    c.bubble.traverse((o) => { if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } });
    c.bubble.removeFromParent();
    c.model.dispose();
  }

  const score = (cash, rep, reason, trumpPatience = 0) => bus.emit('score:add', { cash, rep, reason, trumpPatience });

  function decide(player, c, approved) {
    if (c.state !== 'reviewing') return;
    c.reviewedBy = null;
    const v = c.verdict;
    const correct = approved === v.shouldApprove;
    if (approved) {
      c.approved = true;
      c.state = 'approved';
      c.mood = 'happy';
      c.emote = 1.0;
      bus.emit('order:approved', { customer: c, correct, player });
      if (ctx.state.day && !correct) {
        score(0, T.REP_BAD_APPROVE.rule, 'approve-wrong', -15);
        ctx.toast(`${v.reason} Trump Patience −15`, 'bad');
      } else {
        ctx.toast(`Approved ${c.resume.name}: ${c.resume.tierName}`, 'info');
      }
    } else {
      bus.emit('order:denied', { customer: c, correct, player });
      if (correct) {
        const pool = LINES.goodDeny[v.kind] ?? LINES.goodDeny.rule;
        score(0, T.REP_GOOD_DENY, 'deny-correct');
        ctx.toast(ctx.state.day ? `Correct denial. ${v.reason}` : pool[c.id % pool.length], 'good');
      } else {
        score(0, T.REP_WRONG_DENY, 'deny-wrong');
        ctx.toast(fill(LINES.wrongDeny[c.id % LINES.wrongDeny.length], c), 'bad');
      }
      bus.emit('customer:left', { customer: c, happy: false });
      leave(c, 'angry');
    }
  }

  const isReady = (customer) => customer.state === 'approved' && customer.remaining > 0;
  // Use the same matching policy for the highlighted ticket and the pickup window.
  function nextForTier(tier) {
    let next;
    for (const customer of list) {
      if (!isReady(customer) || customer.order.tier !== tier) continue;
      if (!next || customer.patience / customer.maxPatience < next.patience / next.maxPatience) next = customer;
    }
    return next;
  }
  function dispatchOrder() {
    const first = list.find(isReady);
    return first && nextForTier(first.order.tier);
  }

  // ---- orders HUD
  let uiTimer = 0;
  // Keyed DOM: tickets are created once (customers arrive in list order, so appending keeps
  // the order) and then only patched, so their entrance animation doesn't replay every tick.
  const tickets = new Map();
  function renderOrders() {
    const guided = dispatchOrder();
    const live = list.filter((c) => c.state !== 'leaving');
    const keep = new Set(live.map((c) => c.id));
    for (const [id, tk] of tickets) if (!keep.has(id)) { tk.el.remove(); tickets.delete(id); }
    for (const c of live) {
      let tk = tickets.get(c.id);
      if (!tk) {
        const el = document.createElement('div');
        el.style.setProperty('--tier', TIER_CSS[c.order.tier]);
        el.innerHTML = `<div class="tk-top"><b>${itemIcon('gpu')}<span class="tk-model"></span><span class="tk-count"></span></b><span class="tk-st"></span></div>
          <small></small>${recipeParts(c.order.tier)}<div class="pbar" role="progressbar" aria-label="Order patience"><i></i></div>`;
        el.querySelector('.tk-model').textContent = c.resume.tierName;
        tk = {
          el, st: el.querySelector('.tk-st'), sm: el.querySelector('small'), count: el.querySelector('.tk-count'),
          bar: el.querySelector('.pbar i'), key: '', percent: -1, band: '',
        };
        tickets.set(c.id, tk);
        ordersEl.appendChild(el);
      }
      const frac = Math.max(0, c.patience / c.maxPatience);
      const low = frac < T.IMPATIENT_AT;
      const who = c.state === 'reviewing' && c.reviewedBy ? (c.reviewedBy.index === 0 ? ' (Jensen)' : ' (Intern)') : '';
      const key = `${c.state}:${low}:${who}:${c.remaining}:${c === guided}`;
      if (key !== tk.key) {
        tk.key = key;
        tk.el.className = `ticket st-${c.state}${low ? ' low' : ''}${c === guided ? ' is-guided' : ''}`;
        tk.st.textContent = c === guided ? 'GUIDED' : STATUS_TEXT[c.state];
        tk.count.textContent = c.order.quantity > 1 ? `×${c.remaining}` : '';
        tk.count.setAttribute('aria-label', `${c.remaining} remaining`);
        const detail = ctx.state.day ? `${c.order.quantity - c.remaining} / ${c.order.quantity} shipped` : c.resume.priceText;
        tk.sm.textContent = `${c.resume.name}${who} · ${detail}`;
        tk.sm.title = tk.sm.textContent;
      }
      const band = frac > 0.5 ? '' : low ? 'low' : 'mid';
      if (band !== tk.band) {
        tk.band = band;
        tk.bar.className = band;
      }
      const percent = Math.round(frac * 100);
      if (percent !== tk.percent) {
        tk.percent = percent;
        tk.bar.style.width = `${percent}%`;
        tk.bar.parentElement.setAttribute('aria-valuenow', percent);
      }
    }
  }
  function clearOrders() {
    tickets.clear();
    ordersEl.replaceChildren();
  }

  function arrive(c) {
    c.approved = !!ctx.state.day && !ctx.state.day.blacklist;
    c.state = c.approved ? 'approved' : 'needsReview';
    c.model.group.rotation.y = 0;
    if (c.lesson) {
      const lesson = badge.querySelector('.rb-lesson');
      lesson.textContent = c.lesson;
      lesson.hidden = false;
    }
  }

  const api = {
    get list() { return list; },
    get dispatchOrder() { return dispatchOrder(); },
    get rule() { return rule; },
    get spawned() { return spawned; },
    get finishedDay() {
      return !!ctx.state.day && spawned === ctx.state.day.customers.length && list.length === 0;
    },

    startOpening() {
      const c = spawn(ctx.state.day?.customers[0], true);
      const position = c.model.group.position;
      position.set(c.spotPos.x + 2.4, 0, c.spotPos.z - 2.6);
      c.path = [{ x: c.spotPos.x + 0.9, z: c.spotPos.z - 2.2 }, c.spotPos];
      c.bubble.visible = false;
      return c;
    },

    updateOpening(c, dt) {
      const arrived = walk(c, dt, 2.1);
      if (arrived) c.model.group.rotation.y = 0;
      c.model.update(dt, arrived ? 'reading' : 'walking');
      return arrived;
    },

    finishOpening(c) {
      if (!ctx.state.day) spawnTimer = T.SECOND_SPAWN;
      c.path.length = 0;
      c.model.group.position.set(c.spotPos.x, 0, c.spotPos.z);
      c.bubble.visible = true;
      arrive(c);
      renderOrders();
    },

    update(dt) {
      const { day, timeLeft, shiftSeconds } = ctx.state;
      if (day) {
        const next = day.customers[spawned];
        if (portraitsLoaded && next && timeLeft >= 25 && shiftSeconds - timeLeft >= next.at) spawn(next);
      } else {
        spawnTimer -= dt;
        if (portraitsLoaded && spawnTimer <= 0) {
          if (spawn()) {
            const [lo, hi] = T.SPAWN_EVERY;
            const mult = ctx.state.mode === 2 ? T.COOP_SPAWN_MULT : 1;
            spawnTimer = spawned === 1 ? T.SECOND_SPAWN : (lo + shiftRand.r() * (hi - lo)) * mult;
          } else spawnTimer = T.QUEUE_FULL_RETRY;
        }
        if (!list.some((c) => c.state !== 'leaving') && spawnTimer > T.EMPTY_QUEUE_SPAWN) spawnTimer = T.EMPTY_QUEUE_SPAWN;
      }

      review.update(dt);

      for (const c of [...list]) {
        if (c.emote > 0) c.emote -= dt;
        if (c.state === 'walking') {
          if (walk(c, dt)) arrive(c);
        } else if (c.state === 'needsReview' || c.state === 'approved' || c.state === 'reviewing') {
          c.patience -= dt * (c.state === 'reviewing' ? T.REVIEW_DRAIN : 1);
          if (c.state === 'reviewing') c.patience = Math.max(1, c.patience);
          if (c.patience <= 0) walkout(c);
        } else if (c.state === 'leaving') {
          if (c.emote <= 0 && walk(c, dt)) {
            disposeCustomer(c);
            list.splice(list.indexOf(c), 1);
            continue;
          }
        }

        // visuals
        const frac = c.patience / c.maxPatience;
        let mood;
        if (c.state === 'leaving') mood = c.emote > 0 ? c.mood : 'walking';
        else if (c.state === 'walking') mood = 'walking';
        else if (c.state === 'reviewing') mood = 'reading';
        else if (c.emote > 0) mood = c.mood;
        else mood = frac < T.IMPATIENT_AT ? 'impatient' : 'waiting';
        c.model.update(dt, mood);

        if (c.state === 'needsReview') setBubble(c, 'REVIEW', '#ff3fb4');
        else if (c.state === 'reviewing') setBubble(c, 'READING...', '#ffd166');
        else if (c.state === 'approved') setBubble(c, c.resume.tierName, hex(GPU_TIERS[c.order.tier].color));
        if (c.state !== 'leaving' && c.state !== 'walking') {
          c.bar.set(frac, frac > 0.5 ? 0x76ff3a : frac > T.IMPATIENT_AT ? 0xffd166 : 0xff3030);
        }
      }

      uiTimer -= dt;
      if (uiTimer <= 0) { renderOrders(); uiTimer = 0.2; }
    },

    tryDeliver(item, player) {
      const tier = gpuTier(item.gpu);
      if (!tier) { ctx.toast('That card is a Frankenstein. Nobody wants it.', 'warn'); return false; }
      const c = nextForTier(tier);
      if (!c) {
        const unreviewed = list.some((x) => (x.state === 'needsReview' || x.state === 'reviewing') && x.order.tier === tier);
        ctx.toast(unreviewed ? 'Approve a matching order first!' : `Nobody is waiting on a ${GPU_TIERS[tier].name}.`, 'warn');
        return false;
      }
      const base = c.resume.price;
      const frac = c.patience / c.maxPatience;
      const v = c.verdict;
      let cash, tip = 0, rep;
      if (v.shouldApprove) {
        tip = Math.round(base * T.TIP_MAX * frac);
        cash = base + tip;
        rep = T.REP_DELIVERY + (frac > 0.6 ? T.REP_FAST_BONUS : 0);
        ctx.toast(`+${formatCash(base)} (+${formatCash(tip)} tip) ${c.resume.tierName}`, 'good');
      } else if (ctx.state.day) {
        cash = base;
        rep = 0; // The decision already applied the penalty.
        ctx.toast(`+${formatCash(base)} ${c.resume.tierName}`, 'info');
      } else {
        // bad approval revealed: they pay (budget permitting) but your reputation tanks
        cash = Math.min(base, c.resume.budget);
        rep = T.REP_BAD_APPROVE[v.kind] ?? T.REP_BAD_APPROVE.rule;
        ctx.toast(LINES.approveWrongDeliver[v.kind]?.(c) ?? v.reason, 'bad');
      }
      c.remaining--;
      if (c.remaining === 0) leave(c, 'happy');
      score(cash, rep, v.shouldApprove ? 'delivery' : 'delivery-bad-approval');
      bus.emit('order:delivered', { customer: c, tier, cash: cash - tip, tip, player });
      if (c.remaining === 0) bus.emit('customer:left', { customer: c, happy: true });
      return true;
    },

    openReview(player) {
      if (review.isOpen(player)) return;
      if (ctx.state.day && !ctx.state.day.blacklist) {
        ctx.toast('All orders are already approved today.', 'info');
        return;
      }
      const c = list
        .filter((x) => x.state === 'needsReview')
        .sort((a, b) => a.id - b.id)[0];
      if (!c) {
        const coming = list.some((x) => x.state === 'walking');
        ctx.toast(coming ? 'Next applicant is still walking up...' : 'No applications in the tray.', 'info');
        return;
      }
      c.state = 'reviewing';
      c.reviewedBy = player;
      review.open(player, c, rule, TIER_CSS[c.order.tier], decide);
    },

    reset() {
      review.closeAll();
      for (const c of list) disposeCustomer(c);
      list.length = 0;
      spawnTimer = T.FIRST_SPAWN;
      spawned = 0;
      usedPortraits.clear();
      clearOrders();
    },
  };

  function walkout(c) {
    const v = c.verdict;
    if (c.approved && !v.shouldApprove && !ctx.state.day) {
      // bad approval revealed on the way out
      score(0, T.REP_BAD_APPROVE[v.kind] ?? T.REP_BAD_APPROVE.rule, 'walkout-bad-approval');
      ctx.toast(LINES.approveWrongLeave[v.kind]?.(c) ?? v.reason, 'bad');
    } else if (!v.shouldApprove) {
      ctx.toast(`${c.resume.name.split(' ')[0]} gave up. (Shady anyway.)`, 'info');
    } else {
      score(0, T.REP_WALKOUT, 'walkout');
      ctx.toast(fill(LINES.walkout[c.id % LINES.walkout.length], c), 'bad');
    }
    bus.emit('customer:left', { customer: c, happy: false });
    leave(c, 'angry');
  }

  return api;
}
