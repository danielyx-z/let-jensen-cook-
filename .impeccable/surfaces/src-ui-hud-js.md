---
version: 1
slug: "src-ui-hud-js"
primary_target: "src/ui/hud.js"
related_targets: ["src/ui/style.css"]
---

# Surface: in-game UI (HUD, title, end screen, toasts, order tickets, resume panel)

Mode: Operate (glanced at mid-action; title/end screens lean Experience). Audience: hackathon judges and the team demoing on a laptop/projector, often 2 players on one keyboard. Constraints: DOM over a WebGL canvas, no asset files (CDN fonts OK), must never hide play, split screen must read equally on both halves.

## Direction contract
THESIS: Every HUD element is a toy on a peg: chunky printed card stock with the live value sealed in a raised clear blister bubble. It refuses the dark glass/neon-glow game dashboard.
OWN-WORLD: Flat saturated card inks (tomato #ff5a36, sun #ffd23f, cobalt #2f6bff, P1 green, P2 pink), deep ink #1c1a2e for outlines and type, warm white for bubbles. Thick ink outlines, die-cut hang-tab holes, one radius family, an 8px cell grid. No grey surfaces. Icons or words, never both. Chunky display face (Lilita One) with an ink stroke; Baloo 2 for body.
STORY: Players glance once and know the time, the money, the rep and which orders are waiting, then get back to cooking. Judges read it as a polished party game.
FIRST VIEWPORT: Title: a toy-box front, with the logo in big outlined type on a tomato card hung from a peg, and two blister packs for Solo and Co-op you "pick off the peg", plus a controls card. In game: the timer bubble on a tomato backer card at top center, with a sun cash card and a cobalt rep card beside it. Order blister packs hang down the left. Toasts drop as small hang tags at the bottom.
FORM: Blister-card toy packaging, candidate 7 of 7 on the grounded list, seed key 7fe06d66. Signature move: values live inside a raised clear bubble that "pops" (squash and shine sweep) when they change.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
