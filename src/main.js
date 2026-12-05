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
import { DAYS, revenueGoals, starsFor } from './customers/campaign.js';
import { createBroadcast } from './customers/broadcast.js';
import { createHud } from './ui/hud.js';
import { createBroadcastOverlay } from './ui/broadcast.js';
import { installManufacturingAudio } from './ui/manufacturingAudio.js';
import { portraitsReady } from './characters/portrait25d.js';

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
  phase: 'title',           // title, intro, lesson, playing, broadcast or over
  mode: 1,                  // 1 = solo, 2 = shared-screen co-op
  timeLeft: CONFIG.SHIFT_SECONDS,
  shiftSeconds: CONFIG.SHIFT_SECONDS,
  cash: 0,
  revenue: 0,
  rep: CONFIG.START_REP,
  delivered: 0,
  illegalShipments: 0,
  training: false,
  shift: 0,
  dayNumber: 0,
  day: null,
  trumpPatience: 100,
  goals: null,
  shiftResult: null,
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
  retryDay: null,
  showLesson(lesson) {
    state.phase = 'lesson';
    ctx.bus.emit('lesson:show', lesson);
  },
  resumeLesson() {
    if (state.phase === 'lesson') state.phase = 'playing';
  },
};
window.__game = ctx; // handy for debugging in the console

ctx.kitchen = createKitchen(ctx);
ctx.customers = createCustomers(ctx);
ctx.hud = createHud(ctx);
const broadcastOverlay = createBroadcastOverlay();
installManufacturingAudio(ctx);

ctx.bus.on('score:add', ({ cash = 0, rep = 0, trumpPatience = 0 }) => {
  state.cash += cash;
  state.rep = clamp(state.rep + rep, 0, 100);
  state.trumpPatience = clamp(state.trumpPatience + trumpPatience, 0, 100);
});
ctx.bus.on('order:delivered', ({ customer, cash }) => {
  state.delivered++;
  if (customer.verdict.shouldApprove) state.revenue += cash;
  else state.illegalShipments++;
  if (state.training) {
    state.training = false;
    ctx.toast('First card shipped. Your shift clock is running.', 'good');
  }
});

function recordDecision({ correct }) {
  if (correct) state.correctDecisions++;
  else state.incorrectDecisions++;
}
ctx.bus.on('order:approved', recordDecision);
ctx.bus.on('order:denied', recordDecision);

// ---------- shift lifecycle ----------
let startingPatience;
function startDay(mode, dayNumber, { opening = false, retry = false } = {}) {
  for (const p of ctx.players) p.dispose();
  ctx.players.length = 0;
  ctx.kitchen.reset();
  ctx.customers.reset(retry);

  const day = DAYS[dayNumber - 1];
  const shiftSeconds = day.seconds;
  if (!retry) startingPatience = state.trumpPatience;
  Object.assign(state, {
    phase: opening ? 'intro' : 'playing', mode, timeLeft: shiftSeconds, shiftSeconds, dayNumber, day,
    training: !!day.untimedFirstOrder,
    cash: 0, revenue: 0, rep: CONFIG.START_REP, delivered: 0, illegalShipments: 0,
    correctDecisions: 0, incorrectDecisions: 0, goals: revenueGoals(day), shiftResult: null,
    trumpPatience: startingPatience, shift: state.shift + Number(!retry),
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
  if (opening) startOpening();
  else if (day.blacklist) ctx.showLesson({ day });
}

ctx.startShift = (mode, opening = false) => {
  state.trumpPatience = 100;
  state.results = [];
  ctx.customers.startCampaign();
  startDay(mode, 1, { opening });
};

ctx.nextDay = () => {
  if (state.phase === 'over' && state.shiftResult?.outcome === 'passed' && state.dayNumber < DAYS.length) {
    startDay(state.mode, state.dayNumber + 1);
  }
};

ctx.retryDay = () => {
  if (state.phase === 'over' && state.shiftResult?.outcome === 'failed') {
    startDay(state.mode, state.dayNumber, { retry: true });
  }
};

function endShift() {
  const stars = starsFor(state.revenue, state.goals.thresholds);
  const patienceBefore = state.trumpPatience;
  if (patienceBefore > 0 && stars > 0) {
    state.trumpPatience = clamp(patienceBefore + (state.day.patienceChange ?? 0), 0, 100);
  }
  const outcome = state.trumpPatience === 0 ? 'game-over' : stars > 0 ? 'passed' : 'failed';
  const result = {
    outcome, stars, revenue: state.revenue, maximumRevenue: state.goals.maximum,
    minimumRevenue: state.goals.thresholds[0], cash: state.cash, rep: state.rep,
    delivered: state.delivered, illegalShipments: state.illegalShipments,
    correctDecisions: state.correctDecisions, incorrectDecisions: state.incorrectDecisions,
    trumpPatience: state.trumpPatience,
    incidentFulfilled: !!state.day.incidentCustomer && ctx.customers.wasFulfilled(state.day.incidentCustomer),
  };
  state.shiftResult = result;
  const showResults = () => {
    state.phase = 'over';
    for (const p of ctx.players) p.busy = false;
    ctx.bus.emit('shift:end', result);
  };
  if (outcome !== 'passed') {
    showResults();
    return;
  }

  state.results.push(result);
  state.phase = 'broadcast';
  const broadcast = createBroadcast({
    day: state.day, nextDay: DAYS[state.dayNumber], dayNumber: state.dayNumber, results: state.results,
    patienceBefore, patienceAfter: state.trumpPatience,
  });
  broadcastOverlay.play(broadcast, showResults);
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

function render(dt, camera) {
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.shadowMap.needsUpdate = true;
  if (!camera) updateCamera(view, innerWidth / innerHeight, dt);
  // The foreground close-up stands in for the buyer during solo review.
  const buyer = view.review?.portrait && view.review.model.group;
  const wasVisible = buyer?.visible;
  if (buyer) buyer.visible = false;
  renderer.render(scene, camera ?? view.cam);
  if (buyer) buyer.visible = wasVisible;
}

const titleCamera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
let titleRendered = false;

function frameTitleCamera() {
  const aspect = innerWidth / innerHeight;
  titleCamera.aspect = aspect;
  const distance = Math.max(1, 1.3 / aspect);
  titleCamera.position.set(11 * distance, 10 * distance, 14 * distance);
  titleCamera.lookAt(-3.3, 0.2, -3.6);
  titleCamera.updateProjectionMatrix();
}

function renderTitle() {
  frameTitleCamera();
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, titleCamera);
}

const introCamera = new THREE.PerspectiveCamera(52, 1, 0.1, 100);
const counterCamera = new THREE.PerspectiveCamera(52, 1, 0.1, 100);
let opening;

function startOpening() {
  const sceneState = { customer: null, ready: false, elapsed: 0, handoff: 0, arrived: false };
  opening = sceneState;
  ctx.bus.emit('intro:start');
  portraitsReady.then(() => {
    if (opening !== sceneState || sceneState.customer) return;
    const customer = ctx.customers.startOpening();
    sceneState.customer = customer;
    return customer.model.ready;
  }).finally(() => { sceneState.ready = true; });
}

function updateOpening(dt) {
  if (ctx.input.wasPressed('Enter') || ctx.input.wasPressed('Escape')) opening.skip = true;
  if (opening.skip && opening.customer) {
    finishOpening();
    return;
  }
  if (!opening.ready) return;
  opening.elapsed += dt;
  if (opening.elapsed < 0.65) return;
  const arrived = ctx.customers.updateOpening(opening.customer, dt);
  if (!arrived) return;
  if (!opening.arrived) {
    opening.arrived = true;
    ctx.bus.emit('intro:order', opening.customer);
  }
  const handoff = opening.handoff + dt;
  if (opening.handoff < 2.2 && handoff >= 2.2) ctx.bus.emit('intro:pullback');
  opening.handoff = handoff;
  if (opening.handoff >= 3.2) finishOpening();
}

function finishOpening() {
  ctx.customers.finishOpening(opening.customer);
  opening = null;
  state.phase = 'playing';
  ctx.bus.emit('intro:end');
}

function openingCamera(dt) {
  frameTitleCamera();
  const c = opening.customer;
  if (!c || !opening.ready) return titleCamera;
  const aspect = innerWidth / innerHeight;
  const spot = c.spotPos;
  counterCamera.position.set(spot.x, 1.85, spot.z + Math.max(2.65, 1.75 / aspect));
  counterCamera.lookAt(spot.x + 0.22, 1.66, spot.z - 0.35);

  let from = titleCamera, to = counterCamera;
  let progress = THREE.MathUtils.smoothstep(opening.elapsed, 0, 0.95);
  if (opening.handoff >= 2.2) {
    updateCamera(view, aspect, dt);
    from = counterCamera;
    to = view.cam;
    progress = THREE.MathUtils.smoothstep(opening.handoff, 2.2, 3.2);
  }
  introCamera.aspect = aspect;
  introCamera.position.lerpVectors(from.position, to.position, progress);
  introCamera.quaternion.slerpQuaternions(from.quaternion, to.quaternion, progress);
  introCamera.fov = THREE.MathUtils.lerp(from.fov, to.fov, progress);
  introCamera.updateProjectionMatrix();
  return introCamera;
}

addEventListener('resize', () => {
  resizeRenderer();
  titleRendered = false;
});

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const elapsed = Math.max(0, (now - last) / 1000);
  const dt = Math.min(elapsed, 0.05);
  last = now;

  if (state.phase === 'intro') updateOpening(dt);
  else if (state.phase === 'broadcast') broadcastOverlay.update(Math.min(elapsed, 0.25));
  else if (state.phase === 'playing') {
    if (!state.training) state.timeLeft -= dt;
    for (const p of ctx.players) {
      p.update(dt);
      if (state.trumpPatience === 0) break;
    }
    if (state.trumpPatience === 0 || state.timeLeft <= 0) {
      state.timeLeft = Math.max(0, state.timeLeft);
      endShift();
    } else {
      ctx.kitchen.update(dt);
      ctx.customers.update(dt);
      if (state.phase === 'playing') {
        ctx.kitchen.updateGuidance(dt);
        if (ctx.customers.finishedDay) endShift();
      }
    }
  }
  ctx.hud.update(dt);
  if (state.phase === 'title') {
    if (!titleRendered) renderTitle();
    titleRendered = true;
  } else {
    titleRendered = false;
    if (state.phase === 'intro') render(dt, openingCamera(dt));
    else if (state.phase === 'playing') render(dt);
  }
  ctx.input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Dev shortcut: index.html?start=1 (solo) or ?start=2 (co-op) skips the title screen.
const autostart = params.get('start');
if (autostart === '1' || autostart === '2') ctx.startShift(+autostart);
