/**
 * Nocturne 2027 — Wavy Water Reflection Engine.
 * Reflects both the skyline silhouettes and the 5-pass pyramid bloom canvas
 * while keeping unlit water 100% pure #000000 AMOLED black.
 */

export class WaterReflection {
  constructor() {
    this.vig = null;
    this.vigCtx = null;
    this.vigHorizonY = -1;
    this.vigHeight = -1;
  }

  draw(ctx, skyCanvas, bloomCanvas, width, height, horizonY, time, strips = 14, reducedMotion = false) {
    const waterH = height - horizonY;
    if (waterH <= 4 || !skyCanvas.width) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, width, waterH);
    ctx.clip();

    // Pure AMOLED black water base
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, horizonY, width, waterH);

    // 1. Subtle crisp mirror of skyline & promenade
    const maxMirrorH = Math.min(waterH, horizonY * 0.72);
    const step = Math.ceil(maxMirrorH / (strips * 2));
    for (let dy = 0; dy < maxMirrorH; dy += step) {
      const p = dy / maxMirrorH;
      const srcY = horizonY - 1 - dy * 1.15;
      if (srcY < 0) break;
      const wave = reducedMotion ? 0 : Math.sin(dy * 0.14 - time * 2.6) * (0.8 + p * 4.5);
      const alpha = (1 - p) * 0.34;
      if (alpha <= 0.02) break;
      ctx.globalAlpha = alpha;
      ctx.drawImage(skyCanvas, 0, Math.max(0, srcY - step), width, step + 1, wave, horizonY + dy, width, step + 0.8);
    }

    // 2. Silky optical bloom reflection from the 1/4-res fireworks pyramid buffer
    if (bloomCanvas && bloomCanvas.width && bloomCanvas.height) {
      ctx.globalCompositeOperation = 'lighter';
      const srcH = bloomCanvas.height;
      for (let i = 0; i < strips; i++) {
        const y0 = i / strips;
        const y1 = (i + 1) / strips;
        const sy0 = srcH * (1 - y1);
        const sh = srcH / strips;
        const wob = reducedMotion ? 0 : Math.sin(time * 1.65 + i * 1.7) * (1.2 + i * 0.42);
        ctx.globalAlpha = 0.65 * (1 - y0 * 0.76);
        ctx.save();
        ctx.translate(wob, horizonY + waterH * y1);
        ctx.scale(1, -1);
        ctx.drawImage(bloomCanvas, 0, sy0, bloomCanvas.width, sh, 0, 0, width, waterH / strips + 0.8);
        ctx.restore();
      }
    }

    // 3. Pure #000000 depth fade so lower water turns OLED pixels off
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (
      !this.vig ||
      this.vigCtx !== ctx ||
      this.vigHorizonY !== horizonY ||
      this.vigHeight !== height
    ) {
      const vig = ctx.createLinearGradient(0, horizonY, 0, height);
      vig.addColorStop(0, 'rgba(0,0,0,0.08)');
      vig.addColorStop(0.58, 'rgba(0,0,0,0.52)');
      vig.addColorStop(1, 'rgba(0,0,0,0.97)');
      this.vig = vig;
      this.vigCtx = ctx;
      this.vigHorizonY = horizonY;
      this.vigHeight = height;
    }
    ctx.fillStyle = this.vig;
    ctx.fillRect(0, horizonY, width, waterH);

    ctx.restore();
  }
}
