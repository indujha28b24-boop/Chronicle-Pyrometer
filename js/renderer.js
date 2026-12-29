import { GAME_CONFIG } from './config.js';

const ANCIENT_SYMBOLS = ['☉', '☽', '☿', '♀', '♂', '♃', '♄', '🜂', '🜁', '🜄', '🜃', '✶'];

/**
 * Handles responsive HTML5 Canvas sizing (with DPR scaling),
 * virtual coordinate letterboxing, and illuminated manuscript 2D rendering.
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

    this.resize();
    window.addEventListener('resize', this.#onResize);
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
    this.time += 0.008;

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
    this.#drawRuledLines();
    this.#drawAstrolabeAndSymbols(scene.heat);
    this.#drawParticles(scene.particles);
    this.#drawPlayer(scene.player, scene.heat);
    this.#drawGoldenBorders();

    ctx.restore();
  }

  destroy() {
    window.removeEventListener('resize', this.#onResize);
  }

  #onResize = () => {
    this.resize();
  };

  #drawParchment(heat) {
    const { ctx, worldWidth, worldHeight } = this;
    const { COLORS } = GAME_CONFIG;

    // Radial aged parchment wash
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

    // Subtle warm thermal illumination tied to pyrometer heat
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
      glow.addColorStop(0, `rgba(217, 110, 32, ${heatRatio * 0.22})`);
      glow.addColorStop(1, 'rgba(217, 110, 32, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, worldWidth, worldHeight);
    }

    // Soft aged vignette around folio edges
    const vig = ctx.createRadialGradient(
      worldWidth * 0.5,
      worldHeight * 0.5,
      worldHeight * 0.35,
      worldWidth * 0.5,
      worldHeight * 0.5,
      worldWidth * 0.62
    );
    vig.addColorStop(0, 'rgba(92, 60, 26, 0)');
    vig.addColorStop(1, 'rgba(72, 46, 20, 0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, worldWidth, worldHeight);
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

    // Double vertical margin rules like an illuminated folio
    ctx.moveTo(pad + 18.5, pad);
    ctx.lineTo(pad + 18.5, worldHeight - pad);
    ctx.moveTo(worldWidth - pad - 18.5, pad);
    ctx.lineTo(worldWidth - pad - 18.5, worldHeight - pad);

    ctx.stroke();
  }

  #drawAstrolabeAndSymbols(heat) {
    const { ctx, worldWidth, worldHeight } = this;
    const cx = worldWidth * 0.5;
    const cy = worldHeight * 0.5;
    const heatRatio = Math.max(0, Math.min(1, heat / GAME_CONFIG.MAX_HEAT));

    ctx.save();
    ctx.translate(cx, cy);

    // Concentric astrolabe rings
    ctx.strokeStyle = 'rgba(140, 100, 31, 0.26)';
    ctx.lineWidth = 1.5;
    for (const r of [90, 145, 190, 204]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Slowly rotating ancient symbols around the outer wheel
    ctx.save();
    ctx.rotate(this.time * (0.18 + heatRatio * 0.55));
    ctx.font = '600 18px "Cinzel", Georgia, serif';
    ctx.fillStyle = 'rgba(143, 36, 25, 0.36)';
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

    // Inner compass ticks
    ctx.strokeStyle = 'rgba(31, 60, 107, 0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const inner = i % 2 === 0 ? 128 : 136;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * 145, Math.sin(angle) * 145);
      ctx.stroke();
    }

    ctx.restore();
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

  #drawPlayer(player, heat) {
    const { ctx } = this;
    const { COLORS } = GAME_CONFIG;
    const heatRatio = Math.max(0, Math.min(1, heat / GAME_CONFIG.MAX_HEAT));
    const glowRadius = player.radius * (2.2 + heatRatio * 1.1);

    // Golden-ember halo
    const glow = ctx.createRadialGradient(
      player.x,
      player.y,
      player.radius * 0.35,
      player.x,
      player.y,
      glowRadius
    );
    glow.addColorStop(0, COLORS.playerGlow);
    glow.addColorStop(1, 'rgba(224, 141, 46, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(player.x, player.y, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    // Wax-seal core
    ctx.fillStyle = COLORS.playerCore;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fill();

    // Gilded rim
    ctx.strokeStyle = COLORS.playerOutline;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Small inner star motif
    ctx.fillStyle = COLORS.goldBright;
    ctx.font = '700 13px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦', player.x, player.y + 0.5);
  }

  #drawGoldenBorders() {
    const { ctx, worldWidth, worldHeight } = this;
    const { COLORS } = GAME_CONFIG;

    // Outer heavy gold leaf border
    ctx.strokeStyle = COLORS.goldDeep;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, worldWidth - 10, worldHeight - 10);

    // Bright gold inlay
    ctx.strokeStyle = COLORS.goldMid;
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, worldWidth - 24, worldHeight - 24);

    // Fine inner rubric & gold hairline
    ctx.strokeStyle = COLORS.rubric;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(20, 20, worldWidth - 40, worldHeight - 40);

    ctx.strokeStyle = COLORS.goldBright;
    ctx.lineWidth = 1;
    ctx.strokeRect(24, 24, worldWidth - 48, worldHeight - 48);

    // Ornamental corner medallions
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
