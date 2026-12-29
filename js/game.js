import { GAME_CONFIG, GAME_STATES } from './config.js';
import { GameStateManager } from './state.js';
import { InputManager } from './input.js';
import { Renderer } from './renderer.js';

/**
 * Core game engine orchestrating initialization, the requestAnimationFrame
 * loop, entity updates, rendering, and state transitions.
 */
export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.stateManager = new GameStateManager();
    this.renderer = new Renderer(canvas);
    this.input = new InputManager(canvas, this.renderer);

    this.rafId = null;
    this.lastTimestamp = 0;

    this.player = this.#createInitialPlayer();
    this.particles = [];
  }

  init() {
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.#loop);
  }

  startGame() {
    this.player = this.#createInitialPlayer();
    this.particles = [];
    this.stateManager.resetRun();
    this.stateManager.setState(GAME_STATES.PLAYING);
  }

  togglePause() {
    if (this.stateManager.state === GAME_STATES.PLAYING) {
      this.stateManager.setState(GAME_STATES.PAUSED);
    } else if (this.stateManager.state === GAME_STATES.PAUSED) {
      this.stateManager.setState(GAME_STATES.PLAYING);
    }
  }

  returnToMenu() {
    this.player = this.#createInitialPlayer();
    this.particles = [];
    this.stateManager.resetRun();
    this.stateManager.setState(GAME_STATES.MENU);
  }

  triggerGameOver() {
    this.stateManager.setState(GAME_STATES.GAME_OVER);
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.destroy();
    this.renderer.destroy();
  }

  #createInitialPlayer() {
    return {
      x: GAME_CONFIG.WORLD_WIDTH * 0.5,
      y: GAME_CONFIG.WORLD_HEIGHT * 0.5,
      radius: GAME_CONFIG.PLAYER_RADIUS,
      speed: GAME_CONFIG.PLAYER_SPEED,
    };
  }

  #loop = (timestamp) => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), GAME_CONFIG.MAX_DELTA_TIME);

    this.#handleGlobalShortcuts();

    if (this.stateManager.state === GAME_STATES.PLAYING) {
      this.#update(dt);
    } else {
      // Gentle ambient particle updates while on menu/pause/game-over
      this.#updateParticles(dt * 0.5);
    }

    this.renderer.render({
      player: this.player,
      particles: this.particles,
      heat: this.stateManager.heat,
    });

    this.input.endFrame();
    this.rafId = requestAnimationFrame(this.#loop);
  };

  #handleGlobalShortcuts() {
    if (
      this.input.consumeJustPressed('KeyP') ||
      this.input.consumeJustPressed('Escape')
    ) {
      this.togglePause();
    }
  }

  #update(dt) {
    this.stateManager.addTime(dt);

    // Move player via keyboard
    const move = this.input.getMovementVector();
    this.player.x += move.x * this.player.speed * dt;
    this.player.y += move.y * this.player.speed * dt;

    // Or follow pointer while held down
    if (this.input.pointer.down) {
      const dx = this.input.pointer.x - this.player.x;
      const dy = this.input.pointer.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 2) {
        const step = Math.min(dist, this.player.speed * dt);
        this.player.x += (dx / dist) * step;
        this.player.y += (dy / dist) * step;
      }
    }

    // Clamp player inside world bounds
    this.player.x = Math.max(
      this.player.radius,
      Math.min(GAME_CONFIG.WORLD_WIDTH - this.player.radius, this.player.x)
    );
    this.player.y = Math.max(
      this.player.radius,
      Math.min(GAME_CONFIG.WORLD_HEIGHT - this.player.radius, this.player.y)
    );

    // Heat pulse action (Space)
    if (this.input.consumeJustPressed('Space')) {
      this.stateManager.addHeat(GAME_CONFIG.HEAT_PULSE_AMOUNT);
      this.stateManager.addScore(10);
      this.#spawnEmberBurst(this.player.x, this.player.y, 12);
    }

    // Passive heat decay and survival score
    this.stateManager.addHeat(-GAME_CONFIG.HEAT_DECAY_PER_SEC * dt);
    this.stateManager.addScore(dt * 2);

    // Ambient trail ember
    if (Math.hypot(move.x, move.y) > 0 || this.input.pointer.down) {
      this.#spawnEmberBurst(this.player.x, this.player.y, 1);
    }

    this.#updateParticles(dt);

    // Placeholder overheat condition to exercise the Game Over state
    if (this.stateManager.heat >= GAME_CONFIG.OVERHEAT_THRESHOLD) {
      this.triggerGameOver();
    }
  }

  #spawnEmberBurst(x, y, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 110;
      const maxLife = 0.35 + Math.random() * 0.45;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2.5 + Math.random() * 3.5,
        life: maxLife,
        maxLife,
        color: GAME_CONFIG.COLORS.ember,
      });
    }
  }

  #updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }
}
