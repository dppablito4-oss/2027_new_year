/**
 * Nocturne 2027 — Main Application Orchestrator.
 * Drives the pure AMOLED #000000 canvas, celebrate(t) choreography,
 * interactive gestures, auto finale, and module wiring.
 */

import { PALETTES, readUrlState, detectDeviceTier } from './config.js';
import { SoundEngine } from './audio.js';
import { SkylineRenderer } from './skyline.js';
import { PyroEngine } from './particles.js';
import { GlitterTextEngine } from './glitterText.js';
import { WaterReflection } from './reflection.js';
import { UIController } from './ui.js';

class NocturneApp {
  constructor() {
    this.canvas = document.getElementById('stage-canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });

    // Offscreen upper-sky canvas fed directly into WaterReflection
    this.skyCanvas = document.createElement('canvas');
    this.skyCtx = this.skyCanvas.getContext('2d');

    this.state = readUrlState();
    this.tier = detectDeviceTier();
    this.width = 0;
    this.height = 0;
    this.horizonY = 0;

    this.sound = new SoundEngine();
    this.skyline = new SkylineRenderer();
    this.pyro = new PyroEngine(this.tier.maxParticles);
    this.glitter = new GlitterTextEngine(this.tier.textMaxParticles, this.tier.textStride);
    this.reflection = new WaterReflection();

    this.pointer = { x: 0, y: 0, active: false };
    this.parallaxTarget = 0;
    this.parallaxCurrent = 0;

    // Hold-to-charge Supernova state
    this.holdTimer = null;
    this.holding = false;
    this.chargeStart = 0;
    this.chargePos = { x: 0, y: 0 };

    // Auto finale & intro timeline (celebrate(t))
    this.autoFinale = false;
    this.autoTimer = 0;
    this.introActive = true;
    this.introT = 0;
    this.introStage = 0;
    this.codePhase = 'launch';

    this.time = 0;
    this.lastFrame = performance.now();
    this.fps = 60;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.hintTimer = null;

    this.ui = new UIController({
      getState: () => ({ ...this.state }),
      getCanvas: () => this.canvas,
      onToggleAudio: () => this.sound.toggle(),
      onReplay: () => this.startIntroShow(),
      onToggleAuto: () => {
        this.autoFinale = !this.autoFinale;
        this.autoTimer = 0.25;
        return this.autoFinale;
      },
      onApplyText: ({ wish, year, to }) => {
        this.state.wish = wish;
        this.state.year = year;
        this.state.to = to;
        this.introActive = false;
        this.glitter.showMessage(this.state, this.getPalette(), 'morph');
        this.pyro.launchRocket({
          x: this.width * (0.28 + Math.random() * 0.44),
          startY: this.horizonY,
          targetY: this.horizonY * (0.2 + Math.random() * 0.16),
          palette: this.getPalette(),
          burstType: 'doubleRing',
          intensity: 0.95,
          onExplode: (bx, by, type, inten) => this.handleExplode(bx, by, type, inten),
        });
      },
      onSelectTheme: (themeId) => {
        this.state.theme = themeId;
        const pal = this.getPalette();
        this.skyline.setPalette(pal);
        this.glitter.updateColors(pal);
        this.fireSalvo(2);
      },
      onSelectHorizon: (horizonId) => {
        this.state.horizon = horizonId;
        this.skyline.setHorizon(horizonId);
        this.fireSalvo(1);
      },
      onSelectCity: (cityId) => {
        this.state.cityId = cityId;
      },
      onReleaseWish: (wish, immediate) => {
        const pal = this.getPalette();
        const lx = this.width * (0.18 + Math.random() * 0.64);
        const ly = immediate ? this.horizonY - 12 : this.horizonY * (0.18 + Math.random() * 0.26);
        this.pyro.addLantern({
          id: wish.id,
          text: wish.text,
          createdAt: wish.createdAt,
          x: lx,
          y: ly,
          color: pal.accent,
          immediate,
        });
        if (immediate) {
          this.sound.playGlitterChime(0.8);
          this.pyro.spawnBurst(lx, this.horizonY * 0.3, pal, 'willow', 0.65);
        }
      },
      onDeleteWish: (id) => this.pyro.removeLantern(id),
      onQuickBurst: () => this.fireSalvo(3),
      onQuickNova: () => this.launchSupernova(this.width * 0.5, this.horizonY * 0.34),
      onMidnightReached: (city) => {
        this.autoFinale = true;
        this.ui.setAutoPressed(true);
        this.sound.playMidnightBell();
        this.startIntroShow();
        this.ui.showToast(`¡Feliz Año Nuevo 2027 en ${city.name}!`);
      },
    });

    this.boot();
  }

  getPalette() {
    return PALETTES[this.state.theme] || PALETTES.champagne;
  }

  async boot() {
    const delay = (ms) => new Promise((r) => setTimeout(r, ms));
    await Promise.race([document.fonts.ready, delay(1200)]);

    this.resize();
    this.seedSavedWishes();
    this.bindEvents();
    this.startIntroShow();
    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  seedSavedWishes() {
    const wishes = this.ui.getWishes().slice(0, 12);
    const pal = this.getPalette();
    wishes.forEach((w, idx) => {
      this.pyro.addLantern({
        id: w.id,
        text: w.text,
        createdAt: w.createdAt,
        x: this.width * (0.14 + ((idx * 0.17) % 0.72)),
        y: this.horizonY * (0.16 + (idx % 3) * 0.1),
        color: pal.accent,
        immediate: false,
      });
    });
  }

  resize() {
    this.tier = detectDeviceTier(window.innerWidth);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    const isMobile = this.width < 768;
    this.horizonY = Math.round(this.height * (isMobile ? 0.68 : 0.74));

    const dpr = this.tier.dpr;
    this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Offscreen sky canvas in CSS pixels for super crisp & fast water reflection slices
    this.skyCanvas.width = Math.max(1, Math.floor(this.width));
    this.skyCanvas.height = Math.max(1, Math.floor(this.horizonY));

    this.pyro.setMaxParticles(this.tier.maxParticles);
    this.skyline.resize(this.width, this.height, this.horizonY, this.state.horizon, this.getPalette(), this.tier.starCount);
    this.glitter.configure(this.width, this.height, this.horizonY, this.tier.textMaxParticles, this.tier.textStride);

    if (!this.introActive && this.glitter.mode === 'message') {
      this.glitter.showMessage(this.state, this.getPalette(), 'instant');
    }
  }

  startIntroShow() {
    this.ui.setHintVisible(false);
    clearTimeout(this.hintTimer);

    if (this.tier.reducedMotion) {
      this.introActive = false;
      this.codePhase = 'idle';
      this.glitter.showMessage(this.state, this.getPalette(), 'instant');
      this.ui.setHintVisible(true);
      this.hintTimer = setTimeout(() => this.ui.setHintVisible(false), 4500);
      return;
    }

    this.introActive = true;
    this.introT = 0;
    this.introStage = 0;
    this.codePhase = 'launch';
    this.glitter.clear();
  }

  stepIntro(dt) {
    if (!this.introActive) return;
    this.introT += dt;
    const t = this.introT;
    const pal = this.getPalette();

    // Stage 0 -> 1: Digit "3" + rising rocket
    if (this.introStage === 0 && t >= 0.08) {
      this.introStage = 1;
      this.codePhase = 'launch';
      this.glitter.showDigit('3', pal.year);
      this.sound.playCountdownTick(3);
      this.pyro.launchRocket({
        x: this.width * 0.5,
        startY: this.horizonY,
        targetY: this.horizonY * 0.62,
        palette: pal,
        burstType: 'chrysanthemum',
        intensity: 0.65,
        onExplode: (bx, by, type, inten) => this.handleExplode(bx, by, type, inten),
      });
    }

    // Stage 1 -> 2: Digit "2" + center gold plume rocket
    if (this.introStage === 1 && t >= 1.0) {
      this.introStage = 2;
      this.glitter.showDigit('2', pal.year);
      this.sound.playCountdownTick(2);
      this.sound.playLaunch(0);
      this.pyro.launchRocket({
        x: this.width * 0.5,
        startY: this.horizonY,
        targetY: this.horizonY * 0.54,
        palette: pal,
        burstType: 'chrysanthemum',
        intensity: 0.72,
        onExplode: (bx, by, type, inten) => this.handleExplode(bx, by, type, inten),
      });
    }

    // Stage 2 -> 3: Digit "1" + tall hero launch
    if (this.introStage === 2 && t >= 1.9) {
      this.introStage = 3;
      this.glitter.showDigit('1', pal.year);
      this.sound.playCountdownTick(1);
      this.sound.playLaunch(0);
      this.pyro.launchRocket({
        x: this.width * 0.5,
        startY: this.horizonY,
        targetY: this.horizonY * 0.42,
        palette: pal,
        burstType: 'supernova',
        intensity: 1.05,
        onExplode: (bx, by, type, inten) => this.handleExplode(bx, by, type, inten),
      });
    }

    // Stage 3 -> 4: Giant firework burst + swirling stardust cloud (honors Screenshot 2 & 3)
    if (this.introStage === 3 && t >= 2.85) {
      this.introStage = 4;
      this.codePhase = 'fireworks';
      this.glitter.scatterCloud(pal);
      this.pyro.spawnBurst(this.width * 0.5, this.horizonY * 0.42, pal, 'supernova', 1.15);
      this.skyline.triggerFlash(0.5, 1.0);
      this.sound.playBurst('supernova', 0, 1.1);
    }

    // Stage 4 -> 5: Coalesce into shimmering "Happy New Year 2027" (Screenshot 4)
    if (this.introStage === 4 && t >= 3.8) {
      this.introStage = 5;
      this.codePhase = 'morph';
      this.glitter.showMessage(this.state, pal, 'morph');
      this.sound.playGlitterChime(1.0);
      // Flanking accent bursts framing the clock spire and right horizon
      this.pyro.spawnBurst(this.width * 0.14, this.horizonY * 0.52, { ...pal, sparks: ['#34F5C5', '#5CE6FF', '#FFF6EF'] }, 'doubleRing', 0.78);
      this.pyro.spawnBurst(this.width * 0.88, this.horizonY * 0.34, { ...pal, sparks: ['#FFCF68', '#FF9F4A', '#FFF6EF'] }, 'chrysanthemum', 0.8);
      this.skyline.triggerFlash(0.14, 0.5);
    }

    // Finish intro choreography cleanly
    if (this.introStage === 5 && t >= 5.3) {
      this.introActive = false;
      this.codePhase = 'idle';
      this.ui.setHintVisible(true);
      this.hintTimer = setTimeout(() => this.ui.setHintVisible(false), 5200);
    }
  }

  handleExplode(x, y, type, intensity) {
    const pan = (x / Math.max(1, this.width)) * 2 - 1;
    this.sound.playBurst(type, pan, intensity);
    this.skyline.triggerFlash(x / Math.max(1, this.width), intensity * 0.8);
  }

  fireSalvo(count = 2) {
    const pal = this.getPalette();
    for (let i = 0; i < count; i++) {
      const x = this.width * (0.14 + Math.random() * 0.72);
      const targetY = this.horizonY * (0.18 + Math.random() * 0.32);
      const pan = (x / Math.max(1, this.width)) * 2 - 1;
      setTimeout(() => {
        this.sound.playLaunch(pan);
        this.pyro.launchRocket({
          x,
          startY: this.horizonY,
          targetY,
          palette: pal,
          intensity: 0.85 + Math.random() * 0.3,
          onExplode: (bx, by, type, inten) => this.handleExplode(bx, by, type, inten),
        });
      }, i * 160);
    }
  }

  launchSupernova(x, y) {
    const pal = this.getPalette();
    this.pyro.spawnBurst(x, y, pal, 'supernova', 1.25);
    this.handleExplode(x, y, 'supernova', 1.25);
    this.skyline.triggerFlash(x / Math.max(1, this.width), 1.0);
  }

  bindEvents() {
    let resizeRaf = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeRaf);
      resizeRaf = setTimeout(() => this.resize(), 120);
    });

    document.addEventListener('visibilitychange', () => {
      this.lastFrame = performance.now();
    });

    // Pointer interactions on canvas only
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.ui.setHintVisible(false);

      const x = e.clientX;
      const y = e.clientY;

      // Check Wish Lantern tap first
      const lantern = this.pyro.hitTestLantern(x, y);
      if (lantern) {
        this.ui.showWishPopover(lantern);
        this.sound.playGlitterChime(0.5);
        return;
      }

      this.pointer.x = x;
      this.pointer.y = y;
      this.pointer.active = true;
      this.chargePos = { x, y };
      this.holding = false;

      clearTimeout(this.holdTimer);
      this.holdTimer = setTimeout(() => {
        this.holding = true;
        this.chargeStart = performance.now();
        this.sound.startCharge();
      }, 240);
    });

    window.addEventListener('pointermove', (e) => {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.parallaxTarget = ((e.clientX / Math.max(1, this.width)) - 0.5) * -18;
      if (this.holding) {
        this.chargePos = { x: e.clientX, y: e.clientY };
      }
    }, { passive: true });

    window.addEventListener('pointerup', (e) => {
      clearTimeout(this.holdTimer);
      this.pointer.active = false;

      if (this.holding) {
        const heldMs = performance.now() - this.chargeStart;
        const power = Math.min(1, heldMs / 1100);
        this.holding = false;
        this.pyro.setCharge(null);
        this.sound.stopCharge();
        this.pyro.spawnBurst(this.chargePos.x, Math.min(this.horizonY - 24, this.chargePos.y), this.getPalette(), 'supernova', 0.9 + power * 0.65);
        this.handleExplode(this.chargePos.x, this.chargePos.y, 'supernova', 0.9 + power * 0.6);
        return;
      }

      // Single quick tap on canvas -> launch rocket to tapped spot
      if (e.target === this.canvas && e.clientY < this.horizonY + 20) {
        const x = e.clientX;
        const targetY = Math.max(54, Math.min(this.horizonY - 40, e.clientY));
        const pan = (x / Math.max(1, this.width)) * 2 - 1;
        this.sound.playLaunch(pan);
        this.pyro.launchRocket({
          x,
          startY: this.horizonY,
          targetY,
          palette: this.getPalette(),
          intensity: 0.9 + Math.random() * 0.25,
          onExplode: (bx, by, type, inten) => this.handleExplode(bx, by, type, inten),
        });
      }
    });

    window.addEventListener('pointercancel', () => {
      clearTimeout(this.holdTimer);
      this.holding = false;
      this.pointer.active = false;
      this.pyro.setCharge(null);
      this.sound.stopCharge();
    });

    // Subtle mobile gyroscope parallax (when supported without requiring permission crash)
    window.addEventListener('deviceorientation', (e) => {
      if (typeof e.gamma === 'number') {
        this.parallaxTarget = Math.max(-14, Math.min(14, -e.gamma * 0.45));
      }
    }, { passive: true });

    // Desktop keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        this.fireSalvo(2);
      } else if (e.key === 'r' || e.key === 'R') {
        this.startIntroShow();
      } else if (e.key === 'm' || e.key === 'M') {
        document.getElementById('btn-audio').click();
      } else if (e.key === 'h' || e.key === 'H') {
        this.ui.setZenMode(!document.body.classList.contains('zen-mode'));
      } else if (e.key === 'Escape') {
        this.ui.closeAllDrawers();
        this.ui.toggleCodePanel(false);
        this.ui.setZenMode(false);
      } else if (['1', '2', '3', '4', '5'].includes(e.key)) {
        const ids = Object.keys(PALETTES);
        const chosen = ids[Number(e.key) - 1];
        if (chosen) {
          this.state.theme = chosen;
          const pal = this.getPalette();
          this.skyline.setPalette(pal);
          this.glitter.updateColors(pal);
          this.ui.syncFromState();
          this.fireSalvo(1);
        }
      }
    });
  }

  loop(now) {
    const rawDt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.time += dt;

    // FPS telemetry
    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.45) {
      this.fps = this.fpsFrames / this.fpsAccum;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    // Smooth parallax interpolation
    this.parallaxCurrent += (this.parallaxTarget - this.parallaxCurrent) * dt * 4.5;

    // Intro timeline
    this.stepIntro(dt);

    // Update Charge Nova ring
    if (this.holding) {
      const progress = Math.min(1, (now - this.chargeStart) / 1100);
      this.sound.updateCharge(progress);
      this.pyro.setCharge({
        x: this.chargePos.x,
        y: this.chargePos.y,
        progress,
        color: this.getPalette().accent,
      });
    }

    // Optional Auto Finale choreography
    if (this.autoFinale && !this.introActive) {
      this.autoTimer -= dt;
      if (this.autoTimer <= 0) {
        this.fireSalvo(Math.random() < 0.35 ? 3 : 1);
        this.autoTimer = 0.72 + Math.random() * 0.9;
      }
    }

    // Update engines
    this.pyro.update(dt, this.width, this.horizonY, this.time);
    this.glitter.update(dt, this.time, this.pointer, this.tier.reducedMotion);

    // 1. Render Upper Sky strictly onto pure #000000 offscreen canvas
    const sctx = this.skyCtx;
    sctx.fillStyle = '#000000';
    sctx.fillRect(0, 0, this.skyCanvas.width, this.skyCanvas.height);

    const clockSpin = this.introActive && this.introT < 2.9 ? Math.max(0, 1 - this.introT / 2.85) : 0;
    this.skyline.draw(sctx, this.time, dt, this.parallaxCurrent, clockSpin, this.tier.reducedMotion);
    this.pyro.draw(sctx, this.time, this.parallaxCurrent);
    this.glitter.draw(sctx, this.time, this.parallaxCurrent, this.tier.reducedMotion);

    // 2. Composite Upper Sky onto pure #000000 Main Canvas
    const ctx = this.ctx;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.drawImage(this.skyCanvas, 0, 0, this.width, this.horizonY);

    // 3. Draw Dynamic Water Reflection in the bottom zone
    this.reflection.draw(
      ctx,
      this.skyCanvas,
      this.width,
      this.height,
      this.horizonY,
      this.time,
      this.tier.stripHeight,
      this.tier.reducedMotion
    );

    // Update live code homage panel highlights & telemetry
    this.ui.updateCodePhase(this.codePhase, this.fps, this.pyro.getParticleCount() + this.glitter.getParticleCount());

    requestAnimationFrame((t) => this.loop(t));
  }
}

new NocturneApp();
