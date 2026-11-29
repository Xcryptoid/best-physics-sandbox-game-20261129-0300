// CRASHPAD — the world: order scenes, spawning, win checks, and the cart
// and launcher controls. One job: own the state of a game session. It never
// draws anything and never reads the mouse; input.js drives it.

import { Engine, makeParticle, makeSegment, makeSpring } from './physics.js';
import {
  spawnBeam, spawnBlock, spawnStarCrate, spawnWheel, spawnBall,
  spawnSpring, spawnRope, spawnPad, pinParticle, joinParticles,
} from './parts.js';
import { GROUND_Y, VIEW_W, VIEW_H, MAX_PARTS, ORDERS } from './config.js';

export class World {
  constructor() {
    this.engine = new Engine();
    this.parts = [];
    this.orderId = 'topple';
    this.won = false;
    this.stepCount = 0;
    this.driving = false;
    this.launcher = null; // { ball, anchor, latch, spring }
    this.starCrates = [];
    this.cart = null; // { body, wheels }
    this.bell = null;
    this.grabbed = null;
    this.selectOrder('topple');
  }

  // ---- orders ----------------------------------------------------------

  selectOrder(id) {
    this.orderId = id;
    this.won = false;
    this.stepCount = 0;
    this.driving = false;
    this.launcher = null;
    this.starCrates = [];
    this.cart = null;
    this.bell = null;
    this.grabbed = null;
    this.engine = new Engine();
    this.parts = [];
    const E = this.engine;
    E.addSegment(makeSegment(0, GROUND_Y, VIEW_W, GROUND_Y, { kind: 'ground', bounce: 0.1, friction: 0.5, rest: [0, -1] }));
    // Side walls keep every part on screen — nothing flies out of the yard.
    E.addSegment(makeSegment(0, 0, 0, VIEW_H, { kind: 'steel', rest: [1, 0] }));
    E.addSegment(makeSegment(VIEW_W, 0, VIEW_W, VIEW_H, { kind: 'steel', rest: [-1, 0] }));
    if (id === 'topple') this.buildTopple(E);
    else if (id === 'bridge') this.buildBridge(E);
    else if (id === 'launch') this.buildLaunch(E);
    else this.buildFree(E);
  }

  buildTopple(E) {
    // A steel ledge on the right, a block tower on it, two star crates on top.
    E.addSegment(makeSegment(760, 480, 1080, 480, { kind: 'steel', bounce: 0.1, rest: [0, -1] }));
    E.addSegment(makeSegment(760, 480, 760, GROUND_Y, { kind: 'steel', rest: [-1, 0] }));
    E.addSegment(makeSegment(1080, 480, 1080, GROUND_Y, { kind: 'steel', rest: [1, 0] }));
    // Tower: two crates, one crate, two star crates. It starts asleep —
    // it was built at rest, and it stays put until something hits it.
    const tower = [
      this.addPart(spawnBlock(E, 830, 452)),
      this.addPart(spawnBlock(E, 890, 452)),
      this.addPart(spawnBlock(E, 860, 396)),
    ];
    this.starCrates.push(this.addPart(spawnStarCrate(E, 830, 340, 'A')));
    this.starCrates.push(this.addPart(spawnStarCrate(E, 890, 340, 'B')));
    for (const part of [...tower, ...this.starCrates]) {
      for (const p of part.particles) { p.sleep = true; p.rest = 99; }
    }
    // The wrecker: a crane hook over the yard, a rope, a heavy ball to swing.
    const hook = pinParticle(E, 560, 80);
    const rope = spawnRope(E, 560, 80, 560, 300, 6);
    this.addPart(rope);
    const ball = spawnBall(E, 560, 316, 22);
    this.addPart(ball);
    joinParticles(E, rope.particles[rope.particles.length - 1], ball.particles[0], 1);
    // A few spare blocks on the ground to build with.
    this.addPart(spawnBlock(E, 120, 620));
    this.addPart(spawnBlock(E, 200, 620));
  }

  buildBridge(E) {
    // Two cliffs and a pit between them; the cart starts on the left cliff.
    E.addSegment(makeSegment(0, GROUND_Y, 430, GROUND_Y, { kind: 'ground', bounce: 0.1, friction: 0.5, rest: [0, -1] }));
    E.addSegment(makeSegment(850, GROUND_Y, VIEW_W, GROUND_Y, { kind: 'ground', bounce: 0.1, friction: 0.5, rest: [0, -1] }));
    E.addSegment(makeSegment(430, GROUND_Y, 430, 700, { kind: 'steel', rest: [1, 0] }));
    E.addSegment(makeSegment(850, GROUND_Y, 850, 700, { kind: 'steel', rest: [-1, 0] }));
    E.addSegment(makeSegment(430, 700, 850, 700, { kind: 'steel', rest: [0, -1] }));
    // The flag the cart must reach, on the right cliff. Drawn only — the
    // pole is not a physics segment, so it can never block the cart.
    // The cart: a crate body riding on two wheels, joined by axles. The body
    // sits high so the wheels carry it; the wheels rest on the ground.
    const body = spawnBlock(E, 300, 572, 56);
    const w1 = spawnWheel(E, 282, 624, 24);
    const w2 = spawnWheel(E, 318, 624, 24);
    joinParticles(E, body.particles[3], w1.particles[0], 1);
    joinParticles(E, body.particles[2], w2.particles[0], 1);
    this.cart = { body, wheels: [w1, w2] };
    this.addPart(body); this.addPart(w1); this.addPart(w2);
    // Spare beams on the left cliff, ready to bridge with.
    this.addPart(spawnBeam(E, 120, 640, 220, 640));
    this.addPart(spawnBeam(E, 120, 620, 220, 620));
  }

  buildLaunch(E) {
    // A tall steel wall; the bell hangs past it. The flyer must clear the wall.
    E.addSegment(makeSegment(700, 300, 700, GROUND_Y, { kind: 'steel', rest: [-1, 0] }));
    E.addSegment(makeSegment(700, 300, 760, 300, { kind: 'steel', rest: [0, -1] }));
    E.addSegment(makeSegment(760, 300, 760, GROUND_Y, { kind: 'steel', rest: [1, 0] }));
    this.bell = { x: 940, y: 430, r: 42 };
    // The launcher: a ground anchor below-left of the flyer, a compressed
    // spring, and the flyer ball held by a latch. Click the latch (or press
    // Space) to fire. The spring lets go once it has delivered its push,
    // so the flyer sails free over the wall instead of being yanked back.
    const anchor = pinParticle(E, 450, 640);
    const ball = spawnBall(E, 470, 560, 17);
    this.addPart(ball);
    const spring = E.addSpring(makeSpring(anchor, ball.particles[0], 210, 0.04));
    const catchP = pinParticle(E, 470, 560);
    const latch = { a: catchP, b: ball.particles[0], rest: 0, stiff: 1 };
    E.constraints.push(latch);
    this.launcher = { ball, anchor, catchP, latch, spring, fired: false };
    // A bouncy pad in the yard and a spare spring, for players who build more.
    this.addPart(spawnPad(E, 200, 648, 110));
    this.addPart(spawnSpring(E, 120, 600, 200, 540));
  }

  buildFree(E) {
    // Open yard: a ledge, a ramp, and a few starter parts. No win condition.
    E.addSegment(makeSegment(900, 540, 1180, 540, { kind: 'steel', bounce: 0.1, rest: [0, -1] }));
    E.addSegment(makeSegment(900, 540, 900, GROUND_Y, { kind: 'steel', rest: [-1, 0] }));
    E.addSegment(makeSegment(1180, 540, 1180, GROUND_Y, { kind: 'steel', rest: [1, 0] }));
    E.addSegment(makeSegment(60, GROUND_Y, 320, 560, { kind: 'steel', bounce: 0.2, rest: [-0.32, -0.95] }));
    // The ledge crates start asleep: they were built at rest.
    for (const part of [this.addPart(spawnBlock(E, 1000, 512)), this.addPart(spawnBlock(E, 1080, 512))]) {
      for (const p of part.particles) { p.sleep = true; p.rest = 99; }
    }
    this.addPart(spawnWheel(E, 620, 622, 26));
    this.addPart(spawnBall(E, 700, 620, 17));
    this.addPart(spawnPad(E, 420, 648, 110));
  }

  // ---- spawning --------------------------------------------------------

  addPart(part) {
    if (!part) return null;
    this.parts.push(part);
    return part;
  }

  get order() { return ORDERS.find((o) => o.id === this.orderId); }

  spawn(type, x1, y1, x2, y2) {
    if (this.parts.length >= MAX_PARTS) return null;
    const E = this.engine;
    let part = null;
    if (type === 'beam') part = spawnBeam(E, x1, y1, x2, y2);
    else if (type === 'block') part = spawnBlock(E, x1, y1);
    else if (type === 'wheel') part = spawnWheel(E, x1, y1);
    else if (type === 'ball') part = spawnBall(E, x1, y1);
    else if (type === 'spring') part = spawnSpring(E, x1, y1, x2, y2);
    else if (type === 'rope') part = spawnRope(E, x1, y1, x2, y2);
    else if (type === 'pad') part = spawnPad(E, x1, y1);
    if (!part) return null;
    this.addPart(part);
    // Weld: a beam, spring or rope end that lands on another structural
    // part snaps to it, so beams laid end to end become one span and a
    // rope can hang a beam. Balls and wheels never weld — they stay loose.
    if (type === 'beam' || type === 'spring' || type === 'rope') {
      const weldable = new Set(['beam', 'spring', 'rope', 'block', 'pad', 'star']);
      const ends = type === 'rope' ? [part.particles[0], part.particles[part.particles.length - 1]]
        : [part.particles[0], part.particles[part.particles.length - 1]];
      for (const end of ends) {
        for (const other of this.parts) {
          if (other === part || !weldable.has(other.kind)) continue;
          for (const q of other.particles) {
            if (Math.hypot(q.x - end.x, q.y - end.y) < 16) {
              joinParticles(E, end, q, 1);
            }
          }
        }
      }
    }
    return part;
  }

  // Run n fixed steps at once (used by shot staging and the play-test).
  stepN(n) {
    for (let i = 0; i < n; i++) this.step();
  }

  removeAt(x, y) {
    // Remove the part whose nearest particle is within 26 px of the click.
    let best = null, bestD = 26;
    for (const part of this.parts) {
      for (const p of part.particles) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = part; }
      }
    }
    if (!best) return false;
    for (const p of best.particles) this.engine.removeParticle(p);
    this.parts = this.parts.filter((p) => p !== best);
    if (this.starCrates.includes(best)) this.starCrates = this.starCrates.filter((p) => p !== best);
    return true;
  }

  // ---- interaction -----------------------------------------------------

  grabAt(x, y) {
    let best = null, bestD = 30;
    for (const p of this.engine.particles) {
      if (p.pinned) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) this.engine.wakeNear(best.x, best.y);
    this.grabbed = best;
    return best;
  }

  moveGrabbed(x, y) {
    if (!this.grabbed) return;
    this.grabbed.x = x; this.grabbed.y = y;
  }

  releaseGrabbed(vx = 0, vy = 0) {
    if (!this.grabbed) return;
    this.grabbed.ox = this.grabbed.x - vx;
    this.grabbed.oy = this.grabbed.y - vy;
    this.grabbed = null;
  }

  setDrive(on) {
    this.driving = on;
    if (on && this.cart) {
      for (const w of this.cart.wheels) this.engine.wakeNear(w.particles[0].x, w.particles[0].y, 120);
      this.engine.wakeNear(this.cart.body.particles[0].x, this.cart.body.particles[0].y, 120);
    }
  }

  releaseLauncher() {
    const L = this.launcher;
    if (!L || L.fired) return false;
    L.fired = true;
    // Cut the latch: the compressed spring fires the flyer.
    const i = this.engine.constraints.indexOf(L.latch);
    if (i >= 0) this.engine.constraints.splice(i, 1);
    this.engine.removeParticle(L.catchP);
    this.engine.wakeNear(L.ball.particles[0].x, L.ball.particles[0].y, 120);
    return true;
  }

  // ---- simulation ------------------------------------------------------

  step() {
    if (this.driving && this.cart) {
      // The cart's wheels get a rightward push, like a little motor. The
      // drive re-wakes the cart every step: a stalled cart must not be
      // allowed to fall asleep under its own push.
      for (const w of this.cart.wheels) this.engine.wakeNear(w.particles[0].x, w.particles[0].y, 120);
      this.engine.wakeNear(this.cart.body.particles[0].x, this.cart.body.particles[0].y, 120);
      for (const w of this.cart.wheels) {
        const p = w.particles[0];
        p.ox -= 1.4;
        if (p.x - p.ox > 7) p.ox = p.x - 7; // top speed
      }
    }
    // The launcher lets go of the flyer once the spring has pushed it
    // most of the way out: after that the flyer is a free projectile.
    if (this.launcher && this.launcher.fired && this.launcher.spring) {
      const L = this.launcher;
      const b = L.ball.particles[0];
      const dist = Math.hypot(b.x - L.anchor.x, b.y - L.anchor.y);
      if (dist > 170) {
        const i = this.engine.springs.indexOf(L.spring);
        if (i >= 0) this.engine.springs.splice(i, 1);
        L.spring = null;
      }
    }
    this.engine.step();
    this.stepCount++;
    if (!this.won) this.checkWin();
    return this.engine.impacts;
  }

  checkWin() {
    if (this.orderId === 'topple') {
      // Both star crates must be off the tower: below the top of its base
      // crates (y > 440). A star resting on the ledge or the ground counts
      // — the tower is toppled either way; a star still stacked on the
      // base crates does not.
      const fallen = this.starCrates.filter((s) => {
        const c = this.centerOf(s);
        return c.y > 440;
      });
      if (this.starCrates.length === 2 && fallen.length === 2) this.won = true;
    } else if (this.orderId === 'bridge') {
      const c = this.centerOf(this.cart.body);
      if (c.x > 900) this.won = true;
    } else if (this.orderId === 'launch') {
      const b = this.launcher.ball.particles[0];
      const d = Math.hypot(b.x - this.bell.x, b.y - this.bell.y);
      if (d < this.bell.r + 20) this.won = true;
    }
  }

  centerOf(part) {
    let x = 0, y = 0;
    for (const p of part.particles) { x += p.x; y += p.y; }
    return { x: x / part.particles.length, y: y / part.particles.length };
  }

  // ---- test helpers ----------------------------------------------------

  state() {
    return {
      order: this.orderId,
      won: this.won,
      step: this.stepCount,
      parts: this.parts.length,
      particles: this.engine.particles.length,
      stars: this.starCrates.map((s) => this.centerOf(s)),
      cart: this.cart ? this.centerOf(this.cart.body) : null,
      ball: this.launcher ? { x: this.launcher.ball.particles[0].x, y: this.launcher.ball.particles[0].y } : null,
      bell: this.bell,
    };
  }
}
