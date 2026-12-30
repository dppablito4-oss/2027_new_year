/**
 * Nocturne 2027 — Glitter Particle Typography Engine.
 * Samples Playfair Display typography into thousands of sparkling particles
 * with countdown morphing (3-2-1 -> explosion cloud -> Happy New Year 2027)
 * and interactive magnetic vortex repulsion on pointer/touch drag.
 */

export class GlitterTextEngine {
  constructor(maxParticles = 2400, stride = 3) {
    this.maxParticles = maxParticles;
    this.stride = stride;
    this.particles = [];
    this.width = 0;
    this.height = 0;
    this.horizonY = 0;
    this.mode = 'hidden'; // 'hidden' | 'digit' | 'scatter' | 'message'
    this.sampleCanvas = document.createElement('canvas');
    this.sampleCtx = this.sampleCanvas.getContext('2d', { willReadFrequently: true });
    this.bounds = { x: 0, y: 0, w: 0, h: 0 };
    this.glintSprites = new Map();
  }

  configure(width, height, horizonY, maxParticles, stride) {
    this.width = width;
    this.height = height;
    this.horizonY = horizonY;
    this.maxParticles = maxParticles;
    this.stride = stride;
  }

  getGlintSprite(color) {
    if (this.glintSprites.has(color)) return this.glintSprites.get(color);
    const size = 24;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const r = size / 2;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.28, color);
    g.addColorStop(0.65, this.hexToRgba(color, 0.25));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    this.glintSprites.set(color, c);
    return c;
  }

  hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return `rgba(255,207,104,${alpha})`;
    const n = parseInt(clean, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }

  sampleTargets(drawFn, color, group) {
    const sw = Math.max(200, Math.floor(this.width));
    const sh = Math.max(180, Math.floor(this.horizonY));
    this.sampleCanvas.width = sw;
    this.sampleCanvas.height = sh;
    const ctx = this.sampleCtx;
    ctx.clearRect(0, 0, sw, sh);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawFn(ctx, sw, sh);

    const img = ctx.getImageData(0, 0, sw, sh).data;
    const pts = [];
    const stride = this.stride;
    for (let y = 0; y < sh; y += stride) {
      for (let x = 0; x < sw; x += stride) {
        const alpha = img[(y * sw + x) * 4 + 3];
        if (alpha > 135) {
          pts.push({
            tx: x + (Math.random() - 0.5) * (stride * 0.65),
            ty: y + (Math.random() - 0.5) * (stride * 0.65),
            color,
            group,
          });
        }
      }
    }
    return pts;
  }

  downsample(points, limit) {
    if (points.length <= limit) return points;
    const out = [];
    const step = points.length / limit;
    for (let i = 0; i < limit; i++) {
      out.push(points[Math.floor(i * step)]);
    }
    return out;
  }

  applyTargets(targets, spawnMode = 'morph') {
    const cx = this.width * 0.5;
    const cy = this.horizonY * 0.44;
    const existing = this.particles;
    const nextCount = targets.length;

    // Shuffle targets subtly for organic shimmering coalescence
    for (let i = targets.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = targets[i];
      targets[i] = targets[j];
      targets[j] = tmp;
    }

    const updated = new Array(nextCount);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (let i = 0; i < nextCount; i++) {
      const t = targets[i];
      if (t.tx < minX) minX = t.tx;
      if (t.tx > maxX) maxX = t.tx;
      if (t.ty < minY) minY = t.ty;
      if (t.ty > maxY) maxY = t.ty;

      const prev = existing[i % Math.max(1, existing.length)];
      let x = t.tx;
      let y = t.ty;
      let vx = 0;
      let vy = 0;

      if (spawnMode === 'burst') {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * 28;
        x = cx + Math.cos(ang) * r;
        y = cy + Math.sin(ang) * r;
        vx = Math.cos(ang) * (180 + Math.random() * 140);
        vy = Math.sin(ang) * (180 + Math.random() * 140);
      } else if (prev && spawnMode === 'morph') {
        x = prev.x;
        y = prev.y;
        vx = prev.vx * 0.35;
        vy = prev.vy * 0.35;
      } else if (spawnMode === 'scatter-in') {
        const ang = Math.random() * Math.PI * 2;
        const dist = 70 + Math.random() * 220;
        x = t.tx + Math.cos(ang) * dist;
        y = t.ty + Math.sin(ang) * dist;
      }

      updated[i] = {
        x,
        y,
        tx: t.tx,
        ty: t.ty,
        vx,
        vy,
        color: t.color,
        group: t.group,
        size: t.group === 'year' ? 1.55 + Math.random() * 1.15 : t.group === 'digit' ? 1.9 + Math.random() * 1.2 : 1.15 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 3.5 + Math.random() * 6.5,
        glintSeed: Math.random(),
      };
    }

    this.particles = updated;
    if (isFinite(minX)) {
      this.bounds = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    }
  }

  showDigit(digitText, color) {
    this.mode = 'digit';
    const isMobile = this.width < 768;
    const size = Math.min(this.horizonY * 0.48, isMobile ? 165 : 220);
    const cy = this.horizonY * 0.44;
    const raw = this.sampleTargets((ctx, sw) => {
      ctx.font = `700 ${size}px "Playfair Display", Georgia, serif`;
      ctx.fillText(String(digitText), sw * 0.5, cy);
    }, color, 'digit');
    const targets = this.downsample(raw, Math.floor(this.maxParticles * 0.5));
    this.applyTargets(targets, this.particles.length ? 'morph' : 'scatter-in');
  }

  scatterCloud(palette) {
    this.mode = 'scatter';
    const cx = this.width * 0.5;
    const cy = this.horizonY * 0.44;
    const need = Math.min(this.maxParticles, Math.max(this.particles.length, Math.floor(this.maxParticles * 0.72)));
    while (this.particles.length < need) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 40,
        y: cy + (Math.random() - 0.5) * 40,
        tx: cx,
        ty: cy,
        vx: 0,
        vy: 0,
        color: palette.sparks[Math.floor(Math.random() * palette.sparks.length)],
        group: 'cloud',
        size: 1.4 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 6 + Math.random() * 6,
        glintSeed: Math.random(),
      });
    }
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const ang = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * (this.width < 768 ? 220 : 380);
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd * 0.76 - 28;
      p.color = i % 3 === 0 ? '#FFF6EF' : i % 3 === 1 ? palette.year : palette.secondary;
    }
  }

  showMessage({ wish, year, to }, palette, spawnMode = 'morph') {
    this.mode = 'message';
    const isMobile = this.width < 768;
    const maxW = this.width * (isMobile ? 0.88 : 0.76);
    const hasTo = Boolean(to && to.trim());

    // Measure & clamp fonts so text NEVER clips horizontally
    const baseWishSize = Math.min(isMobile ? 54 : 88, this.horizonY * (isMobile ? 0.14 : 0.165));
    const wishSize = this.fitFontSize(wish, `italic 700 {S}px "Playfair Display", Georgia, serif`, baseWishSize, maxW, 24);
    const baseYearSize = Math.min(isMobile ? 120 : 196, this.horizonY * (isMobile ? 0.30 : 0.36));
    const yearSize = this.fitFontSize(year, `700 {S}px "Playfair Display", Georgia, serif`, baseYearSize, maxW, 44);
    const toSize = Math.min(isMobile ? 22 : 30, this.horizonY * 0.056);

    const centerY = this.horizonY * (hasTo ? 0.45 : 0.43);
    const wishY = centerY - yearSize * 0.56;
    const yearY = centerY + wishSize * 0.42;
    const toY = wishY - wishSize * 0.82;

    const wishPts = this.sampleTargets((ctx, sw) => {
      ctx.font = `italic 700 ${wishSize}px "Playfair Display", Georgia, serif`;
      ctx.lineWidth = isMobile ? 1.8 : 1.0;
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(wish, sw * 0.5, wishY);
      ctx.fillText(wish, sw * 0.5, wishY);
    }, palette.wish, 'wish');

    const yearPts = this.sampleTargets((ctx, sw) => {
      ctx.font = `700 ${yearSize}px "Playfair Display", Georgia, serif`;
      ctx.fillText(year, sw * 0.5, yearY);
    }, palette.year, 'year');

    let toPts = [];
    if (hasTo) {
      const fittedTo = this.fitFontSize(`Para ${to}`, `600 {S}px "Space Grotesk", system-ui, sans-serif`, toSize, maxW, 14);
      toPts = this.sampleTargets((ctx, sw) => {
        ctx.font = `600 ${fittedTo}px "Space Grotesk", system-ui, sans-serif`;
        ctx.fillText(`Para ${to}`, sw * 0.5, toY);
      }, palette.dedication, 'to');
    }

    const totalBudget = this.maxParticles;
    const yearBudget = Math.floor(totalBudget * 0.54);
    const toBudget = hasTo ? Math.floor(totalBudget * 0.11) : 0;
    const wishBudget = totalBudget - yearBudget - toBudget;

    const targets = [
      ...this.downsample(wishPts, wishBudget),
      ...this.downsample(yearPts, yearBudget),
      ...this.downsample(toPts, toBudget),
    ];

    this.applyTargets(targets, spawnMode);
  }

  fitFontSize(text, template, startSize, maxWidth, minSize) {
    const ctx = this.sampleCtx;
    let size = startSize;
    while (size > minSize) {
      ctx.font = template.replace('{S}', String(Math.round(size)));
      if (ctx.measureText(text).width <= maxWidth) return Math.round(size);
      size -= 2;
    }
    return minSize;
  }

  updateColors(palette) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.group === 'wish') p.color = palette.wish;
      else if (p.group === 'year' || p.group === 'digit') p.color = palette.year;
      else if (p.group === 'to') p.color = palette.dedication;
    }
  }

  clear() {
    this.mode = 'hidden';
    this.particles = [];
  }

  update(dt, time, pointer, reducedMotion = false) {
    if (!this.particles.length) return;
    const dtFrame = dt * 60;
    const hasPointer = pointer && pointer.active && !reducedMotion;
    const repulseR = this.width < 768 ? 78 : 108;
    const repulseR2 = repulseR * repulseR;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (this.mode === 'scatter') {
        p.vx *= Math.pow(0.955, dtFrame);
        p.vy *= Math.pow(0.955, dtFrame);
        p.vy += 32 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        continue;
      }

      if (reducedMotion) {
        p.x = p.tx;
        p.y = p.ty;
        continue;
      }

      // Smooth spring attraction to target glyph coordinate
      const stiffness = this.mode === 'digit' ? 0.14 : 0.088;
      const damp = Math.pow(0.76, dtFrame);
      const ax = (p.tx - p.x) * stiffness;
      const ay = (p.ty - p.y) * stiffness;
      p.vx = (p.vx + ax) * damp;
      p.vy = (p.vy + ay) * damp;

      // Subtle living micro-breath
      p.x += p.vx + Math.sin(time * 1.4 + p.phase) * 0.06;
      p.y += p.vy + Math.cos(time * 1.2 + p.phase) * 0.05;

      // Magnetic swirl vortex repulsion when dragging/moving across letters
      if (hasPointer) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.5 && d2 < repulseR2) {
          const d = Math.sqrt(d2);
          const force = (1 - d / repulseR) * 5.8;
          const nx = dx / d;
          const ny = dy / d;
          // Push outward + slight tangential swirl for futuristic feel
          p.vx += (nx * force - ny * force * 0.55);
          p.vy += (ny * force + nx * force * 0.55);
        }
      }
    }
  }

  draw(ctx, time, parallaxX = 0, reducedMotion = false) {
    if (!this.particles.length) return;
    const isMobile = this.width < 768;
    const baseScale = isMobile ? 1.55 : 2.1;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const twinkle = reducedMotion ? 0.92 : 0.56 + 0.44 * Math.sin(time * p.twinkleSpeed + p.phase);
      const alpha = Math.min(1, twinkle * 0.92);
      const sprite = this.getGlintSprite(p.color);
      const groupMult = p.group === 'digit' ? 1.25 : p.group === 'year' ? 1.1 : 0.78;
      const drawR = p.size * baseScale * groupMult * (0.86 + twinkle * 0.28);
      const px = p.x + parallaxX * 0.9;

      // Tight halo
      ctx.globalAlpha = alpha * (isMobile ? 0.62 : 0.78);
      ctx.drawImage(sprite, px - drawR, p.y - drawR, drawR * 2, drawR * 2);

      // Sharp metallic glitter grain core for crisp stroke definition
      const dot = Math.max(1.1, p.size * (p.group === 'wish' ? 0.85 : 1.0));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = twinkle > 0.86 ? '#FFFFFF' : p.color;
      ctx.fillRect(px - dot * 0.5, p.y - dot * 0.5, dot, dot);

      // Crisp specular star cross-glint on occasional sparkling particles
      if (!reducedMotion && p.glintSeed > 0.95 && twinkle > 0.92) {
        ctx.globalAlpha = 0.94;
        ctx.fillStyle = '#FFFFFF';
        const arm = isMobile ? 3.5 : 4.5;
        ctx.fillRect(px - arm, p.y - 0.5, arm * 2, 1);
        ctx.fillRect(px - 0.5, p.y - arm, 1, arm * 2);
      }
    }

    ctx.restore();
  }

  getParticleCount() {
    return this.particles.length;
  }
}
