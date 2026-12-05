# Let Jensen Cook: Game Plan

> **For agents and teammates:** read this file first. It covers what the game is, how the code is organized, who owns which files, the contracts between modules, and what's left to build. If you change a contract, update this file in the same change.

---

## 1. The game in one paragraph

**Let Jensen Cook** is an Overcooked-style party game set in a GPU kitchen. You build graphics cards, vet the buyer and ship before they walk. The campaign spans three shifts that end when the clock runs out or the queue is cleared. Day 1 clears all orders for manufacturing. Day 2 adds employer screening. Day 3 checks the final recipient and compares the order with the résumé. Shifts share a kitchen, with news between days and a combined rating at the end.

Tone: chaotic, funny, fast. Chunky low-poly 3D: the GPU line sits inside a toy-style **fab hall** (concrete floor, safety stripes, steel columns, gas tanks, crane, racks, pallets, forklift). Customers enter a **visitor pickup lounge** through IN/OUT doors and queue at the pass. No street or outdoor setting: GPUs are made in a factory. The UI and scene share one bright **blister-card toy packaging** style (see §7a). No neon or glow look: the user rejected it.

---

## 2. Core loop

1. A **customer walks up** to the back counter with a GPU order. Orders can request multiple boxed cards.
2. On Days 2 and 3, a cook goes to the **RESUMES** desk to review the order. That cook **stands still while reading**.
3. **Approve or deny.**
   - Good approval: the order is now active, so build it.
   - Bad approval (scalper, villain, rule breaker): lose **reputation**.
   - Wrongly denying a legit customer: **lost sale** (and a small rep hit).
4. **Build the GPU** (see §3).
5. Drop each boxed card at a **PICKUP** window to earn cash and, on a valid order, a tip based on the customer's remaining patience. The order stays open until its quantity is filled.
6. Customers who wait too long **walk out**, which costs rep.

## 3. GPU assembly

[Station minigames and shared-screen co-op](docs/station-minigames.md) describe the implemented soldering task and the plan for the remaining stations.

```
ETCHER: grab at an empty etcher = load a wafer + etch (auto, 3s) ─▶ chip ──┐
          └─ chip left too long (6s) ─▶ BURNT ─▶ etcher catches FIRE        │
Board crate ─────────────────────────▶ SOLDER: complete three joints to make a bare GPU
VRAM crate  ─────────────────────────▶ SOLDER: one joint per VRAM module (max 2)
Fan / Liquid crate ──────────────────▶ assembly counter: + cooler
                                       ▼
                         BOX IT (hold Work 1.2s, needs a cooler)
                                       ▼
                         PICKUP window ─▶ customer pays (only if approved)
```
There is no wafer crate and no test bench; both were cut to keep the chain short.

| Tier | Recipe | Base pay |
|---|---|---|
| **GeForce RTX 5060** | chip + board + fan | $40 |
| **GeForce RTX 5070 / NVIDIA RTX A6000** | + 1 VRAM (fan) | $90 |
| **GeForce RTX 5090 / NVIDIA A100, H100, H200, B200, B300** | + 2 VRAM + **liquid** cooling | $200 |

2 VRAM on a fan has no valid tier (it "overheats"), and nobody buys it. GPU orders use real NVIDIA model names with arcade recipes and payouts.

## 4. Kitchen chaos (hazards)

- **Etcher burn + fire** (done): a chip left in the etcher burns, and the etcher catches fire. Fire destroys what's on the station after 5s and spreads to a neighbour every 7s (max 4). Grab an **extinguisher** from the `K` rack and hold Work facing the fire (~1s) to put it out. Burning stations can't be used.
- **Conveyors** (done): `> < ^ v` tiles move an item one tile every 0.8s into the station they point at (combining if possible). All belts reverse at 40% and 72% of the shift, with a warning.

## 5. Customers & resumes

Campaign cases live in `src/customers/campaign.js`. On Day 2, compare the current employer against the displayed blacklist. Day 3 adds the final recipient and requires the current employer and intended use to match on the two documents. Past jobs are background. Incorrect approvals immediately cost reputation and 15 points of Trump Patience. Day 1's scripted news costs 20 points once. The meter carries over and caps the final star rating below 70% and 40%.

The original arcade shift is available with `?rule=<id>`. Its randomly generated applications follow the rules below.

Each resume lists: **name, job, intended use, budget, references, one "fun fact"**, plus the order tier.

- A **rule card** changes each shift, e.g. "No crypto miners", "High-end GPU orders need a real lab", "Budget must cover the card".
- Some customers are **scalpers or villains in disguise**, with **clues hidden in the resume** (e.g. a budget far above the card price, "references: my other 40 accounts", a fun fact about reselling, an intended use that contradicts the job). Some clues should also be **visible on the character model** (sunglasses indoors, trench coat, cash bag).
- **Customer cast**: the main crowd is stylish **"baddie"** fashion customers (big hair, hoops, statement nails, crop jackets, platform sneakers, phone in hand, designer-ish bag), plus gamers, lab researchers, crypto miners, scalpers and villains. Art rules: cartoon, chunky, confident and fun. **Not sexualized and no ethnic caricature.** Style comes from outfits, hair and accessories.

Scoring: good approval + delivery = cash + tip + rep. Bad approval = −rep. Wrong deny = lost sale. Walkout = −rep. Stars come from cash thresholds (`CONFIG.STAR_CASH`), and rep under 20 caps you at 1 star.

## 6. Players & controls

| | Move | Grab / drop / combine | Work (hold) |
|---|---|---|---|
| **P1: Jensen** (cartoon chef: black leather jacket, chef hat, glasses) | W A S D | **E** | **F** |
| **P2: Intern** (original character: orange hoodie, backwards cap, lanyard) | Arrows | **.** | **/** |

- **Solo**: full screen, and the camera drifts toward the cook.
- **Co-op**: one keyboard, one shared fab camera and compact task panels.
- Either cook can review resumes. While reading, `player.busy = true` freezes that cook, and their grab/work keys drive the review UI.
- Dash: double-tap a direction. Throw: grab while facing open floor. Dev shortcuts: `index.html?start=1` / `?start=2` skip the title screen, `?rule=<id>` starts the four-minute arcade shift with a forced rule card. The game context is on `window.__game` for console debugging.

## 7. Tech

- **Three.js r160 from the jsDelivr CDN** via an import map in `index.html`. Plain JavaScript ES modules, **no build step, no backend, no asset files**: every shape and sound is generated in code (canvas textures for text labels are fine). The one exception is the optional 2.5D customer photo portraits in `assets/customers`, built offline by `tools/portraits/build_portraits.py` (see `docs/customer-portraits.md`).
- **Run locally:** `python3 -m http.server 8000`, then open <http://localhost:8000>. ES modules don't load over `file://`.
- **Hosting:** any static host. If a single file is required for deploy, inline the modules into `index.html` as a final build step (*todo*: a small script).
- Rendering: one `WebGLRenderer`, scissor/viewport split for co-op, flat-shaded `MeshStandardMaterial`, one shadow-casting directional light.

## 7a. Visual style: blister-card toy packaging

The user rejected the dark neon/glow look. Everything is **printed card stock**: flat saturated inks with thick dark ink outlines, die-cut hang tabs, and live values in a raised clear "blister" bubble that pops when it changes. The quality bar is Nintendo party games (Overcooked 2, Mario Party, Splatoon menus).

- Tokens live in `src/ui/style.css` `:root`: `--ink #1c1a2e`, `--tomato`, `--sun`, `--cobalt`, `--p1` green, `--p2` pink, `--paper`, `--bubble`; Lilita One (display) + Baloo 2 (body) from the jsDelivr fontsource CDN.
- Reusable classes: `.card` (+ `.tomato/.sun/.cobalt/.p1/.p2`, `.tab` for a hang tab), `.bubble` (+ `.pop`), `.display`, `.inked`, `.key`, `.peg`.
- Rules: no grey surfaces, no glow, no glass blur, no gradient text, no emoji/unicode as icons (inline SVG with an ink stroke), icons OR words but not both, no kicker/eyebrow labels above headings.
- 3D scene: same inks (`CONFIG.COLORS`), sticker-tag labels via `makeLabel` (fill = tag colour, ink text). Only functional bits glow (etcher chamber, solder tip, flames).
- Design context for future UI work: `PRODUCT.md` and `.impeccable/surfaces/src-ui-hud-js.md`.

## 8. Code map & ownership

```
index.html                  import map + DOM layers (#app, #hud, #review, #overlay)
src/main.js                 CORE: renderer, lights, shared camera, loop, shift lifecycle
src/core/config.js          CORE: tuning (timings, colors), key bindings, GPU_TIERS
src/core/bus.js             CORE: event bus
src/core/input.js           CORE: keyboard (isDown / wasPressed / consume)
src/core/gfx.js             CORE: low-poly helpers (box, cyl, ball, cone, neon, mat, makeLabel, makeBar, rng…)
src/ui/hud.js, style.css    CORE: timer, cash, rep, stars, toasts, title/end screens

src/kitchen/                LANE 3: kitchen mechanics & visuals
  layout.js                 ASCII floor plan (edit this to redesign the kitchen)
  stations.js               station types: behaviour + meshes
  hazards.js                fire, spread, extinguisher spray, conveyor reversals
  particles.js              pooled particles (smoke, flames, spray, sparks, dust)
  decor.js                  fab hall, visitor lounge (IN/OUT doors, price board), sign, walls
  items.js                  parts, combine rules, GPU tiers, item meshes
  interact.js               grab / work rules
  kitchen.js                builds the level, grid queries, collision, placement
  player.js                 movement, facing, walk anim, input → interact
  playerModels.js           Jensen + Intern models

src/customers/              LANE 2: customers, resumes, approval
  customers.js              queue, review states, patience, scoring, #orders tickets, rule badge
  resumes.js                seeded resume + rule-card generator, scam tells, judge(resume, rule)
  reviewUI.js               per-cook resume panel in #review with APPROVED/DENIED stamp

src/characters/             LANE 1: customer character art
  customerModel.js          randomLook() + createCustomerModel() low-poly rig
  portrait25d.js            2.5D photo-card customers (optional, assets built offline)
  photos/                   source photos (copies live in art/customers/)
  gallery.html, gallery.js  art review page (?style=2.5d for the photo portraits)
tools/portraits/build_portraits.py   photo -> layered 2.5D assets
docs/customer-portraits.md           how to add photos and rebuild the portraits
```

**Ownership rule:** stay inside your lane's files. Core files (`main.js`, `src/core/*`, `src/ui/*`, `index.html`) are shared. Keep changes there small and additive, and mention them in your PR or summary. Need a new hook from another lane? Add it to §9 and coordinate.

## 9. Contracts between lanes

### Shared context `ctx` (passed to every `create*` function)
```js
ctx = {
  THREE, scene, renderer, config, state, bus, input,
  players,     // array of player objects (see below)
  kitchen,     // see Kitchen API
  customers,   // see Customers API
  hud,
  toast(text, kind),   // kind: 'info' | 'good' | 'warn' | 'bad'
  startShift(mode),    // starts a fresh run in solo (1) or co-op (2)
  nextDay(),          // advances from campaign results after Day 1 or 2
}
state = { phase: 'title'|'playing'|'over', mode, timeLeft, shiftSeconds, cash, rep, delivered, shift,
          dayNumber, day, trumpPatience, results } // dayNumber is 0 in arcade mode
```
Update order each frame while playing: **players → kitchen → customers**, then the HUD, then render, then `input.endFrame()`.

### Player object
`{ id:'p1'|'p2', index, bindings:{up,down,left,right,grab,work}, color, group, pos, facing, item, busy, target, working, dashing }`.
Set `busy = true` to freeze a cook (resume reading). After acting on a key press, call `ctx.input.consume(code)` so later systems in the same frame don't also react to it.

### Item
`{ id, kind, gpu, mesh }`. Kinds: `wafer` (only inside an etcher) `chip burnt board vram fan liquid gpu extinguisher` (a tool, never combines).
`gpu = { vram:0..2, cooler:null|'fan'|'liquid', boxed }` (a leftover `tested` flag is always false now). Helpers live in `items.js`: `createItem`, `combine`, `canCombine`, `gpuTier`, `isBoxed`, `describeItem`, `disposeItem`.

### Kitchen API (lane 3 provides)
`stations, spawns, queueSpots[{x,z,index}], entrance, exit, toWorld, toGrid, stationAt, isSolid, moveCircle, stationInFront, placeItem, takeItem, findStations(type), update(dt), reset()`,
plus `stationHint(player)` (contextual action text for the operator HUD, or an empty string) and
`updateGuidance(dt)` (called after the customer update to synchronize the guide with Dispatch),
`entryPath(spot)` / `exitPath(spot)` (customer waypoints through the lounge doors), `hazards` (`ignite, extinguish, spray, reverseBelts, fires, reversed`), `particles.emit(preset, x, y, z, opts)`, `throwItem(player)`, `squash(obj)`.
Station extras: `fire, dir, beltT, label, anim`; defs may add an `animate(st, dt, t)` hook.
`queueSpots` are outside the back counter. Customers stand there **facing +z**.

### Customers API (lane 2 provides; the kitchen calls it)
```js
createCustomers(ctx) -> {
  update(dt), reset(),
  tryDeliver(item, player) -> bool,  // boxed GPU at PICKUP; true = accepted (kitchen disposes the item)
  openReview(player),                 // grab pressed at a RESUMES desk
  list,                               // current customers (read-only for others)
  dispatchOrder,                      // actionable order highlighted in Dispatch, or undefined
  rule, spawned, finishedDay,          // current rules, spawn count, and whether the campaign queue is cleared
}
```

### Character model API (lane 1 provides; lane 2 calls it)
```js
ARCHETYPES = ['baddie','gamer','researcher','scalper','villain','miner']
randomLook(rand, archetype?, { appearAs, disguise }?) -> look   // plain JSON; .archetype = true role, .appearAs = what it's drawn as
createCustomerModel(look) -> { group, update(dt, mood), dispose() }
//   group: feet at y=0, faces +z, ~1.6–1.9 units tall
//   mood: 'walking' | 'waiting' | 'impatient' | 'happy' | 'angry' | 'reading'
```
Disguised villains/scalpers: lane 2 picks the *true* archetype; `look.disguise` is one of `sunglasses | trench | cashbag | moustache | gpupockets` (aliases like `pockets` are accepted). **Open item:** `customers.js` should call `randomLook(r, resume.archetype, { appearAs: resume.looksLike, disguise: resume.disguise })` so the model matches what the resume claims; today the two are picked separately.

Optional photo portraits: set `look.portrait` to an id from `assets/customers/manifest.json`. `portrait25d.js` exposes `portraitsReady`, `pickPortrait(rand, archetype)` and `createPortraitModel(look)` (returns null when that portrait is not built) with the same model contract. The game uses them for genuine `baddie` customers and keeps the 3D rig for disguised roles whose clue must stay visible.

### Events (`ctx.bus`)
| Event | Payload | Emitted by |
|---|---|---|
| `shift:start` | `{mode, shift}` | core |
| `shift:end` | `{cash, rep, delivered}` | core |
| `score:add` | `{cash, rep, reason, trumpPatience?}` | anyone (core applies it) |
| `toast` | `{text, kind}` | anyone (via `ctx.toast`) |
| `item:pickup` / `item:place` / `item:combine` / `item:trashed` | `{player, station, item}` (`player` null when a belt combines) | kitchen |
| `item:conveyed` / `item:burned` / `item:thrown` | `{station, from, item}` / `{station, item}` / `{player, item, station}` | kitchen |
| `station:start` / `station:done` | `{station, player}` / `{station, item}` | kitchen |
| `hazard:burn` / `hazard:fire` / `hazard:extinguished` | `{station}` | kitchen |
| `hazard:conveyor` | `{reversed}` | kitchen |
| `rule:card` | `{rule}` | customers |
| `review:open` / `review:close` | `{player, customer}` / `+ approved` (null = cancelled) | customers |
| `order:approved` / `order:denied` | `{customer, correct, player}` | customers |
| `order:delivered` | `{customer, tier, cash, tip, player}` | customers |
| `customer:left` | `{customer, happy}` | customers |

Sound (todo, core): a small WebAudio synth that listens to these events. No audio files.

## 10. Team lanes: what's built and what's next

### Lane 1: Customer characters
Built: low-poly rig for all six archetypes (10 skin tones, big hair, hoops, nails, outfits), five disguise clues, six mood animations, `bubbleAnchor`, about 12–15 draw calls per customer, plus `gallery.html` (`?mood= ?cam=game ?focus=N ?style=2.5d`). Optional 2.5D photo portraits for the baddie crowd (`docs/customer-portraits.md`): source photos are in `art/customers/`, but `assets/customers/` has not been built yet, so the game uses the 3D rig until someone runs the builder.
Next: coat tails clip legs while walking; faces are small at the solo camera, so silhouettes carry the look.

### Lane 2: Customers & approval
Built: resumes with funny tells, five rule cards, per-cook review panels with a stamp animation, full scoring (delivery = base + up to 50% tip + rep; bad approval −7 to −15 rep; correct deny +3; wrong deny −3; walkout −6; numbers in the `T` tuning block at the top of `customers.js`), 12–14 customers per shift.
Next: wire `appearAs`/`disguise` into `randomLook` (see §9); in co-op the left review panel covers the order tickets; remove the "TODAY'S RULE" eyebrow above the rule badge heading (style rule in §7a).

### Lane 3: Kitchen
Built: etcher fires + spread + extinguisher, pooled particles, conveyors with mid-shift reversal, the restyled toy-look kitchen and sign, dash, throw, work animation, `CONFIG.CAMERA` framing.
Next: a dedicated throw key would be cleaner than overloading grab; fog in `main.js` washes out distant walls slightly.

### Core (whoever is free)
- WebAudio sound effects and music loop. Title/end screen polish. A single-file build script for hosting. Pause (Esc).

## 11. Roadmap / status

| # | Milestone | Status |
|---|---|---|
| 1 | Kitchen, movement, pick up / put down | ✅ done |
| 2 | GPU assembly + delivery | ✅ done (verified end to end in headless Chrome) |
| 3 | Customers & resumes | ✅ done |
| 4 | Split screen | ✅ done |
| 5 | Hazards, scoring, sound, polish | 🟡 hazards, scoring and UI style done; sound + single-file build still todo |
| — | Customer character art | ✅ 3D rig done; 🟡 2.5D portraits need `assets/` built |

## 12. Conventions

- Plain ES modules, no frameworks, no bundler. Prefer the `src/core/gfx.js` helpers so everything shares one look.
- `mat()` materials are **cached and shared**, so never mutate them; clone first, or use `neon(color)` for glow.
- Dispose meshes with `disposeTree()` when removing things (customers, items).
- Every system exposes `update(dt)` and `reset()` (called on shift start).
- Tuning numbers live in `CONFIG`. No magic numbers scattered around.
- Test in the browser with `?start=1` / `?start=2`. Check the console for errors before handing off.
