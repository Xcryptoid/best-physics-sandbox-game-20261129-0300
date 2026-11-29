# WRECKYARD — a physics sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![make.fun · rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Xcryptoid/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![make.fun · reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Xcryptoid/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Build with planks, crates, wheels and ropes, then test your build against the demolition orders: topple the star-crate tower with the wrecking ball, bridge the gap so the cart rolls across, or just wreck things in the Free Yard. A verlet physics engine makes wood snap, towers lean and balls swing true.

## Play

Open `game/index.html` in a desktop browser (or serve the folder with `node serve.ts` and open http://localhost:8080).

- **Build mode**: pick a tool from the toolbar — Plank (drag to lay a beam), Crate, Wheel, Rope (click two points to tie them), Ball, Erase. Drag any part to move it. Click the order name to switch orders (or press T / B / F).
- **Play mode**: press Play or Space. The wrecking ball swings, the cart drives, and whatever you built either holds or falls apart. R resets the order.

## Orders

1. **Topple the Tower** — knock every star crate off the ledge with the wrecking ball.
2. **Bridge the Gap** — span the chasm so the cart rolls across to the far platform.
3. **Free Yard** — unlimited parts, no score, no rules.

Fewer parts than par earns three stars.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `game/index.html` — the page; `game/src/` holds the game, one job per file: `config.js` (tuning), `random.js` (seeded RNG), `physics.js` (verlet engine), `parts.js` (part factories), `levels.js` (the three orders), `input.js` (pointer and keyboard), `render.js` (all drawing), `sound.js` (synthesised audio), `shots.js` (staged screenshot scenes), `main.js` (game loop and wiring).
- `screenshots/` — four real renders of the game's own code.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
