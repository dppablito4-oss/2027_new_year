/**
 * Nocturne 2027 — Dedication Creator Controller.
 * Manages the 3-step creator flow, relationship presets, timeline wishes,
 * theme/horizon pickers, slug preview, Supabase save, and result actions.
 */

import {
  PALETTES,
  HORIZONS,
  PERU_2027_ISO,
  generateShortHash,
  composeUniqueSlug,
  buildDedicationUrl,
  buildDedicationWhatsAppUrl,
} from './config.js';
import { RELATIONSHIP_PRESETS, GENERAL_WISHES } from './presets.js';
import { createDedication } from './supabaseClient.js';

const MAX_TIMELINE_WISHES = 10;

export class CreatorController {
  constructor(host) {
    this.host = host;
    this.selectedRelationship = 'novios';
    this.selectedTimelineWishes = [];
    this.showGeneralWishes = false;
    this.unlockNowChoice = true; // default: Anticipado (abrir ya) so users can share immediately
    this.creatorStep = 0;
    this.draft = {};
    this.currentHash = generateShortHash(6);
    this.lastCreated = null;
    this.lastCreatedUrl = '';

    this.el = {
      drawerCustomize: document.getElementById('drawer-customize'),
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
    };

    this.initControls();
    this.showCreatorStep(0);
    this.selectRelationship('novios', true);
    this.updateSlugPreview();
  }

  initControls() {
    const state = this.host.getState();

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
      btn.setAttribute('aria-checked', String(pal.id === state.theme));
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
        this.host.selectTheme(pal.id);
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
      btn.setAttribute('aria-checked', String(hor.id === state.horizon));
      btn.textContent = hor.name;
      btn.addEventListener('click', () => {
        this.host.selectHorizon(hor.id);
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

    this.el.btnResultCopy.addEventListener('click', () => this.host.copyText(this.lastCreatedUrl, 'Enlace copiado'));
    for (const link of [this.el.btnResultPre, this.el.btnResultOpen]) {
      link.addEventListener('click', (event) => {
        this.host.closeAllDrawers();
        if (link.hash === location.hash) {
          event.preventDefault();
          this.host.scrollToGreeting();
        }
      });
    }
    this.el.btnResultNew.addEventListener('click', () => {
      if (this.host.isAuthorPreview()) {
        this.host.goHome();
        this.host.openCustomizeDrawer();
      }
      this.resetCreatorForm();
    });

    this.el.btnApplyText.addEventListener('click', () => {
      const to = this.el.inputTo.value.trim();
      const from = this.el.inputFrom.value.trim();
      const preset = RELATIONSHIP_PRESETS[this.selectedRelationship];
      this.host.closeAllDrawers();
      this.host.exitStoryMode();
      this.host.hideAllOverlays();
      this.host.previewSkyWrite({
        to,
        from,
        wish: (preset && preset.defaultHeadline) || 'Feliz Año Nuevo',
        year: '2027',
      });
    });

    this.el.btnCapturePng.addEventListener('click', () => this.host.capturePostcard());
  }

  syncThemeAndHorizon(theme, horizon) {
    this.el.paletteGrid.querySelectorAll('.palette-card').forEach((c) => {
      c.setAttribute('aria-checked', String(c.dataset.paletteId === theme));
    });
    this.el.horizonGrid.querySelectorAll('.horizon-card').forEach((c) => {
      c.setAttribute('aria-checked', String(c.dataset.horizonId === horizon));
    });
  }

  focusTitle() {
    this.el.creatorTitle.focus({ preventScroll: true });
  }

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
      if (!this.draft.customTheme) this.host.selectTheme(preset.defaultTheme);
      if (!this.el.inputLetter.value.trim() || this.el.inputLetter.value === previous?.sampleLetter) {
        this.el.inputLetter.value = preset.sampleLetter;
        this.el.letterCharCount.textContent = `${preset.sampleLetter.length} / 2000`;
      }
      const custom = this.selectedTimelineWishes.filter((wish) => !previous.wishes.includes(wish));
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
        this.host.showToast(`Máximo ${MAX_TIMELINE_WISHES} deseos`);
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
      this.host.showToast(`Máximo ${MAX_TIMELINE_WISHES} deseos`);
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
    this.host.setCustomizeLabel(done ? 'Mi dedicatoria' : 'Crear dedicatoria');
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
    if (this.host.isCustomizeDrawerOpen()) creatorTitle.focus({ preventScroll: true });
  }

  advanceCreator() {
    if (this.el.btnSaveDedication.disabled || this.el.dedicationForm.hidden) return;
    const step = this.el.creatorSteps[this.creatorStep];
    const missing = Array.from(step.querySelectorAll('[required]')).find((field) => !field.value.trim());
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
    const state = this.host.getState();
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
        theme: state.theme,
        horizon: state.horizon,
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
      this.host.quickSalvo();
    } catch (err) {
      if (draft !== this.draft) return;
      this.host.showToast(err && err.message ? err.message : 'Error al guardar');
    } finally {
      if (draft === this.draft) {
        this.el.dedicationForm.inert = false;
        this.el.btnPrevious.disabled = false;
        this.el.btnSaveDedication.disabled = false;
        this.el.btnSaveDedication.textContent = 'Crear dedicatoria';
      }
    }
  }

  resetCreatorForm() {
    this.draft = {};
    this.el.dedicationForm.inert = false;
    this.el.btnPrevious.disabled = false;
    this.el.btnSaveDedication.disabled = false;
    this.showCreatorStep(0);
    this.el.dedicationForm.querySelectorAll('details').forEach((details) => { details.open = false; });
    this.currentHash = generateShortHash(6);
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
    this.host.selectTheme('electric');
    this.host.selectHorizon('citadel');
    this.el.letterCharCount.textContent = '0 / 2000';
    this.updateSlugPreview();
  }
}
