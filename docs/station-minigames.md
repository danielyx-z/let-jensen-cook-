# Station minigames and shared-screen co-op

## Design decision

Both cooks play in one shared view of the fab. Every production step involves a short, distinct interaction at its station. Use Among Us as a pacing reference for tasks that are immediately readable, tactile, and quick to repeat. Build original controls and visuals around the tools in this fab.

Each day opens with a first-person order handoff before the clock starts. During play, the shared camera keeps both cooks in view and each compact task interface opens on the operator's side of the screen. Keep the interface close to the tool and leave the shared floor readable. If both cooks are working, each gets their own controls and task panel over the same world view. The shift clock, belts, fires, and other cook keep running. Pickup, carrying, and putting parts down stay quick.

## Start with soldering

1. Load a board and chip into the solder fixture. Belts can feed the inputs. The fixture shows which part it already has.
2. Press Work to lift the lid and see two solder pads. Use movement keys to select a pad and hold Work until the heat marker reaches the green band. Release to set the joint.
3. An early release lets the pad cool. An overheated pad needs rework, which costs time. Clear both pads to make the GPU available for pickup. RAM uses one kit and one short pass for the entire selected amount. Left / Right chooses one module for H100 or two for B200 before heating.

Target 3–5 seconds for a practiced chip install. Start with a predictable heat curve and generous timing windows. Use a glow, a solder sizzle, and a visible wetting effect to show progress. Highlight the next pad after each successful joint, while letting the player select another pad manually.

## Other stations

| Station | Interaction |
| --- | --- |
| Etcher | Press Grab at the empty station to feed its built-in wafer supply and begin etching. No wafer crate or transport step. The cycle runs in the background with the existing pickup and overheat window. |
| Testing | Place an assembled B200 on the bench, then press Work to start **Benchmark or Bankruptcy**. Use your movement keys to select a core and Work to activate it. Activate five green cores. Selecting a red core costs one point. |
| Packing | Place a tested GPU at BOX IT and hold Work until it is boxed. |
| Dispatch | Match the boxed build to an approved order, apply that order's model label, then scan it. Buyer review opens as a compact popup over the live fab. |

## Implementation order

1. **Shared camera.** Follow the midpoint of both cooks and zoom out as they separate. Check that opposite stations and each operator's status remain readable at the smallest supported viewport.
2. **Soldering slice.** Add a station task session with one owner, staged parts, and an explicit success or exit result. Keep staged parts at the fixture on exit. Prevent a second operator or incoming belt from changing locked slots. Apply the existing GPU combination only after task success, once per completed install.
3. **Playtest a full shift.** Try two cooks soldering on different fixtures, one cook soldering during buyer review, a belt delivering to an occupied fixture, and a fire or shift end interrupting a task. Check that controls return to movement, no parts duplicate, and the second cook can still navigate. Tune task length before expanding the system.
4. **Add other stations.** Use the same session lifecycle and give each station distinct mechanics. Validate complete build and shipment flows for the GeForce and commercial order models.

The order pool includes RTX 5090, H100, and B200. See the [manufacturing spec](manufacturing-spec.md) for their recipes and payouts. Dispatch assigns the boxed build to a compatible approved order. The shared camera and the soldering and B200 benchmark tasks are implemented. Dedicated dispatch labeling is planned work. All visible customers use the baddie portrait pool. Hidden customer roles still drive résumé clues and eligibility.

Cooling has been removed. Testing applies only to the B200; RTX 5090 and H100 go from assembled hardware directly to boxing.

Conveyors keep their original direction throughout the shift. GPU die soldering uses two pads; RAM remains one pass for the selected amount.
