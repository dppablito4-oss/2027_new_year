/**
 * Nocturne 2027 — Main Application Orchestrator.
 * Default: La Previa (Giant Neon Countdown + Cinema Fireworks on pure #000000 AMOLED).
 * Shared Link (#to/#from/#m): Pure black Envelope ("Encender la mecha") -> Sky-writing show.
 */

import { PALETTES, readUrlState, detectDeviceTier } from './config.js';
import { SoundEngine } from './audio.js';
import { SkylineRenderer } from './skyline.js';
import {
  PyroEngine,
  C_GOLD,
  C_WHITE,
  C_RED,
  C_PINK,
} from './particles.js';
import { WaterReflection } from './reflection.js';
import { UIController } from './ui.js';

class NocturneApp {
  constructor() {
    this.canvas = document.getElementById('stage-canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });

    // Offscreen sky composite buffer fed into WaterReflection
    this.skyCanvas = document.createElement('canvas');
    this.skyCtx = this.skyCanvas.getContext('2d');

    this.state = readUrlState();
    this.tier = detectDeviceTier();
    this.width = 0;
    this.height = 0;
    this.horizonY = 0;

    this.sound = new SoundEngine();
    this.skyline = new SkylineRenderer();
    this.pyro = new PyroEngine(this.tier.maxSparks);
    this.reflection = new WaterReflection();

    this.pyro.onSoundLaunch = (panNorm) => this.sound.playLaunch(panNorm);
    this.pyro.onSoundBurst = (kind, panNorm, intensity) => {
      this.sound.playBurst(kind, panNorm, intensity);
      this.skyline.triggerFlash(intensity * 0.7);
    };
    this.pyro.onSoundChime = (intensity) => this.sound.playGlitterChime(intensity);

    this.pointer = { x: 0, y: 0, active: false };
    this.parallaxTarget = 0;
    this.parallaxCurrent = 0;

    this.holdTimer = null;
    this.holding = false;
    this.chargeStart = 0;
    this.chargePos = { x: 0, y: 0 };

    this.neonView = true;
    this.clockSpin = 0;
    this.codePhase = 'fireworks';
    this.hintTimer = null;

    this.time = 0;
    this.lastFrame = performance.now();
    this.fps = 60;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.slowFrames = 0;

    this.ui = new UIController({
      getState: () => ({ ...this.state }),
      getCanvas: () => this.canvas,
      onToggleAudio: () => this.sound.toggle(),
      onEnableAudio: () => this.sound.setEnabled(true),
      onSetNeonView: (enabled) => this.setNeonView(enabled),
      onUpdateTextState: (patch) => {
        Object.assign(this.state, patch);
      },
      onLaunchSkyWrite: (patch) => {
        Object.assign(this.state, patch);
        this.runWishShow(this.state, false);
      },
      onLightFuse: () => {
        this.runWishShow(this.state, true);
      },
      onPreviewEnvelope: () => {
        this.pyro.stopShow();
        this.pyro.clearWords();
        this.pyro.setLively(0.42);
      },
      onSelectTheme: (themeId) => {
        this.state.theme = themeId;
        const pal = this.getPalette();
        this.skyline.setPalette(pal);
        this.pyro.setPaletteColors(pal.fwPalette);
        this.pyro.salvo(3);
      },
      onSelectHorizon: (horizonId) => {
        this.state.horizon = horizonId;
        this.skyline.setHorizon(horizonId);
        this.pyro.salvo(2);
      },
      onSelectCity: (cityId) => {
        this.state.cityId = cityId;
      },
      onReleaseWish: (wish, immediate) => {
        const pal = this.getPalette();
        const lx = this.width * (0.16 + Math.random() * 0.68);
        const ly = immediate ? this.horizonY - 12 : this.horizonY * (0.16 + Math.random() * 0.28);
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
          this.pyro.spawnInstantBurst(lx, this.horizonY * 0.3, 'willow', C_GOLD, 0.72);
        }
      },
      onDeleteWish: (id) => this.pyro.removeLantern(id),
      onQuickSalvo: () => this.pyro.salvo(7),
      onQuickShape: (kind) => {
        const x = this.width * (0.28 + Math.random() * 0.44);
        const y = this.horizonY * (0.26 + Math.random() * 0.16);
        this.pyro.launch(x, y, kind, kind === 'heart' ? C_RED : null, 0, null, 1.08);
      },
      onStartRehearsal: () => {
        this.setNeonView(false);
        this.pyro.stopShow();
        this.pyro.clearWords();
        this.pyro.setAvoidCenter(false);
        this.pyro.setLively(0);
        this.clockSpin = 1;
        this.codePhase = 'launch';
      },
      onCountdownSecond: (sec) => {
        this.sound.playCountdownTick(sec);
        this.pyro.clearWords();
        const col = sec <= 3 ? C_RED : sec % 2 ? C_GOLD : C_WHITE;
        this.pyro.writeText(String(sec), col, 0.46, 0, true);
        this.clockSpin = Math.max(0.08, sec / 10);
      },
      onMidnightFinale: (city, isRehearsal) => {
        this.clockSpin = 0;
        this.codePhase = 'skywrite';
        this.sound.playMidnightBell();
        this.pyro.clearWords();
        this.pyro.setAvoidCenter(false);
        this.pyro.setLively(2.2);
        this.pyro.salvo(9);

        const pal = this.getPalette();
        const list = [
          { salvo: 9, wait: 0.75 },
          { words: this.state.year || '2027', c: pal.yearColorIdx, hold: 3.4 },
          { salvo: 7, wait: 1.3 },
          { words: this.state.wish || 'Happy New Year', c: pal.wishColorIdx, hold: 3.4 },
        ];
        if (this.state.to) list.push({ words: this.state.to, c: C_PINK, hold: 2.6 });
        list.push({ salvo: 9, wait: 2.2 });

        this.pyro.playShow(list, {
          loop: false,
          onEnd: () => {
            this.pyro.setLively(1.1);
            this.codePhase = 'fireworks';
            if (isRehearsal) {
              this.setNeonView(true);
            }
          },
        });
        this.ui.showToast(`¡Feliz Año Nuevo ${this.state.year || '2027'} en ${city.name}!`);
      },
    });

    this.boot();
  }

  getPalette() {
    return PALETTES[this.state.theme] || PALETTES.neon;
  }

  async boot() {
    const delay = (ms) => new Promise((r) => setTimeout(r, ms));
    await Promise.race([document.fonts.ready, delay(1200)]);

    this.resize();
    this.seedSavedWishes();
    this.bindEvents();

    const pal = this.getPalette();
    this.pyro.setPaletteColors(pal.fwPalette);

    if (this.state.isSharedEnvelope) {
      // Shared wish link (#to/#from/#m): show pure AMOLED "Encender la mecha" envelope!
      this.setNeonView(false);
      this.pyro.setLively(0.45);
      this.ui.showEnvelope(this.state);
    } else {
      // Default: La Previa (Giant Neon Countdown + Cinema Fireworks)
      this.setNeonView(true);
      this.pyro.salvo(5); // Immediate celebratory opening burst on arrival!
      this.showTransientHint();
    }

    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  setNeonView(enabled) {
    this.neonView = Boolean(enabled);
    this.ui.setNeonViewClass(this.neonView);
    this.pyro.setAvoidCenter(this.neonView);
    if (this.neonView) {
      this.pyro.stopShow();
      this.pyro.clearWords();
      this.pyro.setLively(1.15);
      this.codePhase = 'fireworks';
    }
  }

  runWishShow(data, showAnswersOnEnd = false) {
    this.setNeonView(false);
    this.ui.setAnswersVisible(false);
    this.pyro.stopShow();
    this.pyro.clearWords();
    this.pyro.setAvoidCenter(false);
    this.pyro.setLively(1.0);
    this.codePhase = 'skywrite';

    const pal = this.getPalette();
    const list = [];
    if (data.to) list.push({ words: data.to, c: C_GOLD, hold: 1.9 });
    list.push({ words: data.wish || 'Happy New Year', c: pal.wishColorIdx, hold: 2.8 });
    list.push({ words: data.year || '2027', c: pal.yearColorIdx, hold: 2.1 });
    if (data.from) list.push({ words: data.from, c: C_PINK, hold: 2.0 });
    list.push({ salvo: 7, wait: 2.6 });

    this.pyro.playShow(list, {
      loop: !showAnswersOnEnd,
      onEnd: () => {
        if (showAnswersOnEnd) {
          this.ui.setAnswersVisible(true);
          this.pyro.playShow([{ salvo: 5, wait: 2.8 }, { words: data.year || '2027', c: pal.yearColorIdx, hold: 3.0 }], { loop: true });
        }
      },
    });
  }

  showTransientHint() {
    clearTimeout(this.hintTimer);
    this.ui.setHintVisible(true);
    this.hintTimer = setTimeout(() => this.ui.setHintVisible(false), 5000);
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
    this.horizonY = Math.round(this.height * (isMobile ? 0.70 : 0.74));

    const dpr = this.tier.dpr;
    this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.skyCanvas.width = Math.max(1, Math.floor(this.width));
    this.skyCanvas.height = Math.max(1, Math.floor(this.horizonY));

    this.pyro.configure(this.width, this.height, this.horizonY, this.tier.maxSparks, this.tier.reducedMotion);
    this.skyline.resize(this.width, this.height, this.horizonY, this.state.horizon, this.getPalette(), this.tier.starCount);
  }

  bindEvents() {
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => this.resize(), 120);
    });

    document.addEventListener('visibilitychange', () => {
      this.lastFrame = performance.now();
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.ui.setHintVisible(false);

      const x = e.clientX;
      const y = e.clientY;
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
      if (this.holding) this.chargePos = { x: e.clientX, y: e.clientY };
    }, { passive: true });

    window.addEventListener('pointerup', (e) => {
      clearTimeout(this.holdTimer);
      this.pointer.active = false;

      if (this.holding) {
        const power = Math.min(1, (performance.now() - this.chargeStart) / 1000);
        this.holding = false;
        this.pyro.setCharge(null);
        this.sound.stopCharge();
        this.pyro.spawnInstantBurst(
          this.chargePos.x,
          Math.min(this.horizonY - 26, this.chargePos.y),
          'supernova',
          null,
          0.95 + power * 0.55
        );
        return;
      }

      if (e.target === this.canvas && e.clientY < this.horizonY + 24) {
        this.pyro.launch(e.clientX, Math.max(52, Math.min(this.horizonY - 40, e.clientY)), null, null, 0, null, 1.0);
      }
    });

    window.addEventListener('pointercancel', () => {
      clearTimeout(this.holdTimer);
      this.holding = false;
      this.pointer.active = false;
      this.pyro.setCharge(null);
      this.sound.stopCharge();
    });

    window.addEventListener('deviceorientation', (e) => {
      if (typeof e.gamma === 'number') {
        this.parallaxTarget = Math.max(-14, Math.min(14, -e.gamma * 0.45));
      }
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        this.pyro.salvo(5);
      } else if (e.key === 'n' || e.key === 'N') {
        this.setNeonView(!this.neonView);
      } else if (e.key === 'r' || e.key === 'R') {
        this.ui.startRehearse10s();
      } else if (e.key === 'm' || e.key === 'M') {
        this.ui.toggleAudioUI();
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
          this.pyro.setPaletteColors(pal.fwPalette);
          this.ui.syncFromState();
          this.pyro.salvo(2);
        }
      }
    });
  }

  loop(now) {
    const rawDt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.time += dt;

    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.45) {
      this.fps = this.fpsFrames / this.fpsAccum;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    // Gentle adaptive spark cap guard for older mobile phones
    this.slowFrames = dt > 0.045 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 90 && this.pyro.maxSparks > 1100 && this.time > 3) {
      this.pyro.maxSparks = Math.max(1000, Math.round(this.pyro.maxSparks * 0.78));
      this.slowFrames = 0;
    }

    this.parallaxCurrent += (this.parallaxTarget - this.parallaxCurrent) * dt * 4.2;

    if (this.holding) {
      const progress = Math.min(1, (now - this.chargeStart) / 1000);
      this.sound.updateCharge(progress);
      this.pyro.setCharge({
        x: this.chargePos.x,
        y: this.chargePos.y,
        progress,
        color: this.getPalette().accent,
      });
    }

    // Update cinema pyrotechnics & pyramid bloom buffer
    this.pyro.step(dt, this.pointer, this.parallaxCurrent);

    // 1. Render Upper Sky onto pure #000000 offscreen canvas
    const sctx = this.skyCtx;
    sctx.fillStyle = '#000000';
    sctx.fillRect(0, 0, this.skyCanvas.width, this.skyCanvas.height);
    this.skyline.draw(
      sctx,
      this.time,
      dt,
      this.parallaxCurrent,
      this.clockSpin,
      this.tier.reducedMotion,
      this.pyro.getActiveFlashes()
    );
    sctx.drawImage(this.pyro.getFxCanvas(), 0, 0);

    // 2. Composite Upper Sky onto pure #000000 Main Canvas
    const ctx = this.ctx;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.drawImage(this.skyCanvas, 0, 0, this.width, this.horizonY);

    // 3. Draw Wavy Water Reflection (skyline mirror + silky pyramid bloom reflection)
    this.reflection.draw(
      ctx,
      this.skyCanvas,
      this.pyro.getBloomCanvas(),
      this.width,
      this.height,
      this.horizonY,
      this.time,
      this.tier.stripHeight,
      this.tier.reducedMotion
    );

    this.ui.updateCodePhase(this.codePhase, this.fps, this.pyro.getParticleCount());
    requestAnimationFrame((t) => this.loop(t));
  }
}

new NocturneApp();
