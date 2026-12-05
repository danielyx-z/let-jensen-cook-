# 2.5D photo customers

The main "baddie" crowd can be real photo cut-outs instead of the low-poly rig. Each
photo is split into a depth-displaced **body card** and a separate **head card** that
turns, nods and tilts around a neck pivot. The cards always face whichever camera is
drawing them, so the trick also works in co-op split screen.

- Runtime: `src/characters/portrait25d.js` (`createPortraitModel`, same contract as
  `createCustomerModel`).
- Builder: `tools/portraits/build_portraits.py` (segmentation + depth, runs on CPU).

## 1. Add photos

Put each image under an archetype folder. The folder name is the archetype, and the
file stem becomes the portrait id:

```
art/customers/<archetype>/<name>.{jpg,jpeg,png,webp}
art/customers/overrides.json        # optional, see below
```

Archetypes: `baddie`, `gamer`, `researcher`, `scalper`, `villain`, `miner`. Files a
single level under `art/customers/` are treated as `baddie`.

Photos work best when the person is centred, well lit and not heavily occluded. Waist-up
shots are supported: if the silhouette runs off the bottom edge, the card is shortened
and floated so the pass counter hides the cut. Only use photos you have permission to
ship with the game.

## 2. Build

```sh
uv run tools/portraits/build_portraits.py            # only new/changed images
uv run tools/portraits/build_portraits.py --force    # rebuild everything
```

The first run downloads Python 3.13 plus PyTorch, rembg and Depth Anything V2, and the
model weights. Expect a few minutes on CPU per image, then much faster runs from cache.

Useful flags:

```sh
--src art/customers          # input root
--height 1024                # body texture height in px
--work-size 1600             # longest side while processing
--seg-model u2net_human_seg  # faster cut-out, slightly rougher hair
```

## 3. Check the previews

Every portrait gets a `preview.jpg` with:

- **red line** = where the head is cut from the body,
- **yellow dot** = neck pivot the head rotates around,
- **green box** = head texture bounds.

If the cut is wrong (hats, hands near the face, very short hair, extreme angles), add a
manual override keyed by the input path relative to `--src`:

```json
{
  "baddie/close-up.jpg": { "neck": [0.5, 0.62], "height": 1.15, "top": 1.72 },
  "baddie/hand-on-face.jpg": { "noHead": true, "height": 1.15, "top": 1.72 },
  "gamer/cap.jpg": { "noHead": true }
}
```

- `neck`: `[x, y]` as a fraction of the cropped image (x from the left, y down from the
  top) — where the head is cut and pivots.
- `noHead: true`: bake the whole figure into one rigid card. Best when a hand or arm
  crosses where the neck cut would be.
- `height` / `top`: optional in-game card size in world units. The defaults are `1.75`
  for both, so a waist-up card runs from the floor to head height and its photo content
  matches the 3D rigs. Lower close-up cards (e.g. `1.15` with `top: 1.72`) so their
  heads don't dwarf the 3D customers; keep `top - height` below the pass counter (about
  `0.9`) so the cut edge stays hidden.
- `name`: optional display name. When this portrait is picked, it overrides the resume
  name, so the customer is introduced as that person.

The next run rebuilds only the images named in `overrides.json`; use `--force` to rebuild
everything.

## 4. Output

```
assets/customers/<archetype>-<name>/
  body.webp          colour cut-out
  body_depth.png     depth displacement
  head.webp          separate head (when found)
  head_depth.png
  preview.jpg
  meta.json          sizes, pivot, fullBody flag, optional height/top/name
assets/customers/manifest.json
```

`portrait25d.js` loads `manifest.json` on import, preloads every texture, and exposes:

```js
portraitsReady                 // Promise<entries>
pickPortrait(rand, archetype)  // random entry (falls back to any entry)
createPortraitModel(look)      // null if look.portrait is not in the manifest
```

Set `look.portrait = <id>` before creating the model. `look.archetype` only matters for
`pickPortrait`. The model keeps the character contract: feet at `y = 0`, faces `+z`,
~1.75 units tall, `group.userData.bubbleAnchor` above the head, and `update(dt, mood)`
with the standard moods.

The game currently uses portraits for genuine `baddie` customers and keeps the 3D rig
for other archetypes and for disguised scalpers/villains, because their disguise clues
(sunglasses, trench coat, cash bag, GPU pockets) only exist on the 3D model.

## 5. Preview in the gallery

The customer gallery can show either art style:

```
http://localhost:8000/src/characters/gallery.html
http://localhost:8000/src/characters/gallery.html?style=2.5d
```

Add `&mood=angry`, `&cam=game`, `&seed=123`, `&counter=0` or `&focus=N` as before.
