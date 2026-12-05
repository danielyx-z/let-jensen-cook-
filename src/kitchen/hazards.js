// Kitchen chaos: etcher fires (a chip left to burn ignites) (+ spread + extinguisher), burnt-chip smoke, conveyor reversals.
// Exposed as kitchen.hazards = { ignite, extinguish, spray, reverseBelts, fires, update, reset }.
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { cone, at, neon, disposeTree } from '../core/gfx.js';
import { disposeItem } from './items.js';

const _v = new THREE.Vector3();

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
  let clock = 0;
  let nextSwitch = 0, warned = false, reversed = false;
  let burntEmit = 0;

  const neighbours = (st) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dz]) => k.stationAt(st.gx + dx, st.gz + dz))
    .filter(Boolean);

  function ignite(st, quiet = false) {
    if (!st || st.fire || fires.size >= CONFIG.FIRE_MAX) return false;
    const fx = makeFlames();
    st.mesh.add(fx);
    st.fire = { t: 0, hp: 1, spread: CONFIG.FIRE_SPREAD_TIME, fx, emit: 0, sprayed: 0 };
    fires.add(st);
    bus.emit('hazard:fire', { station: st });
    if (!quiet) {
      ctx.toast(st.type === 'etcher' ? 'A burnt chip caught FIRE! Grab the extinguisher!' : 'The fire is spreading!', 'bad');
    }
    return true;
  }

  function extinguish(st, quiet = false) {
    if (!st?.fire) return;
    disposeTree(st.fire.fx);
    st.fire = null;
    fires.delete(st);
    st.bar.set(-1);
    for (let i = 0; i < 14; i++) k.particles.emit('steam', st.x + (Math.random() - 0.5) * 0.6, CONFIG.COUNTER_H + 0.2, st.z + (Math.random() - 0.5) * 0.6, { vy: 1.2 });
    bus.emit('hazard:extinguished', { station: st });
    if (!quiet) ctx.toast('Fire out!', 'good');
  }

  /** Player holds Work with an extinguisher (st = station in front, may be null). */
  function spray(player, st, dt) {
    const f = player.facing;
    _v.set(player.pos.x + f.x * 0.55, 1.35, player.pos.z + f.z * 0.55);
    const n = 3;
    for (let i = 0; i < n; i++) {
      k.particles.emit('spray', _v.x, _v.y, _v.z, { vx: f.x * 4.2, vy: -1.2, vz: f.z * 4.2 });
    }
    if (st?.fire) {
      st.fire.sprayed = 0.2;
      st.fire.hp -= dt / CONFIG.EXTINGUISH_TIME;
      if (st.fire.hp <= 0) extinguish(st);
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
    fires, ignite, extinguish, spray, reverseBelts,
    get reversed() { return reversed; },

    update(dt) {
      clock += dt;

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
        f.emit += dt * 22 * f.hp;
        while (f.emit >= 1) {
          f.emit--;
          const x = st.x + (Math.random() - 0.5) * 0.6, z = st.z + (Math.random() - 0.5) * 0.6;
          const r = Math.random();
          if (r < 0.5) k.particles.emit('flame', x, CONFIG.COUNTER_H + 0.3, z, { vy: 1.2 });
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
          const opts = neighbours(st).filter((n) => !n.fire);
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
      clock = 0; nextSwitch = 0; warned = false;
    },
  };
}
