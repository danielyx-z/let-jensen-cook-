# Station minigames and shared-screen co-op

## Design decision

Both cooks play in one shared view of the fab. Every production step involves a short, distinct interaction at its station. Use Among Us as a pacing reference for tasks that are immediately readable, tactile, and quick to repeat. Build original controls and visuals around the tools in this fab.

The open floor remains visible. In solo, the camera can push in toward the active station or buyer. In co-op, the camera keeps both cooks in view and a compact task interface opens on the operator's side of the screen. Keep the interface close to the tool and leave the shared floor readable. If both cooks are working, each gets their own controls and task panel over the same world view. The shift clock, belts, fires, and other cook keep running. Pickup, carrying, and putting parts down stay quick.

## Start with soldering

1. Load a board and chip into the solder fixture. Belts can feed the inputs. The fixture shows which part it already has.
2. Press Work to lift the lid and see three solder pads. Use movement keys to select a pad and hold Work until the heat marker reaches the green band. Release to set the joint.
3. An early release lets the pad cool. An overheated pad needs rework, which costs time. Clear all three pads to make the GPU available for pickup. Extra VRAM uses the same controls with one additional short pass per module.

Target 3–5 seconds for a practiced chip install. Start with a predictable heat curve and generous timing windows. Use a glow, a solder sizzle, and a visible wetting effect to show progress. Highlight the next pad after each successful joint, while letting the player select another pad manually.

## Other stations

| Station | Interaction |
| --- | --- |
| Etcher | Center the wafer in a crosshair and close the chamber. The etch cycle then runs in the background with the existing pickup and overheat window. |
| Cooling | Attach the recipe’s cooler, then press Work to start **Let Jensen Cool**. Tap Work or the cooling button until the GPU drops from 120°C to 65°C. Heat returns when you pause. |
| Testing | Place a cooled GPU on the bench, then press Work to start **Benchmark or Bankruptcy**. Use your movement keys to select a core and Work to activate it. Activate five green cores. Selecting a red core costs one point. |
| Packing | Fold the carton flaps in the highlighted order, then seal the seam. |
| Dispatch | Match the boxed build to an approved order, apply that order's model label, then scan it. Buyer review stays a face-to-face handoff with the live fab visible. |

## Implementation order

1. **Shared camera.** Follow the midpoint of both cooks and zoom out as they separate. Check that opposite stations and each operator's status remain readable at the smallest supported viewport. Keep the existing solo camera as the starting point.
2. **Soldering slice.** Add a station task session with one owner, staged parts, and an explicit success or exit result. Keep staged parts at the fixture on exit. Prevent a second operator or incoming belt from changing locked slots. Apply the existing GPU combination only after task success, once per completed install.
3. **Playtest a full shift.** Try two cooks soldering on different fixtures, one cook soldering during buyer review, a belt delivering to an occupied fixture, and a fire or shift end interrupting a task. Check that controls return to movement, no parts duplicate, and the second cook can still navigate. Tune task length before expanding the system.
4. **Add other stations.** Use the same session lifecycle and give each station distinct mechanics. Validate complete build and shipment flows for the GeForce and commercial order models.

The order pool includes GeForce RTX 5060, RTX 5070 and RTX 5090, NVIDIA RTX A6000 workstations, and NVIDIA A100, H100, H200, B200 and B300 data-center GPUs. Models share three arcade builds and their payout values. Dispatch assigns the boxed build to a compatible approved order. The shared camera and the soldering, cooling, and testing tasks are implemented. Dedicated dispatch labeling is planned work. All visible customers use the baddie portrait pool. Hidden customer roles still drive résumé clues and eligibility.
