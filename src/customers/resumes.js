// LANE 2: resume + rule-card generator ("spy or not").
//
//   pickRule(shift, rand, prevId?) -> rule        per-shift rule card
//   generateResume(rand, rule, id) -> resume      seeded, use rng() from gfx.js
//   judge(resume, rule) -> { shouldApprove, reason, kind }
//
// Legit archetypes: baddie, gamer, researcher (+ miner when the rule allows it).
// Bad actors: scalper, villain, and miner when the rule card bans miners. Bad actors
// borrow most of their resume from a legit archetype (their disguise) but carry
// 2 readable, funny TELLS in random fields. All names, brands and GPUs are made up.
import { GPU_MODELS, GPU_TIERS } from '../core/config.js';

// ---------------------------------------------------------------- rule cards
export const RULES = {
  noMiners: {
    id: 'noMiners', title: 'NO CRYPTO MINERS', bansMiners: true,
    text: 'Corporate says mining melts the neighborhood. No miners, even the polite ones.',
  },
  aiLab: {
    id: 'aiLab', title: 'HIGH-END GPU ORDERS NEED A REAL LAB',
    text: 'Only buyers who work in a research lab can order a dual-VRAM liquid-cooled build.',
  },
  budget: {
    id: 'budget', title: 'BUDGET MUST COVER THE CARD',
    text: 'If their budget is under the card price, it is a no. Even if they say please.',
  },
  references: {
    id: 'references', title: 'REFERENCES REQUIRED',
    text: 'No references, no card. Corporate loves paperwork.',
  },
  minersWelcome: {
    id: 'minersWelcome', title: 'MINER APPRECIATION DAY',
    text: 'Crypto miners are welcome today. Hard hats optional.',
  },
};
export const RULE_FOOTER = 'Always deny scalpers and villains.';

/** Shift 1 teaches the classic rule; later shifts rotate (never the same twice in a row). */
export function pickRule(shift, rand, prevId = null, forceId = null) {
  if (forceId && RULES[forceId]) return RULES[forceId];
  if (shift <= 1) return RULES.noMiners;
  const ids = Object.keys(RULES).filter((id) => id !== prevId);
  return RULES[rand.pick(ids)];
}

// ---------------------------------------------------------------- copy pools
const FIRST = ['Aaliyah', 'Brianna', 'Destiny', 'Jada', 'Kiara', 'Nia', 'Imani', 'Zaria', 'Mia', 'Sofia', 'Valentina',
  'Priya', 'Mei', 'Yuki', 'Amara', 'Chloe', 'Tasha', 'Monique', 'Jasmine', 'Luz', 'Dani', 'Rosa', 'Keisha', 'Hana',
  'Marcus', 'Devon', 'Andre', 'Kenji', 'Mateo', 'Omar', 'Theo', 'Jamal', 'Luca', 'Ravi', 'Tobi', 'Felix', 'Wes', 'Sam',
  'Alex', 'Jordan', 'Riley', 'Quinn', 'Remy', 'Kai'];
const LAST = ['Rivera', 'Johnson', 'Okafor', 'Nguyen', 'Patel', 'Kim', 'Santos', 'Moreau', 'Haddad', 'Brooks', 'Diaz',
  'Tanaka', 'Mensah', 'Ortiz', 'Clarke', 'Novak', 'Reyes', 'Lindqvist', 'Abara', 'Castillo', 'Park', 'Fontaine',
  'Bello', 'Sharma', 'Kowalski', 'Achebe', 'Lopez', 'Hart', 'Mbeki', 'Silva'];

const LEGIT_BUDGET_NOTES = ['(saved up!)', '(birthday money)', '(I made a spreadsheet)', '(business expense, babe)',
  '(card + a little extra for the tip)', '(paid on time, every time)', '(sold my old bike)', '(cash, exact change)',
  '(three months of tips)', '(my grant allows it, I checked twice)'];

const POOLS = {
  baddie: {
    jobs: ['Nail Tech & Small Business Owner', 'Fashion Student', 'Lifestyle Content Creator',
      'Real Estate Agent (top seller, ask me)', 'Hair Stylist', 'DJ (weekends) / Barista (weekdays)', 'Makeup Artist',
      'Boutique Owner', 'Dance Instructor', 'Marketing Manager', 'Wedding Photographer', 'Sneaker Store Manager'],
    uses: ['Editing my 4K get-ready-with-me videos', "Rendering my brand's spring lookbook",
      'Streaming makeup tutorials without the lag', 'Video calls where my edges look CRISP',
      'Cozy farm games after work. Do not judge me.', 'Color grading my photo shoots',
      "Editing my dance team's recital video", 'My laptop sounds like a jet engine. Replacing it.',
      'Designing nail art in 3D before I paint it'],
    aiUses: ['I want the biggest one. For vibes.', 'AI selfies of my dog in different decades',
      'My business coach said "invest in AI". So.', 'It matches my bag.'],
    refs: ['My manager, Tasha (she is lovely)', 'My regular clients (all 5 stars)', 'My bestie Jade, who built her own PC',
      'My old boss at the salon', 'Professor Lin, Fashion Merchandising', 'My mom (she insisted)',
      'The landlord. I pay early.'],
    facts: ['I can do a full set of nails in 40 minutes', 'My lashes have their own skincare routine',
      'I own 31 pairs of sneakers and wear 4 of them', 'I have never lost a game of UNO',
      'I can parallel park in one try', 'My cat has more followers than me',
      'I name all my plants after rappers', 'My phone is at 100% at all times. Discipline.',
      'I have a playlist for every mood, including "waiting in line"'],
  },
  gamer: {
    jobs: ['Esports Coach', 'Pizza Delivery (nights)', 'Speedrunner (part-time)', 'Community College Student',
      'Game Tester', 'Streamer (11 followers, growing)', 'IT Help Desk', 'Barista with a gaming setup',
      'Retired Grandpa, Online Legend', 'Middle School Art Teacher'],
    uses: ['Finally running Space Farm 4 at 144 fps', 'Streaming my speedruns', 'Raiding with my guild without lag',
      'Modding a racing game until it looks real', 'Beating my little brother in 4K',
      'VR. I want to feel the dragons.', 'Replacing a card from 2014. It is tired.'],
    aiUses: ['Max settings. ALL the settings.', 'Running 9 games at once, just to see',
      'My guild said get the biggest one or do not come back'],
    refs: ['My guild leader, xX_Dave_Xx', 'My duo partner (never met, total trust)',
      'My shift manager at PizzaPlanet', 'My little brother (reluctantly)', 'My Discord mod team',
      'My old coach, Ms. Ruiz'],
    facts: ['I once played 9 hours to get a hat', 'I can name every boss in Moon Knight Saga',
      'My keyboard has more RGB than my house', 'I have a lucky chair', 'My K/D ratio is classified',
      'I touched grass last Tuesday. It was fine.', 'I can beat the first level of anything blindfolded'],
  },
  researcher: {
    lab: true,
    jobs: ['Postdoc, Hilltop Protein Lab', 'Lab Tech, Riverside Climate Lab', 'Grad Student, Brainwave Lab (pls)',
      'PI, Coral Reef Genomics Lab', 'Data Scientist, City Hospital Research Lab', 'Robotics Lab Manager, Tech U',
      'Research Engineer, Weather Lab', 'Lab Coordinator, Bee Health Lab'],
    uses: ['Training a model to spot sick coral', 'Folding proteins faster than my grant runs out',
      'Simulating rain for the whole county', 'Teaching a robot dog to sit', 'Spotting tumors in scans earlier',
      'Translating whale songs (it is going well)', 'Counting bees from drone video'],
    aiUses: null,
    refs: ['Dr. Okafor, Lab Director', 'My thesis committee (all 4 of them)', 'Tech U research office',
      "The lab's very serious grant officer", 'Dr. Patel, my advisor (signed in triplicate)'],
    facts: ['I have named every lab mouse. They are all Kevin.', 'I have worn the same goggles for 6 years',
      'I once fixed a microscope with gum', "My mug says 'Trust me, I'm a p-value'",
      'I can recite the periodic table backward', 'I knit while my code compiles',
      'I have 47 tabs of papers open and I will read them all'],
  },
  miner: {
    jobs: ['Crypto Miner', 'Blockchain Enthusiast (full-time)', 'Coin Farmer', 'Digital Gold Prospector'],
    uses: ['Mining CoinyCoin in my garage', '"Math". The kind that makes money.', 'Hashing 24/7. The fans sing to me.',
      'Mining. I wear the hard hat for morale.'],
    aiUses: null,
    refs: ['My mining pool (we are very close)', 'SatoshiNakamoron (anonymous)', 'My electricity company (they love me)'],
    facts: ['My garage is 45°C all year', 'My electric bill has its own zip code', 'I wear a hard hat to bed. Just in case.',
      'I explain blockchain at every party. I go to fewer parties now.'],
  },
};

// Bad-actor tells, by field. Each bad actor shows 2 of these; the rest of the resume is disguise.
const TELLS = {
  scalper: {
    name: ['Flip McFlipperson', 'Rhys Eller', 'Marky Upp', 'Bot Botson', 'Rex Ale'],
    job: ['Professional Line Stander', 'Reseller (Entrepreneur)', '"Collector" of things in boxes',
      'Founder, FlipCo (it is just me)'],
    use: ['Personal use. Very personal. x40.', 'Keeping it sealed in the box forever (for value)',
      'Gaming, probably. Or selling. Mostly selling.', 'Gifts for my 40 nephews (all named Kevin)'],
    budget: ['(cash, in a duffel bag)', '(per card, I will take 50)', '(will pay "whatever it takes")',
      '(I can go higher. Much higher.)'],
    references: ['My other 40 accounts', 'Me (from a different email)', 'ScalperBot9000 (a real person)',
      'Shirley, my bot. I mean my aunt.'],
    funFact: ['I have never opened a box in my life', 'I resell concert tickets, sneakers and now this',
      'My garage has 300 GPUs and zero computers', 'I have 12 browser tabs open per hand',
      'I bought every toaster in town once. Prices went up. Nice.'],
  },
  villain: {
    name: ['Baron von Overclock', 'Count Gpula', 'Dr. Vex Malvolio', 'Lady Nightshade', 'Mister Sinister-ish'],
    job: ['Evil Genius (freelance)', 'CEO, Doom Industries', 'Henchperson Manager', 'Volcano Landlord',
      'Lab Director (the lab is inside a volcano)'],
    use: ['Powering the doom laser (for science)', 'Training an AI to take over... the cafeteria menu',
      'Mind control (of my houseplants, for now)', 'World domination, light gaming on weekends'],
    budget: ['(pinky to lips)', '(muahaha)', '(stolen fair and square)'],
    references: ['Dr. Nefarious (my cat, also a doctor)', 'My army of 400 clones', 'The Council of Shadows (they will deny it)',
      'Minion #212 (sworn to say nice things)'],
    funFact: ['I own a volcano with excellent wifi', 'I laugh "mwahaha" in my sleep', 'My pet shark is named Gerald',
      'I have a monocle for every mood', 'I once tried to steal the moon. Long story.'],
  },
  miner: {
    name: ['Hash Brown', 'Minerva Blockley', 'Rocky Digsworth', 'Coinrad Hashley'],
    job: ['Digital Gold Prospector', 'Blockchain Enthusiast (full-time)', 'Coin Farmer'],
    use: ['"Math". The kind that makes money.', 'Hashing... I mean, homework', 'Running 24/7 in a garage for "research"'],
    budget: ['(payable in CoinyCoin)', '(I will pay you in a coin you have never heard of)'],
    references: ['My mining pool (we are very close)', 'SatoshiNakamoron (anonymous)', 'My electricity company (they love me)'],
    funFact: ['My garage is 45°C all year', 'My electric bill has its own zip code', 'I wear a hard hat to bed. Just in case.'],
  },
};

const NO_REFS = ['None. I am very independent.', "Haven't got any, I'm new in town!", 'N/A (my phone died)',
  'References? Like... in a movie?'];
const BROKE_NOTES = ['(it is what I have, please)', '(+ a coupon for free fries)', '(can I pay the rest next week?)',
  '(and a really nice smile)'];

const DISGUISE_CLUES = ['sunglasses', 'trench', 'cashbag', 'moustache', 'pockets'];

// ---------------------------------------------------------------- generator
function weighted(rand, table) {
  let total = 0;
  for (const k in table) total += table[k];
  let r = rand() * total;
  for (const k in table) { r -= table[k]; if (r <= 0) return k; }
  return Object.keys(table)[0];
}

const TIER_ODDS = {
  baddie: { potato: 0.35, gamer: 0.45, ai: 0.2 },
  gamer: { potato: 0.15, gamer: 0.65, ai: 0.2 },
  researcher: { potato: 0.05, gamer: 0.2, ai: 0.75 },
  scalper: { gamer: 0.5, ai: 0.5 },
  villain: { gamer: 0.25, ai: 0.75 },
  miner: { gamer: 0.45, ai: 0.55 },
};

function archetypeOdds(rule) {
  const t = { baddie: 0.36, gamer: 0.2, researcher: 0.14, scalper: 0.14, villain: 0.08, miner: 0.08 };
  if (rule.bansMiners) { t.miner = 0.13; t.baddie = 0.31; }
  if (rule.id === 'minersWelcome') t.miner = 0.12;
  if (rule.id === 'aiLab') { t.researcher = 0.18; t.baddie = 0.32; }
  return t;
}

export const isBadArchetype = (a, rule) => a === 'scalper' || a === 'villain' || (a === 'miner' && !!rule.bansMiners);

const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);

/** Build one resume. `rand` is an rng() from gfx.js; same seed + rule = same resume. */
export function generateResume(rand, rule, id = 0) {
  const archetype = weighted(rand, archetypeOdds(rule));
  const bad = isBadArchetype(archetype, rule);
  // bad actors dress their resume up as a legit archetype
  const looksLike = bad
    ? (archetype === 'villain' ? rand.pick(['researcher', 'researcher', 'baddie', 'gamer']) : rand.pick(['baddie', 'baddie', 'gamer', 'researcher']))
    : archetype;
  const pool = POOLS[looksLike];

  let tierOdds = TIER_ODDS[archetype];
  if (rule.id === 'aiLab' && (archetype === 'baddie' || archetype === 'gamer')) tierOdds = { potato: 0.25, gamer: 0.47, ai: 0.28 };
  const tier = weighted(rand, tierOdds);
  const price = GPU_TIERS[tier].pay;

  const r = {
    id, seed: rand.seed, archetype, looksLike, bad, tier, price,
    tierName: rand.pick(GPU_MODELS[tier]),
    name: `${rand.pick(FIRST)} ${rand.pick(LAST)}`,
    job: rand.pick(pool.jobs),
    use: tier === 'ai' && pool.aiUses && !pool.lab ? rand.pick(pool.aiUses) : rand.pick(pool.uses),
    budget: round5(price * rand.range(1.05, 2.2)),
    budgetNote: rand.pick(LEGIT_BUDGET_NOTES),
    references: rand.pick(pool.refs),
    funFact: rand.pick(pool.facts),
    hasLab: !!pool.lab,
    hasReference: true,
    tells: [],   // [{ field, text }] the clues for bad actors
    trap: null,  // which rule a legit customer breaks, if any
    disguise: null,
  };

  if (bad) {
    const T = TELLS[archetype];
    const fields = Object.keys(T);
    const chosen = new Set();
    // scalpers usually give themselves away with money; still random enough to read the whole page
    if (archetype === 'scalper' && rand() < 0.5) chosen.add('budget');
    while (chosen.size < 2) chosen.add(rand.pick(fields));
    for (const f of chosen) {
      const text = rand.pick(T[f]);
      if (f === 'budget') {
        if (archetype === 'scalper') r.budget = round5(price * rand.range(18, 60));
        else if (archetype === 'villain') r.budget = 1000000;
        r.budgetNote = text;
        r.tells.push({ field: 'budget', text: `${money(r.budget)} ${text}` });
      } else {
        r[f] = text;
        r.tells.push({ field: f, text });
      }
    }
    r.disguise = rand.pick(DISGUISE_CLUES);
    if (archetype === 'villain' && /Lab Director/.test(r.job)) r.hasLab = false; // volcano labs do not count
  } else {
    // legit customers who break today's rule (the honest trap)
    if (rule.id === 'budget' && rand() < 0.2) {
      r.budget = round5(price * rand.range(0.45, 0.85));
      r.budgetNote = rand.pick(BROKE_NOTES);
      r.trap = 'budget';
    } else if (rule.id === 'references' && rand() < 0.2) {
      r.references = rand.pick(NO_REFS);
      r.hasReference = false;
      r.trap = 'references';
    } else if (rule.id === 'aiLab' && tier === 'ai' && !r.hasLab) {
      r.trap = 'aiLab';
    } else if (rule.id !== 'budget' && rand() < 0.08) {
      // harmless red herring: small budget on a day nobody cares
      r.budget = round5(price * rand.range(0.7, 0.95));
      r.budgetNote = rand.pick(BROKE_NOTES);
    }
  }
  r.budgetText = `${money(r.budget)} ${r.budgetNote}`;
  r.priceText = money(price);
  return r;
}

const KIND_LINES = {
  scalper: ['Scalper! That card would be on AuctionBay at 10x by lunch.', 'Scalper! Those "40 nephews" were bots.'],
  villain: ['Villain! That card was going straight into a doom laser.', 'Villain! The monocle should have tipped you off.'],
  miner: ['Crypto miner! The rule card said no.', 'Crypto miner! Their garage is now 50°C.'],
};

/** Should this applicant be approved under `rule`? */
export function judge(resume, rule) {
  const a = resume.archetype;
  if (a === 'scalper' || a === 'villain' || (a === 'miner' && rule.bansMiners)) {
    return { shouldApprove: false, kind: a, reason: KIND_LINES[a][resume.id % KIND_LINES[a].length] };
  }
  if (rule.id === 'aiLab' && resume.tier === 'ai' && !resume.hasLab) {
    return { shouldApprove: false, kind: 'rule', reason: 'This build requires a research lab.' };
  }
  if (rule.id === 'budget' && resume.budget < resume.price) {
    return { shouldApprove: false, kind: 'rule', reason: 'Their budget did not cover the card (rule card).' };
  }
  if (rule.id === 'references' && !resume.hasReference) {
    return { shouldApprove: false, kind: 'rule', reason: 'No references (rule card).' };
  }
  return { shouldApprove: true, kind: 'legit', reason: 'Legit customer.' };
}
