// Static fab hall, production floor and visitor pickup area.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG, formatCash, GPU_MODELS, GPU_TIERS, modelPrice } from '../core/config.js';
import { box, cyl, ball, at } from '../core/gfx.js';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const INK = 0x1c1a2e;
const CONCRETE = CONFIG.COLORS.bg;

function floorTexture(W, H, colA, colB) {
  const px = 64;
  const c = document.createElement('canvas');
  c.width = W * px; c.height = H * px;
  const g = c.getContext('2d');
  const COL = CONFIG.COLORS;
  g.fillStyle = '#8c9f93'; g.fillRect(0, 0, c.width, c.height); // grout
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const a = (x + z) % 2;
    g.fillStyle = hex(a ? (colB ?? COL.floorB) : (colA ?? COL.floorA));
    g.fillRect(x * px + 0.5, z * px + 0.5, px - 1, px - 1);
    g.strokeStyle = '#eef3e620';
    g.strokeRect(x * px + 2, z * px + 2, px - 4, px - 4);
    // Small cleanroom panel fasteners, painted into the floor texture.
    g.fillStyle = '#71857855';
    for (const dx of [5, px - 5]) for (const dz of [5, px - 5]) {
      g.fillRect(x * px + dx, z * px + dz, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Render a flat enamel facility sign. */
function signText(text, fill, h = 0.9) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const fontPx = 110;
  const font = `650 ${fontPx}px system-ui, sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 60;
  c.width = w; c.height = 170;
  g.font = font;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = hex(fill);
  g.fillText(text, w / 2, 86);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry((h * w) / 170, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, alphaTest: 0.05 }),
  );
  m.userData.width = (h * w) / 170;
  return m;
}

// Batch opaque static scenery by material and shadow behavior.
function batchScenery(root) {
  root.updateMatrixWorld(true);
  const batches = new Map();
  const inverseRoot = root.matrixWorld.clone().invert();
  const transform = new THREE.Matrix4();
  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.material.transparent || Array.isArray(mesh.material)) return;
    const indexed = mesh.geometry.index !== null;
    const key = `${mesh.material.id}/${mesh.castShadow}/${mesh.receiveShadow}/${indexed}`;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(mesh);
  });
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((mesh) =>
      mesh.geometry.clone().applyMatrix4(transform.multiplyMatrices(inverseRoot, mesh.matrixWorld)),
    );
    const geometry = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    if (!geometry) continue;
    const [first] = meshes;
    const batch = new THREE.Mesh(geometry, first.material);
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    for (const mesh of meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    root.add(batch);
  }
}

/**
 * Build the decor into `root`. Returns pickup-area coordinates.
 * W/H = grid size, T = tile.
 */
export function buildDecor(parent, { W, H, T }) {
  const root = new THREE.Group();
  parent.add(root);
  const COL = CONFIG.COLORS;
  const steel = 0x385750;
  const enamel = 0xd5e0e2;
  const width = W * T, depth = H * T;
  const backZ = -depth / 2, frontZ = depth / 2;

  // ---- floor (one textured slab)
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.1, depth),
    new THREE.MeshStandardMaterial({ map: floorTexture(W, H), roughness: 0.48, metalness: 0.08 }),
  );
  floor.position.y = -0.05;
  floor.receiveShadow = true;
  root.add(floor);

  // ================= the fab hall around the line =================
  const lobbyD = 4.4;                       // depth of the visitor pickup lounge behind the pass
  const wallZ = backZ - lobbyD;             // lounge back wall (customers enter through it)
  const laneZ = wallZ + 1.5;                // walkway customers use inside the lounge
  const doorX = 4.2, doorW = 1.5, wallH = 3.0;
  const hallW = width + 0.8;

  // hall floor: sealed concrete, painted aisle lines, everything sits on it
  const hall = at(box(90, 0.1, 90, CONCRETE), 0, -0.12, -6);
  hall.castShadow = false;
  root.add(hall);
  const stripe = (w, d, x, z, c = COL.sun) => { const m = at(box(w, 0.02, d, c), x, -0.06, z); m.castShadow = false; root.add(m); };
  // aisle lines around the line + a hazard border at the open (camera) side
  for (const s of [-1, 1]) stripe(0.16, depth + lobbyD + 6, s * (width / 2 + 2.2), -lobbyD / 2);
  stripe(width + 4.6, 0.16, 0, frontZ + 1.4);
  for (let i = 0; i < 26; i++) {
    const m = at(box(0.5, 0.025, 0.36, i % 2 ? COL.sun : INK), -width / 2 - 2 + i * ((width + 4) / 25), -0.055, frontZ + 0.75);
    m.rotation.y = 0.6; m.castShadow = false; root.add(m);
  }

  // ---- visitor pickup lounge (customers queue here, facing the pass)
  const lounge = new THREE.Mesh(
    new THREE.BoxGeometry(hallW, 0.1, lobbyD),
    new THREE.MeshStandardMaterial({ map: floorTexture(Math.round(hallW / 0.8), Math.round(lobbyD / 0.8), 0xc4d0d1, 0xbac9cb), roughness: 0.6 }),
  );
  lounge.position.set(0, -0.06, backZ - lobbyD / 2);
  lounge.receiveShadow = true;
  root.add(lounge);
  root.add(at(box(hallW, 0.08, 0.14, INK), 0, 0.02, backZ - 0.08));            // pass kick plate

  // lounge back wall: steel panels with two doors (IN left, OUT right), a price board, windows into the fab
  const seg = (x0, x1) => {
    const w = x1 - x0, x = (x0 + x1) / 2;
    root.add(at(box(w, wallH, 0.3, steel), x, wallH / 2, wallZ));
    root.add(at(box(w, 0.3, 0.34, INK), x, 0.15, wallZ));                       // ink skirting
    root.add(at(box(w, 0.16, 0.36, enamel), x, wallH, wallZ));                  // sun cap
  };
  const L = -hallW / 2, R = hallW / 2;
  seg(L, -doorX - doorW / 2); seg(-doorX + doorW / 2, doorX - doorW / 2); seg(doorX + doorW / 2, R);
  for (const s of [-1, 1]) {
    const dx = s * doorX;
    root.add(at(box(doorW + 0.3, 0.6, 0.34, steel), dx, wallH - 0.3, wallZ)); // lintel
    root.add(at(box(0.14, wallH - 0.6, 0.38, INK), dx - doorW / 2, (wallH - 0.6) / 2, wallZ));
    root.add(at(box(0.14, wallH - 0.6, 0.38, INK), dx + doorW / 2, (wallH - 0.6) / 2, wallZ));
    const tag = signText(s < 0 ? 'IN' : 'OUT', s < 0 ? 0x35c46a : COL.tomato, 0.5);
    tag.position.set(dx, wallH - 0.3, wallZ + 0.2);
    root.add(tag);
    // safety stripes on the floor at each door
    for (let i = 0; i < 5; i++) {
      const m = at(box(0.26, 0.02, 0.5, i % 2 ? COL.sun : INK), dx - 0.6 + i * 0.3, -0.005, wallZ + 0.4);
      m.castShadow = false; root.add(m);
    }
  }
  // price board between the doors
  const board = new THREE.Group();
  board.position.set(0, 1.85, wallZ + 0.2);
  board.add(at(box(4.3, 1.5, 0.08, INK), 0, 0, 0));
  board.add(at(box(4.1, 1.3, 0.1, steel), 0, 0, 0.01));
  const rowColors = [0xd9a55b, 0xbfe6ff, 0xb4f3df];
  Object.keys(GPU_TIERS).forEach((tier, i) => {
    const y = 0.42 - i * 0.42;
    const text = GPU_MODELS[tier].map((name) => name.replace(/^(GeForce|NVIDIA) /, '')).join(' / ');
    const row = signText(text, rowColors[i], 0.26);
    row.scale.x = Math.min(1, 3.05 / row.userData.width);
    board.add(at(row, -0.4, y, 0.07));
    board.add(at(signText(`${GPU_MODELS[tier].length > 1 ? 'FROM ' : ''}${formatCash(modelPrice(tier, GPU_MODELS[tier][0]))}`, COL.sun, 0.19), 1.55, y, 0.07));
  });
  root.add(board);
  // fab windows in the outer wall panels
  for (const s of [-1, 1]) {
    const x = s * (doorX + doorW / 2 + (R - doorX - doorW / 2) / 2);
    root.add(at(box(1.7, 1.1, 0.34, INK), x, 1.7, wallZ));
    root.add(at(box(1.5, 0.9, 0.36, 0xbfe6ff, { rough: 0.15 }), x, 1.7, wallZ));
  }
  // lounge benches along the side walls
  for (const s of [-1, 1]) {
    const x = s * (hallW / 2 - 0.55);
    root.add(at(box(0.7, 0.42, 1.8, steel), x, 0.21, wallZ + 2.0));
    root.add(at(box(0.18, 0.7, 1.8, steel), x + s * 0.3, 0.6, wallZ + 2.0));
    root.add(at(box(0.72, 0.06, 1.82, INK), x, 0.44, wallZ + 2.0));
  }

  // ---- the fab around everything: columns, tanks, crane, racks, pallets, forklift
  const column = (x, z) => {
    root.add(at(box(0.5, 0.25, 0.5, INK), x, 0.12, z));
    root.add(at(box(0.36, 6, 0.36, steel), x, 3, z));
    root.add(at(box(0.5, 0.45, 0.5, COL.sun), x, 0.5, z)); // safety collar
  };
  for (const x of [-width / 2 - 3.6, width / 2 + 3.6]) for (const z of [wallZ - 1, -1.2, frontZ + 2.5]) column(x, z);

  // wafer gas tanks + clean-room tool bay behind the lounge
  const tank = (x, z, c) => {
    root.add(at(cyl(0.9, 0.9, 3.4, 12, c), x, 1.7, z));
    root.add(at(ball(0.9, c, undefined, 1), x, 3.4, z));
    root.add(at(cyl(0.95, 0.95, 0.2, 12, INK), x, 0.9, z));
    root.add(at(cyl(0.95, 0.95, 0.2, 12, INK), x, 2.6, z));
  };
  tank(-7.6, wallZ - 3.0, COL.paper); tank(-5.4, wallZ - 3.4, COL.sun); tank(7.4, wallZ - 3.2, COL.paper);
  for (const x of [-2.2, 1.6]) {                                                  // litho tools
    root.add(at(box(3.0, 2.6, 2.2, COL.paper), x, 1.3, wallZ - 3.0));
    root.add(at(box(3.04, 0.4, 2.24, steel), x, 2.4, wallZ - 3.0));
    root.add(at(box(1.2, 0.8, 0.1, 0xbfe6ff, { rough: 0.15 }), x - 0.6, 1.4, wallZ - 1.88));
    root.add(at(box(0.3, 0.3, 0.12, 0x35c46a, { emissive: 0x35c46a, emissiveIntensity: 0.8 }), x + 0.9, 1.6, wallZ - 1.88));
  }
  // overhead gantry crane rail across the back
  root.add(at(box(width + 9, 0.4, 0.4, COL.sun), 0, 5.6, wallZ - 1.2));
  root.add(at(box(0.9, 0.5, 0.9, INK), -3, 5.3, wallZ - 1.2));
  root.add(at(cyl(0.03, 0.03, 2.2, 4, INK), -3, 4.0, wallZ - 1.2));
  root.add(at(box(0.6, 0.4, 0.6, COL.tomato), -3, 2.8, wallZ - 1.2));

  // storage racks with GPU boxes down both sides
  const rack = (x, z, rot) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; root.add(g);
    for (const sx of [-1.4, 1.4]) for (const sz of [-0.45, 0.45]) g.add(at(box(0.1, 2.6, 0.1, COL.tomato), sx, 1.3, sz));
    for (const y of [0.15, 1.0, 1.85]) {
      g.add(at(box(2.9, 0.08, 1.0, COL.sun), 0, y, 0));
      for (let i = 0; i < 4; i++) if ((i + y * 10) % 3 !== 0) g.add(at(box(0.55, 0.5, 0.7, 0xd9a866), -1.05 + i * 0.7, y + 0.29, 0));
    }
  };
  for (const s of [-1, 1]) {
    rack(s * (width / 2 + 2.6), -3.4, Math.PI / 2);
    rack(s * (width / 2 + 2.6), 1.2, Math.PI / 2);
  }
  // pallets of boxed cards + a forklift on the open side
  const pallet = (x, z, n) => {
    root.add(at(box(1.2, 0.14, 1.2, 0xb0875a), x, 0.07, z));
    for (let i = 0; i < n; i++) root.add(at(box(0.5, 0.36, 0.5, 0xd9a866), x - 0.28 + (i % 2) * 0.56, 0.32 + Math.floor(i / 4) * 0.38, z - 0.28 + (Math.floor(i / 2) % 2) * 0.56));
  };
  pallet(-width / 2 - 1.6, frontZ + 2.6, 6); pallet(width / 2 + 1.4, frontZ + 2.4, 8); pallet(width / 2 + 2.9, frontZ + 2.4, 4);
  const lift = new THREE.Group(); lift.position.set(-width / 2 + 2.4, 0, frontZ + 3.0); lift.rotation.y = 0.5; root.add(lift);
  lift.add(at(box(1.0, 0.6, 1.4, COL.sun), 0, 0.5, 0));
  lift.add(at(box(0.9, 0.08, 0.9, INK), 0, 1.5, -0.1));
  for (const sx of [-0.4, 0.4]) lift.add(at(box(0.08, 1.3, 0.08, INK), sx, 1.0, 0.55));
  for (const sx of [-0.5, 0.5]) for (const sz of [-0.45, 0.45]) {
    const w = at(cyl(0.2, 0.2, 0.16, 10, INK), sx, 0.2, sz); w.rotation.z = Math.PI / 2; lift.add(w);
  }
  for (const sx of [-0.2, 0.2]) lift.add(at(box(0.1, 0.05, 0.9, 0x9aa0aa), sx, 0.1, 1.1));

  // ---- the big sign hangs over the pass on a gantry, tilted toward the camera
  const sign = new THREE.Group();
  sign.position.set(0, 2.62, backZ - 0.45);
  sign.rotation.x = -0.28;
  root.add(sign);
  const nameplate = signText('GPU DISPATCH', enamel, 0.65);
  const total = nameplate.userData.width;
  sign.add(at(box(total + 0.18, 0.68, 0.14, INK), 0, 0, -0.1));
  sign.add(nameplate);
  // gantry posts
  for (const s of [-1, 1]) {
    root.add(at(box(0.14, 2.6, 0.14, INK), s * (total / 2 + 0.3), 1.3, backZ - 0.5));
    root.add(at(box(0.34, 0.08, 0.34, steel), s * (total / 2 + 0.3), 0.04, backZ - 0.5));
  }

  // ---- side walls and a low front lip
  const sideH = 1.5;
  for (const s of [-1, 1]) {
    const xw = s * (width / 2 + 0.2);
    root.add(at(box(0.4, sideH, depth + 0.4, COL.wall), xw, sideH / 2, 0.0));
    root.add(at(box(0.42, 0.18, depth + 0.42, INK), xw, 0.09, 0));
    for (let i = 0; i < H; i++) root.add(at(box(0.42, 0.5, 0.5, 0xc5d2d8), xw, 0.75, -depth / 2 + (i + 0.5) * T)); // access panels
    root.add(at(box(0.5, 0.18, depth + 0.5, steel), xw, sideH, 0));
    // lounge side walls up to the back wall
    root.add(at(box(0.4, wallH, lobbyD, steel), xw, wallH / 2, backZ - lobbyD / 2));
    root.add(at(box(0.44, 0.16, lobbyD, enamel), xw, wallH, backZ - lobbyD / 2));
  }
  root.add(at(box(width + 0.8, 0.28, 0.3, steel), 0, 0.14, frontZ + 0.15));
  root.add(at(box(width + 0.82, 0.06, 0.32, INK), 0, 0.3, frontZ + 0.15));

  // Wall-mounted inspection light bars add detail without extra real-time lights.
  for (const side of [-1, 1]) for (const z of [-3, 0, 3]) {
    const housing = at(box(0.09, 0.14, 1.3, 0x29453d), side * (width / 2 - 0.06), 1.35, z);
    const light = at(box(0.04, 0.065, 1.1, 0xc9eadc, { emissive: 0xa4d9c3, emissiveIntensity: 0.8 }), side * (width / 2 - 0.115), 1.35, z);
    housing.castShadow = false;light.castShadow = false;
    root.add(housing, light);
  }
  batchScenery(root);
  return {
    lounge: { wallZ, laneZ, doorIn: { x: -doorX, z: wallZ }, doorOut: { x: doorX, z: wallZ } },
  };
}
