// The staged scenes behind ?shot=start|collapse|build|result. Each one plays the
// real game forward from a fresh order for a fixed number of steps, steered by a
// small scripted pilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame. No screenshot is posed by hand:
// the result shot only shows its banner when the physics really won the order.
import { STEP } from './config.js';

/**
 * Set the game up for the named shot and return the screen the renderer should
 * show over it. `game` is the live game object from main.js.
 */
export function stageShot(name, game, seed) {
  if (name === 'collapse') return stageCollapse(game);
  if (name === 'build') return stageBuild(game);
  if (name === 'result') return stageResult(game);
  return stageStart(game);
}

function stageStart(game) {
  game.setOrder('topple');
  game.mode = 'build';
  return { banner: null };
}

/** Pull the wrecking ball back along its chain and let go: it swings into the tower. */
function swingBall(game) {
  const ball = game.parts.find((p) => p.kind === 'ball');
  if (!ball) return;
  const anchor = game.scene.crane.anchor;
  const p = ball.points[0];
  const chain = Math.hypot(p.x - anchor.x, p.y - anchor.y);
  const pull = 1.2;
  p.x = anchor.x - chain * Math.sin(pull);
  p.y = anchor.y + chain * Math.cos(pull);
  // Tangential velocity, along the arc toward the bottom, so the rope stays taut.
  p.px = p.x - 12 * Math.cos(pull);
  p.py = p.y - 12 * Math.sin(pull);
}

/** The ball released, swung into the tower, the tower coming apart. The pilot
 * pumps the swing at every left extreme, the way a player would, and the frame
 * is taken as the first star crate is falling off the ledge — the stack visibly
 * breaking, not sitting pretty and not already rubble. */
function stageCollapse(game) {
  game.setOrder('topple');
  game.mode = 'play';
  swingBall(game);
  pumpSwing(game, 620);
  return { banner: null };
}

/** Step the game forward, re-pulling the ball at each left extreme. */
function pumpSwing(game, steps) {
  const ball = game.parts.find((p) => p.kind === 'ball');
  const anchor = game.scene.crane.anchor;
  for (let i = 0; i < steps; i += 1) {
    game.tick(STEP);
    if (game.scene.checkWin()) break;
    if (ball) {
      const p = ball.points[0];
      const vx = (p.x - p.px) / STEP;
      if (p.x < anchor.x - 100 && vx > -50 && vx < 150) {
        const dx = p.x - anchor.x;
        const dy = p.y - anchor.y;
        const len = Math.hypot(dx, dy) || 1;
        p.px -= 12 * (dy / len);
        p.py += 12 * (dx / len);
      }
    }
  }
}

/** The bridge order mid-build: a half-finished span and a ghost plank being laid. */
function stageBuild(game) {
  game.setOrder('bridge');
  game.mode = 'build';
  game.placePlank({ x: 520, y: 520 }, { x: 640, y: 500 });
  game.placePlank({ x: 640, y: 500 }, { x: 700, y: 505 });
  game.ghost = { from: { x: 700, y: 505 }, to: { x: 790, y: 520 } };
  game.input.tool = 'plank';
  return { banner: null };
}

/** The same swing played out to the end, pumped each time it comes home: the pilot
 * pulls the ball back again at every left extreme, the way a player would, until
 * the stars are down and the banner is up. */
function stageResult(game) {
  game.setOrder('topple');
  game.mode = 'play';
  swingBall(game);
  pumpSwing(game, 1200);
  if (game.scene.checkWin()) game.completeOrder();
  return { banner: game.banner };
}
