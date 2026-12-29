import { GAME_CONFIG, GAME_STATES } from './config.js';

/**
 * Manages high-level game state, session metrics, high-score persistence,
 * and subscriber notifications for UI updates.
 */
export class GameStateManager {
  constructor() {
    this.state = GAME_STATES.MENU;
    this.score = 0;
    this.bestScore = this.#loadBestScore();
    this.elapsedTime = 0;
    this.heat = 0;
    this.listeners = new Set();
    this.batchDepth = 0;
    this.dirty = false;
  }

  /**
   * Batch multiple metric mutations so subscribers run once at the end.
   * @param {() => void} fn
   */
  batch(fn) {
    this.batchDepth += 1;
    try {
      fn();
    } finally {
      this.batchDepth -= 1;
      if (this.batchDepth === 0 && this.dirty) {
        this.dirty = false;
        this.#emit();
      }
    }
  }

  /**
   * Subscribe to state snapshots.
   * @param {(snapshot: object) => void} listener
   * @returns {() => void} Unsubscribe function
   */
  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  getSnapshot() {
    return {
      state: this.state,
      score: Math.floor(this.score),
      bestScore: this.bestScore,
      elapsedTime: this.elapsedTime,
      heat: Math.max(0, Math.min(GAME_CONFIG.MAX_HEAT, this.heat)),
    };
  }

  setState(nextState) {
    if (!Object.values(GAME_STATES).includes(nextState)) {
      throw new Error(`Invalid game state: ${nextState}`);
    }
    if (this.state === nextState) return;
    this.state = nextState;
    this.#notify();
  }

  resetRun() {
    this.score = 0;
    this.elapsedTime = 0;
    this.heat = 15;
    this.#notify();
  }

  resetBestScore() {
    this.bestScore = 0;
    this.#saveBestScore(0);
    this.#notify();
  }

  addScore(points) {
    this.score += points;
    const whole = Math.floor(this.score);
    if (whole > this.bestScore) {
      this.bestScore = whole;
      this.#saveBestScore(this.bestScore);
    }
    this.#notify();
  }

  addTime(dt) {
    this.elapsedTime += dt;
    this.#notify();
  }

  setHeat(value) {
    this.heat = Math.max(0, Math.min(GAME_CONFIG.MAX_HEAT, value));
    this.#notify();
  }

  addHeat(delta) {
    this.setHeat(this.heat + delta);
  }

  #notify() {
    if (this.batchDepth > 0) {
      this.dirty = true;
      return;
    }
    this.#emit();
  }

  #emit() {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  #loadBestScore() {
    try {
      const raw = window.localStorage.getItem(GAME_CONFIG.HIGH_SCORE_KEY);
      const parsed = Number.parseInt(raw ?? '0', 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  #saveBestScore(value) {
    try {
      window.localStorage.setItem(GAME_CONFIG.HIGH_SCORE_KEY, String(value));
    } catch {
      // Ignore storage errors (private mode, quota exceeded, etc.)
    }
  }
}
