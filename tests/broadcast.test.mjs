import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import test from 'node:test';
import { DAYS } from '../src/customers/campaign.js';
import { createBroadcast } from '../src/customers/broadcast.js';

const report = (index, overrides = {}) => createBroadcast({
  day: DAYS[index], nextDay: DAYS[index + 1], dayNumber: index,
  results: DAYS.slice(0, index + 1).map(() => ({ stars: 1, illegalShipments: 0, incidentFulfilled: true })),
  patienceBefore: 80, patienceAfter: 80, ...overrides,
});

test('the China headline cuts straight to the timed press briefing', async () => {
  const broadcast = report(0, { patienceBefore: 100 });
  assert.deepEqual(broadcast.scenes.map(({ type }) => type),
    ['anchor', 'press', 'patience']);
  const [anchor, press, patience] = broadcast.scenes;
  assert.match(anchor.headline, /China intercepted/i);
  assert.equal(press.audio, 'voice/day-bad.mp3');
  assert.equal(anchor.duration, 1.8);
  assert.equal(press.duration, 6.272);
  await access(new URL(`../assets/audio/${press.audio}`, import.meta.url));
  assert.ok(press.cues.length > 0);
  assert.ok(press.cues.every(([start, end, text], i) =>
    text && start >= (press.cues[i - 1]?.[1] ?? 0) && end > start));
  assert.deepEqual([patience.from, patience.to], [100, 80]);
  assert.equal(broadcast.scenes.some(scene => scene.type === 'order'), false);
});

test('unfulfilled shipments show the attempted purchase and campaign days announce their own policy', () => {
  const day = { ...DAYS[1], broadcast: { ...DAYS[1].broadcast, alternate: { evidence: { status: 'Purchase blocked' } } } };
  const attempted = report(1, { day, results: [{ incidentFulfilled: false }] });
  assert.equal(attempted.scenes.find(({ type }) => type === 'evidence').status, 'Purchase blocked');
  const dayTwo = report(1);
  assert.equal(dayTwo.scenes.some(({ type }) => type === 'patience'), false);
  assert.deepEqual(dayTwo.scenes.at(-1).rules, DAYS[2].executiveOrder.rules);
  assert.equal(dayTwo.scenes.at(-1).day, 2);
});

test('the final day ends on the campaign audit', () => {
  assert.equal(report(2).scenes.at(-1).headline, 'Factory clears final audit');
  const failedAudit = report(2, { results: [
    { stars: 2, illegalShipments: 0 }, { stars: 1, illegalShipments: 1 }, { stars: 3, illegalShipments: 0 },
  ] });
  assert.equal(failedAudit.scenes.at(-1).headline, 'Factory fails final audit');
  assert.equal(failedAudit.scenes.at(-1).type, 'audit');
});

test('successful later days restore the good Jensen line and shorten non-speech scenes', () => {
  const broadcast = report(1);
  const press = broadcast.scenes.find(scene => scene.type === 'press');
  assert.equal(press.audio, 'voice/day-good.mp3');
  assert.equal(press.duration, 4.352);
  assert(broadcast.scenes.filter(scene => scene.type !== 'press' && scene.duration != null).every(scene => scene.duration <= 2));
  const bad = report(1, { results: [{ stars: 1, illegalShipments: 1 }] });
  assert.equal(bad.scenes.find(scene => scene.type === 'press').audio, 'voice/day-bad.mp3');
});
