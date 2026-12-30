/**
 * Nocturne 2027 — Procedural Web Audio Synthesizer.
 * Lazy AudioContext creation on first gesture, muted by default.
 */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.enabled = false;
    this.chargeOsc = null;
    this.chargeGain = null;
    this.pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    this.ctx = new AudioCtx();

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.2;

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.42;
    this.master.connect(compressor);
    compressor.connect(this.ctx.destination);

    // Pre-generate 2 seconds of white noise
    const length = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return true;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.ensureContext();
      this.playGlitterChime(0.65);
    } else {
      this.stopCharge();
    }
    return this.enabled;
  }

  isEnabled() {
    return this.enabled;
  }

  makePanner(pan = 0) {
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      p.connect(this.master);
      return p;
    }
    return this.master;
  }

  playLaunch(pan = 0) {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const dest = this.makePanner(pan);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.48);
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now);
    src.stop(now + 0.55);
  }

  playBurst(type = 'chrysanthemum', pan = 0, intensity = 1) {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const dest = this.makePanner(pan);
    const scale = Math.max(0.35, Math.min(1.4, intensity));

    // Sub-bass boom
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    const startFreq = type === 'supernova' ? 130 : 108;
    const dur = type === 'supernova' ? 0.65 : 0.38;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + dur);

    oscGain.gain.setValueAtTime(0.28 * scale, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.05);

    osc.connect(oscGain);
    oscGain.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.08);

    // Filtered crack burst noise
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(type === 'willow' ? 1400 : 2800, now);
    filter.frequency.exponentialRampToValueAtTime(type === 'supernova' ? 180 : 320, now + dur * 1.9);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.24 * scale, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + (type === 'willow' ? 1.05 : 0.68));

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(dest);
    noise.start(now);
    noise.stop(now + 1.15);

    // Delicate crackle tail for palm/supernova
    if (type === 'palm' || type === 'supernova') {
      const cracks = type === 'supernova' ? 6 : 3;
      for (let i = 0; i < cracks; i++) {
        const t = now + 0.14 + Math.random() * 0.42;
        const cSrc = this.ctx.createBufferSource();
        cSrc.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 3400 + Math.random() * 2200;
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(0.055 * scale, t);
        cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
        cSrc.connect(hp);
        hp.connect(cg);
        cg.connect(dest);
        cSrc.start(t);
        cSrc.stop(t + 0.05);
      }
    }
  }

  playGlitterChime(intensity = 1) {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const notes = 4;
    for (let i = 0; i < notes; i++) {
      const t = now + i * 0.085;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const freq = this.pentatonic[(i * 2 + Math.floor(Math.random() * 2)) % this.pentatonic.length];
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.055 * intensity, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.9);
    }
  }

  playCountdownTick(num = 3) {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const base = num === 1 ? 783.99 : num === 2 ? 659.25 : 523.25;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.99, now + 0.35);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  playMidnightBell() {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const partials = [261.63, 523.25, 659.25, 783.99, 1046.5];
    partials.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      const amp = 0.085 / (idx + 1);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4 - idx * 0.28);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 2.5);
    });
  }

  startCharge() {
    if (!this.enabled || !this.ensureContext()) return;
    this.stopCharge();
    const now = this.ctx.currentTime;
    this.chargeOsc = this.ctx.createOscillator();
    this.chargeGain = this.ctx.createGain();
    this.chargeOsc.type = 'sawtooth';
    this.chargeOsc.frequency.setValueAtTime(85, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;

    this.chargeGain.gain.setValueAtTime(0.001, now);
    this.chargeGain.gain.linearRampToValueAtTime(0.06, now + 0.12);

    this.chargeOsc.connect(filter);
    filter.connect(this.chargeGain);
    this.chargeGain.connect(this.master);
    this.chargeOsc.start(now);
  }

  updateCharge(progress) {
    if (!this.chargeOsc || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.chargeOsc.frequency.setTargetAtTime(85 + progress * 460, now, 0.04);
  }

  stopCharge() {
    if (this.chargeOsc) {
      try {
        const now = this.ctx.currentTime;
        this.chargeGain.gain.cancelScheduledValues(now);
        this.chargeGain.gain.setTargetAtTime(0.0001, now, 0.02);
        this.chargeOsc.stop(now + 0.08);
      } catch (_) {}
      this.chargeOsc = null;
      this.chargeGain = null;
    }
  }
}
