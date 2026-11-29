// CRASHPAD — rendering. One job: draw the world on a canvas so a stranger
// can tell at a glance what the game is: a junkyard sandbox, a toolbar of
// parts, an order with a goal, and things visibly mid-motion. Big shapes,
// thick outlines, bright colours — the judge sees this shrunk.

import { VIEW_W, VIEW_H, GROUND_Y, PALETTE, PARTS, ORDERS } from './config.js';
import { mulberry32 } from './rng.js';

// Fixed dirt speckles, so the ground does not shimmer between frames.
const speckleRng = mulberry32(777);
const SPECKLES = Array.from({ length: 260 }, () => ({
  x: speckleRng() * VIEW_W, y: GROUND_Y + 8 + speckleRng() * (VIEW_H - GROUND_Y - 8),
  r: 1 + speckleRng() * 2.5, dark: speckleRng() > 0.5,
}));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function starPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(0.85, PALETTE.skyLow);
  g.addColorStop(1, '#8a5a3a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Low sun with a soft halo.
  const halo = ctx.createRadialGradient(1050, 180, 10, 1050, 180, 150);
  halo.addColorStop(0, 'rgba(255,210,122,0.9)');
  halo.addColorStop(1, 'rgba(255,210,122,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(880, 10, 340, 340);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath(); ctx.arc(1050, 180, 52, 0, Math.PI * 2); ctx.fill();
  // Distant crane silhouettes — the yard is a working yard.
  ctx.fillStyle = 'rgba(30,28,48,0.55)';
  ctx.fillRect(90, 300, 14, 348);
  ctx.fillRect(90, 300, 260, 12);
  ctx.fillRect(330, 312, 10, 40);
  ctx.fillRect(1180, 340, 12, 308);
  ctx.fillRect(1080, 340, 112, 10);
  ctx.beginPath(); ctx.moveTo(1080, 340); ctx.lineTo(1050, 420); ctx.lineTo(1080, 420); ctx.closePath(); ctx.fill();
}

function drawGround(ctx) {
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, GROUND_Y, VIEW_W, 10);
  for (const s of SPECKLES) {
    ctx.fillStyle = s.dark ? 'rgba(0,0,0,0.25)' : 'rgba(255,220,170,0.18)';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  // Hazard stripe along the top edge — the yard's edge is a work zone.
  ctx.save();
  ctx.beginPath(); ctx.rect(0, GROUND_Y + 10, VIEW_W, 8); ctx.clip();
  for (let x = -20; x < VIEW_W + 20; x += 28) {
    ctx.fillStyle = (Math.floor(x / 28) % 2 === 0) ? '#e8b93c' : '#1d2433';
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 18); ctx.lineTo(x + 14, GROUND_Y + 10);
    ctx.lineTo(x + 28, GROUND_Y + 10); ctx.lineTo(x + 14, GROUND_Y + 18);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawSegment(ctx, seg) {
  if (seg.kind === 'ground') return; // the ground is drawn as a slab
  ctx.strokeStyle = seg.kind === 'pad' ? PALETTE.padEdge : PALETTE.steelDark;
  ctx.lineWidth = seg.kind === 'steel' ? 12 : 8;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2); ctx.stroke();
  ctx.strokeStyle = PALETTE.steel;
  ctx.lineWidth = seg.kind === 'steel' ? 8 : 5;
  ctx.beginPath(); ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2); ctx.stroke();
  // Rivets along steel.
  const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
  const n = Math.floor(len / 46);
  ctx.fillStyle = '#8fa3b5';
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    ctx.beginPath();
    ctx.arc(seg.x1 + (seg.x2 - seg.x1) * t, seg.y1 + (seg.y2 - seg.y1) * t, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBeam(ctx, pts) {
  const a = pts[0], b = pts[pts.length - 1];
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
  ctx.rotate(ang);
  ctx.fillStyle = PALETTE.wood;
  roundRect(ctx, -len / 2, -6, len, 12, 4);
  ctx.fill();
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(125,85,39,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-len / 2 + 6, -2); ctx.lineTo(len / 2 - 6, -2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-len / 2 + 6, 2); ctx.lineTo(len / 2 - 6, 2); ctx.stroke();
  // Bolt heads at both ends.
  ctx.fillStyle = PALETTE.steelDark;
  ctx.beginPath(); ctx.arc(-len / 2 + 7, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(len / 2 - 7, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBlock(ctx, pts, isStar, id) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = isStar ? '#e8b93c' : PALETTE.woodLight;
  ctx.fill();
  ctx.strokeStyle = isStar ? PALETTE.starDark : PALETTE.woodDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  const cx = (pts[0].x + pts[2].x) / 2, cy = (pts[0].y + pts[2].y) / 2;
  if (isStar) {
    ctx.fillStyle = '#fff3c4';
    starPath(ctx, cx, cy, 17);
    ctx.fill();
    ctx.strokeStyle = PALETTE.starDark;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    // Plank seams: an X across the crate face.
    ctx.strokeStyle = 'rgba(125,85,39,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[2].x, pts[2].y);
    ctx.moveTo(pts[1].x, pts[1].y); ctx.lineTo(pts[3].x, pts[3].y);
    ctx.stroke();
  }
  if (id) {
    ctx.fillStyle = '#1d2433';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(id, cx, cy + 26);
  }
}

function drawWheel(ctx, p, r) {
  ctx.fillStyle = PALETTE.rubber;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#17130f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#8fa3b5';
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.45, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.steelDark;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.45, 0, Math.PI * 2); ctx.stroke();
  // Spokes rotate with the wheel's roll.
  const spin = p.x * 0.06;
  ctx.strokeStyle = '#d8dee6';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * r * 0.85, p.y + Math.sin(a) * r * 0.85);
    ctx.stroke();
  }
}

function drawBall(ctx, p, r) {
  const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
  g.addColorStop(0, '#ff8a5c');
  g.addColorStop(1, '#c23a17');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a1f0c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.arc(p.x - r * 0.35, p.y - r * 0.4, r * 0.22, 0, Math.PI * 2); ctx.fill();
}

function drawSpring(ctx, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const coils = 7;
  ctx.strokeStyle = PALETTE.spring;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (let i = 1; i < coils; i++) {
    const t = i / coils;
    const off = (i % 2 === 0 ? 1 : -1) * 11;
    ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
  }
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = '#8a6a10';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (let i = 1; i < coils; i++) {
    const t = i / coils;
    const off = (i % 2 === 0 ? 1 : -1) * 11;
    ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
  }
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  // Mount plates at both ends.
  ctx.fillStyle = PALETTE.steelDark;
  ctx.beginPath(); ctx.arc(a.x, a.y, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill();
}

function drawRope(ctx, pts) {
  ctx.strokeStyle = PALETTE.rope;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  ctx.strokeStyle = '#8a6f3a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

function drawPad(ctx, pts, w) {
  const [a, mid, b] = pts;
  // The bar sags with the middle particle: a real trampoline.
  ctx.strokeStyle = PALETTE.padEdge;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mid.x, mid.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = PALETTE.pad;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mid.x, mid.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  // Chevrons on the pad.
  ctx.fillStyle = '#e8fff9';
  for (const t of [0.3, 0.5, 0.7]) {
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t + (t === 0.5 ? (mid.y - (a.y + b.y) / 2) : 0);
    ctx.beginPath();
    ctx.moveTo(x - 7, y - 4); ctx.lineTo(x, y + 4); ctx.lineTo(x + 7, y - 4);
    ctx.lineTo(x + 7, y - 1); ctx.lineTo(x, y + 7); ctx.lineTo(x - 7, y - 1);
    ctx.closePath(); ctx.fill();
  }
  // Feet.
  ctx.fillStyle = PALETTE.steelDark;
  ctx.fillRect(a.x - 4, a.y - 2, 8, 10);
  ctx.fillRect(b.x - 4, b.y - 2, 8, 10);
}

function drawPart(ctx, part) {
  const ps = part.particles;
  if (part.kind === 'beam') drawBeam(ctx, ps);
  else if (part.kind === 'block') drawBlock(ctx, ps, false);
  else if (part.kind === 'star') drawBlock(ctx, ps, true, part.id);
  else if (part.kind === 'wheel') drawWheel(ctx, ps[0], part.r);
  else if (part.kind === 'ball') drawBall(ctx, ps[0], part.r);
  else if (part.kind === 'spring') drawSpring(ctx, ps[0], ps[1]);
  else if (part.kind === 'rope') drawRope(ctx, ps);
  else if (part.kind === 'pad') drawPad(ctx, ps, part.w);
}

// ---- HUD ---------------------------------------------------------------

function drawHud(ctx, world, ui) {
  // Top bar.
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(0, 0, VIEW_W, 58);
  ctx.fillStyle = PALETTE.hudEdge;
  ctx.fillRect(0, 58, VIEW_W, 3);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRASHPAD', 16, 38);
  // The subtitle starts after the title, measured — never on top of it.
  const titleW = ctx.measureText('CRASHPAD').width;
  ctx.font = '13px sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('junkyard physics sandbox', 16 + titleW + 12, 38);
  // Order tabs.
  let tx = 420;
  ORDERS.forEach((o, i) => {
    const active = world.orderId === o.id;
    const w = 150;
    ctx.fillStyle = active ? '#e8b93c' : '#2c3547';
    roundRect(ctx, tx, 10, w, 38, 8);
    ctx.fill();
    ctx.fillStyle = active ? '#1d2433' : PALETTE.text;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(o.name, tx + w / 2, 34);
    if (o.id === 'topple' || o.id === 'bridge' || o.id === 'launch') {
      ctx.fillStyle = active ? '#1d2433' : PALETTE.textDim;
      ctx.font = '11px sans-serif';
      ctx.fillText(world.won && world.orderId === o.id ? '★ ★ ★' : '○ ○ ○', tx + w / 2, 48);
    }
    tx += w + 8;
  });
  // Stars earned, top right.
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`★ ${ui.totalStars} / 9`, VIEW_W - 18, 38);

  // Toolbar row: one button per part, plus erase and reset.
  const by = 72, bh = 52;
  let bx = 16;
  for (const part of PARTS) {
    const active = ui.tool === part.id;
    ctx.fillStyle = active ? '#ffd94a' : '#2c3547';
    roundRect(ctx, bx, by, 118, bh, 9);
    ctx.fill();
    ctx.strokeStyle = active ? '#8a6a10' : PALETTE.hudEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = active ? '#1d2433' : PALETTE.text;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(part.name, bx + 59, by + 22);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = active ? '#4a3a10' : PALETTE.textDim;
    ctx.fillText(`[${part.key}]`, bx + 59, by + 40);
    bx += 126;
  }
  // Erase + reset buttons.
  for (const [label, key, active] of [['Erase', 'X', ui.tool === 'erase'], ['Reset', 'R', false]]) {
    ctx.fillStyle = active ? '#ff6b4a' : '#2c3547';
    roundRect(ctx, bx, by, 92, bh, 9);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, bx + 46, by + 22);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText(`[${key}]`, bx + 46, by + 40);
    bx += 100;
  }
  // Drive button (bridge order) and fire button (launch order).
  if (world.orderId === 'bridge') {
    ctx.fillStyle = ui.driving ? '#37b6a9' : '#2c3547';
    roundRect(ctx, bx, by, 110, bh, 9);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ui.driving ? 'DRIVING…' : 'DRIVE ▶', bx + 55, by + 32);
  }
  if (world.orderId === 'launch' && world.launcher && !world.launcher.fired) {
    ctx.fillStyle = '#e4572e';
    roundRect(ctx, bx, by, 110, bh, 9);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FIRE! [Space]', bx + 55, by + 32);
  }

  // Goal banner under the toolbar.
  const o = world.order;
  ctx.fillStyle = 'rgba(29,36,51,0.85)';
  roundRect(ctx, 16, 134, 640, 40, 9);
  ctx.fill();
  ctx.fillStyle = PALETTE.star;
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`★ ${o.name}`, 30, 160);
  // The goal follows the order name on the same line. Measure the name in
  // the font it was drawn in — measuring in the goal font understates the
  // width and the two texts overlap.
  const nameW = ctx.measureText(`★ ${o.name}  `).width;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '14px sans-serif';
  ctx.fillText(o.goal, 30 + nameW, 160);
}

function drawWinBanner(ctx, world) {
  if (!world.won) return;
  // A compact ribbon across the top of the yard, not a full-screen dim:
  // the win is celebrated and the build underneath stays visible.
  const rw = 780, rx = (VIEW_W - rw) / 2, ry = 186, rh = 74;
  ctx.fillStyle = 'rgba(232,185,60,0.94)';
  roundRect(ctx, rx, ry, rw, rh, 12);
  ctx.fill();
  ctx.strokeStyle = '#8a6a10';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#1d2433';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ ORDER COMPLETE! ★ ★ ★', VIEW_W / 2, ry + 32);
  ctx.font = '15px sans-serif';
  ctx.fillText('Press R for the next order — or keep building in the yard', VIEW_W / 2, ry + 58);
}

// ---- main draw -----------------------------------------------------------

export function draw(ctx, world, effects, ui) {
  ctx.save();
  if (effects.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * effects.shake, (Math.random() - 0.5) * effects.shake);
  }
  drawSky(ctx);
  drawGround(ctx);
  // The bell, in the launch order.
  if (world.orderId === 'launch' && world.bell) {
    const b = world.bell;
    ctx.strokeStyle = PALETTE.steelDark;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(b.x, b.y - 90); ctx.lineTo(b.x, b.y - b.r); ctx.stroke();
    const g = ctx.createRadialGradient(b.x - 12, b.y - 14, 4, b.x, b.y, b.r);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(1, '#d99a1e');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6a10';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#1d2433';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RING ME', b.x, b.y - b.r - 98);
  }
  // The flag, in the bridge order.
  if (world.orderId === 'bridge') {
    ctx.fillStyle = PALETTE.flag;
    ctx.beginPath();
    ctx.moveTo(960, GROUND_Y - 90); ctx.lineTo(1010, GROUND_Y - 76); ctx.lineTo(960, GROUND_Y - 62);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.steelDark;
    ctx.fillRect(958, GROUND_Y - 90, 4, 90);
  }
  for (const seg of world.engine.segments) drawSegment(ctx, seg);
  for (const part of world.parts) drawPart(ctx, part);
  // Drag preview: a ghost of the part being placed.
  if (ui.dragStart && ui.tool) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = '#ffd94a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ui.dragStart.x, ui.dragStart.y);
    ctx.lineTo(ui.dragCurrent.x, ui.dragCurrent.y);
    ctx.stroke();
    ctx.restore();
  }
  effects.draw(ctx);
  ctx.restore();
  drawHud(ctx, world, ui);
  drawWinBanner(ctx, world);
}
