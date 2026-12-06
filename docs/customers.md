# Let Jensen Cook customers

The [campaign specification](campaign-spec.md) lists the fixed customer sequence, orders, and expected inspection outcomes for each shift.

Customer identity and documents come from `src/customers/campaign.js`. Portraits render independently of screening. Returning characters use the same portrait seed across shifts.

Day 1 has three scripted visitors: Ram Altman (H100, OpenAI), Alice Huang (RTX 5090, Shadow Silicon Labs), and Mei Chen (B200, Alderwick University Research Lab), in that order. Eligibility follows the employer blacklist. Ram uses a stylized 3D researcher model; the two women use distinct portraits. The transition into Day 1 explicitly warns players to watch for spies and inspect employers.

Short world-space speech bubbles belong only to portrait customers, after the opening handoff, on approval and delivery, and occasionally during the shift. Jensen and Elon never speak in bubbles. Each bubble fits its measured text with compact padding. Only one appears at a time, lasts four seconds, and pauses no gameplay. Idle dialogue is spaced at least 22 seconds apart. Shift transitions clear the current bubble.

Day 0’s only buyer is Nina Park, using a baddie portrait and ordering one RTX 5090.
