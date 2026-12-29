import { FILAMENT_COLORS, GAME_CONFIG } from './config.js';

const ANCIENT_SYMBOLS = ['☉', '☽', '☿', '♀', '♂', '♃', '♄', '🜂', '🜁', '🜄', '🜃', '✶'];

/**
 * Handles responsive HTML5 Canvas sizing (with DPR scaling),
 * virtual coordinate letterboxing, and illuminated manuscript +
 * parchment-seal pyrometer rendering.
 */
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.worldWidth = GAME_CONFIG.WORLD_WIDTH;
    this.worldHeight = GAME_CONFIG.WORLD_HEIGHT;

    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.dpr = 1;
    this.time = 0;
    this.parchmentCache = null;
    this.borderCache = null;

    this.#initStaticCaches();
    this.resize();
    window.addEventListener('resize', this.#onResize);
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(this.#onResize);
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(width * this.dpr);
    this.canvas.height = Math.floor(height * this.dpr);

    this.scale = Math.min(width / this.worldWidth, height / this.worldHeight);
    this.offsetX = (width - this.worldWidth * this.scale) * 0.5;
    this.offsetY = (height - this.worldHeight * this.scale) * 0.5;
  }

  clientToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (clientX - rect.left - this.offsetX) / this.scale;
    const y = (clientY - rect.top - this.offsetY) / this.scale;
    return {
      x: Math.max(0, Math.min(this.worldWidth, x)),
      y: Math.max(0, Math.min(this.worldHeight, y)),
    };
  }

  render(scene) {
    const { ctx } = this;
    const width = this.canvas.width / this.dpr;
    const height = this.canvas.height / this.dpr;
    const reducedMotion = Boolean(scene.reducedMotion);
    const highContrast = Boolean(scene.highContrast);
    this.time += reducedMotion ? 0.005 : 0.016;

    // Reset transform and fill desk backdrop
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = GAME_CONFIG.COLORS.deskBg;
    ctx.fillRect(0, 0, width, height);

    // Apply virtual world transform
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    // Clip to manuscript folio bounds
    ctx.beginPath();
    ctx.rect(0, 0, this.worldWidth, this.worldHeight);
    ctx.clip();

    this.#drawParchment(scene.heat);
    if ((scene.level ?? 2) >= 2) {
      this.#drawSplitLanes();
    }
    this.#drawMarginalia(scene.inkClarity ?? 100, scene.level ?? 2, scene.tutorialProgress ?? 0, highContrast);
    this.#drawAstrolabeAndSymbols(scene.heat);
    this.#drawFilaments(scene.zones);
    this.#drawCentralPyrometer(scene.heat, scene.zones);
    this.#drawKilnZones(
      scene.zones,
      scene.hoveredZoneIndex,
      scene.selectedZoneIndex,
      scene.inkClarity ?? 100,
      reducedMotion,
      highContrast
    );
    this.#drawRings(scene.rings);
    this.#drawWater(scene.waterLevel ?? 0, scene.bubbles ?? []);
    this.#drawParticles(scene.particles);
    if ((scene.level ?? 2) >= 2) {
      this.#drawInkIndicator(scene.inkClarity ?? 100);
      this.#drawWaterIndicator(scene.waterLevel ?? 0, scene.waterSurgeTimer ?? 10);
    }
    this.#drawDangerVignette(scene.zones, scene.heat, reducedMotion);
    this.#drawChamberBanner(scene.bannerText, scene.bannerAlpha ?? 0);
    this.#drawGoldenBorders();

    ctx.restore();
  }

  #initStaticCaches() {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return;
    }

    // Offscreen parchment + vignette + ruled lines cache (drawn once)
    const pCanvas = document.createElement('canvas');
    pCanvas.width = this.worldWidth;
    pCanvas.height = this.worldHeight;
    const pCtx = pCanvas.getContext('2d');
    if (pCtx) {
      const { worldWidth, worldHeight } = this;
      const { COLORS } = GAME_CONFIG;

      const grad = pCtx.createRadialGradient(
        worldWidth * 0.5,
        worldHeight * 0.48,
        40,
        worldWidth * 0.5,
        worldHeight * 0.5,
        worldWidth * 0.65
      );
      grad.addColorStop(0, COLORS.parchmentLight);
      grad.addColorStop(0.55, COLORS.parchmentMid);
      grad.addColorStop(1, COLORS.parchmentEdge);
      pCtx.fillStyle = grad;
      pCtx.fillRect(0, 0, worldWidth, worldHeight);

      const vig = pCtx.createRadialGradient(
        worldWidth * 0.5,
        worldHeight * 0.5,
        worldHeight * 0.35,
        worldWidth * 0.5,
        worldHeight * 0.5,
        worldWidth * 0.62
      );
      vig.addColorStop(0, 'rgba(92, 60, 26, 0)');
      vig.addColorStop(1, 'rgba(72, 46, 20, 0.28)');
      pCtx.fillStyle = vig;
      pCtx.fillRect(0, 0, worldWidth, worldHeight);

      const pad = 34;
      const step = 36;
      pCtx.strokeStyle = COLORS.inkFaint;
      pCtx.lineWidth = 1;
      pCtx.beginPath();
      for (let y = pad + step; y < worldHeight - pad; y += step) {
        pCtx.moveTo(pad, y + 0.5);
        pCtx.lineTo(worldWidth - pad, y + 0.5);
      }
      pCtx.moveTo(pad + 18.5, pad);
      pCtx.lineTo(pad + 18.5, worldHeight - pad);
      pCtx.moveTo(worldWidth - pad - 18.5, pad);
      pCtx.lineTo(worldWidth - pad - 18.5, worldHeight - pad);
      pCtx.stroke();

      this.parchmentCache = pCanvas;
    }

    // Offscreen golden border & corner medallions cache (drawn once)
    const bCanvas = document.createElement('canvas');
    bCanvas.width = this.worldWidth;
    bCanvas.height = this.worldHeight;
    const bCtx = bCanvas.getContext('2d');
    if (bCtx) {
      const { worldWidth, worldHeight } = this;
      const { COLORS } = GAME_CONFIG;

      bCtx.strokeStyle = COLORS.goldDeep;
      bCtx.lineWidth = 10;
      bCtx.strokeRect(5, 5, worldWidth - 10, worldHeight - 10);

      bCtx.strokeStyle = COLORS.goldMid;
      bCtx.lineWidth = 4;
      bCtx.strokeRect(12, 12, worldWidth - 24, worldHeight - 24);

      bCtx.strokeStyle = COLORS.rubric;
      bCtx.lineWidth = 1.5;
      bCtx.strokeRect(20, 20, worldWidth - 40, worldHeight - 40);

      bCtx.strokeStyle = COLORS.goldBright;
      bCtx.lineWidth = 1;
      bCtx.strokeRect(24, 24, worldWidth - 48, worldHeight - 48);

      const corners = [
        [24, 24],
        [worldWidth - 24, 24],
        [24, worldHeight - 24],
        [worldWidth - 24, worldHeight - 24],
      ];
      for (const [x, y] of corners) {
        bCtx.fillStyle = COLORS.lapis;
        bCtx.beginPath();
        bCtx.arc(x, y, 11, 0, Math.PI * 2);
        bCtx.fill();

        bCtx.strokeStyle = COLORS.goldBright;
        bCtx.lineWidth = 2;
        bCtx.stroke();

        bCtx.fillStyle = COLORS.goldBright;
        bCtx.font = '700 12px "Cinzel", Georgia, serif';
        bCtx.textAlign = 'center';
        bCtx.textBaseline = 'middle';
        bCtx.fillText('✦', x, y + 0.5);
      }

      this.borderCache = bCanvas;
    }
  }

  destroy() {
    window.removeEventListener('resize', this.#onResize);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }

  #onResize = () => {
    this.resize();
  };

  #drawParchment(heat) {
    const { ctx, worldWidth, worldHeight } = this;

    if (this.parchmentCache) {
      ctx.drawImage(this.parchmentCache, 0, 0);
    } else {
      const { COLORS } = GAME_CONFIG;
      const grad = ctx.createRadialGradient(
        worldWidth * 0.5,
        worldHeight * 0.48,
        40,
        worldWidth * 0.5,
        worldHeight * 0.5,
        worldWidth * 0.65
      );
      grad.addColorStop(0, COLORS.parchmentLight);
      grad.addColorStop(0.55, COLORS.parchmentMid);
      grad.addColorStop(1, COLORS.parchmentEdge);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, worldWidth, worldHeight);
      this.#drawRuledLines();
    }

    const heatRatio = Math.max(0, Math.min(1, heat / GAME_CONFIG.MAX_HEAT));
    if (heatRatio > 0.01) {
      const glow = ctx.createRadialGradient(
        worldWidth * 0.5,
        worldHeight * 0.5,
        24,
        worldWidth * 0.5,
        worldHeight * 0.5,
        worldWidth * 0.52
      );
      glow.addColorStop(0, `rgba(217, 110, 32, ${heatRatio * 0.24})`);
      glow.addColorStop(1, 'rgba(217, 110, 32, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, worldWidth, worldHeight);
    }
  }

  #drawRuledLines() {
    const { ctx, worldWidth, worldHeight } = this;
    const pad = 34;
    const step = 36;

    ctx.strokeStyle = GAME_CONFIG.COLORS.inkFaint;
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let y = pad + step; y < worldHeight - pad; y += step) {
      ctx.moveTo(pad, y + 0.5);
      ctx.lineTo(worldWidth - pad, y + 0.5);
    }

    ctx.moveTo(pad + 18.5, pad);
    ctx.lineTo(pad + 18.5, worldHeight - pad);
    ctx.moveTo(worldWidth - pad - 18.5, pad);
    ctx.lineTo(worldWidth - pad - 18.5, worldHeight - pad);

    ctx.stroke();
  }

  #drawSplitLanes() {
    const { ctx, worldHeight } = this;
    ctx.save();
    ctx.strokeStyle = 'rgba(140, 100, 31, 0.34)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    for (const laneX of [345, 615]) {
      ctx.beginPath();
      ctx.moveTo(laneX + 0.5, 86);
      ctx.lineTo(laneX + 0.5, worldHeight - 44);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  #drawAstrolabeAndSymbols(heat) {
    const { ctx } = this;
    const cx = GAME_CONFIG.CENTER_X;
    const cy = GAME_CONFIG.CENTER_Y;
    const heatRatio = Math.max(0, Math.min(1, heat / GAME_CONFIG.MAX_HEAT));

    ctx.save();
    ctx.translate(cx, cy);

    ctx.strokeStyle = 'rgba(140, 100, 31, 0.24)';
    ctx.lineWidth = 1.5;
    for (const r of [90, 145, 190, 204]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.rotate(this.time * (0.08 + heatRatio * 0.25));
    ctx.font = '600 18px "Cinzel", Georgia, serif';
    ctx.fillStyle = 'rgba(143, 36, 25, 0.3)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const count = ANCIENT_SYMBOLS.length;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const sx = Math.cos(angle) * 168;
      const sy = Math.sin(angle) * 168;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(angle + Math.PI * 0.5);
      ctx.fillText(ANCIENT_SYMBOLS[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();

    ctx.restore();
  }

  #drawFilaments(zones) {
    const { ctx } = this;
    const cx = GAME_CONFIG.CENTER_X;
    const cy = GAME_CONFIG.CENTER_Y;

    for (const zone of zones) {
      const color = FILAMENT_COLORS[zone.currentIndex];
      const aligned = zone.currentIndex === zone.targetIndex;
      const flicker = aligned ? 1 : 0.6 + Math.sin(this.time * 18 + zone.index) * 0.35;

      // Filament between center pyrometer and zone dial
      ctx.save();
      ctx.strokeStyle = color.glow;
      ctx.lineWidth = aligned ? 14 : 10;
      ctx.lineCap = 'round';
      ctx.globalAlpha = flicker;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(zone.x, zone.y);
      ctx.stroke();

      ctx.strokeStyle = color.hex;
      ctx.lineWidth = aligned ? 5.5 : 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(zone.x, zone.y);
      ctx.stroke();

      // Vertical filament from zone dial to its target seal
      ctx.strokeStyle = color.hex;
      ctx.lineWidth = 3;
      ctx.setLineDash(aligned ? [] : [8, 6]);
      ctx.beginPath();
      ctx.moveTo(zone.x, zone.y);
      ctx.lineTo(zone.sealX, zone.sealY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  #drawCentralPyrometer(heat, zones) {
    const { ctx } = this;
    const { COLORS } = GAME_CONFIG;
    const cx = GAME_CONFIG.CENTER_X;
    const cy = GAME_CONFIG.CENTER_Y;
    const heatRatio = Math.max(0, Math.min(1, heat / GAME_CONFIG.MAX_HEAT));
    const allAligned = zones.every((z) => z.currentIndex === z.targetIndex);

    // Outer brass/gold ring
    ctx.save();
    ctx.fillStyle = '#3a2717';
    ctx.beginPath();
    ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = allAligned ? COLORS.goldBright : COLORS.goldMid;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Heat arc gauge
    ctx.strokeStyle = heatRatio > 0.75 ? COLORS.rubric : COLORS.goldBright;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, 41, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * heatRatio);
    ctx.stroke();

    // Center readout
    ctx.fillStyle = COLORS.parchmentLight;
    ctx.font = '700 22px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(heat)}°`, cx, cy - 4);

    ctx.fillStyle = allAligned ? COLORS.goldBright : 'rgba(246, 235, 209, 0.7)';
    ctx.font = '600 9px "Cinzel", Georgia, serif';
    ctx.fillText(allAligned ? 'ALIGNED' : 'PYROMETER', cx, cy + 16);
    ctx.restore();
  }

  #drawKilnZones(
    zones,
    hoveredZoneIndex,
    selectedZoneIndex,
    inkClarity = 100,
    reducedMotion = false,
    highContrast = false
  ) {
    const { ctx } = this;
    const { COLORS } = GAME_CONFIG;
    const minAlpha = highContrast ? 0.55 : 0.14;
    const inkAlpha = Math.max(minAlpha, Math.min(1, inkClarity / 100));

    for (const zone of zones) {
      const targetColor = FILAMENT_COLORS[zone.targetIndex];
      const currentColor = FILAMENT_COLORS[zone.currentIndex];
      const aligned = zone.currentIndex === zone.targetIndex;
      const isHovered = zone.index === hoveredZoneIndex;
      const isSelected = zone.index === selectedZoneIndex;

      // Target Parchment Seal
      ctx.save();
      ctx.fillStyle = targetColor.hex;
      ctx.beginPath();
      ctx.arc(zone.sealX, zone.sealY, GAME_CONFIG.SEAL_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = aligned ? COLORS.goldBright : COLORS.goldMid;
      ctx.lineWidth = aligned ? 4 : 2.5;
      ctx.stroke();

      ctx.fillStyle = COLORS.parchmentLight;
      ctx.globalAlpha = inkAlpha;
      ctx.font = '700 10px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TARGET', zone.sealX, zone.sealY - 8);
      ctx.font = '700 12px "Cinzel", Georgia, serif';
      ctx.fillText(targetColor.name.toUpperCase(), zone.sealX, zone.sealY + 8);
      ctx.globalAlpha = 1;
      ctx.restore();

      // Interactive Filament Control Dial (with shake on danger/melting)
      ctx.save();
      const shakeMag = reducedMotion ? 0 : zone.melting ? 3.5 : zone.warning ? 1.5 : 0;
      const shakeX = shakeMag ? Math.sin(this.time * 48 + zone.index) * shakeMag : 0;
      const shakeY = shakeMag ? Math.cos(this.time * 52 + zone.index) * shakeMag : 0;
      ctx.translate(shakeX, shakeY);

      const baseRadius = isHovered ? GAME_CONFIG.NODE_RADIUS + 4 : GAME_CONFIG.NODE_RADIUS;
      const radius = baseRadius * (zone.pulseScale || 1);

      // Pulsing danger/melting warning halo
      if (zone.warning || zone.melting) {
        const pulse = 0.45 + 0.4 * Math.sin(this.time * (zone.melting ? 16 : 8));
        ctx.strokeStyle = `rgba(217, 46, 36, ${pulse})`;
        ctx.lineWidth = zone.melting ? 6 : 3.5;
        ctx.beginPath();
        ctx.arc(zone.x, zone.y, radius + 16, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(184, 41, 36, ${Math.min(1, pulse + 0.2)})`;
        ctx.font = '700 11px "Cinzel", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(
          zone.melting ? '⚠ MELTING!' : '⚠ DANGER',
          zone.x,
          zone.y - radius - 14
        );
      }

      // Orbiting selection reticle for keyboard/active zone
      if (isSelected) {
        ctx.save();
        ctx.translate(zone.x, zone.y);
        ctx.rotate(this.time * 0.9);
        ctx.strokeStyle = COLORS.goldBright;
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, radius + 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      if (isHovered || isSelected || aligned) {
        const glow = ctx.createRadialGradient(
          zone.x,
          zone.y,
          radius * 0.4,
          zone.x,
          zone.y,
          radius * 1.48
        );
        glow.addColorStop(0, aligned ? 'rgba(244, 210, 122, 0.5)' : currentColor.glow);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(zone.x, zone.y, radius * 1.48, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rotating color wheel ticks around dial rim
      ctx.save();
      ctx.translate(zone.x, zone.y);
      ctx.rotate(zone.rotationAngle || 0);
      for (let c = 0; c < FILAMENT_COLORS.length; c++) {
        const a = (c / FILAMENT_COLORS.length) * Math.PI * 2 - Math.PI * 0.5;
        ctx.fillStyle = FILAMENT_COLORS[c].hex;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (radius + 2), Math.sin(a) * (radius + 2), 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.parchmentLight;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = currentColor.hex;
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = aligned ? COLORS.goldBright : COLORS.parchmentLight;
      ctx.lineWidth = aligned ? 4 : 2.5;
      ctx.stroke();

      // Inner emblem and key hint (or SUBMERGED lock indicator)
      ctx.fillStyle = zone.submerged ? 'rgba(218, 240, 255, 0.72)' : COLORS.parchmentLight;
      ctx.font = '700 11px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(zone.label.toUpperCase(), zone.x, zone.y - 12);
      ctx.font = '700 12px "Cinzel", Georgia, serif';
      ctx.fillText(
        zone.submerged ? 'LOCKED' : currentColor.name.toUpperCase(),
        zone.x,
        zone.y + 4
      );
      ctx.font = '600 9px "Cinzel", Georgia, serif';
      ctx.fillStyle = zone.submerged ? 'rgba(180, 224, 250, 0.9)' : 'rgba(246, 235, 209, 0.85)';
      ctx.fillText(zone.submerged ? 'SUBMERGED' : `[${zone.key}]`, zone.x, zone.y + 20);
      ctx.restore();

      // Individual zone temperature bar & target range badge
      this.#drawZoneTemperature(zone);
    }
  }

  #drawZoneTemperature(zone) {
    const { ctx } = this;
    const { COLORS, ZONE_TEMP_MIN, ZONE_TEMP_MAX } = GAME_CONFIG;
    const rangeSpan = ZONE_TEMP_MAX - ZONE_TEMP_MIN;

    const barW = 104;
    const barH = 10;
    const bx = zone.x - barW * 0.5;
    const by = zone.y + GAME_CONFIG.NODE_RADIUS + 20;

    ctx.save();
    // Track background
    ctx.fillStyle = 'rgba(58, 39, 23, 0.88)';
    ctx.fillRect(bx, by, barW, barH);

    // Target safe range band in gold
    const minRatio = Math.max(0, Math.min(1, (zone.targetMin - ZONE_TEMP_MIN) / rangeSpan));
    const maxRatio = Math.max(0, Math.min(1, (zone.targetMax - ZONE_TEMP_MIN) / rangeSpan));
    ctx.fillStyle = 'rgba(244, 210, 122, 0.45)';
    ctx.fillRect(bx + barW * minRatio, by, barW * (maxRatio - minRatio), barH);

    // Core melting limit marker (crimson vertical cap)
    const meltRatio = Math.max(0, Math.min(1, (zone.maxTemp - ZONE_TEMP_MIN) / rangeSpan));
    const meltX = bx + barW * meltRatio;
    ctx.fillStyle = '#c82319';
    ctx.fillRect(meltX - 1.5, by - 4, 3, barH + 8);

    // Current temperature marker
    const curRatio = Math.max(0, Math.min(1, (zone.temp - ZONE_TEMP_MIN) / rangeSpan));
    const markerX = bx + barW * curRatio;
    ctx.fillStyle = zone.melting ? '#ff3b30' : zone.inRange ? '#4fb286' : '#d9412f';
    ctx.fillRect(markerX - 2.5, by - 3, 5, barH + 6);

    // Gilded frame
    ctx.strokeStyle = COLORS.goldMid;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(bx, by, barW, barH);

    // Numeric readout + target range + core integrity
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '700 12px "Cinzel", Georgia, serif';
    ctx.fillStyle = zone.melting ? '#ff3b30' : zone.inRange ? COLORS.inkDark : COLORS.rubric;
    ctx.fillText(
      `${Math.round(zone.temp)}°C`,
      zone.x,
      by + barH + 5
    );
    ctx.font = '600 9px "Cinzel", Georgia, serif';
    ctx.fillStyle = 'rgba(92, 67, 44, 0.85)';
    ctx.fillText(
      `TARGET ${zone.targetMin}°–${zone.targetMax}° • MAX ${zone.maxTemp}°`,
      zone.x,
      by + barH + 20
    );
    ctx.fillStyle = zone.integrity < 50 ? COLORS.rubric : 'rgba(92, 67, 44, 0.9)';
    ctx.fillText(
      `CORE ${Math.round(zone.integrity)}%`,
      zone.x,
      by + barH + 32
    );
    ctx.restore();
  }

  #drawWater(waterLevel, bubbles) {
    if (waterLevel <= 0.5) return;

    const { ctx, worldWidth, worldHeight } = this;
    const { WATER_TOP_Y, WATER_BOTTOM_Y } = GAME_CONFIG;
    const waterY = WATER_BOTTOM_Y - (waterLevel / 100) * (WATER_BOTTOM_Y - WATER_TOP_Y);

    ctx.save();
    // Back translucent wave layer
    ctx.beginPath();
    ctx.moveTo(0, worldHeight);
    for (let x = 0; x <= worldWidth; x += 24) {
      const y = waterY - 4 + Math.sin(x * 0.016 + this.time * 2.1) * 5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(worldWidth, worldHeight);
    ctx.closePath();
    ctx.fillStyle = 'rgba(26, 74, 118, 0.28)';
    ctx.fill();

    // Front deep lapis water volume (single trig sample pass reused for crest stroke)
    const crest = [];
    ctx.beginPath();
    ctx.moveTo(0, worldHeight);
    for (let x = 0; x <= worldWidth; x += 20) {
      const y = waterY + Math.sin(x * 0.02 + this.time * 3.0) * 6;
      crest.push([x, y]);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(worldWidth, worldHeight);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, waterY, 0, worldHeight);
    grad.addColorStop(0, 'rgba(42, 118, 168, 0.42)');
    grad.addColorStop(0.55, 'rgba(22, 62, 108, 0.56)');
    grad.addColorStop(1, 'rgba(12, 34, 62, 0.72)');
    ctx.fillStyle = grad;
    ctx.fill();

    // Shimmering foam crest
    ctx.beginPath();
    for (let i = 0; i < crest.length; i++) {
      const [x, y] = crest[i];
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(218, 240, 255, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Rising bubbles
    ctx.strokeStyle = 'rgba(225, 245, 255, 0.65)';
    ctx.fillStyle = 'rgba(225, 245, 255, 0.22)';
    ctx.lineWidth = 1;
    for (const b of bubbles) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  #drawMarginalia(inkClarity, level = 2, tutorialProgress = 0, highContrast = false) {
    const { ctx, worldWidth } = this;
    const { COLORS, INK_LOW_THRESHOLD } = GAME_CONFIG;
    const minAlpha = highContrast ? 0.55 : 0.1;
    const alpha = Math.max(minAlpha, Math.min(1, inkClarity / 100));

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (level === 1) {
      ctx.fillStyle = COLORS.lapis;
      ctx.font = '700 12px "Cinzel", Georgia, serif';
      ctx.fillText(
        'LEVEL I  •  TUTORIAL: CLICK THE DIAL OR PRESS [1] TO MATCH THE TARGET SEAL',
        worldWidth * 0.5,
        48
      );
      ctx.fillStyle = COLORS.rubric;
      ctx.font = '700 10px "Cinzel", Georgia, serif';
      ctx.fillText(
        `OBJECTIVE: KEEP KILN I ALIGNED TO ADVANCE  (${Math.round(tutorialProgress)}%)`,
        worldWidth * 0.5,
        66
      );
      ctx.restore();
      return;
    }

    // Top illuminated manuscript rubric instruction
    ctx.globalAlpha = alpha;
    ctx.fillStyle = COLORS.rubric;
    ctx.font = '700 11px "Cinzel", Georgia, serif';
    ctx.fillText(
      level === 4
        ? 'FINAL CHAMBER  •  GRAND PYROMETER  •  [1–3 / CLICK] ROTATE  •  [R] RE-INK'
        : level === 3
          ? 'LEVEL III  •  MASTER TRIAL  •  [1–3 / CLICK] ROTATE  •  [R] RE-INK'
          : 'LEVEL II  •  SPLIT LANES  •  [1–3 / CLICK] ROTATE  •  [R] RE-INK',
      worldWidth * 0.5,
      50
    );
    ctx.globalAlpha = 1;

    // Warning prompt when ink is fading low
    if (inkClarity < INK_LOW_THRESHOLD) {
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 8);
      ctx.fillStyle = `rgba(143, 36, 25, ${pulse})`;
      ctx.font = '700 10px "Cinzel", Georgia, serif';
      ctx.fillText('⚠ INK FADING — PRESS [R] TO RE-INK', worldWidth * 0.5, 68);
    }
    ctx.restore();
  }

  #drawInkIndicator(inkClarity) {
    const { ctx } = this;
    const { COLORS, INK_LOW_THRESHOLD } = GAME_CONFIG;
    const x = 42;
    const y = 175;
    const w = 14;
    const h = 190;
    const fillH = Math.max(0, Math.min(1, inkClarity / 100)) * h;

    ctx.save();
    ctx.fillStyle = 'rgba(38, 26, 16, 0.85)';
    ctx.fillRect(x, y, w, h);

    const grad = ctx.createLinearGradient(x, y + h - fillH, x, y + h);
    grad.addColorStop(0, inkClarity < INK_LOW_THRESHOLD ? '#c84b31' : '#5c432c');
    grad.addColorStop(1, '#22150b');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y + h - fillH, w, fillH);

    ctx.strokeStyle = COLORS.goldMid;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = COLORS.inkDark;
    ctx.font = '700 9px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('INK', x + w * 0.5, y - 5);
    ctx.textBaseline = 'top';
    ctx.fillStyle = inkClarity < INK_LOW_THRESHOLD ? COLORS.rubric : COLORS.inkDark;
    ctx.fillText(`${Math.round(inkClarity)}%`, x + w * 0.5, y + h + 5);
    ctx.font = '600 8px "Cinzel", Georgia, serif';
    ctx.fillStyle = 'rgba(92, 67, 44, 0.9)';
    ctx.fillText('[R] INK', x + w * 0.5, y + h + 17);
    ctx.restore();
  }

  #drawWaterIndicator(waterLevel, waterSurgeTimer = 10) {
    const { ctx, worldWidth } = this;
    const { COLORS } = GAME_CONFIG;
    const x = worldWidth - 56;
    const y = 175;
    const w = 14;
    const h = 190;
    const fillH = Math.max(0, Math.min(1, waterLevel / 100)) * h;

    ctx.save();
    ctx.fillStyle = 'rgba(38, 26, 16, 0.85)';
    ctx.fillRect(x, y, w, h);

    const grad = ctx.createLinearGradient(x, y + h - fillH, x, y + h);
    grad.addColorStop(0, '#5fb2e0');
    grad.addColorStop(1, '#1b4f85');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y + h - fillH, w, fillH);

    ctx.strokeStyle = COLORS.goldMid;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    // Label + surge countdown
    ctx.fillStyle = COLORS.inkDark;
    ctx.font = '700 9px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('WATER', x + w * 0.5, y - 5);
    ctx.textBaseline = 'top';
    ctx.fillStyle = waterLevel >= 70 ? COLORS.rubric : COLORS.lapis;
    ctx.fillText(`${Math.round(waterLevel)}%`, x + w * 0.5, y + h + 5);
    ctx.font = '600 8px "Cinzel", Georgia, serif';
    ctx.fillStyle = waterSurgeTimer <= 3 ? COLORS.rubric : 'rgba(92, 67, 44, 0.9)';
    ctx.fillText(`SURGE ${Math.ceil(waterSurgeTimer)}s`, x + w * 0.5, y + h + 17);
    ctx.restore();
  }

  #drawDangerVignette(zones, heat, reducedMotion = false) {
    const anyMelting = zones.some((z) => z.melting);
    const anyWarning = zones.some((z) => z.warning);
    const highHeat = heat >= 78;
    if (!anyMelting && !anyWarning && !highHeat) return;

    const { ctx, worldWidth, worldHeight } = this;
    const pulse = reducedMotion ? 0.45 : 0.5 + 0.5 * Math.sin(this.time * (anyMelting ? 12 : 6));
    const strength = anyMelting ? 0.28 + pulse * 0.16 : 0.12 + pulse * 0.08;

    const grad = ctx.createRadialGradient(
      worldWidth * 0.5,
      worldHeight * 0.5,
      worldHeight * 0.3,
      worldWidth * 0.5,
      worldHeight * 0.5,
      worldWidth * 0.62
    );
    grad.addColorStop(0, 'rgba(184, 41, 36, 0)');
    grad.addColorStop(1, `rgba(184, 41, 36, ${strength})`);
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, worldWidth, worldHeight);
    ctx.restore();
  }

  #drawRings(rings) {
    const { ctx } = this;
    for (const r of rings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3 * alpha + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  #drawParticles(particles) {
    const { ctx } = this;
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  #drawChamberBanner(text, alpha) {
    if (!text || alpha <= 0.02) return;
    const { ctx, worldWidth } = this;
    const { COLORS } = GAME_CONFIG;
    const bannerW = 390;
    const bannerH = 44;
    const x = (worldWidth - bannerW) * 0.5;
    const y = 176;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = 'rgba(246, 235, 209, 0.94)';
    ctx.fillRect(x, y, bannerW, bannerH);
    ctx.strokeStyle = COLORS.goldMid;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, bannerW, bannerH);
    ctx.strokeStyle = COLORS.rubric;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 4, y + 4, bannerW - 8, bannerH - 8);

    ctx.fillStyle = COLORS.rubric;
    ctx.font = '700 14px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`✦  ${text.toUpperCase()}  ✦`, worldWidth * 0.5, y + bannerH * 0.5 + 1);
    ctx.restore();
  }

  #drawGoldenBorders() {
    if (this.borderCache) {
      this.ctx.drawImage(this.borderCache, 0, 0);
      return;
    }

    const { ctx, worldWidth, worldHeight } = this;
    const { COLORS } = GAME_CONFIG;

    ctx.strokeStyle = COLORS.goldDeep;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, worldWidth - 10, worldHeight - 10);

    ctx.strokeStyle = COLORS.goldMid;
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, worldWidth - 24, worldHeight - 24);

    ctx.strokeStyle = COLORS.rubric;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(20, 20, worldWidth - 40, worldHeight - 40);

    ctx.strokeStyle = COLORS.goldBright;
    ctx.lineWidth = 1;
    ctx.strokeRect(24, 24, worldWidth - 48, worldHeight - 48);

    const corners = [
      [24, 24],
      [worldWidth - 24, 24],
      [24, worldHeight - 24],
      [worldWidth - 24, worldHeight - 24],
    ];
    for (const [x, y] of corners) {
      ctx.fillStyle = COLORS.lapis;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = COLORS.goldBright;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = COLORS.goldBright;
      ctx.font = '700 12px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦', x, y + 0.5);
    }
  }
}
