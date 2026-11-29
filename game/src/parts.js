// Part factories: each one builds a part out of physics points and sticks and
// returns a record the renderer and the input code can treat as one thing.
// A part is { kind, points, sticks, ... } — never a class, so the input code can
// move it by dragging any of its points and the renderer can draw it by kind.
import { addPoint, addSegment, addStick, makePoint, makeStick } from './physics.js';

const PLANK_HALF = 7;
const CRATE_HALF = 26;
const WHEEL_R = 24;
const BALL_R = 30;

/**
 * A beam between two points. The beam is a chain of points every 16 px joined by
 * sticks, not a single stick: only points collide, so a solid beam needs points
 * along its whole length, or a wheel would fall straight through its middle.
 */
export function makePlank(world, from, to) {
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  const count = Math.max(1, Math.round(len / 16));
  const points = [];
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const p = makePoint(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, 1, 6);
    addPoint(world, p);
    points.push(p);
  }
  const sticks = [];
  for (let i = 0; i < count; i += 1) {
    const s = makeStick(points[i], points[i + 1], 'plank');
    addStick(world, s);
    sticks.push(s);
  }
  return { kind: 'plank', points, sticks, angle: Math.atan2(to.y - from.y, to.x - from.x) };
}

/**
 * Lay a plank whose ends snap onto nearby points (within `snap` pixels) instead
 * of floating beside them: that is how a bridge span joins the next one, and how
 * a beam nails itself to a platform or a tower. Ends that snap share the point,
 * so the span is one connected structure instead of loose beams.
 */
export function weldPlank(world, from, to, snap = 18) {
  function nearest(x, y) {
    let best = null;
    let bestD = snap;
    for (const p of world.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }
  const a = nearest(from.x, from.y);
  const b = nearest(to.x, to.y);
  const start = a ?? { x: from.x, y: from.y };
  const end = b ?? { x: to.x, y: to.y };
  if (a && b && a === b) return null;
  // The beam is a chain of points so wheels and crates rest on it anywhere.
  const len = Math.hypot(end.x - start.x, end.y - start.y);
  const count = Math.max(1, Math.round(len / 16));
  const points = [];
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const x = start.x + (end.x - start.x) * t;
    const y = start.y + (end.y - start.y) * t;
    let p = null;
    if (i === 0 && a) p = a;
    else if (i === count && b) p = b;
    else {
      p = makePoint(x, y, 1, 6);
      addPoint(world, p);
    }
    points.push(p);
  }
  const sticks = [];
  for (let i = 0; i < count; i += 1) {
    const s = makeStick(points[i], points[i + 1], 'plank');
    addStick(world, s);
    sticks.push(s);
  }
  return { kind: 'plank', points, sticks, angle: Math.atan2(end.y - start.y, end.x - start.x) };
}

/** A square crate: four corner points, a frame, and one diagonal so it keeps its shape. */
export function makeCrate(world, cx, cy, star = false) {
  const corners = [
    makePoint(cx - CRATE_HALF, cy - CRATE_HALF, 1, 4),
    makePoint(cx + CRATE_HALF, cy - CRATE_HALF, 1, 4),
    makePoint(cx + CRATE_HALF, cy + CRATE_HALF, 1, 4),
    makePoint(cx - CRATE_HALF, cy + CRATE_HALF, 1, 4),
  ];
  for (const p of corners) addPoint(world, p);
  const sticks = [];
  for (let i = 0; i < 4; i += 1) {
    const s = makeStick(corners[i], corners[(i + 1) % 4], 'crate');
    addStick(world, s);
    sticks.push(s);
  }
  const diag = makeStick(corners[0], corners[2], 'crate');
  addStick(world, diag);
  sticks.push(diag);
  // Cross-brace: both diagonals, so the square cannot shear into a parallelogram
  // and a tall stack of crates stands straight until something hits it.
  const cross = makeStick(corners[1], corners[3], 'crate');
  addStick(world, cross);
  sticks.push(cross);
  // Solid faces: each edge is a segment other points rest on, so crates stack
  // on flat faces instead of balancing on single points.
  const owner = new Set(corners);
  for (let i = 0; i < 4; i += 1) addSegment(world, corners[i], corners[(i + 1) % 4], owner);
  return { kind: star ? 'star' : 'crate', points: corners, sticks, cx, cy, star };
}

/** A wheel: one heavy point that rolls. Heavier than a plank end so it stays planted. */
export function makeWheel(world, x, y) {
  const p = makePoint(x, y, 0.5, WHEEL_R);
  addPoint(world, p);
  return { kind: 'wheel', points: [p], sticks: [], radius: WHEEL_R, spin: 0 };
}

/** A wrecking ball: the heaviest single point in the yard, built to move towers. */
export function makeBall(world, x, y) {
  const p = makePoint(x, y, 0.1, BALL_R);
  addPoint(world, p);
  return { kind: 'ball', points: [p], sticks: [], radius: BALL_R };
}

/** A rope between two existing points: it pulls only when stretched, never pushes. */
export function makeRope(world, a, b) {
  const stick = makeStick(a, b, 'rope');
  addStick(world, stick);
  return { kind: 'rope', points: [a, b], sticks: [stick] };
}

/** The centre of a part, for picking it up and for checking where it ended up. */
export function partCentre(part) {
  let x = 0;
  let y = 0;
  for (const p of part.points) {
    x += p.x;
    y += p.y;
  }
  return { x: x / part.points.length, y: y / part.points.length };
}

/** True when the pointer is close enough to grab this part. */
export function partHit(part, x, y) {
  const c = partCentre(part);
  if (part.kind === 'plank') {
    const a = part.points[0];
    const b = part.points[part.points.length - 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len2));
    const px = a.x + dx * t;
    const py = a.y + dy * t;
    return Math.hypot(x - px, y - py) < 16;
  }
  const reach = part.radius ? part.radius + 8 : 34;
  return Math.hypot(x - c.x, y - c.y) < reach;
}
