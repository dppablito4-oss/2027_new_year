/**
 * Nocturne 2027 — UI Controller & Full-Page Vertical Story Engine.
 * Handles: 8 relationship presets, 7 AMOLED color themes, auto-hashed URLs,
 * slow unfolding SVG envelope, cursive handwriting typewriter, signature spark,
 * alternating wishes timeline with dynamic glowing SVG S-curve ribbon.
 */

import {
  PALETTES,
  HORIZONS,
  WORLD_CITIES,
  PERU_2027_ISO,
  generateShortHash,
  composeUniqueSlug,
  buildDedicationUrl,
  buildDedicationWhatsAppUrl,
} from './config.js';
import { RELATIONSHIP_PRESETS, GENERAL_WISHES } from './presets.js';
import { createDedication, sendDedicationHeart } from './supabaseClient.js';

const WISH_STORAGE_KEY = 'nocturne2027_wishes';
const MAX_TIMELINE_WISHES = 10;

export class UIController {
  constructor(callbacks) {
    this.cb = callbacks;
    this.state = callbacks.getState();
    this.activeDrawer = null;
    this.toastTimer = null;
    this.zenPeekTimer = null;
    this.wakeLock = null;
    this.wishes = this.loadWishes();

    // Active Supabase dedication & creator state
    this.activeDedication = null;
    this.storyShowCountdown = false;
    this.selectedRelationship = 'novios';
    this.selectedTimelineWishes = [];
    this.showGeneralWishes = false;
    this.unlockNowChoice = true; // default: Anticipado (abrir ya) so users can share immediately
    this.creatorStep = 0;
    this.draft = {};
    this.currentHash = generateShortHash(6);
    this.lastCreatedUrl = '';
    this.heartSentForSlug = new Set();

    // Handwriting & scroll observers
    this.typeTimer = null;
    this.fullLetterText = '';
    this.storyObservers = [];
    this.ribbonResizeHandler = null;
    this.ribbonRaf = null;

    // Countdown & rehearsal
    this.rehearseTargetMs = null;
    this.rehearseLastSec = null;
    this.lastLiveMidnightFired = {};
    this.midnights = new Map(WORLD_CITIES.map(city => [city.id, this.getTargetMidnightMs(city.tz)]));
    this.lastCreated = null;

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

      storyLanding: document.getElementById('story-landing'),
      storyHeadline: document.getElementById('story-headline'),
      storyRecipient: document.getElementById('story-recipient'),
      storyCountdownWrap: document.getElementById('story-countdown-wrap'),
      storyTimer: document.getElementById('story-timer'),
      btnReadLetter: document.getElementById('btn-read-letter'),
      storyLetterSection: document.getElementById('story-letter-section'),
      storyEnvelopeSvg: document.getElementById('story-envelope-svg'),
      storySalutation: document.getElementById('story-salutation'),
      storyTypewriter: document.getElementById('story-typewriter'),
      typewriterCursor: document.getElementById('typewriter-cursor'),
      btnSkipTyping: document.getElementById('btn-skip-typing'),
      storySignatureWrap: document.getElementById('story-signature-wrap'),
      storySignature: document.getElementById('story-signature'),
      signatureSpark: document.getElementById('signature-spark'),
      btnSendHeart: document.getElementById('btn-send-heart'),
      landHeartsCount: document.getElementById('land-hearts-count'),
      storyWishesSection: document.getElementById('story-wishes-section'),
      wishesTimelineWrap: document.getElementById('wishes-timeline-wrap'),
      timelineRibbonSvg: document.getElementById('timeline-ribbon-svg'),
      ribbonGlowPath: document.getElementById('ribbon-glow-path'),
      ribbonCorePath: document.getElementById('ribbon-core-path'),
      wishesTimeline: document.getElementById('wishes-timeline'),
      btnCreateOwn: document.getElementById('btn-create-own'),
      btnStoryHome: document.getElementById('btn-story-home'),

      wishEnvelope: document.getElementById('wish-envelope'),
      envWho: document.getElementById('env-who'),
      envWhom: document.getElementById('env-whom'),
      btnLightFuse: document.getElementById('btn-light-fuse'),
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
      drawerMore: document.getElementById('drawer-more'),
      btnMore: document.getElementById('btn-more'),
      drawerCustomize: document.getElementById('drawer-customize'),
      drawerWishes: document.getElementById('drawer-wishes'),
      drawerWorld: document.getElementById('drawer-world'),

      creatorTitle: document.getElementById('title-customize'),
      creatorActions: document.getElementById('creator-actions'),
      creatorSteps: document.querySelectorAll('.creator-step'),
      stepLabel: document.getElementById('step-label'),
      stepTrack: document.getElementById('step-track'),
      btnPrevious: document.getElementById('btn-previous'),
      resultTiming: document.getElementById('result-timing'),
      resultRecipient: document.getElementById('result-recipient'),
      dedicationResult: document.getElementById('dedication-result'),
      resultUrl: document.getElementById('result-url'),
      btnResultCopy: document.getElementById('btn-result-copy'),
      btnResultWa: document.getElementById('btn-result-wa'),
      btnResultPre: document.getElementById('btn-result-pre'),
      btnResultOpen: document.getElementById('btn-result-open'),
      btnResultNew: document.getElementById('btn-result-new'),

      dedicationForm: document.getElementById('dedication-form'),
      relationshipGrid: document.getElementById('relationship-grid'),
      paletteGrid: document.getElementById('palette-grid'),
      horizonGrid: document.getElementById('horizon-grid'),
      inputTo: document.getElementById('input-to'),
      inputFrom: document.getElementById('input-from'),
      inputSlug: document.getElementById('input-slug'),
      btnRegenHash: document.getElementById('btn-regen-hash'),
      slugPreviewFull: document.getElementById('slug-preview-full'),
      inputLetter: document.getElementById('input-letter'),
      btnFillSampleLetter: document.getElementById('btn-fill-sample-letter'),
      letterCharCount: document.getElementById('letter-char-count'),
      selectedWishesCount: document.getElementById('selected-wishes-count'),
      btnToggleGeneralWishes: document.getElementById('btn-toggle-general-wishes'),
      presetWishesList: document.getElementById('preset-wishes-list'),
      inputCustomWish: document.getElementById('input-custom-wish'),
      btnAddCustomWish: document.getElementById('btn-add-custom-wish'),
      selectedWishesList: document.getElementById('selected-wishes-list'),
      unlockNow: document.getElementById('unlock-now'),
      unlockMidnight: document.getElementById('unlock-midnight'),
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
    this.showCreatorStep(0);
    this.selectRelationship('novios', true);
    this.syncFromState();
    this.renderWishList();
    this.buildWorldList();
    this.updateSlugPreview();
    this.updateCountdown();
    this.startCountdownLoop();
  }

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

    // Dock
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

    // Story landing controls
    this.el.btnReadLetter.addEventListener('click', () => {
      this.el.storyLetterSection.scrollIntoView({ block: 'start' });
      const target = this.el.btnSkipTyping.hidden ? this.el.storySalutation : this.el.btnSkipTyping;
      target.focus({ preventScroll: true });
    });
    this.el.btnSkipTyping.addEventListener('click', () => {
      this.finishTypingNow();
      this.el.storySalutation.focus({ preventScroll: true });
    });
    this.el.btnSendHeart.addEventListener('click', () => this.handleSendHeart());
    this.el.btnCreateOwn.addEventListener('click', () => {
      this.cb.onGoHome();
      this.resetCreatorForm();
      this.toggleDrawer('customize');
    });
    this.el.btnStoryHome.addEventListener('click', () => this.scrollToGreeting());

    // Not-found
    this.el.btnNfCreate.addEventListener('click', () => {
      this.cb.onGoHome();
      this.resetCreatorForm();
      this.toggleDrawer('customize');
    });
    this.el.btnNfHome.addEventListener('click', () => this.cb.onGoHome());

    // Legacy answers
    this.el.btnAnswerReply.addEventListener('click', () => {
      this.cb.onGoHome();
      this.resetCreatorForm();
      this.toggleDrawer('customize');
    });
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

    // Build Relationship Preset buttons
    Object.values(RELATIONSHIP_PRESETS).forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rel-chip';
      btn.setAttribute('role', 'radio');
      btn.dataset.relId = preset.id;
      btn.setAttribute('aria-checked', 'false');
      btn.textContent = preset.label;
      btn.addEventListener('click', () => this.selectRelationship(preset.id, false));
      this.el.relationshipGrid.appendChild(btn);
    });

    // Build 7 AMOLED color palette cards
    Object.values(PALETTES).forEach((pal) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'palette-card';
      btn.setAttribute('role', 'radio');
      btn.dataset.paletteId = pal.id;
      btn.setAttribute('aria-checked', String(pal.id === this.state.theme));
      const swatches = document.createElement('div');
      swatches.className = 'palette-swatches';
      [pal.neonA, pal.neonB].forEach((hex) => {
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
        this.draft.customTheme = true;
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

    // Creator form events
    this.el.inputTo.addEventListener('input', () => this.updateSlugPreview());
    this.el.inputSlug.addEventListener('input', () => this.updateSlugPreview());
    this.el.btnRegenHash.addEventListener('click', () => {
      this.currentHash = generateShortHash(6);
      this.updateSlugPreview();
    });
    this.el.btnFillSampleLetter.addEventListener('click', () => {
      const preset = RELATIONSHIP_PRESETS[this.selectedRelationship];
      if (preset) {
        this.el.inputLetter.value = preset.sampleLetter;
        this.el.letterCharCount.textContent = `${preset.sampleLetter.length} / 2000`;
      }
    });
    this.el.inputLetter.addEventListener('input', () => {
      this.el.letterCharCount.textContent = `${this.el.inputLetter.value.length} / 2000`;
    });

    this.el.btnToggleGeneralWishes.addEventListener('click', () => {
      this.showGeneralWishes = !this.showGeneralWishes;
      this.el.btnToggleGeneralWishes.textContent = this.showGeneralWishes ? 'Ver de temática' : 'Ver generales';
      this.renderPresetWishesList();
    });

    this.el.btnAddCustomWish.addEventListener('click', () => this.addCustomTimelineWish());
    this.el.inputCustomWish.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.addCustomTimelineWish();
      }
    });

    this.el.unlockNow.addEventListener('click', () => this.setUnlockChoice(true));
    this.el.unlockMidnight.addEventListener('click', () => this.setUnlockChoice(false));

    this.el.btnPrevious.addEventListener('click', () => this.showCreatorStep(this.creatorStep - 1));
    this.el.dedicationForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.advanceCreator();
    });

    this.el.btnResultCopy.addEventListener('click', () => this.copyText(this.lastCreatedUrl, 'Enlace copiado'));
    for (const link of [this.el.btnResultPre, this.el.btnResultOpen]) {
      link.addEventListener('click', (event) => {
        this.closeAllDrawers();
        if (link.hash === location.hash) {
          event.preventDefault();
          this.scrollToGreeting();
        }
      });
    }
    this.el.btnResultNew.addEventListener('click', () => {
      if (this.isAuthorPreview()) {
        this.cb.onGoHome();
        this.toggleDrawer('customize');
      }
      this.resetCreatorForm();
    });

    this.el.btnApplyText.addEventListener('click', () => {
      const to = this.el.inputTo.value.trim();
      const from = this.el.inputFrom.value.trim();
      const preset = RELATIONSHIP_PRESETS[this.selectedRelationship];
      this.closeAllDrawers();
      this.exitStoryMode();
      this.hideAllOverlays();
      this.cb.onPreviewSkyWrite({
        to,
        from,
        wish: (preset && preset.defaultHeadline) || 'Feliz Año Nuevo',
        year: '2027',
      });
    });

    this.el.btnCapturePng.addEventListener('click', () => this.capturePostcard());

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

  /* ==================== Creator Helpers ==================== */
  selectRelationship(relId, silent = false) {
    const preset = RELATIONSHIP_PRESETS[relId] || RELATIONSHIP_PRESETS.novios;
    const previous = RELATIONSHIP_PRESETS[this.selectedRelationship];
    const changed = this.selectedRelationship !== preset.id;
    this.selectedRelationship = preset.id;
    this.showGeneralWishes = false;
    this.el.btnToggleGeneralWishes.textContent = 'Ver generales';

    this.el.relationshipGrid.querySelectorAll('.rel-chip').forEach((btn) => {
      btn.setAttribute('aria-checked', String(btn.dataset.relId === preset.id));
    });

    // Apply matching color theme & sample wishes on interactive click
    if (!silent && changed) {
      if (!this.draft.customTheme) this.cb.onSelectTheme(preset.defaultTheme);
      if (!this.el.inputLetter.value.trim() || this.el.inputLetter.value === previous?.sampleLetter) {
        this.el.inputLetter.value = preset.sampleLetter;
        this.el.letterCharCount.textContent = `${preset.sampleLetter.length} / 2000`;
      }
      const custom = this.selectedTimelineWishes.filter(wish => !previous.wishes.includes(wish));
      this.selectedTimelineWishes = [...new Set([...custom, ...preset.wishes.slice(0, 3)])].slice(0, MAX_TIMELINE_WISHES);
    } else if (silent && this.selectedTimelineWishes.length === 0) {
      this.selectedTimelineWishes = preset.wishes.slice(0, 3);
    }

    this.renderPresetWishesList();
    this.renderSelectedWishesList();
  }

  renderPresetWishesList() {
    const list = this.showGeneralWishes
      ? GENERAL_WISHES
      : (RELATIONSHIP_PRESETS[this.selectedRelationship]?.wishes || GENERAL_WISHES);
    this.el.presetWishesList.innerHTML = '';
    list.forEach((text) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = this.selectedTimelineWishes.includes(text);
      btn.className = `wish-preset-btn${isSelected ? ' selected' : ''}`;
      btn.textContent = `${isSelected ? '✓ ' : '+ '}${text}`;
      btn.addEventListener('click', () => this.toggleTimelineWish(text));
      this.el.presetWishesList.appendChild(btn);
    });
  }

  toggleTimelineWish(text) {
    const idx = this.selectedTimelineWishes.indexOf(text);
    if (idx >= 0) {
      this.selectedTimelineWishes.splice(idx, 1);
    } else {
      if (this.selectedTimelineWishes.length >= MAX_TIMELINE_WISHES) {
        this.showToast(`Máximo ${MAX_TIMELINE_WISHES} deseos`);
        return;
      }
      this.selectedTimelineWishes.push(text);
    }
    this.renderPresetWishesList();
    this.renderSelectedWishesList();
  }

  addCustomTimelineWish() {
    const val = this.el.inputCustomWish.value.trim().slice(0, 140);
    if (!val) return;
    if (this.selectedTimelineWishes.length >= MAX_TIMELINE_WISHES) {
      this.showToast(`Máximo ${MAX_TIMELINE_WISHES} deseos`);
      return;
    }
    if (!this.selectedTimelineWishes.includes(val)) {
      this.selectedTimelineWishes.push(val);
    }
    this.el.inputCustomWish.value = '';
    this.renderPresetWishesList();
    this.renderSelectedWishesList();
  }

  renderSelectedWishesList() {
    this.el.selectedWishesCount.textContent = String(this.selectedTimelineWishes.length);
    this.el.selectedWishesList.innerHTML = '';
    this.selectedTimelineWishes.forEach((text, i) => {
      const pill = document.createElement('span');
      pill.className = 'sel-wish-pill';
      const label = document.createElement('span');
      label.textContent = text;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.setAttribute('aria-label', `Quitar deseo: ${text}`);
      rm.textContent = '×';
      rm.addEventListener('click', () => {
        this.selectedTimelineWishes.splice(i, 1);
        this.renderPresetWishesList();
        this.renderSelectedWishesList();
      });
      pill.append(label, rm);
      this.el.selectedWishesList.appendChild(pill);
    });
  }

  updateSlugPreview() {
    const base = this.el.inputSlug.value.trim() || (this.el.inputTo.value.trim() ? `para-${this.el.inputTo.value.trim()}` : 'para-ti');
    const finalSlug = composeUniqueSlug(base, this.currentHash);
    this.el.slugPreviewFull.textContent = `${window.location.host}/#/${finalSlug}`;
    return finalSlug;
  }

  setUnlockChoice(openNow) {
    this.unlockNowChoice = Boolean(openNow);
    this.el.unlockNow.setAttribute('aria-checked', String(this.unlockNowChoice));
    this.el.unlockMidnight.setAttribute('aria-checked', String(!this.unlockNowChoice));
  }

  showCreatorStep(step) {
    this.creatorStep = step;
    const { creatorSteps, creatorTitle, btnPrevious, btnSaveDedication, stepLabel, stepTrack } = this.el;
    const done = step === creatorSteps.length;
    this.el.btnCustomize.querySelector('span').textContent = done ? 'Mi dedicatoria' : 'Crear dedicatoria';
    this.el.dedicationForm.hidden = done;
    this.el.dedicationResult.hidden = !done;
    this.el.creatorActions.hidden = done;
    stepLabel.hidden = done;
    stepTrack.hidden = done;
    creatorTitle.textContent = done ? 'Tu dedicatoria está lista' : creatorSteps[step].dataset.title;
    if (!done) {
      stepLabel.textContent = `Paso ${step + 1} de ${creatorSteps.length}`;
      creatorSteps.forEach((section, index) => { section.hidden = index !== step; });
      Array.from(stepTrack.children).forEach((bar, index) => bar.classList.toggle('filled', index <= step));
      btnPrevious.hidden = step === 0;
      btnSaveDedication.textContent = step === creatorSteps.length - 1 ? 'Crear dedicatoria' : 'Continuar';
    }
    this.el.drawerCustomize.querySelector('.drawer-content').scrollTop = 0;
    if (this.activeDrawer === 'customize') creatorTitle.focus({ preventScroll: true });
  }

  advanceCreator() {
    if (this.el.btnSaveDedication.disabled || this.el.dedicationForm.hidden) return;
    const step = this.el.creatorSteps[this.creatorStep];
    const missing = Array.from(step.querySelectorAll('[required]')).find(field => !field.value.trim());
    if (missing) {
      missing.focus();
      missing.setCustomValidity('Completa este campo para continuar.');
      missing.reportValidity();
      missing.setCustomValidity('');
      return;
    }
    if (this.creatorStep === 1 && this.el.inputCustomWish.value.trim()) {
      this.addCustomTimelineWish();
      if (this.el.inputCustomWish.value.trim()) return;
    }
    if (this.creatorStep < this.el.creatorSteps.length - 1) {
      this.showCreatorStep(this.creatorStep + 1);
      return;
    }
    this.handleCreateDedication();
  }

  async handleCreateDedication() {
    const recipient = this.el.inputTo.value.trim();
    const sender = this.el.inputFrom.value.trim();
    const letter = this.el.inputLetter.value.trim();
    const preset = RELATIONSHIP_PRESETS[this.selectedRelationship] || RELATIONSHIP_PRESETS.novios;
    const finalSlug = this.updateSlugPreview();
    const draft = this.draft;
    this.el.btnSaveDedication.disabled = true;
    this.el.btnPrevious.disabled = true;
    this.el.dedicationForm.inert = true;
    this.el.btnSaveDedication.textContent = 'Guardando...';

    try {
      const created = await createDedication({
        slug: finalSlug,
        slugBase: this.el.inputSlug.value.trim() || `para-${recipient}`,
        hash: this.currentHash,
        recipient_name: recipient,
        sender_name: sender,
        relationship: preset.id,
        pre_greeting: preset.defaultPreGreeting,
        headline: preset.defaultHeadline,
        letter_body: letter,
        wishes: this.selectedTimelineWishes,
        theme: this.state.theme,
        horizon: this.state.horizon,
        open_now: this.unlockNowChoice,
      });

      if (draft !== this.draft) return;
      this.lastCreated = created;
      this.lastCreatedUrl = buildDedicationUrl(created.slug);
      this.el.resultUrl.textContent = this.lastCreatedUrl;
      this.el.btnResultWa.href = buildDedicationWhatsAppUrl(created);
      this.el.btnResultPre.href = `#/${encodeURIComponent(created.slug)}?vista=anticipada`;
      this.el.btnResultOpen.href = `#/${encodeURIComponent(created.slug)}?vista=2027`;
      this.el.resultRecipient.textContent = `Para ${created.recipient_name}`;
      const newYear = Date.now() >= Date.parse(PERU_2027_ISO);
      this.el.resultTiming.textContent = created.open_now || newYear
        ? 'Ya se puede abrir.'
        : 'Se abre el 1 de enero a medianoche, hora de Lima.';
      this.el.btnResultPre.hidden = newYear;
      this.showCreatorStep(this.el.creatorSteps.length);
      this.cb.onQuickSalvo();
    } catch (err) {
      this.showToast(err && err.message ? err.message : 'Error al guardar');
    } finally {
      this.el.dedicationForm.inert = false;
      this.el.btnPrevious.disabled = false;
      this.el.btnSaveDedication.disabled = false;
      if (draft === this.draft) this.el.btnSaveDedication.textContent = 'Crear dedicatoria';
    }
  }

  resetCreatorForm() {
    this.showCreatorStep(0);
    this.el.dedicationForm.querySelectorAll('details').forEach(details => { details.open = false; });
    this.currentHash = generateShortHash(6);
    this.draft = {};
    this.el.dedicationForm.reset();
    this.lastCreated = null;
    this.lastCreatedUrl = '';
    this.el.resultUrl.textContent = '';
    this.el.btnResultWa.removeAttribute('href');
    this.el.btnResultPre.removeAttribute('href');
    this.el.btnResultOpen.removeAttribute('href');
    this.selectedTimelineWishes = [];
    this.setUnlockChoice(true);
    this.selectRelationship('novios', true);
    this.cb.onSelectTheme('electric');
    this.cb.onSelectHorizon('citadel');
    this.syncFromState();
    this.el.letterCharCount.textContent = '0 / 2000';
    this.updateSlugPreview();
  }

  /* ==================== FULL-PAGE VERTICAL STORY LANDING ==================== */
  exitStoryMode() {
    clearTimeout(this.letterDelay);
    clearTimeout(this.signatureDelay);
    cancelAnimationFrame(this.ribbonRaf);
    cancelAnimationFrame(this.typeTimer);
    this.typeTimer = null;
    this.storyObservers.forEach((o) => o.disconnect());
    this.storyObservers = [];
    if (this.ribbonResizeHandler) {
      window.removeEventListener('resize', this.ribbonResizeHandler);
      this.ribbonResizeHandler = null;
    }
    this.el.storyLanding.hidden = true;
    document.body.classList.remove('story-mode');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  scrollToGreeting() {
    if (this.el.storyLanding.hidden) return false;
    window.scrollTo({ top: 0 });
    this.el.storyHeadline.focus({ preventScroll: true });
    return true;
  }

  focusLockedGreeting() {
    this.el.btnIgnitePre.focus({ preventScroll: true });
  }

  showStoryLanding(dedication, { showCountdown = false } = {}) {
    this.activeDedication = dedication;
    this.serverOffset = dedication.server_now ? Date.parse(dedication.server_now) - Date.now() : 0;
    this.storyShowCountdown = Boolean(showCountdown);
    this.hideAllOverlays();
    this.exitStoryMode();
    this.setNeonViewClass(false);

    document.body.classList.add('story-mode');
    this.el.storyLanding.hidden = false;

    this.el.storyHeadline.textContent = showCountdown
      ? (dedication.pre_greeting || 'Feliz Año Nuevo anticipado')
      : (dedication.headline || 'Feliz Año Nuevo 2027');
    this.el.storyRecipient.textContent = dedication.recipient_name;
    this.el.storyCountdownWrap.hidden = !showCountdown;

    // Reset envelope & handwriting state
    this.el.storyEnvelopeSvg.classList.remove('is-open');
    this.el.storySalutation.textContent = `Para ${dedication.recipient_name},`;
    this.el.storySalutation.classList.remove('visible');
    this.fullLetterText = dedication.letter_body || '';
    this.el.storyTypewriter.textContent = '';
    this.el.typewriterCursor.classList.remove('done');
    this.el.btnSkipTyping.hidden = false;
    this.el.storySignature.textContent = `— ${dedication.sender_name}`;
    this.el.storySignatureWrap.classList.remove('visible', 'is-sparked');
    this.el.landHeartsCount.textContent = String(dedication.hearts || 0);
    this.el.btnSendHeart.classList.toggle('is-sent', this.heartSentForSlug.has(dedication.slug));

    // Render alternating wishes timeline
    const wishes = Array.isArray(dedication.wishes) ? dedication.wishes.filter(Boolean) : [];
    if (wishes.length > 0) {
      this.el.storyWishesSection.hidden = false;
      this.el.wishesTimeline.innerHTML = '';
      wishes.forEach((text, idx) => {
        const li = document.createElement('li');
        li.className = `wish-node ${idx % 2 === 0 ? 'is-left' : 'is-right'}`;
        const dot = document.createElement('span');
        dot.className = 'wish-node-dot';
        dot.setAttribute('aria-hidden', 'true');
        const p = document.createElement('p');
        p.className = 'wish-node-text';
        p.textContent = text;
        li.append(dot, p);
        this.el.wishesTimeline.appendChild(li);
      });
    } else {
      this.el.storyWishesSection.hidden = true;
    }

    this.updateCountdown();
    this.setupStoryObservers(wishes.length > 0);
  }

  setupStoryObservers(hasWishes) {
    let letterStarted = false;

    const envObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !letterStarted && !this.el.btnSkipTyping.hidden) {
            letterStarted = true;
            this.el.storyEnvelopeSvg.classList.add('is-open');
            this.letterDelay = setTimeout(() => {
              this.el.storySalutation.classList.add('visible');
              this.startCursiveTypewriter(this.fullLetterText);
            }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 950);
            envObserver.disconnect();
          }
        });
      },
      { threshold: 0.25 }
    );
    envObserver.observe(this.el.storyLetterSection);
    this.storyObservers.push(envObserver);

    if (hasWishes) {
      const nodeObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible');
              nodeObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.18 }
      );
      this.el.wishesTimeline.querySelectorAll('.wish-node').forEach((n) => nodeObserver.observe(n));
      this.storyObservers.push(nodeObserver);

      // Compute & draw glowing S-curve ribbon connecting left/right nodes
      this.ribbonRaf = requestAnimationFrame(() => this.drawTimelineRibbon(false));
      const ribbonObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              this.drawTimelineRibbon(true);
              ribbonObserver.disconnect();
            }
          });
        },
        { threshold: 0.1 }
      );
      ribbonObserver.observe(this.el.storyWishesSection);
      this.storyObservers.push(ribbonObserver);

      this.ribbonResizeHandler = () => {
        cancelAnimationFrame(this.ribbonRaf);
        this.ribbonRaf = requestAnimationFrame(() => this.drawTimelineRibbon(true));
      };
      window.addEventListener('resize', this.ribbonResizeHandler);
    }
  }

  startCursiveTypewriter(text) {
    cancelAnimationFrame(this.typeTimer);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !text) {
      this.finishTypingNow();
      return;
    }
    this.el.btnSkipTyping.hidden = false;
    this.el.typewriterCursor.classList.remove('done');
    const duration = Math.min(9000, Math.max(2400, text.length * 42));
    const start = performance.now();
    const letters = Array.from(text);
    let shown = 0;
    const type = (now) => {
      const count = Math.floor((now - start) * letters.length / duration);
      if (count >= letters.length) return this.finishTypingNow();
      if (count > shown) {
        this.el.storyTypewriter.append(letters.slice(shown, count).join(''));
        shown = count;
      }
      this.typeTimer = requestAnimationFrame(type);
    };
    this.typeTimer = requestAnimationFrame(type);
  }

  finishTypingNow() {
    clearTimeout(this.letterDelay);
    this.el.storyEnvelopeSvg.classList.add('is-open');
    this.el.storySalutation.classList.add('visible');
    cancelAnimationFrame(this.typeTimer);
    this.typeTimer = null;
    this.el.storyTypewriter.textContent = this.fullLetterText;
    this.el.typewriterCursor.classList.add('done');
    this.el.btnSkipTyping.hidden = true;

    // Reveal signature + spark burst flare + real canvas sparks!
    if (!this.el.storySignatureWrap.classList.contains('visible')) {
      this.el.storySignatureWrap.classList.add('visible');
      this.signatureDelay = setTimeout(() => {
        this.el.storySignatureWrap.classList.add('is-sparked');
        const rect = this.el.signatureSpark.getBoundingClientRect();
        this.cb.onSignatureSpark(rect.left + rect.width / 2, rect.top + rect.height / 2);
      }, 360);
    }
  }

  drawTimelineRibbon(animateDraw = true) {
    const wrap = this.el.wishesTimelineWrap;
    const svg = this.el.timelineRibbonSvg;
    if (getComputedStyle(svg).display === 'none') return;
    const nodes = Array.from(this.el.wishesTimeline.querySelectorAll('.wish-node'));
    if (nodes.length < 2) {
      this.el.ribbonGlowPath.setAttribute('d', '');
      this.el.ribbonCorePath.setAttribute('d', '');
      return;
    }

    const wrapRect = wrap.getBoundingClientRect();
    const w = Math.max(1, Math.round(wrapRect.width));
    const h = Math.max(1, Math.round(wrapRect.height));
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const pts = nodes.map((node, i) => {
      const r = node.getBoundingClientRect();
      const y = r.top - wrapRect.top + r.height / 2;
      const x = i % 2 === 0 ? r.right - wrapRect.left : r.left - wrapRect.left;
      return { x, y };
    });

    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const midY = (prev.y + curr.y) / 2;
      d += ` C ${prev.x.toFixed(1)} ${midY.toFixed(1)}, ${curr.x.toFixed(1)} ${midY.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }

    this.el.ribbonGlowPath.setAttribute('d', d);
    this.el.ribbonCorePath.setAttribute('d', d);

    const len = this.el.ribbonCorePath.getTotalLength();
    this.el.ribbonCorePath.style.strokeDasharray = `${len}`;
    if (animateDraw) {
      requestAnimationFrame(() => {
        this.el.ribbonCorePath.style.strokeDashoffset = '0';
      });
    } else {
      this.el.ribbonCorePath.style.strokeDashoffset = `${len}`;
    }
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
      if (this.activeDedication?.slug !== slug) return;
      this.activeDedication.hearts = updated;
      this.el.landHeartsCount.textContent = String(updated);
    } catch (_) {
      this.heartSentForSlug.delete(slug);
      if (this.activeDedication?.slug !== slug) return;
      this.el.btnSendHeart.classList.remove('is-sent');
      this.showToast('No se pudo enviar el corazón');
    }
  }

  /* ==================== Standard View Switchers ==================== */
  hideAllOverlays() {
    this.el.wishEnvelope.hidden = true;
    this.el.notFoundCard.hidden = true;
    this.el.wishAnswers.hidden = true;
    document.body.classList.remove('envelope-open');
  }

  showHomeHero() {
    this.activeDedication = null;
    this.exitStoryMode();
    this.hideAllOverlays();
    this.el.neonRecipient.hidden = true;
    this.el.dedicationPreCta.hidden = true;
    this.el.neonBanner.textContent = 'Happy New Year';
    this.setNeonViewClass(true);
    this.updateCountdown();
  }

  showLockedDedication(dedication) {
    this.activeDedication = dedication;
    this.serverOffset = Date.parse(dedication.server_now) - Date.now();
    this.nextUnlockCheck = 0;
    this.exitStoryMode();
    this.hideAllOverlays();
    this.el.neonRecipient.textContent = `Para ${dedication.recipient_name}`;
    this.el.neonRecipient.hidden = false;
    this.el.neonBanner.textContent = dedication.pre_greeting || 'Feliz Año Nuevo anticipado';
    this.el.dedicationPreMeta.textContent = `Espera al 1 de enero para ver la sorpresa de ${dedication.sender_name}`;
    this.el.dedicationPreCta.hidden = false;
    this.setNeonViewClass(true);
    this.tickCountdown();
  }

  showNotFound(slug) {
    this.activeDedication = null;
    this.exitStoryMode();
    this.hideAllOverlays();
    this.setNeonViewClass(false);
    this.el.nfSlug.textContent = `/#/${slug}`;
    this.el.notFoundCard.hidden = false;
  }

  showEnvelope({ from, to, year, buttonLabel = 'Encender la mecha' }) {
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

    this.el.paletteGrid.querySelectorAll('.palette-card').forEach((c) => {
      c.setAttribute('aria-checked', String(c.dataset.paletteId === this.state.theme));
    });
    this.el.horizonGrid.querySelectorAll('.horizon-card').forEach((c) => {
      c.setAttribute('aria-checked', String(c.dataset.horizonId === this.state.horizon));
    });
  }

  isAuthorPreview() {
    return Boolean(this.lastCreated && this.activeDedication === this.lastCreated);
  }

  setNeonViewClass(enabled) {
    document.body.classList.toggle('neon-view', enabled);
    const home = enabled && !this.activeDedication;
    const preview = this.isAuthorPreview();
    this.el.btnModeNeon.querySelector('span').textContent = preview ? 'Compartir' : this.activeDedication ? 'Volver al saludo' : 'Volver al inicio';
    this.el.btnModeNeon.hidden = enabled;
    this.el.btnCustomize.hidden = !home;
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
        this.el.creatorTitle.focus({ preventScroll: true });
      } else {
        entry[0].querySelector('.drawer-close').focus();
      }
      entry[1].setAttribute('aria-expanded', 'true');
      if (name === 'world') {
        this.el.cdPill.setAttribute('aria-expanded', 'true');
        this.renderWorldList();
      }
    }
  }

  closeAllDrawers() {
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
    this.returnFocus?.focus({ preventScroll: true });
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
      this.el.dedicationResult.appendChild(ta);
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

  /* ==================== Live Countdown & Rehearsal ==================== */
  startRehearse10s() {
    if (this.activeDedication) {
      this.showToast('El ensayo está disponible en Inicio');
      return;
    }
    this.exitStoryMode();
    this.closeAllDrawers();
    this.hideAllOverlays();
    this.rehearseTargetMs = Date.now() + 10000;
    this.rehearseLastSec = null;
    document.body.classList.add('rehearsing');
    this.cb.onStartRehearsal();
    this.tickCountdown();
  }

  cancelRehearsal() {
    this.rehearseTargetMs = null;
    this.rehearseLastSec = null;
    document.body.classList.remove('rehearsing');
  }

  getTargetMidnightMs(timeZone) {
    const probe = new Date(Date.UTC(2027, 0, 1, 0, 0, 0));
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    });
    const parts = Object.fromEntries(fmt.formatToParts(probe).map((p) => [p.type, p.value]));
    const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
    return probe.getTime() - (asUtc - probe.getTime());
  }

  formatCompact(ms) {
    if (ms <= 0) return '2027';
    const total = Math.ceil(ms / 1000);
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const p = (n) => String(n).padStart(2, '0');
    return d > 0 ? `${p(d)}d ${p(h)}:${p(m)}:${p(s)}` : `${p(h)}:${p(m)}:${p(s)}`;
  }

  formatNeon(ms) {
    if (ms <= 0) return '2027';
    const total = Math.ceil(ms / 1000);
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const p = (n) => String(n).padStart(2, '0');
    return d > 0 ? `${d}d ${p(h)}h ${p(m)}m ${p(s)}s` : `${p(h)}h ${p(m)}m ${p(s)}s`;
  }

  updateCountdown() {
    if (this.activeDrawer === 'world') this.renderWorldList();
    const city = WORLD_CITIES.find((c) => c.id === this.state.cityId) || WORLD_CITIES[4];

    if (this.rehearseTargetMs) {
      const leftSec = Math.ceil((this.rehearseTargetMs - Date.now()) / 1000);
      if (leftSec !== this.rehearseLastSec) {
        this.rehearseLastSec = leftSec;
        if (leftSec > 0 && leftSec <= 10) {
          this.el.cdDigits.textContent = `00:00:${String(leftSec).padStart(2, '0')}`;
          this.cb.onCountdownSecond(leftSec);
        } else if (leftSec <= 0) {
          this.rehearseTargetMs = null;
          document.body.classList.remove('rehearsing');
          this.cb.onMidnightFinale(true);
        }
      }
      return;
    }

    const diffCity = this.midnights.get(city.id) - Date.now();
    const diffPeru = Date.parse(PERU_2027_ISO) - Date.now() - (this.serverOffset || 0);

    // Update Story countdown if in anticipated mode
    if (this.activeDedication && document.body.classList.contains('story-mode') && this.storyShowCountdown) {
      if (diffPeru <= 0) {
        this.el.storyCountdownWrap.hidden = true;
        this.el.storyHeadline.textContent = this.activeDedication.headline || 'Feliz Año Nuevo 2027';
        this.storyShowCountdown = false;
      } else {
        this.el.storyTimer.textContent = this.formatNeon(diffPeru);
      }
      return;
    }

    if (this.activeDedication?.locked) {
      const now = Date.now();
      const remaining = Date.parse(this.activeDedication.unlock_at) - now - this.serverOffset;
      this.el.neonTimer.classList.remove('is-live');
      this.el.neonTimer.textContent = remaining > 0 ? this.formatNeon(remaining) : 'Abriendo…';
      if (remaining <= 0 && now >= this.nextUnlockCheck) {
        this.nextUnlockCheck = Infinity;
        this.cb.onUnlockDue(this.activeDedication);
      }
      return;
    }

    if (diffCity <= 0) {
      this.el.cdPill.classList.add('is-live');
      this.el.cdDigits.textContent = '2027';
      this.el.neonTimer.classList.add('is-live');
      this.el.neonTimer.textContent = '2027';
      if (diffCity > -15000 && !this.lastLiveMidnightFired[city.id]) {
        this.lastLiveMidnightFired[city.id] = true;
        this.cb.onMidnightFinale(false);
      }
    } else {
      this.el.cdPill.classList.remove('is-live');
      this.el.neonTimer.classList.remove('is-live');
      this.el.cdDigits.textContent = this.formatCompact(diffCity);
      this.el.neonTimer.textContent = this.formatNeon(diffCity);
    }

  }

  buildWorldList() {
    this.worldRows = WORLD_CITIES.map((city) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'world-item';
      btn.addEventListener('click', () => {
        this.cb.onSelectCity(city.id);
        this.state = this.cb.getState();
        this.syncFromState();
        this.updateCountdown();
      });
      const info = document.createElement('div');
      info.className = 'world-city-info';
      const name = document.createElement('span'); name.className = 'world-city-name'; name.textContent = city.name;
      const tz = document.createElement('span'); tz.className = 'world-city-tz'; tz.textContent = city.tz.replace('_', ' ');
      info.append(name, tz);
      const status = document.createElement('span');
      status.className = 'world-city-status';
      btn.append(info, status);
      li.appendChild(btn);
      this.el.worldList.appendChild(li);
      return { city, btn, status };
    });
  }

  renderWorldList() {
    const now = Date.now();
    let arrivedCount = 0;
    this.worldRows.forEach(({ city, btn, status }) => {
      const diff = this.midnights.get(city.id) - now;
      const arrived = diff <= 0;
      if (arrived) arrivedCount++;
      const selected = city.id === this.state.cityId;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
      status.classList.toggle('is-arrived', arrived);
      status.textContent = this.formatCompact(diff);
    });
    const pct = Math.round((arrivedCount / WORLD_CITIES.length) * 100);
    this.el.worldProgressPct.textContent = `${pct}%`;
    this.el.worldProgressFill.style.width = `${pct}%`;
    this.el.worldProgressTrack.setAttribute('aria-valuenow', String(pct));
  }

  startCountdownLoop() {
    const tick = () => {
      clearTimeout(this.countdownTimer);
      if (document.hidden) return;
      this.updateCountdown();
      // Align with the next displayed second, even after background throttling.
      const offset = this.activeDedication?.locked ? this.serverOffset : 0;
      const clock = this.rehearseTargetMs ? Date.now() - this.rehearseTargetMs : Date.now() + offset;
      this.countdownTimer = setTimeout(tick, 1005 - ((clock % 1000 + 1000) % 1000));
    };
    this.tickCountdown = tick;
    document.addEventListener('visibilitychange', tick);
    tick();
  }
}
