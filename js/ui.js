/**
 * Nocturne 2027 — UI Facade Controller.
 * Composes CreatorController, StoryController, and ClockController, and manages
 * drawers/inert/scrim, overlays, Zen mode, code panel, wish lanterns, toast,
 * clipboard copy, and PNG postcard capture.
 */

import { PALETTES, WORLD_CITIES } from './config.js';
import { CreatorController } from './creator.js';
import { StoryController } from './story.js';
import { ClockController } from './clock.js';

const WISH_STORAGE_KEY = 'nocturne2027_wishes';

export class UIController {
  constructor(callbacks) {
    this.cb = callbacks;
    this.state = callbacks.getState();
    this.activeDrawer = null;
    this.returnFocus = null;
    this.retryAction = null;
    this.toastTimer = null;
    this.zenPeekTimer = null;
    this.wakeLock = null;
    this.wishes = this.loadWishes();
    this.activeDedication = null;

    this.el = {
      cdPill: document.getElementById('countdown-pill'),
      cdCity: document.getElementById('cd-city'),
      neonRecipient: document.getElementById('neon-recipient'),
      neonBanner: document.getElementById('neon-banner'),
      dedicationPreCta: document.getElementById('dedication-pre-cta'),
      dedicationPreMeta: document.getElementById('dedication-pre-meta'),
      btnIgnitePre: document.getElementById('btn-ignite-pre'),

      wishEnvelope: document.getElementById('wish-envelope'),
      envWho: document.getElementById('env-who'),
      envWhom: document.getElementById('env-whom'),
      btnLightFuse: document.getElementById('btn-light-fuse'),
      notFoundCard: document.getElementById('dedication-not-found'),
      nfTitle: document.getElementById('nf-title'),
      nfSlug: document.getElementById('nf-slug'),
      btnNfRetry: document.getElementById('btn-nf-retry'),
      btnNfCreate: document.getElementById('btn-nf-create'),
      btnNfHome: document.getElementById('btn-nf-home'),
      wishAnswers: document.getElementById('wish-answers'),
      btnAnswerReply: document.getElementById('btn-answer-reply'),
      btnAnswerNeon: document.getElementById('btn-answer-neon'),

      btnAudio: document.getElementById('btn-audio'),
      btnCode: document.getElementById('btn-code'),
      btnZen: document.getElementById('btn-zen'),
      btnExitZen: document.getElementById('btn-exit-zen'),
      btnModeNeon: document.getElementById('btn-mode-neon'),
      btnCustomize: document.getElementById('btn-customize'),
      btnRehearse: document.getElementById('btn-rehearse'),
      btnWishes: document.getElementById('btn-wishes'),
      btnWorld: document.getElementById('btn-world'),
      btnCloseCode: document.getElementById('btn-close-code'),
      codePanel: document.getElementById('code-panel'),
      codeYear: document.getElementById('code-year'),
      codeWish: document.getElementById('code-wish'),
      codeWishCol: document.getElementById('code-wish-col'),
      codeYearCol: document.getElementById('code-year-col'),
      codeTelemetry: document.getElementById('code-telemetry'),

      scrim: document.getElementById('drawer-scrim'),
      drawerMore: document.getElementById('drawer-more'),
      btnMore: document.getElementById('btn-more'),
      drawerCustomize: document.getElementById('drawer-customize'),
      drawerWishes: document.getElementById('drawer-wishes'),
      drawerWorld: document.getElementById('drawer-world'),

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
      toast: document.getElementById('toast'),
      liveStatus: document.getElementById('live-status'),
    };

    this.creator = new CreatorController({
      getState: () => this.cb.getState(),
      isCustomizeDrawerOpen: () => this.activeDrawer === 'customize',
      isAuthorPreview: () => this.isAuthorPreview(),
      setCustomizeLabel: (label) => { this.el.btnCustomize.querySelector('span').textContent = label; },
      closeAllDrawers: (opts) => this.closeAllDrawers(opts),
      openCustomizeDrawer: () => this.toggleDrawer('customize'),
      exitStoryMode: () => this.exitStoryMode(),
      hideAllOverlays: () => this.hideAllOverlays(),
      scrollToGreeting: () => this.scrollToGreeting(),
      goHome: () => this.cb.onGoHome(),
      selectTheme: (themeId) => { this.cb.onSelectTheme(themeId); this.syncFromState(); },
      selectHorizon: (horizonId) => { this.cb.onSelectHorizon(horizonId); this.syncFromState(); },
      previewSkyWrite: (patch) => this.cb.onPreviewSkyWrite(patch),
      quickSalvo: () => this.cb.onQuickSalvo(),
      capturePostcard: () => this.capturePostcard(),
      copyText: (text, msg) => this.copyText(text, msg),
      showToast: (msg) => this.showToast(msg),
    });

    this.story = new StoryController({
      getActiveDedication: () => this.activeDedication,
      setActiveDedication: (dedication) => { this.activeDedication = dedication; },
      setServerOffset: (offset) => { this.clock.serverOffset = offset; },
      closeAllDrawers: (opts) => this.closeAllDrawers(opts),
      cancelUnlock: () => this.clock.cancelUnlock(),
      hideAllOverlays: () => this.hideAllOverlays(),
      setNeonViewClass: (enabled) => this.setNeonViewClass(enabled),
      updateCountdown: () => this.clock.updateCountdown(),
      startNewDedication: () => this.startNewDedication(),
      onSignatureSpark: (x, y) => this.cb.onSignatureSpark(x, y),
      onQuickHeart: () => this.cb.onQuickShape('heart'),
      showToast: (msg) => this.showToast(msg),
    });

    this.clock = new ClockController({
      getState: () => this.state,
      getActiveDedication: () => this.activeDedication,
      getActiveDrawer: () => this.activeDrawer,
      isStoryShowCountdown: () => this.story.storyShowCountdown,
      onStoryMidnight: () => this.story.onMidnightReached(),
      setStoryTimerText: (text) => this.story.setCountdownText(text),
      onSelectCity: (cityId) => {
        this.cb.onSelectCity(cityId);
        this.syncFromState();
        this.clock.updateCountdown();
      },
      onStartRehearsal: () => this.cb.onStartRehearsal(),
      onCountdownSecond: (sec) => this.cb.onCountdownSecond(sec),
      onMidnightFinale: (isRehearsal) => this.cb.onMidnightFinale(isRehearsal),
      onUnlockDue: (card) => this.cb.onUnlockDue(card),
      exitStoryMode: () => this.exitStoryMode(),
      closeAllDrawers: (opts) => this.closeAllDrawers(opts),
      hideAllOverlays: () => this.hideAllOverlays(),
      showToast: (msg) => this.showToast(msg),
    });

    this.initControls();
    this.syncFromState();
    this.renderWishList();
    this.clock.startCountdownLoop();
  }

  get creatorStep() { return this.creator.creatorStep; }
  get lastCreated() { return this.creator.lastCreated; }
  get nextUnlockCheck() { return this.clock.nextUnlockCheck; }
  set nextUnlockCheck(value) { this.clock.nextUnlockCheck = value; }
  get serverOffset() { return this.clock.serverOffset; }
  set serverOffset(value) { this.clock.serverOffset = value; }

  initControls() {
    this.el.cdPill.addEventListener('click', () => this.toggleDrawer('world'));
    this.el.btnAudio.addEventListener('click', () => this.toggleAudioUI());
    this.el.btnMore.addEventListener('click', () => this.toggleDrawer('more'));
    this.el.btnCode.addEventListener('click', () => {
      this.closeAllDrawers();
      this.toggleCodePanel();
      if (!this.el.codePanel.hidden) this.el.btnCloseCode.focus();
    });
    this.el.btnCloseCode.addEventListener('click', () => this.toggleCodePanel(false));
    this.el.btnZen.addEventListener('click', () => this.setZenMode(true));
    this.el.btnExitZen.addEventListener('click', () => this.setZenMode(false));

    // Dock & top navigation
    this.el.btnModeNeon.addEventListener('click', () => {
      if (this.isAuthorPreview()) this.toggleDrawer('customize');
      else this.cb.onGoToStart();
    });
    this.el.btnCustomize.addEventListener('click', () => this.toggleDrawer('customize'));
    this.el.btnRehearse.addEventListener('click', () => {
      this.closeAllDrawers();
      this.startRehearse10s();
    });
    this.el.btnWishes.addEventListener('click', () => this.toggleDrawer('wishes'));
    this.el.btnWorld.addEventListener('click', () => this.toggleDrawer('world'));

    // Locked pre-2027 greeting ignite
    this.el.btnIgnitePre.addEventListener('click', () => {
      if (this.activeDedication) this.cb.onIgnitePreGreeting(this.activeDedication);
    });

    // Legacy envelope
    this.el.btnLightFuse.addEventListener('click', () => {
      this.hideEnvelope();
      this.setAudioVisual(this.cb.onEnableAudio());
      this.cb.onLightFuse();
    });

    // Not-found & load error actions
    this.el.btnNfRetry.addEventListener('click', () => {
      if (typeof this.retryAction === 'function') this.retryAction();
    });
    this.el.btnNfCreate.addEventListener('click', () => this.startNewDedication());
    this.el.btnNfHome.addEventListener('click', () => this.cb.onGoHome());

    // Legacy answers
    this.el.btnAnswerReply.addEventListener('click', () => this.startNewDedication());
    this.el.btnAnswerNeon.addEventListener('click', () => this.cb.onGoHome());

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

    // Floating lanterns wish capsule form
    this.el.inputWishCapsule.addEventListener('input', () => {
      this.el.wishCharCount.textContent = `${this.el.inputWishCapsule.value.length} / 120`;
    });
    this.el.wishForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = this.el.inputWishCapsule.value.trim();
      if (!text) return;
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
      this.showToast('Linterna enviada al cielo');
    });

    window.addEventListener('pointermove', () => this.peekZenExit(), { passive: true });
    window.addEventListener('pointerdown', () => this.peekZenExit(), { passive: true });
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && document.body.classList.contains('zen-mode')) {
        this.setZenMode(false);
      }
    });
  }

  startNewDedication() {
    this.cb.onGoHome();
    this.creator.resetCreatorForm();
    this.toggleDrawer('customize');
  }

  /* ==================== Sub-controller Forwarding ==================== */
  resetCreatorForm() { this.creator.resetCreatorForm(); }
  showStoryLanding(dedication, opts) { this.story.showStoryLanding(dedication, opts); }
  exitStoryMode() { this.story.exitStoryMode(); }
  scrollToGreeting() { return this.story.scrollToGreeting(); }
  startRehearse10s() { this.clock.startRehearse10s(); }
  cancelRehearsal() { this.clock.cancelRehearsal(); }
  cancelUnlock() { this.clock.cancelUnlock(); }
  updateCountdown() { this.clock.updateCountdown(); }

  focusLockedGreeting() {
    this.el.btnIgnitePre.focus({ preventScroll: true });
  }

  /* ==================== Standard View Switchers ==================== */
  hideAllOverlays() {
    this.retryAction = null;
    this.el.wishEnvelope.hidden = true;
    this.el.notFoundCard.hidden = true;
    this.el.wishAnswers.hidden = true;
    document.body.classList.remove('envelope-open');
  }

  showHomeHero() {
    this.activeDedication = null;
    this.clock.cancelUnlock();
    this.exitStoryMode();
    this.hideAllOverlays();
    this.el.neonRecipient.hidden = true;
    this.el.dedicationPreCta.hidden = true;
    this.el.neonBanner.textContent = 'Happy New Year';
    this.setNeonViewClass(true);
    this.clock.updateCountdown();
  }

  showLockedDedication(dedication) {
    this.activeDedication = dedication;
    this.clock.cancelUnlock();
    this.clock.serverOffset = dedication.server_now ? Date.parse(dedication.server_now) - Date.now() : 0;
    this.clock.nextUnlockCheck = 0;
    this.exitStoryMode();
    this.hideAllOverlays();
    this.el.neonRecipient.textContent = `Para ${dedication.recipient_name}`;
    this.el.neonRecipient.hidden = false;
    this.el.neonBanner.textContent = dedication.pre_greeting || 'Feliz Año Nuevo anticipado';
    this.el.dedicationPreMeta.textContent = `Espera al 1 de enero para ver la sorpresa de ${dedication.sender_name}`;
    this.el.dedicationPreCta.hidden = false;
    this.setNeonViewClass(true);
    this.clock.tickCountdown();
  }

  showNotFound(slug) {
    this.activeDedication = null;
    this.clock.cancelUnlock();
    this.exitStoryMode();
    this.hideAllOverlays();
    this.setNeonViewClass(false);
    this.el.nfTitle.textContent = 'Esta dedicatoria no existe';
    this.el.nfSlug.textContent = `/#/${slug}`;
    this.el.btnNfRetry.hidden = true;
    this.el.btnNfCreate.hidden = false;
    this.el.btnNfHome.hidden = false;
    this.el.notFoundCard.hidden = false;
  }

  showLoadError(slug, onRetry) {
    this.activeDedication = null;
    this.clock.cancelUnlock();
    this.exitStoryMode();
    this.hideAllOverlays();
    this.retryAction = typeof onRetry === 'function' ? onRetry : null;
    this.setNeonViewClass(false);
    this.el.nfTitle.textContent = 'No se pudo cargar la dedicatoria';
    this.el.nfSlug.textContent = `/#/${slug}`;
    this.el.btnNfRetry.hidden = false;
    this.el.btnNfCreate.hidden = true;
    this.el.btnNfHome.hidden = false;
    this.el.notFoundCard.hidden = false;
  }

  showEnvelope({ from, to, year, buttonLabel = 'Encender la mecha' }) {
    this.clock.cancelUnlock();
    this.exitStoryMode();
    this.hideAllOverlays();
    this.el.envWho.textContent = from ? `${from} te dejó una dedicatoria` : 'Tienes una dedicatoria';
    this.el.envWhom.textContent = to ? `Para ${to}` : `Año Nuevo ${year || '2027'}`;
    this.el.btnLightFuse.textContent = buttonLabel;
    this.el.wishEnvelope.hidden = false;
    document.body.classList.add('envelope-open');
  }

  hideEnvelope() {
    this.el.wishEnvelope.hidden = true;
    document.body.classList.remove('envelope-open');
  }

  setAnswersVisible(visible) { this.el.wishAnswers.hidden = !visible; }

  toggleAudioUI() {
    this.setAudioVisual(this.cb.onToggleAudio());
  }

  setAudioVisual(enabled) {
    this.el.btnAudio.setAttribute('aria-pressed', String(enabled));
    this.el.btnAudio.setAttribute('aria-label', enabled ? 'Silenciar sonido' : 'Activar sonido');
  }

  syncFromState() {
    this.state = this.cb.getState();
    const pal = PALETTES[this.state.theme] || PALETTES.electric;
    const city = WORLD_CITIES.find((c) => c.id === this.state.cityId) || WORLD_CITIES[4];

    document.documentElement.style.setProperty('--neon-a', pal.neonA);
    document.documentElement.style.setProperty('--neon-b', pal.neonB);
    this.el.cdCity.textContent = city.short;

    this.el.codeWish.textContent = JSON.stringify(this.state.wish);
    this.el.codeYear.textContent = JSON.stringify(this.state.year);
    this.el.codeWishCol.textContent = JSON.stringify(pal.wish.toLowerCase());
    this.el.codeYearCol.textContent = JSON.stringify(pal.year.toLowerCase());

    this.creator.syncThemeAndHorizon(this.state.theme, this.state.horizon);
  }

  isAuthorPreview() {
    return Boolean(this.creator.lastCreated && this.activeDedication === this.creator.lastCreated);
  }

  setNeonViewClass(enabled) {
    document.body.classList.toggle('neon-view', enabled);
    const home = enabled && !this.activeDedication;
    const preview = this.isAuthorPreview();
    this.el.btnModeNeon.querySelector('span').textContent = preview ? 'Compartir' : this.activeDedication ? 'Volver al saludo' : 'Volver al inicio';
    this.el.btnModeNeon.hidden = enabled;
    this.el.btnCustomize.hidden = !home;
  }

  /* ==================== Drawers, Code Panel & Zen ==================== */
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
      more: [this.el.drawerMore, this.el.btnMore],
      customize: [this.el.drawerCustomize, this.el.btnCustomize],
      wishes: [this.el.drawerWishes, this.el.btnWishes],
      world: [this.el.drawerWorld, this.el.btnWorld],
    };
    const entry = map[name];
    if (entry) {
      this.returnFocus = document.activeElement;
      entry[0].hidden = false;
      for (const child of document.body.children) {
        if (child !== entry[0] && child !== this.el.scrim && child !== this.el.toast && child !== this.el.liveStatus) {
          child.inert = true;
        }
      }
      if (name === 'customize') {
        this.creator.focusTitle();
      } else {
        entry[0].querySelector('.drawer-close').focus();
      }
      entry[1].setAttribute('aria-expanded', 'true');
      if (name === 'world') {
        this.el.cdPill.setAttribute('aria-expanded', 'true');
        this.clock.renderWorldList();
      }
    }
  }

  closeAllDrawers({ restoreFocus = true } = {}) {
    if (!this.activeDrawer) return;
    this.activeDrawer = null;
    for (const child of document.body.children) child.inert = false;
    this.el.drawerMore.hidden = true;
    this.el.btnMore.setAttribute('aria-expanded', 'false');
    this.el.scrim.hidden = true;
    this.el.drawerCustomize.hidden = true;
    this.el.drawerWishes.hidden = true;
    this.el.drawerWorld.hidden = true;
    this.el.btnCustomize.setAttribute('aria-expanded', 'false');
    this.el.btnWishes.setAttribute('aria-expanded', 'false');
    this.el.btnWorld.setAttribute('aria-expanded', 'false');
    this.el.cdPill.setAttribute('aria-expanded', 'false');
    if (restoreFocus) this.returnFocus?.focus({ preventScroll: true });
    this.returnFocus = null;
  }

  toggleCodePanel(force) {
    const show = typeof force === 'boolean' ? force : this.el.codePanel.hidden;
    this.el.codePanel.hidden = !show;
    this.el.btnCode.setAttribute('aria-expanded', String(show));
    this.el.btnCode.textContent = show ? 'Ocultar código' : 'Mostrar código';
  }

  setZenMode(enabled) {
    document.body.classList.toggle('zen-mode', enabled);
    this.el.btnExitZen.hidden = !enabled;
    if (enabled) {
      this.closeAllDrawers();
      this.toggleCodePanel(false);
      document.body.classList.add('zen-peek');
      this.peekZenExit();
      if (document.documentElement.requestFullscreen) {
        try { const p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
      }
      if (navigator.wakeLock && navigator.wakeLock.request) {
        navigator.wakeLock.request('screen').then((l) => { this.wakeLock = l; }).catch(() => {});
      }
    } else {
      document.body.classList.remove('zen-peek');
      clearTimeout(this.zenPeekTimer);
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
      if (this.wakeLock) { this.wakeLock.release().catch(() => {}); this.wakeLock = null; }
    }
  }

  peekZenExit() {
    if (!document.body.classList.contains('zen-mode')) return;
    document.body.classList.add('zen-peek');
    clearTimeout(this.zenPeekTimer);
    this.zenPeekTimer = setTimeout(() => document.body.classList.remove('zen-peek'), 2600);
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

  /* ==================== Toast, Clipboard & Postcard ==================== */
  showWishPopover(lantern) {
    const pad = 16;
    const popW = Math.min(280, window.innerWidth - pad * 2);
    this.el.wishPopover.style.left = `${Math.max(pad, Math.min(window.innerWidth - popW - pad, lantern.x - popW / 2))}px`;
    this.el.wishPopover.style.top = `${Math.max(76, Math.min(window.innerHeight - 160, lantern.y + 22))}px`;
    this.el.wishPopoverText.textContent = lantern.text;
    const date = new Date(lantern.createdAt);
    this.el.wishPopoverMeta.textContent = isNaN(date.getTime())
      ? '2027'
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

  async copyText(text, msg = 'Copiado') {
    try {
      await navigator.clipboard.writeText(text);
      this.showToast(msg);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      const host = this.el.drawerCustomize.hidden ? document.body : this.el.drawerCustomize;
      host.appendChild(ta);
      ta.select();
      const copied = document.execCommand('copy');
      ta.remove();
      this.showToast(copied ? msg : 'Selecciona el enlace para copiarlo');
    }
  }

  capturePostcard() {
    const canvas = this.cb.getCanvas();
    const out = document.createElement('canvas');
    // Keep high-density postcard downloads independent of live render cost.
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    out.width = canvas.width * scale;
    out.height = canvas.height * scale;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
    const fs = Math.max(12, Math.round(out.width * 0.012));
    ctx.font = `500 ${fs}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(255,246,239,0.56)';
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText('2027newyear.sypablitodp.site', out.width - fs * 1.4, out.height - fs * 1.1);
    const link = document.createElement('a');
    link.download = 'nocturne-2027.png'; link.href = out.toDataURL('image/png'); link.click();
    this.showToast('Postal PNG guardada');
  }

  /* ==================== Wishes LocalStorage ==================== */
  loadWishes() {
    try {
      const raw = localStorage.getItem(WISH_STORAGE_KEY);
      if (!raw) return [];
      const p = JSON.parse(raw);
      return Array.isArray(p) ? p.slice(0, 24) : [];
    } catch (_) { return []; }
  }
  saveWishes() {
    try { localStorage.setItem(WISH_STORAGE_KEY, JSON.stringify(this.wishes.slice(0, 24))); } catch (_) {}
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
      const p = document.createElement('p');
      p.className = 'wish-item-text'; p.textContent = wish.text;
      const meta = document.createElement('span');
      meta.className = 'wish-item-time';
      const d = new Date(wish.createdAt);
      meta.textContent = isNaN(d.getTime()) ? '2027' : d.toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      body.append(p, meta);
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'wish-mini-btn'; del.textContent = '×';
      del.addEventListener('click', () => {
        this.wishes = this.wishes.filter((w) => w.id !== wish.id);
        this.saveWishes();
        this.cb.onDeleteWish(wish.id);
        this.renderWishList();
      });
      li.append(body, del);
      this.el.wishList.appendChild(li);
    });
  }
}
