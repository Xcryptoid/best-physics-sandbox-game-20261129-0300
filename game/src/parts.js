// CRASHPAD — part factories. One job: turn a spawn request into particles,
// constraints and springs in the engine, and describe how each part draws.
// Every part is built from the same atoms, so a beam can hold a rope that
// holds a ball that knocks a star crate off a tower.

import { makeParticle, makeConstraint, makeSpring } from './physics.js';

function link(engine, a, b, rest, stiff = 1) {
  return engine.addConstraint(makeConstraint(a, b, rest, stiff));
}

// A wooden beam between two points: end particles plus a middle particle,
// so the beam bends a little like wood and a wheel can roll along it.
// Dragging its length sets the span; longer beams sag a little, like wood.
export function spawnBeam(engine, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 24) return null;
  const a = engine.addParticle(makeParticle(x1, y1, { r: 3 }));
  const m = engine.addParticle(makeParticle((x1 + x2) / 2, (y1 + y2) / 2, { r: 3 }));
  const b = engine.addParticle(makeParticle(x2, y2, { r: 3 }));
  link(engine, a, m, len / 2, 1);
  link(engine, m, b, len / 2, 1);
  return { kind: 'beam', particles: [a, m, b], len };
}

// A square crate: four corners, edges plus both diagonals, so it keeps its shape.
export function spawnBlock(engine, cx, cy, size = 56) {
  const h = size / 2;
  const c = [
    engine.addParticle(makeParticle(cx - h, cy - h, { r: 4 })),
    engine.addParticle(makeParticle(cx + h, cy - h, { r: 4 })),
    engine.addParticle(makeParticle(cx + h, cy + h, { r: 4 })),
    engine.addParticle(makeParticle(cx - h, cy + h, { r: 4 })),
  ];
  const edge = size, diag = size * Math.SQRT2;
  link(engine, c[0], c[1], edge); link(engine, c[1], c[2], edge);
  link(engine, c[2], c[3], edge); link(engine, c[3], c[0], edge);
  link(engine, c[0], c[2], diag); link(engine, c[1], c[3], diag);
  return { kind: 'block', particles: c, size };
}

// A star crate: a block with a star painted on it. Orders watch these.
export function spawnStarCrate(engine, cx, cy, id) {
  const part = spawnBlock(engine, cx, cy, 56);
  part.kind = 'star';
  part.id = id;
  part.particles.forEach((p) => { p.tag = `star:${id}`; });
  return part;
}

// A wheel: one heavy circle particle that rolls. Attach it to a beam end
// with an axle (a constraint) and you have a cart.
export function spawnWheel(engine, cx, cy, r = 26) {
  const p = engine.addParticle(makeParticle(cx, cy, { r, invMass: 0.8 }));
  return { kind: 'wheel', particles: [p], r };
}

// A heavy ball: one dense circle, the sandbox's wrecking tool.
export function spawnBall(engine, cx, cy, r = 17) {
  const p = engine.addParticle(makeParticle(cx, cy, { r, invMass: 0.45 }));
  return { kind: 'ball', particles: [p], r };
}

// A spring between two points: a soft link that pushes back when squeezed.
// Rest length is SHORTER than the span it is drawn at, so a spring placed
// stretched-out pulls, and one placed squashed shoves — the launch trick.
export function spawnSpring(engine, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 30) return null;
  const a = engine.addParticle(makeParticle(x1, y1, { r: 4 }));
  const b = engine.addParticle(makeParticle(x2, y2, { r: 4 }));
  const s = engine.addSpring(makeSpring(a, b, Math.max(28, len * 0.55), 0.05));
  return { kind: 'spring', particles: [a, b], spring: s, rest: s.rest };
}

// A rope between two points: a chain of small particles, slack in the middle
// so it hangs in a catenary. Ends can be pinned to the world or to a part.
export function spawnRope(engine, x1, y1, x2, y2, links = 7) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 30) return null;
  const pts = [];
  for (let i = 0; i <= links; i++) {
    const t = i / links;
    // Sag: the middle dips below the straight line.
    const sag = Math.sin(t * Math.PI) * len * 0.18;
    pts.push(engine.addParticle(makeParticle(
      x1 + (x2 - x1) * t,
      y1 + (y2 - y1) * t + sag,
      { r: 2 },
    )));
  }
  const segLen = (len * 1.06) / links;
  for (let i = 0; i < links; i++) link(engine, pts[i], pts[i + 1], segLen, 1);
  return { kind: 'rope', particles: pts };
}

// A bouncy pad: two pinned feet and a springy bar between them. Anything
// that lands on the bar gets thrown back up — a trampoline you can place
// anywhere, even mid-air.
export function spawnPad(engine, cx, cy, w = 110) {
  const h = w / 2;
  const a = engine.addParticle(makeParticle(cx - h, cy, { pinned: true }));
  const b = engine.addParticle(makeParticle(cx + h, cy, { pinned: true }));
  const mid = engine.addParticle(makeParticle(cx, cy, { r: 3, invMass: 0.7 }));
  link(engine, a, mid, h, 0.9);
  link(engine, mid, b, h, 0.9);
  return { kind: 'pad', particles: [a, mid, b], w };
}

// Pin a particle to a fixed point (a crane hook, a wall mount).
export function pinParticle(engine, x, y) {
  return engine.addParticle(makeParticle(x, y, { pinned: true }));
}

// Join two particles with a rigid link — an axle, a weld, a hinge.
export function joinParticles(engine, a, b, stiff = 1) {
  const rest = Math.hypot(b.x - a.x, b.y - a.y);
  return link(engine, a, b, rest, stiff);
}
