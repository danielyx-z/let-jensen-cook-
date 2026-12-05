// Static set dressing in the "blister-card toy" style: diner checker floor, sun-yellow walls
// with ink trim, storefront, and a die-cut "LET JENSEN COOK" sign over the pass.
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { box, cyl, at } from '../core/gfx.js';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const INK = 0x1c1a2e;

function floorTexture(W, H) {
  const px = 64;
  const c = document.createElement('canvas');
  c.width = W * px; c.height = H * px;
  const g = c.getContext('2d');
  const COL = CONFIG.COLORS;
  g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, c.width, c.height); // grout
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const a = (x + z) % 2;
    g.fillStyle = hex(a ? COL.floorB : COL.floorA);
    g.beginPath(); g.roundRect(x * px + 2, z * px + 2, px - 4, px - 4, 6); g.fill();
    // printed sheen stripe
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(x * px + 7, z * px + 6, px - 14, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Die-cut sticker word: flat fill, thick ink outline, offset ink shadow. */
function stickerWord(text, fill, h = 0.9) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const fontPx = 110;
  const font = `900 ${fontPx}px "Lilita One", "Arial Black", system-ui, sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 60;
  c.width = w; c.height = 170;
  g.font = font;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round';
  // white die-cut margin, ink shadow, then ink outline + fill
  g.strokeStyle = '#1c1a2e'; g.lineWidth = 30; g.strokeText(text, w / 2 + 5, 94);
  g.strokeStyle = '#fff4dc'; g.lineWidth = 26; g.strokeText(text, w / 2, 86);
  g.strokeStyle = '#1c1a2e'; g.lineWidth = 12; g.strokeText(text, w / 2, 86);
  g.fillStyle = hex(fill); g.fillText(text, w / 2, 86);
  g.fillStyle = 'rgba(255,255,255,0.3)';
  g.save(); g.beginPath(); g.rect(0, 40, w, 18); g.clip(); g.fillText(text, w / 2, 86); g.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry((h * w) / 170, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, alphaTest: 0.05 }),
  );
  m.userData.width = (h * w) / 170;
  return m;
}

/**
 * Build the decor into `root`. Returns { update(dt) } for the sign wobble.
 * W/H = grid size, T = tile.
 */
export function buildDecor(root, { W, H, T }) {
  const COL = CONFIG.COLORS;
  const width = W * T, depth = H * T;
  const backZ = -depth / 2, frontZ = depth / 2;

  // ---- floor (one textured slab)
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.1, depth),
    new THREE.MeshStandardMaterial({ map: floorTexture(W, H), roughness: 0.6, metalness: 0 }),
  );
  floor.position.y = -0.05;
  floor.receiveShadow = true;
  root.add(floor);

  // ---- outside: sidewalk + curb where customers queue
  const walk = at(box(width + 8, 0.1, 4.4, COL.sidewalk), 0, -0.06, backZ - 2.2);
  walk.castShadow = false;
  root.add(walk);
  for (let i = -6; i <= 6; i++) root.add(at(box(0.05, 0.02, 4.3, 0xbfb4d2), i * 1.6, 0.0, backZ - 2.2)); // slab joints
  root.add(at(box(width + 8, 0.08, 0.14, INK), 0, 0.02, backZ - 0.08));

  // ---- storefront back wall: pink with paper windows and a scalloped awning
  const wallZ = backZ - 4.5;
  root.add(at(box(width + 8, 4.6, 0.4, COL.neonPink), 0, 2.3, wallZ));
  root.add(at(box(width + 8, 0.4, 0.5, INK), 0, 0.2, wallZ + 0.05));
  for (const x of [-width / 2 - 1.2, width / 2 + 1.2, -3, 3]) {
    root.add(at(box(2.0, 1.5, 0.12, INK), x, 1.7, wallZ + 0.22));
    root.add(at(box(1.8, 1.3, 0.14, 0xbfe6ff, { rough: 0.2 }), x, 1.7, wallZ + 0.24));
    root.add(at(box(0.08, 1.3, 0.16, INK), x, 1.7, wallZ + 0.25));
  }
  for (let i = 0; i < 14; i++) {
    const x = -width / 2 - 3 + i * ((width + 6) / 13);
    const c = i % 2 ? COL.paper : COL.tomato;
    root.add(at(box((width + 6) / 13 + 0.02, 0.5, 0.6, c), x, 3.0, wallZ + 0.5));
    const scallop = at(cyl(0.3, 0.3, 0.6, 8, c), x, 2.75, wallZ + 0.5);
    scallop.rotation.x = Math.PI / 2;
    root.add(scallop);
  }

  // ---- the big sign hangs over the pass on a gantry, tilted toward the camera
  const sign = new THREE.Group();
  sign.position.set(0, 2.62, backZ - 0.45);
  sign.rotation.x = -0.28;
  root.add(sign);
  const words = [stickerWord('LET', COL.cobalt, 0.8), stickerWord('JENSEN', COL.tomato, 0.8), stickerWord('COOK', COL.sun, 0.8)];
  const gap = -0.08;
  const total = words.reduce((s, w) => s + w.userData.width, 0) + gap * 2;
  sign.add(at(box(total + 0.3, 0.96, 0.12, INK), 0, 0, -0.1));
  sign.add(at(box(total + 0.16, 0.82, 0.13, COL.paper), 0, 0, -0.09));
  let x = -total / 2;
  for (const w of words) {
    w.position.set(x + w.userData.width / 2, 0.02, 0.0);
    x += w.userData.width + gap;
    sign.add(w);
  }
  // chef hat topper
  sign.add(at(cyl(0.17, 0.17, 0.2, 10, COL.paper), 0, 0.6, -0.08));
  sign.add(at(cyl(0.27, 0.27, 0.14, 10, COL.paper), 0, 0.76, -0.08));
  sign.add(at(cyl(0.18, 0.18, 0.04, 10, INK), 0, 0.5, -0.08));
  // gantry posts
  for (const s of [-1, 1]) {
    root.add(at(box(0.14, 2.6, 0.14, INK), s * (total / 2 + 0.3), 1.3, backZ - 0.5));
    root.add(at(box(0.34, 0.08, 0.34, COL.cobalt), s * (total / 2 + 0.3), 0.04, backZ - 0.5));
  }

  // ---- side walls (sun yellow, cobalt cap, ink base) and a low front lip
  const sideH = 1.5;
  for (const s of [-1, 1]) {
    const xw = s * (width / 2 + 0.2);
    root.add(at(box(0.4, sideH, depth + 0.4, COL.wall), xw, sideH / 2, 0.0));
    root.add(at(box(0.42, 0.18, depth + 0.42, INK), xw, 0.09, 0));
    for (let i = 0; i < H; i++) root.add(at(box(0.42, 0.5, 0.5, 0xffe27a), xw, 0.75, -depth / 2 + (i + 0.5) * T)); // printed squares
    root.add(at(box(0.5, 0.18, depth + 0.5, COL.cobalt), xw, sideH, 0));
    root.add(at(box(0.4, sideH, 1.2, COL.wall), xw, sideH / 2, backZ - 3.9));
  }
  root.add(at(box(width + 0.8, 0.28, 0.3, COL.cobalt), 0, 0.14, frontZ + 0.15));
  root.add(at(box(width + 0.82, 0.06, 0.32, INK), 0, 0.3, frontZ + 0.15));

  // sign wobble: a tiny toy-like sway
  let t = 0;
  return {
    update(dt) {
      t += dt;
      sign.rotation.z = Math.sin(t * 1.3) * 0.012;
    },
  };
}
