/**
 * Nocturne 2027 — UI Controller.
 * Manages live timezone countdown, Global Midnight Wave drawer,
 * Personalize & Share (with PNG postcard export), Wish Capsule (localStorage),
 * Live Code celebrate(t) homage overlay, Zen mode, and toasts.
 */

import { PALETTES, HORIZONS, WORLD_CITIES, buildShareUrl } from './config.js';

const WISH_STORAGE_KEY = 'nocturne2027_wishes';

export class UIController {
  constructor(callbacks) {
    this.cb = callbacks;
    this.state = callbacks.getState();
    this.activeDrawer = null;
    this.toastTimer = null;
    this.lastLiveMidnightFired = {};
    this.wishes = this.loadWishes();
    this.zenPeekTimer = null;

    this.el = {
      brandSub: document.getElementById('hud-context-label'),
      cdPill: document.getElementById('countdown-pill'),
      cdCity: document.getElementById('cd-city'),
      cdDigits: document.getElementById('cd-digits'),
      btnAudio: document.getElementById('btn-audio'),
      btnZen: document.getElementById('btn-zen'),
      btnExitZen: document.getElementById('btn-exit-zen'),
      btnReplay: document.getElementById('btn-replay'),
      btnAuto: document.getElementById('btn-auto'),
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
      inputWish: document.getElementById('input-wish'),
      inputYear: document.getElementById('input-year'),
      inputTo: document.getElementById('input-to'),
      paletteGrid: document.getElementById('palette-grid'),
      horizonGrid: document.getElementById('horizon-grid'),
      btnApplyText: document.getElementById('btn-apply-text'),
      btnCopyLink: document.getElementById('btn-copy-link'),
      btnShareNative: document.getElementById('btn-share-native'),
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
    this.el.btnAudio.addEventListener('click', () => {
      const enabled = this.cb.onToggleAudio();
      this.el.btnAudio.setAttribute('aria-pressed', String(enabled));
      this.el.btnAudio.setAttribute('aria-label', enabled ? 'Silenciar sonido' : 'Activar sonido');
      this.showToast(enabled ? 'Audio pirotécnico activado' : 'Audio silenciado');
    });

    this.el.btnZen.addEventListener('click', () => this.setZenMode(true));
    this.el.btnExitZen.addEventListener('click', () => this.setZenMode(false));

    // Bottom dock
    this.el.btnReplay.addEventListener('click', () => {
      this.closeAllDrawers();
      this.cb.onReplay();
    });

    this.el.btnAuto.addEventListener('click', () => {
      const active = this.cb.onToggleAuto();
      this.el.btnAuto.setAttribute('aria-pressed', String(active));
      this.showToast(active ? 'Gran Final automático encendido' : 'Gran Final automático en pausa');
    });

    this.el.btnCustomize.addEventListener('click', () => this.toggleDrawer('customize'));
    this.el.btnWishes.addEventListener('click', () => this.toggleDrawer('wishes'));
    this.el.btnWorld.addEventListener('click', () => this.toggleDrawer('world'));
    this.el.btnCode.addEventListener('click', () => this.toggleCodePanel());
    this.el.btnCloseCode.addEventListener('click', () => this.toggleCodePanel(false));

    // Code panel quick triggers
    this.el.codePanel.querySelectorAll('[data-trigger]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.trigger;
        if (action === 'burst') this.cb.onQuickBurst();
        else if (action === 'nova') this.cb.onQuickNova();
        else if (action === 'replay') this.cb.onReplay();
      });
    });

    // Drawers close handlers
    this.el.scrim.addEventListener('click', () => this.closeAllDrawers());
    document.querySelectorAll('[data-close-drawer]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeAllDrawers());
    });
    this.el.btnClosePopover.addEventListener('click', () => {
      this.el.wishPopover.hidden = true;
    });

    // Customize presets
    document.querySelectorAll('[data-wish-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.el.inputWish.value = btn.dataset.wishPreset;
        this.applyTextChanges();
      });
    });

    this.el.btnApplyText.addEventListener('click', () => this.applyTextChanges());
    this.el.inputWish.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.applyTextChanges();
      }
    });
    this.el.inputYear.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.applyTextChanges();
      }
    });
    this.el.inputTo.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.applyTextChanges();
      }
    });

    this.el.btnCopyLink.addEventListener('click', () => this.copyShareLink());
    this.el.btnShareNative.addEventListener('click', () => this.shareNative());
    this.el.btnCapturePng.addEventListener('click', () => this.capturePostcard());

    // Build Palette cards
    Object.values(PALETTES).forEach((pal) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'palette-card';
      btn.setAttribute('role', 'radio');
      btn.dataset.paletteId = pal.id;
      btn.setAttribute('aria-checked', String(pal.id === this.state.theme));

      const swatches = document.createElement('div');
      swatches.className = 'palette-swatches';
      [pal.wish, pal.year, pal.secondary].forEach((hex) => {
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

    // Build Horizon cards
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

    // Wish Capsule form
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

    // Zen peek on pointer move/tap
    window.addEventListener('pointermove', () => this.peekZenExit(), { passive: true });
    window.addEventListener('pointerdown', () => this.peekZenExit(), { passive: true });

    // Gesture hint message tailored to device
    const isNarrowOrTouch = window.innerWidth < 768 || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.el.gestureHint.textContent = isNarrowOrTouch
      ? 'Toca para lanzar · Mantén: Supernova'
      : 'Clic para lanzar · Mantén: Supernova · Espacio: ráfaga · R: 3-2-1';
  }

  syncFromState() {
    this.state = this.cb.getState();
    const pal = PALETTES[this.state.theme] || PALETTES.champagne;
    const hor = HORIZONS[this.state.horizon] || HORIZONS.citadel;
    const city = WORLD_CITIES.find((c) => c.id === this.state.cityId) || WORLD_CITIES[4];

    this.el.inputWish.value = this.state.wish;
    this.el.inputYear.value = this.state.year;
    this.el.inputTo.value = this.state.to;
    this.el.brandSub.textContent = `${hor.name} · ${city.name}`;
    this.el.cdCity.textContent = city.short;

    // Code homage panel values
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

  applyTextChanges() {
    const wish = this.el.inputWish.value.trim().slice(0, 28) || 'Happy New Year';
    const year = this.el.inputYear.value.trim().slice(0, 8) || '2027';
    const to = this.el.inputTo.value.trim().slice(0, 26);
    this.cb.onApplyText({ wish, year, to });
    this.syncFromState();
    this.showToast('Texto actualizado en partículas');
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
    } else {
      document.body.classList.remove('zen-peek');
      clearTimeout(this.zenPeekTimer);
    }
  }

  peekZenExit() {
    if (!document.body.classList.contains('zen-mode')) return;
    document.body.classList.add('zen-peek');
    clearTimeout(this.zenPeekTimer);
    this.zenPeekTimer = setTimeout(() => {
      document.body.classList.remove('zen-peek');
    }, 2600);
  }

  setAutoPressed(active) {
    this.el.btnAuto.setAttribute('aria-pressed', String(active));
  }

  setHintVisible(visible) {
    this.el.gestureHint.classList.toggle('visible', visible);
  }

  updateCodePhase(phase, fps, particleCount) {
    if (this.el.codePanel.hidden) return;
    this.el.codeTelemetry.textContent = `${Math.round(fps)} FPS · ${particleCount} pts`;
    this.el.codePanel.querySelectorAll('.cl').forEach((line) => {
      const p = line.dataset.phase;
      const isActive =
        (phase === 'launch' && p === 'launch') ||
        (phase === 'fireworks' && p === 'fireworks') ||
        (phase === 'morph' && (p === 'wish' || p === 'year' || p === 'cond')) ||
        (phase === 'idle' && (p === 'wish' || p === 'year'));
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
    this.toastTimer = setTimeout(() => {
      this.el.toast.hidden = true;
    }, 2600);
  }

  async copyShareLink() {
    const url = buildShareUrl(this.state);
    try {
      await navigator.clipboard.writeText(url);
      this.showToast('Link personalizado copiado');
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

  async shareNative() {
    const url = buildShareUrl(this.state);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${this.state.wish} ${this.state.year}`,
          text: this.state.to
            ? `${this.state.wish} ${this.state.year} — Para ${this.state.to}`
            : `${this.state.wish} ${this.state.year} · Experiencia AMOLED`,
          url,
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    this.copyShareLink();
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

    // Subtle crisp domain signature
    const fontSize = Math.max(12, Math.round(out.width * 0.012));
    ctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(255, 246, 239, 0.52)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('2027newyear.sypablitodp.site', out.width - fontSize * 1.4, out.height - fontSize * 1.1);

    const link = document.createElement('a');
    link.download = `feliz-${this.state.year || '2027'}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    this.showToast('Postal PNG guardada');
  }

  /* ================= Wishes LocalStorage ================= */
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

  getWishes() {
    return this.wishes;
  }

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

  /* ================= Live Timezone Countdown Engine ================= */
  getTargetMidnightMs(timeZone) {
    // Returns UTC epoch ms corresponding to 2027-01-01 00:00:00 in the target IANA timeZone
    const probe = new Date(Date.UTC(2027, 0, 1, 0, 0, 0));
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    const parts = Object.fromEntries(fmt.formatToParts(probe).map((p) => [p.type, p.value]));
    const asUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );
    const offsetMs = asUtc - probe.getTime();
    return probe.getTime() - offsetMs;
  }

  formatRemaining(ms) {
    if (ms <= 0) return null;
    const totalSec = Math.floor(ms / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const cs = Math.floor((ms % 1000) / 10);
    const pad = (n) => String(n).padStart(2, '0');
    if (days > 0) return `${pad(days)}d ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}.${pad(cs)}`;
  }

  updateCountdown() {
    const city = WORLD_CITIES.find((c) => c.id === this.state.cityId) || WORLD_CITIES[4];
    const targetMs = this.getTargetMidnightMs(city.tz);
    const diff = targetMs - Date.now();

    if (diff <= 0) {
      this.el.cdPill.classList.add('is-live');
      this.el.cdDigits.textContent = '2027 EN VIVO';
      if (diff > -15000 && !this.lastLiveMidnightFired[city.id]) {
        this.lastLiveMidnightFired[city.id] = true;
        this.cb.onMidnightReached(city);
      }
    } else {
      this.el.cdPill.classList.remove('is-live');
      this.el.cdDigits.textContent = this.formatRemaining(diff);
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
      status.textContent = arrived ? '¡YA ES 2027!' : this.formatRemaining(diff);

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
    setInterval(() => this.updateCountdown(), 120);
  }
}
