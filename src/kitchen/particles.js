// Cheap pooled particles: ONE InstancedMesh of low-poly blobs, per-particle colour/size.
// Used for smoke (burnt chips, fires), flames, extinguisher spray, solder sparks, dash dust.
import * as THREE from 'three';

const MAX = 420;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _c = new THREE.Color();
const ROTATION_AXIS = new THREE.Vector3(0.3, 1, 0.2).normalize();
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** Presets: colour, life, size, grow (size/sec), gravity (+up), drag, spread. */
export const FX = {
  smoke:  { color: 0x4a4458, life: 1.6, size: 0.09, grow: 0.16, gravity: 0.9,  drag: 1.6, jitter: 0.25 },
  soot:   { color: 0x1c1a22, life: 1.9, size: 0.12, grow: 0.2,  gravity: 1.1,  drag: 1.4, jitter: 0.3 },
  flame:  { color: 0xff7a1a, life: 0.55, size: 0.11, grow: -0.12, gravity: 2.4, drag: 2.0, jitter: 0.35 },
  ember:  { color: 0xffd23a, life: 0.8, size: 0.035, grow: -0.02, gravity: 1.6, drag: 0.6, jitter: 0.8 },
  spray:  { color: 0x9fd8ff, life: 0.45, size: 0.075, grow: 0.5,  gravity: -0.6, drag: 1.2, jitter: 0.5 },
  spark:  { color: 0xffe066, life: 0.35, size: 0.03, grow: -0.05, gravity: -6,  drag: 0.4, jitter: 2.2 },
  dust:   { color: 0x8a82a8, life: 0.4, size: 0.07, grow: 0.25, gravity: 0.4,  drag: 3.0, jitter: 0.6 },
  steam:  { color: 0xc9f6ff, life: 0.9, size: 0.06, grow: 0.25, gravity: 1.2,  drag: 1.8, jitter: 0.2 },
};

export function createParticles(scene) {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, material, MAX);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 5;
  mesh.name = 'particles';
  mesh.visible = false;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);

  const ps = Array.from({ length: MAX }, () => ({
    alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0, grow: 0, gravity: 0, drag: 0, rot: 0,
  }));
  for (let i = 0; i < MAX; i++) mesh.setMatrixAt(i, HIDDEN);
  let cursor = 0, alive = 0;

  /**
   * emit(preset, x, y, z, { vx, vy, vz, color, size, life }) — preset is a key of FX or an FX-like object.
   */
  function emit(preset, x, y, z, o = {}) {
    const P = typeof preset === 'string' ? FX[preset] : preset;
    // ring buffer: oldest particle gets recycled when the pool is full
    const i = cursor;
    cursor = (cursor + 1) % MAX;
    const p = ps[i];
    const j = P.jitter;
    if (!p.alive) alive++;
    p.alive = true;
    mesh.visible = true;
    mesh.count = Math.max(mesh.count, i + 1);
    p.x = x; p.y = y; p.z = z;
    p.vx = (o.vx ?? 0) + (Math.random() - 0.5) * j;
    p.vy = (o.vy ?? 0) + (Math.random() - 0.5) * j * 0.5;
    p.vz = (o.vz ?? 0) + (Math.random() - 0.5) * j;
    p.max = p.life = (o.life ?? P.life) * (0.75 + Math.random() * 0.5);
    p.size = (o.size ?? P.size) * (0.7 + Math.random() * 0.6);
    p.grow = P.grow; p.gravity = P.gravity; p.drag = P.drag;
    p.rot = Math.random() * 6;
    _c.setHex(o.color ?? P.color);
    if (P === FX.flame && o.color == null && Math.random() < 0.4) _c.setHex(0xffc23a);
    mesh.setColorAt(i, _c);
    mesh.instanceColor.needsUpdate = true;
  }

  function update(dt) {
    if (!alive) return;
    for (let i = 0; i < mesh.count; i++) {
      const p = ps[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; alive--; mesh.setMatrixAt(i, HIDDEN); continue; }
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp; p.vz *= damp; p.vy = p.vy * damp + p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02) { p.y = 0.02; p.vy = Math.abs(p.vy) * 0.3; }
      p.size = Math.max(0.005, p.size + p.grow * dt);
      const k = p.life / p.max;                      // 1 → 0
      const s = p.size * Math.min(1, k * 3);         // shrink out at the end
      p.rot += dt * 2;
      _q.setFromAxisAngle(ROTATION_AXIS, p.rot);
      _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(s, s, s));
      mesh.setMatrixAt(i, _m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (!alive) { mesh.visible = false; mesh.count = 0; cursor = 0; }
  }

  function clear() {
    alive = 0; cursor = 0; mesh.count = 0; mesh.visible = false;
    for (let i = 0; i < MAX; i++) { ps[i].alive = false; mesh.setMatrixAt(i, HIDDEN); }
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { emit, update, clear, mesh, get count() { return alive; } };
}
