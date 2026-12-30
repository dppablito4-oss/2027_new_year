/**
 * Nocturne 2027 — Ultra-Minimal UI Controller + Supabase Dedication Flow.
 */

import {
  PALETTES,
  HORIZONS,
  WORLD_CITIES,
  PERU_2027_ISO,
  buildDedicationUrl,
  buildDedicationWhatsAppUrl,
} from './config.js';
import {
  slugify,
  isValidSlug,
  checkSlugAvailable,
  createDedication,
  sendDedicationHeart,
} from './supabaseClient.js';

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

    // Active Supabase dedication (locked pre-2027 or unlocked landing)
    this.activeDedication = null;
    this.unlockNowChoice = false;
    this.slugCheckTimer = null;
    this.lastCreatedUrl = '';
    this.heartSentForSlug = new Set();

    // Countdown & rehearsal state
    this.rehearseTargetMs = null;
    this.rehearseLastSec = null;
    this.rehearseRestoreTimer = null;
    this.lastLiveMidnightFired = {};
    this.dedicationUnlockedFired = {};

    this.el = {
      cdPill: document.getElementById('countdown-pill'),
      cdCity: document.getElementById('cd-city'),
      cdDigits: document.getElementById('cd-digits'),
      neonRecipient: document.getElementById('neon-recipient'),
      neonBanner: document.getElementById('neon-banner'),
      neonTimer: document.getElementById('neon-timer'),
      dedicationPreCta: document.getElementById('dedication-pre-cta'),
      dedicationPreMeta: document.getElementById('dedication-pre-meta'),
      btnIgnitePre: document.getElementById('btn-ignite-pre'),
      wishEnvelope: document.getElementById('wish-envelope'),
      envWho: document.getElementById('env-who'),
      envWhom: document.getElementById('env-whom'),
      btnLightFuse: document.getElementById('btn-light-fuse'),
      dedicationLanding: document.getElementById('dedication-landing'),
      landRecipient: document.getElementById('land-recipient'),
      landHeadline: document.getElementById('land-headline'),
      landBody: document.getElementById('land-body'),
      landSignature: document.getElementById('land-signature'),
      btnSendHeart: document.getElementById('btn-send-heart'),
      landHeartsCount: document.getElementById('land-hearts-count'),
      btnHideLanding: document.getElementById('btn-hide-landing'),
      btnCreateOwn: document.getElementById('btn-create-own'),
      btnReopenLanding: document.getElementById('btn-reopen-landing'),
      notFoundCard: document.getElementById('dedication-not-found'),
      nfSlug: document.getElementById('nf-slug'),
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
      drawerCustomize: document.getElementById('drawer-customize'),
      drawerWishes: document.getElementById('drawer-wishes'),
      drawerWorld: document.getElementById('drawer-world'),
      dedicationResult: document.getElementById('dedication-result'),
      resultUrl: document.getElementById('result-url'),
      btnResultCopy: document.getElementById('btn-result-copy'),
      btnResultWa: document.getElementById('btn-result-wa'),
      btnResultPre: document.getElementById('btn-result-pre'),
      btnResultOpen: document.getElementById('btn-result-open'),
      btnResultNew: document.getElementById('btn-result-new'),
      dedicationForm: document.getElementById('dedication-form'),
      inputSlug: document.getElementById('input-slug'),
      slugStatus: document.getElementById('slug-status'),
      inputTo: document.getElementById('input-to'),
      inputFrom: document.getElementById('input-from'),
      inputPreGreeting: document.getElementById('input-pre-greeting'),
      inputHeadline: document.getElementById('input-headline'),
      inputLetter: document.getElementById('input-letter'),
      letterCharCount: document.getElementById('letter-char-count'),
      unlockMidnight: document.getElementById('unlock-midnight'),
      unlockNow: document.getElementById('unlock-now'),
      paletteGrid: document.getElementById('palette-grid'),
      horizonGrid: document.getElementById('horizon-grid'),
      btnSaveDedication: document.getElementById('btn-save-dedication'),
      btnApplyText: document.getElementById('btn-apply-text'),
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
    this.el.cdPill.addEventListener('click', () => this.toggleDrawer('world'));
    this.el.btnAudio.addEventListener('click', () => this.toggleAudioUI());
    this.el.btnCode.addEventListener('click', () => this.toggleCodePanel());
    this.el.btnCloseCode.addEventListener('click', () => this.toggleCodePanel(false));
    this.el.btnZen.addEventListener('click', () => this.setZenMode(true));
    this.el.btnExitZen.addEventListener('click', () => this.setZenMode(false));

    // Dock
    this.el.btnModeNeon.addEventListener('click', () => {
      this.closeAllDrawers();
      this.cancelRehearsal();
      this.hideAllOverlays();
      if (window.location.hash) {
        window.location.hash = '#/';
      } else {
        this.cb.onGoHome();
      }
    });

    this.el.btnCustomize.addEventListener('click', () => this.toggleDrawer('customize'));
    this.el.btnRehearse.addEventListener('click', () => {
      this.closeAllDrawers();
      this.startRehearse10s();
    });
    this.el.btnWishes.addEventListener('click', () => this.toggleDrawer('wishes'));
    this.el.btnWorld.addEventListener('click', () => this.toggleDrawer('world'));

    // Locked pre-2027 greeting ignite button
    this.el.btnIgnitePre.addEventListener('click', () => {
      if (this.activeDedication) {
        this.cb.onIgnitePreGreeting(this.activeDedication);
      }
    });

    // Envelope open button
    this.el.btnLightFuse.addEventListener('click', () => {
      this.hideEnvelope();
      this.setAudioVisual(this.cb.onEnableAudio());
      this.cb.onLightFuse();
    });

    // Post-New-Year Landing buttons
    this.el.btnSendHeart.addEventListener('click', () => this.handleSendHeart());
    this.el.btnHideLanding.addEventListener('click', () => {
      this.el.dedicationLanding.hidden = true;
      document.body.classList.remove('landing-open');
      this.el.btnReopenLanding.hidden = false;
    });
    this.el.btnReopenLanding.addEventListener('click', () => {
      this.el.btnReopenLanding.hidden = true;
      this.el.dedicationLanding.hidden = false;
      document.body.classList.add('landing-open');
    });
    this.el.btnCreateOwn.addEventListener('click', () => {
      this.el.dedicationLanding.hidden = true;
      document.body.classList.remove('landing-open');
      this.el.btnReopenLanding.hidden = true;
      this.resetCreatorForm();
      this.toggleDrawer('customize');
    });

    // Not-found buttons
    this.el.btnNfCreate.addEventListener('click', () => {
      const slug = this.el.btnNfCreate.dataset.slug || '';
      this.el.notFoundCard.hidden = true;
      this.resetCreatorForm();
      if (slug) this.el.inputSlug.value = slug;
      this.toggleDrawer('customize');
      this.scheduleSlugCheck(slug);
    });
    this.el.btnNfHome.addEventListener('click', () => {
      this.el.notFoundCard.hidden = true;
      window.location.hash = '#/';
    });

    // Legacy wish answer buttons
    this.el.btnAnswerReply.addEventListener('click', () => {
      this.setAnswersVisible(false);
      this.resetCreatorForm();
      this.toggleDrawer('customize');
    });
    this.el.btnAnswerNeon.addEventListener('click', () => {
      this.setAnswersVisible(false);
      window.location.hash = '#/';
    });

    // Code overlay quick buttons
    this.el.codePanel.querySelectorAll('[data-trigger]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = btn.dataset.trigger;
        if (a === 'salvo') this.cb.onQuickSalvo();
        else if (a === 'heart') this.cb.onQuickShape('heart');
        else if (a === 'snowflake') this.cb.onQuickShape('snowflake');
      });
    });

    // Close drawers & popovers
    this.el.scrim.addEventListener('click', () => this.closeAllDrawers());
    document.querySelectorAll('[data-close-drawer]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeAllDrawers());
    });
    this.el.btnClosePopover.addEventListener('click', () => {
      this.el.wishPopover.hidden = true;
    });

    // Dedication form wiring
    this.el.inputSlug.addEventListener('input', () => {
      const cleaned = this.el.inputSlug.value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-+/g, '-');
      this.el.inputSlug.value = cleaned;
      this.scheduleSlugCheck(cleaned);
    });

    this.el.inputTo.addEventListener('input', () => {
      if (!this.el.inputSlug.dataset.touched) {
        const auto = slugify(this.el.inputTo.value ? `para-${this.el.inputTo.value}` : '');
        this.el.inputSlug.value = auto;
        if (auto.length >= 2) this.scheduleSlugCheck(auto);
      }
    });
    this.el.inputSlug.addEventListener('focus', () => {
      this.el.inputSlug.dataset.touched = '1';
    });

    document.querySelectorAll('[data-pre-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.el.inputPreGreeting.value = btn.dataset.prePreset;
      });
    });

    this.el.inputLetter.addEventListener('input', () => {
      this.el.letterCharCount.textContent = `${this.el.inputLetter.value.length} / 1800`;
    });

    this.el.unlockMidnight.addEventListener('click', () => this.setUnlockChoice(false));
    this.el.unlockNow.addEventListener('click', () => this.setUnlockChoice(true));

    this.el.dedicationForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleCreateDedication();
    });

    this.el.btnResultCopy.addEventListener('click', () => this.copyText(this.lastCreatedUrl, 'Link copiado'));
    this.el.btnResultPre.addEventListener('click', () => this.closeAllDrawers());
    this.el.btnResultOpen.addEventListener('click', () => this.closeAllDrawers());
    this.el.btnResultNew.addEventListener('click', () => this.resetCreatorForm());

    this.el.btnApplyText.addEventListener('click', () => {
      const to = this.el.inputTo.value.trim();
      const from = this.el.inputFrom.value.trim();
      const wish = this.el.inputPreGreeting.value.trim() || 'Happy New Year';
      this.closeAllDrawers();
      this.hideAllOverlays();
      this.cb.onPreviewSkyWrite({ to, from, wish, year: '2027' });
    });

    this.el.btnCapturePng.addEventListener('click', () => this.capturePostcard());

    // Palette cards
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
        this.showToast('Escribe tu deseo antes de liberar');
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

  setUnlockChoice(openNow) {
    this.unlockNowChoice = Boolean(openNow);
    this.el.unlockMidnight.setAttribute('aria-checked', String(!this.unlockNowChoice));
    this.el.unlockNow.setAttribute('aria-checked', String(this.unlockNowChoice));
  }

  scheduleSlugCheck(raw) {
    clearTimeout(this.slugCheckTimer);
    const clean = slugify(raw);
    if (!clean || clean.length < 2) {
      this.el.slugStatus.textContent = '';
      this.el.slugStatus.className = 'slug-status';
      return;
    }
    this.el.slugStatus.textContent = 'verificando...';
    this.el.slugStatus.className = 'slug-status wait';
    this.slugCheckTimer = setTimeout(async () => {
      try {
        const res = await checkSlugAvailable(clean);
        if (slugify(this.el.inputSlug.value) !== clean) return;
        if (!res.valid) {
          this.el.slugStatus.textContent = 'mín. 2 letras';
          this.el.slugStatus.className = 'slug-status err';
        } else if (res.available) {
          this.el.slugStatus.textContent = 'disponible';
          this.el.slugStatus.className = 'slug-status ok';
        } else {
          this.el.slugStatus.textContent = 'ya en uso';
          this.el.slugStatus.className = 'slug-status err';
        }
      } catch (_) {
        this.el.slugStatus.textContent = '';
      }
    }, 320);
  }

  async handleCreateDedication() {
    const slug = slugify(this.el.inputSlug.value);
    const recipient = this.el.inputTo.value.trim();
    const sender = this.el.inputFrom.value.trim();
    const preGreeting = this.el.inputPreGreeting.value.trim() || '¡Felices Fiestas!';
    const headline = this.el.inputHeadline.value.trim() || 'Feliz Año Nuevo 2027';
    const letter = this.el.inputLetter.value.trim();

    if (!isValidSlug(slug)) {
      this.showToast('Escribe una URL válida (ej: para-mama)');
      this.el.inputSlug.focus();
      return;
    }
    if (!recipient) {
      this.showToast('Escribe para quién es la dedicatoria');
      this.el.inputTo.focus();
      return;
    }
    if (!sender) {
      this.showToast('Escribe tu nombre en "De"');
      this.el.inputFrom.focus();
      return;
    }
    if (!letter) {
      this.showToast('Escribe tu carta o dedicatoria');
      this.el.inputLetter.focus();
      return;
    }

    this.el.btnSaveDedication.disabled = true;
    this.el.btnSaveDedication.textContent = 'Guardando...';

    try {
      const created = await createDedication({
        slug,
        recipient_name: recipient,
        sender_name: sender,
        pre_greeting: preGreeting,
        headline,
        letter_body: letter,
        theme: this.state.theme,
        horizon: this.state.horizon,
        unlock_at: this.unlockNowChoice ? new Date(Date.now() - 1000).toISOString() : PERU_2027_ISO,
      });

      const url = buildDedicationUrl(created.slug, false);
      const previewUrl = buildDedicationUrl(created.slug, true);
      this.lastCreatedUrl = url;
      this.el.resultUrl.textContent = url;
      this.el.btnResultWa.href = buildDedicationWhatsAppUrl(created, this.unlockNowChoice);
      this.el.btnResultPre.href = `#/${encodeURIComponent(created.slug)}`;
      this.el.btnResultOpen.href = previewUrl;
      this.el.dedicationForm.hidden = true;
      this.el.dedicationResult.hidden = false;
      this.showToast('¡Dedicatoria creada!');
      this.cb.onQuickSalvo();
    } catch (err) {
      this.showToast(err && err.message ? err.message : 'Error al guardar');
      if (err && err.code === 'SLUG_TAKEN') {
        this.el.slugStatus.textContent = 'ya en uso';
        this.el.slugStatus.className = 'slug-status err';
        this.el.inputSlug.focus();
      }
    } finally {
      this.el.btnSaveDedication.disabled = false;
      this.el.btnSaveDedication.textContent = 'Crear URL personalizada';
    }
  }

  resetCreatorForm() {
    this.el.dedicationResult.hidden = true;
    this.el.dedicationForm.hidden = false;
    this.el.inputSlug.value = '';
    delete this.el.inputSlug.dataset.touched;
    this.el.slugStatus.textContent = '';
    this.el.slugStatus.className = 'slug-status';
    this.el.inputLetter.value = '';
    this.el.letterCharCount.textContent = '0 / 1800';
  }

  async handleSendHeart() {
    if (!this.activeDedication) return;
    const slug = this.activeDedication.slug;
    if (this.heartSentForSlug.has(slug)) {
      this.cb.onQuickShape('heart');
      return;
    }
    this.heartSentForSlug.add(slug);
    this.el.btnSendHeart.classList.add('is-sent');
    this.cb.onQuickShape('heart');
    try {
      const updated = await sendDedicationHeart(slug);
      this.activeDedication.hearts = updated;
      this.el.landHeartsCount.textContent = String(updated);
    } catch (_) {
      this.heartSentForSlug.delete(slug);
      this.el.btnSendHeart.classList.remove('is-sent');
      this.showToast('No se pudo enviar el corazón');
    }
  }

  /* ==================== View Switchers ==================== */
  hideAllOverlays() {
    this.el.wishEnvelope.hidden = true;
    this.el.dedicationLanding.hidden = true;
    this.el.btnReopenLanding.hidden = true;
    this.el.notFoundCard.hidden = true;
    this.el.wishAnswers.hidden = true;
    document.body.classList.remove('envelope-open', 'landing-open');
  }

  showHomeHero() {
    this.activeDedication = null;
    this.hideAllOverlays();
    this.el.neonRecipient.hidden = true;
    this.el.dedicationPreCta.hidden = true;
    this.el.neonBanner.textContent = 'Happy New Year';
    this.setNeonViewClass(true);
    this.updateCountdown();
  }

  showLockedDedication(dedication) {
    this.activeDedication = dedication;
    this.hideAllOverlays();
    this.el.neonRecipient.textContent = `Para ${dedication.recipient_name}`;
    this.el.neonRecipient.hidden = false;
    this.el.neonBanner.textContent = dedication.pre_greeting || '¡Felices Fiestas!';
    this.el.dedicationPreMeta.textContent = `De ${dedication.sender_name}`;
    this.el.dedicationPreCta.hidden = false;
    this.setNeonViewClass(true);
    this.updateCountdown();
  }

  showDedicationLanding(dedication) {
    this.activeDedication = dedication;
    this.hideAllOverlays();
    this.setNeonViewClass(false);
    this.el.landRecipient.textContent = `Para ${dedication.recipient_name}`;
    this.el.landHeadline.textContent = dedication.headline || 'Feliz Año Nuevo 2027';
    this.el.landBody.textContent = dedication.letter_body || '';
    this.el.landSignature.textContent = `— ${dedication.sender_name}`;
    this.el.landHeartsCount.textContent = String(dedication.hearts || 0);
    this.el.btnSendHeart.classList.toggle('is-sent', this.heartSentForSlug.has(dedication.slug));
    this.el.dedicationLanding.hidden = false;
    document.body.classList.add('landing-open');
  }

  showNotFound(slug) {
    this.activeDedication = null;
    this.hideAllOverlays();
    this.setNeonViewClass(false);
    this.el.nfSlug.textContent = `/#/${slug}`;
    this.el.btnNfCreate.dataset.slug = slug;
    this.el.notFoundCard.hidden = false;
  }

  showEnvelope({ from, to, year, buttonLabel = 'Abrir dedicatoria' }) {
    this.hideAllOverlays();
    this.el.envWho.textContent = from
      ? `${from} te dejó una dedicatoria`
      : 'Tienes una dedicatoria';
    this.el.envWhom.textContent = to ? `Para ${to}` : `Año Nuevo ${year || '2027'}`;
    this.el.btnLightFuse.textContent = buttonLabel;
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

  toggleAudioUI() {
    const enabled = this.cb.onToggleAudio();
    this.setAudioVisual(enabled);
    this.showToast(enabled ? 'Audio activado' : 'Audio silenciado');
  }

  setAudioVisual(enabled) {
    this.el.btnAudio.setAttribute('aria-pressed', String(enabled));
    this.el.btnAudio.setAttribute('aria-label', enabled ? 'Silenciar sonido' : 'Activar sonido');
  }

  syncFromState() {
    this.state = this.cb.getState();
    const pal = PALETTES[this.state.theme] || PALETTES.neon;
    const city = WORLD_CITIES.find((c) => c.id === this.state.cityId) || WORLD_CITIES[4];

    document.documentElement.style.setProperty('--neon-a', pal.neonA);
    document.documentElement.style.setProperty('--neon-b', pal.neonB);
    this.el.cdCity.textContent = city.short;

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
  }

  setNeonViewClass(enabled) {
    document.body.classList.toggle('neon-view', enabled);
    this.el.btnModeNeon.setAttribute('aria-pressed', String(enabled));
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

  async copyText(text, successMsg = 'Copiado') {
    try {
      await navigator.clipboard.writeText(text);
      this.showToast(successMsg);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      this.showToast(successMsg);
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
    link.download = `nocturne-2027.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    this.showToast('Postal PNG guardada');
  }

  /* ==================== Wishes ==================== */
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

      li.append(body, delBtn);
      this.el.wishList.appendChild(li);
    });
  }

  /* ==================== Live Countdown & Rehearsal ==================== */
  startRehearse10s() {
    clearTimeout(this.rehearseRestoreTimer);
    this.closeAllDrawers();
    this.setAnswersVisible(false);
    this.el.dedicationLanding.hidden = true;
    document.body.classList.remove('landing-open');
    this.rehearseTargetMs = Date.now() + 10600;
    this.rehearseLastSec = null;
    document.body.classList.add('rehearsing');
    this.cb.onStartRehearsal();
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
    if (ms <= 0) return '2027';
    const total = Math.floor(ms / 1000);
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const p = (n) => String(n).padStart(2, '0');
    return d > 0 ? `${p(d)}d ${p(h)}:${p(m)}:${p(s)}` : `${p(h)}:${p(m)}:${p(s)}`;
  }

  formatNeon(ms) {
    if (ms <= 0) return '2027';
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
          this.el.cdDigits.textContent = '2027';
          document.body.classList.remove('rehearsing');
          this.cb.onMidnightFinale(city, true, this.activeDedication);
        }
      }
      return;
    }

    // If viewing a locked personalized dedication, count down to its unlock_at
    if (this.activeDedication && this.el.dedicationLanding.hidden && this.el.wishEnvelope.hidden) {
      const unlockMs = new Date(this.activeDedication.unlock_at).getTime();
      const diffD = unlockMs - Date.now();
      if (diffD <= 0) {
        if (!this.dedicationUnlockedFired[this.activeDedication.slug]) {
          this.dedicationUnlockedFired[this.activeDedication.slug] = true;
          this.cb.onMidnightFinale(city, false, this.activeDedication);
        }
      } else {
        this.el.neonTimer.classList.remove('is-live');
        this.el.neonTimer.textContent = this.formatNeon(diffD);
        this.el.cdDigits.textContent = this.formatCompact(diffD);
      }
      return;
    }

    const diff = this.getTargetMidnightMs(city.tz) - Date.now();
    if (diff <= 0) {
      this.el.cdPill.classList.add('is-live');
      this.el.cdDigits.textContent = '2027';
      this.el.neonTimer.classList.add('is-live');
      this.el.neonTimer.textContent = '2027';
      if (diff > -15000 && !this.lastLiveMidnightFired[city.id]) {
        this.lastLiveMidnightFired[city.id] = true;
        this.cb.onMidnightFinale(city, false, null);
      }
    } else {
      this.el.cdPill.classList.remove('is-live');
      this.el.neonTimer.classList.remove('is-live');
      this.el.cdDigits.textContent = this.formatCompact(diff);
      this.el.neonTimer.textContent = this.formatNeon(diff);
    }

    if (this.activeDrawer === 'world') this.renderWorldList();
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
      status.textContent = arrived ? '2027' : this.formatCompact(diff);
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
