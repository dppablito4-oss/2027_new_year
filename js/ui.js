/**
 * Nocturne 2027 — UI Controller.
 * Drives the giant Neon Countdown, compact pill countdown, 10s Rehearsal,
 * Shared Wish Envelope, Escribir/WhatsApp drawer, Wishes, Global Wave,
 * Live Code panel, and TV/Zen Wake Lock mode.
 */

import { PALETTES, HORIZONS, WORLD_CITIES, buildShareUrl, buildWhatsAppUrl } from './config.js';

const WISH_STORAGE_KEY = 'nocturne2027_wishes';

export class UIController {
  constructor(callbacks) {
    this.cb = callbacks;
    this.state = callbacks.getState();
    this.activeDrawer = null;
    this.toastTimer = null;
    this.zenPeekTimer = null;
    this.wakeLock = null;
    this.wishes = this.loadWishes();

    // Countdown & rehearsal state
    this.rehearseTargetMs = null;
    this.rehearseLastSec = null;
    this.rehearseRestoreTimer = null;
    this.lastLiveMidnightFired = {};

    this.el = {
      brandSub: document.getElementById('hud-context-label'),
      cdPill: document.getElementById('countdown-pill'),
      cdCity: document.getElementById('cd-city'),
      cdDigits: document.getElementById('cd-digits'),
      neonBanner: document.getElementById('neon-banner'),
      neonTimer: document.getElementById('neon-timer'),
      neonSub: document.getElementById('neon-sub'),
      btnPreviaWrite: document.getElementById('btn-previa-write'),
      btnPreviaRehearse: document.getElementById('btn-previa-rehearse'),
      btnPreviaTv: document.getElementById('btn-previa-tv'),
      wishEnvelope: document.getElementById('wish-envelope'),
      envWho: document.getElementById('env-who'),
      envWhom: document.getElementById('env-whom'),
      btnLightFuse: document.getElementById('btn-light-fuse'),
      wishAnswers: document.getElementById('wish-answers'),
      btnAnswerReply: document.getElementById('btn-answer-reply'),
      btnAnswerNeon: document.getElementById('btn-answer-neon'),
      btnAudio: document.getElementById('btn-audio'),
      btnZen: document.getElementById('btn-zen'),
      btnExitZen: document.getElementById('btn-exit-zen'),
      btnModeNeon: document.getElementById('btn-mode-neon'),
      btnRehearse: document.getElementById('btn-rehearse'),
      btnCustomize: document.getElementById('btn-customize'),
      btnWishes: document.getElementById('btn-wishes'),
      btnWorld: document.getElementById('btn-world'),
      btnCode: document.getElementById('btn-code'),
      btnCloseCode: document.getElementById('btn-close-code'),
      codePanel: document.getElementById('code-panel'),
      codeYear: document.getElementById('code-year'),
      codeWish: document.getElementById('code-wish'),
      codeWishCol: document.getElementById('code-wish-col'),
      codeYearCol: document.getElementById('code-year-col'),
      codeTelemetry: document.getElementById('code-telemetry'),
      scrim: document.getElementById('drawer-scrim'),
      drawerCustomize: document.getElementById('drawer-customize'),
      drawerWishes: document.getElementById('drawer-wishes'),
      drawerWorld: document.getElementById('drawer-world'),
      inputTo: document.getElementById('input-to'),
      inputFrom: document.getElementById('input-from'),
      inputWish: document.getElementById('input-wish'),
      inputYear: document.getElementById('input-year'),
      paletteGrid: document.getElementById('palette-grid'),
      horizonGrid: document.getElementById('horizon-grid'),
      btnApplyText: document.getElementById('btn-apply-text'),
      btnDrawerSalvo: document.getElementById('btn-drawer-salvo'),
      btnCopyLink: document.getElementById('btn-copy-link'),
      btnShareWhatsapp: document.getElementById('btn-share-whatsapp'),
      btnPreviewEnvelope: document.getElementById('btn-preview-envelope'),
      btnCapturePng: document.getElementById('btn-capture-png'),
      wishForm: document.getElementById('wish-form'),
      inputWishCapsule: document.getElementById('input-wish-capsule'),
      wishCharCount: document.getElementById('wish-char-count'),
      wishTotalCount: document.getElementById('wish-total-count'),
      wishList: document.getElementById('wish-list'),
      wishEmpty: document.getElementById('wish-empty'),
      wishPopover: document.getElementById('wish-popover'),
      wishPopoverText: document.getElementById('wish-popover-text'),
      wishPopoverMeta: document.getElementById('wish-popover-meta'),
      btnClosePopover: document.getElementById('btn-close-popover'),
      worldList: document.getElementById('world-list'),
      worldProgressPct: document.getElementById('world-progress-pct'),
      worldProgressFill: document.getElementById('world-progress-fill'),
      worldProgressTrack: document.getElementById('world-progress-track'),
      gestureHint: document.getElementById('gesture-hint'),
      toast: document.getElementById('toast'),
      liveStatus: document.getElementById('live-status'),
    };

    this.initControls();
    this.syncFromState();
    this.renderWishList();
    this.renderWorldList();
    this.updateCountdown();
    this.startCountdownLoop();
  }

  initControls() {
    // Top bar
    this.el.cdPill.addEventListener('click', () => this.toggleDrawer('world'));
    this.el.btnAudio.addEventListener('click', () => this.toggleAudioUI());
    this.el.btnZen.addEventListener('click', () => this.setZenMode(true));
    this.el.btnExitZen.addEventListener('click', () => this.setZenMode(false));

    // Previa neon hero quick buttons
    this.el.btnPreviaWrite.addEventListener('click', () => this.toggleDrawer('customize'));
    this.el.btnPreviaRehearse.addEventListener('click', () => this.startRehearse10s());
    this.el.btnPreviaTv.addEventListener('click', () => this.setZenMode(true));

    // Envelope buttons
    this.el.btnLightFuse.addEventListener('click', () => {
      this.hideEnvelope();
      this.setAudioVisual(this.cb.onEnableAudio());
      this.cb.onLightFuse();
    });

    this.el.btnAnswerReply.addEventListener('click', () => {
      this.setAnswersVisible(false);
      this.toggleDrawer('customize');
      this.el.inputTo.value = this.state.from || '';
      this.el.inputFrom.value = this.state.to || '';
      this.el.inputWish.value = 'Feliz Año Nuevo';
      setTimeout(() => this.el.inputWish.focus(), 100);
    });

    this.el.btnAnswerNeon.addEventListener('click', () => {
      this.setAnswersVisible(false);
      this.cb.onSetNeonView(true);
    });

    // Bottom dock
    this.el.btnModeNeon.addEventListener('click', () => {
      this.closeAllDrawers();
      this.setAnswersVisible(false);
      this.cancelRehearsal();
      this.cb.onSetNeonView(true);
    });

    this.el.btnRehearse.addEventListener('click', () => {
      this.closeAllDrawers();
      this.startRehearse10s();
    });

    this.el.btnCustomize.addEventListener('click', () => this.toggleDrawer('customize'));
    this.el.btnWishes.addEventListener('click', () => this.toggleDrawer('wishes'));
    this.el.btnWorld.addEventListener('click', () => this.toggleDrawer('world'));
    this.el.btnCode.addEventListener('click', () => this.toggleCodePanel());
    this.el.btnCloseCode.addEventListener('click', () => this.toggleCodePanel(false));

    // Code overlay quick buttons
    this.el.codePanel.querySelectorAll('[data-trigger]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = btn.dataset.trigger;
        if (a === 'salvo') this.cb.onQuickSalvo();
        else if (a === 'heart') this.cb.onQuickShape('heart');
        else if (a === 'snowflake') this.cb.onQuickShape('snowflake');
      });
    });

    // Drawers close
    this.el.scrim.addEventListener('click', () => this.closeAllDrawers());
    document.querySelectorAll('[data-close-drawer]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeAllDrawers());
    });
    this.el.btnClosePopover.addEventListener('click', () => {
      this.el.wishPopover.hidden = true;
    });

    // Customize presets & actions
    document.querySelectorAll('[data-wish-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.el.inputWish.value = btn.dataset.wishPreset;
        this.applyCustomizeAndLaunch();
      });
    });

    this.el.btnApplyText.addEventListener('click', () => this.applyCustomizeAndLaunch());
    this.el.btnDrawerSalvo.addEventListener('click', () => this.cb.onQuickSalvo());

    [this.el.inputTo, this.el.inputFrom, this.el.inputWish, this.el.inputYear].forEach((input) => {
      input.addEventListener('input', () => this.updateShareHref());
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.applyCustomizeAndLaunch();
        }
      });
    });

    this.el.btnCopyLink.addEventListener('click', () => this.copyShareLink());
    this.el.btnShareWhatsapp.addEventListener('click', () => this.updateShareHref());
    this.el.btnPreviewEnvelope.addEventListener('click', () => {
      this.pullInputsIntoState();
      this.closeAllDrawers();
      this.showEnvelope(this.state);
      this.cb.onPreviewEnvelope();
    });
    this.el.btnCapturePng.addEventListener('click', () => this.capturePostcard());

    // Palette selector cards
    Object.values(PALETTES).forEach((pal) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'palette-card';
      btn.setAttribute('role', 'radio');
      btn.dataset.paletteId = pal.id;
      btn.setAttribute('aria-checked', String(pal.id === this.state.theme));

      const swatches = document.createElement('div');
      swatches.className = 'palette-swatches';
      [pal.wish, pal.neonA, pal.neonB].forEach((hex) => {
        const dot = document.createElement('span');
        dot.className = 'swatch-dot';
        dot.style.backgroundColor = hex;
        swatches.appendChild(dot);
      });
      const name = document.createElement('span');
      name.className = 'palette-name';
      name.textContent = pal.name;
      btn.append(swatches, name);
      btn.addEventListener('click', () => {
        this.cb.onSelectTheme(pal.id);
        this.state = this.cb.getState();
        this.syncFromState();
      });
      this.el.paletteGrid.appendChild(btn);
    });

    // Horizon cards
    Object.values(HORIZONS).forEach((hor) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'horizon-card';
      btn.setAttribute('role', 'radio');
      btn.dataset.horizonId = hor.id;
      btn.setAttribute('aria-checked', String(hor.id === this.state.horizon));
      btn.textContent = hor.name;
      btn.addEventListener('click', () => {
        this.cb.onSelectHorizon(hor.id);
        this.state = this.cb.getState();
        this.syncFromState();
      });
      this.el.horizonGrid.appendChild(btn);
    });

    // Wish capsule form
    this.el.inputWishCapsule.addEventListener('input', () => {
      this.el.wishCharCount.textContent = `${this.el.inputWishCapsule.value.length} / 120`;
    });

    this.el.wishForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = this.el.inputWishCapsule.value.trim();
      if (!text) {
        this.showToast('Escribe tu deseo antes de liberar la linterna');
        this.el.inputWishCapsule.focus();
        return;
      }
      const wish = {
        id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: text.slice(0, 120),
        createdAt: new Date().toISOString(),
      };
      this.wishes.unshift(wish);
      this.saveWishes();
      this.el.inputWishCapsule.value = '';
      this.el.wishCharCount.textContent = '0 / 120';
      this.renderWishList();
      this.cb.onReleaseWish(wish, true);
      this.showToast('Tu linterna de deseo subió al cielo 2027');
    });

    window.addEventListener('pointermove', () => this.peekZenExit(), { passive: true });
    window.addEventListener('pointerdown', () => this.peekZenExit(), { passive: true });
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && document.body.classList.contains('zen-mode')) {
        this.setZenMode(false);
      }
    });

    const isNarrowOrTouch = window.innerWidth < 768 || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.el.gestureHint.textContent = isNarrowOrTouch
      ? 'Toca para lanzar · Mantén: Supernova'
      : 'Clic para lanzar · Mantén: Supernova · Espacio: salva · N: neón';
  }

  toggleAudioUI() {
    const enabled = this.cb.onToggleAudio();
    this.setAudioVisual(enabled);
    this.showToast(enabled ? 'Audio con reverb activado' : 'Audio silenciado');
  }

  setAudioVisual(enabled) {
    this.el.btnAudio.setAttribute('aria-pressed', String(enabled));
    this.el.btnAudio.setAttribute('aria-label', enabled ? 'Silenciar sonido' : 'Activar sonido');
  }

  syncFromState() {
    this.state = this.cb.getState();
    const pal = PALETTES[this.state.theme] || PALETTES.neon;
    const hor = HORIZONS[this.state.horizon] || HORIZONS.citadel;
    const city = WORLD_CITIES.find((c) => c.id === this.state.cityId) || WORLD_CITIES[4];

    // Sync neon CSS variables live with selected palette
    document.documentElement.style.setProperty('--neon-a', pal.neonA);
    document.documentElement.style.setProperty('--neon-b', pal.neonB);

    this.el.inputTo.value = this.state.to;
    this.el.inputFrom.value = this.state.from;
    this.el.inputWish.value = this.state.wish;
    this.el.inputYear.value = this.state.year;
    this.el.brandSub.textContent = `${hor.name} · ${city.name}`;
    this.el.cdCity.textContent = city.short;
    this.el.neonSub.textContent = `La previa ${this.state.year || '2027'} · ${city.name}`;
    this.el.neonBanner.textContent = this.state.wish || 'Happy New Year';

    this.el.codeWish.textContent = JSON.stringify(this.state.wish);
    this.el.codeYear.textContent = JSON.stringify(this.state.year);
    this.el.codeWishCol.textContent = JSON.stringify(pal.wish.toLowerCase());
    this.el.codeYearCol.textContent = JSON.stringify(pal.year.toLowerCase());

    this.el.paletteGrid.querySelectorAll('.palette-card').forEach((card) => {
      card.setAttribute('aria-checked', String(card.dataset.paletteId === this.state.theme));
    });
    this.el.horizonGrid.querySelectorAll('.horizon-card').forEach((card) => {
      card.setAttribute('aria-checked', String(card.dataset.horizonId === this.state.horizon));
    });

    this.updateShareHref();
  }

  pullInputsIntoState() {
    const patch = {
      to: this.el.inputTo.value.trim().slice(0, 24),
      from: this.el.inputFrom.value.trim().slice(0, 24),
      wish: this.el.inputWish.value.trim().slice(0, 44) || 'Happy New Year',
      year: this.el.inputYear.value.trim().slice(0, 8) || '2027',
    };
    this.cb.onUpdateTextState(patch);
    this.state = this.cb.getState();
    this.syncFromState();
    return patch;
  }

  applyCustomizeAndLaunch() {
    const patch = this.pullInputsIntoState();
    this.closeAllDrawers();
    this.setAnswersVisible(false);
    this.cancelRehearsal();
    this.cb.onLaunchSkyWrite(patch);
    this.showToast('¡Cohetes escribiendo tu mensaje en el cielo!');
  }

  updateShareHref() {
    const previewState = {
      ...this.state,
      to: this.el.inputTo.value.trim().slice(0, 24),
      from: this.el.inputFrom.value.trim().slice(0, 24),
      wish: this.el.inputWish.value.trim().slice(0, 44) || 'Happy New Year',
      year: this.el.inputYear.value.trim().slice(0, 8) || '2027',
    };
    this.el.btnShareWhatsapp.href = buildWhatsAppUrl(previewState);
  }

  setNeonViewClass(enabled) {
    document.body.classList.toggle('neon-view', enabled);
    this.el.btnModeNeon.setAttribute('aria-pressed', String(enabled));
  }

  showEnvelope(data) {
    const from = data.from || '';
    const to = data.to || '';
    this.el.envWho.textContent = from
      ? `${from} te envió fuegos artificiales`
      : 'Alguien te envió fuegos artificiales';
    this.el.envWhom.textContent = to ? `Para ${to}` : `¡Feliz ${data.year || '2027'}!`;
    this.el.wishEnvelope.hidden = false;
    document.body.classList.add('envelope-open');
  }

  hideEnvelope() {
    this.el.wishEnvelope.hidden = true;
    document.body.classList.remove('envelope-open');
  }

  setAnswersVisible(visible) {
    this.el.wishAnswers.hidden = !visible;
  }

  toggleDrawer(name) {
    if (this.activeDrawer === name) {
      this.closeAllDrawers();
      return;
    }
    this.closeAllDrawers();
    this.activeDrawer = name;
    this.el.scrim.hidden = false;
    this.el.wishPopover.hidden = true;

    const map = {
      customize: [this.el.drawerCustomize, this.el.btnCustomize],
      wishes: [this.el.drawerWishes, this.el.btnWishes],
      world: [this.el.drawerWorld, this.el.btnWorld],
    };
    const entry = map[name];
    if (entry) {
      entry[0].hidden = false;
      entry[1].setAttribute('aria-expanded', 'true');
      if (name === 'world') {
        this.el.cdPill.setAttribute('aria-expanded', 'true');
        this.renderWorldList();
      }
    }
  }

  closeAllDrawers() {
    this.activeDrawer = null;
    this.el.scrim.hidden = true;
    this.el.drawerCustomize.hidden = true;
    this.el.drawerWishes.hidden = true;
    this.el.drawerWorld.hidden = true;
    this.el.btnCustomize.setAttribute('aria-expanded', 'false');
    this.el.btnWishes.setAttribute('aria-expanded', 'false');
    this.el.btnWorld.setAttribute('aria-expanded', 'false');
    this.el.cdPill.setAttribute('aria-expanded', 'false');
  }

  toggleCodePanel(force) {
    const show = typeof force === 'boolean' ? force : this.el.codePanel.hidden;
    this.el.codePanel.hidden = !show;
    this.el.btnCode.setAttribute('aria-expanded', String(show));
  }

  setZenMode(enabled) {
    document.body.classList.toggle('zen-mode', enabled);
    this.el.btnExitZen.hidden = !enabled;
    if (enabled) {
      this.closeAllDrawers();
      this.el.codePanel.hidden = true;
      this.el.btnCode.setAttribute('aria-expanded', 'false');
      document.body.classList.add('zen-peek');
      this.peekZenExit();
      if (document.documentElement.requestFullscreen) {
        try {
          const p = document.documentElement.requestFullscreen();
          if (p && p.catch) p.catch(() => {});
        } catch (_) {}
      }
      if (navigator.wakeLock && navigator.wakeLock.request) {
        navigator.wakeLock.request('screen').then((l) => { this.wakeLock = l; }).catch(() => {});
      }
    } else {
      document.body.classList.remove('zen-peek');
      clearTimeout(this.zenPeekTimer);
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      if (this.wakeLock) {
        this.wakeLock.release().catch(() => {});
        this.wakeLock = null;
      }
    }
  }

  peekZenExit() {
    if (!document.body.classList.contains('zen-mode')) return;
    document.body.classList.add('zen-peek');
    clearTimeout(this.zenPeekTimer);
    this.zenPeekTimer = setTimeout(() => document.body.classList.remove('zen-peek'), 2600);
  }

  setHintVisible(visible) {
    this.el.gestureHint.classList.toggle('visible', visible);
  }

  updateCodePhase(phase, fps, count) {
    if (this.el.codePanel.hidden) return;
    this.el.codeTelemetry.textContent = `${Math.round(fps)} FPS · ${count} pts`;
    this.el.codePanel.querySelectorAll('.cl').forEach((line) => {
      const p = line.dataset.phase;
      const isActive =
        (phase === 'launch' && p === 'launch') ||
        (phase === 'fireworks' && p === 'fireworks') ||
        (phase === 'skywrite' && (p === 'wish' || p === 'year' || p === 'cond'));
      line.classList.toggle('active', isActive);
    });
  }

  showWishPopover(lantern) {
    const pad = 16;
    const popW = Math.min(280, window.innerWidth - pad * 2);
    const left = Math.max(pad, Math.min(window.innerWidth - popW - pad, lantern.x - popW / 2));
    const top = Math.max(76, Math.min(window.innerHeight - 160, lantern.y + 22));
    this.el.wishPopover.style.left = `${left}px`;
    this.el.wishPopover.style.top = `${top}px`;
    this.el.wishPopoverText.textContent = lantern.text;
    const date = new Date(lantern.createdAt);
    this.el.wishPopoverMeta.textContent = isNaN(date.getTime())
      ? 'Guardado para 2027'
      : `Liberado · ${date.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })}`;
    this.el.wishPopover.hidden = false;
  }

  showToast(message) {
    clearTimeout(this.toastTimer);
    this.el.toast.textContent = message;
    this.el.toast.hidden = false;
    if (this.el.liveStatus) this.el.liveStatus.textContent = message;
    this.toastTimer = setTimeout(() => { this.el.toast.hidden = true; }, 2600);
  }

  async copyShareLink() {
    this.pullInputsIntoState();
    const url = buildShareUrl(this.state);
    try {
      await navigator.clipboard.writeText(url);
      this.showToast('Link con sobre copiado');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      this.showToast('Link listo para compartir');
    }
  }

  capturePostcard() {
    const canvas = this.cb.getCanvas();
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, 0, 0);

    const fontSize = Math.max(12, Math.round(out.width * 0.012));
    ctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(255, 246, 239, 0.56)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('2027newyear.sypablitodp.site', out.width - fontSize * 1.4, out.height - fontSize * 1.1);

    const link = document.createElement('a');
    link.download = `nocturne-${this.state.year || '2027'}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    this.showToast('Postal PNG guardada');
  }

  /* ==================== Wishes LocalStorage ==================== */
  loadWishes() {
    try {
      const raw = localStorage.getItem(WISH_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, 24) : [];
    } catch (_) {
      return [];
    }
  }

  saveWishes() {
    try {
      localStorage.setItem(WISH_STORAGE_KEY, JSON.stringify(this.wishes.slice(0, 24)));
    } catch (_) {}
  }

  getWishes() { return this.wishes; }

  renderWishList() {
    this.el.wishList.innerHTML = '';
    this.el.wishTotalCount.textContent = String(this.wishes.length);
    this.el.wishEmpty.hidden = this.wishes.length > 0;

    this.wishes.forEach((wish) => {
      const li = document.createElement('li');
      li.className = 'wish-item';
      const body = document.createElement('div');
      body.className = 'wish-item-body';
      const p = document.createElement('p');
      p.className = 'wish-item-text';
      p.textContent = wish.text;
      const meta = document.createElement('span');
      meta.className = 'wish-item-time';
      const d = new Date(wish.createdAt);
      meta.textContent = isNaN(d.getTime())
        ? '2027'
        : d.toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      body.append(p, meta);

      const actions = document.createElement('div');
      actions.className = 'wish-item-actions';
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'wish-mini-btn';
      delBtn.setAttribute('aria-label', 'Eliminar deseo');
      delBtn.textContent = '×';
      delBtn.addEventListener('click', () => {
        this.wishes = this.wishes.filter((w) => w.id !== wish.id);
        this.saveWishes();
        this.cb.onDeleteWish(wish.id);
        this.renderWishList();
      });
      actions.appendChild(delBtn);
      li.append(body, actions);
      this.el.wishList.appendChild(li);
    });
  }

  /* ==================== Live Timezone Countdown & 10s Rehearsal ==================== */
  startRehearse10s() {
    clearTimeout(this.rehearseRestoreTimer);
    this.closeAllDrawers();
    this.setAnswersVisible(false);
    this.rehearseTargetMs = Date.now() + 10600;
    this.rehearseLastSec = null;
    document.body.classList.add('rehearsing');
    this.cb.onStartRehearsal();
    this.showToast('Ensayo de los últimos 10 segundos');
    this.updateCountdown();
  }

  cancelRehearsal() {
    clearTimeout(this.rehearseRestoreTimer);
    this.rehearseTargetMs = null;
    this.rehearseLastSec = null;
    document.body.classList.remove('rehearsing');
  }

  getTargetMidnightMs(timeZone) {
    const probe = new Date(Date.UTC(2027, 0, 1, 0, 0, 0));
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23',
    });
    const parts = Object.fromEntries(fmt.formatToParts(probe).map((p) => [p.type, p.value]));
    const asUtc = Date.UTC(
      Number(parts.year), Number(parts.month) - 1, Number(parts.day),
      Number(parts.hour), Number(parts.minute), Number(parts.second)
    );
    return probe.getTime() - (asUtc - probe.getTime());
  }

  formatCompact(ms) {
    if (ms <= 0) return '2027 EN VIVO';
    const total = Math.floor(ms / 1000);
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const p = (n) => String(n).padStart(2, '0');
    return d > 0 ? `${p(d)}d ${p(h)}:${p(m)}:${p(s)}` : `${p(h)}:${p(m)}:${p(s)}`;
  }

  formatNeon(ms) {
    if (ms <= 0) return this.state.year || '2027';
    const total = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const p = (n) => String(n).padStart(2, '0');
    return d > 0 ? `${d}d ${p(h)}h ${p(m)}m ${p(s)}s` : `${p(h)}h ${p(m)}m ${p(s)}s`;
  }

  updateCountdown() {
    const city = WORLD_CITIES.find((c) => c.id === this.state.cityId) || WORLD_CITIES[4];

    // Active 10-second sky-writing rehearsal
    if (this.rehearseTargetMs) {
      const leftMs = this.rehearseTargetMs - Date.now();
      const leftSec = Math.ceil(leftMs / 1000);
      if (leftSec !== this.rehearseLastSec) {
        this.rehearseLastSec = leftSec;
        if (leftSec > 0 && leftSec <= 10) {
          this.el.cdDigits.textContent = `00:00:${String(leftSec).padStart(2, '0')}`;
          this.cb.onCountdownSecond(leftSec);
        } else if (leftSec <= 0) {
          this.rehearseTargetMs = null;
          this.el.cdPill.classList.add('is-live');
          this.el.cdDigits.textContent = '2027 EN VIVO';
          this.cb.onMidnightFinale(city, true);
          this.rehearseRestoreTimer = setTimeout(() => {
            document.body.classList.remove('rehearsing');
          }, 16000);
        }
      }
      return;
    }

    const diff = this.getTargetMidnightMs(city.tz) - Date.now();
    if (diff <= 0) {
      this.el.cdPill.classList.add('is-live');
      this.el.cdDigits.textContent = '2027 EN VIVO';
      this.el.neonTimer.classList.add('is-live');
      this.el.neonTimer.textContent = this.state.year || '2027';
      if (diff > -15000 && !this.lastLiveMidnightFired[city.id]) {
        this.lastLiveMidnightFired[city.id] = true;
        this.cb.onMidnightFinale(city, false);
      }
    } else {
      this.el.cdPill.classList.remove('is-live');
      this.el.neonTimer.classList.remove('is-live');
      this.el.cdDigits.textContent = this.formatCompact(diff);
      this.el.neonTimer.textContent = this.formatNeon(diff);
    }

    if (this.activeDrawer === 'world') {
      this.renderWorldList();
    }
  }

  renderWorldList() {
    const now = Date.now();
    let arrivedCount = 0;
    this.el.worldList.innerHTML = '';

    WORLD_CITIES.forEach((city) => {
      const diff = this.getTargetMidnightMs(city.tz) - now;
      const arrived = diff <= 0;
      if (arrived) arrivedCount++;

      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `world-item${city.id === this.state.cityId ? ' is-selected' : ''}`;
      btn.addEventListener('click', () => {
        this.cb.onSelectCity(city.id);
        this.state = this.cb.getState();
        this.syncFromState();
        this.updateCountdown();
        this.renderWorldList();
        this.showToast(`Siguiendo medianoche de ${city.name}`);
      });

      const info = document.createElement('div');
      info.className = 'world-city-info';
      const name = document.createElement('span');
      name.className = 'world-city-name';
      name.textContent = city.name;
      const tz = document.createElement('span');
      tz.className = 'world-city-tz';
      tz.textContent = city.tz.replace('_', ' ');
      info.append(name, tz);

      const status = document.createElement('span');
      status.className = `world-city-status${arrived ? ' is-arrived' : ''}`;
      status.textContent = arrived ? '¡YA ES 2027!' : this.formatCompact(diff);

      btn.append(info, status);
      li.appendChild(btn);
      this.el.worldList.appendChild(li);
    });

    const pct = Math.round((arrivedCount / WORLD_CITIES.length) * 100);
    this.el.worldProgressPct.textContent = `${pct}%`;
    this.el.worldProgressFill.style.width = `${pct}%`;
    this.el.worldProgressTrack.setAttribute('aria-valuenow', String(pct));
  }

  startCountdownLoop() {
    setInterval(() => this.updateCountdown(), 180);
  }
}
