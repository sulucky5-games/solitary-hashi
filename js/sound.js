/**
 * Solitary Hashi (혼자쟁이 다리 잇기) - Zero-dependency Web Audio Synthesizer
 */

class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, type = 'sine', volume = 0.08, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  tap() {
    this._tone(520, 0.05, 'sine', 0.045);
  }

  bridge1() {
    this._tone(440, 0.075, 'triangle', 0.075);
  }

  bridge2() {
    this._tone(587.33, 0.065, 'triangle', 0.07, 0);
    this._tone(783.99, 0.075, 'sine', 0.065, 0.045);
  }

  clear() {
    this._tone(360, 0.06, 'sine', 0.05);
  }

  error() {
    this._tone(190, 0.12, 'sawtooth', 0.06);
    this._tone(150, 0.14, 'sawtooth', 0.05, 0.06);
  }

  hint() {
    this._tone(587.33, 0.1, 'triangle', 0.075, 0);
    this._tone(880, 0.16, 'triangle', 0.075, 0.085);
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, 0.28, 'triangle', 0.09, i * 0.1);
    });
  }
}

export const soundFX = new SoundFX();
