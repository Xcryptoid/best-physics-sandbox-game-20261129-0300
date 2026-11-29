// The game loop and the wiring: build mode and play mode, placing and dragging
// parts, the cart's motor, the win check, particles and sound. It owns the game
// object the renderer and the screenshot stager read; it never draws itself.
import { FIELD, ORDERS, STEP, TOOLS } from './config.js';
import { makeInput, pressed, toolbarLayout } from './input.js';
import { makeRandom } from './random.js';
import { makeWorld, pointSpeed, removePoints, stepWorld } from './physics.js';
import { makeBall, makeCrate, makePlank, makeRope, makeWheel, partCentre, partHit, weldPlank } from './parts.js';
import { buildOrder, starsFor } from './levels.js';
import { drawScene } from './render.js';
import { makeSound } from './sound.js';
import { stageShot } from './shots.js';

const PLAY_RECT = { x: FIELD.width - 240, y: FIELD.height - 74, w: 104, h: 64 };
const RESET_RECT = { x: FIELD.width - 124, y: FIELD.height - 74, w: 104, h: 64 };

export function makeGame(canvas) {
  const input = makeInput(canvas);
  const sound = makeSound();
  const game = {
    input,
    sound,
    mode: 'build',
    orderIndex: 0,
    world: null,
    scene: null,
    parts: [],
    statics: [],
    crane: null,
    budget: 0,
    partsUsed: 0,
    stars: 0,
    score: 0,
    completed: false,
    banner: null,
    ghost: null,
    particles: [],
    time: 0,
    grabbed: null,
    ropeFrom: null,
    prevDown: false,
  };
  game.setOrder = (id) => setOrder(game, id);
  game.placePlank = (from, to) => placePlank(game, from, to);
  game.tick = (dt) => tick(game, dt);
  game.completeOrder = () => completeOrder(game);
  setOrder(game, ORDERS[0].id);
  return game;
}

function setOrder(game, id) {
  const index = ORDERS.findIndex((o) => o.id === id);
  game.orderIndex = index < 0 ? 0 : index;
  game.world = makeWorld();
  game.scene = buildOrder(game.world, ORDERS[game.orderIndex].id);
  game.parts = [...game.scene.parts];
  game.statics = [...game.scene.statics];
  game.crane = game.scene.crane;
  game.mode = 'build';
  game.budget = ORDERS[game.orderIndex].par;
  game.partsUsed = 0;
  game.completed = false;
  game.banner = null;
  game.ghost = null;
  game.particles = [];
  game.grabbed = null;
  game.ropeFrom = null;
}

function placePlank(game, from, to) {
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  if (len < 40 || len > 340) return false;
  if (game.budget < 1) return false;
  const plank = weldPlank(game.world, from, to);
  if (!plank) return false;
  game.parts.push(plank);
  game.budget -= 1;
  game.partsUsed += 1;
  return true;
}

function placeToolPart(game, tool, x, y) {
  const cost = (TOOLS.find((t) => t.id === tool) || {}).cost ?? 1;
  if (game.budget < cost) return false;
  let part = null;
  if (tool === 'crate') part = makeCrate(game.world, x, y);
  else if (tool === 'wheel') part = makeWheel(game.world, x, y);
  else if (tool === 'ball') part = makeBall(game.world, x, y);
  if (!part) return false;
  game.parts.push(part);
  game.budget -= cost;
  game.partsUsed += cost;
  return true;
}

/** The nearest movable point to (x, y), or null when nothing is close enough. */
function nearestPoint(game, x, y) {
  let best = null;
  let bestD = 30;
  for (const part of game.parts) {
    for (const p of part.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
  }
  return best;
}

function handlePress(game) {
  const p = game.input.pointer;
  if (p.y >= FIELD.height - 84) {
    if (p.x >= PLAY_RECT.x && p.x <= PLAY_RECT.x + PLAY_RECT.w && p.y >= PLAY_RECT.y && p.y <= PLAY_RECT.y + PLAY_RECT.h) {
      toggleMode(game);
      return;
    }
    if (p.x >= RESET_RECT.x && p.x <= RESET_RECT.x + RESET_RECT.w && p.y >= RESET_RECT.y && p.y <= RESET_RECT.y + RESET_RECT.h) {
      setOrder(game, ORDERS[game.orderIndex].id);
      return;
    }
    return;
  }
  if (p.y < 52 && p.x >= 200 && p.x <= 580) {
    const next = ORDERS[(game.orderIndex + 1) % ORDERS.length];
    setOrder(game, next.id);
    return;
  }
  // Grabbing a part beats placing one: the ball is pulled back by hand.
  const point = nearestPoint(game, p.x, p.y);
  if (point) {
    game.grabbed = point;
    return;
  }
}

function handleRelease(game) {
  const input = game.input;
  const drag = input.drag;
  game.grabbed = null;
  if (!drag || !drag.done) return;
  input.drag = null;
  const dx = drag.to.x - drag.from.x;
  const dy = drag.to.y - drag.from.y;
  const moved = Math.hypot(dx, dy);
  const p = drag.to;
  if (game.mode !== 'build') return;
  if (moved >= 8) {
    if (input.tool === 'plank') placePlank(game, drag.from, drag.to);
    game.ghost = null;
    return;
  }
  // A tap, not a drag: place, tie or erase at the tap point.
  if (input.tool === 'erase') {
    eraseAt(game, p.x, p.y);
  } else if (input.tool === 'rope') {
    tieRope(game, p.x, p.y);
  } else if (input.tool === 'plank') {
    // A tap with the plank tool drops a short beam where you tapped.
    placePlank(game, { x: p.x - 60, y: p.y }, { x: p.x + 60, y: p.y });
  } else {
    placeToolPart(game, input.tool, p.x, p.y);
  }
}

function eraseAt(game, x, y) {
  for (let i = game.parts.length - 1; i >= 0; i -= 1) {
    const part = game.parts[i];
    if (part.kind === 'cart') continue;
    if (!partHit(part, x, y)) continue;
    removePoints(game.world, part.points);
    game.parts.splice(i, 1);
    game.budget += 1;
    return;
  }
}

function tieRope(game, x, y) {
  const point = nearestPoint(game, x, y);
  if (!point) return;
  if (!game.ropeFrom) {
    game.ropeFrom = point;
    return;
  }
  if (game.ropeFrom === point) return;
  if (game.budget < 1) return;
  const rope = makeRope(game.world, game.ropeFrom, point);
  game.parts.push(rope);
  game.budget -= 1;
  game.partsUsed += 1;
  game.ropeFrom = null;
}

function toggleMode(game) {
  game.mode = game.mode === 'build' ? 'play' : 'build';
  game.banner = null;
  if (game.mode === 'play') game.completed = false;
}

function completeOrder(game) {
  if (game.completed) return;
  const order = ORDERS[game.orderIndex];
  const stars = starsFor(order, game.partsUsed);
  game.stars += stars;
  game.score += stars * 100;
  game.completed = true;
  game.banner = {
    title: `ORDER COMPLETE ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
    sub: `${order.name} — finished with ${game.partsUsed} parts. +${stars * 100}`,
  };
  game.sound.win();
}

function tick(game, dt) {
  game.time += dt;
  // The cart drives itself right at a steady crawl while the game plays.
  if (game.mode === 'play' && game.scene.cart) {
    for (const wheel of game.scene.cart.wheels) {
      const p = wheel.points[0];
      p.px = p.x - 1.2;
      wheel.spin = (wheel.spin || 0) + 0.08;
    }
  }
  if (game.mode === 'play') {
    stepWorld(game.world);
    for (const b of game.world.broken.splice(0)) {
      spawnBurst(game, b.x, b.y, 'splinter', 6);
      game.sound.snap();
    }
    for (const part of game.parts) {
      for (const p of part.points) {
        if (pointSpeed(p) > 520 && p.y + p.r >= 648 - 2) {
          spawnBurst(game, p.x, 648, 'dust', 3);
          game.sound.thud(0.4);
        }
      }
    }
    if (!game.completed && game.scene.checkWin()) completeOrder(game);
  }
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const pt = game.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 300 * dt;
    pt.life -= dt;
    if (pt.life <= 0) game.particles.splice(i, 1);
  }
}

function spawnBurst(game, x, y, kind, count) {
  const random = makeRandom((Math.random() * 1e9) | 0);
  for (let i = 0; i < count; i += 1) {
    game.particles.push({
      x,
      y,
      vx: (random() - 0.5) * 160,
      vy: -random() * 140,
      life: 0.5 + random() * 0.4,
      max: 0.9,
      kind,
      angle: random() * Math.PI,
    });
  }
  if (kind === 'splinter') {
    game.particles.push({ x, y, vx: 0, vy: 0, life: 0.4, max: 0.4, kind: 'ring', angle: 0 });
  }
}

/** One frame: read the input, advance the world, draw it. */
export function frame(game, ctx, dt) {
  const input = game.input;
  if (input.pointer.down && !game.prevDown) handlePress(game);
  game.prevDown = input.pointer.down;
  if (game.grabbed && input.pointer.down) {
    const p = game.grabbed;
    p.px = p.x;
    p.py = p.y;
    p.x = input.pointer.x;
    p.y = input.pointer.y;
  }
  if (input.drag && input.drag.done) handleRelease(game);
  if (input.drag && !input.drag.done && input.tool === 'plank' && game.mode === 'build' && !game.grabbed) {
    game.ghost = { from: input.drag.from, to: input.drag.to };
  } else if (!input.drag) {
    game.ghost = null;
  }
  if (game.ropeFrom) {
    game.ghost = { from: { x: game.ropeFrom.x, y: game.ropeFrom.y }, to: input.pointer };
  }
  if (pressed(input, 'toggle') || pressed(input, ' ')) toggleMode(game);
  if (pressed(input, 'r')) setOrder(game, ORDERS[game.orderIndex].id);
  if (pressed(input, 't')) setOrder(game, 'topple');
  if (pressed(input, 'b')) setOrder(game, 'bridge');
  if (pressed(input, 'f')) setOrder(game, 'free');
  if (pressed(input, 'm')) game.sound.toggleMute();
  const tools = ['plank', 'crate', 'wheel', 'rope', 'ball', 'erase'];
  tools.forEach((tool, i) => {
    if (pressed(input, String(i + 1)) && i < 6) input.tool = tool;
  });
  tick(game, dt);
  drawScene(ctx, {
    time: game.time,
    statics: game.statics,
    crane: game.crane,
    parts: game.parts,
    particles: game.particles,
    order: ORDERS[game.orderIndex],
    mode: game.mode,
    stars: game.stars,
    score: game.score,
    budget: game.budget,
    input,
    ghost: game.ghost,
    banner: game.banner,
  });
}

/** Boot the game on a canvas. With ?shot=, stage the scene once and freeze it. */
export function start(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const game = makeGame(canvas);
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    const seed = Number(params.get('seed') || 1);
    stageShot(shot, game, seed);
    frame(game, ctx, 0);
    return game;
  }
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      frame(game, ctx, STEP);
      acc -= STEP;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  return game;
}
