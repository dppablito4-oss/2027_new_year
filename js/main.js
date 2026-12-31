/**
 * Nocturne 2027 — Main Application Orchestrator.
 * Routes:
 *  - `#/`                                -> Minimal pure AMOLED giant neon countdown
 *  - `#/<slug>` (locked before Jan 1)    -> Pre-New-Year countdown + "Espera al 1 de enero..."
 *  - `#/<slug>` (anticipated unlocked)   -> Full vertical story WITH countdown (before Jan 1)
 *  - `#/<slug>` (after Jan 1 / ?vista=2027) -> Full vertical story WITHOUT countdown
 */

import { PALETTES, PERU_2027_ISO, readUrlState, parseRoute, detectDeviceTier } from './config.js';
import { fetchDedicationBySlug } from './supabaseClient.js';
import { SoundEngine } from './audio.js';
import { SkylineRenderer } from './skyline.js';
import { PyroEngine, C_GOLD, C_WHITE, C_RED, C_PINK } from './particles.js';
import { WaterReflection } from './reflection.js';
import { UIController } from './ui.js';

class NocturneApp {
  constructor() {
    this.canvas = document.getElementById('stage-canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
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
    this.pendingFuseAction = null;
    this.routeToken = 0;

    this.time = 0;
    this.lastFrame = performance.now();
    this.fps = 60;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.slowSamples = 0;

    this.ui = new UIController({
      getState: () => ({ ...this.state }),
      getCanvas: () => this.canvas,
      onToggleAudio: () => this.sound.toggle(),
      onEnableAudio: () => this.sound.setEnabled(true),
      onGoHome: () => this.goHome(),
      onGoToStart: () => this.goToStart(),
      onUnlockDue: (card) => this.refreshLockedCard(card),
      onSignatureSpark: (x, y) => {
        const clampedX = Math.max(24, Math.min(this.width - 24, x));
        const clampedY = Math.max(24, Math.min(this.horizonY - 24, y));
        this.pyro.ball(clampedX, clampedY, 34, 115, 0.95, C_GOLD, { tw: 1, g: 36, w: 1.4 });
        this.pyro.ball(clampedX, clampedY, 16, 70, 0.65, C_WHITE, { tw: 1, g: 24, w: 1.2 });
        this.pyro.addFlash(clampedX, clampedY, C_GOLD, 0.55);
        this.sound.playGlitterChime(0.6);
      },
      onIgnitePreGreeting: (dedication) => {
        this.sound.setEnabled(true);
        this.ui.setAudioVisual(true);
        this.pyro.setAvoidCenter(false);
        this.pyro.clearWords();
        this.ui.setNeonViewClass(false);
        this.codePhase = 'skywrite';
        const pal = this.getPalette();
        this.pyro.playShow(
          [
            { words: dedication.recipient_name, c: C_GOLD, hold: 1.9 },
            { words: dedication.pre_greeting || 'Feliz Año Nuevo anticipado', c: pal.wishColorIdx, hold: 2.5 },
            { salvo: 7, wait: 2.4 },
          ],
          {
            loop: false,
            onEnd: () => {
              this.pyro.setAvoidCenter(true);
              this.ui.setNeonViewClass(true);
              this.codePhase = 'fireworks';
            },
          }
        );
      },
      onLightFuse: () => {
        if (typeof this.pendingFuseAction === 'function') {
          const fn = this.pendingFuseAction;
          this.pendingFuseAction = null;
          fn();
        }
      },
      onPreviewSkyWrite: (patch) => {
        Object.assign(this.state, patch);
        this.runWishShow(this.state, false);
      },
      onSelectTheme: (themeId) => {
        this.state.theme = themeId;
        this.applyThemeHorizon();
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
          id: wish.id, text: wish.text, createdAt: wish.createdAt,
          x: lx, y: ly, color: pal.accent, immediate,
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
        const y = this.horizonY * (0.24 + Math.random() * 0.16);
        this.pyro.launch(x, y, kind, kind === 'heart' ? C_RED : null, 0, null, 1.08);
      },
      onStartRehearsal: () => {
        this.neonView = false;
        this.ui.setNeonViewClass(false);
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
      onMidnightFinale: (isRehearsal) => {
        this.clockSpin = 0;
        this.codePhase = 'skywrite';
        this.sound.playMidnightBell();
        this.pyro.clearWords();
        this.pyro.setAvoidCenter(false);
        this.pyro.setLively(1.9);
        this.pyro.salvo(9);

        const pal = this.getPalette();
        this.pyro.playShow(
          [
            { salvo: 9, wait: 0.75 },
            { words: '2027', c: pal.yearColorIdx, hold: 3.2 },
            { salvo: 7, wait: 1.3 },
            { words: 'Happy New Year', c: pal.wishColorIdx, hold: 3.2 },
          ],
          {
            loop: false,
            onEnd: () => {
              this.pyro.setLively(1.1);
              this.codePhase = 'fireworks';
              if (isRehearsal) this.enterHome();
            },
          }
        );
      },
    });

    this.boot();
  }

  getPalette() {
    return PALETTES[this.state.theme] || PALETTES.electric;
  }

  applyThemeHorizon() {
    const pal = this.getPalette();
    this.skyline.setPalette(pal);
    this.skyline.setHorizon(this.state.horizon);
    this.pyro.setPaletteColors(pal.fwPalette);
    this.ui.syncFromState();
  }

  async boot() {
    const delay = (ms) => new Promise((r) => setTimeout(r, ms));
    await Promise.race([document.fonts.ready, delay(1200)]);
    this.resize();
    this.seedSavedWishes();
    this.bindEvents();
    this.applyThemeHorizon();
    this.handleRoute();
    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  goHome() {
    if (location.hash !== '#/') history.pushState(null, '', '#/');
    this.handleRoute();
  }

  goToStart() {
    if (!this.ui.activeDedication) return this.goHome();
    if (this.ui.scrollToGreeting()) return;

    // Return from the locked greeting animation without changing the card or its timer.
    this.pyro.stopShow();
    this.pyro.clearWords();
    this.pyro.setAvoidCenter(true);
    this.codePhase = 'fireworks';
    this.ui.setNeonViewClass(true);
    this.ui.focusLockedGreeting();
  }

  enterHome() {
    this.neonView = true;
    this.pendingFuseAction = null;
    this.pyro.stopShow();
    this.pyro.clearWords();
    this.pyro.setAvoidCenter(true);
    this.pyro.setLively(1.15);
    this.codePhase = 'fireworks';
    this.ui.showHomeHero();
    this.pyro.salvo(5);
  }

  async refreshLockedCard(card) {
    const token = this.routeToken;
    try {
      const fresh = await fetchDedicationBySlug(card.slug);
      if (token !== this.routeToken || card !== this.ui.activeDedication) return;
      if (!fresh) return this.ui.showNotFound(card.slug);
      if (fresh.locked) {
        this.ui.showLockedDedication(fresh);
        return;
      }
      this.pyro.stopShow();
      this.pyro.clearWords();
      this.pyro.setAvoidCenter(true);
      this.codePhase = 'fireworks';
      this.ui.showStoryLanding(fresh);
      this.sound.playMidnightBell();
      this.pyro.playShow([
        { salvo: 9, wait: 0.7 },
        { words: fresh.recipient_name, c: C_GOLD, hold: 2.2 },
      ]);
    } catch {
      if (token !== this.routeToken || card !== this.ui.activeDedication) return;
      this.ui.nextUnlockCheck = Date.now() + 5000;
      this.ui.showToast('Sin conexión. Reintentando en 5 segundos…');
    }
  }

  async handleRoute() {
    const token = ++this.routeToken;
    const route = parseRoute();

    this.ui.cancelRehearsal();
    this.ui.activeDedication = null;
    this.ui.exitStoryMode();
    this.ui.hideAllOverlays();
    this.ui.closeAllDrawers();
    this.pendingFuseAction = null;
    this.clockSpin = 0;
    this.pyro.stopShow();
    this.pyro.clearWords();

    if (route.type === 'invalid') {
      this.ui.showNotFound(route.slug);
      return;
    }

    if (route.type === 'home') {
      this.enterHome();
      return;
    }

    if (route.type === 'legacy-wish') {
      this.neonView = false;
      this.ui.setNeonViewClass(false);
      this.pyro.setLively(0.45);
      this.ui.showEnvelope({ from: route.from, to: route.to, year: route.year, buttonLabel: 'Encender la mecha' });
      this.pendingFuseAction = () => this.runWishShow(route, true);
      return;
    }

    if (route.type === 'dedication') {
      this.pyro.setLively(0.5);
      try {
        // A preview uses only the author's in-memory draft from this tab.
        const preview = this.ui.lastCreated?.slug === route.slug &&
          (route.forcePost2027 || route.forceAnticipated);
        const dedication = preview ? this.ui.lastCreated : await fetchDedicationBySlug(route.slug);
        if (token !== this.routeToken) return;
        if (!dedication) {
          this.ui.showNotFound(route.slug);
          return;
        }

        if (dedication.theme && PALETTES[dedication.theme]) this.state.theme = dedication.theme;
        if (dedication.horizon) this.state.horizon = dedication.horizon;
        this.applyThemeHorizon();

        const nowMs = preview ? Date.now() : Date.parse(dedication.server_now);
        const isAfterNewYear = nowMs >= Date.parse(PERU_2027_ISO);

        if (dedication.locked) {
          // Locked pre-New-Year state: neon countdown + "Espera al 1 de enero..."
          this.neonView = true;
          this.pyro.setAvoidCenter(true);
          this.pyro.setLively(1.0);
          this.ui.showLockedDedication(dedication);
          this.pyro.salvo(4);
        } else {
          // Full-page vertical AMOLED story landing!
          // Show countdown ONLY if opened before Jan 1 (or forced anticipated preview)
          const showCountdown = preview ? route.forceAnticipated : !isAfterNewYear;
          this.neonView = false;
          this.pyro.setAvoidCenter(true);
          this.pyro.setLively(1.05);
          this.codePhase = 'fireworks';
          this.ui.showStoryLanding(dedication, { showCountdown });
          this.pyro.salvo(7);
        }
      } catch (_) {
        if (token !== this.routeToken) return;
        this.ui.showToast('No se pudo cargar la dedicatoria');
        this.enterHome();
      }
    }
  }

  runWishShow(data, showAnswersOnEnd = false) {
    this.neonView = false;
    this.ui.setNeonViewClass(false);
    this.ui.setAnswersVisible(false);
    this.pyro.stopShow();
    this.pyro.clearWords();
    this.pyro.setAvoidCenter(false);
    this.pyro.setLively(1.0);
    this.codePhase = 'skywrite';
    const pal = this.getPalette();
    const list = [];
    if (data.to) list.push({ words: data.to, c: C_GOLD, hold: 1.9 });
    list.push({ words: data.wish || 'Happy New Year', c: pal.wishColorIdx, hold: 2.6 });
    list.push({ words: data.year || '2027', c: pal.yearColorIdx, hold: 2.1 });
    if (data.from) list.push({ words: data.from, c: C_PINK, hold: 1.9 });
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

  seedSavedWishes() {
    const wishes = this.ui.getWishes().slice(0, 12);
    const pal = this.getPalette();
    wishes.forEach((w, idx) => {
      this.pyro.addLantern({
        id: w.id, text: w.text, createdAt: w.createdAt,
        x: this.width * (0.14 + ((idx * 0.17) % 0.72)),
        y: this.horizonY * (0.16 + (idx % 3) * 0.1),
        color: pal.accent, immediate: false,
      });
    });
  }

  resize() {
    this.tier = detectDeviceTier(window.innerWidth);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    const isMobile = this.width < 768;
    this.horizonY = Math.round(this.height * (isMobile ? 0.70 : 0.74));
    // Match the resolution of the sky and effects buffers.
    this.canvas.width = Math.max(1, this.width);
    this.canvas.height = Math.max(1, this.height);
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
    window.addEventListener('hashchange', () => this.handleRoute());
    document.addEventListener('visibilitychange', () => { this.lastFrame = performance.now(); });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const lantern = this.pyro.hitTestLantern(e.clientX, e.clientY);
      if (lantern) {
        this.ui.showWishPopover(lantern);
        this.sound.playGlitterChime(0.5);
        return;
      }
      this.pointer.x = e.clientX; this.pointer.y = e.clientY; this.pointer.active = true;
      this.chargePos = { x: e.clientX, y: e.clientY }; this.holding = false;
      clearTimeout(this.holdTimer);
      this.holdTimer = setTimeout(() => {
        this.holding = true; this.chargeStart = performance.now(); this.sound.startCharge();
      }, 240);
    });

    window.addEventListener('pointermove', (e) => {
      this.pointer.x = e.clientX; this.pointer.y = e.clientY;
      this.parallaxTarget = ((e.clientX / Math.max(1, this.width)) - 0.5) * -18;
      if (this.holding) this.chargePos = { x: e.clientX, y: e.clientY };
    }, { passive: true });

    window.addEventListener('pointerup', (e) => {
      clearTimeout(this.holdTimer);
      this.pointer.active = false;
      if (this.holding) {
        const power = Math.min(1, (performance.now() - this.chargeStart) / 1000);
        this.holding = false; this.pyro.setCharge(null); this.sound.stopCharge();
        this.pyro.spawnInstantBurst(this.chargePos.x, Math.min(this.horizonY - 26, this.chargePos.y), 'supernova', null, 0.95 + power * 0.55);
        return;
      }
      if (e.target === this.canvas && e.clientY < this.horizonY + 24) {
        this.pyro.launch(e.clientX, Math.max(52, Math.min(this.horizonY - 40, e.clientY)), null, null, 0, null, 1.0);
      }
    });

    window.addEventListener('pointercancel', () => {
      clearTimeout(this.holdTimer);
      this.holding = false; this.pointer.active = false;
      this.pyro.setCharge(null); this.sound.stopCharge();
    });

    window.addEventListener('deviceorientation', (e) => {
      if (typeof e.gamma === 'number') this.parallaxTarget = Math.max(-14, Math.min(14, -e.gamma * 0.45));
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.ui.activeDrawer) {
        this.ui.closeAllDrawers();
        return;
      }
      if (this.ui.activeDrawer || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space' && tag === 'BODY' && !document.body.classList.contains('story-mode')) {
        e.preventDefault(); this.pyro.salvo(5);
      } else if (e.key === 'n' || e.key === 'N') {
        this.goToStart();
      } else if (e.key === 'r' || e.key === 'R') {
        this.ui.startRehearse10s();
      } else if (e.key === 'm' || e.key === 'M') {
        this.ui.toggleAudioUI();
      } else if (e.key === 'h' || e.key === 'H') {
        this.ui.setZenMode(!document.body.classList.contains('zen-mode'));
      } else if (e.key === 'Escape') {
        this.ui.closeAllDrawers(); this.ui.toggleCodePanel(false); this.ui.setZenMode(false);
      } else if (['1', '2', '3', '4', '5', '6', '7'].includes(e.key)) {
        const ids = Object.keys(PALETTES);
        const chosen = ids[Number(e.key) - 1];
        if (chosen) { this.state.theme = chosen; this.applyThemeHorizon(); this.pyro.salvo(2); }
      }
    });
  }

  loop(now) {
    const rawDt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    // The opaque mobile form covers the sky. Keep the postcard and timed shows live.
    if (this.tier.isMobile && this.ui.activeDrawer === 'customize' &&
        this.ui.creatorStep < 2 && this.codePhase === 'fireworks') {
      requestAnimationFrame((t) => this.loop(t));
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.time += dt;

    this.fpsAccum += rawDt; this.fpsFrames++;
    if (this.fpsAccum >= 0.45) {
      this.fps = this.fpsFrames / this.fpsAccum;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
      this.ui.updateCodePhase(this.codePhase, this.fps, this.pyro.getParticleCount());
      this.slowSamples = this.fps < 40 ? this.slowSamples + 1 : 0;
      if (this.slowSamples >= 2) {
        this.pyro.maxSparks = Math.max(700, Math.round(this.pyro.maxSparks * 0.75));
        this.tier.stripHeight = Math.max(6, this.tier.stripHeight - 3);
        this.slowSamples = 0;
      }
    }

    this.parallaxCurrent += (this.parallaxTarget - this.parallaxCurrent) * dt * 4.2;

    if (this.holding) {
      const progress = Math.min(1, (now - this.chargeStart) / 1000);
      this.sound.updateCharge(progress);
      this.pyro.setCharge({ x: this.chargePos.x, y: this.chargePos.y, progress, color: this.getPalette().accent });
    }

    this.pyro.step(dt, this.pointer, this.parallaxCurrent);

    const sctx = this.skyCtx;
    sctx.fillStyle = '#000000';
    sctx.fillRect(0, 0, this.skyCanvas.width, this.skyCanvas.height);
    this.skyline.draw(sctx, this.time, dt, this.parallaxCurrent, this.clockSpin, this.tier.reducedMotion, this.pyro.getActiveFlashes());
    sctx.drawImage(this.pyro.getFxCanvas(), 0, 0);

    const ctx = this.ctx;
    ctx.drawImage(this.skyCanvas, 0, 0, this.width, this.horizonY);

    this.reflection.draw(ctx, this.skyCanvas, this.pyro.getBloomCanvas(), this.width, this.height, this.horizonY, this.time, this.tier.stripHeight, this.tier.reducedMotion);

    requestAnimationFrame((t) => this.loop(t));
  }
}

new NocturneApp();
