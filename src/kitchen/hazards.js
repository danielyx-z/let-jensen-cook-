// Kitchen chaos: etcher fires (a chip left to burn ignites) (+ spread + extinguisher), burnt-chip smoke, conveyor reversals.
// Exposed as kitchen.hazards = { ignite, extinguish, target, spray, reverseBelts, fires, update, reset }.
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { cone, at, neon, disposeTree } from '../core/gfx.js';
import { disposeItem } from './items.js';

const _v = new THREE.Vector3();
const ADJACENT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SPRAY_REACH = 1.8;
const SPRAY_RATE = 55;

function makeFlames() {
  const g = new THREE.Group();
  const spec = [
    [0, 0, 0.24, 0.62, 0xff5a1a], [0.2, 0.12, 0.17, 0.44, 0xff8a1a], [-0.2, 0.08, 0.17, 0.48, 0xff3a1a],
    [0.08, -0.2, 0.15, 0.4, 0xffc23a], [-0.12, -0.16, 0.13, 0.34, 0xffd23a], [0.04, 0.04, 0.12, 0.8, 0xffe08a],
  ];
  for (const [x, z, r, h, c] of spec) {
    const f = at(cone(r, h, 5, neon(c, 2.6)), x, h / 2, z);
    f.castShadow = false;
    f.userData.h = h;
    f.userData.ph = Math.random() * 6;
    g.add(f);
  }
  g.position.y = CONFIG.COUNTER_H + 0.02;
  return g;
}

export function createHazards(ctx, k) {
  const { bus } = ctx;
  const fires = new Set();
  let nextSwitch = 0, warned = false, reversed = false;
  let burntEmit = 0;
  const sprayCarry = new WeakMap();

  const neighbours = (st) => ADJACENT
    .map(([dx, dz]) => k.stationAt(st.gx + dx, st.gz + dz))
    .filter((next) => next && !next.fire && next.type !== 'extinguisher' &&
      ADJACENT.some(([dx, dz]) => !ctx.kitchen.isSolid(next.gx + dx, next.gz + dz)));

  function ignite(st, quiet = false) {
    if (ctx.state.day?.tutorial || !st || st.fire || fires.size >= CONFIG.FIRE_MAX) return false;
    const fx = makeFlames();
    st.mesh.add(fx);
    st.fire = { t: 0, hp: 1, spread: CONFIG.FIRE_SPREAD_TIME, fx, emit: 0, sprayed: 0 };
    fires.add(st);
    bus.emit('hazard:fire', { station: st });
    if (!quiet) {
      const message = st.type === 'etcher' && st.item?.kind === 'burnt'
        ? 'Etcher on fire! Grab the extinguisher.'
        : 'The fire is spreading!';
      ctx.toast(message, 'bad');
    }
    return true;
  }

  function extinguish(st, quiet = false) {
    if (!st?.fire) return;
    disposeTree(st.fire.fx);
    st.fire = null;
    fires.delete(st);
    st.bar.set(-1);
    if (st.type === 'etcher' && st.item?.kind === 'burnt') {
      disposeItem(ctx.kitchen.takeItem(st));
    }
    if (quiet) return;
    for (let i = 0; i < 14; i++) k.particles.emit('steam', st.x + (Math.random() - 0.5) * 0.6, CONFIG.COUNTER_H + 0.2, st.z + (Math.random() - 0.5) * 0.6, { vy: 1.2 });
    bus.emit('hazard:extinguished', { station: st });
    ctx.toast('Fire out!', 'good');
  }

  /** Follow the spray to the first counter it hits. */
  function target(player) {
    const { pos, facing } = player;
    const steps = 18;
    for (let i = 1; i <= steps; i++) {
      const distance = i * SPRAY_REACH / steps;
      const { gx, gz } = ctx.kitchen.toGrid(pos.x + facing.x * distance, pos.z + facing.z * distance);
      const st = k.stationAt(gx, gz);
      if (st) return st.fire ? st : null;
    }
    return null;
  }

  /** Player holds Work with an extinguisher (st = first burning station hit, if any). */
  function spray(player, st, dt) {
    const f = player.facing;
    const x = player.pos.x + f.x * 0.55;
    const z = player.pos.z + f.z * 0.55;
    let carry = (sprayCarry.get(player) ?? 0) + SPRAY_RATE * dt;
    while (carry >= 1) {
      carry--;
      k.particles.emit('spray', x, 1.25, z, { vx: f.x * 6, vy: -0.05, vz: f.z * 6 });
    }
    sprayCarry.set(player, carry);
    if (st?.fire) {
      const fire = st.fire;
      if (fire.sprayed <= 0) bus.emit('hazard:spray-contact', { player, station: st });
      fire.sprayed = 0.2;
      fire.hp -= dt / CONFIG.EXTINGUISH_TIME;
      if (fire.hp <= 0) extinguish(st);
    }
  }

  function reverseBelts(quiet = false) {
    reversed = !reversed;
    for (const st of k.stations) {
      if (st.type !== 'conveyor') continue;
      st.dir.x = -st.dir.x; st.dir.z = -st.dir.z;
      if (st.item) st.beltT = 1 - (st.beltT ?? 0.5);
    }
    bus.emit('hazard:conveyor', { reversed });
    if (!quiet) ctx.toast('Conveyors switched direction!', 'warn');
  }

  const switchTimes = () => CONFIG.CONVEYOR_SWITCH_AT.map((f) => f * ctx.state.shiftSeconds);
  const hasBelts = () => k.stations.some((s) => s.type === 'conveyor');

  return {
    fires, ignite, extinguish, target, spray, reverseBelts,
    get reversed() { return reversed; },

    update(dt) {
      const clock = ctx.state.shiftSeconds - ctx.state.timeLeft;

      // --- conveyor reversals (with warning)
      const times = switchTimes();
      if (nextSwitch < times.length && hasBelts()) {
        const at = times[nextSwitch];
        if (!warned && clock >= at - CONFIG.CONVEYOR_WARN) {
          warned = true;
          ctx.toast(`Conveyors reversing in ${CONFIG.CONVEYOR_WARN}s!`, 'warn');
          for (const st of k.stations) if (st.type === 'conveyor') st.warnT = CONFIG.CONVEYOR_WARN;
        }
        if (clock >= at) { reverseBelts(); nextSwitch++; warned = false; }
      }

      // --- fires
      for (const st of [...fires]) {
        const f = st.fire;
        f.t += dt;
        f.sprayed -= dt;
        if (f.sprayed <= 0) f.hp = Math.min(1, f.hp + dt * 0.12); // regrows if you stop spraying
        st.bar.set(f.hp, f.sprayed > 0 ? 0xffffff : 0xff5a1a);
        // flicker
        const s = 0.55 + f.hp * 0.55;
        for (const c of f.fx.children) {
          const ph = c.userData.ph;
          const y = s * (0.8 + Math.sin(f.t * 17 + ph) * 0.2 + Math.sin(f.t * 29 + ph * 2) * 0.1);
          c.scale.set(s, y, s);
          c.position.y = (c.userData.h * y) / 2;
          c.rotation.y += dt * 2;
        }
        // particles
        f.emit += dt * (f.sprayed > 0 ? 14 : 22 * f.hp);
        while (f.emit >= 1) {
          f.emit--;
          const x = st.x + (Math.random() - 0.5) * 0.6, z = st.z + (Math.random() - 0.5) * 0.6;
          const r = Math.random();
          if (f.sprayed > 0) k.particles.emit('steam', x, CONFIG.COUNTER_H + 0.3, z, { vy: 0.7 });
          else if (r < 0.5) k.particles.emit('flame', x, CONFIG.COUNTER_H + 0.3, z, { vy: 1.2 });
          else if (r < 0.85) k.particles.emit('soot', x, CONFIG.COUNTER_H + 0.7, z, { vy: 0.8 });
          else k.particles.emit('ember', x, CONFIG.COUNTER_H + 0.4, z, { vy: 2 });
        }
        // the item on a burning station is lost after a while
        if (st.item && f.t >= CONFIG.FIRE_DESTROY_TIME) {
          const it = st.item;
          st.item = null;
          st.progress = 0;
          if (it.kind === 'gpu') ctx.toast('The card burned to a crisp!', 'bad');
          bus.emit('item:burned', { station: st, item: it });
          disposeItem(it);
          for (let i = 0; i < 10; i++) k.particles.emit('ember', st.x, CONFIG.COUNTER_H + 0.3, st.z, { vy: 2.5 });
        }
        // spread
        f.spread -= dt;
        if (f.spread <= 0) {
          f.spread = CONFIG.FIRE_SPREAD_TIME;
          const opts = neighbours(st);
          if (opts.length) ignite(opts[Math.floor(Math.random() * opts.length)]);
        }
      }

      // --- smoke from burnt chips (on stations or in hands)
      burntEmit += dt * 5;
      if (burntEmit >= 1) {
        burntEmit = 0;
        for (const st of k.stations) {
          if (st.item?.kind === 'burnt') k.particles.emit('smoke', st.item.mesh.position.x, CONFIG.COUNTER_H + 0.15, st.item.mesh.position.z, { vy: 0.4 });
        }
        for (const p of ctx.players) {
          if (p.item?.kind === 'burnt') {
            p.item.mesh.getWorldPosition(_v);
            k.particles.emit('smoke', _v.x, _v.y + 0.12, _v.z, { vy: 0.4 });
          }
        }
      }
    },

    reset() {
      for (const st of [...fires]) extinguish(st, true);
      if (reversed) reverseBelts(true);
      for (const st of k.stations) if (st.dir) { st.dir.x = st.def.dir[0]; st.dir.z = st.def.dir[1]; st.warnT = 0; }
      reversed = false;
      nextSwitch = 0; warned = false;
    },
  };
}
