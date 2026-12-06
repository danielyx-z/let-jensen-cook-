// Reusable ElevenLabs one-shots, kept separate from the cutscene's spoken audio.
const CUES = {
  intro: ['news-sting', 0.48],
  anchor: ['news-wipe', 0.20],
  evidence: ['cargo-evidence', 0.30],
  handoff: ['feed-switch', 0.25],
  press: ['press-shutter', 0.14],
  patience: ['patience-drop', 0.36],
  order: ['policy-stamp', 0.38],
  audit: ['audit-result', 0.34],
};

export function createBroadcastSfx() {
  const clips = new Map(Object.entries(CUES).map(([type, [name, volume]]) => {
    const audio = new Audio(new URL(`../../assets/audio/cutscene/${name}.mp3`, import.meta.url).href);
    audio.preload = 'auto';
    audio.volume = volume;
    return [type, audio];
  }));
  let active;
  function stop() {
    if (!active) return;
    active.pause();
    active.currentTime = 0;
    active = null;
  }
  return {
    stop,
    play(type) {
      stop();
      const clip = clips.get(type);
      if (!clip) return;
      active = clip;
      clip.currentTime = 0;
      clip.play().catch(() => {});
    },
  };
}
