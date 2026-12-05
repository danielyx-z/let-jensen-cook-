// Small synthesized cues. A player gesture unlocks sound where the browser allows it.
export function installManufacturingAudio(ctx) {
  let audio;
  function unlock() {
    if (!window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  }
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  function cue(notes, volume = 0.055, type = 'sine') {
    if (audio?.state !== 'running' || ctx.state.phase !== 'playing') return;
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
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(finish);
      start = finish;
    }
  }

  const { bus } = ctx;
  bus.on('station:start', () => cue([[330, 0.08]], 0.04));
  bus.on('station:done', () => cue([[587, 0.09], [784, 0.15]]));
  bus.on('item:combine', () => cue([[440, 0.07], [660, 0.09]], 0.04, 'triangle'));
  bus.on('hazard:heat', () => cue([[880, 0.12]], 0.05, 'triangle'));
  bus.on('hazard:fire', () => cue([[540, 0.14], [390, 0.19]], 0.07, 'triangle'));
  bus.on('hazard:spray-contact', () => cue([[250, 0.15]], 0.025, 'triangle'));
  bus.on('hazard:extinguished', () => cue([[392, 0.09], [523, 0.19]]));
  bus.on('order:delivered', () => cue([[523, 0.08], [659, 0.08], [784, 0.16]]));
}
