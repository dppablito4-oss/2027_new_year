/**
 * Nocturne 2027 — Cinema Pyrotechnics, 5-Pass Pyramid Bloom & Sky-Writing Engine.
 * Adapted from Yvsleyen00941/fireworks-wish (MIT) for pure #000000 AMOLED displays.
 */

export const FW_COLORS = [
  [255, 205, 120], // 0: GOLD
  [234, 244, 255], // 1: WHITE
  [255, 98, 92],   // 2: RED
  [104, 206, 255], // 3: BLUE / CYAN
  [255, 148, 200], // 4: PINK
  [112, 242, 198], // 5: MINT
  [192, 132, 255], // 6: VIOLET
  [255, 166, 80],  // 7: AMBER
];

export const C_GOLD = 0;
export const C_WHITE = 1;
export const C_RED = 2;
export const C_BLUE = 3;
export const C_PINK = 4;
export const C_MINT = 5;
export const C_VIOLET = 6;
export const C_AMBER = 7;

const SHELL_KINDS = ['peony', 'peony', 'twin', 'willow', 'ring', 'snowflake', 'crackle', 'heart'];
const ALPHA_BUCKETS = 7;
const SKY_FONT = '"Space Grotesk", "Helvetica Neue", system-ui, sans-serif';

function rand(a, b) { return a + (b - a) * Math.random(); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

export class PyroEngine {
  constructor(maxSparks = 2600) {
    this.maxSparks = maxSparks;
    this.width = 0;
    this.height = 0;
    this.horizonY = 0;
    this.unit = 1;
    this.time = 0;
    this.calm = false;
    this.lively = 1.15;
    this.avoidCenter = true; // In Neon Countdown mode, bias ambient bursts to sides

    // Offscreen FX buffer + 5-level Pyramid Optical Bloom chain
    this.fxCanvas = document.createElement('canvas');
    this.fxCtx = this.fxCanvas.getContext('2d');
    this.chain = [2, 4, 8, 16, 32].map((q) => {
      const c = document.createElement('canvas');
      return { q, c, x: c.getContext('2d') };
    });
    this.bloomCanvas = this.chain[1].c; // 1/4-res silky bloom also used by water reflection

    // Text sampling canvas
    this.textCanvas = document.createElement('canvas');
    this.textCtx = this.textCanvas.getContext('2d', { willReadFrequently: true });

    // Pre-rendered radial dot sprites for crisp sky-writing letters
    this.dots = FW_COLORS.map((rgb) => {
      const k = document.createElement('canvas');
      k.width = 48;
      k.height = 48;
      const g2 = k.getContext('2d');
      const g = g2.createRadialGradient(24, 24, 0, 24, 24, 24);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.16, 'rgba(255,255,255,0.94)');
      g.addColorStop(0.32, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.95)`);
      g.addColorStop(0.56, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.18)`);
      g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
      g2.fillStyle = g;
      g2.fillRect(0, 0, 48, 48);
      return k;
    });

    // Reuse one small glow texture per color for the sky and the horizon.
    this.glows = FW_COLORS.map(rgb => {
      const sprite = document.createElement('canvas');
      sprite.width = sprite.height = 96;
      const ctx = sprite.getContext('2d');
      const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
      gradient.addColorStop(0, `rgb(${rgb.join(',')})`);
      gradient.addColorStop(1, `rgba(${rgb.join(',')},0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 96, 96);
      return sprite;
    });
    this.filaments = new Map();

    this.fogSprite = (() => {
      const k = document.createElement('canvas');
      k.width = 64;
      k.height = 64;
      const q = k.getContext('2d');
      const g = q.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(195,210,240,0.45)');
      g.addColorStop(1, 'rgba(195,210,240,0)');
      q.fillStyle = g;
      q.fillRect(0, 0, 64, 64);
      return k;
    })();

    // Simulation arrays
    this.sparks = [];
    this.shells = [];
    this.flashes = [];
    this.letters = [];
    this.smoke = [];
    this.lanterns = [];
    this.chargeState = null;
    this.wordBox = null;

    // Show director queue
    this.script = [];
    this.pos = 0;
    this.looping = false;
    this.onEnd = null;
    this.busyUntil = 0;
    this.nextShell = 0.2;
    this.paletteColors = [C_GOLD, C_BLUE, C_VIOLET, C_PINK, C_WHITE, C_MINT];

    this.onSoundLaunch = null;
    this.onSoundBurst = null;
    this.onSoundChime = null;
  }

  configure(width, height, horizonY, maxSparks, calm = false) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.horizonY = Math.max(80, horizonY);
    this.unit = clamp(width / 1000, 0.52, 1.25);
    this.maxSparks = maxSparks;
    this.calm = calm;

    this.fxCanvas.width = Math.floor(this.width);
    this.fxCanvas.height = Math.floor(this.horizonY);

    this.chain.forEach((k) => {
      k.c.width = Math.max(1, Math.ceil(this.width / k.q));
      k.c.height = Math.max(1, Math.ceil(this.horizonY / k.q));
      k.x.imageSmoothingQuality = 'low';
    });
  }

  setPaletteColors(indices) {
    if (Array.isArray(indices) && indices.length) this.paletteColors = indices;
  }

  setAvoidCenter(avoid) {
    this.avoidCenter = Boolean(avoid);
  }

  setLively(val) {
    this.lively = val;
  }

  scaleFactor() {
    return clamp(Math.min(this.width * 1.45, (this.horizonY - 40) * 1.65) / 720, 0.62, 1.75);
  }

  addSpark(x, y, vx, vy, life, c, opts = {}) {
    if (this.sparks.length >= this.maxSparks) return;
    this.sparks.push({
      x, y, lx: x, ly: y, vx, vy,
      age: 0,
      life,
      c,
      c2: opts.c2,
      drag: opts.drag === undefined ? 1.7 : opts.drag,
      g: opts.g === undefined ? 46 : opts.g,
      w: opts.w || 1.5,
      tw: opts.tw || 0,
      lag: opts.lag || 6,
      crackle: opts.crackle || 0,
    });
  }

  addFlash(x, y, cIdx, p = 1) {
    const glow = this.glows[cIdx] || this.glows[0];
    this.flashes.push({ x, y, glow, p, age: 0, v: 0 });
    if (this.flashes.length > 9) this.flashes.shift();
  }

  addPuff(x, y, n, s) {
    if (this.calm) return;
    for (let i = 0; i < n; i++) {
      this.smoke.push({
        x: x + rand(-s, s) * 0.4,
        y: y + rand(-s, s) * 0.4,
        s: s * rand(0.55, 1.05),
        vx: rand(-3, 9),
        age: 0,
        life: rand(3.2, 5.4),
      });
    }
    if (this.smoke.length > 26) this.smoke.splice(0, this.smoke.length - 26);
  }

  ball(x, y, n, sp, life, c, opts = {}) {
    const count = this.calm ? Math.round(n * 0.45) : n;
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const z = rand(-1, 1);
      const q = Math.sqrt(1 - z * z);
      const v = sp * rand(0.86, 1.06);
      this.addSpark(x, y, Math.cos(a) * q * v, z * v, life * rand(0.72, 1.08), c, opts);
    }
  }

  explodeKind(kind, x, y, s, c) {
    if (kind === 'twin') {
      this.ball(x, y, 108, 232 * s, 1.9, c, { w: 1.9 });
      this.ball(x, y, 54, 118 * s, 1.7, c === C_WHITE ? C_RED : C_WHITE, { tw: 1 });
      return;
    }
    if (kind === 'willow') {
      this.ball(x, y, 118, 182 * s, 3.2, C_GOLD, { drag: 1.15, g: 58, lag: 2.6, w: 1.5, tw: 0.5 });
      return;
    }
    if (kind === 'crackle') {
      this.ball(x, y, 98, 205 * s, 1.55, C_AMBER, { crackle: 1, tw: 1, w: 1.9 });
      return;
    }
    if (kind === 'ring') {
      const tilt = rand(0.28, 0.58);
      const rot = rand(-0.48, 0.48);
      for (let i = 0; i < 56; i++) {
        const a = (i / 56) * Math.PI * 2;
        const px = Math.cos(a) * 198 * s;
        const py = Math.sin(a) * 198 * s * tilt;
        this.addSpark(x, y, px * Math.cos(rot) - py * Math.sin(rot), px * Math.sin(rot) + py * Math.cos(rot), 1.75, c, { w: 1.8 });
      }
      this.ball(x, y, 32, 68 * s, 1.3, C_WHITE, {});
      return;
    }
    if (kind === 'snowflake') {
      const a0 = rand(0, 1);
      for (let k = 0; k < 6; k++) {
        const a = a0 + (k * Math.PI) / 3;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        for (let j = 1; j <= 10; j++) {
          this.addSpark(x, y, ca * j * 21 * s, sa * j * 21 * s, rand(1.9, 2.3), j % 3 ? C_WHITE : C_BLUE, { g: 24, tw: 0.5 });
        }
        [5, 8].forEach((b) => {
          for (let q = 1; q <= 3; q++) {
            [-1, 1].forEach((d) => {
              const e = a + d * 1.02;
              this.addSpark(
                x, y,
                (ca * b * 21 + Math.cos(e) * q * 19) * s,
                (sa * b * 21 + Math.sin(e) * q * 19) * s,
                rand(1.8, 2.2), C_BLUE, { g: 24, tw: 0.5 }
              );
            });
          }
        });
      }
      return;
    }
    if (kind === 'heart') {
      for (let i = 0; i < 84; i++) {
        const t = (i / 84) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        this.addSpark(x, y, hx * 12.2 * s, hy * 12.2 * s, rand(2.1, 2.5), i % 5 ? C_RED : C_PINK, { g: 22, tw: 0.4, w: 1.9 });
      }
      return;
    }
    if (kind === 'supernova') {
      this.ball(x, y, 165, 290 * s, 2.15, c, { w: 2.1, tw: 0.7 });
      this.ball(x, y, 75, 165 * s, 1.65, C_WHITE, { w: 1.6, tw: 1 });
      this.ball(x, y, 52, 115 * s, 2.75, C_GOLD, { drag: 1.2, g: 56, crackle: 1, w: 1.5 });
      return;
    }

    // Default: peony with occasional dual color shift
    const c2 = Math.random() < 0.35 ? (c === C_GOLD ? C_RED : C_GOLD) : undefined;
    this.ball(x, y, 128, 224 * s, 1.9, c, { c2, w: 1.9 });
    this.ball(x, y, 36, 90 * s, 1.2, C_WHITE, {});
  }

  launch(tx, ty, kind = null, cIdx = null, delay = 0, then = null, scale = 1) {
    const sx = clamp(tx + rand(-56, 56) * this.unit, this.width * 0.06, this.width * 0.94);
    const chosenKind = kind || pick(SHELL_KINDS);
    const chosenColor = cIdx === null || cIdx === undefined ? pick(this.paletteColors) : cIdx;
    this.shells.push({
      sx,
      sy: this.horizonY - 2,
      x: sx,
      y: this.horizonY,
      tx,
      ty: Math.max(46, Math.min(this.horizonY - 40, ty)),
      t: -(delay || 0),
      T: rand(0.9, 1.12) * clamp((this.horizonY - ty) / 400, 0.68, 1.12),
      kind: chosenKind,
      c: chosenColor,
      then,
      scale,
      whistled: false,
    });
  }

  burstShell(s) {
    const k = this.scaleFactor();
    if (s.then) {
      s.then(s.x, s.y);
      this.addFlash(s.x, s.y, s.c, 0.95);
      this.addPuff(s.x, s.y, 3, 66 * k);
      if (this.onSoundBurst) this.onSoundBurst(s.kind, s.x / this.width, 0.85);
      return;
    }
    this.explodeKind(s.kind, s.x, s.y, k * s.scale * rand(0.84, 1.12), s.c);
    const flashCol =
      s.kind === 'willow' || s.kind === 'crackle' ? C_GOLD
        : s.kind === 'snowflake' ? C_BLUE
          : s.kind === 'heart' ? C_RED : s.c;
    this.addFlash(s.x, s.y, flashCol, s.kind === 'supernova' ? 1.35 : 1.0);
    this.addPuff(s.x, s.y, s.kind === 'supernova' ? 5 : 3, 80 * k);
    if (this.onSoundBurst) this.onSoundBurst(s.kind, s.x / this.width, s.kind === 'supernova' ? 1.2 : 1.0);
  }

  spawnInstantBurst(x, y, kind = 'supernova', cIdx = null, scale = 1.1) {
    const col = cIdx === null ? pick(this.paletteColors) : cIdx;
    this.explodeKind(kind, x, y, this.scaleFactor() * scale, col);
    this.addFlash(x, y, col, 1.25);
    this.addPuff(x, y, 4, 80 * this.scaleFactor());
    if (this.onSoundBurst) this.onSoundBurst(kind, x / this.width, scale);
  }

  salvo(n = 7) {
    for (let i = 0; i < n; i++) {
      const tx = (n === 1 ? 0.5 : 0.1 + (0.8 * i) / (n - 1)) * this.width;
      const ty = Math.max(58, this.horizonY * (0.22 + 0.16 * ((i + 1) % 2)));
      const kind = pick(['peony', 'twin', 'willow', 'ring', 'snowflake', 'heart']);
      this.launch(tx, ty, kind, pick(this.paletteColors), i * 0.12, null, 1.0);
    }
  }

  /* ==================== Hexagonal-Grid Rocket Sky-Writing ==================== */
  splitPieces(text) {
    if (/\s/.test(text)) return { list: text.split(/\s+/), glue: ' ' };
    return { list: [text], glue: ' ' };
  }

  layoutText(text, maxW, maxH) {
    const p = this.splitPieces(text);
    const n = p.list.length;
    let best = null;
    this.textCtx.font = `700 100px ${SKY_FONT}`;

    for (let k = 1; k <= Math.min(3, n); k++) {
      const widths = p.list.map((w) => this.textCtx.measureText(w).width);
      let lo = Math.max(...widths);
      let hi = this.textCtx.measureText(p.list.join(p.glue)).width + 1;
      let lines = null;
      for (let it = 0; it < 14; it++) {
        const mid = (lo + hi) / 2;
        const out = [];
        let cur = '';
        p.list.forEach((w) => {
          const next = cur ? cur + p.glue + w : w;
          if (cur && this.textCtx.measureText(next).width > mid) {
            out.push(cur);
            cur = w;
          } else cur = next;
        });
        out.push(cur);
        if (out.length <= k) {
          hi = mid;
          lines = out;
        } else lo = mid;
      }
      if (!lines) continue;
      const widest = Math.max(...lines.map((l) => this.textCtx.measureText(l).width));
      const f = Math.min(
        (maxW / Math.max(1, widest)) * 100,
        maxH / (lines.length * 1.06),
        this.width < 768 ? 116 : 196
      );
      if (!best || f > best.f * 1.05) best = { f, lines };
    }
    return best || { f: 64, lines: [text] };
  }

  sampleHexLine(line, f, cx, cy, budget) {
    const tx = this.textCtx;
    tx.font = `700 ${f}px ${SKY_FONT}`;
    const w = Math.max(80, Math.ceil(tx.measureText(line).width + f * 0.55));
    const h = Math.max(60, Math.ceil(f * 1.45));
    this.textCanvas.width = w;
    this.textCanvas.height = h;
    tx.font = `700 ${f}px ${SKY_FONT}`;
    tx.textBaseline = 'middle';
    tx.textAlign = 'center';
    tx.fillStyle = '#fff';
    tx.fillText(line, w / 2, h / 2);

    const d = tx.getImageData(0, 0, w, h).data;
    let area = 0;
    for (let i = 3; i < d.length; i += 12) if (d[i] > 120) area++;
    area *= 3;

    const minStep = this.width < 768 ? 3.2 : 3.5;
    const step = Math.max(minStep, Math.sqrt(Math.max(1, area) / Math.max(80, budget)));
    const pts = [];
    let row = 0;
    for (let y = step / 2; y < h; y += step * 0.87, row++) {
      for (let x = (row % 2) * (step / 2); x < w; x += step) {
        const X = Math.round(x + (Math.random() - 0.5) * step * 0.32);
        const Y = Math.round(y + (Math.random() - 0.5) * step * 0.32);
        if (X >= 0 && Y >= 0 && X < w && Y < h && d[(Y * w + X) * 4 + 3] > 120) {
          pts.push([cx - w / 2 + X, cy - h / 2 + Y]);
        }
      }
    }
    return { pts, step };
  }

  writeText(text, colorList, holdSec = 2.8, delaySec = 0, instant = false) {
    if (!text) return 0;
    const top = this.width < 768 ? 78 : 88;
    const bottom = this.horizonY - (this.width < 768 ? 52 : 66) * this.unit;
    const zoneW = Math.min(this.width * 0.9, 1020);
    const zoneH = Math.max(90, bottom - top);

    const lay = this.layoutText(text, zoneW, zoneH * 0.82);
    const totalH = lay.lines.length * lay.f * 1.04;
    const startY = (top + bottom) / 2 - totalH / 2 + lay.f * 0.52;
    const budget = (this.width < 768 ? 720 : 1120) / lay.lines.length;
    this.wordBox = [startY - lay.f * 0.58, startY - lay.f * 0.58 + totalH];

    lay.lines.forEach((line, i) => {
      const cy = startY + i * lay.f * 1.04;
      const set = this.sampleHexLine(line, lay.f, this.width / 2, cy, budget);
      const col = Array.isArray(colorList) ? colorList[i % colorList.length] : colorList;

      const form = (bx, by) => {
        const sizeK = Math.max(0.95, set.step * 0.58);
        set.pts.forEach((p) => {
          this.letters.push({
            x0: bx, y0: by,
            x: bx, y: by,
            tx: p[0], ty: p[1],
            vx: 0, vy: 0,
            age: 0,
            fly: instant ? rand(0.14, 0.24) : rand(0.56, 0.92),
            hold: holdSec + rand(-0.1, 0.45),
            c: Math.random() < 0.2 ? C_WHITE : col,
            s: sizeK * rand(0.84, 1.18),
            ph: rand(0, Math.PI * 2),
            sp: rand(5, 13),
          });
        });
        this.ball(bx, by, 24, 240 * this.scaleFactor(), 0.85, C_WHITE, { tw: 1 });
      };

      if (instant) {
        form(this.width / 2, cy);
        this.addFlash(this.width / 2, cy, col, 0.65);
        if (this.onSoundBurst) this.onSoundBurst('peony', 0.5, 0.55);
      } else {
        const offsetX = lay.lines.length > 1 ? (i % 2 ? 1 : -1) * Math.min(86, this.width * 0.08) : 0;
        this.launch(this.width / 2 + offsetX, cy, 'words', col, delaySec + i * 0.26, form, 1);
      }
    });

    return holdSec + 1.85;
  }

  clearWords() {
    this.letters.forEach((l) => { l.hold = 0; });
    this.shells = this.shells.filter((s) => !s.then);
    this.wordBox = null;
  }

  playShow(script, { loop = false, onEnd = null } = {}) {
    this.script = script || [];
    this.pos = 0;
    this.looping = loop;
    this.onEnd = onEnd;
    this.busyUntil = this.time + 0.18;
  }

  stopShow() {
    this.script = [];
    this.pos = 0;
    this.onEnd = null;
  }

  /* ==================== Wish Lanterns & Charge Nova ==================== */
  setCharge(state) {
    this.chargeState = state;
  }

  addLantern({ id, text, createdAt, x, y, color = '#FFCF68', immediate = false }) {
    this.lanterns.push({
      id, text, createdAt, x, y,
      vx: rand(-12, 12),
      vy: immediate ? rand(-54, -36) : rand(-14, -7),
      targetYNorm: rand(0.14, 0.4),
      phase: rand(0, Math.PI * 2),
      scale: rand(0.9, 1.25),
      color,
    });
  }

  removeLantern(id) {
    this.lanterns = this.lanterns.filter((l) => l.id !== id);
  }

  hitTestLantern(px, py) {
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i];
      const dx = px - l.x;
      const dy = py - l.y;
      if (dx * dx + dy * dy <= 28 * 28) return l;
    }
    return null;
  }

  /* ==================== Director & Main Render Step ==================== */
  direct() {
    if (this.time >= this.busyUntil && this.script.length) {
      if (this.pos >= this.script.length) {
        if (this.onEnd) {
          const cb = this.onEnd;
          this.onEnd = null;
          cb();
        }
        if (this.looping) {
          this.pos = 0;
          this.busyUntil = this.time + 2.8;
        } else {
          this.script = [];
        }
      } else {
        const s = this.script[this.pos++];
        if (s.call) {
          s.call();
          this.busyUntil = this.time + (s.wait || 0.05);
        } else if (s.words) {
          this.busyUntil = this.time + this.writeText(s.words, s.c, s.hold || 2.7, 0, s.instant) - 0.25;
        } else if (s.salvo) {
          this.salvo(s.salvo);
          this.busyUntil = this.time + (s.wait || 2.2);
        } else {
          this.busyUntil = this.time + (s.wait || 1);
        }
      }
    }

    if (this.time >= this.nextShell && this.lively > 0) {
      this.nextShell = this.time + rand(0.65, 1.75) / this.lively / (this.calm ? 0.45 : 1);
      const busyCenter = this.letters.length > 0 || this.avoidCenter;
      let tx;
      let ty;
      let scale = 1;

      if (busyCenter && this.width >= 768) {
        tx = (Math.random() < 0.5 ? rand(0.06, 0.21) : rand(0.79, 0.94)) * this.width;
        ty = this.horizonY * rand(0.18, 0.56);
      } else if (busyCenter) {
        // Mobile: frame top sky & flanks cleanly above/around center hero
        tx = rand(0.1, 0.9) * this.width;
        ty = Math.random() < 0.62 ? this.horizonY * rand(0.11, 0.26) : this.horizonY * rand(0.56, 0.72);
        scale = 0.78;
      } else {
        tx = rand(0.1, 0.9) * this.width;
        ty = this.horizonY * rand(0.16, 0.5);
      }

      this.launch(tx, Math.max(48, ty), pick(SHELL_KINDS), pick(this.paletteColors), 0, null, scale);
    }
  }

  step(dt, pointer, parallaxX = 0) {
    this.time += dt;
    this.direct();

    // Update lanterns
    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      const targetY = this.horizonY * l.targetYNorm;
      const dy = targetY - l.y;
      if (Math.abs(dy) > 8 && l.y > targetY) {
        l.vy = Math.max(-52, Math.min(-10, l.vy * 0.985));
      } else {
        l.vy += (dy * 0.22 - l.vy) * dt * 2.0;
      }
      l.x += (l.vx + Math.sin(this.time * 0.7 + l.phase) * 9) * dt;
      l.y += l.vy * dt;
      if (l.x < 34) { l.x = 34; l.vx = Math.abs(l.vx); }
      else if (l.x > this.width - 34) { l.x = this.width - 34; l.vx = -Math.abs(l.vx); }
      if (l.y < 60) { l.y = 60; l.vy = Math.abs(l.vy) * 0.4; }
    }

    const c = this.fxCtx;
    const W = this.fxCanvas.width;
    const H = this.fxCanvas.height;
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, W, H);

    // Subtle burst-lit smoke (only visible when explosions light it — 0% grey on idle AMOLED)
    let glowNow = 0;
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.age += dt;
      f.v = f.p * (f.age < 0.06 ? f.age / 0.06 : Math.exp(-(f.age - 0.06) * 2.1));
      if (f.age > 2.4) this.flashes.splice(i, 1);
      else glowNow += f.v;
    }

    if (glowNow > 0.04) {
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const s = this.smoke[i];
        s.age += dt;
        if (s.age > s.life) { this.smoke.splice(i, 1); continue; }
        s.x += s.vx * dt;
        s.y -= 3 * dt;
        const q = s.age / s.life;
        const sz = s.s * (1 + q * 1.4);
        c.globalAlpha = 0.036 * (1 - q) * clamp(glowNow, 0, 1.3);
        c.drawImage(this.fogSprite, s.x - sz + parallaxX * 0.5, s.y - sz, sz * 2, sz * 2);
      }
    } else {
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        this.smoke[i].age += dt;
        if (this.smoke[i].age > this.smoke[i].life) this.smoke.splice(i, 1);
      }
    }

    // Batched additive filament buckets
    const buckets = this.filaments;
    const seg = (x1, y1, x2, y2, col, al, w) => {
      const k = col * 100 + Math.min(ALPHA_BUCKETS - 1, Math.floor(al * ALPHA_BUCKETS)) * 10 + (w > 1.7 ? 1 : 0);
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(x1 + parallaxX, y1, x2 + parallaxX, y2);
    };

    // Rockets rising
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.t += dt;
      if (s.t < 0) continue;
      if (!s.whistled) {
        s.whistled = true;
        if (this.onSoundLaunch) this.onSoundLaunch(s.sx / this.width);
      }
      const e = clamp(s.t / s.T, 0, 1);
      const k = 1 - Math.pow(1 - e, 2.3);
      const ox = s.x;
      const oy = s.y;
      s.x = s.sx + (s.tx - s.sx) * k + Math.sin(e * 9 + s.sx) * 2 * (1 - e);
      s.y = s.sy + (s.ty - s.sy) * k;
      if (e >= 1) {
        this.shells.splice(i, 1);
        this.burstShell(s);
        continue;
      }
      seg(ox, oy + 3, s.x, s.y, C_GOLD, 0.92 * (1 - e * 0.52), 2.1);
      if (Math.random() < dt * 85) {
        this.addSpark(s.x, s.y + 3, rand(-10, 10), rand(14, 58), rand(0.24, 0.65), C_GOLD, { drag: 2.4, g: 40, w: 1, tw: 1, lag: 16 });
      }
    }

    // Sparks with exponential lag filaments
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.age += dt;
      const p = s.age / s.life;
      if (p >= 1) {
        if (s.crackle && !this.calm) {
          for (let n = 0; n < 3; n++) {
            this.addSpark(s.x, s.y, rand(-46, 46), rand(-46, 46), rand(0.12, 0.32), C_WHITE, { drag: 4, g: 20, w: 1, lag: 22 });
          }
        }
        this.sparks[i] = this.sparks[this.sparks.length - 1];
        this.sparks.pop();
        continue;
      }
      const dr = Math.exp(-s.drag * dt);
      s.vx *= dr;
      s.vy = s.vy * dr + s.g * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const lg = 1 - Math.exp(-s.lag * dt);
      s.lx += (s.x - s.lx) * lg;
      s.ly += (s.y - s.ly) * lg;
      let al = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
      if (s.tw && p > 0.35 && Math.random() < s.tw * 0.5) al *= 0.16;
      if (al < 0.03) continue;
      const col = s.c2 !== undefined && p > 0.5 ? s.c2 : s.c;
      const mx = (s.x + s.lx) * 0.5;
      const my = (s.y + s.ly) * 0.5;
      seg(s.lx, s.ly, mx, my, col, al * 0.38, s.w);
      seg(mx, my, s.x, s.y, col, al * 0.96, s.w);
    }

    // Sky-writing letter sparks (source-over keeps pure colors crisp, interactive vortex swirl)
    const hasPtr = pointer && pointer.active && !this.calm;
    const repR = this.width < 768 ? 72 : 102;
    const repR2 = repR * repR;
    c.lineCap = 'round';
    c.globalCompositeOperation = 'source-over';
    for (let i = this.letters.length - 1; i >= 0; i--) {
      const l = this.letters[i];
      l.age += dt;
      if (l.age < l.fly) {
        const f = l.age / l.fly;
        const z = 1 - Math.pow(1 - f, 3.4);
        const px = l.x;
        const py = l.y;
        l.x = l.x0 + (l.tx - l.x0) * z;
        l.y = l.y0 + (l.ty - l.y0) * z + Math.sin(f * Math.PI) * 7;
        seg(px - (l.x - px) * 1.5, py - (l.y - py) * 1.5, l.x, l.y, l.c, 0.62, 1.4);
        c.globalAlpha = 0.92;
        const w2 = l.s * 2.1;
        c.drawImage(this.dots[l.c], l.x - w2 + parallaxX, l.y - w2, w2 * 2, w2 * 2);
        continue;
      }
      if (l.age > l.fly + l.hold) {
        if (!this.calm || Math.random() < 0.3) {
          this.addSpark(l.x, l.y, rand(-26, 26), rand(-22, 18), rand(0.7, 1.65), l.c, { g: 72, drag: 1.1, w: 1.25, tw: 0.9, lag: 6 });
        }
        this.letters[i] = this.letters[this.letters.length - 1];
        this.letters.pop();
        continue;
      }

      if (hasPtr) {
        const dx = l.x - pointer.x;
        const dy = l.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.5 && d2 < repR2) {
          const d = Math.sqrt(d2);
          const force = (1 - d / repR) * 160 * dt;
          const nx = dx / d;
          const ny = dy / d;
          l.vx += (nx - ny * 0.5) * force;
          l.vy += (ny + nx * 0.5) * force;
        }
      }
      const targetY = l.ty + (l.age - l.fly) * 1.3;
      l.vx = (l.vx + (l.tx - l.x) * 8 * dt) * 0.88;
      l.vy = (l.vy + (targetY - l.y) * 8 * dt) * 0.88;
      l.x += l.vx;
      l.y += l.vy;

      const settle = Math.min(1, (l.age - l.fly) / 0.45);
      const tw = this.calm ? 1 : 0.72 + 0.28 * Math.sin(this.time * l.sp + l.ph);
      const late = clamp((l.fly + l.hold - l.age) / 0.6, 0.5, 1);
      c.globalAlpha = (1 - 0.05 * settle) * tw * late;
      const w2 = l.s * (2.6 - 0.45 * settle);
      c.drawImage(this.dots[l.c], l.x - w2 + parallaxX, l.y - w2, w2 * 2, w2 * 2);
    }

    // Stroke all filament buckets in minimal draw calls
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'lighter';
    for (const [kk, b] of buckets) {
      if (!b.length) continue;
      const rgb = FW_COLORS[Math.floor(kk / 100)];
      const alpha = ((Math.floor(kk / 10) % 10) + 1) / ALPHA_BUCKETS;
      c.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(2)})`;
      c.lineWidth = kk % 10 ? 2.3 : 1.45;
      c.beginPath();
      for (let i = 0; i < b.length; i += 4) {
        c.moveTo(b[i], b[i + 1]);
        c.lineTo(b[i + 2], b[i + 3]);
      }
      c.stroke();
      b.length = 0;
    }

    // Draw Charge Nova vortex ring on hold
    if (this.chargeState) {
      const { x, y, progress, color } = this.chargeState;
      const r = 18 + (1 - progress) * 58;
      c.strokeStyle = color;
      c.globalAlpha = 0.45 + progress * 0.55;
      c.lineWidth = 1.6 + progress * 2.2;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 8; i++) {
        const a = this.time * (4 + progress * 8) + (i / 8) * Math.PI * 2;
        const px = x + Math.cos(a) * r * 0.72;
        const py = y + Math.sin(a) * r * 0.72;
        c.drawImage(this.dots[C_WHITE], px - 10, py - 10, 20, 20);
      }
    }

    // 5-pass Pyramid Optical Bloom ([2, 4, 8, 16, 32]) — pure black stays #000000
    let from = this.fxCanvas;
    const bloomMix = clamp(1 - this.letters.length / 1700, 0.42, 0.92);
    for (let i = 0; i < this.chain.length; i++) {
      const ch = this.chain[i];
      ch.x.globalCompositeOperation = 'copy';
      ch.x.globalAlpha = 1;
      ch.x.drawImage(from, 0, 0, ch.c.width, ch.c.height);
      from = ch.c;
    }
    for (let i = this.chain.length - 2; i >= 1; i--) {
      const ch = this.chain[i];
      ch.x.globalCompositeOperation = 'lighter';
      ch.x.globalAlpha = 0.85;
      ch.x.drawImage(this.chain[i + 1].c, 0, 0, ch.c.width, ch.c.height);
    }
    c.globalAlpha = bloomMix;
    c.globalCompositeOperation = 'lighter';
    c.drawImage(this.bloomCanvas, 0, 0, W, H);

    // Subtle soft flash halos around active burst centers
    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      const hr = 240 * this.scaleFactor();
      if (f.v < 0.03) continue;
      c.globalAlpha = Math.min(1, bloomMix * 0.16 * f.v);
      c.drawImage(f.glow, f.x + parallaxX - hr, f.y - hr, hr * 2, hr * 2);
    }

    // Floating holographic wish lanterns
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      const lx = l.x + parallaxX * 0.55;
      const pulse = 0.8 + 0.2 * Math.sin(this.time * 2.6 + l.phase);
      c.save();
      c.translate(lx, l.y);
      c.scale(l.scale, l.scale);
      c.drawImage(this.dots[C_GOLD], -20, -20, 40, 40);
      c.beginPath();
      c.moveTo(0, -10);
      c.lineTo(7.5, -4);
      c.lineTo(5.8, 7.5);
      c.lineTo(-5.8, 7.5);
      c.lineTo(-7.5, -4);
      c.closePath();
      c.fillStyle = 'rgba(255, 207, 104, 0.22)';
      c.fill();
      c.strokeStyle = l.color;
      c.lineWidth = 1.2;
      c.stroke();
      c.fillStyle = '#FFFFFF';
      c.globalAlpha = pulse;
      c.beginPath();
      c.arc(0, 1, 2.2, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  getFxCanvas() { return this.fxCanvas; }
  getBloomCanvas() { return this.bloomCanvas; }
  getActiveFlashes() { return this.flashes; }
  getParticleCount() { return this.sparks.length + this.letters.length + this.shells.length + this.lanterns.length; }
}
