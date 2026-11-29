// CRASHPAD — impact effects: dust puffs, sparks, floating text, screen shake.
// One job: turn the engine's impact events into visible feedback. Purely
// cosmetic; the simulation never reads it.

import { mulberry32, range } from './rng.js';

export class Effects {
  constructor() {
    this.rng = mulberry32(20261129);
    this.puffs = []; // { x, y, vx, vy, life, max, size, color }
    this.sparks = []; // { x, y, vx, vy, life, max }
    this.texts = []; // { x, y, text, life, max, color }
    this.shake = 0;
  }

  impact(x, y, power) {
    const n = Math.min(10, Math.floor(power));
    for (let i = 0; i < n; i++) {
      this.puffs.push({
        x: x + range(this.rng, -8, 8), y: y + range(this.rng, -6, 2),
        vx: range(this.rng, -1.4, 1.4), vy: range(this.rng, -1.8, -0.2),
        life: 0, max: range(this.rng, 22, 40),
        size: range(this.rng, 4, 10), color: '200,180,150',
      });
    }
    if (power > 5) {
      for (let i = 0; i < 8; i++) {
        const a = this.rng() * Math.PI * 2;
        const sp = range(this.rng, 2, 5);
        this.sparks.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
          life: 0, max: range(this.rng, 10, 20),
        });
      }
      this.shake = Math.min(9, this.shake + power * 0.5);
    }
  }

  burst(x, y, color = '255,217,74', count = 16) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = range(this.rng, 1, 4);
      this.sparks.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0, max: range(this.rng, 14, 26), color,
      });
    }
  }

  floatText(x, y, text, color = '#ffd94a') {
    this.texts.push({ x, y, text, life: 0, max: 70, color });
  }

  step() {
    for (const p of this.puffs) { p.x += p.vx; p.y += p.vy; p.vy -= 0.02; p.life++; }
    for (const s of this.sparks) { s.x += s.vx; s.y += s.vy; s.vy += 0.15; s.life++; }
    for (const t of this.texts) { t.y -= 0.7; t.life++; }
    this.puffs = this.puffs.filter((p) => p.life < p.max);
    this.sparks = this.sparks.filter((s) => s.life < s.max);
    this.texts = this.texts.filter((t) => t.life < t.max);
    this.shake *= 0.88;
    if (this.shake < 0.2) this.shake = 0;
  }

  draw(ctx) {
    for (const p of this.puffs) {
      const a = 1 - p.life / p.max;
      ctx.fillStyle = `rgba(${p.color},${(a * 0.55).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.6 + a * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of this.sparks) {
      const a = 1 - s.life / s.max;
      ctx.fillStyle = s.color ? `rgba(${s.color},${a.toFixed(2)})` : `rgba(255,200,80,${a.toFixed(2)})`;
      ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    }
    for (const t of this.texts) {
      const a = 1 - t.life / t.max;
      ctx.globalAlpha = a;
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.globalAlpha = 1;
    }
  }
}
