// Sound, synthesised with WebAudio — no audio files, nothing to fetch. A short
// filtered noise burst reads as a wooden thud, a high click as a UI tap, a little
// rising arpeggio as the order-complete fanfare. Silent until the player first
// interacts, so the page never asks for anything on load.
export function makeSound() {
  let ctx = null;
  let muted = false;
  function audio() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        return null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function burst(freq, dur, gain, type) {
    const ac = audio();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq / 3), ac.currentTime + dur);
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }
  return {
    thud(strength) {
      burst(90 + strength * 40, 0.12, Math.min(0.25, 0.05 + strength * 0.12), 'sine');
    },
    snap() {
      burst(700, 0.06, 0.12, 'square');
    },
    click() {
      burst(1200, 0.04, 0.08, 'sine');
    },
    win() {
      const ac = audio();
      if (!ac || muted) return;
      [523, 659, 784].forEach((freq, i) => {
        setTimeout(() => burst(freq, 0.18, 0.15, 'triangle'), i * 110);
      });
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
