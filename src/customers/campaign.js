import { formatCash, GPU_TIERS, modelPrice } from '../core/config.js';

// Authored shifts share the same recipes and kitchen as the original arcade shift.
const frontCompany = 'Red Lantern Computing';
const university = 'Waterloo Research Lab';
const blacklist = [frontCompany, 'Volcano Systems'];

export const DAYS = [
  {
    title: 'Business as Usual', seconds: 110, starCash: [3000, 27000, 30000],
    briefing: 'Build and ship GPUs. Every order is cleared for pickup.',
    news: `${frontCompany}, a front company based in China, acquired a shipment of ${GPU_TIERS.gamer.name} cards. Trump orders a buyer blacklist.`,
    patienceChange: -20,
    customers: [
      { at: 1.5, name: 'Mei Chen', archetype: 'gamer', tier: 'potato', use: 'Playing Solitaire' },
      { at: 30, name: 'Vivian Lin', archetype: 'researcher', tier: 'gamer', employer: university, use: 'Academic research', lesson: 'Solder 1 VRAM before fitting the H100 fan.' },
    ],
  },
  {
    title: 'The Blacklist', seconds: 120, starCash: [3000, 15000, 65000], blacklist,
    briefing: 'Use the review desk. Deny orders from blacklisted employers.',
    news: 'Listed companies are ordering through intermediaries. Tomorrow, verify the final recipient and cross-check the résumé.',
    customers: [
      { at: 1.5, name: 'Sora Kim', archetype: 'gamer', tier: 'potato', use: 'Running local AI' },
      { at: 12, name: 'Morgan Byte', archetype: 'researcher', tier: 'gamer', employer: frontCompany, use: 'Rendering training footage' },
      { at: 24, name: 'Mia Tran', archetype: 'miner', tier: 'potato', quantity: 4, employer: 'Hash House', use: 'Mining cryptocurrency' },
      { at: 46, name: 'Aria Nguyen', archetype: 'researcher', tier: 'ai', quantity: 3, employer: 'Anthropic', use: 'Training Claude', lesson: 'Solder 2 VRAM before fitting the B200 liquid cooler.' },
    ],
  },
  {
    title: 'Know Your Customer', seconds: 150, starCash: [27000, 54000, 90000], blacklist, crossCheck: true,
    briefing: 'Check the employer and final recipient against the blacklist. Match the current employer and intended use on both documents.',
    customers: [
      { at: 1.5, name: 'Vivian Lin', archetype: 'researcher', tier: 'gamer', quantity: 2, employer: university, use: 'Academic research', previous: 'Campus IT' },
      { at: 13, name: 'Game Developer', archetype: 'gamer', tier: 'potato', quantity: 2, employer: 'Pixel Mill', recipient: 'Weekend Games', use: 'Rendering and development', previous: 'Volcano Systems' },
      { at: 27, name: 'Casey Parcel', archetype: 'scalper', tier: 'gamer', employer: 'Express Parts', recipient: frontCompany, use: 'Academic research', previous: 'Box Office Supply' },
      { at: 41, name: 'Riley Render', archetype: 'gamer', tier: 'potato', employer: 'Frame Forge', use: 'Video editing', resumeUse: 'Reselling unopened cards', previous: 'Student Film Club' },
      { at: 58, name: 'Serena Lee', archetype: 'researcher', tier: 'ai', quantity: 5, employer: 'OpenAI', use: 'Training AI models', previous: 'Startup accelerator', patience: 145 },
    ],
  },
];

export function campaignApplication(customer, day, id) {
  const { name, archetype, tier, use, lesson } = customer;
  const employer = customer.employer ?? 'Self-employed';
  const order = { tier, quantity: customer.quantity ?? 1, employer, recipient: customer.recipient ?? employer, use };
  const tierName = customer.model ?? GPU_TIERS[tier].name;
  const price = modelPrice(tier, tierName);
  const resume = {
    id, name, archetype, tierName, price, priceText: formatCash(price), employer: customer.resumeEmployer ?? employer,
    previous: customer.previous ?? 'None listed', use: customer.resumeUse ?? use,
  };
  return { order, resume, lesson, verdict: reviewApplication(order, resume, day) };
}

function reviewApplication(order, resume, day) {
  let reason;
  if (day.blacklist?.includes(order.employer)) reason = `${order.employer} is a blacklisted employer.`;
  else if (day.crossCheck) {
    if (day.blacklist.includes(order.recipient)) reason = `${order.recipient} is a blacklisted recipient.`;
    else if (order.employer !== resume.employer) reason = 'The current employers on the two documents differ.';
    else if (order.use !== resume.use) reason = 'The intended uses on the two documents differ.';
  }
  return { shouldApprove: !reason, kind: reason ? 'rule' : 'legit', reason };
}
