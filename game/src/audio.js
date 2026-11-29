// CRASHPAD — synthesized sound. One job: small WebAudio blips for impacts,
// launches and wins. No audio files, no network; everything is an oscillator
// and a noise buffer made at runtime. Silent until the player interacts.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastThud = 0;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  // A low thud: a sine that drops in pitch, scaled by impact power.
  thud(power) {
    if (this.muted || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastThud < 70) return; // throttle: a collapse is many thuds
    this.lastThud = now;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    gain.gain.setValueAtTime(Math.min(0.25, 0.05 + power * 0.02), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.16);
  }

  // A springy boing for launches: a triangle that slides up.
  boing() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.22);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.26);
  }

  // A little win arpeggio: three notes, bright and short.
  win() {
    if (this.muted || !this.ctx) return;
    const notes = [523, 659, 784];
    notes.forEach((f, i) => {
      const t = this.ctx.currentTime + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.2);
    });
  }
}
