# Scripted campaign

Let Jensen Cook has three authored shifts. Customers have fixed names, orders, dialogue, documents, and arrival sequences. The campaign runs in local co-op on the shared factory floor.

The [manufacturing spec](manufacturing-spec.md) covers the existing etcher, solder station, coolers, packing, and extinguisher. Recipe icons stay visible on active tickets.

## Day 0 · Business as Usual

The duo has **180 seconds** to build and ship one RTX 5090 for Nina Park, a baddie portrait customer. The order is cleared for pickup. After a passed shift, GNN reports an H100 shipment intercepted from an overseas supplier, plays the supplied Trump clip with timed captions, applies a **−20 Trump Patience** story event, and reveals the Day 1 blacklist.

## Day 1 · The Blacklist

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

After a passed shift, GNN reveals blacklisted firms' use of intermediaries. A press briefing and an executive order announce final-recipient checks for Day 2. Day 2 ends with the campaign audit.

## Day 2 · Know Your Customer

The briefing introduces the supporting document and preserves the employer blacklist. Players compare the documents to identify each claimed employer and final recipient. A blacklisted employer or recipient on either document warrants denial.

The shift lasts **435 seconds** and supports four active customers. The Independent Consultant's order includes a B200 recipe trigger for players who did not reach the Day 1 recipe tutorial.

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

Arrival offsets are minimum elapsed seconds on the regular shift clock. The active-order cap and any earlier-order dependency can delay an arrival. Mandatory briefings and recipe cards pause gameplay, and end-of-day reports sit between shifts. Customer and tutorial lines stay short enough for mid-shift reading.

Approved orders can accept compatible boxed GPUs whether they were built before or after review. Multi-card orders stay active until their full quantity is delivered. Bad approvals incur the illegal-shipment penalty at delivery. Wrong denials lose the sale and cost reputation. The scripted Day 0 patience drop appears in the news report and is independent of a player's decision.

`src/customers/campaign.js` is the source of truth for the story, timing, documents, and rules. The inspection result comes from the day policy and the visible fields. The decision columns in this document describe the expected outcomes for the authored cases.

### Cutscene testing shortcut

Hold **1 + 0** together during a shift, its opening, or a recipe lesson to skip directly to that day’s end-of-day broadcast. Either key can be pressed first. This testing shortcut allows the broadcast even if the normal revenue target has not been met. It does not trigger from the menu or retrigger while the keys remain held in a broadcast. Day 0’s Nina portrait is explicitly `baddie-brown-waves-hand`.

Day 0's broadcast ends automatically after the Trump reaction and patience impact. Its menu-styled results screen includes the Day 1 blacklist, spy warning, and H100 RAM instructions. Start Day 1 enters the first customer’s approach-and-order handoff, then gameplay, without repeating the policy or H100 recipe lesson. Broadcast press scenes use the supplied good/bad Jensen voice clips at their original speed; other timed shots last at most two seconds.

Every campaign day, including retries, opens with its first customer approaching and handing over the shipment order. The shift clock starts after the handoff. Later customers arrive during gameplay without interrupting it.

Day 1 starts with Ram Altman’s handoff. Alice Huang (red floral) enters five seconds after the animation ends, then Mei Chen enters three seconds later. Neither waits for an order to be completed. The B200 recipe introduction is a nonblocking reminder and the contextual recipe guide supplies its steps.

Shipment review shows only customer paperwork and the approve/deny controls. It does not repeat the government blacklist or the daily policy briefing.
