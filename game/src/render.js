// Everything the player sees: the yard, the materials, the force effects and the
// interface. Pure drawing — it reads the world and the game state and never mutates
// either, so a screenshot is always a true frame of the running game.
import { FIELD, GROUND_Y, PALETTE, TOOLBAR, TOOLS } from './config.js';
import { partCentre } from './parts.js';
import { toolbarLayout } from './input.js';

const FONT = '700 20px system-ui, sans-serif';
const FONT_SMALL = '600 13px system-ui, sans-serif';
const FONT_BIG = '800 44px system-ui, sans-serif';

export function drawScene(ctx, view) {
  drawSky(ctx, view.time);
  drawGround(ctx);
  for (const s of view.statics) drawPlatform(ctx, s);
  if (view.crane) drawCrane(ctx, view.crane);
  for (const part of view.parts) drawPart(ctx, part, view.time);
  drawParticles(ctx, view.particles);
  drawHud(ctx, view);
  drawToolbar(ctx, view);
  if (view.ghost) drawGhost(ctx, view.ghost);
  if (view.banner) drawBanner(ctx, view.banner);
}

/** Sky gradient, a low sun, drifting clouds and the far crane silhouette. */
function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.7, PALETTE.skyBottom);
  g.addColorStop(1, '#c8d8e8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = '#f7e8b0';
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 3; i += 1) {
    const cx = ((i * 430 + time * 12) % 1500) - 120;
    const cy = 100 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 52, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Far crane silhouette on the horizon.
  ctx.strokeStyle = 'rgba(40,56,76,0.55)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(150, GROUND_Y);
  ctx.lineTo(150, 300);
  ctx.lineTo(430, 330);
  ctx.moveTo(150, 330);
  ctx.lineTo(330, 330);
  ctx.stroke();
  ctx.fillStyle = 'rgba(40,56,76,0.55)';
  ctx.fillRect(330, 330, 26, 30);
}

/** The dirt yard: a grassy top edge, packed earth, pebbles and tufts. */
function drawGround(ctx) {
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, GROUND_Y, FIELD.width, FIELD.height - GROUND_Y);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, GROUND_Y, FIELD.width, 10);
  ctx.fillStyle = '#5d8148';
  for (let x = 8; x < FIELD.width; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y);
    ctx.lineTo(x + 5, GROUND_Y - 12);
    ctx.lineTo(x + 10, GROUND_Y);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 60; i += 1) {
    const x = (i * 197) % FIELD.width;
    const y = GROUND_Y + 18 + ((i * 53) % 44);
    ctx.beginPath();
    ctx.arc(x, y, 3 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlatform(ctx, platform) {
  ctx.fillStyle = PALETTE.metal;
  ctx.fillRect(platform.x0 - 8, platform.y - 8, platform.x1 - platform.x0 + 16, 16);
  ctx.fillStyle = PALETTE.metalLight;
  ctx.fillRect(platform.x0 - 8, platform.y - 8, platform.x1 - platform.x0 + 16, 5);
  ctx.fillStyle = '#2f3a4a';
  for (let x = platform.x0; x <= platform.x1; x += 60) {
    ctx.fillRect(x - 3, platform.y + 8, 6, GROUND_Y - platform.y - 8);
  }
}

/** The crane arm and its chain down to the wrecking ball. The chain is the rope
 * the crane object carries: a line from the anchor to the ball it holds, with a
 * link mark every few dozen pixels so it reads as a chain, not a wire. */
function drawCrane(ctx, crane) {
  const a = crane.anchor;
  ctx.strokeStyle = '#3a4658';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(60, 0);
  ctx.lineTo(a.x, a.y);
  ctx.stroke();
  ctx.fillStyle = '#e2725b';
  ctx.beginPath();
  ctx.arc(a.x, a.y, 12, 0, Math.PI * 2);
  ctx.fill();
  if (crane.chain) {
    const tip = crane.chain.points[crane.chain.points.length - 1];
    ctx.strokeStyle = '#4a5568';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    const len = Math.hypot(tip.x - a.x, tip.y - a.y);
    const links = Math.max(1, Math.floor(len / 44));
    ctx.fillStyle = '#6b7a8d';
    for (let i = 1; i < links; i += 1) {
      const t = i / links;
      ctx.beginPath();
      ctx.arc(a.x + (tip.x - a.x) * t, a.y + (tip.y - a.y) * t, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPart(ctx, part, time) {
  if (part.kind === 'plank') return drawPlank(ctx, part);
  if (part.kind === 'crate' || part.kind === 'star') return drawCrate(ctx, part);
  if (part.kind === 'wheel') return drawWheel(ctx, part);
  if (part.kind === 'ball') return drawBall(ctx, part);
  if (part.kind === 'cart') {
    drawCrate(ctx, part.body);
    for (const w of part.wheels) drawWheel(ctx, w);
  }
}

function drawPlank(ctx, part) {
  const a = part.points[0];
  const b = part.points[part.points.length - 1];
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(-len / 2, -7, len, 14);
  ctx.fillStyle = PALETTE.woodLight;
  ctx.fillRect(-len / 2, -7, len, 4);
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-len / 2 + 4, 0);
  ctx.lineTo(len / 2 - 4, 0);
  ctx.stroke();
  ctx.fillStyle = PALETTE.woodDark;
  ctx.beginPath();
  ctx.arc(-len / 2 + 6, 0, 2, 0, Math.PI * 2);
  ctx.arc(len / 2 - 6, 0, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrate(ctx, part) {
  const [a, b, c, d] = part.points;
  const star = part.kind === 'star';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fillStyle = star ? PALETTE.star : PALETTE.crate;
  ctx.fill();
  ctx.strokeStyle = star ? PALETTE.starDark : PALETTE.crateDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(c.x, c.y);
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(d.x, d.y);
  ctx.lineWidth = 2;
  ctx.stroke();
  if (star) {
    const centre = partCentre(part);
    drawStar(ctx, centre.x, centre.y, 13, 6);
  }
}

function drawStar(ctx, x, y, outer, inner) {
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawWheel(ctx, part) {
  const p = part.points[0];
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(p.x, p.y, part.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.metalLight;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 4; i += 1) {
    const angle = (part.spin || 0) + (i * Math.PI) / 2;
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(angle) * (part.radius - 4), p.y + Math.sin(angle) * (part.radius - 4));
  }
  ctx.stroke();
  ctx.fillStyle = '#d8dee8';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawBall(ctx, part) {
  const p = part.points[0];
  const g = ctx.createRadialGradient(p.x - 10, p.y - 12, 4, p.x, p.y, part.radius);
  g.addColorStop(0, '#9aa8bd');
  g.addColorStop(1, '#333d4d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, part.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222a36';
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Dust puffs, impact rings and wood splinters, fading out over their life. */
function drawParticles(ctx, particles) {
  for (const p of particles) {
    const life = p.life / p.max;
    ctx.globalAlpha = Math.max(0, life);
    if (p.kind === 'ring') {
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (1 - life) * 46 + 8, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'splinter') {
      ctx.fillStyle = PALETTE.woodDark;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillRect(-7, -1.5, 14, 3);
      ctx.restore();
    } else {
      ctx.fillStyle = '#cbb894';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 + (1 - life) * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, view) {
  ctx.fillStyle = 'rgba(20,28,40,0.82)';
  ctx.fillRect(0, 0, FIELD.width, 52);
  ctx.fillStyle = PALETTE.paper;
  ctx.font = FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WRECKYARD', 18, 27);
  ctx.font = FONT_SMALL;
  ctx.fillStyle = '#c9d4e2';
  ctx.fillText(`${view.order.name}  —  ${view.order.goal}`, 200, 27);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.star;
  ctx.font = FONT;
  ctx.fillText(`★ ${view.stars}    Score ${view.score}    Parts ${view.budget}`, FIELD.width - 18, 27);
  ctx.textAlign = 'left';
  if (view.mode === 'build') {
    ctx.fillStyle = PALETTE.good;
    ctx.font = FONT_SMALL;
    ctx.fillText('BUILD — place parts, then press PLAY (Space)', 18, 66);
  } else if (view.mode === 'play') {
    ctx.fillStyle = '#ffd27d';
    ctx.font = FONT_SMALL;
    ctx.fillText('PLAYING — watch it hold… or fall apart', 18, 66);
  }
  // The order switcher lives in the same strip: one key per order, so the
  // player can jump between the tower, the bridge and the free yard.
  ctx.fillStyle = '#8fa0b5';
  ctx.font = FONT_SMALL;
  ctx.textAlign = 'right';
  ctx.fillText('T tower · B bridge · F free yard · R reset', FIELD.width - 18, 66);
  ctx.textAlign = 'left';
}

/** The build toolbar: one button per tool, the picked one raised, plus the play controls. */
function drawToolbar(ctx, view) {
  ctx.fillStyle = 'rgba(20,28,40,0.88)';
  ctx.fillRect(0, TOOLBAR.y, FIELD.width, TOOLBAR.height);
  for (const b of toolbarLayout()) {
    const picked = view.input.tool === b.id;
    ctx.fillStyle = picked ? PALETTE.accent : '#2e3a4c';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    if (picked) {
      ctx.strokeStyle = '#ffd27d';
      ctx.lineWidth = 3;
      ctx.strokeRect(b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3);
    }
    drawToolIcon(ctx, b.id, b.x + b.w / 2, b.y + 26);
    ctx.fillStyle = PALETTE.paper;
    ctx.font = FONT_SMALL;
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 52);
  }
  const tool = TOOLS.find((t) => t.id === view.input.tool);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#c9d4e2';
  ctx.font = FONT_SMALL;
  ctx.fillText(tool ? tool.hint : '', 16, TOOLBAR.y + 76);
  // Play / pause and reset sit at the bar's right end.
  const px = FIELD.width - 240;
  drawControl(ctx, px, TOOLBAR.y + 10, 104, 64, view.mode === 'play' ? '❚❚ Pause' : '▶ Play', view.mode === 'play');
  drawControl(ctx, px + 116, TOOLBAR.y + 10, 104, 64, '↺ Reset', false);
  ctx.textAlign = 'left';
}

function drawControl(ctx, x, y, w, h, label, active) {
  ctx.fillStyle = active ? '#5d8148' : '#3a4658';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = PALETTE.paper;
  ctx.font = FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}

function drawToolIcon(ctx, id, x, y) {
  ctx.strokeStyle = PALETTE.paper;
  ctx.fillStyle = PALETTE.paper;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  if (id === 'plank') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5);
    ctx.fillRect(-20, -5, 40, 10);
    ctx.restore();
  } else if (id === 'crate' || id === 'star') {
    ctx.strokeRect(x - 14, y - 14, 28, 28);
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 14);
    ctx.lineTo(x + 14, y + 14);
    ctx.moveTo(x + 14, y - 14);
    ctx.lineTo(x - 14, y + 14);
    ctx.stroke();
  } else if (id === 'wheel') {
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 10, y);
    ctx.lineTo(x + 10, y);
    ctx.moveTo(x, y - 10);
    ctx.lineTo(x, y + 10);
    ctx.stroke();
  } else if (id === 'rope') {
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 8);
    ctx.quadraticCurveTo(x, y + 16, x + 18, y - 8);
    ctx.stroke();
  } else if (id === 'ball') {
    ctx.beginPath();
    ctx.arc(x, y + 4, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x, y - 16);
    ctx.stroke();
  } else if (id === 'erase') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.6);
    ctx.fillRect(-13, -8, 26, 16);
    ctx.restore();
  }
}

/** The plank the player is dragging, drawn pale over the yard before it lands. */
function drawGhost(ctx, ghost) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = PALETTE.woodLight;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ghost.from.x, ghost.from.y);
  ctx.lineTo(ghost.to.x, ghost.to.y);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.paper;
  ctx.font = FONT_SMALL;
  ctx.textAlign = 'center';
  const len = Math.round(Math.hypot(ghost.to.x - ghost.from.x, ghost.to.y - ghost.from.y));
  ctx.fillText(`${len}px`, (ghost.from.x + ghost.to.x) / 2, (ghost.from.y + ghost.to.y) / 2 - 16);
  ctx.textAlign = 'left';
  ctx.restore();
}

/** The big result banner across the middle of the yard. */
function drawBanner(ctx, banner) {
  ctx.fillStyle = 'rgba(20,28,40,0.78)';
  ctx.fillRect(0, FIELD.height / 2 - 84, FIELD.width, 168);
  ctx.fillStyle = PALETTE.star;
  ctx.font = FONT_BIG;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(banner.title, FIELD.width / 2, FIELD.height / 2 - 34);
  ctx.fillStyle = PALETTE.paper;
  ctx.font = FONT;
  ctx.fillText(banner.sub, FIELD.width / 2, FIELD.height / 2 + 26);
  ctx.textAlign = 'left';
}
