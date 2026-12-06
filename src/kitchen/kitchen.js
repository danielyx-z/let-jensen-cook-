// Builds the kitchen from LAYOUT and owns grid queries, collision, item placement,
// hazards (fire / conveyors), particles, throws and little "juice" tweens.
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { mat } from '../core/gfx.js';
import { LAYOUT } from './layout.js';
import { batchStationMeshes } from './stationBatches.js';
import { STATION_DEFS, buildStation, updateStationStatus } from './stations.js';
import { disposeItem, combine, canCombine } from './items.js';
import { createParticles } from './particles.js';
import { createHazards } from './hazards.js';
import { buildDecor } from './decor.js';
import { holdItem } from './interact.js';
import { createManufacturingTasks } from './manufacturingTasks.js';
import { createGuidance } from './guidance.js';
import { acceptsSolderPart, createSolderTasks, stageSolderPart, takeSolderPart } from './solder.js';

export function createKitchen(ctx) {
  const T = CONFIG.TILE;
  const H = LAYOUT.length, W = LAYOUT[0].length;
  const root = new THREE.Group();
  root.name = 'kitchen';
  ctx.scene.add(root);

  const toWorld = (gx, gz) => ({ x: (gx - (W - 1) / 2) * T, z: (gz - (H - 1) / 2) * T });
  const toGrid = (x, z) => ({ gx: Math.round(x / T + (W - 1) / 2), gz: Math.round(z / T + (H - 1) / 2) });

  const grid = Array.from({ length: H }, () => Array(W).fill(null));
  const stations = [];
  const spawns = {};

  const decor = buildDecor(root, { W, H, T });

  // ---- stations
  for (let gz = 0; gz < H; gz++) {
    if (LAYOUT[gz].length !== W) console.warn(`[kitchen] layout row ${gz} has wrong length`);
    for (let gx = 0; gx < W; gx++) {
      const ch = LAYOUT[gz][gx];
      if (ch === '.') continue;
      if (ch === '1' || ch === '2') { spawns['p' + ch] = toWorld(gx, gz); continue; }
      const def = STATION_DEFS[ch];
      if (!def) { console.warn(`[kitchen] unknown layout char "${ch}"`); continue; }
      const st = buildStation(def, ch);
      const { x, z } = toWorld(gx, gz);
      Object.assign(st, { gx, gz, x, z });
      st.mesh.position.set(x, 0, z);
      root.add(st.mesh);
      grid[gz][gx] = st;
      stations.push(st);
    }
  }

  // ---- one label per group of adjacent same-type stations (placed at the group's centre)
  {
    const seen = new Set();
    for (const st of stations) {
      if (seen.has(st) || !st.label) continue;
      const comp = [], queue = [st];
      seen.add(st);
      while (queue.length) {
        const s = queue.pop();
        comp.push(s);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = grid[s.gz + dz]?.[s.gx + dx];
          if (n && n.ch === st.ch && !seen.has(n)) { seen.add(n); queue.push(n); }
        }
      }
      const cx = comp.reduce((a, s) => a + s.x, 0) / comp.length;
      const cz = comp.reduce((a, s) => a + s.z, 0) / comp.length;
      // keeper = the member closest to the centre; the rest lose their label
      comp.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));
      comp[0].label.position.x += cx - comp[0].x;
      comp[0].label.position.z += cz - comp[0].z;
      for (const s of comp.slice(1)) {
        s.label.material.map?.dispose();
        s.label.material.dispose();
        s.label.removeFromParent();
        s.label = null;
      }
    }
  }

  batchStationMeshes(root, stations);

  const backZ = toWorld(0, 0).z - T / 2;
  const width = W * T;

  /** Where customers stand, outside the back counter, facing +z (toward the kitchen/camera). */
  const queueSpots = [];
  const SPOTS = 5;
  for (let i = 0; i < SPOTS; i++) {
    queueSpots.push({ x: (i - (SPOTS - 1) / 2) * T * 2, z: backZ - 0.9, index: i });
  }
  /** Customers come in through the lounge IN door and leave through OUT (see decor.js). */
  const { doorIn, doorOut, laneZ } = decor.lounge;
  const entrance = { x: doorIn.x, z: doorIn.z - 1.2 };   // just behind the back wall
  const exit = { x: doorOut.x, z: doorOut.z - 1.2 };
  /** Waypoints from the entrance to a queue spot, and from a spot out of the building. */
  const entryPath = (spot) => [{ x: doorIn.x, z: doorIn.z + 0.6 }, { x: spot.x, z: laneZ }, { x: spot.x, z: spot.z }];
  const exitPath = (spot) => [{ x: spot.x, z: laneZ }, { x: doorOut.x, z: laneZ }, { x: doorOut.x, z: doorOut.z + 0.6 }, exit];

  // ---- queries
  const inBounds = (gx, gz) => gx >= 0 && gz >= 0 && gx < W && gz < H;
  const stationAt = (gx, gz) => (inBounds(gx, gz) ? grid[gz][gx] : null);
  const isSolid = (gx, gz) => !inBounds(gx, gz) || !!grid[gz][gx];

  function collide(pos, r) {
    const { gx, gz } = toGrid(pos.x, pos.z);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!isSolid(gx + dx, gz + dz)) continue;
        const c = toWorld(gx + dx, gz + dz);
        const px = Math.max(c.x - T / 2, Math.min(pos.x, c.x + T / 2));
        const pz = Math.max(c.z - T / 2, Math.min(pos.z, c.z + T / 2));
        const ddx = pos.x - px, ddz = pos.z - pz;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          pos.x += (ddx / d) * (r - d);
          pos.z += (ddz / d) * (r - d);
        } else {
          // center inside the tile: push out along the shallowest axis
          const ox = pos.x - c.x, oz = pos.z - c.z;
          if (Math.abs(ox) > Math.abs(oz)) pos.x = c.x + Math.sign(ox || 1) * (T / 2 + r);
          else pos.z = c.z + Math.sign(oz || 1) * (T / 2 + r);
        }
      }
    }
  }

  /** Move a circle (radius r) by dx,dz with wall/counter collision. Mutates pos. */
  function moveCircle(pos, dx, dz, r) {
    pos.x += dx; collide(pos, r);
    pos.z += dz; collide(pos, r);
  }

  /** Station the cook is facing (checks straight ahead, then the dominant axis). */
  function stationInFront(pos, facing) {
    const reach = T * 0.8;
    const tries = [
      [facing.x, facing.z],
      Math.abs(facing.x) > Math.abs(facing.z) ? [Math.sign(facing.x), 0] : [0, Math.sign(facing.z)],
    ];
    for (const [fx, fz] of tries) {
      const g = toGrid(pos.x + fx * reach, pos.z + fz * reach);
      const st = stationAt(g.gx, g.gz);
      if (st) return st;
    }
    return null;
  }

  /** Put an item on a station (visual + state). */
  function placeItem(st, item, player = null) {
    st.item = item;
    st.progress = 0;
    st.warned = false;
    st.working = 0;
    if (st.type === 'conveyor') st.beltT = 0.5;
    root.add(item.mesh);
    item.mesh.position.set(st.x, CONFIG.COUNTER_H, st.z);
    item.mesh.rotation.set(0, 0, 0);
    item.mesh.scale.setScalar(1);
    st.def.onPlace?.(st, player, ctx);
  }

  /** Remove and return the station's item (caller attaches it somewhere). */
  function takeItem(st) {
    const item = st.item;
    st.item = null;
    st.progress = 0;
    st.working = 0;
    st.bar.set(-1);
    return item;
  }

  // ---- particles + hazards
  const particles = createParticles(ctx.scene);
  const solder = createSolderTasks(ctx);
  const manufacturing = createManufacturingTasks(ctx);
  ctx.bus.on('shift:end', () => {
    solder.reset();
    manufacturing.reset();
  });
  const api = { stations, stationAt, root, particles };
  const hazards = createHazards(ctx, api);

  // ---- juice: squash tweens on items / station tops
  const squashes = new Map(); // Object3D -> { t, amt }
  function squash(obj, amt = 0.3) { if (obj) squashes.set(obj, { t: 0, amt }); }
  function tickSquash(dt) {
    for (const [obj, s] of squashes) {
      s.t += dt;
      const u = s.t / 0.32;
      if (u >= 1 || !obj.parent) { obj.scale.setScalar(1); squashes.delete(obj); continue; }
      const y = 1 - Math.sin(u * Math.PI * 2) * s.amt * (1 - u);
      obj.scale.set(1 + (1 - y) * 0.6, y, 1 + (1 - y) * 0.6);
    }
  }
  const onItem = ({ item, station }) => {
    if (item?.mesh) squash(item.mesh, 0.32);
    if (station?.type === 'solder' && item?.kind === 'gpu') {
      for (let i = 0; i < 16; i++) particles.emit('spark', station.x, CONFIG.COUNTER_H + 0.15, station.z, { vy: 2.5 });
    }
  };
  ctx.bus.on('item:pickup', onItem);
  ctx.bus.on('item:place', onItem);
  ctx.bus.on('item:combine', onItem);
  ctx.bus.on('item:conveyed', ({ item }) => squash(item?.mesh, 0.12));
  ctx.bus.on('station:done', ({ station }) => {
    for (let i = 0; i < 10; i++) particles.emit('spark', station.x, CONFIG.COUNTER_H + 0.3, station.z, { vy: 2, color: 0x76ff3a });
  });

  // ---- throwing (grab with an item while facing open floor)
  const flights = [];
  function canLand(st, item) {
    if (!st || st.fire || st.manufacturingTask) return false;
    if (st.type === 'solder') return acceptsSolderPart(st, item);
    if (!st.item) return !!st.def.accepts?.(item, st, ctx);
    if (st.type === 'conveyor') return false;
    return canCombine(st.item, item, st) || canCombine(item, st.item, st);
  }
  function throwTarget(player) {
    if (!player.item || player.item.kind === 'extinguisher') return null;
    const f = player.facing;
    const step = 0.15, max = CONFIG.THROW_RANGE * T;
    for (let d = T * 0.5; d <= max; d += step) {
      const g = toGrid(player.pos.x + f.x * d, player.pos.z + f.z * d);
      if (!inBounds(g.gx, g.gz)) break;
      const st = grid[g.gz][g.gx];
      if (st) return canLand(st, player.item) ? st : null;
    }
    return null;
  }
  function throwItem(player) {
    const target = throwTarget(player);
    if (!target) return false;
    const item = player.item;
    player.item = null;
    const from = new THREE.Vector3();
    item.mesh.getWorldPosition(from);
    root.add(item.mesh);
    item.mesh.position.copy(from);
    const dist = Math.hypot(target.x - from.x, target.z - from.z);
    flights.push({ item, player, target, from, t: 0, dur: Math.max(0.18, dist / CONFIG.THROW_SPEED) });
    ctx.bus.emit('item:thrown', { player, item, station: target });
    return true;
  }
  function land(fl) {
    const { item, player, target: st } = fl;
    if (st.type === 'solder' && stageSolderPart(st, item, ctx.kitchen)) {
      ctx.bus.emit('item:place', { player, station: st, item });
      return;
    }
    if (!st.fire && !st.manufacturingTask && !st.item && st.def.accepts?.(item, st, ctx)) {
      placeItem(st, item, player);
      ctx.bus.emit('item:place', { player, station: st, item });
      return;
    }
    if (!st.fire && !st.manufacturingTask && st.item && st.type !== 'conveyor' && st.type !== 'solder') {
      if (combine(st.item, item, st)) {
        disposeItem(item);
        ctx.bus.emit('item:combine', { player, station: st, item: st.item });
        return;
      }
      if (combine(item, st.item, st)) {
        disposeItem(takeItem(st));
        placeItem(st, item);
        ctx.bus.emit('item:combine', { player, station: st, item });
        return;
      }
    }
    // bounced: back to the thrower if their hands are free, else it's lost
    if (!player.item && ctx.players.includes(player)) {
      holdItem(player, item);
      ctx.toast('Bounced back!', 'warn');
    } else {
      for (let i = 0; i < 8; i++) particles.emit('dust', item.mesh.position.x, item.mesh.position.y, item.mesh.position.z);
      disposeItem(item);
      ctx.toast('Fumbled it!', 'bad');
    }
  }
  function tickFlights(dt) {
    for (let i = flights.length - 1; i >= 0; i--) {
      const fl = flights[i];
      fl.t += dt;
      const u = Math.min(1, fl.t / fl.dur);
      const tx = fl.target.x, tz = fl.target.z, ty = CONFIG.COUNTER_H;
      const m = fl.item.mesh;
      m.position.set(fl.from.x + (tx - fl.from.x) * u, fl.from.y + (ty - fl.from.y) * u + Math.sin(u * Math.PI) * 0.7, fl.from.z + (tz - fl.from.z) * u);
      m.rotation.y += dt * 14;
      if (u >= 1) { flights.splice(i, 1); land(fl); }
    }
  }

  // ---- fan blades keep spinning
  function spinItem(item, dt) {
    for (const c of item.mesh.children) if (c.userData.spin) c.rotation.y += c.userData.spin * dt;
  }

  const guidance = createGuidance(ctx, root, stations, flights, isSolid);
  let clock = 0;

  return {
    root, W, H, stations, spawns, queueSpots, entrance, exit, entryPath, exitPath,
    solder, manufacturing, toWorld, toGrid, stationAt, isSolid, moveCircle, stationInFront, placeItem, takeItem,
    findStations: (type) => stations.filter((s) => s.type === type),
    // lane 3 extras
    particles, hazards, throwTarget, throwItem, squash,
    updateGuidance: (dt) => guidance.update(dt, clock),

    update(dt) {
      clock += dt;
      for (const st of stations) {
        if (!st.fire) st.def.update?.(st, dt, ctx);
        st.def.animate?.(st, dt, clock, ctx);
        st.highlight.visible = false;
        if (st.item) spinItem(st.item, dt);
        if (st.warnT > 0) {
          st.warnT -= dt;
          st.anim.top.position.y = CONFIG.COUNTER_H + 0.012 + (Math.floor(st.warnT * 6) % 2 ? 0.03 : 0);
        }
      }
      for (const p of ctx.players) {
        if (p.item) spinItem(p.item, dt);
        const target = (p.item?.kind === 'extinguisher' && hazards.target(p)) || p.target;
        if (!p.busy && target) {
          target.highlight.visible = true;
          { const hc = target.fire ? 0xff3030 : p.color; target.highlight.material = mat(hc, { emissive: hc, emissiveIntensity: 0.35 }); }
        }
      }
      hazards.update(dt);
      solder.update(dt);
      manufacturing.update(dt);
      tickFlights(dt);
      for (const st of stations) updateStationStatus(st);
      tickSquash(dt);
      particles.update(dt);
    },

    reset() {
      guidance.reset();
      solder.reset();
      manufacturing.reset();
      hazards.reset();
      for (const fl of flights) disposeItem(fl.item);
      flights.length = 0;
      squashes.clear();
      for (const st of stations) {
        if (st.item) disposeItem(st.item);
        const part = takeSolderPart(st);
        if (part) disposeItem(part);
        st.item = null;
        st.progress = 0;
        st.working = 0;
        st.workedThisFrame = false;
        st.bar.set(-1);
        st.highlight.visible = false;
        if (st.statusLabel) st.statusLabel.visible = false;
      }
      particles.clear();
      clock = 0;
    },
  };
}
