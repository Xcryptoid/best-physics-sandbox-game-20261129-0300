// The three orders: what the yard starts with, what counts as done, and how many
// stars the build earns. A scene is fixed scenery (pinned platform points, the
// crane) plus the parts the player may knock about, plus a win check that reads
// only where parts ended up — the rules never peek at the renderer.
import { GROUND_Y } from './config.js';
import { addPoint, addSegment, makePoint, makeWorld, stepWorld } from './physics.js';
import { makeBall, makeCrate, makePlank, makeRope, makeWheel, partCentre } from './parts.js';

/** Let a fresh scene find its resting shape, then freeze every velocity: a stack
 * of crates built corner-on-corner is a chain of unstable equilibria, and the
 * first frame would otherwise show it jumping to its spread-out rest pose. */
function settleWorld(world) {
  for (let i = 0; i < 180; i += 1) stepWorld(world);
  for (const p of world.points) {
    p.px = p.x;
    p.py = p.y;
  }
  world.broken.length = 0;
}

/** A platform: a flat solid bar the rest of the world can rest on. The bar is one
 * segment (a flat face, so crates stack on it squarely) plus small points along
 * it for planks to weld to. Points alone make a bumpy surface a tower slides on.
 */
function makePlatform(world, x0, x1, y) {
  const points = [];
  for (let x = x0; x <= x1; x += 12) {
    const p = makePoint(x, y, 0, 2);
    p.pinned = true;
    addPoint(world, p);
    points.push(p);
  }
  addSegment(world, points[0], points[points.length - 1], new Set(points));
  return { kind: 'platform', points, sticks: [], x0, x1, y };
}

/** The cart for the bridge order: a crate body riding on two wheels, motorised. */
function makeCart(world, x, y) {
  const body = makeCrate(world, x, y - 30, false);
  const wheelA = makeWheel(world, x - 22, y);
  const wheelB = makeWheel(world, x + 22, y);
  const linkA = makeRope(world, body.points[3], wheelA.points[0]);
  const linkB = makeRope(world, body.points[2], wheelB.points[0]);
  return { kind: 'cart', points: [...body.points, ...wheelA.points, ...wheelB.points], sticks: [...body.sticks, ...linkA.sticks, ...linkB.sticks], wheels: [wheelA, wheelB], body };
}

/** Build the scene for one order. Returns the scenery, the live parts, the cart if any, and the win check. */
export function buildOrder(world, orderId) {
  let scene;
  if (orderId === 'topple') {
    const ledge = makePlatform(world, 1000, 1180, 480);
    // Two columns on the ledge's right half: a ball that catches them shoves
    // the whole stack toward the ledge's edge, so the stars fly clear of it
    // instead of dropping back onto the platform.
    const tower = [
      makeCrate(world, 1060, 442),
      makeCrate(world, 1120, 442),
      makeCrate(world, 1060, 380),
      makeCrate(world, 1120, 380),
      makeCrate(world, 1060, 318, true),
      makeCrate(world, 1120, 318, true),
    ];
    const anchor = makePoint(840, 48, 0, 8);
    anchor.pinned = true;
    addPoint(world, anchor);
    const ball = makeBall(world, 840, 490);
    const chain = makeRope(world, anchor, ball.points[0]);
    const parts = [...tower, ball];
    const stars = tower.filter((p) => p.star);
    scene = {
      statics: [ledge],
      parts,
      crane: { anchor, chain },
      cart: null,
      // A star is off the ledge when it is past either end of the platform
      // or below its surface — falling off the side counts, not just down.
      checkWin: () => stars.every((s) => {
        const c = partCentre(s);
        return c.y > 520 || c.x < ledge.x0 || c.x > ledge.x1;
      }),
    };
  } else if (orderId === 'bridge') {
    const left = makePlatform(world, 60, 520, 520);
    const right = makePlatform(world, 770, 1220, 520);
    const cart = makeCart(world, 200, 488);
    scene = {
      statics: [left, right],
      parts: [cart],
      crane: null,
      cart,
      checkWin: () => {
        const c = partCentre(cart);
        return c.x > 790 && c.y < 600;
      },
    };
  } else {
    // Free Yard: a starter tower to knock over and a ball on a chain, nothing to win.
    const tower = [
      makeCrate(world, 880, GROUND_Y - 30),
      makeCrate(world, 940, GROUND_Y - 30),
      makeCrate(world, 880, GROUND_Y - 92),
      makeCrate(world, 940, GROUND_Y - 92),
      makeCrate(world, 880, GROUND_Y - 154, true),
      makeCrate(world, 940, GROUND_Y - 154, true),
    ];
    const anchor = makePoint(600, 48, 0, 8);
    anchor.pinned = true;
    addPoint(world, anchor);
    const ball = makeBall(world, 600, 388);
    const chain = makeRope(world, anchor, ball.points[0]);
    scene = {
      statics: [],
      parts: [...tower, ball],
      crane: { anchor, chain },
      cart: null,
      checkWin: () => false,
    };
  }
  settleWorld(world);
  return scene;
}

/** Stars for a finished order: fewer parts than par earns all three. */
export function starsFor(order, partsUsed) {
  if (partsUsed <= order.par) return 3;
  if (partsUsed <= order.par + 3) return 2;
  return 1;
}
