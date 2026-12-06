# Rendering performance

Fixed station geometry is combined by material, shadow behavior and vertex layout once during kitchen construction (`stationBatches.js`). Only opaque leaf meshes are eligible. Highlight objects and animation roots/materials are excluded, as are sprites and transparent meshes. Items added during gameplay remain separate, and station roots remain available for placement and interaction.

The particle pool renders only its used range, hides completely when empty, skips idle updates, and resets that range when the last particle expires. Recycled live slots do not increase the active count. Instance matrices use a dynamic draw buffer.

## Verification

Measured in headless Chrome at 1280 × 720, Day 1 with all three customers present, after shader warmup:

| Metric | Before | After |
| --- | ---: | ---: |
| Draw calls per frame | 650 | 235 |
| Resident geometries | 627 | 212 |
| Mesh objects | 680 | 266 |
| Rendered triangles with an empty particle pool | 70,334 | 61,934 |

These counts come from `renderer.info` and scene traversal. Software GPU frame timings vary considerably, so they are not a target-device FPS guarantee. Resolution, shadow quality, customer animation and gameplay timings are unchanged.

Browser regression checks covered etching/pickup, RAM installation in both part orders, selectable two-module RAM, retained animation references and highlights, particle pool overflow/recycling/expiry/restart/reset, and no uploads while the particle pool is empty. The Node campaign and customer-audio suite also passed.
