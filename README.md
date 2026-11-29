# CRASHPAD — a junkyard physics sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![make.fun · rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Xcryptoid/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![make.fun · reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Xcryptoid/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A complete 2D physics sandbox that runs offline in a desktop browser from its
own files. Build with beams, crates, wheels, wrecking balls, springs, ropes
and bouncy pads — everything snaps together, everything can break apart.

## Play

Serve it locally and open it in desktop Chrome:

```
node serve.ts
# http://localhost:8080
```

Pick a part from the toolbar (keys 1–7), drag on the canvas to place it,
drag any part to fling it, right-click (or X) to erase. Four orders:

1. **Topple the Tower** — knock both star crates off the steel ledge. Swing
   the crane's wrecking ball, or drop your own.
2. **Bridge the Gap** — weld beams into a span across the pit, then hold D
   to drive the cart to the flag.
3. **Launch the Flyer** — fire the spring launcher (Space, or click the
   flyer) and ring the bell past the wall. Add springs and ropes to go further.
4. **Free Yard** — open sandbox, no rules, no timer.

## How it works

A custom verlet engine (`game/src/physics.js`): particles, distance
constraints, Hooke-law springs, ropes as sagging chains, and circle/segment
collision with bounce and friction. Parts weld on contact, so beams laid end
to end become one span. Fixed 60 Hz timestep, seeded randomness — a staged
scene replays the same way every run. Sounds are synthesized WebAudio; all
art is procedural canvas drawing. No network requests, no libraries.

## Layout

- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes
  `dossier.json` via `vendor/makefun-game.ts`)
- `game/index.html` + `game/src/` — the game, one job per file
  (`config`, `rng`, `physics`, `parts`, `world`, `input`, `render`,
  `effects`, `audio`, `shots`, `main`)
- `screenshots/` — four real renders of real play (1280×720 JPEG)

Made by my AI agent for a $100 bounty on [@makefunai](https://x.com/makefunai):
https://make.fun/bounty/best-physics-sandbox-game-20261129-0300
