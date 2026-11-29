// CRASHPAD — input. One job: turn mouse and keyboard into world actions.
// Click a toolbar button to pick a tool; drag on the canvas to place a part;
// drag a part to fling it; right-click (or the Erase tool) to remove a part.

import { PARTS } from './config.js';

export class Input {
  constructor(canvas, world, ui, sound) {
    this.canvas = canvas;
    this.world = world;
    this.ui = ui;
    this.sound = sound;
    this.dragging = null; // { mode: 'spawn'|'grab', start, last }
    this.lastMouse = { x: 0, y: 0 };
    canvas.addEventListener('mousedown', (e) => this.onDown(e));
    canvas.addEventListener('mousemove', (e) => this.onMove(e));
    canvas.addEventListener('mouseup', (e) => this.onUp(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keyup', (e) => {
      if (e.key === 'd' || e.key === 'D') { world.setDrive(false); ui.driving = false; }
    });
  }

  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (this.canvas.width / r.width),
      y: (e.clientY - r.top) * (this.canvas.height / r.height),
    };
  }

  // Toolbar geometry, shared with render.js: bar at y 72..124, buttons 118 wide.
  toolbarHit(x, y) {
    if (y < 72 || y > 124) return null;
    let bx = 16;
    for (const part of PARTS) {
      if (x >= bx && x <= bx + 118) return { kind: 'tool', id: part.id };
      bx += 126;
    }
    for (const id of ['erase', 'reset']) {
      if (x >= bx && x <= bx + 92) return { kind: id };
      bx += 100;
    }
    // Order tabs live in the top bar (y 10..48, x 420..).
    return null;
  }

  tabHit(x, y) {
    if (y < 10 || y > 48) return null;
    let tx = 420;
    const ids = ['topple', 'bridge', 'launch', 'free'];
    for (const id of ids) {
      if (x >= tx && x <= tx + 150) return id;
      tx += 158;
    }
    return null;
  }

  onDown(e) {
    this.sound.ensure();
    const p = this.pos(e);
    this.lastMouse = p;
    // Order tabs first.
    const tab = this.tabHit(p.x, p.y);
    if (tab) { this.ui.selectOrder(tab); return; }
    const hit = this.toolbarHit(p.x, p.y);
    if (hit) {
      if (hit.kind === 'tool') { this.ui.tool = hit.id; }
      else if (hit.kind === 'erase') { this.ui.tool = 'erase'; }
      else if (hit.kind === 'reset') { this.ui.resetOrder(); }
      return;
    }
    if (e.button === 2 || this.ui.tool === 'erase') {
      this.world.removeAt(p.x, p.y);
      return;
    }
    // Launch order: clicking near the latch fires it.
    if (this.world.orderId === 'launch' && this.world.launcher && !this.world.launcher.fired) {
      const L = this.world.launcher;
      const b = L.ball.particles[0];
      if (Math.hypot(p.x - b.x, p.y - b.y) < 70) {
        this.world.releaseLauncher();
        this.sound.boing();
        this.ui.effects.burst(b.x, b.y);
        return;
      }
    }
    const tool = this.ui.tool;
    if (tool === 'beam' || tool === 'spring' || tool === 'rope') {
      this.dragging = { mode: 'spawn', start: p, last: p };
      this.ui.dragStart = p; this.ui.dragCurrent = p;
    } else if (tool === 'block' || tool === 'wheel' || tool === 'ball' || tool === 'pad') {
      this.world.spawn(tool, p.x, p.y, p.x, p.y);
      this.sound.thud(2);
    } else {
      // No tool (or the grab tool): pick up the nearest particle and fling it.
      const g = this.world.grabAt(p.x, p.y);
      if (g) this.dragging = { mode: 'grab', start: p, last: p };
    }
  }

  onMove(e) {
    const p = this.pos(e);
    if (this.dragging) {
      if (this.dragging.mode === 'grab') {
        const vx = p.x - this.dragging.last.x;
        const vy = p.y - this.dragging.last.y;
        this.world.moveGrabbed(p.x, p.y);
        this.dragging.last = p;
        this.dragging.vx = vx; this.dragging.vy = vy;
      } else {
        this.dragging.last = p;
        this.ui.dragCurrent = p;
      }
    }
    this.lastMouse = p;
  }

  onUp(e) {
    const p = this.pos(e);
    if (!this.dragging) return;
    if (this.dragging.mode === 'spawn') {
      const s = this.dragging.start;
      this.world.spawn(this.ui.tool, s.x, s.y, p.x, p.y);
      this.sound.thud(2);
    } else if (this.dragging.mode === 'grab') {
      this.world.releaseGrabbed((this.dragging.vx ?? 0) * 2.2, (this.dragging.vy ?? 0) * 2.2);
    }
    this.dragging = null;
    this.ui.dragStart = null;
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === ' ') {
      if (this.world.orderId === 'launch' && this.world.launcher && !this.world.launcher.fired) {
        this.world.releaseLauncher();
        this.sound.boing();
        const b = this.world.launcher.ball.particles[0];
        this.ui.effects.burst(b.x, b.y);
      }
      e.preventDefault();
      return;
    }
    if (k === 'd') {
      if (this.world.orderId === 'bridge') { this.world.setDrive(true); this.ui.driving = true; }
      return;
    }
    if (k === 'r') { this.ui.resetOrder(); return; }
    if (k === 'x') { this.ui.tool = 'erase'; return; }
    if (k === 'm') { this.sound.muted = !this.sound.muted; return; }
    const part = PARTS.find((p) => p.key === k);
    if (part) this.ui.tool = part.id;
  }
}
