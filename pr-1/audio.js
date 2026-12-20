(() => {
  class FestiveAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _tone({ freq, endFreq = null, duration = 0.12, type = "sine", gain = 0.12, delay = 0 }) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
      }
      vol.gain.setValueAtTime(0.0001, now);
      vol.gain.linearRampToValueAtTime(gain, now + 0.012);
      vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(vol);
      vol.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    _noise({ duration = 0.14, gain = 0.08, freq = 1200, q = 1, delay = 0 }) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(q, now);

      const vol = ctx.createGain();
      vol.gain.setValueAtTime(gain, now);
      vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(vol);
      vol.connect(ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    start() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this._tone({ freq: n, duration: 0.16, type: "triangle", gain: 0.1, delay: i * 0.065 });
      });
      this._noise({ duration: 0.12, gain: 0.04, freq: 6000, q: 2, delay: 0.12 });
    }

    drop() {
      this._tone({ freq: 520, endFreq: 210, duration: 0.14, type: "triangle", gain: 0.08 });
    }

    empty() {
      this._noise({ duration: 0.09, gain: 0.05, freq: 900, q: 1.5 });
      this._tone({ freq: 180, endFreq: 130, duration: 0.09, type: "square", gain: 0.04 });
    }

    deliver(combo = 1, golden = false) {
      const boost = Math.min(8, combo - 1) * 38;
      this._tone({ freq: 587 + boost, duration: 0.14, type: "triangle", gain: 0.12 });
      this._tone({ freq: 880 + boost, duration: 0.22, type: "sine", gain: 0.11, delay: 0.06 });
      if (golden) {
        this._tone({ freq: 1174 + boost, duration: 0.28, type: "sine", gain: 0.11, delay: 0.12 });
        this._noise({ duration: 0.14, gain: 0.035, freq: 7200, q: 3, delay: 0.08 });
      }
    }

    bankShot() {
      const notes = [659.25, 880, 1174.66, 1567.98];
      notes.forEach((n, i) => {
        this._tone({ freq: n, duration: 0.16, type: "triangle", gain: 0.11, delay: i * 0.05 });
      });
    }

    bonk() {
      this._tone({ freq: 240, endFreq: 420, duration: 0.09, type: "sawtooth", gain: 0.07 });
      this._tone({ freq: 380, endFreq: 180, duration: 0.11, type: "triangle", gain: 0.08, delay: 0.04 });
    }

    scorch() {
      this._noise({ duration: 0.25, gain: 0.09, freq: 2200, q: 0.7 });
      this._tone({ freq: 220, endFreq: 88, duration: 0.24, type: "sawtooth", gain: 0.06 });
    }

    restock(golden = false) {
      const notes = golden ? [784, 987.77, 1174.66, 1567.98] : [659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this._tone({ freq: n, duration: 0.14, type: "sine", gain: 0.1, delay: i * 0.055 });
      });
      this._noise({ duration: 0.16, gain: 0.045, freq: 6500, q: 2.5 });
    }

    sherry() {
      // Glug glug + hiccup
      this._tone({ freq: 260, endFreq: 390, duration: 0.07, type: "sine", gain: 0.09 });
      this._tone({ freq: 280, endFreq: 420, duration: 0.07, type: "sine", gain: 0.09, delay: 0.085 });
      this._tone({ freq: 520, endFreq: 820, duration: 0.08, type: "triangle", gain: 0.08, delay: 0.2 });
    }

    hiccup() {
      this._tone({ freq: 480, endFreq: 760, duration: 0.07, type: "triangle", gain: 0.07 });
    }

    pie() {
      // Cozy crunch + soft tummy pop
      this._noise({ duration: 0.06, gain: 0.06, freq: 1800, q: 1.5 });
      this._noise({ duration: 0.06, gain: 0.05, freq: 1400, q: 1.5, delay: 0.08 });
      this._tone({ freq: 180, endFreq: 240, duration: 0.11, type: "sine", gain: 0.09, delay: 0.04 });
    }

    belch() {
      this._tone({ freq: 135, endFreq: 72, duration: 0.34, type: "sawtooth", gain: 0.08 });
      this._noise({ duration: 0.28, gain: 0.055, freq: 420, q: 2.2 });
    }

    tea() {
      this._tone({ freq: 440, endFreq: 660, duration: 0.16, type: "sine", gain: 0.09 });
      this._tone({ freq: 660, endFreq: 880, duration: 0.2, type: "triangle", gain: 0.09, delay: 0.08 });
    }

    warn() {
      this._tone({ freq: 520, endFreq: 390, duration: 0.1, type: "square", gain: 0.045 });
    }

    hit() {
      this._noise({ duration: 0.24, gain: 0.11, freq: 650, q: 0.9 });
      this._tone({ freq: 240, endFreq: 70, duration: 0.28, type: "sawtooth", gain: 0.11 });
    }

    wave() {
      const notes = [392, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this._tone({ freq: n, duration: 0.17, type: "triangle", gain: 0.09, delay: i * 0.06 });
      });
    }

    gameOver() {
      const notes = [392, 349.23, 329.63, 261.63];
      notes.forEach((n, i) => {
        this._tone({ freq: n, duration: 0.28, type: "triangle", gain: 0.1, delay: i * 0.14 });
      });
    }
  }

  window.FestiveAudio = FestiveAudio;
})();
