// Standalone art review page for customer models. Open src/characters/gallery.html.
import * as THREE from 'three';
import { box, at, rng, makeLabel } from '../core/gfx.js';
import { ARCHETYPES, DISGUISES, MOODS, randomLook, createCustomerModel } from './customerModel.js';
import { portraitsReady, createPortraitModel } from './portrait25d.js';

const q = new URLSearchParams(location.search);
let lockedMood = q.get('mood');
let camMode = q.get('cam') || 'close';
const seed = +(q.get('seed') || 7);
const showCounter = q.get('counter') !== '0';
const style = q.get('style') === '2.5d' ? '2.5d' : '3d';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x140c26);
scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x3a1f4a, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(5, 14, 9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 40 });
scene.add(sun);
scene.add(at(box(30, 0.1, 12, 0x2b2440), 0, -0.05, 0));

// --- line-up: row 0 = one of each archetype (undisguised) + extra baddies, row 1 = disguised.
// ?style=2.5d shows the built photo-card portraits instead (one per manifest entry).
const r = rng(seed);
const entries = [];
if (style === '2.5d') {
  for (const e of await portraitsReady) {
    let h = 0;
    for (const ch of e.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const look = randomLook(rng(h), e.archetype);
    look.portrait = e.id;
    entries.push({ look, label: e.name || e.id, row: 0 });
  }
  if (!entries.length) {
    const note = document.createElement('div');
    note.textContent = 'No portraits built yet. Put photos in art/customers/<archetype>/ and run tools/portraits/build_portraits.py.';
    note.style.cssText = 'position:fixed;inset:40% 12% auto;text-align:center;font-size:18px;line-height:1.4;color:#ffb3d9;z-index:3';
    document.body.appendChild(note);
  }
} else {
  for (const a of ARCHETYPES) entries.push({ look: undisguised(randomLook(r, a), a), label: a, row: 0 });
  for (let i = 0; i < 7; i++) entries.push({ look: randomLook(r, 'baddie'), label: 'baddie', row: 2 });
  const disguisedAs = ['baddie', 'gamer', 'baddie', 'researcher', 'miner'];
  DISGUISES.forEach((d, i) => {
    const trueArch = ['cashbag', 'gpupockets'].includes(d) ? 'scalper' : 'villain';
    const look = randomLook(rng(seed * 31 + i), disguisedAs[i]);
    look.archetype = trueArch; look.disguise = d;
    entries.push({ look, label: `${trueArch}: ${d}`, row: 1 });
  });
}

function undisguised(look, a) {
  if (a !== 'scalper' && a !== 'villain') return look;
  // regenerate until we get the plain (undisguised) version
  for (let s = 1; s < 200; s++) { const l = randomLook(rng(s * 7919), a); if (!l.disguise) return l; }
  return look;
}

const models = [];
const perRow = [0, 0, 0];
const rowCounts = [0, 1, 2].map((k) => entries.filter((e) => e.row === k).length);
const ROW_Z = [-3.2, -0.6, 2.0];
const SPACING = 1.35;
for (const e of entries) {
  const m = style === '2.5d' ? createPortraitModel(e.look) : createCustomerModel(e.look);
  if (!m) continue;
  const i = perRow[e.row]++;
  m.group.position.set((i - (rowCounts[e.row] - 1) / 2) * SPACING, 0, ROW_Z[e.row]);
  scene.add(m.group);
  const lab = makeLabel(e.label, { height: 0.2 });
  const anchor = m.group.userData.bubbleAnchor;
  if (anchor) lab.position.copy(anchor.position); else lab.position.set(0, 2.05, 0);
  m.group.add(lab);
  models.push(m);
  if (q.get('focus') != null) { lab.visible = false; m.group.visible = models.length - 1 === +q.get('focus'); }
}
if (q.get('ui') === '0') document.getElementById('ui').style.display = 'none';
if (showCounter) {
  // stand-in for the back pass counter in front of row 0 (0.9 high, customers stand 0.9 behind its centre)
  scene.add(at(box(14, 0.9, 1.0, 0x5b6378), 0, 0.45, -2.3));
  scene.add(at(box(14, 0.06, 1.05, 0xc9ced8), 0, 0.93, -2.3));
}

// --- UI
const ui = document.getElementById('ui');
const moodEl = document.getElementById('mood');
function btn(text, on, fn) {
  const b = document.createElement('button');
  b.textContent = text; if (on) b.className = 'on';
  b.onclick = () => { fn(); renderUI(); };
  ui.appendChild(b);
}
function renderUI() {
  ui.innerHTML = '';
  btn('cycle', !lockedMood, () => { lockedMood = null; });
  for (const m of MOODS) btn(m, lockedMood === m, () => { lockedMood = m; });
  btn(camMode === 'game' ? 'cam: game' : 'cam: close', false, () => { camMode = camMode === 'game' ? 'close' : 'game'; });
}
renderUI();

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);
function placeCamera() {
  camera.aspect = innerWidth / innerHeight;
  const f = q.get('focus');
  if (f != null && models[+f]) {
    const p = models[+f].group.position;
    camera.fov = 30;
    camera.position.set(p.x + 0.4, 2.6, p.z + 4.2);
    camera.lookAt(p.x, 1.1, p.z);
  } else if (camMode === 'game') {
    const dist = 15.5; camera.fov = 42;
    camera.position.set(0, dist * 0.82, dist * 0.62 - 0.6);
    camera.lookAt(0, 0, -0.6);
  } else {
    camera.fov = 36;
    camera.position.set(0, 6.5, 11.5);
    camera.lookAt(0, 0.6, -0.6);
  }
  camera.updateProjectionMatrix();
}
addEventListener('resize', () => renderer.setSize(innerWidth, innerHeight));

const clock = new THREE.Clock();
let time = 0;
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  time += dt;
  const mood = lockedMood || MOODS[Math.floor(time / 3) % MOODS.length];
  moodEl.textContent = mood;
  for (const m of models) m.update(dt, mood);
  placeCamera();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();
window.__gallery = { models, scene, renderer };
