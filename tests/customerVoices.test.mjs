import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import manifest from '../assets/audio/customers/manifest.js';
import { DAYS } from '../src/customers/campaign.js';
import { createBus } from '../src/core/bus.js';
import { installCustomerVoices } from '../src/ui/customerVoices.js';

test('every campaign arrival has a matching prerendered MP3', () => {
  assert.deepEqual(manifest.lines.map(line => line.text), DAYS.flatMap(day => day.customers.map(customer => customer.dialogue)));
  for (const line of manifest.lines) {
    const bytes = readFileSync(new URL(`../assets/audio/customers/${line.file}`, import.meta.url));
    assert(bytes.length > 1000, `${line.file} contains audio`);
    assert(line.duration > 0);
  }
});

test('arrival voices play once, queue without overlap and clear on broadcasts and retries', async () => {
  const originalAudio = globalThis.Audio;
  const media = [];
  globalThis.Audio = class extends EventTarget {
    constructor(src) { super(); this.src = src; this.paused = true; media.push(this); }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
    finish() { this.pause(); this.dispatchEvent(new Event('ended')); }
  };
  try {
    const bus = createBus(), state = { phase: 'intro' };
    installCustomerVoices({ bus, state });
    const ram = { dialogue: DAYS[1].customers[0].dialogue };
    const alice = { dialogue: DAYS[1].customers[1].dialogue };
    const mei = { dialogue: DAYS[1].customers[2].dialogue };
    const playing = () => media.filter(clip => !clip.paused);
    bus.emit('intro:order', ram);
    state.phase = 'playing';
    bus.emit('customer:arrived', { customer: ram });
    bus.emit('customer:arrived', { customer: alice });
    bus.emit('customer:arrived', { customer: mei });
    assert.equal(playing().length, 1);
    assert(playing()[0].src.endsWith('day-1-1.mp3'));
    playing()[0].finish();
    assert.equal(playing().length, 1);
    assert(playing()[0].src.endsWith('day-1-2.mp3'));
    state.phase = 'broadcast';
    bus.emit('broadcast:start');
    assert.equal(playing().length, 0);
    // A new shift cancels the pending Mei line and allows a fresh Ram arrival.
    state.phase = 'intro';
    bus.emit('shift:start');
    bus.emit('intro:order', ram);
    assert.equal(playing().length, 1);
    assert(playing()[0].src.endsWith('day-1-1.mp3'));
    playing()[0].finish();
    assert.equal(playing().length, 0);
    await Promise.resolve();
  } finally {
    globalThis.Audio = originalAudio;
  }
});
