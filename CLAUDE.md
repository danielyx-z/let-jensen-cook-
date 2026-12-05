# Let Jensen Cook

Read `PLAN.md` first: it covers the game design, code map, file ownership per team lane, cross-module contracts and the roadmap.

- Run: `python3 -m http.server 8000` → http://localhost:8000 (`?start=1` solo, `?start=2` co-op skips the menu).
- Three.js r160 via CDN import map. Plain ES modules, no build step, no asset files.
- Stay inside your lane's files. Update `PLAN.md` §9 when you change a contract.
