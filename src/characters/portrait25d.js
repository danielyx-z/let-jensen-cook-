// 2.5D photo customers: a depth-displaced cut-out "card" for the body plus a second
// card for the head that turns, nods and tilts around a neck pivot.
// Assets are built offline by tools/portraits/build_portraits.py (docs/customer-portraits.md).
//
// The card always turns to face whichever camera is drawing it (works in split screen),
// leans back a little toward the overhead camera, and mirrors to match walking direction.
import * as THREE from 'three';

// Resolve from this module, not the page, so it also works on src/characters/gallery.html
// and when the game is hosted under a sub-path.
const BASE = new URL('../../assets/customers/', import.meta.url).href;
const HEIGHT_FULL = 1.75;  // world units, feet to top of head
const HEIGHT_CUT = 1.75;   // waist-up shots: scaled to full height so heads match the 3D rigs
const DEPTH = 0.16;        // displacement at the nearest point of the figure (world units)
const TILT = 0.35;         // 0 = upright card, 1 = fully faces the overhead camera
const SEG_X = 32, SEG_Y = 64;

let entries = [];
const byId = new Map();
const assets = new Map(); // id -> { ready: Promise, ok, bodyMat, headMat }

const loader = new THREE.TextureLoader();
function loadTex(url, color) {
  return new Promise((resolve) => {
    const t = loader.load(url, () => resolve(t), undefined, () => resolve(null));
    t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
  });
}

function material(map, disp, head) {
  // Photos already carry their own lighting, so most of the colour comes through
  // the emissive channel; the rest takes a little shading from the scene lights.
  return new THREE.MeshStandardMaterial({
    map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.55, color: 0x9a9a9a,
    displacementMap: disp, displacementScale: disp ? DEPTH : 0,
    roughness: 0.9, metalness: 0, side: THREE.DoubleSide,
    ...(head ? { transparent: true } : { alphaToCoverage: true, alphaTest: 0.05 }),
  });
}

function loadAssets(e) {
  let a = assets.get(e.id);
  if (a) return a;
  a = { ok: false, bodyMat: null, headMat: null };
  const dir = `${BASE}${e.dir}/`;
  a.ready = Promise.all([
    loadTex(dir + 'body.webp', true),
    loadTex(dir + 'body_depth.png', false),
    e.head ? loadTex(dir + 'head.webp', true) : null,
    e.head ? loadTex(dir + 'head_depth.png', false) : null,
  ]).then(([body, bodyDepth, head, headDepth]) => {
    if (!body) { console.warn(`[portraits] could not load ${dir}body.webp`); return a; }
    a.bodyMat = material(body, bodyDepth, false);
    if (head) a.headMat = material(head, headDepth, true);
    a.ok = true;
    return a;
  });
  assets.set(e.id, a);
  return a;
}

/** Resolves once assets/customers/manifest.json is read (to [] if there is none). */
export const portraitsReady = fetch(`${BASE}manifest.json`, { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : null))
  .then((m) => {
    entries = m?.customers ?? [];
    for (const e of entries) { byId.set(e.id, e); loadAssets(e); } // preload everything
    return entries;
  })
  .catch(() => entries);

/** A portrait entry for this archetype (any portrait if none match), or null if none are built. */
export function pickPortrait(rand, archetype, used) {
  if (!entries.length) return null;
  const match = archetype ? entries.filter((e) => e.archetype === archetype) : entries;
  const pool = (match.length ? match : entries).filter((entry) => !used?.has(entry.id));
  if (!pool.length) return null;
  return pool[Math.floor(rand() * pool.length)];
}

/** Layers for a front-facing DOM portrait, using the same cutouts as the world model. */
export function portraitLayers(entry) {
  if (!entry) return null;
  const url = new URL(entry.dir + '/', BASE);
  return {
    body: new URL('body.webp', url).href,
    head: entry.head ? new URL('head.webp', url).href : null,
  };
}

// ---------- camera facing (runs per camera, right before the card is drawn) ----------
const _p = new THREE.Vector3(), _f = new THREE.Vector3();
const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');

function faceCamera(card, camera, st) {
  const parent = card.parent;
  _p.setFromMatrixPosition(parent.matrixWorld);
  const dx = camera.position.x - _p.x, dz = camera.position.z - _p.z;
  const yaw = Math.atan2(dx, dz);
  const pitch = Math.atan2(camera.position.y - _p.y, Math.hypot(dx, dz));
  parent.getWorldQuaternion(_pq);
  // Walking direction relative to this camera's view: >0 moving screen-right, <0 left.
  _f.set(0, 0, 1).applyQuaternion(_pq);
  st.facing = _f.x * Math.cos(yaw) - _f.z * Math.sin(yaw);
  _q.setFromEuler(_e.set(-pitch * TILT, yaw, 0));
  card.quaternion.copy(_pq.invert().multiply(_q));
  card.updateMatrixWorld(true);
}

/** Same contract as createCustomerModel, or null if this look has no usable portrait. */
export function createPortraitModel(look, { scale = 1 } = {}) {
  const e = byId.get(look.portrait);
  if (!e) return null;
  const a = loadAssets(e);

  const group = new THREE.Group();   // moved and turned by customers.js
  group.scale.setScalar(scale);
  const card = new THREE.Group();    // faces the camera
  const flip = new THREE.Group();    // mirrors to match walking direction
  const sway = new THREE.Group();    // whole-body bob / lean / breathing, pivots at the feet
  group.add(card); card.add(flip); flip.add(sway);
  card.visible = false;

  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), BLOB_MAT);
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.012;
  group.add(blob);

  // Close-up photos can override their card size so their heads don't tower over
  // the 3D customers. baseY is still kept just below the pass counter.
  const H = e.height ?? (e.fullBody ? HEIGHT_FULL : HEIGHT_CUT);
  const cardTop = e.top ?? HEIGHT_FULL;
  const baseY = cardTop - H;

  // Order bubbles hang here, same contract as createCustomerModel.
  const anchor = new THREE.Object3D();
  anchor.position.set(0, cardTop + 0.22, 0);
  anchor.userData.anchor = true;
  group.add(anchor);
  group.userData.bubbleAnchor = anchor;
  group.userData.look = look;

  const s = H / e.body.h;                           // world units per texture pixel
  const toLocal = (x, y) => [(x - e.body.w / 2) * s, (e.body.h - y) * s + baseY];

  const st = { facing: 0, flip: 1, flipTarget: 1 };
  const headPivot = new THREE.Group();
  let disposed = false;

  function build() {
    if (disposed || !a.ok) return;
    const onBefore = (_r, _s, camera) => faceCamera(card, camera, st);

    const body = new THREE.Mesh(new THREE.PlaneGeometry(e.body.w * s, H, SEG_X, SEG_Y), a.bodyMat);
    body.position.y = baseY + H / 2;
    body.frustumCulled = false;
    body.onBeforeRender = onBefore;
    sway.add(body);

    if (a.headMat && e.head && e.pivot) {
      const [px, py] = toLocal(e.pivot[0], e.pivot[1]);
      const [hx, hy] = toLocal(e.head.x + e.head.w / 2, e.head.y + e.head.h / 2);
      headPivot.position.set(px, py, 0.015);       // just in front of the body card
      const head = new THREE.Mesh(
        new THREE.PlaneGeometry(e.head.w * s, e.head.h * s, 24, 24), a.headMat);
      head.position.set(hx - px, hy - py, 0);
      head.frustumCulled = false;
      head.renderOrder = 1;
      head.onBeforeRender = onBefore;
      headPivot.add(head);
      sway.add(headPivot);
    }
    card.visible = true;
  }
  if (a.ok) build(); else a.ready.then(build);

  let t = Math.random() * 100;
  const seed = Math.random() * 10;
  const ease = (obj, key, target, k) => { obj[key] += (target - obj[key]) * k; };

  return {
    group,
    ready: a.ready,
    update(dt, mood) {
      t += dt;

      // Mirror to the walking direction; squashing through zero reads as a turn.
      if (mood === 'walking') {
        if (st.facing > 0.3) st.flipTarget = 1;
        else if (st.facing < -0.3) st.flipTarget = -1;
      } else st.flipTarget = 1;
      st.flip += (st.flipTarget - st.flip) * Math.min(1, dt * 10);
      flip.scale.x = Math.sign(st.flip || 1) * Math.max(0.05, Math.abs(st.flip));

      // Head targets (radians): yaw = look left/right, nod = +down, roll = tilt.
      let yaw = 0, nod = 0, roll = 0, bob = 0, lean = 0, snap = 6;
      switch (mood) {
        case 'walking':
          bob = Math.abs(Math.sin(t * 9)) * 0.05;
          roll = Math.sin(t * 4.5) * 0.05;
          lean = Math.sin(t * 4.5) * 0.02;
          break;
        case 'impatient':
          yaw = Math.sin(t * 1.7 + seed) * 0.3;
          roll = Math.sin(t * 1.1) * 0.06;
          bob = Math.abs(Math.sin(t * 14)) * 0.012;    // foot tapping
          lean = Math.sin(t * 0.9) * 0.025;
          break;
        case 'angry': {
          const burst = Math.sin(t * 1.3 + seed) > 0.2 ? 1 : 0;
          yaw = burst * Math.sin(t * 20) * 0.22;        // head shake in bursts
          nod = -0.08;
          lean = burst * Math.sin(t * 26) * 0.01;
          snap = 30;
          break;
        }
        case 'happy':
          nod = Math.sin(t * 7) * 0.14;
          roll = Math.sin(t * 1.5) * 0.1;
          bob = Math.abs(Math.sin(t * 7)) * 0.03;
          snap = 20;
          break;
        case 'reading':
          nod = 0.14 + Math.sin(t * 1.4 + seed) * 0.07;
          roll = 0.05;
          yaw = Math.sin(t * 1.2 + seed) * 0.15;
          bob = Math.sin(t * 1.6 + seed) * 0.021;
          lean = Math.sin(t * 1.1 + seed) * 0.035;
          break;
        default: // waiting: idle look-around
          yaw = (Math.sin(t * 0.53 + seed) * 0.6 + Math.sin(t * 1.31 + seed * 2) * 0.4) * 0.22;
          roll = Math.sin(t * 0.7 + seed) * 0.05;
          nod = Math.sin(t * 0.8) * 0.06;
          bob = Math.sin(t * 1.8 + seed) * 0.042;
          lean = Math.sin(t * 1.15 + seed) * 0.054;
      }
      const k = 1 - Math.exp(-dt * snap);
      ease(headPivot.rotation, 'y', yaw, k);
      ease(headPivot.rotation, 'x', nod, k);
      ease(headPivot.rotation, 'z', roll, k);
      sway.position.y = bob;
      sway.rotation.z = lean;
      sway.scale.y = 1 + Math.sin(t * 2.1) * 0.008;   // breathing
    },
    dispose() {
      disposed = true;
      group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); // materials are shared
      group.removeFromParent();
    },
  };
}

const BLOB_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
