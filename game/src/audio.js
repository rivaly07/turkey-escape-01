// audio.js — the Sfx class: every sound in the game is a WebAudio oscillator or a burst of noise,
// nothing is loaded from a file. The audio context stays shut until the first keypress, because a
// browser will not start one before the player has interacted with the page.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
    this.noiseBuffer = null;
    this.volume = 0.24;
  }

  /** Opens the audio context on the first keypress (a no-op afterwards). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      this.enabled = true;
    } catch {
      this.ctx = null;
      this.enabled = false;
    }
  }

  /** One sliding tone: `from` Hz to `to` Hz over `dur` seconds, starting `delay` seconds from now. */
  tone(from, to, dur, type = 'square', gain = 0.5, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, from), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), now + dur);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(gain, now + Math.min(0.02, dur * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(env).connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /** A filtered noise burst, for the knife's whoosh and the dash. */
  noise(dur, cutoff, gain = 0.4, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    if (!this.noiseBuffer) {
      const frames = Math.floor(this.ctx.sampleRate * 0.5);
      this.noiseBuffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
    }
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoff, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.35), now + dur);
    filter.Q.value = 1.2;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(env).connect(this.master);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  /** Corn picked up: two bright notes. */
  pickup() {
    this.tone(880, 1180, 0.07, 'triangle', 0.42);
    this.tone(1320, 1560, 0.06, 'triangle', 0.3, 0.06);
  }

  /** Struck by a knife, an oven or the farmer: a falling growl. */
  hurt() {
    this.tone(210, 62, 0.34, 'sawtooth', 0.55);
    this.noise(0.18, 900, 0.35);
  }

  /** A knife leaves the farmer's hand. */
  throwKnife() {
    this.noise(0.22, 2600, 0.28);
    this.tone(1300, 420, 0.14, 'square', 0.14);
  }

  /** The stamina dash: a short upward whoosh. */
  dash() {
    this.noise(0.2, 1500, 0.22);
    this.tone(300, 760, 0.12, 'sine', 0.2);
  }

  /** A new zone of the farm opens. */
  zone() {
    this.tone(523, 659, 0.12, 'triangle', 0.34);
    this.tone(784, 988, 0.16, 'triangle', 0.28, 0.11);
  }

  /** Through the gate at 1500 m: a rising four-note figure. */
  escape() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => this.tone(f, f * 1.01, 0.2, 'triangle', 0.36, i * 0.11));
  }

  /** The oven door shuts on the turkey. */
  caught() {
    this.tone(330, 90, 0.7, 'sawtooth', 0.5);
    this.tone(110, 55, 0.9, 'sine', 0.4, 0.05);
    this.noise(0.6, 500, 0.3, 0.02);
  }
}
