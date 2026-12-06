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
  'menu-theme': ['music', 0.45],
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
  let audio, master;
  let customerSpeaking = false;
  const buffers = new Map();
  const beds = new Map(Object.entries(BEDS).map(([name, [folder, volume]]) => {
    const media = new Audio(new URL(`${folder}/${name}.mp3`, ROOT).href);
    media.loop = true;
    media.autoplay = true;
    media.preload = 'auto';
    media.volume = volume;
    return [name, media];
  }));
  const starting = new Set();
  const lastPlayed = new Map();
  const { bus, state } = ctx;
  try { localStorage.removeItem('fab-muted'); } catch {}

  async function loadClip(folder, name) {
    try {
      const response = await fetch(new URL(`${folder}/${name}.mp3`, ROOT));
      if (response.ok) buffers.set(name, await audio.decodeAudioData(await response.arrayBuffer()));
    } catch {
      // Audio remains optional when a clip can't be downloaded or decoded.
    }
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

  function wantedBeds() {
    return ['title', 'over'].includes(state.phase)
      ? ['menu-theme', 'fab-room'] : ['fab-room', 'shift-theme'];
  }

  function syncBeds() {
    const wanted = wantedBeds();
    for (const [name, media] of beds) {
      media.muted = false;
      const underSpeech = customerSpeaking || state.phase === 'broadcast';
      media.volume = BEDS[name][1] * (underSpeech ? (name === 'fab-room' ? 0.6 : 0.28) : 1);
      if (!wanted.includes(name)) { media.pause(); continue; }
      if (!media.paused || starting.has(name)) continue;
      starting.add(name);
      media.play().catch(() => {}).finally(() => {
        starting.delete(name);
        if (!wantedBeds().includes(name)) media.pause();
      });
    }
  }
  function unlock() {
    syncBeds();
    if (!window.AudioContext) return;
    if (!audio) {
      audio = new AudioContext();
      audio.addEventListener('statechange', syncBeds);
      master = audio.createGain();
      master.gain.value = 1;
      master.connect(audio.destination);
      for (const name of Object.keys(ONE_SHOTS)) loadClip('sfx', name);
    }
    if (audio.state === 'suspended') audio.resume().then(syncBeds).catch(() => {});
    else syncBeds();
  }
  bus.on('audio:enable', unlock);
  for (const event of ['pointerdown', 'keydown', 'touchend']) {
    window.addEventListener(event, unlock, { capture: true, passive: true });
  }
  window.addEventListener('pageshow', unlock);
  window.addEventListener('focus', unlock);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) unlock(); });
  for (const [name, media] of beds) {
    media.addEventListener('pause', () => {
      if (!document.hidden && wantedBeds().includes(name)) setTimeout(syncBeds, 0);
    });
  }
  bus.on('audio:customer-voice', ({ active }) => { customerSpeaking = active; syncBeds(); });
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
  bus.on('menu:show', () => { unlock(); });
  bus.on('intro:start', () => { syncBeds(); });
  bus.on('intro:end', () => { syncBeds(); play('shift-ready'); });
  bus.on('shift:start', () => {
    syncBeds();
    if (state.phase === 'playing') play('shift-ready');
  });
  bus.on('broadcast:start', syncBeds);
  bus.on('shift:end', () => { syncBeds(); play('shift-end'); });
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
