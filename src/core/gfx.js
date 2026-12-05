// Low-poly helpers shared by every lane. Flat-shaded, untextured, chunky.
import * as THREE from 'three';

const matCache = new Map();

/** Cached flat-shaded material. Do NOT mutate the returned material (it is shared); clone it first. */
export function mat(color, { emissive = 0x000000, emissiveIntensity = 1, rough = 0.75, metal = 0.05, opacity = 1 } = {}) {
  const key = [color, emissive, emissiveIntensity, rough, metal, opacity].join('|');
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, emissive, emissiveIntensity, roughness: rough, metalness: metal,
      flatShading: true, transparent: opacity < 1, opacity,
    });
    matCache.set(key, m);
  }
  return m;
}

/** Bright unlit-looking material for neon bits. */
export const neon = (color, intensity = 2) => mat(color, { emissive: color, emissiveIntensity: intensity });

function mesh(geo, color, opts) {
  const m = new THREE.Mesh(geo, color instanceof THREE.Material ? color : mat(color, opts));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export const box = (w, h, d, color, opts) => mesh(new THREE.BoxGeometry(w, h, d), color, opts);
export const cyl = (rTop, rBot, h, seg, color, opts) => mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), color, opts);
export const cone = (r, h, seg, color, opts) => mesh(new THREE.ConeGeometry(r, h, seg), color, opts);
/** Low-poly sphere (icosahedron). detail 0 = 20 faces, 1 = 80 faces. */
export const ball = (r, color, opts, detail = 1) => mesh(new THREE.IcosahedronGeometry(r, detail), color, opts);

/** Position helper: at(box(...), x, y, z) */
export function at(obj, x = 0, y = 0, z = 0) { obj.position.set(x, y, z); return obj; }

export function group(...children) {
  const g = new THREE.Group();
  for (const c of children) if (c) g.add(c);
  return g;
}

/** Free GPU memory for a subtree. Materials from mat() are shared and are NOT disposed. */
export function disposeTree(obj) {
  obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  obj.removeFromParent();
}

/**
 * Billboard "sticker tag" label (canvas texture generated in code): flat card-ink fill,
 * thick dark-ink border, rounded corners, dark-ink text. `color` is the FILL colour
 * (default paper); pass a light colour for best contrast. `ink` overrides text/border.
 */
export function makeLabel(text, { color = '#fff4dc', ink = '#1c1a2e', height = 0.28 } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  const draw = () => {
    const font = '800 44px "Lilita One", "Baloo 2", system-ui, sans-serif';
    g.font = font;
    const pad = 26, border = 7, h = 72;
    const w = Math.ceil(g.measureText(text).width) + pad * 2;
    c.width = w + 8; c.height = h + 8;
    g.font = font;
    g.fillStyle = 'rgba(28,26,46,0.55)';                       // offset ink shadow
    g.beginPath(); g.roundRect(6, 9, w - 4, h - 6, 18); g.fill();
    g.fillStyle = color;
    g.strokeStyle = ink; g.lineWidth = border;
    g.beginPath(); g.roundRect(4, 4, w - 4, h - 8, 18); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.35)';                    // printed sheen
    g.beginPath(); g.roundRect(12, 11, w - 20, 8, 4); g.fill();
    g.fillStyle = ink;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 4 + (w - 4) / 2, 4 + (h - 8) / 2 + 3);
    tex.dispose(); // canvas size may change: force a re-upload
    tex.needsUpdate = true;
    s.scale.set((height * c.width) / c.height, height, 1);
  };
  draw();
  // redraw once the UI webfont is in (if it isn't yet)
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(draw).catch(() => {});
  return s;
}

/** Billboard progress bar. bar.set(v, color) with v in 0..1; v < 0 hides it. */
export function makeBar(width = 0.8, height = 0.12) {
  const root = new THREE.Group();
  const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x000000, opacity: 0.7, transparent: true, depthTest: false }));
  bg.scale.set(width + 0.06, height + 0.06, 1);
  const fill = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x76ff3a, depthTest: false }));
  fill.center.set(0, 0.5);
  fill.position.x = -width / 2;
  bg.renderOrder = 10; fill.renderOrder = 11;
  root.add(bg, fill);
  root.visible = false;
  return {
    object: root,
    set(v, color = 0x76ff3a) {
      if (v < 0) { root.visible = false; return; }
      root.visible = true;
      fill.scale.set(Math.max(0.001, Math.min(1, v)) * width, height, 1);
      fill.material.color.setHex(color);
    },
  };
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/** Seeded RNG (mulberry32) so a customer/look can be reproduced from a number. */
export function rng(seed = (Math.random() * 2 ** 32) >>> 0) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.seed = seed;
  return f;
}
