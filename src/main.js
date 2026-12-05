// Entry point: renderer, lights, shared camera, game loop, shift lifecycle.
// Shared file — coordinate before changing. See docs/TEAM.md.
import * as THREE from 'three';
import { CONFIG, BINDINGS } from './core/config.js';
import { createBus } from './core/bus.js';
import { createInput } from './core/input.js';
import { clamp } from './core/gfx.js';
import { createKitchen } from './kitchen/kitchen.js';
import { createPlayer } from './kitchen/player.js';
import { createCustomers } from './customers/customers.js';
import { DAYS } from './customers/campaign.js';
import { createHud } from './ui/hud.js';
import { installManufacturingAudio } from './ui/manufacturingAudio.js';

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
function resizeRenderer() {
  const pixelBudget = 2560 * 1440;
  const ratio = Math.min(devicePixelRatio, 1.5, Math.sqrt(pixelBudget / (innerWidth * innerHeight)));
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight);
}
resizeRenderer();
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.COLORS.bg);
scene.fog = new THREE.Fog(CONFIG.COLORS.bg, 34, 70);

scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x3a1f4a, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(5, 14, 9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 });
sun.shadow.bias = -0.0005;
scene.add(sun);

// ---------- shared context passed to every system ----------
const state = {
  phase: 'title',           // 'title' | 'playing' | 'over'
  mode: 1,                  // 1 = solo, 2 = shared-screen co-op
  timeLeft: CONFIG.SHIFT_SECONDS,
  shiftSeconds: CONFIG.SHIFT_SECONDS,
  cash: 0,
  rep: CONFIG.START_REP,
  delivered: 0,
  shift: 0,
  dayNumber: 0,
  day: null,
  trumpPatience: 100,
  results: [],
};

const params = new URLSearchParams(location.search);

const ctx = {
  THREE, scene, renderer, state, config: CONFIG,
  bus: createBus(),
  input: createInput(),
  players: [],
  kitchen: null,
  customers: null,
  hud: null,
  toast: (text, kind = 'info') => ctx.bus.emit('toast', { text, kind }),
  startShift: null,
  nextDay: null,
};
window.__game = ctx; // handy for debugging in the console

ctx.kitchen = createKitchen(ctx);
ctx.customers = createCustomers(ctx);
ctx.hud = createHud(ctx);
installManufacturingAudio(ctx);

ctx.bus.on('score:add', ({ cash = 0, rep = 0, trumpPatience = 0 }) => {
  state.cash += cash;
  state.rep = clamp(state.rep + rep, 0, 100);
  state.trumpPatience = clamp(state.trumpPatience + trumpPatience, 0, 100);
});
ctx.bus.on('order:delivered', () => { state.delivered++; });

// ---------- shift lifecycle ----------
function startDay(mode, dayNumber) {
  for (const p of ctx.players) p.dispose();
  ctx.players.length = 0;
  ctx.kitchen.reset();
  ctx.customers.reset();

  const day = DAYS[dayNumber - 1] ?? null;
  const shiftSeconds = day?.seconds ?? CONFIG.SHIFT_SECONDS;
  Object.assign(state, {
    phase: 'playing', mode, timeLeft: shiftSeconds, shiftSeconds, dayNumber, day,
    cash: 0, rep: CONFIG.START_REP, delivered: 0, shift: state.shift + 1,
  });

  const { spawns } = ctx.kitchen;
  ctx.players.push(createPlayer(ctx, { id: 'p1', index: 0, bindings: BINDINGS.p1, model: 'chef', spawn: spawns.p1, color: CONFIG.COLORS.p1 }));
  if (mode === 2) {
    ctx.players.push(createPlayer(ctx, { id: 'p2', index: 1, bindings: BINDINGS.p2, model: 'intern', spawn: spawns.p2, color: CONFIG.COLORS.p2 }));
  }
  view.snap = true;
  view.review = null;
  view.reviewBlend = 0;
  ctx.bus.emit('shift:start', { mode, shift: state.shift });
}

ctx.startShift = (mode) => {
  state.trumpPatience = 100;
  state.results = [];
  startDay(mode, params.has('rule') ? 0 : 1);
};

ctx.nextDay = () => {
  if (state.phase === 'over' && state.dayNumber > 0 && state.dayNumber < DAYS.length) {
    startDay(state.mode, state.dayNumber + 1);
  }
};

function endShift() {
  state.phase = 'over';
  for (const p of ctx.players) p.busy = false;
  const result = { cash: state.cash, rep: state.rep, delivered: state.delivered };
  if (state.day) {
    state.results.push(result);
    state.trumpPatience = clamp(state.trumpPatience + (state.day.patienceChange ?? 0), 0, 100);
  }
  ctx.bus.emit('shift:end', result);
}

// ---------- cameras ----------
const makeCam = () => ({
  cam: new THREE.PerspectiveCamera(45, 1, 0.1, 100),
  look: new THREE.Vector3(),
  eye: new THREE.Vector3(),
  aim: new THREE.Vector3(),
  review: null,
  reviewBlend: 0,
  snap: true,
});
const view = makeCam();
ctx.bus.on('review:open', ({ customer }) => {
  if (state.mode === 1) view.review = customer;
});
ctx.bus.on('review:close', () => { view.review = null; });

function updateCamera(c, aspect, dt) {
  const m = CONFIG.CAMERA.solo;
  const first = ctx.players[0]?.pos;
  const second = ctx.players[1]?.pos;
  const separation = second && first ? first.distanceTo(second) : 0;
  const x = second ? (first.x + second.x) / 2 : first?.x ?? 0;
  const z = second ? (first.z + second.z) / 2 : first?.z ?? 0;
  const tx = clamp(x * (second ? 0.24 : m.follow), -m.clampX, m.clampX);
  const tz = clamp(z * m.follow + m.offsetZ, m.clampZ[0], m.clampZ[1]);
  const dist = (m.dist + Math.min(3, separation * 0.25)) * Math.max(1, m.aspect / aspect);
  const k = c.snap ? 1 : Math.min(1, dt * 5);
  c.look.x += (tx - c.look.x) * k;
  c.look.z += (tz - c.look.z) * k;
  c.snap = false;
  if (c.review) {
    const spot = c.review.model.group.position;
    c.eye.set(spot.x, 2.15, spot.z + 3.15);
    c.aim.set(spot.x + (aspect > 1 ? 0.65 : 0.2), 1.7, spot.z - 1.5);
  }
  c.reviewBlend += ((c.review ? 1 : 0) - c.reviewBlend) * Math.min(1, dt * 13);
  if (c.reviewBlend < 0.001) c.reviewBlend = 0;
  const fov = THREE.MathUtils.lerp(m.fov, 57, c.reviewBlend);
  if (c.cam.aspect !== aspect || c.cam.fov !== fov) {
    c.cam.aspect = aspect;
    c.cam.fov = fov;
    c.cam.updateProjectionMatrix();
  }
  c.cam.position.set(c.look.x, dist * m.elev, c.look.z + dist * Math.sqrt(1 - m.elev * m.elev));
  c.cam.position.lerp(c.eye, c.reviewBlend);
  c.cam.lookAt(
    THREE.MathUtils.lerp(c.look.x, c.aim.x, c.reviewBlend),
    c.aim.y * c.reviewBlend,
    THREE.MathUtils.lerp(c.look.z, c.aim.z, c.reviewBlend),
  );
}

function render(dt) {
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.shadowMap.needsUpdate = true;
  updateCamera(view, innerWidth / innerHeight, dt);
  // The foreground close-up stands in for the buyer during solo review.
  const buyer = view.review?.portrait && view.review.model.group;
  const wasVisible = buyer?.visible;
  if (buyer) buyer.visible = false;
  renderer.render(scene, view.cam);
  if (buyer) buyer.visible = wasVisible;
}

addEventListener('resize', resizeRenderer);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;

  if (state.phase === 'playing') {
    state.timeLeft -= dt;
    for (const p of ctx.players) p.update(dt);
    ctx.kitchen.update(dt);
    ctx.customers.update(dt);
    if (state.timeLeft <= 0) { state.timeLeft = 0; endShift(); }
    else if (ctx.customers.finishedDay) endShift();
  }
  ctx.hud.update(dt);
  if (state.phase === 'playing') render(dt);
  ctx.input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Dev shortcut: index.html?start=1 (solo) or ?start=2 (co-op) skips the title screen.
const autostart = params.get('start');
if (autostart === '1' || autostart === '2') ctx.startShift(+autostart);
