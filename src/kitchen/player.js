// A cook: movement, dash, facing, walk/work animation, grab/work input.
// player.busy = true freezes movement + grab/work (used while reading a resume).
// Dash: double-tap a direction key. Throw: press grab with an item while facing open floor.
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { at, cyl, mat, lerpAngle } from '../core/gfx.js';
import { buildChef, buildIntern } from './playerModels.js';
import { interactGrab, interactWork } from './interact.js';
import { disposeItem } from './items.js';
import { canBox } from './stations.js';

export function createPlayer(ctx, { id, index, bindings, model, spawn, color }) {
  const { group, parts } = model === 'chef' ? buildChef() : buildIntern();
  // player colour ring on the floor (flat sticker disc, no glow)
  const ring = at(cyl(0.44, 0.44, 0.02, 20, mat(color)), 0, 0.012, 0);
  ring.add(at(cyl(0.34, 0.34, 0.025, 20, mat(0x1c1a2e, { opacity: 0.25 })), 0, 0.001, 0));
  ring.castShadow = false;
  group.add(ring);
  group.position.set(spawn.x, 0, spawn.z);
  group.rotation.y = Math.PI; // face the back counter at start
  ctx.scene.add(group);

  let walkT = 0, workT = 0, clock = 0;
  let speedNow = 0;
  let dashT = 0, dashCd = 0, squashT = 1;
  const dashDir = new THREE.Vector3();
  const lastTap = {};

  const p = {
    id, index, bindings, color, group,
    pos: group.position,
    facing: new THREE.Vector3(0, 0, -1),
    item: null,
    busy: false,
    target: null,
    working: false,   // true while holding Work on something that reacts (read-only for others)
    dashing: false,

    update(dt) {
      const { input, kitchen, players } = ctx;
      const b = bindings;
      clock += dt;
      dashCd -= dt;
      let mx = 0, mz = 0;
      if (!p.busy) {
        if (input.isDown(b.left)) mx -= 1;
        if (input.isDown(b.right)) mx += 1;
        if (input.isDown(b.up)) mz -= 1;
        if (input.isDown(b.down)) mz += 1;
        // double-tap a direction to dash
        for (const k of [b.left, b.right, b.up, b.down]) {
          if (!input.wasPressed(k)) continue;
          if (clock - (lastTap[k] ?? -9) < CONFIG.DASH_TAP_WINDOW && dashCd <= 0) {
            dashT = CONFIG.DASH_TIME; dashCd = CONFIG.DASH_COOLDOWN;
            lastTap[k] = -9;
          } else lastTap[k] = clock;
        }
      }
      const len = Math.hypot(mx, mz);
      if (len > 0) { mx /= len; mz /= len; p.facing.set(mx, 0, mz); }
      let vx = mx, vz = mz, speed = CONFIG.PLAYER_SPEED;
      if (dashT > 0) {
        if (dashT === CONFIG.DASH_TIME) {
          dashDir.copy(p.facing);
          ctx.bus.emit('player:dash');
          for (let i = 0; i < 6; i++) kitchen.particles?.emit('dust', p.pos.x, 0.1, p.pos.z, { vx: -dashDir.x * 2, vz: -dashDir.z * 2, vy: 0.6 });
        }
        dashT -= dt;
        vx = dashDir.x; vz = dashDir.z;
        speed *= CONFIG.DASH_SPEED;
      }
      p.dashing = dashT > 0;
      const xBefore = p.pos.x, zBefore = p.pos.z;
      if (vx || vz) {
        const step = speed * dt;
        kitchen.moveCircle(p.pos, vx * step, vz * step, CONFIG.PLAYER_RADIUS);
        // keep cooks from overlapping each other
        for (const o of players) {
          if (o === p) continue;
          const dx = p.pos.x - o.pos.x, dz = p.pos.z - o.pos.z;
          const d = Math.hypot(dx, dz), min = CONFIG.PLAYER_RADIUS * 2;
          if (d > 1e-4 && d < min) kitchen.moveCircle(p.pos, (dx / d) * (min - d), (dz / d) * (min - d), CONFIG.PLAYER_RADIUS);
        }
      }
      speedNow += ((len > 0 ? 1 : 0) - speedNow) * Math.min(1, dt * 12);

      // interact
      p.target = p.busy ? null : kitchen.stationInFront(p.pos, p.facing);
      const workDown = !p.busy && input.isDown(b.work);
      if (!p.busy) {
        if (input.wasPressed(b.grab)) {
          input.consume(b.grab);
          const had = p.item;
          interactGrab(ctx, p, p.target);
          if (had !== p.item) squashT = 0;
        }
        p.working = workDown && (p.item?.kind === 'extinguisher' || canBox(p.target, p));
        if (workDown) interactWork(ctx, p, p.target, dt);
      } else {
        p.working = false;
      }

      // ---- animation: turn, walk cycle, work pump, dash lean, squash
      group.rotation.y = lerpAngle(group.rotation.y, Math.atan2(p.facing.x, p.facing.z), Math.min(1, dt * 14));
      const stepBefore = Math.floor(walkT / Math.PI);
      walkT += dt * 11 * speedNow;
      if (!p.dashing && len && stepBefore !== Math.floor(walkT / Math.PI)
          && Math.hypot(p.pos.x - xBefore, p.pos.z - zBefore) > 0.003) ctx.bus.emit('player:step');
      const swing = Math.sin(walkT) * 0.7 * speedNow;
      parts.legL.rotation.x = swing;
      parts.legR.rotation.x = -swing;
      const carrying = !!p.item;
      if (p.working) {
        workT += dt;
        const pump = Math.sin(workT * 26) * 0.35;
        parts.armL.rotation.x = -1.2 + pump;
        parts.armR.rotation.x = -1.2 - pump;
        parts.body.rotation.x = 0.12;
        parts.head.rotation.x = 0.18 + Math.sin(workT * 13) * 0.05;
      } else {
        workT = 0;
        parts.armL.rotation.x = carrying ? -1.3 : -swing;
        parts.armR.rotation.x = carrying ? -1.3 : swing;
        parts.body.rotation.x = p.dashing ? 0.35 : 0.06 * speedNow;
        parts.head.rotation.x = 0;
      }
      parts.head.rotation.z = Math.sin(clock * 2.1 + index) * 0.04 * (1 - speedNow); // idle sway
      const bob = Math.abs(Math.sin(walkT)) * 0.05 * speedNow;
      // squash & stretch on grab/drop
      squashT = Math.min(1, squashT + dt / 0.28);
      const sq = Math.sin(squashT * Math.PI * 2) * 0.12 * (1 - squashT);
      group.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
      group.position.y = bob;
    },

    dispose() {
      if (p.item) disposeItem(p.item);
      group.removeFromParent();
    },
  };
  return p;
}
