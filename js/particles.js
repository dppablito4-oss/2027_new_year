/**
 * Nocturne 2027 — High-Performance Pyrotechnics & Wish Lantern Engine.
 * Uses pre-rendered radial glow sprites (zero shadowBlur) for pure #000000 AMOLED blacks.
 */

const BURST_TYPES = ['chrysanthemum', 'willow', 'doubleRing', 'spiral', 'palm'];

export class PyroEngine {
  constructor(maxParticles = 3200) {
    this.maxParticles = maxParticles;
    this.rockets = [];
    this.particles = [];
    this.shockwaves = [];
    this.flashes = [];
    this.lanterns = [];
    this.sprites = new Map();
    this.delayedBursts = [];
    this.chargeState = null;
  }

  setMaxParticles(n) {
    this.maxParticles = n;
  }

  getSprite(color) {
    if (this.sprites.has(color)) return this.sprites.get(color);
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const r = size / 2;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.18, color);
    g.addColorStop(0.45, this.hexToRgba(color, 0.42));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    this.sprites.set(color, c);
    return c;
  }

  hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return `rgba(255,207,104,${alpha})`;
    const n = parseInt(clean, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }

  launchRocket({ x, startY, targetY, palette, burstType = null, intensity = 1, onExplode = null }) {
    const chosen = burstType || BURST_TYPES[Math.floor(Math.random() * BURST_TYPES.length)];
    const color = palette.sparks[Math.floor(Math.random() * palette.sparks.length)];
    const dist = Math.max(80, startY - targetY);
    const gravity = 360;
    const vy = -Math.sqrt(2 * gravity * dist);
    const vx = (Math.random() - 0.5) * 42;

    this.rockets.push({
      x,
      y: startY,
      vx,
      vy,
      targetY,
      gravity,
      color,
      palette,
      burstType: chosen,
      intensity,
      trail: [],
      onExplode,
      age: 0,
    });
  }

  spawnBurst(x, y, palette, type = 'chrysanthemum', intensity = 1) {
    const room = this.maxParticles - this.particles.length;
    if (room < 20) return;

    const primary = palette.sparks[Math.floor(Math.random() * palette.sparks.length)];
    const secondary = palette.sparks[(palette.sparks.indexOf(primary) + 1) % palette.sparks.length];

    // Core flash (very brief additive glow, zero persistent wash)
    this.flashes.push({
      x,
      y,
      r: (type === 'supernova' ? 145 : 72) * intensity,
      color: primary,
      life: 0,
      maxLife: type === 'supernova' ? 0.34 : 0.2,
    });

    if (type === 'supernova' || type === 'doubleRing') {
      this.shockwaves.push({
        x,
        y,
        r: 8,
        maxR: (type === 'supernova' ? 235 : 135) * intensity,
        color: type === 'supernova' ? '#FFF6EF' : secondary,
        life: 0,
        maxLife: type === 'supernova' ? 0.72 : 0.52,
      });
    }

    if (type === 'willow') {
      const count = Math.min(room, Math.floor(110 * intensity));
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
        const speed = (65 + Math.random() * 145) * intensity;
        this.pushParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, '#FFCF68', 2.0 + Math.random() * 1.4, 2.0 + Math.random() * 0.9, 145, 0.96, 8, true);
      }
      return;
    }

    if (type === 'doubleRing') {
      const outer = Math.min(room, Math.floor(68 * intensity));
      for (let i = 0; i < outer; i++) {
        const angle = (i / outer) * Math.PI * 2;
        const speed = 175 * intensity;
        this.pushParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, primary, 2.2, 1.35 + Math.random() * 0.35, 92, 0.965, 5, false);
      }
      const inner = Math.min(this.maxParticles - this.particles.length, Math.floor(42 * intensity));
      for (let i = 0; i < inner; i++) {
        const angle = (i / inner) * Math.PI * 2 + 0.08;
        const speed = 98 * intensity;
        this.pushParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, secondary, 2.0, 1.25 + Math.random() * 0.3, 80, 0.965, 4, true);
      }
      return;
    }

    if (type === 'spiral') {
      const arms = 5;
      const perArm = Math.min(Math.floor(room / arms), Math.floor(24 * intensity));
      const baseRot = Math.random() * Math.PI * 2;
      for (let a = 0; a < arms; a++) {
        const armAngle = baseRot + (a / arms) * Math.PI * 2;
        for (let i = 0; i < perArm; i++) {
          const frac = i / Math.max(1, perArm - 1);
          const angle = armAngle + frac * 1.05;
          const speed = (65 + frac * 165) * intensity;
          const col = i % 2 === 0 ? primary : secondary;
          this.pushParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, col, 2.1, 1.15 + frac * 0.55, 85, 0.968, 5, false);
        }
      }
      return;
    }

    if (type === 'palm') {
      const fronds = Math.min(room, Math.floor(22 * intensity));
      for (let i = 0; i < fronds; i++) {
        const angle = (i / fronds) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
        const speed = (120 + Math.random() * 110) * intensity;
        this.pushParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, '#FFF6EF', 3.0, 1.4 + Math.random() * 0.45, 118, 0.955, 9, true, true);
      }
      return;
    }

    if (type === 'supernova') {
      const coreCount = Math.min(room, Math.floor(190 * intensity));
      for (let i = 0; i < coreCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (60 + Math.pow(Math.random(), 0.7) * 290) * intensity;
        const col = i % 5 === 0 ? '#FFF6EF' : palette.sparks[i % palette.sparks.length];
        this.pushParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, col, 2.4 + Math.random() * 1.6, 1.55 + Math.random() * 0.95, 110, 0.962, 7, true);
      }
      // Schedule 4 secondary precision blooms around the supernova ring
      for (let s = 0; s < 4; s++) {
        const ang = (s / 4) * Math.PI * 2 + Math.random() * 0.4;
        const dist = 75 + Math.random() * 55;
        this.delayedBursts.push({
          delay: 0.24 + s * 0.08,
          x: x + Math.cos(ang) * dist,
          y: y + Math.sin(ang) * dist * 0.78,
          palette,
          type: 'chrysanthemum',
          intensity: 0.58 * intensity,
        });
      }
      return;
    }

    // Default: classic chrysanthemum spherical burst
    const count = Math.min(room, Math.floor(125 * intensity));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const speed = (78 + Math.random() * 145) * intensity;
      const col = i % 6 === 0 ? '#FFF6EF' : (i % 3 === 0 ? secondary : primary);
      this.pushParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, col, 2.0 + Math.random() * 1.3, 1.15 + Math.random() * 0.65, 108, 0.965, 6, i % 4 === 0);
    }
  }

  pushParticle(x, y, vx, vy, color, size, maxLife, gravity, drag, maxTrail, twinkle, crackle = false) {
    if (this.particles.length >= this.maxParticles) return;
    this.particles.push({
      x,
      y,
      vx,
      vy,
      color,
      size,
      life: 0,
      maxLife,
      gravity,
      drag,
      maxTrail,
      trail: [{ x, y }],
      twinkle,
      crackle,
      phase: Math.random() * Math.PI * 2,
    });
  }

  setCharge(state) {
    this.chargeState = state;
  }

  addLantern({ id, text, createdAt, x, y, color = '#FFCF68', immediate = false }) {
    this.lanterns.push({
      id,
      text,
      createdAt,
      x,
      y,
      vx: (Math.random() - 0.5) * 14,
      vy: immediate ? -42 - Math.random() * 18 : -9 - Math.random() * 8,
      targetYNorm: 0.14 + Math.random() * 0.28,
      phase: Math.random() * Math.PI * 2,
      scale: 0.9 + Math.random() * 0.3,
      color,
      radius: 17,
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
      if (dx * dx + dy * dy <= 28 * 28) {
        return l;
      }
    }
    return null;
  }

  update(dt, width, horizonY, time) {
    // 1. Delayed secondary sub-bursts
    for (let i = this.delayedBursts.length - 1; i >= 0; i--) {
      const d = this.delayedBursts[i];
      d.delay -= dt;
      if (d.delay <= 0) {
        this.spawnBurst(d.x, d.y, d.palette, d.type, d.intensity);
        this.delayedBursts.splice(i, 1);
      }
    }

    // 2. Rockets ascending
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.age += dt;
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 10) r.trail.shift();

      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy += r.gravity * dt;

      if (r.y <= r.targetY || r.vy >= -25 || r.age > 2.2) {
        this.spawnBurst(r.x, r.y, r.palette, r.burstType, r.intensity);
        if (typeof r.onExplode === 'function') {
          r.onExplode(r.x, r.y, r.burstType, r.intensity);
        }
        this.rockets.splice(i, 1);
      }
    }

    // 3. Burst particles
    const dtFrame = dt * 60;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        if (p.crackle && this.particles.length < this.maxParticles - 12) {
          for (let k = 0; k < 5; k++) {
            const ang = Math.random() * Math.PI * 2;
            const sp = 28 + Math.random() * 54;
            this.pushParticle(p.x, p.y, Math.cos(ang) * sp, Math.sin(ang) * sp, '#FFCF68', 1.4, 0.36 + Math.random() * 0.2, 95, 0.94, 2, true, false);
          }
        }
        this.particles.splice(i, 1);
        continue;
      }

      const dPow = Math.pow(p.drag, dtFrame);
      p.vx *= dPow;
      p.vy *= dPow;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > p.maxTrail) p.trail.shift();
    }

    // 4. Shockwaves & Flashes
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life += dt;
      const t = Math.min(1, s.life / s.maxLife);
      s.r = s.maxR * (1 - Math.pow(1 - t, 3));
      if (s.life >= s.maxLife) this.shockwaves.splice(i, 1);
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life += dt;
      if (f.life >= f.maxLife) this.flashes.splice(i, 1);
    }

    // 5. Floating Wish Lanterns
    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      const targetY = horizonY * l.targetYNorm;
      const dy = targetY - l.y;
      if (Math.abs(dy) > 6 && l.y > targetY) {
        l.vy = Math.max(-52, Math.min(-10, l.vy * 0.985));
      } else {
        l.vy += (dy * 0.22 - l.vy) * dt * 2.0;
      }
      l.x += (l.vx + Math.sin(time * 0.75 + l.phase) * 9) * dt;
      l.y += l.vy * dt;

      // Soft horizontal wrapping within safe viewport margins
      const pad = 34;
      if (l.x < pad) {
        l.x = pad;
        l.vx = Math.abs(l.vx);
      } else if (l.x > width - pad) {
        l.x = width - pad;
        l.vx = -Math.abs(l.vx);
      }
      if (l.y < 64) {
        l.y = 64;
        l.vy = Math.abs(l.vy) * 0.4;
      }
    }
  }

  draw(ctx, time, parallaxX = 0) {
    // Wish lanterns drawn softly behind bright foreground bursts
    this.drawLanterns(ctx, time, parallaxX * 0.55);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Core flashes
    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      const alpha = (1 - f.life / f.maxLife) * 0.48;
      ctx.globalAlpha = Math.max(0, alpha);
      const sprite = this.getSprite(f.color);
      ctx.drawImage(sprite, f.x - f.r + parallaxX, f.y - f.r, f.r * 2, f.r * 2);
    }

    // Shockwave rings
    ctx.globalAlpha = 1;
    for (let i = 0; i < this.shockwaves.length; i++) {
      const s = this.shockwaves[i];
      const t = s.life / s.maxLife;
      const alpha = (1 - t) * 0.55;
      ctx.strokeStyle = this.hexToRgba(s.color, alpha);
      ctx.lineWidth = Math.max(0.8, 2.6 * (1 - t));
      ctx.beginPath();
      ctx.arc(s.x + parallaxX, s.y, s.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rocket streaks
    for (let i = 0; i < this.rockets.length; i++) {
      const r = this.rockets[i];
      if (r.trail.length > 1) {
        ctx.strokeStyle = 'rgba(255, 224, 150, 0.72)';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(r.trail[0].x + parallaxX, r.trail[0].y);
        for (let t = 1; t < r.trail.length; t++) {
          ctx.lineTo(r.trail[t].x + parallaxX, r.trail[t].y);
        }
        ctx.lineTo(r.x + parallaxX, r.y);
        ctx.stroke();
      }
      const sp = this.getSprite('#FFCF68');
      ctx.globalAlpha = 0.95;
      ctx.drawImage(sp, r.x - 16 + parallaxX, r.y - 16, 32, 32);
    }

    // Spark trails & additive glow sprites
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const prog = p.life / p.maxLife;
      let alpha = Math.max(0, 1 - Math.pow(prog, 1.45));
      if (p.twinkle && prog > 0.35) {
        alpha *= 0.45 + 0.55 * Math.sin(time * 26 + p.phase);
      }

      if (p.trail.length > 1) {
        ctx.globalAlpha = alpha * 0.62;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(0.7, p.size * 0.56);
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x + parallaxX, p.trail[0].y);
        for (let t = 1; t < p.trail.length; t++) {
          ctx.lineTo(p.trail[t].x + parallaxX, p.trail[t].y);
        }
        ctx.stroke();
      }

      ctx.globalAlpha = alpha;
      const sprite = this.getSprite(p.color);
      const drawR = p.size * 4.4;
      ctx.drawImage(sprite, p.x - drawR + parallaxX, p.y - drawR, drawR * 2, drawR * 2);
    }

    // Supernova Charge Nova implosion vortex at pointer/touch
    if (this.chargeState) {
      const { x, y, progress, color } = this.chargeState;
      const r = 18 + (1 - progress) * 58;
      ctx.globalAlpha = 0.4 + progress * 0.6;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5 + progress * 2.2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();

      // Inflowing orbital dots
      for (let i = 0; i < 8; i++) {
        const a = time * (4 + progress * 8) + (i / 8) * Math.PI * 2;
        const rr = r * (0.45 + 0.55 * ((i % 2) * 0.6 + 0.4));
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr;
        const sp = this.getSprite(i % 2 === 0 ? '#FFF6EF' : color);
        ctx.drawImage(sp, px - 9, py - 9, 18, 18);
      }

      const coreR = 14 + progress * 34;
      const coreSp = this.getSprite(color);
      ctx.drawImage(coreSp, x - coreR, y - coreR, coreR * 2, coreR * 2);
    }

    ctx.restore();
  }

  drawLanterns(ctx, time, parallaxX) {
    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      const lx = l.x + parallaxX;
      const ly = l.y;
      const pulse = 0.8 + 0.2 * Math.sin(time * 2.6 + l.phase);

      // Soft radial halo
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.45 * pulse;
      const sp = this.getSprite(l.color);
      ctx.drawImage(sp, lx - 28, ly - 28, 56, 56);
      ctx.restore();

      // Holographic hexagonal lantern geometry
      ctx.save();
      ctx.translate(lx, ly);
      ctx.scale(l.scale, l.scale);
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7.5, -4);
      ctx.lineTo(5.8, 7.5);
      ctx.lineTo(-5.8, 7.5);
      ctx.lineTo(-7.5, -4);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 207, 104, 0.2)';
      ctx.fill();
      ctx.strokeStyle = l.color;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Inner bright filament
      ctx.fillStyle = '#FFF6EF';
      ctx.beginPath();
      ctx.arc(0, 1, 2.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  getParticleCount() {
    return this.particles.length + this.rockets.length + this.lanterns.length;
  }
}
