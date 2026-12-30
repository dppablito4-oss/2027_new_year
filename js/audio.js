/**
 * Nocturne 2027 — Procedural Web Audio Synthesizer with Stereo Convolver Reverb.
 * Inspired by Yvsleyen00941/fireworks-wish acoustics (MIT).
 * Lazy AudioContext creation on first gesture, muted by default.
 */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.out = null;
    this.wet = null;
    this.noiseBuffer = null;
    this.enabled = false;
    this.lastBoomAt = 0;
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

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 6;
    comp.connect(this.ctx.destination);
    this.out = comp;

    // 2s white noise buffer
    const nLen = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
    const nData = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < nLen; i++) nData[i] = Math.random() * 2 - 1;

    // 2.4s stereo decaying sky reverb impulse response
    const irLen = Math.floor(this.ctx.sampleRate * 2.4);
    const ir = this.ctx.createBuffer(2, irLen, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const b = ir.getChannelData(ch);
      for (let i = 0; i < irLen; i++) {
        b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 3.1) * (i < 850 ? 0 : 1);
      }
    }
    this.wet = this.ctx.createConvolver();
    this.wet.buffer = ir;
    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.52;
    this.wet.connect(wetGain);
    wetGain.connect(this.out);
    return true;
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
    if (this.enabled) {
      this.ensureContext();
    } else {
      this.stopCharge();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }
    return this.enabled;
  }

  toggle() {
    this.setEnabled(!this.enabled);
    if (this.enabled) this.playGlitterChime(0.55);
    return this.enabled;
  }

  isEnabled() {
    return this.enabled;
  }

  chain(panNorm = 0.5, gainVal = 1) {
    const g = this.ctx.createGain();
    g.gain.value = gainVal;
    let tail = g;
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-0.82, Math.min(0.82, (panNorm - 0.5) * 1.3));
      g.connect(p);
      tail = p;
    }
    tail.connect(this.out);
    if (this.wet) tail.connect(this.wet);
    return g;
  }

  hiss(at, dur, type, f0, f1, vol, panNorm) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(f0, at);
    filter.frequency.exponentialRampToValueAtTime(f1, at + dur);
    filter.Q.value = type === 'bandpass' ? 3 : 0.45;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.03, dur * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.chain(panNorm, 1));
    src.start(at, Math.random());
    src.stop(at + dur + 0.06);
  }

  playLaunch(panNorm = 0.5) {
    if (!this.enabled || !this.ensureContext()) return;
    this.hiss(this.ctx.currentTime, 0.72, 'bandpass', 680, 2600, 0.055, panNorm);
  }

  playBurst(type = 'peony', panNorm = 0.5, intensity = 1) {
    if (!this.enabled || !this.ensureContext()) return;
    const t = this.ctx.currentTime + 0.04;
    if (t - this.lastBoomAt < 0.045) return;
    this.lastBoomAt = t;
    const v = Math.max(0.35, Math.min(1.4, intensity));

    // Sub-bass resonant punch
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(type === 'supernova' ? 132 : 112, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + (type === 'supernova' ? 0.58 : 0.36));
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.55 * v, t + 0.012);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
    osc.connect(og);
    og.connect(this.chain(panNorm, 0.75));
    osc.start(t);
    osc.stop(t + 0.78);

    this.hiss(t, type === 'supernova' ? 0.75 : 0.52, 'lowpass', 2400, 160, 0.42 * v, panNorm);

    if (type === 'crackle' || type === 'willow' || type === 'supernova') {
      this.playCrackleTail(panNorm, type === 'supernova' ? 30 : 22);
    }
  }

  playCrackleTail(panNorm = 0.5, count = 22) {
    if (!this.enabled || !this.ensureContext()) return;
    const base = this.ctx.currentTime + 0.75;
    for (let i = 0; i < count; i++) {
      this.hiss(
        base + Math.random() * 1.15,
        0.036,
        'highpass',
        2600,
        4200,
        0.04 + Math.random() * 0.1,
        panNorm
      );
    }
  }

  playGlitterChime(intensity = 1) {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.pentatonic[(i * 2) % this.pentatonic.length], t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.05 * intensity, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain);
      gain.connect(this.chain(0.5, 0.7));
      osc.start(t);
      osc.stop(t + 0.95);
    }
  }

  playCountdownTick(num = 3) {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const base = num <= 3 ? 783.99 : num <= 6 ? 659.25 : 523.25;
    osc.frequency.setValueAtTime(base, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(gain);
    gain.connect(this.chain(0.5, 0.8));
    osc.start(now);
    osc.stop(now + 0.46);
  }

  playMidnightBell() {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    [261.63, 523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.08 / (idx + 1), now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5 - idx * 0.25);
      osc.connect(gain);
      gain.connect(this.chain(0.5, 1));
      osc.start(now);
      osc.stop(now + 2.6);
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
    filter.frequency.value = 540;

    this.chargeGain.gain.setValueAtTime(0.001, now);
    this.chargeGain.gain.linearRampToValueAtTime(0.055, now + 0.12);

    this.chargeOsc.connect(filter);
    filter.connect(this.chargeGain);
    this.chargeGain.connect(this.out);
    this.chargeOsc.start(now);
  }

  updateCharge(progress) {
    if (!this.chargeOsc || !this.ctx) return;
    this.chargeOsc.frequency.setTargetAtTime(85 + progress * 460, this.ctx.currentTime, 0.04);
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
