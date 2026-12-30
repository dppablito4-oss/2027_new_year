/**
 * Nocturne 2027 — Dynamic Water Reflection Engine.
 * Mirrors the upper sky offscreen buffer with organic sine-wave ripples
 * while keeping unlit water 100% pure #000000 AMOLED black.
 */

export class WaterReflection {
  draw(ctx, skyCanvas, width, height, horizonY, time, stripHeight = 3, reducedMotion = false) {
    const waterH = height - horizonY;
    if (waterH <= 4 || !skyCanvas.width || !skyCanvas.height) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, width, waterH);
    ctx.clip();

    // Pure black base guarantees unlit water turns OLED pixels off
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, horizonY, width, waterH);

    // Vertically reflect slices from the upper sky canvas
    const srcMaxY = Math.min(skyCanvas.height, Math.floor(horizonY));
    const maxDrawY = Math.min(waterH, srcMaxY * 0.85);
    const step = Math.max(2, stripHeight);

    for (let dy = 0; dy < maxDrawY; dy += step) {
      const progress = dy / maxDrawY;
      const srcY = srcMaxY - 1 - dy * 1.12;
      if (srcY < 0) break;

      const wave = reducedMotion
        ? 0
        : (Math.sin(dy * 0.14 - time * 3.0) + 0.55 * Math.sin(dy * 0.27 + time * 2.15)) * (1.2 + progress * 5.8);

      const alpha = (1 - progress) * (0.42 - progress * 0.14);
      if (alpha <= 0.015) break;

      ctx.globalAlpha = alpha;
      ctx.drawImage(
        skyCanvas,
        0,
        Math.max(0, srcY - step),
        width,
        step + 1,
        wave,
        horizonY + dy,
        width,
        step + 0.8
      );
    }

    // Bottom pure-black fade vignette for seamless AMOLED depth
    ctx.globalAlpha = 1;
    const vig = ctx.createLinearGradient(0, horizonY, 0, height);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0.12)');
    vig.addColorStop(0.55, 'rgba(0, 0, 0, 0.52)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.96)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, horizonY, width, waterH);

    ctx.restore();
  }
}
