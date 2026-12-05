import { formatCash, GPU_TIERS, modelPrice } from '../core/config.js';

const frontCompany = 'Red Dragon Computing';
const shadowLab = 'Shadow Silicon Labs';
const blacklist = [frontCompany, shadowLab, 'Underground AI Systems'];
const university = 'Waterloo Research Lab';
const businessman = { id: 'mysterious-businessman', name: 'Mysterious Businessman', archetype: 'gamer' };
const founder = { id: 'sam-altman', name: 'Sam Altman', archetype: 'researcher', employer: 'OpenAI' };

// Arrival times are minimum seconds on the regular shift clock. "after" counts
// resolved earlier orders, including orders that were denied or walked out.
export const DAYS = [
  {
    id: 'business-as-usual',
    title: 'Business as Usual',
    seconds: 180,
    starCash: [1500, 2400, 3000],
    untimedFirstOrder: false,
    maxLive: 1,
    briefing: 'Build and ship one RTX 5090. Your tutorial buyer is cleared for pickup.',
    intro: 'Follow the station prompts to build your first RTX 5090. You have three minutes to complete the shift.',
    news: `BREAKING NEWS. Investigators found ${frontCompany} buying restricted GPUs from overseas suppliers. Buyer screening begins tomorrow.`,
    announcement: 'Watch out for spies. Some buyers work for blacklisted companies. Check the employer on every order before you approve it.',
    patienceChange: 0,
    customers: [
      {
        at: 0, name: 'Average Gamer', archetype: 'gamer', tier: 'potato', use: 'Playing Minecraft',
        dialogue: 'I need Minecraft to run at 900 FPS.',
      },
    ],
  },
  {
    id: 'blacklist',
    title: 'The Blacklist',
    seconds: 310,
    starCash: [27000, 70000, 85000],
    maxLive: 3,
    blacklist,
    briefing: 'Use the review desk. Deny orders from blacklisted employers.',
    intro: 'Watch out for spies. Review every order and compare the employer to the blacklist. Deny a listed employer; clear everyone else.',
    news: 'BREAKING NEWS. Blacklisted companies are routing their orders through intermediaries with clean paperwork.',
    announcement: 'Watch out for spies using middlemen. Tomorrow, compare both documents and check the final recipient as well as the employer.',
    customers: [
      {
        id: 'ram-altman', name: 'Ram Altman', appearance: 'researcher', at: 0,
        archetype: 'researcher', tier: 'gamer', recipeIntro: 'gamer', employer: 'OpenAI',
        use: 'Training a very talkative model', patience: 180,
        dialogue: 'More RAM. More ambition. One H100, please.',
      },
      {
        id: 'mei-chen', name: 'Mei Chen', at: 25, after: 1, archetype: 'baddie', tier: 'ai', recipeIntro: 'ai',
        employer: university, use: 'University research benchmarks', patience: 200,
        dialogue: 'One B200 for the lab. The paperwork is all there.',
      },
      {
        id: 'alice-huang', name: 'Alice Huang', at: 45, after: 1, archetype: 'baddie', tier: 'potato',
        employer: shadowLab, use: 'Private research', patience: 150,
        dialogue: 'Just a small research order. You can skip the paperwork, right?',
        lesson: 'Check the employer. Shadow Silicon Labs is on the blacklist.',
      },
    ],
  },
  {
    id: 'know-your-customer',
    title: 'Know Your Customer',
    seconds: 435,
    starCash: [43000, 97000, 133000],
    maxLive: 4,
    blacklist,
    crossCheck: true,
    briefing: 'Check the employer and both final recipients against the blacklist. Compare the documents.',
    intro: 'Compare the order to the supporting document. Check both final recipients as well as the employer.',
    victory: 'The line stayed open and the paperwork held up. Corporate has promoted you to more paperwork.',
    defeat: 'The audit found too many missed orders or illegal shipments. Corporate has scheduled a meeting about meetings.',
    customers: [
      {
        at: 1, name: 'University Professor', archetype: 'researcher', tier: 'gamer', employer: university,
        use: 'Academic research', previous: 'Campus IT', project: 'Classroom climate simulations', patience: 150,
        dialogue: 'My students have found a way to make a heat map need more heat.',
      },
      {
        at: 18, name: 'Independent Consultant', archetype: 'gamer', tier: 'ai', employer: 'Horizon Advisory',
        recipient: 'Horizon Advisory', resumeRecipient: frontCompany, use: 'Client model evaluation',
        previous: 'Maple Analytics', project: 'Model evaluation for a retained client', patience: 135, recipeIntro: 'ai',
        dialogue: 'It’s an internal order. The client details are in the supporting document.',
      },
      {
        at: 48, name: 'MrBeast', archetype: 'gamer', tier: 'potato', quantity: 2, employer: 'Beast Industries',
        recipient: 'Giveaway winners', use: 'Giving away gaming PCs', project: 'Two-PC giveaway', patience: 180,
        dialogue: 'I’m giving away gaming PCs. Yes, the winners get to keep the power cords.',
      },
      {
        at: 94, name: 'Broke University Student', archetype: 'gamer', tier: 'potato',
        use: 'Running local LLMs', project: 'A local assistant for study notes', patience: 165,
        dialogue: 'I saved all semester. The GPU gets the desk. I’ll study on the floor.',
      },
      {
        at: 111, name: 'Startup Founder', archetype: 'researcher', tier: 'gamer',
        employer: shadowLab, recipient: 'Prototype Systems', use: 'Training a prototype model',
        previous: 'Sundial Software', project: 'Prototype performance benchmarks', patience: 135,
        dialogue: 'Our product is still in stealth. Our employer is on the form.',
      },
      {
        at: 137, name: 'Elon Musk', archetype: 'researcher', tier: 'ai', employer: 'xAI', use: 'Enterprise model training',
        project: 'Internal inference and training capacity', patience: 165,
        dialogue: 'One B200 for the enterprise lab. It has a perfectly normal address.',
      },
      {
        ...businessman, at: 164, tier: 'gamer', employer: 'Cedar Bridge Research', recipient: 'Cedar Bridge Research',
        resumeRecipient: frontCompany, use: 'Academic research', previous: 'Cedar Bridge Logistics',
        project: 'Research equipment forwarding contract', patience: 135,
        dialogue: 'Remember my academic research? It got a forwarding address.',
      },
      {
        ...founder, at: 190, tier: 'gamer', quantity: 2, use: 'Scaling model training',
        project: 'Internal compute expansion', patience: 185,
        dialogue: 'Remember when I said urgent? Two of that, please.',
      },
    ],
  },
];

export function campaignApplication(customer, day, id) {
  const { name, archetype, tier, use, lesson, dialogue } = customer;
  const employer = customer.employer ?? 'Self-employed';
  const recipient = customer.recipient ?? employer;
  const tierName = GPU_TIERS[tier].name;
  const price = modelPrice(tier, tierName);
  const order = { name, tier, model: tierName, quantity: customer.quantity ?? 1, employer, recipient, use };
  const resume = {
    id, name, archetype, tierName, price, priceText: formatCash(price),
    employer: customer.resumeEmployer ?? employer,
    recipient: customer.resumeRecipient ?? recipient,
    previous: customer.previous ?? 'None listed',
    project: customer.project ?? use,
    use: customer.resumeUse ?? use,
  };
  return { order, resume, lesson, dialogue, verdict: reviewApplication(order, resume, day) };
}

function reviewApplication(order, resume, day) {
  const isListed = (organization) => day.blacklist?.includes(organization);
  let reason;
  if (isListed(order.employer)) reason = `${order.employer} is a blacklisted employer.`;
  else if (day.crossCheck) {
    if (isListed(resume.employer)) reason = `The supporting document lists ${resume.employer} as the employer. It is blacklisted.`;
    else if (isListed(order.recipient)) reason = `${order.recipient} is a blacklisted recipient.`;
    else if (isListed(resume.recipient)) reason = `The supporting document names ${resume.recipient}, a blacklisted recipient.`;
  }
  return { shouldApprove: !reason, kind: reason ? 'rule' : 'legit', reason };
}
