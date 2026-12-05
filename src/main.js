// Entry point: renderer, lights, cameras (solo / split screen), game loop, shift lifecycle.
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
  mode: 1,                  // 1 = solo, 2 = co-op split screen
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
  for (const c of cams) c.snap = true;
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
const makeCam = () => ({ cam: new THREE.PerspectiveCamera(45, 1, 0.1, 100), look: new THREE.Vector3(), snap: true });
const cams = [makeCam(), makeCam()];

function updateCamera(c, target, aspect, split, dt) {
  // Solo: frame the whole kitchen (plus the queue + sign), drift slightly toward the cook.
  // Split: follow each cook, clamped so the view stays over the kitchen.
  // Narrow viewports pull the camera back so the width still fits. (lane 3)
  const K = CONFIG.CAMERA;
  const m = split ? K.split : K.solo;
  let tx = target ? target.x * m.follow : 0;
  let tz = (target ? target.z * m.follow : 0) + m.offsetZ;
  tx = clamp(tx, -m.clampX, m.clampX);
  tz = clamp(tz, m.clampZ[0], m.clampZ[1]);
  const dist = m.dist * Math.max(1, m.aspect / aspect);
  const k = c.snap ? 1 : Math.min(1, dt * 5);
  c.look.x += (tx - c.look.x) * k;
  c.look.z += (tz - c.look.z) * k;
  c.snap = false;
  if (c.cam.aspect !== aspect || c.cam.fov !== m.fov) {
    c.cam.aspect = aspect;
    c.cam.fov = m.fov;
    c.cam.updateProjectionMatrix();
  }
  c.cam.position.set(c.look.x, dist * m.elev, c.look.z + dist * Math.sqrt(1 - m.elev * m.elev));
  c.cam.lookAt(c.look.x, 0, c.look.z);
}

function render(dt) {
  const w = innerWidth, h = innerHeight;
  const split = state.phase !== 'title' && state.mode === 2 && ctx.players.length === 2;
  const views = split ? 2 : 1;
  renderer.shadowMap.needsUpdate = true; // both co-op cameras share this shadow map
  renderer.setScissorTest(split);
  for (let i = 0; i < views; i++) {
    const vw = w / views;
    renderer.setViewport(i * vw, 0, vw, h);
    renderer.setScissor(i * vw, 0, vw, h);
    updateCamera(cams[i], ctx.players[i]?.pos, vw / h, split, dt);
    renderer.render(scene, cams[i].cam);
  }
}

addEventListener('resize', resizeRenderer);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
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
