import { GAME_CONFIG } from './config.js';

/**
 * Handles responsive HTML5 Canvas sizing (with DPR scaling),
 * virtual coordinate letterboxing, and 2D rendering primitives.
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

    // Reset transform and clear full canvas
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 0, width, height);

    // Apply virtual world transform
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    // Clip to world bounds
    ctx.beginPath();
    ctx.rect(0, 0, this.worldWidth, this.worldHeight);
    ctx.clip();

    this.#drawBackground(scene.heat);
    this.#drawGrid();
    this.#drawParticles(scene.particles);
    this.#drawPlayer(scene.player, scene.heat);
    this.#drawFrameBorder();

    ctx.restore();
  }

  destroy() {
    window.removeEventListener('resize', this.#onResize);
  }

  #onResize = () => {
    this.resize();
  };

  #drawBackground(heat) {
    const { ctx, worldWidth, worldHeight } = this;
    const grad = ctx.createLinearGradient(0, 0, 0, worldHeight);
    grad.addColorStop(0, GAME_CONFIG.COLORS.bgTop);
    grad.addColorStop(1, GAME_CONFIG.COLORS.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, worldWidth, worldHeight);

    // Subtle ambient thermal glow proportional to heat
    const heatRatio = Math.max(0, Math.min(1, heat / GAME_CONFIG.MAX_HEAT));
    if (heatRatio > 0.01) {
      const glow = ctx.createRadialGradient(
        worldWidth * 0.5,
        worldHeight * 0.5,
        20,
        worldWidth * 0.5,
        worldHeight * 0.5,
        worldWidth * 0.55
      );
      glow.addColorStop(0, `rgba(255, 110, 40, ${heatRatio * 0.14})`);
      glow.addColorStop(1, 'rgba(255, 110, 40, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, worldWidth, worldHeight);
    }
  }

  #drawGrid() {
    const { ctx, worldWidth, worldHeight } = this;
    const step = 48;

    ctx.strokeStyle = GAME_CONFIG.COLORS.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = step; x < worldWidth; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, worldHeight);
    }
    for (let y = step; y < worldHeight; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(worldWidth, y + 0.5);
    }

    ctx.stroke();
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
    const heatRatio = Math.max(0, Math.min(1, heat / GAME_CONFIG.MAX_HEAT));
    const glowRadius = player.radius * (2.1 + heatRatio * 1.1);

    // Outer glow
    const glow = ctx.createRadialGradient(
      player.x,
      player.y,
      player.radius * 0.3,
      player.x,
      player.y,
      glowRadius
    );
    glow.addColorStop(0, GAME_CONFIG.COLORS.playerGlow);
    glow.addColorStop(1, 'rgba(255, 122, 51, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(player.x, player.y, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    // Core body
    ctx.fillStyle = GAME_CONFIG.COLORS.playerCore;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fill();

    // Crisp outline
    ctx.strokeStyle = GAME_CONFIG.COLORS.playerOutline;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  #drawFrameBorder() {
    const { ctx, worldWidth, worldHeight } = this;
    ctx.strokeStyle = GAME_CONFIG.COLORS.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, worldWidth - 2, worldHeight - 2);
  }
}
