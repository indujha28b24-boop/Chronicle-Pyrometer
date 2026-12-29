/**
 * Lightweight Web Audio synthesizer for original illuminated-manuscript
 * sound effects and gentle ambient background music.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.musicTimer = null;
    this.step = 0;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  startMusic() {
    this.unlock();
    if (this.musicTimer || !this.ctx || this.muted) return;

    // Gentle D-Dorian medieval harp progression
    const notes = [293.66, 349.23, 440.0, 392.0, 329.63, 293.66, 261.63, 329.63];
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const freq = notes[this.step % notes.length];
      this.step += 1;
      this.#playTone(freq, 0.9, 'triangle', 0.035);
    }, 850);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playRotate() {
    this.unlock();
    this.#playTone(520, 0.08, 'sine', 0.06, 620);
  }

  playAlign() {
    this.unlock();
    this.#playTone(587.33, 0.14, 'triangle', 0.09);
    setTimeout(() => this.#playTone(880.0, 0.22, 'triangle', 0.09), 70);
  }

  playLocked() {
    this.unlock();
    this.#playTone(165, 0.14, 'sawtooth', 0.05, 110);
  }

  playReInk() {
    this.unlock();
    this.#playTone(392, 0.12, 'sine', 0.06, 587);
  }

  playSurge() {
    this.unlock();
    this.#playTone(210, 0.35, 'sine', 0.07, 130);
  }

  playLevelUp() {
    this.unlock();
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      setTimeout(() => this.#playTone(f, 0.28, 'triangle', 0.09), i * 95);
    });
  }

  playGameOver() {
    this.unlock();
    [330, 293.66, 220].forEach((f, i) => {
      setTimeout(() => this.#playTone(f, 0.36, 'sawtooth', 0.06), i * 140);
    });
  }

  #playTone(freq, duration, type = 'sine', volume = 0.06, endFreq = null) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
}
