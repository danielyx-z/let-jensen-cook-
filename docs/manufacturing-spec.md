# GPU manufacturing

## Recipe line

Press Grab at an empty ETCHER to start its built-in wafer feed. No separate wafer pickup is needed. Solder the chip and board at SOLDER. For memory, bring one RAM kit, choose one or two modules with Left / Right, and complete one solder pass. Attach the recipe’s cooler at SOLDER or any work surface. Only B200 requires the benchmark at TEST GPU. RTX 5090 and H100 can be boxed immediately after assembly. Box at BOX IT, and deliver it to a matching approved order.

| Recipe | Order model | Wafer | Board | VRAM | Cooler | Base price |
| --- | --- | --- | --- | --- | --- | --- |
| Potato 1000 | RTX 5090 | 1 | 1 | None | Basic fan | $3,000 |
| Gamer 4090 | H100 | 1 | 1 | 1 | Basic fan | $27,000 |
| AI Monster 9000 | B200 | 1 | 1 | 2 | Fan | $43,000 |

A failed fit leaves both parts where they were and shows the required VRAM or cooler.

## Workstations and controls

One item fits in each operator's hands. Jensen uses **E** for Grab and **F** for Work. The intern uses **.** for Grab and **/** for Work. The station highlight shows the target, and each operator's readout shows its contents or state and the relevant action.

| Station | Interaction and state |
| --- | --- |
| Etcher | Press Grab with empty hands to feed a wafer and start etching. The processing bar fills for three seconds. During etching the wafer stays inside. When Ready appears, Grab retrieves the chip. |
| Parts crates | Grab with empty hands takes one part. Grab while holding that crate's part returns it. |
| Solder | Load the board and chip with Grab. Press Work with empty hands to open the solder task. For each of two pads, hold Work to heat and release in the green band. The finished assembly stays on the station. Use the same fixture with a bare GPU and one RAM kit. Left / Right selects one module (H100) or two (B200). One successful pad installs the entire selected amount. |
| Counters and conveyors | Grab places or retrieves. Bare GPUs accept the matching cooler on a work surface. Conveyors move parts, stage compatible parts at Solder, and reverse during the shift. Facing open floor with a valid landing surface still allows the existing throw. |
| Testing | Place the assembled B200 at TEST GPU, press Work, and activate all five healthy cores. |
| Box It | Grab places an assembled card (B200 must be tested). With empty hands, hold Work for 1.2 seconds until Boxed appears, then Grab retrieves the box. Interrupted work stays with the station until the item is removed. Either operator can continue the work. |
| Pickup | Grab offers a boxed GPU to an approved buyer for that model. The existing delivery and scoring rules select the buyer. |
| Review desk | Grab opens customer screening when applicable. |
| Trash and extinguisher rack | Grab discards a held item at Trash or takes or returns the extinguisher at its rack. The extinguisher can also be parked on a counter. |

## Orders and onboarding

Each order ticket shows the model, buyer status, patience, and that model's ingredient pictograms with labels and VRAM quantity. Multi-card orders retain shipment counts. Icons mean parts per card.

The title screen offers an illustrated guide covering the five actions, recipes, and the extinguisher. Starting a campaign opens the RTX 5090 guide, then the first buyer hands over their order. The shift clock starts after the first delivery. Both operators can contribute. Station prompts and active recipes remain visible, and the H100 and B200 get their own introductions before their first orders.

## Fire and feedback

After etching, the chip is Ready for three seconds. For the next three seconds the etcher reads Overheating, shows a shrinking warning bar, and sounds warning tones. The chip can be collected throughout this window. Ignition ruins the chip, locks the station, and shows visible flames and smoke.

Take the extinguisher, face the fire from a nearby aisle, and hold Work until the fire gauge empties. Spray contact shrinks the flames, and interrupted suppression gradually loses progress. Existing spread timing and fire limits apply, with spread confined to reachable stations and the rack kept available. Extinguishing clears ruined etcher output and returns the station to service. Items caught by spreading fire can be recovered if the fire goes out before the destruction timer.

Machine labels and the held-item readout pair text with shape and color. The chip, bare board, assembled card, and tinted labeled box have distinct silhouettes. A start tone, completion chime, solder sparks, heat warning, fire alarm, spray, and steam identify major events. The same state is readable with audio muted.

## References and adaptations

- The original game shows a preparation, cooking, and serve flow with clearly visible held items and stations. A captured recipe introduction shows a short illustrated sequence. [Ghost Town Games gameplay screenshots](https://ghosttowngames.com/game/overcooked/) · [Original recipe screen capture](https://interfaceingame.com/screenshots/overcooked-new-recipe/)
- The sequel's recipe and order displays show ingredient pictograms and patience. The illustrated workshop walkthrough documents contextual pickup and placement, held actions, and progress during unattended cooking. [Team17 order ticket guide](https://support.team17.com/en/articles/319386-overcooked-2-all-you-can-eat-stuck-on-level-6-6) · [Nintendo Treehouse gameplay](https://www.youtube.com/watch?v=P2pLHYDd7no) · [Rennes Métropole workshop guide](https://rennesmetropole.dokit.app/w/index.php?action=pdfexport&format=single&title=Utiliser_le_jeu_Overcooked_2_en_atelier#page=3)
- The original provides a completion cue followed by flashing and audible heat warnings. Observations of the sequel document unattended cooking, spreading fires, and handheld suppression. [Vatral's original gameplay study](https://openaccess-api.cms-conferences.org/articles/download/979-8-950676-14-7_263#page=6) · [Chalmers gameplay observations](https://odr.chalmers.se/server/api/core/bitstreams/6bd08377-d046-4970-8677-65149d0376d4/content#page=158)

The board is the base for assembly. Soldering uses the station task integrated from main. Pickup requires an approved customer for the card and serves the least patient matching buyer. Training uses the first live order, and local co-op shares one camera with separate panels for each operator.

Day 0 is a timed three-minute tutorial. Cooling is removed. After chip pickup, the guide points to SOLDER before asking for a board.

Conveyors keep their original direction throughout the shift. GPU die soldering uses two pads; RAM remains one pass for the selected amount.

Day 0 has one buyer ordering one RTX 5090 and a 3:00 timer. The first H100 recipe lesson moves to Day 1. The first die-solder pad and RAM have a 53–85% green band; the second die pad uses 62–78%. The gauge matches the active pad.

The current fab has one testing bench, to the left of packing. All GPU recipes use a basic fan; liquid-cooler crates and cooling stations are absent. Only B200 needs a benchmark before boxing. The recipe guide lists fan attachment and does not show a cooling task.
