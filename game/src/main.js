// CRASHPAD — main loop and staging. One job: run the fixed-timestep loop,
// feed impacts to effects and sound, and expose a test hook so a headless
// browser can prove every order is winnable without a human hand.

import { World } from './world.js';
import { draw } from './render.js';
import { Effects } from './effects.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { stageShot } from './shots.js';
import { VIEW_W, VIEW_H, STEP_MS } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const world = new World();
const effects = new Effects();
const sound = new Sound();

const ui = {
  tool: 'beam',
  dragStart: null,
  dragCurrent: null,
  driving: false,
  totalStars: 0,
  effects,
  selectOrder(id) {
    world.selectOrder(id);
    this.tool = 'beam';
  },
  resetOrder() {
    const id = world.orderId;
    world.selectOrder(id);
  },
};

new Input(canvas, world, ui, sound);

// The ?shot= staging hook: build a scene, run it a fixed number of steps,
// then freeze — so a screenshot is a real render, deterministic, and shows
// the game at its best. ?shot=start|collapse|launch|result
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let frozen = false;
if (shot) {
  stageShot(world, effects, ui, shot);
  frozen = true;
}

let last = performance.now();
let acc = 0;
let prevWon = false;
let paused = false;

function frame(now) {
  requestAnimationFrame(frame);
  if (frozen || paused) {
    draw(ctx, world, effects, ui);
    return;
  }
  acc += Math.min(100, now - last);
  last = now;
  while (acc >= STEP_MS) {
    acc -= STEP_MS;
    const impacts = world.step();
    for (const im of impacts) {
      effects.impact(im.x, im.y, im.power);
      sound.thud(im.power);
    }
    effects.step();
    if (world.won && !prevWon) {
      prevWon = true;
      ui.totalStars += 3;
      effects.burst(VIEW_W / 2, 300);
      effects.floatText(VIEW_W / 2, 260, '★ ★ ★');
      sound.win();
    }
    if (!world.won) prevWon = false;
  }
  draw(ctx, world, effects, ui);
}
requestAnimationFrame(frame);

// Test hook: a headless browser drives the game through this object and
// proves the orders are winnable, the tower is stable, and nothing errors.
window.__crashpad = {
  world,
  ui,
  selectOrder: (id) => ui.selectOrder(id),
  spawn: (type, x1, y1, x2, y2) => world.spawn(type, x1, y1, x2, y2),
  step: (n) => { for (let i = 0; i < n; i++) { const im = world.step(); for (const e of im) effects.impact(e.x, e.y, e.power); effects.step(); } },
  state: () => world.state(),
  parts: () => world.parts.map((p) => ({ kind: p.kind, c: world.centerOf(p) })),
  drive: (on) => { world.setDrive(on); ui.driving = on; },
  fire: () => world.releaseLauncher(),
  won: () => world.won,
  pause: (on) => { paused = on; },
};
