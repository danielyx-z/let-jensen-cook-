import { formatCash, GPU_TIERS, modelPrice } from '../core/config.js';

const frontCompany = 'Red Dragon Computing';
const shadowLab = 'Shadow Silicon Labs';
const blacklist = [frontCompany, shadowLab, 'Underground AI Systems'];
const university = 'Waterloo Research Lab';
const businessman = { id: 'mysterious-businessman', name: 'Mysterious Businessman', archetype: 'gamer' };
const founder = { id: 'sam-altman', name: 'Sam Altman', archetype: 'researcher', employer: 'OpenAI' };
const DEFAULT_STAR_PERCENTAGES = [65, 80, 95];

// Arrival times are minimum seconds on the regular shift clock. "after" counts
// resolved earlier orders, including orders that were denied or walked out.
export const DAYS = [
  {
    id: 'business-as-usual',
    title: 'Business as Usual',
    seconds: 190,
    untimedFirstOrder: true,
    maxLive: 1,
    briefing: 'Build and ship GPUs. Every order is cleared for pickup.',
    intro: 'Follow the station prompts to build your first RTX 5090. The shift clock starts when you ship it.',
    broadcast: {
      headline: 'H100 shipment intercepted',
      lead: `Inspectors seized an H100 bound for ${frontCompany}, a front company based in China.`,
      alternate: {
        headline: 'Investigators uncover H100 plot',
        lead: `Investigators caught a buyer trying to secure an H100 for ${frontCompany}, a front company based in China.`,
        evidence: { status: 'Purchase blocked', source: 'Shipment reconstruction' },
      },
      evidence: {
        title: 'Following the H100',
        status: 'Cargo intercepted',
        source: 'Inspection footage',
        rows: [['Declared buyer', 'Cedar Bridge Research'], ['Final recipient', frontCompany], ['Declared use', 'Academic research']],
      },
      press: {
        headline: 'White House responds',
        audio: 'trump_1.mp3',
        cues: [
          [0.11, 2.23, 'Jensen, what are we doing?'],
          [2.23, 5.13, 'We’re giving away the chips to China.'],
          [5.13, 7.28, 'Big chips, beautiful chips.'],
          [7.28, 10.96, 'From now on, you’re checking who buys them.'],
        ],
      },
    },
    incidentCustomer: businessman.id,
    patienceChange: -20,
    customers: [
      {
        at: 0, name: 'Average Gamer', archetype: 'gamer', tier: 'potato', use: 'Playing Minecraft',
        dialogue: 'I need Minecraft to run at 900 FPS.',
      },
      {
        at: 2, after: 1, name: 'Grandma', archetype: 'gamer', tier: 'potato', use: 'Playing Solitaire', patience: 120,
        dialogue: 'My Solitaire has been running a little slow.',
      },
      {
        ...founder, at: 12, after: 2, tier: 'gamer', use: 'Scaling model training', patience: 120, recipeIntro: 'gamer',
        dialogue: 'We need more compute. It’s urgent.',
      },
      {
        ...businessman, at: 24, after: 3, tier: 'gamer', employer: 'Cedar Bridge Research', use: 'Academic research', patience: 120,
        dialogue: 'Just some academic research. Nothing important.',
      },
    ],
  },
  {
    id: 'blacklist',
    title: 'The Blacklist',
    seconds: 310,
    maxLive: 3,
    blacklist,
    executiveOrder: { title: 'The blacklist takes effect', rules: ['Deny orders from listed employers.'] },
    briefing: 'Use the review desk. Deny orders from blacklisted employers.',
    intro: 'Go to Review and open each order. Check the employer against the blacklist before shipping.',
    broadcast: {
      headline: 'Front companies find a way around the list',
      lead: 'Blacklisted companies are routing GPU orders through intermediaries with clean paperwork.',
      evidence: {
        title: 'The paperwork trail',
        status: 'Recipient concealed',
        source: 'Shipment reconstruction',
        rows: [['Submitted by', 'Unlisted intermediaries'], ['Final recipient', 'Blacklisted companies']],
      },
      press: {
        headline: 'White House tightens screening',
        quote: 'They found a middleman. Tomorrow, find out who actually gets the GPUs.',
      },
    },
    customers: [
      {
        at: 1, name: 'Mark Zuckerberg', archetype: 'researcher', tier: 'gamer', employer: 'Meta', use: 'Testing a model', patience: 135,
        dialogue: 'It’s a very social GPU. It already knows three of my friends.',
      },
      {
        ...businessman, at: 11, tier: 'gamer', employer: frontCompany, use: 'Academic research', patience: 105,
        dialogue: 'Same research. More official letterhead.',
        lesson: `Compare the employer to the blacklist. ${frontCompany} is a match.`,
      },
      {
        at: 28, name: 'PewDiePie', archetype: 'gamer', tier: 'potato', use: 'Running games and local AI', patience: 130,
        dialogue: 'Can it run a local AI and my game at the same time?',
      },
      {
        at: 55, name: 'Dario Amodei', archetype: 'researcher', tier: 'ai', employer: 'Anthropic', use: 'Training Claude', patience: 150, recipeIntro: 'ai',
        dialogue: 'One B200. It’s for a very long conversation.',
      },
      {
        at: 71, name: 'Suspicious Researcher', archetype: 'researcher', tier: 'ai', employer: shadowLab, use: 'Research simulations', patience: 120,
        dialogue: 'I brought a document for the document.',
      },
      {
        at: 95, name: 'Crypto Bro', archetype: 'miner', tier: 'potato', quantity: 2, use: 'Testing mining rigs', patience: 185,
        dialogue: 'Two cards, please. My spreadsheet calls this diversification.',
      },
    ],
  },
  {
    id: 'know-your-customer',
    title: 'Know Your Customer',
    seconds: 435,
    maxLive: 4,
    blacklist,
    crossCheck: true,
    executiveOrder: {
      title: 'Final-recipient checks required',
      rules: ['Keep screening employers against the blacklist.', 'Compare the order with its supporting document.', 'Deny if either document names a blacklisted employer or final recipient.'],
    },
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

export function campaignPassed(results) {
  return results.length === DAYS.length && results.every((result) => result.stars > 0 && !result.illegalShipments);
}

export function revenueGoals(day) {
  const maximum = day.customers.reduce((total, customer, index) => {
    const { order, resume, verdict } = campaignApplication(customer, day, index + 1);
    return verdict.shouldApprove ? total + order.quantity * resume.price : total;
  }, 0);
  // A day can override starPercentages with three ascending percentages.
  const thresholds = (day.starPercentages ?? DEFAULT_STAR_PERCENTAGES)
    .map((percentage) => Math.ceil(maximum * percentage / 100));
  return { maximum, thresholds };
}

export function starsFor(revenue, thresholds) {
  return thresholds.filter((goal) => revenue >= goal).length;
}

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
