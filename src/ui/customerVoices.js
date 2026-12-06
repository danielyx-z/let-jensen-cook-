import manifest from '../../assets/audio/customers/manifest.js';

// These are local MP3s: no speech service or credentials are used in the browser.
export function installCustomerVoices({ bus, state }) {
  const clips = new Map(manifest.lines.map(({ text, file }) => {
    const audio = new Audio(new URL(`../../assets/audio/customers/${file}`, import.meta.url).href);
    audio.preload = 'auto';
    audio.volume = 0.88;
    return [text, audio];
  }));
  let active, queue = [], generation = 0;
  let spoken = new WeakSet();
  function duck(value) { bus.emit('audio:customer-voice', { active: value }); }
  function stop() {
    generation++;
    queue = [];
    if (active) { active.pause(); active.currentTime = 0; active = null; }
    duck(false);
  }
  function next() {
    if (active || !queue.length || !['intro', 'playing', 'lesson'].includes(state.phase)) return;
    active = queue.shift();
    const clip = active, token = generation;
    clip.currentTime = 0;
    duck(true);
    clip.play().catch(() => {
      if (generation !== token || active !== clip) return;
      active = null;
      duck(false);
      next();
    });
  }
  for (const clip of clips.values()) {
    const finished = () => {
      if (active !== clip) return;
      active = null;
      duck(false);
      next();
    };
    clip.addEventListener('ended', finished);
    clip.addEventListener('error', finished);
  }
  function arrive(customer) {
    const clip = clips.get(customer?.dialogue);
    if (!clip || spoken.has(customer)) return;
    spoken.add(customer);
    queue.push(clip);
    next();
  }
  bus.on('intro:order', arrive);
  bus.on('customer:arrived', ({ customer }) => arrive(customer));
  bus.on('shift:start', () => { stop(); spoken = new WeakSet(); });
  for (const event of ['broadcast:start', 'shift:end', 'menu:show']) bus.on(event, stop);
}
