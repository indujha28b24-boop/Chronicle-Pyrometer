import { FILAMENT_COLORS, GAME_CONFIG, GAME_STATES } from './config.js';
import { GameStateManager } from './state.js';
import { InputManager } from './input.js';
import { Renderer } from './renderer.js';
import { SoundEngine } from './audio.js';

/**
 * Core game engine orchestrating initialization, the requestAnimationFrame
 * loop, kiln-zone filament selection/rotation/alignment, and state transitions.
 */
export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.stateManager = new GameStateManager();
    this.renderer = new Renderer(canvas);
    this.input = new InputManager(canvas, this.renderer);
    this.sound = new SoundEngine();

    this.rafId = null;
    this.lastTimestamp = 0;

    this.zones = this.#createInitialZones();
    this.particles = [];
    this.rings = [];
    this.bubbles = [];
    this.level = 1; // Level 1 = beginner tutorial (single kiln), Level 2-4 = escalating chambers
    this.tutorialProgress = 0; // 0..100%
    this.victory = false;
    this.gameOverReason = '';
    this.waterLevel = 0; // percentage 0..100
    this.waterSurgeTimer = GAME_CONFIG.WATER_SURGE_INTERVAL;
    this.inkClarity = 100; // percentage 0..100
    this.hoveredZoneIndex = -1;
    this.selectedZoneIndex = 0;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.displaySettings = {
      reducedMotion: false,
      highContrast: false,
    };
  }

  setDisplaySettings(settings = {}) {
    this.displaySettings = {
      ...this.displaySettings,
      ...settings,
    };
  }

  init() {
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.#loop);
  }

  startGame() {
    this.startLevel(1);
  }

  startLevel(levelNum = 1) {
    const level = Math.max(1, Math.min(4, Math.floor(levelNum)));
    this.level = level;
    this.tutorialProgress = 0;
    this.victory = false;
    this.gameOverReason = '';
    this.zones = this.#createZonesForLevel(level);
    this.particles = [];
    this.rings = [];
    this.bubbles = [];
    this.waterLevel = level === 1 ? 0 : level === 2 ? 10 : level === 3 ? 22 : 28;
    this.waterSurgeTimer = GAME_CONFIG.WATER_SURGE_INTERVAL;
    this.inkClarity = level === 4 ? 92 : 100;
    this.selectedZoneIndex = 0;
    this.stateManager.resetRun();
    this.stateManager.setHeat(level === 1 ? 18 : level === 4 ? 32 : 22);
    this.stateManager.setState(GAME_STATES.PLAYING);
    this.sound.setMusicPaused(false);
    this.sound.startMusic();
    const bannerTitles = {
      1: 'Chamber I — Apprentice Kiln',
      2: 'Chamber II — Split Lanes',
      3: 'Chamber III — Master Trial',
      4: 'Final Chamber — Grand Pyrometer',
    };
    this.#showBanner(bannerTitles[level] ?? `Chamber ${level}`);
    if (level >= 2) {
      this.#spawnRing(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, GAME_CONFIG.COLORS.goldBright);
      this.#spawnEmberBurst(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, 20 + level * 4, GAME_CONFIG.COLORS.goldBright);
    }
  }

  startLevel2() {
    this.level = 2;
    this.sound.playLevelUp();
    this.zones = this.#createZonesForLevel(2);
    this.bubbles = [];
    this.waterLevel = 10;
    this.waterSurgeTimer = GAME_CONFIG.WATER_SURGE_INTERVAL;
    this.inkClarity = 100;
    this.selectedZoneIndex = 0;
    this.#showBanner('Chamber II — Split Lanes');
    this.#spawnRing(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, GAME_CONFIG.COLORS.goldBright);
    this.#spawnEmberBurst(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, 24, GAME_CONFIG.COLORS.goldBright);
  }

  startLevel3() {
    this.level = 3;
    this.sound.playLevelUp();
    this.zones = this.#createZonesForLevel(3);
    this.bubbles = [];
    this.waterLevel = 22;
    this.waterSurgeTimer = GAME_CONFIG.WATER_SURGE_INTERVAL;
    this.inkClarity = 100;
    this.selectedZoneIndex = 0;
    this.#showBanner('Chamber III — Master Trial');
    this.#spawnRing(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, GAME_CONFIG.COLORS.rubric);
    this.#spawnRing(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, GAME_CONFIG.COLORS.goldBright);
    this.#spawnEmberBurst(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, 32, GAME_CONFIG.COLORS.goldBright);
  }

  startLevel4() {
    this.level = 4;
    this.sound.playLevelUp();
    this.zones = this.#createZonesForLevel(4);
    this.bubbles = [];
    this.waterLevel = 28;
    this.waterSurgeTimer = GAME_CONFIG.WATER_SURGE_INTERVAL;
    this.inkClarity = 92;
    this.selectedZoneIndex = 0;
    this.#showBanner('Final Chamber — Grand Pyrometer');
    this.#spawnRing(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, GAME_CONFIG.COLORS.rubric);
    this.#spawnRing(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, GAME_CONFIG.COLORS.goldBright);
    this.#spawnEmberBurst(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, 40, GAME_CONFIG.COLORS.rubric);
  }

  togglePause() {
    if (this.stateManager.state === GAME_STATES.PLAYING) {
      this.sound.setMusicPaused(true);
      this.stateManager.setState(GAME_STATES.PAUSED);
    } else if (this.stateManager.state === GAME_STATES.PAUSED) {
      this.sound.setMusicPaused(false);
      this.stateManager.setState(GAME_STATES.PLAYING);
    }
  }

  returnToMenu() {
    this.sound.stopMusic();
    this.level = 1;
    this.tutorialProgress = 0;
    this.victory = false;
    this.gameOverReason = '';
    this.waterLevel = 0;
    this.waterSurgeTimer = GAME_CONFIG.WATER_SURGE_INTERVAL;
    this.inkClarity = 100;
    this.zones = this.#createInitialZones();
    this.particles = [];
    this.rings = [];
    this.bubbles = [];
    this.selectedZoneIndex = 0;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.stateManager.resetRun();
    this.stateManager.setState(GAME_STATES.MENU);
  }

  triggerGameOver(reason = 'Central pyrometer overheated.') {
    this.victory = false;
    this.gameOverReason = reason;
    this.sound.stopMusic();
    this.sound.playGameOver();
    this.stateManager.setState(GAME_STATES.GAME_OVER);
  }

  triggerVictory() {
    this.victory = true;
    this.gameOverReason = 'All four chambers regulated and sealed.';
    this.sound.stopMusic();
    this.sound.playLevelUp();
    this.stateManager.setState(GAME_STATES.GAME_OVER);
  }

  selectZone(index) {
    const count = this.zones.length;
    if (count === 0) return;
    this.selectedZoneIndex = ((index % count) + count) % count;
  }

  rotateZoneColor(index, direction = 1) {
    const zone = this.zones[index];
    if (!zone) return;

    // Submerged controls are locked and unavailable until water drains
    if (zone.submerged) {
      this.sound.playLocked();
      this.#spawnRing(zone.x, zone.y, 'rgba(130, 196, 235, 0.8)');
      this.#spawnEmberBurst(zone.x, zone.y, 5, 'rgba(200, 232, 250, 0.85)');
      return;
    }

    const count = FILAMENT_COLORS.length;
    const step = direction >= 0 ? 1 : -1;
    zone.currentIndex = (zone.currentIndex + step + count) % count;
    zone.targetRotationAngle -= step * ((Math.PI * 2) / count);
    zone.pulseScale = 1.18;

    const color = FILAMENT_COLORS[zone.currentIndex];
    this.#spawnEmberBurst(zone.x, zone.y, 10, color.hex);

    if (zone.currentIndex === zone.targetIndex) {
      this.sound.playAlign();
      // Award instant match bonus once per target shift to prevent key-spam exploits
      if (zone.matchBonusReady) {
        zone.matchBonusReady = false;
        this.stateManager.addScore(15);
        this.stateManager.addHeat(-3);
        if (this.level >= 2) {
          this.waterLevel = Math.max(
            GAME_CONFIG.WATER_MIN_LEVEL,
            this.waterLevel - GAME_CONFIG.WATER_MATCH_RELIEF
          );
        }
      }
      this.#spawnRing(zone.sealX, zone.sealY, GAME_CONFIG.COLORS.goldBright);
      this.#spawnRing(zone.x, zone.y, color.hex);
      this.#spawnEmberBurst(zone.sealX, zone.sealY, 14, GAME_CONFIG.COLORS.goldBright);
    } else {
      this.sound.playRotate();
    }
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.sound.stopMusic();
    this.input.destroy();
    this.renderer.destroy();
  }

  #createInitialZones() {
    return this.#createZonesForLevel(1);
  }

  #createZonesForLevel(level) {
    const stepAngle = (Math.PI * 2) / FILAMENT_COLORS.length;
    const positions =
      level === 1
        ? [{ label: 'Kiln I', key: '1', x: 480, y: 385, sealX: 480, sealY: 120, targetMin: 420, targetMax: 520, initialTemp: 470, maxTemp: 760 }]
        : GAME_CONFIG.ZONE_POSITIONS;

    return positions.map((pos, idx) => {
      const targetIndex = idx % FILAMENT_COLORS.length;
      const currentIndex =
        level === 1
          ? (targetIndex + 1) % FILAMENT_COLORS.length
          : (targetIndex + (idx === 1 ? 0 : 1)) % FILAMENT_COLORS.length;
      const startAngle = -currentIndex * stepAngle;
      return {
        ...pos,
        index: idx,
        targetIndex,
        currentIndex,
        temp: pos.initialTemp,
        integrity: 100,
        warning: false,
        melting: false,
        submerged: false,
        matchBonusReady: currentIndex !== targetIndex,
        inRange: pos.initialTemp >= pos.targetMin && pos.initialTemp <= pos.targetMax,
        shiftTimer: level === 1 ? 999 : level === 4 ? 2.6 + idx * 0.9 : level === 3 ? 3.2 + idx * 1.1 : 4.2 + idx * 1.8,
        stability: currentIndex === targetIndex ? 1 : 0,
        rotationAngle: startAngle,
        targetRotationAngle: startAngle,
        pulseScale: 1,
      };
    });
  }

  #loop = (timestamp) => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), GAME_CONFIG.MAX_DELTA_TIME);

    this.#handleGlobalShortcuts();

    const isPlaying = this.stateManager.state === GAME_STATES.PLAYING;
    this.input.setGameplayActive(isPlaying);
    this.#updateHover();

    if (isPlaying) {
      this.stateManager.batch(() => {
        this.#update(dt);
      });
    } else {
      this.#updateVisuals(dt * 0.6);
    }

    this.renderer.render({
      zones: this.zones,
      particles: this.particles,
      rings: this.rings,
      bubbles: this.bubbles,
      level: this.level,
      tutorialProgress: this.tutorialProgress,
      waterLevel: this.waterLevel,
      waterSurgeTimer: this.waterSurgeTimer,
      inkClarity: this.inkClarity,
      heat: this.stateManager.heat,
      hoveredZoneIndex: this.hoveredZoneIndex,
      selectedZoneIndex: this.selectedZoneIndex,
      bannerText: this.bannerText,
      bannerAlpha: Math.max(0, Math.min(1, this.bannerTimer / 0.8)),
      reducedMotion: this.displaySettings.reducedMotion,
      highContrast: this.displaySettings.highContrast,
    });

    this.input.endFrame();
    this.rafId = requestAnimationFrame(this.#loop);
  };

  #handleGlobalShortcuts() {
    if (
      this.input.consumeJustPressed('KeyP') ||
      this.input.consumeJustPressed('Escape')
    ) {
      if (this.stateManager.state === GAME_STATES.PLAYING || this.stateManager.state === GAME_STATES.PAUSED) {
        this.togglePause();
      }
    }
  }

  #updateHover() {
    if (!this.input.pointer.active) {
      this.hoveredZoneIndex = -1;
      this.canvas.style.cursor = 'default';
      return;
    }
    const hit = this.#hitTestZone(this.input.pointer.x, this.input.pointer.y);
    this.hoveredZoneIndex = hit;
    if (hit !== -1 && this.stateManager.state === GAME_STATES.PLAYING) {
      this.canvas.style.cursor = this.zones[hit].submerged ? 'not-allowed' : 'pointer';
      this.selectedZoneIndex = hit;
    } else {
      this.canvas.style.cursor = 'default';
    }
  }

  #hitTestZone(px, py) {
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      const distNode = Math.hypot(px - z.x, py - z.y);
      const distSeal = Math.hypot(px - z.sealX, py - z.sealY);
      if (distNode <= GAME_CONFIG.NODE_RADIUS + 10 || distSeal <= GAME_CONFIG.SEAL_RADIUS + 10) {
        return i;
      }
    }
    return -1;
  }

  #update(dt) {
    this.stateManager.addTime(dt);

    // Selection controls: Left/Right, A/D, Tab
    if (
      this.input.consumeJustPressed('ArrowLeft') ||
      this.input.consumeJustPressed('KeyA')
    ) {
      this.selectZone(this.selectedZoneIndex - 1);
    }
    if (
      this.input.consumeJustPressed('ArrowRight') ||
      this.input.consumeJustPressed('KeyD') ||
      this.input.consumeJustPressed('Tab')
    ) {
      this.selectZone(this.selectedZoneIndex + 1);
    }

    // Direct select & rotate with 1, 2, 3 (only if zone exists)
    if (this.input.consumeJustPressed('Digit1') && this.zones[0]) {
      this.selectZone(0);
      this.rotateZoneColor(0, 1);
    }
    if (this.input.consumeJustPressed('Digit2') && this.zones[1]) {
      this.selectZone(1);
      this.rotateZoneColor(1, 1);
    }
    if (this.input.consumeJustPressed('Digit3') && this.zones[2]) {
      this.selectZone(2);
      this.rotateZoneColor(2, 1);
    }

    // Rotate selected zone clockwise / counter-clockwise
    if (
      this.input.consumeJustPressed('ArrowUp') ||
      this.input.consumeJustPressed('KeyW') ||
      this.input.consumeJustPressed('KeyE') ||
      this.input.consumeJustPressed('Enter')
    ) {
      this.rotateZoneColor(this.selectedZoneIndex, 1);
    }
    if (
      this.input.consumeJustPressed('ArrowDown') ||
      this.input.consumeJustPressed('KeyS') ||
      this.input.consumeJustPressed('KeyQ')
    ) {
      this.rotateZoneColor(this.selectedZoneIndex, -1);
    }

    // Pointer click (left = CW, right = CCW)
    const click = this.input.consumeClick();
    if (click) {
      const hit = this.#hitTestZone(click.x, click.y);
      if (hit !== -1) {
        this.selectZone(hit);
        this.rotateZoneColor(hit, click.button === 2 ? -1 : 1);
      }
    }

    // Mouse wheel rotation on hovered or selected zone
    const wheelDelta = this.input.consumeWheel();
    if (wheelDelta !== 0) {
      const targetIndex =
        this.hoveredZoneIndex !== -1 ? this.hoveredZoneIndex : this.selectedZoneIndex;
      this.selectZone(targetIndex);
      this.rotateZoneColor(targetIndex, wheelDelta > 0 ? 1 : -1);
    }

    // Update each kiln zone's dynamic temperature
    let alignedCount = 0;
    let mismatchedCount = 0;
    let outOfRangeCount = 0;

    for (const zone of this.zones) {
      const aligned = zone.currentIndex === zone.targetIndex;
      const midpoint = (zone.targetMin + zone.targetMax) * 0.5;

      if (aligned) {
        alignedCount += 1;
        zone.stability = Math.min(1, zone.stability + dt * 2.5);

        // Smoothly pull zone temperature back to its target midpoint
        const diff = midpoint - zone.temp;
        const step = Math.sign(diff) * Math.min(Math.abs(diff), GAME_CONFIG.ZONE_REGULATE_RATE * dt);
        zone.temp += step;

        this.stateManager.addScore(GAME_CONFIG.SCORE_PER_ALIGNED_ZONE * dt);
      } else {
        mismatchedCount += 1;
        zone.stability = Math.max(0, zone.stability - dt * 2.0);

        // Drift temperature upward while filament is mismatched (gentle in Level 1 tutorial)
        const driftMult =
          this.level === 1 ? 0.25 : this.level === 4 ? 1.35 : this.level === 3 ? 1.15 : 1;
        zone.temp += GAME_CONFIG.ZONE_DRIFT_RATE * driftMult * dt;

        // Prevent beginner tutorial from melting before the player learns the controls
        if (this.level === 1) {
          zone.temp = Math.min(zone.temp, zone.maxTemp - 80);
        }

        if (Math.random() < dt * 4) {
          this.#spawnEmberBurst(zone.x, zone.y, 1, FILAMENT_COLORS[zone.currentIndex].hex);
        }
      }

      zone.temp = Math.max(
        GAME_CONFIG.ZONE_TEMP_MIN,
        Math.min(GAME_CONFIG.ZONE_TEMP_MAX, zone.temp)
      );
      zone.inRange = zone.temp >= zone.targetMin && zone.temp <= zone.targetMax;
      zone.warning = zone.temp >= zone.maxTemp * GAME_CONFIG.CORE_WARNING_RATIO;
      zone.melting = zone.temp >= zone.maxTemp;

      if (zone.melting) {
        zone.integrity = Math.max(0, zone.integrity - GAME_CONFIG.CORE_MELT_RATE * dt);
        if (Math.random() < dt * 10) {
          this.#spawnEmberBurst(zone.x, zone.y, 1, '#ff3b30');
        }
        if (zone.integrity <= 0) {
          this.triggerGameOver(`${zone.label} core melted past ${zone.maxTemp}°C.`);
          return;
        }
      } else if (zone.inRange && zone.integrity < 100) {
        zone.integrity = Math.min(100, zone.integrity + GAME_CONFIG.CORE_RECOVER_RATE * dt);
      }

      if (!zone.inRange) {
        outOfRangeCount += 1;
      }

      zone.shiftTimer -= dt;
      if (zone.shiftTimer <= 0) {
        const nextTarget =
          (zone.targetIndex + 1 + Math.floor(Math.random() * (FILAMENT_COLORS.length - 1))) %
          FILAMENT_COLORS.length;
        zone.targetIndex = nextTarget;
        zone.matchBonusReady = true;
        const shiftMin = this.level === 4 ? 2.6 : this.level === 3 ? 3.2 : GAME_CONFIG.TARGET_SHIFT_MIN;
        const shiftMax = this.level === 4 ? 4.8 : this.level === 3 ? 5.8 : GAME_CONFIG.TARGET_SHIFT_MAX;
        zone.shiftTimer = shiftMin + Math.random() * (shiftMax - shiftMin);
        this.#spawnRing(zone.sealX, zone.sealY, FILAMENT_COLORS[nextTarget].hex);
        this.#spawnEmberBurst(zone.sealX, zone.sealY, 8, FILAMENT_COLORS[nextTarget].hex);
      }
    }

    // Level 1 Tutorial: gentle heat, no water surge or ink fading — just learn filament matching!
    if (this.level === 1) {
      if (alignedCount === this.zones.length) {
        this.tutorialProgress = Math.min(100, this.tutorialProgress + dt * 22);
        this.stateManager.addHeat(-GAME_CONFIG.HEAT_COOL_WHEN_ALIGNED * dt);
        if (this.tutorialProgress >= 100) {
          this.stateManager.addScore(50);
          this.startLevel2();
        }
      } else {
        this.stateManager.addHeat(1.2 * dt);
        this.stateManager.setHeat(Math.min(72, this.stateManager.heat));
      }
      if (this.input.consumeJustPressed('Space') && alignedCount === this.zones.length) {
        this.sound.playAlign();
        this.stateManager.addHeat(-8);
        this.#spawnRing(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, GAME_CONFIG.COLORS.goldBright);
      }
      this.waterLevel = 0;
      this.inkClarity = 100;
      this.#updateVisuals(dt);
      return;
    }

    // Advance Level 2 -> Level 3 at 300 score, Level 3 -> Level 4 at 750 score, Victory at 1200 score
    if (this.level === 2 && this.stateManager.score >= 300) {
      this.startLevel3();
    } else if (this.level === 3 && this.stateManager.score >= 750) {
      this.startLevel4();
    } else if (this.level === 4 && this.stateManager.score >= 1200) {
      this.triggerVictory();
      return;
    }

    // Automatic water surge every 10 seconds
    this.waterSurgeTimer -= dt;
    if (this.waterSurgeTimer <= 0) {
      this.sound.playSurge();
      this.waterSurgeTimer = GAME_CONFIG.WATER_SURGE_INTERVAL;
      const surgeAmt =
        this.level === 4
          ? GAME_CONFIG.WATER_SURGE_AMOUNT + 7
          : this.level === 3
            ? GAME_CONFIG.WATER_SURGE_AMOUNT + 4
            : GAME_CONFIG.WATER_SURGE_AMOUNT;
      this.waterLevel = Math.min(GAME_CONFIG.WATER_MAX_LEVEL, this.waterLevel + surgeAmt);
      const surgeY =
        GAME_CONFIG.WATER_BOTTOM_Y -
        (this.waterLevel / 100) * (GAME_CONFIG.WATER_BOTTOM_Y - GAME_CONFIG.WATER_TOP_Y);
      for (let s = 0; s < 14; s++) {
        if (this.bubbles.length >= 60) break;
        this.bubbles.push({
          x: 40 + Math.random() * (GAME_CONFIG.WORLD_WIDTH - 80),
          y: surgeY + 18 + Math.random() * 40,
          vy: 38 + Math.random() * 38,
          radius: 3 + Math.random() * 3.5,
          wobble: Math.random() * Math.PI * 2,
        });
      }
      this.#spawnRing(GAME_CONFIG.CENTER_X, surgeY, 'rgba(130, 196, 235, 0.75)');
    }

    // Rising water dynamics — drain when all zones (or all accessible zones) are aligned
    const accessibleZones = this.zones.filter((z) => !z.submerged);
    const accessibleAligned =
      accessibleZones.length > 0 &&
      accessibleZones.every((z) => z.currentIndex === z.targetIndex);

    if (alignedCount === this.zones.length) {
      this.waterLevel = Math.max(
        GAME_CONFIG.WATER_MIN_LEVEL,
        this.waterLevel - GAME_CONFIG.WATER_ALIGNED_DRAIN_RATE * dt
      );
    } else if (accessibleAligned && accessibleZones.length < this.zones.length) {
      // Allow rescuing submerged lower levers by keeping upper zones aligned
      this.waterLevel = Math.max(
        GAME_CONFIG.WATER_MIN_LEVEL,
        this.waterLevel - GAME_CONFIG.WATER_PARTIAL_DRAIN_RATE * dt
      );
    } else {
      this.waterLevel = Math.min(
        GAME_CONFIG.WATER_MAX_LEVEL,
        this.waterLevel + GAME_CONFIG.WATER_BASE_RISE_RATE * dt
      );
    }

    const waterY =
      GAME_CONFIG.WATER_BOTTOM_Y -
      (this.waterLevel / 100) * (GAME_CONFIG.WATER_BOTTOM_Y - GAME_CONFIG.WATER_TOP_Y);

    for (const zone of this.zones) {
      zone.submerged = zone.y + GAME_CONFIG.NODE_RADIUS * 0.25 >= waterY;
      if (zone.submerged && this.particles.length < 180 && Math.random() < dt * 5) {
        this.particles.push({
          x: zone.x + (Math.random() - 0.5) * 44,
          y: waterY + 2,
          vx: (Math.random() - 0.5) * 18,
          vy: -28 - Math.random() * 28,
          radius: 4 + Math.random() * 5,
          life: 0.7 + Math.random() * 0.5,
          maxLife: 1.2,
          color: 'rgba(246, 244, 235, 0.75)',
        });
      }
    }

    // Spawn ambient bubbles inside water volume (capped for smooth performance)
    if (this.waterLevel > 6 && this.bubbles.length < 60 && Math.random() < dt * 8) {
      this.bubbles.push({
        x: 34 + Math.random() * (GAME_CONFIG.WORLD_WIDTH - 68),
        y: GAME_CONFIG.WATER_BOTTOM_Y + 4,
        vy: 26 + Math.random() * 34,
        radius: 2 + Math.random() * 3.5,
        wobble: Math.random() * Math.PI * 2,
      });
    }

    // Update bubbles
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.y -= b.vy * dt;
      b.wobble += dt * 4;
      b.x += Math.sin(b.wobble) * 12 * dt;
      if (b.y <= waterY + 4) {
        this.bubbles.splice(i, 1);
      }
    }

    // Regulate central kiln heat based on alignment and out-of-range zones
    if (mismatchedCount > 0 || outOfRangeCount > 0) {
      const heatGain =
        mismatchedCount * GAME_CONFIG.HEAT_RISE_PER_MISMATCH +
        outOfRangeCount * 2.2;
      this.stateManager.addHeat(heatGain * dt);
    } else {
      this.stateManager.addHeat(-GAME_CONFIG.HEAT_COOL_WHEN_ALIGNED * dt);
      this.stateManager.addScore(GAME_CONFIG.SCORE_ALL_ALIGNED_BONUS * dt);
    }

    // Re-ink manuscript (R) to restore fading instructions & marginalia
    if (this.input.consumeJustPressed('KeyR') && this.inkClarity < 99) {
      const awardScore = this.inkClarity < 85;
      this.sound.playReInk();
      this.inkClarity = Math.min(100, this.inkClarity + GAME_CONFIG.INK_RESTORE_AMOUNT);
      if (awardScore) {
        this.stateManager.addScore(5);
      }
      this.#spawnRing(GAME_CONFIG.CENTER_X, 52, GAME_CONFIG.COLORS.goldBright);
      this.#spawnEmberBurst(GAME_CONFIG.CENTER_X, 52, 8, GAME_CONFIG.COLORS.inkDark);
    }

    // Fading manuscript ink over time (faster under high kiln heat and in later chambers)
    const inkMult = this.level === 4 ? 1.75 : this.level === 3 ? 1.45 : 1;
    const inkFade =
      (GAME_CONFIG.INK_FADE_RATE +
        (this.stateManager.heat >= 65 ? GAME_CONFIG.INK_HEAT_FADE_BONUS : 0)) *
      inkMult;
    this.inkClarity = Math.max(0, this.inkClarity - inkFade * dt);

    // Calming pulse (Space) when aligned, or emergency steam vent when dials are submerged
    if (this.input.consumeJustPressed('Space')) {
      const anySubmerged = this.zones.some((z) => z.submerged);
      if (alignedCount === this.zones.length) {
        this.sound.playAlign();
        this.stateManager.addHeat(-GAME_CONFIG.PULSE_COOL_AMOUNT);
        this.waterLevel = Math.max(GAME_CONFIG.WATER_MIN_LEVEL, this.waterLevel - 8);
        this.inkClarity = Math.min(100, this.inkClarity + 20);
        this.stateManager.addScore(25);
        this.#spawnRing(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, GAME_CONFIG.COLORS.goldBright);
        this.#spawnEmberBurst(
          GAME_CONFIG.CENTER_X,
          GAME_CONFIG.CENTER_Y,
          20,
          GAME_CONFIG.COLORS.goldBright
        );
      } else if (anySubmerged) {
        // Emergency steam vent prevents permanent flood softlock at a modest heat cost
        this.sound.playSurge();
        this.waterLevel = Math.max(
          GAME_CONFIG.WATER_MIN_LEVEL,
          this.waterLevel - GAME_CONFIG.WATER_VENT_AMOUNT
        );
        this.stateManager.addHeat(6);
        this.#spawnRing(GAME_CONFIG.CENTER_X, GAME_CONFIG.CENTER_Y, 'rgba(130, 196, 235, 0.85)');
        this.#spawnEmberBurst(
          GAME_CONFIG.CENTER_X,
          GAME_CONFIG.CENTER_Y,
          16,
          'rgba(220, 240, 255, 0.85)'
        );
      } else {
        this.sound.playLocked();
        this.stateManager.addHeat(4);
      }
    }

    this.#updateVisuals(dt);

    if (this.stateManager.heat >= GAME_CONFIG.OVERHEAT_THRESHOLD) {
      this.triggerGameOver('Central pyrometer reached critical overheat (100°).');
    }
  }

  #updateVisuals(dt) {
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) {
        this.bannerText = '';
      }
    }

    // Smoothly ease zone dial rotation and bounce scale
    const lerp = Math.min(1, dt * 14);
    for (const zone of this.zones) {
      zone.rotationAngle += (zone.targetRotationAngle - zone.rotationAngle) * lerp;
      zone.pulseScale += (1 - zone.pulseScale) * lerp;
    }

    // Update particles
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

    // Update expanding alignment rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.radius += r.speed * dt;
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
      }
    }
  }

  #showBanner(text) {
    this.bannerText = text;
    this.bannerTimer = 2.4;
  }

  #spawnRing(x, y, color) {
    if (this.rings.length >= 16) {
      this.rings.shift();
    }
    this.rings.push({
      x,
      y,
      radius: 26,
      speed: 130,
      life: 0.45,
      maxLife: 0.45,
      color,
    });
  }

  #spawnEmberBurst(x, y, count, color = GAME_CONFIG.COLORS.ember) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 180) {
        this.particles.shift();
      }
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
}
