# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Hackathon / demo judges and the team showing the game (confirmed). They play a short session on a laptop or projector, often with two people sharing one keyboard. The game has to read instantly and impress within about two minutes.

## Product Purpose
Let Jensen Cook is an Overcooked-style party game in a GPU kitchen. Players vet customers by reading resumes (approve or deny, and catch the scalpers and villains in disguise), build graphics cards from parts across the kitchen, and ship them before the customer walks out. A shift lasts 4 minutes and earns 1 to 3 stars.

## Positioning
The kitchen-chaos genre, crossed with a "papers, please" resume check and the joke of a GPU fab run like a diner. No other party game combines building the order with judging whether the buyer deserves it.

## Operating Context
- Solo or two players on one keyboard. Co-op uses one shared fab view with compact [station minigames](docs/station-minigames.md).
- P1 uses WASD + E/F, and P2 uses arrows + . and /.
- Played in a browser and often demoed on a projector, so the UI must read from across a room.
- Rounds are short and loud, and the UI is glanced at mid-action.

## Capabilities and Constraints
- Three.js plus plain ES modules, loaded from a CDN, with no build step and no backend.
- No asset files: shapes and sounds are generated in code. Web fonts from a CDN are acceptable, the same way three.js is loaded (inferred).
- The UI is DOM laid over a WebGL canvas, and it must not obscure play.
- The full design and code map is in PLAN.md.

## Brand Commitments
- Title: "Let Jensen Cook". P1 is a cartoon chef Jensen in a black leather jacket, and P2 is an original intern.
- GPU tiers are RTX 5090, H100, and B200, with original packaging and model-specific prices. The first buyer hands over an order in first person before the shift timer starts.
- Quality bar (confirmed): feel at home next to Nintendo party games (Overcooked 2, Mario Party, Splatoon menus): chunky, tactile, bright and clean. The user explicitly rejected the generic dark-neon-glow "AI" look.

## Product Principles
1. Readable in one glance, from a projector, mid-chaos.
2. The joke lands through content (resumes, names, tells), and the UI frames it rather than competing with it.
3. Tactile and toy-like: every element should feel like it could be picked up.
4. Co-op is first class: both halves of the screen get equal clarity.
