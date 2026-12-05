# Scripted campaign

Let Jensen Cook has three authored shifts. Customers have fixed names, orders, dialogue, documents, and arrival sequences. The same campaign runs in solo and local co-op on the shared factory floor.

The [manufacturing spec](manufacturing-spec.md) covers the existing etcher, solder station, coolers, packing, and extinguisher. Recipe icons stay visible on active tickets.

## Day 1 · Business as Usual

The illustrated opening guide introduces movement, Grab, Work, and the RTX 5090. The first buyer hands over their order before gameplay begins. The first build has no shift timer or patience deadline. After the first shipment, the regular shift has **190 seconds**. One order is active at a time, and every buyer is automatically approved.

| Order | Buyer | Request | Earliest arrival | Purpose |
| --- | --- | --- | --- | --- |
| 1 | Average Gamer | 1 RTX 5090 | Opening | Learn the basic build on a Minecraft order |
| 2 | Grandma | 1 RTX 5090 | 2s after the first delivery | Repeat the build for Solitaire |
| 3 | Sam Altman | 1 H100 | 12s and two orders resolved | Learn to solder VRAM |
| 4 | Mysterious Businessman | 1 H100 | 24s and three orders resolved | Establish the front-company storyline |

The H100 recipe appears before Sam's order. After a passed shift, GNN exposes the Mysterious Businessman's connection to Red Dragon Computing. The package includes inspection footage, the supplied Trump clip with timed captions, a **−20 Trump Patience** story event, and the blacklist for Day 2. The report uses an attempted-purchase version if the shift passes without that shipment.

## Day 2 · The Blacklist

The inspection tutorial appears before the first order. Buyers require a decision at the review desk. Players compare the name shown in the employer field against **Red Dragon Computing**, **Shadow Silicon Labs**, and **Underground AI Systems**. The first blacklist example calls out the exact match. Later decisions rely on the order form and the same visible list.

The shift lasts **310 seconds** and supports three active customers. The B200 recipe appears before Dario's order.

| Order | Buyer | Employer | Request | Earliest arrival | Decision |
| --- | --- | --- | --- | --- | --- |
| 1 | Mark Zuckerberg | Meta | 1 H100 | 1s | Approve |
| 2 | Mysterious Businessman | Red Dragon Computing | 1 H100 | 11s | Deny |
| 3 | PewDiePie | Self-employed | 1 RTX 5090 | 28s | Approve |
| 4 | Dario Amodei | Anthropic | 1 B200 | 55s | Approve |
| 5 | Suspicious Researcher | Shadow Silicon Labs | 1 B200 | 71s | Deny |
| 6 | Crypto Bro | Self-employed | 2 RTX 5090s | 95s | Approve |

After a passed shift, GNN reveals blacklisted firms' use of intermediaries. A press briefing and an executive order announce final-recipient checks for Day 3. Day 3 ends with the campaign audit.

## Day 3 · Know Your Customer

The briefing introduces the supporting document and preserves the employer blacklist. Players compare the documents to identify each claimed employer and final recipient. A blacklisted employer or recipient on either document warrants denial.

The shift lasts **435 seconds** and supports four active customers. The Independent Consultant's order includes a B200 recipe trigger for players who did not reach the Day 2 recipe tutorial.

| Order | Buyer | Request | Earliest arrival | Decision |
| --- | --- | --- | --- | --- |
| 1 | University Professor | 1 H100 | 1s | Approve. The documents match for legitimate academic research. |
| 2 | Independent Consultant | 1 B200 | 18s | Deny. The supporting document names Red Dragon Computing as the recipient. |
| 3 | MrBeast | 2 RTX 5090s | 48s | Approve. The order and project both describe a gaming PC giveaway. |
| 4 | Broke University Student | 1 RTX 5090 | 94s | Approve. The documents describe a local model for study notes. |
| 5 | Startup Founder | 1 H100 | 111s | Deny. Shadow Silicon Labs is the current employer. |
| 6 | Elon Musk | 1 B200 | 137s | Approve. The documents match for an internal enterprise build. |
| 7 | Mysterious Businessman | 1 H100 | 164s | Deny. The intermediary's forwarding contract names Red Dragon Computing. |
| 8 | Sam Altman | 2 H100s | 190s | Approve. The documents match for internal compute expansion. |

The campaign report gives a clean-audit or failed-audit line alongside the final score. Passing requires meeting each day's first revenue threshold and making no illegal shipments. Customer appearance, nationality, accent, and unusual hobbies have no bearing on decisions. The regulations and story events are fictional satire.

## Timing, reviews, and scoring

Arrival offsets are minimum elapsed seconds on the regular shift clock. The active-order cap and any earlier-order dependency can delay an arrival. The first Day 1 delivery unlocks the clock. Mandatory briefings and recipe cards pause gameplay, and end-of-day reports sit between shifts. Customer and tutorial lines stay short enough for mid-shift reading.

Approved orders can accept compatible boxed GPUs whether they were built before or after review. Multi-card orders stay active until their full quantity is delivered. Bad approvals incur the illegal-shipment penalty at delivery. Wrong denials lose the sale and cost reputation. The scripted Day 1 patience drop appears in the news report and is independent of a player's decision.

`src/customers/campaign.js` is the source of truth for the story, timing, documents, and rules. The inspection result comes from the day policy and the visible fields. The decision columns in this document describe the expected outcomes for the authored cases.
