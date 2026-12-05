import { GPU_TIERS } from '../core/config.js';

// Authored shifts share the same recipes and kitchen as the original arcade shift.
const frontCompany = 'Red Lantern Computing';
const university = 'Waterloo Research Lab';
const blacklist = [frontCompany, 'Volcano Systems'];

export const DAYS = [
  {
    title: 'Business as Usual', seconds: 110, starCash: [40, 140, 325],
    briefing: 'Build and ship GPUs. Every order is cleared for pickup.',
    news: `${frontCompany}, a front company based in China, acquired a shipment of GeForce RTX 5070 GPUs. Trump orders a buyer blacklist.`,
    patienceChange: -20,
    customers: [
      { at: 1.5, name: 'Mei Chen', archetype: 'gamer', tier: 'potato', use: 'Playing Solitaire', lesson: 'Etch a chip, solder it to a board, add a fan, box it, then ship at Pickup.' },
      { at: 30, name: 'Vivian Lin', archetype: 'researcher', tier: 'gamer', employer: university, use: 'Academic research', lesson: 'For the GeForce RTX 5070, add one VRAM at Solder before attaching the fan.' },
      { at: 62, name: 'Jade Park', archetype: 'researcher', tier: 'ai', model: 'NVIDIA H100', employer: 'Meta', use: 'Training another Llama', lesson: 'For the NVIDIA H100, add two VRAM at Solder and use liquid cooling.' },
    ],
  },
  {
    title: 'The Blacklist', seconds: 120, starCash: [40, 180, 455], blacklist,
    briefing: 'Use the review desk. Deny orders from blacklisted employers.',
    news: 'Listed companies are ordering through intermediaries. Tomorrow, verify the final recipient and cross-check the résumé.',
    customers: [
      { at: 1.5, name: 'Sora Kim', archetype: 'gamer', tier: 'potato', use: 'Running local AI' },
      { at: 12, name: 'Morgan Byte', archetype: 'researcher', tier: 'gamer', employer: frontCompany, use: 'Rendering training footage' },
      { at: 24, name: 'Mia Tran', archetype: 'miner', tier: 'potato', quantity: 4, employer: 'Hash House', use: 'Mining cryptocurrency' },
      { at: 46, name: 'Aria Nguyen', archetype: 'researcher', tier: 'ai', model: 'NVIDIA B200', quantity: 3, employer: 'Anthropic', use: 'Training Claude' },
    ],
  },
  {
    title: 'Know Your Customer', seconds: 150, starCash: [90, 290, 700], blacklist, crossCheck: true,
    briefing: 'Check the employer and final recipient against the blacklist. Match the current employer and intended use on both documents.',
    customers: [
      { at: 1.5, name: 'Vivian Lin', archetype: 'researcher', tier: 'gamer', quantity: 2, employer: university, use: 'Academic research', previous: 'Campus IT' },
      { at: 13, name: 'Game Developer', archetype: 'gamer', tier: 'potato', quantity: 2, employer: 'Pixel Mill', recipient: 'Weekend Games', use: 'Rendering and development', previous: 'Volcano Systems' },
      { at: 27, name: 'Casey Parcel', archetype: 'scalper', tier: 'gamer', employer: 'Express Parts', recipient: frontCompany, use: 'Academic research', previous: 'Box Office Supply' },
      { at: 41, name: 'Riley Render', archetype: 'gamer', tier: 'potato', employer: 'Frame Forge', use: 'Video editing', resumeUse: 'Reselling unopened cards', previous: 'Student Film Club' },
      { at: 58, name: 'Serena Lee', archetype: 'researcher', tier: 'ai', model: 'NVIDIA B200', quantity: 5, employer: 'OpenAI', use: 'Training AI models', previous: 'Startup accelerator', patience: 145 },
    ],
  },
];

export function campaignApplication(customer, day, id) {
  const { name, archetype, tier, use, lesson } = customer;
  const employer = customer.employer ?? 'Self-employed';
  const order = { tier, quantity: customer.quantity ?? 1, employer, recipient: customer.recipient ?? employer, use };
  const resume = {
    id, name, archetype, tierName: customer.model ?? GPU_TIERS[tier].name, employer: customer.resumeEmployer ?? employer,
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
