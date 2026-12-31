/**
 * Nocturne 2027 — Global Countdown, Rehearsal & Midnight Unlock Controller.
 * Manages world-city midnight tracking, neon/compact formatting, 10-second
 * rehearsal, story countdown handoff, and jittered locked-card unlocking.
 */

import { WORLD_CITIES, PERU_2027_ISO } from './config.js';

const UNLOCK_JITTER_MAX_MS = 1500;

export class ClockController {
  constructor(host) {
    this.host = host;
    this.rehearseTargetMs = null;
    this.rehearseLastSec = null;
    this.lastLiveMidnightFired = {};
    this.midnights = new Map(WORLD_CITIES.map((city) => [city.id, this.getTargetMidnightMs(city.tz)]));
    this.serverOffset = 0;
    this.nextUnlockCheck = 0;
    this.unlockTimer = null;
    this.countdownTimer = null;
    this.tickCountdown = null;
    this.worldRows = [];

    this.el = {
      cdPill: document.getElementById('countdown-pill'),
      cdDigits: document.getElementById('cd-digits'),
      neonTimer: document.getElementById('neon-timer'),
      worldList: document.getElementById('world-list'),
      worldProgressPct: document.getElementById('world-progress-pct'),
      worldProgressFill: document.getElementById('world-progress-fill'),
      worldProgressTrack: document.getElementById('world-progress-track'),
    };

    this.buildWorldList();
  }

  startRehearse10s() {
    if (this.host.getActiveDedication()) {
      this.host.showToast('El ensayo está disponible en Inicio');
      return;
    }
    this.host.exitStoryMode();
    this.host.closeAllDrawers();
    this.host.hideAllOverlays();
    this.rehearseTargetMs = Date.now() + 10000;
    this.rehearseLastSec = null;
    document.body.classList.add('rehearsing');
    this.host.onStartRehearsal();
    this.tickCountdown();
  }

  cancelRehearsal() {
    this.rehearseTargetMs = null;
    this.rehearseLastSec = null;
    document.body.classList.remove('rehearsing');
  }

  cancelUnlock() {
    clearTimeout(this.unlockTimer);
    this.unlockTimer = null;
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

  splitDuration(ms) {
    const total = Math.ceil(ms / 1000);
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return { d, h, m, s, pad };
  }

  formatCompact(ms) {
    if (ms <= 0) return '2027';
    const { d, h, m, s, pad } = this.splitDuration(ms);
    return d > 0 ? `${pad(d)}d ${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}:${pad(s)}`;
  }

  formatNeon(ms) {
    if (ms <= 0) return '2027';
    const { d, h, m, s, pad } = this.splitDuration(ms);
    return d > 0 ? `${d}d ${pad(h)}h ${pad(m)}m ${pad(s)}s` : `${pad(h)}h ${pad(m)}m ${pad(s)}s`;
  }

  updateCountdown() {
    if (this.host.getActiveDrawer() === 'world') this.renderWorldList();
    const state = this.host.getState();
    const city = WORLD_CITIES.find((c) => c.id === state.cityId) || WORLD_CITIES[4];

    if (this.rehearseTargetMs) {
      const leftSec = Math.ceil((this.rehearseTargetMs - Date.now()) / 1000);
      if (leftSec !== this.rehearseLastSec) {
        this.rehearseLastSec = leftSec;
        if (leftSec > 0 && leftSec <= 10) {
          this.el.cdDigits.textContent = `00:00:${String(leftSec).padStart(2, '0')}`;
          this.host.onCountdownSecond(leftSec);
        } else if (leftSec <= 0) {
          this.rehearseTargetMs = null;
          document.body.classList.remove('rehearsing');
          this.host.onMidnightFinale(true);
        }
      }
      return;
    }

    const activeDedication = this.host.getActiveDedication();
    const diffCity = this.midnights.get(city.id) - Date.now();
    const diffPeru = Date.parse(PERU_2027_ISO) - Date.now() - (this.serverOffset || 0);

    // Keep real midnight from firing over an open story even after its countdown ends.
    if (activeDedication && document.body.classList.contains('story-mode')) {
      if (this.host.isStoryShowCountdown()) {
        if (diffPeru <= 0) {
          this.host.onStoryMidnight();
        } else {
          this.host.setStoryTimerText(this.formatNeon(diffPeru));
        }
      }
      return;
    }

    if (activeDedication?.locked) {
      const now = Date.now();
      const remaining = Date.parse(activeDedication.unlock_at) - now - this.serverOffset;
      this.el.cdPill.classList.toggle('is-live', remaining <= 0);
      this.el.cdDigits.textContent = remaining > 0 ? this.formatCompact(remaining) : '2027';
      this.el.neonTimer.classList.remove('is-live');
      this.el.neonTimer.textContent = remaining > 0 ? this.formatNeon(remaining) : 'Abriendo…';
      if (remaining <= 0 && now >= this.nextUnlockCheck) {
        const isInitial = this.nextUnlockCheck === 0;
        this.nextUnlockCheck = Infinity;
        if (isInitial) {
          this.cancelUnlock();
          const jitter = Math.floor(Math.random() * UNLOCK_JITTER_MAX_MS);
          this.unlockTimer = setTimeout(() => {
            this.unlockTimer = null;
            if (this.host.getActiveDedication() === activeDedication) {
              this.host.onUnlockDue(activeDedication);
            }
          }, jitter);
        } else {
          this.host.onUnlockDue(activeDedication);
        }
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
        this.host.onMidnightFinale(false);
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
      btn.addEventListener('click', () => this.host.onSelectCity(city.id));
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
      status.className = 'world-city-status';
      btn.append(info, status);
      li.appendChild(btn);
      this.el.worldList.appendChild(li);
      return { city, btn, status };
    });
  }

  renderWorldList() {
    const now = Date.now();
    const state = this.host.getState();
    let arrivedCount = 0;
    this.worldRows.forEach(({ city, btn, status }) => {
      const diff = this.midnights.get(city.id) - now;
      const arrived = diff <= 0;
      if (arrived) arrivedCount++;
      const selected = city.id === state.cityId;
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
      const offset = this.host.getActiveDedication()?.locked ? this.serverOffset : 0;
      const clock = this.rehearseTargetMs ? Date.now() - this.rehearseTargetMs : Date.now() + offset;
      this.countdownTimer = setTimeout(tick, 1005 - ((clock % 1000 + 1000) % 1000));
    };
    this.tickCountdown = tick;
    document.addEventListener('visibilitychange', tick);
    tick();
  }
}
