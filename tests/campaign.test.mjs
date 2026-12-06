import assert from 'node:assert/strict';
import test from 'node:test';
import { campaignApplication, campaignPassed, DAYS, revenueGoals, starsFor } from '../src/customers/campaign.js';

const expected = [
  [
    ['Nina Park', 'RTX 5090', 1, true],
  ],
  [
    ['Ram Altman', 'H100', 1, true],
    ['Alice Huang', 'RTX 5090', 1, false],
    ['Mei Chen', 'B200', 1, true],
  ],
  [
    ['University Professor', 'H100', 1, true],
    ['Independent Consultant', 'B200', 1, false],
    ['MrBeast', 'RTX 5090', 2, true],
    ['Broke University Student', 'RTX 5090', 1, true],
    ['Startup Founder', 'H100', 1, false],
    ['Elon Musk', 'B200', 1, true],
    ['Mysterious Businessman', 'H100', 1, false],
    ['Sam Altman', 'H100', 2, true],
  ],
];

test('the authored campaign has fixed buyers, shipments and screening outcomes', () => {
  const orders = DAYS.map((day) => day.customers.map((customer, index) => {
    const { order, verdict } = campaignApplication(customer, day, index + 1);
    return [order.name, order.model, order.quantity, verdict.shouldApprove];
  }));
  assert.deepEqual(orders, expected);
});

test('the tutorial lasts three minutes and new recipes precede their first orders', () => {
  const [practice, screening, comparison] = DAYS;
  assert.equal(practice.untimedFirstOrder, false);
  assert.equal(practice.seconds, 180);
  assert.equal(practice.tutorial, true);
  assert(DAYS.slice(1).every(day => !day.tutorial));
  assert.equal(practice.maxLive, 1);
  assert.equal(practice.customers.length, 1);
  assert.equal(practice.customers[0].archetype, 'baddie');
  assert.equal(practice.customers[0].portrait, 'baddie-brown-waves-hand');
  assert.equal(screening.customers.find(customer => customer.id === 'alice-huang').portrait, 'baddie-red-floral');
  assert.equal(practice.customers[0].appearance, undefined);
  assert.equal(campaignApplication(practice.customers[0], practice, 1).order.quantity, 1);
  assert.equal(screening.customers.find((customer) => customer.tier === 'gamer').recipeIntro, 'gamer');
  assert.equal(screening.customers.find((customer) => customer.tier === 'ai').recipeIntro, 'ai');
  assert.equal(comparison.customers.find((customer) => customer.tier === 'ai').recipeIntro, 'ai');
});

test('Day 1 buyers arrive five then three seconds apart without an order completion gate', () => {
  const day = DAYS[1];
  assert.equal(day.maxLive, 3);
  assert.deepEqual(day.customers.map(customer => customer.at), [0, 5, 8]);
  assert(day.customers.every(customer => (customer.after ?? 0) === 0));
  assert.equal(day.customers.find(customer => customer.tier === 'ai').inlineRecipeIntro, true);
});

test('recipient screening uses both documents and retains the employer restriction', () => {
  const [, screening, comparison] = DAYS;
  const consultant = comparison.customers[1];
  assert.equal(campaignApplication(consultant, screening, 1).verdict.shouldApprove, true);
  assert.match(campaignApplication(consultant, comparison, 1).verdict.reason, /Red Dragon Computing/);

  const legitimate = { ...consultant, resumeRecipient: consultant.recipient };
  assert.equal(campaignApplication(legitimate, comparison, 1).verdict.shouldApprove, true);
  const unlistedRecipient = { ...legitimate, resumeRecipient: 'Maple Analytics' };
  assert.equal(campaignApplication(unlistedRecipient, comparison, 1).verdict.shouldApprove, true);
  const blocked = { ...legitimate, employer: 'Shadow Silicon Labs' };
  assert.match(campaignApplication(blocked, comparison, 1).verdict.reason, /Shadow Silicon Labs/);
});

test('daily revenue goals use the price and quantity of every eligible scripted order', () => {
  assert.deepEqual(DAYS.map(revenueGoals), [
    { maximum: 3000, thresholds: [1500, 2400, 3000] },
    { maximum: 70000, thresholds: [45500, 56000, 66500] },
    { maximum: 133000, thresholds: [86450, 106400, 126350] },
  ]);
  const [firstDay, secondDay] = DAYS;
  const withoutRestrictions = { ...secondDay, blacklist: undefined };
  assert.equal(revenueGoals(withoutRestrictions).maximum, 73000);
  const custom = { ...firstDay, starPercentages: [50, 75, 100] };
  assert.deepEqual(revenueGoals(custom), { maximum: 3000, thresholds: [1500, 2250, 3000] });
});

test('each threshold awards its star at the exact revenue target', () => {
  for (const day of DAYS) {
    const { maximum, thresholds } = revenueGoals(day);
    thresholds.forEach((threshold, index) => {
      assert.equal(starsFor(threshold - 1, thresholds), index);
      assert.equal(starsFor(threshold, thresholds), index + 1);
    });
    assert.equal(starsFor(maximum, thresholds), 3);
  }
});

test('the final audit still requires a passed rating for every day and no illegal shipments', () => {
  const passed = DAYS.map(() => ({ stars: 1, illegalShipments: 0 }));
  assert.equal(campaignPassed(passed), true);
  assert.equal(campaignPassed(passed.slice(1)), false);
  assert.equal(campaignPassed([{ stars: 0, illegalShipments: 0 }, ...passed.slice(1)]), false);
  assert.equal(campaignPassed([{ stars: 3, illegalShipments: 1 }, ...passed.slice(1)]), false);
});
