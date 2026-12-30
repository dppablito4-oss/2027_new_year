/**
 * Nocturne 2027 — Pure AMOLED Skyline & Living Clock Spire Renderer.
 * Caches silhouettes onto an offscreen canvas for 60–120fps performance.
 */

export class SkylineRenderer {
  constructor() {
    this.width = 0;
    this.height = 0;
    this.horizonY = 0;
    this.horizonId = 'citadel';
    this.palette = null;
    this.stars = [];
    this.windows = [];
    this.cache = document.createElement('canvas');
    this.cacheCtx = this.cache.getContext('2d');
    this.clock = { x: 0, y: 0, r: 22 };
    this.searchlights = [];
    this.burstGlow = 0;
    this.burstX = 0.5;
  }

  resize(width, height, horizonY, horizonId, palette, starCount = 90) {
    this.width = width;
    this.height = height;
    this.horizonY = horizonY;
    this.horizonId = horizonId;
    this.palette = palette;

    this.cache.width = Math.max(1, Math.floor(width));
    this.cache.height = Math.max(1, Math.floor(horizonY + 8));

    this.buildStars(starCount);
    this.buildScene();
  }

  setPalette(palette) {
    this.palette = palette;
    this.buildScene();
  }

  setHorizon(horizonId) {
    this.horizonId = horizonId;
    this.buildScene();
  }

  triggerFlash(normX, strength = 1) {
    this.burstX = normX;
    this.burstGlow = Math.min(1, this.burstGlow + strength * 0.65);
  }

  buildStars(count) {
    this.stars = [];
    const rng = this.seeded(20270101);
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: rng() * this.width,
        y: rng() * (this.horizonY * 0.82),
        size: rng() < 0.16 ? 1.8 : 1.1,
        baseAlpha: 0.18 + rng() * 0.52,
        phase: rng() * Math.PI * 2,
        speed: 0.8 + rng() * 1.9,
      });
    }
  }

  seeded(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  buildScene() {
    const ctx = this.cacheCtx;
    const w = this.width;
    const hy = this.horizonY;
    if (!w || !hy || !this.palette) return;

    ctx.clearRect(0, 0, this.cache.width, this.cache.height);
    this.windows = [];
    this.searchlights = [];

    if (this.horizonId === 'lima') {
      this.buildLima(ctx, w, hy);
    } else if (this.horizonId === 'orbital') {
      this.buildOrbital(ctx, w, hy);
    } else {
      this.buildCitadel(ctx, w, hy);
    }

    // Iconic razor-thin luminous waterfront promenade line across horizonY
    ctx.save();
    const promGrad = ctx.createLinearGradient(0, hy - 1, w, hy - 1);
    promGrad.addColorStop(0, 'rgba(0,0,0,0)');
    promGrad.addColorStop(0.08, this.palette.promenade);
    promGrad.addColorStop(0.5, '#FFF6EF');
    promGrad.addColorStop(0.92, this.palette.promenade);
    promGrad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = promGrad;
    ctx.fillRect(0, hy - 1.5, w, 2.2);

    // Subtle tiny promenade lamps along the boardwalk
    const lampStep = Math.max(14, Math.floor(w / 70));
    for (let x = lampStep * 0.5; x < w; x += lampStep) {
      ctx.fillStyle = 'rgba(255, 246, 239, 0.72)';
      ctx.fillRect(x, hy - 3.5, 1.5, 1.5);
    }
    ctx.restore();
  }

  buildCitadel(ctx, w, hy) {
    const rng = this.seeded(772027);
    const isMobile = w < 768;

    // Distant futuristic skyscrapers with crisp dark silhouettes and subtle lit edges
    const buildingCount = isMobile ? 22 : 42;
    const step = w / buildingCount;
    for (let i = 0; i < buildingCount; i++) {
      const bx = i * step + (rng() - 0.5) * step * 0.35;
      const bw = step * (0.72 + rng() * 0.55);
      const tallPeak = Math.abs(i / buildingCount - 0.78) < 0.12 || Math.abs(i / buildingCount - 0.32) < 0.08;
      const maxH = tallPeak ? hy * 0.31 : hy * 0.21;
      const bh = hy * 0.06 + rng() * maxH;
      const by = hy - bh;

      ctx.fillStyle = '#050507';
      ctx.fillRect(bx, by, bw, bh);

      // Subtle architectural rim light on roof
      ctx.fillStyle = 'rgba(255, 207, 104, 0.22)';
      ctx.fillRect(bx, by, bw, 1);

      // Slender spire antenna on select towers
      if (rng() < 0.28) {
        const ax = bx + bw * 0.5;
        const ah = 8 + rng() * 18;
        ctx.fillStyle = 'rgba(255, 246, 239, 0.24)';
        ctx.fillRect(ax - 0.5, by - ah, 1, ah);
        ctx.fillStyle = rng() < 0.5 ? this.palette.clockGlow : this.palette.windowCool;
        ctx.fillRect(ax - 1, by - ah - 1, 2, 2);
      }

      // Window matrices
      const cols = Math.max(2, Math.floor(bw / 6.5));
      const rows = Math.max(2, Math.floor(bh / 8.5));
      const padX = bw / (cols + 1);
      const padY = bh / (rows + 1.5);
      for (let r = 1; r <= rows; r++) {
        for (let c = 1; c <= cols; c++) {
          if (rng() < 0.58) continue;
          const wx = bx + c * padX - 1;
          const wy = by + r * padY;
          const cool = rng() < 0.22;
          const twinkle = rng() < 0.16;
          if (twinkle) {
            this.windows.push({
              x: wx,
              y: wy,
              w: 2,
              h: 2.4,
              color: cool ? this.palette.windowCool : this.palette.windowWarm,
              phase: rng() * Math.PI * 2,
            });
          } else {
            ctx.fillStyle = cool ? this.palette.windowCool : this.palette.windowWarm;
            ctx.globalAlpha = 0.22 + rng() * 0.45;
            ctx.fillRect(wx, wy, 1.8, 2.2);
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    // Neo-Clock Spire (futuristic homage to Big Ben from user's reference screenshots)
    const tx = isMobile ? w * 0.14 : w * 0.12;
    const tw = isMobile ? 34 : 46;
    const th = Math.min(hy * 0.46, isMobile ? 168 : 225);
    const ty = hy - th;

    // Tower halo base (very soft golden rim, keeps sky pure black)
    const glowGrad = ctx.createRadialGradient(tx, ty + tw * 0.72, 4, tx, ty + tw * 0.72, tw * 2.1);
    glowGrad.addColorStop(0, 'rgba(255, 207, 104, 0.26)');
    glowGrad.addColorStop(0.5, 'rgba(255, 207, 104, 0.06)');
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(tx, ty + tw * 0.72, tw * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Main shaft
    ctx.fillStyle = '#0A0908';
    ctx.fillRect(tx - tw / 2, ty + tw * 0.25, tw, th - tw * 0.25);

    // Illuminated gothic/futuristic vertical flutes
    ctx.strokeStyle = this.palette.clockGlow;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.42;
    ctx.strokeRect(tx - tw / 2 + 0.5, ty + tw * 0.25, tw - 1, th - tw * 0.25);
    for (let f = -1; f <= 1; f++) {
      const fx = tx + f * (tw * 0.24);
      ctx.beginPath();
      ctx.moveTo(fx, ty + tw * 1.48);
      ctx.lineTo(fx, hy - 4);
      ctx.stroke();
    }

    // Horizontal cornices
    ctx.globalAlpha = 0.65;
    [0.25, 1.32, 1.48].forEach((m) => {
      ctx.fillStyle = this.palette.clockGlow;
      ctx.fillRect(tx - tw / 2 - 2, ty + tw * m, tw + 4, 1.5);
    });

    // Pyramid belfry spire
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0A0908';
    ctx.beginPath();
    ctx.moveTo(tx - tw * 0.48, ty + tw * 0.26);
    ctx.lineTo(tx, ty - tw * 0.92);
    ctx.lineTo(tx + tw * 0.48, ty + tw * 0.26);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = this.palette.clockGlow;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Spire finial tip
    ctx.beginPath();
    ctx.moveTo(tx, ty - tw * 0.92);
    ctx.lineTo(tx, ty - tw * 1.28);
    ctx.stroke();
    ctx.fillStyle = '#FFF6EF';
    ctx.beginPath();
    ctx.arc(tx, ty - tw * 1.28, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Clock face coordinates (hands drawn live each frame!)
    this.clock = {
      x: tx,
      y: ty + tw * 0.78,
      r: tw * 0.34,
    };

    // Subtle futuristic sky searchlights anchors
    this.searchlights = [w * 0.28, w * 0.68, w * 0.88];
  }

  buildLima(ctx, w, hy) {
    const rng = this.seeded(512027);
    const isMobile = w < 768;

    // Costa Verde coastal cliffs silhouette
    ctx.fillStyle = '#050507';
    ctx.beginPath();
    ctx.moveTo(0, hy);
    const segments = 12;
    for (let i = 0; i <= segments; i++) {
      const px = (i / segments) * w;
      const ridge =
        i === 0 || i === segments
          ? hy * 0.14
          : hy * (0.09 + 0.09 * Math.sin((i / segments) * Math.PI * 1.25) + rng() * 0.04);
      ctx.lineTo(px, hy - ridge);
    }
    ctx.lineTo(w, hy);
    ctx.closePath();
    ctx.fill();

    // Glowing cliff edge line
    ctx.strokeStyle = this.palette.promenade;
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const px = (i / segments) * w;
      const ridge =
        i === 0 || i === segments
          ? hy * 0.14
          : hy * (0.09 + 0.09 * Math.sin((i / segments) * Math.PI * 1.25) + 0.02);
      if (i === 0) ctx.moveTo(px, hy - ridge);
      else ctx.lineTo(px, hy - ridge);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Miraflores / San Isidro sleek high-rises perched above cliff
    const count = isMobile ? 16 : 30;
    const step = w / count;
    for (let i = 0; i < count; i++) {
      const bx = i * step + rng() * step * 0.25;
      const bw = step * (0.58 + rng() * 0.42);
      const cliffBase = hy - hy * (0.08 + 0.07 * Math.sin((i / count) * Math.PI));
      const bh = hy * (0.06 + rng() * 0.17);
      const by = cliffBase - bh;
      ctx.fillStyle = '#070709';
      ctx.fillRect(bx, by, bw, hy - by);

      ctx.fillStyle = this.palette.windowCool;
      ctx.globalAlpha = 0.2;
      ctx.fillRect(bx, by, bw, 1);

      const cols = Math.max(2, Math.floor(bw / 6));
      const rows = Math.max(2, Math.floor(bh / 8));
      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rng() < 0.62) continue;
          const wx = bx + 3 + c * ((bw - 5) / cols);
          const wy = by + 4 + r * ((bh - 6) / rows);
          if (rng() < 0.2) {
            this.windows.push({
              x: wx,
              y: wy,
              w: 2,
              h: 2,
              color: rng() < 0.35 ? this.palette.windowCool : this.palette.windowWarm,
              phase: rng() * Math.PI * 2,
            });
          } else {
            ctx.fillStyle = rng() < 0.3 ? this.palette.windowCool : this.palette.windowWarm;
            ctx.globalAlpha = 0.25 + rng() * 0.4;
            ctx.fillRect(wx, wy, 1.8, 1.8);
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    // Coastal lighthouse spire (left) with live glowing clock badge disabled
    const lx = isMobile ? w * 0.16 : w * 0.14;
    const lyBase = hy - hy * 0.14;
    const lh = isMobile ? 54 : 74;
    ctx.fillStyle = '#0B0B0D';
    ctx.fillRect(lx - 5, lyBase - lh, 10, lh);
    ctx.strokeStyle = this.palette.clockGlow;
    ctx.globalAlpha = 0.65;
    ctx.strokeRect(lx - 5, lyBase - lh, 10, lh);
    ctx.fillStyle = '#FFF6EF';
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.arc(lx, lyBase - lh - 3, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    this.clock = { x: lx, y: lyBase - lh - 3, r: 0 };
    this.searchlights = [lx, w * 0.72];
  }

  buildOrbital(ctx, w, hy) {
    const isMobile = w < 768;
    const cx = w * 0.5;
    const arcR = Math.min(w * 0.44, hy * 0.68);
    const arcCy = hy + arcR * 0.58;

    // Minimalist sci-fi orbital ring arc emerging from pure black horizon
    ctx.save();
    ctx.strokeStyle = this.palette.windowCool;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, arcCy, arcR, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    ctx.strokeStyle = this.palette.promenade;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, arcCy, arcR + 10, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();

    // Monolithic minimalist spires symmetrically flanking the bay
    const spires = isMobile
      ? [0.1, 0.22, 0.78, 0.9]
      : [0.08, 0.16, 0.25, 0.75, 0.84, 0.92];
    spires.forEach((nx, i) => {
      const sx = w * nx;
      const sh = hy * (i % 2 === 0 ? 0.28 : 0.19);
      const sw = isMobile ? 16 : 22;
      ctx.fillStyle = '#060608';
      ctx.beginPath();
      ctx.moveTo(sx - sw / 2, hy);
      ctx.lineTo(sx - sw * 0.22, hy - sh);
      ctx.lineTo(sx + sw * 0.22, hy - sh * 0.92);
      ctx.lineTo(sx + sw / 2, hy);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = i % 2 === 0 ? this.palette.promenade : this.palette.windowCool;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(sx, hy);
      ctx.lineTo(sx, hy - sh - 12);
      ctx.stroke();

      ctx.fillStyle = '#FFF6EF';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(sx, hy - sh - 12, 1.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    this.clock = { x: cx, y: hy - arcR * 0.42, r: 0 };
    this.searchlights = [w * 0.25, w * 0.5, w * 0.75];
  }

  draw(ctx, time, dt, parallaxX = 0, showClockSpin = 0, reducedMotion = false) {
    // 1. Sharp twinkling micro-stars (pure #000000 sky preserved)
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      const twinkle = reducedMotion ? 1 : 0.55 + 0.45 * Math.sin(time * s.speed + s.phase);
      const alpha = s.baseAlpha * twinkle;
      const sx = s.x + parallaxX * 0.25;
      ctx.fillStyle = `rgba(255, 246, 239, ${alpha.toFixed(3)})`;
      ctx.fillRect(sx, s.y, s.size, s.size);
    }

    // 2. Subtle atmospheric searchlight beams (very low opacity, fade quickly during bursts)
    this.burstGlow = Math.max(0, this.burstGlow - dt * 1.4);
    if (this.searchlights.length && !reducedMotion) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.searchlights.length; i++) {
        const lx = this.searchlights[i] + parallaxX * 0.7;
        const sway = Math.sin(time * 0.35 + i * 2.1) * 48;
        const beamH = this.horizonY * (0.55 + this.burstGlow * 0.22);
        const alpha = 0.024 + this.burstGlow * 0.032;
        const grad = ctx.createLinearGradient(lx, this.horizonY, lx + sway, this.horizonY - beamH);
        grad.addColorStop(0, this.palette ? this.hexToRgba(this.palette.accent, alpha) : `rgba(255,207,104,${alpha})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(lx - 4, this.horizonY);
        ctx.lineTo(lx + sway - 28, this.horizonY - beamH);
        ctx.lineTo(lx + sway + 28, this.horizonY - beamH);
        ctx.lineTo(lx + 4, this.horizonY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Cached skyline silhouette
    ctx.drawImage(this.cache, parallaxX, 0);

    // 4. Twinkling windows overlay
    for (let i = 0; i < this.windows.length; i++) {
      const win = this.windows[i];
      const pulse = reducedMotion ? 0.6 : 0.25 + 0.65 * Math.sin(time * 1.4 + win.phase);
      ctx.globalAlpha = Math.max(0.12, pulse);
      ctx.fillStyle = win.color;
      ctx.fillRect(win.x + parallaxX, win.y, win.w, win.h);
    }
    ctx.globalAlpha = 1;

    // 5. Living illuminated Clock Tower dial (Citadel horizon)
    if (this.horizonId === 'citadel' && this.clock.r > 0) {
      this.drawClockDial(ctx, this.clock.x + parallaxX, this.clock.y, this.clock.r, time, showClockSpin);
    }
  }

  drawClockDial(ctx, cx, cy, r, time, spinFactor) {
    ctx.save();
    // Warm luminous face
    const face = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.15);
    face.addColorStop(0, '#FFF6EF');
    face.addColorStop(0.75, this.palette ? this.palette.clockGlow : '#FFCF68');
    face.addColorStop(1, 'rgba(255, 207, 104, 0)');
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Dark brass bezel ring
    ctx.strokeStyle = '#1B140A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Hour tick marks
    ctx.strokeStyle = '#1B140A';
    ctx.lineWidth = 1.2;
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
      ctx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
      ctx.stroke();
    }

    // Hands: dramatic sweep to 12:00 during countdown intro, real wall-clock afterward
    let minAngle;
    let hourAngle;
    if (spinFactor > 0.01) {
      // Spin toward midnight (-PI/2)
      minAngle = -Math.PI / 2 - spinFactor * Math.PI * 6;
      hourAngle = -Math.PI / 2 - spinFactor * Math.PI * 0.4;
    } else {
      const now = new Date();
      const s = now.getSeconds() + (time % 1) * 0.1;
      const m = now.getMinutes() + s / 60;
      const h = (now.getHours() % 12) + m / 60;
      minAngle = (m / 60) * Math.PI * 2 - Math.PI / 2;
      hourAngle = (h / 12) * Math.PI * 2 - Math.PI / 2;
    }

    ctx.lineCap = 'round';
    ctx.strokeStyle = '#120C04';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(hourAngle) * r * 0.52, cy + Math.sin(hourAngle) * r * 0.52);
    ctx.stroke();

    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(minAngle) * r * 0.78, cy + Math.sin(minAngle) * r * 0.78);
    ctx.stroke();

    ctx.fillStyle = '#120C04';
    ctx.beginPath();
    ctx.arc(cx, cy, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }
}
