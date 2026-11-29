// CRASHPAD — verlet physics engine. One job: move particles, solve constraints,
// and collide with the world. No rendering, no game rules, just motion.
//
// A particle is { x, y, ox, oy, invMass, r, pinned }.
// A constraint is { a, b, rest, stiff } — a distance link solved by relaxation.
// A spring is { a, b, rest, k } — a soft, stretchy link that pushes back when
// compressed and pulls when stretched, so it can launch things.
// A segment is { x1, y1, x2, y2, bounce, friction } — a static wall, ledge or ramp.
// Circles are particles with r > 0; points have r = 0.

import { GRAVITY, AIR_DRAG, SOLVER_ITERATIONS } from './config.js';

export function makeParticle(x, y, opts = {}) {
  return {
    x, y, ox: x, oy: y,
    invMass: opts.pinned ? 0 : (opts.invMass ?? 1),
    r: opts.r ?? 0,
    pinned: !!opts.pinned,
    // tag lets the game find a particle again (e.g. a star crate's corner).
    tag: opts.tag ?? null,
    // Sleeping: a particle at rest for a while freezes in place (like a
    // stack of crates nobody has touched) until an impact or a grab wakes
    // it. Without this, a stack of blocks slowly walks apart, because
    // point particles cannot rest face-to-face.
    sleep: false,
    rest: 0,
  };
}

export function makeConstraint(a, b, rest, stiff = 1) {
  return { a, b, rest, stiff };
}

export function makeSpring(a, b, rest, k = 0.06) {
  return { a, b, rest, k };
}

export function makeSegment(x1, y1, x2, y2, opts = {}) {
  return {
    x1, y1, x2, y2,
    bounce: opts.bounce ?? 0.15,
    friction: opts.friction ?? 0.35,
    // kind is drawn differently: 'ground', 'steel', 'wood', 'pad'.
    kind: opts.kind ?? 'steel',
    // rest: the side parts live on, as a unit vector (e.g. [0,-1] means
    // parts rest on top). A segment with a rest side is one-sided: a
    // particle is always resolved back to that side, so a crate that
    // spawns exactly on the line can never be ratcheted through it.
    // Segments without a rest side (vertical walls) stay two-sided.
    rest: opts.rest ?? null,
  };
}

export class Engine {
  constructor() {
    this.particles = [];
    this.constraints = [];
    this.springs = [];
    this.segments = [];
    // Impact events the game turns into dust, sparks and sound:
    // { x, y, power } collected during this step, drained by the caller.
    this.impacts = [];
  }

  addParticle(p) { this.particles.push(p); return p; }
  addConstraint(c) { this.constraints.push(c); return c; }
  addSpring(s) { this.springs.push(s); return s; }
  addSegment(s) { this.segments.push(s); return s; }

  removeParticle(p) {
    const i = this.particles.indexOf(p);
    if (i >= 0) this.particles.splice(i, 1);
    this.constraints = this.constraints.filter((c) => c.a !== p && c.b !== p);
    this.springs = this.springs.filter((s) => s.a !== p && s.b !== p);
  }

  // A sleeping or pinned particle is an anchor: it does not move.
  effInv(p) {
    return (p.pinned || p.sleep) ? 0 : p.invMass;
  }

  // Wake every particle near (x, y): an impact or a grab stirs the yard.
  wakeNear(x, y, radius = 260) {
    for (const p of this.particles) {
      if (p.sleep && Math.hypot(p.x - x, p.y - y) < radius) {
        p.sleep = false;
        p.rest = 0;
      }
    }
  }

  step() {
    this.impacts.length = 0;
    const dt2 = 1; // fixed step: positions are in pixels per 1/60s frame.
    // 1) Integrate: verlet with gravity and air drag. A particle that has
    //    barely moved for a while falls asleep and freezes in place.
    for (const p of this.particles) {
      if (p.pinned || p.sleep) { p.ox = p.x; p.oy = p.y; continue; }
      const vx = (p.x - p.ox) * AIR_DRAG;
      const vy = (p.y - p.oy) * AIR_DRAG;
      if (Math.hypot(vx, vy) < 0.08) {
        p.rest++;
        if (p.rest > 45) { p.sleep = true; p.ox = p.x; p.oy = p.y; continue; }
      } else {
        p.rest = 0;
      }
      p.ox = p.x; p.oy = p.y;
      p.x += vx;
      p.y += vy + GRAVITY * dt2;
    }
    // 2) Springs: Hooke's law as a position push, so a compressed spring
    //    throws its load. Damped so it settles instead of jittering forever.
    //    Springs act by force ONLY — they are never solved as distance
    //    links, or a stretched spring would snap its load in one step.
    for (const s of this.springs) {
      const a = s.a, b = s.b;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const ext = dist - s.rest; // >0 stretched, <0 compressed
      const f = ext * s.k;
      const ux = dx / dist, uy = dy / dist;
      const wa = this.effInv(a) / (this.effInv(a) + this.effInv(b) || 1);
      const wb = this.effInv(b) / (this.effInv(a) + this.effInv(b) || 1);
      a.x += ux * f * wa; a.y += uy * f * wa;
      b.x -= ux * f * wb; b.y -= uy * f * wb;
    }
    // 3) Relax the rigid links several times.
    for (let it = 0; it < SOLVER_ITERATIONS; it++) {
      for (const c of this.constraints) this.solveLink(c, c.stiff);
    }
    // 4) Collide: circles first, segments last. A surface is immovable, so
    // it gets the last word: nothing a circle push shoves below a segment
    // can stay there, and a resting crate is never ratcheted through the
    // floor it stands on.
    const circles = this.particles.filter((p) => p.r > 0 && !p.pinned && !p.sleep);
    for (let i = 0; i < circles.length; i++) {
      for (let j = i + 1; j < circles.length; j++) {
        this.collideCircles(circles[i], circles[j]);
      }
    }
    // Sleeping circles still block moving ones (a resting crate is solid).
    const sleepers = this.particles.filter((p) => p.r > 0 && p.sleep);
    for (const c of circles) {
      for (const s of sleepers) this.collideCircles(c, s);
    }
    for (const p of this.particles) {
      if (p.pinned || p.sleep) continue;
      for (const seg of this.segments) this.collideSegment(p, seg);
    }
    // 5) A hard impact wakes the neighbourhood, so a hit tower collapses.
    for (const im of this.impacts) {
      if (im.power > 2.5) this.wakeNear(im.x, im.y);
    }
  }

  solveLink(link, stiff) {
    const a = link.a, b = link.b;
    const dx = b.x - a.x, dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const diff = (dist - link.rest) / dist;
    const wa = this.effInv(a) / (this.effInv(a) + this.effInv(b) || 1);
    const wb = this.effInv(b) / (this.effInv(a) + this.effInv(b) || 1);
    const corr = diff * stiff;
    a.x += dx * corr * wa; a.y += dy * corr * wa;
    b.x -= dx * corr * wb; b.y -= dy * corr * wb;
  }

  collideSegment(p, seg) {
    const r = p.r;
    // Swept check: did the particle cross the segment's line this step?
    // Without this, a fast particle tunnels through a thin segment in one
    // step and the static check below never sees it. Verlet gives us the
    // previous position for free, so the crossing is exact.
    const sdx = seg.x2 - seg.x1, sdy = seg.y2 - seg.y1;
    const slen = Math.hypot(sdx, sdy) || 0.0001;
    const nx0 = -sdy / slen, ny0 = sdx / slen;
    // The side to resolve toward: the segment's rest side when it has one
    // (parts live on top of the ground, never under it), otherwise the
    // side the particle was on last step.
    const restSide = seg.rest
      ? (seg.rest[0] * nx0 + seg.rest[1] * ny0) >= 0 ? 1 : -1
      : 0;
    const d0 = (p.ox - seg.x1) * nx0 + (p.oy - seg.y1) * ny0;
    const d1 = (p.x - seg.x1) * nx0 + (p.y - seg.y1) * ny0;
    if (d0 * d1 < 0 || (d0 === 0 && d1 !== 0)) {
      const f = d0 / (d0 - d1);
      const cx = p.ox + (p.x - p.ox) * f;
      const cy = p.oy + (p.y - p.oy) * f;
      const t = ((cx - seg.x1) * sdx + (cy - seg.y1) * sdy) / (slen * slen);
      if (t >= -0.02 && t <= 1.02) {
        // Side it came from: the rest side, else last step's side, else
        // the side opposite its motion (it crossed in the direction it
        // is travelling, so it came from the other side).
        const vn0 = (p.x - p.ox) * nx0 + (p.y - p.oy) * ny0;
        const side = restSide !== 0 ? restSide
          : d0 !== 0 ? (d0 >= 0 ? 1 : -1)
          : (vn0 > 0 ? -1 : 1);
        const nx = nx0 * side, ny = ny0 * side;
        const vx = p.x - p.ox, vy = p.y - p.oy;
        const vn = vx * nx + vy * ny; // negative: moving into the surface
        const bounce = seg.bounce;
        const rvx = vx - (1 + bounce) * vn * nx;
        const rvy = vy - (1 + bounce) * vn * ny;
        p.x = cx + nx * r;
        p.y = cy + ny * r;
        p.ox = p.x - rvx * (1 - seg.friction * 0.15);
        p.oy = p.y - rvy;
        if (-vn > 2.2) this.impacts.push({ x: p.x, y: p.y, power: -vn });
        return;
      }
    }
    // Static check: a slow or resting particle overlapping the segment.
    // Resolve toward the rest side (or the side it was on last step): a
    // corner that starts exactly on the line must come back up, never be
    // ratcheted through it.
    const dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1;
    const len2 = dx * dx + dy * dy || 0.0001;
    let t = ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = seg.x1 + dx * t, cy = seg.y1 + dy * t;
    const dist = Math.hypot(p.x - cx, p.y - cy);
    if (dist >= r && r > 0) return;
    const dPrev = (p.ox - seg.x1) * nx0 + (p.oy - seg.y1) * ny0;
    const side = restSide !== 0 ? restSide : (dPrev >= 0 ? 1 : -1);
    const nx = nx0 * side, ny = ny0 * side;
    // Place the particle at rest distance on the side it belongs to.
    p.x = cx + nx * r;
    p.y = cy + ny * r;
    // Bounce: reflect the velocity along the normal, damped by the segment.
    const vx = p.x - p.ox, vy = p.y - p.oy;
    const vn = vx * nx + vy * ny;
    if (vn < 0) {
      const bounce = seg.bounce;
      p.ox = p.x - (vx - (1 + bounce) * vn * nx) * (1 - seg.friction * 0.2);
      p.oy = p.y - (vy - (1 + bounce) * vn * ny);
      // Friction along the surface: kill some tangential velocity.
      const tx = -ny, ty = nx;
      const vt = (p.x - p.ox) * tx + (p.y - p.oy) * ty;
      p.ox += tx * vt * seg.friction * 0.3;
      p.oy += ty * vt * seg.friction * 0.3;
      const power = -vn;
      if (power > 2.2) this.impacts.push({ x: p.x, y: p.y, power });
    }
  }

  collideCircles(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const min = a.r + b.r;
    if (dist >= min) return;
    // The separation direction: normally the line between the centres.
    // A nearly-coincident pair has no line — its direction is noise, and
    // a random nudge topples any stack. So a coincident pair separates
    // against its relative motion (a falling crate is pushed back up),
    // or straight up/down when it is barely moving.
    let nx, ny;
    if (dist < 1) {
      const rvx = (a.x - a.ox) - (b.x - b.ox), rvy = (a.y - a.oy) - (b.y - b.oy);
      const rv = Math.hypot(rvx, rvy);
      if (rv > 0.1) { nx = -rvx / rv; ny = -rvy / rv; }
      else { nx = 0; ny = a.y <= b.y ? -1 : 1; }
    } else {
      nx = dx / dist; ny = dy / dist;
    }
    // A nearly-coincident pair gets only a gentle nudge: two crate corners
    // stacked exactly on each other must not explode apart.
    const overlap = Math.min(min - dist, dist < 1 ? 1.5 : min - dist);
    const wa = this.effInv(a) / (this.effInv(a) + this.effInv(b) || 1);
    const wb = this.effInv(b) / (this.effInv(a) + this.effInv(b) || 1);
    a.x -= nx * overlap * wa; a.y -= ny * overlap * wa;
    b.x += nx * overlap * wb; b.y += ny * overlap * wb;
    // Tangential friction: damp the relative sliding velocity so a crate
    // corner balanced on another crate corner grips instead of rolling off.
    // Without it, no stack of blocks ever stands — every tower topples.
    const tx = -ny, ty = nx;
    const rvx = (a.x - a.ox) - (b.x - b.ox), rvy = (a.y - a.oy) - (b.y - b.oy);
    const vt = rvx * tx + rvy * ty;
    const damp = 0.25;
    a.ox += tx * vt * damp * wa; a.oy += ty * vt * damp * wa;
    b.ox -= tx * vt * damp * wb; b.oy -= ty * vt * damp * wb;
    const power = overlap;
    if (power > 1.5) this.impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power });
  }
}
