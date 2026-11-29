// The physics: a verlet point-mass engine. Bodies are clouds of points joined by
// sticks; a plank is two points and a stick, a crate is four points with a frame,
// a wheel or a wrecking ball is one heavy point with a radius. Nothing here draws
// or knows about the game rules — it only moves points and reports what snapped.
import { AIR_DRAG, BREAK_CRATE, BREAK_PLANK, FIELD, GRAVITY, GROUND_FRICTION, GROUND_Y, SOLVER_PASSES, STEP, WALL_FRICTION } from './config.js';

/** A point: position now, position a step ago, inverse mass, radius, pinned flag. */
export function makePoint(x, y, invMass, radius) {
  return { x, y, px: x, py: y, invMass, r: radius, pinned: false };
}

/**
 * A stick: two points held at a rest length. `rope` sticks only pull when
 * stretched (they go slack); rigid sticks push and pull. `kind` names the
 * material so the solver knows when it may snap: 'plank', 'crate' or 'rope'.
 */
export function makeStick(a, b, kind) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return { a, b, rest: Math.hypot(dx, dy), kind, rope: kind === 'rope', dead: false };
}

export function makeWorld() {
  return { points: [], sticks: [], segments: [], broken: [], time: 0 };
}

export function addPoint(world, point) {
  world.points.push(point);
  return point;
}

export function addStick(world, stick) {
  world.sticks.push(stick);
  return stick;
}

/**
 * A solid edge: the segment between two points of one rigid part, which other
 * points collide with as a flat face instead of two round dots. Without this a
 * crate stacked on another crate balances on a single point and slides off.
 * `owner` is the set of the part's own points, which never collide with it.
 */
export function addSegment(world, a, b, owner) {
  const segment = { a, b, owner };
  world.segments.push(segment);
  return segment;
}

/** Drop every point and stick of a part out of the world. */
export function removePoints(world, points) {
  const gone = new Set(points);
  world.points = world.points.filter((p) => !gone.has(p));
  world.sticks = world.sticks.filter((s) => !gone.has(s.a) && !gone.has(s.b));
  world.segments = world.segments.filter((s) => !gone.has(s.a) && !gone.has(s.b));
}

/** One fixed step: gravity, verlet integration, then the constraint solver. */
export function stepWorld(world) {
  const dt2 = STEP * STEP;
  for (const p of world.points) {
    if (p.pinned) continue;
    const vx = (p.x - p.px) * AIR_DRAG;
    const vy = (p.y - p.py) * AIR_DRAG;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + GRAVITY * dt2;
  }
  for (let pass = 0; pass < SOLVER_PASSES; pass += 1) {
    solveSticks(world);
    solveCollisions(world);
    solveSegments(world);
    solveBounds(world);
  }
  world.time += STEP;
}

function solveSticks(world) {
  for (const s of world.sticks) {
    if (s.dead) continue;
    const dx = s.b.x - s.a.x;
    const dy = s.b.y - s.a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    if (s.rope && dist <= s.rest) continue;
    const diff = (dist - s.rest) / dist;
    const total = s.a.invMass + s.b.invMass;
    if (total === 0) continue;
    const wa = s.a.invMass / total;
    const wb = s.b.invMass / total;
    s.a.x += dx * diff * wa;
    s.a.y += dy * diff * wa;
    s.b.x -= dx * diff * wb;
    s.b.y -= dy * diff * wb;
    // A rigid stick stretched past its material's limit snaps: the tower falls.
    const limit = s.kind === 'crate' ? BREAK_CRATE : BREAK_PLANK;
    if (!s.rope && dist > s.rest * limit) {
      s.dead = true;
      world.broken.push({ x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2, kind: s.kind });
    }
  }
  if (world.sticks.some((s) => s.dead)) {
    world.sticks = world.sticks.filter((s) => !s.dead);
  }
}

function solveCollisions(world) {
  const pts = world.points;
  // Points joined by a stick never collide: the stick already holds them apart,
  // and their own radii would only fight it (a cart's wheels against its body).
  const joined = new Set();
  for (const s of world.sticks) {
    const a = pts.indexOf(s.a);
    const b = pts.indexOf(s.b);
    if (a >= 0 && b >= 0) joined.add(a < b ? `${a}:${b}` : `${b}:${a}`);
  }
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    for (let j = i + 1; j < pts.length; j += 1) {
      if (joined.has(`${i}:${j}`)) continue;
      const b = pts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const dist = Math.sqrt(d2);
      const push = (min - dist) / dist;
      const total = a.invMass + b.invMass;
      if (total === 0) continue;
      const wa = a.invMass / total;
      const wb = b.invMass / total;
      const nx = dx / dist;
      const ny = dy / dist;
      a.x -= dx * push * wa;
      a.y -= dy * push * wa;
      b.x += dx * push * wb;
      b.y += dy * push * wb;
      // Tangential friction: scrub the relative sideways speed so a crate stacked
      // on two points stays put instead of sliding off like a ball on a ball.
      const rvx = (b.x - b.px) - (a.x - a.px);
      const rvy = (b.y - b.py) - (a.y - a.py);
      const tx = -ny;
      const ty = nx;
      const tv = rvx * tx + rvy * ty;
      const mu = 0.4;
      a.px -= tx * tv * mu * wa;
      a.py -= ty * tv * mu * wa;
      b.px += tx * tv * mu * wb;
      b.py += ty * tv * mu * wb;
    }
  }
}

/**
 * Point against solid edge: the closest point on the segment pushes the point
 * out, and the edge's ends take their share of the push by the lever arm, so a
 * wrecking ball shoves a whole crate instead of bouncing off a ghost wall.
 */
function solveSegments(world) {
  // Points joined to a segment's ends by a stick (a cart's wheels to its body)
  // never collide with that segment: the stick already holds them together.
  const pts = world.points;
  const joined = new Set();
  for (const s of world.sticks) {
    const a = pts.indexOf(s.a);
    const b = pts.indexOf(s.b);
    if (a >= 0 && b >= 0) joined.add(a < b ? `${a}:${b}` : `${b}:${a}`);
  }
  for (const seg of world.segments) {
    const ax = seg.a.x;
    const ay = seg.a.y;
    const dx = seg.b.x - ax;
    const dy = seg.b.y - ay;
    const len2 = dx * dx + dy * dy || 1;
    // The edge belongs to a whole rigid body: its effective inverse mass is the
    // body's, not one corner's — a crate weighs four corners, not one.
    let bodyMass = 0;
    seg.owner.forEach((q) => { bodyMass += 1 / q.invMass; });
    const segInv = bodyMass > 0 ? 1 / bodyMass : 0;
    const ai = pts.indexOf(seg.a);
    const bi = pts.indexOf(seg.b);
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      if (seg.owner.has(p)) continue;
      if (joined.has(ai < i ? `${ai}:${i}` : `${i}:${ai}`) || joined.has(bi < i ? `${bi}:${i}` : `${i}:${bi}`)) continue;
      let t = ((p.x - ax) * dx + (p.y - ay) * dy) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = ax + dx * t;
      const cy = ay + dy * t;
      const ox = p.x - cx;
      const oy = p.y - cy;
      const min = p.r + 2;
      const d2 = ox * ox + oy * oy;
      if (d2 >= min * min || d2 === 0) continue;
      const dist = Math.sqrt(d2);
      const push = (min - dist) / dist;
      const total = p.invMass + segInv;
      if (total === 0) continue;
      // Each side moves by its own inverse-mass share: the heavier side less.
      const wp = p.invMass / total;
      const ws = segInv / total;
      p.x += ox * push * wp;
      p.y += oy * push * wp;
      seg.a.x -= ox * push * ws * (1 - t);
      seg.a.y -= oy * push * ws * (1 - t);
      seg.b.x -= ox * push * ws * t;
      seg.b.y -= oy * push * ws * t;
      // Friction along the edge, so a crate resting on a flat face stays put.
      const nx = ox / dist;
      const ny = oy / dist;
      const tx = -ny;
      const ty = nx;
      const tv = (p.x - p.px) * tx + (p.y - p.py) * ty;
      p.px += tx * tv * 0.8;
      p.py += ty * tv * 0.8;
    }
  }
}

function solveBounds(world) {
  for (const p of world.points) {
    if (p.pinned) continue;
    // Floor: rest on it, and scrub sideways speed so things settle instead of sliding forever.
    if (p.y + p.r > GROUND_Y) {
      p.y = GROUND_Y - p.r;
      p.px += (p.x - p.px) * (1 - GROUND_FRICTION) * 0.5;
    }
    if (p.x - p.r < 0) {
      p.x = p.r;
      p.px += (p.x - p.px) * (1 - WALL_FRICTION) * 0.5;
    }
    if (p.x + p.r > FIELD.width) {
      p.x = FIELD.width - p.r;
      p.px += (p.x - p.px) * (1 - WALL_FRICTION) * 0.5;
    }
    if (p.y - p.r < 0) {
      p.y = p.r;
    }
  }
}

/** How fast a point is moving, in pixels per second, for impact effects. */
export function pointSpeed(p) {
  return Math.hypot(p.x - p.px, p.y - p.py) / STEP;
}
