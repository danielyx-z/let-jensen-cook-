import assert from 'node:assert/strict';
import test from 'node:test';
import { campaignApplication, DAYS } from '../src/customers/campaign.js';

const expected = [
  [
    ['Average Gamer', 'RTX 5090', 1, true],
    ['Grandma', 'RTX 5090', 1, true],
    ['Sam Altman', 'H100', 1, true],
    ['Mysterious Businessman', 'H100', 1, true],
  ],
  [
    ['Mark Zuckerberg', 'H100', 1, true],
    ['Mysterious Businessman', 'H100', 1, false],
    ['PewDiePie', 'RTX 5090', 1, true],
    ['Dario Amodei', 'B200', 1, true],
    ['Suspicious Researcher', 'B200', 1, false],
    ['Crypto Bro', 'RTX 5090', 2, true],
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
  assert.equal(practice.maxLive, 1);
  assert.deepEqual(practice.customers.slice(1).map((customer) => customer.after), [1, 2, 3]);
  assert.equal(practice.customers.find((customer) => customer.tier === 'gamer').recipeIntro, 'gamer');
  assert.equal(screening.customers.find((customer) => customer.tier === 'ai').recipeIntro, 'ai');
  assert.equal(comparison.customers.find((customer) => customer.tier === 'ai').recipeIntro, 'ai');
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
