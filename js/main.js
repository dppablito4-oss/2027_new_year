/**
 * Nocturne 2027 — Main Application Orchestrator.
 * Supports:
 *  - Home (`#/`): Ultra-minimal pure #000000 AMOLED Neon Countdown + cinema fireworks
 *  - Custom URL (`#/<slug>`): Locked Pre-New-Year greeting OR Unlocked Post-New-Year letter landing
 *  - Preview (`#/<slug>?abrir=1`): Preview the unlocked Post-New-Year editorial letter landing
 *  - Legacy wish (`#to=...&from=...&m=...`): Stateless sky-writing envelope
 */

import { PALETTES, readUrlState, parseRoute, detectDeviceTier } from './config.js';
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
    this.slowFrames = 0;

    this.ui = new UIController({
      getState: () => ({ ...this.state }),
      getCanvas: () => this.canvas,
      onToggleAudio: () => this.sound.toggle(),
      onEnableAudio: () => this.sound.setEnabled(true),
      onGoHome: () => this.enterHome(),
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
            { words: dedication.pre_greeting || '¡Felices Fiestas!', c: pal.wishColorIdx, hold: 2.6 },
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
      onMidnightFinale: (city, isRehearsal, activeDedication) => {
        this.clockSpin = 0;
        this.codePhase = 'skywrite';
        this.sound.playMidnightBell();
        this.pyro.clearWords();
        this.pyro.setAvoidCenter(false);
        this.pyro.setLively(1.9);
        this.pyro.salvo(9);

        if (activeDedication) {
          this.pyro.playShow(
            [
              { salvo: 9, wait: 0.7 },
              { words: activeDedication.recipient_name, c: C_GOLD, hold: 2.2 },
            ],
            {
              loop: false,
              onEnd: () => {
                this.pyro.setLively(0.9);
                this.codePhase = 'fireworks';
                this.ui.showDedicationLanding(activeDedication);
              },
            }
          );
          return;
        }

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
    return PALETTES[this.state.theme] || PALETTES.neon;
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

    await this.handleRoute();

    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.loop(t));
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

  async handleRoute() {
    const token = ++this.routeToken;
    const route = parseRoute();

    this.ui.closeAllDrawers();
    this.pyro.stopShow();
    this.pyro.clearWords();

    if (route.type === 'home') {
      this.enterHome();
      return;
    }

    if (route.type === 'legacy-wish') {
      this.neonView = false;
      this.ui.setNeonViewClass(false);
      this.pyro.setLively(0.45);
      this.ui.showEnvelope({
        from: route.from,
        to: route.to,
        year: route.year,
        buttonLabel: 'Encender la mecha',
      });
      this.pendingFuseAction = () => {
        this.runWishShow(route, true);
      };
      return;
    }

    if (route.type === 'dedication') {
      this.pyro.setLively(0.5);
      this.ui.setNeonViewClass(false);
      try {
        const dedication = await fetchDedicationBySlug(route.slug);
        if (token !== this.routeToken) return;
        if (!dedication) {
          this.ui.showNotFound(route.slug);
          return;
        }

        // Apply saved theme & horizon
        if (dedication.theme && PALETTES[dedication.theme]) this.state.theme = dedication.theme;
        if (dedication.horizon && this.state.horizon !== dedication.horizon) this.state.horizon = dedication.horizon;
        this.applyThemeHorizon();

        const isUnlocked = route.preview || Date.now() >= new Date(dedication.unlock_at).getTime();
        if (!isUnlocked) {
          this.neonView = true;
          this.pyro.setAvoidCenter(true);
          this.pyro.setLively(1.0);
          this.ui.showLockedDedication(dedication);
          this.pyro.salvo(4);
        } else {
          this.neonView = false;
          this.pyro.setAvoidCenter(true);
          this.pyro.setLively(0.55);
          this.ui.showEnvelope({
            from: dedication.sender_name,
            to: dedication.recipient_name,
            year: '2027',
            buttonLabel: 'Abrir dedicatoria',
          });
          this.pendingFuseAction = () => {
            this.pyro.setLively(0.95);
            this.pyro.salvo(7);
            this.pyro.writeText(dedication.recipient_name, C_GOLD, 1.9, 0.1, false);
            setTimeout(() => {
              if (token === this.routeToken) {
                this.ui.showDedicationLanding(dedication);
              }
            }, 950);
          };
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

    window.addEventListener('hashchange', () => this.handleRoute());

    document.addEventListener('visibilitychange', () => {
      this.lastFrame = performance.now();
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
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
        window.location.hash = '#/';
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
          this.applyThemeHorizon();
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

    this.pyro.step(dt, this.pointer, this.parallaxCurrent);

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

    const ctx = this.ctx;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.drawImage(this.skyCanvas, 0, 0, this.width, this.horizonY);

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
