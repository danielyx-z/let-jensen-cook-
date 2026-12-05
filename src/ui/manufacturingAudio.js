import { dayReaction } from './dayReaction.js';

// Audio is unlocked by a player gesture. Missing files leave the original cues available.
const ROOT = new URL('../../assets/audio/', import.meta.url);
const ONE_SHOTS = {
  'menu-click': 0.23,
  'shift-ready': 0.27,
  'shift-end': 0.31,
  'footstep': 0.13,
  'dash': 0.23,
  'part-pickup': 0.19,
  'part-place': 0.20,
  'part-throw': 0.21,
  'conveyor-transfer': 0.12,
  'belt-reverse': 0.24,
  'etcher-start': 0.26,
  'etcher-ready': 0.25,
  'etcher-hot': 0.23,
  'solder-joint': 0.23,
  'solder-rework': 0.22,
  'assembly-lock': 0.28,
  'fan-mount': 0.26,
  'pack-seal': 0.27,
  'trash-drop': 0.21,
  'chip-burn': 0.24,
  'fire-alert': 0.20,
  'extinguisher-burst': 0.23,
  'fire-out': 0.23,
  'review-open': 0.23,
  'review-approve': 0.25,
  'review-deny': 0.25,
  'buyer-walkout': 0.21,
  'order-handoff': 0.32,
  'shipment-scan': 0.24,
};
const BEDS = {
  'fab-room': ['ambience', 0.22],
  'menu-ambient': ['music', 0.65],
  'shift-theme': ['music', 0.42],
};
const CUES = [
  ['intro:order', 'order-handoff'],
  ['player:step', 'footstep'],
  ['buyer:step', 'footstep'],
  ['player:dash', 'dash'],
  ['item:pickup', 'part-pickup'],
  ['item:place', 'part-place'],
  ['item:thrown', 'part-throw'],
  ['item:conveyed', 'conveyor-transfer'],
  ['item:trashed', 'trash-drop'],
  ['hazard:conveyor', 'belt-reverse'],
  ['hazard:burn', 'chip-burn'],
  ['solder:joint', 'solder-joint'],
  ['solder:rework', 'solder-rework'],
  ['review:open', 'review-open'],
  ['order:approved', 'review-approve'],
  ['order:denied', 'review-deny'],
  ['order:walkout', 'buyer-walkout'],
];

export function installManufacturingAudio(ctx) {
  let audio, master, voice;
  let pendingReaction;
  const buffers = new Map();
  const beds = new Map(Object.entries(BEDS).map(([name, [folder, volume]]) => {
    const media = new Audio(new URL(`${folder}/${name}.mp3`, ROOT).href);
    media.loop = true;
    media.preload = 'auto';
    media.volume = volume;
    return [name, media];
  }));
  const starting = new Set();
  const soundButton = document.createElement('button');
  soundButton.className = 'sound-control';
  soundButton.type = 'button';
  document.body.append(soundButton);
  const lastPlayed = new Map();
  const { bus, state } = ctx;
  let muted = false;
  try { muted = localStorage.getItem('fab-muted') === 'true'; } catch {}

  async function loadClip(folder, name) {
    try {
      const response = await fetch(new URL(`${folder}/${name}.mp3`, ROOT));
      if (response.ok) buffers.set(name, await audio.decodeAudioData(await response.arrayBuffer()));
    } catch {
      // Audio remains optional when a clip can't be downloaded or decoded.
    }
    if (folder === 'voice' && pendingReaction === name && state.phase === 'over') playReaction(name);
    if (folder !== 'sfx') syncBeds();
  }

  function play(name) {
    const buffer = buffers.get(name);
    if (!buffer || audio?.state !== 'running') return false;
    const time = audio.currentTime;
    if (time - (lastPlayed.get(name) ?? -Infinity) < 0.065) return true;
    lastPlayed.set(name, time);
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = buffer;
    source.playbackRate.value = name === 'footstep' ? 0.94 + Math.random() * 0.12 : 1;
    gain.gain.value = ONE_SHOTS[name];
    source.connect(gain).connect(master);
    source.start();
    return true;
  }

  function stopReaction() {
    pendingReaction = null;
    if (voice) { voice.stop(); voice = null; }
  }

  function playReaction(name) {
    if (audio?.state !== 'running' || !buffers.has(name)) { pendingReaction = name; return; }
    stopReaction();
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = buffers.get(name);
    gain.gain.value = 0.85;
    source.connect(gain).connect(master);
    voice = source;
    source.onended = () => { if (voice === source) voice = null; };
    source.start(audio.currentTime + 0.45);
  }

  function wantedBeds() {
    return state.phase === 'title' ? ['menu-ambient', 'fab-room']
      : state.phase === 'intro' ? ['fab-room']
      : ['playing', 'lesson'].includes(state.phase) ? ['fab-room', 'shift-theme'] : [];
  }

  function updateSoundStatus() {
    const playing = wantedBeds().some(name => !beds.get(name).paused);
    soundButton.textContent = muted ? 'Sound off · M' : playing ? 'Sound on · M' : 'Enable sound';
    soundButton.setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound');
    soundButton.setAttribute('aria-pressed', String(!muted && playing));
    bus.emit('audio:status', { enabled: !muted && playing });
  }

  function syncBeds() {
    const wanted = wantedBeds();
    for (const [name, media] of beds) {
      media.muted = muted;
      if (!wanted.includes(name)) { media.pause(); continue; }
      if (!media.paused || starting.has(name)) continue;
      starting.add(name);
      media.play().catch(() => {}).finally(() => {
        starting.delete(name);
        if (!wantedBeds().includes(name)) media.pause();
        updateSoundStatus();
      });
    }
    updateSoundStatus();
  }
  for (const media of beds.values()) {
    media.addEventListener('playing', updateSoundStatus);
    media.addEventListener('pause', updateSoundStatus);
    media.addEventListener('error', updateSoundStatus);
  }

  function unlock() {
    syncBeds();
    if (!window.AudioContext) return;
    if (!audio) {
      audio = new AudioContext();
      audio.addEventListener('statechange', syncBeds);
      master = audio.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(audio.destination);
      for (const name of ['day-good', 'day-bad']) loadClip('voice', name);
      for (const name of Object.keys(ONE_SHOTS)) loadClip('sfx', name);
    }
    if (audio.state === 'suspended') audio.resume().then(syncBeds).catch(() => { bus.emit('audio:status', { enabled: false }); });
    else syncBeds();
  }
  bus.on('audio:enable', () => {
    muted = false;
    try { localStorage.setItem('fab-muted', 'false'); } catch {}
    if (master) master.gain.setTargetAtTime(1, audio.currentTime, 0.018);
    unlock();
  });
  soundButton.addEventListener('click', () => {
    const playing = wantedBeds().some(name => !beds.get(name).paused);
    if (!playing || muted) bus.emit('audio:enable');
    else {
      muted = true;
      try { localStorage.setItem('fab-muted', 'true'); } catch {}
      if (master) master.gain.setTargetAtTime(0, audio.currentTime, 0.018);
      syncBeds();
    }
  });
  window.addEventListener('pointerdown', event => { if (!event.target.closest?.('.sound-control')) unlock(); });
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM' && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) {
      muted = !muted;
      try { localStorage.setItem('fab-muted', String(muted)); } catch {}
      if (master) master.gain.setTargetAtTime(muted ? 0 : 1, audio.currentTime, 0.018);
    }
    unlock();
  });
  window.addEventListener('click', (event) => {
    if (event.target.closest?.('#overlay button')) play('menu-click');
  }, true);

  function cue(notes, volume = 0.055, type = 'sine') {
    if (audio?.state !== 'running' || state.phase !== 'playing') return;
    let start = audio.currentTime;
    for (const [pitch, duration] of notes) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const finish = start + duration;
      oscillator.type = type;
      oscillator.frequency.value = pitch;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, finish);
      oscillator.connect(gain).connect(master);
      oscillator.start(start);
      oscillator.stop(finish);
      start = finish;
    }
  }

  for (const [event, name] of CUES) bus.on(event, () => play(name));
  bus.on('menu:show', () => { stopReaction(); unlock(); });
  bus.on('intro:start', () => { stopReaction(); syncBeds(); });
  bus.on('intro:end', () => { syncBeds(); play('shift-ready'); });
  bus.on('shift:start', () => {
    stopReaction();
    syncBeds();
    if (state.phase === 'playing') play('shift-ready');
  });
  bus.on('shift:end', () => { syncBeds(); play('shift-end'); playReaction(`day-${dayReaction(state)}`); });
  // Try immediately for browsers that allow autoplay; gestures resume blocked contexts.
  unlock();

  bus.on('station:start', () => { if (!play('etcher-start')) cue([[330, 0.08]], 0.04); });
  bus.on('station:done', ({ station }) => {
    if (!play(station.type === 'etcher' ? 'etcher-ready' : 'pack-seal')) cue([[587, 0.09], [784, 0.15]]);
  });
  bus.on('item:combine', ({ item } = {}) => {
    if (!play(item?.gpu?.cooler === 'fan' ? 'fan-mount' : 'assembly-lock')) cue([[440, 0.07], [660, 0.09]], 0.04, 'triangle');
  });
  bus.on('hazard:heat', () => {
    if (!play('etcher-hot')) cue([[880, 0.12]], 0.05, 'triangle');
  });
  bus.on('hazard:fire', () => {
    if (!play('fire-alert')) cue([[540, 0.14], [390, 0.19]], 0.07, 'triangle');
  });
  bus.on('hazard:spray-contact', () => {
    if (!play('extinguisher-burst')) cue([[250, 0.15]], 0.025, 'triangle');
  });
  bus.on('hazard:extinguished', () => {
    if (!play('fire-out')) cue([[392, 0.09], [523, 0.19]]);
  });
  bus.on('order:delivered', () => {
    if (!play('shipment-scan')) cue([[523, 0.08], [659, 0.08], [784, 0.16]]);
  });
}
