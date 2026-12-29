import { FILAMENT_COLORS, GAME_CONFIG, GAME_STATES } from './config.js';
import { GameStateManager } from './state.js';
import { InputManager } from './input.js';
import { Renderer } from './renderer.js';

/**
 * Core game engine orchestrating initialization, the requestAnimationFrame
 * loop, kiln-zone filament regulation, rendering, and state transitions.
 */
export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.stateManager = new GameStateManager();
    this.renderer = new Renderer(canvas);
    this.input = new InputManager(canvas, this.renderer);

    this.rafId = null;
    this.lastTimestamp = 0;
    this.wasPointerDown = false;

    this.zones = this.#createInitialZones();
    this.particles = [];
    this.hoveredZoneIndex = -1;
  }

  init() {
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.#loop);
  }

  startGame() {
    this.zones = this.#createInitialZones();
    this.particles = [];
    this.stateManager.resetRun();
    this.stateManager.setHeat(22);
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
    this.zones = this.#createInitialZones();
    this.particles = [];
    this.stateManager.resetRun();
    this.stateManager.setState(GAME_STATES.MENU);
  }

  triggerGameOver() {
    this.stateManager.setState(GAME_STATES.GAME_OVER);
  }

  cycleZoneColor(index) {
    const zone = this.zones[index];
    if (!zone) return;

    zone.currentIndex = (zone.currentIndex + 1) % FILAMENT_COLORS.length;
    const color = FILAMENT_COLORS[zone.currentIndex];
    this.#spawnEmberBurst(zone.x, zone.y, 10, color.hex);

    if (zone.currentIndex === zone.targetIndex) {
      this.stateManager.addScore(15);
      this.stateManager.addHeat(-3);
      this.#spawnEmberBurst(zone.sealX, zone.sealY, 14, GAME_CONFIG.COLORS.goldBright);
    }
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.destroy();
    this.renderer.destroy();
  }

  #createInitialZones() {
    return GAME_CONFIG.ZONE_POSITIONS.map((pos, idx) => {
      const targetIndex = idx % FILAMENT_COLORS.length;
      const currentIndex = (targetIndex + (idx === 1 ? 0 : 1)) % FILAMENT_COLORS.length;
      return {
        ...pos,
        index: idx,
        targetIndex,
        currentIndex,
        shiftTimer: 5 + idx * 2.5,
        stability: currentIndex === targetIndex ? 1 : 0,
      };
    });
  }

  #loop = (timestamp) => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), GAME_CONFIG.MAX_DELTA_TIME);

    this.#handleGlobalShortcuts();
    this.#updateHover();

    if (this.stateManager.state === GAME_STATES.PLAYING) {
      this.#update(dt);
    } else {
      this.#updateParticles(dt * 0.5);
    }

    this.renderer.render({
      zones: this.zones,
      particles: this.particles,
      heat: this.stateManager.heat,
      hoveredZoneIndex: this.hoveredZoneIndex,
    });

    this.wasPointerDown = this.input.pointer.down;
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

  #updateHover() {
    if (!this.input.pointer.active) {
      this.hoveredZoneIndex = -1;
      return;
    }
    this.hoveredZoneIndex = this.#hitTestZone(
      this.input.pointer.x,
      this.input.pointer.y
    );
  }

  #hitTestZone(px, py) {
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      const distNode = Math.hypot(px - z.x, py - z.y);
      const distSeal = Math.hypot(px - z.sealX, py - z.sealY);
      if (distNode <= GAME_CONFIG.NODE_RADIUS + 8 || distSeal <= GAME_CONFIG.SEAL_RADIUS + 8) {
        return i;
      }
    }
    return -1;
  }

  #update(dt) {
    this.stateManager.addTime(dt);

    // Keyboard alignment controls: 1, 2, 3
    if (this.input.consumeJustPressed('Digit1')) this.cycleZoneColor(0);
    if (this.input.consumeJustPressed('Digit2')) this.cycleZoneColor(1);
    if (this.input.consumeJustPressed('Digit3')) this.cycleZoneColor(2);

    // Pointer click/tap alignment controls
    const pointerJustClicked = this.input.pointer.down && !this.wasPointerDown;
    if (pointerJustClicked) {
      const hit = this.#hitTestZone(this.input.pointer.x, this.input.pointer.y);
      if (hit !== -1) {
        this.cycleZoneColor(hit);
      }
    }

    // Update each kiln zone
    let alignedCount = 0;
    let mismatchedCount = 0;

    for (const zone of this.zones) {
      const aligned = zone.currentIndex === zone.targetIndex;
      if (aligned) {
        alignedCount += 1;
        zone.stability = Math.min(1, zone.stability + dt * 2.5);
        this.stateManager.addScore(GAME_CONFIG.SCORE_PER_ALIGNED_ZONE * dt);
      } else {
        mismatchedCount += 1;
        zone.stability = Math.max(0, zone.stability - dt * 2.0);
        if (Math.random() < dt * 4) {
          this.#spawnEmberBurst(zone.x, zone.y, 1, FILAMENT_COLORS[zone.currentIndex].hex);
        }
      }

      // Periodically shift the zone's target seal color
      zone.shiftTimer -= dt;
      if (zone.shiftTimer <= 0) {
        const nextTarget =
          (zone.targetIndex + 1 + Math.floor(Math.random() * (FILAMENT_COLORS.length - 1))) %
          FILAMENT_COLORS.length;
        zone.targetIndex = nextTarget;
        zone.shiftTimer =
          GAME_CONFIG.TARGET_SHIFT_MIN +
          Math.random() * (GAME_CONFIG.TARGET_SHIFT_MAX - GAME_CONFIG.TARGET_SHIFT_MIN);
        this.#spawnEmberBurst(zone.sealX, zone.sealY, 8, FILAMENT_COLORS[nextTarget].hex);
      }
    }

    // Regulate kiln heat based on alignment
    if (mismatchedCount > 0) {
      this.stateManager.addHeat(mismatchedCount * GAME_CONFIG.HEAT_RISE_PER_MISMATCH * dt);
    } else {
      this.stateManager.addHeat(-GAME_CONFIG.HEAT_COOL_WHEN_ALIGNED * dt);
      this.stateManager.addScore(GAME_CONFIG.SCORE_ALL_ALIGNED_BONUS * dt);
    }

    // Calming pulse (Space) when all zones are aligned
    if (this.input.consumeJustPressed('Space')) {
      if (alignedCount === this.zones.length) {
        this.stateManager.addHeat(-GAME_CONFIG.PULSE_COOL_AMOUNT);
        this.stateManager.addScore(25);
        this.#spawnEmberBurst(
          GAME_CONFIG.CENTER_X,
          GAME_CONFIG.CENTER_Y,
          20,
          GAME_CONFIG.COLORS.goldBright
        );
      } else {
        this.stateManager.addHeat(4);
      }
    }

    this.#updateParticles(dt);

    if (this.stateManager.heat >= GAME_CONFIG.OVERHEAT_THRESHOLD) {
      this.triggerGameOver();
    }
  }

  #spawnEmberBurst(x, y, count, color = GAME_CONFIG.COLORS.ember) {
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
        color,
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
