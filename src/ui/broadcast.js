import { createBroadcastSfx } from './broadcastSfx.js';

const asset = (name) => new URL(`../../assets/gnn/${name}.jpg`, import.meta.url).href;
const stills = { anchor: asset('studio'), evidence: asset('cargo'), press: asset('press') };
const labels = {
  intro: 'Special report', anchor: 'GNN newsroom', evidence: 'GNN investigation',
  handoff: 'Switching feeds', press: 'White House press briefing', patience: 'Campaign impact',
  order: 'Policy desk', audit: 'Campaign audit',
};

const escapeHTML = (text) => String(text).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function lowerThird(label, title) {
  return `<div class="gnn-lower"><span>${label}</span><h2>${escapeHTML(title)}</h2></div>`;
}

function renderScene(scene) {
  const shot = stills[scene.type]
    ? `<img class="gnn-shot" src="${stills[scene.type]}" alt=""><div class="gnn-shade"></div>`
    : '';
  const layouts = {
    intro: () => `<div class="gnn-orbit"></div><div class="gnn-ident">
      <div>GPU News Network</div><h2><span>Breaking</span><span>News</span></h2>
    </div>`,
    anchor: () => `<div class="gnn-anchor"><div class="gnn-anchor-copy"><p>${escapeHTML(scene.lead)}</p></div>
      ${lowerThird('Breaking news', scene.headline)}</div>`,
    evidence: () => `<div class="gnn-viewfinder" aria-hidden="true"></div>
      <div class="gnn-evidence-source">${escapeHTML(scene.source)}</div>
      <div class="gnn-evidence">
        <h2>${escapeHTML(scene.title)}</h2>
        <dl>${scene.rows.map(([key, value]) => `<div><dt>${escapeHTML(key)}</dt><dd>${escapeHTML(value)}</dd></div>`).join('')}</dl>
        <strong class="gnn-stamp">${escapeHTML(scene.status)}</strong>
      </div>`,
    handoff: () => `<div class="gnn-orbit"></div><div class="gnn-handoff">
      <span>Stand by</span><h2>White House</h2><div aria-hidden="true"></div>
    </div>`,
    press: () => `<div class="gnn-press-source">Washington, D.C.</div><div class="gnn-press-footer">
      <p class="gnn-subtitle" data-caption aria-live="polite" ${scene.quote ? '' : 'hidden'}>${scene.quote ? escapeHTML(scene.quote) : ''}</p>
      ${lowerThird('Donald Trump', scene.headline)}</div>`,
    patience: () => `<div class="gnn-impact">
      <h2>Trump Patience</h2><div class="gnn-patience-value" aria-hidden="true"><strong data-value>${scene.from}</strong><span>%</span></div>
      <p class="gnn-sr-only">Trump Patience fell from ${scene.from}% to ${scene.to}%.</p>
      <div class="gnn-meter" aria-hidden="true"><i data-meter style="--level:${scene.from}%"></i></div>
      <div class="gnn-meter-notes"><span>Before · ${scene.from}%</span><strong>${scene.to - scene.from} points</strong></div>
    </div>`,
    order: () => `<div class="gnn-policy">
      <div class="gnn-policy-main">
        <p>Executive order <span>Effective Day ${scene.day}</span></p><h2>${escapeHTML(scene.title)}</h2>
        <ol>${scene.rules.map((rule) => `<li>${escapeHTML(rule)}</li>`).join('')}</ol>
      </div>
      ${scene.blacklist?.length ? `<aside class="gnn-list"><h3>Government blacklist</h3>
        <ul>${scene.blacklist.map((name) => `<li>${escapeHTML(name)}</li>`).join('')}</ul></aside>` : ''}
    </div>`,
    audit: () => `<div class="gnn-policy gnn-audit"><div class="gnn-policy-main">
      <p>Final audit</p><h2>${escapeHTML(scene.headline)}</h2><p>${escapeHTML(scene.lead)}</p>
    </div><aside class="gnn-list"><h3>Trump Patience</h3><strong>${scene.patience}%</strong></aside></div>`,
  };
  return `${shot}${layouts[scene.type]()}<div class="gnn-wipe" aria-hidden="true"></div>`;
}

const AUDIO_GRACE = 3;
const AUDIO_LEAD = 0.36;
const AUDIO_TAIL = 0.32;

export function createBroadcastOverlay() {
  const sound = createBroadcastSfx();
  for (const url of Object.values(stills)) new Image().src = url;

  const dialog = document.createElement('dialog');
  dialog.className = 'gnn';
  dialog.setAttribute('aria-label', 'GNN campaign broadcast');
  dialog.innerHTML = `
    <header class="gnn-header">
      <div class="gnn-brand"><strong>GNN</strong><span>GPU News<br>Network</span></div>
      <div class="gnn-channel"><span data-label></span><span data-day></span></div>
    </header>
    <section class="gnn-stage" data-stage tabindex="-1" aria-label="Broadcast scene"></section>
    <footer class="gnn-controls">
      <div class="gnn-progress" data-progress aria-hidden="true"></div>
      <button type="button" data-audio hidden>Play audio</button>
      <button type="button" data-skip>Skip broadcast <kbd>Esc</kbd></button>
      <button type="button" data-continue hidden>Continue <span aria-hidden="true">→</span></button>
    </footer>
    <div class="gnn-ticker" aria-hidden="true"><span>GNN Wire</span><div><div data-wire></div></div></div>
  `;
  document.body.append(dialog);

  const find = (name) => dialog.querySelector(`[data-${name}]`);
  const stage = find('stage');
  const playAudioButton = find('audio');
  const continueButton = find('continue');
  const skipButton = find('skip');
  let run;

  function finish() {
    if (!run) return;
    sound.stop();
    stopAudio();
    for (const audio of run.preloaded.values()) releaseAudio(audio);
    const done = run.done;
    run = null;
    dialog.close();
    stage.replaceChildren();
    done();
  }

  function stopAudio() {
    if (!run.audio) return;
    releaseAudio(run.audio);
    run.audio = null;
  }

  function releaseAudio(audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }

  function playAudio() {
    const audio = run.audio;
    run.queued = false;
    run.audioFallback = false;
    run.stalled = 0;
    run.lastAudioTime = audio.currentTime;
    if (document.activeElement === playAudioButton) stage.focus({ preventScroll: true });
    playAudioButton.hidden = true;
    audio.play().catch((error) => {
      if (run?.audio !== audio) return;
      run.audioFallback = true;
      if (error.name === 'NotAllowedError') playAudioButton.hidden = false;
    });
  }

  function show(index) {
    stopAudio();
    const scene = run.scenes[index];
    Object.assign(run, { index, scene, elapsed: 0, endHold: 0, stalled: 0, lastAudioTime: 0 });
    dialog.dataset.scene = scene.type;
    sound.play(scene.type);
    find('label').textContent = labels[scene.type];
    stage.innerHTML = renderScene(scene);
    run.caption = stage.querySelector('[data-caption]');
    run.value = stage.querySelector('[data-value]');
    run.meter = stage.querySelector('[data-meter]');
    playAudioButton.hidden = true;
    continueButton.hidden = scene.duration != null;
    skipButton.hidden = scene.duration == null;

    const progress = find('progress');
    const steps = [...progress.children];
    steps.forEach((step, i) => { step.dataset.status = i < index ? 'done' : i === index ? 'current' : ''; });
    run.step = steps[index];
    run.step.style.setProperty('--progress', scene.duration == null ? '100%' : '0%');

    if (scene.duration == null) continueButton.focus({ preventScroll: true });
    else if (!dialog.contains(document.activeElement) || document.activeElement.hidden) stage.focus({ preventScroll: true });

    if (scene.audio) {
      run.audio = run.preloaded.get(scene);
      run.preloaded.delete(scene);
      run.queued = true;
    }
  }

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    finish();
  });
  dialog.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.code !== 'Escape') return;
    event.preventDefault();
    if (!event.repeat) finish();
  });
  playAudioButton.addEventListener('click', playAudio);
  skipButton.addEventListener('click', finish);
  continueButton.addEventListener('click', finish);

  return {
    play(broadcast, done) {
      run = { scenes: broadcast.scenes, done, audio: null, preloaded: new Map() };
      for (const scene of run.scenes) {
        if (scene.audio) run.preloaded.set(scene, new Audio(new URL(`../../assets/audio/${scene.audio}`, import.meta.url)));
      }
      find('day').textContent = `Day ${String(broadcast.dayNumber).padStart(2, '0')}`;
      const ticker = `<span>${broadcast.ticker.map((line) => `<b>${escapeHTML(line)}</b>`).join('')}</span>`;
      find('wire').innerHTML = ticker.repeat(4);
      find('progress').innerHTML = '<i></i>'.repeat(run.scenes.length);
      dialog.showModal();
      stage.focus({ preventScroll: true });
      show(0);
    },

    update(dt) {
      if (!run || run.scene.duration == null) return;
      const { audio, scene } = run;
      run.elapsed += dt;
      let time = run.elapsed;
      let duration = scene.duration;
      if (audio) {
        if (run.queued) {
          if (time < AUDIO_LEAD) return;
          run.elapsed = 0;
          time = 0;
          playAudio();
        }
        const cues = scene.cues ?? [];
        const cueEnd = cues.at(-1)?.[1] ?? 0;
        duration = Math.max(Number.isFinite(audio.duration) ? audio.duration : 0, cueEnd, scene.duration) + AUDIO_TAIL;
        if (audio.ended) {
          run.endHold += dt;
          time = audio.duration + run.endHold;
          duration = audio.duration + AUDIO_TAIL;
        } else if (!run.audioFallback) {
          run.stalled = audio.currentTime === run.lastAudioTime ? run.stalled + dt : 0;
          run.lastAudioTime = audio.currentTime;
          time = audio.currentTime;
          if (run.stalled >= AUDIO_GRACE) {
            audio.pause();
            run.audioFallback = true;
            run.elapsed = time;
          }
        }
        const caption = cues.find(([start, end]) => time >= start && time < end)?.[2] ?? '';
        if (run.caption.textContent !== caption) run.caption.textContent = caption;
        run.caption.hidden = !caption;
      }
      if (run.meter) {
        const t = Math.max(0, Math.min(1, (time - 0.18) / 0.48));
        const level = scene.from + (scene.to - scene.from) * (1 - (1 - t) ** 3);
        run.meter.style.setProperty('--level', `${level}%`);
        const value = String(Math.round(level));
        if (run.value.textContent !== value) run.value.textContent = value;
      }
      run.step.style.setProperty('--progress', `${Math.min(time / duration, 1) * 100}%`);
      if (time >= duration) {
        if (run.index + 1 < run.scenes.length) show(run.index + 1);
        else finish();
      }
    },
  };
}
